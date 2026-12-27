'use strict';

const crypto = require('crypto');
const DebateTopic = require('../models/DebateTopic');
const LiveDebateMatch = require('../models/LiveDebateMatch');
const WeakWord = require('../models/WeakWord');
const { sanitizeText } = require('./interestTaxonomyService');
const { scoreDebate, stripTranscriptTags } = require('./llmService');
const { awardXP, maybeAwardBadge } = require('./progressService');
const { getIceServers } = require('./peerService');
const { chatCompletion, DEFAULT_DRAFT_MODEL } = require('./ollamaClient');

// Bounded in-process concurrency queue so simultaneous match endings don't overwhelm Ollama/GPU
const MAX_CONCURRENT_JUDGES = Math.max(1, parseInt(process.env.LLM_DEBATE_CONCURRENCY, 10) || 1);
let activeJudgeJobs = 0;
const judgeWaitQueue = [];

function runQueuedJudge(taskFn) {
  return new Promise((resolve, reject) => {
    const execute = async () => {
      activeJudgeJobs += 1;
      try {
        resolve(await taskFn());
      } catch (err) {
        reject(err);
      } finally {
        activeJudgeJobs -= 1;
        const next = judgeWaitQueue.shift();
        if (next) next();
      }
    };
    if (activeJudgeJobs < MAX_CONCURRENT_JUDGES) {
      execute();
    } else {
      judgeWaitQueue.push(execute);
    }
  });
}

const DRAGON_CALL_SIGNS = [
  'Crimson-Wyvern',
  'Azure-Drake',
  'Obsidian-Talon',
  'Ember-Gryphon',
  'Aether-Basilisk',
  'Cobalt-Phoenix',
];

const ROUND_NAMES = {
  1: 'opening',
  2: 'rebuttal',
  3: 'closing',
};

const VALID_SIGNAL_TYPES = ['ready', 'offer', 'answer', 'ice', 'bye'];

// In-memory matchmaking structures for 1v1 Live Debate Arena
let waitingDebateQueue = []; // [{ userId, department, topicId, queuedAt }]
const pendingDebateMatchesByUser = new Map(); // userId -> matchId

function clearLiveDebateQueues() {
  waitingDebateQueue = [];
  pendingDebateMatchesByUser.clear();
}

function assertLiveDebateParticipant(matchDoc, userId) {
  const uid = String(userId);
  return (matchDoc.participants || []).some((p) => String(p._id || p) === uid);
}

function mapToObject(m) {
  if (!m) return {};
  return m instanceof Map ? Object.fromEntries(m.entries()) : m;
}

function serializeLiveDebateForUser(matchDoc, viewerUserId) {
  const m = matchDoc.toObject ? matchDoc.toObject({ flattenMaps: true }) : matchDoc;
  const uid = String(viewerUserId);
  const stancesObj = mapToObject(m.stances);
  const aliasesObj = mapToObject(m.aliases);
  const xpObj = mapToObject(m.xpAwardedBy);

  const myStance = stancesObj[uid] || 'for';
  const myAlias = aliasesObj[uid] || 'Wyvern-You';
  const otherEntry = Object.entries(aliasesObj).find(([id]) => id !== uid);
  const opponentAlias = otherEntry ? otherEntry[1] : 'Drake-Opponent';
  const opponentStance = myStance === 'for' ? 'against' : 'for';

  const webrtcRole = Array.isArray(m.participants) && m.participants.length >= 2 && String(m.participants[0]) === uid
    ? 'offerer'
    : 'answerer';

  const turns = Array.isArray(m.turns) ? m.turns : [];
  const myTurnsCount = turns.filter((t) => String(t.speakerId) === uid).length;
  const myNextRound = myTurnsCount < 3 ? myTurnsCount + 1 : 3;

  return {
    _id: String(m._id),
    roomToken: m.roomToken,
    topicTitle: m.topicTitle,
    topicContext: m.topicContext || '',
    department: m.department || 'General',
    keyTerms: m.keyTerms || [],
    status: m.status,
    voiceAnonymized: m.voiceAnonymized !== false,
    webrtcRole,
    iceServers: getIceServers(),
    myStance,
    opponentStance,
    myAlias,
    opponentAlias,
    myTurnsCount,
    myNextRound,
    myNextRoundName: ROUND_NAMES[myNextRound] || 'closing',
    turns: turns.map((t) => ({
      round: t.round,
      roundName: t.roundName,
      isMe: String(t.speakerId) === uid,
      stance: t.stance,
      alias: String(t.speakerId) === uid ? `${myAlias} (You)` : (aliasesObj[String(t.speakerId)] || opponentAlias),
      text: t.text,
      wordCount: t.wordCount || 0,
      durationSeconds: t.durationSeconds || 0,
      createdAt: t.createdAt,
    })),
    verdict: m.verdict && m.verdict.winnerStance ? m.verdict : null,
    myXpEarned: xpObj[uid] || 0,
    startedAt: m.startedAt,
    endedAt: m.endedAt,
    durationSeconds: m.durationSeconds || 0,
    createdAt: m.createdAt,
  };
}

async function pickMatchTopic(department = '', preferredTopicId = null) {
  if (preferredTopicId) {
    const t = await DebateTopic.findById(preferredTopicId).lean().catch(() => null);
    if (t) return t;
  }
  const filter = { active: { $ne: false } };
  if (department && department !== 'All') {
    const deptTopics = await DebateTopic.find({ ...filter, department }).lean();
    if (deptTopics.length > 0) {
      return deptTopics[Math.floor(Math.random() * deptTopics.length)];
    }
  }
  const allTopics = await DebateTopic.find(filter).lean();
  if (allTopics.length > 0) {
    return allTopics[Math.floor(Math.random() * allTopics.length)];
  }
  return {
    _id: null,
    topic: 'Should artificial intelligence systems require mandatory public safety audits before release?',
    context: 'Debate the balance between rapid open innovation and public accountability.',
    department: department && department !== 'All' ? department : 'General',
    keyTerms: [
      { term: 'accountability', meaning: 'clear responsibility for real-world outcomes' },
      { term: 'innovation', meaning: 'creating and deploying novel technological solutions' },
    ],
  };
}

async function joinLiveDebateQueue({ user, department = 'All', topicId = null }) {
  const uid = String(user._id);
  const cleanDept = sanitizeText(department || 'All', 32) || 'All';

  waitingDebateQueue = waitingDebateQueue.filter((q) => q.userId !== uid);
  pendingDebateMatchesByUser.delete(uid);

  const partnerIdx = waitingDebateQueue.findIndex((q) => q.userId !== uid);
  if (partnerIdx >= 0) {
    const [partner] = waitingDebateQueue.splice(partnerIdx, 1);
    const chosenDept = partner.department && partner.department !== 'All' ? partner.department : cleanDept;
    const topicDoc = await pickMatchTopic(chosenDept, partner.topicId || topicId);

    const shuffledSigns = [...DRAGON_CALL_SIGNS].sort(() => 0.5 - Math.random());
    const aliases = {
      [partner.userId]: shuffledSigns[0],
      [uid]: shuffledSigns[1],
    };
    const stances = {
      [partner.userId]: 'for',
      [uid]: 'against',
    };

    const match = await LiveDebateMatch.create({
      topic: topicDoc._id || null,
      topicTitle: topicDoc.topic,
      topicContext: topicDoc.context || '',
      department: topicDoc.department || 'General',
      keyTerms: Array.isArray(topicDoc.keyTerms) ? topicDoc.keyTerms : [],
      participants: [partner.userId, user._id],
      stances,
      aliases,
      roomToken: crypto.randomBytes(12).toString('hex'),
      status: 'active',
      voiceAnonymized: true,
      startedAt: new Date(),
    });

    pendingDebateMatchesByUser.set(partner.userId, String(match._id));
    return {
      matched: true,
      match: serializeLiveDebateForUser(match, uid),
    };
  }

  waitingDebateQueue.push({
    userId: uid,
    department: cleanDept,
    topicId: topicId || null,
    queuedAt: Date.now(),
  });

  return {
    matched: false,
    position: waitingDebateQueue.length,
    department: cleanDept,
  };
}

async function getLiveDebateQueueStatus({ user }) {
  const uid = String(user._id);
  const matchedId = pendingDebateMatchesByUser.get(uid);
  if (matchedId) {
    pendingDebateMatchesByUser.delete(uid);
    const match = await LiveDebateMatch.findById(matchedId);
    if (match) {
      return {
        matched: true,
        queued: false,
        match: serializeLiveDebateForUser(match, uid),
      };
    }
  }

  const idx = waitingDebateQueue.findIndex((q) => q.userId === uid);
  return {
    matched: false,
    queued: idx >= 0,
    position: idx >= 0 ? idx + 1 : 0,
  };
}

function leaveLiveDebateQueue({ user }) {
  const uid = String(user._id);
  waitingDebateQueue = waitingDebateQueue.filter((q) => q.userId !== uid);
  pendingDebateMatchesByUser.delete(uid);
  return { left: true };
}

function extractLiveDebateSignals(matchDoc, viewerUserId, sinceSignalId = null) {
  const uid = String(viewerUserId);
  const all = Array.isArray(matchDoc.signals) ? matchDoc.signals : [];
  let startIdx = 0;
  if (sinceSignalId) {
    const idx = all.findIndex((s) => String(s._id) === String(sinceSignalId));
    if (idx >= 0) startIdx = idx + 1;
  }
  return all
    .slice(startIdx)
    .filter((s) => String(s.fromId) !== uid)
    .map((s) => ({
      id: String(s._id),
      type: s.type,
      payload: s.payload || null,
      createdAt: s.createdAt,
    }));
}

async function pushLiveDebateSignal({ match, user, type, payload = null }) {
  if (match.status !== 'active') {
    const err = new Error('Live debate match has already ended.');
    err.status = 400;
    throw err;
  }
  if (!VALID_SIGNAL_TYPES.includes(type)) {
    const err = new Error('Invalid WebRTC signal type.');
    err.status = 400;
    throw err;
  }
  const serialized = payload !== undefined && payload !== null ? JSON.stringify(payload) : '';
  if (serialized.length > 24000) {
    const err = new Error('Signal payload exceeds size limit.');
    err.status = 400;
    throw err;
  }

  const sig = {
    fromId: user._id,
    type,
    payload: payload || null,
    createdAt: new Date(),
  };
  const updated = await LiveDebateMatch.findByIdAndUpdate(
    match._id,
    { $push: { signals: { $each: [sig], $slice: -80 } } },
    { returnDocument: 'after', select: 'signals' }
  );
  const list = updated && Array.isArray(updated.signals) ? updated.signals : [];
  const last = list[list.length - 1];
  return { ok: true, signalId: last ? String(last._id) : null };
}

async function recordLiveDebateTurn({ match, user, text, round = null, durationSeconds = 0 }) {
  if (match.status !== 'active') {
    const err = new Error('Live debate match has already ended.');
    err.status = 400;
    throw err;
  }

  const uid = String(user._id);
  const cleanText = sanitizeText(stripTranscriptTags(String(text || '')), 2400);
  const words = cleanText.split(/\s+/).filter(Boolean);
  if (words.length < 8) {
    const err = new Error(`Argument too short (${words.length} words). Deliver at least 8 words for your round.`);
    err.status = 400;
    throw err;
  }

  const stancesObj = mapToObject(match.stances);
  const aliasesObj = mapToObject(match.aliases);
  const myStance = stancesObj[uid] || 'for';
  const myAlias = aliasesObj[uid] || 'Challenger';

  const myExistingRounds = (match.turns || [])
    .filter((t) => String(t.speakerId) === uid)
    .map((t) => t.round);

  const chosenRound = round !== null && round !== undefined ? Number(round) : myExistingRounds.length + 1;
  if (![1, 2, 3].includes(chosenRound)) {
    const err = new Error('Debate round must be 1 (Opening), 2 (Rebuttal), or 3 (Closing).');
    err.status = 400;
    throw err;
  }
  if (myExistingRounds.includes(chosenRound)) {
    const err = new Error(`You already delivered your Round ${chosenRound} (${ROUND_NAMES[chosenRound]}) argument.`);
    err.status = 409;
    throw err;
  }

  const entry = {
    round: chosenRound,
    roundName: ROUND_NAMES[chosenRound],
    speakerId: user._id,
    stance: myStance,
    alias: myAlias,
    text: cleanText,
    wordCount: words.length,
    durationSeconds: Math.max(0, Math.round(Number(durationSeconds) || 0)),
    createdAt: new Date(),
  };

  // Atomic conditional $push avoids VersionError races and prevents duplicate rounds concurrently
  const updated = await LiveDebateMatch.findOneAndUpdate(
    {
      _id: match._id,
      status: 'active',
      turns: { $not: { $elemMatch: { speakerId: user._id, round: chosenRound } } },
    },
    { $push: { turns: entry } },
    { returnDocument: 'after' }
  );

  if (!updated) {
    const err = new Error(`You already delivered your Round ${chosenRound} (${ROUND_NAMES[chosenRound]}) argument or the match has ended.`);
    err.status = 409;
    throw err;
  }

  return {
    match: serializeLiveDebateForUser(updated, uid),
  };
}

async function scoreSideSpeech({ topicTitle, stance, turns }) {
  if (!turns || turns.length === 0) {
    return {
      scores: { logic: 0, persuasion: 0, clarity: 0, vocabulary: 0, structure: 0, overall: 0 },
      summary: `No recorded argument turns submitted by ${stance.toUpperCase()} side.`,
    };
  }
  const combined = turns.map((t) => `[${t.roundName.toUpperCase()}] ${t.text}`).join(' ');
  const res = await scoreDebate({ topic: topicTitle, stance, transcript: combined });
  const roundBonus = Math.min(10, (turns.length - 1) * 4);
  const rawOverall = Number(res?.scores?.overall) || 65;
  const adjustedOverall = Math.max(30, Math.min(98, rawOverall + roundBonus));

  return {
    scores: {
      ...(res?.scores || {}),
      overall: adjustedOverall,
    },
    summary: (res?.feedback && res.feedback.summary) || `${stance.toUpperCase()} delivered ${turns.length} structured round(s).`,
  };
}

async function judgeBothSidesComparative({ topicTitle, forTurns, againstTurns }) {
  const emptyRubric = { logic: 0, persuasion: 0, clarity: 0, vocabulary: 0, structure: 0, overall: 0 };
  const clampScore = (v, fallback = 65) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(30, Math.min(98, Math.round(n))) : fallback;
  };

  // Single comparative LLM prompt when BOTH sides spoke (halves Ollama GPU calls vs 2 parallel scoreDebate calls)
  if (forTurns.length > 0 && againstTurns.length > 0 && process.env.NODE_ENV !== 'test') {
    const forCombined = forTurns.map((t) => `[${t.roundName.toUpperCase()}] ${t.text}`).join(' ');
    const againstCombined = againstTurns.map((t) => `[${t.roundName.toUpperCase()}] ${t.text}`).join(' ');
    try {
      const llmRes = await chatCompletion({
        model: DEFAULT_DRAFT_MODEL,
        temperature: 0.2,
        numPredict: 600,
        timeoutMs: 28000,
        messages: [
          {
            role: 'system',
            content:
              'You are an impartial collegiate debate judge comparing FOR and AGAINST speeches head-to-head. Return STRICT JSON only: {"forScore":75,"againstScore":72,"forSummary":"1 sentence","againstSummary":"1 sentence","judgeReason":"1-2 sentences comparing both sides","forRubric":{"logic":75,"persuasion":74,"clarity":76,"vocabulary":72,"structure":75},"againstRubric":{"logic":72,"persuasion":71,"clarity":74,"vocabulary":70,"structure":73}}',
          },
          {
            role: 'user',
            content: `MOTION: "${topicTitle}"\n\nFOR SPEECH (${forTurns.length} round(s)):\n${forCombined}\n\nAGAINST SPEECH (${againstTurns.length} round(s)):\n${againstCombined}`,
          },
        ],
      });
      const raw = llmRes && llmRes.content ? String(llmRes.content) : '';
      const jsonMatch = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (Number.isFinite(Number(parsed.forScore)) && Number.isFinite(Number(parsed.againstScore))) {
          const forScore = clampScore(parsed.forScore);
          const againstScore = clampScore(parsed.againstScore);
          const forRubric = { ...emptyRubric, ...(parsed.forRubric || {}), overall: forScore };
          const againstRubric = { ...emptyRubric, ...(parsed.againstRubric || {}), overall: againstScore };
          return {
            forEval: {
              scores: forRubric,
              summary: sanitizeText(parsed.forSummary || `FOR delivered ${forTurns.length} round(s).`, 280),
            },
            againstEval: {
              scores: againstRubric,
              summary: sanitizeText(parsed.againstSummary || `AGAINST delivered ${againstTurns.length} round(s).`, 280),
            },
            judgeReason: sanitizeText(parsed.judgeReason || '', 360),
          };
        }
      }
    } catch (_err) {
      // Fall through cleanly to sequential scoreDebate fallback
    }
  }

  // Sequential fallback preserves exact deterministic/rubric scoring without doubling GPU contention
  const forEval = await scoreSideSpeech({ topicTitle, stance: 'for', turns: forTurns });
  const againstEval = await scoreSideSpeech({ topicTitle, stance: 'against', turns: againstTurns });
  return { forEval, againstEval, judgeReason: '' };
}

async function endAndJudgeLiveDebate({ match, user }) {
  const uid = String(user._id);
  const now = new Date();

  if (match.status !== 'ended' || !match.verdict || !match.verdict.winnerStance) {
    const turns = Array.isArray(match.turns) ? match.turns : [];
    const forTurns = turns.filter((t) => t.stance === 'for');
    const againstTurns = turns.filter((t) => t.stance === 'against');

    const { forEval, againstEval, judgeReason: llmReason } = await runQueuedJudge(() =>
      judgeBothSidesComparative({ topicTitle: match.topicTitle, forTurns, againstTurns })
    );

    const forScore = forEval.scores.overall;
    const againstScore = againstEval.scores.overall;
    const winnerStance = forScore > againstScore ? 'for' : againstScore > forScore ? 'against' : 'tie';

    const judgeReason = llmReason || (winnerStance === 'tie'
      ? `Deadlocked Arena Clash (${forScore} vs ${againstScore}) — both FOR and AGAINST matched persuasion and structure cleanly.`
      : `${winnerStance.toUpperCase()} wins the Dragon Debate Arena (${forScore} FOR vs ${againstScore} AGAINST) with stronger evidence density and round progression.`);

    match.status = 'ended';
    match.endedAt = now;
    match.durationSeconds = match.startedAt ? Math.max(1, Math.round((now - new Date(match.startedAt)) / 1000)) : 0;
    match.verdict = {
      forScore,
      againstScore,
      winnerStance,
      judgeReason,
      forSummary: forEval.summary,
      againstSummary: againstEval.summary,
      forRubric: forEval.scores,
      againstRubric: againstEval.scores,
      judgedAt: now,
    };
  }

  // Idempotent server XP & badges for the requesting participant
  const stancesObj = mapToObject(match.stances);
  const myStance = stancesObj[uid] || 'for';
  const myScore = myStance === 'for' ? match.verdict.forScore : match.verdict.againstScore;
  const wonMatch = match.verdict.winnerStance === myStance;
  const myTurnsCount = (match.turns || []).filter((t) => String(t.speakerId) === uid).length;

  let xpEarned = 0;
  const xpObj = mapToObject(match.xpAwardedBy);
  const alreadyAwarded = xpObj[uid];

  if (alreadyAwarded == null) {
    if (myTurnsCount === 0) {
      xpEarned = 5;
    } else {
      const perfXp = Math.round(((myScore || 60) / 100) * 30);
      const winBonus = wonMatch ? 10 : 0;
      xpEarned = Math.min(45, 10 + perfXp + winBonus);
    }
    if (!match.xpAwardedBy) match.xpAwardedBy = new Map();
    if (typeof match.xpAwardedBy.set === 'function') {
      match.xpAwardedBy.set(uid, xpEarned);
    } else {
      match.xpAwardedBy[uid] = xpEarned;
    }
  } else {
    xpEarned = alreadyAwarded;
  }

  await match.save();

  if (alreadyAwarded == null && xpEarned > 0) {
    await awardXP(user, xpEarned, {
      activityType: 'speaking',
      title: `Live Debate Arena: ${match.topicTitle}`,
    });
  }

  const badgesUnlocked = [];
  if (myTurnsCount >= 1) {
    const b1 = await maybeAwardBadge(user, 'first_debate');
    if (b1) badgesUnlocked.push({ key: 'first_debate', name: b1.name, description: b1.description });
    if ((myScore || 0) >= 85) {
      const b2 = await maybeAwardBadge(user, 'debate_champion');
      if (b2) badgesUnlocked.push({ key: 'debate_champion', name: b2.name, description: b2.description });
    }
  }

  // Save 1 unmentioned keyTerm from the topic under WeakWord source='debate'
  if (myTurnsCount >= 1 && Array.isArray(match.keyTerms) && match.keyTerms.length > 0) {
    const myJoined = (match.turns || [])
      .filter((t) => String(t.speakerId) === uid)
      .map((t) => t.text.toLowerCase())
      .join(' ');
    const missed = match.keyTerms.find((kt) => kt && kt.term && !myJoined.includes(String(kt.term).toLowerCase()));
    if (missed && String(missed.term).length <= 40) {
      const cleanTerm = String(missed.term).trim().toLowerCase();
      try {
        await WeakWord.findOneAndUpdate(
          { userId: user._id, word: cleanTerm },
          {
            $inc: { missCount: 1 },
            $set: { source: 'debate', exampleSentence: missed.meaning || '', nextReviewAt: new Date() },
            $setOnInsert: { stage: 'new', correctStreak: 0, phonetic: `/${cleanTerm}/` },
          },
          { upsert: true }
        );
      } catch (_e) {}
    }
  }

  return {
    match: serializeLiveDebateForUser(match, uid),
    verdict: match.verdict,
    xpEarned,
    totalUserXp: user.xp,
    streak: user.streak || 0,
    badgesUnlocked,
  };
}

module.exports = {
  clearLiveDebateQueues,
  assertLiveDebateParticipant,
  serializeLiveDebateForUser,
  joinLiveDebateQueue,
  getLiveDebateQueueStatus,
  leaveLiveDebateQueue,
  extractLiveDebateSignals,
  pushLiveDebateSignal,
  recordLiveDebateTurn,
  endAndJudgeLiveDebate,
};
