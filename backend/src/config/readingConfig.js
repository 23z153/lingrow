'use strict';

/**
 * Single source of truth for Scholar's Citadel 5-tier & CEFR difficulty bands.
 * Mapping to LinGrow 3-Tier system:
 *  - Beginner     -> Tiers 1-2 (A1-A2) — readability checks focus on wordCount & sentence length (80-150w)
 *  - Intermediate -> Tiers 3-4 (B1-B2)
 *  - Advanced     -> Tier 5    (C1-C2)
 */
const READING_TIER_BANDS = {
  1: {
    tier: 1,
    cefr: 'A1',
    linGrowLevel: 'Beginner',
    label: 'Tier 1 · Foundations (A1)',
    wordCount: { min: 75, max: 130 },
    avgSentenceLength: { min: 6, max: 18 },
    fleschKincaid: null,
  },
  2: {
    tier: 2,
    cefr: 'A2',
    linGrowLevel: 'Beginner',
    label: 'Tier 2 · Elementary (A2)',
    wordCount: { min: 95, max: 155 },
    avgSentenceLength: { min: 8, max: 23 },
    fleschKincaid: null,
  },
  3: {
    tier: 3,
    cefr: 'B1',
    linGrowLevel: 'Intermediate',
    label: 'Tier 3 · Intermediate (B1)',
    wordCount: { min: 160, max: 290 },
    avgSentenceLength: { min: 11, max: 27 },
    fleschKincaid: { min: 7.0, max: 17.0 },
  },
  4: {
    tier: 4,
    cefr: 'B2',
    linGrowLevel: 'Intermediate',
    label: 'Tier 4 · Upper-Intermediate (B2)',
    wordCount: { min: 160, max: 390 },
    avgSentenceLength: { min: 13, max: 28 },
    fleschKincaid: { min: 9.0, max: 19.5 },
  },
  5: {
    tier: 5,
    cefr: 'C1',
    cefrAllowed: ['C1', 'C2'],
    linGrowLevel: 'Advanced',
    label: 'Tier 5 · Advanced (C1–C2)',
    wordCount: { min: 170, max: 540 },
    avgSentenceLength: { min: 15, max: 30 },
    fleschKincaid: { min: 11.0, max: 22.0 },
  },
};

const VALID_CEFRS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

function clampTier(t) {
  const n = Math.round(Number(t) || 1);
  return Math.max(1, Math.min(5, n));
}

function getBandForTier(tier) {
  return READING_TIER_BANDS[clampTier(tier)];
}

function cefrForTier(tier) {
  return getBandForTier(tier).cefr;
}

function tierToLinGrowLevel(tier) {
  return getBandForTier(tier).linGrowLevel;
}

function tierFromCefr(cefr) {
  const code = String(cefr || '').trim().toUpperCase();
  if (code === 'A1') return 1;
  if (code === 'A2') return 2;
  if (code === 'B1') return 3;
  if (code === 'B2') return 4;
  if (code === 'C1' || code === 'C2') return 5;
  return 2;
}

function initialTierForUser(userLevel, completedGrammarTopicsCount = 0) {
  if (userLevel === 'Advanced') return 5;
  if (userLevel === 'Intermediate') {
    return completedGrammarTopicsCount >= 96 ? 4 : 3;
  }
  return completedGrammarTopicsCount >= 24 ? 2 : 1;
}

module.exports = {
  READING_TIER_BANDS,
  VALID_CEFRS,
  clampTier,
  getBandForTier,
  cefrForTier,
  tierToLinGrowLevel,
  tierFromCefr,
  initialTierForUser,
};
