const mongoose = require('mongoose');

const attemptAnswerSchema = new mongoose.Schema(
  {
    questionIndex: { type: Number, required: true, min: 0 },
    selectedIndex: { type: Number, required: true, min: 0, max: 3 },
  },
  { _id: false }
);

const perQuestionResultSchema = new mongoose.Schema(
  {
    questionIndex: { type: Number, required: true },
    type: { type: String, required: true },
    selectedIndex: { type: Number, default: null },
    correctIndex: { type: Number, required: true },
    isCorrect: { type: Boolean, required: true },
    targetWord: { type: String, default: '' },
  },
  { _id: false }
);

const readingAttemptSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    passageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ReadingPassage',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['in_progress', 'completed'],
      default: 'in_progress',
      index: true,
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    finishedAt: {
      type: Date,
      default: null,
    },
    readingTimeSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },
    wpm: {
      type: Number,
      default: 0,
      min: 0,
    },
    tierAtAttempt: {
      type: Number,
      min: 1,
      max: 5,
    },
    interestKeys: {
      type: [String],
      default: [],
    },
    answers: {
      type: [attemptAnswerSchema],
      default: [],
    },
    score: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    correctCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalQuestions: {
      type: Number,
      default: 0,
      min: 0,
    },
    perQuestionResult: {
      type: [perQuestionResultSchema],
      default: [],
    },
    lookedUpWords: {
      type: [String],
      default: [],
    },
    feedbackThumb: {
      type: String,
      enum: ['up', 'down', null],
      default: null,
    },
    xpAwarded: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

readingAttemptSchema.index({ userId: 1, status: 1, finishedAt: -1 });
readingAttemptSchema.index({ userId: 1, passageId: 1 });

module.exports = mongoose.model('ReadingAttempt', readingAttemptSchema);
