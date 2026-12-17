const mongoose = require('mongoose');

const passageSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    level: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'], default: 'Intermediate' },
    department: {
      type: String,
      default: 'General',
    },
    text: { type: String, required: true },
    wordCount: { type: Number, required: true },
    source: { type: String, enum: ['scraped', 'curated'], default: 'curated' },
    sourceName: { type: String, default: '' },
    sourceUrl: { type: String, default: '' },
    license: { type: String, default: '' },
    interestKeys: { type: [String], default: [], index: true },
    interestLabel: { type: String, default: '' },
    targetUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    externalKey: { type: String, default: '', index: true },
    batchDate: { type: String, default: '', index: true },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Passage', passageSchema);
