const mongoose = require('mongoose');

const weakWordDailyProgressSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    dateStr: {
      type: String,
      required: true,
      index: true,
    }, // YYYY-MM-DD
    completedWords: [
      {
        type: String,
        lowercase: true,
        trim: true,
      },
    ],
    xpEarnedToday: {
      type: Number,
      default: 0,
      min: 0,
    },
    assessmentCompleted: {
      type: Boolean,
      default: false,
    },
    assessmentQuestions: [
      {
        word: { type: String, required: true },
        type: { type: String, required: true },
        typeLabel: { type: String, required: true },
        prompt: { type: String, required: true },
        options: [{ type: String }],
        correctIndex: { type: Number, required: true },
        explanation: { type: String, default: '' },
      },
    ],
    assessmentResult: {
      submittedAt: { type: Date },
      answers: [{ type: Number }],
      score: { type: Number },
      correctCount: { type: Number },
      totalQuestions: { type: Number },
      xpAwarded: { type: Number },
      results: [
        {
          questionIndex: { type: Number },
          word: { type: String },
          selectedOption: { type: Number },
          correctIndex: { type: Number },
          isCorrect: { type: Boolean },
          explanation: { type: String },
        },
      ],
    },
  },
  { timestamps: true }
);

weakWordDailyProgressSchema.index({ userId: 1, dateStr: 1 }, { unique: true });

module.exports = mongoose.model('WeakWordDailyProgress', weakWordDailyProgressSchema);
