'use strict';

const VALID_VISUAL_TYPES = new Set([
  'sentenceAnatomy',
  'timeline',
  'positionScene',
  'comparison',
  'decisionFlow',
  'buildingBlocks',
]);

const PLACEHOLDER_PATTERNS = [
  /core principles, usage guidelines, and practical examples/i,
  /comprehensive grammar question set and practice exercises/i,
  /\blorem ipsum\b/i,
  /\btodo\b/i,
  /\btbd\b/i,
  /\bplaceholder\b/i,
  /insert .+ here/i,
];

const RAW_HTML_PATTERN = /<\s*(script|iframe|object|embed|style|img|svg|div|span|p|b|i|a|br|hr|table|tr|td|th|ul|ol|li|h[1-6]|on\w+\s*=)[^>]*>/i;

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[“”"'`’‘]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function collectStrings(obj, prefix = '', out = []) {
  if (typeof obj === 'string') {
    out.push({ path: prefix, value: obj });
  } else if (Array.isArray(obj)) {
    obj.forEach((item, idx) => collectStrings(item, `${prefix}[${idx}]`, out));
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      collectStrings(v, prefix ? `${prefix}.${k}` : k, out);
    }
  }
  return out;
}

function validateVisualData(visual, idx, errors) {
  const prefix = `visuals[${idx}]`;
  if (!visual || typeof visual !== 'object') {
    errors.push(`${prefix} must be an object`);
    return;
  }
  if (!VALID_VISUAL_TYPES.has(visual.type)) {
    errors.push(`${prefix}.type "${visual.type}" is invalid (expected one of: ${[...VALID_VISUAL_TYPES].join(', ')})`);
    return;
  }
  if (!visual.alt || typeof visual.alt !== 'string' || !visual.alt.trim()) {
    errors.push(`${prefix}.alt is required for accessibility`);
  }
  const d = visual.data;
  if (!d || typeof d !== 'object') {
    errors.push(`${prefix}.data must be an object`);
    return;
  }
  switch (visual.type) {
    case 'sentenceAnatomy':
      if (!Array.isArray(d.parts) || d.parts.length < 2) {
        errors.push(`${prefix}.data.parts must have at least 2 labelled segments`);
      } else {
        d.parts.forEach((p, pIdx) => {
          if (!p || !String(p.text || '').trim() || !String(p.label || '').trim()) {
            errors.push(`${prefix}.data.parts[${pIdx}] requires non-empty text and label`);
          }
        });
      }
      break;
    case 'timeline':
      if (!Array.isArray(d.events) || d.events.length < 1) {
        errors.push(`${prefix}.data.events must have at least 1 event`);
      }
      break;
    case 'positionScene':
      if (!Array.isArray(d.items) || d.items.length < 1) {
        errors.push(`${prefix}.data.items must have at least 1 positioned item`);
      }
      break;
    case 'comparison':
      if (!Array.isArray(d.rows) || d.rows.length < 1 || !Array.isArray(d.columns) || d.columns.length < 2) {
        errors.push(`${prefix}.data requires columns (>=2) and rows (>=1)`);
      }
      break;
    case 'decisionFlow':
      if (!Array.isArray(d.steps) || d.steps.length < 2) {
        errors.push(`${prefix}.data.steps must have at least 2 steps`);
      }
      break;
    case 'buildingBlocks':
      if (!Array.isArray(d.blocks) || d.blocks.length < 2) {
        errors.push(`${prefix}.data.blocks must have at least 2 blocks`);
      }
      break;
    default:
      break;
  }
}

/**
 * Checks whether any lesson sentence copies a test question or option verbatim.
 */
function findCopiedTestSentences(lesson, questions = []) {
  const overlapErrors = [];
  const questionBank = [];

  for (const q of questions || []) {
    const qNorm = normalizeText(q.question || q.questionText || '');
    // Extract quoted sentences from prompts like: Identify the subject: "The professor teaches."
    const quoted = String(q.question || q.questionText || '').match(/["“]([^"”]{12,})["”]/g) || [];
    for (const seg of quoted) {
      const n = normalizeText(seg);
      if (n.split(' ').length >= 4) questionBank.push({ qId: q.questionId || '', text: n });
    }
    const opts = Array.isArray(q.options)
      ? q.options
      : [q.optionA, q.optionB, q.optionC, q.optionD].filter(Boolean);
    for (const opt of opts) {
      const n = normalizeText(opt);
      if (n.split(' ').length >= 4) {
        questionBank.push({ qId: q.questionId || '', text: n });
      }
    }
    if (qNorm.split(' ').length >= 5) {
      questionBank.push({ qId: q.questionId || '', text: qNorm });
    }
  }

  const candidateFields = [];
  (lesson.examples || []).forEach((ex, i) => candidateFields.push({ path: `examples[${i}].sentence`, text: ex.sentence }));
  (lesson.mistakes || []).forEach((m, i) => {
    candidateFields.push({ path: `mistakes[${i}].wrong`, text: m.wrong });
    candidateFields.push({ path: `mistakes[${i}].right`, text: m.right });
  });
  (lesson.quickChecks || []).forEach((qc, i) => {
    candidateFields.push({ path: `quickChecks[${i}].prompt`, text: qc.prompt });
    (qc.options || []).forEach((opt, oi) => candidateFields.push({ path: `quickChecks[${i}].options[${oi}]`, text: opt }));
  });

  for (const cand of candidateFields) {
    const norm = normalizeText(cand.text);
    if (!norm || norm.split(' ').length < 4) continue;
    const hit = questionBank.find((qb) => qb.text === norm || (norm.length >= 20 && qb.text.includes(norm)) || (qb.text.length >= 20 && norm.includes(qb.text)));
    if (hit) {
      overlapErrors.push(`${cand.path} matches test bank text (${hit.qId || 'question'}): "${cand.text}"`);
    }
  }

  return overlapErrors;
}

/**
 * Validates a GrammarTopic.lesson object.
 * Returns { valid: boolean, errors: string[], warnings: string[] }.
 */
function validateLesson(lesson, { questions = [], strictPublish = false } = {}) {
  const errors = [];
  const warnings = [];

  if (!lesson || typeof lesson !== 'object') {
    return { valid: false, errors: ['lesson must be an object'], warnings };
  }

  const status = lesson.status || 'draft';
  if (!['draft', 'published'].includes(status)) {
    errors.push(`status must be "draft" or "published", got "${status}"`);
  }

  if (lesson.version !== undefined && (!Number.isInteger(Number(lesson.version)) || Number(lesson.version) < 1)) {
    errors.push('version must be an integer >= 1');
  }

  const readingMinutes = Number(lesson.readingMinutes);
  if (!Number.isFinite(readingMinutes) || readingMinutes < 1 || readingMinutes > 30) {
    errors.push('readingMinutes must be a number between 1 and 30');
  }

  if (!String(lesson.hook || '').trim()) errors.push('hook is required');
  if (!String(lesson.definition || '').trim()) errors.push('definition is required');
  if (!String(lesson.memoryTrick || '').trim()) errors.push('memoryTrick is required');

  if (!Array.isArray(lesson.outcomes) || lesson.outcomes.length < 2 || lesson.outcomes.length > 4) {
    errors.push('outcomes must contain 2–4 concise items');
  } else if (lesson.outcomes.some((o) => !String(o || '').trim())) {
    errors.push('outcomes cannot contain empty strings');
  }

  if (!Array.isArray(lesson.rules) || lesson.rules.length < 1) {
    errors.push('rules must contain at least 1 rule');
  } else {
    lesson.rules.forEach((r, i) => {
      if (!r || !String(r.title || '').trim() || !String(r.explanation || '').trim()) {
        errors.push(`rules[${i}] requires non-empty title and explanation`);
      }
    });
  }

  if (!Array.isArray(lesson.visuals) || lesson.visuals.length < 1) {
    errors.push('visuals must contain at least 1 visual diagram');
  } else {
    lesson.visuals.forEach((v, i) => validateVisualData(v, i, errors));
  }

  if (!Array.isArray(lesson.examples) || lesson.examples.length < 3) {
    errors.push('examples must contain at least 3 worked examples');
  } else {
    let prevDiff = 0;
    lesson.examples.forEach((ex, i) => {
      if (!ex || !String(ex.sentence || '').trim() || !String(ex.explanation || '').trim()) {
        errors.push(`examples[${i}] requires non-empty sentence and explanation`);
      }
      const d = Number(ex && ex.difficulty);
      if (![1, 2, 3].includes(d)) {
        errors.push(`examples[${i}].difficulty must be 1, 2, or 3`);
      } else if (d < prevDiff) {
        warnings.push(`examples[${i}].difficulty (${d}) decreases from previous example (${prevDiff}); prefer easy → harder`);
      }
      if ([1, 2, 3].includes(d)) prevDiff = d;
    });
  }

  if (!Array.isArray(lesson.mistakes) || lesson.mistakes.length < 2) {
    errors.push('mistakes must contain at least 2 wrong → right pairs');
  } else {
    lesson.mistakes.forEach((m, i) => {
      if (!m || !String(m.wrong || '').trim() || !String(m.right || '').trim() || !String(m.why || '').trim()) {
        errors.push(`mistakes[${i}] requires non-empty wrong, right, and why`);
      }
    });
  }

  if (!Array.isArray(lesson.quickChecks) || lesson.quickChecks.length < 2 || lesson.quickChecks.length > 4) {
    errors.push('quickChecks must contain 2–4 ungraded checks');
  } else {
    lesson.quickChecks.forEach((qc, i) => {
      if (!qc || !String(qc.prompt || '').trim() || !String(qc.why || '').trim()) {
        errors.push(`quickChecks[${i}] requires non-empty prompt and why`);
      }
      if (!Array.isArray(qc.options) || qc.options.length < 2 || qc.options.length > 5) {
        errors.push(`quickChecks[${i}].options must have 2–5 choices`);
      } else if (qc.options.some((o) => !String(o || '').trim())) {
        errors.push(`quickChecks[${i}].options cannot contain empty strings`);
      }
      const ans = Number(qc.answer);
      if (!Number.isInteger(ans) || ans < 0 || !Array.isArray(qc.options) || ans >= qc.options.length) {
        errors.push(`quickChecks[${i}].answer (${qc.answer}) is out of range for options`);
      }
    });
  }

  if (!Array.isArray(lesson.summary) || lesson.summary.length < 2) {
    errors.push('summary must contain at least 2 concise takeaway points');
  } else if (lesson.summary.some((s) => !String(s || '').trim())) {
    errors.push('summary cannot contain empty strings');
  }

  // Check for placeholder text and unsafe raw HTML across all string fields
  const allStrings = collectStrings(lesson);
  for (const { path: fieldPath, value } of allStrings) {
    if (PLACEHOLDER_PATTERNS.some((re) => re.test(value))) {
      errors.push(`${fieldPath} contains placeholder text`);
    }
    if (RAW_HTML_PATTERN.test(value)) {
      errors.push(`${fieldPath} contains raw HTML markup (render text via components only)`);
    }
  }

  // Check for copied test sentences against the topic's question bank
  if (Array.isArray(questions) && questions.length > 0) {
    const overlaps = findCopiedTestSentences(lesson, questions);
    overlaps.forEach((msg) => errors.push(msg));
  }

  if (strictPublish && errors.length > 0) {
    return { valid: false, errors, warnings };
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Finds questions inside a topic's question bank that contain duplicate options.
 * Supports both exact (case-sensitive) and case-insensitive checks.
 * Never mutates questions — report-only.
 */
function findDuplicateOptionQuestions(questions = [], { caseSensitive = true } = {}) {
  const findings = [];
  for (const q of questions || []) {
    const rawOpts = Array.isArray(q.options)
      ? q.options
      : [q.optionA, q.optionB, q.optionC, q.optionD];
    const normalized = rawOpts.map((o) => {
      const s = String(o == null ? '' : o).trim();
      return caseSensitive ? s : s.toLowerCase();
    });
    if (new Set(normalized).size < normalized.length) {
      findings.push({
        questionId: q.questionId || '',
        questionText: String(q.question || q.questionText || ''),
        options: rawOpts.map((o) => String(o == null ? '' : o)),
      });
    }
  }
  return findings;
}

module.exports = {
  VALID_VISUAL_TYPES,
  validateLesson,
  findCopiedTestSentences,
  findDuplicateOptionQuestions,
  normalizeText,
};
