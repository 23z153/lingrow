const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const createApp = require('../src/app');
const GrammarTopic = require('../src/models/GrammarTopic');
const GrammarProgress = require('../src/models/GrammarProgress');
const GrammarLessonProgress = require('../src/models/GrammarLessonProgress');
const { importQuestionBank } = require('../src/importQBank');
const { validateLesson } = require('../src/services/lessonValidator');
const { createTestUser } = require('./helpers/createUser');

const app = createApp();

function makeValidLesson(overrides = {}) {
  return {
    status: 'draft',
    version: 1,
    readingMinutes: 4,
    hook: 'A friend sends a half message and you cannot tell what happened.',
    outcomes: [
      'Spot a complete sentence.',
      'Fix a broken sentence fragment.',
    ],
    definition: 'A sentence is a group of words with a subject and a verb that gives a full thought.',
    rules: [
      { title: 'Subject + verb', explanation: 'Include who or what and the action or state.', pattern: 'Subject + Verb' },
    ],
    visuals: [
      {
        type: 'sentenceAnatomy',
        alt: 'Diagram splitting Birds sing into subject Birds and verb sing.',
        caption: 'Two parts make a complete sentence.',
        data: {
          status: 'complete',
          parts: [
            { text: 'Birds', role: 'subject', label: 'Subject' },
            { text: 'sing.', role: 'verb', label: 'Verb' },
          ],
        },
      },
    ],
    examples: [
      { sentence: 'Rain falls.', explanation: 'Short complete idea.', difficulty: 1 },
      { sentence: 'My brother cooks soup.', explanation: 'Subject, verb, and object.', difficulty: 2 },
      { sentence: 'When the bell rings, we leave.', explanation: 'Joins a dependent clause to a main clause.', difficulty: 3 },
    ],
    mistakes: [
      { wrong: 'When I got home.', right: 'When I got home, I rested.', why: 'Needs a main clause.' },
      { wrong: 'the dog sleeps', right: 'The dog sleeps.', why: 'Needs capital letter and full stop.' },
    ],
    quickChecks: [
      {
        prompt: 'Which one is complete?',
        options: ['Under the bed.', 'She laughs loudly.', 'Because it rained.'],
        answer: 1,
        why: 'It has a subject, a verb, and a full idea.',
      },
      {
        prompt: 'What is "a red mug"?',
        options: ['A phrase', 'A sentence', 'A paragraph'],
        answer: 0,
        why: 'It has no verb.',
      },
    ],
    memoryTrick: 'S-V-C: Subject, Verb, Complete thought.',
    summary: [
      'Use a subject and a verb.',
      'End with . , ? , or ! .',
    ],
    ...overrides,
  };
}

describe('Grammar Castle Lessons, Draft Privacy, Telemetry & Safe Re-Import', () => {
  let student;
  let admin;
  let topic1;
  let topic2;

  beforeEach(async () => {
    student = await createTestUser({ name: 'Lesson Student', role: 'student', level: 'Beginner', onboardingCompleted: true });
    admin = await createTestUser({ name: 'Lesson Admin', role: 'admin', onboardingCompleted: true });

    topic1 = await GrammarTopic.create({
      topicId: 1,
      title: 'What is a sentence?',
      unit: 'UNIT 1 — SENTENCE FOUNDATIONS',
      category: 'Sentence Foundations',
      level: 'Beginner',
      description: 'Desc 1',
      ruleSummary: 'Rule 1',
      questionCount: 2,
      questions: [
        { questionId: 'T001-Q001', question: 'Which is complete?', options: ['In the room.', 'The student studies in the library.', 'When tired.', 'Runs fast.'], correctAnswer: 1, explanation: 'Has subject and verb.' },
        { questionId: 'T001-Q002', question: 'Pick the sentence.', options: ['Because late.', 'The cat jumps on the wall.', 'On the wall.', 'Under table.'], correctAnswer: 1, explanation: 'Complete thought.' },
      ],
      lesson: makeValidLesson({ status: 'draft' }),
    });

    topic2 = await GrammarTopic.create({
      topicId: 2,
      title: 'Subject',
      unit: 'UNIT 1 — SENTENCE FOUNDATIONS',
      category: 'Sentence Foundations',
      level: 'Beginner',
      description: 'Desc 2',
      ruleSummary: 'Rule 2',
      questionCount: 1,
      questions: [
        { questionId: 'T002-Q001', question: 'Find the subject.', options: ['A', 'B', 'C', 'D'], correctAnswer: 0, explanation: 'A.' },
      ],
    });
  });

  test('student APIs never return draft lesson content; admin preview does', async () => {
    const listRes = await request(app).get('/api/grammar').set('Authorization', `Bearer ${student.token}`);
    expect(listRes.status).toBe(200);
    const t1 = listRes.body.find((t) => String(t._id) === String(topic1._id));
    expect(t1.lessonStatus).toBe('none');
    expect(t1.hasAttempted).toBe(false);
    expect(t1.readingMinutes).toBeNull();

    const detailRes = await request(app).get(`/api/grammar/${topic1._id}`).set('Authorization', `Bearer ${student.token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.lesson).toBeUndefined();

    // Admin preview sees draft
    const adminRes = await request(app).get(`/api/admin/grammar-topics/${topic1._id}/lesson`).set('Authorization', `Bearer ${admin.token}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.lesson.status).toBe('draft');
    expect(adminRes.body.validation.valid).toBe(true);

    // Student cannot call admin endpoint
    const forbidden = await request(app).get(`/api/admin/grammar-topics/${topic1._id}/lesson`).set('Authorization', `Bearer ${student.token}`);
    expect(forbidden.status).toBe(403);
  });

  test('admin publish/unpublish toggles student visibility and invalidates cache', async () => {
    const pub = await request(app).post(`/api/admin/grammar-topics/${topic1._id}/lesson/publish`).set('Authorization', `Bearer ${admin.token}`);
    expect(pub.status).toBe(200);
    expect(pub.body.status).toBe('published');

    const studentDetail = await request(app).get(`/api/grammar/${topic1._id}`).set('Authorization', `Bearer ${student.token}`);
    expect(studentDetail.status).toBe(200);
    expect(studentDetail.body.lesson).toBeDefined();
    expect(studentDetail.body.lesson.status).toBe('published');

    const studentList = await request(app).get('/api/grammar').set('Authorization', `Bearer ${student.token}`);
    const t1 = studentList.body.find((t) => String(t._id) === String(topic1._id));
    expect(t1.lessonStatus).toBe('published');
    expect(t1.readingMinutes).toBe(4);

    // Updating topic metadata must NOT wipe lesson
    const metaUpd = await request(app)
      .put(`/api/admin/grammar-topics/${topic1._id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ title: 'What is a sentence?', description: 'Updated desc' });
    expect(metaUpd.status).toBe(200);
    expect(metaUpd.body.lesson).toBeDefined();
    expect(metaUpd.body.lesson.status).toBe('published');

    // Unpublish hides it again
    const unpub = await request(app).post(`/api/admin/grammar-topics/${topic1._id}/lesson/unpublish`).set('Authorization', `Bearer ${admin.token}`);
    expect(unpub.status).toBe(200);
    const afterUnpub = await request(app).get(`/api/grammar/${topic1._id}`).set('Authorization', `Bearer ${student.token}`);
    expect(afterUnpub.body.lesson).toBeUndefined();
  });

  test('GrammarLessonProgress tracks section, unlimited quickChecks, skipToTest, immutable firstAttemptScore, latestRetryScore, and NO retryCount', async () => {
    await request(app).post(`/api/admin/grammar-topics/${topic1._id}/lesson/publish`).set('Authorization', `Bearer ${admin.token}`);

    // Section tracking advances monotonically
    await request(app).post(`/api/grammar/${topic1._id}/lesson-progress`).set('Authorization', `Bearer ${student.token}`).send({ section: 'rules' });
    const backRes = await request(app).post(`/api/grammar/${topic1._id}/lesson-progress`).set('Authorization', `Bearer ${student.token}`).send({ section: 'hook' });
    expect(backRes.status).toBe(200);
    expect(backRes.body.lessonProgress.maxSectionReached).toBe('rules');
    expect(backRes.body.lessonProgress.sectionsVisited).toEqual(expect.arrayContaining(['rules', 'hook']));

    // Quick checks allow unlimited retries and never award XP
    const qcWrong = await request(app).post(`/api/grammar/${topic1._id}/lesson-progress`).set('Authorization', `Bearer ${student.token}`).send({ quickCheck: { index: 0, selectedOption: 0 } });
    expect(qcWrong.status).toBe(200);
    expect(qcWrong.body.quickCheckResult.isCorrect).toBe(false);

    const qcRight = await request(app).post(`/api/grammar/${topic1._id}/lesson-progress`).set('Authorization', `Bearer ${student.token}`).send({ quickCheck: { index: 0, selectedOption: 1 } });
    expect(qcRight.status).toBe(200);
    expect(qcRight.body.quickCheckResult.isCorrect).toBe(true);
    expect(qcRight.body.lessonProgress.quickChecks[0].attempts).toBe(2);
    expect(qcRight.body.lessonProgress.quickChecks[0].everCorrect).toBe(true);

    // Skip to test flag
    const skipRes = await request(app).post(`/api/grammar/${topic1._id}/lesson-progress`).set('Authorization', `Bearer ${student.token}`).send({ skippedToTest: true });
    expect(skipRes.body.lessonProgress.skippedToTest).toBe(true);

    // First test attempt: score 0% (hasAttempted becomes true!)
    const fail1 = await request(app).post(`/api/grammar/${topic1._id}/submit`).set('Authorization', `Bearer ${student.token}`).send({ answers: [0, 0] });
    expect(fail1.status).toBe(200);
    expect(fail1.body.score).toBe(0);
    expect(fail1.body.lessonProgress.firstAttemptScore).toBe(0);
    expect(fail1.body.lessonProgress.latestRetryScore).toBeNull();
    expect(fail1.body.lessonProgress.attemptsCount).toBe(1);
    expect(fail1.body.lessonProgress.retryCount).toBeUndefined();

    // List now reports hasAttempted === true even with bestScore === 0
    const listAfterFail = await request(app).get('/api/grammar').set('Authorization', `Bearer ${student.token}`);
    const t1Entry = listAfterFail.body.find((t) => String(t._id) === String(topic1._id));
    expect(t1Entry.hasAttempted).toBe(true);
    expect(t1Entry.bestScore).toBe(0);

    // Second test attempt: score 100% -> firstAttemptScore MUST remain 0!
    const pass2 = await request(app).post(`/api/grammar/${topic1._id}/submit`).set('Authorization', `Bearer ${student.token}`).send({ answers: [1, 1] });
    expect(pass2.status).toBe(200);
    expect(pass2.body.score).toBe(100);
    expect(pass2.body.lessonProgress.firstAttemptScore).toBe(0);
    expect(pass2.body.lessonProgress.latestRetryScore).toBe(100);
    expect(pass2.body.lessonProgress.attemptsCount).toBe(2);
    expect(pass2.body.lessonProgress.retryCount).toBeUndefined();

    const dbDoc = await GrammarLessonProgress.findOne({ user: student.user._id, topic: topic1._id }).lean();
    expect(dbDoc.firstAttemptScore).toBe(0);
    expect(dbDoc.latestRetryScore).toBe(100);
    expect(dbDoc.attemptsCount).toBe(2);
    expect(dbDoc.retryCount).toBeUndefined();

    // Locked topic still blocks lesson-progress
    const lockedTopic = await GrammarTopic.create({
      topicId: 3,
      title: 'Locked T3',
      category: 'Test',
      level: 'Beginner',
      questions: [{ question: 'Q', options: ['a', 'b', 'c', 'd'], correctAnswer: 0, explanation: 'a' }],
    });
    // Topic 2 unlocked now, Topic 3 is locked
    const lockedRes = await request(app).post(`/api/grammar/${lockedTopic._id}/lesson-progress`).set('Authorization', `Bearer ${student.token}`).send({ section: 'hook' });
    expect(lockedRes.status).toBe(403);
  });

  test('validator catches placeholder text, raw HTML, bad visual type, bad answer index, and copied test sentence', () => {
    const qBank = topic1.questions;
    const bad = makeValidLesson({
      hook: 'Core principles, usage guidelines, and practical examples for testing.',
      definition: 'A <b>sentence</b> has a verb and a subject here.',
      visuals: [{ type: 'unknownChart', data: {}, alt: 'bad chart' }],
      quickChecks: [
        { prompt: 'Pick one?', options: ['The student studies in the library.', 'Nope.'], answer: 5, why: 'Because.' },
        { prompt: 'Second?', options: ['Yes', 'No'], answer: 0, why: 'Ok.' },
      ],
    });
    const res = validateLesson(bad, { questions: qBank });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => /placeholder/i.test(e))).toBe(true);
    expect(res.errors.some((e) => /raw html/i.test(e))).toBe(true);
    expect(res.errors.some((e) => /invalid/i.test(e))).toBe(true);
    expect(res.errors.some((e) => /out of range/i.test(e))).toBe(true);
    expect(res.errors.some((e) => /matches test bank/i.test(e))).toBe(true);
  });

  test('running importQBank twice preserves _id, question IDs, lesson, progress, and extra topics (#244-#248)', async () => {
    const extraTopic = await GrammarTopic.create({
      topicId: 245,
      title: 'Conditionals Extra',
      category: 'Conditionals',
      level: 'Intermediate',
      questionCount: 1,
      questions: [{ questionId: 'EX-1', question: 'Extra Q?', options: ['a', 'b', 'c', 'd'], correctAnswer: 0, explanation: 'a' }],
    });

    await GrammarProgress.create({
      userId: student.user._id,
      completedTopicIds: [topic1._id],
      bestScores: { [String(topic1._id)]: 100 },
    });

    const origTopicId = String(topic1._id);
    const origQuestionId = String(topic1.questions[0]._id);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qbank-test-'));
    try {
      fs.writeFileSync(
        path.join(tmpDir, 'topic_1.json'),
        JSON.stringify({
          topicId: 1,
          topicName: 'What is a sentence?',
          unit: 'UNIT 1 — SENTENCE FOUNDATIONS',
          questions: [
            { questionId: 'T001-Q001', questionText: 'Which is complete?', optionA: 'In the room.', optionB: 'The student studies in the library.', optionC: 'When tired.', optionD: 'Runs fast.', correctOption: 'Option B', explanation: 'Has subject and verb.' },
            { questionId: 'T001-Q002', questionText: 'Pick the sentence.', optionA: 'Because late.', optionB: 'The cat jumps on the wall.', optionC: 'On the wall.', optionD: 'Under table.', correctOption: 'Option B', explanation: 'Complete thought.' },
          ],
        }),
        'utf8'
      );

      // Run importer twice
      await importQuestionBank(tmpDir);
      await importQuestionBank(tmpDir);

      const after1 = await GrammarTopic.findOne({ topicId: 1 });
      expect(String(after1._id)).toBe(origTopicId);
      expect(String(after1.questions[0]._id)).toBe(origQuestionId);
      expect(after1.questions[0].questionId).toBe('T001-Q001');
      expect(after1.lesson).toBeDefined();
      expect(after1.lesson.hook).toContain('half message');

      const afterExtra = await GrammarTopic.findById(extraTopic._id);
      expect(afterExtra).toBeTruthy();
      expect(afterExtra.topicId).toBe(245);

      const prog = await GrammarProgress.findOne({ userId: student.user._id });
      expect(prog.completedTopicIds.map(String)).toContain(origTopicId);
      expect(prog.bestScores.get(origTopicId)).toBe(100);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('Beginner student progresses cleanly through sequential gating from Topic #1 through #10', async () => {
    const seqStudent = await createTestUser({ name: 'Seq Student', role: 'student', level: 'Beginner', onboardingCompleted: true });
    await GrammarTopic.deleteMany({});
    const docs = [];
    for (let i = 1; i <= 10; i++) {
      docs.push(await GrammarTopic.create({
        topicId: i,
        title: `Topic ${i}`,
        unit: i <= 6 ? 'UNIT 1 — SENTENCE FOUNDATIONS' : 'UNIT 2 — PARTS OF SPEECH',
        category: i <= 6 ? 'Sentence Foundations' : 'Parts of Speech',
        level: 'Beginner',
        questionCount: 1,
        questions: [{ questionId: `T0${i}-Q001`, question: `Q${i}?`, options: ['A', 'B', 'C', 'D'], correctAnswer: 0, explanation: 'A.' }],
        lesson: makeValidLesson({ status: 'draft' }),
      }));
    }

    for (let i = 0; i < 10; i++) {
      const list = await request(app).get('/api/grammar').set('Authorization', `Bearer ${seqStudent.token}`);
      expect(list.status).toBe(200);
      const current = list.body.find((t) => t.topicId === i + 1);
      expect(current.isLocked).toBe(false);
      expect(current.lessonStatus).toBe('none'); // drafts hidden from student

      if (i + 1 < 10) {
        const nextLocked = await request(app).get(`/api/grammar/${i + 2}`).set('Authorization', `Bearer ${seqStudent.token}`);
        expect(nextLocked.status).toBe(403);
      }

      const pass = await request(app)
        .post(`/api/grammar/${i + 1}/submit`)
        .set('Authorization', `Bearer ${seqStudent.token}`)
        .send({ answers: [0] });
      expect(pass.status).toBe(200);
      expect(pass.body.passed).toBe(true);
    }

    const finalProg = await request(app).get('/api/grammar/progress').set('Authorization', `Bearer ${seqStudent.token}`);
    expect(finalProg.body.completedCount).toBe(10);
  });
});
