const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const IdiomPhrase = require('../models/IdiomPhrase');
const IdiomProgress = require('../models/IdiomProgress');
const { awardXP, maybeAwardBadge } = require('../services/progressService');
const { diffWords } = require('../services/llmService');
const { scheduleReview, STATES } = require('../services/idiomSrs');
const {
  getScenarios,
  getScenarioById,
  evaluateReply,
} = require('../services/idiomConversationService');

// Helper: Normalize string for comparison
function normalizeText(text) {
  return (text || '').toLowerCase().replace(/[^a-z0-9]/g, ' ').trim().replace(/\s+/g, ' ');
}

// Helper: Calculate speech accuracy from word diffs
function calculateSpeechAccuracy(wordScores) {
  if (!wordScores || !wordScores.length) return 0;
  const points = wordScores.reduce((sum, w) => sum + (w.status === 'good' ? 1 : w.status === 'ok' ? 0.5 : 0), 0);
  return Math.round((points / wordScores.length) * 100);
}

// Helper: Backward-compatible SRS view for progress documents created
// before the 5-state model existed (all new fields have safe defaults).
function srsView(progress) {
  const p = progress || {};
  const state = STATES.includes(p.state)
    ? p.state
    : p.mastery === 'mastered'
    ? 'mastered'
    : p.mastery === 'familiar'
    ? 'familiar'
    : 'new';
  return {
    state,
    intervalDays: p.intervalDays || 0,
    streak: p.streak || 0,
    lapses: p.lapses || 0,
    reviewCount: p.reviewCount || 0,
    easeFactor: p.easeFactor || 2.5,
  };
}

function laterDate(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  return a > b ? a : b;
}

// ==================== GROVE STATS ====================
// GET /api/idioms/stats - Overall user progress stats in the Grove
router.get('/stats', requireAuth, async (req, res) => {
  try {
    const totalExpressions = await IdiomPhrase.countDocuments({ active: true });
    const idiomsCount = await IdiomPhrase.countDocuments({ active: true, type: 'idiom' });
    const phrasalVerbsCount = await IdiomPhrase.countDocuments({ active: true, type: 'phrasal_verb' });

    const progressList = await IdiomProgress.find({ user: req.user._id }).lean();
    let masteredCount = 0;
    let familiarCount = 0;
    let reviewDueCount = 0;
    const states = { new: 0, learning: 0, familiar: 0, strong: 0, mastered: 0 };
    const now = new Date();

    for (const p of progressList) {
      // Legacy rollup (mastery) is kept for backwards compatibility.
      if (p.mastery === 'mastered') masteredCount += 1;
      else if (p.mastery === 'familiar') familiarCount += 1;

      const view = srsView(p);
      states[view.state] += 1;
      if (p.nextReviewDate && p.nextReviewDate <= now) reviewDueCount += 1;
    }

    const tracked = progressList.length;
    const newCount = Math.max(0, totalExpressions - tracked);

    res.json({
      total: totalExpressions,
      mastered: masteredCount,
      familiar: familiarCount,
      new: newCount,
      reviewDue: reviewDueCount,
      idiomsCount,
      phrasalVerbsCount,
      // 5-state breakdown for the redesigned Grove
      states: { ...states, new: states.new + newCount },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== GROUPED PHRASAL VERBS ====================
// GET /api/idioms/grouped-verbs - Grouped phrasal verbs by base verb
router.get('/grouped-verbs', requireAuth, async (req, res) => {
  try {
    const phrasalVerbs = await IdiomPhrase.find({ active: true, type: 'phrasal_verb' }).sort({ baseVerb: 1, expression: 1 }).lean();
    const progressList = await IdiomProgress.find({ user: req.user._id }).lean();
    const progressMap = new Map(progressList.map((p) => [p.expression.toString(), p]));

    const grouped = {};
    for (const pv of phrasalVerbs) {
      const bVerb = (pv.baseVerb || 'other').toLowerCase();
      if (!grouped[bVerb]) {
        grouped[bVerb] = { baseVerb: bVerb, total: 0, mastered: 0, familiar: 0, new: 0, items: [] };
      }
      grouped[bVerb].total += 1;
      const prog = progressMap.get(pv._id.toString());
      const mastery = prog ? prog.mastery : 'new';
      if (mastery === 'mastered') grouped[bVerb].mastered += 1;
      else if (mastery === 'familiar') grouped[bVerb].familiar += 1;
      else grouped[bVerb].new += 1;

      grouped[bVerb].items.push({
        _id: pv._id,
        expression: pv.expression,
        level: pv.level,
        isSeparable: pv.isSeparable,
        separableNote: pv.separableNote,
        mastery,
        state: prog ? srsView(prog).state : 'new',
        multipleMeaningsCount: (pv.multipleMeanings || []).length,
      });
    }

    const result = Object.values(grouped).sort((a, b) => b.total - a.total);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== EXPRESSION LIST ====================
// GET /api/idioms - List expressions with user mastery & filters
// Optional ?fields=summary returns only the fields needed by the Grove
// cards (smaller payload; details are fetched per expression on demand).
router.get('/', requireAuth, async (req, res) => {
  try {
    const { type, level, baseVerb, category, search, mastery, fields } = req.query;
    const filter = { active: true };

    if (type && ['idiom', 'phrasal_verb'].includes(type)) filter.type = type;
    if (level && ['Level 4', 'Level 5'].includes(level)) filter.level = level;
    if (baseVerb) filter.baseVerb = baseVerb.toLowerCase();
    if (category) filter.category = category;
    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { expression: { $regex: q, $options: 'i' } },
        { 'stage1_discover.figurativeMeaning': { $regex: q, $options: 'i' } },
        { 'stage1_discover.scenarioContext': { $regex: q, $options: 'i' } },
      ];
    }

    const expressions = await IdiomPhrase.find(filter).sort({ level: 1, type: 1, expression: 1 }).lean();
    const progressList = await IdiomProgress.find({ user: req.user._id }).lean();
    const progressMap = new Map(progressList.map((p) => [p.expression.toString(), p]));

    const isSummary = fields === 'summary';

    let items = expressions.map((exp) => {
      const p = progressMap.get(exp._id.toString());
      const srs = srsView(p);

      if (isSummary) {
        return {
          _id: exp._id,
          expression: exp.expression,
          type: exp.type,
          level: exp.level,
          category: exp.category,
          baseVerb: exp.baseVerb,
          isSeparable: exp.isSeparable,
          meaning: exp.stage1_discover?.figurativeMeaning || '',
          userProgress: {
            mastery: p?.mastery || 'new',
            state: srs.state,
            nextReviewDate: p?.nextReviewDate || null,
          },
        };
      }

      return {
        _id: exp._id,
        expression: exp.expression,
        type: exp.type,
        level: exp.level,
        category: exp.category,
        baseVerb: exp.baseVerb,
        isSeparable: exp.isSeparable,
        separableNote: exp.separableNote,
        multipleMeanings: exp.multipleMeanings || [],
        stage1_discover: exp.stage1_discover,
        stage2_understand: {
          question: exp.stage2_understand?.question,
          options: exp.stage2_understand?.options,
          // Omitting correctAnswer & explanations until requested/submitted
        },
        stage3_use: {
          fillInBlank: {
            sentence: exp.stage3_use?.fillInBlank?.sentence,
            options: exp.stage3_use?.fillInBlank?.options,
            hint: exp.stage3_use?.fillInBlank?.hint,
          },
          sentenceRewrite: {
            plainSentence: exp.stage3_use?.sentenceRewrite?.plainSentence,
            targetPhrase: exp.stage3_use?.sentenceRewrite?.targetPhrase,
            hint: exp.stage3_use?.sentenceRewrite?.hint,
          },
          speakingPrompt: exp.stage3_use?.speakingPrompt,
        },
        userProgress: {
          mastery: p?.mastery || 'new',
          state: srs.state,
          attempts: p?.attempts || 0,
          stage2Passed: p?.stage2Passed || false,
          stage3Passed: p?.stage3Passed || false,
          lastScore: p?.lastScore || 0,
          nextReviewDate: p?.nextReviewDate || null,
        },
      };
    });

    if (mastery && ['new', 'familiar', 'mastered'].includes(mastery)) {
      items = items.filter((item) => item.userProgress.mastery === mastery);
    }

    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== SINGLE EXPRESSION ====================
// GET /api/idioms/:id - Single expression details.
// Grading keys (MCQ answer, rationale, fill/rewrite answers) are NOT sent
// to the browser; they are only returned by the grading endpoints.
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const exp = await IdiomPhrase.findById(req.params.id);
    if (!exp) return res.status(404).json({ error: 'Expression not found' });

    let progress = await IdiomProgress.findOne({ user: req.user._id, expression: exp._id });
    if (!progress) {
      progress = {
        mastery: 'new',
        state: 'new',
        intervalDays: 0,
        streak: 0,
        lapses: 0,
        reviewCount: 0,
        attempts: 0,
        correctCount: 0,
        stage2Passed: false,
        stage3Passed: false,
        lastScore: 0,
        nextReviewDate: null,
      };
    }

    const safeExpression = {
      _id: exp._id,
      expression: exp.expression,
      type: exp.type,
      level: exp.level,
      category: exp.category,
      baseVerb: exp.baseVerb,
      isSeparable: exp.isSeparable,
      separableNote: exp.separableNote,
      multipleMeanings: exp.multipleMeanings || [],
      stage1_discover: exp.stage1_discover,
      stage2_understand: {
        question: exp.stage2_understand?.question,
        options: exp.stage2_understand?.options,
      },
      stage3_use: {
        fillInBlank: {
          sentence: exp.stage3_use?.fillInBlank?.sentence,
          options: exp.stage3_use?.fillInBlank?.options,
          hint: exp.stage3_use?.fillInBlank?.hint,
        },
        sentenceRewrite: {
          plainSentence: exp.stage3_use?.sentenceRewrite?.plainSentence,
          targetPhrase: exp.stage3_use?.sentenceRewrite?.targetPhrase,
          hint: exp.stage3_use?.sentenceRewrite?.hint,
        },
        speakingPrompt: exp.stage3_use?.speakingPrompt,
      },
    };

    const view = srsView(progress);
    res.json({
      expression: safeExpression,
      progress: typeof progress.toObject === 'function' ? { ...progress.toObject(), ...view } : { ...progress, ...view },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== STAGE 2: UNDERSTAND ====================
// POST /api/idioms/:id/stage2-understand - Submit Stage 2 MCQ
router.post('/:id/stage2-understand', requireAuth, async (req, res) => {
  try {
    const { selectedOption } = req.body;
    if (selectedOption === undefined || selectedOption === null) {
      return res.status(400).json({ error: 'selectedOption index is required' });
    }

    const exp = await IdiomPhrase.findById(req.params.id);
    if (!exp) return res.status(404).json({ error: 'Expression not found' });

    const optionIndex = Number(selectedOption);
    const optionCount = exp.stage2_understand?.options?.length || 0;
    if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= optionCount) {
      return res.status(400).json({ error: 'selectedOption is out of range' });
    }

    const isCorrect = optionIndex === exp.stage2_understand.correctAnswer;
    let progress = await IdiomProgress.findOne({ user: req.user._id, expression: exp._id });
    if (!progress) {
      progress = new IdiomProgress({ user: req.user._id, expression: exp._id, mastery: 'new', attempts: 0 });
    }

    const wasStage2Passed = Boolean(progress.stage2Passed);
    const srsBefore = srsView(progress);

    progress.attempts += 1;
    progress.lastPracticed = new Date();
    progress.history.push({
      stage: 'understand',
      passed: isCorrect,
      score: isCorrect ? 100 : 0,
      date: new Date(),
    });

    let xpEarned = 0;
    if (isCorrect) {
      progress.correctCount += 1;
      progress.stage2Passed = true;
      if (progress.mastery === 'new') progress.mastery = 'familiar';

      // XP is idempotent: only the first successful completion awards it.
      if (!wasStage2Passed) {
        xpEarned = 10;
        await awardXP(req.user, xpEarned);
        await maybeAwardBadge(req.user);
      }
    }

    // SRS: a correct comprehension answer moves a brand-new expression to
    // "learning" with a 1-day review. Repeats of an already-passed MCQ do not
    // advance the schedule further.
    if (isCorrect && !wasStage2Passed) {
      const next = scheduleReview({
        state: srsBefore.state,
        intervalDays: srsBefore.intervalDays,
        streak: srsBefore.streak,
        lapses: srsBefore.lapses,
        score: 100,
        passed: true,
      });
      progress.state = next.state;
      progress.intervalDays = next.intervalDays;
      progress.streak = next.streak;
      progress.lapses = next.lapses;
      progress.nextReviewDate = laterDate(progress.nextReviewDate, new Date(Date.now() + next.nextReviewInDays * 24 * 60 * 60 * 1000));
    }

    await progress.save();

    res.json({
      isCorrect,
      correctAnswer: exp.stage2_understand.correctAnswer,
      explanation: exp.stage2_understand.explanation,
      distractorRationales: exp.stage2_understand.distractorRationales || [],
      mastery: progress.mastery,
      state: srsView(progress).state,
      xpEarned,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== STAGE 3: USE ====================
// POST /api/idioms/:id/stage3-use - Submit Stage 3 Use (Fill in blank + Rewrite + Speech)
router.post('/:id/stage3-use', requireAuth, async (req, res) => {
  try {
    const { fillInBlankAnswer, sentenceRewriteAnswer, spokenTranscript } = req.body;

    // Never grade (or award XP for) an empty submission.
    const hasAnyAnswer =
      String(fillInBlankAnswer || '').trim() ||
      String(sentenceRewriteAnswer || '').trim() ||
      String(spokenTranscript || '').trim();
    if (!hasAnyAnswer) {
      return res.status(400).json({ error: 'Answer at least one part before submitting.' });
    }

    const exp = await IdiomPhrase.findById(req.params.id);
    if (!exp) return res.status(404).json({ error: 'Expression not found' });

    // 1. Evaluate Fill-in-Blank (an empty answer is never correct)
    const expectedFill = normalizeText(exp.stage3_use?.fillInBlank?.correctAnswer);
    const userFill = normalizeText(fillInBlankAnswer);
    const fillCorrect = Boolean(userFill) && (userFill === expectedFill || expectedFill.includes(userFill) || userFill.includes(expectedFill));

    // 2. Evaluate Sentence Rewrite
    const targetPhraseNorm = normalizeText(exp.stage3_use?.sentenceRewrite?.targetPhrase || exp.expression);
    const userRewriteNorm = normalizeText(sentenceRewriteAnswer);
    const rewriteContainsPhrase = Boolean(userRewriteNorm) && userRewriteNorm.includes(targetPhraseNorm);
    const rewriteScore = rewriteContainsPhrase && userRewriteNorm.length > targetPhraseNorm.length ? 100 : rewriteContainsPhrase ? 70 : 30;

    // 3. Evaluate Speech Alignment
    let speechAccuracy = 0;
    let wordScores = [];
    if (spokenTranscript && spokenTranscript.trim()) {
      const refText = exp.stage3_use?.speakingPrompt?.referenceText || exp.expression;
      wordScores = diffWords(refText, spokenTranscript);
      speechAccuracy = calculateSpeechAccuracy(wordScores);
    } else {
      speechAccuracy = 75; // Default baseline when no speech was captured (unchanged behavior)
    }

    // Composite Score (weights preserved: 30 / 40 / 30, pass >= 60)
    const totalScore = Math.round(
      (fillCorrect ? 100 : 0) * 0.3 + rewriteScore * 0.4 + speechAccuracy * 0.3
    );
    const isPassed = totalScore >= 60;

    let progress = await IdiomProgress.findOne({ user: req.user._id, expression: exp._id });
    if (!progress) {
      progress = new IdiomProgress({ user: req.user._id, expression: exp._id, mastery: 'new', attempts: 0 });
    }

    const srsBefore = srsView(progress);
    const previousMastery = progress.mastery;

    progress.attempts += 1;
    progress.lastPracticed = new Date();
    progress.lastScore = totalScore;
    progress.history.push({
      stage: 'use',
      passed: isPassed,
      score: totalScore,
      date: new Date(),
    });

    let xpEarned = 0;

    if (isPassed) {
      progress.correctCount += 1;
      progress.stage3Passed = true;

      // Legacy mastery state transitions (unchanged rules).
      if (progress.mastery === 'new') {
        progress.mastery = 'familiar';
        progress.nextReviewDate = laterDate(progress.nextReviewDate, new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)); // 2 days
      } else if (progress.mastery === 'familiar') {
        if (progress.correctCount >= 2 || totalScore >= 80) {
          progress.mastery = 'mastered';
          progress.nextReviewDate = laterDate(progress.nextReviewDate, new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)); // 7 days
        }
      }

      // 5-state SRS scheduling on top of the legacy fields.
      const next = scheduleReview({
        state: srsBefore.state,
        intervalDays: srsBefore.intervalDays,
        streak: srsBefore.streak,
        lapses: srsBefore.lapses,
        score: totalScore,
        passed: true,
      });
      progress.state = next.state;
      progress.intervalDays = next.intervalDays;
      progress.streak = next.streak;
      progress.lapses = next.lapses;
      progress.reviewCount += 1;
      progress.nextReviewDate = laterDate(progress.nextReviewDate, new Date(Date.now() + next.nextReviewInDays * 24 * 60 * 60 * 1000));

      // XP only when the pass actually advances learning (idempotent).
      const advanced = next.advanced || progress.mastery !== previousMastery;
      if (advanced) {
        xpEarned = Math.round(20 + (totalScore / 100) * 10); // 20-30 XP
        await awardXP(req.user, xpEarned);
        await maybeAwardBadge(req.user);
      }
    } else {
      const next = scheduleReview({
        state: srsBefore.state,
        intervalDays: srsBefore.intervalDays,
        streak: srsBefore.streak,
        lapses: srsBefore.lapses,
        score: totalScore,
        passed: false,
      });
      progress.state = next.state;
      progress.intervalDays = next.intervalDays;
      progress.streak = next.streak;
      progress.lapses = next.lapses;
      progress.nextReviewDate = new Date(Date.now() + next.nextReviewInDays * 24 * 60 * 60 * 1000);
    }

    await progress.save();
    const srsAfter = srsView(progress);

    res.json({
      score: totalScore,
      isPassed,
      fillCorrect,
      expectedFill: exp.stage3_use?.fillInBlank?.correctAnswer,
      rewriteScore,
      expectedRewrite: exp.stage3_use?.sentenceRewrite?.expectedSentence,
      speechAccuracy,
      wordScores,
      previousMastery,
      mastery: progress.mastery,
      state: srsAfter.state,
      intervalDays: srsAfter.intervalDays,
      xpEarned,
      nextReviewDate: progress.nextReviewDate,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== STAGE 4: MASTER (REVIEW) ====================

// Deterministic PRNG so the same expression always produces the same
// recall options on GET and POST (grading never trusts the client).
function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed;
  return function next() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FALLBACK_DISTRACTORS = [
  'A literal, physical action rather than the figurative meaning.',
  'The opposite of what the expression actually means.',
  'An unrelated meaning borrowed from a different expression.',
];

async function buildReviewOptions(exp) {
  const others = await IdiomPhrase.find({ active: true, _id: { $ne: exp._id } })
    .select('expression stage1_discover.figurativeMeaning')
    .sort({ _id: 1 })
    .lean();

  const correct = exp.stage1_discover?.figurativeMeaning || '';
  const seen = new Set([normalizeText(correct)]);
  const pool = [];
  for (const other of others) {
    const text = other.stage1_discover?.figurativeMeaning;
    const key = normalizeText(text);
    if (text && !seen.has(key)) {
      seen.add(key);
      pool.push(text);
    }
  }

  const rnd = mulberry32(hashString(String(exp._id)));
  const picked = [];
  while (picked.length < 3 && pool.length) {
    picked.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  }
  let fallbackIdx = 0;
  while (picked.length < 3) picked.push(FALLBACK_DISTRACTORS[fallbackIdx++ % FALLBACK_DISTRACTORS.length]);

  const options = [correct, ...picked];
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}

// GET /api/idioms/:id/review - Recall challenge for the Master stage
router.get('/:id/review', requireAuth, async (req, res) => {
  try {
    const exp = await IdiomPhrase.findById(req.params.id);
    if (!exp) return res.status(404).json({ error: 'Expression not found' });

    const options = await buildReviewOptions(exp);
    const progress = await IdiomProgress.findOne({ user: req.user._id, expression: exp._id });

    res.json({
      prompt: `What does "${exp.expression}" mean?`,
      expression: exp.expression,
      example: exp.multipleMeanings?.[0]?.example || '',
      options: options.map((text, index) => ({ index, text })),
      progress: srsView(progress),
      nextReviewDate: progress?.nextReviewDate || null,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/idioms/:id/review - Grade the recall challenge & reschedule
router.post('/:id/review', requireAuth, async (req, res) => {
  try {
    const { selectedIndex } = req.body;
    const exp = await IdiomPhrase.findById(req.params.id);
    if (!exp) return res.status(404).json({ error: 'Expression not found' });

    const options = await buildReviewOptions(exp);
    const index = Number(selectedIndex);
    if (!Number.isInteger(index) || index < 0 || index >= options.length) {
      return res.status(400).json({ error: 'selectedIndex is out of range' });
    }

    const correctMeaning = exp.stage1_discover?.figurativeMeaning || '';
    const isCorrect = options[index] === correctMeaning;

    let progress = await IdiomProgress.findOne({ user: req.user._id, expression: exp._id });
    if (!progress) {
      progress = new IdiomProgress({ user: req.user._id, expression: exp._id, mastery: 'new', attempts: 0 });
    }
    const srsBefore = srsView(progress);

    progress.reviewCount += 1;
    progress.lastPracticed = new Date();
    progress.history.push({
      stage: 'review',
      passed: isCorrect,
      score: isCorrect ? 100 : 0,
      date: new Date(),
    });

    const next = scheduleReview({
      state: srsBefore.state,
      intervalDays: srsBefore.intervalDays,
      streak: srsBefore.streak,
      lapses: srsBefore.lapses,
      score: isCorrect ? 100 : 0,
      passed: isCorrect,
    });
    progress.state = next.state;
    progress.intervalDays = next.intervalDays;
    progress.streak = next.streak;
    progress.lapses = next.lapses;
    progress.nextReviewDate = new Date(Date.now() + next.nextReviewInDays * 24 * 60 * 60 * 1000);

    // Keep the legacy mastery summary coherent with an SRS failure.
    if (!isCorrect && progress.mastery === 'mastered' && next.state !== 'mastered') {
      progress.mastery = 'familiar';
    } else if (isCorrect && next.state === 'mastered') {
      progress.mastery = 'mastered';
    }

    await progress.save();

    res.json({
      isCorrect,
      correctMeaning,
      state: next.state,
      advanced: next.advanced,
      dropped: next.dropped,
      intervalDays: next.intervalDays,
      nextReviewDate: progress.nextReviewDate,
      mastery: progress.mastery,
      xpEarned: 0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== GROVE CONVERSATIONS (OPTIONAL PRACTICE) ====================

// GET /api/idioms/:id/conversation/scenarios - Real-life situations
router.get('/:id/conversation/scenarios', requireAuth, async (req, res) => {
  try {
    const exp = await IdiomPhrase.findById(req.params.id).select('expression category stage1_discover.figurativeMeaning type');
    if (!exp) return res.status(404).json({ error: 'Expression not found' });

    res.json({
      expression: { _id: exp._id, expression: exp.expression, type: exp.type, category: exp.category },
      scenarios: getScenarios(exp.category),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/idioms/:id/conversation/reply - Evaluate one conversation turn.
// The AI output is validated server-side; on failure the client receives a
// retryable error and NO score is fabricated.
router.post('/:id/conversation/reply', requireAuth, async (req, res) => {
  try {
    const { scenarioId, studentReply } = req.body;
    const scenario = getScenarioById(scenarioId);
    if (!scenario) return res.status(400).json({ error: 'Unknown conversation scenario' });

    const exp = await IdiomPhrase.findById(req.params.id);
    if (!exp) return res.status(404).json({ error: 'Expression not found' });

    let evaluation;
    try {
      evaluation = await evaluateReply({
        expressionDoc: exp,
        scenario,
        studentReply,
        studentProfile: {
          name: req.user.name,
          level: req.user.level,
          department: req.user.department,
        },
      });
    } catch (err) {
      const status = err.status || 502;
      return res.status(status).json({
        error: err.message,
        code: err.code || 'CONVERSATION_FAILED',
        retryable: err.retryable !== false,
      });
    }

    // Record the outcome in the existing progress history (no mastery change:
    // the optional conversation must not affect the four-stage flow).
    let progress = await IdiomProgress.findOne({ user: req.user._id, expression: exp._id });
    if (!progress) {
      progress = new IdiomProgress({ user: req.user._id, expression: exp._id, mastery: 'new', attempts: 0 });
    }
    progress.lastConversationScore = evaluation.overall;
    progress.history.push({
      stage: 'conversation',
      passed: evaluation.passed,
      score: evaluation.overall,
      date: new Date(),
    });
    if (evaluation.expressionUsed && evaluation.overall >= 80) {
      progress.easeFactor = Math.min(2.8, (progress.easeFactor || 2.5) + 0.05);
    }
    await progress.save();

    res.json({
      ...evaluation,
      scenario: { id: scenario.id, title: scenario.title },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
