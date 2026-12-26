'use strict';

/**
 * Build tamil-reference-dataset.json from REAL live outputs.
 *
 * - originalIndicTrans2Tamil: direct raw WSL IndicTrans2 /translate response
 * - enhancedTamil: authenticated POST /api/translate/ta response (Node service
 *   with the unchanged Phase 2 deterministic terminology enhancer)
 *
 * Same model/input/context/decoding/GPU config for both sides. Every record is
 * created as PENDING_REVIEW. The script never writes to MongoDB and never
 * fabricates Tamil output or star review statuses.
 *
 * Usage (repo root):
 *   node docs/stitch/dragon-academy/verification/indictrans2-tamil-quality-validation/build-reference-dataset.js [start] [end]
 */

const fs = require('fs');
const path = require('path');

const OUT_DIR = __dirname;
const REPO = path.resolve(__dirname, '../../../../..');
const BACKEND = path.join(REPO, 'backend');
const API_BASE = process.env.LIVE_API_BASE || 'http://127.0.0.1:5000';
const SERVICE_URL = process.env.INDICTRANS2_SERVICE_URL || 'http://127.0.0.1:8001';
const PARTIAL_FILE = path.join(OUT_DIR, 'tamil-reference-dataset.partial.json');
const FINAL_FILE = path.join(OUT_DIR, 'tamil-reference-dataset.json');

require(path.join(BACKEND, 'node_modules/dotenv')).config({ path: path.join(BACKEND, '.env') });
const mongoose = require(path.join(BACKEND, 'node_modules/mongoose'));
const User = require(path.join(BACKEND, 'src/models/User'));
const { signAccessToken } = require(path.join(BACKEND, 'src/utils/tokens'));
const { REVIEW_STATUSES } = require(path.join(BACKEND, 'src/services/tamilReviewedTerminologyRegistry'));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function makeCases() {
  const cases = [];
  const seenPairs = new Set();
  const seenIds = new Set();

  function add(category, subcategory, id, label, text, context, provenance, notes) {
    if (seenIds.has(id)) throw new Error(`Duplicate id: ${id}`);
    seenIds.add(id);
    const pair = `${context}\u0000${text}`;
    if (seenPairs.has(pair)) throw new Error(`Duplicate text/context pair: ${id} (${context})`);
    seenPairs.add(pair);
    cases.push({
      id,
      category,
      subcategory,
      label,
      text,
      context,
      provenance,
      notes: notes || '',
    });
  }

  /* ----------------------- 1. Grammar terminology (29) ---------------------- */
  const grammarTerms = [
    'Subject', 'Object', 'Verb', 'Noun', 'Pronoun', 'Adjective', 'Adverb',
    'Preposition', 'Conjunction', 'Interjection', 'Tense', 'Present tense',
    'Past tense', 'Future tense', 'Simple present', 'Present continuous',
    'Present perfect', 'Active voice', 'Passive voice', 'Direct speech',
    'Indirect speech', 'Singular', 'Plural', 'Clause', 'Phrase', 'Sentence',
    'Predicate', 'Auxiliary verb', 'Modal verb',
  ];
  grammarTerms.forEach((term, i) => {
    const ordinal = String(i + 1).padStart(2, '0');
    add(
      'grammar_terminology',
      'grammar_term',
      `grammar-term-${ordinal}`,
      term,
      term,
      'grammar_title',
      { sourceType: 'required_terminology_coverage', detail: 'Grammar Castle topic title term' },
      'Isolated grammar terminology rendered in Grammar Castle title context.'
    );
  });

  /* --------------------- 2. Vocabulary terminology (13) --------------------- */
  const vocabularyTerms = [
    'Meaning', 'Definition', 'Synonym', 'Antonym', 'Pronunciation',
    'Example sentence', 'Context', 'Idiom', 'Phrase', 'Expression',
    'Phrasal verb', 'Vocabulary', 'Word formation',
  ];
  vocabularyTerms.forEach((term, i) => {
    const ordinal = String(i + 1).padStart(2, '0');
    add(
      'vocabulary_terminology',
      'vocabulary_term',
      `vocab-term-${ordinal}`,
      term,
      term,
      'vocab_word',
      { sourceType: 'required_terminology_coverage', detail: 'Vocabulary Forest label term' },
      'Isolated vocabulary terminology rendered in vocabulary word context.'
    );
  });

  /* ---------------- 3. Context-sensitive words (12 x 3 = 36) --------------- */
  const ctx = (word, slug, idx, sub, text, context, provenance, notes) => {
    add(
      'context_sensitive_word',
      'context_sensitive',
      `context-${slug}-${idx}`,
      `${word} — ${sub}`,
      text,
      context,
      provenance,
      notes
    );
  };
  const curated = (detail) => ({ sourceType: 'curated_contrast_set', detail });

  ctx('Subject', 'subject', 1, 'grammar explanation',
    'The subject is the person, place, thing, or idea that performs the action or is being described.',
    'grammar_explanation', curated('Grammar sense (sentence subject)'), 'Grammar sense; must not leak into general/email contexts.');
  ctx('Subject', 'subject', 2, 'grammar question',
    'Identify the subject in the following sentence: "The professor teaches the class."',
    'grammar_question',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 2, field: 'questions[].question' },
    'Grammar Castle exercise question (real DB content).');
  ctx('Subject', 'subject', 3, 'general email sense',
    'Please check the subject line of the email before replying.',
    'general', curated('Ambiguous general sense (email subject)'), 'General context: enhancer must leave provider output unchanged.');

  ctx('Object', 'object', 1, 'grammar explanation',
    'The direct object receives the action of the verb and answers the question what or whom.',
    'grammar_explanation', curated('Grammar sense (direct object)'), 'Grammar sense.');
  ctx('Object', 'object', 2, 'grammar question',
    "Identify the direct object in the sentence: 'The student reads the textbook.'",
    'grammar_question',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 4, field: 'questions[].question' },
    'Grammar Castle exercise question (real DB content).');
  ctx('Object', 'object', 3, 'general physical thing',
    'The fragile object on the table belonged to the museum.',
    'general', curated('Ambiguous general sense (physical thing)'), 'General context: enhancer must leave provider output unchanged.');

  ctx('Present', 'present', 1, 'grammar explanation',
    'Use the simple present for habits and routines: "I wake up at six."',
    'grammar_explanation',
    { sourceType: 'mongodb_read_only', collection: 'lessons', field: 'sections[].content', detail: 'Describing Daily Routines' },
    'Real lesson content (simple present).');
  ctx('Present', 'present', 2, 'grammar rule',
    'The present perfect tense describes an action that started in the past and is still relevant now.',
    'grammar_rule', curated('Grammar tense sense'), 'Grammar tense phrase.');
  ctx('Present', 'present', 3, 'general verb sense',
    'She will present her project to the class tomorrow.',
    'general', curated('Ambiguous general sense (to present = to show)'), 'General context: enhancer must leave provider output unchanged.');

  ctx('Mean', 'mean', 1, 'vocabulary question',
    'What does the word "pragmatic" mean in this sentence?',
    'vocab_meaning', curated('Vocabulary sense (verb: signify)'), 'Vocabulary meaning question.');
  ctx('Mean', 'mean', 2, 'isolated ambiguous word',
    'Mean',
    'vocab_word', curated('Ambiguous isolated word (verb/adjective/noun)'), 'Ambiguous sense; no vocabulary terminology mapping exists for mean.');
  ctx('Mean', 'mean', 3, 'general statistics sense',
    'The mean of 4, 6, and 8 is 6.',
    'general', curated('General statistics sense (average)'), 'General context: enhancer must leave provider output unchanged.');

  ctx('Right', 'right', 1, 'general direction',
    'Turn right at the traffic light near the library.',
    'general', curated('General direction sense'), 'General context.');
  ctx('Right', 'right', 2, 'general entitlement',
    'Every student has the right to ask questions in class.',
    'general', curated('General entitlement sense'), 'General context.');
  ctx('Right', 'right', 3, 'vocabulary example correct',
    'You have the right answer, but you still need to show your work.',
    'vocab_example', curated('Vocabulary example sense (correct)'), 'Vocabulary example sentence.');

  ctx('Fair', 'fair', 1, 'general just',
    'The teacher gave a fair grade based on the rubric.',
    'general', curated('General just/impartial sense'), 'General context.');
  ctx('Fair', 'fair', 2, 'general exhibition',
    'Our school will hold a science fair next Saturday.',
    'general', curated('General exhibition sense'), 'General context.');
  ctx('Fair', 'fair', 3, 'vocabulary example just',
    'It was not fair to blame the team for a scheduling mistake.',
    'vocab_example', curated('Vocabulary example sense (reasonable/just)'), 'Vocabulary example sentence.');

  ctx('Fine', 'fine', 1, 'general pleasant',
    'The weather is fine today, so we can study outside.',
    'general', curated('General pleasant sense'), 'General context.');
  ctx('Fine', 'fine', 2, 'general penalty',
    'She had to pay a fine for returning the library book late.',
    'general', curated('General noun penalty sense'), 'General context.');
  ctx('Fine', 'fine', 3, 'vocabulary example okay',
    'The doctor said his health is fine after the check-up.',
    'vocab_example', curated('Vocabulary example sense (well/okay)'), 'Vocabulary example sentence.');

  ctx('Sentence', 'sentence', 1, 'grammar rule',
    'Every complete sentence contains a subject and a verb and expresses a complete thought.',
    'grammar_rule',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 1, field: 'questions[].explanation', detail: 'Adapted/excerpted grammar rule statement' },
    'Grammar sense based on real topic explanation.');
  ctx('Sentence', 'sentence', 2, 'grammar explanation',
    'A simple sentence contains one independent clause.',
    'grammar_explanation', curated('Grammar sense (sentence structure)'), 'Grammar sense.');
  ctx('Sentence', 'sentence', 3, 'general legal sense',
    'The judge handed down a ten-year sentence after the trial.',
    'general', curated('General legal sense'), 'General context.');

  ctx('Clause', 'clause', 1, 'grammar rule',
    'An independent clause can stand alone as a complete sentence.',
    'grammar_rule', curated('Grammar sense (independent clause)'), 'Grammar sense.');
  ctx('Clause', 'clause', 2, 'grammar question',
    'Identify the dependent clause in the sentence: "If it rains, we will postpone the match."',
    'grammar_question',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 6, field: 'ruleSummary', detail: 'Example sentence used in real conditional rule; clause question wording curated' },
    'Grammar exercise question using real conditional example.');
  ctx('Clause', 'clause', 3, 'general legal sense',
    'The contract includes a confidentiality clause that lasts for five years.',
    'general', curated('General legal/contract sense'), 'General context.');

  ctx('Case', 'case', 1, 'grammar explanation',
    'Modern English nouns have lost most of their grammatical case endings.',
    'grammar_explanation', curated('Grammar sense (grammatical case)'), 'Grammar sense.');
  ctx('Case', 'case', 2, 'general legal sense',
    'The court will hear the case next week.',
    'general', curated('General legal sense'), 'General context.');
  ctx('Case', 'case', 3, 'general idiomatic sense',
    'In any case, we should finish the revision tonight.',
    'general', curated('General idiomatic sense'), 'General context.');

  ctx('Expression', 'expression', 1, 'vocabulary explanation',
    'An idiom is a fixed expression whose meaning cannot be understood from its individual words alone.',
    'vocab_explanation', curated('Vocabulary sense (fixed expression)'), 'Vocabulary sense.');
  ctx('Expression', 'expression', 2, 'general facial sense',
    'Her calm expression hid how nervous she felt before the speech.',
    'general', curated('General facial expression sense'), 'General context.');
  ctx('Expression', 'expression', 3, 'vocabulary example',
    'In this lesson, the expression "break the ice" means to help people feel relaxed.',
    'vocab_example',
    { sourceType: 'mongodb_read_only', collection: 'idiomphrases', expression: 'Break the ice', field: 'stage2_understand.explanation', detail: 'Example sentence built around real idiom explanation' },
    'Vocabulary example sentence.');

  ctx('Practice', 'practice', 1, 'grammar instruction',
    'Practice identifying the subject and predicate in each sentence.',
    'grammar_instruction', curated('Grammar exercise instruction'), 'Instruction sense (noun/verb practice).');
  ctx('Practice', 'practice', 2, 'vocabulary example',
    'Daily practice improves your fluency and confidence in English.',
    'vocab_example', curated('Vocabulary example sense (repeated exercise)'), 'Vocabulary example sentence.');
  ctx('Practice', 'practice', 3, 'general medical/business sense',
    "The doctor's practice is located near the city hospital.",
    'general', curated('General professional practice sense'), 'General context.');

  /* ------------------- 4. Educational explanations (real) -------------------- */
  // Beginner grammar
  add('educational_explanation', 'beginner_grammar', 'edu-beginner-01',
    'What is a sentence? — answer explanation',
    "'The student studies in the library' is a complete sentence because it contains both a subject and a verb and expresses a complete thought.",
    'grammar_explanation',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 1, field: 'questions[].explanation' },
    'Beginner grammar explanation from real topic data.');
  add('educational_explanation', 'beginner_grammar', 'edu-beginner-02',
    'Subject, Verb, and Object — lesson section',
    'Every English sentence requires at least a subject and a verb: "The student reads." Adding an object adds precision: "The student reads the book."',
    'grammar_description',
    { sourceType: 'mongodb_read_only', collection: 'lessons', field: 'sections[].content', detail: 'Foundations of English Grammar & Sentence Construction' },
    'Beginner lesson section from real lesson data.');
  add('educational_explanation', 'beginner_grammar', 'edu-beginner-03',
    'Singular and Plural Agreement — lesson section',
    'Singular subjects match with singular verbs: "He writes code." Plural subjects take base verbs: "They write code."',
    'grammar_explanation',
    { sourceType: 'mongodb_read_only', collection: 'lessons', field: 'sections[].content', detail: 'Foundations of English Grammar & Sentence Construction' },
    'Beginner agreement explanation from real lesson data.');
  add('educational_explanation', 'beginner_grammar', 'edu-beginner-04',
    'Noun and pronoun definition',
    'A noun names a person, place, thing, or idea. A pronoun replaces a noun in a sentence.',
    'grammar_description',
    { sourceType: 'curated_educational_sentence', detail: 'Beginner grammar explanation covering noun/pronoun terms' },
    'Covers grammar terminology in a multi-sentence explanation.');

  // Intermediate grammar
  add('educational_explanation', 'intermediate_grammar', 'edu-intermediate-01',
    'Conditionals in Action — topic description',
    'Master hypothetical situations, future possibilities, and past regrets using all four conditional structures.',
    'grammar_description',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 6, field: 'description' },
    'Real Intermediate grammar topic description.');
  add('educational_explanation', 'intermediate_grammar', 'edu-intermediate-02',
    'First and Second Conditionals — rule summary',
    'First Conditional: Real future possibilities (If it rains, we will postpone the match). Second Conditional: Unreal or hypothetical present (If I had a million dollars, I would build a school).',
    'grammar_rule',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 6, field: 'ruleSummary' },
    'Real Intermediate grammar rule content.');
  add('educational_explanation', 'intermediate_grammar', 'edu-intermediate-03',
    'Essential Phrasal Verbs — topic description',
    'Unlock natural spoken English by mastering high-frequency phrasal verbs in professional and academic settings.',
    'grammar_description',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 7, field: 'description' },
    'Real Intermediate grammar topic description.');
  add('educational_explanation', 'intermediate_grammar', 'edu-intermediate-04',
    'Phrasal verb meanings — rule summary',
    'Look into: Investigate or examine. Put off: Postpone to a later time. Call off: Cancel entirely.',
    'grammar_rule',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 7, field: 'ruleSummary' },
    'Real Intermediate phrasal verb rule content.');

  // Advanced grammar
  add('educational_explanation', 'advanced_grammar', 'edu-advanced-01',
    'Advanced Negative Inversions — topic description',
    'Master sophisticated English syntax used in formal speeches, executive briefings, and academic literature.',
    'grammar_description',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 8, field: 'description' },
    'Real Advanced grammar topic description.');
  add('educational_explanation', 'advanced_grammar', 'edu-advanced-02',
    'Negative inversion rule and example',
    'Fronted negative adverbs (Never, Rarely, Scarcely, Under no circumstances) require Subject-Auxiliary Inversion: Adverb + Auxiliary + Subject + Main Verb. Example: "Rarely have I seen such dedication."',
    'grammar_rule',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 8, field: 'ruleSummary' },
    'Real Advanced inversion rule content.');
  add('educational_explanation', 'advanced_grammar', 'edu-advanced-03',
    'Negative inversion question explanation',
    'Negative adverbial fronting with "Under no circumstances" strictly mandates subject-auxiliary inversion: "should students leave".',
    'grammar_explanation',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 8, field: 'questions[].explanation' },
    'Real Advanced grammar feedback explanation.');
  add('educational_explanation', 'advanced_grammar', 'edu-advanced-04',
    'Mixed conditionals question explanation',
    'Past cause ("had secured" last year) linking to present state ("would be" today) forms a mixed conditional.',
    'grammar_feedback',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 9, field: 'questions[].explanation' },
    'Real Advanced grammar feedback explanation.');

  // Vocabulary Forest definitions and examples (8 words)
  const vocabWords = [
    ['Meticulous', 'adjective', 'Showing great attention to detail; very careful and precise.',
      'She gave a meticulous review of the report before submitting it.', 'Intermediate'],
    ['Ambiguous', 'adjective', 'Open to more than one interpretation; not clear or precise.',
      'His answer was ambiguous, so we asked him to clarify.', 'Intermediate'],
    ['Resilient', 'adjective', 'Able to recover quickly from difficulties; tough.',
      'The team stayed resilient despite three straight losses.', 'Beginner'],
    ['Candid', 'adjective', 'Truthful and straightforward; frank.',
      'I appreciated her candid feedback on my presentation.', 'Advanced'],
    ['Diligent', 'adjective', 'Having or showing care in one’s work or duties.',
      'He was diligent about proofreading every email twice.', 'Beginner'],
    ['Pragmatic', 'adjective', 'Dealing with things sensibly and realistically.',
      'We need a pragmatic solution, not an ideal one.', 'Advanced'],
    ['Coherent', 'adjective', 'Logical and consistent; easy to follow.',
      'His argument was coherent from start to finish.', 'Intermediate'],
    ['Versatile', 'adjective', 'Able to adapt to many different functions or activities.',
      'She is a versatile speaker, comfortable in any setting.', 'Intermediate'],
  ];
  vocabWords.forEach(([word, pos, meaning, example, level], i) => {
    const ordinal = String(i + 1).padStart(2, '0');
    add('educational_explanation', 'vocabulary_definition', `edu-vocab-def-${ordinal}`,
      `${word} — definition`,
      meaning,
      'vocab_meaning',
      { sourceType: 'mongodb_read_only', collection: 'vocabwords', word, field: 'meaning', partOfSpeech: pos, level },
      'Real Vocabulary Forest flashcard definition.');
    add('educational_explanation', 'vocabulary_definition', `edu-vocab-example-${ordinal}`,
      `${word} — example sentence`,
      example,
      'vocab_example',
      { sourceType: 'mongodb_read_only', collection: 'vocabwords', word, field: 'example', partOfSpeech: pos, level },
      'Real Vocabulary Forest flashcard example sentence.');
  });

  // Rich vocabulary library content
  add('educational_explanation', 'vocabulary_library', 'edu-library-01',
    'Ubiquitous — explanation and example',
    'In English communication, "Ubiquitous" (adjective) means being everywhere at once: omnipresent. To Hindus, Jews, Christians, and Muslims, God is ubiquitous.',
    'vocab_explanation',
    { sourceType: 'mongodb_read_only', collection: 'vocabularywords', word: 'Ubiquitous', field: 'explanation + exampleSentence' },
    'Real vocabulary library explanation and example.');
  add('educational_explanation', 'vocabulary_library', 'edu-library-02',
    'Mitigate — explanation',
    'In English communication, "Mitigate" (verb) means to reduce, lessen, or decrease; to make less severe or easier to bear.',
    'vocab_explanation',
    { sourceType: 'mongodb_read_only', collection: 'vocabularywords', word: 'Mitigate', field: 'explanation' },
    'Real vocabulary library explanation.');
  add('educational_explanation', 'vocabulary_library', 'edu-library-03',
    'Equanimity — meaning',
    'The state of being calm, stable and composed, especially under stress.',
    'vocab_meaning',
    { sourceType: 'mongodb_read_only', collection: 'vocabularywords', word: 'Equanimity', field: 'meaning' },
    'Real vocabulary library meaning.');
  add('educational_explanation', 'vocabulary_library', 'edu-library-04',
    'Nuance — example sentence',
    'Understanding the basics is easy, but appreciating the nuances takes years.',
    'vocab_example',
    { sourceType: 'mongodb_read_only', collection: 'vocabularywords', word: 'Nuance', field: 'exampleSentence' },
    'Real vocabulary library example sentence.');
  add('educational_explanation', 'vocabulary_library', 'edu-library-05',
    'Pragmatic — library explanation',
    'In English communication, "Pragmatic" (adjective) means dealing with things sensibly and realistically.',
    'vocab_explanation',
    { sourceType: 'mongodb_read_only', collection: 'vocabularywords', word: 'Pragmatic', field: 'explanation', detail: 'Normalized wording from synonym/pragmatic entry with dictionary-part-of-speech QA note' },
    'Real vocabulary library entry; QA note: one DB entry labels Pragmatic as noun "a man of business" — dictionary quality issue to review, not silently rewrite.');
  add('educational_explanation', 'vocabulary_library', 'edu-library-06',
    'Candid — ambiguous dictionary sense QA',
    'A spontaneous or unposed photograph.',
    'vocab_meaning',
    { sourceType: 'mongodb_read_only', collection: 'vocabularywords', word: 'Candid', field: 'meaning', detail: 'Dictionary sense "noun"; differs from Vocabulary Forest adjective sense' },
    'Educational data quality finding: same word has different part-of-speech/sense between vocabwords (adjective: frank) and one vocabularywords library entry (noun: photograph).');

  // Synonyms and antonyms
  add('educational_explanation', 'synonyms_antonyms', 'edu-syn-ant-01',
    'Synonyms of ubiquitous',
    'Synonyms of "ubiquitous" include omnipresent, pervasive, and ever-present.',
    'vocab_synonym',
    { sourceType: 'mongodb_read_only', collection: 'vocabularywords', word: 'Ubiquitous', field: 'synonyms' },
    'Constructed from real synonym metadata.');
  add('educational_explanation', 'synonyms_antonyms', 'edu-syn-ant-02',
    'Antonyms of ambiguous',
    'Antonyms of "ambiguous" include clear, precise, and unambiguous.',
    'vocab_antonym',
    { sourceType: 'mongodb_read_only', collection: 'vocabularywords', word: 'Ambiguous', field: 'antonyms' },
    'Constructed from real antonym metadata.');
  add('educational_explanation', 'synonyms_antonyms', 'edu-syn-ant-03',
    'Synonyms of mitigate',
    'Synonyms of "mitigate" include alleviate, lessen, reduce, and ease.',
    'vocab_synonym',
    { sourceType: 'mongodb_read_only', collection: 'vocabularywords', word: 'Mitigate', field: 'synonyms' },
    'Constructed from real synonym metadata (DB synonyms include alleviate/check/etc.; lesson-friendly subset shown).');
  add('educational_explanation', 'synonyms_antonyms', 'edu-syn-ant-04',
    'Antonyms of resilient',
    'Antonyms of "resilient" include brittle and fragile.',
    'vocab_antonym',
    { sourceType: 'mongodb_read_only', collection: 'vocabularywords', word: 'Resilient', field: 'antonyms' },
    'Constructed from real antonym metadata.');

  // Idioms and phrasal expressions (Grove content, evaluated for future terminology review)
  add('educational_explanation', 'idioms_phrases', 'edu-idiom-01',
    'Burn the midnight oil — explanation',
    '"Burn the midnight oil" means to work, study, or prepare intensely late into the night.',
    'vocab_explanation',
    { sourceType: 'mongodb_read_only', collection: 'idiomphrases', expression: 'Burn the midnight oil', field: 'stage1_discover.figurativeMeaning + stage2_understand.explanation' },
    'Real Idioms & Phrasal Grove content; note Grove view has no Tamil slots today.');
  add('educational_explanation', 'idioms_phrases', 'edu-idiom-02',
    'Burn the midnight oil — example',
    'With the semester exams starting on Monday, most students in the library were burning the midnight oil to cover the remaining chapters.',
    'vocab_example',
    { sourceType: 'mongodb_read_only', collection: 'idiomphrases', expression: 'Burn the midnight oil', field: 'stage3_use.fillInBlank.sentence' },
    'Real Grove exercise sentence.');
  add('educational_explanation', 'idioms_phrases', 'edu-idiom-03',
    'Bite the bullet — explanation',
    '"Bite the bullet" means accepting and confronting a difficult, unpleasant, or painful reality with determination because delaying it will only make it worse.',
    'vocab_explanation',
    { sourceType: 'mongodb_read_only', collection: 'idiomphrases', expression: 'Bite the bullet', field: 'stage2_understand.explanation' },
    'Real Grove explanation.');
  add('educational_explanation', 'idioms_phrases', 'edu-idiom-04',
    'Hit the ground running — explanation',
    'In professional and placement contexts, "hit the ground running" signifies that the candidate has the skills to contribute actively from their very first day.',
    'vocab_explanation',
    { sourceType: 'mongodb_read_only', collection: 'idiomphrases', expression: 'Hit the ground running', field: 'stage2_understand.explanation' },
    'Real Grove explanation.');
  add('educational_explanation', 'idioms_phrases', 'edu-idiom-05',
    'Cut corners — explanation',
    '"Cut corners" means taking risky shortcuts or skimping on diligence to finish faster or cheaper, leading to inferior or hazardous results.',
    'vocab_explanation',
    { sourceType: 'mongodb_read_only', collection: 'idiomphrases', expression: 'Cut corners', field: 'stage2_understand.explanation' },
    'Real Grove explanation.');
  add('educational_explanation', 'idioms_phrases', 'edu-idiom-06',
    'Break the ice — example',
    'At the first team meeting, she told a funny story to break the ice with the new interns.',
    'vocab_example',
    { sourceType: 'mongodb_read_only', collection: 'idiomphrases', expression: 'Break the ice', field: 'stage3_use.fillInBlank.sentence' },
    'Real Grove example sentence.');

  // Common mistakes (real error-topic explanations)
  add('educational_explanation', 'common_mistakes', 'edu-mistake-01',
    'Noun errors — corrective feedback',
    "'She has much furniture' is the correct grammatical choice that fixes the common error.",
    'grammar_feedback',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 30, field: 'questions[].explanation' },
    'Real common-mistake feedback.');
  add('educational_explanation', 'common_mistakes', 'edu-mistake-02',
    'Be-verb errors — corrective feedback',
    "'The students are studying' is the correct grammatical choice that fixes the common error.",
    'grammar_feedback',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 235, field: 'questions[].explanation' },
    'Real common-mistake feedback.');
  add('educational_explanation', 'common_mistakes', 'edu-mistake-03',
    'Preposition errors — corrective feedback',
    "'She is good at math' is the correct grammatical choice that fixes the common error.",
    'grammar_feedback',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 237, field: 'questions[].explanation' },
    'Real common-mistake feedback.');
  add('educational_explanation', 'common_mistakes', 'edu-mistake-04',
    'Tense errors — corrective feedback',
    "'They will arrive tomorrow' is the correct grammatical choice that fixes the common error.",
    'grammar_feedback',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 238, field: 'questions[].explanation' },
    'Real common-mistake feedback.');
  add('educational_explanation', 'common_mistakes', 'edu-mistake-05',
    'Subject–verb errors — feedback',
    "'The cat runs fast' is the correct grammatical choice that fixes the common error.",
    'grammar_explanation',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 234, field: 'questions[].explanation' },
    'Real common-mistake feedback.');
  add('educational_explanation', 'common_mistakes', 'edu-mistake-06',
    'Uncountable noun errors — explanation',
    "'She has a lot of luggage' is an uncountable noun because it refers to a mass or concept that cannot be counted individually.",
    'grammar_explanation',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 239, field: 'questions[].explanation' },
    'Real uncountable noun explanation.');

  // Exercise / instruction content
  add('educational_explanation', 'exercise_instruction', 'edu-instruction-01',
    'Speaking practice — daily routines',
    'Describe your morning routine out loud in under a minute using at least three sequencing words.',
    'grammar_instruction',
    { sourceType: 'mongodb_read_only', collection: 'lessons', field: 'sections[].content', detail: 'Describing Daily Routines — Practice' },
    'Real lesson practice instruction.');
  add('educational_explanation', 'exercise_instruction', 'edu-instruction-02',
    'Speaking practice — polite opinions',
    'State an opinion on a topic you care about, then practice disagreeing with your own point respectfully.',
    'vocab_instruction',
    { sourceType: 'mongodb_read_only', collection: 'lessons', field: 'sections[].content', detail: 'Expressing Opinions Politely — Practice' },
    'Real lesson practice instruction.');
  add('educational_explanation', 'exercise_instruction', 'edu-instruction-03',
    'Small talk practice',
    'Try greeting a new colleague and asking two small-talk questions before moving to the main topic.',
    'vocab_instruction',
    { sourceType: 'mongodb_read_only', collection: 'lessons', field: 'sections[].content', detail: 'Greetings & Small Talk — Practice' },
    'Real lesson practice instruction.');
  add('educational_explanation', 'exercise_instruction', 'edu-instruction-04',
    'Idiom speaking prompt — break the ice',
    'Introduce yourself to a new teammate in a way that starts a friendly conversation.',
    'vocab_instruction',
    { sourceType: 'mongodb_read_only', collection: 'idiomphrases', expression: 'Break the ice', field: 'stage3_use.speakingPrompt.prompt' },
    'Real Grove speaking prompt.');
  add('educational_explanation', 'exercise_instruction', 'edu-instruction-05',
    'Grammar exercise direction',
    'Read each sentence carefully and choose the option that correctly completes it.',
    'grammar_instruction',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 8, field: 'questions[].question', detail: 'Exercise direction summarizing real fill-in-the-blank question format' },
    'Grammar exercise instruction benchmark.');

  // Feedback / corrective explanations
  add('educational_explanation', 'feedback_explanation', 'edu-feedback-01',
    'First conditional feedback',
    'In the First Conditional, the if-clause takes the simple present tense ("wakes up"), while the main clause takes "will + verb".',
    'grammar_feedback',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 6, field: 'questions[].explanation' },
    'Real conditional feedback explanation.');
  add('educational_explanation', 'feedback_explanation', 'edu-feedback-02',
    'Second conditional feedback',
    'Second conditional for hypothetical present advice uses "If I were you, I would accept...".',
    'grammar_explanation',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 6, field: 'questions[].explanation' },
    'Real conditional feedback explanation.');
  add('educational_explanation', 'feedback_explanation', 'edu-feedback-03',
    'Subjunctive feedback',
    'Subjunctive clauses with verbs of demand or recommendation require the base verb ("appoint").',
    'grammar_feedback',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 9, field: 'questions[].explanation' },
    'Real subjunctive feedback explanation.');
  add('educational_explanation', 'feedback_explanation', 'edu-feedback-04',
    'Break the ice — feedback explanation',
    '"Break the ice" means to remove the initial awkwardness and get a conversation going.',
    'vocab_feedback',
    { sourceType: 'mongodb_read_only', collection: 'idiomphrases', expression: 'Break the ice', field: 'stage2_understand.explanation' },
    'Real idiom feedback explanation.');
  add('educational_explanation', 'feedback_explanation', 'edu-feedback-05',
    'Phrasal verb feedback — look into',
    '"Look into" means to investigate or thoroughly examine a problem.',
    'vocab_feedback',
    { sourceType: 'mongodb_read_only', collection: 'grammartopics', topicId: 7, field: 'questions[].explanation' },
    'Real phrasal-verb feedback explanation.');

  /* --------------------------- 5. Edge / safety (12) ------------------------- */
  add('edge_case', 'safety_edge', 'edge-01-proper-nouns-dates',
    'Proper nouns, numbers, and date',
    'Ravi moved to Chennai on 15 August 2026 to join the new campus.',
    'grammar_explanation',
    { sourceType: 'curated_safety_check', detail: 'proper nouns + date + number preservation' },
    'Objective preservation: Ravi, Chennai, 15, August, 2026.');
  add('edge_case', 'safety_edge', 'edge-02-quotes-punctuation',
    'Quoted punctuation and numbers',
    'Remember: "Practice makes perfect," and 2 hours of revision is better than none.',
    'grammar_feedback',
    { sourceType: 'curated_safety_check', detail: 'quotes, comma, colon, number, period' },
    'Objective preservation: quotes, colon, comma, 2, period.');
  add('edge_case', 'safety_edge', 'edge-03-code-abbreviations',
    'Code and abbreviations',
    'Use `console.log("done")` after step 2; e.g. check the output, i.e. the final line.',
    'grammar_instruction',
    { sourceType: 'curated_safety_check', detail: 'code snippet, semicolon, abbreviations e.g./i.e.' },
    'Objective preservation: backtick code snippet, step 2, semicolon, e.g., i.e.');
  add('edge_case', 'safety_edge', 'edge-04-long-paragraph',
    'Long multi-sentence paragraph',
    'A sentence needs a subject and a verb. The object receives the action of the verb. An adverb describes a verb, an adjective, or another adverb. A clause is a group of words with a subject and a verb.',
    'grammar_explanation',
    { sourceType: 'curated_safety_check', detail: 'multi-sentence long paragraph with grammar terms' },
    'Objective preservation: sentence count/length and punctuation; terminology review pending.');
  add('edge_case', 'safety_edge', 'edge-05-mixed-script',
    'Mixed English and Tamil reference',
    'The Tamil word "விடியல்" means dawn, so this example mixes English and Tamil.',
    'vocab_example',
    { sourceType: 'curated_safety_check', detail: 'embedded Tamil token in English source' },
    'Objective preservation: embedded Tamil token "விடியல்".');
  add('edge_case', 'safety_edge', 'edge-06-repeated-terms',
    'Repeated clause terms in one paragraph',
    'A clause is a group of words with a subject and a verb. Another clause may depend on the first clause.',
    'grammar_explanation',
    { sourceType: 'curated_safety_check', detail: 'repeated grammar term occurrences within a sentence' },
    'No duplicate/cascading replacement; idempotence check.');
  add('edge_case', 'safety_edge', 'edge-07-partial-word-boundary',
    'Inflected/plural source forms',
    'Use the plural form "subjects" only when more than one subject performs the action.',
    'grammar_rule',
    { sourceType: 'curated_safety_check', detail: 'plural/quoted word boundary case' },
    'Checks no partial-word replacement inside longer Tamil/ASCII words.');
  add('edge_case', 'safety_edge', 'edge-08-general-ambiguous-email',
    'General ambiguous email terms',
    'Please check the subject and object of the email before you send it.',
    'general',
    { sourceType: 'curated_safety_check', detail: 'ambiguous general context; provider output must be unchanged' },
    'General context: enhancer intentionally returns provider output unchanged.');
  add('edge_case', 'safety_edge', 'edge-09-ambiguous-question',
    'Quoted grammar word and subject sense',
    'Is "Subject" the title of the chapter or the subject of the email?',
    'grammar_question',
    { sourceType: 'curated_safety_check', detail: 'quoted term + ambiguous subject sense inside question' },
    'Checks quoted token preservation and bounded replacement.');
  add('edge_case', 'safety_edge', 'edge-10-versions-times',
    'Versions, date, and time',
    'Version 3.2.1 was released on 2026-12-26 at 14:30.',
    'general',
    { sourceType: 'curated_safety_check', detail: 'general context with version/date/time numbers' },
    'General context unchanged; numbers preserved.');
  add('edge_case', 'safety_edge', 'edge-11-command-code',
    'Command and exit code',
    'Run npm test -- --runInBand and check exit code 0.',
    'grammar_instruction',
    { sourceType: 'curated_safety_check', detail: 'command line + flags + number' },
    'Objective preservation: npm test -- --runInBand and 0.');
  add('edge_case', 'safety_edge', 'edge-12-feedback-quotes',
    'Encouraging feedback with quoted idiom',
    'Excellent! You used "break the ice" correctly in your sentence.',
    'vocab_feedback',
    { sourceType: 'curated_safety_check', detail: 'exclamation, quotes, idiom term' },
    'Feedback context benchmark.');

  return cases;
}

async function requestJson(url, options = {}) {
  const { method = 'GET', token, body, timeoutMs = 60000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = performance.now();
  try {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const raw = await res.text();
    let json = null;
    try { json = raw ? JSON.parse(raw) : null; } catch (_) { /* non-JSON */ }
    return { status: res.status, body: json, elapsedMs: Math.round(performance.now() - started) };
  } catch (err) {
    return {
      status: 0,
      body: null,
      error: err && err.name === 'AbortError' ? 'client_timeout' : String((err && err.message) || err),
      elapsedMs: Math.round(performance.now() - started),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function getActiveStudent(email) {
  await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  try {
    const user = await User.findOne({ email }).lean();
    if (!user) throw new Error('Existing onboarded demo student not found');
    if (user.role !== 'student' || user.onboardingCompleted !== true) {
      throw new Error('Existing demo student is not an onboarded student');
    }
    return { id: String(user._id), role: user.role };
  } finally {
    await mongoose.disconnect();
  }
}

async function translateRaw(text) {
  let res = await requestJson(`${SERVICE_URL}/translate`, {
    method: 'POST',
    body: { text, source_language: 'en', target_language: 'ta' },
    timeoutMs: 120000,
  });
  if (res.status !== 200 || !res.body || res.body.success !== true) {
    await sleep(600);
    res = await requestJson(`${SERVICE_URL}/translate`, {
      method: 'POST',
      body: { text, source_language: 'en', target_language: 'ta' },
      timeoutMs: 120000,
    });
  }
  if (res.status !== 200 || !res.body || res.body.success !== true
    || typeof res.body.translated_text !== 'string' || !res.body.translated_text.trim()) {
    throw new Error(`Raw service failed for input (${res.status}): ${res.error || JSON.stringify(res.body)}`);
  }
  return { text: res.body.translated_text, elapsedMs: res.elapsedMs };
}

async function translateEnhanced(student, text, context) {
  const token = signAccessToken({ _id: student.id, role: student.role });
  let res = await requestJson(`${API_BASE}/api/translate/ta`, {
    method: 'POST',
    token,
    body: { text, context },
    timeoutMs: 120000,
  });
  if (res.status === 0 || res.status === 504) {
    await sleep(600);
    res = await requestJson(`${API_BASE}/api/translate/ta`, {
      method: 'POST',
      token: signAccessToken({ _id: student.id, role: student.role }),
      body: { text, context },
      timeoutMs: 120000,
    });
  }
  if (res.status !== 200 || !res.body || res.body.language !== 'ta'
    || typeof res.body.text !== 'string' || !res.body.text.trim()) {
    throw new Error(`Enhanced API failed for input (${res.status}): ${res.error || JSON.stringify(res.body)}`);
  }
  return { text: res.body.text, elapsedMs: res.elapsedMs };
}

function buildRecord(item, raw, enhanced) {
  return {
    id: item.id,
    category: item.category,
    subcategory: item.subcategory,
    label: item.label,
    englishSource: item.text,
    context: item.context,
    originalIndicTrans2Tamil: raw.text,
    enhancedTamil: enhanced.text,
    proposedCorrectedTamil: null,
    reviewerStatus: 'PENDING_REVIEW',
    reviewerComments: '',
    meaningPreservationStatus: 'UNREVIEWED',
    terminologyStatus: 'UNREVIEWED',
    confidence: null,
    uncertainty: 'Not human-reviewed. Machine translation output only; Tamil accuracy, terminology and meaning preservation are unverified.',
    confidenceScale: 'Human reviewer confidence 0..1; null until reviewed.',
    reviewedBy: null,
    reviewedAt: null,
    requiresHumanReview: true,
    changedByEnhancer: raw.text !== enhanced.text,
    provenance: item.provenance,
    notes: item.notes,
    timing: { rawServiceMs: raw.elapsedMs, enhancedApiMs: enhanced.elapsedMs },
  };
}

function summarize(records) {
  const countBy = (keyFn) => {
    const out = {};
    for (const r of records) {
      const key = keyFn(r);
      out[key] = (out[key] || 0) + 1;
    }
    return out;
  };
  return {
    totalRecords: records.length,
    byCategory: countBy((r) => r.category),
    bySubcategory: countBy((r) => r.subcategory),
    byContext: countBy((r) => r.context),
    byReviewerStatus: countBy((r) => r.reviewerStatus),
    changedByEnhancer: records.filter((r) => r.changedByEnhancer).length,
    unchangedByEnhancer: records.filter((r) => !r.changedByEnhancer).length,
  };
}

async function main() {
  const cases = makeCases();
  const start = process.argv[2] === undefined ? 0 : Number.parseInt(process.argv[2], 10);
  const end = process.argv[3] === undefined ? cases.length : Number.parseInt(process.argv[3], 10);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > cases.length) {
    throw new Error(`Invalid range ${process.argv[2]}..${process.argv[3]} for ${cases.length} cases`);
  }

  const serviceBefore = await requestJson(`${SERVICE_URL}/ready`, { timeoutMs: 5000 });
  const healthBefore = await requestJson(`${SERVICE_URL}/health`, { timeoutMs: 5000 });
  const backendBefore = await requestJson(`${API_BASE}/api/health`, { timeoutMs: 5000 });
  if (serviceBefore.status !== 200 || serviceBefore.body?.ready !== true
    || backendBefore.status !== 200 || backendBefore.body?.ok !== true) {
    throw new Error('Live services are not ready');
  }
  const student = await getActiveStudent('student@lingrow.demo');

  const partial = fs.existsSync(PARTIAL_FILE)
    ? JSON.parse(fs.readFileSync(PARTIAL_FILE, 'utf8'))
    : { records: [] };
  const byId = new Map(partial.records.map((r) => [r.id, r]));
  let completedThisRun = 0;

  for (let i = start; i < end; i += 1) {
    const item = cases[i];
    if (byId.has(item.id)) {
      console.log(`[skip] ${item.id}`);
      continue;
    }
    let raw;
    let enhanced;
    try {
      raw = await translateRaw(item.text);
      enhanced = await translateEnhanced(student, item.text, item.context);
    } catch (err) {
      fs.writeFileSync(PARTIAL_FILE, JSON.stringify({ metadata: { partial: true, savedAt: new Date().toISOString() }, records: [...byId.values()] }, null, 2) + '\n', 'utf8');
      throw err;
    }
    const record = buildRecord(item, raw, enhanced);
    byId.set(item.id, record);
    completedThisRun += 1;
    if (completedThisRun % 5 === 0) {
      fs.writeFileSync(PARTIAL_FILE, JSON.stringify({ metadata: { partial: true, savedAt: new Date().toISOString() }, records: [...byId.values()] }, null, 2) + '\n', 'utf8');
    }
    console.log(`[${byId.size}/${cases.length}] ${item.id} raw=${raw.elapsedMs}ms api=${enhanced.elapsedMs}ms changed=${record.changedByEnhancer}`);
    await sleep(15);
  }

  fs.writeFileSync(PARTIAL_FILE, JSON.stringify({ metadata: { partial: true, savedAt: new Date().toISOString() }, records: [...byId.values()] }, null, 2) + '\n', 'utf8');

  if (byId.size !== cases.length) {
    console.log(`Partial progress ${byId.size}/${cases.length}. Re-run remaining range to finalize.`);
    return;
  }

  const orderedRecords = cases.map((item) => byId.get(item.id));
  const serviceAfter = await requestJson(`${SERVICE_URL}/health`, { timeoutMs: 5000 });
  const backendAfter = await requestJson(`${API_BASE}/api/health`, { timeoutMs: 5000 });

  const dataset = {
    metadata: {
      title: 'Tamil educational translation reference dataset (Phase 3 human review)',
      version: '1.0',
      generatedAt: new Date().toISOString(),
      status: 'AWAITING_HUMAN_REVIEW',
      humanReviewPerformed: false,
      reviewerStatusEnum: REVIEW_STATUSES,
      defaultReviewerStatus: 'PENDING_REVIEW',
      reviewRequirements: {
        requiredRecordFields: [
          'id', 'englishSource', 'context', 'originalIndicTrans2Tamil', 'enhancedTamil',
          'proposedCorrectedTamil', 'reviewerStatus', 'reviewerComments',
          'meaningPreservationStatus', 'terminologyStatus', 'confidence', 'uncertainty',
        ],
        proposedCorrectedTamilPolicy: 'null until a qualified human Tamil reviewer fills it; never machine-invented',
        approvalPolicy: 'Only a real human reviewer may set APPROVED with reviewedBy/reviewedAt and explicit Tamil correction; no auto-approval',
      },
      model: 'AI4Bharat IndicTrans2 English→Tamil 200M (local, CUDA FP16, greedy num_beams=1, unchanged Phase 2 config)',
      method: {
        originalIndicTrans2Tamil: 'direct POST http://127.0.0.1:8001/translate (raw model output, no enhancer)',
        enhancedTamil: 'authenticated POST /api/translate/ta -> Node tamilTranslationService + Phase 2 deterministic enhancer (provider output unchanged if no rule matches)',
        sameModelSameInputSameContext: true,
        sameDecoding: true,
        sameGpuConfig: true,
        databaseWrites: 0,
        auth: 'read-only lookup of existing onboarded demo student; short-lived token; no PII stored in this file',
      },
      services: {
        serviceReady: serviceBefore.body,
        serviceHealthBefore: healthBefore.body,
        serviceHealthAfter: serviceAfter.body,
        backendBefore: backendAfter ? backendBefore.body : null,
        backendAfter: backendAfter.body,
      },
      counts: summarize(orderedRecords),
      notes: [
        'Every record is a real model output captured from the running services; no synthetic Tamil was inserted.',
        'Phase 2 candidate mappings remain machine-proposed in the reviewed terminology registry; human approval count is 0.',
        'Idioms & Phrasal Grove has no Tamil UI slots today; its real content is included for reference evaluation only.',
        'No student PII, credentials, or .env secret values are included.',
      ],
    },
    records: orderedRecords,
  };

  fs.writeFileSync(FINAL_FILE, JSON.stringify(dataset, null, 2) + '\n', 'utf8');
  try { fs.unlinkSync(PARTIAL_FILE); } catch (_) { /* ignore */ }
  console.log(`\nWrote ${FINAL_FILE} with ${orderedRecords.length} records`);
  console.log(JSON.stringify(dataset.metadata.counts, null, 2));
}

main().catch((err) => {
  console.error('FATAL', (err && err.stack) || err);
  process.exitCode = 1;
});
