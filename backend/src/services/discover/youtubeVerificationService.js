'use strict';

const { getDiscoverConfig } = require('./discoverConfig');

/**
 * Permitted YouTube verification evidence (Phase 10B).
 *
 * Mechanism: the official YouTube Data API v3 `videos.list` response
 * (contentDetails + status + snippet + player), fetched server-side with the
 * operator's own API key when `DISCOVER_YOUTUBE_DATA_API_ENABLED=true`.
 * No scraping, no hidden endpoints, no downloads.
 *
 * What the Data API actually proves here:
 *  - durationSeconds ............ authoritative ISO-8601 duration
 *  - embeddable / privacyStatus . authoritative availability for playback
 *  - player embed dimensions .... orientation evidence (height > width)
 *  - channelId .................. lets us require a trusted-registry channel
 *
 * What it does NOT expose: any official `isShort` flag. Classification is
 * therefore policy-based and evidence-bundled (see classifyYouTubeEvidence):
 *  - VERIFIED_YOUTUBE_SHORT: trusted channel + known duration within limits
 *    + vertical player dimensions + public & embeddable. This is LinGrow's
 *    verification standard, honestly labelled by evidence bundle — it is not
 *    a claim that YouTube issued a Shorts certification.
 *  - VERIFIED_SHORT_FORM_LEARNING_VIDEO: known duration within limits +
 *    public & embeddable, but trusted-channel and/or vertical evidence is
 *    incomplete. Eligible for the verified learning feed without claiming
 *    official Shorts status.
 *  - UNKNOWN_DURATION / NOT_SHORT_FORM / UNAVAILABLE otherwise.
 */

const VERIFIED_STATUSES = new Set([
  'VERIFIED_SHORT',
  'VERIFIED_YOUTUBE_SHORT',
  'VERIFIED_SHORT_FORM_LEARNING_VIDEO',
]);

function isVerifiedShortFormStatus(status) {
  return VERIFIED_STATUSES.has(status);
}

function classifyYouTubeEvidence(metadata, { trustedChannelIds = new Set(), cfg = getDiscoverConfig() } = {}) {
  const evidence = {
    checkedAt: new Date().toISOString(),
    source: 'youtube_data_api_v3',
  };
  if (!metadata) {
    return { status: 'UNAVAILABLE', evidence: { ...evidence, reason: 'Video not found via YouTube Data API' } };
  }
  evidence.durationSeconds = Number(metadata.durationSeconds || 0) || null;
  evidence.embeddable = metadata.embeddable === true;
  evidence.privacyStatus = metadata.privacyStatus || null;
  evidence.channelId = metadata.channelId || null;
  evidence.embedWidth = metadata.embedWidth || null;
  evidence.embedHeight = metadata.embedHeight || null;
  evidence.isVertical = metadata.isVertical === true;
  evidence.trustedChannel = Boolean(metadata.channelId && trustedChannelIds.has(metadata.channelId));

  if (metadata.embeddable !== true || metadata.privacyStatus !== 'public') {
    return {
      status: 'UNAVAILABLE',
      evidence: {
        ...evidence,
        reason: metadata.privacyStatus !== 'public'
          ? `Privacy status is ${metadata.privacyStatus}`
          : 'Embedding disabled by uploader (status.embeddable is not true)',
      },
    };
  }

  const duration = Number(metadata.durationSeconds || 0);
  if (!duration) {
    return { status: 'UNKNOWN_DURATION', evidence: { ...evidence, reason: 'Data API returned no duration' } };
  }
  if (duration > cfg.maxDurationSeconds) {
    return { status: 'NOT_SHORT_FORM', evidence: { ...evidence, reason: `Duration ${duration}s exceeds ${cfg.maxDurationSeconds}s limit` } };
  }

  const verticalConfirmed = metadata.isVertical === true;
  if (evidence.trustedChannel && verticalConfirmed) {
    return {
      status: 'VERIFIED_YOUTUBE_SHORT',
      evidence: {
        ...evidence,
        method: 'youtube_data_api_trusted_channel_vertical_duration',
        reason: 'Trusted channel + known duration within limits + vertical player dimensions + public/embeddable',
      },
    };
  }

  return {
    status: 'VERIFIED_SHORT_FORM_LEARNING_VIDEO',
    evidence: {
      ...evidence,
      method: 'youtube_data_api_duration_embed',
      reason: verticalConfirmed
        ? 'Known duration within limits + public/embeddable; channel is not in the trusted registry'
        : 'Known duration within limits + public/embeddable; vertical dimensions not confirmed',
    },
  };
}

/**
 * Verifies one video through the configured Data-API provider.
 * Returns { status, evidence, metadata } or null when the provider is
 * unconfigured/unreachable (caller keeps the video quarantined).
 */
async function verifyYouTubeVideo(externalId, { provider, trustedChannelIds } = {}) {
  if (!provider || typeof provider.getMetadata !== 'function' || !provider.isConfigured()) return null;
  let metadata;
  try {
    metadata = await provider.getMetadata(externalId);
  } catch (_) {
    return null;
  }
  const { status, evidence } = classifyYouTubeEvidence(metadata, { trustedChannelIds });
  return { status, evidence, metadata };
}

module.exports = {
  classifyYouTubeEvidence,
  verifyYouTubeVideo,
  isVerifiedShortFormStatus,
  VERIFIED_STATUSES,
};
