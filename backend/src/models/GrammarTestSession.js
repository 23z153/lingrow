const mongoose = require('mongoose');

/**
 * GrammarTestSession
 * Server-side record of one grammar test attempt.
 * - Tied to a user and a topic.
 * - Stores the exact question list drawn for the attempt.
 * - The first checked answer per question is locked (idempotent re-checks).
 * - Final scoring reads locked answers from here, not the browser payload.
 * - Expires after ATTEMPT_TTL_MS; expired or submitted attempts are rejected.
 */
const grammarTestSessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    topic: { type: mongoose.Schema.Types.ObjectId, ref: 'GrammarTopic', required: true, index: true },
    questions: [
      {
        questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
        optionCount: { type: Number, required: true },
        correctAnswer: { type: Number, required: true },
        explanation: { type: String, default: '' },
        selectedOption: { type: Number, default: null },
        isCorrect: { type: Boolean, default: null },
        locked: { type: Boolean, default: false },
        lockedAt: { type: Date, default: null },
      },
    ],
    status: { type: String, enum: ['in_progress', 'submitted'], default: 'in_progress', index: true },
    expiresAt: { type: Date, required: true },
    submittedAt: { type: Date, default: null },
    score: { type: Number, default: null },
    attemptRecord: { type: mongoose.Schema.Types.ObjectId, ref: 'GrammarAttempt', default: null },
  },
  { timestamps: true }
);

grammarTestSessionSchema.index({ user: 1, topic: 1, status: 1 });
grammarTestSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

grammarTestSessionSchema.statics.isExpired = function isExpired(session, now = new Date()) {
  return Boolean(session && session.expiresAt && session.expiresAt.getTime() <= now.getTime());
};

module.exports = mongoose.model('GrammarTestSession', grammarTestSessionSchema);
