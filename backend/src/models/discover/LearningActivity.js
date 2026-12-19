'use strict';

const mongoose = require('mongoose');

const vocabItemSchema = new mongoose.Schema(
  {
    word: { type: String, required: true, trim: true },
    partOfSpeech: { type: String, default: 'noun' },
    meaning: { type: String, required: true },
    example: { type: String, default: '' },
    phonetic: { type: String, default: '' },
  },
  { _id: false }
);

const sentencePatternSchema = new mongoose.Schema(
  {
    pattern: { type: String, required: true },
    explanation: { type: String, required: true },
    example: { type: String, required: true },
  },
  { _id: false }
);

const quizQuestionSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    prompt: { type: String, required: true },
    options: { type: [String], required: true, validate: (v) => v.length >= 2 },
    correctIndex: { type: Number, required: true, min: 0 },
    explanation: { type: String, default: '' },
    kind: { type: String, enum: ['vocabulary', 'comprehension', 'grammar'], default: 'vocabulary' },
  },
  { _id: false }
);

const learningActivitySchema = new mongoose.Schema(
  {
    video: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DiscoverVideo',
      required: true,
      unique: true,
    },
    sourceBasis: {
      type: String,
      enum: ['authorized_transcript', 'topic_based'],
      default: 'topic_based',
    },
    vocabulary: { type: [vocabItemSchema], default: [] },
    sentencePatterns: { type: [sentencePatternSchema], default: [] },
    listeningPrompt: {
      question: { type: String, default: '' },
      guidance: { type: String, default: '' },
    },
    pronunciationWords: [{ type: String, trim: true }],
    speakingPrompt: { type: String, default: '' },
    quizQuestions: { type: [quizQuestionSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DiscoverLearningActivity', learningActivitySchema);
