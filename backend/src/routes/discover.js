'use strict';

const express = require('express');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const router = express.Router();

const { requireAuth, requireRole } = require('../middleware/auth');
const { requireOnboarded, requireModuleAccess } = require('../middleware/levelGate');

const Interest = require('../models/discover/Interest');
const UserInterest = require('../models/discover/UserInterest');
const Video = require('../models/discover/Video');
const VideoCandidate = require('../models/discover/VideoCandidate');
const VideoPermission = require('../models/discover/VideoPermission');
const VideoClassification = require('../models/discover/VideoClassification');
const VideoValidation = require('../models/discover/VideoValidation');
const VideoInteraction = require('../models/discover/VideoInteraction');
const ContentReport = require('../models/discover/ContentReport');
const ContentAuditLog = require('../models/discover/ContentAuditLog');
const VideoSource = require('../models/discover/VideoSource');
const TeacherCollection = require('../models/discover/TeacherCollection');
const User = require('../models/User');

const { ensureDiscoverCatalogSeeded } = require('../services/discover/interestCatalogSeed');
const { isSafeMediaRef } = require('../services/discover/urlSafety');
const { getPersonalizedFeed } = require('../services/discover/recommendationEngine');
const { getAllProviderCapabilities, getProvider } = require('../services/discover/providers/ProviderRegistry');
const { classifyVideo } = require('../services/discover/videoClassificationService');
const { validateVideoForPublish, isVideoEligibleForStudentFeed } = require('../services/discover/videoValidationService');
const { runDiscoveryCycle, runChannelFeedPollingCycle, runTrustedChannelDiscoveryCycle, runVerificationSweep, getIngestionJobStatus } = require('../services/discover/ingestionPipeline');
const { getDiscoverConfig } = require('../services/discover/discoverConfig');
const { getDailyIngestionReport } = require('../services/discover/ingestionReportService');
const TrustedChannel = require('../models/discover/TrustedChannel');
const { isValidChannelId } = require('../services/discover/providers/YouTubeRssProvider');
const {
  getOrCreateBoosterForVideo,
  getOrCreateUserProgress,
  submitBoosterQuiz,
  submitBoosterSpeaking,
  saveBoosterWordToVocab,
} = require('../services/discover/englishBoosterService');

const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 90,
  standardHeaders: true,
  legacyHeaders: false,
});

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

// All Discover routes require authentication
router.use(requireAuth);

/* ==========================================================================
   STUDENT ROUTES (Onboarding + Discover Module Access)
   ========================================================================== */
const studentGate = [requireOnboarded, requireModuleAccess('discover')];

router.get('/interests', ...studentGate, async (req, res) => {
  try {
    await ensureDiscoverCatalogSeeded();
    const [catalog, userPrefs] = await Promise.all([
      Interest.find({ isActive: true }).sort({ group: 1, order: 1, name: 1 }).lean(),
      UserInterest.findOne({ user: req.user._id }).lean(),
    ]);
    res.json({
      catalog,
      preferences: userPrefs || {
        interests: [],
        englishLevel: req.user.level || 'B1',
        learningGoals: ['vocabulary', 'listening'],
        preferredLanguage: 'en',
        interestRatio: 0.7,
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load interests' });
  }
});

router.put('/interests', ...studentGate, writeLimiter, async (req, res) => {
  try {
    await ensureDiscoverCatalogSeeded();
    const { interests, englishLevel, learningGoals, preferredLanguage, interestRatio } = req.body || {};

    const cleanInterests = Array.isArray(interests)
      ? [...new Set(interests.map((s) => String(s || '').trim().toLowerCase()).filter(Boolean))].slice(0, 40)
      : [];

    if (cleanInterests.length > 0) {
      const validInterests = await Interest.find({ slug: { $in: cleanInterests }, isActive: true }).select('slug').lean();
      const validSet = new Set(validInterests.map((i) => i.slug));
      const invalid = cleanInterests.filter((s) => !validSet.has(s));
      if (invalid.length > 0) {
        return res.status(400).json({ error: `Invalid or inactive interest slugs: ${invalid.join(', ')}` });
      }
    }

    const update = { interests: cleanInterests };
    if (englishLevel !== undefined) update.englishLevel = String(englishLevel);
    if (Array.isArray(learningGoals)) update.learningGoals = learningGoals.map((g) => String(g).toLowerCase());
    if (preferredLanguage !== undefined) update.preferredLanguage = String(preferredLanguage).slice(0, 10).toLowerCase();
    if (interestRatio !== undefined) {
      const ratio = Number(interestRatio);
      if (Number.isNaN(ratio) || ratio < 0 || ratio > 1) {
        return res.status(400).json({ error: 'interestRatio must be between 0 and 1' });
      }
      update.interestRatio = ratio;
    }

    const saved = await UserInterest.findOneAndUpdate(
      { user: req.user._id },
      { $set: update, $setOnInsert: { user: req.user._id } },
      { upsert: true, returnDocument: 'after', runValidators: true }
    ).lean();

    res.json({ preferences: saved });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Failed to update preferences' });
  }
});

router.get('/feed', ...studentGate, async (req, res) => {
  try {
    await ensureDiscoverCatalogSeeded();
    const { limit = 8, cursor = null, topic = null } = req.query;
    if (cursor && !isValidId(String(cursor))) {
      return res.status(400).json({ error: 'Invalid pagination cursor' });
    }
    const feed = await getPersonalizedFeed({
      user: req.user,
      limit: Number(limit),
      cursor: cursor ? String(cursor) : null,
      topicFilter: topic ? String(topic) : null,
    });
    const providers = getAllProviderCapabilities();
    const anyConfigured = providers.some((p) => p.configured);

    res.json({
      ...feed,
      providerStatus: {
        hasConfiguredProvider: anyConfigured,
        providers: providers.map((p) => ({
          sourceType: p.sourceType,
          configured: p.configured,
          supportsDiscovery: p.supportsDiscovery,
        })),
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load Discover feed' });
  }
});

router.get('/saved', ...studentGate, async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 12));
    const skip = (page - 1) * limit;

    const savedInteractions = await VideoInteraction.find({ user: req.user._id, saved: true })
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('video')
      .lean();

    const videos = savedInteractions
      .map((i) => i.video)
      .filter((v) => v && v.status === 'APPROVED')
      .map(({ approvedBy, createdBy, rejectionReason, reportCount, __v, ...safe }) => safe);

    res.json({ items: videos, page, limit });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load saved videos' });
  }
});

router.get('/progress', ...studentGate, async (req, res) => {
  try {
    const [progress, interactions] = await Promise.all([
      getOrCreateUserProgress(req.user._id),
      VideoInteraction.countDocuments({ user: req.user._id, saved: true }),
    ]);

    const accuracy =
      progress.quizTotalQuestions > 0
        ? Math.round((progress.quizCorrect / progress.quizTotalQuestions) * 100)
        : 0;

    res.json({
      wordsLearned: progress.wordsLearned,
      wordsLearnedCount: progress.wordsLearned.length,
      quizAttempts: progress.quizAttempts,
      quizAccuracy: accuracy,
      pronunciationAttempts: progress.pronunciationAttempts,
      speakingAttempts: progress.speakingAttempts,
      xpEarned: progress.xpEarned,
      savedVideosCount: interactions,
      nextReviewAt: progress.nextReviewAt,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load Discover progress' });
  }
});

router.get('/videos/:id', ...studentGate, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid video ID' });
    const video = await Video.findById(req.params.id).lean();
    if (!video) return res.status(404).json({ error: 'Video not found' });

    const isAdminOrTeacher = ['admin', 'teacher'].includes(req.user.role);
    if (!isAdminOrTeacher && !(await isVideoEligibleForStudentFeed(video))) {
      return res.status(404).json({ error: 'Video not available' });
    }

    const [classification, interaction] = await Promise.all([
      VideoClassification.findOne({ video: video._id }).lean(),
      VideoInteraction.findOne({ user: req.user._id, video: video._id }).lean(),
    ]);

    const safeVideo = isAdminOrTeacher
      ? video
      : (({ approvedBy, createdBy, rejectionReason, reportCount, __v, ...rest }) => rest)(video);

    res.json({
      video: safeVideo,
      classification,
      userState: interaction || { liked: false, saved: false, notInterested: false, completed: false },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load video details' });
  }
});

router.post('/videos/:id/interact', ...studentGate, writeLimiter, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid video ID' });
    const video = await Video.findById(req.params.id);
    if (!video || !(await isVideoEligibleForStudentFeed(video))) {
      return res.status(404).json({ error: 'Video not available' });
    }

    const { type, watchSeconds = 0 } = req.body || {};
    if (!['view', 'like', 'unlike', 'not_interested', 'complete'].includes(type)) {
      return res.status(400).json({ error: 'Invalid interaction type' });
    }

    let inter = await VideoInteraction.findOne({ user: req.user._id, video: video._id });
    if (!inter) {
      inter = new VideoInteraction({ user: req.user._id, video: video._id });
    }

    if (type === 'view') {
      inter.viewCount += 1;
      inter.watchSeconds += Math.max(0, Math.min(600, Number(watchSeconds) || 0));
      video.viewCount += 1;
    } else if (type === 'like') {
      if (!inter.liked) {
        inter.liked = true;
        video.likeCount += 1;
      }
    } else if (type === 'unlike') {
      if (inter.liked) {
        inter.liked = false;
        video.likeCount = Math.max(0, video.likeCount - 1);
      }
    } else if (type === 'not_interested') {
      inter.notInterested = true;
    } else if (type === 'complete') {
      inter.completed = true;
      inter.watchSeconds += Math.max(0, Math.min(600, Number(watchSeconds) || 0));
    }

    inter.lastInteractedAt = new Date();
    await Promise.all([inter.save(), video.save()]);

    res.json({
      userState: {
        liked: inter.liked,
        saved: inter.saved,
        notInterested: inter.notInterested,
        completed: inter.completed,
      },
      counts: { likeCount: video.likeCount, saveCount: video.saveCount, viewCount: video.viewCount },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to record interaction' });
  }
});

router.post('/videos/:id/save', ...studentGate, writeLimiter, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid video ID' });
    const video = await Video.findById(req.params.id);
    if (!video || !(await isVideoEligibleForStudentFeed(video))) {
      return res.status(404).json({ error: 'Video not available' });
    }

    let inter = await VideoInteraction.findOne({ user: req.user._id, video: video._id });
    if (!inter) inter = new VideoInteraction({ user: req.user._id, video: video._id });
    if (!inter.saved) {
      inter.saved = true;
      video.saveCount += 1;
    }
    inter.lastInteractedAt = new Date();
    await Promise.all([inter.save(), video.save()]);
    res.json({ saved: true, saveCount: video.saveCount });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save video' });
  }
});

router.delete('/videos/:id/save', ...studentGate, writeLimiter, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid video ID' });
    const video = await Video.findById(req.params.id);
    const inter = await VideoInteraction.findOne({ user: req.user._id, video: req.params.id });
    if (inter && inter.saved) {
      inter.saved = false;
      await inter.save();
      if (video) {
        video.saveCount = Math.max(0, video.saveCount - 1);
        await video.save();
      }
    }
    res.json({ saved: false, saveCount: video?.saveCount ?? 0 });
  } catch (err) {
    res.status(500).json({ error: 'Failed to unsave video' });
  }
});

router.post('/videos/:id/report', ...studentGate, writeLimiter, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid video ID' });
    const video = await Video.findById(req.params.id);
    if (!video) return res.status(404).json({ error: 'Video not found' });

    const { reason, details = '' } = req.body || {};
    if (!reason) return res.status(400).json({ error: 'reason is required' });

    const report = await ContentReport.create({
      video: video._id,
      reporter: req.user._id,
      reason: String(reason),
      details: String(details || '').slice(0, 500),
    });

    video.reportCount += 1;
    if (video.reportCount >= 3 && video.status === 'APPROVED') {
      video.status = 'NEEDS_REVIEW';
    }
    await video.save();

    res.status(201).json({ reportId: report._id, status: report.status });
  } catch (err) {
    if (err.name === 'ValidationError') return res.status(400).json({ error: err.message });
    res.status(500).json({ error: 'Failed to submit report' });
  }
});

/* -------- English Booster Integration -------- */
router.get('/videos/:id/booster', ...studentGate, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid video ID' });
    const video = await Video.findById(req.params.id).lean();
    if (!video || !(await isVideoEligibleForStudentFeed(video))) {
      return res.status(404).json({ error: 'Video not available' });
    }
    const booster = await getOrCreateBoosterForVideo(video);
    res.json({ booster });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load English Booster' });
  }
});

router.post('/videos/:id/booster/quiz', ...studentGate, writeLimiter, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid video ID' });
    const video = await Video.findById(req.params.id).lean();
    if (!video || !(await isVideoEligibleForStudentFeed(video))) {
      return res.status(404).json({ error: 'Video not available' });
    }
    const { answers } = req.body || {};
    if (!Array.isArray(answers)) return res.status(400).json({ error: 'answers array is required' });
    const result = await submitBoosterQuiz({ user: req.user, video, answers });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit quiz attempt' });
  }
});

router.post('/videos/:id/booster/speaking', ...studentGate, writeLimiter, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid video ID' });
    const video = await Video.findById(req.params.id).lean();
    if (!video || !(await isVideoEligibleForStudentFeed(video))) {
      return res.status(404).json({ error: 'Video not available' });
    }
    const { transcript, mode = 'speaking' } = req.body || {};
    if (!transcript || typeof transcript !== 'string') {
      return res.status(400).json({ error: 'transcript is required' });
    }
    const result = await submitBoosterSpeaking({
      user: req.user,
      video,
      transcript,
      mode: mode === 'pronunciation' ? 'pronunciation' : 'speaking',
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to record speaking attempt' });
  }
});

router.post('/videos/:id/booster/vocab-save', ...studentGate, writeLimiter, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid video ID' });
    const video = await Video.findById(req.params.id).lean();
    if (!video || !(await isVideoEligibleForStudentFeed(video))) {
      return res.status(404).json({ error: 'Video not available' });
    }
    const { word } = req.body || {};
    const result = await saveBoosterWordToVocab({ user: req.user, video, word });
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

/* ==========================================================================
   TEACHER ROUTES (Scoped to Teacher's Authorized Classes)
   ========================================================================== */
router.get('/teacher/collections', requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const query = req.user.role === 'admin' ? {} : { teacher: req.user._id };
    const collections = await TeacherCollection.find(query)
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('videoIds', 'title mainCategory durationSeconds status')
      .lean();
    res.json({ collections });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load teacher collections' });
  }
});

router.post('/teacher/collections', requireRole('teacher', 'admin'), writeLimiter, async (req, res) => {
  try {
    const { title, description = '', targetClass, topicSlugs = [], videoIds = [], assignedVocabulary = [], comprehensionPrompt = '' } = req.body || {};
    if (!title || !targetClass) {
      return res.status(400).json({ error: 'title and targetClass are required' });
    }
    if (req.user.role === 'teacher' && Array.isArray(req.user.assignedClasses) && req.user.assignedClasses.length > 0) {
      const allowed = req.user.assignedClasses.map((c) => c.toLowerCase());
      if (!allowed.includes(String(targetClass).trim().toLowerCase())) {
        return res.status(403).json({ error: 'Not authorized to assign collections to this class' });
      }
    }

    const validVideoIds = Array.isArray(videoIds) ? videoIds.filter(isValidId) : [];
    const collection = await TeacherCollection.create({
      teacher: req.user._id,
      title: String(title).trim(),
      description: String(description).slice(0, 400),
      targetClass: String(targetClass).trim(),
      topicSlugs: Array.isArray(topicSlugs) ? topicSlugs.map((s) => String(s).toLowerCase()) : [],
      videoIds: validVideoIds,
      assignedVocabulary: Array.isArray(assignedVocabulary) ? assignedVocabulary.map((w) => String(w).trim()).filter(Boolean) : [],
      comprehensionPrompt: String(comprehensionPrompt).slice(0, 400),
    });

    res.status(201).json({ collection });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create collection' });
  }
});

router.get('/teacher/students-progress', requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const rawClassFilter = req.query.classFilter;
    const classFilter = rawClassFilter ? String(rawClassFilter).trim() : '';
    const studentQuery = { role: 'student' };

    if (req.user.role === 'teacher' && Array.isArray(req.user.assignedClasses) && req.user.assignedClasses.length > 0) {
      const assigned = req.user.assignedClasses;
      if (classFilter) {
        if (!assigned.map((c) => c.toLowerCase()).includes(String(classFilter).toLowerCase())) {
          return res.status(403).json({ error: 'Not authorized to access students outside your assigned classes' });
        }
        studentQuery.$or = [{ section: classFilter }, { batch: classFilter }];
      } else {
        studentQuery.$or = [{ section: { $in: assigned } }, { batch: { $in: assigned } }];
      }
    } else if (classFilter) {
      studentQuery.$or = [{ section: classFilter }, { batch: classFilter }];
    }

    const students = await User.find(studentQuery).select('name email section batch level xp').limit(100).lean();
    const studentIds = students.map((s) => s._id);
    const progList = await require('../models/discover/LearningProgress')
      .find({ user: { $in: studentIds } })
      .lean();
    const progMap = new Map(progList.map((p) => [String(p.user), p]));

    const rows = students.map((s) => {
      const p = progMap.get(String(s._id));
      return {
        studentId: s._id,
        name: s.name,
        section: s.section || s.batch,
        level: s.level,
        wordsLearnedCount: p?.wordsLearned?.length || 0,
        quizAttempts: p?.quizAttempts || 0,
        speakingAttempts: p?.speakingAttempts || 0,
        discoverXp: p?.xpEarned || 0,
      };
    });

    res.json({ students: rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load student Discover progress' });
  }
});

/* ==========================================================================
   ADMIN ROUTES (Moderation, Sources, Categories, Ingestion, Reports, Analytics)
   ========================================================================== */
router.get('/admin/candidates', requireRole('admin'), async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const candidates = await VideoCandidate.find()
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();
    res.json({ items: candidates, page, limit });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load candidates' });
  }
});

router.get('/admin/moderation', requireRole('admin'), async (req, res) => {
  try {
    const requestedStatus = req.query.status ? String(req.query.status).trim().toUpperCase() : null;
    if (requestedStatus && !Video.STATUSES.includes(requestedStatus)) {
      return res.status(400).json({ error: 'Invalid status filter' });
    }
    const statusFilter = requestedStatus || { $in: ['PENDING', 'NEEDS_REVIEW'] };
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

    const videos = await Video.find({ status: statusFilter })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    const videoIds = videos.map((v) => v._id);
    const [perms, classes, vals] = await Promise.all([
      VideoPermission.find({ video: { $in: videoIds } }).lean(),
      VideoClassification.find({ video: { $in: videoIds } }).lean(),
      VideoValidation.find({ video: { $in: videoIds } }).sort({ validatedAt: -1 }).lean(),
    ]);

    const permMap = new Map(perms.map((p) => [String(p.video), p]));
    const classMap = new Map(classes.map((c) => [String(c.video), c]));
    const valMap = new Map();
    for (const v of vals) {
      if (!valMap.has(String(v.video))) valMap.set(String(v.video), v);
    }

    const items = videos.map((v) => ({
      ...v,
      permission: permMap.get(String(v._id)) || null,
      classification: classMap.get(String(v._id)) || null,
      latestValidation: valMap.get(String(v._id)) || null,
    }));

    res.json({ items, page, limit });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load moderation queue' });
  }
});

router.post('/admin/videos/create', requireRole('admin'), writeLimiter, async (req, res) => {
  try {
    const {
      sourceType = 'lingrow',
      externalId,
      playbackType = 'html5_video',
      playbackRef,
      title,
      description = '',
      creatorName = 'LinGrow Studio',
      durationSeconds = 45,
      aspectRatio = '9:16',
      isVertical = true,
      language = 'en',
      mainCategory = 'education',
      subcategories = [],
      isEnglishLearning = false,
      englishLevel = 'B1',
      hasAuthorizedTranscript = false,
      transcript = '',
      shortFormVerificationMethod = 'lingrow_studio_vertical_asset',
      licenseType = 'lingrow_owned',
      autoApprove = false,
    } = req.body || {};

    if (!externalId || !playbackRef || !title) {
      return res.status(400).json({ error: 'externalId, playbackRef, and title are required' });
    }
    if (!isSafeMediaRef(playbackRef)) {
      return res.status(400).json({ error: 'Unsafe or invalid playbackRef URL' });
    }
    if (!['lingrow', 'institution', 'creator', 'licensed', 'youtube'].includes(sourceType)) {
      return res.status(400).json({ error: 'Invalid sourceType' });
    }
    const parsedDuration = Number(durationSeconds);
    if (!Number.isFinite(parsedDuration)) {
      return res.status(400).json({ error: 'durationSeconds must be a number' });
    }

    const video = await Video.create({
      sourceType,
      externalId: String(externalId).trim(),
      status: 'PENDING',
      playbackType,
      playbackRef: String(playbackRef).trim(),
      title: String(title).trim(),
      description: String(description).slice(0, 2000),
      creatorName: String(creatorName).trim(),
      durationSeconds: parsedDuration,
      aspectRatio,
      isVertical: Boolean(isVertical),
      language: String(language).toLowerCase(),
      mainCategory: String(mainCategory).toLowerCase(),
      subcategories: Array.isArray(subcategories) ? subcategories : [String(mainCategory).toLowerCase()],
      isEnglishLearning: Boolean(isEnglishLearning),
      englishLevel,
      hasAuthorizedTranscript: Boolean(hasAuthorizedTranscript),
      transcript: hasAuthorizedTranscript ? String(transcript).slice(0, 8000) : '',
      createdBy: req.user._id,
    });

    const provider = getProvider(sourceType);
    const sfCheck = provider
      ? await provider.verifyShortFormEligibility({
          durationSeconds: video.durationSeconds,
          isVertical: video.isVertical,
          aspectRatio: video.aspectRatio,
          embedWidth: video.isVertical ? 1080 : 1920,
          embedHeight: video.isVertical ? 1920 : 1080,
        })
      : { eligible: false, method: 'unverified', evidence: {} };

    const perm = await VideoPermission.create({
      video: video._id,
      sourceType,
      permissionVerified: true,
      embedAllowed: true,
      shortFormVerified: sfCheck.eligible,
      shortFormVerificationMethod: sfCheck.eligible ? shortFormVerificationMethod : 'unverified',
      evidence: sfCheck.evidence,
      licenseType,
      verifiedBy: req.user._id,
    });

    const classification = await classifyVideo(video, { useOllama: false });
    const validation = await validateVideoForPublish({
      video,
      permission: perm,
      classification,
      availabilityCheck: { available: true, reason: 'Admin created authorized content' },
      shortFormCheck: sfCheck,
    });

    if (autoApprove && validation.overallPassed) {
      video.status = 'APPROVED';
      video.approvedBy = req.user._id;
      video.approvedAt = new Date();
    } else {
      video.status = validation.recommendedStatus === 'APPROVED' ? 'PENDING' : validation.recommendedStatus;
    }
    await video.save();

    await ContentAuditLog.create({
      actor: req.user._id,
      actorRole: 'admin',
      action: 'VIDEO_CREATED',
      targetType: 'Video',
      targetId: String(video._id),
      details: { sourceType, status: video.status },
    });

    res.status(201).json({ video, validation });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Duplicate video (sourceType + externalId already exists)' });
    }
    res.status(500).json({ error: err.message || 'Failed to create video' });
  }
});

router.post('/admin/videos/:id/approve', requireRole('admin'), writeLimiter, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid video ID' });
    const video = await Video.findById(req.params.id);
    if (!video) return res.status(404).json({ error: 'Video not found' });

    const perm = await VideoPermission.findOne({ video: video._id });
    if (!perm || !perm.permissionVerified || !perm.shortFormVerified) {
      return res.status(400).json({ error: 'Cannot approve video without verified permission and short-form evidence' });
    }

    video.status = 'APPROVED';
    video.pipelineStatus = 'PUBLISHED';
    video.approvedBy = req.user._id;
    video.approvedAt = new Date();
    video.rejectionReason = '';
    await video.save();

    await ContentAuditLog.create({
      actor: req.user._id,
      actorRole: 'admin',
      action: 'VIDEO_APPROVED',
      targetType: 'Video',
      targetId: String(video._id),
      details: { note: req.body?.note || '' },
    });

    res.json({ video });
  } catch (err) {
    res.status(500).json({ error: 'Failed to approve video' });
  }
});

router.post('/admin/videos/:id/reject', requireRole('admin'), writeLimiter, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid video ID' });
    const video = await Video.findById(req.params.id);
    if (!video) return res.status(404).json({ error: 'Video not found' });

    const reason = String(req.body?.reason || 'Rejected by moderator').slice(0, 400);
    video.status = 'REJECTED';
    video.rejectionReason = reason;
    await video.save();

    await ContentAuditLog.create({
      actor: req.user._id,
      actorRole: 'admin',
      action: 'VIDEO_REJECTED',
      targetType: 'Video',
      targetId: String(video._id),
      details: { reason },
    });

    res.json({ video });
  } catch (err) {
    res.status(500).json({ error: 'Failed to reject video' });
  }
});

router.post('/admin/videos/:id/review', requireRole('admin'), writeLimiter, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid video ID' });
    const video = await Video.findByIdAndUpdate(
      req.params.id,
      { $set: { status: 'NEEDS_REVIEW' } },
      { returnDocument: 'after' }
    );
    if (!video) return res.status(404).json({ error: 'Video not found' });

    await ContentAuditLog.create({
      actor: req.user._id,
      actorRole: 'admin',
      action: 'VIDEO_NEEDS_REVIEW',
      targetType: 'Video',
      targetId: String(video._id),
      details: { note: req.body?.note || '' },
    });

    res.json({ video });
  } catch (err) {
    res.status(500).json({ error: 'Failed to mark video for review' });
  }
});

router.get('/admin/sources', requireRole('admin'), async (req, res) => {
  try {
    await ensureDiscoverCatalogSeeded();
    const sources = await VideoSource.find().sort({ sourceType: 1 }).lean();
    const capabilities = getAllProviderCapabilities();
    const capMap = new Map(capabilities.map((c) => [c.sourceType, c]));
    res.json({
      sources: sources.map((s) => ({
        ...s,
        liveCapabilities: capMap.get(s.sourceType) || null,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load sources' });
  }
});

router.post('/admin/sources', requireRole('admin'), writeLimiter, async (req, res) => {
  try {
    const { sourceType, isActive, rateLimitPerMinute, dailyQuotaLimit, scheduleIntervalMs, notes } = req.body || {};
    if (!sourceType) return res.status(400).json({ error: 'sourceType is required' });

    const update = {};
    if (isActive !== undefined) update.isActive = Boolean(isActive);
    if (rateLimitPerMinute !== undefined) update.rateLimitPerMinute = Number(rateLimitPerMinute);
    if (dailyQuotaLimit !== undefined) update.dailyQuotaLimit = Number(dailyQuotaLimit);
    if (scheduleIntervalMs !== undefined) update.scheduleIntervalMs = Number(scheduleIntervalMs);
    if (notes !== undefined) update.notes = String(notes).slice(0, 500);

    const source = await VideoSource.findOneAndUpdate(
      { sourceType },
      { $set: update },
      { returnDocument: 'after', runValidators: true }
    ).lean();
    if (!source) return res.status(404).json({ error: 'Source not found' });

    await ContentAuditLog.create({
      actor: req.user._id,
      actorRole: 'admin',
      action: 'SOURCE_UPDATED',
      targetType: 'VideoSource',
      targetId: sourceType,
      details: update,
    });

    res.json({ source });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update source configuration' });
  }
});

/* Trusted YouTube channel registry (official Atom/RSS polling, no API key).
   Admin-only: students/teachers can never manage discovery sources. */
router.get('/admin/channels', requireRole('admin'), async (req, res) => {
  try {
    const channels = await TrustedChannel.find().sort({ createdAt: -1 }).lean();
    res.json({ channels });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load trusted channels' });
  }
});

/* Admin channel discovery: search public YouTube channels via the official
   Data API so an administrator can inspect real channel identity/relevance
   before explicitly registering (POST /admin/channels). Search results are
   never auto-registered or auto-trusted. */
router.get('/admin/channels/search', requireRole('admin'), async (req, res) => {
  try {
    const cfg = getDiscoverConfig();
    const provider = getProvider('youtube');
    if (!cfg.youtubeDataApiEnabled || !provider || !provider.isConfigured()) {
      return res.status(503).json({ error: 'YouTube Data API is not enabled/configured for channel search' });
    }
    if (cfg.youtubeDailyQuotaBudget > 0) {
      const source = await VideoSource.findOne({ sourceType: 'youtube' }).lean();
      const resetPassed = !source?.quotaResetAt || new Date(source.quotaResetAt) <= new Date();
      const used = resetPassed ? 0 : Number(source?.quotaUsedToday || 0);
      if (used + 100 > cfg.youtubeDailyQuotaBudget) {
        return res.status(503).json({ error: 'Daily YouTube quota budget exhausted; channel search deferred until quota resets' });
      }
    }
    const q = String(req.query.q || '').trim();
    if (!q) return res.status(400).json({ error: 'q query parameter is required' });
    const maxResults = Math.min(Math.max(Number(req.query.maxResults) || 5, 1), 10);
    const found = await provider.searchChannels({ q, maxResults });
    const registered = await TrustedChannel.find({ channelId: { $in: found.map((c) => c.channelId) } })
      .select('channelId isActive')
      .lean();
    const regMap = new Map(registered.map((r) => [r.channelId, r]));
    const channels = found.map((c) => ({ ...c, registered: regMap.has(c.channelId), registeredActive: regMap.get(c.channelId)?.isActive === true }));
    res.json({ channels });
  } catch (err) {
    const safeMsg = String(err.message || 'Channel search failed').replace(/key=[^&\s]+/gi, 'key=***');
    res.status(err.status && err.status >= 400 && err.status < 500 ? err.status : 500).json({ error: safeMsg });
  }
});

/* Quota-efficient trusted-channel uploads discovery (Data API playlistItems). */
router.post('/admin/channels/discover', requireRole('admin'), writeLimiter, async (req, res) => {
  try {
    const perChannel = Math.min(Math.max(Number(req.body?.perChannel) || 50, 1), 50);
    const maxPages = Math.min(Math.max(Number(req.body?.maxPages) || 4, 1), 20);
    const channelIds = Array.isArray(req.body?.channelIds)
      ? req.body.channelIds.map((s) => String(s).trim()).filter((s) => isValidChannelId(s)).slice(0, 20)
      : null;
    const summary = await runTrustedChannelDiscoveryCycle({ actorId: req.user._id, perChannel, channelIds, maxPages });
    res.json({ summary });
  } catch (err) {
    res.status(500).json({ error: 'Failed to run trusted-channel discovery' });
  }
});

router.post('/admin/channels', requireRole('admin'), writeLimiter, async (req, res) => {
  try {
    const { channelId, displayName, interestSlugs = [], category = 'education', language = 'en', region = 'IN', isEnglishChannel = false, pollIntervalMs, notes = '' } = req.body || {};
    if (!isValidChannelId(channelId || '')) {
      return res.status(400).json({ error: 'A valid YouTube channel ID (UC...) is required' });
    }
    if (!displayName || !String(displayName).trim()) {
      return res.status(400).json({ error: 'displayName is required' });
    }
    const existing = await TrustedChannel.findOne({ channelId: String(channelId).trim() });
    if (existing) return res.status(409).json({ error: 'Channel already registered' });

    const channel = await TrustedChannel.create({
      channelId: String(channelId).trim(),
      // Registration by an administrator is the one-time trust decision.
      // Automation stays manual-mode (autoApprove/autoPublish false) until
      // the administrator explicitly enables it via PATCH.
      isTrusted: true,
      displayName: String(displayName).trim().slice(0, 150),
      interestSlugs: Array.isArray(interestSlugs) ? interestSlugs.map((s) => String(s).toLowerCase().trim()).filter(Boolean).slice(0, 10) : [],
      category: String(category).toLowerCase().trim().slice(0, 60) || 'education',
      language: String(language).toLowerCase().trim().slice(0, 5) || 'en',
      region: String(region).toUpperCase().trim().slice(0, 8) || 'IN',
      isEnglishChannel: Boolean(isEnglishChannel),
      ...(pollIntervalMs !== undefined ? { pollIntervalMs: Number(pollIntervalMs) } : {}),
      notes: String(notes).slice(0, 500),
    });
    await ContentAuditLog.create({
      actor: req.user._id, actorRole: 'admin', action: 'SOURCE_UPDATED',
      targetType: 'VideoSource', targetId: channel.channelId,
      details: { op: 'channel_registered', displayName: channel.displayName },
    }).catch(() => {});
    res.status(201).json({ channel });
  } catch (err) {
    res.status(500).json({ error: 'Failed to register trusted channel' });
  }
});

router.patch('/admin/channels/:id', requireRole('admin'), writeLimiter, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid channel id' });
    const existing = await TrustedChannel.findById(req.params.id).lean();
    if (!existing) return res.status(404).json({ error: 'Channel not found' });

    const allowed = {};
    const ops = [];
    const { isActive, displayName, interestSlugs, category, language, isEnglishChannel, pollIntervalMs, notes, isTrusted, autoApproveEnabled, autoPublishEnabled } = req.body || {};
    if (isActive !== undefined) {
      allowed.isActive = Boolean(isActive);
      ops.push({ op: allowed.isActive ? 'channel_resumed' : 'channel_paused' });
    }
    if (displayName !== undefined) allowed.displayName = String(displayName).trim().slice(0, 150);
    if (Array.isArray(interestSlugs)) allowed.interestSlugs = interestSlugs.map((s) => String(s).toLowerCase().trim()).filter(Boolean).slice(0, 10);
    if (category !== undefined) allowed.category = String(category).toLowerCase().trim().slice(0, 60);
    if (language !== undefined) allowed.language = String(language).toLowerCase().trim().slice(0, 5);
    if (isEnglishChannel !== undefined) allowed.isEnglishChannel = Boolean(isEnglishChannel);
    if (pollIntervalMs !== undefined) allowed.pollIntervalMs = Number(pollIntervalMs);
    if (notes !== undefined) allowed.notes = String(notes).slice(0, 500);
    if (isTrusted !== undefined) {
      allowed.isTrusted = Boolean(isTrusted);
      ops.push({ op: allowed.isTrusted ? 'channel_trusted' : 'channel_untrusted' });
      if (!allowed.isTrusted) {
        // Revoking trust immediately disables automation for this channel.
        allowed.autoApproveEnabled = false;
        allowed.autoPublishEnabled = false;
        ops.push({ op: 'auto_approval_disabled', reason: 'channel_untrusted' });
      }
    }
    if (autoApproveEnabled !== undefined) {
      const wants = Boolean(autoApproveEnabled);
      const trustedNow = allowed.isTrusted !== undefined ? allowed.isTrusted : existing.isTrusted === true;
      if (wants && !trustedNow) {
        return res.status(400).json({ error: 'Channel must be trusted before automatic approval can be enabled' });
      }
      allowed.autoApproveEnabled = wants;
      ops.push({ op: wants ? 'auto_approval_enabled' : 'auto_approval_disabled' });
      if (!wants) {
        allowed.autoPublishEnabled = false;
        ops.push({ op: 'auto_publication_disabled', reason: 'auto_approval_disabled' });
      }
    }
    if (autoPublishEnabled !== undefined) {
      const wants = Boolean(autoPublishEnabled);
      const approveNow = allowed.autoApproveEnabled !== undefined ? allowed.autoApproveEnabled : existing.autoApproveEnabled === true;
      if (wants && !approveNow) {
        return res.status(400).json({ error: 'Automatic approval must be enabled before automatic publication' });
      }
      allowed.autoPublishEnabled = wants;
      ops.push({ op: wants ? 'auto_publication_enabled' : 'auto_publication_disabled' });
    }

    const channel = await TrustedChannel.findByIdAndUpdate(req.params.id, { $set: allowed }, { returnDocument: 'after', runValidators: true }).lean();
    if (!channel) return res.status(404).json({ error: 'Channel not found' });
    for (const op of ops) {
      await ContentAuditLog.create({
        actor: req.user._id, actorRole: 'admin', action: 'SOURCE_UPDATED',
        targetType: 'VideoSource', targetId: channel.channelId,
        details: { ...op, channelId: channel.channelId, displayName: channel.displayName },
      }).catch(() => {});
    }
    res.json({ channel });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update trusted channel' });
  }
});

router.get('/admin/channels/:id/history', requireRole('admin'), async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid channel id' });
    const channel = await TrustedChannel.findById(req.params.id).select('channelId displayName').lean();
    if (!channel) return res.status(404).json({ error: 'Channel not found' });
    const history = await ContentAuditLog.find({
      $or: [{ targetId: channel.channelId }, { 'details.channelId': channel.channelId }],
    })
      .sort({ createdAt: -1 })
      .limit(30)
      .select('actorRole action targetType targetId details createdAt')
      .lean();
    res.json({ channel, history });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load channel history' });
  }
});

router.post('/admin/channels/:id/poll', requireRole('admin'), writeLimiter, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid channel id' });
    const channel = await TrustedChannel.findById(req.params.id).lean();
    if (!channel) return res.status(404).json({ error: 'Channel not found' });
    const summary = await runChannelFeedPollingCycle({ actorId: req.user._id, forceChannelIds: [channel.channelId] });
    res.json({ summary });
  } catch (err) {
    res.status(500).json({ error: 'Failed to poll channel feed' });
  }
});

router.get('/admin/quarantine', requireRole('admin'), async (req, res) => {
  try {
    const videos = await Video.find({ pipelineStatus: 'QUARANTINED' })
      .sort({ createdAt: -1 })
      .limit(50)
      .select('sourceType externalId title status pipelineStatus shortFormStatus allocationCategory createdAt rejectionReason')
      .lean();
    res.json({ videos });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load quarantined videos' });
  }
});

router.post('/admin/verification/run', requireRole('admin'), writeLimiter, async (req, res) => {
  try {
    const limit = Math.min(Math.max(Number(req.body?.limit) || 100, 1), 100);
    const summary = await runVerificationSweep({ actorId: req.user._id, limit });
    res.json({ summary });
  } catch (err) {
    res.status(500).json({ error: 'Failed to run verification sweep' });
  }
});

router.get('/admin/jobs', requireRole('admin'), async (req, res) => {
  res.json({ status: getIngestionJobStatus() });
});

router.get('/admin/ingestion/daily-report', requireRole('admin'), async (req, res) => {
  try {
    let date = new Date();
    if (req.query.date !== undefined && req.query.date !== '') {
      date = new Date(String(req.query.date));
      if (Number.isNaN(date.getTime())) {
        return res.status(400).json({ error: 'Invalid date (expected YYYY-MM-DD or ISO timestamp)' });
      }
    }
    const report = await getDailyIngestionReport({ date });
    res.json({ report, jobStatus: getIngestionJobStatus() });
  } catch (err) {
    res.status(500).json({ error: 'Failed to build daily ingestion report' });
  }
});

router.post('/admin/jobs/run', requireRole('admin'), writeLimiter, async (req, res) => {
  try {
    const maxTopics = Math.min(20, Math.max(1, Number(req.body?.maxTopics) || 3));
    const maxPerTopic = Math.min(50, Math.max(1, Number(req.body?.maxPerTopic) || 2));
    const summary = await runDiscoveryCycle({ actorId: req.user._id, maxTopics, maxPerTopic });
    res.json({ summary });
  } catch (err) {
    res.status(500).json({ error: 'Failed to run ingestion job' });
  }
});

router.get('/admin/reports', requireRole('admin'), async (req, res) => {
  try {
    const status = req.query.status ? String(req.query.status).trim().toUpperCase() : 'OPEN';
    if (!['OPEN', 'RESOLVED', 'DISMISSED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid report status filter' });
    }
    const reports = await ContentReport.find({ status })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('video', 'title sourceType status')
      .populate('reporter', 'name email')
      .lean();
    res.json({ items: reports });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load content reports' });
  }
});

router.post('/admin/reports/:id/resolve', requireRole('admin'), writeLimiter, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ error: 'Invalid report ID' });
    const { action = 'RESOLVED', resolutionNote = '', rejectVideo = false } = req.body || {};
    if (!['RESOLVED', 'DISMISSED'].includes(action)) {
      return res.status(400).json({ error: 'action must be RESOLVED or DISMISSED' });
    }

    const report = await ContentReport.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          status: action,
          resolvedBy: req.user._id,
          resolvedAt: new Date(),
          resolutionNote: String(resolutionNote).slice(0, 400),
        },
      },
      { returnDocument: 'after' }
    );
    if (!report) return res.status(404).json({ error: 'Report not found' });

    if (rejectVideo && report.video) {
      await Video.findByIdAndUpdate(report.video, {
        $set: { status: 'REJECTED', rejectionReason: resolutionNote || 'Rejected following user report' },
      });
    }

    await ContentAuditLog.create({
      actor: req.user._id,
      actorRole: 'admin',
      action: 'REPORT_RESOLVED',
      targetType: 'ContentReport',
      targetId: String(report._id),
      details: { action, rejectVideo },
    });

    res.json({ report });
  } catch (err) {
    res.status(500).json({ error: 'Failed to resolve report' });
  }
});

router.post('/admin/interests', requireRole('admin'), writeLimiter, async (req, res) => {
  try {
    const { slug, name, group, description = '', icon = 'bi-stars', keywords = [] } = req.body || {};
    if (!slug || !name || !group) {
      return res.status(400).json({ error: 'slug, name, and group are required' });
    }
    const interest = await Interest.create({
      slug: String(slug).toLowerCase().trim(),
      name: String(name).trim(),
      group,
      description: String(description).slice(0, 240),
      icon,
      keywords: Array.isArray(keywords) ? keywords : [],
      isActive: true,
    });
    await ContentAuditLog.create({
      actor: req.user._id,
      actorRole: 'admin',
      action: 'INTEREST_CREATED',
      targetType: 'Interest',
      targetId: interest.slug,
      details: { name: interest.name, group: interest.group },
    });
    res.status(201).json({ interest });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'Interest slug already exists' });
    if (err.name === 'ValidationError') return res.status(400).json({ error: err.message });
    res.status(500).json({ error: 'Failed to create interest' });
  }
});

router.patch('/admin/interests/:slug', requireRole('admin'), writeLimiter, async (req, res) => {
  try {
    const { isActive, name } = req.body || {};
    const update = {};
    if (isActive !== undefined) update.isActive = Boolean(isActive);
    if (name !== undefined) update.name = String(name).trim();

    const interest = await Interest.findOneAndUpdate(
      { slug: String(req.params.slug).toLowerCase() },
      { $set: update },
      { returnDocument: 'after' }
    ).lean();
    if (!interest) return res.status(404).json({ error: 'Interest not found' });

    await ContentAuditLog.create({
      actor: req.user._id,
      actorRole: 'admin',
      action: 'INTEREST_UPDATED',
      targetType: 'Interest',
      targetId: interest.slug,
      details: update,
    });

    res.json({ interest });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update interest' });
  }
});

router.get('/admin/analytics', requireRole('admin'), async (req, res) => {
  try {
    const [
      totalVideos,
      approvedVideos,
      pendingVideos,
      needsReviewVideos,
      rejectedVideos,
      openReports,
      totalInteractions,
      recentAudit,
    ] = await Promise.all([
      Video.countDocuments(),
      Video.countDocuments({ status: 'APPROVED' }),
      Video.countDocuments({ status: 'PENDING' }),
      Video.countDocuments({ status: 'NEEDS_REVIEW' }),
      Video.countDocuments({ status: 'REJECTED' }),
      ContentReport.countDocuments({ status: 'OPEN' }),
      VideoInteraction.countDocuments(),
      ContentAuditLog.find().sort({ createdAt: -1 }).limit(15).populate('actor', 'name role').lean(),
    ]);

    res.json({
      videos: {
        total: totalVideos,
        approved: approvedVideos,
        pending: pendingVideos,
        needsReview: needsReviewVideos,
        rejected: rejectedVideos,
      },
      openReports,
      totalInteractions,
      recentAudit,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load Discover analytics' });
  }
});

module.exports = router;
