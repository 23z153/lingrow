const router = require('express').Router();
const mongoose = require('mongoose');
const { requireAuth } = require('../middleware/auth');
const GrammarTopic = require('../models/GrammarTopic');
const GrammarAttempt = require('../models/GrammarAttempt');
const GrammarProgress = require('../models/GrammarProgress');
const GrammarTestSession = require('../models/GrammarTestSession');
const { awardXP, maybeAwardBadge } = require('../services/progressService');
const { canUserAccessLevel, recordActivityCompletion } = require('../services/progressionEngine');

// Pass mark threshold required to complete a topic and unlock the next topic
const PASS_PERCENT = 50;
// Number of random questions drawn from the topic's question bank per test attempt
const TEST_QUESTION_COUNT = 10;
// A test attempt (and its locked answers) expires after two hours.
const ATTEMPT_TTL_MS = parseInt(process.env.GRAMMAR_ATTEMPT_TTL_MS, 10) || 2 * 60 * 60 * 1000;

/**
 * Picks up to `count` random questions from `pool` using Fisher-Yates shuffle.
 */
function pickRandomQuestions(pool, count = TEST_QUESTION_COUNT) {
  const copy = [...(pool || [])];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

// In-memory cache for static topic metadata (invalidated when topics change)
let cachedTopicMetadata = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 60 * 1000; // 1 minute TTL

async function getCachedTopicMetadata() {
  const now = Date.now();
  if (process.env.NODE_ENV !== 'test' && cachedTopicMetadata && (now - lastCacheTime < CACHE_TTL_MS)) {
    return cachedTopicMetadata;
  }
  const topics = await GrammarTopic.find({})
    .select('title category level unit topicId description ruleSummary videoUrl questionCount')
    .sort({ topicId: 1, createdAt: 1 })
    .lean();
  cachedTopicMetadata = topics;
  lastCacheTime = now;
  return cachedTopicMetadata;
}

function invalidateTopicCache() {
  cachedTopicMetadata = null;
}

/**
 * Normalizes any topic id representation (ObjectId, populated doc, string) to string
 */
function toIdString(id) {
  if (!id) return '';
  if (id._id) return String(id._id);
  return String(id);
}

/**
 * Flexible lookup by MongoDB _id or numeric topicId
 */
async function findTopicByIdOrTopicId(paramId) {
  if (!paramId) return null;
  const idStr = String(paramId).trim();
  if (/^[0-9a-fA-F]{24}$/.test(idStr)) {
    const byId = await GrammarTopic.findById(idStr);
    if (byId) return byId;
  }
  const num = Number(idStr);
  if (!isNaN(num)) {
    const byNum = await GrammarTopic.findOne({ topicId: num });
    if (byNum) return byNum;
  }
  return null;
}

/**
 * Helper to fetch or create user's grammar progress.
 * Fast path: returns cached document immediately if it exists.
 * Migrates existing attempts once on creation so users with prior completions are not locked out.
 */
async function getOrCreateGrammarProgress(userId) {
  let progress = await GrammarProgress.findOne({ userId });
  if (progress) return progress;

  // Find all historical attempts for migration / sync only when initializing a new record
  const pastAttempts = await GrammarAttempt.find({ user: userId }).select('topic score').lean();
  const completedSet = new Set();
  const scores = {};

  for (const a of pastAttempts) {
    if (!a.topic) continue;
    const tid = toIdString(a.topic);
    if (a.score !== undefined && a.score !== null) {
      scores[tid] = Math.max(scores[tid] || 0, a.score);
      if (a.score >= PASS_PERCENT) {
        completedSet.add(tid);
      }
    }
  }

  progress = new GrammarProgress({
    userId,
    completedTopicIds: Array.from(completedSet),
    bestScores: scores,
  });
  await progress.save();
  return progress;
}

/**
 * Checks if a topic is unlocked for a given user progress and sorted topic list.
 * Topic 1 (index 0) is always unlocked.
 * Topic N is unlocked if Topic N-1 is in completedTopicIds.
 */
function checkTopicUnlocked(targetTopicId, allSortedTopics, completedSet) {
  const targetIdStr = toIdString(targetTopicId);
  let index = allSortedTopics.findIndex((t) => toIdString(t._id) === targetIdStr);
  if (index === -1 && !isNaN(Number(targetIdStr))) {
    const num = Number(targetIdStr);
    index = allSortedTopics.findIndex((t) => t.topicId === num);
  }
  if (index === -1) return false;
  if (index === 0) return true; // First topic is always unlocked

  const prevTopic = allSortedTopics[index - 1];
  const prevIdStr = toIdString(prevTopic._id);
  return completedSet.has(prevIdStr);
}

// GET /api/grammar/progress - Current user's progress summary
router.get('/progress', requireAuth, async (req, res) => {
  try {
    const [progress, topics] = await Promise.all([
      getOrCreateGrammarProgress(req.user._id),
      getCachedTopicMetadata(),
    ]);
    const completedTopicIds = progress.completedTopicIds.map(toIdString);

    res.json({
      completedTopicIds,
      bestScores: Object.fromEntries(progress.bestScores || new Map()),
      totalTopics: topics.length,
      completedCount: completedTopicIds.length,
      passPercent: PASS_PERCENT,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/grammar - List all grammar topics with sequential unlock state
router.get('/', requireAuth, async (req, res) => {
  try {
    const [topics, progress] = await Promise.all([
      getCachedTopicMetadata(),
      getOrCreateGrammarProgress(req.user._id),
    ]);

    const completedSet = new Set(progress.completedTopicIds.map(toIdString));

    const result = topics.map((t, idx) => {
      const tid = toIdString(t._id);
      const isCompleted = completedSet.has(tid);
      const isUnlocked = idx === 0 || completedSet.has(toIdString(topics[idx - 1]._id));
      const bestScore = progress.bestScores.get
        ? (progress.bestScores.get(tid) || 0)
        : (progress.bestScores[tid] || 0);
      const prevTopic = idx > 0 ? topics[idx - 1] : null;

      return {
        _id: t._id,
        topicId: t.topicId || idx + 1,
        order: t.topicId || idx + 1,
        title: t.title,
        category: t.category,
        level: t.level,
        unit: t.unit,
        description: t.description,
        ruleSummary: t.ruleSummary,
        videoUrl: t.videoUrl,
        questionCount: t.questionCount || (t.questions && t.questions.length) || 50,
        bestScore,
        completed: isCompleted,
        isCompleted,
        isLocked: !isUnlocked,
        previousTopicTitle: prevTopic ? prevTopic.title : null,
      };
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/grammar/attempts/me - User's grammar attempt history
router.get('/attempts/me', requireAuth, async (req, res) => {
  try {
    const attempts = await GrammarAttempt.find({ user: req.user._id })
      .populate('topic', 'title category level topicId')
      .sort({ createdAt: -1 });
    res.json(attempts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/grammar/:id - Single topic details & questions (locked check)
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const topic = await findTopicByIdOrTopicId(req.params.id);
    if (!topic) return res.status(404).json({ error: 'Grammar topic not found' });

    // Strict level check
    if (req.user.role === 'student' && !canUserAccessLevel(req.user, topic.level)) {
      return res.status(403).json({
        error: `This grammar topic is in the ${topic.level} tier, which is currently locked. Complete previous level activities to unlock.`,
        locked: true,
        requiredLevel: topic.level,
        unlockedLevels: req.user.getUnlockedLevels ? req.user.getUnlockedLevels() : ['Beginner'],
      });
    }

    // Verify sequential unlock
    const allTopics = await GrammarTopic.find({}).sort({ topicId: 1, createdAt: 1 }).select('_id topicId title').lean();
    const progress = await getOrCreateGrammarProgress(req.user._id);
    const completedSet = new Set(progress.completedTopicIds.map(toIdString));

    if (!checkTopicUnlocked(topic._id, allTopics, completedSet)) {
      return res.status(403).json({
        error: 'This topic is locked. Complete the previous topic to unlock it.',
        locked: true,
      });
    }

    res.json(topic);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/grammar/:id/test - Fetch questions test for this topic (locked check)
router.get('/:id/test', requireAuth, async (req, res) => {
  try {
    const topic = await findTopicByIdOrTopicId(req.params.id);
    if (!topic) return res.status(404).json({ error: 'Grammar topic not found' });

    // Strict level check
    if (req.user.role === 'student' && !canUserAccessLevel(req.user, topic.level)) {
      return res.status(403).json({
        error: `This grammar topic is in the ${topic.level} tier, which is currently locked. Complete previous level activities to unlock.`,
        locked: true,
        requiredLevel: topic.level,
        unlockedLevels: req.user.getUnlockedLevels ? req.user.getUnlockedLevels() : ['Beginner'],
      });
    }

    // Verify sequential unlock
    const allTopics = await GrammarTopic.find({}).sort({ topicId: 1, createdAt: 1 }).select('_id topicId title').lean();
    const progress = await getOrCreateGrammarProgress(req.user._id);
    const completedSet = new Set(progress.completedTopicIds.map(toIdString));

    if (!checkTopicUnlocked(topic._id, allTopics, completedSet)) {
      return res.status(403).json({
        error: 'This topic is locked. Complete the previous topic to unlock it.',
        locked: true,
      });
    }

    // Pick 10 random questions from the topic's question pool for each test/retake
    const totalPoolCount = (topic.questions || []).length;
    const questions = pickRandomQuestions(topic.questions, TEST_QUESTION_COUNT);

    const testQuestions = questions.map((q, idx) => ({
      _id: q._id,
      index: idx + 1,
      question: q.question,
      options: q.options,
    }));

    // Server-side attempt: its question list and locked answers are the
    // source of truth for final scoring.
    const session = await GrammarTestSession.create({
      user: req.user._id,
      topic: topic._id,
      questions: questions.map((q) => ({
        questionId: q._id,
        optionCount: (q.options || []).length,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation || '',
      })),
      expiresAt: new Date(Date.now() + ATTEMPT_TTL_MS),
    });

    // Prevent browser caching so retakes always fetch a fresh random draw
    res.set('Cache-Control', 'no-store');
    res.json({
      attemptId: session._id,
      expiresAt: session.expiresAt,
      topicId: topic._id,
      order: topic.topicId,
      title: topic.title,
      category: topic.category,
      level: topic.level,
      videoUrl: topic.videoUrl,
      description: topic.description,
      ruleSummary: topic.ruleSummary,
      passPercent: PASS_PERCENT,
      questionBankTotal: totalPoolCount,
      totalQuestions: testQuestions.length,
      questions: testQuestions,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/grammar/:id/check - Check one answer of an attempt (first check locks it)
router.post('/:id/check', requireAuth, async (req, res) => {
  try {
    const { attemptId, questionId, selectedOption } = req.body || {};
    if (!attemptId || !questionId) {
      return res.status(400).json({ error: 'attemptId and questionId are required' });
    }
    if (!mongoose.Types.ObjectId.isValid(attemptId) || !mongoose.Types.ObjectId.isValid(questionId)) {
      return res.status(400).json({ error: 'Invalid attemptId or questionId' });
    }

    const topic = await findTopicByIdOrTopicId(req.params.id);
    if (!topic) return res.status(404).json({ error: 'Grammar topic not found' });

    if (req.user.role === 'student' && !canUserAccessLevel(req.user, topic.level)) {
      return res.status(403).json({
        error: `This grammar topic is in the ${topic.level} tier, which is currently locked.`,
        locked: true,
        requiredLevel: topic.level,
      });
    }

    const session = await GrammarTestSession.findById(attemptId);
    if (!session) return res.status(404).json({ error: 'Test attempt not found' });
    if (String(session.user) !== String(req.user._id)) {
      return res.status(403).json({ error: 'This test attempt belongs to another user' });
    }
    if (String(session.topic) !== String(topic._id)) {
      return res.status(400).json({ error: 'This test attempt does not belong to the requested topic' });
    }
    if (session.status === 'submitted') {
      return res.status(409).json({ error: 'This test attempt was already submitted', code: 'ATTEMPT_SUBMITTED' });
    }
    if (GrammarTestSession.isExpired(session)) {
      return res.status(410).json({ error: 'This test attempt has expired. Start a new test.', code: 'ATTEMPT_EXPIRED' });
    }

    const entry = session.questions.find((q) => String(q.questionId) === String(questionId));
    if (!entry) {
      return res.status(404).json({ error: 'That question is not part of this attempt', code: 'QUESTION_NOT_IN_ATTEMPT' });
    }

    const option = Number(selectedOption);
    if (selectedOption === null || selectedOption === undefined || selectedOption === '' || !Number.isInteger(option) || option < 0 || option >= entry.optionCount) {
      return res.status(400).json({ error: 'selectedOption is out of range for this question' });
    }

    // Atomic lock: concurrent checks from two tabs can never overwrite the
    // first checked answer. The loser reads the winner's locked result.
    const lockedDoc = await GrammarTestSession.findOneAndUpdate(
      { _id: session._id, questions: { $elemMatch: { questionId: entry.questionId, locked: false } } },
      {
        $set: {
          'questions.$.selectedOption': option,
          'questions.$.isCorrect': option === entry.correctAnswer,
          'questions.$.locked': true,
          'questions.$.lockedAt': new Date(),
        },
      },
      { returnDocument: 'after' }
    );

    const finalDoc = lockedDoc || (await GrammarTestSession.findById(session._id));
    const finalEntry = finalDoc.questions.find((q) => String(q.questionId) === String(questionId));

    return res.json({
      questionId: finalEntry.questionId,
      locked: true,
      isCorrect: finalEntry.isCorrect,
      correctOption: finalEntry.correctAnswer,
      explanation: finalEntry.explanation,
      selectedOption: finalEntry.selectedOption,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/grammar/:id/submit - Evaluate answers & record attempt (locked check)
router.post('/:id/submit', requireAuth, async (req, res) => {
  try {
    const { answers, questionIds, attemptId } = req.body;
    if (!Array.isArray(answers)) {
      return res.status(400).json({ error: 'Answers must be an array of selected option indexes' });
    }

    const topic = await findTopicByIdOrTopicId(req.params.id);
    if (!topic) return res.status(404).json({ error: 'Grammar topic not found' });

    // Strict level check
    if (req.user.role === 'student' && !canUserAccessLevel(req.user, topic.level)) {
      return res.status(403).json({
        error: `This grammar topic is in the ${topic.level} tier, which is currently locked. Complete previous level activities to unlock.`,
        locked: true,
        requiredLevel: topic.level,
        unlockedLevels: req.user.getUnlockedLevels ? req.user.getUnlockedLevels() : ['Beginner'],
      });
    }

    // Verify sequential unlock
    const allTopics = await GrammarTopic.find({}).sort({ topicId: 1, createdAt: 1 }).select('_id topicId title').lean();
    const progress = await getOrCreateGrammarProgress(req.user._id);
    const completedSet = new Set(progress.completedTopicIds.map(toIdString));

    if (!checkTopicUnlocked(topic._id, allTopics, completedSet)) {
      return res.status(403).json({
        error: 'This topic is locked. Complete the previous topic to unlock it.',
        locked: true,
      });
    }

    // Attempt validation. attemptId is optional for legacy clients, but when
    // provided it is the source of truth for the question list and answers.
    let session = null;
    if (attemptId) {
      if (!mongoose.Types.ObjectId.isValid(attemptId)) {
        return res.status(400).json({ error: 'Invalid attemptId' });
      }
      session = await GrammarTestSession.findById(attemptId);
      if (!session) return res.status(404).json({ error: 'Test attempt not found' });
      if (String(session.user) !== String(req.user._id)) {
        return res.status(403).json({ error: 'This test attempt belongs to another user' });
      }
      if (String(session.topic) !== String(topic._id)) {
        return res.status(400).json({ error: 'This test attempt does not belong to the requested topic' });
      }
      if (session.status === 'submitted') {
        return res.status(409).json({ error: 'This test attempt was already submitted', code: 'ATTEMPT_SUBMITTED' });
      }
      if (GrammarTestSession.isExpired(session)) {
        return res.status(410).json({ error: 'This test attempt has expired. Start a new test.', code: 'ATTEMPT_EXPIRED' });
      }
    }

    // Determine target questions and the answers used for scoring.
    // With an attemptId, locked answers always win over browser resubmissions.
    let targetQuestions = topic.questions || [];
    let scoringAnswers = answers;
    if (session) {
      const qMap = new Map((topic.questions || []).map((q) => [toIdString(q._id), q]));
      const entries = session.questions.filter((sq) => qMap.has(toIdString(sq.questionId)));
      targetQuestions = entries.map((sq) => qMap.get(toIdString(sq.questionId)));
      scoringAnswers = entries.map((sq, idx) => {
        if (sq.locked) return sq.selectedOption;
        const submitted = answers[idx] !== undefined ? Number(answers[idx]) : -1;
        return Number.isInteger(submitted) ? submitted : -1;
      });
    } else if (Array.isArray(questionIds) && questionIds.length > 0) {
      targetQuestions = questionIds
        .map((qid) => (topic.questions.id ? topic.questions.id(qid) : topic.questions.find((q) => toIdString(q._id) === toIdString(qid))))
        .filter(Boolean);
    }

    // Locked answers always win, even for legacy submits without an attemptId.
    // Any locked answer in this user's open attempts for the topic overrides
    // whatever the browser sends for that question.
    if (!session) {
      const openSessions = await GrammarTestSession.find({
        user: req.user._id,
        topic: topic._id,
        status: 'in_progress',
        expiresAt: { $gt: new Date() },
      })
        .select('questions')
        .lean();
      const lockedByQuestion = new Map();
      for (const open of openSessions) {
        for (const sq of open.questions || []) {
          if (sq.locked) lockedByQuestion.set(toIdString(sq.questionId), sq.selectedOption);
        }
      }
      if (lockedByQuestion.size) {
        scoringAnswers = targetQuestions.map((q, idx) => {
          const locked = lockedByQuestion.get(toIdString(q._id));
          if (locked !== undefined && locked !== null) return locked;
          return answers[idx] !== undefined ? Number(answers[idx]) : -1;
        });
      }
    }

    let correctCount = 0;
    const evaluatedAnswers = targetQuestions.map((q, idx) => {
      const selectedOption = scoringAnswers[idx] !== undefined ? Number(scoringAnswers[idx]) : -1;
      const isCorrect = selectedOption === q.correctAnswer;
      if (isCorrect) correctCount += 1;
      return {
        questionId: q._id,
        questionText: q.question,
        questionIndex: idx,
        selectedOption,
        isCorrect,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
      };
    });

    const totalQuestions = targetQuestions.length;
    const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const passed = score >= PASS_PERCENT;
    const tidStr = toIdString(topic._id);
    const wasAlreadyCompleted = completedSet.has(tidStr);

    let xpEarned = 0;
    // Award +25 XP only once per topic, on first completion
    if (passed && !wasAlreadyCompleted) {
      xpEarned = 25;
      await awardXP(req.user, xpEarned);
      await maybeAwardBadge(req.user);
    }

    // Update GrammarProgress
    const prevBest = progress.bestScores.get
      ? (progress.bestScores.get(tidStr) || 0)
      : (progress.bestScores[tidStr] || 0);

    if (score > prevBest) {
      if (progress.bestScores.set) {
        progress.bestScores.set(tidStr, score);
      } else {
        progress.bestScores[tidStr] = score;
      }
    }

    if (passed && !wasAlreadyCompleted) {
      progress.completedTopicIds.push(topic._id);
    }
    await progress.save();

    const attempt = new GrammarAttempt({
      user: req.user._id,
      topic: topic._id,
      score,
      correctCount,
      totalQuestions,
      answers: evaluatedAnswers,
      xpEarned,
    });
    await attempt.save();

    if (session) {
      session.status = 'submitted';
      session.submittedAt = new Date();
      session.score = score;
      session.attemptRecord = attempt._id;
      await session.save();
    }

    let progression = null;
    if (passed) {
      progression = await recordActivityCompletion({
        user: req.user,
        activityId: String(topic.topicId || topic._id),
        activityType: 'grammar',
        level: topic.level || 'Beginner',
        category: topic.category || 'grammar',
        score,
        xp: xpEarned,
      }).catch((e) => {
        console.warn('[progression] Grammar record error:', e);
        return null;
      });
    }

    const updatedCompletedIds = progress.completedTopicIds.map(toIdString);
    const progressSummary = {
      completedTopicIds: updatedCompletedIds,
      bestScores: Object.fromEntries(progress.bestScores || new Map()),
      totalTopics: allTopics.length,
      completedCount: updatedCompletedIds.length,
      passPercent: PASS_PERCENT,
    };

    const currentIdx = allTopics.findIndex((t) => toIdString(t._id) === tidStr);
    const nextTopicDoc = currentIdx !== -1 && currentIdx + 1 < allTopics.length ? allTopics[currentIdx + 1] : null;

    res.json({
      attempt,
      evaluatedAnswers,
      score,
      correctCount,
      totalQuestions,
      xpEarned,
      passed,
      isCompleted: passed || wasAlreadyCompleted,
      passPercent: PASS_PERCENT,
      progress: progressSummary,
      nextTopic: nextTopicDoc ? {
        _id: nextTopicDoc._id,
        topicId: nextTopicDoc.topicId,
        title: nextTopicDoc.title,
        unlocked: passed || wasAlreadyCompleted,
      } : null,
      message: passed
        ? (wasAlreadyCompleted ? 'Topic retake completed!' : 'Congratulations! Topic completed and next topic unlocked!')
        : `Score ${score}%. Need ${PASS_PERCENT}% to unlock the next topic. Retry`,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
module.exports.PASS_PERCENT = PASS_PERCENT;
module.exports.TEST_QUESTION_COUNT = TEST_QUESTION_COUNT;
module.exports.invalidateTopicCache = invalidateTopicCache;
