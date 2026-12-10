const request = require('supertest');
const createApp = require('../src/app');
const GrammarTopic = require('../src/models/GrammarTopic');
const { createTestUser } = require('./helpers/createUser');

const app = createApp();

describe('Admin Grammar Topic & Question File Import Reflection', () => {
  let adminToken;
  let studentToken;
  let teacherToken;

  beforeEach(async () => {
    const admin = await createTestUser({
      name: 'Admin Tester',
      role: 'admin',
      onboardingCompleted: true,
    });
    adminToken = admin.token;

    const student = await createTestUser({
      name: 'Student Tester',
      role: 'student',
      level: 'Beginner',
      onboardingCompleted: true,
    });
    studentToken = student.token;

    const teacher = await createTestUser({
      name: 'Teacher Tester',
      role: 'teacher',
      onboardingCompleted: true,
    });
    teacherToken = teacher.token;
  });

  test('POST /api/admin/grammar-topics creates topic with parsed QBank-style questions and reflects in admin, student, and teacher views', async () => {
    const payload = {
      topicName: 'Cleft Sentences Mastery',
      unit: 'UNIT 21 — SENTENCE CONSTRUCTION',
      level: 'Beginner',
      questions: [
        {
          questionText: 'It was Maria ___ won the speech contest.',
          optionA: 'which',
          optionB: 'who',
          optionC: 'what',
          optionD: 'whom',
          correctOption: 'Option B',
          explanation: 'Use "who" for people in cleft sentences.',
        },
        {
          question: 'What I need most ___ a clear plan.',
          options: ['are', 'is', 'were', 'be'],
          correctAnswer: 1,
          explanation: '"What I need most" takes a singular verb "is".',
        },
      ],
    };

    const createRes = await request(app)
      .post('/api/admin/grammar-topics')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);

    expect(createRes.status).toBe(201);
    expect(createRes.body.title).toBe('Cleft Sentences Mastery');
    expect(createRes.body.category).toBe('Sentence Construction');
    expect(createRes.body.questions).toHaveLength(2);
    expect(createRes.body.questionCount).toBe(2);

    // 1. Visible in Admin Content Library
    const adminList = await request(app)
      .get('/api/admin/grammar-topics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminList.status).toBe(200);
    const adminFound = adminList.body.find((t) => t._id === createRes.body._id);
    expect(adminFound).toBeDefined();
    expect(adminFound.questions).toHaveLength(2);

    // 2. Visible in Student Grammar Castle & playable
    const studentList = await request(app)
      .get('/api/grammar')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentList.status).toBe(200);
    const studentFound = studentList.body.find((t) => t._id === createRes.body._id);
    expect(studentFound).toBeDefined();
    expect(studentFound.questionCount).toBe(2);

    const testRes = await request(app)
      .get(`/api/grammar/${createRes.body._id}/test`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(testRes.status).toBe(200);
    expect(testRes.body.questions).toHaveLength(2);

    // 3. Visible in Teacher Test Builder topics
    const teacherTopics = await request(app)
      .get('/api/tests/topics')
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(teacherTopics.status).toBe(200);
    expect(teacherTopics.body.topics.some((t) => t._id === createRes.body._id)).toBe(true);
  });

  test('POST /api/admin/grammar-topics/import creates multiple topics from uploaded JSON and assigns sequential topicIds', async () => {
    await new GrammarTopic({
      topicId: 10,
      title: 'Existing Topic',
      category: 'Nouns',
      level: 'Beginner',
      questions: [
        {
          question: 'Existing Q1',
          options: ['A', 'B', 'C', 'D'],
          correctAnswer: 0,
          explanation: 'A',
        },
      ],
    }).save();

    const importRes = await request(app)
      .post('/api/admin/grammar-topics/import')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        topics: [
          {
            title: 'Uploaded Topic One',
            category: 'Tenses',
            level: 'Beginner',
            questions: [
              {
                question: 'She ___ daily.',
                options: ['walk', 'walks', 'walking', 'walked'],
                correctAnswer: 'B',
              },
            ],
          },
          {
            topicName: 'Uploaded Topic Two',
            unit: 'UNIT 2 — ARTICLES',
            questions: [
              {
                questionText: 'He bought ___ umbrella.',
                optionA: 'a',
                optionB: 'an',
                optionC: 'the',
                optionD: 'none',
                correctOption: 'Option B',
              },
            ],
          },
        ],
      });

    expect(importRes.status).toBe(201);
    expect(importRes.body.createdTopicsCount).toBe(2);
    expect(importRes.body.createdQuestionsCount).toBe(2);
    expect(importRes.body.topics[0].topicId).toBe(11);
    expect(importRes.body.topics[1].topicId).toBe(12);
    expect(importRes.body.topics[1].category).toBe('Articles');

    const studentList = await request(app)
      .get('/api/grammar')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentList.status).toBe(200);
    const titles = studentList.body.map((t) => t.title);
    expect(titles).toContain('Uploaded Topic One');
    expect(titles).toContain('Uploaded Topic Two');
  });
});
