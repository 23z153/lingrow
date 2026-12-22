const mongoose = require('mongoose');
const { STATES } = require('../services/idiomSrs');

const idiomProgressSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    expression: { type: mongoose.Schema.Types.ObjectId, ref: 'IdiomPhrase', required: true, index: true },
    // Legacy 3-state summary (new/familiar/mastered). Kept in sync by the
    // route's original transition rules for backward compatibility.
    mastery: {
      type: String,
      enum: ['new', 'familiar', 'mastered'],
      default: 'new',
      index: true,
    },
    // Whispering Grove 5-state SRS model (authoritative for scheduling).
    state: {
      type: String,
      enum: STATES,
      default: 'new',
      index: true,
    },
    intervalDays: { type: Number, default: 0, min: 0 },
    streak: { type: Number, default: 0, min: 0 },
    lapses: { type: Number, default: 0, min: 0 },
    easeFactor: { type: Number, default: 2.5, min: 1.3, max: 2.8 },
    reviewCount: { type: Number, default: 0, min: 0 },
    lastConversationScore: { type: Number, default: null, min: 0, max: 100 },
    attempts: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },
    stage2Passed: { type: Boolean, default: false },
    stage3Passed: { type: Boolean, default: false },
    lastScore: { type: Number, default: 0 },
    lastPracticed: { type: Date, default: null },
    nextReviewDate: { type: Date, default: null },
    history: [
      {
        stage: { type: String, enum: ['understand', 'use', 'review', 'conversation'], required: true },
        passed: { type: Boolean, required: true },
        score: { type: Number, default: 0 },
        date: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

idiomProgressSchema.index({ user: 1, expression: 1 }, { unique: true });
idiomProgressSchema.index({ user: 1, nextReviewDate: 1 });

module.exports = mongoose.model('IdiomProgress', idiomProgressSchema);
