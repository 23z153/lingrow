'use strict';

const router = require('express').Router();
const mongoose = require('mongoose');
const { requireAuth } = require('../middleware/auth');
const PeerSession = require('../models/PeerSession');
const { sanitizeText } = require('../services/interestTaxonomyService');
const {
  serializePeerSessionForUser,
  extractSignalsForUser,
  assertParticipant,
  joinQueue,
  getQueueStatus,
  leaveQueue,
  switchQueueToAi,
  recordPeerTurn,
  pushPeerSignal,
  endPeerDuelSession,
} = require('../services/peerService');

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(String(id || ''));
}

// POST /api/peer/queue — Join real 1v1 matchmaking queue or start instant AI Sparring Duel
router.post('/queue', requireAuth, async (req, res) => {
  try {
    const { topic, mode } = req.body || {};
    const resolvedMode = mode === 'ai_sparring' ? 'ai_sparring' : 'human';
    const result = await joinQueue({ user: req.user, topic, mode: resolvedMode });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/peer/queue/status — Poll while waiting to see if a classmate matched
router.get('/queue/status', requireAuth, async (req, res) => {
  try {
    const status = await getQueueStatus({ user: req.user });
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/peer/queue/leave — Cancel waiting queue
router.post('/queue/leave', requireAuth, (req, res) => {
  res.json(leaveQueue({ user: req.user }));
});

// POST /api/peer/queue/switch-ai — Convert waiting queue wait into an instant anonymized AI Duel
router.post('/queue/switch-ai', requireAuth, async (req, res) => {
  try {
    const { topic } = req.body || {};
    const result = await switchQueueToAi({ user: req.user, topic });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/peer/sessions/me — Student's past and active peer duel sessions
router.get('/sessions/me', requireAuth, async (req, res) => {
  try {
    const sessions = await PeerSession.find({ participants: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30);
    res.json(sessions.map((s) => serializePeerSessionForUser(s, req.user._id)));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/peer/sessions/:id — Poll active duel room state, turns & incoming WebRTC signals
router.get('/sessions/:id', requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid session ID.' });
    }
    const session = await PeerSession.findById(req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (!assertParticipant(session, req.user._id)) {
      return res.status(403).json({ error: 'Access denied to this peer duel.' });
    }
    const sinceSignalId = req.query.sinceSignalId ? String(req.query.sinceSignalId).trim() : null;
    res.json({
      session: serializePeerSessionForUser(session, req.user._id),
      signals: extractSignalsForUser(session, req.user._id, sinceSignalId),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/peer/sessions/:id/signal — Relay WebRTC SDP offer/answer & ICE candidates
router.post('/sessions/:id/signal', requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid session ID.' });
    }
    const session = await PeerSession.findById(req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (!assertParticipant(session, req.user._id)) {
      return res.status(403).json({ error: 'Access denied to this peer duel.' });
    }
    const { type, payload } = req.body || {};
    const out = await pushPeerSignal({ session, user: req.user, type, payload });
    res.status(201).json(out);
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

// POST /api/peer/sessions/:id/turn — Submit a spoken/typed conversational turn (triggers AI reply in ai_sparring mode)
router.post('/sessions/:id/turn', requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid session ID.' });
    }
    const session = await PeerSession.findById(req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (!assertParticipant(session, req.user._id)) {
      return res.status(403).json({ error: 'Access denied to this peer duel.' });
    }
    if (session.status !== 'active') {
      return res.status(400).json({ error: 'Peer duel has already ended.' });
    }

    const { text, durationSeconds } = req.body || {};
    const out = await recordPeerTurn({
      session,
      user: req.user,
      text,
      durationSeconds,
    });
    res.status(201).json(out);
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

// POST /api/peer/sessions/:id/end — Complete duel, evaluate speech rubric, award server XP & WeakWords
router.post('/sessions/:id/end', requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid session ID.' });
    }
    const session = await PeerSession.findById(req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (!assertParticipant(session, req.user._id)) {
      return res.status(403).json({ error: 'Access denied to this peer duel.' });
    }

    const out = await endPeerDuelSession({ session, user: req.user });
    res.json(out);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/peer/sessions/:id/rate — Submit post-duel partner feedback rating (1-5 stars)
router.post('/sessions/:id/rate', requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid session ID.' });
    }
    const session = await PeerSession.findById(req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (!assertParticipant(session, req.user._id)) {
      return res.status(403).json({ error: 'Access denied to this peer duel.' });
    }

    const rawScore = Number(req.body?.score);
    if (!Number.isInteger(rawScore) || rawScore < 1 || rawScore > 5) {
      return res.status(400).json({ error: 'score must be an integer between 1 and 5.' });
    }
    const comment = sanitizeText(req.body?.comment || '', 400);

    const existingIdx = (session.ratings || []).findIndex(
      (r) => String(r.from) === String(req.user._id)
    );
    if (existingIdx >= 0) {
      session.ratings[existingIdx].score = rawScore;
      session.ratings[existingIdx].comment = comment;
    } else {
      session.ratings.push({ from: req.user._id, score: rawScore, comment, createdAt: new Date() });
    }

    await session.save();
    res.json({ session: serializePeerSessionForUser(session, req.user._id) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
