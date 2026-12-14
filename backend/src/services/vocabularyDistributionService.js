'use strict';

const mongoose = require('mongoose');
const User = require('../models/User');
const VocabularyWord = require('../models/VocabularyWord');
const DailyVocabularyAssignment = require('../models/DailyVocabularyAssignment');
const VocabularyRotation = require('../models/VocabularyRotation');
const { ensureCentralVocabularyPool } = require('./wordScraperService');
const {
  getDateInTimezone,
  diffCalendarDays,
  addDaysToDateStr,
  resolveTimezone,
  recordLearningActivity,
} = require('./activityService');
const { awardXP, getDragonEvolution } = require('./progressService');

const WORDS_PER_DAY = 5;
const CYCLE_DAYS = 6;
const ROTATION_EPOCH_DATE = '2026-01-01';
const DAILY_CHALLENGE_XP = 50;

// In-process per-date mutex queue to serialize concurrent allocations cleanly
const dateMutexMap = new Map();

async function withDateLock(key, fn) {
  const prev = dateMutexMap.get(key) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => current);
  dateMutexMap.set(key, chained);

  try {
    await prev;
    return await fn();
  } finally {
    release();
    if (dateMutexMap.get(key) === chained) {
      dateMutexMap.delete(key);
    }
  }
}

function getRotationCoordinates(dateStr) {
  const dayOffset = diffCalendarDays(dateStr, ROTATION_EPOCH_DATE);
  const rotationCycle = Math.max(0, Math.floor(dayOffset / CYCLE_DAYS));
  const cycleDay = ((dayOffset % CYCLE_DAYS) + CYCLE_DAYS) % CYCLE_DAYS;
  return { dayOffset, rotationCycle, cycleDay };
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function escapeRegExp(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildUniqueFourOptions(correctOption, candidateDistractors, fallbackOptions = []) {
  const seen = new Set();
  const options = [];

  const pushUnique = (text) => {
    const clean = String(text || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      options.push(clean);
    }
  };

  pushUnique(correctOption);
  for (const d of candidateDistractors) {
    if (options.length >= 4) break;
    pushUnique(d);
  }
  for (const f of fallbackOptions) {
    if (options.length >= 4) break;
    pushUnique(f);
  }

  let padIdx = 1;
  while (options.length < 4) {
    pushUnique(`Option ${padIdx++}`);
  }

  const shuffled = shuffleArray(options);
  const correctIndex = shuffled.findIndex(
    (opt) => opt.toLowerCase() === String(correctOption).trim().toLowerCase()
  );

  return { options: shuffled, correctIndex };
}

/**
 * Generates exactly 5 varied quiz questions using ONLY the 5 assigned words.
 * Formats:
 *  1. Select the correct meaning (meaning)
 *  2. Fill in the blank (fill_blank)
 *  3. Identify the correct usage (usage)
 *  4. Choose the appropriate synonym (synonym)
 *  5. Select the word matching a given context (context)
 */
function generateFiveQuestionQuiz(assignedWords) {
  if (!Array.isArray(assignedWords) || assignedWords.length !== WORDS_PER_DAY) {
    throw new Error('Exactly 5 assigned words are required to generate the daily quiz.');
  }

  const formatOrder = shuffleArray(['meaning', 'fill_blank', 'usage', 'synonym', 'context']);
  const assignedWordTexts = assignedWords.map((w) => w.word);
  const assignedMeanings = assignedWords.map((w) => w.meaning);

  const questions = assignedWords.map((target, idx) => {
    const fmt = formatOrder[idx];
    const otherWords = assignedWords.filter((w) => String(w._id) !== String(target._id));

    if (fmt === 'meaning') {
      const distractors = shuffleArray(otherWords.map((w) => w.meaning));
      const { options, correctIndex } = buildUniqueFourOptions(target.meaning, distractors, assignedMeanings);
      return {
        wordId: target._id,
        word: target.word,
        type: 'meaning',
        typeLabel: 'Select the Correct Meaning',
        prompt: `What is the meaning of "${target.word}" (${target.partOfSpeech})?`,
        options,
        correctIndex,
        explanation: `"${target.word}" (${target.partOfSpeech}) means: ${target.meaning}`,
      };
    }

    if (fmt === 'fill_blank') {
      const regex = new RegExp(`\\b${escapeRegExp(target.word)}\\b`, 'gi');
      let blanked = String(target.exampleSentence || '').replace(regex, '______');
      if (!blanked.includes('______')) {
        blanked = `In professional communication, a speaker must remain ______ when handling questions.`;
      }
      const distractors = shuffleArray(otherWords.map((w) => w.word));
      const { options, correctIndex } = buildUniqueFourOptions(target.word, distractors, assignedWordTexts);
      return {
        wordId: target._id,
        word: target.word,
        type: 'fill_blank',
        typeLabel: 'Fill in the Blank',
        prompt: `Choose the word that best completes the sentence:\n"${blanked}"`,
        options,
        correctIndex,
        explanation: `The complete sentence is: "${target.exampleSentence}"`,
      };
    }

    if (fmt === 'usage') {
      const correctSentence = target.exampleSentence;
      const wrongSentences = [
        `The cafeteria ran out of ${target.normalizedWord} before lunch because of broken ovens.`,
        `She poured cold ${target.normalizedWord} into her coffee mug before starting the lecture.`,
        `They parked three heavy ${target.normalizedWord} vehicles outside the auditorium.`,
      ];
      const { options, correctIndex } = buildUniqueFourOptions(correctSentence, shuffleArray(wrongSentences));
      return {
        wordId: target._id,
        word: target.word,
        type: 'usage',
        typeLabel: 'Identify Correct Usage',
        prompt: `Which sentence uses the word "${target.word}" accurately and naturally in context?`,
        options,
        correctIndex,
        explanation: `"${correctSentence}" demonstrates accurate usage of "${target.word}" (${target.meaning}).`,
      };
    }

    if (fmt === 'synonym') {
      const primarySynonym =
        Array.isArray(target.synonyms) && target.synonyms.length > 0
          ? target.synonyms[0]
          : target.meaning.split(/[;,]/)[0].trim();
      const synonymFallbacks = [];
      for (const ow of otherWords) {
        if (Array.isArray(ow.antonyms)) synonymFallbacks.push(...ow.antonyms);
        if (Array.isArray(ow.synonyms)) synonymFallbacks.push(...ow.synonyms);
      }
      const targetAntonyms = Array.isArray(target.antonyms) ? target.antonyms : [];
      const distractors = shuffleArray([
        ...targetAntonyms,
        ...synonymFallbacks.filter(
          (s) =>
            s.toLowerCase() !== primarySynonym.toLowerCase() &&
            !(target.synonyms || []).some((ts) => ts.toLowerCase() === s.toLowerCase())
        ),
      ]);
      const { options, correctIndex } = buildUniqueFourOptions(primarySynonym, distractors, [
        'irrelevant',
        'careless',
        'obscure',
        'hesitant',
      ]);
      return {
        wordId: target._id,
        word: target.word,
        type: 'synonym',
        typeLabel: 'Choose the Synonym',
        prompt: `Which option is the closest SYNONYM for "${target.word}"?`,
        options,
        correctIndex,
        explanation: `"${primarySynonym}" is a synonym for "${target.word}", which means: ${target.meaning}`,
      };
    }

    // 'context'
    const wordRegex = new RegExp(`\\b${escapeRegExp(target.word)}\\b`, 'gi');
    const maskedContext = String(target.usageContext || target.explanation || '')
      .replace(wordRegex, 'this word')
      .trim();
    const distractors = shuffleArray(otherWords.map((w) => w.word));
    const { options, correctIndex } = buildUniqueFourOptions(target.word, distractors, assignedWordTexts);
    return {
      wordId: target._id,
      word: target.word,
      type: 'context',
      typeLabel: 'Match the Context',
      prompt: `Which of today's words best fits this communication context?\n"${maskedContext}"`,
      options,
      correctIndex,
      explanation: `"${target.word}" fits this context: ${target.usageContext}`,
    };
  });

  return shuffleArray(questions);
}

/**
 * Formats a VocabularyWord document into the full 10-field card payload.
 */
function formatVocabularyCard(wordDoc, viewedSet = new Set(), completedSet = new Set()) {
  const idStr = String(wordDoc._id);
  return {
    _id: wordDoc._id,
    word: wordDoc.word,
    normalizedWord: wordDoc.normalizedWord,
    phonetic: wordDoc.phonetic,
    pronunciation: wordDoc.pronunciation || '',
    syllabification: wordDoc.syllabification || '',
    partOfSpeech: wordDoc.partOfSpeech,
    meaning: wordDoc.meaning,
    explanation: wordDoc.explanation,
    usageContext: wordDoc.usageContext,
    exampleSentence: wordDoc.exampleSentence,
    synonyms: Array.isArray(wordDoc.synonyms) ? wordDoc.synonyms : [],
    antonyms: Array.isArray(wordDoc.antonyms) ? wordDoc.antonyms : [],
    sourceName: wordDoc.sourceName,
    sourceUrl: wordDoc.sourceUrl,
    licenseInformation: wordDoc.licenseInformation,
    viewed: viewedSet.has(idStr),
    completed: completedSet.has(idStr),
  };
}

/**
 * Sanitizes a DailyVocabularyAssignment for student responses.
 * Never reveals quiz answers or explanations before submission.
 */
function sanitizeAssignmentForStudent(assignmentDoc, populatedWords = null) {
  const rawWords = populatedWords || assignmentDoc.assignedWordIds || [];
  const viewedSet = new Set((assignmentDoc.viewedWords || []).map(String));
  const completedSet = new Set((assignmentDoc.completedWords || []).map(String));
  const isCompleted = assignmentDoc.status === 'completed';

  const words = rawWords.map((w) => formatVocabularyCard(w, viewedSet, completedSet));

  const sanitizedQuestions = (assignmentDoc.quizQuestions || []).map((q, idx) => {
    const base = {
      questionIndex: idx,
      wordId: q.wordId,
      word: q.word,
      type: q.type,
      typeLabel: q.typeLabel,
      prompt: q.prompt,
      options: q.options,
    };
    if (isCompleted) {
      base.correctIndex = q.correctIndex;
      base.explanation = q.explanation;
    }
    return base;
  });

  const completedCount = completedSet.size;
  const quizUnlocked = completedCount >= words.length && words.length === WORDS_PER_DAY;

  return {
    id: assignmentDoc._id,
    _id: assignmentDoc._id,
    assignmentDate: assignmentDoc.assignmentDate,
    rotationCycle: assignmentDoc.rotationCycle,
    cycleDay: assignmentDoc.cycleDay,
    status: assignmentDoc.status,
    readOnly: isCompleted,
    xpReward: DAILY_CHALLENGE_XP,
    xpAwarded: assignmentDoc.xpAwarded || 0,
    completedAt: assignmentDoc.completedAt || null,
    progress: {
      viewedCount: viewedSet.size,
      completedCount,
      totalWords: words.length,
      quizUnlocked,
    },
    words,
    quizQuestions: sanitizedQuestions,
    quizResult: isCompleted ? assignmentDoc.quizResult : null,
  };
}

/**
 * Deterministically selects 5 unreserved, non-repeated words for a student on `assignmentDate`.
 */
function selectFiveDeterministicWords({
  pool,
  studentIndex,
  cycleDay,
  reservedOnDateSet,
  studentCycleWordSet,
}) {
  const numBlocks = Math.floor(pool.length / WORDS_PER_DAY);
  if (numBlocks > 0) {
    const startBlock = ((studentIndex + cycleDay) % numBlocks + numBlocks) % numBlocks;
    for (let offset = 0; offset < numBlocks; offset++) {
      const blockIdx = (startBlock + offset) % numBlocks;
      const slice = pool.slice(blockIdx * WORDS_PER_DAY, blockIdx * WORDS_PER_DAY + WORDS_PER_DAY);
      const valid = slice.every(
        (w) => !reservedOnDateSet.has(String(w._id)) && !studentCycleWordSet.has(String(w._id))
      );
      if (valid && slice.length === WORDS_PER_DAY) {
        return slice;
      }
    }
  }

  // Fallback deterministic scan across individual eligible words (rotated by studentIndex + cycleDay)
  const eligible = pool.filter(
    (w) => !reservedOnDateSet.has(String(w._id)) && !studentCycleWordSet.has(String(w._id))
  );
  if (eligible.length < WORDS_PER_DAY) {
    return null;
  }

  const startPos = ((studentIndex * WORDS_PER_DAY + cycleDay * WORDS_PER_DAY) % eligible.length + eligible.length) % eligible.length;
  const chosen = [];
  for (let i = 0; i < eligible.length && chosen.length < WORDS_PER_DAY; i++) {
    chosen.push(eligible[(startPos + i) % eligible.length]);
  }
  return chosen.length === WORDS_PER_DAY ? chosen : null;
}

/**
 * Gets or deterministically creates the DailyVocabularyAssignment for a user & calendar date.
 * Idempotent, persistent, concurrency-safe, and respects 6-day non-repetition + same-day disjointness.
 */
async function getOrAssignDailyWordsForUser(user, options = {}) {
  const userId = user?._id || user;
  const userDoc = user?.timezone !== undefined ? user : await User.findById(userId);
  if (!userDoc) {
    const err = new Error('User not found');
    err.status = 404;
    throw err;
  }

  const tz = resolveTimezone(options.timezone || userDoc.timezone);
  const assignmentDate =
    options.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(options.dateStr)
      ? options.dateStr
      : getDateInTimezone(new Date(), tz);

  // Fast-path idempotent check
  const existing = await DailyVocabularyAssignment.findOne({ userId: userDoc._id, assignmentDate })
    .populate('assignedWordIds');
  if (existing) {
    return {
      available: true,
      assignment: sanitizeAssignmentForStudent(existing, existing.assignedWordIds),
    };
  }

  return withDateLock(assignmentDate, async () => {
    // Re-check inside lock
    const recheck = await DailyVocabularyAssignment.findOne({ userId: userDoc._id, assignmentDate })
      .populate('assignedWordIds');
    if (recheck) {
      return {
        available: true,
        assignment: sanitizeAssignmentForStudent(recheck, recheck.assignedWordIds),
      };
    }

    const { rotationCycle, cycleDay } = getRotationCoordinates(assignmentDate);

    // Determine cohort size & student's deterministic index
    const activeStudents = await User.find({ role: 'student', status: 'Active' })
      .select('_id')
      .sort({ createdAt: 1, _id: 1 })
      .lean();

    let studentIndex = activeStudents.findIndex((s) => String(s._id) === String(userDoc._id));
    if (studentIndex === -1) {
      studentIndex = activeStudents.length;
    }

    const cohortSize = Math.max(6, activeStudents.length);
    const requiredPoolSize = cohortSize * WORDS_PER_DAY;

    await ensureCentralVocabularyPool({
      minRequired: requiredPoolSize,
      allowBackfill: options.allowBackfill !== undefined ? options.allowBackfill : null,
      allowLiveScrape: options.allowLiveScrape !== undefined ? options.allowLiveScrape : null,
    });

    const pool = await VocabularyWord.find({ active: true }).sort({ createdAt: 1, _id: 1 }).lean();

    // Load words already assigned to THIS student in the current 6-day rotation cycle
    // AND trailing 5 calendar days to strictly prevent repeats across sliding 6-day window too
    const windowStartDate = addDaysToDateStr(assignmentDate, -(CYCLE_DAYS - 1));
    const priorAssignmentsForStudent = await DailyVocabularyAssignment.find({
      userId: userDoc._id,
      assignmentDate: { $ne: assignmentDate },
      $or: [
        { rotationCycle },
        { assignmentDate: { $gte: windowStartDate, $lt: assignmentDate } },
      ],
    })
      .select('assignedWordIds')
      .lean();

    const studentCycleWordSet = new Set();
    for (const pa of priorAssignmentsForStudent) {
      for (const wid of pa.assignedWordIds || []) {
        studentCycleWordSet.add(String(wid));
      }
    }

    // Retry loop for atomic multi-process reservation on VocabularyRotation
    for (let attempt = 0; attempt < 5; attempt++) {
      const [rotationDoc, existingDayAssignments] = await Promise.all([
        VocabularyRotation.findOne({ rotationDate: assignmentDate }).lean(),
        DailyVocabularyAssignment.find({ assignmentDate }).select('assignedWordIds').lean(),
      ]);

      const reservedOnDateSet = new Set((rotationDoc?.reservedWordIds || []).map(String));
      for (const da of existingDayAssignments) {
        for (const wid of da.assignedWordIds || []) {
          reservedOnDateSet.add(String(wid));
        }
      }

      const selectedWords = selectFiveDeterministicWords({
        pool,
        studentIndex,
        cycleDay,
        reservedOnDateSet,
        studentCycleWordSet,
      });

      if (!selectedWords) {
        const eligibleRemaining = pool.filter(
          (w) => !reservedOnDateSet.has(String(w._id)) && !studentCycleWordSet.has(String(w._id))
        ).length;

        try {
          await VocabularyRotation.findOneAndUpdate(
            { rotationDate: assignmentDate },
            {
              $set: { allocationStatus: 'insufficient' },
              $setOnInsert: { rotationDate: assignmentDate, rotationCycle, poolVersion: 1, reservedWordIds: [] },
            },
            { upsert: true }
          );
        } catch (_) {}

        return {
          available: false,
          code: 'INSUFFICIENT_VOCABULARY',
          message:
            'Daily vocabulary pool does not have 5 unique unassigned words left for today. New words will unlock once fetched.',
          requiredCount: WORDS_PER_DAY,
          availableCount: eligibleRemaining,
          assignmentDate,
        };
      }

      const candidateIds = selectedWords.map((w) => w._id);

      // Atomically reserve these 5 wordIds in VocabularyRotation so no concurrent student can claim them
      let reservedOk = false;
      try {
        const updatedRotation = await VocabularyRotation.findOneAndUpdate(
          {
            rotationDate: assignmentDate,
            reservedWordIds: { $nin: candidateIds },
          },
          {
            $addToSet: {
              reservedWordIds: { $each: candidateIds },
              allocations: { userId: userDoc._id, slotIndex: studentIndex, wordIds: candidateIds },
            },
            $set: { allocationStatus: 'ready' },
            $setOnInsert: { rotationDate: assignmentDate, rotationCycle, poolVersion: 1 },
          },
          { upsert: true, new: true }
        );
        if (updatedRotation) reservedOk = true;
      } catch (err) {
        if (err.code === 11000) {
          // Another process concurrently modified/inserted VocabularyRotation with overlapping words; retry
          continue;
        }
        throw err;
      }

      if (!reservedOk) continue;

      const quizQuestions = generateFiveQuestionQuiz(selectedWords);

      try {
        const created = await DailyVocabularyAssignment.create({
          userId: userDoc._id,
          assignmentDate,
          rotationCycle,
          cycleDay,
          poolVersion: 1,
          cohortSize,
          slotIndex: studentIndex,
          assignedWordIds: candidateIds,
          status: 'assigned',
          viewedWords: [],
          completedWords: [],
          quizQuestions,
        });

        return {
          available: true,
          assignment: sanitizeAssignmentForStudent(created, selectedWords),
        };
      } catch (err) {
        if (err.code === 11000) {
          // Concurrent request for the SAME user won the race -> release our tentative reservation if unused & return theirs
          const winner = await DailyVocabularyAssignment.findOne({
            userId: userDoc._id,
            assignmentDate,
          }).populate('assignedWordIds');
          if (winner) {
            const winnerIds = new Set((winner.assignedWordIds || []).map((w) => String(w._id)));
            const toRelease = candidateIds.filter((id) => !winnerIds.has(String(id)));
            if (toRelease.length) {
              await VocabularyRotation.updateOne(
                { rotationDate: assignmentDate },
                { $pullAll: { reservedWordIds: toRelease } }
              ).catch(() => {});
            }
            return {
              available: true,
              assignment: sanitizeAssignmentForStudent(winner, winner.assignedWordIds),
            };
          }
        }
        // Release reserved ids on unexpected error
        await VocabularyRotation.updateOne(
          { rotationDate: assignmentDate },
          { $pullAll: { reservedWordIds: candidateIds } }
        ).catch(() => {});
        throw err;
      }
    }

    const err = new Error('Could not complete atomic vocabulary allocation after retries');
    err.status = 503;
    throw err;
  });
}

/**
 * Marks a word in the student's daily assignment as viewed/completed.
 */
async function completeAssignmentWord({ assignmentId, userId, wordId, action = 'complete' }) {
  if (!mongoose.Types.ObjectId.isValid(assignmentId) || !mongoose.Types.ObjectId.isValid(wordId)) {
    const err = new Error('Invalid assignment or word identifier');
    err.status = 400;
    throw err;
  }

  const assignment = await DailyVocabularyAssignment.findById(assignmentId).populate('assignedWordIds');
  if (!assignment) {
    const err = new Error('Daily challenge assignment not found');
    err.status = 404;
    throw err;
  }

  if (String(assignment.userId) !== String(userId)) {
    const err = new Error('Access denied: you can only access your own daily challenge');
    err.status = 403;
    throw err;
  }

  const belongs = (assignment.assignedWordIds || []).some((w) => String(w._id) === String(wordId));
  if (!belongs) {
    const err = new Error('Word does not belong to this daily challenge');
    err.status = 400;
    throw err;
  }

  const updateOp = {
    $addToSet: {
      viewedWords: wordId,
      ...(action !== 'view' ? { completedWords: wordId } : {}),
    },
  };
  if (assignment.status === 'assigned') {
    updateOp.$set = { status: 'in_progress' };
  }

  const updated = await DailyVocabularyAssignment.findByIdAndUpdate(assignment._id, updateOp, {
    new: true,
  }).populate('assignedWordIds');

  return sanitizeAssignmentForStudent(updated, updated.assignedWordIds);
}

/**
 * Atomically submits the 5-question quiz, awards XP once, records DailyActivity,
 * and recalculates the student's streaks.
 */
async function submitDailyChallengeQuiz({ assignmentId, user, answers }) {
  if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
    const err = new Error('Invalid assignment identifier');
    err.status = 400;
    throw err;
  }

  if (!Array.isArray(answers) || answers.length !== WORDS_PER_DAY) {
    const err = new Error('Exactly 5 answers are required');
    err.status = 400;
    throw err;
  }

  const normalizedAnswers = answers.map((a) => Number(a));
  if (normalizedAnswers.some((a) => !Number.isInteger(a) || a < 0 || a > 3)) {
    const err = new Error('Each answer must be an option index between 0 and 3');
    err.status = 400;
    throw err;
  }

  const existing = await DailyVocabularyAssignment.findById(assignmentId).populate('assignedWordIds');
  if (!existing) {
    const err = new Error('Daily challenge assignment not found');
    err.status = 404;
    throw err;
  }

  if (String(existing.userId) !== String(user._id)) {
    const err = new Error('Access denied: you cannot submit another student\'s challenge');
    err.status = 403;
    throw err;
  }

  if (existing.status === 'completed') {
    const err = new Error('Daily vocabulary challenge has already been completed');
    err.status = 409;
    err.code = 'ALREADY_COMPLETED';
    throw err;
  }

  if ((existing.completedWords || []).length < WORDS_PER_DAY) {
    const err = new Error('Please learn all 5 vocabulary cards before submitting the quiz');
    err.status = 400;
    err.code = 'CARDS_INCOMPLETE';
    throw err;
  }

  let correctCount = 0;
  const results = (existing.quizQuestions || []).map((q, idx) => {
    const selectedOption = normalizedAnswers[idx];
    const isCorrect = selectedOption === q.correctIndex;
    if (isCorrect) correctCount += 1;
    return {
      questionIndex: idx,
      wordId: q.wordId,
      word: q.word,
      selectedOption,
      correctIndex: q.correctIndex,
      isCorrect,
      explanation: q.explanation,
    };
  });

  const score = Math.round((correctCount / WORDS_PER_DAY) * 100);
  const xpAwarded = DAILY_CHALLENGE_XP;
  const completedAt = new Date();
  const quizAttemptId = new mongoose.Types.ObjectId();

  const quizResult = {
    submittedAt: completedAt,
    answers: normalizedAnswers,
    score,
    correctCount,
    totalQuestions: WORDS_PER_DAY,
    xpAwarded,
    results,
  };

  // Atomic guard: only transitions from non-completed to completed once
  const updated = await DailyVocabularyAssignment.findOneAndUpdate(
    {
      _id: existing._id,
      userId: user._id,
      status: { $ne: 'completed' },
    },
    {
      $set: {
        status: 'completed',
        quizAttemptId,
        quizResult,
        xpAwarded,
        completedAt,
      },
    },
    { new: true }
  ).populate('assignedWordIds');

  if (!updated) {
    const err = new Error('Daily vocabulary challenge has already been completed');
    err.status = 409;
    err.code = 'ALREADY_COMPLETED';
    throw err;
  }

  // Award XP once + record qualifying DailyActivity + recalculate streaks
  await awardXP(user, xpAwarded, { skipActivityLog: true });
  const activityRes = await recordLearningActivity({
    user,
    activityDate: updated.assignmentDate,
    xpEarned: xpAwarded,
    wordsLearned: WORDS_PER_DAY,
    challengesCompleted: 1,
    activityType: 'daily_challenge',
    title: `Daily Vocabulary Challenge (${correctCount}/${WORDS_PER_DAY})`,
    dedupeKey: `daily_challenge:${updated.assignmentDate}`,
  });

  return {
    assignment: sanitizeAssignmentForStudent(updated, updated.assignedWordIds),
    quizResult,
    xpAwarded,
    totalXp: user.xp,
    dragon: getDragonEvolution(user.xp || 0),
    streaks: activityRes?.streaks || null,
  };
}

module.exports = {
  WORDS_PER_DAY,
  CYCLE_DAYS,
  DAILY_CHALLENGE_XP,
  getRotationCoordinates,
  generateFiveQuestionQuiz,
  formatVocabularyCard,
  sanitizeAssignmentForStudent,
  getOrAssignDailyWordsForUser,
  completeAssignmentWord,
  submitDailyChallengeQuiz,
};
