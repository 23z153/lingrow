'use strict';

const mongoose = require('mongoose');

const feedSessionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    servedVideoIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'DiscoverVideo' }],
    // Cumulative 60:40 accounting across pages of this session (Phase 10).
    servedInterestCount: { type: Number, default: 0, min: 0 },
    servedEnglishCount: { type: Number, default: 0, min: 0 },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
      index: { expires: 0 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DiscoverFeedSession', feedSessionSchema);
