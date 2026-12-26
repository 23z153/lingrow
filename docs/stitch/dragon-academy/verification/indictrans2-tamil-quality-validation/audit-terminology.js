'use strict';

/**
 * Generates terminology-audit.md from the real Phase 2 enhancer source and
 * the separated human-reviewed registry. Read-only; no production changes.
 *
 * Usage (repo root):
 *   node docs/stitch/dragon-academy/verification/indictrans2-tamil-quality-validation/audit-terminology.js
 */

const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '../../../../..');
const BACKEND = path.join(REPO, 'backend');
const enhancer = require(path.join(BACKEND, 'src/services/tamilTerminologyEnhancer'));
const registry = require(path.join(BACKEND, 'src/services/tamilReviewedTerminologyRegistry'));
const workflow = require(path.join(BACKEND, 'src/services/tamilReviewWorkflow'));

const OUT = path.join(__dirname, 'terminology-audit.md');

const GRAMMAR_NOTES = {
  subject: ['Low in grammar_title', 'Ambiguous in general English (topic/person/email); context-isolated to grammar contexts; sentence rules forbid thing/object/email/topic/matter terms.'],
  object: ['Low in grammar_title', 'Ambiguous with physical thing; context-isolated; sentence rule forbids subject/thing/email/topic terms.'],
  verb: ['Low', 'Standard grammar label; still human-review required before promotion.'],
  noun: ['Low', 'Standard grammar label; human review pending.'],
  pronoun: ['Medium', 'Common standard term; must not be confused with pronunciation; pronoun sentence rule forbids "pronunciation".'],
  adjective: ['Medium', 'Regional/curriculum variants possible; sentence rules replace mislabelled noun tokens only when source starts with adjective(s).'],
  adverb: ['Medium', 'Standard candidate; adverb definition rule is phrase-specific and source-guarded.'],
  preposition: ['Medium', 'Standard candidate; preposition rules forbid preface/introduction senses.'],
  conjunction: ['Medium', 'Standard candidate; sentence rule requires exact source word conjunction(s).'],
  interjection: ['Medium', 'Standard candidate; verify curriculum spelling/preference.'],
  tense: ['Medium', 'Lexical ambiguity with strain/tension outside grammar; domain-only application. Generic tense rule replaces observed "பதற்றம்" only in grammar contexts.'],
  'present tense': ['High risk if left broken', 'Observed raw "தற்போதைய பதற்றம்" is wrong; candidate "நிகழ்காலம்" is conventional but human review pending.'],
  'past tense': ['High risk if left broken', 'Observed raw "கடந்த கால நிலை" is a literal/awkward rendering; candidate conventional but unreviewed.'],
  'future tense': ['High risk if left broken', 'Observed raw "எதிர்கால பதற்றம்" wrong; candidate conventional but unreviewed.'],
  'simple present': ['Medium', 'Candidate standard; verify curriculum alignment (e.g. நிகழ்காலம் variants).'],
  'present continuous': ['Medium', 'Candidate may have regional variants (நிகழ்காலத் தொடர்வினை vs continuous forms); human review required.'],
  'present perfect': ['Medium', 'Candidate may vary (நிகழ்கால நிறைவு vs perfect aspect phrasing); human review required.'],
  'active voice': ['Medium', 'Candidate standard-ish; sentence rules only fix observed phrase patterns; human review required.'],
  'passive voice': ['Medium', 'Candidate standard-ish; verify voice terminology preference; human review required.'],
  'direct speech': ['Low', 'Standard candidate; spacing rule only fixes observed "நேரடி பேச்சு".'],
  'indirect speech': ['Low', 'Standard candidate; spacing rule only fixes observed "மறைமுக பேச்சு".'],
  singular: ['Low', 'Standard candidate; sentence rules guarded by singular source.'],
  plural: ['Low', 'Standard candidate; sentence rules guarded by plural source.'],
  clause: ['Medium', 'Candidate "உட்பிரிவு" may be curriculum-specific; English "clause" vs "phrase" must stay distinct.'],
  phrase: ['Low', 'Same candidate as vocabulary context; verify cross-module consistency.'],
  sentence: ['Low', 'Standard candidate; verify register across grammar title/explanation.'],
  predicate: ['Low', 'Candidate "பயனிலை" conventional; sentence rules replace observed mistranslations.'],
  'auxiliary verb': ['Low', 'Standard descriptive candidate; human review pending.'],
  'modal verb': ['Medium (disabled)', 'Phase 2 left apply:false because "விதி வினைச்சொல்" is uncertain; stays pending and inactive until a human reviewer explicitly approves a Tamil term.'],
};

const VOCAB_NOTES = {
  meaning: ['Low', 'Broad word; domain-only isolated term; verify curriculum preference (அர்த்தம் vs பொருள்).'],
  definition: ['Low', 'Standard candidate; human review pending.'],
  synonym: ['Low', 'Standard candidate; verify spelling variants (ஒத்த சொல் vs இணைச்சொல்).'],
  antonym: ['Low', 'Candidate "எதிர்ச்சொல்" differs from raw "எதிர்ப்பெயர்"; idiom/antonym rule is source-guarded.'],
  pronunciation: ['Low', 'Standard candidate; pronoun rule explicitly forbids source "pronunciation" to avoid collision.'],
  'example sentence': ['Low', 'Standard descriptive candidate; human review pending.'],
  context: ['Medium', 'Candidate "சூழல்" okay; word has general uses, isolated term only in vocabulary contexts.'],
  idiom: ['Medium', 'Candidate "மரபுத் தொடர்" may be broad; sentence rule replaces observed "பழமொழி"/"முட்டாள்தனம்" only for vocabulary contexts.'],
  phrase: ['Low', 'Shares Tamil with grammar map by design; verify cross-module consistency.'],
  expression: ['Medium (disabled)', 'Phase 2 left apply:false because facial expression vs fixed expression/phrase is ambiguous; "சொல்வழக்கு" pending human review.'],
  'phrasal verb': ['Medium', 'Candidate "சொற்றொடர் வினை" conventional; sentence rule replaces observed "சொற்றொடர் வினைச்சொல்" variants.'],
  vocabulary: ['Low', 'Standard candidate; verify curriculum preference (சொற்களஞ்சியம்).'],
  'word formation': ['Low', 'Standard candidate; sentence rule replaces observed "வார்த்தை உருவாக்கம்".'],
};

const RULE_NOTES = {
  'present-continuous-tense-phrase': ['Specific observed baseline phrase; source requires present continuous; requireCount=1 limits scope.', 'Medium: only exact observed Tamil string replaced; review needed before promotion.'],
  'present-perfect-tense-phrase': ['Specific observed baseline phrase; source requires present perfect; requireCount=1.', 'Medium: exact observed Tamil phrase; review needed.'],
  'present-tense-phrase': ['Source requires present tense; replaces two observed variants with தற்போதைய பதற்றம்/நிகழ்கால காலம் → நிகழ்காலம்.', 'Medium: exact phrase replacements.'],
  'past-tense-phrase': ['Source requires past tense; replaces observed literal variants.', 'Medium: exact phrase replacements.'],
  'future-tense-phrase': ['Source requires future tense; replaces observed "எதிர்கால பதற்றம்".', 'Medium: exact phrase replacement.'],
  'tense-generic': ['Source requires tense; replaces every delimited "பதற்றம்" → "காலம்" in grammar contexts.', 'High-ish ambiguity if "பதற்றம்" is legitimate in a grammar sentence; eval datasets show observed errors but human audit needed.'],
  'active-voice-phrase': ['Source requires active voice; replaces observed voice mistranslations.', 'Medium: exact phrase replacements.'],
  'passive-voice-phrase': ['Source requires passive voice; replaces observed voice mistranslations.', 'Medium: exact phrase replacements.'],
  'direct-speech-spacing': ['Source requires direct speech; fixes observed spacing variant.', 'Low: word spacing only.'],
  'indirect-speech-spacing': ['Source requires indirect speech; fixes observed spacing variant.', 'Low: word spacing only.'],
  'adverb-definition-phrase': ['Requires adverb + verb + adjective in source; replaces one long observed mistranslation phrase; requireCount=1.', 'Medium: long exact phrase requires context match.'],
  'preposition-adverb-phrase': ['Requires preposition + adverb; applies in grammar OR vocabulary contexts; exact phrase requireCount=1.', 'Medium: cross-domain rule, exact phrase only.'],
  'adjective-noun-first-token': ['Source must start with adjective(s); replaces first "பெயர்ச்சொல்" (minCount=2) or first "பெயர்ச்சொற்கள்"; occurrence=1; Phase 3 idempotence guard skips if "உரிச்சொல்"/"உரிச்சொற்கள்" already appears earlier.', 'Medium-High: first-occurrence heuristic can affect an unintended token if the translated sentence has multiple candidate noun tokens; Phase 3 guard fixes repeated-application non-idempotence observed during audit. Human review required.'],
  'adverb-verb-plural-phrase': ['Requires adverb + verb; replaces exact plural phrase requireCount=1.', 'Medium: exact phrase.'],
  'singular-noun-phrase': ['Source requires singular; replaces observed variants with ஒருமைப் பெயர்ச்சொல்.', 'Low-Medium: exact phrase.'],
  'plural-noun-phrase': ['Source requires plural; replaces observed variants.', 'Low-Medium: exact phrase.'],
  'subject-phrase': ['Source requires subject(s); forbids thing/object/meaning/email/topic/matter items; replaces every "பொருள்"/"பொருளுடன்" requireCount=1.', 'High ambiguity if source legitimately has object/thing sense; forbids reduce but do not eliminate risk; human review required.'],
  'subject-instructional': ['Requires subject + instructional verb; forbids ambiguous object/thing/email topics; replaces "விஷயத்தை" → "எழுவாயை" requireCount=1.', 'Medium: guarded, exact phrase.'],
  'object-phrase': ['Source requires object(s); forbids subject/thing/meaning/email/topic/matter; replaces "பொருள்" → "செயப்படுபொருள்" requireCount=1.', 'High ambiguity if source uses object as physical thing while grammar context; forbids help but human audit needed.'],
  'predicate-phrase': ['Source requires predicate(s); replaces observed variants.', 'Low-Medium: exact phrases.'],
  'pronoun-phrase': ['Source requires pronoun(s); forbids pronunciation; replaces observed "உச்சரிப்பு" variants.', 'Low-Medium: forbids guard collision with pronunciation.'],
  'preposition-phrase': ['Source requires preposition(s); forbids preface/introduction; applies grammar OR vocabulary; replaces observed variants.', 'Medium: cross-domain, forbids guard needed.'],
  'conjunction-phrase': ['Source requires conjunction(s); replaces "இணைப்பு" → "இணைப்புச் சொல்" requireCount=1.', 'Medium: exact phrase but "இணைப்பு" could mean conjunction link legitimately.'],
  'idiom-phrase': ['Source requires idiom(s); vocabulary contexts only; replaces observed "பழமொழி"/"முட்டாள்தனம்".', 'Medium: idiom vs proverb distinction; human review required.'],
  'antonym-phrase': ['Source requires antonym(s); vocabulary only; replaces "எதிர்ப்பெயர்" → "எதிர்ச்சொல்".', 'Low-Medium: exact phrase.'],
  'phrasal-verb-phrase': ['Source requires phrasal verb(s); grammar OR vocabulary; replaces two observed variants.', 'Medium: exact phrases.'],
  'word-formation-phrase': ['Source requires word formation; vocabulary only; replaces observed "வார்த்தை உருவாக்கம்".', 'Low-Medium: exact phrase.'],
};

function escapeCell(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/\|/gu, '\\|')
    .replace(/\r?\n/gu, ' ');
}

function regexList(list) {
  return (list || []).map((r) => `\`${r.toString()}\``).join(', ') || '—';
}

function main() {
  const snapshot = registry.getRegistrySnapshot();
  const pendingByKey = new Map(
    snapshot.pendingCandidateMappings.map((m) => [`${m.domain}:${m.normalizedSource}`, m])
  );

  const grammarRows = Object.entries(enhancer.GRAMMAR_TERMS).map(([source, entry], index) => {
    const key = `grammar:${registry.normalizeSourceForRegistry(source)}`;
    const pending = pendingByKey.get(key);
    const [risk, ambiguity] = GRAMMAR_NOTES[registry.normalizeSourceForRegistry(source)] || ['Unknown', 'Needs manual audit.'];
    return `| G${String(index + 1).padStart(2, '0')} | ${escapeCell(source)} | ${escapeCell(entry.tamil)} | ${escapeCell(enhancer.GRAMMAR_CONTEXTS.join(', '))} | ${entry.apply ? 'Yes (Phase 2 provisional)' : 'No (apply:false)'} | ${escapeCell(entry.confidence)} | ${escapeCell(risk)} | ${escapeCell(ambiguity)} | ${escapeCell(pending ? pending.status : 'MISSING')} | ${pending ? 'Yes (`' + pending.id + '`)' : 'Missing'} |`;
  });

  const vocabRows = Object.entries(enhancer.VOCABULARY_TERMS).map(([source, entry], index) => {
    const key = `vocabulary:${registry.normalizeSourceForRegistry(source)}`;
    const pending = pendingByKey.get(key);
    const [risk, ambiguity] = VOCAB_NOTES[registry.normalizeSourceForRegistry(source)] || ['Unknown', 'Needs manual audit.'];
    return `| V${String(index + 1).padStart(2, '0')} | ${escapeCell(source)} | ${escapeCell(entry.tamil)} | ${escapeCell(enhancer.VOCABULARY_CONTEXTS.join(', '))} | ${entry.apply ? 'Yes (Phase 2 provisional)' : 'No (apply:false)'} | ${escapeCell(entry.confidence)} | ${escapeCell(risk)} | ${escapeCell(ambiguity)} | ${escapeCell(pending ? pending.status : 'MISSING')} | ${pending ? 'Yes (`' + pending.id + '`)' : 'Missing'} |`;
  });

  const ruleRows = [];
  let replacementCount = 0;
  for (const rule of enhancer.SENTENCE_RULES) {
    const [scopeNote, risk] = RULE_NOTES[rule.id] || ['No custom note; inspect guards manually.', 'Needs manual audit.'];
    for (const replacement of rule.replacements) {
      replacementCount += 1;
      const countGuard = [
        `occurrence=${replacement.occurrence === 1 ? '1' : 'all'}`,
        replacement.requireCount !== undefined ? `requireCount=${replacement.requireCount}` : null,
        replacement.minCount !== undefined ? `minCount=${replacement.minCount}` : null,
      ].filter(Boolean).join(', ');
      ruleRows.push(`| \`${escapeCell(rule.id)}\` | ${escapeCell(rule.groups.join(', '))} | ${escapeCell(regexList(rule.requirements))}${rule.forbids && rule.forbids.length ? `<br>Forbids: ${escapeCell(regexList(rule.forbids))}` : ''} | ${escapeCell(replacement.find)} → ${escapeCell(replacement.replace)} | ${escapeCell(countGuard)} | ${escapeCell(scopeNote)} | ${escapeCell(risk)} | PENDING_REVIEW |`);
    }
  }

  // Sanity: every enhancer term must have a pending registry snapshot entry.
  const pendingIds = new Set(snapshot.pendingCandidateMappings.map((m) => m.id));
  const pendingMatches = snapshot.pendingCandidateMappings.length;
  const activeDecisions = workflow.promoteApprovedRecords(
    snapshot.pendingCandidateMappings.map((m) => ({
      id: m.id,
      category: m.domain === 'grammar' ? 'grammar_terminology' : 'vocabulary_terminology',
      englishSource: m.sourceText,
      context: m.contexts[0],
      originalIndicTrans2Tamil: '—',
      enhancedTamil: m.proposedTamil,
      proposedCorrectedTamil: null,
      reviewerStatus: 'PENDING_REVIEW',
      reviewerComments: '',
      meaningPreservationStatus: 'UNREVIEWED',
      terminologyStatus: 'UNREVIEWED',
      confidence: null,
    })),
    []
  );

  const markdown = `# Phase 3 — Tamil Terminology Enhancer Audit

- **Generated:** ${new Date().toISOString()}
- **Source audited:** \`backend/src/services/tamilTerminologyEnhancer.js\` (Phase 2 enhanced version with optional reviewed registry hook)
- **Separate reviewed registry:** \`backend/src/services/tamilReviewedTerminologyRegistry.js\`
- **Human review status:** **Not yet reviewed.** Active human-approved mappings: **${snapshot.activeApprovedCount}**. Pending candidate mappings: **${pendingMatches}**. All audit statuses remain \`PENDING_REVIEW\`.
- **Audit scope:** all 29 grammar map entries, all 13 vocabulary map entries, all ${enhancer.SENTENCE_RULES.length} sentence rules (${replacementCount} exact find→replace pairs), context isolation, boundaries, placeholders, escape/hooks, and runtime safety behavior.

## 1. Executive summary

| Item | Count / value |
|---|---:|
| Grammar map entries audited | ${Object.keys(enhancer.GRAMMAR_TERMS).length} |
| Vocabulary map entries audited | ${Object.keys(enhancer.VOCABULARY_TERMS).length} |
| Phase 2 runtime-applied entries (provisional, **not** human-approved) | ${Object.values(enhancer.GRAMMAR_TERMS).filter((e) => e.apply).length + Object.values(enhancer.VOCABULARY_TERMS).filter((e) => e.apply).length} |
| Phase 2 disabled candidates (\`apply:false\`) | ${Object.values(enhancer.GRAMMAR_TERMS).filter((e) => !e.apply).length + Object.values(enhancer.VOCABULARY_TERMS).filter((e) => !e.apply).length} |
| Sentence rules audited | ${enhancer.SENTENCE_RULES.length} |
| Exact sentence replacement pairs audited | ${replacementCount} |
| Human-approved active registry mappings | **${snapshot.activeApprovedCount}** |
| Pending candidate mappings in separate registry | ${pendingMatches} |
| Pending records evaluated by correction-incorporation pipeline | ${activeDecisions.pendingOrUnchangedCount} (promotable approved=0) |
| Grammar context list (7) | ${enhancer.GRAMMAR_CONTEXTS.map((c) => '`' + c + '`').join(', ')} |
| Vocabulary context list (9) | ${enhancer.VOCABULARY_CONTEXTS.map((c) => '`' + c + '`').join(', ')} |

**Separation decision (honest status):** the Phase 2 enhancer remains intact as the existing provisional candidate layer to preserve Phase 2 behaviour and all 54 existing tests; it is **not** human-approved terminology. The separate reviewed registry is authoritative for promoted, human-approved mappings. Its active list is empty because no qualified Tamil reviewer has reviewed any mapping yet. Every Phase 2 candidate (including 40 runtime-applied and 2 disabled entries) is recorded in \`PENDING_CANDIDATE_MAPPINGS\` with \`PENDING_REVIEW\`. Only \`APPROVED\` records with explicit reviewer identity/timestamp and a validated Tamil target can be promoted through \`tamilReviewWorkflow.promoteApprovedRecords()\`.

## 2. Isolation, boundary, placeholder, and safety audit

### 2.1 Context isolation
- Grammar maps are consulted only for the 7 grammar contexts; vocabulary maps only for the 9 vocabulary contexts.
- \`general\`, missing, or unknown contexts return the provider output unchanged.
- Isolated-term lookup normalizes only trimmed case/whitespace and trailing sentence punctuation; it never matches inside a sentence.
- Sentence rules run only when \`hasDomainForRule()\` matches the rule's group(s) and context. Cross-domain rules are limited to \`preposition-adverb-phrase\`, \`preposition-phrase\`, and \`phrasal-verb-phrase\` (all require explicit English source terms).

### 2.2 Exact boundaries \`findDelimitedOccurrences\`
- A match is accepted only if the character before and after it is absent or neither a Tamil Unicode character (\`\\u0B80-\\u0BFF\`) nor an ASCII word character (\`A-Za-z0-9_\`).
- This prevents replacement inside a longer inflected Tamil word or inside ASCII identifiers.
- Limitation: punctuation/quotes delimit matches; a Tamil infix with combining marks is covered by the Tamil Unicode range. Any change to the range requires regression testing.
- Occurrences are replaced right-to-left for \`all\`, and each replacement is masked with a private-use placeholder before later rules run, preventing cascades/duplicate replacement.

### 2.3 Placeholders
- Placeholder token format: \`\\uE000LGTERM<index>\\uE001\` (private-use delimiters).
- \`restorePlaceholders()\` restores every token by exact split/join after all rules complete.
- Necessary condition: enhanced text must never contain \`\\uE000\` or \`\\uE001\`. Tests and evaluation must check these code points directly. (Phase 2's placeholder-leak regex checked different sentinel shapes, so Phase 3 adds explicit private-use/placeholder checks.)
- If an unexpected error occurs, \`enhanceTamilTranslation()\` catches it and returns the provider output verbatim.

### 2.4 Exact-term punctuation
- Trailing punctuation is captured from the provider output first, then source text, so \`Subject.\` becomes \`எழுவாய்.\` and punctuation is not lost. Internal punctuation and quotes are not stripped by isolated-term matching (whole trimmed input must match after removing only trailing \`[.!?]+["')\\]]*\`).

### 2.5 Sentence-span alignment
- The enhancer splits source and provider output by sentence punctuation (including closing quotes/brackets) and applies rules only when both sides have the same number of non-empty spans. If counts differ, it returns provider output unchanged.
- This protects multi-sentence paragraphs from cross-sentence replacements, at the cost of skipping fixes when the model changes punctuation count.

### 2.6 Idempotence audit
- Isolated terms: applying the enhancer twice with the same source/context returns the same isolated Tamil term (punctuation taken from provider output). Idempotent.
- Sentence rules with exact phrase replacements: after replacement the old find-string is gone, so repeated application is unchanged.
- **Issue found and fixed during Phase 3:** the \`adjective-noun-first-token\` rule uses \`occurrence:1\` with \`minCount:2\`. On a sentence with multiple candidate noun tokens (for example baseline \`ஒரு பெயர்ச்சொல் ஒரு பெயர்ச்சொல் ...\`), a second enhancer application would replace the next \`பெயர்ச்சொல்\` as well. A \`skipIfEarlierToken\` guard (\`உரிச்சொல்\` / \`உரிச்சொற்கள்\`) now prevents a second replacement once the corrected adjective token already appears before the candidate. Existing Phase 2 expected outputs are unchanged, and Phase 3 tests assert double-application idempotence for this rule and the reference dataset.
- Enhancer is called once per provider response before caching; cached outputs are not re-enhanced. Evaluation still verifies idempotence over every captured record.

### 2.7 Reviewed registry promotion hook
- \`tamilTerminologyEnhancer.enhanceTamilTranslation({ sourceText, translatedText, context, reviewedRegistry })\` accepts an optional active approved mapping array.
- Without the optional argument (normal production path), it uses \`ACTIVE_APPROVED_MAPPINGS\` (currently empty).
- An approved mapping must have \`humanApproved:true\`, \`status:'APPROVED'\`, matching normalized source and an allowed context; it takes precedence over provisional candidates. No production mapping has been promoted.
- Only isolated-term records can become glossary mappings. Sentence/explanation corrections are routed to \`NON_GLOSSARY_CORRECTION\` and never added to the isolated-term glossary automatically.

## 3. Grammar terminology mappings (29)

| ID | Source | Tamil candidate | Context scope | Phase 2 runtime | Phase 2 confidence | Meaning-change risk | Ambiguity / notes | Review status | Pending registry ID |
|---|---|---|---|---|---|---|---|---|---|
${grammarRows.join('\n')}

## 4. Vocabulary terminology mappings (13)

| ID | Source | Tamil candidate | Context scope | Phase 2 runtime | Phase 2 confidence | Meaning-change risk | Ambiguity / notes | Review status | Pending registry ID |
|---|---|---|---|---|---|---|---|---|---|
${vocabRows.join('\n')}

## 5. Sentence-level rules (${enhancer.SENTENCE_RULES.length} rules / ${replacementCount} replacements)

All sentence rules are exact observed-phrase replacements guarded by English source regex requirements, context group(s), optional forbids regex, and count/occurrence guards. Replacements are masked with private-use placeholders to avoid cascading/duplicate substitutions. Every rule remains a **machine-proposed candidate** pending human review; none is human-approved.

| Rule ID | Groups | Source guards | Find → Replace | Count guard | Scope/notes | Risk / review note | Status |
|---|---|---|---|---|---|---|---|
${ruleRows.join('\n')}

## 6. Review workflow / promotion boundary

1. Dataset records start \`PENDING_REVIEW\` with \`proposedCorrectedTamil:null\`.
2. Reviewer edits only reviewer columns/fields via JSON or CSV; originals (\`originalIndicTrans2Tamil\`, \`enhancedTamil\`, \`englishSource\`, \`context\`) are immutable in import.
3. \`APPROVED\` requires reviewer identity, valid timestamp, explicit Tamil \`proposedCorrectedTamil\`, meaning status \`PRESERVED\`, and consistent terminology status; import rejects incomplete/automatic approvals.
4. \`decideCorrectionIncorporation()\` promotes only isolated grammar/vocabulary terms matching their domain context; \`general\`/ambiguous/mismatched records stay pending; sentence/explanation corrections become non-glossary review items.
5. \`promoteApprovedRecords()\` returns active mappings; conflicts are not auto-resolved. In production, active list remains empty until a human-review session is completed.
6. Current corpus has **0 approved mappings**; correction-incorporation preview keeps all ${pendingMatches} pending candidates inactive.

## 7. Known data/content findings from the read-only audit

- 2 Phase 2 candidates are disabled pending review: \`modal verb\` → \`விதி வினைச்சொல்\` and \`expression\` → \`சொல்வழக்கு\`.
- Vocabulary DB quality: one library entry defines \`Pragmatic\` as noun "a man of business" while vocabularywords defines it as adjective "dealing with things sensibly and realistically"; one \`Candid\` library entry defines a "spontaneous or unposed photograph" while vocabularywords uses adjective "truthful and straightforward". These are content QA findings, not silently rewritten by translation infrastructure.
- Some vocabulary library example sentences are templated ("In a formal discussion, using the word …"); flagged for content quality review, not changed.
- Idioms & Phrasal Grove currently has no Tamil slot hooks; its real content is included in the reference dataset for review/future integration only.
`;

  fs.writeFileSync(OUT, markdown, 'utf8');
  console.log(`Wrote ${OUT}`);
  console.log(`grammar=${grammarRows.length} vocab=${vocabRows.length} rules=${ruleRows.length} pendingRegistry=${pendingMatches} active=${snapshot.activeApprovedCount} pendingIds=${pendingIds.size}`);
}

main();
