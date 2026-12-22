const request = require('supertest');
const createApp = require('../src/app');
const IdiomPhrase = require('../src/models/IdiomPhrase');
const IdiomProgress = require('../src/models/IdiomProgress');
const { SEED_IDIOMS_DATA } = require('../src/seedIdioms');
const { createTestUser } = require('./helpers/createUser');
const conversation = require('../src/services/idiomConversationService');

const app = createApp();

const VALID_AI_PAYLOAD = {
  meaning: 90,
  context: 80,
  grammar: 85,
  naturalness: 80,
  expressionUse: 90,
  feedback: 'Good use of the expression. Tighten the sentence structure.',
  betterExample: 'I had to burn the midnight oil, but the report was finished on time.',
  partnerFollowUp: 'Nice. Did that affect your focus the next day?',
};

describe('Grove Conversations (optional AI practice)', () => {
  let studentToken;
  let expression;
  let studentUser;

  beforeEach(async () => {
    const student = await createTestUser({ role: 'student', level: 'Intermediate', onboardingCompleted: true });
    studentToken = student.token;
    studentUser = student.user;

    await IdiomPhrase.deleteMany({});
    await IdiomProgress.deleteMany({});
    const inserted = await IdiomPhrase.insertMany(SEED_IDIOMS_DATA.slice(0, 4));
    expression = inserted[0]; // "Burn the midnight oil" (Campus & Academics)

    conversation.__resetEvaluator();
  });

  afterEach(() => {
    conversation.__resetEvaluator();
    delete process.env.IDIOM_CONVERSATION_TIMEOUT_MS;
  });

  test('GET scenarios returns all situations with category-relevant ones first', async () => {
    const res = await request(app)
      .get(`/api/idioms/${expression._id}/conversation/scenarios`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.scenarios.length).toBe(6);
    expect(res.body.scenarios[0].recommended).toBe(true);
    // No grading keys are ever sent to the browser.
    expect(JSON.stringify(res.body)).not.toMatch(/correctAnswer|distractor|rationale/i);
  });

  test('POST reply evaluates a valid AI response and computes the overall score server-side', async () => {
    conversation.__setEvaluator(async () => ({ reply: JSON.stringify(VALID_AI_PAYLOAD) }));

    const res = await request(app)
      .post(`/api/idioms/${expression._id}/conversation/reply`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        scenarioId: 'college-discussion',
        studentReply: 'I had to burn the midnight oil to finish the seminar report, but I learned a lot.',
      });

    expect(res.status).toBe(200);
    expect(res.body.criteria.meaning).toBe(90);
    expect(res.body.expressionUsed).toBe(true);
    // weighted: 90*.25 + 80*.2 + 85*.2 + 80*.15 + 90*.2 = 85.5 -> 86
    expect(res.body.overall).toBe(86);
    expect(res.body.passed).toBe(true);
    expect(res.body.feedback).toBeTruthy();
    expect(res.body.betterExample).toBeTruthy();

    const progress = await IdiomProgress.findOne({ user: studentUser._id, expression: expression._id });
    expect(progress).toBeTruthy();
    expect(progress.lastConversationScore).toBe(86);
    expect(progress.history.some((h) => h.stage === 'conversation')).toBe(true);
  });

  test('missing expression in the reply caps the expression score', async () => {
    conversation.__setEvaluator(async () => ({ reply: JSON.stringify(VALID_AI_PAYLOAD) }));

    const res = await request(app)
      .post(`/api/idioms/${expression._id}/conversation/reply`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ scenarioId: 'friend-chat', studentReply: 'I would just stay calm and finish the work tomorrow.' });

    expect(res.status).toBe(200);
    expect(res.body.expressionUsed).toBe(false);
    expect(res.body.criteria.expressionUse).toBeLessThanOrEqual(25);
    expect(res.body.overall).toBeLessThan(86);
  });

  test('invalid AI output is rejected with a retryable error (no fabricated score)', async () => {
    conversation.__setEvaluator(async () => ({ reply: 'Your answer was pretty good overall!' }));

    const res = await request(app)
      .post(`/api/idioms/${expression._id}/conversation/reply`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ scenarioId: 'job-interview', studentReply: 'I burned the midnight oil and finished it.' });

    expect(res.status).toBe(502);
    expect(res.body.code).toBe('CONVERSATION_INVALID_AI_RESPONSE');
    expect(res.body.retryable).toBe(true);
    expect(res.body.overall).toBeUndefined();
  });

  test('out-of-range AI scores are rejected', async () => {
    conversation.__setEvaluator(async () => ({
      reply: JSON.stringify({ ...VALID_AI_PAYLOAD, grammar: 'excellent' }),
    }));

    const res = await request(app)
      .post(`/api/idioms/${expression._id}/conversation/reply`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ scenarioId: 'job-interview', studentReply: 'I burned the midnight oil.' });

    expect(res.status).toBe(502);
    expect(res.body.code).toBe('CONVERSATION_INVALID_AI_RESPONSE');
  });

  test('a slow AI is reported as a retryable timeout', async () => {    process.env.IDIOM_CONVERSATION_TIMEOUT_MS = '50';
    conversation.__setEvaluator(
      () => new Promise((resolve) => setTimeout(() => resolve({ reply: JSON.stringify(VALID_AI_PAYLOAD) }), 800))
    );

    const res = await request(app)
      .post(`/api/idioms/${expression._id}/conversation/reply`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ scenarioId: 'team-collaboration', studentReply: 'I burned the midnight oil with the team.' });

    expect(res.status).toBe(504);
    expect(res.body.code).toBe('CONVERSATION_TIMEOUT');
    expect(res.body.retryable).toBe(true);
  });

  test('a model abort (Ollama timeout) is also reported as a retryable timeout', async () => {
    const abortErr = new Error('This operation was aborted');
    abortErr.name = 'AbortError';
    abortErr.code = 20;
    conversation.__setEvaluator(async () => {
      throw abortErr;
    });

    const res = await request(app)
      .post(`/api/idioms/${expression._id}/conversation/reply`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ scenarioId: 'team-collaboration', studentReply: 'I burned the midnight oil with the team.' });

    expect(res.status).toBe(504);
    expect(res.body.code).toBe('CONVERSATION_TIMEOUT');
    expect(res.body.retryable).toBe(true);
  });

  test('an empty reply is rejected without calling the AI', async () => {
    let called = false;
    conversation.__setEvaluator(async () => {
      called = true;
      return { reply: JSON.stringify(VALID_AI_PAYLOAD) };
    });

    const res = await request(app)
      .post(`/api/idioms/${expression._id}/conversation/reply`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ scenarioId: 'friend-chat', studentReply: '   ' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('CONVERSATION_EMPTY_REPLY');
    expect(called).toBe(false);
  });

  test('an unknown scenario is rejected', async () => {
    const res = await request(app)
      .post(`/api/idioms/${expression._id}/conversation/reply`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ scenarioId: 'moon-base', studentReply: 'Burning the midnight oil on Mars.' });

    expect(res.status).toBe(400);
  });

  test('requires authentication', async () => {
    const res = await request(app).get(`/api/idioms/${expression._id}/conversation/scenarios`);
    expect(res.status).toBe(401);
  });

  test('is blocked for Beginner-tier students by module access', async () => {
    const beginner = await createTestUser({ role: 'student', level: 'Beginner', onboardingCompleted: true });
    const res = await request(app)
      .get(`/api/idioms/${expression._id}/conversation/scenarios`)
      .set('Authorization', `Bearer ${beginner.token}`);

    expect(res.status).toBe(403);
  });

  describe('parseEvaluation unit tests', () => {
    test('accepts fenced JSON and clamps scores', () => {
      const parsed = conversation.parseEvaluation(
        '```json\n{"meaning":120,"context":-5,"grammar":80,"naturalness":70,"expressionUse":60.6,"feedback":"ok","betterExample":"x","partnerFollowUp":"y"}\n```'
      );
      expect(parsed).toBeTruthy();
      expect(parsed.criteria.meaning).toBe(100);
      expect(parsed.criteria.context).toBe(0);
      expect(parsed.criteria.expressionUse).toBe(61);
    });

    test('rejects non-JSON and missing feedback', () => {
      expect(conversation.parseEvaluation('Great job!')).toBeNull();
      expect(conversation.parseEvaluation('{"meaning":80,"context":80,"grammar":80,"naturalness":80,"expressionUse":80}')).toBeNull();
    });

    test('computeOverall is the documented weighted average', () => {
      expect(
        conversation.computeOverall({ meaning: 100, context: 100, grammar: 100, naturalness: 100, expressionUse: 100 })
      ).toBe(100);
      expect(
        conversation.computeOverall({ meaning: 0, context: 0, grammar: 0, naturalness: 0, expressionUse: 0 })
      ).toBe(0);
    });

    test('containsExpression handles exact idioms and separated phrasal verbs', () => {
      expect(conversation.containsExpression('I will burn the midnight oil tonight.', { expression: 'Burn the midnight oil', type: 'idiom' })).toBe(true);
      expect(conversation.containsExpression('I will stay up late.', { expression: 'Burn the midnight oil', type: 'idiom' })).toBe(false);
      expect(conversation.containsExpression('We put the meeting off until Friday.', { expression: 'Put off', type: 'phrasal_verb' })).toBe(true);
      expect(conversation.containsExpression('We put it on Friday.', { expression: 'Put off', type: 'phrasal_verb' })).toBe(false);
    });
  });
});
