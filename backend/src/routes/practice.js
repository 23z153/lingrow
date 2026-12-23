const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { requireMinXP } = require('../middleware/levelGate');
const Passage = require('../models/Passage');
const ReadAloudAttempt = require('../models/ReadAloudAttempt');
const { scorePronunciation } = require('../services/llmService');
const { awardXP, maybeAwardBadge } = require('../services/progressService');
const { canUserAccessLevel, recordActivityCompletion } = require('../services/progressionEngine');
const { getPersonalizedSpeakingVolcanoPassages } = require('../services/speakingVolcanoScraperService');
const { getDateInTimezone } = require('../services/activityService');
const { getSpeakingVolcanoSchedulerStatus } = require('../services/speakingVolcanoScheduler');
const { transcribePcm16 } = require('../services/localSttService');

// POST /api/practice/transcribe — Local offline Whisper STT fallback for browsers where cloud SpeechRecognition fails
router.post(
  '/transcribe',
  requireAuth,
  express.raw({ type: 'application/octet-stream', limit: '15mb' }),
  async (req, res) => {
    try {
      const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const isPreview = String(req.query.mode || '').toLowerCase() === 'preview';
      const result = await transcribePcm16(buf, { includeTimestamps: !isPreview });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message || 'Local transcription failed' });
    }
  }
);

// GET /api/practice/daily-status — Returns today's daily Speaking Volcano batch date, passage count, and scheduler status
router.get('/daily-status', requireAuth, async (req, res) => {
  try {
    const batchDate = getDateInTimezone(new Date(), req.user.timezone);
    const unlocked = req.user.getUnlockedLevels ? req.user.getUnlockedLevels() : ['Beginner'];
    const targetLevel = unlocked.includes('Advanced') ? 'Advanced' : unlocked.includes('Intermediate') ? 'Intermediate' : 'Beginner';
    const todaysCount = await Passage.countDocuments({
      active: true,
      targetUser: req.user._id,
      level: targetLevel,
      batchDate,
    });
    res.json({
      batchDate,
      timezone: req.user.timezone || 'Asia/Kolkata',
      targetLevel,
      todaysPassagesCount: todaysCount,
      scheduler: getSpeakingVolcanoSchedulerStatus(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/practice/passages — Returns 5 personalized passages scraped from copyright-free sources based on user interests & level
router.get('/passages', requireAuth, requireMinXP(0, 'Read Aloud'), async (req, res) => {
  try {
    const unlocked = req.user.getUnlockedLevels ? req.user.getUnlockedLevels() : ['Beginner'];
    const highestUnlocked = unlocked.includes('Advanced') ? 'Advanced' : unlocked.includes('Intermediate') ? 'Intermediate' : 'Beginner';
    const rawLevel = req.query.level || highestUnlocked;
    const targetLevel = rawLevel.charAt(0).toUpperCase() + rawLevel.slice(1).toLowerCase();
    const refresh = req.query.refresh === '1' || req.query.refresh === 'true';

    // Strict level check if explicitly requested
    if (req.user.role === 'student' && !canUserAccessLevel(req.user, targetLevel)) {
      return res.status(403).json({
        error: `The ${targetLevel} tier is currently locked. Complete previous level activities to unlock.`,
        locked: true,
        requiredLevel: targetLevel,
        unlockedLevels: unlocked,
      });
    }

    const hasUserInterests =
      (Array.isArray(req.user.interests) && req.user.interests.length > 0) ||
      Boolean(req.user.interestsFreeText);

    const shouldPersonalize =
      process.env.NODE_ENV !== 'test' ||
      hasUserInterests ||
      refresh ||
      req.query.personalized === '1';

    let passages = [];
    if (shouldPersonalize) {
      const result = await getPersonalizedSpeakingVolcanoPassages({
        user: req.user,
        targetLevel,
        refresh,
        count: 5,
      });
      passages = result.passages || [];
    }

    // Fallback to general shared passages (never exposing passages targeted to other users)
    if (passages.length < 5) {
      const recentAttempts = await ReadAloudAttempt.find({ user: req.user._id })
        .sort({ createdAt: -1 })
        .limit(15)
        .distinct('passage');

      const alreadyIds = passages.map((p) => p._id);
      const userScope = {
        $or: [
          { targetUser: null },
          { targetUser: { $exists: false } },
          { targetUser: req.user._id },
        ],
      };

      const baseFilter = {
        active: { $ne: false },
        level: targetLevel,
        ...userScope,
      };

      const needed = 5 - passages.length;
      let extra = await Passage.aggregate([
        { $match: { ...baseFilter, _id: { $nin: [...recentAttempts, ...alreadyIds] } } },
        { $sample: { size: needed } },
      ]);

      if (extra.length < needed && passages.length === 0) {
        extra = await Passage.aggregate([
          { $match: baseFilter },
          { $sample: { size: 5 } },
        ]);
      }

      if (extra.length < needed && passages.length === 0) {
        extra = await Passage.aggregate([
          { $match: { active: { $ne: false }, ...userScope } },
          { $sample: { size: 5 } },
        ]);
      }

      passages = [...passages, ...extra].slice(0, 5);
    }

    // Format passages with word count and estimated reading time
    const enriched = passages.map((p) => {
      const words = p.wordCount || p.text.trim().split(/\s+/).length;
      const readingMinutes = Math.max(1, Math.ceil(words / 130));
      return {
        ...p,
        wordCount: words,
        estimatedReadingTime: `~${readingMinutes} min read`,
      };
    });

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/attempts', requireAuth, async (req, res) => {
  try {
    const { passageId, transcript, seconds, speechMetrics } = req.body;
    if (!passageId || !transcript) return res.status(400).json({ error: 'passageId and transcript are required' });

    const passage = await Passage.findById(passageId);
    if (!passage) return res.status(404).json({ error: 'Passage not found' });

    // Strict level check
    if (req.user.role === 'student' && !canUserAccessLevel(req.user, passage.level)) {
      return res.status(403).json({
        error: `This passage is in the ${passage.level} tier, which is currently locked. Complete previous level activities to unlock.`,
        locked: true,
        requiredLevel: passage.level,
        unlockedLevels: req.user.getUnlockedLevels ? req.user.getUnlockedLevels() : ['Beginner'],
      });
    }

    const result = await scorePronunciation({
      referenceText: passage.text,
      transcript,
      seconds: Number(seconds) || 0,
      speechMetrics: speechMetrics || null,
    });

    const attempt = await ReadAloudAttempt.create({
      user: req.user._id,
      passage: passage._id,
      transcript,
      accuracy: result.accuracy,
      pronunciationScore: result.pronunciationScore,
      sentenceFormationScore: result.sentenceFormationScore,
      accentScore: result.accentScore,
      accentClassification: result.accentClassification,
      fluency: result.fluency,
      pace: result.pace,
      wordScores: result.wordScores,
      feedback: result.feedback,
      pronunciationSuggestions: result.pronunciationSuggestions,
      sentenceFormationSuggestions: result.sentenceFormationSuggestions,
      improvements: result.improvements,
      accentTraining: result.accentTraining,
      accentDrills: result.accentDrills,
      ...(result.speechMetrics ? { speechMetrics: result.speechMetrics } : {}),
    });

    const xpGain = Math.round(10 + result.accuracy / 5);
    await awardXP(req.user, xpGain);
    await maybeAwardBadge(req.user, 'first_read_aloud');

    // Central progression engine tracking
    const prog = await recordActivityCompletion({
      user: req.user,
      activityId: passage._id.toString(),
      activityType: 'passage',
      level: passage.level || 'Beginner',
      category: 'read-aloud',
      score: result.accuracy,
      xp: xpGain,
    }).catch((e) => {
      console.warn('[progression] Error recording passage completion:', e);
      return null;
    });

    res.status(201).json({ attempt, xpGain, progression: prog });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/attempts/me', requireAuth, async (req, res) => {
  const attempts = await ReadAloudAttempt.find({ user: req.user._id }).populate('passage').sort({ createdAt: -1 }).limit(50);
  res.json(attempts);
});

module.exports = router;
