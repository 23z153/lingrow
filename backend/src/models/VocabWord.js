const mongoose = require('mongoose');

const vocabWordSchema = new mongoose.Schema(
  {
    word: { type: String, required: true },
    partOfSpeech: { type: String, default: 'adjective' },
    level: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      required: true,
    },
    meaning: { type: String, required: true },
    example: { type: String, required: true },

    // Optional difficulty metadata (populated during content authoring;
    // does not affect existing records if absent)
    difficultyScore: { type: Number, min: 0, max: 10 },
    collocations: [{ type: String }],
    antonyms: [{ type: String }],
    wordForms: {
      type: Map,
      of: String,
      default: {},
    },
    usageContext: { type: String },

    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('VocabWord', vocabWordSchema);
