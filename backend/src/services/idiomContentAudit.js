/**
 * idiomContentAudit.js — Structural & linguistic validation for Whispering
 * Grove content (IdiomPhrase documents / SEED_IDIOMS_DATA entries).
 *
 * Returns errors (content must be fixed) and warnings (worth reviewing).
 * Used by `npm run audit-idioms` and by tests.
 */

const CATEGORIES = [
  'Workplace & Corporate',
  'Campus & Academics',
  'Placement & Interviews',
  'Daily Life & Social',
  'Leadership & Negotiation',
];

const REGISTERS = ['Formal', 'Semi-Formal / Professional', 'Informal / Conversational', 'Slang'];
const LEVELS = ['Level 4', 'Level 5'];

function norm(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/** True when every word of `phrase` appears in `text`, in order (allows a
 *  separable phrasal verb to have its object between verb and particle). */
function wordsAppearInOrder(text, phrase) {
  const haystack = norm(text).split(' ');
  const needles = norm(phrase).split(' ').filter(Boolean);
  let cursor = 0;
  for (const needle of needles) {
    const at = haystack.indexOf(needle, cursor);
    if (at === -1) return false;
    cursor = at + 1;
  }
  return true;
}

function auditIdiomEntries(entries) {
  const errors = [];
  const warnings = [];
  const seen = new Map();
  const list = Array.isArray(entries) ? entries : [];

  list.forEach((entry, index) => {
    const ref = `#${index + 1} "${entry && entry.expression ? entry.expression : '(missing expression)'}"`;
    const error = (msg) => errors.push(`${ref}: ${msg}`);
    const warn = (msg) => warnings.push(`${ref}: ${msg}`);

    if (!entry || typeof entry !== 'object') {
      error('entry is not an object');
      return;
    }

    // ---------- identity ----------
    if (!entry.expression || !String(entry.expression).trim()) {
      error('expression is required');
    } else {
      const key = norm(entry.expression);
      if (seen.has(key)) error(`duplicate expression (also #${seen.get(key) + 1})`);
      else seen.set(key, index);
    }
    if (!['idiom', 'phrasal_verb'].includes(entry.type)) error('type must be idiom or phrasal_verb');
    if (!LEVELS.includes(entry.level)) error('level must be "Level 4" or "Level 5"');
    if (!CATEGORIES.includes(entry.category)) error(`category must be one of: ${CATEGORIES.join(', ')}`);

    // ---------- stage 1: discover ----------
    const s1 = entry.stage1_discover || {};
    for (const key of ['scenarioContext', 'literalMeaning', 'figurativeMeaning']) {
      if (!s1[key] || !String(s1[key]).trim()) error(`stage1_discover.${key} is required`);
    }
    if (!Array.isArray(s1.dialogue) || s1.dialogue.length < 2) {
      error('stage1_discover.dialogue needs at least 2 lines');
    } else if (s1.dialogue.some((d) => !d || !d.speaker || !d.text)) {
      error('every dialogue line needs speaker and text');
    }
    if (s1.register && !REGISTERS.includes(s1.register)) error(`unknown register "${s1.register}"`);

    const dialogueText = norm((s1.dialogue || []).map((d) => d.text).join(' '));
    const exprWords = norm(entry.expression).split(' ').filter(Boolean);
    if (dialogueText && exprWords.length) {
      // Inflected forms ("took off" for "take off") are legitimate: warn only
      // when none of the expression's words appear at all.
      const anyWordPresent = exprWords.some((w) => new RegExp(`\\b${w.slice(0, Math.max(3, w.length - 2))}`).test(dialogueText));
      if (!anyWordPresent) {
        warn('expression does not appear in the Discover dialogue');
      }
    }

    // ---------- stage 2: understand ----------
    const s2 = entry.stage2_understand || {};
    if (!s2.question || !String(s2.question).trim()) error('stage2_understand.question is required');
    const options = Array.isArray(s2.options) ? s2.options : [];
    if (options.length < 2) error('stage2_understand.options needs at least 2 options');
    if (!Number.isInteger(s2.correctAnswer) || s2.correctAnswer < 0 || s2.correctAnswer >= options.length) {
      error('stage2_understand.correctAnswer must be a valid 0-based option index');
    }
    if (!s2.explanation || !String(s2.explanation).trim()) error('stage2_understand.explanation is required');
    const rationales = Array.isArray(s2.distractorRationales) ? s2.distractorRationales : [];
    if (rationales.length > 0 && rationales.length !== options.length) {
      error('stage2_understand.distractorRationales must have one entry per option');
    }
    if (options.some((o) => !o || !String(o).trim())) error('stage2_understand.options contains an empty option');

    // ---------- stage 3: use ----------
    const s3 = entry.stage3_use || {};
    const fill = s3.fillInBlank || {};
    if (!fill.sentence || !String(fill.sentence).trim()) error('stage3_use.fillInBlank.sentence is required');
    else if (!String(fill.sentence).includes('___')) warn('fillInBlank.sentence has no ___ blank marker');
    const fillOptions = Array.isArray(fill.options) ? fill.options : [];
    if (fillOptions.length < 2) error('stage3_use.fillInBlank.options needs at least 2 options');
    if (!fill.correctAnswer) error('stage3_use.fillInBlank.correctAnswer is required');
    else if (!fillOptions.includes(fill.correctAnswer)) error('fillInBlank.correctAnswer is not among its options');

    const rewrite = s3.sentenceRewrite || {};
    for (const key of ['plainSentence', 'targetPhrase', 'expectedSentence']) {
      if (!rewrite[key] || !String(rewrite[key]).trim()) error(`stage3_use.sentenceRewrite.${key} is required`);
    }
    if (rewrite.expectedSentence && rewrite.targetPhrase) {
      const exact = norm(rewrite.expectedSentence).includes(norm(rewrite.targetPhrase));
      // Separable phrasal verbs legitimately split: "put the vision across".
      const separableOk =
        entry.type === 'phrasal_verb' && entry.isSeparable && wordsAppearInOrder(rewrite.expectedSentence, rewrite.targetPhrase);
      if (!exact && !separableOk) {
        error('sentenceRewrite.expectedSentence does not contain the target phrase');
      }
    }
    const spk = s3.speakingPrompt || {};
    if (!spk.prompt || !String(spk.prompt).trim()) error('stage3_use.speakingPrompt.prompt is required');
    if (!spk.referenceText || !String(spk.referenceText).trim()) error('stage3_use.speakingPrompt.referenceText is required');

    // ---------- type-specific grammar metadata ----------
    if (entry.type === 'phrasal_verb') {
      if (!entry.baseVerb || !String(entry.baseVerb).trim()) error('phrasal verbs need baseVerb');
      if (!entry.separableNote || !String(entry.separableNote).trim()) {
        warn('phrasal verb has no separableNote');
      }
      const meanings = Array.isArray(entry.multipleMeanings) ? entry.multipleMeanings : [];
      if (meanings.some((m) => !m || !m.meaning || !m.example)) {
        error('multipleMeanings entries need meaning and example');
      }
    } else if (entry.type === 'idiom') {
      if (entry.baseVerb) warn('idiom has a baseVerb (only phrasal verbs should)');
      if (entry.isSeparable) warn('idiom marked separable');
    }
  });

  const byLevel = {};
  const byCategory = {};
  let idioms = 0;
  let phrasalVerbs = 0;
  for (const e of list) {
    if (!e) continue;
    if (e.type === 'idiom') idioms += 1;
    if (e.type === 'phrasal_verb') phrasalVerbs += 1;
    byLevel[e.level || 'unknown'] = (byLevel[e.level || 'unknown'] || 0) + 1;
    byCategory[e.category || 'unknown'] = (byCategory[e.category || 'unknown'] || 0) + 1;
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: { total: list.length, idioms, phrasalVerbs, byLevel, byCategory },
  };
}

module.exports = { auditIdiomEntries, CATEGORIES, REGISTERS };
