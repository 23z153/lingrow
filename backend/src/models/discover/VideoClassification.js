'use strict';

const mongoose = require('mongoose');

const videoClassificationSchema = new mongoose.Schema(
  {
    video: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DiscoverVideo',
      required: true,
      unique: true,
    },
    mainCategory: { type: String, required: true, lowercase: true, trim: true },
    subcategories: [{ type: String, lowercase: true, trim: true }],
    language: { type: String, default: 'en', lowercase: true, trim: true },
    difficulty: {
      type: String,
      enum: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
      default: 'B1',
    },
    contentType: {
      type: String,
      enum: [
        'educational', 'explainer', 'tutorial', 'discussion', 'storytelling', 'english_lesson', 'general',
        'vocabulary', 'conversation', 'pronunciation', 'science_fact', 'technology_demo', 'motivational', 'public_speaking',
      ],
      default: 'educational',
    },
    englishCategory: {
      type: String,
      enum: ['vocabulary', 'grammar', 'pronunciation', 'listening', 'conversation', 'professional_communication', 'public_speaking', 'interview_english', 'idioms', 'fluency', null],
      default: null,
    },
    englishDifficulty: {
      type: String,
      enum: ['BEGINNER', 'ELEMENTARY', 'INTERMEDIATE', 'UPPER_INTERMEDIATE', 'ADVANCED', null],
      default: null,
    },
    topicKeywords: [{ type: String, lowercase: true, trim: true }],
    learningSuitability: { type: Number, min: 0, max: 1, default: 0.7 },
    vocabularyPotential: { type: Number, min: 0, max: 1, default: 0.7 },
    listeningDifficulty: { type: Number, min: 0, max: 1, default: 0.5 },
    confidence: { type: Number, min: 0, max: 1, default: 0.75 },
    classifiedBy: {
      type: String,
      enum: ['rules', 'ollama', 'hybrid', 'admin'],
      default: 'rules',
    },
    classifiedFrom: {
      type: String,
      enum: ['metadata_only', 'authorized_transcript'],
      default: 'metadata_only',
    },
    limitationsNote: {
      type: String,
      default: 'Classified from authorized metadata only; video frames were not watched.',
    },
    modelUsed: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DiscoverVideoClassification', videoClassificationSchema);
