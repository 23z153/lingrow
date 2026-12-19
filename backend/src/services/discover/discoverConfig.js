'use strict';

/**
 * Central, validated configuration for automatic short-form discovery and the
 * 60:40 personalized feed (Phase 10). Every value is env-overridable with safe
 * defaults. Invalid combinations throw at load time instead of silently
 * misbehaving (spec §15: ratios must sum to 1.0).
 */

function numFromEnv(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : NaN;
}

function boolFromEnv(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  return ['1', 'true', 'yes'].includes(String(raw).trim().toLowerCase());
}

function buildConfig(env = process.env) {
  const interestRatio = env.DISCOVER_INTEREST_RATIO !== undefined && env.DISCOVER_INTEREST_RATIO !== ''
    ? Number(env.DISCOVER_INTEREST_RATIO) : 0.6;
  const englishRatio = env.DISCOVER_ENGLISH_RATIO !== undefined && env.DISCOVER_ENGLISH_RATIO !== ''
    ? Number(env.DISCOVER_ENGLISH_RATIO) : 0.4;

  if (!Number.isFinite(interestRatio) || !Number.isFinite(englishRatio)) {
    throw new Error('[discover:config] DISCOVER_INTEREST_RATIO / DISCOVER_ENGLISH_RATIO must be numeric');
  }
  if (interestRatio < 0 || interestRatio > 1 || englishRatio < 0 || englishRatio > 1) {
    throw new Error('[discover:config] ratios must be within [0, 1]');
  }
  if (Math.abs(interestRatio + englishRatio - 1) > 1e-9) {
    throw new Error(`[discover:config] interest + english ratios must sum to 1.0 (got ${interestRatio}+${englishRatio})`);
  }

  const preferredMin = env.DISCOVER_PREFERRED_MIN_DURATION_SECONDS ? Number(env.DISCOVER_PREFERRED_MIN_DURATION_SECONDS) : 15;
  const preferredMax = env.DISCOVER_PREFERRED_MAX_DURATION_SECONDS ? Number(env.DISCOVER_PREFERRED_MAX_DURATION_SECONDS) : 90;
  const maxDuration = env.DISCOVER_MAX_DURATION_SECONDS ? Number(env.DISCOVER_MAX_DURATION_SECONDS) : 180;
  if (!(preferredMin > 0 && preferredMax >= preferredMin && maxDuration >= preferredMax)) {
    throw new Error('[discover:config] duration bounds must satisfy 0 < preferredMin <= preferredMax <= maxDuration');
  }

  const confidenceThresholdRaw = env.DISCOVER_CLASSIFICATION_CONFIDENCE_THRESHOLD
    ? Number(env.DISCOVER_CLASSIFICATION_CONFIDENCE_THRESHOLD) : 0.8;
  if (!Number.isFinite(confidenceThresholdRaw) || confidenceThresholdRaw < 0 || confidenceThresholdRaw > 1) {
    throw new Error('[discover:config] DISCOVER_CLASSIFICATION_CONFIDENCE_THRESHOLD must be within [0, 1]');
  }

  const pollMinutes = env.DISCOVER_POLL_INTERVAL_MINUTES ? Number(env.DISCOVER_POLL_INTERVAL_MINUTES) : 30;
  if (!Number.isFinite(pollMinutes) || pollMinutes <= 0) {
    throw new Error('[discover:config] DISCOVER_POLL_INTERVAL_MINUTES must be > 0');
  }

  const dailyDiscoveryTargetRaw = env.DISCOVER_DAILY_TARGET !== undefined && env.DISCOVER_DAILY_TARGET !== ''
    ? Number(env.DISCOVER_DAILY_TARGET) : 1000;
  if (!Number.isFinite(dailyDiscoveryTargetRaw) || dailyDiscoveryTargetRaw < 1) {
    throw new Error('[discover:config] DISCOVER_DAILY_TARGET must be >= 1');
  }
  const dailyDiscoveryTarget = Math.min(100000, Math.floor(dailyDiscoveryTargetRaw));

  const quotaBudgetRaw = env.DISCOVER_YOUTUBE_DAILY_QUOTA_BUDGET !== undefined && env.DISCOVER_YOUTUBE_DAILY_QUOTA_BUDGET !== ''
    ? Number(env.DISCOVER_YOUTUBE_DAILY_QUOTA_BUDGET) : 8000;
  if (!Number.isFinite(quotaBudgetRaw) || quotaBudgetRaw < 0) {
    throw new Error('[discover:config] DISCOVER_YOUTUBE_DAILY_QUOTA_BUDGET must be a number >= 0 (0 = unlimited by app budget)');
  }
  const youtubeDailyQuotaBudget = Math.min(1000000, Math.floor(quotaBudgetRaw));

  const feedCandidateLimitRaw = env.DISCOVER_FEED_CANDIDATE_LIMIT !== undefined && env.DISCOVER_FEED_CANDIDATE_LIMIT !== ''
    ? Number(env.DISCOVER_FEED_CANDIDATE_LIMIT) : 600;
  if (!Number.isFinite(feedCandidateLimitRaw) || feedCandidateLimitRaw < 50) {
    throw new Error('[discover:config] DISCOVER_FEED_CANDIDATE_LIMIT must be >= 50');
  }
  const feedCandidateLimit = Math.min(5000, Math.floor(feedCandidateLimitRaw));

  const trustedMaxPagesRaw = env.DISCOVER_TRUSTED_MAX_PAGES !== undefined && env.DISCOVER_TRUSTED_MAX_PAGES !== ''
    ? Number(env.DISCOVER_TRUSTED_MAX_PAGES) : 4;
  if (!Number.isFinite(trustedMaxPagesRaw) || trustedMaxPagesRaw < 1) {
    throw new Error('[discover:config] DISCOVER_TRUSTED_MAX_PAGES must be >= 1');
  }
  const trustedMaxPagesPerRun = Math.min(50, Math.floor(trustedMaxPagesRaw));

  return Object.freeze({
    autoDiscoveryEnabled: boolFromEnv('DISCOVER_AUTO_DISCOVERY_ENABLED', true),
    youtubeRssEnabled: boolFromEnv('DISCOVER_YOUTUBE_RSS_ENABLED', true),
    youtubeDataApiEnabled: boolFromEnv('DISCOVER_YOUTUBE_DATA_API_ENABLED', false),
    teacherApprovalRequired: boolFromEnv('DISCOVER_TEACHER_APPROVAL_REQUIRED', false),
    interestRatio,
    englishRatio,
    preferredMinDurationSeconds: preferredMin,
    preferredMaxDurationSeconds: preferredMax,
    maxDurationSeconds: maxDuration,
    strictVerifiedShortsOnly: boolFromEnv('DISCOVER_STRICT_VERIFIED_SHORTS_ONLY', true),
    allowUnverifiedShortForm: boolFromEnv('DISCOVER_ALLOW_UNVERIFIED_SHORT_FORM', false),
    autoPublishEnabled: boolFromEnv('DISCOVER_AUTO_PUBLISH_ENABLED', true),
    aiClassificationEnabled: boolFromEnv('DISCOVER_AI_CLASSIFICATION_ENABLED', true),
    pollIntervalMs: Math.round(pollMinutes * 60 * 1000),
    classificationConfidenceThreshold: confidenceThresholdRaw,
    maxConcurrentJobs: Math.max(1, Math.min(10, Number(env.DISCOVER_MAX_CONCURRENT_JOBS) || 3)),
    defaultLanguage: (env.DISCOVER_DEFAULT_LANGUAGE || 'en').toLowerCase(),
    defaultRegion: (env.DISCOVER_DEFAULT_REGION || 'IN').toUpperCase(),
    dailyDiscoveryTarget,
    youtubeDailyQuotaBudget,
    feedCandidateLimit,
    trustedMaxPagesPerRun,
  });
}

// Built lazily so tests can set env before first use, and invalid env fails loudly on use.
let cached = null;
function getDiscoverConfig() {
  if (!cached) cached = buildConfig();
  return cached;
}
function _resetDiscoverConfigCache() { cached = null; }

module.exports = { buildConfig, getDiscoverConfig, _resetDiscoverConfigCache };
