'use strict';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const createApp = require('../src/app');
const { createTestUser } = require('./helpers/createUser');
const User = require('../src/models/User');
const TutorMessage = require('../src/models/TutorMessage');
const Notification = require('../src/models/Notification');
const Passage = require('../src/models/Passage');
const ReadAloudAttempt = require('../src/models/ReadAloudAttempt');

const app = createApp();

describe('Phase 11 product-wide integration & isolation', () => {
  let studentA, studentB, teacher, admin;

  beforeEach(async () => {
    studentA = await createTestUser({ role: 'student', section: 'CSE-A', batch: 'CSE-A', department: 'CSE' });
    studentB = await createTestUser({ role: 'student', section: 'ECE-B', batch: 'ECE-B', department: 'ECE' });
    teacher = await createTestUser({ role: 'teacher', assignedClasses: ['CSE-A'] });
    admin = await createTestUser({ role: 'admin' });
  });

  test('standalone chat/search/models require authentication (no anonymous AI/search surface)', async () => {
    expect((await request(app).post('/api/chat').send({ question: 'hi' })).status).toBe(401);
    expect((await request(app).post('/api/search').send({ query: 'grammar' })).status).toBe(401);
    expect((await request(app).get('/api/models')).status).toBe(401);

    // Authenticated requests pass the gate (validation / config responses, no LLM call needed).
    const badChat = await request(app).post('/api/chat').set('Authorization', `Bearer ${studentA.token}`).send({});
    expect(badChat.status).toBe(400);
    const models = await request(app).get('/api/models').set('Authorization', `Bearer ${studentA.token}`);
    expect(models.status).toBe(200);
  });

  test('expired access token is rejected and refresh flow still works for a fresh session', async () => {
    const expired = jwt.sign({ sub: String(studentA.user._id), role: 'student' }, process.env.JWT_SECRET || 'test-secret-do-not-use-in-prod', { expiresIn: -10 });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expired}`);
    expect(res.status).toBe(401);
    const ok = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${studentA.token}`);
    expect(ok.status).toBe(200);
  });

  test('teacher with assigned classes only sees those students (list, detail, comments)', async () => {
    const list = await request(app).get('/api/teacher/students').set('Authorization', `Bearer ${teacher.token}`);
    expect(list.status).toBe(200);
    const ids = list.body.map((s) => String(s._id));
    expect(ids).toContain(String(studentA.user._id));
    expect(ids).not.toContain(String(studentB.user._id));

    const detailB = await request(app).get(`/api/teacher/students/${studentB.user._id}`).set('Authorization', `Bearer ${teacher.token}`);
    expect(detailB.status).toBe(403);
    const detailA = await request(app).get(`/api/teacher/students/${studentA.user._id}`).set('Authorization', `Bearer ${teacher.token}`);
    expect(detailA.status).toBe(200);

    // Commenting on an out-of-class student's attempt is forbidden; in-class works.
    const passage = await Passage.create({ title: 'P', text: 'Read this passage aloud now today.', wordCount: 6 });
    const attemptB = await ReadAloudAttempt.create({
      user: studentB.user._id, passage: passage._id, transcript: 'hello world',
      accuracy: 80, fluency: 75, pace: 120, prosody: 70,
    });
    const commentB = await request(app)
      .post(`/api/teacher/attempts/readaloud/${attemptB._id}/comment`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ comment: 'should be blocked' });
    expect(commentB.status).toBe(403);

    const attemptA = await ReadAloudAttempt.create({
      user: studentA.user._id, passage: passage._id, transcript: 'hello class',
      accuracy: 90, fluency: 85, pace: 130, prosody: 80,
    });
    const commentA = await request(app)
      .post(`/api/teacher/attempts/readaloud/${attemptA._id}/comment`)
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({ comment: 'well read' });
    expect(commentA.status).toBe(200);
  });

  test('admin endpoints reject student and teacher tokens', async () => {
    expect((await request(app).get('/api/admin/users').set('Authorization', `Bearer ${studentA.token}`)).status).toBe(403);
    expect((await request(app).get('/api/admin/users').set('Authorization', `Bearer ${teacher.token}`)).status).toBe(403);
    expect((await request(app).get('/api/admin/users').set('Authorization', `Bearer ${admin.token}`)).status).toBe(200);
  });

  test('tutor history and notifications are isolated per user', async () => {
    await TutorMessage.create({ user: studentA.user._id, role: 'user', text: 'A private question about tenses' });
    const histA = await request(app).get('/api/tutor/history').set('Authorization', `Bearer ${studentA.token}`);
    expect(histA.status).toBe(200);
    expect(JSON.stringify(histA.body)).toContain('A private question');
    const histB = await request(app).get('/api/tutor/history').set('Authorization', `Bearer ${studentB.token}`);
    expect(histB.status).toBe(200);
    expect(JSON.stringify(histB.body)).not.toContain('A private question');

    await Notification.create({ user: studentA.user._id, text: 'For A only: hello A', type: 'info' });
    const notifB = await request(app).get('/api/notifications').set('Authorization', `Bearer ${studentB.token}`);
    expect(notifB.status).toBe(200);
    expect(JSON.stringify(notifB.body)).not.toContain('For A only');
  });

  test('malformed ObjectIds are rejected without crashing (404 for teacher/admin/notifications; 400 malformed and 404 valid-but-missing for peer sessions)', async () => {
    expect((await request(app).get('/api/teacher/students/not-an-id').set('Authorization', `Bearer ${teacher.token}`)).status).toBe(404);
    expect((await request(app).patch('/api/admin/users/not-an-id/status').set('Authorization', `Bearer ${admin.token}`).send({ status: 'Suspended' })).status).toBe(404);
    expect((await request(app).delete('/api/admin/users/not-an-id').set('Authorization', `Bearer ${admin.token}`)).status).toBe(404);
    expect((await request(app).post('/api/notifications/not-an-id/read').set('Authorization', `Bearer ${studentA.token}`).send({})).status).toBe(404);
    const peerUser = await createTestUser({ role: 'student', level: 'Intermediate' });
    expect((await request(app).post('/api/peer/sessions/not-an-id/end').set('Authorization', `Bearer ${peerUser.token}`).send({})).status).toBe(400);
    expect((await request(app).post('/api/peer/sessions/not-an-id/rate').set('Authorization', `Bearer ${peerUser.token}`).send({ score: 5 })).status).toBe(400);
    expect((await request(app).post('/api/peer/sessions/000000000000000000000000/end').set('Authorization', `Bearer ${peerUser.token}`).send({})).status).toBe(404);
    expect((await request(app).post('/api/peer/sessions/000000000000000000000000/rate').set('Authorization', `Bearer ${peerUser.token}`).send({ score: 5 })).status).toBe(404);
    // Server (in-process app) still healthy after the invalid-ID barrage.
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${studentA.token}`)).status).toBe(200);
  });

  test('peer session end/rate require participation', async () => {
    const PeerSession = require('../src/models/PeerSession');
    const pA = await createTestUser({ role: 'student', level: 'Intermediate' });
    const pB = await createTestUser({ role: 'student', level: 'Intermediate' });
    const outsider = await createTestUser({ role: 'student', level: 'Intermediate' });
    const session = await PeerSession.create({
      participants: [pA.user._id, pB.user._id],
      roomToken: 'test-room-' + Date.now(),
      topic: 'grammar',
      status: 'active',
      startedAt: new Date(),
    });
    // Non-participant is rejected by the participant check (not the module gate).
    expect((await request(app).post(`/api/peer/sessions/${session._id}/end`).set('Authorization', `Bearer ${outsider.token}`).send({})).status).toBe(403);
    expect((await request(app).post(`/api/peer/sessions/${session._id}/rate`).set('Authorization', `Bearer ${outsider.token}`).send({ score: 1 })).status).toBe(403);
    // Participant can rate and end.
    expect((await request(app).post(`/api/peer/sessions/${session._id}/rate`).set('Authorization', `Bearer ${pA.token}`).send({ score: 5, comment: 'great' })).status).toBe(200);
    expect((await request(app).post(`/api/peer/sessions/${session._id}/end`).set('Authorization', `Bearer ${pA.token}`).send({})).status).toBe(200);
  });

  test('lessons view has an empty state when no lessons exist (frontend regression)', async () => {
    const lessons = await request(app).get('/api/lessons').set('Authorization', `Bearer ${studentA.token}`);
    expect(lessons.status).toBe(200);
    expect(Array.isArray(lessons.body)).toBe(true);
    const script = await request(app).get('/js/views-student.js');
    expect(script.status).toBe(200);
    expect(script.text).toContain('No Lessons Available Yet');
  });

  test('student journey slice: interests persist and progress reflects booster XP in main progress', async () => {
    const put = await request(app)
      .put('/api/v1/discover/interests')
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ interests: ['python'] });
    expect(put.status).toBe(200);
    const get = await request(app).get('/api/v1/discover/interests').set('Authorization', `Bearer ${studentA.token}`);
    expect(get.body.preferences.interests).toContain('python');

    const meBefore = await User.findById(studentA.user._id).lean();
    const Video = require('../src/models/discover/Video');
    const VideoPermission = require('../src/models/discover/VideoPermission');
    const video = await Video.create({
      sourceType: 'lingrow', externalId: 'p11-booster-1', status: 'APPROVED', pipelineStatus: 'PUBLISHED',
      shortFormStatus: 'VERIFIED_SHORT', playbackType: 'html5_video', playbackRef: '/media/p11.mp4',
      title: 'English vocabulary short', description: 'vocabulary lesson', durationSeconds: 45,
      aspectRatio: '9:16', isVertical: true, language: 'en', mainCategory: 'english',
      subcategories: ['english'], isEnglishLearning: true, englishLevel: 'B1',
    });
    await VideoPermission.create({
      video: video._id, sourceType: 'lingrow', permissionVerified: true, embedAllowed: true,
      shortFormVerified: true, shortFormVerificationMethod: 'lingrow_studio_vertical_asset', licenseType: 'lingrow_owned',
    });
    const quiz = await request(app)
      .post(`/api/v1/discover/videos/${video._id}/booster/quiz`)
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ answers: [0, 0] });
    expect(quiz.status).toBe(200);
    expect(quiz.body.xpAwarded).toBeGreaterThan(0);

    const meAfter = await User.findById(studentA.user._id).lean();
    expect(meAfter.xp).toBeGreaterThan(meBefore.xp || 0);

    // Replay is idempotent: no duplicate XP.
    const quiz2 = await request(app)
      .post(`/api/v1/discover/videos/${video._id}/booster/quiz`)
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ answers: [0, 0] });
    expect(quiz2.body.xpAwarded).toBe(0);
  });
});
