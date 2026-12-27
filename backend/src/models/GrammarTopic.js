const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  questionId: { type: String },
  question: { type: String, required: true },
  options: [{ type: String, required: true }],
  correctAnswer: { type: Number, required: true }, // 0-based index (0, 1, 2, 3)
  explanation: { type: String, default: '' },
  source: { type: mongoose.Schema.Types.Mixed },
});

const lessonRuleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    explanation: { type: String, required: true, trim: true },
    pattern: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const lessonVisualSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      enum: ['sentenceAnatomy', 'timeline', 'positionScene', 'comparison', 'decisionFlow', 'buildingBlocks'],
    },
    data: { type: mongoose.Schema.Types.Mixed, required: true },
    alt: { type: String, required: true, trim: true },
    caption: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const lessonExampleSchema = new mongoose.Schema(
  {
    sentence: { type: String, required: true, trim: true },
    explanation: { type: String, required: true, trim: true },
    difficulty: { type: Number, enum: [1, 2, 3], default: 1 },
  },
  { _id: false }
);

const lessonMistakeSchema = new mongoose.Schema(
  {
    wrong: { type: String, required: true, trim: true },
    right: { type: String, required: true, trim: true },
    why: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const lessonQuickCheckSchema = new mongoose.Schema(
  {
    prompt: { type: String, required: true, trim: true },
    options: {
      type: [{ type: String, required: true, trim: true }],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 2 && arr.length <= 5,
        message: 'Quick check options must have between 2 and 5 choices.',
      },
    },
    answer: { type: Number, required: true, min: 0 },
    why: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const lessonSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    version: { type: Number, default: 1, min: 1 },
    readingMinutes: { type: Number, default: 4, min: 1, max: 30 },
    hook: { type: String, default: '', trim: true },
    outcomes: [{ type: String, trim: true }],
    definition: { type: String, default: '', trim: true },
    rules: [lessonRuleSchema],
    visuals: [lessonVisualSchema],
    examples: [lessonExampleSchema],
    mistakes: [lessonMistakeSchema],
    quickChecks: [lessonQuickCheckSchema],
    memoryTrick: { type: String, default: '', trim: true },
    summary: [{ type: String, trim: true }],
    publishedAt: { type: Date, default: null },
    updatedAt: { type: Date, default: null },
  },
  { _id: false }
);

const grammarTopicSchema = new mongoose.Schema(
  {
    topicId: { type: Number, index: true },
    title: { type: String, required: true },
    unit: { type: String, default: '' },
    category: {
      type: String,
      required: true,
      index: true,
    },
    level: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'], default: 'Beginner' },
    description: { type: String, default: '' },
    ruleSummary: { type: String, default: '' }, // Concise explanation card & examples
    videoUrl: { type: String, default: '' }, // Embedded Video URL (e.g. YouTube embed link)
    questionCount: { type: Number, default: 0 },
    questions: [questionSchema],
    lesson: { type: lessonSchema, default: undefined },
  },
  { timestamps: true }
);

grammarTopicSchema.index({ topicId: 1, createdAt: 1 });
grammarTopicSchema.index({ level: 1, topicId: 1 });

module.exports = mongoose.model('GrammarTopic', grammarTopicSchema);
