'use strict';

const express = require('express');
const mongoose = require('mongoose');
const { requireRole } = require('../middleware/auth');
const User = require('../models/User');
const ReadingPassage = require('../models/ReadingPassage');
const ReadingAttempt = require('../models/ReadingAttempt');
const { computeReadability } = require('../services/readabilityService');
const { getActiveTaxonomy, sanitizeText } = require('../services/interestTaxonomyService');
const {
  clampTier,
  cefrForTier,
  tierFromCefr,
  getBandForTier,
} = require('../config/readingConfig');
const {
  validatePassagePayload,
  generateAndVerifyPassage,
  serializePassageForStudent,
  startPassageAttempt,
  abandonPassageAttempt,
  lookupWord,
  addWordToVocabularyForge,
  submitPassageAttempt,
  flagPassage,
  rateAttemptFeedback,
  getStudentReadingHistory,
  getStudentReadingProgress,
  getTeacherReadingAnalytics,
} = require('../services/readingService');
const {
  computeAdaptiveTier,
  getStudentReadingFeed,
} = require('../services/recommendationService');

const router = express.Router();

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(String(id || ''));
}

// =========================================================================
// STUDENT / SHARED READING ENDPOINTS (JWT + requireOnboarded ONLY)
// =========================================================================

// GET /api/reading/feed — Personalized ~70% interest / ~30% exploration feed
router.get('/feed', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 10;
    const filterInterest = req.query.interest ? String(req.query.interest).trim().toLowerCase() : '';
    const mode = req.query.mode ? String(req.query.mode).trim().toLowerCase() : 'default';
    const lastInterestKey = req.query.lastInterestKey ? String(req.query.lastInterestKey).trim().toLowerCase() : '';
    const tierOverride = req.query.tier !== undefined ? req.query.tier : null;

    const taxonomy = await getActiveTaxonomy();
    const feed = await getStudentReadingFeed({
      user: req.user,
      limit,
      filterInterest,
      mode,
      lastInterestKey,
      tierOverride,
      taxonomy,
    });

    res.json({
      ...feed,
      taxonomy: taxonomy.map((t) => ({
        key: t.key,
        label: t.label,
        icon: t.icon,
        subtopics: t.subtopics,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reading/history — Past reading attempts
router.get('/history', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 20;
    const items = await getStudentReadingHistory(req.user._id, limit);
    res.json({ items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reading/progress — Breakdown by interest, tier, question type & WPM trend
router.get('/progress', async (req, res) => {
  try {
    const [progress, adaptation, taxonomy] = await Promise.all([
      getStudentReadingProgress(req.user._id),
      computeAdaptiveTier(req.user),
      getActiveTaxonomy(),
    ]);

    res.json({
      ...progress,
      currentTier: adaptation.tier,
      cefr: adaptation.cefr,
      linGrowLevel: adaptation.linGrowLevel,
      recentScores: adaptation.recentScores,
      userInterests: req.user.interests || [],
      taxonomy: taxonomy.map((t) => ({ key: t.key, label: t.label, icon: t.icon })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reading/words/:word — Tap-a-word glossary & phonetic lookup
router.get('/words/:word', async (req, res) => {
  try {
    const rawWord = String(req.params.word || '').trim();
    if (!rawWord) return res.status(400).json({ error: 'Word parameter is required.' });

    let passage = null;
    if (req.query.passageId && isValidObjectId(req.query.passageId)) {
      passage = await ReadingPassage.findById(req.query.passageId).lean();
    }

    const attemptId = req.query.attemptId && isValidObjectId(req.query.attemptId)
      ? req.query.attemptId
      : null;

    const result = await lookupWord({
      user: req.user,
      word: rawWord,
      passage,
      attemptId,
    });

    if (!result) return res.status(400).json({ error: 'Invalid word.' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/reading/words/:word/forge — Save tapped word to Vocabulary Forge + WeakWords
router.post('/words/:word/forge', async (req, res) => {
  try {
    const rawWord = String(req.params.word || '').trim();
    const { meaning, exampleSentence } = req.body || {};
    const saved = await addWordToVocabularyForge({
      user: req.user,
      word: rawWord,
      meaning: meaning || '',
      exampleSentence: exampleSentence || '',
    });
    res.status(201).json({
      success: true,
      word: saved.vocab.word,
      vocabId: String(saved.vocab._id),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/reading/passages/:id — Fetch passage WITHOUT answers/explanations for students
router.get('/passages/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid passage ID.' });
    }
    const passage = await ReadingPassage.findById(req.params.id)
      .select('-flags -questions.correctIndex -questions.explanation')
      .lean();
    if (!passage) return res.status(404).json({ error: 'Passage not found.' });

    if (req.user.role === 'student' && passage.status !== 'approved') {
      return res.status(404).json({ error: 'Passage not available.' });
    }

    res.json({ passage: serializePassageForStudent(passage) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/reading/passages/:id/start — Begin reading session & timer
router.post('/passages/:id/start', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid passage ID.' });
    }
    const passage = await ReadingPassage.findById(req.params.id)
      .select('-flags -questions.correctIndex -questions.explanation')
      .lean();
    if (!passage || (req.user.role === 'student' && passage.status !== 'approved')) {
      return res.status(404).json({ error: 'Passage not available.' });
    }

    const attempt = await startPassageAttempt({ user: req.user, passage });
    res.status(201).json({
      attemptId: String(attempt._id),
      passageId: String(passage._id),
      startedAt: attempt.startedAt,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/reading/passages/:id/abandon — Close an exited unsubmitted reading session
router.post('/passages/:id/abandon', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid passage ID.' });
    }
    const attemptId = req.body?.attemptId && isValidObjectId(req.body.attemptId)
      ? req.body.attemptId
      : null;
    const out = await abandonPassageAttempt({
      userId: req.user._id,
      passageId: req.params.id,
      attemptId,
    });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/reading/passages/:id/submit — Server-side grading, WPM, XP, badges, WeakWord & memory
router.post('/passages/:id/submit', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid passage ID.' });
    }
    const passage = await ReadingPassage.findById(req.params.id);
    if (!passage || (req.user.role === 'student' && passage.status !== 'approved')) {
      return res.status(404).json({ error: 'Passage not available.' });
    }

    const { answers, readingTimeSeconds, attemptId, lookedUpWords } = req.body || {};
    if (!Array.isArray(answers)) {
      return res.status(400).json({ error: 'answers array is required.' });
    }

    const result = await submitPassageAttempt({
      user: req.user,
      passage,
      answers,
      readingTimeSeconds: readingTimeSeconds !== undefined ? Number(readingTimeSeconds) : null,
      attemptId: attemptId && isValidObjectId(attemptId) ? attemptId : null,
      lookedUpWords: Array.isArray(lookedUpWords) ? lookedUpWords : [],
    });

    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/reading/passages/:id/flag — Flag a passage for quality review
router.post('/passages/:id/flag', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid passage ID.' });
    }
    const { reason } = req.body || {};
    const updated = await flagPassage({
      userId: req.user._id,
      passageId: req.params.id,
      reason: reason || 'Flagged by reader',
    });
    if (!updated) return res.status(404).json({ error: 'Passage not found.' });
    res.json({
      success: true,
      flagCount: updated.qualityStats.flagCount,
      needsReview: updated.needsReview,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/reading/attempts/:attemptId/feedback — Thumbs up / down on passage quality
router.post('/attempts/:attemptId/feedback', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.attemptId)) {
      return res.status(400).json({ error: 'Invalid attempt ID.' });
    }
    const { thumb } = req.body || {};
    if (!['up', 'down'].includes(thumb)) {
      return res.status(400).json({ error: 'thumb must be "up" or "down".' });
    }
    const out = await rateAttemptFeedback({
      userId: req.user._id,
      attemptId: req.params.attemptId,
      thumb,
    });
    if (!out) return res.status(404).json({ error: 'Attempt not found.' });
    res.json({
      success: true,
      feedbackThumb: out.attempt.feedbackThumb,
      passageStats: out.passageStats,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// =========================================================================
// TEACHER & ADMIN ENDPOINTS (RBAC Protected)
// =========================================================================

// GET /api/reading/analytics — Class reading analytics & declining comprehension alerts
router.get('/analytics', requireRole('teacher', 'admin'), async (req, res) => {
  try {
    let studentIds = null;
    if (req.query.section) {
      const students = await User.find({
        role: 'student',
        section: new RegExp(`^${String(req.query.section).trim()}$`, 'i'),
      })
        .select('_id')
        .lean();
      studentIds = students.map((s) => s._id);
    }

    const [analytics, taxonomy, reviewCount] = await Promise.all([
      getTeacherReadingAnalytics({ studentIds }),
      getActiveTaxonomy(),
      ReadingPassage.countDocuments({
        $or: [{ needsReview: true }, { status: 'draft' }],
      }),
    ]);

    res.json({
      ...analytics,
      pendingReviewCount: reviewCount,
      taxonomy: taxonomy.map((t) => ({ key: t.key, label: t.label, icon: t.icon })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/reading/admin/passages — Library inspector for teachers/admins
router.get('/admin/passages', requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const filter = {};
    if (req.query.status && ['draft', 'approved', 'retired'].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.tier) {
      const t = Number(req.query.tier);
      if (t >= 1 && t <= 5) filter.tier = t;
    }
    if (req.query.interest) {
      filter.interestKeys = String(req.query.interest).trim().toLowerCase();
    }
    if (req.query.source && ['curated', 'ai_generated'].includes(req.query.source)) {
      filter.source = req.query.source;
    }
    if (req.query.needsReview === 'true') {
      filter.needsReview = true;
    }
    if (req.query.flagged === 'true') {
      filter['qualityStats.flagCount'] = { $gt: 0 };
    }
    if (req.query.q) {
      const re = new RegExp(sanitizeText(req.query.q, 80).replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&'), 'i');
      filter.$or = [{ title: re }, { subtopic: re }, { body: re }];
    }

    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 100));
    const passages = await ReadingPassage.find(filter)
      .sort({ needsReview: -1, 'qualityStats.flagCount': -1, updatedAt: -1 })
      .limit(limit)
      .lean();

    res.json({ passages });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/reading/admin/passages — Create a curated passage (sanitized + validated)
router.post('/admin/passages', requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const taxonomy = await getActiveTaxonomy();
    const validKeys = new Set(taxonomy.map((t) => t.key));
    const payload = req.body || {};

    const status = ['draft', 'approved', 'retired'].includes(payload.status) ? payload.status : 'approved';
    // When skipReadabilityBand is NOT requested, validate strictly; teachers authoring drafts/custom may optionally pass relaxed readability if non-draft, wait — enforce validatePassagePayload for quality consistency
    const check = validatePassagePayload(payload, payload.tier || null, payload.interestKeys || [], validKeys);
    if (!check.valid) {
      return res.status(400).json({ error: check.errors.join(' '), details: check.errors });
    }

    const slug = `custom-${check.normalized.interestKeys[0]}-t${check.normalized.tier}-${Date.now().toString(36)}`;
    const passage = await ReadingPassage.create({
      ...check.normalized,
      slug,
      source: 'curated',
      verified: true,
      needsReview: false,
      status,
      createdBy: req.user._id,
    });

    res.status(201).json({ passage });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/reading/admin/passages/:id — Edit an existing passage
router.put('/admin/passages/:id', requireRole('teacher', 'admin'), async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid passage ID.' });
    }
    const existing = await ReadingPassage.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Passage not found.' });

    const payload = req.body || {};
    const taxonomy = await getActiveTaxonomy();
    const validKeys = new Set(taxonomy.map((t) => t.key));

    const merged = {
      title: payload.title !== undefined ? payload.title : existing.title,
      body: payload.body !== undefined ? payload.body : existing.body,
      subtopic: payload.subtopic !== undefined ? payload.subtopic : existing.subtopic,
      interestKeys: payload.interestKeys !== undefined ? payload.interestKeys : existing.interestKeys,
      tier: payload.tier !== undefined ? clampTier(payload.tier) : existing.tier,
      cefr: payload.cefr !== undefined ? payload.cefr : (payload.tier ? cefrForTier(payload.tier) : existing.cefr),
      glossary: payload.glossary !== undefined ? payload.glossary : existing.glossary,
      questions: payload.questions !== undefined ? payload.questions : existing.questions,
    };

    const check = validatePassagePayload(merged, merged.tier, merged.interestKeys, validKeys);
    if (!check.valid) {
      return res.status(400).json({ error: check.errors.join(' '), details: check.errors });
    }

    Object.assign(existing, check.normalized);
    if (payload.status && ['draft', 'approved', 'retired'].includes(payload.status)) {
      existing.status = payload.status;
    }
    if (payload.needsReview !== undefined) {
      existing.needsReview = Boolean(payload.needsReview);
    }
    if (payload.verified !== undefined) {
      existing.verified = Boolean(payload.verified);
    }

    await existing.save();
    res.json({ passage: existing });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PATCH /api/reading/admin/passages/:id/status — Approve, clear review flag, or retire passage
router.patch('/admin/passages/:id/status', requireRole('teacher', 'admin'), async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid passage ID.' });
    }
    const { status, needsReview, verified } = req.body || {};
    if (status && !['draft', 'approved', 'retired'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status value.' });
    }

    const passage = await ReadingPassage.findById(req.params.id);
    if (!passage) return res.status(404).json({ error: 'Passage not found.' });

    if (status) passage.status = status;
    if (needsReview !== undefined) passage.needsReview = Boolean(needsReview);
    else if (status === 'approved' || status === 'retired') passage.needsReview = false;
    if (verified !== undefined) passage.verified = Boolean(verified);
    else if (status === 'approved') passage.verified = true;

    await passage.save();
    res.json({ passage });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/reading/admin/generate — Generate & verify a passage via AI pipeline
router.post('/admin/generate', requireRole('teacher', 'admin'), async (req, res) => {
  try {
    const { interestKey, tier, subtopic } = req.body || {};
    if (!interestKey) {
      return res.status(400).json({ error: 'interestKey is required.' });
    }
    const out = await generateAndVerifyPassage({
      interestKey: String(interestKey).trim().toLowerCase(),
      tier: clampTier(tier || 2),
      subtopic: sanitizeText(subtopic || '', 120),
      createdBy: req.user._id,
    });
    if (!out.ok) {
      return res.status(503).json({
        error: out.errors && out.errors[0] ? out.errors[0] : 'AI generation failed or unavailable.',
        reason: out.reason,
        attempts: out.attempts,
        details: out.errors,
      });
    }
    res.status(201).json({ passage: out.passage, attempts: out.attempts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
