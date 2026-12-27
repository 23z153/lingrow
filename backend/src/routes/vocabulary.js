const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const VocabWord = require('../models/VocabWord');
const VocabProgress = require('../models/VocabProgress');
const { maybeAwardBadge, awardXP } = require('../services/progressService');
const { detectGrammarCorrection } = require('../services/llm2BEngine');
const { buildVocabQuiz } = require('../services/vocabQuizBuilder');
const { canAccess, getUnlockedLevelsForLevel } = require('../config/levelAccess');

router.get('/', requireAuth, async (req, res) => {
  const { level } = req.query;
  const filter = {};
  if (req.user && req.user.role === 'student') {
    const allowedLevels = getUnlockedLevelsForLevel(req.user.level);
    if (level) {
      if (!allowedLevels.includes(level)) {
        return res.status(403).json({
          error: `Vocabulary level ${level} is locked. Requires higher rank.`,
          code: 'LEVEL_LOCKED',
          requiredLevel: level,
        });
      }
      filter.level = level;
    } else {
      filter.level = { $in: allowedLevels };
    }
  } else if (level) {
    filter.level = level;
  }
  const words = await VocabWord.find(filter).sort({ createdAt: 1 });
  const progress = await VocabProgress.find({ user: req.user._id });
  const progressMap = Object.fromEntries(progress.map((p) => [p.word.toString(), p]));
  res.json(words.map((w) => ({ ...w.toObject(), mastered: progressMap[w._id.toString()]?.mastered || false, timesReviewed: progressMap[w._id.toString()]?.timesReviewed || 0 })));
});

// GET /api/vocabulary/daily — Daily Refreshed Set with Varied Assessment Quizzes
router.get('/daily', requireAuth, async (req, res) => {
  try {
    const filter = req.user && req.user.role === 'student'
      ? { level: { $in: getUnlockedLevelsForLevel(req.user.level) } }
      : {};
    const allWords = await VocabWord.find(filter);
    if (!allWords.length) return res.json({ dailyWords: [], quizQuestions: [] });

    // Sample 6 random words for daily refresh
    const shuffled = [...allWords].sort(() => 0.5 - Math.random());
    const dailyWords = shuffled.slice(0, Math.min(6, allWords.length));
    const progress = await VocabProgress.find({ user: req.user._id });
    const progressMap = Object.fromEntries(progress.map((p) => [p.word.toString(), p]));

    // Generate varied assessment quiz questions
    const quizQuestions = buildVocabQuiz(dailyWords, allWords, req.user._id);

    res.json({
      dailyWords: dailyWords.map((w) => ({ ...w.toObject(), mastered: progressMap[w._id.toString()]?.mastered || false })),
      quizQuestions,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/vocabulary/quiz — Generate varied quiz for specific list of word IDs (e.g., after reading flashcards)
router.post('/quiz', requireAuth, async (req, res) => {
  try {
    const levelFilter = req.user && req.user.role === 'student'
      ? { level: { $in: getUnlockedLevelsForLevel(req.user.level) } }
      : {};
    const { wordIds } = req.body;
    let words = [];
    if (Array.isArray(wordIds) && wordIds.length) {
      words = await VocabWord.find({ _id: { $in: wordIds }, ...levelFilter });
    }
    const allWords = await VocabWord.find(levelFilter);
    if (!words.length) {
      words = [...allWords].sort(() => 0.5 - Math.random()).slice(0, 5);
    }

    const quizQuestions = buildVocabQuiz(words, allWords, req.user._id);

    res.json({ quizQuestions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/vocabulary/assessment — Submit Vocabulary Assessment & Earn XP
router.post('/assessment', requireAuth, async (req, res) => {
  try {
    const { wordId, answerType, selectedOption, selectedIndex, correctIndex, spokenSentence, explanation } = req.body;
    if (!wordId) return res.status(400).json({ error: 'wordId is required' });

    const word = await VocabWord.findById(wordId);
    if (!word) return res.status(404).json({ error: 'Word not found' });

    if (req.user && req.user.role === 'student' && word.level && !canAccess(req.user, word.level)) {
      return res.status(403).json({
        error: `This vocabulary word is in the ${word.level} tier, which is currently locked.`,
        code: 'LEVEL_LOCKED',
        requiredLevel: word.level,
      });
    }

    let progress = await VocabProgress.findOne({ user: req.user._id, word: wordId });
    if (!progress) progress = new VocabProgress({ user: req.user._id, word: wordId });

    if (answerType === 'spoken') {
      const cleanSentence = (spokenSentence || '').toLowerCase();
      const containsWord = cleanSentence.includes(word.word.toLowerCase());
      const grammarTip = detectGrammarCorrection(spokenSentence || '');

      let score = 70;
      let feedback = `Good attempt using "${word.word}" in a sentence!`;

      if (containsWord) score += 20;
      if (!grammarTip) score += 10;
      else feedback += ` ${grammarTip}`;

      const isPass = score >= 75;
      const xpEarned = isPass ? 15 : 5;

      progress.timesReviewed += 1;
      if (isPass) progress.mastered = true;
      await progress.save();
      await awardXP(req.user, xpEarned);

      const masteredCount = await VocabProgress.countDocuments({ user: req.user._id, mastered: true });
      if (masteredCount >= 20) await maybeAwardBadge(req.user, 'vocab_master');

      return res.json({
        isCorrect: isPass,
        score,
        xpEarned,
        feedback,
        masteredCount,
      });
    }

    // Varied MCQ Assessment handling
    let isCorrect = false;
    if (selectedIndex !== undefined && correctIndex !== undefined) {
      isCorrect = Number(selectedIndex) === Number(correctIndex);
    } else if (selectedOption !== undefined) {
      isCorrect = selectedOption === word.meaning || selectedOption === word.word;
    }

    const xpEarned = isCorrect ? 10 : 0;

    progress.timesReviewed += 1;
    if (isCorrect) progress.mastered = true;
    await progress.save();

    if (isCorrect) {
      await awardXP(req.user, xpEarned);
    }

    const masteredCount = await VocabProgress.countDocuments({ user: req.user._id, mastered: true });
    if (masteredCount >= 20) await maybeAwardBadge(req.user, 'vocab_master');

    const resultFeedback = isCorrect
      ? `Correct! ${explanation || `"${word.word}" means: ${word.meaning}`}`
      : `Incorrect. ${explanation || `The correct definition for "${word.word}" is: ${word.meaning}`}`;

    res.json({
      isCorrect,
      xpEarned,
      feedback: resultFeedback,
      explanation: explanation || word.meaning,
      masteredCount,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/review', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { known } = req.body;
  const word = await VocabWord.findById(id);
  if (!word) return res.status(404).json({ error: 'Word not found' });

  if (req.user && req.user.role === 'student' && word.level && !canAccess(req.user, word.level)) {
    return res.status(403).json({
      error: `This vocabulary word is in the ${word.level} tier, which is currently locked.`,
      code: 'LEVEL_LOCKED',
      requiredLevel: word.level,
    });
  }

  let progress = await VocabProgress.findOne({ user: req.user._id, word: id });
  if (!progress) progress = new VocabProgress({ user: req.user._id, word: id });
  progress.timesReviewed += 1;
  if (known) progress.mastered = true;
  await progress.save();
  await awardXP(req.user, known ? 5 : 2);

  const masteredCount = await VocabProgress.countDocuments({ user: req.user._id, mastered: true });
  if (masteredCount >= 20) await maybeAwardBadge(req.user, 'vocab_master');

  res.json({ progress, masteredCount });
});

module.exports = router;
