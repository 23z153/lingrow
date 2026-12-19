'use strict';

const mongoose = require('mongoose');

const userInterestSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    interests: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 40,
        message: 'Maximum 40 interests allowed',
      },
    },
    englishLevel: {
      type: String,
      enum: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'Beginner', 'Intermediate', 'Advanced'],
      default: 'B1',
    },
    learningGoals: {
      type: [String],
      enum: [
        'vocabulary',
        'listening',
        'pronunciation',
        'speaking',
        'grammar',
        'interview_prep',
        'public_speaking',
        'everyday_english',
      ],
      default: ['vocabulary', 'listening'],
    },
    preferredLanguage: {
      type: String,
      default: 'en',
      lowercase: true,
      trim: true,
      maxlength: 10,
    },
    // Balance between interest-based videos (0.70 = 70%) and English-learning videos (30%)
    interestRatio: {
      type: Number,
      min: 0,
      max: 1,
      default: 0.7,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DiscoverUserInterest', userInterestSchema);
