'use strict';

const Video = require('../../models/discover/Video');
const VideoPermission = require('../../models/discover/VideoPermission');
const VideoInteraction = require('../../models/discover/VideoInteraction');
const UserInterest = require('../../models/discover/UserInterest');
const FeedSession = require('../../models/discover/FeedSession');
const { getDiscoverConfig } = require('./discoverConfig');
const { effectiveShortFormStatus } = require('./videoValidationService');
const { isVerifiedShortFormStatus } = require('./youtubeVerificationService');

const LEVEL_TO_CEFR = {
  Beginner: ['A1', 'A2', 'B1'],
  Intermediate: ['B1', 'B2'],
  Advanced: ['B2', 'C1', 'C2'],
  A1: ['A1', 'A2'],
  A2: ['A1', 'A2', 'B1'],
  B1: ['A2', 'B1', 'B2'],
  B2: ['B1', 'B2', 'C1'],
  C1: ['B2', 'C1', 'C2'],
  C2: ['C1', 'C2'],
};

function clamp01(val) {
  return Math.max(0, Math.min(1, Number(val) || 0));
}

/**
 * Deterministic scoring formula (all components normalized 0..1):
 * score = 0.40 * interestMatch + 0.20 * learningGoalMatch + 0.15 * freshness + 0.15 * quality + 0.10 * difficultySuitability
 */
function scoreVideoCandidate(video, prefs) {
  const userInterests = new Set((prefs?.interests || []).map((s) => s.toLowerCase()));
  const userGoals = new Set((prefs?.learningGoals || []).map((g) => g.toLowerCase()));
  const targetCefr = LEVEL_TO_CEFR[prefs?.englishLevel || 'B1'] || ['B1'];

  // 1. interestMatch (0..1)
  let interestMatch = 0;
  if (userInterests.size === 0) {
    interestMatch = 0.5; // Cold-start neutral
  } else {
    const vidCats = [video.mainCategory, ...(video.subcategories || []), ...(video.tags || [])].map((s) =>
      String(s || '').toLowerCase()
    );
    const hits = vidCats.filter((c) => userInterests.has(c)).length;
    interestMatch = hits > 0 ? Math.min(1, 0.7 + hits * 0.15) : 0.1;
  }

  // 2. learningGoalMatch (0..1)
  let learningGoalMatch = 0.4;
  if (userGoals.size > 0 && Array.isArray(video.learningGoals) && video.learningGoals.length > 0) {
    const goalHits = video.learningGoals.filter((g) => userGoals.has(String(g).toLowerCase())).length;
    learningGoalMatch = goalHits > 0 ? Math.min(1, 0.65 + goalHits * 0.2) : 0.25;
  } else if (video.isEnglishLearning) {
    learningGoalMatch = 0.75;
  }

  // 3. freshness (0..1, decays gently over 90 days)
  const ageDays = Math.max(0, (Date.now() - new Date(video.publishedAt || video.createdAt || Date.now()).getTime()) / 86400000);
  const freshness = clamp01(1 - ageDays / 90);

  // 4. quality (0..1)
  const quality = clamp01(video.qualityScore ?? 0.75);

  // 5. difficultySuitability (0..1)
  const difficultySuitability = targetCefr.includes(video.englishLevel || 'B1') ? 1.0 : 0.45;

  const score =
    0.4 * interestMatch +
    0.2 * learningGoalMatch +
    0.15 * freshness +
    0.15 * quality +
    0.1 * difficultySuitability;

  return {
    score: Number(score.toFixed(4)),
    breakdown: { interestMatch, learningGoalMatch, freshness, quality, difficultySuitability },
  };
}

/** Deterministic proportional interleave (Bresenham-style) of the two pools. */
function interleavePools(interestItems, englishItems) {
  const out = [];
  let i = 0;
  let e = 0;
  const total = interestItems.length + englishItems.length;
  for (let pos = 0; pos < total; pos++) {
    const englishDue = Math.floor(((pos + 1) * englishItems.length) / Math.max(1, total));
    if (e < englishDue && e < englishItems.length) out.push(englishItems[e++]);
    else if (i < interestItems.length) out.push(interestItems[i++]);
    else if (e < englishItems.length) out.push(englishItems[e++]);
  }
  return out;
}

/**
 * Returns a paginated, deduplicated feed with EXACT configurable allocation
 * (default 60% INTEREST / 40% ENGLISH) accounted cumulatively in the
 * FeedSession, so 5=3+2, 10=6+4, 20=12+8 and pagination keeps the ratio.
 * When a pool is depleted the batch is returned short with
 * `incompleteBatch`/`depletedCategory` — never silently filled from the
 * other pool and never duplicated. Only APPROVED, permission-verified,
 * strict-short-form-eligible videos are considered.
 */
async function getPersonalizedFeed({ user, limit = 10, cursor = null, topicFilter = null }) {
  const cfg = getDiscoverConfig();
  const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 50);
  const prefs = await UserInterest.findOne({ user: user._id }).lean();
  const preferredLang = (prefs?.preferredLanguage || 'en').toLowerCase();

  // Gather user exclusions: not_interested and recently served in session
  const [interactions, session] = await Promise.all([
    VideoInteraction.find({ user: user._id }).select('video notInterested liked saved lastInteractedAt').lean(),
    cursor ? FeedSession.findOne({ _id: cursor, user: user._id }) : null,
  ]);

  const notInterestedIds = new Set(interactions.filter((i) => i.notInterested).map((i) => String(i.video)));
  const recentCutoff = Date.now() - 24 * 60 * 60 * 1000;
  const recentlyWatchedIds = new Set(
    interactions
      .filter((i) => i.lastInteractedAt && new Date(i.lastInteractedAt).getTime() > recentCutoff)
      .map((i) => String(i.video))
  );
  const interactionMap = new Map(interactions.map((i) => [String(i.video), i]));

  // Explicit positive feedback (liked/saved) creates a light category affinity
  // boost. It never changes the 60:40 pool quotas or allocation counts.
  const affinityVideoIds = interactions.filter((i) => i.liked || i.saved).map((i) => i.video);
  let affinityCategories = new Set();
  if (affinityVideoIds.length > 0) {
    const affinityVideos = await Video.find({ _id: { $in: affinityVideoIds } }).select('mainCategory').lean();
    affinityCategories = new Set(
      affinityVideos.map((v) => String(v.mainCategory || '').toLowerCase()).filter(Boolean)
    );
  }

  const excludedIds = new Set([...notInterestedIds]);
  if (session?.servedVideoIds) {
    for (const sid of session.servedVideoIds) excludedIds.add(String(sid));
  }

  const now = new Date();
  const baseQuery = {
    status: 'APPROVED',
    // Approved-but-held-for-publication videos (channel auto-publish off) are
    // not student-visible until an administrator publishes them.
    pipelineStatus: { $nin: ['ELIGIBLE'] },
    language: preferredLang,
    $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
  };
  if (topicFilter) {
    const cleanTopic = String(topicFilter).toLowerCase().trim();
    baseQuery.$and = [
      { $or: [{ mainCategory: cleanTopic }, { subcategories: cleanTopic }, { tags: cleanTopic }] },
    ];
  }

  // Bounded query (never unbounded)
  const candidates = await Video.find(baseQuery).sort({ publishedAt: -1 }).limit(cfg.feedCandidateLimit || 600).lean();
  if (!candidates.length) {
    return { items: [], nextCursor: null, hasMore: false, totalEligible: 0 };
  }

  // Verify permissions in batch
  const candidateIds = candidates.map((v) => v._id);
  const permissions = await VideoPermission.find({
    video: { $in: candidateIds },
    permissionVerified: true,
    embedAllowed: true,
    shortFormVerified: true,
    $or: [{ licenseExpiresAt: null }, { licenseExpiresAt: { $gt: now } }],
  }).lean();
  const permByVideo = new Map(permissions.map((p) => [String(p.video), p]));

  const eligible = candidates.filter((v) => {
    const idStr = String(v._id);
    const perm = permByVideo.get(idStr);
    if (!perm) return false;
    if (excludedIds.has(idStr)) return false;
    // Strict verified-Shorts gate: unverified candidates never enter the
    // strict feed and are never silently substituted for a verified Short.
    const effStatus = effectiveShortFormStatus(v, perm);
    if (cfg.strictVerifiedShortsOnly) {
      if (cfg.allowUnverifiedShortForm) {
        if (effStatus === 'UNKNOWN_DURATION') return false;
      } else if (!isVerifiedShortFormStatus(effStatus)) {
        return false;
      }
    }
    const dur = Number(v.durationSeconds || 0);
    if (!dur || dur > cfg.maxDurationSeconds) return false;
    return true;
  });

  // Score and demote recently watched (so fresh unseen videos appear first, but cold-start/small catalogs still work)
  const scored = eligible.map((v) => {
    const { score, breakdown } = scoreVideoCandidate(v, prefs);
    const recencyPenalty = recentlyWatchedIds.has(String(v._id)) ? 0.35 : 0;
    const affinityBoost = affinityCategories.has(String(v.mainCategory || '').toLowerCase()) ? 0.05 : 0;
    return {
      video: v,
      score: Number(Math.min(1, Math.max(0, score - recencyPenalty + affinityBoost)).toFixed(4)),
      breakdown,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  // --- Exact 60:40 allocation (Phase 10 §6) ---
  // Primary category per video: ENGLISH pools are independent of interests;
  // INTEREST pool requires a selected-interest match (cold-start with no
  // interests falls back to all non-English eligible content).
  const userInterestSet = new Set((prefs?.interests || []).map((s) => String(s).toLowerCase()));
  const matchesInterests = (v) =>
    [v.mainCategory, ...(v.subcategories || []), ...(v.tags || [])]
      .map((s) => String(s || '').toLowerCase())
      .some((c) => userInterestSet.has(c));

  const englishPool = scored.filter((s) => s.video.isEnglishLearning);
  const interestPool = scored.filter(
    (s) => !s.video.isEnglishLearning && (userInterestSet.size === 0 || matchesInterests(s.video))
  );

  // Cumulative targets keep the ratio exact across pages of one session:
  // fresh 5 -> 3+2, 10 -> 6+4, 20 -> 12+8; page 2 continues from served counts.
  const servedInterestBefore = Number(session?.servedInterestCount || 0);
  const servedEnglishBefore = Number(session?.servedEnglishCount || 0);
  const totalBefore = servedInterestBefore + servedEnglishBefore;
  const cumulativeInterestTarget = Math.round((totalBefore + safeLimit) * cfg.interestRatio);
  const interestQuota = Math.max(0, cumulativeInterestTarget - servedInterestBefore);
  const englishQuota = Math.max(0, safeLimit - interestQuota);

  const selectedIds = new Set();
  const categoryCounts = new Map();
  const creatorCounts = new Map();
  function pickFrom(bucket, maxPick) {
    const picked = [];
    let remaining = maxPick;
    // Pass 1: diversity caps (max 3 per main category, max 2 per creator).
    // Pass 2: if the pool is narrow, fill the remaining quota from the SAME
    // pool — exact allocation quotas are never traded across pools.
    for (let pass = 0; pass < 2 && remaining > 0; pass++) {
      for (const entry of bucket) {
        if (remaining <= 0) break;
        const idStr = String(entry.video._id);
        if (selectedIds.has(idStr)) continue;
        const cat = entry.video.mainCategory;
        const catCount = categoryCounts.get(cat) || 0;
        const creator = String(entry.video.creatorName || '').toLowerCase();
        const creatorCount = creator ? creatorCounts.get(creator) || 0 : 0;
        if (pass === 0 && catCount >= 3 && bucket.length > maxPick) continue;
        if (pass === 0 && creator && creatorCount >= 2 && bucket.length > maxPick) continue;
        picked.push(entry);
        selectedIds.add(idStr);
        categoryCounts.set(cat, catCount + 1);
        if (creator) creatorCounts.set(creator, creatorCount + 1);
        remaining -= 1;
      }
    }
    return picked;
  }

  let selectedInterest = pickFrom(interestPool, interestQuota);
  let selectedEnglish = pickFrom(englishPool, englishQuota);

  // Stranded-remainder fill: quotas are never traded while both pools have
  // candidates (existing strict rule). The sole exception is the deadlock
  // case where cumulative math gives the NON-empty pool a quota of 0 (e.g.
  // INTEREST exhausted -> englishQuota 0): serving that pool's remaining
  // candidates is required or pagination loops forever on empty pages. The
  // batch is still flagged incomplete/depleted below.
  if (englishQuota === 0 && selectedInterest.length < interestQuota && selectedInterest.length >= interestPool.length) {
    const extra = Math.min(
      interestQuota - selectedInterest.length,
      Math.max(0, englishPool.length - selectedEnglish.length)
    );
    if (extra > 0) selectedEnglish = selectedEnglish.concat(pickFrom(englishPool, extra));
  } else if (interestQuota === 0 && selectedEnglish.length < englishQuota && selectedEnglish.length >= englishPool.length) {
    const extra = Math.min(
      englishQuota - selectedEnglish.length,
      Math.max(0, interestPool.length - selectedInterest.length)
    );
    if (extra > 0) selectedInterest = selectedInterest.concat(pickFrom(interestPool, extra));
  }

  const selected = interleavePools(selectedInterest, selectedEnglish);

  const depletedCategories = [];
  if (selectedInterest.length < interestQuota) depletedCategories.push('INTEREST');
  if (selectedEnglish.length < englishQuota) depletedCategories.push('ENGLISH');
  const incompleteBatch = depletedCategories.length > 0;

  // Persist session: served IDs + cumulative per-category counts.
  let activeSession = session;
  const newlyServedIds = selected.map((s) => s.video._id);
  if (!activeSession) {
    activeSession = await FeedSession.create({
      user: user._id,
      servedVideoIds: newlyServedIds,
      servedInterestCount: selectedInterest.length,
      servedEnglishCount: selectedEnglish.length,
    });
  } else if (newlyServedIds.length > 0) {
    activeSession.servedVideoIds.push(...newlyServedIds);
    activeSession.servedInterestCount = servedInterestBefore + selectedInterest.length;
    activeSession.servedEnglishCount = servedEnglishBefore + selectedEnglish.length;
    await activeSession.save();
  }

  const remainingCount = Math.max(0, eligible.length - selected.length);

  // Depleted pool: trigger keyless background replenishment (fire-and-forget;
  // feed reads never classify or discover synchronously).
  if (incompleteBatch && cfg.autoDiscoveryEnabled) {
    Promise.resolve()
      .then(() => require('./ingestionPipeline').runChannelFeedPollingCycle({ forceChannelIds: null }))
      .catch(() => {});
  }

  const items = selected.map(({ video, score, breakdown }) => {
    const inter = interactionMap.get(String(video._id));
    const { approvedBy, createdBy, rejectionReason, reportCount, __v, ...safeVideo } = video;
    const allocationCategory = video.isEnglishLearning ? 'ENGLISH' : 'INTEREST';
    return {
      ...safeVideo,
      allocationCategory,
      recommendationScore: score,
      scoreBreakdown: breakdown,
      userState: {
        liked: Boolean(inter?.liked),
        saved: Boolean(inter?.saved),
        notInterested: Boolean(inter?.notInterested),
        completed: Boolean(inter?.completed),
      },
    };
  });

  return {
    items,
    nextCursor: remainingCount > 0 ? String(activeSession._id) : null,
    hasMore: remainingCount > 0,
    totalEligible: eligible.length,
    incompleteBatch,
    depletedCategory: depletedCategories.length === 1 ? depletedCategories[0] : depletedCategories.length > 1 ? 'BOTH' : null,
    depletedCategories,
    allocation: {
      interestRatio: cfg.interestRatio,
      englishRatio: cfg.englishRatio,
      interestCount: selectedInterest.length,
      englishCount: selectedEnglish.length,
      interestQuota,
      englishQuota,
      strictVerifiedShortsOnly: cfg.strictVerifiedShortsOnly,
    },
  };
}

module.exports = {
  scoreVideoCandidate,
  getPersonalizedFeed,
};
