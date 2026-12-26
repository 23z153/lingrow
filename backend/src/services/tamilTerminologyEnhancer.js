'use strict';

const {
  ACTIVE_APPROVED_MAPPINGS,
  findApprovedMapping,
} = require('./tamilReviewedTerminologyRegistry');

/**
 * Deterministic, context-aware Tamil terminology enhancement.
 *
 * Runs after the configured translation provider (IndicTrans2 / Google) returns
 * Tamil text and before the result is cached. It never calls a model, network,
 * or external service and never throws: any unexpected input or error returns
 * the original provider output unchanged.
 *
 * Design:
 * - Grammar and vocabulary terminology are kept in separate maps.
 * - Only learning contexts that explicitly name their domain are enhanced;
 *   `general` and missing/unknown contexts always keep the provider output to
 *   avoid ambiguous replacements (e.g. "subject" in an email).
 * - Isolated terminology requests (the whole input is a glossary term) receive
 *   the curated term in the matching domain only.
 * - Sentence-level fixes are exact observed mistranslation phrases, guarded by
 *   English source-term checks and sentence alignment. Replacements are masked
 *   with private-use placeholders so later rules cannot cascade or substitute
 *   inside an already-corrected term; placeholders are always restored.
 * - Tamil boundary checks avoid matching inside a longer inflected word.
 */

const GRAMMAR_CONTEXTS = Object.freeze([
  'grammar_title',
  'grammar_description',
  'grammar_rule',
  'grammar_instruction',
  'grammar_question',
  'grammar_explanation',
  'grammar_feedback',
]);

const VOCABULARY_CONTEXTS = Object.freeze([
  'vocab_word',
  'vocab_meaning',
  'vocab_example',
  'vocab_instruction',
  'vocab_explanation',
  'vocab_feedback',
  'vocab_usage_note',
  'vocab_synonym',
  'vocab_antonym',
]);

const GRAMMAR_CONTEXT_SET = new Set(GRAMMAR_CONTEXTS);
const VOCABULARY_CONTEXT_SET = new Set(VOCABULARY_CONTEXTS);

// Each entry documents whether the curated Tamil is applied automatically.
// Terms marked apply:false are intentionally left as provider output until a
// Tamil language reviewer confirms a term; candidates are recorded in
// terminology-glossary.md.
const GRAMMAR_TERMS = Object.freeze({
  subject: { tamil: 'எழுவாய்', apply: true, confidence: 'high' },
  object: { tamil: 'செயப்படுபொருள்', apply: true, confidence: 'high' },
  verb: { tamil: 'வினைச்சொல்', apply: true, confidence: 'high' },
  noun: { tamil: 'பெயர்ச்சொல்', apply: true, confidence: 'high' },
  pronoun: { tamil: 'பிரதிபெயர்', apply: true, confidence: 'high' },
  adjective: { tamil: 'உரிச்சொல்', apply: true, confidence: 'medium' },
  adverb: { tamil: 'வினையடை', apply: true, confidence: 'medium' },
  preposition: { tamil: 'முன்னிடைச்சொல்', apply: true, confidence: 'medium' },
  conjunction: { tamil: 'இணைப்புச் சொல்', apply: true, confidence: 'medium' },
  interjection: { tamil: 'வியப்புச்சொல்', apply: true, confidence: 'medium' },
  tense: { tamil: 'காலம்', apply: true, confidence: 'high' },
  'present tense': { tamil: 'நிகழ்காலம்', apply: true, confidence: 'high' },
  'past tense': { tamil: 'இறந்தகாலம்', apply: true, confidence: 'high' },
  'future tense': { tamil: 'எதிர்காலம்', apply: true, confidence: 'high' },
  'simple present': { tamil: 'எளிய நிகழ்காலம்', apply: true, confidence: 'medium' },
  'present continuous': { tamil: 'நிகழ்காலத் தொடர்வினை', apply: true, confidence: 'medium' },
  'present perfect': { tamil: 'நிகழ்கால நிறைவு', apply: true, confidence: 'medium' },
  'active voice': { tamil: 'செயப்பாட்டு வினை', apply: true, confidence: 'medium' },
  'passive voice': { tamil: 'செயப்படுபொருள் வினை', apply: true, confidence: 'medium' },
  'direct speech': { tamil: 'நேரடிப் பேச்சு', apply: true, confidence: 'high' },
  'indirect speech': { tamil: 'மறைமுகப் பேச்சு', apply: true, confidence: 'high' },
  singular: { tamil: 'ஒருமை', apply: true, confidence: 'high' },
  plural: { tamil: 'பன்மை', apply: true, confidence: 'high' },
  clause: { tamil: 'உட்பிரிவு', apply: true, confidence: 'medium' },
  phrase: { tamil: 'சொற்றொடர்', apply: true, confidence: 'high' },
  sentence: { tamil: 'வாக்கியம்', apply: true, confidence: 'high' },
  predicate: { tamil: 'பயனிலை', apply: true, confidence: 'high' },
  'auxiliary verb': { tamil: 'துணை வினைச்சொல்', apply: true, confidence: 'high' },
  'modal verb': { tamil: 'விதி வினைச்சொல்', apply: false, confidence: 'review_pending' },
});

const VOCABULARY_TERMS = Object.freeze({
  meaning: { tamil: 'அர்த்தம்', apply: true, confidence: 'high' },
  definition: { tamil: 'வரையறை', apply: true, confidence: 'high' },
  synonym: { tamil: 'ஒத்த சொல்', apply: true, confidence: 'high' },
  antonym: { tamil: 'எதிர்ச்சொல்', apply: true, confidence: 'high' },
  pronunciation: { tamil: 'உச்சரிப்பு', apply: true, confidence: 'high' },
  'example sentence': { tamil: 'உதாரண வாக்கியம்', apply: true, confidence: 'high' },
  context: { tamil: 'சூழல்', apply: true, confidence: 'high' },
  idiom: { tamil: 'மரபுத் தொடர்', apply: true, confidence: 'medium' },
  phrase: { tamil: 'சொற்றொடர்', apply: true, confidence: 'high' },
  expression: { tamil: 'சொல்வழக்கு', apply: false, confidence: 'review_pending' },
  'phrasal verb': { tamil: 'சொற்றொடர் வினை', apply: true, confidence: 'medium' },
  vocabulary: { tamil: 'சொற்களஞ்சியம்', apply: true, confidence: 'high' },
  'word formation': { tamil: 'சொல் உருவாக்கம்', apply: true, confidence: 'high' },
});

const TERM_LOOKUP = {
  grammar: GRAMMAR_TERMS,
  vocabulary: VOCABULARY_TERMS,
};

function isGrammarContext(context) {
  return GRAMMAR_CONTEXT_SET.has(context);
}

function isVocabularyContext(context) {
  return VOCABULARY_CONTEXT_SET.has(context);
}

function hasDomainForRule(rule, context) {
  if (isGrammarContext(context)) return rule.groups.includes('grammar');
  if (isVocabularyContext(context)) return rule.groups.includes('vocabulary');
  return false;
}

function normalizeTermInput(text) {
  return text
    .trim()
    .replace(/[.!?]+$/u, '')
    .replace(/\s+/gu, ' ')
    .toLowerCase();
}

function trailingPunctuation(text) {
  const match = text.match(/[.!?]+["')\]]*$/u);
  return match ? match[0] : '';
}

function findExactTerm(sourceText, context, reviewedRegistry) {
  const key = normalizeTermInput(sourceText);
  if (!key) return null;
  const activeMappings = reviewedRegistry === undefined
    ? ACTIVE_APPROVED_MAPPINGS
    : reviewedRegistry;
  const approved = findApprovedMapping(sourceText, context, activeMappings);
  if (approved) {
    return {
      tamil: approved.tamil,
      apply: true,
      confidence: 'human_approved',
      approvedMappingId: approved.id || null,
    };
  }
  const maps = [];
  if (isGrammarContext(context)) maps.push(TERM_LOOKUP.grammar);
  if (isVocabularyContext(context)) maps.push(TERM_LOOKUP.vocabulary);
  for (const map of maps) {
    const entry = Object.prototype.hasOwnProperty.call(map, key) ? map[key] : null;
    if (entry && entry.apply) return entry;
  }
  return null;
}

function enhanceExactTerm(sourceText, translatedText, context, reviewedRegistry) {
  const entry = findExactTerm(sourceText, context, reviewedRegistry);
  if (!entry) return null;
  const sourcePunctuation = trailingPunctuation(sourceText);
  const outputPunctuation = trailingPunctuation(translatedText);
  const punctuation = outputPunctuation || sourcePunctuation;
  return `${entry.tamil}${punctuation}`;
}

/**
 * Sentence-level rules. `requirements` must all match the English source
 * sentence, `forbids` must not match, and `replacement` items only act on
 * exact Tamil phrases listed from observed baseline mistranslations.
 */
const SENTENCE_RULES = Object.freeze([
  {
    id: 'present-continuous-tense-phrase',
    groups: ['grammar'],
    requirements: [/\bpresent continuous\b/i],
    replacements: [
      {
        find: 'தற்போதைய தொடர்ச்சியான பதற்றம்',
        replace: 'நிகழ்காலத் தொடர்வினை',
        occurrence: 'all',
        requireCount: 1,
      },
    ],
  },
  {
    id: 'present-perfect-tense-phrase',
    groups: ['grammar'],
    requirements: [/\bpresent perfect\b/i],
    replacements: [
      {
        find: 'நிகழ்கால சரியான காலம்',
        replace: 'நிகழ்கால நிறைவு',
        occurrence: 'all',
        requireCount: 1,
      },
    ],
  },
  {
    id: 'present-tense-phrase',
    groups: ['grammar'],
    requirements: [/\bpresent tense\b/i],
    replacements: [
      { find: 'தற்போதைய பதற்றம்', replace: 'நிகழ்காலம்', occurrence: 'all' },
      { find: 'நிகழ்கால காலம்', replace: 'நிகழ்காலம்', occurrence: 'all' },
    ],
  },
  {
    id: 'past-tense-phrase',
    groups: ['grammar'],
    requirements: [/\bpast tense\b/i],
    replacements: [
      { find: 'கடந்த கால நிலை', replace: 'இறந்தகாலம்', occurrence: 'all' },
      { find: 'கடந்த கால பதற்றம்', replace: 'இறந்தகாலம்', occurrence: 'all' },
    ],
  },
  {
    id: 'future-tense-phrase',
    groups: ['grammar'],
    requirements: [/\bfuture tense\b/i],
    replacements: [
      { find: 'எதிர்கால பதற்றம்', replace: 'எதிர்காலம்', occurrence: 'all' },
    ],
  },
  {
    id: 'tense-generic',
    groups: ['grammar'],
    requirements: [/\btense\b/i],
    replacements: [
      { find: 'பதற்றம்', replace: 'காலம்', occurrence: 'all' },
    ],
  },
  {
    id: 'active-voice-phrase',
    groups: ['grammar'],
    requirements: [/\bactive voice\b/i],
    replacements: [
      { find: 'செயலில் உள்ள குரலில்', replace: 'செயப்பாட்டு வினையில்', occurrence: 'all' },
      { find: 'செயலில் குரல்', replace: 'செயப்பாட்டு வினை', occurrence: 'all' },
    ],
  },
  {
    id: 'passive-voice-phrase',
    groups: ['grammar'],
    requirements: [/\bpassive voice\b/i],
    replacements: [
      { find: 'செயலற்ற குரலில்', replace: 'செயப்படுபொருள் வினையில்', occurrence: 'all' },
      { find: 'செயலற்ற குரல்', replace: 'செயப்படுபொருள் வினை', occurrence: 'all' },
    ],
  },
  {
    id: 'direct-speech-spacing',
    groups: ['grammar'],
    requirements: [/\bdirect speech\b/i],
    replacements: [
      { find: 'நேரடி பேச்சு', replace: 'நேரடிப் பேச்சு', occurrence: 'all' },
    ],
  },
  {
    id: 'indirect-speech-spacing',
    groups: ['grammar'],
    requirements: [/\bindirect speech\b/i],
    replacements: [
      { find: 'மறைமுக பேச்சு', replace: 'மறைமுகப் பேச்சு', occurrence: 'all' },
    ],
  },
  {
    id: 'adverb-definition-phrase',
    groups: ['grammar'],
    requirements: [/\badverb\b/i, /\bverb\b/i, /\badjective\b/i],
    replacements: [
      {
        find: 'வினைச்சொல் என்பது வினைச்சொல், பெயர்ச்சொல் அல்லது மற்றொரு வினைச்சொல்லை',
        replace: 'வினையடை என்பது வினைச்சொல்லை, உரிச்சொல்லை அல்லது மற்றொரு வினையடையை',
        occurrence: 'all',
        requireCount: 1,
      },
    ],
  },
  {
    id: 'preposition-adverb-phrase',
    groups: ['grammar', 'vocabulary'],
    requirements: [/\bpreposition\b/i, /\badverb\b/i],
    replacements: [
      {
        find: 'முன்னுரை அல்லது வினைச்சொல்லுடன்',
        replace: 'முன்னிடைச்சொல் அல்லது வினையடையுடன்',
        occurrence: 'all',
        requireCount: 1,
      },
    ],
  },
  {
    id: 'adjective-noun-first-token',
    groups: ['grammar'],
    requirements: [/^\s*(?:an?\s+)?adjectives?\b/i],
    replacements: [
      {
        find: 'பெயர்ச்சொல்',
        replace: 'உரிச்சொல்',
        occurrence: 1,
        minCount: 2,
        skipIfEarlierToken: 'உரிச்சொல்',
      },
      {
        find: 'பெயர்ச்சொற்கள்',
        replace: 'உரிச்சொற்கள்',
        occurrence: 1,
        minCount: 1,
        skipIfEarlierToken: 'உரிச்சொற்கள்',
      },
    ],
  },
  {
    id: 'adverb-verb-plural-phrase',
    groups: ['grammar'],
    requirements: [/\badverbs?\b/i, /\bverbs?\b/i],
    replacements: [
      {
        find: 'வினைச்சொற்கள் வினைச்சொற்களை',
        replace: 'வினையடைகள் வினைச்சொற்களை',
        occurrence: 'all',
        requireCount: 1,
      },
    ],
  },
  {
    id: 'singular-noun-phrase',
    groups: ['grammar'],
    requirements: [/\bsingular\b/i],
    replacements: [
      { find: 'தனி பெயர்ச்சொல்', replace: 'ஒருமைப் பெயர்ச்சொல்', occurrence: 'all' },
      { find: 'ஒற்றை பெயர்ச்சொல்', replace: 'ஒருமைப் பெயர்ச்சொல்', occurrence: 'all' },
    ],
  },
  {
    id: 'plural-noun-phrase',
    groups: ['grammar'],
    requirements: [/\bplural\b/i],
    replacements: [
      { find: 'பன்மை பெயர்ச்சொல்', replace: 'பன்மைப் பெயர்ச்சொல்', occurrence: 'all' },
      { find: 'பன்மை பெயர்ச்சொல்லைப்', replace: 'பன்மைப் பெயர்சொல்லைப்', occurrence: 'all' },
    ],
  },
  {
    id: 'subject-phrase',
    groups: ['grammar'],
    requirements: [/\bsubjects?\b/i],
    forbids: [/\b(?:thing|things|object|objects|meaning|meanings|email|topic|topics|matter|item|items)\b/i],
    replacements: [
      { find: 'பொருள்', replace: 'எழுவாய்', occurrence: 'all', requireCount: 1 },
      { find: 'பொருளுடன்', replace: 'எழுவாயுடன்', occurrence: 'all', requireCount: 1 },
    ],
  },
  {
    id: 'subject-instructional',
    groups: ['grammar'],
    requirements: [/\bsubject\b/i, /\b(?:underline|circle|identify|find|mark)\b/i],
    forbids: [/\b(?:thing|things|object|objects|meaning|meanings|email|topic|topics|matter|item|items)\b/i],
    replacements: [
      { find: 'விஷயத்தை', replace: 'எழுவாயை', occurrence: 'all', requireCount: 1 },
    ],
  },
  {
    id: 'object-phrase',
    groups: ['grammar'],
    requirements: [/\bobjects?\b/i],
    forbids: [/\b(?:subject|subjects|thing|things|meaning|meanings|email|topic|topics|matter)\b/i],
    replacements: [
      { find: 'பொருள்', replace: 'செயப்படுபொருள்', occurrence: 'all', requireCount: 1 },
    ],
  },
  {
    id: 'predicate-phrase',
    groups: ['grammar'],
    requirements: [/\bpredicates?\b/i],
    replacements: [
      { find: 'முன்கணிப்பு', replace: 'பயனிலை', occurrence: 'all' },
      { find: 'முன்னறிவிப்பு', replace: 'பயனிலை', occurrence: 'all' },
      { find: 'முன்கணிப்பைக்', replace: 'பயனிலையைக்', occurrence: 'all' },
      { find: 'முன்னறிவிப்பைக்', replace: 'பயனிலையைக்', occurrence: 'all' },
    ],
  },
  {
    id: 'pronoun-phrase',
    groups: ['grammar'],
    requirements: [/\bpronouns?\b/i],
    forbids: [/\bpronunciation\b/i],
    replacements: [
      { find: 'உச்சரிப்புகள்', replace: 'பிரதிபெயர்கள்', occurrence: 'all' },
      { find: 'உச்சரிப்பு', replace: 'பிரதிபெயர்', occurrence: 'all' },
    ],
  },
  {
    id: 'preposition-phrase',
    groups: ['grammar', 'vocabulary'],
    requirements: [/\bprepositions?\b/i],
    forbids: [/\b(?:preface|introduction)\b/i],
    replacements: [
      { find: 'முன்னுரை', replace: 'முன்னிடைச்சொல்', occurrence: 'all' },
      { find: 'முன்நிபந்தனை', replace: 'முன்னிடைச்சொல்', occurrence: 'all' },
    ],
  },
  {
    id: 'conjunction-phrase',
    groups: ['grammar'],
    requirements: [/\bconjunctions?\b/i],
    replacements: [
      { find: 'இணைப்பு', replace: 'இணைப்புச் சொல்', occurrence: 'all', requireCount: 1 },
    ],
  },
  {
    id: 'idiom-phrase',
    groups: ['vocabulary'],
    requirements: [/\bidioms?\b/i],
    replacements: [
      { find: 'பழமொழி', replace: 'மரபுத் தொடர்', occurrence: 'all' },
      { find: 'முட்டாள்தனம்', replace: 'மரபுத் தொடர்', occurrence: 'all' },
    ],
  },
  {
    id: 'antonym-phrase',
    groups: ['vocabulary'],
    requirements: [/\bantonyms?\b/i],
    replacements: [
      { find: 'எதிர்ப்பெயர்', replace: 'எதிர்ச்சொல்', occurrence: 'all' },
    ],
  },
  {
    id: 'phrasal-verb-phrase',
    groups: ['grammar', 'vocabulary'],
    requirements: [/\bphrasal verbs?\b/i],
    replacements: [
      { find: 'சொற்றொடர் வினைச்சொல்', replace: 'சொற்றொடர் வினை', occurrence: 'all' },
      { find: 'சொற்றொடர் வினைச்சொல்லை', replace: 'சொற்றொடர் வினையை', occurrence: 'all' },
    ],
  },
  {
    id: 'word-formation-phrase',
    groups: ['vocabulary'],
    requirements: [/\bword formation\b/i],
    replacements: [
      { find: 'வார்த்தை உருவாக்கம்', replace: 'சொல் உருவாக்கம்', occurrence: 'all' },
    ],
  },
]);

function ruleMatchesSource(rule, sourceSentence) {
  if (Array.isArray(rule.requirements) && !rule.requirements.every((re) => re.test(sourceSentence))) {
    return false;
  }
  if (Array.isArray(rule.forbids) && rule.forbids.some((re) => re.test(sourceSentence))) {
    return false;
  }
  return true;
}

function isTamilCharacter(ch) {
  return typeof ch === 'string' && /[\u0B80-\u0BFF]/u.test(ch);
}

function isAsciiWordCharacter(ch) {
  return typeof ch === 'string' && /[A-Za-z0-9_]/u.test(ch);
}

function findDelimitedOccurrences(text, find) {
  const occurrences = [];
  if (!find) return occurrences;
  let index = text.indexOf(find);
  while (index !== -1) {
    const end = index + find.length;
    const before = index > 0 ? text[index - 1] : '';
    const after = end < text.length ? text[end] : '';
    const leftOk = !before || (!isTamilCharacter(before) && !isAsciiWordCharacter(before));
    const rightOk = !after || (!isTamilCharacter(after) && !isAsciiWordCharacter(after));
    if (leftOk && rightOk) occurrences.push(index);
    index = text.indexOf(find, index + 1);
  }
  return occurrences;
}

function tokenFor(index) {
  return `\uE000LGTERM${index}\uE001`;
}

function applyReplacement(text, replacementSpec, placeholders) {
  const occurrences = findDelimitedOccurrences(text, replacementSpec.find);
  const minCount = replacementSpec.minCount === undefined ? 1 : replacementSpec.minCount;
  if (occurrences.length < minCount) return text;
  if (
    replacementSpec.requireCount !== undefined
    && occurrences.length !== replacementSpec.requireCount
  ) {
    return text;
  }
  if (replacementSpec.skipIfEarlierToken) {
    const earlier = text.indexOf(replacementSpec.skipIfEarlierToken);
    if (earlier !== -1 && earlier < occurrences[0]) return text;
  }

  if (replacementSpec.occurrence === 1) {
    const index = occurrences[0];
    const token = tokenFor(placeholders.length);
    placeholders.push(replacementSpec.replace);
    return `${text.slice(0, index)}${token}${text.slice(index + replacementSpec.find.length)}`;
  }

  // Replace from right to left so earlier indexes stay valid; mask each
  // replacement with a private-use token to prevent cascading substitutions.
  let result = text;
  for (let i = occurrences.length - 1; i >= 0; i -= 1) {
    const index = occurrences[i];
    const token = tokenFor(placeholders.length);
    placeholders.push(replacementSpec.replace);
    result = `${result.slice(0, index)}${token}${result.slice(index + replacementSpec.find.length)}`;
  }
  return result;
}

function restorePlaceholders(text, placeholders) {
  let result = text;
  for (let i = 0; i < placeholders.length; i += 1) {
    result = result.split(tokenFor(i)).join(placeholders[i]);
  }
  return result;
}

function sentenceSpans(text) {
  const spans = [];
  if (!text) return spans;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '.' || ch === '!' || ch === '?') {
      let end = i + 1;
      while (end < text.length && /[.!?]/u.test(text[end])) end += 1;
      while (end < text.length && /["'”’)\]]/u.test(text[end])) end += 1;
      spans.push({ start, end, text: text.slice(start, end) });
      start = end;
      i = end - 1;
    }
  }
  if (start < text.length) {
    spans.push({ start, end: text.length, text: text.slice(start) });
  }
  return spans.filter((span) => span.text.trim().length > 0);
}

function enhanceSentence(sourceSentence, targetSentence, context) {
  let result = targetSentence;
  const placeholders = [];

  for (const rule of SENTENCE_RULES) {
    if (!hasDomainForRule(rule, context)) continue;
    if (!ruleMatchesSource(rule, sourceSentence)) continue;
    for (const replacementSpec of rule.replacements) {
      result = applyReplacement(result, replacementSpec, placeholders);
    }
  }

  return restorePlaceholders(result, placeholders);
}

function enhanceSentences(sourceText, translatedText, context) {
  const sourceSpans = sentenceSpans(sourceText);
  const targetSpans = sentenceSpans(translatedText);
  if (!sourceSpans.length || sourceSpans.length !== targetSpans.length) {
    return translatedText;
  }

  let result = '';
  let sourceCursor = 0;
  let targetCursor = 0;
  for (let i = 0; i < targetSpans.length; i += 1) {
    const sourceSpan = sourceSpans[i];
    const targetSpan = targetSpans[i];
    // Copy any whitespace/gap before this span unchanged.
    result += translatedText.slice(targetCursor, targetSpan.start);
    result += enhanceSentence(
      sourceText.slice(sourceCursor, sourceSpan.end).trim(),
      targetSentenceText(targetSpan, translatedText),
      context
    );
    sourceCursor = sourceSpan.end;
    targetCursor = targetSpan.end;
  }
  result += translatedText.slice(targetCursor);
  return result;
}

function targetSentenceText(span, fullText) {
  return fullText.slice(span.start, span.end);
}

function enhanceTamilTranslation({
  sourceText,
  translatedText,
  context,
  reviewedRegistry,
} = {}) {
  try {
    if (
      typeof sourceText !== 'string'
      || typeof translatedText !== 'string'
      || !translatedText.trim()
    ) {
      return translatedText;
    }
    if (!isGrammarContext(context) && !isVocabularyContext(context)) {
      // General/unknown context: keep provider output to avoid ambiguity.
      return translatedText;
    }

    const exactTerm = enhanceExactTerm(
      sourceText,
      translatedText,
      context,
      reviewedRegistry
    );
    if (exactTerm !== null) return exactTerm;

    return enhanceSentences(sourceText, translatedText, context);
  } catch (_) {
    // Terminology enhancement is best-effort and must never break translation.
    return translatedText;
  }
}

module.exports = {
  GRAMMAR_CONTEXTS,
  VOCABULARY_CONTEXTS,
  GRAMMAR_TERMS,
  VOCABULARY_TERMS,
  SENTENCE_RULES,
  enhanceTamilTranslation,
  _internal: {
    normalizeTermInput,
    sentenceSpans,
    findDelimitedOccurrences,
  },
};
