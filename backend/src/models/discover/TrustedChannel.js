'use strict';

const mongoose = require('mongoose');

/**
 * Registry of trusted YouTube channels polled via the official Atom/RSS
 * channel feed (no Data API key). One document per channel — the legacy
 * VideoSource collection is keyed by sourceType and cannot hold this.
 */
const trustedChannelSchema = new mongoose.Schema(
  {
    channelId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 64,
      validate: {
        validator: (v) => /^UC[\w-]{22}$/.test(v),
        message: 'channelId must be a valid YouTube channel ID (UC...)',
      },
    },
    displayName: { type: String, required: true, trim: true, maxlength: 150 },
    interestSlugs: [{ type: String, lowercase: true, trim: true }],
    category: { type: String, default: 'education', lowercase: true, trim: true, maxlength: 60 },
    language: { type: String, default: 'en', lowercase: true, trim: true, maxlength: 10 },
    region: { type: String, default: 'IN', trim: true, maxlength: 8 },
    isActive: { type: Boolean, default: true, index: true },
    isEnglishChannel: { type: Boolean, default: false },
    // One-time administrator trust decision for this channel. Registration via
    // the admin endpoint sets this true; it is never inferred from search.
    isTrusted: { type: Boolean, default: false },
    // Per-channel automation policy. Defaults are manual mode: every video is
    // held for administrator review until an admin explicitly enables these.
    autoApproveEnabled: { type: Boolean, default: false },
    autoPublishEnabled: { type: Boolean, default: false },
    lastSuccessfulDiscoveryAt: { type: Date, default: null },
    lastDiscoveryStatus: {
      type: String,
      enum: ['idle', 'running', 'success', 'failed', 'skipped'],
      default: 'idle',
    },
    lastDiscoveredVideoAt: { type: Date, default: null },
    // Resumable uploads pagination checkpoint (nextPageToken of the next
    // unprocessed playlistItems page). Cleared when a channel is exhausted.
    uploadsCheckpointToken: { type: String, default: '', maxlength: 512 },
    uploadsCheckpointUpdatedAt: { type: Date, default: null },
    uploadsPlaylistId: { type: String, default: '', maxlength: 64 },
    totalVerified: { type: Number, default: 0, min: 0 },
    totalAutoApproved: { type: Number, default: 0, min: 0 },
    totalPublished: { type: Number, default: 0, min: 0 },
    totalReview: { type: Number, default: 0, min: 0 },
    totalRejected: { type: Number, default: 0, min: 0 },
    pollIntervalMs: { type: Number, default: 30 * 60 * 1000, min: 60000 },
    lastPolledAt: { type: Date, default: null },
    lastSuccessAt: { type: Date, default: null },
    lastStatus: {
      type: String,
      enum: ['idle', 'running', 'success', 'failed'],
      default: 'idle',
    },
    lastError: { type: String, default: '', maxlength: 300 },
    consecutiveFailures: { type: Number, default: 0, min: 0 },
    totalDiscovered: { type: Number, default: 0, min: 0 },
    notes: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: true }
);

trustedChannelSchema.index({ isActive: 1, lastPolledAt: 1 });

module.exports = mongoose.model('DiscoverTrustedChannel', trustedChannelSchema);
