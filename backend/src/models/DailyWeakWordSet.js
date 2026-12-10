const mongoose = require('mongoose');

const scrapedWordItemSchema = new mongoose.Schema(
  {
    word: { type: String, required: true, trim: true, lowercase: true },
    displayWord: { type: String, required: true, trim: true },
    syllabification: { type: String, default: '' },
    pronunciationGuide: { type: String, default: '' },
    phonetic: { type: String, default: '' },
    audioUrl: { type: String, default: '' },
    partOfSpeech: { type: String, default: 'noun' },
    meaning: { type: String, required: true },
    exampleSentence: { type: String, default: '' },
    source: { type: String, default: 'Internet Dictionary' },
  },
  { _id: true }
);

const dailyWeakWordSetSchema = new mongoose.Schema(
  {
    dateStr: { type: String, required: true, unique: true, index: true }, // YYYY-MM-DD
    words: [scrapedWordItemSchema],
    sourceType: { type: String, enum: ['scraped', 'mixed', 'curated'], default: 'scraped' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DailyWeakWordSet', dailyWeakWordSetSchema);
