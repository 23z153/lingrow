const mongoose = require('mongoose');

const interestCategorySchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    icon: {
      type: String,
      default: '📘',
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 280,
    },
    subtopics: {
      type: [String],
      default: [],
    },
    keywords: {
      type: [String],
      default: [],
    },
    adjacentKeys: {
      type: [String],
      default: [],
    },
    order: {
      type: Number,
      default: 0,
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('InterestCategory', interestCategorySchema);
