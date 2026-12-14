const mongoose = require('mongoose');

const recentActivityItemSchema = new mongoose.Schema(
  {
    type: { type: String, required: true, trim: true },
    title: { type: String, default: '', trim: true },
    xpEarned: { type: Number, default: 0 },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const dailyActivitySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    activityDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    }, // YYYY-MM-DD in student's configured timezone
    totalActivities: { type: Number, default: 0, min: 0 },
    xpEarned: { type: Number, default: 0, min: 0 },
    wordsLearned: { type: Number, default: 0, min: 0 },
    challengesCompleted: { type: Number, default: 0, min: 0 },
    activityTypes: [{ type: String, trim: true }],
    dedupeKeys: [{ type: String, trim: true }],
    recentItems: [recentActivityItemSchema],
  },
  { timestamps: true }
);

dailyActivitySchema.index({ userId: 1, activityDate: 1 }, { unique: true });
dailyActivitySchema.index({ userId: 1, activityDate: -1 });

module.exports = mongoose.model('DailyActivity', dailyActivitySchema);
