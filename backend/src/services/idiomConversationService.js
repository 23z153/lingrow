/**
 * idiomConversationService.js — "Grove Conversations": optional real-life
 * practice for Whispering Grove expressions.
 *
 * Reuses the existing AI Tutor infrastructure (shared Ollama client, same
 * PRIMARY_MODEL) instead of introducing a new AI provider. The model is
 * asked for strict JSON; every field is validated and clamped server-side
 * before anything is returned to the browser. The overall score is computed
 * by us from the validated criteria (never taken from the model), and a
 * deterministic expression-usage check caps the expression score when the
 * student did not actually use the target expression.
 *
 * Failure policy: if the AI is unavailable, times out, or returns output
 * that fails validation, the service throws a coded, retryable error. It
 * never fabricates a passing score.
 */

const { chatCompletion, DEFAULT_FAST_MODEL } = require('./ollamaClient');

const DEFAULT_TIMEOUT_MS = () => parseInt(process.env.IDIOM_CONVERSATION_TIMEOUT_MS, 10) || 45000;
const MAX_REPLY_LENGTH = 800;

/**
 * Default evaluator: uses the same shared Ollama client and configured
 * PRIMARY_MODEL as the AI Tutor, but asks for JSON-formatted output so the
 * grading payload is machine-checkable. Kept injectable for tests.
 */
async function defaultEvaluator({ prompt, timeoutMs }) {
  const res = await chatCompletion({
    model: process.env.PRIMARY_MODEL || DEFAULT_FAST_MODEL,
    messages: [
      {
        role: 'system',
        content:
          'You are a strict English communication coach. Reply with valid JSON only, following the requested schema exactly. Never invent extra fields.',
      },
      { role: 'user', content: prompt },
    ],
    temperature: 0.2,
    numPredict: 220,
    format: 'json',
    timeoutMs,
  });
  return res.content;
}

let evaluator = defaultEvaluator;
function __setEvaluator(fn) {
  evaluator = typeof fn === 'function' ? fn : defaultEvaluator;
}
function __resetEvaluator() {
  evaluator = defaultEvaluator;
}

function codedError(code, message, { retryable = true, status = 502 } = {}) {
  const err = new Error(message);
  err.code = code;
  err.retryable = retryable;
  err.status = status;
  return err;
}

const SCENARIOS = [
  {
    id: 'job-interview',
    title: 'Job interview',
    situation: 'You are in a final-round interview for a software role. The interviewer asks about a project that slipped.',
    partnerMessage: "So tell me about a time a project didn't go as planned. What did you do?",
    followUp: 'Thanks — and how did the team react to that decision?',
  },
  {
    id: 'college-discussion',
    title: 'College discussion',
    situation: 'Your seminar group is debating whether the college should host more industry workshops.',
    partnerMessage: "I feel like these workshops take time away from our actual syllabus. What's your take?",
    followUp: 'Interesting. Could you give me a concrete example from your own course?',
  },
  {
    id: 'workplace-meeting',
    title: 'Workplace meeting',
    situation: 'A sprint review is running long and a decision about the release date is needed now.',
    partnerMessage: 'We still have two open bugs. Should we delay the release or ship as planned?',
    followUp: 'Okay, and who should own the follow-up on that?',
  },
  {
    id: 'friend-chat',
    title: 'Talking to a friend',
    situation: 'A close friend calls you after a rough week to vent about their internship.',
    partnerMessage: "Honestly, my manager keeps changing the requirements. I'm this close to quitting. What would you do?",
    followUp: "That's fair. What would you say if I decided to stay?",
  },
  {
    id: 'difficult-moment',
    title: 'Handling a difficult situation',
    situation: 'You must tell a teammate that their part of the demo was not ready, minutes before a client call.',
    partnerMessage: "The slides look fine to me. Are you sure we're not overreacting?",
    followUp: 'Alright, let’s fix it together. Where do we start?',
  },
  {
    id: 'team-collaboration',
    title: 'Team collaboration',
    situation: 'Your team is planning a migration and two engineers disagree on the approach.',
    partnerMessage: "I think rewriting everything is cleaner, but it's risky. What's your view?",
    followUp: 'If we go with your option, what is the first step?',
  },
];

const CATEGORY_PREFERRED_SCENARIOS = {
  'Workplace & Corporate': ['workplace-meeting', 'team-collaboration'],
  'Campus & Academics': ['college-discussion', 'friend-chat'],
  'Placement & Interviews': ['job-interview', 'workplace-meeting'],
  'Daily Life & Social': ['friend-chat', 'difficult-moment'],
  'Leadership & Negotiation': ['team-collaboration', 'workplace-meeting'],
};

/** Returns all scenarios, with category-relevant ones first. */
function getScenarios(category) {
  const preferred = CATEGORY_PREFERRED_SCENARIOS[category] || [];
  return [...SCENARIOS]
    .map((s, idx) => ({
      id: s.id,
      title: s.title,
      situation: s.situation,
      partnerMessage: s.partnerMessage,
      recommended: preferred.includes(s.id),
      order: preferred.includes(s.id) ? preferred.indexOf(s.id) : 100 + idx,
    }))
    .sort((a, b) => a.order - b.order)
    .map(({ order, ...s }) => s);
}

function getScenarioById(id) {
  return SCENARIOS.find((s) => s.id === id) || null;
}

function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Deterministic check that the student actually used the target expression.
 * Idioms must appear as the exact phrase. Phrasal verbs may be separated by
 * an object ("put the meeting off"), so the base verb and every particle
 * must all appear, in order.
 */
function containsExpression(reply, expressionDoc) {
  const replyNorm = ` ${normalizeText(reply)} `;
  const exprNorm = normalizeText(expressionDoc.expression);
  if (!exprNorm) return false;

  if (expressionDoc.type === 'phrasal_verb') {
    const words = exprNorm.split(' ');
    let cursor = 0;
    for (const word of words) {
      const at = replyNorm.indexOf(` ${word} `, cursor);
      if (at === -1) {
        // allow inflected first word (e.g. "putting")
        if (word === words[0] && new RegExp(`\\b${word}\\w*\\b`).test(replyNorm)) {
          continue;
        }
        return false;
      }
      cursor = at + word.length + 1;
    }
    return true;
  }

  return replyNorm.includes(` ${exprNorm} `);
}

function buildEvaluationPrompt({ expressionDoc, scenario, studentReply }) {
  const separability =
    expressionDoc.type === 'phrasal_verb'
      ? `SEPARABILITY: ${expressionDoc.isSeparable ? 'Separable' : 'Inseparable'}. ${expressionDoc.separableNote || ''}`
      : '';

  return [
    'You are an English communication coach grading a student reply in a real-life conversation practice.',
    'Evaluate the reply and answer with strict JSON only.',
    '',
    `TARGET EXPRESSION: "${expressionDoc.expression}"`,
    `MEANING: ${expressionDoc.stage1_discover?.figurativeMeaning || ''}`,
    `TYPE: ${expressionDoc.type === 'phrasal_verb' ? 'phrasal verb' : 'idiom'}`,
    separability,
    '',
    `SITUATION: ${scenario.title} — ${scenario.situation}`,
    `CONVERSATION PARTNER SAID: "${scenario.partnerMessage}"`,
    `STUDENT REPLY: "${studentReply}"`,
    '',
    'Score each criterion as an integer from 0 to 100:',
    '- meaning: the reply conveys the intended meaning of the target expression',
    '- context: appropriate for the situation and register',
    '- grammar: grammatical accuracy',
    '- naturalness: sounds like natural spoken English',
    '- expressionUse: the target expression is used correctly (form and meaning)',
    '',
    'Respond with ONLY this JSON object (no markdown, no extra text):',
    '{"meaning":0,"context":0,"grammar":0,"naturalness":0,"expressionUse":0,"feedback":"one or two short sentences of feedback","betterExample":"one improved sentence that uses the expression","partnerFollowUp":"a natural next message from the conversation partner"}',
    '',
    'Rules: scores must be integers 0-100; feedback must be at most two sentences; never reveal any answer key.',
  ]
    .filter(Boolean)
    .join('\n');
}

function extractJson(text) {
  const str = String(text || '').trim();
  const fenced = str.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidates = [];
  if (fenced) candidates.push(fenced[1].trim());
  const start = str.indexOf('{');
  const end = str.lastIndexOf('}');
  if (start !== -1 && end > start) candidates.push(str.slice(start, end + 1));

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    } catch (_) {
      /* try next candidate */
    }
  }
  return null;
}

function scoreValue(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.min(100, Math.round(value)));
  }
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Math.max(0, Math.min(100, Math.round(Number(value))));
  }
  return null;
}

/**
 * Validate the raw model output. Returns a normalized evaluation or null
 * when the output cannot be trusted.
 */
function parseEvaluation(rawText) {
  const parsed = extractJson(rawText);
  if (!parsed) return null;

  const criteria = {};
  for (const key of ['meaning', 'context', 'grammar', 'naturalness', 'expressionUse']) {
    const v = scoreValue(parsed[key]);
    if (v === null) return null;
    criteria[key] = v;
  }

  const feedback = typeof parsed.feedback === 'string' ? parsed.feedback.trim().slice(0, 500) : '';
  if (!feedback) return null;

  const betterExample =
    typeof parsed.betterExample === 'string' ? parsed.betterExample.trim().slice(0, 300) : '';
  const partnerFollowUp =
    typeof parsed.partnerFollowUp === 'string' ? parsed.partnerFollowUp.trim().slice(0, 300) : '';

  return { criteria, feedback, betterExample, partnerFollowUp };
}

function computeOverall(criteria) {
  const overall =
    criteria.meaning * 0.25 +
    criteria.context * 0.2 +
    criteria.grammar * 0.2 +
    criteria.naturalness * 0.15 +
    criteria.expressionUse * 0.2;
  return Math.max(0, Math.min(100, Math.round(overall)));
}

function withTimeout(promise, ms, makeError) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(makeError()), ms);
    if (timer && typeof timer.unref === 'function') timer.unref();
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Evaluate one conversation turn.
 *
 * @returns {Promise<{criteria:Object, overall:number, passed:boolean,
 *   feedback:string, betterExample:string, partnerFollowUp:string,
 *   expressionUsed:boolean}>}
 */
async function evaluateReply({
  expressionDoc,
  scenario,
  studentReply,
  studentProfile = null,
  timeoutMs = DEFAULT_TIMEOUT_MS(),
}) {
  const reply = String(studentReply || '').trim();
  if (!reply) {
    throw codedError('CONVERSATION_EMPTY_REPLY', 'Write a reply before sending.', {
      retryable: false,
      status: 400,
    });
  }
  if (reply.length > MAX_REPLY_LENGTH) {
    throw codedError('CONVERSATION_REPLY_TOO_LONG', `Reply must be under ${MAX_REPLY_LENGTH} characters.`, {
      retryable: false,
      status: 400,
    });
  }

  const expressionUsed = containsExpression(reply, expressionDoc);
  const prompt = buildEvaluationPrompt({ expressionDoc, scenario, studentReply: reply });

  let raw;
  try {
    raw = await withTimeout(
      Promise.resolve(
        evaluator({
          prompt,
          timeoutMs,
          studentProfile,
        })
      ),
      timeoutMs,
      () => codedError('CONVERSATION_TIMEOUT', 'The AI coach took too long to respond. Please retry.', {
        retryable: true,
        status: 504,
      })
    );
  } catch (err) {
    if (err && err.code && typeof err.code === 'string') throw err;
    // AbortError from the Ollama client timeout (or any other low-level
    // failure) is reported as a clean, retryable timeout.
    if (err && (err.name === 'AbortError' || err.name === 'TimeoutError' || err.code === 20)) {
      throw codedError('CONVERSATION_TIMEOUT', 'The AI coach took too long to respond. Please retry.', {
        retryable: true,
        status: 504,
      });
    }
    throw codedError(
      'CONVERSATION_AI_UNAVAILABLE',
      'The AI coach is unavailable right now. Please retry.',
      { retryable: true, status: 503 }
    );
  }

  const rawText = typeof raw === 'string' ? raw : raw && (raw.reply || raw.text || raw.message);
  const evaluation = parseEvaluation(rawText);
  if (!evaluation) {
    throw codedError(
      'CONVERSATION_INVALID_AI_RESPONSE',
      'The AI coach returned an unusable response. Please retry.',
      { retryable: true, status: 502 }
    );
  }

  const criteria = { ...evaluation.criteria };
  if (!expressionUsed) {
    // Never let the model over-credit a missing expression.
    criteria.expressionUse = Math.min(criteria.expressionUse, 25);
  }

  const overall = computeOverall(criteria);
  return {
    criteria,
    overall,
    passed: overall >= 60,
    feedback: evaluation.feedback,
    betterExample: evaluation.betterExample,
    partnerFollowUp: evaluation.partnerFollowUp || scenario.followUp || '',
    expressionUsed,
  };
}

module.exports = {
  SCENARIOS,
  getScenarios,
  getScenarioById,
  containsExpression,
  buildEvaluationPrompt,
  parseEvaluation,
  computeOverall,
  evaluateReply,
  __setEvaluator,
  __resetEvaluator,
};
