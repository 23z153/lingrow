const mongoose = require('mongoose');

const vocabularyWordSchema = new mongoose.Schema(
  {
    word: { type: String, required: true, trim: true },
    normalizedWord: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    pronunciation: { type: String, default: '' },
    phonetic: { type: String, required: true, trim: true },
    syllabification: { type: String, default: '' },
    partOfSpeech: { type: String, required: true, lowercase: true, trim: true, default: 'vocabulary' },
    meaning: { type: String, required: true, trim: true },
    explanation: { type: String, required: true, trim: true },
    usageContext: { type: String, required: true, trim: true },
    exampleSentence: { type: String, required: true, trim: true },
    synonyms: [{ type: String, trim: true }],
    antonyms: [{ type: String, trim: true }],
    sourceName: { type: String, required: true, trim: true },
    sourceUrl: { type: String, required: true, trim: true },
    licenseInformation: { type: String, required: true, trim: true },
    poolVersion: { type: Number, default: 1, index: true },
    qualityScore: { type: Number, default: 100 },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

vocabularyWordSchema.index({ active: 1, poolVersion: 1, _id: 1 });

module.exports = mongoose.model('VocabularyWord', vocabularyWordSchema);
