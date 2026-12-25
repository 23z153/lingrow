'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const User = require('../src/models/User');
const PeerSession = require('../src/models/PeerSession');
const DebateTopic = require('../src/models/DebateTopic');
const DebateAttempt = require('../src/models/DebateAttempt');
const DebateRebuttal = require('../src/models/DebateRebuttal');
const LiveDebateMatch = require('../src/models/LiveDebateMatch');
const WeakWord = require('../src/models/WeakWord');
const { clearPeerQueues } = require('../src/services/peerService');
const { clearLiveDebateQueues } = require('../src/services/liveDebateService');
const { createTestUser } = require('./helpers/createUser');

const app = createApp();
jest.setTimeout(60000);

describe('Peer Practice Duels & Dragon Debate Arena Round 3', () => {
  let beginnerStudent, studentA, studentB, outsiderStudent;

  beforeEach(async () => {
    clearPeerQueues();
    clearLiveDebateQueues();
    await PeerSession.deleteMany({});
    await DebateTopic.deleteMany({});
    await DebateAttempt.deleteMany({});
    await DebateRebuttal.deleteMany({});
    await LiveDebateMatch.deleteMany({});
    await WeakWord.deleteMany({});

    beginnerStudent = await createTestUser({
      role: 'student',
      level: 'Beginner',
      onboardingCompleted: true,
      name: 'Beginner Alex',
    });

    studentA = await createTestUser({
      role: 'student',
      level: 'Intermediate',
      onboardingCompleted: true,
      name: 'Alice SecretName',
      xp: 600,
    });

    studentB = await createTestUser({
      role: 'student',
      level: 'Intermediate',
      onboardingCompleted: true,
      name: 'Bob SecretName',
      xp: 650,
    });

    outsiderStudent = await createTestUser({
      role: 'student',
      level: 'Intermediate',
      onboardingCompleted: true,
      name: 'Charlie Outsider',
      xp: 700,
    });
  });

  test('Beginner students are gated out of Peer Practice Duels (403); Intermediate allowed', async () => {
    const blocked = await request(app)
      .post('/api/peer/queue')
      .set('Authorization', `Bearer ${beginnerStudent.token}`)
      .send({ topic: 'Campus Life' });
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('LEVEL_LOCKED');
  });

  test('Real 2-classmate matchmaking with polling handoff, anonymization, synchronized turns, RBAC, scoring, XP & rating', async () => {
    // 1. Student A joins queue -> queued, not yet matched
    const q1 = await request(app)
      .post('/api/peer/queue')
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ topic: 'Campus Life & Student Activities', mode: 'human' });
    expect(q1.status).toBe(200);
    expect(q1.body.matched).toBe(false);

    const pollWait = await request(app)
      .get('/api/peer/queue/status')
      .set('Authorization', `Bearer ${studentA.token}`);
    expect(pollWait.status).toBe(200);
    expect(pollWait.body.matched).toBe(false);
    expect(pollWait.body.queued).toBe(true);

    // 2. Student B joins queue -> matches immediately with anonymized alias (never leaks "Alice SecretName")
    const q2 = await request(app)
      .post('/api/peer/queue')
      .set('Authorization', `Bearer ${studentB.token}`)
      .send({ topic: 'Campus Life & Student Activities', mode: 'human' });
    expect(q2.status).toBe(200);
    expect(q2.body.matched).toBe(true);
    expect(q2.body.session.mode).toBe('human');
    expect(q2.body.session.partnerAlias).not.toContain('Alice');
    const sessionId = q2.body.session._id;

    // 3. Student A polls queue/status -> receives the matched session cleanly
    const pollMatched = await request(app)
      .get('/api/peer/queue/status')
      .set('Authorization', `Bearer ${studentA.token}`);
    expect(pollMatched.status).toBe(200);
    expect(pollMatched.body.matched).toBe(true);
    expect(pollMatched.body.session._id).toBe(sessionId);
    expect(pollMatched.body.session.partnerAlias).not.toContain('Bob');

    // 4. Outsider blocked with 403
    const outsiderRes = await request(app)
      .get(`/api/peer/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${outsiderStudent.token}`);
    expect(outsiderRes.status).toBe(403);

    // 5. Synchronized turn exchange between A and B
    const turnA = await request(app)
      .post(`/api/peer/sessions/${sessionId}/turn`)
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ text: 'I enjoys leading our robotics club workshop every Friday afternoon because teammates learn quickly.', durationSeconds: 8 });
    expect(turnA.status).toBe(201);
    expect(turnA.body.session.turns.length).toBe(1);

    const turnB = await request(app)
      .post(`/api/peer/sessions/${sessionId}/turn`)
      .set('Authorization', `Bearer ${studentB.token}`)
      .send({ text: 'That sounds great! How do you organize beginner students during hands-on hardware builds?', durationSeconds: 7 });
    expect(turnB.status).toBe(201);
    expect(turnB.body.session.turns.length).toBe(2);
    expect(turnB.body.session.turns[0].isMe).toBe(false);
    expect(turnB.body.session.turns[1].isMe).toBe(true);

    // 6. Ending duel evaluates turns, awards XP server-side once, unlocks badge
    const endA = await request(app)
      .post(`/api/peer/sessions/${sessionId}/end`)
      .set('Authorization', `Bearer ${studentA.token}`);
    expect(endA.status).toBe(200);
    expect(endA.body.evaluation.overall).toBeGreaterThanOrEqual(40);
    expect(endA.body.xpEarned).toBeGreaterThanOrEqual(10);
    const xpAfterFirstEnd = endA.body.totalUserXp;

    // Idempotent second end by same user should not double-award XP
    const endAgain = await request(app)
      .post(`/api/peer/sessions/${sessionId}/end`)
      .set('Authorization', `Bearer ${studentA.token}`);
    expect(endAgain.status).toBe(200);
    const refreshedA = await User.findById(studentA.user._id);
    expect(refreshedA.xp).toBe(xpAfterFirstEnd);

    // 7. Rating validation + save
    const badRate = await request(app)
      .post(`/api/peer/sessions/${sessionId}/rate`)
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ score: 9 });
    expect(badRate.status).toBe(400);

    const goodRate = await request(app)
      .post(`/api/peer/sessions/${sessionId}/rate`)
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ score: 5, comment: 'Clear and thoughtful partner!' });
    expect(goodRate.status).toBe(200);
    expect(goodRate.body.session.myRating.score).toBe(5);
  });

  test('WebRTC SDP/ICE signalling assigns glare-free roles, relays signals only to partner, and blocks outsiders/AI mode', async () => {
    await request(app)
      .post('/api/peer/queue')
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ topic: 'Campus Life', mode: 'human' });

    const joinB = await request(app)
      .post('/api/peer/queue')
      .set('Authorization', `Bearer ${studentB.token}`)
      .send({ topic: 'Campus Life', mode: 'human' });
    expect(joinB.body.matched).toBe(true);
    expect(joinB.body.session.webrtcRole).toBe('answerer');
    expect(Array.isArray(joinB.body.session.iceServers)).toBe(true);
    expect(joinB.body.session.iceServers.length).toBeGreaterThanOrEqual(1);

    const pollA = await request(app)
      .get('/api/peer/queue/status')
      .set('Authorization', `Bearer ${studentA.token}`);
    expect(pollA.body.matched).toBe(true);
    expect(pollA.body.session.webrtcRole).toBe('offerer');
    const sessionId = joinB.body.session._id;

    // Answerer (B) sends 'ready', Offerer (A) polls and sees 'ready' (never sees own signals)
    const sigReady = await request(app)
      .post(`/api/peer/sessions/${sessionId}/signal`)
      .set('Authorization', `Bearer ${studentB.token}`)
      .send({ type: 'ready', payload: { ts: 1 } });
    expect(sigReady.status).toBe(201);

    const pollSigA = await request(app)
      .get(`/api/peer/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${studentA.token}`);
    expect(pollSigA.status).toBe(200);
    expect(pollSigA.body.signals.length).toBe(1);
    expect(pollSigA.body.signals[0].type).toBe('ready');

    // Offerer (A) sends 'offer' -> Answerer (B) polls and receives only 'offer' (not B's own 'ready')
    const sigOffer = await request(app)
      .post(`/api/peer/sessions/${sessionId}/signal`)
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ type: 'offer', payload: { type: 'offer', sdp: 'v=0 fake-sdp' } });
    expect(sigOffer.status).toBe(201);

    const pollSigB = await request(app)
      .get(`/api/peer/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${studentB.token}`);
    expect(pollSigB.body.signals.length).toBe(1);
    expect(pollSigB.body.signals[0].type).toBe('offer');
    const offerSigId = pollSigB.body.signals[0].id;

    // sinceSignalId prevents re-reading already processed signals
    const pollSince = await request(app)
      .get(`/api/peer/sessions/${sessionId}?sinceSignalId=${offerSigId}`)
      .set('Authorization', `Bearer ${studentB.token}`);
    expect(pollSince.body.signals.length).toBe(0);

    // Validation & RBAC guards
    const badType = await request(app)
      .post(`/api/peer/sessions/${sessionId}/signal`)
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ type: 'invalid-signal' });
    expect(badType.status).toBe(400);

    const outsiderSig = await request(app)
      .post(`/api/peer/sessions/${sessionId}/signal`)
      .set('Authorization', `Bearer ${outsiderStudent.token}`)
      .send({ type: 'offer', payload: {} });
    expect(outsiderSig.status).toBe(403);

    // Reject WebRTC signalling on AI sparring duels
    const aiDuel = await request(app)
      .post('/api/peer/queue')
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ topic: 'Hobbies', mode: 'ai_sparring' });
    const aiSig = await request(app)
      .post(`/api/peer/sessions/${aiDuel.body.session._id}/signal`)
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ type: 'offer', payload: {} });
    expect(aiSig.status).toBe(400);
  });

  test('Switch waiting queue to AI Sparring Duel works end-to-end with automatic AI partner turns', async () => {
    await request(app)
      .post('/api/peer/queue')
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ topic: 'Placement Interview Practice', mode: 'human' });

    const sw = await request(app)
      .post('/api/peer/queue/switch-ai')
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ topic: 'Placement Interview Practice' });
    expect(sw.status).toBe(200);
    expect(sw.body.matched).toBe(true);
    expect(sw.body.session.mode).toBe('ai_sparring');
    expect(sw.body.session.turns.length).toBe(1); // Opening AI prompt

    const turnRes = await request(app)
      .post(`/api/peer/sessions/${sw.body.session._id}/turn`)
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ text: 'When two deadlines overlapped during my semester project, I broke work into daily milestones cleanly.' });
    expect(turnRes.status).toBe(201);
    expect(turnRes.body.aiReply).toBeTruthy();
    expect(turnRes.body.session.turns.length).toBe(3);

    const endRes = await request(app)
      .post(`/api/peer/sessions/${sw.body.session._id}/end`)
      .set('Authorization', `Bearer ${studentA.token}`);
    expect(endRes.status).toBe(200);
    expect(endRes.body.xpEarned).toBeGreaterThanOrEqual(10);
  });

  test('Dragon Debate Arena Round 3 Closing Statement awards bonus XP, computes match verdict, and guards duplicates', async () => {
    const advancedStudent = await createTestUser({
      role: 'student',
      level: 'Advanced',
      onboardingCompleted: true,
      name: 'Advanced Debater',
      xp: 1600,
    });

    const topic = await DebateTopic.create({
      topic: 'Should open-source AI weights be publicly regulated?',
      level: 'Advanced',
      department: 'CSE',
      active: true,
      keyTerms: [{ term: 'accountability', meaning: 'clear responsibility for system outcomes' }],
      forKeyPoints: ['Ensures safety audits'],
      againstKeyPoints: ['Slows academic openness'],
    });

    const openingRes = await request(app)
      .post('/api/debate/attempts')
      .set('Authorization', `Bearer ${advancedStudent.token}`)
      .send({
        topicId: topic._id,
        stance: 'for',
        mode: 'typed',
        transcript:
          'Firstly, regulating frontier AI weights guarantees independent safety audits before widespread public deployment across hospitals, banks, and schools. Furthermore, transparent governance frameworks build lasting public trust in critical digital infrastructure and sharply reduce catastrophic misuse risks across modern society. Therefore, lawmakers must establish clear licensing rules without stifling open university research.',
      });
    expect(openingRes.status).toBe(201);

    const rebStart = await request(app)
      .post('/api/debate/rebuttal/start')
      .set('Authorization', `Bearer ${advancedStudent.token}`)
      .send({ openingAttemptId: openingRes.body.attempt._id });
    expect(rebStart.status).toBe(200);

    const rebSubmit = await request(app)
      .post('/api/debate/rebuttal/submit')
      .set('Authorization', `Bearer ${advancedStudent.token}`)
      .send({
        rebuttalToken: rebStart.body.rebuttalToken,
        mode: 'typed',
        transcript:
          'While open collaboration fosters innovation, targeted licensing preserves academic research access while preventing unverified models from causing widespread systemic harm across healthcare and finance.',
      });
    expect(rebSubmit.status).toBe(200);
    const rebuttalId = rebSubmit.body.rebuttal._id;

    // Short closing rejected
    const shortClose = await request(app)
      .post('/api/debate/rebuttal/closing')
      .set('Authorization', `Bearer ${advancedStudent.token}`)
      .send({ rebuttalId, transcript: 'I win clearly.', mode: 'typed' });
    expect(shortClose.status).toBe(400);

    // Valid closing statement -> seals 3-round verdict
    const validClose = await request(app)
      .post('/api/debate/rebuttal/closing')
      .set('Authorization', `Bearer ${advancedStudent.token}`)
      .send({
        rebuttalId,
        mode: 'typed',
        transcript:
          'Ultimately, balanced governance clearly outweighs unregulated release because structured safety audits protect public systems while keeping university research thriving across every discipline.',
      });
    expect(validClose.status).toBe(200);
    expect(validClose.body.closingScore).toBeGreaterThanOrEqual(40);
    expect(validClose.body.matchResult).toBeDefined();
    expect(['user', 'ai', 'tie']).toContain(validClose.body.matchResult.winner);
    expect(validClose.body.closingXpAwarded).toBeGreaterThan(0);

    // Unmentioned keyTerm "accountability" logged to WeakWord with source='debate'
    const debateWeak = await WeakWord.findOne({ userId: advancedStudent.user._id, source: 'debate' });
    expect(debateWeak).toBeTruthy();

    // Duplicate closing rejected with 409
    const dupClose = await request(app)
      .post('/api/debate/rebuttal/closing')
      .set('Authorization', `Bearer ${advancedStudent.token}`)
      .send({
        rebuttalId,
        mode: 'typed',
        transcript:
          'Ultimately, balanced governance clearly outweighs unregulated release because structured safety audits protect public systems while keeping university research thriving.',
      });
    expect(dupClose.status).toBe(409);
  });

  test('Live 1v1 Student Debate Arena enforces Advanced access, pairs FOR/AGAINST with WebRTC voice signalling, records rounds, and judges verdict', async () => {
    // Intermediate user blocked from Debate Arena (Advanced module gating)
    const interGate = await request(app)
      .post('/api/debate/live/queue')
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ department: 'CSE' });
    expect(interGate.status).toBe(403);

    const debater1 = await createTestUser({
      role: 'student',
      level: 'Advanced',
      onboardingCompleted: true,
      name: 'Priya RealIdentity',
      xp: 1200,
    });
    const debater2 = await createTestUser({
      role: 'student',
      level: 'Advanced',
      onboardingCompleted: true,
      name: 'Vikram RealIdentity',
      xp: 1300,
    });

    await DebateTopic.create({
      topic: 'Should open-weight AI models require pre-release safety audits?',
      context: 'Evaluate open scientific innovation versus systemic bio/cyber risk controls.',
      department: 'CSE',
      keyTerms: [
        { term: 'transparency', meaning: 'openness about training data and capabilities' },
        { term: 'governance', meaning: 'structured regulatory and institutional oversight' },
      ],
    });

    // Debater 1 enters queue first -> queued at position 1
    const q1 = await request(app)
      .post('/api/debate/live/queue')
      .set('Authorization', `Bearer ${debater1.token}`)
      .send({ department: 'CSE' });
    expect(q1.status).toBe(200);
    expect(q1.body.matched).toBe(false);
    expect(q1.body.position).toBe(1);

    // Debater 2 enters -> matched immediately with opposite stances & anonymized dragon call-signs
    const q2 = await request(app)
      .post('/api/debate/live/queue')
      .set('Authorization', `Bearer ${debater2.token}`)
      .send({ department: 'CSE' });
    expect(q2.status).toBe(200);
    expect(q2.body.matched).toBe(true);

    const matchId = q2.body.match._id;
    expect(q2.body.match.webrtcRole).toBe('answerer');
    expect(q2.body.match.myStance).toBe('against');
    expect(q2.body.match.opponentStance).toBe('for');
    expect(JSON.stringify(q2.body.match)).not.toContain('Priya');
    expect(JSON.stringify(q2.body.match)).not.toContain('Vikram');

    // Debater 1 polls queue status -> gets matched session as offerer (FOR)
    const status1 = await request(app)
      .get('/api/debate/live/queue/status')
      .set('Authorization', `Bearer ${debater1.token}`);
    expect(status1.status).toBe(200);
    expect(status1.body.matched).toBe(true);
    expect(status1.body.match._id).toBe(matchId);
    expect(status1.body.match.webrtcRole).toBe('offerer');
    expect(status1.body.match.myStance).toBe('for');
    expect(Array.isArray(status1.body.match.iceServers)).toBe(true);

    // Outsider blocked from reading or signalling in this live debate match
    const outsiderUser = await createTestUser({
      role: 'student',
      level: 'Advanced',
      onboardingCompleted: true,
      name: 'Outsider Debater',
      xp: 1200,
    });
    const outsiderRes = await request(app)
      .get(`/api/debate/live/matches/${matchId}`)
      .set('Authorization', `Bearer ${outsiderUser.token}`);
    expect(outsiderRes.status).toBe(403);

    // WebRTC SDP/ICE signalling + sinceSignalId isolation
    const sig1 = await request(app)
      .post(`/api/debate/live/matches/${matchId}/signal`)
      .set('Authorization', `Bearer ${debater2.token}`)
      .send({ type: 'ready', payload: { voiceMasked: true } });
    expect(sig1.status).toBe(201);
    const sigId1 = sig1.body.signalId;

    const sig2 = await request(app)
      .post(`/api/debate/live/matches/${matchId}/signal`)
      .set('Authorization', `Bearer ${debater1.token}`)
      .send({ type: 'offer', payload: { type: 'offer', sdp: 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n' } });
    expect(sig2.status).toBe(201);

    // Debater 1 sees Debater 2's ready signal, not their own offer
    const poll1 = await request(app)
      .get(`/api/debate/live/matches/${matchId}`)
      .set('Authorization', `Bearer ${debater1.token}`);
    expect(poll1.status).toBe(200);
    expect(poll1.body.signals.map((s) => s.type)).toContain('ready');
    expect(poll1.body.signals.map((s) => s.type)).not.toContain('offer');

    // Debater 2 polls with sinceSignalId = sigId1 -> gets offer cleanly
    const poll2 = await request(app)
      .get(`/api/debate/live/matches/${matchId}?sinceSignalId=${sigId1}`)
      .set('Authorization', `Bearer ${debater2.token}`);
    expect(poll2.status).toBe(200);
    expect(poll2.body.signals.map((s) => s.type)).toEqual(['offer']);

    // Short round rejected with 400
    const shortTurn = await request(app)
      .post(`/api/debate/live/matches/${matchId}/turn`)
      .set('Authorization', `Bearer ${debater1.token}`)
      .send({ round: 1, text: 'I agree.' });
    expect(shortTurn.status).toBe(400);

    // Debater 1 submits Round 1 (mentions transparency, omits governance) & Round 2
    const turn1A = await request(app)
      .post(`/api/debate/live/matches/${matchId}/turn`)
      .set('Authorization', `Bearer ${debater1.token}`)
      .send({
        round: 1,
        durationSeconds: 35,
        text: 'Mandatory pre-release safety audits promote transparency while preventing high-consequence failures in public infrastructure and critical healthcare deployments.',
      });
    expect(turn1A.status).toBe(201);
    expect(turn1A.body.match.turns).toHaveLength(1);

    // Duplicate Round 1 blocked with 409
    const dupRound = await request(app)
      .post(`/api/debate/live/matches/${matchId}/turn`)
      .set('Authorization', `Bearer ${debater1.token}`)
      .send({
        round: 1,
        text: 'Repeating round one argument with sufficient words should be rejected as conflict.',
      });
    expect(dupRound.status).toBe(409);

    const turn1B = await request(app)
      .post(`/api/debate/live/matches/${matchId}/turn`)
      .set('Authorization', `Bearer ${debater2.token}`)
      .send({
        round: 1,
        durationSeconds: 40,
        text: 'Strict licensing regimes slow university research, concentrate AI power in closed monopolies, and reduce independent verification by security teams.',
      });
    expect(turn1B.status).toBe(201);
    expect(turn1B.body.match.turns).toHaveLength(2);

    // Finish & Judge Match -> returns FOR vs AGAINST scores, winnerStance, idempotent XP & WeakWord logging
    const end1 = await request(app)
      .post(`/api/debate/live/matches/${matchId}/end`)
      .set('Authorization', `Bearer ${debater1.token}`)
      .send({});
    expect(end1.status).toBe(200);
    expect(end1.body.match.status).toBe('ended');
    expect(end1.body.verdict.forScore).toBeGreaterThanOrEqual(30);
    expect(end1.body.verdict.againstScore).toBeGreaterThanOrEqual(30);
    expect(['for', 'against', 'tie']).toContain(end1.body.verdict.winnerStance);
    expect(end1.body.xpEarned).toBeGreaterThan(0);

    // Re-calling /end by same user is idempotent (same xpEarned, totalUserXp unchanged)
    const repeatEnd = await request(app)
      .post(`/api/debate/live/matches/${matchId}/end`)
      .set('Authorization', `Bearer ${debater1.token}`)
      .send({});
    expect(repeatEnd.status).toBe(200);
    expect(repeatEnd.body.totalUserXp).toBe(end1.body.totalUserXp);

    // Missed keyTerm ("governance") saved to WeakWord source='debate' for debater1
    const liveDebateWeak = await WeakWord.findOne({
      userId: debater1.user._id,
      source: 'debate',
      word: 'governance',
    });
    expect(liveDebateWeak).toBeTruthy();

    // Debater 2 can also claim their own match verdict XP independently
    const end2 = await request(app)
      .post(`/api/debate/live/matches/${matchId}/end`)
      .set('Authorization', `Bearer ${debater2.token}`)
      .send({});
    expect(end2.status).toBe(200);
    expect(end2.body.xpEarned).toBeGreaterThan(0);

    // Match appears in /api/debate/live/matches/me
    const myMatches = await request(app)
      .get('/api/debate/live/matches/me')
      .set('Authorization', `Bearer ${debater1.token}`);
    expect(myMatches.status).toBe(200);
    expect(myMatches.body.some((m) => m._id === matchId && m.status === 'ended')).toBe(true);
  });
});
