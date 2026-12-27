const mongoose = require('mongoose');

const quickCheckProgressSchema = new mongoose.Schema(
  {
    index: { type: Number, required: true, min: 0 },
    attempts: { type: Number, default: 0, min: 0 },
    everCorrect: { type: Boolean, default: false },
    lastSelected: { type: Number, default: null },
    answeredAt: { type: Date, default: null },
  },
  { _id: false }
);

const grammarLessonProgressSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    topic: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GrammarTopic',
      required: true,
      index: true,
    },
    maxSectionReached: { type: String, default: '' },
    sectionsVisited: { type: [String], default: [] },
    quickChecks: { type: [quickCheckProgressSchema], default: [] },
    firstAttemptScore: { type: Number, default: null },
    latestRetryScore: { type: Number, default: null },
    attemptsCount: { type: Number, default: 0, min: 0 },
    lessonVersion: { type: Number, default: null },
    skippedToTest: { type: Boolean, default: false },
  },
  { timestamps: true }
);

grammarLessonProgressSchema.index({ user: 1, topic: 1 }, { unique: true });

module.exports = mongoose.model('GrammarLessonProgress', grammarLessonProgressSchema);
