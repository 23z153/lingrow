const mongoose = require('mongoose');

const liveDebateTurnSchema = new mongoose.Schema(
  {
    round: { type: Number, required: true, min: 1, max: 3 },
    roundName: { type: String, enum: ['opening', 'rebuttal', 'closing'], required: true },
    speakerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    stance: { type: String, enum: ['for', 'against'], required: true },
    alias: { type: String, default: 'Challenger' },
    text: { type: String, required: true, trim: true, maxlength: 2500 },
    wordCount: { type: Number, default: 0 },
    durationSeconds: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const liveDebateSignalSchema = new mongoose.Schema({
  fromId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['ready', 'offer', 'answer', 'ice', 'bye'], required: true },
  payload: { type: mongoose.Schema.Types.Mixed, default: null },
  createdAt: { type: Date, default: Date.now },
});

const liveDebateMatchSchema = new mongoose.Schema(
  {
    topic: { type: mongoose.Schema.Types.ObjectId, ref: 'DebateTopic', default: null },
    topicTitle: { type: String, required: true, trim: true },
    topicContext: { type: String, default: '' },
    department: { type: String, default: 'General' },
    keyTerms: [{ term: String, meaning: String }],
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
    stances: { type: Map, of: String, default: {} }, // userId -> 'for' | 'against'
    aliases: { type: Map, of: String, default: {} }, // userId -> anonymous dragon call-sign
    roomToken: { type: String, required: true, unique: true },
    status: { type: String, enum: ['active', 'ended'], default: 'active', index: true },
    voiceAnonymized: { type: Boolean, default: true },
    turns: { type: [liveDebateTurnSchema], default: [] },
    signals: { type: [liveDebateSignalSchema], default: [] },
    verdict: {
      forScore: { type: Number, default: null },
      againstScore: { type: Number, default: null },
      winnerStance: { type: String, enum: ['for', 'against', 'tie', null], default: null },
      judgeReason: { type: String, default: '' },
      forSummary: { type: String, default: '' },
      againstSummary: { type: String, default: '' },
      forRubric: { type: mongoose.Schema.Types.Mixed, default: null },
      againstRubric: { type: mongoose.Schema.Types.Mixed, default: null },
      judgedAt: { type: Date, default: null },
    },
    xpAwardedBy: { type: Map, of: Number, default: {} },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date, default: null },
    durationSeconds: { type: Number, default: 0 },
  },
  { timestamps: true }
);

liveDebateMatchSchema.index({ participants: 1, createdAt: -1 });

module.exports = mongoose.model('LiveDebateMatch', liveDebateMatchSchema);
