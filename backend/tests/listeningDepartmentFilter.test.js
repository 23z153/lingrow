'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const ListeningClip = require('../src/models/ListeningClip');
const { createTestUser } = require('./helpers/createUser');

const app = createApp();

describe('Listening Ocean branch filtering', () => {
  beforeEach(async () => {
    const docs = [];
    for (let i = 1; i <= 6; i++) {
      docs.push(
        {
          title: `CSE Clip ${i}`,
          department: 'CSE',
          level: 'Intermediate',
          script: `CSE script ${i}.`,
          question: `CSE question ${i}?`,
          active: true,
        },
        {
          title: `MECH Clip ${i}`,
          department: 'MECH',
          level: 'Intermediate',
          script: `MECH script ${i}.`,
          question: `MECH question ${i}?`,
          active: true,
        },
        {
          title: `CIVIL Clip ${i}`,
          department: 'CIVIL',
          level: 'Beginner',
          script: `CIVIL script ${i}.`,
          question: `CIVIL question ${i}?`,
          active: true,
        }
      );
    }
    docs.push(
      {
        title: 'ECE Only Clip 1',
        department: 'ECE',
        level: 'Intermediate',
        script: 'ECE script 1.',
        question: 'ECE question 1?',
        active: true,
      },
      {
        title: 'General Clip 1',
        department: 'General',
        level: 'Intermediate',
        script: 'General script 1.',
        question: 'General question 1?',
        active: true,
      },
      {
        title: 'General Beginner Clip',
        department: 'General',
        level: 'Beginner',
        script: 'General beginner script.',
        question: 'General beginner question?',
        active: true,
      }
    );
    await ListeningClip.insertMany(docs);
  });

  test('CSE student only receives CSE clips', async () => {
    const { token } = await createTestUser({
      role: 'student',
      department: 'CSE',
      level: 'Intermediate',
      onboardingCompleted: true,
    });

    const res = await request(app)
      .get('/api/listening/clips')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(5);
    expect(res.body.every((c) => c.department === 'CSE')).toBe(true);
  });

  test('Mechanical student normalizes to MECH and never gets CSE/CIVIL clips', async () => {
    const { token } = await createTestUser({
      role: 'student',
      department: 'Mechanical',
      level: 'Intermediate',
      onboardingCompleted: true,
    });

    const res = await request(app)
      .get('/api/listening/clips')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(5);
    expect(res.body.every((c) => c.department === 'MECH')).toBe(true);
  });

  test('Civil student normalizes to CIVIL clips', async () => {
    const { token } = await createTestUser({
      role: 'student',
      department: 'Civil',
      level: 'Beginner',
      onboardingCompleted: true,
    });

    const res = await request(app)
      .get('/api/listening/clips')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(5);
    expect(res.body.every((c) => c.department === 'CIVIL')).toBe(true);
  });

  test('branch with fewer than 5 clips tops up with General only (never other branches)', async () => {
    const { token } = await createTestUser({
      role: 'student',
      department: 'ECE',
      level: 'Intermediate',
      onboardingCompleted: true,
    });

    const res = await request(app)
      .get('/api/listening/clips')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body.every((c) => ['ECE', 'General'].includes(c.department))).toBe(true);
  });

  test('student with no department only receives General clips', async () => {
    const { token } = await createTestUser({
      role: 'student',
      department: '',
      level: 'Advanced',
      onboardingCompleted: true,
    });

    const res = await request(app)
      .get('/api/listening/clips')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body.every((c) => c.department === 'General')).toBe(true);
  });
});
