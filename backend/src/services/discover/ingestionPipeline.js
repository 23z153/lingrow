'use strict';

const mongoose = require('mongoose');
const Interest = require('../../models/discover/Interest');
const VideoSource = require('../../models/discover/VideoSource');
const VideoCandidate = require('../../models/discover/VideoCandidate');
const Video = require('../../models/discover/Video');
const VideoPermission = require('../../models/discover/VideoPermission');
const ContentAuditLog = require('../../models/discover/ContentAuditLog');
const { getProvider } = require('./providers/ProviderRegistry');
const YouTubeRssProvider = require('./providers/YouTubeRssProvider');
const TrustedChannel = require('../../models/discover/TrustedChannel');
const { classifyVideo } = require('./videoClassificationService');
const { validateVideoForPublish } = require('./videoValidationService');
const { ensureDiscoverCatalogSeeded } = require('./interestCatalogSeed');
const { getDiscoverConfig } = require('./discoverConfig');
const VideoClassification = require('../../models/discover/VideoClassification');
const { verifyYouTubeVideo, classifyYouTubeEvidence, isVerifiedShortFormStatus } = require('./youtubeVerificationService');

const jobLockSchema = new mongoose.Schema({
  jobName: { type: String, required: true, unique: true },
  lockedUntil: { type: Date, required: true },
  ownerId: { type: String, default: () => String(process.pid) },
});
const DiscoverJobLock =
  mongoose.models.DiscoverJobLock || mongoose.model('DiscoverJobLock', jobLockSchema);

let lockIndexReady = false;

async function acquireDistributedLock(jobName, ttlMs = 10 * 60 * 1000, ownerId = String(process.pid)) {
  if (!lockIndexReady) {
    await DiscoverJobLock.init();
    lockIndexReady = true;
  }
  const now = new Date();
  const until = new Date(now.getTime() + ttlMs);
  try {
    const doc = await DiscoverJobLock.findOneAndUpdate(
      { jobName, $or: [{ lockedUntil: { $lte: now } }, { lockedUntil: { $exists: false } }] },
      { $set: { lockedUntil: until, ownerId } },
      { upsert: true, returnDocument: 'after' }
    );
    return Boolean(doc && doc.ownerId === ownerId);
  } catch (err) {
    if (err.code === 11000) return false; // Held by another instance
    return false;
  }
}

async function releaseDistributedLock(jobName, ownerId = String(process.pid)) {
  await DiscoverJobLock.updateOne(
    { jobName, ownerId },
    { $set: { lockedUntil: new Date(0) } }
  ).catch(() => {});
}

const DEFAULT_DISCOVERY_MS = Number(process.env.DISCOVER_DISCOVERY_INTERVAL_MS) || 4 * 60 * 60 * 1000;
const DEFAULT_AVAILABILITY_MS = Number(process.env.DISCOVER_AVAILABILITY_INTERVAL_MS) || 12 * 60 * 60 * 1000;

const jobState = {
  discoveryRunning: false,
  availabilityRunning: false,
  channelPollingRunning: false,
  trustedRunning: false,
  verificationRunning: false,
  lastDiscoveryAt: null,
  lastAvailabilityAt: null,
  lastChannelPollAt: null,
  lastSummary: null,
  lastChannelSummary: null,
  lastTrustedSummary: null,
  timers: [],
};

const PIPELINE_STATUS_BY_VALIDATION = {
  APPROVED: 'PUBLISHED',
  NEEDS_REVIEW: 'QUARANTINED',
  REJECTED: 'REJECTED',
  UNAVAILABLE: 'UNAVAILABLE',
  EXPIRED: 'EXPIRED',
};

/** Honest short-form status for a freshly discovered candidate (Phase 10/10B). */
function shortFormStatusForCandidate(cand, sfCheck, trustedChannelIds = new Set()) {
  const cfg = getDiscoverConfig();
  const dur = Number(cand.durationSeconds || 0);
  if (!dur) return 'UNKNOWN_DURATION';
  if (dur > cfg.maxDurationSeconds) return 'NOT_SHORT_FORM';
  if (cand.sourceType === 'youtube') {
    // Phase 10B evidence classification from Data-API metadata.
    const meta = {
      durationSeconds: dur,
      embeddable: cand.embeddable,
      privacyStatus: cand.privacyStatus || 'public',
      channelId: cand.channelId || '',
      embedWidth: cand.embedWidth || null,
      embedHeight: cand.embedHeight || null,
      isVertical: cand.isVertical === true,
    };
    if (cand.embedWidth == null && cand.shortFormEvidence?.embedWidth != null) meta.embedWidth = cand.shortFormEvidence.embedWidth;
    if (cand.embedHeight == null && cand.shortFormEvidence?.embedHeight != null) meta.embedHeight = cand.shortFormEvidence.embedHeight;
    return classifyYouTubeEvidence(meta, { trustedChannelIds, cfg }).status;
  }
  if (!sfCheck?.eligible) return 'SHORT_FORM_CANDIDATE';
  // Owned/licensed vertical assets we control can be verified outright.
  return 'VERIFIED_SHORT';
}

/**
 * Per-channel automation policy gate. Validation must already have passed for
 * APPROVED; this decides publication based on the channel's explicit flags.
 * channel=null preserves the legacy global auto-publish behavior (topic
 * discovery from unregistered channels). Manual mode (default) holds every
 * validation-approved video for administrator review.
 */
function applyAutomationGates({ recommendedStatus, channel, globalAutoPublish }) {
  if (recommendedStatus !== 'APPROVED') {
    return {
      status: recommendedStatus,
      pipelineStatus: PIPELINE_STATUS_BY_VALIDATION[recommendedStatus] || 'QUARANTINED',
      decision: `validation_${String(recommendedStatus).toLowerCase()}`,
    };
  }
  if (!channel) {
    return globalAutoPublish
      ? { status: 'APPROVED', pipelineStatus: 'PUBLISHED', decision: 'auto_approved_published' }
      : { status: 'APPROVED', pipelineStatus: 'ELIGIBLE', decision: 'approved_held_for_publication' };
  }
  if (channel.autoApproveEnabled !== true) {
    return { status: 'NEEDS_REVIEW', pipelineStatus: 'QUARANTINED', decision: 'manual_approval_required' };
  }
  if (channel.autoPublishEnabled !== true) {
    return { status: 'APPROVED', pipelineStatus: 'ELIGIBLE', decision: 'approved_held_for_publication' };
  }
  return { status: 'APPROVED', pipelineStatus: 'PUBLISHED', decision: 'auto_approved_published' };
}

function stampAutomationApproval(video, channel, decision) {
  if (video.status !== 'APPROVED') return;
  const now = new Date();
  if (!video.approvedAt) video.approvedAt = now;
  video.autoApprovedAt = now;
  video.autoApprovalReason = `trusted_channel:${channel ? channel.channelId : 'global'};${decision}`.slice(0, 300);
}

function bumpChannelCounters(channel, gate) {
  if (!channel) return;
  channel.totalAutoApproved = Number(channel.totalAutoApproved || 0);
  channel.totalPublished = Number(channel.totalPublished || 0);
  channel.totalReview = Number(channel.totalReview || 0);
  channel.totalRejected = Number(channel.totalRejected || 0);
  if (gate.decision === 'auto_approved_published') {
    channel.totalAutoApproved += 1;
    channel.totalPublished += 1;
  } else if (gate.decision === 'approved_held_for_publication') {
    channel.totalAutoApproved += 1;
  } else if (gate.decision === 'manual_approval_required' || gate.status === 'NEEDS_REVIEW') {
    channel.totalReview += 1;
  } else if (gate.status === 'REJECTED' || gate.status === 'UNAVAILABLE' || gate.status === 'EXPIRED') {
    channel.totalRejected += 1;
  }
}

async function auditAutomationDecision(video, gate, channel, extra = {}) {
  if (gate.status !== 'APPROVED') return;
  await ContentAuditLog.create({
    actor: null,
    actorRole: 'system',
    action: 'AUTO_APPROVED',
    targetType: 'Video',
    targetId: String(video._id),
    details: {
      decision: gate.decision,
      pipelineStatus: gate.pipelineStatus,
      channelId: channel ? channel.channelId : null,
      autoApprovalReason: video.autoApprovalReason,
      ...extra,
    },
  }).catch(() => {});
}

async function auditPipelineDecision(video, decision, actorId, extra = {}) {
  const action = decision === 'PUBLISHED' ? 'AUTO_PUBLISHED' : decision === 'QUARANTINED' ? 'VIDEO_QUARANTINED' : null;
  if (!action) return;
  await ContentAuditLog.create({
    actor: actorId || null,
    actorRole: actorId ? 'admin' : 'system',
    action,
    targetType: 'Video',
    targetId: String(video._id),
    details: { status: video.status, pipelineStatus: video.pipelineStatus, shortFormStatus: video.shortFormStatus, ...extra },
  }).catch(() => {});
}

async function withBackoff(fn, { maxRetries = 2, baseDelayMs = 400 } = {}) {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      attempt += 1;
      if (attempt > maxRetries || err.code === 'QUOTA_EXCEEDED' || err.code === 'PROVIDER_UNCONFIGURED') {
        throw err;
      }
      await new Promise((r) => setTimeout(r, baseDelayMs * Math.pow(2, attempt - 1)));
    }
  }
}

async function loadYouTubeQuotaState() {
  const cfg = getDiscoverConfig();
  const source = await VideoSource.findOne({ sourceType: 'youtube' });
  if (source) resetDailyQuotaIfNeeded(source);
  const budget = Number(cfg.youtubeDailyQuotaBudget || 0);
  const used = source ? Number(source.quotaUsedToday || 0) : 0;
  const remaining = budget > 0 ? Math.max(0, budget - used) : Infinity;
  return { source, budget, used, remaining, exhausted: budget > 0 && remaining <= 0 };
}

function affordablePages(remaining, unitsPerPage = 2) {
  if (!Number.isFinite(remaining)) return 50;
  return Math.max(0, Math.floor(remaining / unitsPerPage));
}

function resetDailyQuotaIfNeeded(sourceDoc) {
  const now = new Date();
  if (!sourceDoc.quotaResetAt || new Date(sourceDoc.quotaResetAt) <= now) {
    sourceDoc.quotaUsedToday = 0;
    sourceDoc.quotaResetAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  }
}

/**
 * Runs one idempotent discovery & validation cycle across active providers.
 * One provider failure never crashes or blocks other providers.
 */
async function runDiscoveryCycle({ maxTopics = 5, maxPerTopic = 3, actorId = null } = {}) {
  if (jobState.discoveryRunning) {
    return { skipped: true, reason: 'Discovery job already running (in-process lock active)' };
  }
  jobState.discoveryRunning = true;
  let acquiredDistributed = false;
  try {
    acquiredDistributed = await acquireDistributedLock('discover_ingestion_cycle');
    if (!acquiredDistributed) {
      return { skipped: true, reason: 'Discovery job already running on another instance (distributed lock active)' };
    }
  const cfg = getDiscoverConfig();
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const discoveredToday = await VideoCandidate.countDocuments({ discoveredAt: { $gte: dayStart } });
  const remainingTarget = Math.max(0, cfg.dailyDiscoveryTarget - discoveredToday);
  if (remainingTarget <= 0) {
    return {
      skipped: true,
      reason: 'Daily discovery target already reached',
      dailyTarget: cfg.dailyDiscoveryTarget,
      discoveredToday,
    };
  }
  const summary = {
    startedAt: new Date().toISOString(),
    dailyTarget: cfg.dailyDiscoveryTarget,
    discoveredTodayBefore: discoveredToday,
    remainingTarget,
    providersProcessed: 0,
    candidatesDiscovered: 0,
    newCandidates: 0,
    duplicatesSkipped: 0,
    approved: 0,
    needsReview: 0,
    rejected: 0,
    providerErrors: [],
  };

    await ensureDiscoverCatalogSeeded();
    const [sources, topics, trustedChannels] = await Promise.all([
      VideoSource.find({ isActive: true }),
      Interest.find({ isActive: true }).sort({ order: 1 }).limit(maxTopics).lean(),
      TrustedChannel.find({ isActive: true }).lean(),
    ]);
    const trustedChannelIds = new Set(trustedChannels.map((c) => c.channelId));
    const trustedChannelById = new Map(trustedChannels.map((c) => [c.channelId, c]));
    const quotaState = await loadYouTubeQuotaState();
    summary.quotaBudget = quotaState.budget;
    summary.quotaUsedBefore = quotaState.used;
    let localQuotaSpent = 0;

    for (const source of sources) {
      const provider = getProvider(source.sourceType);
      if (!provider) continue;

      const caps = provider.getProviderCapabilities();
      if (!caps.supportsDiscovery) {
        summary.providersProcessed += 1;
        continue;
      }
      // Data-API discovery is opt-in (Phase 10): keyless RSS channel polling is the default path.
      const dataApiEnabled = source.sourceType !== 'youtube' || getDiscoverConfig().youtubeDataApiEnabled;
      if (!caps.configured || !dataApiEnabled) {
        source.lastStatus = 'unconfigured';
        source.lastError = `${source.envKeyName || 'Credentials'} not configured`;
        await source.save();
        continue;
      }

      resetDailyQuotaIfNeeded(source);
      if (source.quotaUsedToday >= source.dailyQuotaLimit) {
        summary.providerErrors.push({ sourceType: source.sourceType, error: 'Daily quota limit reached' });
        continue;
      }
      if (
        source.sourceType === 'youtube' &&
        quotaState.budget > 0 &&
        quotaState.used + localQuotaSpent + 101 > quotaState.budget
      ) {
        summary.quotaExhausted = true;
        summary.providerErrors.push({ sourceType: 'youtube', error: 'Daily YouTube quota budget exhausted (search deferred)' });
        continue;
      }

      source.lastStatus = 'running';
      await source.save();

      try {
        for (const topic of topics) {
          if (summary.newCandidates >= remainingTarget) break;
          const candidates = await withBackoff(() => provider.discoverCandidates({ topic, maxResults: maxPerTopic }));
          source.quotaUsedToday += 100;
          localQuotaSpent += 101;

          for (const cand of candidates) {
            if (summary.newCandidates >= remainingTarget) break;
            summary.candidatesDiscovered += 1;
            const existingCand = await VideoCandidate.findOne({
              sourceType: cand.sourceType,
              externalId: cand.externalId,
            });
            if (existingCand) {
              summary.duplicatesSkipped += 1;
              continue;
            }

            await VideoCandidate.create({
              ...cand,
              ingestionStatus: 'PROCESSED',
            });
            summary.newCandidates += 1;

            const existingVideo = await Video.findOne({
              sourceType: cand.sourceType,
              externalId: cand.externalId,
            });
            if (existingVideo) {
              summary.duplicatesSkipped += 1;
              continue;
            }

            const playback = provider.getPlaybackReference({ externalId: cand.externalId });
            const preSfCheck = await provider.verifyShortFormEligibility(cand);
            const sfStatus = shortFormStatusForCandidate(cand, preSfCheck, trustedChannelIds);
            const video = await Video.create({
              sourceType: cand.sourceType,
              externalId: cand.externalId,
              status: 'PENDING',
              pipelineStatus: 'PROCESSING',
              shortFormStatus: sfStatus,
              orientationVerified: cand.isVertical === true,
              playbackType: playback?.playbackType || 'youtube_iframe',
              playbackRef: playback?.embedUrl || cand.externalId,
              title: cand.rawTitle,
              description: String(cand.rawDescription || '').slice(0, 2000),
              creatorName: cand.channelTitle || 'Creator',
              thumbnailUrl: cand.thumbnailUrl,
              durationSeconds: Math.min(Math.max(Number(cand.durationSeconds) || 0, 0), 300),
              aspectRatio: cand.aspectRatio || 'unknown',
              isVertical: cand.isVertical === true,
              language: cand.language || 'en',
              mainCategory: topic.slug,
              subcategories: [topic.slug],
              publishedAt: cand.publishedAt || new Date(),
            });

            const sfCheck = preSfCheck;
            const perm = await VideoPermission.create({
              video: video._id,
              sourceType: cand.sourceType,
              permissionVerified: cand.embeddable !== false && cand.privacyStatus === 'public',
              embedAllowed: cand.embeddable !== false,
              shortFormVerified: isVerifiedShortFormStatus(sfStatus),
              shortFormVerificationMethod: sfCheck.method,
              evidence: {
                ...sfCheck.evidence,
                shortFormStatus: sfStatus,
                trustedChannel: Boolean(cand.channelId && trustedChannelIds.has(cand.channelId)),
              },
              licenseType: cand.sourceType === 'youtube' ? 'youtube_standard_embed' : 'partner_license',
            });

            const classification = await classifyVideo(video, { useOllama: getDiscoverConfig().aiClassificationEnabled });
            video.isEnglishLearning = Boolean(classification?.englishCategory);
            video.allocationCategory = video.isEnglishLearning ? 'ENGLISH' : 'INTEREST';
            const validation = await validateVideoForPublish({
              video,
              permission: perm,
              classification,
              availabilityCheck: { available: cand.embeddable !== false, reason: 'Discovered public & embeddable' },
              shortFormCheck: sfCheck,
            });

            const candChannel = cand.channelId ? trustedChannelById.get(cand.channelId) || null : null;
            const gate = applyAutomationGates({
              recommendedStatus: validation.recommendedStatus,
              channel: candChannel,
              globalAutoPublish: getDiscoverConfig().autoPublishEnabled,
            });
            video.status = gate.status;
            video.pipelineStatus = gate.pipelineStatus;
            if (cand.channelId) video.sourceChannelId = cand.channelId;
            stampAutomationApproval(video, candChannel, gate.decision);
            await video.save();
            await auditAutomationDecision(video, gate, candChannel, { source: 'data_api_discovery', triggeredBy: actorId ? String(actorId) : null });
            await auditPipelineDecision(video, video.pipelineStatus, actorId, { source: 'data_api_discovery', channelId: cand.channelId || null, decision: gate.decision });

            if (video.status === 'APPROVED') summary.approved += 1;
            else if (video.status === 'NEEDS_REVIEW') summary.needsReview += 1;
            else summary.rejected += 1;
          }
        }

        source.lastStatus = 'success';
        source.lastError = '';
        source.consecutiveFailures = 0;
        source.lastRunAt = new Date();
        source.nextScheduledRun = new Date(Date.now() + (source.scheduleIntervalMs || DEFAULT_DISCOVERY_MS));
        await source.save();
        summary.providersProcessed += 1;
      } catch (err) {
        // Never log API keys or auth headers; sanitize message
        const safeMsg = String(err.message || 'Provider error').replace(/key=[^&\s]+/gi, 'key=***');
        source.lastStatus = 'failed';
        source.lastError = safeMsg.slice(0, 300);
        source.consecutiveFailures = (source.consecutiveFailures || 0) + 1;
        source.lastRunAt = new Date();
        await source.save();
        summary.providerErrors.push({ sourceType: source.sourceType, error: safeMsg });
      }
    }

    if (actorId) {
      await ContentAuditLog.create({
        actor: actorId,
        actorRole: 'admin',
        action: 'INGESTION_RUN',
        targetType: 'IngestionJob',
        targetId: 'discovery_cycle',
        details: summary,
      });
    }

    jobState.lastDiscoveryAt = new Date();
    jobState.lastSummary = summary;
    return summary;
  } finally {
    jobState.discoveryRunning = false;
    if (acquiredDistributed) {
      await releaseDistributedLock('discover_ingestion_cycle');
    }
  }
}

/**
 * Polls trusted YouTube channel Atom feeds (keyless, official mechanism) and
 * ingests new uploads through classification + validation. RSS entries carry
 * no duration/embed evidence, so they are quarantined (UNKNOWN_DURATION)
 * pending permitted confirmation — never falsely labelled verified Shorts.
 */
async function runChannelFeedPollingCycle({ fetchImpl, now = new Date(), actorId = null, forceChannelIds = null, verificationProvider = null } = {}) {
  const cfg = getDiscoverConfig();
  if (!cfg.autoDiscoveryEnabled) return { skipped: true, reason: 'Auto-discovery disabled (DISCOVER_AUTO_DISCOVERY_ENABLED=false)' };
  if (!cfg.youtubeRssEnabled) return { skipped: true, reason: 'YouTube RSS polling disabled (DISCOVER_YOUTUBE_RSS_ENABLED=false)' };
  if (jobState.channelPollingRunning) return { skipped: true, reason: 'Channel polling already running (in-process)' };
  jobState.channelPollingRunning = true;
  let acquired = false;
  try {
    acquired = await acquireDistributedLock('discover_channel_feed_polling');
    if (!acquired) return { skipped: true, reason: 'Channel polling already running on another instance' };

    const dayStart = new Date();
    dayStart.setUTCHours(0, 0, 0, 0);
    const discoveredToday = await VideoCandidate.countDocuments({ discoveredAt: { $gte: dayStart } });
    const remainingTarget = Math.max(0, cfg.dailyDiscoveryTarget - discoveredToday);
    if (remainingTarget <= 0) {
      return {
        skipped: true,
        reason: 'Daily discovery target already reached',
        dailyTarget: cfg.dailyDiscoveryTarget,
        discoveredToday,
      };
    }

    const summary = {
      startedAt: new Date().toISOString(),
      dailyTarget: cfg.dailyDiscoveryTarget,
      discoveredTodayBefore: discoveredToday,
      remainingTarget,
      channelsPolled: 0,
      channelsDue: 0,
      entriesSeen: 0,
      candidatesDiscovered: 0,
      newCandidates: 0,
      duplicatesSkipped: 0,
      quarantined: 0,
      published: 0,
      providerErrors: [],
    };

    const provider = new YouTubeRssProvider(fetchImpl ? { fetchImpl } : {});
    const query = forceChannelIds ? { isActive: true, channelId: { $in: forceChannelIds } } : { isActive: true };
    const channels = await TrustedChannel.find(query);
    summary.channelsPolled = channels.length;

    for (const channel of channels) {
      const due = !channel.lastPolledAt || now.getTime() - new Date(channel.lastPolledAt).getTime() >= (channel.pollIntervalMs || cfg.pollIntervalMs);
      if (!due && !forceChannelIds) continue;
      summary.channelsDue += 1;
      channel.lastStatus = 'running';
      channel.lastPolledAt = now;
      try {
        const entries = await withBackoff(() => provider.fetchChannelFeed(channel.channelId));
        summary.entriesSeen += entries.length;
        for (const entry of entries) {
          if (summary.newCandidates >= remainingTarget) break;
          const cand = provider.toCandidate(entry, channel);
          const existingVideo = await Video.findOne({ sourceType: 'youtube', externalId: cand.externalId }).lean();
          if (existingVideo) { summary.duplicatesSkipped += 1; continue; }
          const existingCand = await VideoCandidate.findOne({ sourceType: 'youtube', externalId: cand.externalId });
          if (existingCand) { summary.duplicatesSkipped += 1; continue; }
          summary.candidatesDiscovered += 1;
          channel.totalDiscovered += 1;

          // Phase 10B: when the Data API is enabled+configured, verify now via
          // official metadata. Without it, RSS evidence alone stays quarantined.
          let verification = null;
          const ytProvider = verificationProvider || getProvider('youtube');
          if (cfg.youtubeDataApiEnabled && ytProvider && ytProvider.isConfigured()) {
            verification = await verifyYouTubeVideo(cand.externalId, {
              provider: ytProvider,
              trustedChannelIds: new Set([channel.channelId]),
            }).catch(() => null);
          }
          const meta = verification?.metadata || null;

          await VideoCandidate.create({ ...cand, ingestionStatus: 'PROCESSED' });
          summary.newCandidates += 1;

          const video = await Video.create({
            sourceType: 'youtube',
            externalId: cand.externalId,
            status: 'PENDING',
            pipelineStatus: 'PROCESSING',
            shortFormStatus: verification ? verification.status : 'UNKNOWN_DURATION',
            orientationVerified: meta?.isVertical === true,
            playbackType: 'youtube_iframe',
            playbackRef: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(cand.externalId)}?enablejsapi=1&rel=0&modestbranding=1`,
            title: cand.rawTitle,
            description: String(cand.rawDescription || '').slice(0, 2000),
            creatorName: cand.channelTitle || channel.displayName,
            thumbnailUrl: cand.thumbnailUrl || meta?.thumbnailUrl || '',
            durationSeconds: meta ? Number(meta.durationSeconds || 0) : 0,
            aspectRatio: meta
              ? (meta.isVertical ? '9:16' : meta.embedWidth && meta.embedHeight ? `${meta.embedWidth}:${meta.embedHeight}` : 'unknown')
              : 'unknown',
            isVertical: meta?.isVertical === true,
            language: cand.language,
            mainCategory: cand.topicSlug,
            subcategories: channel.interestSlugs && channel.interestSlugs.length ? channel.interestSlugs : [cand.topicSlug],
            isEnglishLearning: Boolean(channel.isEnglishChannel),
            publishedAt: cand.publishedAt || new Date(),
          });

          const permEmbedOk = Boolean(meta && meta.embeddable === true && meta.privacyStatus === 'public');
          const perm = await VideoPermission.create({
            video: video._id,
            sourceType: 'youtube',
            // RSS alone proves neither embed permission nor duration. Only
            // Data-API evidence (above) may set these flags.
            permissionVerified: permEmbedOk,
            embedAllowed: permEmbedOk,
            shortFormVerified: verification ? isVerifiedShortFormStatus(verification.status) : false,
            shortFormVerificationMethod: verification && isVerifiedShortFormStatus(verification.status)
              ? 'youtube_shorts_probe_and_dimensions'
              : 'unverified',
            evidence: verification
              ? verification.evidence
              : { source: 'youtube_channel_rss', durationKnown: false, channelId: channel.channelId },
            licenseType: 'youtube_standard_embed',
          });

          const classification = await classifyVideo(video, { useOllama: cfg.aiClassificationEnabled });
          video.isEnglishLearning = Boolean(channel.isEnglishChannel || classification?.englishCategory);
          video.allocationCategory = video.isEnglishLearning ? 'ENGLISH' : 'INTEREST';
          if (classification?.mainCategory && !channel.isEnglishChannel) {
            video.subcategories = [...new Set([...(video.subcategories || []), ...(classification.subcategories || [])])];
          }

          const validation = await validateVideoForPublish({
            video,
            permission: perm,
            classification,
            availabilityCheck: meta
              ? { available: permEmbedOk, reason: permEmbedOk ? 'Data API: public and embeddable' : (verification?.evidence?.reason || 'Embed not confirmed by Data API') }
              : { available: true, reason: 'Listed in official channel RSS feed; embed/duration unconfirmed' },
            shortFormCheck: verification
              ? { eligible: isVerifiedShortFormStatus(verification.status), method: isVerifiedShortFormStatus(verification.status) ? 'youtube_shorts_probe_and_dimensions' : 'unverified', evidence: verification.evidence }
              : { eligible: false, method: 'unverified', evidence: { reason: 'RSS feed exposes no duration or embed metadata' } },
          });

          const gate = applyAutomationGates({
            recommendedStatus: validation.recommendedStatus,
            channel,
            globalAutoPublish: cfg.autoPublishEnabled,
          });
          video.status = gate.status;
          // Unknown duration/embed evidence is quarantined, never rejected outright
          // and never published: a permitted confirmation path can revive it later.
          video.pipelineStatus = video.shortFormStatus === 'UNKNOWN_DURATION'
            ? 'QUARANTINED'
            : gate.pipelineStatus;
          video.sourceChannelId = channel.channelId;
          stampAutomationApproval(video, channel, gate.decision);
          bumpChannelCounters(channel, gate);
          channel.lastDiscoveredVideoAt = new Date();
          if (video.pipelineStatus === 'QUARANTINED') summary.quarantined += 1;
          if (video.pipelineStatus === 'PUBLISHED') summary.published += 1;
          await video.save();
          await auditAutomationDecision(video, gate, channel, { source: 'youtube_channel_rss', triggeredBy: actorId ? String(actorId) : null });
          await auditPipelineDecision(video, video.pipelineStatus, null, { source: 'youtube_channel_rss', channelId: channel.channelId, decision: gate.decision, triggeredBy: actorId ? String(actorId) : null });
        }
        channel.lastStatus = 'success';
        channel.lastDiscoveryStatus = 'success';
        channel.lastError = '';
        channel.consecutiveFailures = 0;
        channel.lastSuccessAt = new Date();
        channel.lastSuccessfulDiscoveryAt = new Date();
      } catch (err) {
        channel.lastDiscoveryStatus = 'failed';
        const safeMsg = String(err.message || 'Channel feed error').slice(0, 300);
        channel.lastStatus = 'failed';
        channel.lastError = safeMsg;
        channel.consecutiveFailures = (channel.consecutiveFailures || 0) + 1;
        summary.providerErrors.push({ channelId: channel.channelId, error: safeMsg });
      }
      channel.lastPolledAt = new Date();
      await channel.save();
    }

    if (actorId) {
      await ContentAuditLog.create({
        actor: actorId, actorRole: 'admin', action: 'CHANNEL_POLLED',
        targetType: 'IngestionJob', targetId: 'channel_feed_polling', details: summary,
      }).catch(() => {});
    }
    // Bounded verification sweep for previously quarantined RSS discoveries.
    try {
      const sweep = await runVerificationSweep({ verificationProvider, actorId, limit: 25 });
      summary.verificationSweep = sweep;
    } catch (_) { /* sweep is best-effort; quarantine state remains safe */ }

    jobState.lastChannelPollAt = new Date();
    jobState.lastChannelSummary = summary;
    return summary;
  } finally {
    jobState.channelPollingRunning = false;
    if (acquired) await releaseDistributedLock('discover_channel_feed_polling');
  }
}

/**
 * Verification sweep (Phase 10B): promotes quarantined YouTube discoveries
 * whose duration/embed evidence can now be established via the official
 * Data API. Anything still uncertain stays quarantined; confirmed-unavailable
 * videos are marked UNAVAILABLE. Bounded and lock-protected.
 */
async function runVerificationSweep({ verificationProvider = null, actorId = null, limit = 25 } = {}) {
  const cfg = getDiscoverConfig();
  const summary = { checked: 0, published: 0, stillQuarantined: 0, unavailable: 0, skipped: 0 };
  if (!cfg.youtubeDataApiEnabled) { summary.skipped = 1; summary.reason = 'Data API disabled'; return summary; }
  const provider = verificationProvider || getProvider('youtube');
  if (!provider || !provider.isConfigured()) { summary.skipped = 1; summary.reason = 'YouTube Data API not configured'; return summary; }
  if (jobState.verificationRunning) { summary.skipped = 1; summary.reason = 'Verification sweep already running'; return summary; }
  jobState.verificationRunning = true;
  let acquired = false;
  try {
    acquired = await acquireDistributedLock('discover_verification_sweep');
    if (!acquired) { summary.skipped = 1; summary.reason = 'Verification sweep locked by another instance'; return summary; }

    const trustedChannels = await TrustedChannel.find({ isActive: true }).lean();
    const trustedChannelIds = new Set(trustedChannels.map((c) => c.channelId));
    const trustedById = new Map(trustedChannels.map((c) => [c.channelId, c]));
    const videos = await Video.find({
      sourceType: 'youtube',
      pipelineStatus: 'QUARANTINED',
      status: { $ne: 'APPROVED' },
    }).sort({ createdAt: 1 }).limit(Math.min(Math.max(Number(limit) || 25, 1), 100));

    for (const video of videos) {
      summary.checked += 1;
      const verification = await verifyYouTubeVideo(video.externalId, { provider, trustedChannelIds }).catch(() => null);
      if (!verification) { summary.stillQuarantined += 1; continue; }
      const meta = verification.metadata;
      video.shortFormStatus = verification.status;
      if (meta) {
        video.durationSeconds = Number(meta.durationSeconds || 0);
        video.isVertical = meta.isVertical === true;
        video.orientationVerified = meta.isVertical === true;
        video.aspectRatio = meta.isVertical ? '9:16' : meta.embedWidth && meta.embedHeight ? `${meta.embedWidth}:${meta.embedHeight}` : video.aspectRatio;
        if (meta.thumbnailUrl && !video.thumbnailUrl) video.thumbnailUrl = meta.thumbnailUrl;
      }

      const perm = await VideoPermission.findOne({ video: video._id });
      const embedOk = Boolean(meta && meta.embeddable === true && meta.privacyStatus === 'public');
      if (perm) {
        perm.permissionVerified = embedOk;
        perm.embedAllowed = embedOk;
        perm.shortFormVerified = isVerifiedShortFormStatus(verification.status);
        perm.shortFormVerificationMethod = perm.shortFormVerified ? 'youtube_shorts_probe_and_dimensions' : 'unverified';
        perm.evidence = verification.evidence;
        await perm.save();
      }

      const classification = await VideoClassification.findOne({ video: video._id }).lean();
      video.isEnglishLearning = Boolean(video.isEnglishLearning || classification?.englishCategory);
      video.allocationCategory = video.isEnglishLearning ? 'ENGLISH' : 'INTEREST';

      const validation = await validateVideoForPublish({
        video,
        permission: perm,
        classification,
        availabilityCheck: { available: embedOk, reason: embedOk ? 'Data API: public and embeddable' : (verification.evidence?.reason || 'Embed not confirmed') },
        shortFormCheck: { eligible: isVerifiedShortFormStatus(verification.status), method: perm?.shortFormVerificationMethod || 'unverified', evidence: verification.evidence },
      });

      const sweepChannel =
        (video.sourceChannelId && trustedById.get(video.sourceChannelId)) ||
        trustedChannels.find((c) => c.displayName && video.creatorName === c.displayName) ||
        null;
      const gate = applyAutomationGates({
        recommendedStatus: validation.recommendedStatus,
        channel: sweepChannel,
        globalAutoPublish: cfg.autoPublishEnabled,
      });
      video.status = gate.status;
      video.pipelineStatus = gate.pipelineStatus;
      if (video.shortFormStatus === 'UNKNOWN_DURATION') video.pipelineStatus = 'QUARANTINED';
      if (sweepChannel && !video.sourceChannelId) video.sourceChannelId = sweepChannel.channelId;
      stampAutomationApproval(video, sweepChannel, gate.decision);
      if (sweepChannel) {
        bumpChannelCounters(sweepChannel, gate);
        await TrustedChannel.updateOne(
          { _id: sweepChannel._id },
          {
            $set: {
              totalAutoApproved: sweepChannel.totalAutoApproved,
              totalPublished: sweepChannel.totalPublished,
              totalReview: sweepChannel.totalReview,
              totalRejected: sweepChannel.totalRejected,
            },
          }
        ).catch(() => {});
      }
      await video.save();
      await auditAutomationDecision(video, gate, sweepChannel, { source: 'verification_sweep', triggeredBy: actorId ? String(actorId) : null });
      await auditPipelineDecision(video, video.pipelineStatus, null, { source: 'verification_sweep', channelId: sweepChannel ? sweepChannel.channelId : null, decision: gate.decision, triggeredBy: actorId ? String(actorId) : null });

      if (video.pipelineStatus === 'PUBLISHED') summary.published += 1;
      else if (video.pipelineStatus === 'UNAVAILABLE' || video.status === 'UNAVAILABLE') summary.unavailable += 1;
      else summary.stillQuarantined += 1;
    }
    return summary;
  } finally {
    jobState.verificationRunning = false;
    if (acquired) await releaseDistributedLock('discover_verification_sweep');
  }
}

/**
 * Trusted-channel uploads discovery via the YouTube Data API
 * (channels.list -> playlistItems.list -> videos.list batch). This is the
 * quota-efficient scalable path: ~3 units per channel page of up to 50
 * uploads vs 100 units per keyword search.list. Only channels an admin has
 * explicitly registered (TrustedChannel registry) are polled; search-result
 * channels are never auto-trusted. Every candidate still flows through
 * deduplication, Data-API duration/embed classification, permission records,
 * classification and validateVideoForPublish before any publication.
 */
async function runTrustedChannelDiscoveryCycle({ actorId = null, perChannel = 50, channelIds = null, maxPages = null } = {}) {
  const cfg = getDiscoverConfig();
  if (!cfg.autoDiscoveryEnabled) return { skipped: true, reason: 'Auto-discovery disabled (DISCOVER_AUTO_DISCOVERY_ENABLED=false)' };
  if (!cfg.youtubeDataApiEnabled) return { skipped: true, reason: 'YouTube Data API disabled (DISCOVER_YOUTUBE_DATA_API_ENABLED=false)' };
  if (jobState.trustedRunning) return { skipped: true, reason: 'Trusted-channel discovery already running (in-process)' };
  jobState.trustedRunning = true;
  let acquired = false;
  try {
    acquired = await acquireDistributedLock('discover_trusted_channel_uploads');
    if (!acquired) return { skipped: true, reason: 'Trusted-channel discovery locked by another instance' };

    const provider = getProvider('youtube');
    if (!provider || !provider.isConfigured()) {
      return { skipped: true, reason: 'YouTube Data API not configured (YOUTUBE_API_KEY absent)' };
    }

    const dayStart = new Date();
    dayStart.setUTCHours(0, 0, 0, 0);
    const discoveredToday = await VideoCandidate.countDocuments({ discoveredAt: { $gte: dayStart } });
    const remainingTarget = Math.max(0, cfg.dailyDiscoveryTarget - discoveredToday);
    if (remainingTarget <= 0) {
      return { skipped: true, reason: 'Daily discovery target already reached', dailyTarget: cfg.dailyDiscoveryTarget, discoveredToday };
    }

    const summary = {
      startedAt: new Date().toISOString(),
      dailyTarget: cfg.dailyDiscoveryTarget,
      discoveredTodayBefore: discoveredToday,
      remainingTarget,
      channelsPolled: 0,
      quotaUnits: 0,
      candidatesDiscovered: 0,
      newCandidates: 0,
      duplicatesSkipped: 0,
      approved: 0,
      autoPublished: 0,
      needsReview: 0,
      rejected: 0,
      automationDecisions: {},
      providerErrors: [],
    };

    const quotaState = await loadYouTubeQuotaState();
    summary.quotaBudget = quotaState.budget;
    summary.quotaUsedBefore = quotaState.used;
    summary.pagesProcessed = 0;
    if (quotaState.exhausted) {
      summary.quotaExhausted = true;
      summary.providerErrors.push({ sourceType: 'youtube', error: 'Daily YouTube quota budget exhausted' });
      if (actorId) {
        await ContentAuditLog.create({
          actor: actorId, actorRole: 'admin', action: 'CHANNEL_POLLED',
          targetType: 'IngestionJob', targetId: 'trusted_channel_uploads_discovery',
          details: { ...summary, source: 'data_api_trusted_uploads' },
        }).catch(() => {});
      }
      jobState.lastTrustedSummary = summary;
      return summary;
    }

    const query = channelIds && channelIds.length ? { isActive: true, channelId: { $in: channelIds } } : { isActive: true };
    const channels = await TrustedChannel.find(query);
    summary.channelsPolled = channels.length;
    const trustedChannelIds = new Set(channels.map((c) => c.channelId));
    const safePerChannel = Math.min(Math.max(Number(perChannel) || 50, 1), 50);
    const requestedMaxPages = Math.min(
      Math.max(Number(maxPages) || cfg.trustedMaxPagesPerRun || 4, 1),
      20
    );

    for (const channel of channels) {
      if (summary.newCandidates >= remainingTarget) break;
      channel.lastStatus = 'running';
      channel.lastPolledAt = new Date();
      try {
        const topicSlug =
          (channel.interestSlugs && channel.interestSlugs[0]) || channel.category || 'education';
        const remainingNow = quotaState.remaining === Infinity ? Infinity : Math.max(0, quotaState.remaining - summary.quotaUnits);
        const pagesAfford = affordablePages(remainingNow, 2);
        if (pagesAfford <= 0) {
          summary.quotaExhausted = true;
          summary.providerErrors.push({ channelId: channel.channelId, error: 'Daily YouTube quota budget exhausted' });
          break;
        }
        const pagesForChannel = Math.min(requestedMaxPages, pagesAfford);
        const discovered = await withBackoff(() =>
          provider.discoverUploads(channel.channelId, {
            topicSlug,
            maxResults: safePerChannel,
            pageToken: channel.uploadsCheckpointToken || '',
            maxPages: pagesForChannel,
            uploadsPlaylistId: channel.uploadsPlaylistId || null,
            onPage: async ({ nextPageToken, uploadsPlaylistId }) => {
              channel.uploadsCheckpointToken = nextPageToken || '';
              channel.uploadsCheckpointUpdatedAt = new Date();
              if (uploadsPlaylistId) channel.uploadsPlaylistId = uploadsPlaylistId;
              await channel.save().catch(() => {});
            },
          })
        );
        const { candidates, quotaUnits } = discovered;
        summary.quotaUnits += Number(quotaUnits || 0);
        summary.pagesProcessed += Number(discovered.pagesProcessed || 0);
        if (discovered.uploadsPlaylistId) channel.uploadsPlaylistId = discovered.uploadsPlaylistId;
        channel.uploadsCheckpointToken = discovered.exhausted ? '' : (discovered.nextPageToken || channel.uploadsCheckpointToken || '');
        channel.uploadsCheckpointUpdatedAt = new Date();
        if (quotaState.budget > 0 && quotaState.used + summary.quotaUnits >= quotaState.budget) {
          summary.quotaExhausted = true;
        }

        for (const cand of candidates) {
          if (summary.newCandidates >= remainingTarget) break;
          const existingCand = await VideoCandidate.findOne({
            sourceType: 'youtube',
            externalId: cand.externalId,
          });
          if (existingCand) { summary.duplicatesSkipped += 1; continue; }
          const existingVideo = await Video.findOne({ sourceType: 'youtube', externalId: cand.externalId });
          if (existingVideo) { summary.duplicatesSkipped += 1; continue; }

          summary.candidatesDiscovered += 1;
          await VideoCandidate.create({ ...cand, ingestionStatus: 'PROCESSED' });
          summary.newCandidates += 1;
          channel.totalDiscovered += 1;

          const playback = provider.getPlaybackReference({ externalId: cand.externalId });
          const classified = classifyYouTubeEvidence(
            {
              durationSeconds: cand.durationSeconds,
              embeddable: cand.embeddable,
              privacyStatus: cand.privacyStatus,
              channelId: cand.channelId,
              embedWidth: cand.embedWidth || null,
              embedHeight: cand.embedHeight || null,
              isVertical: cand.isVertical === true,
            },
            { trustedChannelIds, cfg }
          );
          const sfStatus = classified.status;
          if (isVerifiedShortFormStatus(sfStatus)) {
            channel.totalVerified = Number(channel.totalVerified || 0) + 1;
          }
          const video = await Video.create({
            sourceType: 'youtube',
            externalId: cand.externalId,
            status: 'PENDING',
            pipelineStatus: 'PROCESSING',
            shortFormStatus: sfStatus,
            orientationVerified: cand.isVertical === true,
            playbackType: playback?.playbackType || 'youtube_iframe',
            playbackRef: playback?.embedUrl || cand.externalId,
            title: cand.rawTitle,
            description: String(cand.rawDescription || '').slice(0, 2000),
            creatorName: cand.channelTitle || channel.displayName || 'Creator',
            thumbnailUrl: cand.thumbnailUrl,
            durationSeconds: Math.min(Math.max(Number(cand.durationSeconds) || 0, 0), 300),
            aspectRatio: cand.aspectRatio || 'unknown',
            isVertical: cand.isVertical === true,
            language: cand.language || 'en',
            mainCategory: topicSlug,
            subcategories: channel.interestSlugs && channel.interestSlugs.length ? channel.interestSlugs : [topicSlug],
            isEnglishLearning: Boolean(channel.isEnglishChannel),
            publishedAt: cand.publishedAt || new Date(),
          });

          const permEmbedOk = cand.embeddable === true && cand.privacyStatus === 'public';
          const permMethod = isVerifiedShortFormStatus(sfStatus)
            ? sfStatus === 'VERIFIED_YOUTUBE_SHORT'
              ? 'youtube_data_api_trusted_channel_vertical_duration'
              : 'youtube_data_api_duration_embed'
            : 'unverified';
          const perm = await VideoPermission.create({
            video: video._id,
            sourceType: 'youtube',
            permissionVerified: permEmbedOk,
            embedAllowed: permEmbedOk,
            shortFormVerified: isVerifiedShortFormStatus(sfStatus),
            shortFormVerificationMethod: permMethod,
            evidence: { ...classified.evidence, shortFormStatus: sfStatus },
            licenseType: 'youtube_standard_embed',
          });

          const classification = await classifyVideo(video, { useOllama: cfg.aiClassificationEnabled });
          video.isEnglishLearning = Boolean(channel.isEnglishChannel || classification?.englishCategory);
          video.allocationCategory = video.isEnglishLearning ? 'ENGLISH' : 'INTEREST';
          if (classification?.mainCategory && !channel.isEnglishChannel) {
            video.subcategories = [...new Set([...(video.subcategories || []), ...(classification.subcategories || [])])];
          }

          const validation = await validateVideoForPublish({
            video,
            permission: perm,
            classification,
            availabilityCheck: {
              available: permEmbedOk,
              reason: permEmbedOk ? 'Data API: public and embeddable' : (classified.evidence?.reason || 'Embed not confirmed by Data API'),
            },
            shortFormCheck: { eligible: isVerifiedShortFormStatus(sfStatus), method: permMethod, evidence: classified.evidence },
          });

          const gate = applyAutomationGates({
            recommendedStatus: validation.recommendedStatus,
            channel,
            globalAutoPublish: cfg.autoPublishEnabled,
          });
          video.status = gate.status;
          video.pipelineStatus =
            sfStatus === 'UNKNOWN_DURATION' ? 'QUARANTINED' : gate.pipelineStatus;
          video.sourceChannelId = channel.channelId;
          stampAutomationApproval(video, channel, gate.decision);
          bumpChannelCounters(channel, gate);
          channel.lastDiscoveredVideoAt = new Date();
          await video.save();
          await auditAutomationDecision(video, gate, channel, { source: 'data_api_trusted_uploads', triggeredBy: actorId ? String(actorId) : null });
          await auditPipelineDecision(video, video.pipelineStatus, null, {
            source: 'data_api_trusted_uploads',
            channelId: channel.channelId,
            decision: gate.decision,
            triggeredBy: actorId ? String(actorId) : null,
          });
          summary.automationDecisions = summary.automationDecisions || {};
          summary.automationDecisions[gate.decision] = (summary.automationDecisions[gate.decision] || 0) + 1;
          if (gate.decision === 'auto_approved_published') summary.autoPublished = (summary.autoPublished || 0) + 1;
          if (video.status === 'APPROVED') summary.approved += 1;
          else if (video.status === 'NEEDS_REVIEW') summary.needsReview += 1;
          else summary.rejected += 1;
        }

        channel.lastStatus = 'success';
        channel.lastDiscoveryStatus = 'success';
        channel.lastError = '';
        channel.consecutiveFailures = 0;
        channel.lastSuccessAt = new Date();
        channel.lastSuccessfulDiscoveryAt = new Date();
      } catch (err) {
        channel.lastDiscoveryStatus = 'failed';
        const safeMsg = String(err.message || 'Trusted channel discovery error').replace(/key=[^&\s]+/gi, 'key=***');
        channel.lastStatus = 'failed';
        channel.lastError = safeMsg.slice(0, 300);
        channel.consecutiveFailures = (channel.consecutiveFailures || 0) + 1;
        summary.providerErrors.push({ channelId: channel.channelId, error: safeMsg });
      }
      channel.lastPolledAt = new Date();
      await channel.save();
    }

    // Record quota consumption on the YouTube source row.
    if (summary.quotaUnits > 0) {
      const source = await VideoSource.findOne({ sourceType: 'youtube' });
      if (source) {
        resetDailyQuotaIfNeeded(source);
        source.quotaUsedToday = (source.quotaUsedToday || 0) + summary.quotaUnits;
        source.lastRunAt = new Date();
        await source.save();
      }
    }

    if (actorId) {
      await ContentAuditLog.create({
        actor: actorId,
        actorRole: 'admin',
        action: 'CHANNEL_POLLED',
        targetType: 'IngestionJob',
        targetId: 'trusted_channel_uploads_discovery',
        details: { ...summary, source: 'data_api_trusted_uploads' },
      }).catch(() => {});
    }
    jobState.lastTrustedSummary = summary;
    return summary;
  } finally {
    jobState.trustedRunning = false;
    if (acquired) await releaseDistributedLock('discover_trusted_channel_uploads');
  }
}

/**
 * Refreshes license expiration & availability for approved videos.
 */
async function runAvailabilityRefreshCycle() {
  if (jobState.availabilityRunning) {
    return { skipped: true, reason: 'Availability refresh already running' };
  }
  jobState.availabilityRunning = true;
  try {
    const now = new Date();
    const expiredResult = await Video.updateMany(
      { status: 'APPROVED', expiresAt: { $ne: null, $lte: now } },
      { $set: { status: 'EXPIRED' } }
    );
    jobState.lastAvailabilityAt = now;
    return {
      refreshedAt: now.toISOString(),
      expiredMarked: expiredResult.modifiedCount || 0,
    };
  } finally {
    jobState.availabilityRunning = false;
  }
}

function startDiscoverScheduler() {
  if (process.env.NODE_ENV === 'test' || process.env.DISCOVER_SCHEDULER_ENABLED === '0') {
    return;
  }
  stopDiscoverScheduler();
  const discTimer = setInterval(() => {
    runDiscoveryCycle().catch((e) => console.error('[discover:scheduler] discovery error:', e.message));
  }, DEFAULT_DISCOVERY_MS);
  const availTimer = setInterval(() => {
    runAvailabilityRefreshCycle().catch((e) => console.error('[discover:scheduler] availability error:', e.message));
  }, DEFAULT_AVAILABILITY_MS);
  const channelTimer = setInterval(() => {
    runChannelFeedPollingCycle().catch((e) => console.error('[discover:scheduler] channel polling error:', e.message));
  }, getDiscoverConfig().pollIntervalMs);
  const trustedTimer = setInterval(() => {
    runTrustedChannelDiscoveryCycle({ perChannel: 50 }).catch((e) => console.error('[discover:scheduler] trusted discovery error:', e.message));
  }, getDiscoverConfig().pollIntervalMs);

  if (discTimer.unref) discTimer.unref();
  if (availTimer.unref) availTimer.unref();
  if (channelTimer.unref) channelTimer.unref();
  if (trustedTimer.unref) trustedTimer.unref();
  jobState.timers.push(discTimer, availTimer, channelTimer, trustedTimer);
}

function stopDiscoverScheduler() {
  for (const t of jobState.timers) clearInterval(t);
  jobState.timers = [];
}

function getIngestionJobStatus() {
  return {
    discoveryRunning: jobState.discoveryRunning,
    availabilityRunning: jobState.availabilityRunning,
    channelPollingRunning: jobState.channelPollingRunning,
    trustedRunning: jobState.trustedRunning,
    lastDiscoveryAt: jobState.lastDiscoveryAt,
    lastAvailabilityAt: jobState.lastAvailabilityAt,
    lastChannelPollAt: jobState.lastChannelPollAt,
    lastSummary: jobState.lastSummary,
    lastChannelSummary: jobState.lastChannelSummary,
    lastTrustedSummary: jobState.lastTrustedSummary,
    intervalsMs: {
      discovery: DEFAULT_DISCOVERY_MS,
      availabilityRefresh: DEFAULT_AVAILABILITY_MS,
      channelPolling: getDiscoverConfig().pollIntervalMs,
    },
  };
}

module.exports = {
  runDiscoveryCycle,
  runChannelFeedPollingCycle,
  runTrustedChannelDiscoveryCycle,
  runVerificationSweep,
  runAvailabilityRefreshCycle,
  shortFormStatusForCandidate,
  startDiscoverScheduler,
  stopDiscoverScheduler,
  getIngestionJobStatus,
  acquireDistributedLock,
  releaseDistributedLock,
  DiscoverJobLock,
};
