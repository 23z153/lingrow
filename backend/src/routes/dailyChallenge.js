'use strict';

const router = require('express').Router();
const mongoose = require('mongoose');
const DailyVocabularyAssignment = require('../models/DailyVocabularyAssignment');
const {
  getOrAssignDailyWordsForUser,
  completeAssignmentWord,
  submitDailyChallengeQuiz,
  sanitizeAssignmentForStudent,
} = require('../services/vocabularyDistributionService');

/**
 * GET /api/daily-challenge/today
 * Returns today's personalized 5-word Daily Vocabulary Challenge (deterministically assigned & persisted).
 */
router.get('/today', async (req, res) => {
  try {
    const result = await getOrAssignDailyWordsForUser(req.user);
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message, ...(err.code ? { code: err.code } : {}) });
  }
});

/**
 * GET /api/daily-challenge/history
 * Returns the authenticated student's past and current daily vocabulary challenges.
 */
router.get('/history', async (req, res) => {
  try {
    const limit = Math.min(60, Math.max(1, parseInt(req.query.limit, 10) || 30));
    const records = await DailyVocabularyAssignment.find({ userId: req.user._id })
      .sort({ assignmentDate: -1 })
      .limit(limit)
      .populate('assignedWordIds')
      .lean();

    const history = records.map((rec) => sanitizeAssignmentForStudent(rec, rec.assignedWordIds));
    res.json({ history });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/daily-challenge/:id
 * Returns a specific daily challenge assignment owned by the authenticated student.
 */
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid challenge identifier' });
    }
    const assignment = await DailyVocabularyAssignment.findById(req.params.id)
      .populate('assignedWordIds');
    if (!assignment) {
      return res.status(404).json({ error: 'Daily challenge not found' });
    }
    if (String(assignment.userId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Access denied: you cannot access another student\'s daily challenge' });
    }
    res.json({
      available: true,
      assignment: sanitizeAssignmentForStudent(assignment, assignment.assignedWordIds),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/daily-challenge/:id/complete-word
 * Marks one of the 5 assigned words as viewed/learned.
 */
router.post('/:id/complete-word', async (req, res) => {
  try {
    const { wordId, action = 'complete' } = req.body || {};
    if (!wordId) {
      return res.status(400).json({ error: 'wordId is required' });
    }
    const assignment = await completeAssignmentWord({
      assignmentId: req.params.id,
      userId: req.user._id,
      wordId,
      action,
    });
    res.json({ assignment });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message, ...(err.code ? { code: err.code } : {}) });
  }
});

/**
 * POST /api/daily-challenge/:id/submit
 * Submits the 5-question daily vocabulary quiz, awards XP once, records DailyActivity & streaks.
 */
router.post('/:id/submit', async (req, res) => {
  try {
    const { answers } = req.body || {};
    const result = await submitDailyChallengeQuiz({
      assignmentId: req.params.id,
      user: req.user,
      answers,
    });
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message, ...(err.code ? { code: err.code } : {}) });
  }
});

module.exports = router;
