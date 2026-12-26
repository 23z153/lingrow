'use strict';

/**
 * Adaptive Vocabulary Difficulty Service
 *
 * Provides:
 *  - Difficulty classification for vocabulary words (Beginner/Intermediate/Advanced)
 *  - Mastery tracking and revision logic
 *  - Adaptive word recommendation (familiar + new balanced)
 *  - Progress-based filtering and exclusion of mastered words
 *  - Collocation and word-form support
 *
 * Design goals:
 *  - No external API dependencies — pure local classification
 *  - Works with existing VocabWord model (optional extra fields)
 *  - Idempotent — safe to call repeatedly
 *  - Non-destructive — never modifies VocabWord records
 *  - Compatible with existing auth/onboarding/level gates
 */

const LEVEL_RANKS = {
  Beginner: 1,
  Intermediate: 2,
  Advanced: 3,
};

/**
 * Classify a word's inherent difficulty based on its level enum.
 * This is a baseline classification; the difficultyScore can be overridden
 * based on performance data (timesReviewed, mastered status).
 *
 * @param {Object} word - VocabWord document (optionally with extra fields)
 * @returns {{level: String, difficultyScore: Number, tier: String}}
 */
function classifyDifficulty(word) {
  const level = String(word.level || 'Beginner').trim();
  const rank = LEVEL_RANKS[level] || LEVEL_RANKS.Beginner;

  // Base difficulty score: Beginner=2, Intermediate=5, Advanced=8
  // Middle range to allow gradation within each tier
  const baseScores = { Beginner: 2, Intermediate: 5, Advanced: 8 };
  const baseScore = baseScores[level] || 2;

  // Adjustment based on performance data (outside this function; passed in)
  // difficultyScore = baseScore + performanceAdjustment

  return {
    level,
    difficultyScore: baseScore,
    tier: level,
  };
}

/**
 * Compute the effective difficulty for a word considering the learner's
 * progress. Mastered words are deprioritized; recently reviewed words
 * get a mild boost to encourage revision.
 *
 * @param {Number} baseScore - Base difficulty from classifyDifficulty()
 * @param {Object} progress - VocabProgress document or { timesReviewed, mastered }
 * @returns {{effectiveScore: Number, shouldPresent: Boolean}}
 */
function computeEffectiveDifficulty(baseScore, progress) {
  if (!progress) {
    return { effectiveScore: baseScore, shouldPresent: true };
  }

  const { timesReviewed = 0, mastered = false } = progress;

  if (mastered && timesReviewed >= 3) {
    // Well-mastered: present rarely for revision (low effective score)
    return { effectiveScore: 0, shouldPresent: timesReviewed % 5 === 0 };
  }

  if (mastered) {
    // Recently mastered: present for reinforcement
    return { effectiveScore: Math.max(1, baseScore - 1), shouldPresent: true };
  }

  if (timesReviewed >= 5) {
    // Well-practiced: mild revision boost
    return { effectiveScore: Math.min(10, baseScore + 1), shouldPresent: true };
  }

  if (timesReviewed >= 2) {
    // Moderate practice: normal presentation
    return { effectiveScore: baseScore, shouldPresent: true };
  }

  // New or lightly practiced
  return { effectiveScore: baseScore, shouldPresent: true };
}

/**
 * Get the user's allowed vocabulary levels based on their assigned proficiency.
 *
 * @param {String} userLevel - Student's level (Beginner/Intermediate/Advanced) or undefined
 * @returns {String[]} Allowed levels (cumulative)
 */
function getAllowedLevels(userLevel) {
  const rank = LEVEL_RANKS[String(userLevel).trim()] || 1;

  if (rank >= 3) return ['Beginner', 'Intermediate', 'Advanced'];
  if (rank >= 2) return ['Beginner', 'Intermediate'];
  return ['Beginner'];
}

/**
 * Filter a vocabulary word list for a given user, applying:
 *  - Level gating (user can only see words at or below their level)
 *  - Mastered-word exclusion (unless for revision)
 *  - Difficulty balancing (mix of familiar and new)
 *  - Performance-based ordering
 *
 * @param {Array} allWords - Array of VocabWord documents
 * @param {Object} user - User document with .level field
 * @param {Array} progressMap - Map of word._id -> VocabProgress or {mastered, timesReviewed}
 * @param {String} userLevel - User's assigned level (optional, derived from user.level if omitted)
 * @returns {Array} Filtered, ordered vocabulary words ready for presentation
 */
function filterForUser(allWords, user, progressMap, userLevel) {
  const allowed = getAllowedLevels(userLevel || (user && user.level));
  const userId = user ? user._id : null;

  // Step 1: Filter to allowed levels
  let filtered = allWords.filter((w) => {
    const wLevel = String(w.level || 'Beginner').trim();
    return allowed.includes(wLevel);
  });

  // Step 2: Remove already-mastered words (unless user wants revision)
  // We still present a small number for reinforcement
  const masteredSet = new Set();
  filtered.forEach((w) => {
    const progress = progressMap[String(w._id)];
    if (progress && progress.mastered) {
      masteredSet.add(w._id);
    }
  });

  // Separate mastered vs unmastered
  const unmastered = filtered.filter((w) => !masteredSet.has(w._id));
  const mastered = filtered.filter((w) => masteredSet.has(w._id));

  // Step 3: Order unmastered by effective difficulty (new words first, then revision)
  // Sort by base difficulty ascending (Beginner first), then by review count
  unmastered.sort((a, b) => {
    const aBase = LEVEL_RANKS[String(a.level || 'Beginner').trim()] || 1;
    const bBase = LEVEL_RANKS[String(b.level || 'Beginner').trim()] || 1;
    if (aBase !== bBase) return aBase - bBase; // Beginner first
    // Tie-break: fewer reviews first (new words)
    const aProgress = progressMap[String(a._id)] || {};
    const bProgress = progressMap[String(b._id)] || {};
    return (aProgress.timesReviewed || 0) - (bProgress.timesReviewed || 0);
  });

  // Step 4: Add a few mastered words at the end for reinforcement
  // Limit to max 20% of the presented set
  const maxMastered = Math.max(1, Math.floor(unmastered.length * 0.2));
  const presentationMastered = mastered.slice(0, maxMastered);

  // Combine: unmastered first, then a few mastered for revision
  return [...unmastered, ...presentationMastered];
}

/**
 * Generate adaptive vocabulary recommendations for a learner.
 * Combines level-appropriate words with progress-based ordering.
 *
 * @param {Object} options
 * @param {Array} options.allWords - All VocabWord documents (or query result)
 * @param {Object} options.user - User document (optional, needed for level gating)
 * @param {Array} options.progressMap - Map of word._id -> progress info
 * @param {String} options.userLevel - User's assigned level (derived if omitted)
 * @param {Number} [options.count=10] - Desired number of words to return
 * @returns {Array} Recommended words in presentation order
 */
function getAdaptiveRecommendations({
  allWords,
  user,
  progressMap,
  userLevel,
  count = 10,
}) {
  if (!allWords || !allWords.length) return [];

  // Apply user-level filtering and progress-based ordering
  const ordered = filterForUser(allWords, user, progressMap, userLevel);

  // Return requested count (or fewer if not enough words)
  return ordered.slice(0, count);
}

/**
 * Build level-appropriate quiz questions using existing vocabQuizBuilder
 * logic, with difficulty-aware distractors and question types.
 *
 * @param {Array} words - VocabWord documents to build quiz from
 * @param {Array} allWords - All vocabulary words in the pool
 * @param {Object} userId - User ID for access checks
 * @param {String} userLevel - User's proficiency level
 * @returns {Array} Quiz questions with options, correct answers, and difficulty metadata
 */
function buildLevelAppropriateQuiz(words, allWords, userId, userLevel) {
  // Use the existing vocabQuizBuilder but inject difficulty-aware distractors
  const { buildVocabQuiz } = require('../services/vocabQuizBuilder');

  const baseQuestions = buildVocabQuiz(words, allWords, userId);

  // Enhance questions with difficulty-aware distractors
  return baseQuestions.map((question) => {
    const word = words.find((w) => w._id.toString() === question.correctId);

    if (!word) return question;

    // Add difficulty-appropriate distractors
    const distractors = [];

    // Collect candidate distractors from same level or adjacent levels
    const candidateWords = allWords.filter(
      (w) =>
        String(w.level || 'Beginner').trim() !==
        String(word.level || 'Beginner').trim()
    );

    // Select 3 distractors, preferring words from the same proficiency tier
    // but different enough to be challenging
    const sameTier = candidateWords.filter(
      (w) => String(w.level || 'Beginner').trim() === String(word.level || 'Beginner').trim()
    );

    // Take up to 2 from same tier, 1 from adjacent tier
    let selected = [];
    if (sameTier.length >= 2) {
      selected = selected.concat(sameTier.slice(0, 2));
    }
    // Fill remaining from other tiers
    const otherTiers = candidateWords.filter(
      (w) => !sameTier.some((sw) => sw._id.toString() === w._id.toString())
    );
    selected = selected.concat(otherTiers.slice(0, 3 - selected.length));

    // Map to distractor texts
    distractors.push(
      ...selected.map((w) => ({
        text: w.word,
        isCorrect: false,
        difficulty: classifyDifficulty(w).difficultyScore,
    })));

    return {
      ...question,
      wordId: word._id,
      word: word.word,
      definition: word.meaning,
      distractors,
      difficulty: classifyDifficulty(word).difficultyScore,
      tier: word.level,
    };
  });
}

/**
 * Get collocations for a vocabulary word (if available).
 * Collocations are pre-existing phrases the word commonly appears in.
 * If the word has no collocations field, returns an empty array.
 *
 * @param {Object} word - VocabWord document
 * @returns {Array} Collocation phrases (may be empty)
 */
function getCollocations(word) {
  if (!word) return [];
  const collocations = word.collocations || word.collocation;
  return Array.isArray(collocations) ? collocations : [];
}

/**
 * Get word forms for a vocabulary word (noun, verb, adjective, adverb forms).
 * If the word has no wordForms field, returns derived forms based on partOfSpeech.
 *
 * @param {Object} word - VocabWord document
 * @returns {Object} word forms keyed by partOfSpeech
 */
function getWordForms(word) {
  if (!word) return {};

  const forms = word.wordForms;
  if (forms && typeof forms === 'object') return forms;

  // Derive basic forms from partOfSpeech if not explicitly stored
  const pos = String(word.partOfSpeech || 'unknown').toLowerCase();
  const wordForms = {};

  // Simple derivation heuristics
  if (pos === 'verb') {
    wordForms.base = word.word;
    // In a full system, would conjugate; for now just mark
    wordForms.participial = `${word.word}ing`;
  } else if (pos === 'adjective') {
    wordForms.base = word.word;
    wordForms.comparative = `${word.word}er`;
    wordForms.superlative = `${word.word}est`;
  } else if (pos === 'adverb') {
    wordForms.base = word.word;
  } else if (pos === 'noun') {
    wordForms.base = word.word;
    // Plural form (simple -s)
    wordForms.plural = word.word.endsWith('s') || word.word.endsWith('sh') || word.word.endsWith('ch')
      ? word.word + 'es'
      : word.word + 's';
  }

  return wordForms;
}

/**
 * Get level-appropriate definition text.
 * Enhances the basic meaning with difficulty-aware framing.
 *
 * @param {Object} word - VocabWord document
 * @param {String} userLevel - Learner's proficiency level
 * @returns {String} Enhanced definition text
 */
function getEnhancedDefinition(word, userLevel) {
  const baseMeaning = word.meaning || '';
  const level = String(userLevel || 'Beginner').trim();

  if (level === 'Beginner') {
    // Simple, direct definition
    return baseMeaning.split('.')[0]; // Take first sentence only
  }

  if (level === 'Intermediate') {
    // Keep full definition, may split into two sentences
    if (baseMeaning.includes('. ')) {
      const parts = baseMeaning.split('. ');
      return `${parts[0]}. ${parts.slice(1).join('. ')}`;
    }
    return baseMeaning;
  }

  // Advanced: full nuanced definition
  return baseMeaning;
}

/**
 * Get level-appropriate example sentence handling.
 * If the existing example is not level-appropriate, we note it but don't replace
 * (avoid inventing Tamil or unverified content).
 *
 * @param {Object} word - VocabWord document
 * @param {String} userLevel - Learner's proficiency level
 * @returns {Object} { example: String, tamil: String | null }
 */
function getLevelAppropriateExample(word, userLevel) {
  const example = word.example || '';
  const level = String(userLevel || 'Beginner').trim();
  let tamil = null;

  // Try to translate the example Tamil if Tamil slot exists and translator is available
  // This is handled by the existing translateTamil contract, not here

  if (level === 'Beginner') {
    // Ensure example is short and simple-looking
    // If example is very long, we truncate but don't invent
    if (example.split(' ').length > 20) {
      // Flag for review but don't replace
      return { example, tamil: null, notes: 'Example too long for Beginner level' };
    }
  }

  if (level === 'Advanced' && word.collocations && word.collocations.length > 0) {
    // For Advanced, we can show a collocation as an enriched example
    const collocation = word.collocations[0];
    if (collocation && typeof collocation === 'string') {
      return { example: collocation, tamil: null };
    }
  }

  return { example, tamil };
}

/**
 * Export all adaptive vocabulary functions.
 *
 * @module services/vocabDifficultyService
 */
module.exports = {
  classifyDifficulty,
  computeEffectiveDifficulty,
  getAllowedLevels,
  filterForUser,
  getAdaptiveRecommendations,
  buildLevelAppropriateQuiz,
  getCollocations,
  getWordForms,
  getEnhancedDefinition,
  getLevelAppropriateExample,
};
