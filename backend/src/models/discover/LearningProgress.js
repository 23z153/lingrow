'use strict';

const mongoose = require('mongoose');

const learningProgressSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    completedActivityKeys: { type: [String], default: [] },
    wordsLearned: { type: [String], default: [] },
    quizAttempts: { type: Number, default: 0, min: 0 },
    quizCorrect: { type: Number, default: 0, min: 0 },
    quizTotalQuestions: { type: Number, default: 0, min: 0 },
    pronunciationAttempts: { type: Number, default: 0, min: 0 },
    speakingAttempts: { type: Number, default: 0, min: 0 },
    xpEarned: { type: Number, default: 0, min: 0 },
    nextReviewAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DiscoverLearningProgress', learningProgressSchema);
