'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const Exam = require('../src/models/Exam');
const ExamAttempt = require('../src/models/ExamAttempt');
const GrammarTopic = require('../src/models/GrammarTopic');
const GrammarProgress = require('../src/models/GrammarProgress');
const User = require('../src/models/User');
const { runSchedulerTick } = require('../src/services/examScheduler');
const { createTestUser } = require('./helpers/createUser');

const app = createApp();

async function seedGrammarTopics() {
  const topic12 = await GrammarTopic.create({
    topicId: 12,
    title: 'Subject-Verb Agreement',
    unit: 'Core Grammar',
    category: 'Syntax',
    level: 'Beginner',
    questionCount: 5,
    questions: [
      {
        questionId: 't12-q1',
        question: 'Neither of the players ___ ready.',
        options: ['are', 'is', 'were', 'have'],
        correctAnswer: 1,
        explanation: 'Neither takes a singular verb.',
      },
      {
        questionId: 't12-q2',
        question: 'The committee ___ divided on this matter.',
        options: ['is', 'are', 'were', 'be'],
        correctAnswer: 0,
        explanation: 'Collective noun acting as one unit takes singular verb.',
      },
      {
        questionId: 't12-q3',
        question: 'Each student ___ a handbook.',
        options: ['receive', 'receives', 'receiving', 'are receiving'],
        correctAnswer: 1,
        explanation: 'Each is singular.',
      },
      {
        questionId: 't12-q4',
        question: 'Ten kilometers ___ a long walk.',
        options: ['are', 'were', 'is', 'have been'],
        correctAnswer: 2,
        explanation: 'A distance as a unit takes singular verb.',
      },
      {
        questionId: 't12-q5',
        question: 'Here ___ the keys you asked for.',
        options: ['is', 'was', 'are', 'has'],
        correctAnswer: 2,
        explanation: 'Keys is plural.',
      },
    ],
  });

  const topic40 = await GrammarTopic.create({
    topicId: 40,
    title: 'Conditionals & Modals',
    unit: 'Clauses',
    category: 'Verb Forms',
    level: 'Intermediate',
    questionCount: 4,
    questions: [
      {
        questionId: 't40-q1',
        question: 'If she ___ earlier, she would catch the train.',
        options: ['leaves', 'left', 'had left', 'will leave'],
        correctAnswer: 1,
        explanation: 'Second conditional uses past simple in the if-clause.',
      },
      {
        questionId: 't40-q2',
        question: 'You ___ wear a helmet when riding a bike.',
        options: ['must', 'might', 'could', 'would'],
        correctAnswer: 0,
        explanation: 'Obligation is expressed with must.',
      },
      {
        questionId: 't40-q3',
        question: 'Had I known, I ___ helped immediately.',
        options: ['will have', 'would have', 'had', 'am'],
        correctAnswer: 1,
        explanation: 'Third conditional result clause.',
      },
      {
        questionId: 't40-q4',
        question: 'If water reaches 100C, it ___.',
        options: ['boil', 'boiled', 'boils', 'will boiled'],
        correctAnswer: 2,
        explanation: 'Zero conditional uses present simple.',
      },
    ],
  });

  return { topic12, topic40 };
}

describe('Exam Hall Module (/api/exams)', () => {
  let teacherA, teacherB, adminUser;
  let student1, student2, studentOtherClass, unonboardedStudent;
  let topic12, topic40;

  beforeEach(async () => {
    teacherA = await createTestUser({ role: 'teacher', name: 'Prof. Alpha' });
    teacherB = await createTestUser({ role: 'teacher', name: 'Prof. Beta' });
    adminUser = await createTestUser({ role: 'admin', name: 'Admin Prime' });

    student1 = await createTestUser({
      role: 'student',
      name: 'Student CSE-A 1',
      batch: 'CSE-A',
      section: 'A',
      onboardingCompleted: true,
    });
    student2 = await createTestUser({
      role: 'student',
      name: 'Student CSE-A 2',
      batch: 'CSE-A',
      section: 'A',
      onboardingCompleted: true,
    });
    studentOtherClass = await createTestUser({
      role: 'student',
      name: 'Student IT-B',
      batch: 'IT-B',
      section: 'B',
      onboardingCompleted: true,
    });
    unonboardedStudent = await createTestUser({
      role: 'student',
      name: 'Fresh Student',
      batch: 'CSE-A',
      onboardingCompleted: false,
    });

    const seeded = await seedGrammarTopics();
    topic12 = seeded.topic12;
    topic40 = seeded.topic40;
  });

  describe('Builder, Validation & Mixed Slots', () => {
    test('builds an exam with mixed bank (bulk N + single) and custom slots with zero duplicate bank picks', async () => {
      const res = await request(app)
        .post('/api/exams')
        .set('Authorization', `Bearer ${teacherA.token}`)
        .send({
          title: 'Midterm Mixed Assessment',
          instructions: 'Read carefully before answering.',
          audience: { targetType: 'classes', classIds: ['CSE-A'] },
          settings: {
            durationMinutes: 45,
            passMark: 60,
            negativeMarking: { enabled: true, penalty: 0.25 },
          },
          resultsPolicy: { mode: 'after_close' },
          slots: [
            { sourceType: 'bank', topicId: 12, count: 3, marks: 1 },
            { sourceType: 'bank', topicId: 12, count: 2, marks: 1 },
            { sourceType: 'bank', topicId: 40, count: 2, marks: 2 },
            {
              sourceType: 'custom',
              text: 'Which sentence is punctuated correctly?',
              options: [
                'Its a great day.',
                "It's a great day.",
                'Its a great day!',
                'Its, a great day.',
              ],
              correctIndex: 1,
              explanation: "It's is the contraction of it is.",
              marks: 2,
            },
          ],
        });

      expect(res.status).toBe(201);
      const exam = res.body.exam;
      expect(exam.status).toBe('draft');
      expect(exam.questions).toHaveLength(8);

      const bankIds = exam.questions
        .filter((q) => q.sourceType === 'bank')
        .map((q) => q.sourceQuestionId);
      expect(bankIds).toHaveLength(7);
      expect(new Set(bankIds).size).toBe(7); // zero duplicates across slots

      const customQ = exam.questions.find((q) => q.sourceType === 'custom');
      expect(customQ.correctIndex).toBe(1);
      expect(customQ.marks).toBe(2);
    });

    test('rejects custom question without a correct answer', async () => {
      const missingRes = await request(app)
        .post('/api/exams')
        .set('Authorization', `Bearer ${teacherA.token}`)
        .send({
          title: 'Invalid Custom Exam',
          settings: { durationMinutes: 20 },
          slots: [
            {
              sourceType: 'custom',
              text: 'Pick one option',
              options: ['Option A', 'Option B', 'Option C', 'Option D'],
            },
          ],
        });

      expect(missingRes.status).toBe(400);
      expect(missingRes.body.error).toMatch(/correct answer/i);

      const outOfBoundsRes = await request(app)
        .post('/api/exams')
        .set('Authorization', `Bearer ${teacherA.token}`)
        .send({
          title: 'Invalid Bounds Exam',
          settings: { durationMinutes: 20 },
          slots: [
            {
              sourceType: 'custom',
              text: 'Pick one option',
              options: ['A', 'B', 'C', 'D'],
              correctIndex: 5,
            },
          ],
        });
      expect(outOfBoundsRes.status).toBe(400);
    });

    test('re-rolls a bank slot without repeating an existing question and supports draft duplicate & delete', async () => {
      const createRes = await request(app)
        .post('/api/exams')
        .set('Authorization', `Bearer ${teacherA.token}`)
        .send({
          title: 'Reroll Draft',
          settings: { durationMinutes: 20 },
          slots: [{ sourceType: 'bank', topicId: 12, count: 3 }],
        });
      expect(createRes.status).toBe(201);
      const exam = createRes.body.exam;
      const targetSlot = exam.questions[0];

      const rerollRes = await request(app)
        .post(`/api/exams/${exam._id}/reroll`)
        .set('Authorization', `Bearer ${teacherA.token}`)
        .send({ slotId: targetSlot.slotId });
      expect(rerollRes.status).toBe(200);
      expect(rerollRes.body.slot.sourceQuestionId).not.toBe(targetSlot.sourceQuestionId);
      const allIds = rerollRes.body.exam.questions.map((q) => q.sourceQuestionId);
      expect(new Set(allIds).size).toBe(3);

      // Duplicate draft
      const dupRes = await request(app)
        .post(`/api/exams/${exam._id}/duplicate`)
        .set('Authorization', `Bearer ${teacherA.token}`);
      expect(dupRes.status).toBe(201);
      expect(dupRes.body.exam.status).toBe('draft');
      expect(dupRes.body.exam.title).toContain('Copy of Reroll Draft');

      // Delete original draft
      const delRes = await request(app)
        .delete(`/api/exams/${exam._id}`)
        .set('Authorization', `Bearer ${teacherA.token}`);
      expect(delRes.status).toBe(200);
      expect(delRes.body.deleted).toBe(true);
    });
  });

  describe('RBAC, Ownership & Audience Restrictions', () => {
    test('students cannot create/manage exams; teachers cannot manage other teachers exams; admins can', async () => {
      const studCreate = await request(app)
        .post('/api/exams')
        .set('Authorization', `Bearer ${student1.token}`)
        .send({ title: 'Hack Exam', settings: { durationMinutes: 10 }, slots: [] });
      expect(studCreate.status).toBe(403);

      const unonboardedRes = await request(app)
        .get('/api/exams/my')
        .set('Authorization', `Bearer ${unonboardedStudent.token}`);
      expect(unonboardedRes.status).toBe(403);
      expect(unonboardedRes.body.code).toBe('ONBOARDING_REQUIRED');

      const created = await request(app)
        .post('/api/exams')
        .set('Authorization', `Bearer ${teacherA.token}`)
        .send({
          title: 'CSE-A Only Exam',
          audience: { targetType: 'classes', classIds: ['CSE-A'] },
          settings: { durationMinutes: 25 },
          slots: [{ sourceType: 'bank', topicId: 40, count: 2 }],
        });
      const examId = created.body.exam._id;

      // Teacher B cannot view, edit, start, or delete Teacher A's exam
      const tbGet = await request(app)
        .get(`/api/exams/${examId}`)
        .set('Authorization', `Bearer ${teacherB.token}`);
      expect(tbGet.status).toBe(403);

      const tbPatch = await request(app)
        .patch(`/api/exams/${examId}`)
        .set('Authorization', `Bearer ${teacherB.token}`)
        .send({ title: 'Hijacked Title' });
      expect(tbPatch.status).toBe(403);

      const tbStart = await request(app)
        .post(`/api/exams/${examId}/start-now`)
        .set('Authorization', `Bearer ${teacherB.token}`);
      expect(tbStart.status).toBe(403);

      // Admin CAN view and start Teacher A's exam
      const adminGet = await request(app)
        .get(`/api/exams/${examId}`)
        .set('Authorization', `Bearer ${adminUser.token}`);
      expect(adminGet.status).toBe(200);

      const adminStart = await request(app)
        .post(`/api/exams/${examId}/start-now`)
        .set('Authorization', `Bearer ${adminUser.token}`);
      expect(adminStart.status).toBe(200);

      // Student from IT-B cannot enter CSE-A exam
      const wrongStudentStart = await request(app)
        .post(`/api/exams/${examId}/start`)
        .set('Authorization', `Bearer ${studentOtherClass.token}`);
      expect(wrongStudentStart.status).toBe(403);
    });
  });

  describe('Snapshot Immutability', () => {
    test('bank question snapshot stays frozen even after GrammarTopic is edited or deleted', async () => {
      const createRes = await request(app)
        .post('/api/exams')
        .set('Authorization', `Bearer ${teacherA.token}`)
        .send({
          title: 'Snapshot Lock Exam',
          settings: { durationMinutes: 30 },
          resultsPolicy: { mode: 'immediate' },
          slots: [
            {
              sourceType: 'custom',
              text: 'Original custom prompt?',
              options: ['A1', 'B1', 'C1', 'D1'],
              correctIndex: 0,
            },
            { sourceType: 'bank', topicId: 40, count: 1, marks: 1 },
          ],
        });
      const exam = createRes.body.exam;
      const bankSlot = exam.questions.find((q) => q.sourceType === 'bank');
      const originalText = bankSlot.text;
      const originalCorrect = bankSlot.correctIndex;

      await request(app)
        .post(`/api/exams/${exam._id}/start-now`)
        .set('Authorization', `Bearer ${teacherA.token}`);

      // Mutate ALL questions inside topic 40 in DB after exam is live
      await GrammarTopic.updateOne(
        { _id: topic40._id },
        {
          $set: {
            'questions.$[].question': 'MUTATED QUESTION TEXT AFTER START',
            'questions.$[].correctAnswer': (originalCorrect + 1) % 4,
          },
        }
      );

      // Re-rolling/editing questions once live must also fail
      const rerollLive = await request(app)
        .post(`/api/exams/${exam._id}/reroll`)
        .set('Authorization', `Bearer ${teacherA.token}`)
        .send({ slotId: bankSlot.slotId });
      expect(rerollLive.status).toBe(400);

      // Student receives the frozen snapshot text and is graded on frozen answer
      const startRes = await request(app)
        .post(`/api/exams/${exam._id}/start`)
        .set('Authorization', `Bearer ${student1.token}`);
      expect(startRes.status).toBe(200);
      expect(startRes.body.questions[1].text).toBe(originalText);

      const submitRes = await request(app)
        .post(`/api/exams/${exam._id}/submit`)
        .set('Authorization', `Bearer ${student1.token}`)
        .send({
          answers: { 0: 0, 1: originalCorrect },
        });
      expect(submitRes.status).toBe(200);
      expect(submitRes.body.percentage).toBe(100);
    });
  });

  describe('Scheduling, Lifecycle, Lobby Block & Late Join', () => {
    test('students blocked before start, scheduled exam auto-starts via scheduler tick, manual start works', async () => {
      const futureStart = new Date(Date.now() + 60 * 60 * 1000);
      const createRes = await request(app)
        .post('/api/exams')
        .set('Authorization', `Bearer ${teacherA.token}`)
        .send({
          title: 'Scheduled Assessment',
          settings: {
            durationMinutes: 20,
            lateJoinPolicy: { mode: 'strict_window', windowMinutes: 5 },
          },
          slots: [
            {
              sourceType: 'custom',
              text: 'Q1',
              options: ['A', 'B', 'C', 'D'],
              correctIndex: 2,
            },
          ],
        });
      const examId = createRes.body.exam._id;

      const schedRes = await request(app)
        .post(`/api/exams/${examId}/schedule`)
        .set('Authorization', `Bearer ${teacherA.token}`)
        .send({ scheduledStartAt: futureStart.toISOString() });
      expect(schedRes.status).toBe(200);
      expect(schedRes.body.exam.status).toBe('scheduled');

      // Student can see lobby, but CANNOT start before scheduled time
      const lobbyRes = await request(app)
        .get(`/api/exams/${examId}/lobby`)
        .set('Authorization', `Bearer ${student1.token}`);
      expect(lobbyRes.status).toBe(200);
      expect(lobbyRes.body.status).toBe('scheduled');

      const blockedStart = await request(app)
        .post(`/api/exams/${examId}/start`)
        .set('Authorization', `Bearer ${student1.token}`);
      expect(blockedStart.status).toBe(403);
      expect(blockedStart.body.code).toBe('EXAM_NOT_LIVE');

      // Scheduler tick BEFORE scheduled time keeps it scheduled
      await runSchedulerTick(new Date(futureStart.getTime() - 10000));
      let dbExam = await Exam.findById(examId);
      expect(dbExam.status).toBe('scheduled');

      // Scheduler tick AT/AFTER scheduled time transitions it to live
      const summary = await runSchedulerTick(new Date(futureStart.getTime() + 1000));
      expect(summary.startedExams).toBe(1);
      dbExam = await Exam.findById(examId);
      expect(dbExam.status).toBe('live');

      // Late-join strict window test: student1 joins on time, student2 arrives 6m late -> blocked
      // Simulate startedAt 6m ago so student2 hits strict window check
      await Exam.updateOne(
        { _id: examId },
        {
          $set: {
            startedAt: new Date(Date.now() - 6 * 60000),
            endsAt: new Date(Date.now() + 14 * 60000),
          },
        }
      );
      const lateJoinRes = await request(app)
        .post(`/api/exams/${examId}/start`)
        .set('Authorization', `Bearer ${student2.token}`);
      expect(lateJoinRes.status).toBe(403);
      expect(lateJoinRes.body.code).toBe('LATE_JOIN_CLOSED');
    });
  });

  describe('Attempt Enforcement, Zero Leakage, Server Deadline & Auto-Submit', () => {
    test('enforces one attempt per student, strips answers before release, rejects late writes & auto-submits on expiry', async () => {
      const createRes = await request(app)
        .post('/api/exams')
        .set('Authorization', `Bearer ${teacherA.token}`)
        .send({
          title: 'Strict Timed Exam',
          settings: { durationMinutes: 10 },
          resultsPolicy: { mode: 'manual' },
          slots: [
            {
              sourceType: 'custom',
              text: 'Select C',
              options: ['Alpha', 'Beta', 'Gamma', 'Delta'],
              correctIndex: 2,
              explanation: 'Gamma is index 2.',
              marks: 2,
            },
            {
              sourceType: 'custom',
              text: 'Select A',
              options: ['One', 'Two', 'Three', 'Four'],
              correctIndex: 0,
              explanation: 'One is index 0.',
              marks: 2,
            },
          ],
        });
      const examId = createRes.body.exam._id;

      await request(app)
        .post(`/api/exams/${examId}/start-now`)
        .set('Authorization', `Bearer ${teacherA.token}`);

      // Verify student exam list and start/questions contain ZERO answer keys or explanations
      const listRes = await request(app)
        .get('/api/exams/my')
        .set('Authorization', `Bearer ${student1.token}`);
      expect(JSON.stringify(listRes.body)).not.toContain('correctIndex');
      expect(JSON.stringify(listRes.body)).not.toContain('Gamma is index 2');

      const startRes = await request(app)
        .post(`/api/exams/${examId}/start`)
        .set('Authorization', `Bearer ${student1.token}`);
      expect(startRes.status).toBe(200);
      expect(startRes.body.questions).toHaveLength(2);
      expect(startRes.body.questions[0].correctIndex).toBeUndefined();
      expect(startRes.body.questions[0].explanation).toBeUndefined();

      // Autosave partial progress + integrity event + flag
      const saveRes = await request(app)
        .put(`/api/exams/${examId}/answers`)
        .set('Authorization', `Bearer ${student1.token}`)
        .send({
          answers: { 0: 2 },
          flagged: [1],
          integrityEvents: [{ type: 'tab_blur' }],
        });
      expect(saveRes.status).toBe(200);
      expect(saveRes.body.answeredCount).toBe(1);
      expect(saveRes.body.flaggedCount).toBe(1);

      // Resume via /start returns the same attempt with saved answers (no duplicate document)
      const resumeRes = await request(app)
        .post(`/api/exams/${examId}/start`)
        .set('Authorization', `Bearer ${student1.token}`);
      expect(resumeRes.status).toBe(200);
      expect(resumeRes.body.answers['0']).toBe(2);
      expect(resumeRes.body.flagged).toEqual([1]);
      expect(await ExamAttempt.countDocuments({ examId, studentId: student1.user._id })).toBe(1);

      // Student 2 starts and lets timer expire -> server rejects late save & scheduler auto-submits saved answers
      await request(app)
        .post(`/api/exams/${examId}/start`)
        .set('Authorization', `Bearer ${student2.token}`);
      await request(app)
        .put(`/api/exams/${examId}/answers`)
        .set('Authorization', `Bearer ${student2.token}`)
        .send({ answers: { 0: 2 } });

      // Force student 2's deadline into the past
      await ExamAttempt.updateOne(
        { examId, studentId: student2.user._id },
        { $set: { deadlineAt: new Date(Date.now() - 5000) } }
      );

      const lateSave = await request(app)
        .put(`/api/exams/${examId}/answers`)
        .set('Authorization', `Bearer ${student2.token}`)
        .send({ answers: { 1: 0 } });
      expect(lateSave.status).toBe(403);
      expect(lateSave.body.code).toBe('DEADLINE_EXPIRED');

      const att2After = await ExamAttempt.findOne({ examId, studentId: student2.user._id });
      expect(att2After.status).toBe('submitted');
      expect(att2After.autoSubmitted).toBe(true);
      expect(att2After.score).toBe(2); // saved q0=2 (2 pts), q1 unanswered (0 pts)

      // Student 1 submits properly and cannot start a second attempt
      const submit1 = await request(app)
        .post(`/api/exams/${examId}/submit`)
        .set('Authorization', `Bearer ${student1.token}`)
        .send({ answers: { 0: 2, 1: 0 } });
      expect(submit1.status).toBe(200);
      expect(submit1.body.released).toBe(false);
      expect(submit1.body.message).toBe('Submitted. Results pending');
      expect(submit1.body.score).toBeUndefined();

      const secondStart = await request(app)
        .post(`/api/exams/${examId}/start`)
        .set('Authorization', `Bearer ${student1.token}`);
      expect(secondStart.status).toBe(409);
      expect(secondStart.body.code).toBe('ALREADY_SUBMITTED');

      // Direct DB uniqueness index guard also prevents duplicate attempt rows
      await expect(
        ExamAttempt.create({
          examId,
          studentId: student1.user._id,
          deadlineAt: new Date(Date.now() + 60000),
        })
      ).rejects.toMatchObject({ code: 11000 });
    });
  });

  describe('Grading Accuracy, Negative Marking, GrammarProgress & All 4 Release Modes', () => {
    test('grades accurately with negative marking and updates GrammarProgress for bank topics', async () => {
      const createRes = await request(app)
        .post('/api/exams')
        .set('Authorization', `Bearer ${teacherA.token}`)
        .send({
          title: 'Negative Marking Graded Exam',
          settings: {
            durationMinutes: 30,
            passMark: 50,
            negativeMarking: { enabled: true, penalty: 0.5 },
          },
          resultsPolicy: { mode: 'immediate' },
          slots: [
            { sourceType: 'bank', topicId: 12, count: 2, marks: 2 }, // 4 marks total from topic 12
            {
              sourceType: 'custom',
              text: 'Custom 3rd question',
              options: ['A', 'B', 'C', 'D'],
              correctIndex: 1,
              marks: 2,
            },
          ],
        });
      const exam = createRes.body.exam;

      await request(app)
        .post(`/api/exams/${exam._id}/start-now`)
        .set('Authorization', `Bearer ${teacherA.token}`);

      await request(app)
        .post(`/api/exams/${exam._id}/start`)
        .set('Authorization', `Bearer ${student1.token}`);

      // Q0 correct (+2), Q1 wrong (-0.5), Q2 unanswered (0) => raw score = 1.5 / 6 = 25% (fail)
      const q0Correct = exam.questions[0].correctIndex;
      const q1Wrong = (exam.questions[1].correctIndex + 1) % 4;

      const submitRes = await request(app)
        .post(`/api/exams/${exam._id}/submit`)
        .set('Authorization', `Bearer ${student1.token}`)
        .send({
          answers: { 0: q0Correct, 1: q1Wrong },
        });

      expect(submitRes.status).toBe(200);
      expect(submitRes.body.released).toBe(true);
      expect(submitRes.body.score).toBe(1.5);
      expect(submitRes.body.maxScore).toBe(6);
      expect(submitRes.body.percentage).toBe(25);
      expect(submitRes.body.passed).toBe(false);
      expect(submitRes.body.xpAwarded).toBeGreaterThan(0);

      // GrammarProgress updated for Topic 12 (50% score)
      const gp = await GrammarProgress.findOne({ userId: student1.user._id });
      expect(gp).toBeTruthy();
      expect(gp.bestScores.get(String(topic12._id))).toBe(50);

      // Teacher can hide results again ("unrelease")
      await request(app)
        .post(`/api/exams/${exam._id}/unrelease-results`)
        .set('Authorization', `Bearer ${teacherA.token}`);

      const hiddenRes = await request(app)
        .get(`/api/exams/${exam._id}/my-result`)
        .set('Authorization', `Bearer ${student1.token}`);
      expect(hiddenRes.status).toBe(200);
      expect(hiddenRes.body.released).toBe(false);
      expect(hiddenRes.body.message).toBe('Submitted. Results pending');
    });

    test('supports after_close, scheduled, and manual release modes + teacher analytics & CSV export', async () => {
      // 1. after_close mode
      const afterCloseExam = (
        await request(app)
          .post('/api/exams')
          .set('Authorization', `Bearer ${teacherA.token}`)
          .send({
            title: 'After Close Mode Exam',
            audience: { targetType: 'classes', classIds: ['CSE-A'] },
            settings: { durationMinutes: 20, passMark: 50 },
            resultsPolicy: { mode: 'after_close' },
            slots: [
              {
                sourceType: 'custom',
                text: 'Capital of France?',
                options: ['Rome', 'Paris', 'Berlin', 'Madrid'],
                correctIndex: 1,
              },
            ],
          })
      ).body.exam;

      await request(app)
        .post(`/api/exams/${afterCloseExam._id}/start-now`)
        .set('Authorization', `Bearer ${teacherA.token}`);

      await request(app)
        .post(`/api/exams/${afterCloseExam._id}/start`)
        .set('Authorization', `Bearer ${student1.token}`);
      const subRes = await request(app)
        .post(`/api/exams/${afterCloseExam._id}/submit`)
        .set('Authorization', `Bearer ${student1.token}`)
        .send({ answers: { 0: 1 } });
      expect(subRes.body.released).toBe(false);

      // Close exam -> automatically releases results
      await request(app)
        .post(`/api/exams/${afterCloseExam._id}/close`)
        .set('Authorization', `Bearer ${teacherA.token}`);
      const postClose = await request(app)
        .get(`/api/exams/${afterCloseExam._id}/my-result`)
        .set('Authorization', `Bearer ${student1.token}`);
      expect(postClose.body.released).toBe(true);
      expect(postClose.body.percentage).toBe(100);

      // Teacher analytics & CSV check (student2 is listed as non-submitter in CSE-A)
      const analyticsRes = await request(app)
        .get(`/api/exams/${afterCloseExam._id}/results`)
        .set('Authorization', `Bearer ${teacherA.token}`);
      expect(analyticsRes.status).toBe(200);
      expect(analyticsRes.body.rankedAttempts).toHaveLength(1);
      expect(analyticsRes.body.nonSubmitters.some((n) => n.email === student2.user.email)).toBe(true);
      expect(analyticsRes.body.questionAnalytics[0].correctPercent).toBe(100);

      const csvRes = await request(app)
        .get(`/api/exams/${afterCloseExam._id}/results/csv`)
        .set('Authorization', `Bearer ${teacherA.token}`);
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');
      expect(csvRes.text).toContain(student1.user.email);

      // 2. scheduled release mode
      const releaseTime = new Date(Date.now() + 30 * 60000);
      const schedReleaseExam = (
        await request(app)
          .post('/api/exams')
          .set('Authorization', `Bearer ${teacherA.token}`)
          .send({
            title: 'Scheduled Release Exam',
            settings: { durationMinutes: 20 },
            resultsPolicy: { mode: 'scheduled', releaseAt: releaseTime.toISOString() },
            slots: [
              { sourceType: 'custom', text: '2+2?', options: ['3', '4', '5', '6'], correctIndex: 1 },
            ],
          })
      ).body.exam;

      await request(app)
        .post(`/api/exams/${schedReleaseExam._id}/start-now`)
        .set('Authorization', `Bearer ${teacherA.token}`);
      await request(app)
        .post(`/api/exams/${schedReleaseExam._id}/start`)
        .set('Authorization', `Bearer ${student1.token}`);
      await request(app)
        .post(`/api/exams/${schedReleaseExam._id}/submit`)
        .set('Authorization', `Bearer ${student1.token}`)
        .send({ answers: { 0: 1 } });

      // Still pending before releaseAt
      let resCheck = await request(app)
        .get(`/api/exams/${schedReleaseExam._id}/my-result`)
        .set('Authorization', `Bearer ${student1.token}`);
      expect(resCheck.body.released).toBe(false);

      // Run scheduler tick AFTER releaseAt -> auto-released
      await runSchedulerTick(new Date(releaseTime.getTime() + 5000));
      resCheck = await request(app)
        .get(`/api/exams/${schedReleaseExam._id}/my-result`)
        .set('Authorization', `Bearer ${student1.token}`);
      expect(resCheck.body.released).toBe(true);
      expect(resCheck.body.percentage).toBe(100);

      // 3. manual release mode
      const manualExam = (
        await request(app)
          .post('/api/exams')
          .set('Authorization', `Bearer ${teacherA.token}`)
          .send({
            title: 'Manual Release Exam',
            settings: { durationMinutes: 20 },
            resultsPolicy: { mode: 'manual' },
            slots: [
              { sourceType: 'custom', text: 'Sky color?', options: ['Blue', 'Green', 'Red', 'Yellow'], correctIndex: 0 },
            ],
          })
      ).body.exam;

      await request(app)
        .post(`/api/exams/${manualExam._id}/start-now`)
        .set('Authorization', `Bearer ${teacherA.token}`);
      await request(app)
        .post(`/api/exams/${manualExam._id}/start`)
        .set('Authorization', `Bearer ${student1.token}`);
      await request(app)
        .post(`/api/exams/${manualExam._id}/submit`)
        .set('Authorization', `Bearer ${student1.token}`)
        .send({ answers: { 0: 0 } });
      await request(app)
        .post(`/api/exams/${manualExam._id}/close`)
        .set('Authorization', `Bearer ${teacherA.token}`);

      let manualCheck = await request(app)
        .get(`/api/exams/${manualExam._id}/my-result`)
        .set('Authorization', `Bearer ${student1.token}`);
      expect(manualCheck.body.released).toBe(false);

      await request(app)
        .post(`/api/exams/${manualExam._id}/release-results`)
        .set('Authorization', `Bearer ${teacherA.token}`);
      manualCheck = await request(app)
        .get(`/api/exams/${manualExam._id}/my-result`)
        .set('Authorization', `Bearer ${student1.token}`);
      expect(manualCheck.body.released).toBe(true);
      expect(manualCheck.body.percentage).toBe(100);
    });
  });
});
