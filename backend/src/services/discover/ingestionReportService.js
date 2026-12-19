'use strict';

const fs = require('fs');
const path = require('path');
const Video = require('../../models/discover/Video');
const VideoCandidate = require('../../models/discover/VideoCandidate');
const VideoPermission = require('../../models/discover/VideoPermission');
const ContentAuditLog = require('../../models/discover/ContentAuditLog');
const VideoSource = require('../../models/discover/VideoSource');
const { getDiscoverConfig } = require('./discoverConfig');
const { effectiveShortFormStatus } = require('./videoValidationService');
const { isVerifiedShortFormStatus } = require('./youtubeVerificationService');

function utcDayRange(dateInput) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const valid = !Number.isNaN(d.getTime());
  const base = valid ? d : new Date();
  const start = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), 0, 0, 0, 0));
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end, dateKey: start.toISOString().slice(0, 10), valid };
}

/** Mirrors isVideoEligibleForStudentFeed using already-loaded docs (no per-video queries). */
function isEligibleWithDocs(video, perm, cfg, now) {
  if (!video || video.status !== 'APPROVED') return false;
  if (video.expiresAt && new Date(video.expiresAt) <= now) return false;
  if (!perm || !perm.permissionVerified || !perm.embedAllowed || !perm.shortFormVerified) return false;
  if (perm.licenseExpiresAt && new Date(perm.licenseExpiresAt) <= now) return false;
  if (cfg.strictVerifiedShortsOnly) {
    if (cfg.allowUnverifiedShortForm) {
      if (effectiveShortFormStatus(video, perm) === 'UNKNOWN_DURATION') return false;
    } else if (!isVerifiedShortFormStatus(effectiveShortFormStatus(video, perm))) {
      return false;
    }
  }
  const dur = Number(video.durationSeconds || 0);
  if (!dur || dur > cfg.maxDurationSeconds) return false;
  return true;
}

function providerMapFromAgg(rows, key = 'count') {
  const map = {};
  for (const row of rows || []) {
    const source = row._id || 'unknown';
    map[source] = Number(row[key] || 0);
  }
  return map;
}

/**
 * Honest daily ingestion report. Counts are derived directly from persisted
 * VideoCandidate / Video / VideoPermission / ContentAuditLog documents for the
 * requested UTC day. It never fabricates records to reach the target.
 */
async function getDailyIngestionReport({ date = new Date() } = {}) {
  const cfg = getDiscoverConfig();
  const target = cfg.dailyDiscoveryTarget;
  const { start, end, dateKey, valid } = utcDayRange(date);
  const now = new Date();
  const range = { $gte: start, $lt: end };

  const [
    candidateCount,
    uniquePairs,
    candidatesByProviderAgg,
    videos,
    videosByProviderAgg,
    recentRuns,
    ytSource,
  ] = await Promise.all([
    VideoCandidate.countDocuments({ discoveredAt: range }),
    VideoCandidate.aggregate([
      { $match: { discoveredAt: range } },
      { $group: { _id: { sourceType: '$sourceType', externalId: '$externalId' } } },
      { $count: 'n' },
    ]),
    VideoCandidate.aggregate([
      { $match: { discoveredAt: range } },
      { $group: { _id: '$sourceType', count: { $sum: 1 } } },
    ]),
    Video.find({ createdAt: range }).limit(5000).lean(),
    Video.aggregate([
      { $match: { createdAt: range } },
      { $group: { _id: '$sourceType', count: { $sum: 1 } } },
    ]),
    ContentAuditLog.find({
      action: { $in: ['INGESTION_RUN', 'CHANNEL_POLLED', 'VERIFICATION_SWEEP'] },
      createdAt: range,
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    VideoSource.findOne({ sourceType: 'youtube' }).lean(),
  ]);

  const uniqueCandidates = uniquePairs.length ? Number(uniquePairs[0].n || 0) : 0;
  const permissionDocs = videos.length
    ? await VideoPermission.find({ video: { $in: videos.map((v) => v._id) } }).lean()
    : [];
  const permMap = new Map(permissionDocs.map((p) => [String(p.video), p]));

  const providerBreakdown = {};
  const ensureProvider = (source) => {
    const key = source || 'unknown';
    if (!providerBreakdown[key]) {
      providerBreakdown[key] = { sourceType: key, candidates: 0, videos: 0, verified: 0, eligible: 0 };
    }
    return providerBreakdown[key];
  };
  const candidateByProvider = providerMapFromAgg(candidatesByProviderAgg);
  const videoByProvider = providerMapFromAgg(videosByProviderAgg);
  for (const [source, count] of Object.entries(candidateByProvider)) {
    ensureProvider(source).candidates = count;
  }
  for (const [source, count] of Object.entries(videoByProvider)) {
    ensureProvider(source).videos = count;
  }

  let verifiedVideos = 0;
  let eligibleVideos = 0;
  let approvedVideos = 0;
  let quarantinedVideos = 0;
  let rejectedVideos = 0;
  let metadataVerifiedVideos = 0;
  let awaitingReviewVideos = 0;
  let playableVideos = 0;

  const frontendDir = path.join(__dirname, '..', '..', '..', '..', 'frontend');
  const isPlayableRef = (v) => {
    const ref = String(v.playbackRef || '');
    if (v.playbackType === 'youtube_iframe') return /^[A-Za-z0-9_-]{11}$/.test(String(v.externalId || ''));
    if (v.playbackType === 'html5_video') {
      if (/^https:\/\//i.test(ref)) return true;
      if (ref.startsWith('/') && !ref.startsWith('//')) return fs.existsSync(path.join(frontendDir, ref));
      return false;
    }
    return false;
  };

  for (const v of videos) {
    const perm = permMap.get(String(v._id));
    const provider = ensureProvider(v.sourceType);
    const verified = Boolean(perm && perm.permissionVerified && perm.shortFormVerified);
    if (verified) {
      verifiedVideos += 1;
      provider.verified += 1;
    }
    if (Number(v.durationSeconds || 0) > 0 && perm) metadataVerifiedVideos += 1;
    if (v.status === 'NEEDS_REVIEW') awaitingReviewVideos += 1;
    if (v.status === 'APPROVED') approvedVideos += 1;
    if (isEligibleWithDocs(v, perm, cfg, now)) {
      eligibleVideos += 1;
      provider.eligible += 1;
      if (isPlayableRef(v)) playableVideos += 1;
    }
    const quarantined = v.pipelineStatus === 'QUARANTINED' || (v.pipelineStatus == null && v.status === 'NEEDS_REVIEW');
    const rejected = v.pipelineStatus === 'REJECTED' || v.status === 'REJECTED';
    if (quarantined) quarantinedVideos += 1;
    if (rejected) rejectedVideos += 1;
  }

  const limitations = [];
  if (!cfg.youtubeDataApiEnabled) {
    limitations.push(
      'YouTube Data API verification is disabled (DISCOVER_YOUTUBE_DATA_API_ENABLED=false / YOUTUBE_API_KEY absent). RSS-discovered YouTube entries cannot prove duration or embedding permission and remain quarantined.'
    );
  }
  const configuredChannels = await require('../../models/discover/TrustedChannel').countDocuments({ isActive: true });
  if (configuredChannels === 0) {
    limitations.push('No active trusted YouTube channels are registered; RSS discovery cannot run until an administrator registers channels.');
  }
  if (uniqueCandidates < target) {
    limitations.push(
      `Daily discovery target not met: ${uniqueCandidates}/${target} unique candidates discovered for ${dateKey}. Reaching the target requires enabled provider access/quotas (YouTube Data API key and/or additional trusted channels or licensed providers).`
    );
  }

  return {
    date: dateKey,
    validDate: valid,
    target,
    dailyDiscoveryTarget: target,
    candidatesDiscovered: candidateCount,
    uniqueCandidates,
    duplicateCandidates: Math.max(0, candidateCount - uniqueCandidates),
    metadataVerifiedVideos,
    awaitingReviewVideos,
    playableVideos,
    verifiedVideos,
    eligibleVideos,
    quarantinedVideos,
    rejectedVideos,
    publishedVideos: eligibleVideos,
    approvedVideos,
    providerBreakdown: Object.values(providerBreakdown),
    targetMet: uniqueCandidates >= target,
    shortfall: Math.max(0, target - uniqueCandidates),
    activeTrustedChannels: configuredChannels,
    quota: (() => {
      const budget = Number(cfg.youtubeDailyQuotaBudget || 0);
      const resetPassed = !ytSource?.quotaResetAt || new Date(ytSource.quotaResetAt) <= now;
      const usedToday = resetPassed ? 0 : Number(ytSource?.quotaUsedToday || 0);
      const remaining = budget > 0 ? Math.max(0, budget - usedToday) : null;
      return {
        budget: budget > 0 ? budget : null,
        usedToday,
        remaining,
        exhausted: budget > 0 && remaining <= 0,
        dailyQuotaLimit: ytSource?.dailyQuotaLimit || null,
        nextScheduledRun: ytSource?.nextScheduledRun || null,
        lastRunAt: ytSource?.lastRunAt || null,
        lastStatus: ytSource?.lastStatus || null,
      };
    })(),
    youtubeDataApiEnabled: cfg.youtubeDataApiEnabled,
    youtubeRssEnabled: cfg.youtubeRssEnabled,
    autoPublishEnabled: cfg.autoPublishEnabled,
    strictVerifiedShortsOnly: cfg.strictVerifiedShortsOnly,
    limitations,
    recentRuns: recentRuns.map((r) => ({
      action: r.action,
      createdAt: r.createdAt,
      details: r.details || {},
    })),
    generatedAt: new Date().toISOString(),
  };
}

module.exports = { getDailyIngestionReport, utcDayRange, isEligibleWithDocs };
