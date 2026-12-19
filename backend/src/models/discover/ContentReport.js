'use strict';

const mongoose = require('mongoose');

const contentReportSchema = new mongoose.Schema(
  {
    video: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DiscoverVideo',
      required: true,
      index: true,
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reason: {
      type: String,
      required: true,
      enum: [
        'inappropriate_content',
        'misleading_or_inaccurate',
        'not_short_form',
        'wrong_language',
        'playback_broken',
        'copyright_or_permission',
        'other',
      ],
    },
    details: { type: String, default: '', maxlength: 500 },
    status: {
      type: String,
      enum: ['OPEN', 'RESOLVED', 'DISMISSED'],
      default: 'OPEN',
      index: true,
    },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resolvedAt: { type: Date, default: null },
    resolutionNote: { type: String, default: '', maxlength: 400 },
  },
  { timestamps: true }
);

contentReportSchema.index({ video: 1, reporter: 1, status: 1 });

module.exports = mongoose.model('DiscoverContentReport', contentReportSchema);
