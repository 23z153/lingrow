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
  },
  { timestamps: true }
);

weakWordDailyProgressSchema.index({ userId: 1, dateStr: 1 }, { unique: true });

module.exports = mongoose.model('WeakWordDailyProgress', weakWordDailyProgressSchema);
