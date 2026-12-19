'use strict';

const mongoose = require('mongoose');

const VIDEO_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'NEEDS_REVIEW',
  'UNAVAILABLE',
  'EXPIRED',
];

const videoSchema = new mongoose.Schema(
  {
    sourceType: {
      type: String,
      required: true,
      enum: ['youtube', 'creator', 'licensed', 'lingrow', 'institution'],
    },
    externalId: { type: String, required: true, trim: true, maxlength: 128 },
    status: {
      type: String,
      required: true,
      enum: VIDEO_STATUSES,
      default: 'PENDING',
      index: true,
    },
    playbackType: {
      type: String,
      required: true,
      enum: ['youtube_iframe', 'html5_video', 'licensed_stream'],
      default: 'youtube_iframe',
    },
    // Safe public playback reference (e.g. YouTube videoId or authorized relative/CDN media URL)
    playbackRef: { type: String, required: true, trim: true, maxlength: 500 },
    title: { type: String, required: true, trim: true, maxlength: 220 },
    description: { type: String, default: '', maxlength: 2000 },
    creatorName: { type: String, default: 'LinGrow Creator', trim: true, maxlength: 120 },
    thumbnailUrl: { type: String, default: '', maxlength: 500 },
    // 0 is the explicit "duration unknown" sentinel (e.g. RSS-discovered videos).
    durationSeconds: { type: Number, required: true, min: 0, max: 300 },
    aspectRatio: { type: String, default: '9:16' },
    isVertical: { type: Boolean, default: true },
    language: { type: String, default: 'en', lowercase: true, trim: true, index: true },
    mainCategory: { type: String, required: true, lowercase: true, trim: true, index: true },
    subcategories: [{ type: String, lowercase: true, trim: true }],
    tags: [{ type: String, lowercase: true, trim: true }],
    isEnglishLearning: { type: Boolean, default: false, index: true },
    // Honest short-form taxonomy (Phase 10). Null on legacy documents: the
    // effective status is then derived from permission evidence at read time.
    shortFormStatus: {
      type: String,
      enum: [
        'VERIFIED_SHORT',
        'VERIFIED_YOUTUBE_SHORT',
        'VERIFIED_SHORT_FORM_LEARNING_VIDEO',
        'SHORT_FORM_CANDIDATE',
        'NOT_SHORT_FORM',
        'UNKNOWN_DURATION',
        'UNAVAILABLE',
        null,
      ],
      default: null,
      index: true,
    },
    // Automated pipeline lifecycle, kept separate from the legacy `status`
    // enum that moderation/feed code already understands.
    pipelineStatus: {
      type: String,
      enum: ['DISCOVERED', 'PROCESSING', 'CLASSIFIED', 'ELIGIBLE', 'PUBLISHED', 'QUARANTINED', 'REJECTED', 'EXPIRED', 'UNAVAILABLE'],
      default: 'DISCOVERED',
      index: true,
    },
    // Primary 60:40 allocation pool. Exactly one per published video.
    allocationCategory: { type: String, enum: ['INTEREST', 'ENGLISH', null], default: null, index: true },
    orientationVerified: { type: Boolean, default: false },
    englishLevel: {
      type: String,
      enum: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
      default: 'B1',
    },
    learningGoals: [{ type: String, lowercase: true, trim: true }],
    hasAuthorizedTranscript: { type: Boolean, default: false },
    transcript: { type: String, default: '', maxlength: 8000 },
    qualityScore: { type: Number, min: 0, max: 1, default: 0.75 },
    ageSuitable: { type: Boolean, default: true },
    likeCount: { type: Number, default: 0, min: 0 },
    saveCount: { type: Number, default: 0, min: 0 },
    viewCount: { type: Number, default: 0, min: 0 },
    reportCount: { type: Number, default: 0, min: 0 },
    publishedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    sourceChannelId: { type: String, default: '', trim: true, maxlength: 64 },
    autoApprovedAt: { type: Date, default: null },
    autoApprovalReason: { type: String, default: '', maxlength: 300 },
    rejectionReason: { type: String, default: '', maxlength: 400 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

videoSchema.index({ sourceType: 1, externalId: 1 }, { unique: true });
videoSchema.index({ status: 1, mainCategory: 1, language: 1 });
videoSchema.index({ status: 1, isEnglishLearning: 1, publishedAt: -1 });
videoSchema.index({ status: 1, shortFormStatus: 1, publishedAt: -1 });
videoSchema.index({ status: 1, allocationCategory: 1, publishedAt: -1 });
videoSchema.index({ status: 1, language: 1, pipelineStatus: 1, publishedAt: -1 });

videoSchema.statics.STATUSES = VIDEO_STATUSES;

module.exports = mongoose.model('DiscoverVideo', videoSchema);
