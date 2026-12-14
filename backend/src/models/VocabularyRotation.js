const mongoose = require('mongoose');

const vocabularyRotationSchema = new mongoose.Schema(
  {
    rotationDate: {
      type: String,
      required: true,
      unique: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    rotationCycle: { type: Number, required: true, min: 0 },
    poolVersion: { type: Number, default: 1 },
    reservedWordIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'VocabularyWord' }],
    allocationStatus: {
      type: String,
      enum: ['ready', 'partial', 'insufficient'],
      default: 'ready',
    },
    allocations: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        slotIndex: { type: Number, default: 0 },
        wordIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'VocabularyWord' }],
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('VocabularyRotation', vocabularyRotationSchema);
