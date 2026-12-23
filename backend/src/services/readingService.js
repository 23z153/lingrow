'use strict';

const ReadingPassage = require('../models/ReadingPassage');
const ReadingAttempt = require('../models/ReadingAttempt');
const WeakWord = require('../models/WeakWord');
const VocabWord = require('../models/VocabWord');
const VocabProgress = require('../models/VocabProgress');
const { computeReadability } = require('./readabilityService');
const {
  clampTier,
  cefrForTier,
  tierFromCefr,
  tierToLinGrowLevel,
  getBandForTier,
} = require('../config/readingConfig');
const { sanitizeText, getActiveTaxonomy } = require('./interestTaxonomyService');
const { chatCompletion, DEFAULT_DRAFT_MODEL, DEFAULT_VERIFIER_MODEL } = require('./ollamaClient');
const { generatePhoneticTip } = require('./llmService');
const { awardXP, maybeAwardBadge, getDragonEvolution } = require('./progressService');
const { addStudentMemory } = require('./memoryService');

const VALID_QUESTION_TYPES = [
  'main_idea',
  'detail',
  'inference',
  'vocab_in_context',
  'tf_ng',
  'tone_purpose',
];

const SKILL_LABELS = {
  main_idea: 'Main Idea',
  detail: 'Supporting Detail',
  inference: 'Inference',
  vocab_in_context: 'Vocabulary in Context',
  tf_ng: 'True / False / Not Given',
  tone_purpose: 'Tone & Purpose',
};

// In-flight lock per "<interestKey>:<tier>" plus anti-spam cooldowns & caps
const inFlightGenerationLocks = new Map();
const generationKeyCooldowns = new Map(); // lockKey -> expiresAtMs
const userGenerationTracker = new Map(); // userId -> { lastTriggeredAt, dayStr, dayCount }

const MAX_CONCURRENT_BG_GENERATIONS = Math.max(1, parseInt(process.env.READING_MAX_CONCURRENT_GEN, 10) || 1);
const KEY_SUCCESS_COOLDOWN_MS = 3 * 60 * 1000;
const KEY_FAILURE_COOLDOWN_MS = 10 * 60 * 1000;
const USER_BG_COOLDOWN_MS = 5 * 60 * 1000;
const MAX_USER_BG_PER_DAY = 3;
const MAX_AI_PASSAGES_PER_BUCKET = 5;

function getGenerationLockKey(interestKey, tier) {
  return `${String(interestKey || '').trim().toLowerCase()}:${clampTier(tier)}`;
}

function getActiveGenerationLocks() {
  return inFlightGenerationLocks;
}

function pruneGenerationMaps(now = Date.now()) {
  for (const [k, exp] of generationKeyCooldowns.entries()) {
    if (exp <= now) generationKeyCooldowns.delete(k);
  }
  const todayStr = new Date(now).toISOString().slice(0, 10);
  for (const [uid, entry] of userGenerationTracker.entries()) {
    if (!entry || (entry.dayStr !== todayStr && now - (entry.lastTriggeredAt || 0) > USER_BG_COOLDOWN_MS)) {
      userGenerationTracker.delete(uid);
    }
  }
}

function clearGenerationState() {
  inFlightGenerationLocks.clear();
  generationKeyCooldowns.clear();
  userGenerationTracker.clear();
}

function parseJsonObject(text) {
  if (!text || typeof text !== 'string') return null;
  const cleaned = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch (_err) {
    return null;
  }
}

/**
 * Deterministic validation & XSS sanitization for AI-generated or teacher/admin-authored passages.
 */
function validatePassagePayload(raw, targetTier = null, fallbackInterests = [], validInterestKeys = null) {
  const errors = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Payload must be a JSON object.'], normalized: null, metrics: null };
  }

  const tier = clampTier(targetTier || raw.tier || (raw.cefr ? tierFromCefr(raw.cefr) : 2));
  const cefr = raw.cefr && ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].includes(String(raw.cefr).toUpperCase())
    ? String(raw.cefr).toUpperCase()
    : cefrForTier(tier);
  const band = getBandForTier(tier);

  const title = sanitizeText(raw.title, 200);
  const body = sanitizeText(raw.body, 8000);
  const subtopic = sanitizeText(raw.subtopic || 'Core Exploration', 120);

  if (!title || title.length < 3) errors.push('Passage title is required (min 3 characters).');
  if (!body || body.length < 40) errors.push('Passage body is too short.');

  // Interest keys
  const rawInterests = Array.isArray(raw.interestKeys) && raw.interestKeys.length > 0
    ? raw.interestKeys
    : fallbackInterests;
  const interestKeys = Array.from(
    new Set(
      (rawInterests || [])
        .map((k) => sanitizeText(k, 64).toLowerCase())
        .filter((k) => k && (!validInterestKeys || validInterestKeys.has(k)))
    )
  );
  if (interestKeys.length === 0) {
    errors.push('At least one valid interestKey is required.');
  }

  // Readability band check
  const metrics = computeReadability(body);
  if (metrics.wordCount < band.wordCount.min || metrics.wordCount > band.wordCount.max) {
    errors.push(
      `Word count ${metrics.wordCount} is outside Tier ${tier} (${band.cefr}) band [${band.wordCount.min}-${band.wordCount.max}].`
    );
  }
  if (metrics.avgSentenceLength < band.avgSentenceLength.min || metrics.avgSentenceLength > band.avgSentenceLength.max) {
    errors.push(
      `Average sentence length ${metrics.avgSentenceLength} is outside Tier ${tier} band [${band.avgSentenceLength.min}-${band.avgSentenceLength.max}].`
    );
  }
  if (band.fleschKincaid) {
    if (metrics.fleschKincaid < band.fleschKincaid.min || metrics.fleschKincaid > band.fleschKincaid.max) {
      errors.push(
        `Flesch-Kincaid grade ${metrics.fleschKincaid} is outside Tier ${tier} band [${band.fleschKincaid.min}-${band.fleschKincaid.max}].`
      );
    }
  }

  // Questions check (4-6 MCQs with 4 options, valid correctIndex)
  const rawQuestions = Array.isArray(raw.questions) ? raw.questions : [];
  if (rawQuestions.length < 4 || rawQuestions.length > 6) {
    errors.push(`Questions count must be between 4 and 6 (received ${rawQuestions.length}).`);
  }

  const questions = [];
  rawQuestions.slice(0, 6).forEach((q, idx) => {
    if (!q || typeof q !== 'object') {
      errors.push(`Question ${idx + 1} must be an object.`);
      return;
    }
    const qType = VALID_QUESTION_TYPES.includes(q.type) ? q.type : 'detail';
    const prompt = sanitizeText(q.prompt, 400);
    const options = Array.isArray(q.options)
      ? q.options.map((o) => sanitizeText(o, 240)).filter(Boolean)
      : [];
    const correctIndex = Number(q.correctIndex);
    const explanation = sanitizeText(q.explanation || '', 500);
    const targetWord = sanitizeText(q.targetWord || '', 40).toLowerCase();

    if (!prompt) errors.push(`Question ${idx + 1} missing prompt.`);
    if (!Array.isArray(q.options) || q.options.length !== 4 || options.length !== 4) {
      errors.push(`Question ${idx + 1} must have exactly 4 non-empty options.`);
    }
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
      errors.push(`Question ${idx + 1} missing valid correctIndex (0-3).`);
    }

    questions.push({
      type: qType,
      prompt,
      options: options.slice(0, 4),
      correctIndex: Number.isInteger(correctIndex) ? correctIndex : 0,
      explanation: explanation || 'Review the passage details to confirm this answer.',
      targetWord,
    });
  });

  // Glossary sanitization
  const rawGlossary = Array.isArray(raw.glossary) ? raw.glossary : [];
  const glossary = rawGlossary
    .map((g) => ({
      word: sanitizeText(g && g.word, 40).toLowerCase(),
      meaning: sanitizeText(g && g.meaning, 240),
      phonetic: sanitizeText((g && g.phonetic) || '', 80),
      partOfSpeech: sanitizeText((g && g.partOfSpeech) || '', 32),
    }))
    .filter((g) => g.word && g.meaning)
    .slice(0, 12);

  if (errors.length > 0) {
    return { valid: false, errors, normalized: null, metrics };
  }

  return {
    valid: true,
    errors: [],
    metrics,
    normalized: {
      title,
      body,
      interestKeys,
      subtopic: subtopic || 'Core Exploration',
      tier,
      cefr,
      wordCount: metrics.wordCount,
      readability: {
        fleschKincaid: metrics.fleschKincaid,
        avgSentenceLength: metrics.avgSentenceLength,
      },
      glossary,
      questions,
    },
  };
}

function buildGenerationPrompt({ interestLabel, interestKey, tier, subtopic, previousIssues = [] }) {
  const band = getBandForTier(tier);
  const higherTypes = tier >= 4 ? ', tone_purpose' : '';
  const retryFeedback = previousIssues.length > 0
    ? `\nPREVIOUS ATTEMPT ISSUES TO FIX:\n- ${previousIssues.join('\n- ')}\n`
    : '';

  return [
    {
      role: 'system',
      content: `You are an educational English reading passage author for university and ESL students.
CONTENT SAFETY & ACCURACY RULES:
- Write 100% original non-fiction educational prose (never copy copyrighted material).
- Avoid sensitive, graphic, violent, hate-speech, or politically divisive framing.
- Never reference real private individuals or present speculative claims as breaking news.
- Every single comprehension question must be strictly answerable from the passage text alone with one unambiguous correct answer.
- Return STRICT JSON only (no markdown preamble) matching this schema:
{
  "title": "string",
  "subtopic": "string",
  "body": "string",
  "glossary": [{"word":"lowercase","meaning":"clear meaning","phonetic":"/ipa/","partOfSpeech":"noun"}],
  "questions": [
    {
      "type": "main_idea|detail|inference|vocab_in_context|tf_ng${higherTypes}",
      "prompt": "string",
      "options": ["A", "B", "C", "D"],
      "correctIndex": 0,
      "explanation": "Why this option is right based on the text",
      "targetWord": "optional word for vocab_in_context"
    }
  ]
}`,
    },
    {
      role: 'user',
      content: `Write an engaging reading passage about "${interestLabel}" (key: "${interestKey}", subtopic: "${subtopic || interestLabel}") for CEFR ${band.cefr} (Tier ${tier} — ${band.linGrowLevel}).
TARGET METRICS:
- Word count strictly between ${band.wordCount.min} and ${band.wordCount.max} words.
- Average sentence length between ${band.avgSentenceLength.min} and ${band.avgSentenceLength.max} words.
${band.fleschKincaid ? `- Flesch-Kincaid grade level between ${band.fleschKincaid.min} and ${band.fleschKincaid.max}.` : '- Keep vocabulary clear and approachable for Beginner learners.'}
- Include 3 to 5 glossary words that appear in the passage.
- Include 4 to 5 MCQs covering varied question types (main_idea, detail, inference, vocab_in_context, tf_ng${higherTypes}). Each question must have 4 options and a valid integer correctIndex (0-3).${retryFeedback}`,
    },
  ];
}

function buildVerifierPrompt(candidate, tier) {
  const band = getBandForTier(tier);
  return [
    {
      role: 'system',
      content: `You are an educational assessment verifier checking a reading comprehension passage for accuracy, safety, CEFR ${band.cefr} appropriateness, and answerability.
Check carefully:
1. Are all facts safe, accurate, neutral, and non-sensitive?
2. Is every question unambiguously answerable from the passage body alone, with correctIndex matching the explanation and only one defensible option?
3. Does the language match Tier ${tier} (${band.cefr})?
Reply strictly in JSON: {"approved": true, "issues": []} OR {"approved": false, "issues": ["specific issue 1"]}.`,
    },
    {
      role: 'user',
      content: JSON.stringify({
        tier,
        cefr: band.cefr,
        title: candidate.title,
        body: candidate.body,
        questions: candidate.questions,
      }),
    },
  ];
}

/**
 * Generates and verifies a single passage using the Draft -> Deterministic Validator -> Verifier loop.
 * Retries up to 2 times (3 attempts total) on validation or verification failure.
 * Falls back cleanly with ok:false when AI backend is unavailable.
 */
async function generateAndVerifyPassage({
  interestKey,
  tier,
  subtopic = '',
  createdBy = null,
  llmFn = chatCompletion,
}) {
  const safeTier = clampTier(tier);
  const taxonomy = await getActiveTaxonomy();
  const validKeys = new Set(taxonomy.map((t) => t.key));
  const category = taxonomy.find((t) => t.key === interestKey) || {
    key: interestKey,
    label: interestKey,
    subtopics: [],
  };
  const chosenSubtopic = subtopic || (category.subtopics && category.subtopics[0]) || category.label;

  let previousIssues = [];
  const envMax = parseInt(process.env.READING_GEN_MAX_ATTEMPTS, 10);
  const maxAttempts = Number.isFinite(envMax) ? Math.min(3, Math.max(1, envMax)) : 3; // initial + up to 2 retries

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let draftRes = null;
    try {
      draftRes = await llmFn({
        model: DEFAULT_DRAFT_MODEL,
        messages: buildGenerationPrompt({
          interestLabel: category.label,
          interestKey,
          tier: safeTier,
          subtopic: chosenSubtopic,
          previousIssues,
        }),
        temperature: 0.45,
        numPredict: 1400,
        timeoutMs: 35000,
      });
    } catch (_err) {
      draftRes = null;
    }

    if (!draftRes || !draftRes.content) {
      return {
        ok: false,
        reason: 'llm_unavailable',
        attempts: attempt,
        errors: ['Local AI generator is offline or did not return content.'],
      };
    }

    const parsed = parseJsonObject(draftRes.content);
    if (!parsed) {
      previousIssues = ['Response was not valid JSON matching the required schema.'];
      continue;
    }

    const validation = validatePassagePayload(parsed, safeTier, [interestKey], validKeys);
    if (!validation.valid) {
      previousIssues = validation.errors;
      continue;
    }

    // Step 2: Verifier check (DeepSeek-R1 / configured verifier model)
    let verifyRes = null;
    try {
      verifyRes = await llmFn({
        model: DEFAULT_VERIFIER_MODEL,
        messages: buildVerifierPrompt(validation.normalized, safeTier),
        temperature: 0.1,
        numPredict: 400,
        timeoutMs: 25000,
      });
    } catch (_err) {
      verifyRes = null;
    }

    if (!verifyRes || !verifyRes.content) {
      previousIssues = ['Verifier model unavailable or returned empty response.'];
      continue;
    }

    const verifyJson = parseJsonObject(verifyRes.content);
    const isApproved =
      verifyJson &&
      (verifyJson.approved === true || String(verifyJson.verdict || '').toUpperCase() === 'CORRECT');

    if (!isApproved) {
      previousIssues = Array.isArray(verifyJson && verifyJson.issues) && verifyJson.issues.length > 0
        ? verifyJson.issues.map((s) => sanitizeText(s, 200))
        : ['Verifier flagged clarity, factual, or answerability concerns.'];
      continue;
    }

    const slug = `ai-${interestKey}-t${safeTier}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const passage = await ReadingPassage.create({
      ...validation.normalized,
      slug,
      source: 'ai_generated',
      verified: true,
      needsReview: true,
      status: 'approved',
      createdBy: createdBy || null,
    });

    return {
      ok: true,
      passage,
      attempts: attempt,
      errors: [],
    };
  }

  return {
    ok: false,
    reason: 'validation_or_verification_failed',
    attempts: maxAttempts,
    errors: previousIssues,
  };
}

/**
 * Ensures enough unread passages exist for a given interest+tier with:
 *  - kill switch (READING_BG_GENERATION=false)
 *  - in-flight lock per "<interestKey>:<tier>"
 *  - global max concurrency cap (default 1)
 *  - per-key cooldown & per-student rate/daily limit
 *  - per-bucket cap on total stored AI passages
 */
function ensurePassagesWithLock({
  interestKey,
  tier,
  minUnread = 2,
  readPassageIds = [],
  userId = null,
  llmFn = chatCompletion,
}) {
  if (process.env.READING_BG_GENERATION === 'false') {
    return Promise.resolve({ started: false, disabled: true, throttled: true, reason: 'disabled' });
  }

  const safeTier = clampTier(tier);
  const lockKey = getGenerationLockKey(interestKey, safeTier);
  const now = Date.now();
  pruneGenerationMaps(now);

  if (inFlightGenerationLocks.has(lockKey)) {
    return Promise.resolve({
      started: false,
      alreadySufficient: false,
      locked: true,
      promise: inFlightGenerationLocks.get(lockKey),
    });
  }

  // Per-bucket cooldown (prevents repeating failed/offline or just-completed jobs)
  const cooldownUntil = generationKeyCooldowns.get(lockKey) || 0;
  if (now < cooldownUntil) {
    return Promise.resolve({
      started: false,
      throttled: true,
      locked: false,
      reason: 'key_cooldown',
      retryAfterMs: cooldownUntil - now,
    });
  }

  // Global concurrency cap across ALL interests/tiers so students cannot fan out 15 jobs
  if (inFlightGenerationLocks.size >= MAX_CONCURRENT_BG_GENERATIONS) {
    return Promise.resolve({
      started: false,
      throttled: true,
      locked: false,
      reason: 'concurrency_cap',
    });
  }

  // Per-student rate limit & daily cap so one user spamming refresh/chips cannot trigger extra AI jobs
  if (userId) {
    const uid = String(userId);
    const todayStr = new Date(now).toISOString().slice(0, 10);
    const entry = userGenerationTracker.get(uid) || { lastTriggeredAt: 0, dayStr: todayStr, dayCount: 0 };
    if (entry.dayStr !== todayStr) {
      entry.dayStr = todayStr;
      entry.dayCount = 0;
    }
    if (entry.dayCount >= MAX_USER_BG_PER_DAY) {
      return Promise.resolve({
        started: false,
        throttled: true,
        locked: false,
        reason: 'user_daily_cap',
      });
    }
    if (now - entry.lastTriggeredAt < USER_BG_COOLDOWN_MS) {
      return Promise.resolve({
        started: false,
        throttled: true,
        locked: false,
        reason: 'user_cooldown',
      });
    }
    entry.lastTriggeredAt = now;
    entry.dayCount += 1;
    userGenerationTracker.set(uid, entry);
  }

  const jobPromise = (async () => {
    try {
      const [unreadCount, bucketAiCount] = await Promise.all([
        ReadingPassage.countDocuments({
          status: 'approved',
          tier: safeTier,
          interestKeys: interestKey,
          _id: { $nin: readPassageIds },
        }),
        ReadingPassage.countDocuments({
          source: 'ai_generated',
          tier: safeTier,
          interestKeys: interestKey,
          status: { $ne: 'retired' },
        }),
      ]);

      if (unreadCount >= minUnread) {
        return { ok: true, alreadySufficient: true, unreadCount };
      }
      if (bucketAiCount >= MAX_AI_PASSAGES_PER_BUCKET) {
        generationKeyCooldowns.set(lockKey, Date.now() + KEY_FAILURE_COOLDOWN_MS);
        return { ok: false, bucketFull: true, bucketAiCount };
      }

      const result = await generateAndVerifyPassage({ interestKey, tier: safeTier, llmFn });
      const delay = result && result.ok ? KEY_SUCCESS_COOLDOWN_MS : KEY_FAILURE_COOLDOWN_MS;
      generationKeyCooldowns.set(lockKey, Date.now() + delay);
      return result;
    } catch (_err) {
      generationKeyCooldowns.set(lockKey, Date.now() + KEY_FAILURE_COOLDOWN_MS);
      return { ok: false, reason: 'unexpected_error' };
    } finally {
      inFlightGenerationLocks.delete(lockKey);
    }
  })();

  inFlightGenerationLocks.set(lockKey, jobPromise);
  return Promise.resolve({
    started: true,
    alreadySufficient: false,
    locked: false,
    promise: jobPromise,
  });
}

/**
 * Strip answers & explanations before returning passages to students.
 */
function serializePassageForStudent(passageDoc) {
  if (!passageDoc) return null;
  const p = passageDoc.toObject ? passageDoc.toObject() : passageDoc;
  return {
    id: String(p._id),
    slug: p.slug || '',
    title: p.title,
    body: p.body,
    interestKeys: Array.isArray(p.interestKeys) ? p.interestKeys : [],
    subtopic: p.subtopic || '',
    tier: p.tier,
    cefr: p.cefr,
    linGrowLevel: tierToLinGrowLevel(p.tier),
    wordCount: p.wordCount,
    readability: p.readability || { fleschKincaid: 0, avgSentenceLength: 0 },
    glossary: Array.isArray(p.glossary) ? p.glossary : [],
    questions: (p.questions || []).map((q, idx) => ({
      index: idx,
      type: q.type,
      prompt: q.prompt,
      options: q.options,
      targetWord: q.targetWord || '',
    })),
    source: p.source || 'curated',
    verified: Boolean(p.verified),
    qualityStats: p.qualityStats || { timesRead: 0, averageScore: 0, thumbsUp: 0, thumbsDown: 0 },
  };
}

/**
 * Lightweight feed summary serializer: sends only card fields + snippet + slim questions array
 * (no full body, no glossary, no prompt/options/correctIndex/explanation).
 */
function serializePassageSummaryForFeed(passageDoc) {
  if (!passageDoc) return null;
  const p = passageDoc.toObject ? passageDoc.toObject() : passageDoc;
  const rawBody = typeof p.body === 'string' ? p.body : '';
  return {
    id: String(p._id),
    slug: p.slug || '',
    title: p.title,
    body: rawBody.length > 160 ? rawBody.slice(0, 160) : rawBody,
    interestKeys: Array.isArray(p.interestKeys) ? p.interestKeys : [],
    subtopic: p.subtopic || '',
    tier: p.tier,
    cefr: p.cefr,
    linGrowLevel: tierToLinGrowLevel(p.tier),
    wordCount: p.wordCount,
    readability: p.readability || { fleschKincaid: 0, avgSentenceLength: 0 },
    questionCount: Array.isArray(p.questions) ? p.questions.length : 0,
    questions: (p.questions || []).map((q, idx) => ({
      index: idx,
      type: q.type,
      targetWord: q.targetWord || '',
    })),
    source: p.source || 'curated',
    verified: Boolean(p.verified),
    qualityStats: p.qualityStats || { timesRead: 0, averageScore: 0, thumbsUp: 0, thumbsDown: 0 },
  };
}

function updateDailyStreak(user, now = new Date()) {
  const todayStr = now.toISOString().slice(0, 10);
  const lastDate = user.lastActiveDate ? new Date(user.lastActiveDate) : null;
  const lastStr = lastDate && !Number.isNaN(lastDate.getTime()) ? lastDate.toISOString().slice(0, 10) : null;

  if (lastStr === todayStr) {
    if (!user.streak || user.streak < 1) user.streak = 1;
    return user.streak;
  }

  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  if (lastStr === yesterday) {
    user.streak = (user.streak || 0) + 1;
  } else {
    user.streak = 1;
  }
  user.lastActiveDate = now;
  return user.streak;
}

async function upsertReadingWeakWord({ userId, word, phonetic = '', exampleSentence = '' }) {
  const cleanWord = sanitizeText(word, 40).toLowerCase().replace(/[^a-z'-]/g, '');
  if (!cleanWord || cleanWord.length < 2) return null;

  const tip = !phonetic ? generatePhoneticTip(cleanWord) : null;
  const resolvedPhonetic = phonetic || (tip ? tip.phonetic : '');
  const resolvedExample = sanitizeText(exampleSentence, 240);

  const existing = await WeakWord.findOne({ userId, word: cleanWord });
  if (existing) {
    existing.missCount += 1;
    existing.correctStreak = 0;
    existing.stage = 'learning';
    existing.nextReviewAt = new Date();
    existing.source = 'reading';
    if (resolvedPhonetic && !existing.phonetic) existing.phonetic = resolvedPhonetic;
    if (resolvedExample && !existing.exampleSentence) existing.exampleSentence = resolvedExample;
    await existing.save();
    return existing;
  }

  return WeakWord.create({
    userId,
    word: cleanWord,
    phonetic: resolvedPhonetic,
    exampleSentence: resolvedExample,
    missCount: 1,
    correctStreak: 0,
    stage: 'new',
    nextReviewAt: new Date(),
    source: 'reading',
  });
}

function findContextSentence(body, targetWord) {
  const sentences = String(body || '').split(/(?<=[.!?])\s+/);
  const re = new RegExp(`\\b${targetWord.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i');
  return sentences.find((s) => re.test(s)) || '';
}

async function startPassageAttempt({ user, passage }) {
  await ReadingAttempt.deleteMany({
    userId: user._id,
    passageId: passage._id,
    status: 'in_progress',
  });

  return ReadingAttempt.create({
    userId: user._id,
    passageId: passage._id,
    status: 'in_progress',
    startedAt: new Date(),
    tierAtAttempt: passage.tier,
    interestKeys: passage.interestKeys || [],
    totalQuestions: (passage.questions || []).length,
  });
}

async function abandonPassageAttempt({ userId, passageId, attemptId = null }) {
  const filter = {
    userId,
    passageId,
    status: 'in_progress',
  };
  if (attemptId) filter._id = attemptId;
  const res = await ReadingAttempt.deleteMany(filter);
  return { deletedCount: res.deletedCount || 0 };
}

async function lookupWord({ user, word, passage = null, attemptId = null }) {
  const cleanWord = sanitizeText(word, 40).toLowerCase().replace(/[^a-z'-]/g, '');
  if (!cleanWord) return null;

  let glossaryMatch = null;
  let exampleSentence = '';

  if (passage) {
    glossaryMatch = (passage.glossary || []).find((g) => g.word.toLowerCase() === cleanWord) || null;
    exampleSentence = findContextSentence(passage.body, cleanWord);
  } else {
    const foundPassage = await ReadingPassage.findOne({
      status: 'approved',
      'glossary.word': cleanWord,
    }).lean();
    if (foundPassage) {
      glossaryMatch = (foundPassage.glossary || []).find((g) => g.word.toLowerCase() === cleanWord) || null;
      exampleSentence = findContextSentence(foundPassage.body, cleanWord);
    }
  }

  const tip = generatePhoneticTip(cleanWord);
  const meaning = glossaryMatch
    ? glossaryMatch.meaning
    : exampleSentence
      ? `Vocabulary word encountered in reading: "${exampleSentence.slice(0, 140)}"`
      : 'Academic/domain vocabulary encountered in Scholar\'s Citadel reading.';

  if (user && user._id) {
    if (attemptId) {
      await ReadingAttempt.updateOne(
        { _id: attemptId, userId: user._id },
        { $addToSet: { lookedUpWords: cleanWord } }
      ).catch(() => {});
    }
    await upsertReadingWeakWord({
      userId: user._id,
      word: cleanWord,
      phonetic: (glossaryMatch && glossaryMatch.phonetic) || tip.phonetic,
      exampleSentence,
    }).catch(() => {});
  }

  return {
    word: cleanWord,
    meaning,
    phonetic: (glossaryMatch && glossaryMatch.phonetic) || tip.phonetic || '',
    partOfSpeech: (glossaryMatch && glossaryMatch.partOfSpeech) || '',
    stressPattern: tip.stressPattern || '',
    mouthPositionTip: tip.mouthPositionTip || '',
    exampleSentence,
    inGlossary: Boolean(glossaryMatch),
  };
}

async function addWordToVocabularyForge({ user, word, meaning = '', exampleSentence = '' }) {
  const cleanWord = sanitizeText(word, 40).toLowerCase().replace(/[^a-z'-]/g, '');
  if (!cleanWord || cleanWord.length < 2) {
    throw new Error('Valid word is required.');
  }

  const lookup = await lookupWord({ user, word: cleanWord });
  const level = ['Beginner', 'Intermediate', 'Advanced'].includes(user.level) ? user.level : 'Beginner';

  let vocab = await VocabWord.findOne({ word: { $regex: new RegExp(`^${cleanWord}$`, 'i') } });
  if (!vocab) {
    vocab = await VocabWord.create({
      word: cleanWord,
      partOfSpeech: (lookup && lookup.partOfSpeech) || 'vocabulary',
      meaning: sanitizeText(meaning, 240) || (lookup && lookup.meaning) || 'Scholar\'s Citadel vocabulary term.',
      example: sanitizeText(exampleSentence, 260) || (lookup && lookup.exampleSentence) || `Using the word "${cleanWord}" accurately builds fluency.`,
      level,
      active: true,
    });
  }

  let progress = await VocabProgress.findOne({ user: user._id, word: vocab._id });
  if (!progress) {
    progress = await VocabProgress.create({
      user: user._id,
      word: vocab._id,
      mastered: false,
      timesReviewed: 0,
    });
  }

  return { vocab, progress };
}

function buildSkillBreakdown(perQuestionResult) {
  const map = new Map();
  for (const r of perQuestionResult) {
    if (!map.has(r.type)) {
      map.set(r.type, {
        type: r.type,
        label: SKILL_LABELS[r.type] || r.type,
        total: 0,
        correct: 0,
        accuracy: 0,
      });
    }
    const entry = map.get(r.type);
    entry.total += 1;
    if (r.isCorrect) entry.correct += 1;
  }
  const result = [];
  for (const entry of map.values()) {
    entry.accuracy = entry.total > 0 ? Math.round((entry.correct / entry.total) * 100) : 0;
    result.push(entry);
  }
  return result;
}

/**
 * Server-side grading, WPM, XP, streak, badges, WeakWord & TutorMemory logging.
 */
async function submitPassageAttempt({
  user,
  passage,
  answers = [],
  readingTimeSeconds = null,
  attemptId = null,
  lookedUpWords = [],
}) {
  const questions = Array.isArray(passage.questions) ? passage.questions : [];
  if (questions.length === 0) {
    throw new Error('Passage has no questions to grade.');
  }

  const answerMap = new Map();
  if (Array.isArray(answers)) {
    answers.forEach((a) => {
      if (a && Number.isInteger(Number(a.questionIndex)) && Number.isInteger(Number(a.selectedIndex))) {
        const qi = Number(a.questionIndex);
        const si = Number(a.selectedIndex);
        if (qi >= 0 && qi < questions.length && si >= 0 && si <= 3) {
          answerMap.set(qi, si);
        }
      }
    });
  }

  let attempt = null;
  if (attemptId) {
    attempt = await ReadingAttempt.findOne({ _id: attemptId, userId: user._id, passageId: passage._id });
  }
  if (!attempt) {
    attempt = await ReadingAttempt.findOne({
      userId: user._id,
      passageId: passage._id,
      status: 'in_progress',
    }).sort({ createdAt: -1 });
  }

  const now = new Date();
  let elapsedSec = 45;
  const serverElapsed = attempt && attempt.startedAt ? Math.round((now - new Date(attempt.startedAt)) / 1000) : null;
  if (readingTimeSeconds !== null && Number.isFinite(Number(readingTimeSeconds)) && Number(readingTimeSeconds) >= 5) {
    elapsedSec = Math.min(3600, Math.round(Number(readingTimeSeconds)));
  } else if (serverElapsed !== null && serverElapsed >= 5) {
    elapsedSec = Math.min(3600, serverElapsed);
  }

  const wpm = Math.max(20, Math.min(600, Math.round(((passage.wordCount || 100) / elapsedSec) * 60)));

  // Prior completed attempts for speed-improvement comparison
  const priorAttempts = await ReadingAttempt.find({
    userId: user._id,
    status: 'completed',
    ...(attempt ? { _id: { $ne: attempt._id } } : {}),
  })
    .select('wpm interestKeys')
    .lean();

  const priorWpms = priorAttempts.map((a) => a.wpm).filter((n) => n > 0);
  const prevAvgWpm = priorWpms.length > 0
    ? Math.round(priorWpms.reduce((s, n) => s + n, 0) / priorWpms.length)
    : null;

  let correctCount = 0;
  const perQuestionResult = [];
  const normalizedAnswers = [];
  const missedWords = new Set(
    (Array.isArray(lookedUpWords) ? lookedUpWords : [])
      .concat(attempt && Array.isArray(attempt.lookedUpWords) ? attempt.lookedUpWords : [])
      .map((w) => sanitizeText(w, 40).toLowerCase())
      .filter(Boolean)
  );

  questions.forEach((q, idx) => {
    const selectedIndex = answerMap.has(idx) ? answerMap.get(idx) : null;
    if (selectedIndex !== null) {
      normalizedAnswers.push({ questionIndex: idx, selectedIndex });
    }
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) correctCount += 1;
    if (!isCorrect && q.type === 'vocab_in_context' && q.targetWord) {
      missedWords.add(q.targetWord.toLowerCase());
    }
    perQuestionResult.push({
      questionIndex: idx,
      type: q.type,
      selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
      targetWord: q.targetWord || '',
    });
  });

  const score = Math.round((correctCount / questions.length) * 100);
  const skillBreakdown = buildSkillBreakdown(perQuestionResult);

  // XP & bonuses
  const baseXp = 20;
  const scoreBonus = score === 100 ? 15 : score >= 80 ? 10 : 0;
  const speedBonus = prevAvgWpm && wpm > prevAvgWpm && score >= 60 ? 5 : 0;
  const xpAwarded = baseXp + scoreBonus + speedBonus;

  const mergedLookups = Array.from(missedWords);
  if (!attempt) {
    attempt = new ReadingAttempt({
      userId: user._id,
      passageId: passage._id,
      startedAt: new Date(now.getTime() - elapsedSec * 1000),
      tierAtAttempt: passage.tier,
      interestKeys: passage.interestKeys || [],
    });
  }

  attempt.status = 'completed';
  attempt.finishedAt = now;
  attempt.readingTimeSeconds = elapsedSec;
  attempt.wpm = wpm;
  attempt.tierAtAttempt = passage.tier;
  attempt.interestKeys = passage.interestKeys || [];
  attempt.answers = normalizedAnswers;
  attempt.score = score;
  attempt.correctCount = correctCount;
  attempt.totalQuestions = questions.length;
  attempt.perQuestionResult = perQuestionResult;
  attempt.lookedUpWords = mergedLookups;
  attempt.xpAwarded = xpAwarded;
  await attempt.save();

  // Update passage qualityStats
  const prevTimes = (passage.qualityStats && passage.qualityStats.timesRead) || 0;
  const prevAvgScore = (passage.qualityStats && passage.qualityStats.averageScore) || 0;
  const nextTimes = prevTimes + 1;
  const nextAvgScore = Math.round(((prevAvgScore * prevTimes + score) / nextTimes) * 10) / 10;
  passage.qualityStats = {
    ...(passage.qualityStats || {}),
    timesRead: nextTimes,
    averageScore: nextAvgScore,
  };
  await passage.save();

  // Award XP & update daily streak
  await awardXP(user, xpAwarded);
  const newStreak = updateDailyStreak(user, now);
  await user.constructor.updateOne(
    { _id: user._id },
    { $set: { streak: newStreak, lastActiveDate: user.lastActiveDate } }
  );

  // Badges: Curious Mind (5 distinct interests) & Deep Reader (20 completed passages)
  const badgesUnlocked = [];
  const allCompleted = await ReadingAttempt.find({ userId: user._id, status: 'completed' })
    .select('interestKeys')
    .lean();
  const distinctInterests = new Set();
  allCompleted.forEach((a) => (a.interestKeys || []).forEach((k) => distinctInterests.add(k)));

  if (distinctInterests.size >= 5) {
    const b1 = await maybeAwardBadge(user, 'curious_mind', 25);
    if (b1) badgesUnlocked.push({ key: 'curious_mind', name: b1.name, description: b1.description, bonusXp: 25 });
  }
  if (allCompleted.length >= 20) {
    const b2 = await maybeAwardBadge(user, 'deep_reader', 50);
    if (b2) badgesUnlocked.push({ key: 'deep_reader', name: b2.name, description: b2.description, bonusXp: 50 });
  }

  // Log tapped & missed vocabulary into WeakWords (source: 'reading')
  for (const w of mergedLookups.slice(0, 10)) {
    const context = findContextSentence(passage.body, w);
    await upsertReadingWeakWord({ userId: user._id, word: w, exampleSentence: context }).catch(() => {});
  }

  // Log weak comprehension skills into TutorMemory so Ignis knows
  const weakSkills = skillBreakdown.filter((s) => s.accuracy < 60).map((s) => s.label);
  if (weakSkills.length > 0) {
    await addStudentMemory({
      userId: user._id,
      fact: `Needs reading practice in ${weakSkills.join(', ')} (${passage.title}, ${score}%)`,
      category: 'weakness',
      source: 'auto_extracted',
    }).catch(() => {});
  }

  const reviewQuestions = questions.map((q, idx) => {
    const resItem = perQuestionResult[idx];
    return {
      index: idx,
      type: q.type,
      skillLabel: SKILL_LABELS[q.type] || q.type,
      prompt: q.prompt,
      options: q.options,
      selectedIndex: resItem.selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect: resItem.isCorrect,
      explanation: q.explanation,
      targetWord: q.targetWord || '',
    };
  });

  return {
    attemptId: String(attempt._id),
    passageId: String(passage._id),
    passageTitle: passage.title,
    tier: passage.tier,
    cefr: passage.cefr,
    score,
    correctCount,
    totalQuestions: questions.length,
    readingTimeSeconds: elapsedSec,
    wpm,
    prevAvgWpm,
    wpmDelta: prevAvgWpm ? wpm - prevAvgWpm : null,
    skillBreakdown,
    questions: reviewQuestions,
    xpBreakdown: {
      baseXp,
      scoreBonus,
      speedBonus,
      totalXp: xpAwarded,
    },
    totalUserXp: user.xp,
    streak: newStreak,
    dragonEvolution: getDragonEvolution(user.xp),
    badgesUnlocked,
  };
}

async function flagPassage({ userId, passageId, reason }) {
  const cleanReason = sanitizeText(reason || 'Reported by reader', 400);
  const passage = await ReadingPassage.findById(passageId);
  if (!passage) return null;

  const alreadyFlagged = (passage.flags || []).some((f) => String(f.userId) === String(userId));
  if (!alreadyFlagged) {
    passage.flags.push({ userId, reason: cleanReason, createdAt: new Date() });
    passage.qualityStats.flagCount = (passage.qualityStats.flagCount || 0) + 1;
    passage.needsReview = true;
    await passage.save();
  }
  return passage;
}

async function rateAttemptFeedback({ userId, attemptId, thumb }) {
  if (!['up', 'down'].includes(thumb)) {
    throw new Error('thumb must be "up" or "down".');
  }
  const attempt = await ReadingAttempt.findOne({ _id: attemptId, userId });
  if (!attempt) return null;

  const prevThumb = attempt.feedbackThumb || null;
  if (prevThumb === thumb) {
    return { attempt, passageStats: null };
  }

  const passage = await ReadingPassage.findById(attempt.passageId);
  attempt.feedbackThumb = thumb;
  await attempt.save();

  if (passage) {
    if (!passage.qualityStats) passage.qualityStats = {};
    if (prevThumb === 'up' && (passage.qualityStats.thumbsUp || 0) > 0) passage.qualityStats.thumbsUp -= 1;
    if (prevThumb === 'down' && (passage.qualityStats.thumbsDown || 0) > 0) passage.qualityStats.thumbsDown -= 1;
    if (thumb === 'up') passage.qualityStats.thumbsUp = (passage.qualityStats.thumbsUp || 0) + 1;
    if (thumb === 'down') passage.qualityStats.thumbsDown = (passage.qualityStats.thumbsDown || 0) + 1;
    await passage.save();
  }

  return {
    attempt,
    passageStats: passage ? passage.qualityStats : null,
  };
}

async function getStudentReadingHistory(userId, limit = 20) {
  const attempts = await ReadingAttempt.find({ userId, status: 'completed' })
    .sort({ finishedAt: -1 })
    .limit(Math.min(50, Math.max(1, limit)))
    .populate('passageId', 'title tier cefr interestKeys subtopic wordCount source')
    .lean();

  return attempts.map((a) => ({
    id: String(a._id),
    passageId: a.passageId ? String(a.passageId._id) : null,
    title: a.passageId ? a.passageId.title : 'Archived Passage',
    tier: a.tierAtAttempt || (a.passageId && a.passageId.tier) || 1,
    cefr: (a.passageId && a.passageId.cefr) || cefrForTier(a.tierAtAttempt || 1),
    interestKeys: a.interestKeys && a.interestKeys.length ? a.interestKeys : (a.passageId ? a.passageId.interestKeys : []),
    score: a.score,
    correctCount: a.correctCount,
    totalQuestions: a.totalQuestions,
    wpm: a.wpm,
    readingTimeSeconds: a.readingTimeSeconds,
    xpAwarded: a.xpAwarded,
    feedbackThumb: a.feedbackThumb || null,
    finishedAt: a.finishedAt,
  }));
}

async function getStudentReadingProgress(userId) {
  const attempts = await ReadingAttempt.find({ userId, status: 'completed' })
    .sort({ finishedAt: 1 })
    .lean();

  const totalCompleted = attempts.length;
  const avgScore = totalCompleted > 0
    ? Math.round(attempts.reduce((s, a) => s + (a.score || 0), 0) / totalCompleted)
    : 0;
  const avgWpm = totalCompleted > 0
    ? Math.round(attempts.reduce((s, a) => s + (a.wpm || 0), 0) / totalCompleted)
    : 0;

  const byInterestMap = new Map();
  const byTierMap = new Map();
  const byTypeMap = new Map();

  for (const a of attempts) {
    (a.interestKeys || []).forEach((k) => {
      if (!byInterestMap.has(k)) byInterestMap.set(k, { interestKey: k, count: 0, totalScore: 0 });
      const e = byInterestMap.get(k);
      e.count += 1;
      e.totalScore += a.score || 0;
    });

    const t = a.tierAtAttempt || 1;
    if (!byTierMap.has(t)) byTierMap.set(t, { tier: t, cefr: cefrForTier(t), count: 0, totalScore: 0 });
    const te = byTierMap.get(t);
    te.count += 1;
    te.totalScore += a.score || 0;

    (a.perQuestionResult || []).forEach((q) => {
      if (!byTypeMap.has(q.type)) {
        byTypeMap.set(q.type, { type: q.type, label: SKILL_LABELS[q.type] || q.type, total: 0, correct: 0 });
      }
      const qe = byTypeMap.get(q.type);
      qe.total += 1;
      if (q.isCorrect) qe.correct += 1;
    });
  }

  const byInterest = Array.from(byInterestMap.values()).map((e) => ({
    interestKey: e.interestKey,
    count: e.count,
    avgScore: Math.round(e.totalScore / e.count),
  }));

  const byTier = Array.from(byTierMap.values())
    .sort((a, b) => a.tier - b.tier)
    .map((e) => ({
      tier: e.tier,
      cefr: e.cefr,
      count: e.count,
      avgScore: Math.round(e.totalScore / e.count),
    }));

  const byQuestionType = Array.from(byTypeMap.values()).map((e) => ({
    type: e.type,
    label: e.label,
    total: e.total,
    correct: e.correct,
    accuracy: e.total > 0 ? Math.round((e.correct / e.total) * 100) : 0,
  }));

  const wpmTrend = attempts.slice(-10).map((a, idx) => ({
    index: idx + 1,
    wpm: a.wpm,
    score: a.score,
    finishedAt: a.finishedAt,
  }));

  return {
    totalCompleted,
    avgScore,
    avgWpm,
    distinctInterestsCount: byInterest.length,
    byInterest,
    byTier,
    byQuestionType,
    wpmTrend,
  };
}

/**
 * Teacher Analytics Widget: class reading scores by interest & question type, avg WPM,
 * and students showing declining comprehension.
 */
async function getTeacherReadingAnalytics({ studentIds = null } = {}) {
  const filter = { status: 'completed' };
  if (Array.isArray(studentIds)) {
    filter.userId = { $in: studentIds };
  }

  const attempts = await ReadingAttempt.find(filter)
    .sort({ finishedAt: 1 })
    .populate('userId', 'name email section level')
    .lean();

  const totalAttempts = attempts.length;
  const avgScore = totalAttempts > 0
    ? Math.round(attempts.reduce((s, a) => s + (a.score || 0), 0) / totalAttempts)
    : 0;
  const avgWpm = totalAttempts > 0
    ? Math.round(attempts.reduce((s, a) => s + (a.wpm || 0), 0) / totalAttempts)
    : 0;

  const byInterestMap = new Map();
  const byTypeMap = new Map();
  const byStudentMap = new Map();

  for (const a of attempts) {
    (a.interestKeys || []).forEach((k) => {
      if (!byInterestMap.has(k)) byInterestMap.set(k, { interestKey: k, count: 0, totalScore: 0, totalWpm: 0 });
      const e = byInterestMap.get(k);
      e.count += 1;
      e.totalScore += a.score || 0;
      e.totalWpm += a.wpm || 0;
    });

    (a.perQuestionResult || []).forEach((q) => {
      if (!byTypeMap.has(q.type)) {
        byTypeMap.set(q.type, { type: q.type, label: SKILL_LABELS[q.type] || q.type, total: 0, correct: 0 });
      }
      const qe = byTypeMap.get(q.type);
      qe.total += 1;
      if (q.isCorrect) qe.correct += 1;
    });

    if (a.userId) {
      const uid = String(a.userId._id || a.userId);
      if (!byStudentMap.has(uid)) {
        byStudentMap.set(uid, {
          userId: uid,
          name: a.userId.name || 'Student',
          email: a.userId.email || '',
          section: a.userId.section || 'A',
          scores: [],
        });
      }
      byStudentMap.get(uid).scores.push(a.score || 0);
    }
  }

  const decliningStudents = [];
  for (const s of byStudentMap.values()) {
    if (s.scores.length >= 4) {
      const recent = s.scores.slice(-2);
      const prev = s.scores.slice(-4, -2);
      const recentAvg = Math.round((recent[0] + recent[1]) / 2);
      const prevAvg = Math.round((prev[0] + prev[1]) / 2);
      if (recentAvg <= prevAvg - 15 || recentAvg < 55) {
        decliningStudents.push({
          userId: s.userId,
          name: s.name,
          email: s.email,
          section: s.section,
          recentAvg,
          prevAvg,
          delta: recentAvg - prevAvg,
          attemptsCount: s.scores.length,
        });
      }
    }
  }

  return {
    totalAttempts,
    avgScore,
    avgWpm,
    byInterest: Array.from(byInterestMap.values()).map((e) => ({
      interestKey: e.interestKey,
      count: e.count,
      avgScore: Math.round(e.totalScore / e.count),
      avgWpm: Math.round(e.totalWpm / e.count),
    })),
    byQuestionType: Array.from(byTypeMap.values()).map((e) => ({
      type: e.type,
      label: e.label,
      total: e.total,
      correct: e.correct,
      accuracy: e.total > 0 ? Math.round((e.correct / e.total) * 100) : 0,
    })),
    decliningStudents: decliningStudents.sort((a, b) => a.delta - b.delta),
  };
}

module.exports = {
  VALID_QUESTION_TYPES,
  SKILL_LABELS,
  getActiveGenerationLocks,
  clearGenerationState,
  getGenerationLockKey,
  parseJsonObject,
  validatePassagePayload,
  generateAndVerifyPassage,
  ensurePassagesWithLock,
  serializePassageForStudent,
  serializePassageSummaryForFeed,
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
};
