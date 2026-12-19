'use strict';

const mongoose = require('mongoose');

const validationCheckSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    passed: { type: Boolean, required: true },
    reason: { type: String, default: '' },
    evidence: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const videoValidationSchema = new mongoose.Schema(
  {
    video: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DiscoverVideo',
      required: true,
      index: true,
    },
    overallPassed: { type: Boolean, required: true },
    recommendedStatus: {
      type: String,
      enum: ['APPROVED', 'NEEDS_REVIEW', 'REJECTED', 'UNAVAILABLE', 'EXPIRED'],
      required: true,
    },
    checks: { type: [validationCheckSchema], default: [] },
    validatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DiscoverVideoValidation', videoValidationSchema);
