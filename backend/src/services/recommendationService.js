'use strict';

const ReadingPassage = require('../models/ReadingPassage');
const ReadingAttempt = require('../models/ReadingAttempt');
const GrammarProgress = require('../models/GrammarProgress');
const { clampTier, cefrForTier, tierToLinGrowLevel, initialTierForUser } = require('../config/readingConfig');
const { getActiveTaxonomy, DEFAULT_SKIP_INTERESTS } = require('./interestTaxonomyService');
const { serializePassageSummaryForFeed, ensurePassagesWithLock } = require('./readingService');

/**
 * Deterministic rolling-window tier adaptation:
 *  - Initial tier derives from User.level and completed GrammarProgress topics.
 *  - Walks completed ReadingAttempts in chronological order.
 *  - Whenever 3 attempts accumulate in the current window:
 *      * rolling average > 80 -> advance +1 tier (max 5) & reset window
 *      * rolling average < 50 -> step down -1 tier (min 1) & reset window
 */
async function computeAdaptiveTier(user, preloadedAttempts = null) {
  let completedGrammarCount = 0;
  try {
    const gp = await GrammarProgress.findOne({ userId: user._id })
      .select('completedTopicIds')
      .lean();
    completedGrammarCount = Array.isArray(gp?.completedTopicIds)
      ? gp.completedTopicIds.length
      : 0;
  } catch (_err) {
    completedGrammarCount = 0;
  }

  let tier = initialTierForUser(user.level || 'Beginner', completedGrammarCount);
  const attempts = Array.isArray(preloadedAttempts)
    ? preloadedAttempts
    : await ReadingAttempt.find({
        userId: user._id,
        status: 'completed',
      })
        .sort({ finishedAt: 1, createdAt: 1 })
        .select('score')
        .lean();

  let windowScores = [];
  for (const attempt of attempts) {
    windowScores.push(Number(attempt.score) || 0);
    if (windowScores.length >= 3) {
      const last3 = windowScores.slice(-3);
      const avg = last3.reduce((s, n) => s + n, 0) / 3;
      if (avg > 80 && tier < 5) {
        tier += 1;
        windowScores = [];
      } else if (avg < 50 && tier > 1) {
        tier -= 1;
        windowScores = [];
      }
    }
  }

  return {
    tier: clampTier(tier),
    cefr: cefrForTier(tier),
    linGrowLevel: tierToLinGrowLevel(tier),
    recentScores: windowScores.slice(-3),
    completedCount: attempts.length,
  };
}

function getExplorationPool(primaryInterests, taxonomy) {
  const primarySet = new Set(primaryInterests);
  const adjacentOrdered = [];

  for (const pKey of primaryInterests) {
    const cat = taxonomy.find((t) => t.key === pKey);
    if (cat && Array.isArray(cat.adjacentKeys)) {
      for (const adj of cat.adjacentKeys) {
        if (!primarySet.has(adj) && !adjacentOrdered.includes(adj)) {
          adjacentOrdered.push(adj);
        }
      }
    }
  }

  for (const t of taxonomy) {
    if (!primarySet.has(t.key) && !adjacentOrdered.includes(t.key)) {
      adjacentOrdered.push(t.key);
    }
  }

  return adjacentOrdered;
}

function tierDistanceOrder(targetTier) {
  const distances = [targetTier];
  for (let delta = 1; delta <= 4; delta += 1) {
    if (targetTier - delta >= 1) distances.push(targetTier - delta);
    if (targetTier + delta <= 5) distances.push(targetTier + delta);
  }
  return distances;
}

/**
 * Picks up to `count` passages prioritizing `interestOrder` and `tierOrder`,
 * rotating evenly across `interestOrder` so one interest doesn't dominate.
 */
function pickRotatedPassages(candidates, interestOrder, targetTier, count, alreadyChosenIds) {
  if (count <= 0 || candidates.length === 0) return [];
  const chosen = [];
  const tierOrder = tierDistanceOrder(targetTier);

  // Build lookup per interest & tier
  const interestCycle = interestOrder.length > 0 ? interestOrder : [];
  let cursor = 0;
  let safetyCounter = 0;

  while (chosen.length < count && safetyCounter < candidates.length * 4 + 20) {
    safetyCounter += 1;
    const focusInterest = interestCycle.length > 0 ? interestCycle[cursor % interestCycle.length] : null;
    cursor += 1;

    let match = null;
    for (const t of tierOrder) {
      match = candidates.find((p) => {
        const pid = String(p._id);
        if (alreadyChosenIds.has(pid)) return false;
        if (p.tier !== t) return false;
        if (focusInterest && (!Array.isArray(p.interestKeys) || !p.interestKeys.includes(focusInterest))) {
          return false;
        }
        return true;
      });
      if (match) break;
    }

    if (match) {
      alreadyChosenIds.add(String(match._id));
      chosen.push(match);
    } else if (cursor >= interestCycle.length * 2) {
      // Fall back to any remaining candidate in this interest set
      const anyLeft = candidates.find((p) => {
        const pid = String(p._id);
        if (alreadyChosenIds.has(pid)) return false;
        return interestCycle.length === 0 || (p.interestKeys || []).some((k) => interestCycle.includes(k));
      });
      if (!anyLeft) break;
      alreadyChosenIds.add(String(anyLeft._id));
      chosen.push(anyLeft);
    }
  }

  return chosen;
}

/**
 * Builds personalized reading feed (~70% user's interests, ~30% adjacent/exploration),
 * excluding already completed passages and adapting level automatically.
 */
async function getStudentReadingFeed({
  user,
  limit = 10,
  filterInterest = '',
  mode = 'default',
  lastInterestKey = '',
  tierOverride = null,
  taxonomy: preloadedTaxonomy = null,
  triggerGeneration = process.env.NODE_ENV !== 'test',
}) {
  const safeLimit = Math.min(24, Math.max(1, Number(limit) || 10));
  const taxonomy = Array.isArray(preloadedTaxonomy) ? preloadedTaxonomy : await getActiveTaxonomy();
  const validInterestSet = new Set(taxonomy.map((t) => t.key));

  // Fetch completed attempts ONCE for both adaptive tier computation & read exclusion/rotation
  const completedAttempts = await ReadingAttempt.find({
    userId: user._id,
    status: 'completed',
  })
    .sort({ finishedAt: 1, createdAt: 1 })
    .select('passageId interestKeys score')
    .lean();

  const adaptation = await computeAdaptiveTier(user, completedAttempts);
  let targetTier = adaptation.tier;
  if (tierOverride !== null && tierOverride !== undefined && tierOverride !== '') {
    targetTier = clampTier(tierOverride);
  } else if (mode === 'harder') {
    targetTier = clampTier(adaptation.tier + 1);
  } else if (mode === 'easier') {
    targetTier = clampTier(adaptation.tier - 1);
  }

  const readIds = completedAttempts.map((a) => a.passageId).filter(Boolean);
  const interestReadCount = new Map();
  completedAttempts.forEach((a) => {
    (a.interestKeys || []).forEach((k) => {
      interestReadCount.set(k, (interestReadCount.get(k) || 0) + 1);
    });
  });

  let primaryInterests = Array.isArray(user.interests)
    ? user.interests.filter((k) => validInterestSet.has(k))
    : [];
  if (primaryInterests.length === 0) {
    primaryInterests = DEFAULT_SKIP_INTERESTS.filter((k) => validInterestSet.has(k));
  }

  // Rotate interests: least read first, unless mode === 'more_like_this' with lastInterestKey
  let rotatedPrimary = [...primaryInterests].sort(
    (a, b) => (interestReadCount.get(a) || 0) - (interestReadCount.get(b) || 0)
  );
  if (mode === 'more_like_this' && lastInterestKey && validInterestSet.has(lastInterestKey)) {
    rotatedPrimary = [lastInterestKey, ...rotatedPrimary.filter((k) => k !== lastInterestKey)];
  }

  const explorationInterests = getExplorationPool(primaryInterests, taxonomy);

  // If teacher/student filters to a specific interest explicitly
  const cleanFilterInterest = filterInterest && validInterestSet.has(filterInterest) ? filterInterest : '';

  const baseFilter = {
    status: 'approved',
    _id: { $nin: readIds },
  };
  if (cleanFilterInterest) {
    baseFilter.interestKeys = cleanFilterInterest;
  }

  // Phase 1: Lightweight metadata scan for selection & rotation (avoids loading all bodies/glossaries/MCQs)
  const unreadCandidates = await ReadingPassage.find(baseFilter)
    .select('_id interestKeys tier qualityStats.timesRead createdAt')
    .sort({ tier: 1, 'qualityStats.timesRead': 1, createdAt: -1 })
    .lean();

  const chosenIds = new Set();
  const pickedMeta = [];

  if (cleanFilterInterest) {
    const picked = pickRotatedPassages(unreadCandidates, [cleanFilterInterest], targetTier, safeLimit, chosenIds);
    picked.forEach((p) => pickedMeta.push({ id: String(p._id), feedReason: 'filtered' }));
  } else if (mode === 'different_topic') {
    const exploredPool = lastInterestKey
      ? explorationInterests.filter((k) => k !== lastInterestKey)
      : explorationInterests;
    const exploreTarget = Math.max(1, Math.ceil(safeLimit * 0.7));
    const interestTarget = safeLimit - exploreTarget;

    const expPicked = pickRotatedPassages(unreadCandidates, exploredPool, targetTier, exploreTarget, chosenIds);
    expPicked.forEach((p) => pickedMeta.push({ id: String(p._id), feedReason: 'exploration' }));

    const otherPrimary = lastInterestKey
      ? rotatedPrimary.filter((k) => k !== lastInterestKey)
      : rotatedPrimary;
    const priPicked = pickRotatedPassages(unreadCandidates, otherPrimary, targetTier, interestTarget, chosenIds);
    priPicked.forEach((p) => pickedMeta.push({ id: String(p._id), feedReason: 'your_interest' }));
  } else {
    // Standard 70% primary interests / 30% adjacent exploration mix
    const primaryQuota = safeLimit <= 1 ? 1 : Math.round(safeLimit * 0.7);
    const exploreQuota = safeLimit - primaryQuota;

    const primaryCandidates = unreadCandidates.filter((p) =>
      (p.interestKeys || []).some((k) => primaryInterests.includes(k))
    );
    const exploreCandidates = unreadCandidates.filter((p) =>
      !(p.interestKeys || []).some((k) => primaryInterests.includes(k))
    );

    const priPicked = pickRotatedPassages(primaryCandidates, rotatedPrimary, targetTier, primaryQuota, chosenIds);
    const expPicked = pickRotatedPassages(exploreCandidates, explorationInterests, targetTier, exploreQuota, chosenIds);

    // Interleave nicely: e.g. ~2 primary, 1 exploration so 70/30 appears right at the top too
    let pi = 0;
    let ei = 0;
    while (pi < priPicked.length || ei < expPicked.length) {
      if (pi < priPicked.length) {
        pickedMeta.push({ id: String(priPicked[pi]._id), feedReason: 'your_interest' });
        pi += 1;
      }
      if (pi < priPicked.length) {
        pickedMeta.push({ id: String(priPicked[pi]._id), feedReason: 'your_interest' });
        pi += 1;
      }
      if (ei < expPicked.length) {
        pickedMeta.push({ id: String(expPicked[ei]._id), feedReason: 'exploration' });
        ei += 1;
      }
    }

    // Backfill if one bucket ran short so student still gets full feed up to safeLimit
    if (pickedMeta.length < safeLimit) {
      for (const p of unreadCandidates) {
        if (pickedMeta.length >= safeLimit) break;
        const pid = String(p._id);
        if (!chosenIds.has(pid)) {
          chosenIds.add(pid);
          const isPrimary = (p.interestKeys || []).some((k) => primaryInterests.includes(k));
          pickedMeta.push({
            id: pid,
            feedReason: isPrimary ? 'your_interest' : 'exploration',
          });
        }
      }
    }
  }

  // Phase 2: Hydrate ONLY the selected feed items, omitting flags/answers/explanations/glossary at DB level
  const pickedIds = pickedMeta.map((m) => m.id);
  const fullDocs = pickedIds.length > 0
    ? await ReadingPassage.find({ _id: { $in: pickedIds } })
        .select('-flags -glossary -questions.correctIndex -questions.explanation -questions.prompt -questions.options')
        .lean()
    : [];
  const docById = new Map(fullDocs.map((d) => [String(d._id), d]));
  const taggedItems = pickedMeta
    .map((m) => {
      const doc = docById.get(m.id);
      return doc ? { ...serializePassageSummaryForFeed(doc), feedReason: m.feedReason } : null;
    })
    .filter(Boolean);

  // Trigger non-blocking background AI generation ONLY when in-memory count shows < 2 unread in bucket
  if (triggerGeneration && rotatedPrimary.length > 0 && process.env.READING_BG_GENERATION !== 'false') {
    const topInterest = cleanFilterInterest || rotatedPrimary[0];
    const bucketUnreadCount = unreadCandidates.reduce(
      (acc, p) => (p.tier === targetTier && (p.interestKeys || []).includes(topInterest) ? acc + 1 : acc),
      0
    );
    if (bucketUnreadCount < 2) {
      ensurePassagesWithLock({
        interestKey: topInterest,
        tier: targetTier,
        minUnread: 2,
        readPassageIds: readIds,
        userId: user._id,
      }).catch(() => {});
    }
  }

  return {
    currentTier: targetTier,
    adaptiveTier: adaptation.tier,
    cefr: cefrForTier(targetTier),
    linGrowLevel: tierToLinGrowLevel(targetTier),
    recentScores: adaptation.recentScores,
    completedCount: adaptation.completedCount,
    userInterests: primaryInterests,
    explorationInterests: explorationInterests.slice(0, 5),
    totalUnreadRemaining: unreadCandidates.length,
    items: taggedItems,
  };
}

module.exports = {
  computeAdaptiveTier,
  getExplorationPool,
  getStudentReadingFeed,
};
