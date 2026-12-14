const mongoose = require('mongoose');

const quizQuestionSchema = new mongoose.Schema(
  {
    wordId: { type: mongoose.Schema.Types.ObjectId, ref: 'VocabularyWord', required: true },
    word: { type: String, required: true },
    type: {
      type: String,
      enum: ['meaning', 'fill_blank', 'usage', 'synonym', 'context'],
      required: true,
    },
    typeLabel: { type: String, required: true },
    prompt: { type: String, required: true },
    options: {
      type: [String],
      validate: [(arr) => Array.isArray(arr) && arr.length === 4, 'Each question must have 4 options'],
    },
    correctIndex: { type: Number, required: true, min: 0, max: 3 },
    explanation: { type: String, required: true },
  },
  { _id: false }
);

const quizAnswerResultSchema = new mongoose.Schema(
  {
    questionIndex: { type: Number, required: true },
    wordId: { type: mongoose.Schema.Types.ObjectId, ref: 'VocabularyWord', required: true },
    word: { type: String, required: true },
    selectedOption: { type: Number, required: true },
    correctIndex: { type: Number, required: true },
    isCorrect: { type: Boolean, required: true },
    explanation: { type: String, required: true },
  },
  { _id: false }
);

const dailyVocabularyAssignmentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    assignmentDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    }, // YYYY-MM-DD
    rotationCycle: { type: Number, required: true, min: 0 },
    cycleDay: { type: Number, required: true, min: 0, max: 5 },
    poolVersion: { type: Number, default: 1 },
    cohortSize: { type: Number, default: 6 },
    slotIndex: { type: Number, default: 0 },
    assignedWordIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'VocabularyWord' }],
      validate: [(arr) => Array.isArray(arr) && arr.length === 5, 'Exactly 5 assigned words are required'],
    },
    status: {
      type: String,
      enum: ['assigned', 'in_progress', 'completed'],
      default: 'assigned',
    },
    viewedWords: [{ type: mongoose.Schema.Types.ObjectId, ref: 'VocabularyWord' }],
    completedWords: [{ type: mongoose.Schema.Types.ObjectId, ref: 'VocabularyWord' }],
    quizQuestions: [quizQuestionSchema],
    quizAttemptId: { type: mongoose.Schema.Types.ObjectId, default: null },
    quizResult: {
      submittedAt: { type: Date, default: null },
      answers: [Number],
      score: { type: Number, default: null },
      correctCount: { type: Number, default: null },
      totalQuestions: { type: Number, default: 5 },
      xpAwarded: { type: Number, default: 0 },
      results: [quizAnswerResultSchema],
    },
    xpAwarded: { type: Number, default: 0 },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

dailyVocabularyAssignmentSchema.index({ userId: 1, assignmentDate: 1 }, { unique: true });
dailyVocabularyAssignmentSchema.index({ userId: 1, rotationCycle: 1 });
dailyVocabularyAssignmentSchema.index({ assignmentDate: 1 });

module.exports = mongoose.model('DailyVocabularyAssignment', dailyVocabularyAssignmentSchema);
