const mongoose = require('mongoose');

const glossaryEntrySchema = new mongoose.Schema(
  {
    word: { type: String, required: true, trim: true, lowercase: true },
    meaning: { type: String, required: true, trim: true },
    phonetic: { type: String, default: '', trim: true },
    partOfSpeech: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const readingQuestionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: [
        'main_idea',
        'detail',
        'inference',
        'vocab_in_context',
        'tf_ng',
        'tone_purpose',
      ],
      required: true,
    },
    prompt: {
      type: String,
      required: true,
      trim: true,
    },
    options: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) =>
          Array.isArray(arr) &&
          arr.length === 4 &&
          arr.every((o) => typeof o === 'string' && o.trim().length > 0),
        message: 'Each question must have exactly 4 non-empty options.',
      },
    },
    correctIndex: {
      type: Number,
      required: [true, 'A correct answer index (0-3) is required.'],
      min: 0,
      max: 3,
      validate: {
        validator: Number.isInteger,
        message: 'correctIndex must be an integer between 0 and 3.',
      },
    },
    explanation: {
      type: String,
      default: '',
      trim: true,
    },
    targetWord: {
      type: String,
      default: '',
      trim: true,
      lowercase: true,
    },
  },
  { _id: false }
);

const flagEntrySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, default: '', trim: true, maxlength: 400 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const readingPassageSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    body: {
      type: String,
      required: true,
      trim: true,
    },
    interestKeys: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one interest key is required.',
      },
      index: true,
    },
    subtopic: {
      type: String,
      default: '',
      trim: true,
    },
    tier: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      index: true,
    },
    cefr: {
      type: String,
      enum: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
      required: true,
      index: true,
    },
    wordCount: {
      type: Number,
      required: true,
      min: 1,
    },
    readability: {
      fleschKincaid: { type: Number, default: 0 },
      avgSentenceLength: { type: Number, default: 0 },
    },
    glossary: {
      type: [glossaryEntrySchema],
      default: [],
    },
    questions: {
      type: [readingQuestionSchema],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 4 && arr.length <= 6,
        message: 'Each reading passage must have between 4 and 6 questions.',
      },
    },
    source: {
      type: String,
      enum: ['curated', 'ai_generated'],
      default: 'curated',
      index: true,
    },
    verified: {
      type: Boolean,
      default: true,
    },
    needsReview: {
      type: Boolean,
      default: false,
      index: true,
    },
    status: {
      type: String,
      enum: ['draft', 'approved', 'retired'],
      default: 'approved',
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    qualityStats: {
      timesRead: { type: Number, default: 0, min: 0 },
      averageScore: { type: Number, default: 0, min: 0, max: 100 },
      flagCount: { type: Number, default: 0, min: 0 },
      thumbsUp: { type: Number, default: 0, min: 0 },
      thumbsDown: { type: Number, default: 0, min: 0 },
    },
    flags: {
      type: [flagEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

readingPassageSchema.index({ status: 1, tier: 1, interestKeys: 1 });
readingPassageSchema.index({ status: 1, source: 1, needsReview: 1 });

module.exports = mongoose.model('ReadingPassage', readingPassageSchema);
