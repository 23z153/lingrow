const request = require('supertest');
const createApp = require('../src/app');
const GrammarTopic = require('../src/models/GrammarTopic');
const GrammarProgress = require('../src/models/GrammarProgress');
const GrammarTestSession = require('../src/models/GrammarTestSession');
const User = require('../src/models/User');
const { createTestUser } = require('./helpers/createUser');

const app = createApp();

const QUESTIONS = [
  { question: 'Q1: pick A', options: ['A1', 'B1', 'C1', 'D1'], correctAnswer: 1, explanation: 'Q1 explanation' },
  { question: 'Q2: pick B', options: ['A2', 'B2', 'C2', 'D2'], correctAnswer: 0, explanation: 'Q2 explanation' },
  { question: 'Q3: pick C', options: ['A3', 'B3', 'C3', 'D3'], correctAnswer: 2, explanation: 'Q3 explanation' },
  { question: 'Q4: pick D', options: ['A4', 'B4', 'C4', 'D4'], correctAnswer: 1, explanation: 'Q4 explanation' },
];

describe('Grammar instant feedback (server-side attempts)', () => {
  let student;
  let topic;

  beforeEach(async () => {
    student = await createTestUser({ name: 'Check Student', role: 'student', level: 'Beginner', onboardingCompleted: true });
    topic = await GrammarTopic.create({
      topicId: 1,
      title: 'Attempt Topic',
      category: 'Test',
      level: 'Beginner',
      description: 'Attempt flow',
      ruleSummary: 'Rules.',
      questions: QUESTIONS,
    });
  });

  const auth = (req, token = student.token) => req.set('Authorization', `Bearer ${token}`);

  async function startAttempt() {
    const res = await auth(request(app).get(`/api/grammar/${topic._id}/test`));
    expect(res.status).toBe(200);
    return res.body;
  }

  // The drawn questions are shuffled: map a drawn question back to its source.
  function originOf(drawn) {
    return QUESTIONS.find((q) => q.question === drawn.question);
  }

  test('GET /:id/test returns a server-side attemptId, expiry and no answer keys', async () => {
    const body = await startAttempt();
    expect(body.attemptId).toBeTruthy();
    expect(body.expiresAt).toBeTruthy();
    expect(body.questions).toHaveLength(QUESTIONS.length);
    for (const q of body.questions) {
      expect(q.correctAnswer).toBeUndefined();
      expect(q.explanation).toBeUndefined();
    }
    const session = await GrammarTestSession.findById(body.attemptId);
    expect(session).toBeTruthy();
    expect(String(session.user)).toBe(String(student.user._id));
    expect(String(session.topic)).toBe(String(topic._id));
  });

  test('first checked answer locks and repeat checks return the same result', async () => {
    const attempt = await startAttempt();
    const q = attempt.questions[0];
    const origin = originOf(q);
    const correct = origin.correctAnswer;

    const first = await auth(request(app).post(`/api/grammar/${topic._id}/check`).send({ attemptId: attempt.attemptId, questionId: q._id, selectedOption: correct }));
    expect(first.status).toBe(200);
    expect(first.body.isCorrect).toBe(true);
    expect(first.body.correctOption).toBe(correct);
    expect(first.body.explanation).toBe(origin.explanation);
    expect(first.body.locked).toBe(true);

    // Changing the answer afterwards must not change the locked result.
    const wrong = (correct + 1) % 4;
    const second = await auth(request(app).post(`/api/grammar/${topic._id}/check`).send({ attemptId: attempt.attemptId, questionId: q._id, selectedOption: wrong }));
    expect(second.status).toBe(200);
    expect(second.body.isCorrect).toBe(true);
    expect(second.body.selectedOption).toBe(correct);

    const session = await GrammarTestSession.findById(attempt.attemptId);
    const entry = session.questions.find((x) => String(x.questionId) === String(q._id));
    expect(entry.selectedOption).toBe(correct);
    expect(entry.locked).toBe(true);
  });

  test('changing an answer after checking cannot change the final score', async () => {
    const attempt = await startAttempt();
    const firstQ = attempt.questions[0];
    // Check question 1 with the correct answer.
    const check = await auth(request(app).post(`/api/grammar/${topic._id}/check`).send({ attemptId: attempt.attemptId, questionId: firstQ._id, selectedOption: originOf(firstQ).correctAnswer }));
    expect(check.body.isCorrect).toBe(true);

    // Submit wrong answers for everything (including question 1) - locked wins.
    const wrongAnswers = attempt.questions.map(() => 3);
    const submit = await auth(request(app).post(`/api/grammar/${topic._id}/submit`).send({ attemptId: attempt.attemptId, answers: wrongAnswers }));
    expect(submit.status).toBe(200);
    expect(submit.body.correctCount).toBe(1);
    expect(submit.body.score).toBe(Math.round((1 / QUESTIONS.length) * 100));
  });

  test('double submit is rejected and XP is awarded once', async () => {
    const attempt = await startAttempt();
    const answers = attempt.questions.map((q) => originOf(q).correctAnswer);

    const first = await auth(request(app).post(`/api/grammar/${topic._id}/submit`).send({ attemptId: attempt.attemptId, answers }));
    expect(first.status).toBe(200);
    expect(first.body.passed).toBe(true);
    expect(first.body.xpEarned).toBe(25);

    const second = await auth(request(app).post(`/api/grammar/${topic._id}/submit`).send({ attemptId: attempt.attemptId, answers }));
    expect(second.status).toBe(409);
    expect(second.body.code).toBe('ATTEMPT_SUBMITTED');

    const progress = await GrammarProgress.findOne({ userId: student.user._id });
    expect(progress.completedTopicIds).toHaveLength(1);
  });

  test('two tabs checking the same question get the same locked result', async () => {
    const attempt = await startAttempt();
    const q = attempt.questions[1];
    const [tabA, tabB] = await Promise.all([
      auth(request(app).post(`/api/grammar/${topic._id}/check`).send({ attemptId: attempt.attemptId, questionId: q._id, selectedOption: 0 })),
      auth(request(app).post(`/api/grammar/${topic._id}/check`).send({ attemptId: attempt.attemptId, questionId: q._id, selectedOption: 3 })),
    ]);
    expect(tabA.status).toBe(200);
    expect(tabB.status).toBe(200);
    expect(tabA.body.selectedOption).toBe(tabB.body.selectedOption);
    expect(tabA.body.isCorrect).toBe(tabB.body.isCorrect);
  });

  test('another user cannot check or submit my attempt', async () => {
    const attempt = await startAttempt();
    const other = await createTestUser({ name: 'Other Student', role: 'student', level: 'Beginner', onboardingCompleted: true });
    const q = attempt.questions[0];

    const check = await auth(request(app).post(`/api/grammar/${topic._id}/check`).send({ attemptId: attempt.attemptId, questionId: q._id, selectedOption: 1 }), other.token);
    expect(check.status).toBe(403);

    const submit = await auth(request(app).post(`/api/grammar/${topic._id}/submit`).send({ attemptId: attempt.attemptId, answers: [1, 1, 1, 1] }), other.token);
    expect(submit.status).toBe(403);
  });

  test('expired attempts are rejected', async () => {
    const attempt = await startAttempt();
    await GrammarTestSession.updateOne({ _id: attempt.attemptId }, { expiresAt: new Date(Date.now() - 1000) });
    const q = attempt.questions[0];

    const check = await auth(request(app).post(`/api/grammar/${topic._id}/check`).send({ attemptId: attempt.attemptId, questionId: q._id, selectedOption: 1 }));
    expect(check.status).toBe(410);
    expect(check.body.code).toBe('ATTEMPT_EXPIRED');

    const submit = await auth(request(app).post(`/api/grammar/${topic._id}/submit`).send({ attemptId: attempt.attemptId, answers: [1, 1, 1, 1] }));
    expect(submit.status).toBe(410);
  });

  test('submitted attempts reject further checks', async () => {
    const attempt = await startAttempt();
    await auth(request(app).post(`/api/grammar/${topic._id}/submit`).send({ attemptId: attempt.attemptId, answers: [1, 0, 2, 1] }));

    const check = await auth(request(app).post(`/api/grammar/${topic._id}/check`).send({ attemptId: attempt.attemptId, questionId: attempt.questions[0]._id, selectedOption: 1 }));
    expect(check.status).toBe(409);
    expect(check.body.code).toBe('ATTEMPT_SUBMITTED');
  });

  test('questions outside the attempt and invalid options are rejected', async () => {
    const attempt = await startAttempt();
    const foreignId = new (require('mongoose').Types.ObjectId)();

    const unknown = await auth(request(app).post(`/api/grammar/${topic._id}/check`).send({ attemptId: attempt.attemptId, questionId: foreignId, selectedOption: 0 }));
    expect(unknown.status).toBe(404);
    expect(unknown.body.code).toBe('QUESTION_NOT_IN_ATTEMPT');

    const q = attempt.questions[0];
    for (const bad of [99, -1, 'abc', null]) {
      const res = await auth(request(app).post(`/api/grammar/${topic._id}/check`).send({ attemptId: attempt.attemptId, questionId: q._id, selectedOption: bad }));
      expect(res.status).toBe(400);
    }
  });

  test('submit cannot be tricked with a different question list', async () => {
    const attempt = await startAttempt();
    const extraTopic = await GrammarTopic.create({
      topicId: 90,
      title: 'Other Topic',
      category: 'Test',
      level: 'Beginner',
      description: 'Other',
      ruleSummary: 'Other.',
      questions: [{ question: 'Other Q', options: ['a', 'b', 'c', 'd'], correctAnswer: 0, explanation: 'Other.' }],
    });
    const extraQ = extraTopic.questions[0]._id;

    const submit = await auth(request(app).post(`/api/grammar/${topic._id}/submit`).send({
      attemptId: attempt.attemptId,
      answers: attempt.questions.map((q) => originOf(q).correctAnswer),
      questionIds: [extraQ, extraQ, extraQ, extraQ],
    }));
    expect(submit.status).toBe(200);
    expect(submit.body.totalQuestions).toBe(QUESTIONS.length);
    expect(submit.body.score).toBe(100);
  });

  test('a network retried submit does not double-award XP', async () => {    const attempt = await startAttempt();
    const payload = { attemptId: attempt.attemptId, answers: attempt.questions.map((q) => originOf(q).correctAnswer) };
    const first = await auth(request(app).post(`/api/grammar/${topic._id}/submit`).send(payload));
    const xpAfterFirst = (await User.findById(student.user._id)).xp;

    const retry = await auth(request(app).post(`/api/grammar/${topic._id}/submit`).send(payload));
    const xpAfterRetry = (await User.findById(student.user._id)).xp;

    expect(first.status).toBe(200);
    expect(retry.status).toBe(409);
    // The retry must not change XP at all.
    expect(xpAfterRetry).toBe(xpAfterFirst);
    expect(first.body.xpEarned).toBe(25);
  });

  test('a submit without attemptId cannot bypass a locked answer', async () => {
    const attempt = await startAttempt();
    const firstQ = attempt.questions[0];
    const origin = originOf(firstQ);
    const check = await auth(request(app).post(`/api/grammar/${topic._id}/check`).send({ attemptId: attempt.attemptId, questionId: firstQ._id, selectedOption: origin.correctAnswer }));
    expect(check.body.isCorrect).toBe(true);

    // Legacy submit: no attemptId, wrong answers for every question.
    const wrong = attempt.questions.map((q) => (originOf(q).correctAnswer + 1) % 4);
    const submit = await auth(request(app).post(`/api/grammar/${topic._id}/submit`).send({ answers: wrong, questionIds: attempt.questions.map((q) => q._id) }));
    expect(submit.status).toBe(200);
    expect(submit.body.correctCount).toBe(1); // only the locked question is correct
  });

  test('an answer selected but never checked is graded from the submission', async () => {
    const attempt = await startAttempt();
    const checkedQ = attempt.questions[0];
    await auth(request(app).post(`/api/grammar/${topic._id}/check`).send({ attemptId: attempt.attemptId, questionId: checkedQ._id, selectedOption: originOf(checkedQ).correctAnswer }));

    const answers = attempt.questions.map((q) => {
      if (String(q._id) === String(checkedQ._id)) return 3; // ignored: the locked value wins
      return originOf(q).correctAnswer; // unchecked questions are graded from this
    });
    const submit = await auth(request(app).post(`/api/grammar/${topic._id}/submit`).send({ attemptId: attempt.attemptId, answers }));
    expect(submit.status).toBe(200);
    expect(submit.body.correctCount).toBe(attempt.questions.length);
  });
});
