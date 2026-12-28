const crypto = require('crypto');
const Exam = require('../models/Exam');
const ExamAttempt = require('../models/ExamAttempt');
const GrammarTopic = require('../models/GrammarTopic');
const GrammarProgress = require('../models/GrammarProgress');
const User = require('../models/User');
const { recordActivityCompletion } = require('./progressionEngine');
const { awardXP } = require('./progressService');

function createServiceError(message, status = 400, code = undefined) {
  const err = new Error(message);
  err.status = status;
  if (code) err.code = code;
  return err;
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function shuffleArray(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeToken(val) {
  return String(val || '').trim().toLowerCase();
}

function normalizeClassList(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const cleaned = String(item || '').trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(cleaned);
    }
  }
  return out;
}

function normalizeStudentIds(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const id of list) {
    const str = String(id || '').trim();
    if (!str || seen.has(str)) continue;
    seen.add(str);
    out.push(str);
  }
  return out;
}

function questionUniqueKey(topicId, q, fallbackIndex = 0) {
  if (q.sourceQuestionId) return String(q.sourceQuestionId);
  if (q._id) return String(q._id);
  if (q.questionId) return `${topicId}:${q.questionId}`;
  return `${topicId}:idx:${fallbackIndex}`;
}

function questionTextKey(text) {
  return String(text || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Checks whether a student belongs to the exam's configured audience.
 */
function studentHasExamAccess(exam, student) {
  if (!student) return false;
  if (student.role !== 'student') return true;

  const audience = exam.audience || { targetType: 'all', classIds: [], studentIds: [] };
  const targetType = audience.targetType || 'all';
  if (targetType === 'all') return true;

  const studentIdStr = String(student._id || student.id || '');
  const explicitStudents = (audience.studentIds || []).map((id) => String(id));
  if (explicitStudents.includes(studentIdStr)) return true;

  const targetClasses = (audience.classIds || [])
    .map(normalizeToken)
    .filter((c) => c && c !== 'all');

  if (targetClasses.length === 0) {
    // Only return true if targetType expects classes fallback and none specified
    return targetType === 'classes' && explicitStudents.length === 0 ? false : false;
  }

  const studentTokens = new Set(
    [
      student.batch,
      student.section,
      ...(Array.isArray(student.assignedClasses) ? student.assignedClasses : []),
    ]
      .map(normalizeToken)
      .filter(Boolean)
  );

  return targetClasses.some((c) => studentTokens.has(c));
}

/**
 * Returns all active student records eligible for this exam.
 */
async function getEligibleStudentsForExam(exam) {
  const students = await User.find(
    { role: 'student', status: { $ne: 'suspended' } },
    'name email batch section assignedClasses department level'
  ).lean();
  return students.filter((s) => studentHasExamAccess(exam, s));
}

/**
 * Lists all GrammarTopics with real question counts grouped by unit.
 */
async function getTopicsSummary() {
  const topics = await GrammarTopic.find(
    {},
    'topicId title unit category level questionCount questions'
  )
    .sort({ topicId: 1 })
    .lean();

  const grouped = {};
  const list = topics.map((t) => {
    const validCount = Array.isArray(t.questions)
      ? t.questions.filter(
          (q) =>
            Array.isArray(q.options) &&
            q.options.length === 4 &&
            Number.isInteger(Number(q.correctAnswer))
        ).length
      : t.questionCount || 0;

    const item = {
      _id: t._id,
      topicId: t.topicId,
      title: t.title,
      unit: t.unit,
      category: t.category,
      level: t.level,
      questionCount: validCount,
    };
    const u = t.unit || t.category || 'General';
    if (!grouped[u]) grouped[u] = [];
    grouped[u].push(item);
    return item;
  });

  return { topics: list, grouped, totalTopics: list.length };
}

/**
 * Draws N non-duplicate MCQ questions from a GrammarTopic excluding already-used keys/texts.
 */
async function drawBankQuestionsForTopic(
  topicId,
  count = 1,
  excludeKeys = new Set(),
  excludeTexts = new Set(),
  marks = 1
) {
  const numTopicId = Number(topicId);
  if (!Number.isFinite(numTopicId) || numTopicId <= 0) {
    throw createServiceError('A valid numeric topicId is required for bank questions.', 400);
  }
  const requestedCount = Math.max(1, Math.min(100, Number(count) || 1));

  const topic = await GrammarTopic.findOne({ topicId: numTopicId }).lean();
  if (!topic) {
    throw createServiceError(`Grammar topic #${numTopicId} not found.`, 404);
  }

  const available = [];
  const rawQuestions = Array.isArray(topic.questions) ? topic.questions : [];
  for (let i = 0; i < rawQuestions.length; i += 1) {
    const q = rawQuestions[i];
    const correctIdx = Number(q.correctAnswer);
    if (
      !q ||
      typeof q.question !== 'string' ||
      !q.question.trim() ||
      !Array.isArray(q.options) ||
      q.options.length !== 4 ||
      q.options.some((o) => typeof o !== 'string' || !o.trim()) ||
      !Number.isInteger(correctIdx) ||
      correctIdx < 0 ||
      correctIdx > 3
    ) {
      continue;
    }
    const key = questionUniqueKey(topic.topicId, q, i);
    const tKey = questionTextKey(q.question);
    if (excludeKeys.has(key) || excludeTexts.has(tKey)) continue;
    available.push({ q, key, tKey, correctIdx });
  }

  if (available.length < requestedCount) {
    throw createServiceError(
      `Topic #${topic.topicId} ("${topic.title}") only has ${available.length} unused valid question(s); cannot draw ${requestedCount}.`,
      400
    );
  }

  const chosen = shuffleArray(available).slice(0, requestedCount);
  const parsedMarks = Number.isFinite(Number(marks)) && Number(marks) >= 0 ? Number(marks) : 1;

  return chosen.map(({ q, key, tKey, correctIdx }) => {
    excludeKeys.add(key);
    excludeTexts.add(tKey);
    return {
      slotId: crypto.randomBytes(6).toString('hex'),
      sourceType: 'bank',
      topicId: topic.topicId,
      topicTitle: topic.title,
      topicMongoId: topic._id,
      sourceQuestionId: key,
      text: q.question.trim(),
      options: q.options.map((o) => o.trim()),
      correctIndex: correctIdx,
      explanation: String(q.explanation || '').trim(),
      marks: parsedMarks,
    };
  });
}

/**
 * Resolves and validates mixed bank + custom question slots.
 * Guarantees no duplicate bank questions inside an exam and rejects invalid custom questions.
 */
async function resolveAndValidateSlots(rawSlots, defaultMarks = 1) {
  if (!Array.isArray(rawSlots)) {
    throw createServiceError('questions / slots must be an array.', 400);
  }

  const resolved = [];
  const usedKeys = new Set();
  const usedTexts = new Set();
  const baseMarks = Number.isFinite(Number(defaultMarks)) && Number(defaultMarks) >= 0
    ? Number(defaultMarks)
    : 1;

  for (let i = 0; i < rawSlots.length; i += 1) {
    const slot = rawSlots[i];
    if (!slot || typeof slot !== 'object') {
      throw createServiceError(`Question slot #${i + 1} is invalid.`, 400);
    }

    const sourceType = slot.sourceType;
    if (!['bank', 'custom'].includes(sourceType)) {
      throw createServiceError(`Question slot #${i + 1} has invalid sourceType "${sourceType}".`, 400);
    }

    const slotMarks =
      slot.marks !== undefined && slot.marks !== null && slot.marks !== ''
        ? Number(slot.marks)
        : baseMarks;
    if (!Number.isFinite(slotMarks) || slotMarks < 0) {
      throw createServiceError(`Question slot #${i + 1} has invalid marks.`, 400);
    }

    if (sourceType === 'custom') {
      const text = typeof slot.text === 'string' ? slot.text.trim() : '';
      if (!text) {
        throw createServiceError(`Custom question #${i + 1} requires question text.`, 400);
      }
      if (!Array.isArray(slot.options) || slot.options.length !== 4) {
        throw createServiceError(`Custom question #${i + 1} must have exactly 4 options (A-D).`, 400);
      }
      const cleanOptions = slot.options.map((o) => (typeof o === 'string' ? o.trim() : ''));
      if (cleanOptions.some((o) => !o)) {
        throw createServiceError(`Custom question #${i + 1} cannot have blank options.`, 400);
      }
      if (
        slot.correctIndex === undefined ||
        slot.correctIndex === null ||
        slot.correctIndex === ''
      ) {
        throw createServiceError(
          `Custom question #${i + 1} requires a correct answer (correctIndex 0-3).`,
          400,
          'MISSING_CORRECT_ANSWER'
        );
      }
      const correctIndex = Number(slot.correctIndex);
      if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
        throw createServiceError(
          `Custom question #${i + 1} has invalid correctIndex (must be integer 0-3).`,
          400,
          'INVALID_CORRECT_ANSWER'
        );
      }

      resolved.push({
        slotId: slot.slotId ? String(slot.slotId) : crypto.randomBytes(6).toString('hex'),
        sourceType: 'custom',
        topicId: null,
        topicTitle: '',
        topicMongoId: null,
        sourceQuestionId: null,
        text,
        options: cleanOptions,
        correctIndex,
        explanation: typeof slot.explanation === 'string' ? slot.explanation.trim() : '',
        marks: slotMarks,
      });
      continue;
    }

    // Bank slot: either concrete pre-drawn snapshot or draw instruction { topicId, count }
    const hasResolvedContent =
      typeof slot.text === 'string' &&
      slot.text.trim().length > 0 &&
      Array.isArray(slot.options) &&
      slot.options.length === 4 &&
      slot.correctIndex !== undefined &&
      slot.correctIndex !== null &&
      slot.correctIndex !== '';

    if (hasResolvedContent && (!slot.count || Number(slot.count) === 1)) {
      const correctIndex = Number(slot.correctIndex);
      if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
        throw createServiceError(`Bank slot #${i + 1} has invalid correctIndex.`, 400);
      }
      const cleanOptions = slot.options.map((o) => String(o || '').trim());
      if (cleanOptions.some((o) => !o)) {
        throw createServiceError(`Bank slot #${i + 1} has blank options.`, 400);
      }
      const key = slot.sourceQuestionId
        ? String(slot.sourceQuestionId)
        : `bank:${slot.topicId}:${questionTextKey(slot.text)}`;
      const tKey = questionTextKey(slot.text);
      if (usedKeys.has(key) || usedTexts.has(tKey)) {
        throw createServiceError(
          `Duplicate bank question detected in exam ("${slot.text.slice(0, 60)}").`,
          400,
          'DUPLICATE_BANK_QUESTION'
        );
      }
      usedKeys.add(key);
      usedTexts.add(tKey);

      resolved.push({
        slotId: slot.slotId ? String(slot.slotId) : crypto.randomBytes(6).toString('hex'),
        sourceType: 'bank',
        topicId: slot.topicId ? Number(slot.topicId) : null,
        topicTitle: String(slot.topicTitle || '').trim(),
        topicMongoId: slot.topicMongoId || null,
        sourceQuestionId: key,
        text: slot.text.trim(),
        options: cleanOptions,
        correctIndex,
        explanation: typeof slot.explanation === 'string' ? slot.explanation.trim() : '',
        marks: slotMarks,
      });
    } else {
      const count = slot.count ? Number(slot.count) : 1;
      const drawn = await drawBankQuestionsForTopic(
        slot.topicId,
        count,
        usedKeys,
        usedTexts,
        slotMarks
      );
      if (drawn.length === 1 && slot.slotId) {
        drawn[0].slotId = String(slot.slotId);
      }
      resolved.push(...drawn);
    }
  }

  return resolved;
}

/**
 * Validates and builds clean Exam fields from teacher input.
 */
async function validateAndBuildExamFields(body, existingExam = null) {
  const title =
    body.title !== undefined ? String(body.title || '').trim() : existingExam?.title || '';
  if (!title) {
    throw createServiceError('Exam title is required.', 400);
  }

  const instructions =
    body.instructions !== undefined
      ? String(body.instructions || '').trim()
      : existingExam?.instructions || '';

  const rawAudience = body.audience || {};
  const classIds =
    rawAudience.classIds !== undefined
      ? normalizeClassList(rawAudience.classIds)
      : existingExam?.audience?.classIds || [];
  const studentIds =
    rawAudience.studentIds !== undefined
      ? normalizeStudentIds(rawAudience.studentIds)
      : (existingExam?.audience?.studentIds || []).map((id) => String(id));

  let targetType = rawAudience.targetType || existingExam?.audience?.targetType;
  if (!['all', 'classes', 'students', 'mixed'].includes(targetType)) {
    if (classIds.length > 0 && studentIds.length > 0) targetType = 'mixed';
    else if (classIds.length > 0) targetType = 'classes';
    else if (studentIds.length > 0) targetType = 'students';
    else targetType = 'all';
  }
  if (targetType === 'classes' && classIds.length === 0 && studentIds.length === 0) {
    throw createServiceError('Select at least one target class or switch audience to All Students.', 400);
  }
  if (targetType === 'students' && studentIds.length === 0 && classIds.length === 0) {
    throw createServiceError('Select at least one student or switch audience to All Students.', 400);
  }

  const rawSettings = body.settings || {};
  const prevSettings = existingExam?.settings || {};

  const durationMinutes = Number(
    rawSettings.durationMinutes ?? body.durationMinutes ?? prevSettings.durationMinutes ?? 30
  );
  if (!Number.isFinite(durationMinutes) || durationMinutes < 1 || durationMinutes > 300) {
    throw createServiceError('Duration must be between 1 and 300 minutes.', 400);
  }

  let passMark =
    rawSettings.passMark !== undefined
      ? rawSettings.passMark
      : body.passMark !== undefined
        ? body.passMark
        : prevSettings.passMark ?? null;
  if (passMark === '' || passMark === undefined) passMark = null;
  if (passMark !== null) {
    passMark = Number(passMark);
    if (!Number.isFinite(passMark) || passMark < 0 || passMark > 100) {
      throw createServiceError('Pass mark must be a percentage between 0 and 100.', 400);
    }
  }

  const defaultMarksPerQuestion = Number(
    rawSettings.defaultMarksPerQuestion ?? prevSettings.defaultMarksPerQuestion ?? 1
  );
  if (!Number.isFinite(defaultMarksPerQuestion) || defaultMarksPerQuestion < 0.25) {
    throw createServiceError('Default marks per question must be at least 0.25.', 400);
  }

  const rawNeg = rawSettings.negativeMarking || prevSettings.negativeMarking || {};
  const negEnabled = Boolean(rawNeg.enabled);
  const negPenalty = Number(rawNeg.penalty ?? 0.25);
  if (!Number.isFinite(negPenalty) || negPenalty < 0) {
    throw createServiceError('Negative marking penalty must be >= 0.', 400);
  }

  const rawLate = rawSettings.lateJoinPolicy || prevSettings.lateJoinPolicy || {};
  const lateMode = ['full_capped', 'strict_window'].includes(rawLate.mode)
    ? rawLate.mode
    : 'full_capped';
  let windowMinutes = rawLate.windowMinutes !== undefined ? rawLate.windowMinutes : null;
  if (lateMode === 'strict_window') {
    windowMinutes = Number(windowMinutes);
    if (!Number.isFinite(windowMinutes) || windowMinutes < 1) {
      throw createServiceError('Strict late-join window requires windowMinutes >= 1.', 400);
    }
  } else {
    windowMinutes = null;
  }

  const settings = {
    durationMinutes,
    passMark,
    defaultMarksPerQuestion,
    negativeMarking: {
      enabled: negEnabled,
      penalty: negPenalty,
    },
    shuffleQuestions: Boolean(rawSettings.shuffleQuestions ?? prevSettings.shuffleQuestions),
    shuffleOptions: Boolean(rawSettings.shuffleOptions ?? prevSettings.shuffleOptions),
    lateJoinPolicy: {
      mode: lateMode,
      windowMinutes,
    },
    showOneAtATime:
      rawSettings.showOneAtATime !== undefined
        ? Boolean(rawSettings.showOneAtATime)
        : prevSettings.showOneAtATime !== undefined
          ? Boolean(prevSettings.showOneAtATime)
          : true,
    showClassAverageToStudents:
      rawSettings.showClassAverageToStudents !== undefined
        ? Boolean(rawSettings.showClassAverageToStudents)
        : prevSettings.showClassAverageToStudents !== undefined
          ? Boolean(prevSettings.showClassAverageToStudents)
          : true,
    captureIntegritySignals:
      rawSettings.captureIntegritySignals !== undefined
        ? Boolean(rawSettings.captureIntegritySignals)
        : prevSettings.captureIntegritySignals !== undefined
          ? Boolean(prevSettings.captureIntegritySignals)
          : true,
  };

  const rawPolicy = body.resultsPolicy || prevPolicyFallback(existingExam) || {};
  const policyMode = ['immediate', 'after_close', 'scheduled', 'manual'].includes(rawPolicy.mode)
    ? rawPolicy.mode
    : 'after_close';
  let releaseAt = null;
  if (policyMode === 'scheduled') {
    const rawRelease = rawPolicy.releaseAt;
    if (!rawRelease) {
      throw createServiceError('Scheduled results release requires releaseAt date/time.', 400);
    }
    releaseAt = new Date(rawRelease);
    if (Number.isNaN(releaseAt.getTime())) {
      throw createServiceError('Invalid results releaseAt date.', 400);
    }
  }

  const slotInput = body.questions !== undefined ? body.questions : body.slots;
  const questions =
    slotInput !== undefined
      ? await resolveAndValidateSlots(slotInput, defaultMarksPerQuestion)
      : existingExam?.questions || [];

  const xpAwardedPerCompletion =
    body.xpAwardedPerCompletion !== undefined
      ? Math.max(0, Number(body.xpAwardedPerCompletion) || 0)
      : existingExam?.xpAwardedPerCompletion ?? 50;

  return {
    title,
    instructions,
    audience: { targetType, classIds, studentIds },
    settings,
    questions,
    resultsPolicy: { mode: policyMode, releaseAt },
    xpAwardedPerCompletion,
  };
}

function prevPolicyFallback(exam) {
  return exam ? exam.resultsPolicy : null;
}

/**
 * Re-rolls a single bank slot in a draft or scheduled exam without introducing duplicates.
 */
async function rerollBankSlot(exam, slotId) {
  if (!['draft', 'scheduled'].includes(exam.status)) {
    throw createServiceError('Cannot re-roll questions once an exam is live or closed.', 400);
  }
  const idx = exam.questions.findIndex((q) => q.slotId === slotId);
  if (idx === -1) {
    throw createServiceError('Question slot not found.', 404);
  }
  const target = exam.questions[idx];
  if (target.sourceType !== 'bank' || !target.topicId) {
    throw createServiceError('Only bank question slots can be re-rolled.', 400);
  }

  const excludeKeys = new Set();
  const excludeTexts = new Set();
  for (const q of exam.questions) {
    if (q.sourceType === 'bank') {
      if (q.sourceQuestionId) excludeKeys.add(String(q.sourceQuestionId));
      excludeTexts.add(questionTextKey(q.text));
    }
  }

  const [replacement] = await drawBankQuestionsForTopic(
    target.topicId,
    1,
    excludeKeys,
    excludeTexts,
    target.marks
  );
  replacement.slotId = target.slotId;
  exam.questions[idx] = replacement;
  await exam.save();
  return exam.questions[idx];
}

/**
 * Schedules (or publishes as scheduled) an exam for automatic server-side start.
 */
async function scheduleExam(exam, scheduledStartAt) {
  if (!['draft', 'scheduled'].includes(exam.status)) {
    throw createServiceError('Only draft or scheduled exams can be scheduled.', 400);
  }
  if (!exam.questions || exam.questions.length === 0) {
    throw createServiceError('Add at least one question before scheduling an exam.', 400);
  }
  const startDate = new Date(scheduledStartAt);
  if (Number.isNaN(startDate.getTime())) {
    throw createServiceError('Valid scheduledStartAt timestamp is required.', 400);
  }

  exam.status = 'scheduled';
  exam.scheduledStartAt = startDate;
  if (!exam.snapshotFrozenAt) {
    exam.snapshotFrozenAt = new Date();
  }
  await exam.save();
  return exam;
}

/**
 * Cancels schedule and reverts a scheduled exam back to draft.
 */
async function unscheduleExam(exam) {
  if (exam.status !== 'scheduled') {
    throw createServiceError('Only scheduled exams can be cancelled back to draft.', 400);
  }
  exam.status = 'draft';
  exam.scheduledStartAt = null;
  await exam.save();
  return exam;
}

/**
 * Starts an exam immediately from draft or scheduled, freezing snapshot and opening live window.
 */
async function startExamNow(exam, now = new Date()) {
  if (!['draft', 'scheduled'].includes(exam.status)) {
    throw createServiceError('Exam is already live or closed.', 400);
  }
  if (!exam.questions || exam.questions.length === 0) {
    throw createServiceError('Add at least one question before starting an exam.', 400);
  }
  const startTime = new Date(now);
  const endsAt = new Date(startTime.getTime() + exam.settings.durationMinutes * 60000);

  exam.status = 'live';
  exam.startedAt = startTime;
  exam.endsAt = endsAt;
  exam.closedAt = null;
  if (!exam.snapshotFrozenAt) {
    exam.snapshotFrozenAt = startTime;
  }
  await exam.save();
  return exam;
}

/**
 * Extends a live exam window and stretches active in-progress deadlines proportionally (capped at new endsAt).
 */
async function extendExamTime(exam, extraMinutes, now = new Date()) {
  if (exam.status !== 'live') {
    throw createServiceError('Only live exams can be extended.', 400);
  }
  const mins = Number(extraMinutes);
  if (!Number.isFinite(mins) || mins < 1 || mins > 180) {
    throw createServiceError('extraMinutes must be between 1 and 180.', 400);
  }

  const baseEnd = exam.endsAt && exam.endsAt > now ? exam.endsAt : now;
  const newEndsAt = new Date(baseEnd.getTime() + mins * 60000);
  exam.endsAt = newEndsAt;
  await exam.save();

  const activeAttempts = await ExamAttempt.find({ examId: exam._id, status: 'in_progress' });
  for (const att of activeAttempts) {
    const baseDeadline = att.deadlineAt > now ? att.deadlineAt : now;
    const extendedDeadline = new Date(
      Math.min(baseDeadline.getTime() + mins * 60000, newEndsAt.getTime())
    );
    att.deadlineAt = extendedDeadline;
    await att.save();
  }

  return exam;
}

/**
 * Determines if results are visible to a student for a submitted attempt.
 */
function isResultsVisibleToStudent(exam, attempt, now = new Date()) {
  if (!exam || !attempt || attempt.status !== 'submitted') return false;
  if (exam.resultsManuallyHidden) return false;
  if (exam.resultsReleasedAt) return true;

  const mode = exam.resultsPolicy?.mode || 'after_close';
  if (mode === 'immediate') return true;
  if (mode === 'after_close') return exam.status === 'closed';
  if (mode === 'scheduled') {
    return Boolean(exam.resultsPolicy?.releaseAt && new Date(exam.resultsPolicy.releaseAt) <= now);
  }
  return false;
}

/**
 * Grades an attempt server-side, stores perQuestionResult, updates GrammarProgress & awards XP.
 * Uses an atomic transition from in_progress -> submitted so XP/grades are never applied twice.
 */
async function gradeAndFinalizeAttempt(exam, attempt, { autoSubmitted = false, now = new Date() } = {}) {
  const existing = await ExamAttempt.findById(attempt._id || attempt);
  if (!existing) throw createServiceError('Attempt not found.', 404);
  if (existing.status === 'submitted') return existing;

  const answerByQ = new Map();
  for (const a of existing.answers || []) {
    answerByQ.set(a.questionIndex, a.selectedIndex);
  }

  const negEnabled = Boolean(exam.settings?.negativeMarking?.enabled);
  const negPenalty = Math.abs(Number(exam.settings?.negativeMarking?.penalty ?? 0.25));

  let rawScore = 0;
  let maxScore = 0;
  const perQuestionResult = [];
  const topicStats = new Map(); // topicMongoId string -> { correct, total }

  for (let qIdx = 0; qIdx < exam.questions.length; qIdx += 1) {
    const q = exam.questions[qIdx];
    const qMarks = Number.isFinite(Number(q.marks)) ? Number(q.marks) : 1;
    maxScore += qMarks;

    const selected = answerByQ.has(qIdx) ? answerByQ.get(qIdx) : null;
    const isAnswered = selected !== null && selected !== undefined && Number.isInteger(selected);
    const isCorrect = isAnswered && selected === q.correctIndex;

    let marksEarned = 0;
    if (isCorrect) {
      marksEarned = qMarks;
    } else if (isAnswered && negEnabled) {
      marksEarned = -negPenalty;
    }
    marksEarned = round2(marksEarned);
    rawScore += marksEarned;

    perQuestionResult.push({
      questionIndex: qIdx,
      selectedIndex: isAnswered ? selected : null,
      correctIndex: q.correctIndex,
      isCorrect,
      marksEarned,
    });

    if (q.sourceType === 'bank' && q.topicMongoId) {
      const tIdStr = String(q.topicMongoId);
      const prev = topicStats.get(tIdStr) || { correct: 0, total: 0 };
      prev.total += 1;
      if (isCorrect) prev.correct += 1;
      topicStats.set(tIdStr, prev);
    }
  }

  const score = round2(rawScore);
  maxScore = round2(maxScore);
  const percentage =
    maxScore > 0 ? Math.max(0, Math.min(100, Math.round((score / maxScore) * 100))) : 0;
  const passMark = exam.settings?.passMark;
  const passed =
    passMark !== null && passMark !== undefined ? percentage >= Number(passMark) : null;

  const effectiveEnd = new Date(Math.min(now.getTime(), existing.deadlineAt.getTime()));
  const endTs = autoSubmitted && existing.deadlineAt < now ? existing.deadlineAt : effectiveEnd;
  const timeTakenSeconds = Math.max(
    0,
    Math.round((endTs.getTime() - new Date(existing.startedAt).getTime()) / 1000)
  );

  const baseXp = Number(exam.xpAwardedPerCompletion ?? 50);
  const xpToAward =
    baseXp > 0 ? Math.max(10, Math.round(baseXp * Math.max(0.25, percentage / 100))) : 0;

  const updated = await ExamAttempt.findOneAndUpdate(
    { _id: existing._id, status: 'in_progress' },
    {
      $set: {
        status: 'submitted',
        submittedAt: endTs,
        autoSubmitted: Boolean(autoSubmitted),
        timeTakenSeconds,
        score,
        maxScore,
        percentage,
        passed,
        xpAwarded: xpToAward,
        perQuestionResult,
      },
    },
    { new: true }
  );

  if (!updated) {
    // Another worker/request submitted concurrently
    return ExamAttempt.findById(existing._id);
  }

  // Update GrammarProgress for any bank topics covered in this exam (atomic to prevent duplicates)
  if (topicStats.size > 0) {
    try {
      const addCompleted = [];
      const maxScores = {};
      for (const [topicMongoIdStr, st] of topicStats.entries()) {
        const pct = st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0;
        maxScores[`bestScores.${topicMongoIdStr}`] = pct;
        if (pct >= 60) {
          addCompleted.push(topicMongoIdStr);
        }
      }

      // Step 1: atomically ensure the single document for this userId exists
      try {
        await GrammarProgress.findOneAndUpdate(
          { userId: updated.studentId },
          {
            $setOnInsert: {
              userId: updated.studentId,
              completedTopicIds: [],
              bestScores: {},
            },
          },
          { upsert: true, returnDocument: 'after' }
        );
      } catch (insertErr) {
        if (!insertErr || insertErr.code !== 11000) throw insertErr;
      }

      // Step 2: atomically merge highest scores and completed topics without overwriting concurrent writes
      const updateOp = {};
      if (Object.keys(maxScores).length > 0) updateOp.$max = maxScores;
      if (addCompleted.length > 0) updateOp.$addToSet = { completedTopicIds: { $each: addCompleted } };
      if (Object.keys(updateOp).length > 0) {
        await GrammarProgress.updateOne({ userId: updated.studentId }, updateOp);
      }
    } catch (err) {
      if (process.env.NODE_ENV !== 'test') {
        console.warn('[exam] GrammarProgress update warning:', err.message);
      }
    }
  }

  // Award XP & log activity completion cleanly
  if (xpToAward > 0) {
    try {
      const studentDoc = await User.findById(updated.studentId);
      if (studentDoc) {
        try {
          await recordActivityCompletion({
            user: studentDoc,
            activityId: exam._id.toString(),
            activityType: 'exam',
            level: 'Beginner',
            category: 'exam',
            score: percentage,
            xp: xpToAward,
          });
        } catch (_e) {
          await awardXP(studentDoc, xpToAward);
        }
      }
    } catch (err) {
      if (process.env.NODE_ENV !== 'test') {
        console.warn('[exam] XP progression warning:', err.message);
      }
    }
  }

  return updated;
}

/**
 * Finalizes all still-open attempts for an exam (e.g., on close or expiry).
 */
async function finalizePendingAttemptsForExam(exam, now = new Date()) {
  const openAttempts = await ExamAttempt.find({ examId: exam._id, status: 'in_progress' });
  const results = [];
  for (const att of openAttempts) {
    const finalized = await gradeAndFinalizeAttempt(exam, att, {
      autoSubmitted: true,
      now,
    });
    results.push(finalized);
  }
  return results;
}

/**
 * Closes a live/scheduled exam immediately and finalizes pending attempts.
 */
async function closeExamNow(exam, now = new Date()) {
  if (exam.status === 'closed') return exam;
  if (exam.status === 'draft') {
    throw createServiceError('Cannot close a draft exam before it is published/started.', 400);
  }

  const closeTime = new Date(now);
  exam.status = 'closed';
  exam.closedAt = closeTime;
  if (!exam.endsAt || exam.endsAt > closeTime) {
    exam.endsAt = closeTime;
  }
  if (exam.resultsPolicy?.mode === 'after_close' && !exam.resultsManuallyHidden && !exam.resultsReleasedAt) {
    exam.resultsReleasedAt = closeTime;
  }
  await exam.save();
  await finalizePendingAttemptsForExam(exam, closeTime);
  return exam;
}

/**
 * Explicitly releases results for an exam.
 */
async function releaseResults(exam, now = new Date()) {
  if (exam.status === 'draft') {
    throw createServiceError('Cannot release results for an exam that has not started.', 400);
  }
  exam.resultsManuallyHidden = false;
  exam.resultsReleasedAt = new Date(now);
  await exam.save();
  return exam;
}

/**
 * Hides (unreleases) results again for an exam.
 */
async function unreleaseResults(exam) {
  exam.resultsReleasedAt = null;
  exam.resultsManuallyHidden = true;
  await exam.save();
  return exam;
}

/**
 * Starts (or resumes an in_progress) student exam attempt with strict server timing & late-join rules.
 */
async function startOrResumeStudentAttempt(exam, student, now = new Date()) {
  if (!studentHasExamAccess(exam, student)) {
    throw createServiceError('Access restricted: this exam is not assigned to you.', 403);
  }

  let existing = await ExamAttempt.findOne({ examId: exam._id, studentId: student._id });
  if (existing) {
    if (existing.status === 'submitted') {
      throw createServiceError('You have already submitted this exam.', 409, 'ALREADY_SUBMITTED');
    }
    if (now > existing.deadlineAt || exam.status === 'closed') {
      const finalized = await gradeAndFinalizeAttempt(exam, existing, {
        autoSubmitted: true,
        now,
      });
      throw createServiceError(
        'Your exam time has expired and your attempt was finalized.',
        403,
        'DEADLINE_EXPIRED'
      );
    }
    return existing;
  }

  if (exam.status !== 'live') {
    const msg =
      exam.status === 'closed'
        ? 'This exam has already closed.'
        : 'Exam has not started yet.';
    throw createServiceError(msg, 403, 'EXAM_NOT_LIVE');
  }

  if (!exam.endsAt || now >= exam.endsAt) {
    throw createServiceError('Exam window has ended.', 403, 'EXAM_ENDED');
  }

  if (
    exam.settings?.lateJoinPolicy?.mode === 'strict_window' &&
    exam.settings?.lateJoinPolicy?.windowMinutes > 0 &&
    exam.startedAt
  ) {
    const cutoff = new Date(
      exam.startedAt.getTime() + exam.settings.lateJoinPolicy.windowMinutes * 60000
    );
    if (now > cutoff) {
      throw createServiceError(
        `Late join window closed (${exam.settings.lateJoinPolicy.windowMinutes} minute(s) after start).`,
        403,
        'LATE_JOIN_CLOSED'
      );
    }
  }

  const qCount = exam.questions.length;
  const identityOrder = Array.from({ length: qCount }, (_, i) => i);
  const questionOrder = exam.settings?.shuffleQuestions
    ? shuffleArray(identityOrder)
    : identityOrder;
  const optionOrders = Array.from({ length: qCount }, () =>
    exam.settings?.shuffleOptions ? shuffleArray([0, 1, 2, 3]) : [0, 1, 2, 3]
  );

  const deadlineMs = Math.min(
    now.getTime() + exam.settings.durationMinutes * 60000,
    exam.endsAt.getTime()
  );

  try {
    const created = await ExamAttempt.create({
      examId: exam._id,
      studentId: student._id,
      status: 'in_progress',
      startedAt: now,
      deadlineAt: new Date(deadlineMs),
      questionOrder,
      optionOrders,
      answers: [],
      flagged: [],
    });
    return created;
  } catch (err) {
    if (err.code === 11000) {
      const raced = await ExamAttempt.findOne({ examId: exam._id, studentId: student._id });
      if (raced && raced.status === 'in_progress') return raced;
      throw createServiceError('You already have an attempt for this exam.', 409, 'ALREADY_SUBMITTED');
    }
    throw err;
  }
}

/**
 * Builds a leak-free student exam paper (never exposes correctIndex or explanations).
 */
function buildStudentPaper(exam, attempt, now = new Date()) {
  const qOrder =
    attempt.questionOrder && attempt.questionOrder.length === exam.questions.length
      ? attempt.questionOrder
      : Array.from({ length: exam.questions.length }, (_, i) => i);

  const answerMap = new Map();
  for (const a of attempt.answers || []) {
    answerMap.set(a.questionIndex, a.selectedIndex);
  }
  const flaggedCanonicalSet = new Set(attempt.flagged || []);

  const questions = [];
  const savedAnswers = {}; // displayIndex -> displayOptionIndex
  const flaggedIndices = []; // displayIndex[]

  for (let displayIdx = 0; displayIdx < qOrder.length; displayIdx += 1) {
    const canonicalIdx = qOrder[displayIdx];
    const q = exam.questions[canonicalIdx];
    if (!q) continue;

    const optOrder =
      Array.isArray(attempt.optionOrders?.[canonicalIdx]) &&
      attempt.optionOrders[canonicalIdx].length === 4
        ? attempt.optionOrders[canonicalIdx]
        : [0, 1, 2, 3];

    const displayedOptions = optOrder.map((origIdx) => q.options[origIdx]);
    questions.push({
      index: displayIdx,
      text: q.text,
      options: displayedOptions,
      marks: q.marks,
    });

    const canonicalSelected = answerMap.get(canonicalIdx);
    if (canonicalSelected !== undefined && canonicalSelected !== null) {
      const displayOptIdx = optOrder.indexOf(canonicalSelected);
      if (displayOptIdx !== -1) {
        savedAnswers[displayIdx] = displayOptIdx;
      }
    }

    if (flaggedCanonicalSet.has(canonicalIdx)) {
      flaggedIndices.push(displayIdx);
    }
  }

  const remainingSeconds = Math.max(
    0,
    Math.ceil((new Date(attempt.deadlineAt).getTime() - now.getTime()) / 1000)
  );

  return {
    attemptId: attempt._id,
    examId: exam._id,
    title: exam.title,
    instructions: exam.instructions,
    status: attempt.status,
    startedAt: attempt.startedAt,
    deadlineAt: attempt.deadlineAt,
    examEndsAt: exam.endsAt,
    serverNow: now,
    remainingSeconds,
    settings: {
      durationMinutes: exam.settings.durationMinutes,
      showOneAtATime: exam.settings.showOneAtATime,
      negativeMarking: exam.settings.negativeMarking,
      captureIntegritySignals: exam.settings.captureIntegritySignals,
    },
    questions,
    answers: savedAnswers,
    flagged: flaggedIndices,
    integrityEvents: {
      tabBlurCount: attempt.integrityEvents?.tabBlurCount || 0,
      fullscreenExitCount: attempt.integrityEvents?.fullscreenExitCount || 0,
    },
  };
}

/**
 * Translates client display indices into canonical indices and autosaves before deadline.
 */
async function saveAttemptState(exam, attempt, payload = {}, now = new Date()) {
  if (attempt.status === 'submitted') {
    throw createServiceError('Cannot modify answers after submission.', 409, 'ALREADY_SUBMITTED');
  }
  if (now > attempt.deadlineAt || exam.status === 'closed') {
    await gradeAndFinalizeAttempt(exam, attempt, { autoSubmitted: true, now });
    throw createServiceError(
      'Attempt deadline has expired. Your exam was automatically submitted.',
      403,
      'DEADLINE_EXPIRED'
    );
  }

  const qOrder =
    attempt.questionOrder && attempt.questionOrder.length === exam.questions.length
      ? attempt.questionOrder
      : Array.from({ length: exam.questions.length }, (_, i) => i);

  // Build map from existing canonical answers
  const answerMap = new Map();
  for (const a of attempt.answers || []) {
    answerMap.set(a.questionIndex, {
      questionIndex: a.questionIndex,
      selectedIndex: a.selectedIndex,
      updatedAt: a.updatedAt || now,
    });
  }

  // Accept either answers object { [displayIdx]: displayOptIdx } or array [{ index/questionIndex, selectedIndex }]
  if (payload.answers && !Array.isArray(payload.answers) && typeof payload.answers === 'object') {
    for (const [dispKey, dispVal] of Object.entries(payload.answers)) {
      const displayIdx = Number(dispKey);
      if (!Number.isInteger(displayIdx) || displayIdx < 0 || displayIdx >= qOrder.length) continue;
      const canonicalQ = qOrder[displayIdx];
      const optOrder = attempt.optionOrders?.[canonicalQ] || [0, 1, 2, 3];
      if (dispVal === null || dispVal === undefined || dispVal === -1) {
        answerMap.set(canonicalQ, { questionIndex: canonicalQ, selectedIndex: null, updatedAt: now });
      } else {
        const displayOpt = Number(dispVal);
        if (Number.isInteger(displayOpt) && displayOpt >= 0 && displayOpt <= 3) {
          answerMap.set(canonicalQ, {
            questionIndex: canonicalQ,
            selectedIndex: optOrder[displayOpt],
            updatedAt: now,
          });
        }
      }
    }
  } else if (Array.isArray(payload.answers)) {
    for (const item of payload.answers) {
      if (item === null || item === undefined) continue;
      const displayIdx = Number(item.index ?? item.questionIndex);
      if (!Number.isInteger(displayIdx) || displayIdx < 0 || displayIdx >= qOrder.length) continue;
      const canonicalQ = qOrder[displayIdx];
      const optOrder = attempt.optionOrders?.[canonicalQ] || [0, 1, 2, 3];
      const rawSel = item.selectedIndex;
      if (rawSel === null || rawSel === undefined || rawSel === -1) {
        answerMap.set(canonicalQ, { questionIndex: canonicalQ, selectedIndex: null, updatedAt: now });
      } else {
        const displayOpt = Number(rawSel);
        if (Number.isInteger(displayOpt) && displayOpt >= 0 && displayOpt <= 3) {
          answerMap.set(canonicalQ, {
            questionIndex: canonicalQ,
            selectedIndex: optOrder[displayOpt],
            updatedAt: now,
          });
        }
      }
    }
  }

  attempt.answers = Array.from(answerMap.values());

  if (Array.isArray(payload.flagged)) {
    const canonicalFlagged = new Set();
    for (const rawDisp of payload.flagged) {
      const displayIdx = Number(rawDisp);
      if (Number.isInteger(displayIdx) && displayIdx >= 0 && displayIdx < qOrder.length) {
        canonicalFlagged.add(qOrder[displayIdx]);
      }
    }
    attempt.flagged = Array.from(canonicalFlagged);
  }

  // Optional light integrity signals (never penalizes, only logged if enabled)
  if (Array.isArray(payload.integrityEvents) && exam.settings?.captureIntegritySignals !== false) {
    for (const ev of payload.integrityEvents.slice(0, 20)) {
      if (!ev || !['tab_blur', 'fullscreen_exit'].includes(ev.type)) continue;
      if (ev.type === 'tab_blur') attempt.integrityEvents.tabBlurCount += 1;
      if (ev.type === 'fullscreen_exit') attempt.integrityEvents.fullscreenExitCount += 1;
      if (attempt.integrityEvents.events.length < 100) {
        attempt.integrityEvents.events.push({ type: ev.type, at: ev.at ? new Date(ev.at) : now });
      }
    }
  }

  await attempt.save();
  return attempt;
}

/**
 * Builds the student result payload respecting release policy and hiding answers if pending.
 */
async function buildStudentResultView(exam, attempt, now = new Date()) {
  if (!attempt || attempt.status !== 'submitted') {
    return {
      submitted: false,
      released: false,
      message: 'Attempt is not submitted yet.',
    };
  }

  const visible = isResultsVisibleToStudent(exam, attempt, now);
  if (!visible) {
    return {
      submitted: true,
      released: false,
      submittedAt: attempt.submittedAt,
      autoSubmitted: attempt.autoSubmitted,
      timeTakenSeconds: attempt.timeTakenSeconds,
      resultsPolicy: exam.resultsPolicy,
      message: 'Submitted. Results pending',
    };
  }

  const qOrder =
    attempt.questionOrder && attempt.questionOrder.length === exam.questions.length
      ? attempt.questionOrder
      : Array.from({ length: exam.questions.length }, (_, i) => i);
  const resultMap = new Map((attempt.perQuestionResult || []).map((r) => [r.questionIndex, r]));

  const review = qOrder.map((canonicalIdx, displayIdx) => {
    const q = exam.questions[canonicalIdx];
    const r = resultMap.get(canonicalIdx) || {};
    return {
      displayIndex: displayIdx,
      text: q.text,
      options: q.options,
      selectedIndex: r.selectedIndex ?? null,
      correctIndex: q.correctIndex,
      isCorrect: Boolean(r.isCorrect),
      marksEarned: r.marksEarned ?? 0,
      maxMarks: q.marks,
      explanation: q.explanation || '',
    };
  });

  let classAverage = null;
  if (exam.settings?.showClassAverageToStudents !== false) {
    const agg = await ExamAttempt.aggregate([
      { $match: { examId: exam._id, status: 'submitted' } },
      { $group: { _id: null, avgPct: { $avg: '$percentage' }, count: { $sum: 1 } } },
    ]);
    if (agg.length > 0) {
      classAverage = {
        averagePercentage: Math.round(agg[0].avgPct),
        submittedCount: agg[0].count,
      };
    }
  }

  return {
    submitted: true,
    released: true,
    examTitle: exam.title,
    submittedAt: attempt.submittedAt,
    autoSubmitted: attempt.autoSubmitted,
    timeTakenSeconds: attempt.timeTakenSeconds,
    score: attempt.score,
    maxScore: attempt.maxScore,
    percentage: attempt.percentage,
    passed: attempt.passed,
    passMark: exam.settings?.passMark ?? null,
    xpAwarded: attempt.xpAwarded,
    classAverage,
    review,
  };
}

/**
 * Strips answers/explanations from an exam summary for student list/lobby views.
 */
function sanitizeExamForStudentList(exam, attempt = null, now = new Date()) {
  const resultsVisible = attempt ? isResultsVisibleToStudent(exam, attempt, now) : false;
  return {
    _id: exam._id,
    title: exam.title,
    instructions: exam.instructions,
    status: exam.status,
    questionCount: Array.isArray(exam.questions) ? exam.questions.length : 0,
    settings: {
      durationMinutes: exam.settings?.durationMinutes,
      passMark: exam.settings?.passMark,
      negativeMarking: exam.settings?.negativeMarking,
      lateJoinPolicy: exam.settings?.lateJoinPolicy,
      showOneAtATime: exam.settings?.showOneAtATime,
    },
    scheduledStartAt: exam.scheduledStartAt,
    startedAt: exam.startedAt,
    endsAt: exam.endsAt,
    closedAt: exam.closedAt,
    resultsPolicy: exam.resultsPolicy,
    resultsReleasedAt: resultsVisible ? exam.resultsReleasedAt || now : null,
    serverNow: now,
    attempt: attempt
      ? {
          _id: attempt._id,
          status: attempt.status,
          startedAt: attempt.startedAt,
          deadlineAt: attempt.deadlineAt,
          submittedAt: attempt.submittedAt,
          autoSubmitted: attempt.autoSubmitted,
          score: resultsVisible ? attempt.score : null,
          maxScore: resultsVisible ? attempt.maxScore : null,
          percentage: resultsVisible ? attempt.percentage : null,
          passed: resultsVisible ? attempt.passed : null,
          resultsVisible,
        }
      : null,
  };
}

/**
 * Builds comprehensive teacher analytics, ranked student table, distribution, and non-submitters.
 */
async function buildTeacherResults(exam) {
  const attempts = await ExamAttempt.find({ examId: exam._id })
    .populate('studentId', 'name email batch section level')
    .sort({ status: 1, percentage: -1, score: -1, timeTakenSeconds: 1 })
    .lean();

  const submitted = attempts
    .filter((a) => a.status === 'submitted')
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (a.timeTakenSeconds || 0) - (b.timeTakenSeconds || 0);
    });

  const inProgress = attempts.filter((a) => a.status === 'in_progress');
  const attemptByStudent = new Map(attempts.map((a) => [String(a.studentId?._id || a.studentId), a]));

  const eligibleStudents = await getEligibleStudentsForExam(exam);
  const nonSubmitters = eligibleStudents
    .filter((s) => {
      const att = attemptByStudent.get(String(s._id));
      return !att || att.status !== 'submitted';
    })
    .map((s) => {
      const att = attemptByStudent.get(String(s._id));
      return {
        studentId: s._id,
        name: s.name,
        email: s.email,
        batch: s.batch || '',
        section: s.section || '',
        state: att ? 'in_progress' : 'not_started',
      };
    });

  const distribution = [
    { label: '0-19%', min: 0, max: 19, count: 0 },
    { label: '20-39%', min: 20, max: 39, count: 0 },
    { label: '40-59%', min: 40, max: 59, count: 0 },
    { label: '60-79%', min: 60, max: 79, count: 0 },
    { label: '80-100%', min: 80, max: 100, count: 0 },
  ];
  for (const a of submitted) {
    const pct = Number(a.percentage || 0);
    const bucket = distribution.find((b) => pct >= b.min && pct <= b.max) || distribution[0];
    bucket.count += 1;
  }

  const questionAnalytics = exam.questions.map((q, qIdx) => {
    const optionCounts = [0, 0, 0, 0];
    let correctCount = 0;
    let answeredCount = 0;

    for (const a of submitted) {
      const res = (a.perQuestionResult || []).find((r) => r.questionIndex === qIdx);
      if (!res) continue;
      if (res.selectedIndex !== null && res.selectedIndex !== undefined && res.selectedIndex >= 0 && res.selectedIndex <= 3) {
        answeredCount += 1;
        optionCounts[res.selectedIndex] += 1;
      }
      if (res.isCorrect) correctCount += 1;
    }

    let mostChosenWrongIndex = null;
    let mostChosenWrongCount = 0;
    for (let optIdx = 0; optIdx < 4; optIdx += 1) {
      if (optIdx === q.correctIndex) continue;
      if (optionCounts[optIdx] > mostChosenWrongCount) {
        mostChosenWrongCount = optionCounts[optIdx];
        mostChosenWrongIndex = optIdx;
      }
    }

    return {
      questionIndex: qIdx,
      text: q.text,
      sourceType: q.sourceType,
      topicTitle: q.topicTitle || '',
      correctIndex: q.correctIndex,
      options: q.options,
      totalSubmissions: submitted.length,
      answeredCount,
      correctCount,
      correctPercent: submitted.length > 0 ? Math.round((correctCount / submitted.length) * 100) : 0,
      optionCounts,
      mostChosenWrongIndex,
      mostChosenWrongOption:
        mostChosenWrongIndex !== null ? q.options[mostChosenWrongIndex] : null,
      mostChosenWrongCount,
    };
  });

  const avgScore = submitted.length
    ? round2(submitted.reduce((s, a) => s + a.score, 0) / submitted.length)
    : 0;
  const avgPercentage = submitted.length
    ? Math.round(submitted.reduce((s, a) => s + a.percentage, 0) / submitted.length)
    : 0;
  const passCount =
    exam.settings?.passMark != null
      ? submitted.filter((a) => a.passed).length
      : null;

  return {
    exam: {
      _id: exam._id,
      title: exam.title,
      status: exam.status,
      settings: exam.settings,
      resultsPolicy: exam.resultsPolicy,
      resultsReleasedAt: exam.resultsReleasedAt,
      resultsManuallyHidden: exam.resultsManuallyHidden,
      questionCount: exam.questions.length,
      startedAt: exam.startedAt,
      endsAt: exam.endsAt,
      closedAt: exam.closedAt,
    },
    summary: {
      totalEligible: eligibleStudents.length,
      submittedCount: submitted.length,
      inProgressCount: inProgress.length,
      notStartedCount: nonSubmitters.filter((n) => n.state === 'not_started').length,
      avgScore,
      avgPercentage,
      highestPercentage: submitted.length ? Math.max(...submitted.map((a) => a.percentage)) : 0,
      lowestPercentage: submitted.length ? Math.min(...submitted.map((a) => a.percentage)) : 0,
      passCount,
      passRate:
        passCount !== null && submitted.length > 0
          ? Math.round((passCount / submitted.length) * 100)
          : null,
    },
    rankedAttempts: submitted.map((a, idx) => ({
      rank: idx + 1,
      _id: a._id,
      student: a.studentId,
      score: a.score,
      maxScore: a.maxScore,
      percentage: a.percentage,
      passed: a.passed,
      timeTakenSeconds: a.timeTakenSeconds,
      autoSubmitted: a.autoSubmitted,
      submittedAt: a.submittedAt,
      integrityEvents: {
        tabBlurCount: a.integrityEvents?.tabBlurCount || 0,
        fullscreenExitCount: a.integrityEvents?.fullscreenExitCount || 0,
      },
    })),
    distribution,
    questionAnalytics,
    nonSubmitters,
  };
}

function escapeCsvCell(val) {
  let str = String(val ?? '');
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Generates CSV report for teacher download.
 */
async function exportResultsCsv(exam) {
  const analytics = await buildTeacherResults(exam);
  const headers = [
    'Rank',
    'Student Name',
    'Email',
    'Batch',
    'Section',
    'Status',
    'Score',
    'Max Score',
    'Percentage',
    'Passed',
    'Time Taken (s)',
    'Auto Submitted',
    'Tab Switches',
    'Fullscreen Exits',
    'Submitted At',
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];

  for (const r of analytics.rankedAttempts) {
    rows.push(
      [
        r.rank,
        r.student?.name || '',
        r.student?.email || '',
        r.student?.batch || '',
        r.student?.section || '',
        'Submitted',
        r.score,
        r.maxScore,
        `${r.percentage}%`,
        r.passed === null ? 'N/A' : r.passed ? 'Yes' : 'No',
        r.timeTakenSeconds,
        r.autoSubmitted ? 'Yes' : 'No',
        r.integrityEvents.tabBlurCount,
        r.integrityEvents.fullscreenExitCount,
        r.submittedAt ? new Date(r.submittedAt).toISOString() : '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  for (const ns of analytics.nonSubmitters) {
    rows.push(
      [
        '-',
        ns.name,
        ns.email,
        ns.batch,
        ns.section,
        ns.state === 'in_progress' ? 'In Progress' : 'Not Started',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return rows.join('\n');
}

/**
 * Live monitor snapshot for teachers (joined, in progress, submitted, countdown, integrity summary).
 */
async function buildLiveMonitorData(exam, now = new Date()) {
  const attempts = await ExamAttempt.find({ examId: exam._id })
    .populate('studentId', 'name email batch section level')
    .sort({ startedAt: -1 })
    .lean();

  const eligible = await getEligibleStudentsForExam(exam);
  const byStudentId = new Map(
    attempts.map((a) => [String(a.studentId?._id || a.studentId), a])
  );

  const roster = eligible.map((s) => {
    const att = byStudentId.get(String(s._id));
    return {
      studentId: s._id,
      name: s.name,
      email: s.email,
      batch: s.batch || '',
      section: s.section || '',
      state: att ? att.status : 'not_joined',
      startedAt: att?.startedAt || null,
      deadlineAt: att?.deadlineAt || null,
      submittedAt: att?.submittedAt || null,
      answeredCount: att
        ? (att.answers || []).filter((ans) => ans.selectedIndex !== null && ans.selectedIndex !== undefined).length
        : 0,
      flaggedCount: att ? (att.flagged || []).length : 0,
      tabBlurCount: att?.integrityEvents?.tabBlurCount || 0,
      fullscreenExitCount: att?.integrityEvents?.fullscreenExitCount || 0,
    };
  });

  const joinedCount = attempts.length;
  const inProgressCount = attempts.filter((a) => a.status === 'in_progress').length;
  const submittedCount = attempts.filter((a) => a.status === 'submitted').length;
  const remainingSeconds =
    exam.status === 'live' && exam.endsAt
      ? Math.max(0, Math.ceil((new Date(exam.endsAt).getTime() - now.getTime()) / 1000))
      : 0;

  return {
    examId: exam._id,
    title: exam.title,
    status: exam.status,
    startedAt: exam.startedAt,
    endsAt: exam.endsAt,
    closedAt: exam.closedAt,
    serverNow: now,
    remainingSeconds,
    totalQuestions: exam.questions.length,
    counts: {
      eligible: eligible.length,
      joined: joinedCount,
      inProgress: inProgressCount,
      submitted: submittedCount,
      notJoined: Math.max(0, eligible.length - joinedCount),
    },
    roster,
  };
}

module.exports = {
  createServiceError,
  studentHasExamAccess,
  getEligibleStudentsForExam,
  getTopicsSummary,
  drawBankQuestionsForTopic,
  resolveAndValidateSlots,
  validateAndBuildExamFields,
  rerollBankSlot,
  scheduleExam,
  unscheduleExam,
  startExamNow,
  extendExamTime,
  closeExamNow,
  releaseResults,
  unreleaseResults,
  isResultsVisibleToStudent,
  startOrResumeStudentAttempt,
  buildStudentPaper,
  saveAttemptState,
  gradeAndFinalizeAttempt,
  finalizePendingAttemptsForExam,
  buildStudentResultView,
  sanitizeExamForStudentList,
  buildTeacherResults,
  exportResultsCsv,
  buildLiveMonitorData,
};
