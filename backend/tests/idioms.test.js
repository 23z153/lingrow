const request = require('supertest');
const createApp = require('../src/app');
const User = require('../src/models/User');
const IdiomPhrase = require('../src/models/IdiomPhrase');
const IdiomProgress = require('../src/models/IdiomProgress');
const { SEED_IDIOMS_DATA } = require('../src/seedIdioms');
const { createTestUser } = require('./helpers/createUser');

const app = createApp();

describe('Idioms & Phrasal Verbs Grove API Tests', () => {
  let studentToken;
  let studentUser;
  let testIdiom;
  let testPhrasalVerb;

  beforeEach(async () => {
    // 1. Create a student user
    const student = await createTestUser({
      name: 'Grove Explorer',
      role: 'student',
      level: 'Intermediate',
      onboardingCompleted: true,
    });
    studentToken = student.token;
    studentUser = student.user;

    // 2. Insert test items from seed data
    await IdiomPhrase.deleteMany({});
    await IdiomProgress.deleteMany({});

    const inserted = await IdiomPhrase.insertMany(SEED_IDIOMS_DATA.slice(0, 4));
    testIdiom = inserted.find((i) => i.type === 'idiom');
    testPhrasalVerb = inserted.find((i) => i.type === 'phrasal_verb');
  });

  test('Auth guard: unauthenticated request to /api/idioms returns 401', async () => {
    const res = await request(app).get('/api/idioms');
    expect(res.status).toBe(401);
  });

  test('GET /api/idioms returns list of expressions with user mastery stats', async () => {
    const res = await request(app)
      .get('/api/idioms')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
    const item = res.body[0];
    expect(item).toHaveProperty('expression');
    expect(item).toHaveProperty('stage1_discover');
    expect(item.userProgress).toHaveProperty('mastery', 'new');
  });

  test('GET /api/idioms filters by type=phrasal_verb', async () => {
    const res = await request(app)
      .get('/api/idioms?type=phrasal_verb')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    for (const item of res.body) {
      expect(item.type).toBe('phrasal_verb');
    }
  });

  test('GET /api/idioms/grouped-verbs returns grouped base verbs', async () => {
    const res = await request(app)
      .get('/api/idioms/grouped-verbs')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    if (res.body.length > 0) {
      expect(res.body[0]).toHaveProperty('baseVerb');
      expect(res.body[0]).toHaveProperty('total');
      expect(res.body[0]).toHaveProperty('items');
    }
  });

  test('GET /api/idioms/stats returns accurate counts', async () => {
    const res = await request(app)
      .get('/api/idioms/stats')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('total');
    expect(res.body).toHaveProperty('mastered', 0);
    expect(res.body).toHaveProperty('familiar', 0);
    expect(res.body).toHaveProperty('new');
    expect(res.body.total).toBe(res.body.new);
  });

  test('POST /api/idioms/:id/stage2-understand evaluates MCQ and returns distractor rationales', async () => {
    const target = testIdiom;
    const correctIdx = target.stage2_understand.correctAnswer;

    const res = await request(app)
      .post(`/api/idioms/${target._id}/stage2-understand`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ selectedOption: correctIdx });

    expect(res.status).toBe(200);
    expect(res.body.isCorrect).toBe(true);
    expect(res.body.explanation).toBeTruthy();
    expect(Array.isArray(res.body.distractorRationales)).toBe(true);
    expect(res.body.distractorRationales.length).toBe(4);
    expect(res.body.xpEarned).toBe(10);
    expect(res.body.mastery).toBe('familiar');

    // Verify progress saved in database
    const prog = await IdiomProgress.findOne({ user: studentUser._id, expression: target._id });
    expect(prog).toBeTruthy();
    expect(prog.stage2Passed).toBe(true);
    expect(prog.attempts).toBe(1);
  });

  test('POST /api/idioms/:id/stage3-use evaluates practice and transitions mastery', async () => {
    const target = testIdiom;

    const res = await request(app)
      .post(`/api/idioms/${target._id}/stage3-use`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        fillInBlankAnswer: target.stage3_use.fillInBlank.correctAnswer,
        sentenceRewriteAnswer: `We had to ${target.expression} to finish the final project.`,
        spokenTranscript: target.stage3_use.speakingPrompt.referenceText,
      });

    expect(res.status).toBe(200);
    expect(res.body.isPassed).toBe(true);
    expect(res.body.score).toBeGreaterThanOrEqual(60);
    expect(res.body.fillCorrect).toBe(true);
    expect(res.body.mastery).toBe('familiar');
    expect(res.body.nextReviewDate).toBeTruthy();
    expect(res.body.xpEarned).toBeGreaterThan(0);

    // Second successful attempt advances to 'mastered'
    const res2 = await request(app)
      .post(`/api/idioms/${target._id}/stage3-use`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        fillInBlankAnswer: target.stage3_use.fillInBlank.correctAnswer,
        sentenceRewriteAnswer: `We had to ${target.expression} to finish the final project.`,
        spokenTranscript: target.stage3_use.speakingPrompt.referenceText,
      });

    expect(res2.status).toBe(200);
    expect(res2.body.mastery).toBe('mastered');

    const prog = await IdiomProgress.findOne({ user: studentUser._id, expression: target._id });
    expect(prog.mastery).toBe('mastered');
  });
});

describe('Whispering Grove upgrade regressions', () => {
  let studentToken;
  let studentUser;
  let expressions;

  beforeEach(async () => {
    const student = await createTestUser({
      name: 'Grove Regression',
      role: 'student',
      level: 'Intermediate',
      onboardingCompleted: true,
    });
    studentToken = student.token;
    studentUser = student.user;

    await IdiomPhrase.deleteMany({});
    await IdiomProgress.deleteMany({});
    expressions = await IdiomPhrase.insertMany(SEED_IDIOMS_DATA.slice(0, 6));
  });

  const asStudent = (req) => req.set('Authorization', `Bearer ${studentToken}`);

  test('GET /api/idioms?fields=summary returns only card fields', async () => {
    const res = await asStudent(request(app).get('/api/idioms?fields=summary'));
    expect(res.status).toBe(200);
    const item = res.body[0];
    expect(item).toHaveProperty('meaning');
    expect(item).toHaveProperty('userProgress.state', 'new');
    expect(item).not.toHaveProperty('stage2_understand');
    expect(item).not.toHaveProperty('stage3_use');
  });

  test('GET /api/idioms/:id does not leak grading keys', async () => {
    const res = await asStudent(request(app).get(`/api/idioms/${expressions[0]._id}`));
    expect(res.status).toBe(200);
    const exp = res.body.expression;
    expect(exp.stage2_understand).not.toHaveProperty('correctAnswer');
    expect(exp.stage2_understand).not.toHaveProperty('explanation');
    expect(exp.stage2_understand).not.toHaveProperty('distractorRationales');
    expect(exp.stage3_use.fillInBlank).not.toHaveProperty('correctAnswer');
    expect(exp.stage3_use.sentenceRewrite).not.toHaveProperty('expectedSentence');
    // The speaking reference text is shown to the student on purpose.
    expect(exp.stage3_use.speakingPrompt.referenceText).toBeTruthy();
  });

  test('Stage 2 XP is idempotent across repeated correct submissions', async () => {
    const target = expressions[0];
    const opt = target.stage2_understand.correctAnswer;

    const res1 = await asStudent(request(app).post(`/api/idioms/${target._id}/stage2-understand`).send({ selectedOption: opt }));
    expect(res1.status).toBe(200);
    expect(res1.body.xpEarned).toBe(10);
    expect(res1.body.state).toBe('learning');

    const res2 = await asStudent(request(app).post(`/api/idioms/${target._id}/stage2-understand`).send({ selectedOption: opt }));
    expect(res2.status).toBe(200);
    expect(res2.body.isCorrect).toBe(true);
    expect(res2.body.xpEarned).toBe(0);
    expect(res2.body.state).toBe('learning');

    const count = await IdiomProgress.countDocuments({ user: studentUser._id, expression: target._id });
    expect(count).toBe(1);
  });

  test('Stage 2 rejects out-of-range options', async () => {
    const target = expressions[0];
    const res = await asStudent(request(app).post(`/api/idioms/${target._id}/stage2-understand`).send({ selectedOption: 99 }));
    expect(res.status).toBe(400);
    const res2 = await asStudent(request(app).post(`/api/idioms/${target._id}/stage2-understand`).send({}));
    expect(res2.status).toBe(400);
  });

  test('Stage 3 rejects a completely empty submission without creating progress', async () => {
    const target = expressions[0];
    const res = await asStudent(request(app).post(`/api/idioms/${target._id}/stage3-use`).send({}));
    expect(res.status).toBe(400);
    const count = await IdiomProgress.countDocuments({ user: studentUser._id, expression: target._id });
    expect(count).toBe(0);
  });

  test('an empty fill-in answer is never graded as correct', async () => {
    const target = expressions[0];
    const res = await asStudent(
      request(app).post(`/api/idioms/${target._id}/stage3-use`).send({
        fillInBlankAnswer: '',
        sentenceRewriteAnswer: `We had to ${target.expression} to finish the project.`,
        spokenTranscript: '',
      })
    );
    expect(res.status).toBe(200);
    expect(res.body.fillCorrect).toBe(false);
  });

  test('Master stage recall challenge grades server-side and reschedules', async () => {
    const target = expressions[0];
    const correctMeaning = target.stage1_discover.figurativeMeaning;

    const ch = await asStudent(request(app).get(`/api/idioms/${target._id}/review`));
    expect(ch.status).toBe(200);
    expect(ch.body.options.length).toBe(4);
    expect(ch.body).not.toHaveProperty('correctMeaning');
    const correctIndex = ch.body.options.findIndex((o) => o.text === correctMeaning);
    expect(correctIndex).toBeGreaterThanOrEqual(0);

    // Wrong answer first: state must not advance and a lapse is recorded.
    const wrongIndex = (correctIndex + 1) % 4;
    const wrong = await asStudent(request(app).post(`/api/idioms/${target._id}/review`).send({ selectedIndex: wrongIndex }));
    expect(wrong.status).toBe(200);
    expect(wrong.body.isCorrect).toBe(false);
    expect(wrong.body.nextReviewDate).toBeTruthy();

    // Correct answer: options are rebuilt deterministically.
    const right = await asStudent(request(app).post(`/api/idioms/${target._id}/review`).send({ selectedIndex: correctIndex }));
    expect(right.status).toBe(200);
    expect(right.body.isCorrect).toBe(true);
    expect(right.body.correctMeaning).toBe(correctMeaning);
  });

  test('a legacy progress document (pre-upgrade fields) still works', async () => {
    const target = expressions[0];
    // Insert a raw document that only has the old schema fields.
    await IdiomProgress.collection.insertOne({
      user: studentUser._id,
      expression: target._id,
      mastery: 'familiar',
      attempts: 3,
      correctCount: 1,
      stage2Passed: true,
      stage3Passed: false,
      lastScore: 70,
      history: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const stats = await asStudent(request(app).get('/api/idioms/stats'));
    expect(stats.status).toBe(200);
    expect(stats.body.familiar).toBe(1);

    const res = await asStudent(
      request(app).post(`/api/idioms/${target._id}/stage3-use`).send({
        fillInBlankAnswer: target.stage3_use.fillInBlank.correctAnswer,
        sentenceRewriteAnswer: `We had to ${target.expression} yesterday.`,
        spokenTranscript: '',
      })
    );
    expect(res.status).toBe(200);
    expect(res.body.state).toBeTruthy();
  });

  test('Beginner-tier students cannot access the Grove', async () => {
    const beginner = await createTestUser({ role: 'student', level: 'Beginner', onboardingCompleted: true });
    const res = await request(app).get('/api/idioms').set('Authorization', `Bearer ${beginner.token}`);
    expect(res.status).toBe(403);
  });
});
