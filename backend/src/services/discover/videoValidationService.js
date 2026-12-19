'use strict';

const Video = require('../../models/discover/Video');
const VideoPermission = require('../../models/discover/VideoPermission');
const VideoValidation = require('../../models/discover/VideoValidation');
const { getDiscoverConfig } = require('./discoverConfig');
const { isVerifiedShortFormStatus } = require('./youtubeVerificationService');

/**
 * Effective short-form status for a video. Explicit `shortFormStatus` (set by
 * the Phase 10 pipelines) always wins. Legacy documents without the field
 * derive from permission evidence so pre-existing APPROVED content keeps its
 * documented behaviour. YouTube candidates are never upgraded to
 * VERIFIED_SHORT here: channel RSS has no duration/aspect evidence at all,
 * and Data-API dimension probes establish at most SHORT_FORM_CANDIDATE.
 */
function effectiveShortFormStatus(video, permission) {
  if (video?.shortFormStatus) return video.shortFormStatus;
  const dur = Number(video?.durationSeconds || 0);
  if (!dur) return 'UNKNOWN_DURATION';
  const cfg = getDiscoverConfig();
  if (dur > cfg.maxDurationSeconds) return 'NOT_SHORT_FORM';
  if (permission?.shortFormVerified && permission?.shortFormVerificationMethod !== 'unverified') {
    return 'VERIFIED_SHORT';
  }
  return 'SHORT_FORM_CANDIDATE';
}

const BLOCKED_TERMS = ['nsfw', 'gambling', 'casino', 'gore', 'explicit', 'hate speech'];
const ALLOWED_LANGUAGES = new Set(['en', 'en-us', 'en-gb', 'en-in']);

/**
 * Independent validation gate for Discover short-form videos.
 * - Never treats "Shorts" in title as proof of short-form.
 * - Never treats duration < threshold alone as proof of short-form.
 * - Never treats a bare URL as proof of permission.
 * - Never auto-approves low-confidence or unverified content.
 */
async function validateVideoForPublish({
  video,
  permission = null,
  classification = null,
  availabilityCheck = { available: true, reason: 'Verified' },
  shortFormCheck = null,
  minDuration,
  maxDuration,
}) {
  const cfg = getDiscoverConfig();
  const effMinDuration = minDuration ?? cfg.preferredMinDurationSeconds;
  const effMaxDuration = maxDuration ?? cfg.maxDurationSeconds;
  const confidenceThreshold = cfg.classificationConfidenceThreshold;
  const checks = [];

  // 1. Source permission & embed authorization
  const permOk = Boolean(permission && permission.permissionVerified === true);
  const playbackOk = Boolean(permission && permission.embedAllowed === true);
  checks.push({
    name: 'source_permission',
    passed: permOk,
    reason: permOk ? `Verified via ${permission.licenseType}` : 'Missing verified source permission',
    evidence: permission ? { licenseType: permission.licenseType, verifiedAt: permission.verifiedAt } : {},
  });
  checks.push({
    name: 'playback_authorization',
    passed: playbackOk,
    reason: playbackOk ? 'Playback/embed authorized' : 'Embed or playback not authorized',
  });

  // 2. License expiration
  const now = new Date();
  const notExpired =
    (!video.expiresAt || new Date(video.expiresAt) > now) &&
    (!permission?.licenseExpiresAt || new Date(permission.licenseExpiresAt) > now);
  checks.push({
    name: 'license_expiration',
    passed: notExpired,
    reason: notExpired ? 'License active' : 'License or video has expired',
  });

  // 3. Short-form eligibility (explicit honest status, never title heuristic).
  // An explicit shortFormStatus on the video takes precedence over legacy
  // permission flags: UNKNOWN_DURATION / SHORT_FORM_CANDIDATE never pass here.
  const effStatus = effectiveShortFormStatus(video, permission);
  const sfMethod = shortFormCheck?.method || permission?.shortFormVerificationMethod || 'unverified';
  const legacyVerified = Boolean(
    (shortFormCheck ? shortFormCheck.eligible : permission?.shortFormVerified) &&
      sfMethod !== 'unverified'
  );
  const sfVerified = video.shortFormStatus ? isVerifiedShortFormStatus(effStatus) : legacyVerified;
  checks.push({
    name: 'short_form_eligibility',
    passed: sfVerified,
    reason: sfVerified
      ? `Verified short-form (${effStatus}) via ${sfMethod}`
      : `Short-form status is ${effStatus}; verified evidence required (title/duration alone is insufficient)`,
    evidence: { status: effStatus, ...(shortFormCheck?.evidence || permission?.evidence || {}) },
  });

  // 4. Duration check (0 = unknown sentinel from RSS discovery)
  const dur = Number(video.durationSeconds || 0);
  const durOk = dur >= effMinDuration && dur <= effMaxDuration;
  checks.push({
    name: 'duration',
    passed: durOk,
    reason: dur === 0
      ? 'Duration unknown — cannot enter the strict verified short-form feed'
      : durOk ? `${dur}s within [${effMinDuration}s, ${effMaxDuration}s]` : `Duration ${dur}s outside [${effMinDuration}s, ${effMaxDuration}s]`,
  });

  // 5. Orientation check. The YouTube Data API exposes no orientation field
  // (player dims absent, thumbnails normalized), so vertical can only be
  // confirmed for controlled assets. A Data-API-verified duration+embed
  // LEARNING_VIDEO from an admin-trusted channel carries no vertical claim;
  // its short-form status stays VERIFIED_SHORT_FORM_LEARNING_VIDEO (never
  // VERIFIED_YOUTUBE_SHORT) and orientation is recorded as unconfirmed-but-
  // waived-by-trusted-evidence instead of blocking publication.
  const trustedLearningVideo =
    effStatus === 'VERIFIED_SHORT_FORM_LEARNING_VIDEO' && permission?.evidence?.trustedChannel === true;
  const orientationOk = video.isVertical === true || trustedLearningVideo;
  checks.push({
    name: 'orientation',
    passed: orientationOk,
    reason:
      video.isVertical === true
        ? `Vertical (${video.aspectRatio || '9:16'})`
        : trustedLearningVideo
          ? 'Vertical unconfirmed via Data API (no orientation field); short-form LEARNING_VIDEO from trusted channel (duration+embed verified, no Shorts claim)'
          : 'Vertical orientation not confirmed',
  });

  // 6. Language check
  const lang = (video.language || '').toLowerCase();
  const langOk = ALLOWED_LANGUAGES.has(lang) || lang.startsWith('en');
  checks.push({
    name: 'language',
    passed: langOk,
    reason: langOk ? `Language '${lang}' supported` : `Unsupported language '${lang}'`,
  });

  // 7. Availability check
  const availOk = Boolean(availabilityCheck?.available);
  checks.push({
    name: 'availability',
    passed: availOk,
    reason: availabilityCheck?.reason || (availOk ? 'Available' : 'Unavailable'),
  });

  // 8. Duplicate detection
  const duplicate = await Video.findOne({
    sourceType: video.sourceType,
    externalId: video.externalId,
    _id: { $ne: video._id },
  }).lean();
  const noDuplicate = !duplicate;
  checks.push({
    name: 'duplicate_detection',
    passed: noDuplicate,
    reason: noDuplicate ? 'Unique (sourceType, externalId)' : `Duplicate of video ${duplicate._id}`,
  });

  // 9. Content & age suitability
  const combinedText = `${video.title || ''} ${video.description || ''}`.toLowerCase();
  const flaggedTerm = BLOCKED_TERMS.find((t) => combinedText.includes(t));
  const suitable = video.ageSuitable !== false && !flaggedTerm;
  checks.push({
    name: 'content_and_age_suitability',
    passed: suitable,
    reason: suitable ? 'Passed safety & age suitability' : `Blocked content indicator: ${flaggedTerm || 'ageSuitable=false'}`,
  });

  // 10. Classification confidence gate (never auto-approve low confidence)
  const confidence = classification ? Number(classification.confidence || 0) : 0.8;
  const highConfidence = confidence >= confidenceThreshold;
  checks.push({
    name: 'classification_confidence',
    passed: highConfidence,
    reason: highConfidence ? `Confidence ${confidence.toFixed(2)} >= ${confidenceThreshold}` : `Low confidence ${confidence.toFixed(2)} requires human review`,
  });

  // Determine recommended status
  let recommendedStatus = 'APPROVED';
  if (!notExpired) {
    recommendedStatus = 'EXPIRED';
  } else if (!availOk) {
    recommendedStatus = 'UNAVAILABLE';
  } else if (!permOk || !playbackOk || !suitable || !noDuplicate) {
    recommendedStatus = 'REJECTED';
  } else if (!sfVerified || !durOk || !orientationOk || !langOk || !highConfidence) {
    recommendedStatus = 'NEEDS_REVIEW';
  }

  const overallPassed = recommendedStatus === 'APPROVED';

  const record = await VideoValidation.create({
    video: video._id,
    overallPassed,
    recommendedStatus,
    checks,
    validatedAt: new Date(),
  });

  return { overallPassed, recommendedStatus, checks, validationId: record._id };
}

/**
 * Ensures a video returned to a student feed has APPROVED status, active permission, and is not expired.
 */
async function isVideoEligibleForStudentFeed(video) {
  if (!video || video.status !== 'APPROVED') return false;
  if (video.pipelineStatus === 'ELIGIBLE') return false; // approved but held for publication
  if (video.expiresAt && new Date(video.expiresAt) <= new Date()) return false;
  const perm = await VideoPermission.findOne({ video: video._id }).lean();
  if (!perm || !perm.permissionVerified || !perm.embedAllowed || !perm.shortFormVerified) return false;
  if (perm.licenseExpiresAt && new Date(perm.licenseExpiresAt) <= new Date()) return false;
  // Strict verified-Shorts gate (Phase 10): candidates/unknown durations never
  // enter the strict feed, and are never silently substituted for a Short.
  const cfg = getDiscoverConfig();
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

module.exports = {
  validateVideoForPublish,
  isVideoEligibleForStudentFeed,
  effectiveShortFormStatus,
};
