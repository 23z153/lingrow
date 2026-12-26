'use strict';

/**
 * Human-reviewed Tamil terminology registry (Phase 3).
 *
 * Separation of concerns:
 * - ACTIVE_APPROVED_MAPPINGS contains ONLY mappings promoted from a validated
 *   human reviewer record with status APPROVED. As of Phase 3 no qualified
 *   Tamil reviewer has approved any mapping, so this list is empty.
 * - PENDING_CANDIDATE_MAPPINGS is a read-only snapshot of every Phase 2
 *   machine-proposed candidate and its review status. Pending candidates are
 *   never treated as human-approved and cannot be promoted implicitly.
 *
 * Phase 2 provisional runtime enhancement remains in tamilTerminologyEnhancer.js
 * so existing behaviour/tests are preserved; this registry is the authoritative
 * source for promoted, human-approved terminology.
 */

const REVIEW_STATUSES = Object.freeze([
  'PENDING_REVIEW',
  'APPROVED',
  'CORRECTION_REQUIRED',
  'REJECTED',
  'NEEDS_CONTEXT',
]);

const ACTIVE_APPROVED_MAPPINGS = Object.freeze([]);

const PENDING_CANDIDATE_MAPPINGS = Object.freeze([
  Object.freeze({
    "id": "grammar:subject",
    "domain": "grammar",
    "sourceText": "Subject",
    "normalizedSource": "subject",
    "proposedTamil": "எழுவாய்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:object",
    "domain": "grammar",
    "sourceText": "Object",
    "normalizedSource": "object",
    "proposedTamil": "செயப்படுபொருள்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:verb",
    "domain": "grammar",
    "sourceText": "Verb",
    "normalizedSource": "verb",
    "proposedTamil": "வினைச்சொல்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:noun",
    "domain": "grammar",
    "sourceText": "Noun",
    "normalizedSource": "noun",
    "proposedTamil": "பெயர்ச்சொல்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:pronoun",
    "domain": "grammar",
    "sourceText": "Pronoun",
    "normalizedSource": "pronoun",
    "proposedTamil": "பிரதிபெயர்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:adjective",
    "domain": "grammar",
    "sourceText": "Adjective",
    "normalizedSource": "adjective",
    "proposedTamil": "உரிச்சொல்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "medium",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:adverb",
    "domain": "grammar",
    "sourceText": "Adverb",
    "normalizedSource": "adverb",
    "proposedTamil": "வினையடை",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "medium",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:preposition",
    "domain": "grammar",
    "sourceText": "Preposition",
    "normalizedSource": "preposition",
    "proposedTamil": "முன்னிடைச்சொல்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "medium",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:conjunction",
    "domain": "grammar",
    "sourceText": "Conjunction",
    "normalizedSource": "conjunction",
    "proposedTamil": "இணைப்புச் சொல்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "medium",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:interjection",
    "domain": "grammar",
    "sourceText": "Interjection",
    "normalizedSource": "interjection",
    "proposedTamil": "வியப்புச்சொல்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "medium",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:tense",
    "domain": "grammar",
    "sourceText": "Tense",
    "normalizedSource": "tense",
    "proposedTamil": "காலம்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:present-tense",
    "domain": "grammar",
    "sourceText": "Present tense",
    "normalizedSource": "present tense",
    "proposedTamil": "நிகழ்காலம்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:past-tense",
    "domain": "grammar",
    "sourceText": "Past tense",
    "normalizedSource": "past tense",
    "proposedTamil": "இறந்தகாலம்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:future-tense",
    "domain": "grammar",
    "sourceText": "Future tense",
    "normalizedSource": "future tense",
    "proposedTamil": "எதிர்காலம்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:simple-present",
    "domain": "grammar",
    "sourceText": "Simple present",
    "normalizedSource": "simple present",
    "proposedTamil": "எளிய நிகழ்காலம்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "medium",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:present-continuous",
    "domain": "grammar",
    "sourceText": "Present continuous",
    "normalizedSource": "present continuous",
    "proposedTamil": "நிகழ்காலத் தொடர்வினை",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "medium",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:present-perfect",
    "domain": "grammar",
    "sourceText": "Present perfect",
    "normalizedSource": "present perfect",
    "proposedTamil": "நிகழ்கால நிறைவு",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "medium",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:active-voice",
    "domain": "grammar",
    "sourceText": "Active voice",
    "normalizedSource": "active voice",
    "proposedTamil": "செயப்பாட்டு வினை",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "medium",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:passive-voice",
    "domain": "grammar",
    "sourceText": "Passive voice",
    "normalizedSource": "passive voice",
    "proposedTamil": "செயப்படுபொருள் வினை",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "medium",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:direct-speech",
    "domain": "grammar",
    "sourceText": "Direct speech",
    "normalizedSource": "direct speech",
    "proposedTamil": "நேரடிப் பேச்சு",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:indirect-speech",
    "domain": "grammar",
    "sourceText": "Indirect speech",
    "normalizedSource": "indirect speech",
    "proposedTamil": "மறைமுகப் பேச்சு",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:singular",
    "domain": "grammar",
    "sourceText": "Singular",
    "normalizedSource": "singular",
    "proposedTamil": "ஒருமை",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:plural",
    "domain": "grammar",
    "sourceText": "Plural",
    "normalizedSource": "plural",
    "proposedTamil": "பன்மை",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:clause",
    "domain": "grammar",
    "sourceText": "Clause",
    "normalizedSource": "clause",
    "proposedTamil": "உட்பிரிவு",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "medium",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:phrase",
    "domain": "grammar",
    "sourceText": "Phrase",
    "normalizedSource": "phrase",
    "proposedTamil": "சொற்றொடர்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:sentence",
    "domain": "grammar",
    "sourceText": "Sentence",
    "normalizedSource": "sentence",
    "proposedTamil": "வாக்கியம்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:predicate",
    "domain": "grammar",
    "sourceText": "Predicate",
    "normalizedSource": "predicate",
    "proposedTamil": "பயனிலை",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:auxiliary-verb",
    "domain": "grammar",
    "sourceText": "Auxiliary verb",
    "normalizedSource": "auxiliary verb",
    "proposedTamil": "துணை வினைச்சொல்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "grammar:modal-verb",
    "domain": "grammar",
    "sourceText": "Modal verb",
    "normalizedSource": "modal verb",
    "proposedTamil": "விதி வினைச்சொல்",
    "contexts": [
      "grammar_title",
      "grammar_description",
      "grammar_rule",
      "grammar_instruction",
      "grammar_question",
      "grammar_explanation",
      "grammar_feedback"
    ],
    "phase2Apply": false,
    "phase2Confidence": "review_pending",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "vocabulary:meaning",
    "domain": "vocabulary",
    "sourceText": "Meaning",
    "normalizedSource": "meaning",
    "proposedTamil": "அர்த்தம்",
    "contexts": [
      "vocab_word",
      "vocab_meaning",
      "vocab_example",
      "vocab_instruction",
      "vocab_explanation",
      "vocab_feedback",
      "vocab_usage_note",
      "vocab_synonym",
      "vocab_antonym"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "vocabulary:definition",
    "domain": "vocabulary",
    "sourceText": "Definition",
    "normalizedSource": "definition",
    "proposedTamil": "வரையறை",
    "contexts": [
      "vocab_word",
      "vocab_meaning",
      "vocab_example",
      "vocab_instruction",
      "vocab_explanation",
      "vocab_feedback",
      "vocab_usage_note",
      "vocab_synonym",
      "vocab_antonym"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "vocabulary:synonym",
    "domain": "vocabulary",
    "sourceText": "Synonym",
    "normalizedSource": "synonym",
    "proposedTamil": "ஒத்த சொல்",
    "contexts": [
      "vocab_word",
      "vocab_meaning",
      "vocab_example",
      "vocab_instruction",
      "vocab_explanation",
      "vocab_feedback",
      "vocab_usage_note",
      "vocab_synonym",
      "vocab_antonym"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "vocabulary:antonym",
    "domain": "vocabulary",
    "sourceText": "Antonym",
    "normalizedSource": "antonym",
    "proposedTamil": "எதிர்ச்சொல்",
    "contexts": [
      "vocab_word",
      "vocab_meaning",
      "vocab_example",
      "vocab_instruction",
      "vocab_explanation",
      "vocab_feedback",
      "vocab_usage_note",
      "vocab_synonym",
      "vocab_antonym"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "vocabulary:pronunciation",
    "domain": "vocabulary",
    "sourceText": "Pronunciation",
    "normalizedSource": "pronunciation",
    "proposedTamil": "உச்சரிப்பு",
    "contexts": [
      "vocab_word",
      "vocab_meaning",
      "vocab_example",
      "vocab_instruction",
      "vocab_explanation",
      "vocab_feedback",
      "vocab_usage_note",
      "vocab_synonym",
      "vocab_antonym"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "vocabulary:example-sentence",
    "domain": "vocabulary",
    "sourceText": "Example sentence",
    "normalizedSource": "example sentence",
    "proposedTamil": "உதாரண வாக்கியம்",
    "contexts": [
      "vocab_word",
      "vocab_meaning",
      "vocab_example",
      "vocab_instruction",
      "vocab_explanation",
      "vocab_feedback",
      "vocab_usage_note",
      "vocab_synonym",
      "vocab_antonym"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "vocabulary:context",
    "domain": "vocabulary",
    "sourceText": "Context",
    "normalizedSource": "context",
    "proposedTamil": "சூழல்",
    "contexts": [
      "vocab_word",
      "vocab_meaning",
      "vocab_example",
      "vocab_instruction",
      "vocab_explanation",
      "vocab_feedback",
      "vocab_usage_note",
      "vocab_synonym",
      "vocab_antonym"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "vocabulary:idiom",
    "domain": "vocabulary",
    "sourceText": "Idiom",
    "normalizedSource": "idiom",
    "proposedTamil": "மரபுத் தொடர்",
    "contexts": [
      "vocab_word",
      "vocab_meaning",
      "vocab_example",
      "vocab_instruction",
      "vocab_explanation",
      "vocab_feedback",
      "vocab_usage_note",
      "vocab_synonym",
      "vocab_antonym"
    ],
    "phase2Apply": true,
    "phase2Confidence": "medium",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "vocabulary:phrase",
    "domain": "vocabulary",
    "sourceText": "Phrase",
    "normalizedSource": "phrase",
    "proposedTamil": "சொற்றொடர்",
    "contexts": [
      "vocab_word",
      "vocab_meaning",
      "vocab_example",
      "vocab_instruction",
      "vocab_explanation",
      "vocab_feedback",
      "vocab_usage_note",
      "vocab_synonym",
      "vocab_antonym"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "vocabulary:expression",
    "domain": "vocabulary",
    "sourceText": "Expression",
    "normalizedSource": "expression",
    "proposedTamil": "சொல்வழக்கு",
    "contexts": [
      "vocab_word",
      "vocab_meaning",
      "vocab_example",
      "vocab_instruction",
      "vocab_explanation",
      "vocab_feedback",
      "vocab_usage_note",
      "vocab_synonym",
      "vocab_antonym"
    ],
    "phase2Apply": false,
    "phase2Confidence": "review_pending",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "vocabulary:phrasal-verb",
    "domain": "vocabulary",
    "sourceText": "Phrasal verb",
    "normalizedSource": "phrasal verb",
    "proposedTamil": "சொற்றொடர் வினை",
    "contexts": [
      "vocab_word",
      "vocab_meaning",
      "vocab_example",
      "vocab_instruction",
      "vocab_explanation",
      "vocab_feedback",
      "vocab_usage_note",
      "vocab_synonym",
      "vocab_antonym"
    ],
    "phase2Apply": true,
    "phase2Confidence": "medium",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "vocabulary:vocabulary",
    "domain": "vocabulary",
    "sourceText": "Vocabulary",
    "normalizedSource": "vocabulary",
    "proposedTamil": "சொற்களஞ்சியம்",
    "contexts": [
      "vocab_word",
      "vocab_meaning",
      "vocab_example",
      "vocab_instruction",
      "vocab_explanation",
      "vocab_feedback",
      "vocab_usage_note",
      "vocab_synonym",
      "vocab_antonym"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  }),
  Object.freeze({
    "id": "vocabulary:word-formation",
    "domain": "vocabulary",
    "sourceText": "Word formation",
    "normalizedSource": "word formation",
    "proposedTamil": "சொல் உருவாக்கம்",
    "contexts": [
      "vocab_word",
      "vocab_meaning",
      "vocab_example",
      "vocab_instruction",
      "vocab_explanation",
      "vocab_feedback",
      "vocab_usage_note",
      "vocab_synonym",
      "vocab_antonym"
    ],
    "phase2Apply": true,
    "phase2Confidence": "high",
    "status": "PENDING_REVIEW",
    "humanApproved": false,
    "provenance": "Phase 2 deterministic candidate map; machine-proposed, not human-reviewed"
  })
]);

function normalizeSourceForRegistry(sourceText) {
  return String(sourceText || '')
    .trim()
    .replace(/[.!?]+$/u, '')
    .replace(/\s+/gu, ' ')
    .toLowerCase();
}

function findApprovedMapping(sourceText, context, activeMappings = ACTIVE_APPROVED_MAPPINGS) {
  if (!Array.isArray(activeMappings) || !activeMappings.length) return null;
  const key = normalizeSourceForRegistry(sourceText);
  if (!key || typeof context !== 'string') return null;
  for (const mapping of activeMappings) {
    if (!mapping || mapping.humanApproved !== true || mapping.status !== 'APPROVED') continue;
    if (mapping.normalizedSource !== key) continue;
    if (!Array.isArray(mapping.contexts) || !mapping.contexts.includes(context)) continue;
    if (typeof mapping.tamil !== 'string' || !mapping.tamil.trim()) continue;
    return mapping;
  }
  return null;
}

function getRegistrySnapshot() {
  return {
    registryVersion: '3.0.0',
    humanReviewPerformed: ACTIVE_APPROVED_MAPPINGS.length > 0,
    activeApprovedCount: ACTIVE_APPROVED_MAPPINGS.length,
    pendingCount: PENDING_CANDIDATE_MAPPINGS.length,
    activeApprovedMappings: ACTIVE_APPROVED_MAPPINGS,
    pendingCandidateMappings: PENDING_CANDIDATE_MAPPINGS,
  };
}

module.exports = {
  REVIEW_STATUSES,
  ACTIVE_APPROVED_MAPPINGS,
  PENDING_CANDIDATE_MAPPINGS,
  normalizeSourceForRegistry,
  findApprovedMapping,
  getRegistrySnapshot,
};
