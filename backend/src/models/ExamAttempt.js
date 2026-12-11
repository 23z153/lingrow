const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema(
  {
    questionIndex: { type: Number, required: true, min: 0 },
    selectedIndex: { type: Number, default: null },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const perQuestionResultSchema = new mongoose.Schema(
  {
    questionIndex: { type: Number, required: true },
    selectedIndex: { type: Number, default: null },
    correctIndex: { type: Number, required: true },
    isCorrect: { type: Boolean, required: true },
    marksEarned: { type: Number, required: true },
  },
  { _id: false }
);

const integrityEventSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['tab_blur', 'fullscreen_exit'], required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const examAttemptSchema = new mongoose.Schema(
  {
    examId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exam',
      required: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['in_progress', 'submitted'],
      default: 'in_progress',
      index: true,
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    deadlineAt: {
      type: Date,
      required: true,
      index: true,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    autoSubmitted: {
      type: Boolean,
      default: false,
    },
    timeTakenSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },
    questionOrder: {
      type: [Number],
      default: [],
    },
    optionOrders: {
      type: [[Number]],
      default: [],
    },
    answers: {
      type: [answerSchema],
      default: [],
    },
    flagged: {
      type: [Number],
      default: [],
    },
    integrityEvents: {
      tabBlurCount: { type: Number, default: 0, min: 0 },
      fullscreenExitCount: { type: Number, default: 0, min: 0 },
      events: { type: [integrityEventSchema], default: [] },
    },
    score: {
      type: Number,
      default: 0,
    },
    maxScore: {
      type: Number,
      default: 0,
    },
    percentage: {
      type: Number,
      default: 0,
    },
    passed: {
      type: Boolean,
      default: null,
    },
    xpAwarded: {
      type: Number,
      default: 0,
    },
    perQuestionResult: {
      type: [perQuestionResultSchema],
      default: [],
    },
  },
  { timestamps: true }
);

// Strictly enforce one attempt per student per exam
examAttemptSchema.index({ examId: 1, studentId: 1 }, { unique: true });
examAttemptSchema.index({ examId: 1, status: 1 });
examAttemptSchema.index({ status: 1, deadlineAt: 1 });

module.exports = mongoose.model('ExamAttempt', examAttemptSchema);
