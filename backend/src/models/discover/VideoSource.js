'use strict';

const mongoose = require('mongoose');

const videoSourceSchema = new mongoose.Schema(
  {
    sourceType: {
      type: String,
      required: true,
      unique: true,
      enum: ['youtube', 'creator', 'licensed', 'lingrow', 'institution'],
    },
    displayName: { type: String, required: true, trim: true, maxlength: 100 },
    isActive: { type: Boolean, default: true, index: true },
    capabilities: {
      supportsDiscovery: { type: Boolean, default: false },
      supportsCaptions: { type: Boolean, default: false },
      supportsEmbed: { type: Boolean, default: true },
      requiresApiKey: { type: Boolean, default: false },
    },
    rateLimitPerMinute: { type: Number, default: 30, min: 1, max: 600 },
    dailyQuotaLimit: { type: Number, default: 10000, min: 1 },
    quotaUsedToday: { type: Number, default: 0, min: 0 },
    quotaResetAt: { type: Date, default: null },
    scheduleIntervalMs: { type: Number, default: 4 * 60 * 60 * 1000 },
    nextScheduledRun: { type: Date, default: null },
    lastRunAt: { type: Date, default: null },
    lastStatus: {
      type: String,
      enum: ['idle', 'running', 'success', 'failed', 'unconfigured'],
      default: 'idle',
    },
    lastError: { type: String, default: '' },
    consecutiveFailures: { type: Number, default: 0 },
    // NOTE: Secrets/API keys are NEVER stored here; they live exclusively in environment variables.
    envKeyName: { type: String, default: '' },
    notes: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: true }
);

videoSourceSchema.index({ sourceType: 1, nextScheduledRun: 1 });

module.exports = mongoose.model('DiscoverVideoSource', videoSourceSchema);
