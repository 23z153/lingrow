const mongoose = require('mongoose');
const crypto = require('crypto');

const examQuestionSchema = new mongoose.Schema(
  {
    slotId: {
      type: String,
      required: true,
      default: () => crypto.randomBytes(6).toString('hex'),
    },
    sourceType: {
      type: String,
      enum: ['bank', 'custom'],
      required: true,
    },
    topicId: {
      type: Number,
      default: null,
    },
    topicTitle: {
      type: String,
      default: '',
      trim: true,
    },
    topicMongoId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GrammarTopic',
      default: null,
    },
    sourceQuestionId: {
      type: String,
      default: null,
    },
    text: {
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
      required: [true, 'A correct answer index (0-3) is required for every question.'],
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
    marks: {
      type: Number,
      default: 1,
      min: 0,
    },
  },
  { _id: false }
);

const examSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Exam title is required'],
      trim: true,
      maxlength: 200,
    },
    instructions: {
      type: String,
      default: '',
      trim: true,
      maxlength: 4000,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    audience: {
      targetType: {
        type: String,
        enum: ['all', 'classes', 'students', 'mixed'],
        default: 'all',
      },
      classIds: {
        type: [String],
        default: [],
      },
      studentIds: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      ],
    },
    settings: {
      durationMinutes: {
        type: Number,
        required: true,
        min: 1,
        max: 300,
        default: 30,
      },
      passMark: {
        type: Number,
        min: 0,
        max: 100,
        default: null,
      },
      defaultMarksPerQuestion: {
        type: Number,
        min: 0.25,
        default: 1,
      },
      negativeMarking: {
        enabled: { type: Boolean, default: false },
        penalty: { type: Number, default: 0.25, min: 0 },
      },
      shuffleQuestions: { type: Boolean, default: false },
      shuffleOptions: { type: Boolean, default: false },
      lateJoinPolicy: {
        mode: {
          type: String,
          enum: ['full_capped', 'strict_window'],
          default: 'full_capped',
        },
        windowMinutes: {
          type: Number,
          min: 1,
          default: null,
        },
      },
      showOneAtATime: { type: Boolean, default: true },
      showClassAverageToStudents: { type: Boolean, default: true },
      captureIntegritySignals: { type: Boolean, default: true },
    },
    questions: {
      type: [examQuestionSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'live', 'closed'],
      default: 'draft',
      index: true,
    },
    scheduledStartAt: {
      type: Date,
      default: null,
      index: true,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    endsAt: {
      type: Date,
      default: null,
      index: true,
    },
    closedAt: {
      type: Date,
      default: null,
    },
    snapshotFrozenAt: {
      type: Date,
      default: null,
    },
    resultsPolicy: {
      mode: {
        type: String,
        enum: ['immediate', 'after_close', 'scheduled', 'manual'],
        default: 'after_close',
      },
      releaseAt: {
        type: Date,
        default: null,
      },
    },
    resultsReleasedAt: {
      type: Date,
      default: null,
    },
    resultsManuallyHidden: {
      type: Boolean,
      default: false,
    },
    xpAwardedPerCompletion: {
      type: Number,
      default: 50,
      min: 0,
    },
  },
  { timestamps: true }
);

examSchema.index({ status: 1, scheduledStartAt: 1 });
examSchema.index({ status: 1, endsAt: 1 });
examSchema.index({ 'resultsPolicy.mode': 1, 'resultsPolicy.releaseAt': 1, resultsReleasedAt: 1 });

module.exports = mongoose.model('Exam', examSchema);
