'use strict';

const crypto = require('crypto');
const PeerSession = require('../models/PeerSession');
const WeakWord = require('../models/WeakWord');
const { sanitizeText } = require('./interestTaxonomyService');
const { stripTranscriptTags } = require('./llmService');
const { detectGrammarCorrection } = require('./llm2BEngine');
const { chatCompletion, DEFAULT_FAST_MODEL } = require('./ollamaClient');
const { awardXP, maybeAwardBadge } = require('./progressService');

const CALL_SIGNS = [
  'Ember-4',
  'Cobalt-7',
  'Vesper-2',
  'Falcon-9',
  'Zephyr-5',
  'Lyric-3',
  'Aether-8',
  'Solstice-6',
];

const TOPIC_PROMPTS = {
  'Everyday Life & Personal Hobbies': [
    'What hobby or personal project has kept you excited lately, and how did you get into it?',
    'If you had an extra three free hours every weekend, how would you spend them?',
    'Share one skill you learned outside class that changed how you approach daily life.',
  ],
  'Campus Life & Student Activities': [
    'Which campus event, lab, or club taught you the most about working with teammates?',
    'What is one improvement you would suggest to make campus life more energizing?',
    'Describe a busy college week and how you kept yourself balanced.',
  ],
  'Placement Interview Practice': [
    'Tell me about a challenging technical or team problem you solved and what your role was.',
    'How do you prioritize tasks when two urgent deadlines overlap?',
    'What strength makes you a dependable teammate under pressure?',
  ],
  'General Free Speech': [
    'Describe a recent technology or book that made you think differently.',
    'Would you rather master three languages fluently or travel anywhere for a year? Why?',
    'What habit has improved your communication confidence the most?',
  ],
};

// In-memory matchmaking structures (per single Node instance)
let waitingQueue = []; // [{ userId, topic, queuedAt }]
const pendingMatchesByUser = new Map(); // userId -> sessionId (consumed on poll)

function clearPeerQueues() {
  waitingQueue = [];
  pendingMatchesByUser.clear();
}

function getPromptCardsForTopic(topic) {
  if (TOPIC_PROMPTS[topic]) return TOPIC_PROMPTS[topic];
  return [
    `Share your opening perspective on "${topic}" with one concrete example.`,
    `What misconception do people often have about "${topic}"?`,
    `Ask your partner a follow-up question to explore another angle of "${topic}".`,
  ];
}

function pickAliasesForParticipants(userIds) {
  const aliases = {};
  const shuffled = [...CALL_SIGNS].sort(() => 0.5 - Math.random());
  userIds.forEach((uid, idx) => {
    aliases[String(uid)] = shuffled[idx % shuffled.length];
  });
  return aliases;
}

function createContextualFallbackReply({ topic, studentText, turnCount }) {
  const clean = String(studentText || '').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  const snippet = words.slice(0, 6).join(' ');

  if (turnCount <= 2) {
    return `That is an interesting point${snippet ? ` about "${snippet}..."` : ''}. What specific experience shaped that view for you?`;
  }
  if (turnCount <= 4) {
    return `I see your perspective on ${topic}. How would you explain the biggest challenge someone might face with that approach?`;
  }
  return `Strong closing thought! Looking back on our conversation about ${topic}, what is the single takeaway you want listeners to remember?`;
}

async function generateAiPeerTurn({ topic, historyTurns = [], studentText, turnCount, llmFn = null }) {
  const shouldCallLlm = Boolean(llmFn) || process.env.NODE_ENV !== 'test';
  if (shouldCallLlm) {
    try {
      const fn = llmFn || chatCompletion;
      const recentDialogue = historyTurns
        .slice(-4)
        .map((t) => `${t.speakerType === 'ai' ? 'Partner' : 'Student'}: ${t.text}`)
        .join('\n');

      const res = await fn({
        model: DEFAULT_FAST_MODEL,
        messages: [
          {
            role: 'system',
            content:
              'You are an anonymized student practice partner in a 1-on-1 spoken English duel. Reply naturally in 1–2 concise sentences reacting to the student and asking one engaging follow-up question. Never mention being an AI.',
          },
          {
            role: 'user',
            content: `Topic: ${topic}\nRecent dialogue:\n${recentDialogue}\nStudent just said: "${studentText}"\nReply concisely:`,
          },
        ],
        temperature: 0.6,
        numPredict: 120,
        timeoutMs: 3500,
      });

      if (res && res.content && res.content.trim().length > 8) {
        return sanitizeText(stripTranscriptTags(res.content), 420);
      }
    } catch (_err) {
      // Fall back deterministically offline
    }
  }

  return createContextualFallbackReply({ topic, studentText, turnCount });
}

const VALID_SIGNAL_TYPES = ['ready', 'offer', 'answer', 'ice', 'bye'];

function getIceServers() {
  if (process.env.WEBRTC_ICE_SERVERS) {
    try {
      const parsed = JSON.parse(process.env.WEBRTC_ICE_SERVERS);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (_e) {}
  }
  const servers = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  ];
  if (process.env.TURN_URL) {
    servers.push({
      urls: process.env.TURN_URL,
      ...(process.env.TURN_USERNAME ? { username: process.env.TURN_USERNAME } : {}),
      ...(process.env.TURN_CREDENTIAL ? { credential: process.env.TURN_CREDENTIAL } : {}),
    });
  }
  return servers;
}

function serializePeerSessionForUser(sessionDoc, viewerUserId) {
  const s = sessionDoc.toObject ? sessionDoc.toObject({ flattenMaps: true }) : sessionDoc;
  const uid = String(viewerUserId);

  const aliasesObj = s.participantAliases instanceof Map
    ? Object.fromEntries(s.participantAliases.entries())
    : (s.participantAliases || {});

  const myAlias = aliasesObj[uid] || 'You';
  let partnerAlias = s.aiPartnerAlias || 'Nova-AI (Anonymized)';
  if (s.mode === 'human') {
    const otherEntry = Object.entries(aliasesObj).find(([id]) => id !== uid);
    partnerAlias = otherEntry ? otherEntry[1] : 'Classmate (Anonymized)';
  }

  const xpMap = s.xpAwardedBy instanceof Map
    ? Object.fromEntries(s.xpAwardedBy.entries())
    : (s.xpAwardedBy || {});

  const myRatingObj = (s.ratings || []).find((r) => String(r.from) === uid) || null;
  let webrtcRole = null;
  if (s.mode === 'human' && Array.isArray(s.participants) && s.participants.length >= 2) {
    webrtcRole = String(s.participants[0]) === uid ? 'offerer' : 'answerer';
  }

  return {
    _id: String(s._id),
    roomToken: s.roomToken,
    topic: s.topic,
    mode: s.mode,
    webrtcRole,
    iceServers: s.mode === 'human' ? getIceServers() : [],
    roundTarget: s.roundTarget || 6,
    status: s.status,
    voiceAnonymized: s.voiceAnonymized !== false,
    myAlias,
    partnerAlias,
    promptCards: s.promptCards || [],
    turns: (s.turns || []).map((t) => ({
      speakerType: t.speakerType,
      isMe: t.speakerType === 'user' && String(t.speakerId) === uid,
      alias: t.speakerType === 'ai'
        ? partnerAlias
        : String(t.speakerId) === uid
          ? `${myAlias} (You)`
          : (aliasesObj[String(t.speakerId)] || partnerAlias),
      text: t.text,
      wordCount: t.wordCount || 0,
      durationSeconds: t.durationSeconds || 0,
      grammarCorrection: String(t.speakerId) === uid ? (t.grammarCorrection || '') : '',
      createdAt: t.createdAt,
    })),
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    durationSeconds: s.durationSeconds || 0,
    evaluation: s.evaluation && s.evaluation.overall != null ? s.evaluation : null,
    myXpEarned: xpMap[uid] || 0,
    myRating: myRatingObj ? { score: myRatingObj.score, comment: myRatingObj.comment } : null,
    createdAt: s.createdAt,
  };
}

async function createAiSparringSession({ user, topic, roundTarget = 6 }) {
  const cleanTopic = sanitizeText(topic || 'General Free Speech', 160) || 'General Free Speech';
  const promptCards = getPromptCardsForTopic(cleanTopic);
  const myAlias = CALL_SIGNS[Math.floor(Math.random() * CALL_SIGNS.length)];
  const aiAlias = myAlias === 'Nova-AI' ? 'Vega-AI' : 'Nova-AI';
  const openingPrompt = promptCards[0] || `Let's practice discussing "${cleanTopic}". What is your first thought?`;

  const session = await PeerSession.create({
    participants: [user._id],
    roomToken: crypto.randomBytes(12).toString('hex'),
    topic: cleanTopic,
    mode: 'ai_sparring',
    roundTarget,
    participantAliases: { [String(user._id)]: myAlias },
    aiPartnerAlias: `${aiAlias} (Anonymized)`,
    promptCards,
    turns: [
      {
        speakerType: 'ai',
        speakerId: null,
        alias: `${aiAlias} (Anonymized)`,
        text: `Hi ${myAlias}! Welcome to our anonymized voice duel on "${cleanTopic}". ${openingPrompt}`,
        wordCount: openingPrompt.split(/\s+/).length + 10,
        createdAt: new Date(),
      },
    ],
    status: 'active',
    voiceAnonymized: true,
    startedAt: new Date(),
  });

  return session;
}

async function joinQueue({ user, topic = 'General Free Speech', mode = 'human' }) {
  const cleanTopic = sanitizeText(topic || 'General Free Speech', 160) || 'General Free Speech';
  const uid = String(user._id);

  // Clean existing queue & pending notification for user
  waitingQueue = waitingQueue.filter((q) => q.userId !== uid);
  pendingMatchesByUser.delete(uid);

  if (mode === 'ai_sparring') {
    const session = await createAiSparringSession({ user, topic: cleanTopic });
    return {
      matched: true,
      mode: 'ai_sparring',
      session: serializePeerSessionForUser(session, uid),
    };
  }

  // Try matching with first waiting peer who isn't this user
  const partnerIdx = waitingQueue.findIndex((q) => q.userId !== uid);
  if (partnerIdx >= 0) {
    const [partner] = waitingQueue.splice(partnerIdx, 1);
    const chosenTopic = partner.topic || cleanTopic;
    const aliases = pickAliasesForParticipants([partner.userId, uid]);

    const session = await PeerSession.create({
      participants: [partner.userId, user._id],
      roomToken: crypto.randomBytes(12).toString('hex'),
      topic: chosenTopic,
      mode: 'human',
      roundTarget: 6,
      participantAliases: aliases,
      promptCards: getPromptCardsForTopic(chosenTopic),
      status: 'active',
      voiceAnonymized: true,
      startedAt: new Date(),
    });

    pendingMatchesByUser.set(partner.userId, String(session._id));
    return {
      matched: true,
      mode: 'human',
      session: serializePeerSessionForUser(session, uid),
    };
  }

  waitingQueue.push({ userId: uid, topic: cleanTopic, queuedAt: Date.now() });
  return {
    matched: false,
    position: waitingQueue.length,
    topic: cleanTopic,
  };
}

async function getQueueStatus({ user }) {
  const uid = String(user._id);
  const matchedSessionId = pendingMatchesByUser.get(uid);
  if (matchedSessionId) {
    pendingMatchesByUser.delete(uid);
    const session = await PeerSession.findById(matchedSessionId);
    if (session) {
      return {
        matched: true,
        queued: false,
        session: serializePeerSessionForUser(session, uid),
      };
    }
  }

  const idx = waitingQueue.findIndex((q) => q.userId === uid);
  return {
    matched: false,
    queued: idx >= 0,
    position: idx >= 0 ? idx + 1 : 0,
    topic: idx >= 0 ? waitingQueue[idx].topic : '',
  };
}

function leaveQueue({ user }) {
  const uid = String(user._id);
  waitingQueue = waitingQueue.filter((q) => q.userId !== uid);
  pendingMatchesByUser.delete(uid);
  return { left: true };
}

async function switchQueueToAi({ user, topic = '' }) {
  const uid = String(user._id);
  const existingEntry = waitingQueue.find((q) => q.userId === uid);
  const resolvedTopic = sanitizeText(topic || (existingEntry && existingEntry.topic) || 'General Free Speech', 160);
  leaveQueue({ user });
  const session = await createAiSparringSession({ user, topic: resolvedTopic });
  return {
    matched: true,
    mode: 'ai_sparring',
    session: serializePeerSessionForUser(session, uid),
  };
}

function assertParticipant(session, userId) {
  const uid = String(userId);
  return (session.participants || []).some((p) => String(p._id || p) === uid);
}

async function recordPeerTurn({ session, user, text, durationSeconds = 0, llmFn = null }) {
  const cleanText = sanitizeText(stripTranscriptTags(String(text || '')), 1400);
  const words = cleanText.split(/\s+/).filter(Boolean);
  if (words.length < 2) {
    const err = new Error('Please speak or type at least 2 words for your turn.');
    err.status = 400;
    throw err;
  }

  const uid = String(user._id);
  const aliasesObj = session.participantAliases instanceof Map
    ? Object.fromEntries(session.participantAliases.entries())
    : (session.participantAliases || {});
  const myAlias = aliasesObj[uid] || 'Peer';

  let grammarHint = '';
  try {
    const corr = detectGrammarCorrection(cleanText);
    if (corr && corr.corrected) grammarHint = corr.corrected;
  } catch (_err) {}

  const userTurn = {
    speakerType: 'user',
    speakerId: user._id,
    alias: myAlias,
    text: cleanText,
    wordCount: words.length,
    durationSeconds: Math.max(0, Math.round(Number(durationSeconds) || 0)),
    grammarCorrection: grammarHint,
    createdAt: new Date(),
  };

  const turnsToPush = [userTurn];
  let aiReplyTurn = null;
  if (session.mode === 'ai_sparring' && session.turns.length + 1 < (session.roundTarget || 6) + 2) {
    const replyText = await generateAiPeerTurn({
      topic: session.topic,
      historyTurns: [...(session.turns || []), userTurn],
      studentText: cleanText,
      turnCount: (session.turns || []).length + 1,
      llmFn,
    });
    aiReplyTurn = {
      speakerType: 'ai',
      speakerId: null,
      alias: session.aiPartnerAlias || 'Nova-AI (Anonymized)',
      text: replyText,
      wordCount: replyText.split(/\s+/).filter(Boolean).length,
      durationSeconds: 0,
      grammarCorrection: '',
      createdAt: new Date(),
    };
    turnsToPush.push(aiReplyTurn);
  }

  // Atomic $push prevents Mongoose VersionError when two peers submit simultaneously
  const updated = await PeerSession.findByIdAndUpdate(
    session._id,
    { $push: { turns: { $each: turnsToPush } } },
    { returnDocument: 'after' }
  );
  const finalSession = updated || session;
  return {
    session: serializePeerSessionForUser(finalSession, uid),
    aiReply: aiReplyTurn ? aiReplyTurn.text : null,
    grammarCorrection: grammarHint || null,
  };
}

function buildDeterministicEvaluation(userTurns, totalTurnsCount, topic) {
  const turnsCount = userTurns.length;
  const totalWords = userTurns.reduce((s, t) => s + (t.wordCount || 0), 0);
  const avgWords = turnsCount > 0 ? totalWords / turnsCount : 0;
  const allTokens = userTurns
    .flatMap((t) => String(t.text || '').toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/))
    .filter((w) => w.length >= 4);
  const uniqueTokens = new Set(allTokens);
  const lexicalRatio = allTokens.length > 0 ? uniqueTokens.size / allTokens.length : 0.5;
  const grammarHits = userTurns.filter((t) => Boolean(t.grammarCorrection)).length;

  const clamp = (n) => Math.max(35, Math.min(98, Math.round(n)));
  const fluency = turnsCount === 0 ? 40 : clamp(58 + Math.min(28, avgWords * 1.1) - grammarHits * 4);
  const vocabulary = turnsCount === 0 ? 40 : clamp(56 + lexicalRatio * 26 + Math.min(12, uniqueTokens.size * 0.6));
  const coherence = turnsCount === 0 ? 40 : clamp(60 + Math.min(24, turnsCount * 7) + (avgWords >= 10 ? 8 : 0));
  const turnTaking = turnsCount === 0 ? 35 : clamp(55 + Math.min(35, turnsCount * 11));
  const overall = Math.round((fluency + vocabulary + coherence + turnTaking) / 4);

  const strengths = [];
  if (turnsCount >= 3) strengths.push(`Maintained strong back-and-forth momentum across ${turnsCount} spoken turns.`);
  if (avgWords >= 12) strengths.push('Expressed complete, elaborated thoughts rather than one-word answers.');
  if (uniqueTokens.size >= 12) strengths.push('Demonstrated varied topic vocabulary during spontaneous conversation.');
  if (strengths.length === 0) strengths.push(`Completed your anonymized peer exchange on "${topic}".`);

  const improvements = [];
  if (avgWords < 10) improvements.push('Expand each turn with an example or reason ("because..." or "for instance...").');
  if (grammarHits > 0) improvements.push('Watch minor verb/article slips highlighted in your turn transcript.');
  if (turnsCount < 3) improvements.push('Aim for at least 3 full conversational exchanges to build spontaneous fluency.');
  if (improvements.length === 0) improvements.push('Ask more follow-up questions to keep your partner engaged.');

  // Surface a couple of longer/interesting words practiced or repeated for WeakWords reinforcement
  const candidateWeakWords = userTurns
    .filter((t) => t.grammarCorrection)
    .flatMap((t) => String(t.text || '').toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/))
    .filter((w) => w.length >= 6);
  const weakWordsDetected = Array.from(new Set(candidateWeakWords)).slice(0, 3);

  return {
    overall,
    fluency,
    vocabulary,
    coherence,
    turnTaking,
    summary: turnsCount > 0
      ? `Completed ${turnsCount} turn${turnsCount === 1 ? '' : 's'} (${totalWords} words total) on "${topic}".`
      : 'Session ended before any turns were recorded.',
    strengths,
    improvements,
    weakWordsDetected,
    evaluator: 'heuristic',
  };
}

async function endPeerDuelSession({ session, user }) {
  const uid = String(user._id);
  const now = new Date();

  if (session.status !== 'ended') {
    session.status = 'ended';
    session.endedAt = now;
    session.durationSeconds = session.startedAt
      ? Math.max(1, Math.round((now - new Date(session.startedAt)) / 1000))
      : 0;
  }

  // Evaluate user's spoken contributions (preserve existing if human partner already ended & we recalc/award per-user)
  const myTurns = (session.turns || []).filter(
    (t) => t.speakerType === 'user' && String(t.speakerId) === uid
  );
  const evaluation = buildDeterministicEvaluation(myTurns, (session.turns || []).length, session.topic);

  if (!session.evaluation || session.evaluation.overall == null || myTurns.length > 0) {
    session.evaluation = evaluation;
  }

  // Idempotent server-side XP award per participant
  let xpEarned = 0;
  const alreadyAwarded = session.xpAwardedBy && typeof session.xpAwardedBy.get === 'function'
    ? session.xpAwardedBy.get(uid)
    : (session.xpAwardedBy && session.xpAwardedBy[uid]);

  if (alreadyAwarded == null) {
    if (myTurns.length === 0) {
      xpEarned = 5; // Participation minimum if ended immediately
    } else {
      const scoreBonus = Math.round((evaluation.overall / 100) * 20);
      xpEarned = Math.min(35, 10 + scoreBonus + Math.min(5, myTurns.length * 2));
    }
    if (!session.xpAwardedBy) session.xpAwardedBy = new Map();
    if (typeof session.xpAwardedBy.set === 'function') {
      session.xpAwardedBy.set(uid, xpEarned);
    } else {
      session.xpAwardedBy[uid] = xpEarned;
    }
  } else {
    xpEarned = alreadyAwarded;
  }

  await session.save();

  if (alreadyAwarded == null && xpEarned > 0) {
    await awardXP(user, xpEarned, {
      activityType: 'speaking',
      title: `Peer Practice Duel: ${session.topic}`,
    });
  }

  const badgesUnlocked = [];
  if (myTurns.length >= 1) {
    const b = await maybeAwardBadge(user, 'peer_duelist', 15);
    if (b) badgesUnlocked.push({ key: 'peer_duelist', name: b.name, description: b.description, bonusXp: 15 });
  }

  // Log detected weak words cleanly under source='peer'
  for (const w of (evaluation.weakWordsDetected || []).slice(0, 3)) {
    try {
      await WeakWord.findOneAndUpdate(
        { userId: user._id, word: w },
        {
          $inc: { missCount: 1 },
          $set: { source: 'peer', nextReviewAt: new Date() },
          $setOnInsert: { stage: 'new', correctStreak: 0, phonetic: `/${w}/` },
        },
        { upsert: true }
      );
    } catch (_err) {}
  }

  return {
    session: serializePeerSessionForUser(session, uid),
    evaluation: session.evaluation,
    xpEarned,
    totalUserXp: user.xp,
    streak: user.streak || 0,
    badgesUnlocked,
  };
}

function extractSignalsForUser(sessionDoc, viewerUserId, sinceSignalId = null) {
  const uid = String(viewerUserId);
  const all = Array.isArray(sessionDoc.signals) ? sessionDoc.signals : [];
  let startIdx = 0;
  if (sinceSignalId) {
    const foundIdx = all.findIndex((sig) => String(sig._id) === String(sinceSignalId));
    if (foundIdx >= 0) startIdx = foundIdx + 1;
  }
  return all
    .slice(startIdx)
    .filter((sig) => String(sig.fromId) !== uid)
    .map((sig) => ({
      id: String(sig._id),
      type: sig.type,
      payload: sig.payload || null,
      createdAt: sig.createdAt,
    }));
}

async function pushPeerSignal({ session, user, type, payload = null }) {
  if (session.mode !== 'human') {
    const err = new Error('WebRTC signalling is only available in 2-classmate human duels.');
    err.status = 400;
    throw err;
  }
  if (session.status !== 'active') {
    const err = new Error('Peer duel has already ended.');
    err.status = 400;
    throw err;
  }
  if (!VALID_SIGNAL_TYPES.includes(type)) {
    const err = new Error('Invalid signal type.');
    err.status = 400;
    throw err;
  }
  const serializedPayload = payload !== undefined && payload !== null ? JSON.stringify(payload) : '';
  if (serializedPayload.length > 24000) {
    const err = new Error('Signal payload exceeds size limit.');
    err.status = 400;
    throw err;
  }

  // Atomic $push + $slice prevents signal races during simultaneous offer/answer/ICE exchange
  const sig = {
    fromId: user._id,
    type,
    payload: payload || null,
    createdAt: new Date(),
  };
  const updated = await PeerSession.findByIdAndUpdate(
    session._id,
    { $push: { signals: { $each: [sig], $slice: -80 } } },
    { returnDocument: 'after', select: 'signals' }
  );

  const list = updated && Array.isArray(updated.signals) ? updated.signals : [];
  const last = list[list.length - 1];
  return {
    ok: true,
    signalId: last ? String(last._id) : null,
  };
}

module.exports = {
  clearPeerQueues,
  getPromptCardsForTopic,
  getIceServers,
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
};
