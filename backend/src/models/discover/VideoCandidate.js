'use strict';

const mongoose = require('mongoose');

const videoCandidateSchema = new mongoose.Schema(
  {
    sourceType: {
      type: String,
      required: true,
      enum: ['youtube', 'creator', 'licensed', 'lingrow', 'institution'],
    },
    externalId: { type: String, required: true, trim: true, maxlength: 128 },
    topicSlug: { type: String, default: '', lowercase: true, trim: true },
    rawTitle: { type: String, required: true, trim: true, maxlength: 300 },
    rawDescription: { type: String, default: '', maxlength: 5000 },
    channelTitle: { type: String, default: '', trim: true, maxlength: 150 },
    channelId: { type: String, default: '', trim: true, maxlength: 128 },
    durationSeconds: { type: Number, default: null, min: 0 },
    aspectRatio: { type: String, default: null },
    isVertical: { type: Boolean, default: null },
    language: { type: String, default: 'en', lowercase: true, trim: true },
    thumbnailUrl: { type: String, default: '' },
    publishedAt: { type: Date, default: null },
    shortFormVerificationMethod: { type: String, default: 'unverified' },
    shortFormEvidence: { type: mongoose.Schema.Types.Mixed, default: {} },
    ingestionStatus: {
      type: String,
      enum: ['QUEUED', 'PROCESSED', 'PROMOTED', 'REJECTED', 'DUPLICATE', 'ERROR'],
      default: 'QUEUED',
      index: true,
    },
    rejectionReason: { type: String, default: '' },
    discoveredAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

videoCandidateSchema.index({ sourceType: 1, externalId: 1 }, { unique: true });

module.exports = mongoose.model('DiscoverVideoCandidate', videoCandidateSchema);
