'use strict';

const mongoose = require('mongoose');

const videoInteractionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    video: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DiscoverVideo',
      required: true,
    },
    liked: { type: Boolean, default: false },
    saved: { type: Boolean, default: false },
    notInterested: { type: Boolean, default: false },
    watchSeconds: { type: Number, default: 0, min: 0 },
    completed: { type: Boolean, default: false },
    viewCount: { type: Number, default: 0, min: 0 },
    lastInteractedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

videoInteractionSchema.index({ user: 1, video: 1 }, { unique: true });
videoInteractionSchema.index({ user: 1, lastInteractedAt: -1 });
videoInteractionSchema.index({ user: 1, saved: 1, updatedAt: -1 });

module.exports = mongoose.model('DiscoverVideoInteraction', videoInteractionSchema);
