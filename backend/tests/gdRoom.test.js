const request = require('supertest');
const createApp = require('../src/app');
const User = require('../src/models/User');
const { createTestUser } = require('./helpers/createUser');

const app = createApp();

describe('Teacher-Led Group Discussion (GD) Rooms API', () => {
  let teacherToken;
  let student1Token;
  let student2Token;

  beforeEach(async () => {
    const teacher = await createTestUser({
      name: 'GD Host Teacher',
      role: 'teacher',
      assignedClasses: ['A'],
      onboardingCompleted: true,
    });
    teacherToken = teacher.token;

    const s1 = await createTestUser({
      name: 'Student Participant 1',
      role: 'student',
      level: 'Beginner',
      onboardingCompleted: true,
    });
    student1Token = s1.token;

    const s2 = await createTestUser({
      name: 'Student Participant 2',
      role: 'student',
      level: 'Beginner',
      onboardingCompleted: true,
    });
    student2Token = s2.token;
  });

  test('Teacher can create a GD Room with topic and max student count', async () => {
    const res = await request(app)
      .post('/api/gd/rooms')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        topic: 'Impact of AI on Modern Careers',
        maxStudents: 4,
        targetDurationMinutes: 5,
      });

    expect(res.status).toBe(201);
    expect(res.body._id).toBeDefined();
    expect(res.body.topic).toBe('Impact of AI on Modern Careers');
    expect(res.body.maxStudents).toBe(4);
    expect(res.body.status).toBe('LOBBY');
  });

  test('Students can join GD Room lobby and reach live room upon start', async () => {
    // 1. Create Room
    const roomRes = await request(app)
      .post('/api/gd/rooms')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({
        topic: 'Campus Placement Interview Strategies',
        maxStudents: 2,
        targetDurationMinutes: 3,
      });

    const roomId = roomRes.body._id;

    // 2. Student 1 joins
    const join1 = await request(app)
      .post(`/api/gd/rooms/${roomId}/join`)
      .set('Authorization', `Bearer ${student1Token}`);

    expect(join1.status).toBe(200);
    expect(join1.body.participants.length).toBe(1);

    // 3. Student 2 joins
    const join2 = await request(app)
      .post(`/api/gd/rooms/${roomId}/join`)
      .set('Authorization', `Bearer ${student2Token}`);

    expect(join2.status).toBe(200);
    expect(join2.body.participants.length).toBe(2);

    // 4. Teacher starts GD
    const startRes = await request(app)
      .post(`/api/gd/rooms/${roomId}/start`)
      .set('Authorization', `Bearer ${teacherToken}`);

    expect(startRes.status).toBe(200);
    expect(startRes.body.status).toBe('IN_PROGRESS');

    // 5. Students submit speech contributions (simultaneously — atomic $push prevents VersionError)
    const floorOn = await request(app)
      .post(`/api/gd/rooms/${roomId}/floor`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ active: true });
    expect(floorOn.status).toBe(200);
    expect(floorOn.body.activeSpeaker.studentName).toBe('Student Participant 1');

    const [speech1, speech2] = await Promise.all([
      request(app)
        .post(`/api/gd/rooms/${roomId}/speech`)
        .set('Authorization', `Bearer ${student1Token}`)
        .send({ text: 'In my opinion, preparing technical algorithms and communication skills is essential for campus placements.' }),
      request(app)
        .post(`/api/gd/rooms/${roomId}/speech`)
        .set('Authorization', `Bearer ${student2Token}`)
        .send({ text: 'I agree with your point. However, practicing mock interviews also builds confidence.' }),
    ]);

    expect(speech1.status).toBe(200);
    expect(speech2.status).toBe(200);

    const afterSpeech = await request(app)
      .get(`/api/gd/rooms/${roomId}`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(afterSpeech.body.transcripts.length).toBe(2);
    expect(afterSpeech.body.activeSpeaker?.student || null).toBe(null);

    // Lightweight delta polling (?sinceCount=N) avoids full transcripts & populate joins
    const unchangedPoll = await request(app)
      .get(`/api/gd/rooms/${roomId}?sinceCount=2`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(unchangedPoll.status).toBe(200);
    expect(unchangedPoll.body.unchanged).toBe(true);
    expect(unchangedPoll.body.newTranscripts).toEqual([]);

    const deltaPoll = await request(app)
      .get(`/api/gd/rooms/${roomId}?sinceCount=1`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(deltaPoll.status).toBe(200);
    expect(deltaPoll.body.unchanged).toBe(false);
    expect(deltaPoll.body.newTranscripts.length).toBe(1);

    // 6. Students cannot end a teacher-created GD room (403)
    const studentEnd = await request(app)
      .post(`/api/gd/rooms/${roomId}/end`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(studentEnd.status).toBe(403);

    // 7. Teacher ends session & evaluates AI reports
    const endRes = await request(app)
      .post(`/api/gd/rooms/${roomId}/end`)
      .set('Authorization', `Bearer ${teacherToken}`);

    expect(endRes.status).toBe(200);
    expect(endRes.body.status).toBe('COMPLETED');
    expect(endRes.body.reports.length).toBe(2);
    expect(endRes.body.reports[0].overallScore).toBeGreaterThan(50);
    expect(endRes.body.reports[0].suggestions.length).toBeGreaterThan(0);
  });
});
