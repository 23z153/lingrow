const mongoose = require('mongoose');

// A peer practice duel session supporting both real 2-classmate anonymized sync
// and instant AI Sparring Partner fallback when no human peer is waiting.
const peerTurnSchema = new mongoose.Schema(
  {
    speakerType: { type: String, enum: ['user', 'ai'], required: true },
    speakerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    alias: { type: String, default: 'Peer' },
    text: { type: String, required: true, trim: true, maxlength: 1500 },
    wordCount: { type: Number, default: 0 },
    durationSeconds: { type: Number, default: 0 },
    grammarCorrection: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const peerSignalSchema = new mongoose.Schema(
  {
    fromId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['ready', 'offer', 'answer', 'ice', 'bye'], required: true },
    payload: { type: mongoose.Schema.Types.Mixed, default: null },
    createdAt: { type: Date, default: Date.now },
  }
);

const peerSessionSchema = new mongoose.Schema(
  {
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    roomToken: { type: String, required: true, unique: true },
    topic: { type: String, default: 'General Free Speech' },
    mode: { type: String, enum: ['human', 'ai_sparring'], default: 'human' },
    roundTarget: { type: Number, default: 6, min: 2, max: 20 },
    participantAliases: { type: Map, of: String, default: {} },
    aiPartnerAlias: { type: String, default: 'Nova-AI (Anonymized)' },
    promptCards: { type: [String], default: [] },
    turns: { type: [peerTurnSchema], default: [] },
    signals: { type: [peerSignalSchema], default: [] },
    status: { type: String, enum: ['waiting', 'active', 'ended'], default: 'waiting' },
    voiceAnonymized: { type: Boolean, default: true },
    startedAt: Date,
    endedAt: Date,
    durationSeconds: Number,
    evaluation: {
      overall: { type: Number, default: null },
      fluency: { type: Number, default: null },
      vocabulary: { type: Number, default: null },
      coherence: { type: Number, default: null },
      turnTaking: { type: Number, default: null },
      summary: { type: String, default: '' },
      strengths: { type: [String], default: [] },
      improvements: { type: [String], default: [] },
      weakWordsDetected: { type: [String], default: [] },
      evaluator: { type: String, default: 'heuristic' },
    },
    xpAwardedBy: { type: Map, of: Number, default: {} },
    ratings: [
      {
        from: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        score: { type: Number, min: 1, max: 5 },
        comment: { type: String, default: '', maxlength: 400 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

peerSessionSchema.index({ participants: 1, createdAt: -1 });

module.exports = mongoose.model('PeerSession', peerSessionSchema);
