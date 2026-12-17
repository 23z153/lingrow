'use strict';

/**
 * Deterministic readability & word/sentence metrics for Scholar's Citadel passages.
 */

function tokenizeWords(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9'-]+$/g, ''))
    .filter(Boolean);
}

function splitSentences(text) {
  return String(text || '')
    .replace(/\n+/g, '. ')
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter((s) => tokenizeWords(s).length > 0);
}

function countSyllablesWord(word) {
  const clean = String(word || '').toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 1;
  if (clean.length <= 3) return 1;

  let trimmed = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

function computeReadability(text) {
  const words = tokenizeWords(text);
  const sentences = splitSentences(text);

  const wordCount = words.length;
  const sentenceCount = Math.max(1, sentences.length);
  const totalSyllables = words.reduce((sum, w) => sum + countSyllablesWord(w), 0);

  const avgSentenceLength = wordCount > 0 ? Math.round((wordCount / sentenceCount) * 10) / 10 : 0;
  const syllablesPerWord = wordCount > 0 ? totalSyllables / wordCount : 1;

  const rawFk = 0.39 * (wordCount / sentenceCount) + 11.8 * syllablesPerWord - 15.59;
  const fleschKincaid = Math.max(0, Math.round(rawFk * 10) / 10);

  return {
    wordCount,
    sentenceCount,
    avgSentenceLength,
    fleschKincaid,
  };
}

module.exports = {
  tokenizeWords,
  splitSentences,
  countSyllablesWord,
  computeReadability,
};
