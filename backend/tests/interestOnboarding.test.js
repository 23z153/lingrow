'use strict';

const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../src/app');
const User = require('../src/models/User');
const WeakWord = require('../src/models/WeakWord');
const { migrateInterestOnboarding } = require('../src/scripts/migrateInterestOnboarding');
const { getClassWeakWordsSummary } = require('../src/services/weakWordService');
const { createTestUser } = require('./helpers/createUser');

const app = createApp();

describe("Scholar's Citadel Stage 1: Interest Onboarding, Taxonomy, Migration & WeakWord Source", () => {
  let student, placedStudent, teacher, admin;

  beforeEach(async () => {
    student = await createTestUser({
      role: 'student',
      level: null,
      onboardingCompleted: false,
      batch: 'CSE-A',
    });
    placedStudent = await createTestUser({
      role: 'student',
      level: 'Intermediate',
      onboardingCompleted: true,
      batch: 'CSE-A',
    });
    teacher = await createTestUser({ role: 'teacher', batch: 'CSE-A' });
    admin = await createTestUser({ role: 'admin' });
  });

  test('GET /api/profile/interests/taxonomy seeds and returns 15 default categories', async () => {
    const res = await request(app)
      .get('/api/profile/interests/taxonomy')
      .set('Authorization', `Bearer ${placedStudent.token}`);

    expect(res.status).toBe(200);
    expect(res.body.minSelect).toBe(3);
    expect(res.body.maxSelect).toBe(5);
    expect(res.body.categories.length).toBe(15);
    const keys = res.body.categories.map((c) => c.key);
    expect(keys).toContain('technology-software');
    expect(keys).toContain('ai-data');
    expect(keys).toContain('travel-food');
  });

  test('PUT /api/profile/interests enforces 3-5 picks, validates keys, sanitizes freeText, and maps keywords offline', async () => {
    const tooFew = await request(app)
      .put('/api/profile/interests')
      .set('Authorization', `Bearer ${placedStudent.token}`)
      .send({ interests: ['ai-data', 'sports'] });
    expect(tooFew.status).toBe(400);
    expect(tooFew.body.code).toBe('TOO_FEW_INTERESTS');

    const tooMany = await request(app)
      .put('/api/profile/interests')
      .set('Authorization', `Bearer ${placedStudent.token}`)
      .send({
        interests: ['ai-data', 'sports', 'environment', 'science-space', 'travel-food', 'arts-design'],
      });
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.code).toBe('TOO_MANY_INTERESTS');

    const invalidKey = await request(app)
      .put('/api/profile/interests')
      .set('Authorization', `Bearer ${placedStudent.token}`)
      .send({ interests: ['ai-data', 'sports', 'nonexistent-realm'] });
    expect(invalidKey.status).toBe(400);
    expect(invalidKey.body.code).toBe('INVALID_INTEREST_KEY');

    // Combine 2 selected picks + XSS-dirty freeText matching robotics/AI offline
    const okRes = await request(app)
      .put('/api/profile/interests')
      .set('Authorization', `Bearer ${placedStudent.token}`)
      .send({
        interests: ['sports', 'travel-food'],
        freeText: '<script>alert(1)</script> I enjoy robotics & artificial intelligence!',
      });

    expect(okRes.status).toBe(200);
    expect(okRes.body.user.interestsOnboardingCompleted).toBe(true);
    expect(okRes.body.user.onboardingCompleted).toBe(true);
    expect(okRes.body.user.interests.length).toBeGreaterThanOrEqual(3);
    expect(okRes.body.user.interests).toEqual(expect.arrayContaining(['sports', 'travel-food']));
    expect(okRes.body.mappedFromFreeText.length).toBeGreaterThanOrEqual(1);

    const dbUser = await User.findById(placedStudent.user._id);
    expect(dbUser.interestsFreeText).not.toContain('<script>');
    expect(dbUser.interestsFreeText).not.toContain('</script>');
    expect(dbUser.interestsUpdatedAt).toBeTruthy();

    // /api/auth/me exposes both onboardingCompleted and interestsOnboardingCompleted
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${placedStudent.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.onboardingCompleted).toBe(true);
    expect(meRes.body.user.interestsOnboardingCompleted).toBe(true);
    expect(meRes.body.user.interests).toEqual(dbUser.interests);
  });

  test('PUT /api/profile/interests with skip=true assigns sensible defaults and completes interest onboarding', async () => {
    const res = await request(app)
      .put('/api/profile/interests')
      .set('Authorization', `Bearer ${placedStudent.token}`)
      .send({ skip: true });

    expect(res.status).toBe(200);
    expect(res.body.skipped).toBe(true);
    expect(res.body.user.interestsOnboardingCompleted).toBe(true);
    expect(res.body.user.interests.length).toBe(3);
  });

  test('Teachers and admins can extend taxonomy; students cannot', async () => {
    const studRes = await request(app)
      .post('/api/profile/interests/taxonomy')
      .set('Authorization', `Bearer ${placedStudent.token}`)
      .send({ key: 'astronomy-custom', label: 'Astronomy Custom' });
    expect(studRes.status).toBe(403);

    const teachRes = await request(app)
      .post('/api/profile/interests/taxonomy')
      .set('Authorization', `Bearer ${teacher.token}`)
      .send({
        key: 'robotics-lab',
        label: 'Robotics Lab',
        icon: '🦾',
        description: 'Autonomous systems and actuators.',
        subtopics: ['Sensors', 'Kinematics'],
      });
    expect(teachRes.status).toBe(201);
    expect(teachRes.body.category.key).toBe('robotics-lab');
  });

  test('Migration is student-only, idempotent, and preserves existing onboardingCompleted and completed interests', async () => {
    // Unset fields directly at collection level to simulate pre-feature legacy users
    await User.collection.updateOne(
      { _id: placedStudent.user._id },
      { $unset: { interestsOnboardingCompleted: '', interests: '' } }
    );
    await User.collection.updateOne(
      { _id: teacher.user._id },
      { $unset: { interestsOnboardingCompleted: '' } }
    );
    await User.collection.updateOne(
      { _id: student.user._id },
      { $set: { interestsOnboardingCompleted: true, interests: ['sports', 'ai-data', 'environment'] } }
    );

    const pass1 = await migrateInterestOnboarding();
    expect(pass1.studentsUpdatedFlag).toBe(1);

    const legacyPlacedAfter = await User.findById(placedStudent.user._id);
    expect(legacyPlacedAfter.onboardingCompleted).toBe(true); // preserved!
    expect(legacyPlacedAfter.interestsOnboardingCompleted).toBe(false);
    expect(Array.isArray(legacyPlacedAfter.interests)).toBe(true);

    const alreadyDoneAfter = await User.findById(student.user._id);
    expect(alreadyDoneAfter.interestsOnboardingCompleted).toBe(true);
    expect(alreadyDoneAfter.interests).toEqual(['sports', 'ai-data', 'environment']);

    const rawTeacher = await User.collection.findOne({ _id: teacher.user._id });
    expect(rawTeacher.interestsOnboardingCompleted).toBeUndefined(); // teachers untouched!

    // Second pass must be a clean no-op
    const pass2 = await migrateInterestOnboarding();
    expect(pass2.studentsUpdatedFlag).toBe(0);
    expect(pass2.studentsUpdatedArray).toBe(0);
  });

  test('WeakWord allows source="reading" and teacher class summary labels it Scholar\'s Citadel', async () => {
    const bulkRes = await request(app)
      .post('/api/weakwords/bulk')
      .set('Authorization', `Bearer ${placedStudent.token}`)
      .send({ words: ['algorithm', 'paradigm'], source: 'reading' });

    expect(bulkRes.status).toBe(201);
    expect(bulkRes.body.count).toBe(2);
    expect(bulkRes.body.words[0].source).toBe('reading');

    const wwDoc = await WeakWord.findOne({ userId: placedStudent.user._id, word: 'algorithm' });
    expect(wwDoc.source).toBe('reading');

    const summary = await getClassWeakWordsSummary({ teacherUser: teacher.user });
    const alg = summary.topMissed.find((m) => m.word === 'algorithm');
    expect(alg).toBeTruthy();
    expect(alg.sourceLabels).toContain("Scholar's Citadel");
  });
});
