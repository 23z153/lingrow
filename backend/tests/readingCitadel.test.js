'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const User = require('../src/models/User');
const ReadingPassage = require('../src/models/ReadingPassage');
const ReadingAttempt = require('../src/models/ReadingAttempt');
const WeakWord = require('../src/models/WeakWord');
const VocabWord = require('../src/models/VocabWord');
const TutorMemory = require('../src/models/TutorMemory');
const TutorMessage = require('../src/models/TutorMessage');
const { importCuratedPassages } = require('../src/importPassages');
const {
  validatePassagePayload,
  generateAndVerifyPassage,
  ensurePassagesWithLock,
  getActiveGenerationLocks,
  clearGenerationState,
} = require('../src/services/readingService');
const { computeAdaptiveTier } = require('../src/services/recommendationService');
const { getBandForTier } = require('../src/config/readingConfig');
const { createTestUser } = require('./helpers/createUser');

const app = createApp();
jest.setTimeout(60000);

function makeValidBodyForTier1(wordCountTarget = 95) {
  const sentence = 'Engineers write clean tests to keep modern cloud systems fast and safe today.'; // 13 words
  const reps = Math.ceil(wordCountTarget / 13);
  return Array.from({ length: reps }, () => sentence).join(' ');
}

function makeValidQuestions(override = {}) {
  return [
    {
      type: 'main_idea',
      prompt: 'What is the main topic of the passage?',
      options: ['Cloud testing', 'Cooking pasta', 'Mountain hiking', 'Classic painting'],
      correctIndex: 0,
      explanation: 'The passage discusses engineers writing tests for cloud systems.',
      ...override,
    },
    {
      type: 'detail',
      prompt: 'Who writes the tests?',
      options: ['Chefs', 'Engineers', 'Musicians', 'Pilots'],
      correctIndex: 1,
      explanation: 'It says engineers write clean tests.',
    },
    {
      type: 'vocab_in_context',
      targetWord: 'clean',
      prompt: 'What does clean mean here?',
      options: ['Messy', 'Clear and well structured', 'Heavy', 'Slow'],
      correctIndex: 1,
      explanation: 'Clean code or tests are clear and well structured.',
    },
    {
      type: 'tf_ng',
      prompt: 'Clean tests help keep cloud systems fast and safe.',
      options: ['True', 'False', 'Not Given', 'Uncertain'],
      correctIndex: 0,
      explanation: 'Stated directly in the text.',
    },
  ];
}

describe("Scholar's Citadel: Curated Library, Recommendation, Adaptation, AI Pipeline, Grading & RBAC", () => {
  let beginnerStudent, intermediateStudent, teacher, admin;

  beforeEach(async () => {
    clearGenerationState();
    delete process.env.READING_BG_GENERATION;
    await importCuratedPassages({ silent: true });

    beginnerStudent = await createTestUser({
      role: 'student',
      level: 'Beginner',
      onboardingCompleted: true,
      interests: ['technology-software', 'ai-data', 'science-space'],
      interestsOnboardingCompleted: true,
      batch: 'CSE-A',
    });

    intermediateStudent = await createTestUser({
      role: 'student',
      level: 'Intermediate',
      onboardingCompleted: true,
      interests: ['finance-economics', 'business-startups', 'law-politics'],
      interestsOnboardingCompleted: false, // test that requireOnboarded ONLY lets feed load without interests gate
      batch: 'CSE-A',
    });

    teacher = await createTestUser({ role: 'teacher', batch: 'CSE-A' });
    admin = await createTestUser({ role: 'admin' });
  });

  test('Curated passage import seeds 60 approved passages idempotently across all 15 interests', async () => {
    const firstCount = await ReadingPassage.countDocuments({ source: 'curated', status: 'approved' });
    expect(firstCount).toBe(60);

    await importCuratedPassages({ silent: true });
    const secondCount = await ReadingPassage.countDocuments({ source: 'curated', status: 'approved' });
    expect(secondCount).toBe(60);
  });

  test('GET /api/reading/feed works with requireOnboarded only, uses ~70/30 mix, never leaks answers, and excludes completed passages', async () => {
    // Student with interestsOnboardingCompleted=false still allowed per requirement
    const openRes = await request(app)
      .get('/api/reading/feed?limit=10')
      .set('Authorization', `Bearer ${intermediateStudent.token}`);
    expect(openRes.status).toBe(200);

    const feedRes = await request(app)
      .get('/api/reading/feed?limit=10')
      .set('Authorization', `Bearer ${beginnerStudent.token}`);
    expect(feedRes.status).toBe(200);
    expect(feedRes.body.currentTier).toBe(1);
    expect(feedRes.body.cefr).toBe('A1');
    expect(feedRes.body.items.length).toBe(10);

    const primaryCount = feedRes.body.items.filter((i) => i.feedReason === 'your_interest').length;
    const exploreCount = feedRes.body.items.filter((i) => i.feedReason === 'exploration').length;
    expect(primaryCount).toBeGreaterThanOrEqual(6);
    expect(exploreCount).toBeGreaterThanOrEqual(2);

    // Ensure ZERO correctIndex / explanation leaked on feed or passage GET or start
    const firstPassage = feedRes.body.items[0];
    firstPassage.questions.forEach((q) => {
      expect(q.correctIndex).toBeUndefined();
      expect(q.explanation).toBeUndefined();
    });

    const getRes = await request(app)
      .get(`/api/reading/passages/${firstPassage.id}`)
      .set('Authorization', `Bearer ${beginnerStudent.token}`);
    expect(getRes.status).toBe(200);
    getRes.body.passage.questions.forEach((q) => {
      expect(q.correctIndex).toBeUndefined();
      expect(q.explanation).toBeUndefined();
    });

    // Complete first passage -> must be excluded on next feed call
    await request(app)
      .post(`/api/reading/passages/${firstPassage.id}/submit`)
      .set('Authorization', `Bearer ${beginnerStudent.token}`)
      .send({ answers: [{ questionIndex: 0, selectedIndex: 0 }], readingTimeSeconds: 45 });

    const nextFeed = await request(app)
      .get('/api/reading/feed?limit=20')
      .set('Authorization', `Bearer ${beginnerStudent.token}`);
    const ids = nextFeed.body.items.map((i) => i.id);
    expect(ids).not.toContain(firstPassage.id);
  });

  test('Validation rejects bad JSON/schema, out-of-band readability, and missing correctIndex', () => {
    const band = getBandForTier(1);
    // Out-of-band too short
    const shortRes = validatePassagePayload(
      {
        title: 'Too Short',
        body: 'Just five tiny words here.',
        interestKeys: ['technology-software'],
        questions: makeValidQuestions(),
      },
      1,
      ['technology-software']
    );
    expect(shortRes.valid).toBe(false);
    expect(shortRes.errors.some((e) => e.includes('outside Tier 1'))).toBe(true);

    // Tier 3 readability band mismatch (elementary Flesch-Kincaid or too short)
    const tier3Bad = validatePassagePayload(
      {
        title: 'Tier 3 Too Short',
        body: makeValidBodyForTier1(band.wordCount.min + 5),
        interestKeys: ['technology-software'],
        questions: makeValidQuestions(),
      },
      3,
      ['technology-software']
    );
    expect(tier3Bad.valid).toBe(false);

    // Missing correctIndex
    const badQuestions = makeValidQuestions();
    delete badQuestions[0].correctIndex;
    const missingAnsRes = validatePassagePayload(
      {
        title: 'Valid Prose Bad Q',
        body: makeValidBodyForTier1(95),
        interestKeys: ['technology-software'],
        questions: badQuestions,
      },
      1,
      ['technology-software']
    );
    expect(missingAnsRes.valid).toBe(false);
    expect(missingAnsRes.errors.some((e) => e.includes('correctIndex'))).toBe(true);
  });

  test('AI generation retries up to 2 times on validation failure, verifies via Verifier, uses in-flight lock, and falls back gracefully offline', async () => {
    // 1. Offline / null response fallback
    const offline = await generateAndVerifyPassage({
      interestKey: 'technology-software',
      tier: 1,
      llmFn: async () => null,
    });
    expect(offline.ok).toBe(false);
    expect(offline.reason).toBe('llm_unavailable');

    // 2. Retry on attempt 1 (bad JSON), then succeed on attempt 2 (generator + verifier)
    let callNum = 0;
    const goodPayload = {
      title: 'Edge Microservices Verified',
      subtopic: 'Cloud Resilience',
      body: makeValidBodyForTier1(98),
      glossary: [{ word: 'cloud', meaning: 'remote server computing', phonetic: '/klaʊd/', partOfSpeech: 'noun' }],
      questions: makeValidQuestions(),
    };
    const mockLlm = jest.fn(async () => {
      callNum += 1;
      if (callNum === 1) return { content: 'NOT VALID JSON' };
      if (callNum === 2) return { content: JSON.stringify(goodPayload) };
      return { content: JSON.stringify({ approved: true, issues: [] }) };
    });

    const genRes = await generateAndVerifyPassage({
      interestKey: 'technology-software',
      tier: 1,
      llmFn: mockLlm,
    });
    expect(genRes.ok).toBe(true);
    expect(genRes.attempts).toBe(2);
    expect(genRes.passage.source).toBe('ai_generated');
    expect(genRes.passage.verified).toBe(true);
    expect(genRes.passage.needsReview).toBe(true);

    // 3. In-flight lock per interest+tier deduplicates concurrent calls
    let delayedCalls = 0;
    const slowLlm = async () => {
      delayedCalls += 1;
      await new Promise((r) => setTimeout(r, 40));
      return null;
    };
    // Delete robotics passages / pick custom interest with 0 unread passages so ensurePassagesWithLock triggers
    const [p1, p2] = await Promise.all([
      ensurePassagesWithLock({ interestKey: 'quantum-test-lock', tier: 2, minUnread: 2, llmFn: slowLlm }),
      ensurePassagesWithLock({ interestKey: 'quantum-test-lock', tier: 2, minUnread: 2, llmFn: slowLlm }),
    ]);
    expect(p1.started).toBe(true);
    expect(p2.started).toBe(false);
    expect(p2.locked).toBe(true);

    // 4. Global concurrency cap stops fan-out across different interests while 1 job runs
    const fanOutBlocked = await ensurePassagesWithLock({ interestKey: 'other-topic-lock', tier: 1, llmFn: slowLlm });
    expect(fanOutBlocked.started).toBe(false);
    expect(fanOutBlocked.reason).toBe('concurrency_cap');

    await Promise.all([p1.promise, p2.promise]);
    expect(delayedCalls).toBe(1);

    // 5. Key cooldown prevents immediate re-trigger right after job finishes/fails
    const keyCooldownRes = await ensurePassagesWithLock({ interestKey: 'quantum-test-lock', tier: 2, llmFn: slowLlm });
    expect(keyCooldownRes.started).toBe(false);
    expect(keyCooldownRes.reason).toBe('key_cooldown');

    // 6. Per-student cooldown stops one student spamming across different interests/tiers
    const firstUserCall = await ensurePassagesWithLock({
      interestKey: 'spam-topic-a',
      tier: 1,
      userId: beginnerStudent.user._id,
      llmFn: slowLlm,
    });
    expect(firstUserCall.started).toBe(true);
    await firstUserCall.promise;

    const secondUserSpamCall = await ensurePassagesWithLock({
      interestKey: 'spam-topic-b',
      tier: 2,
      userId: beginnerStudent.user._id,
      llmFn: slowLlm,
    });
    expect(secondUserSpamCall.started).toBe(false);
    expect(secondUserSpamCall.reason).toBe('user_cooldown');

    // 7. READING_BG_GENERATION=false disables student background generation
    process.env.READING_BG_GENERATION = 'false';
    const disabledRes = await ensurePassagesWithLock({ interestKey: 'fresh-topic', tier: 3, llmFn: slowLlm });
    expect(disabledRes.started).toBe(false);
    expect(disabledRes.disabled).toBe(true);
    delete process.env.READING_BG_GENERATION;
  });

  test('Grading, XP, daily streak, Curious Mind badge, WeakWord logging, Vocab Forge add, TutorMemory & liveTaskContext work end-to-end', async () => {
    const passages = await ReadingPassage.find({ tier: 1, status: 'approved' }).limit(5);
    expect(passages.length).toBeGreaterThanOrEqual(5);

    // Also make distinct interest keys across the 5 passages so Curious Mind triggers
    const distinctKeys = ['technology-software', 'ai-data', 'science-space', 'environment', 'sports'];
    for (let i = 0; i < 5; i += 1) {
      passages[i].interestKeys = [distinctKeys[i]];
      await passages[i].save();
    }

    const p0 = passages[0];
    const firstStartRes = await request(app)
      .post(`/api/reading/passages/${p0._id}/start`)
      .set('Authorization', `Bearer ${beginnerStudent.token}`);
    expect(firstStartRes.status).toBe(201);

    // Exiting passage closes/abandons in-progress attempt; re-opening creates a fresh session
    const abandonRes = await request(app)
      .post(`/api/reading/passages/${p0._id}/abandon`)
      .set('Authorization', `Bearer ${beginnerStudent.token}`)
      .send({ attemptId: firstStartRes.body.attemptId });
    expect(abandonRes.status).toBe(200);
    expect(abandonRes.body.deletedCount).toBe(1);

    const startRes = await request(app)
      .post(`/api/reading/passages/${p0._id}/start`)
      .set('Authorization', `Bearer ${beginnerStudent.token}`);
    expect(startRes.status).toBe(201);
    const attemptId = startRes.body.attemptId;
    expect(attemptId).not.toBe(firstStartRes.body.attemptId);

    // Word lookup + add to Vocabulary Forge
    const lookupRes = await request(app)
      .get(`/api/reading/words/${p0.glossary[0]?.word || 'version'}?passageId=${p0._id}&attemptId=${attemptId}`)
      .set('Authorization', `Bearer ${beginnerStudent.token}`);
    expect(lookupRes.status).toBe(200);
    expect(lookupRes.body.word).toBeTruthy();

    const forgeRes = await request(app)
      .post(`/api/reading/words/${lookupRes.body.word}/forge`)
      .set('Authorization', `Bearer ${beginnerStudent.token}`)
      .send({ meaning: lookupRes.body.meaning });
    expect(forgeRes.status).toBe(201);
    const savedVocab = await VocabWord.findOne({ word: lookupRes.body.word });
    expect(savedVocab).toBeTruthy();

    // Submit p0 with intentionally missed vocab_in_context question -> logs WeakWord & TutorMemory
    const wrongAnswers = p0.questions.map((q, idx) => ({
      questionIndex: idx,
      selectedIndex: q.type === 'vocab_in_context' ? (q.correctIndex + 1) % 4 : q.correctIndex,
    }));

    const submitRes = await request(app)
      .post(`/api/reading/passages/${p0._id}/submit`)
      .set('Authorization', `Bearer ${beginnerStudent.token}`)
      .send({ attemptId, answers: wrongAnswers, readingTimeSeconds: 50 });

    expect(submitRes.status).toBe(200);
    expect(submitRes.body.wpm).toBeGreaterThan(20);
    expect(submitRes.body.xpBreakdown.totalXp).toBeGreaterThanOrEqual(20);
    expect(submitRes.body.questions[0].correctIndex).toBeDefined();
    expect(submitRes.body.questions[0].explanation).toBeTruthy();

    const weakReading = await WeakWord.find({ userId: beginnerStudent.user._id, source: 'reading' });
    expect(weakReading.length).toBeGreaterThanOrEqual(1);

    const readingMemories = await TutorMemory.find({ user: beginnerStudent.user._id, category: 'weakness' });
    expect(readingMemories.length).toBeGreaterThanOrEqual(1);

    // Complete 4 more passages across different interests -> unlock Curious Mind badge!
    let curiousAwarded = false;
    for (let i = 1; i < 5; i += 1) {
      const pi = passages[i];
      const allCorrect = pi.questions.map((q, idx) => ({ questionIndex: idx, selectedIndex: q.correctIndex }));
      const s = await request(app)
        .post(`/api/reading/passages/${pi._id}/submit`)
        .set('Authorization', `Bearer ${beginnerStudent.token}`)
        .send({ answers: allCorrect, readingTimeSeconds: 40 });
      if ((s.body.badgesUnlocked || []).some((b) => b.key === 'curious_mind')) {
        curiousAwarded = true;
      }
    }
    expect(curiousAwarded).toBe(true);

    // Tutor message injects Scholar's Citadel reading stats into liveTaskSnapshot
    const tutorRes = await request(app)
      .post('/api/tutor/message')
      .set('Authorization', `Bearer ${beginnerStudent.token}`)
      .send({ message: 'How is my reading progress?' });
    expect(tutorRes.status).toBe(201);

    const savedMsg = await TutorMessage.findOne({ user: beginnerStudent.user._id, role: 'user' }).sort({ createdAt: -1 });
    expect(savedMsg.liveTaskSnapshot.readingPassagesDone).toBe(5);
    expect(savedMsg.liveTaskSnapshot.readingInterests).toEqual(beginnerStudent.user.interests);
  });

  test('Difficulty adaptation moves tier UP (>80% rolling last 3) and DOWN (<50% rolling last 3)', async () => {
    const anyPassages = await ReadingPassage.find({ status: 'approved' }).limit(6);

    // 3 high scores (>80%) from Beginner Tier 1 -> promotes to Tier 2
    for (let i = 0; i < 3; i += 1) {
      await ReadingAttempt.create({
        userId: beginnerStudent.user._id,
        passageId: anyPassages[i]._id,
        status: 'completed',
        startedAt: new Date(Date.now() - 100000 + i * 10000),
        finishedAt: new Date(Date.now() - 90000 + i * 10000),
        score: 90,
        tierAtAttempt: 1,
      });
    }
    const afterUp = await computeAdaptiveTier(beginnerStudent.user);
    expect(afterUp.tier).toBe(2);

    // Subsequent 3 low scores (<50%) -> steps back DOWN to Tier 1
    for (let i = 3; i < 6; i += 1) {
      await ReadingAttempt.create({
        userId: beginnerStudent.user._id,
        passageId: anyPassages[i]._id,
        status: 'completed',
        startedAt: new Date(Date.now() - 50000 + i * 10000),
        finishedAt: new Date(Date.now() - 40000 + i * 10000),
        score: 25,
        tierAtAttempt: 2,
      });
    }
    const afterDown = await computeAdaptiveTier(beginnerStudent.user);
    expect(afterDown.tier).toBe(1);
  });

  test('RBAC & Teacher/Admin workflows: student blocked, teacher/admin can view analytics, create/approve/retire passages & flag', async () => {
    const denied = await request(app)
      .get('/api/reading/analytics')
      .set('Authorization', `Bearer ${beginnerStudent.token}`);
    expect(denied.status).toBe(403);

    const deniedAdmin = await request(app)
      .get('/api/reading/admin/passages')
      .set('Authorization', `Bearer ${beginnerStudent.token}`);
    expect(deniedAdmin.status).toBe(403);

    const analyticsRes = await request(app)
      .get('/api/reading/analytics')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body).toHaveProperty('decliningStudents');

    const createRes = await request(app)
      .post('/api/reading/admin/passages')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'Teacher Curated Sample',
        subtopic: 'Software Quality',
        interestKeys: ['technology-software'],
        tier: 1,
        body: makeValidBodyForTier1(95),
        questions: makeValidQuestions(),
      });
    expect(createRes.status).toBe(201);
    const createdId = createRes.body.passage._id;

    // Student flags it -> sets needsReview=true, then teacher retires it
    const flagRes = await request(app)
      .post(`/api/reading/passages/${createdId}/flag`)
      .set('Authorization', `Bearer ${beginnerStudent.token}`)
      .send({ reason: 'Typo check' });
    expect(flagRes.status).toBe(200);
    expect(flagRes.body.needsReview).toBe(true);

    const retireRes = await request(app)
      .patch(`/api/reading/admin/passages/${createdId}/status`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ status: 'retired' });
    expect(retireRes.status).toBe(200);
    expect(retireRes.body.passage.status).toBe('retired');
  });
});
