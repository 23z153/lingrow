const request = require('supertest');
const createApp = require('../src/app');
const User = require('../src/models/User');
const VocabularyWord = require('../src/models/VocabularyWord');
const DailyVocabularyAssignment = require('../src/models/DailyVocabularyAssignment');
const VocabularyRotation = require('../src/models/VocabularyRotation');
const DailyActivity = require('../src/models/DailyActivity');
const { createTestUser } = require('./helpers/createUser');
const {
  ensureCentralVocabularyPool,
  scrapeAndStoreVocabularyWords,
} = require('../src/services/wordScraperService');
const {
  getOrAssignDailyWordsForUser,
} = require('../src/services/vocabularyDistributionService');
const {
  getDateInTimezone,
  recordLearningActivity,
  recalculateUserStreaks,
  computeStreaksFromDates,
} = require('../src/services/activityService');

const app = createApp();

describe('Personalized Student Dashboard, Monthly Heatmap & 6-Day Vocabulary Challenge', () => {
  test('1-3. Six-student 6-day rotational distribution has zero same-day overlap and zero repeats per student within 6 days', async () => {
    await ensureCentralVocabularyPool({ minRequired: 30, allowBackfill: true, allowLiveScrape: false });

    const students = [];
    for (let i = 0; i < 6; i++) {
      const s = await createTestUser({
        name: `Cohort Student ${i + 1}`,
        role: 'student',
        level: i % 3 === 0 ? 'Beginner' : i % 3 === 1 ? 'Intermediate' : 'Advanced',
        onboardingCompleted: true,
      });
      students.push(s);
    }

    const dates = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];
    const perStudentWordSets = new Map(students.map((s) => [String(s.user._id), new Set()]));

    for (const dateStr of dates) {
      const seenToday = new Set();
      for (const s of students) {
        const res = await getOrAssignDailyWordsForUser(s.user, { dateStr, allowLiveScrape: false });
        expect(res.available).toBe(true);
        expect(res.assignment.words).toHaveLength(5);

        for (const w of res.assignment.words) {
          const wid = String(w._id);
          // No two students receive the same word on the same day
          expect(seenToday.has(wid)).toBe(false);
          seenToday.add(wid);

          // A student never receives the same word twice within the 6-day rotation
          const studentSet = perStudentWordSets.get(String(s.user._id));
          expect(studentSet.has(wid)).toBe(false);
          studentSet.add(wid);
        }
      }
      expect(seenToday.size).toBe(30);
    }

    // Every student received 30 distinct words across the 6 days
    for (const [, wordSet] of perStudentWordSets.entries()) {
      expect(wordSet.size).toBe(30);
    }
  });

  test('4-5. Refreshing the endpoint and restarting Express app preserves identical assignments', async () => {
    const s = await createTestUser({ name: 'Persistent Student', role: 'student', level: 'Beginner', onboardingCompleted: true });

    const first = await request(app)
      .get('/api/daily-challenge/today')
      .set('Authorization', `Bearer ${s.token}`);
    expect(first.status).toBe(200);
    expect(first.body.available).toBe(true);
    const firstWordIds = first.body.assignment.words.map((w) => w._id);
    expect(firstWordIds).toHaveLength(5);

    // Simulated page refresh
    const second = await request(app)
      .get('/api/daily-challenge/today')
      .set('Authorization', `Bearer ${s.token}`);
    expect(second.status).toBe(200);
    expect(second.body.assignment.id).toBe(first.body.assignment.id);
    expect(second.body.assignment.words.map((w) => w._id)).toEqual(firstWordIds);

    // Simulated backend restart with fresh Express app instance
    const restartedApp = createApp();
    const afterRestart = await request(restartedApp)
      .get('/api/daily-challenge/today')
      .set('Authorization', `Bearer ${s.token}`);
    expect(afterRestart.status).toBe(200);
    expect(afterRestart.body.assignment.id).toBe(first.body.assignment.id);
    expect(afterRestart.body.assignment.words.map((w) => w._id)).toEqual(firstWordIds);
  });

  test('6. Concurrent requests for the same student and multiple students produce no duplicate allocations', async () => {
    await ensureCentralVocabularyPool({ minRequired: 30, allowBackfill: true, allowLiveScrape: false });

    const s1 = await createTestUser({ name: 'Concurrent A', role: 'student', onboardingCompleted: true });
    const s2 = await createTestUser({ name: 'Concurrent B', role: 'student', onboardingCompleted: true });
    const s3 = await createTestUser({ name: 'Concurrent C', role: 'student', onboardingCompleted: true });

    const results = await Promise.all([
      request(app).get('/api/daily-challenge/today').set('Authorization', `Bearer ${s1.token}`),
      request(app).get('/api/daily-challenge/today').set('Authorization', `Bearer ${s1.token}`),
      request(app).get('/api/daily-challenge/today').set('Authorization', `Bearer ${s2.token}`),
      request(app).get('/api/daily-challenge/today').set('Authorization', `Bearer ${s2.token}`),
      request(app).get('/api/daily-challenge/today').set('Authorization', `Bearer ${s3.token}`),
    ]);

    results.forEach((r) => {
      expect(r.status).toBe(200);
      expect(r.body.available).toBe(true);
      expect(r.body.assignment.words).toHaveLength(5);
    });

    // Same student got identical assignment across concurrent calls
    expect(results[0].body.assignment.words.map((w) => w._id)).toEqual(
      results[1].body.assignment.words.map((w) => w._id)
    );
    expect(results[2].body.assignment.words.map((w) => w._id)).toEqual(
      results[3].body.assignment.words.map((w) => w._id)
    );

    // Distinct students got disjoint 5-word sets (15 unique words across 3 students)
    const allIds = new Set([
      ...results[0].body.assignment.words.map((w) => w._id),
      ...results[2].body.assignment.words.map((w) => w._id),
      ...results[4].body.assignment.words.map((w) => w._id),
    ]);
    expect(allIds.size).toBe(15);

    const dbAssignmentsCount = await DailyVocabularyAssignment.countDocuments({});
    expect(dbAssignmentsCount).toBe(3);
  });

  test('7-8. Ownership enforcement, answer secrecy before submit, 5-question quiz flow, and duplicate XP prevention', async () => {
    const owner = await createTestUser({ name: 'Quiz Owner', role: 'student', level: 'Intermediate', onboardingCompleted: true, xp: 100 });
    const intruder = await createTestUser({ name: 'Other Student', role: 'student', level: 'Beginner', onboardingCompleted: true });

    const todayRes = await request(app)
      .get('/api/daily-challenge/today')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(todayRes.status).toBe(200);
    const assignment = todayRes.body.assignment;

    // All 10 required learning card fields exist
    const sampleCard = assignment.words[0];
    expect(sampleCard.word).toBeTruthy();
    expect(sampleCard.phonetic).toBeTruthy();
    expect(sampleCard).toHaveProperty('pronunciation');
    expect(sampleCard.partOfSpeech).toBeTruthy();
    expect(sampleCard.meaning).toBeTruthy();
    expect(sampleCard.explanation).toBeTruthy();
    expect(sampleCard.usageContext).toBeTruthy();
    expect(sampleCard.exampleSentence).toBeTruthy();
    expect(Array.isArray(sampleCard.synonyms)).toBe(true);
    expect(Array.isArray(sampleCard.antonyms)).toBe(true);

    // Quiz answers & explanations are NOT exposed before submission
    expect(assignment.quizQuestions).toHaveLength(5);
    assignment.quizQuestions.forEach((q) => {
      expect(q.options).toHaveLength(4);
      expect(q.correctIndex).toBeUndefined();
      expect(q.explanation).toBeUndefined();
    });

    // Intruder cannot read, complete word, or submit owner's assignment
    const intruderGet = await request(app)
      .get(`/api/daily-challenge/${assignment.id}`)
      .set('Authorization', `Bearer ${intruder.token}`);
    expect(intruderGet.status).toBe(403);

    const intruderWord = await request(app)
      .post(`/api/daily-challenge/${assignment.id}/complete-word`)
      .set('Authorization', `Bearer ${intruder.token}`)
      .send({ wordId: sampleCard._id });
    expect(intruderWord.status).toBe(403);

    const intruderSubmit = await request(app)
      .post(`/api/daily-challenge/${assignment.id}/submit`)
      .set('Authorization', `Bearer ${intruder.token}`)
      .send({ answers: [0, 0, 0, 0, 0] });
    expect(intruderSubmit.status).toBe(403);

    // Cannot submit before completing all 5 cards
    const prematureSubmit = await request(app)
      .post(`/api/daily-challenge/${assignment.id}/submit`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ answers: [0, 0, 0, 0, 0] });
    expect(prematureSubmit.status).toBe(400);

    // Complete all 5 cards
    for (const w of assignment.words) {
      const cw = await request(app)
        .post(`/api/daily-challenge/${assignment.id}/complete-word`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ wordId: w._id });
      expect(cw.status).toBe(200);
    }

    // Look up stored correct answers in DB to verify 100% grading + explanations
    const dbDoc = await DailyVocabularyAssignment.findById(assignment.id).lean();
    const correctAnswers = dbDoc.quizQuestions.map((q) => q.correctIndex);

    // Concurrent duplicate submission: only one succeeds and awards XP once
    const [sub1, sub2] = await Promise.all([
      request(app)
        .post(`/api/daily-challenge/${assignment.id}/submit`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ answers: correctAnswers }),
      request(app)
        .post(`/api/daily-challenge/${assignment.id}/submit`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ answers: correctAnswers }),
    ]);

    const statuses = [sub1.status, sub2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const winner = sub1.status === 200 ? sub1 : sub2;
    expect(winner.body.xpAwarded).toBe(50);
    expect(winner.body.totalXp).toBe(150);
    expect(winner.body.quizResult.score).toBe(100);
    expect(winner.body.assignment.readOnly).toBe(true);
    expect(winner.body.assignment.quizQuestions[0].explanation).toBeTruthy();

    // Repeat submission is also rejected and XP remains 150
    const repeat = await request(app)
      .post(`/api/daily-challenge/${assignment.id}/submit`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ answers: correctAnswers });
    expect(repeat.status).toBe(409);

    const updatedOwner = await User.findById(owner.user._id);
    expect(updatedOwner.xp).toBe(150);
    expect(updatedOwner.streak).toBe(1);
    expect(updatedOwner.longestStreak).toBe(1);

    // Dashboard overview reflects mastered vocabulary, XP, and streaks
    const overview = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(overview.status).toBe(200);
    expect(overview.body.stats.totalXp).toBe(150);
    expect(overview.body.stats.totalVocabularyMastered).toBe(5);
    expect(overview.body.streaks.currentStreak).toBe(1);
    expect(overview.body.recentlyMasteredVocabulary).toHaveLength(5);
  });

  test('9-11. Monthly heatmap across month/year boundaries, accurate streaks, login non-inflation, and timezone handling', async () => {
    const s = await createTestUser({
      name: 'Streak Student',
      role: 'student',
      level: 'Beginner',
      onboardingCompleted: true,
    });
    await User.updateOne({ _id: s.user._id }, { $set: { timezone: 'Asia/Kolkata' } });

    // Login alone MUST NOT count as learning activity or create a streak
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: s.user.email, password: s.rawPassword });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.streak).toBe(0);
    expect(await DailyActivity.countDocuments({ userId: s.user._id })).toBe(0);

    // Record activities spanning Nov 29 -> Nov 30 -> Dec 01 (longest streak = 3),
    // then skip Dec 02, then Dec 30 -> Dec 31 -> Jan 01 (spanning year boundary!)
    await recordLearningActivity({ user: s.user._id, activityDate: '2026-11-29', xpEarned: 20, activityType: 'grammar' });
    await recordLearningActivity({ user: s.user._id, activityDate: '2026-11-30', xpEarned: 35, activityType: 'vocabulary' });
    await recordLearningActivity({ user: s.user._id, activityDate: '2026-12-01', xpEarned: 60, activityType: 'daily_challenge', challengesCompleted: 1, wordsLearned: 5 });
    // Multiple activities on same day count as 1 active day
    await recordLearningActivity({ user: s.user._id, activityDate: '2026-12-01', xpEarned: 40, activityType: 'read_aloud' });

    await recordLearningActivity({ user: s.user._id, activityDate: '2026-12-30', xpEarned: 15, activityType: 'listening' });
    await recordLearningActivity({ user: s.user._id, activityDate: '2026-12-31', xpEarned: 50, activityType: 'daily_challenge', challengesCompleted: 1, wordsLearned: 5 });
    await recordLearningActivity({ user: s.user._id, activityDate: '2027-01-01', xpEarned: 50, activityType: 'daily_challenge', challengesCompleted: 1, wordsLearned: 5 });
    await recordLearningActivity({ user: s.user._id, activityDate: '2027-01-02', xpEarned: 25, activityType: 'grammar' });

    const allDates = ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'];
    const streakOnJan2 = computeStreaksFromDates(allDates, '2027-01-02');
    expect(streakOnJan2.longestStreak).toBe(4);
    expect(streakOnJan2.currentStreak).toBe(4);
    expect(streakOnJan2.totalActiveDays).toBe(7);

    // Missing 2027-01-03 breaks currentStreak on 2027-01-04 while preserving longestStreak
    const streakOnJan4 = computeStreaksFromDates(allDates, '2027-01-04');
    expect(streakOnJan4.currentStreak).toBe(0);
    expect(streakOnJan4.longestStreak).toBe(4);

    // Monthly calendar queries for Nov 2026, Dec 2026, Jan 2027
    const novCal = await request(app)
      .get('/api/dashboard/activity?month=11&year=2026')
      .set('Authorization', `Bearer ${s.token}`);
    expect(novCal.status).toBe(200);
    expect(novCal.body.daysInMonth).toBe(30);
    expect(novCal.body.summary.activeDaysInMonth).toBe(2);

    const decCal = await request(app)
      .get('/api/dashboard/activity?month=12&year=2026')
      .set('Authorization', `Bearer ${s.token}`);
    expect(decCal.status).toBe(200);
    expect(decCal.body.daysInMonth).toBe(31);
    const dec1 = decCal.body.days.find((d) => d.dateStr === '2026-12-01');
    expect(dec1.totalActivities).toBe(2);
    expect(dec1.xpEarned).toBe(100);
    expect(dec1.intensityLevel).toBe(4);
    expect(dec1.streakMaintained).toBe(true);

    // Timezone boundary check: 2026-12-12T20:00:00Z is Dec 13 in Asia/Kolkata (+05:30) and Dec 12 in America/New_York (-05:00)
    const instant = new Date('2026-12-12T20:00:00Z');
    expect(getDateInTimezone(instant, 'Asia/Kolkata')).toBe('2026-12-13');
    expect(getDateInTimezone(instant, 'America/New_York')).toBe('2026-12-12');
  });

  test('12. Student with no activity receives clean zero/empty dashboard state', async () => {
    const fresh = await createTestUser({ name: 'Fresh Student', role: 'student', level: 'Beginner', onboardingCompleted: true, xp: 0 });

    const [overview, streaks, activity] = await Promise.all([
      request(app).get('/api/dashboard/overview').set('Authorization', `Bearer ${fresh.token}`),
      request(app).get('/api/dashboard/streaks').set('Authorization', `Bearer ${fresh.token}`),
      request(app).get('/api/dashboard/activity?month=12&year=2026').set('Authorization', `Bearer ${fresh.token}`),
    ]);

    expect(overview.status).toBe(200);
    expect(overview.body.stats.totalXp).toBe(0);
    expect(overview.body.stats.totalActiveDays).toBe(0);
    expect(overview.body.stats.totalVocabularyMastered).toBe(0);
    expect(overview.body.recentActivity).toEqual([]);
    expect(overview.body.recentlyMasteredVocabulary).toEqual([]);

    expect(streaks.status).toBe(200);
    expect(streaks.body.currentStreak).toBe(0);
    expect(streaks.body.longestStreak).toBe(0);

    expect(activity.status).toBe(200);
    expect(activity.body.summary.activeDaysInMonth).toBe(0);
    expect(activity.body.days.every((d) => d.intensityLevel === 0)).toBe(true);
  });

  test('13. Scraping network failures do not break dashboard or daily challenge', async () => {
    const originalFetch = global.fetch;
    global.fetch = jest.fn().mockRejectedValue(new Error('Simulated network outage'));

    try {
      const scrapeRes = await scrapeAndStoreVocabularyWords({ targetNewWords: 5, allowLiveScrape: true });
      expect(scrapeRes.insertedCount).toBe(0);

      const s = await createTestUser({ name: 'Offline Resilient', role: 'student', level: 'Beginner', onboardingCompleted: true });
      const [ov, dc] = await Promise.all([
        request(app).get('/api/dashboard/overview').set('Authorization', `Bearer ${s.token}`),
        request(app).get('/api/daily-challenge/today').set('Authorization', `Bearer ${s.token}`),
      ]);

      expect(ov.status).toBe(200);
      expect(dc.status).toBe(200);
      expect(dc.body.available).toBe(true);
      expect(dc.body.assignment.words).toHaveLength(5);
    } finally {
      global.fetch = originalFetch;
    }
  });

  test('14. Insufficient vocabulary returns controlled availability state instead of silently reusing words', async () => {
    // Seed only 7 words in central pool (enough for 1 student, insufficient for 2 students on same day)
    await VocabularyWord.deleteMany({});
    const smallBatch = [];
    for (let i = 1; i <= 7; i++) {
      smallBatch.push({
        word: `Lexeme${i}`,
        normalizedWord: `lexeme${i}`,
        phonetic: `/lɛk.siːm.${i}/`,
        partOfSpeech: 'noun',
        meaning: `Meaning for test vocabulary word ${i}.`,
        explanation: `Detailed explanation for test vocabulary word ${i}.`,
        usageContext: `Academic and interview usage context for word ${i}.`,
        exampleSentence: `This sentence illustrates lexeme${i} in context.`,
        synonyms: [`synonym${i}`],
        antonyms: [`antonym${i}`],
        sourceName: 'Test Pool',
        sourceUrl: 'https://example.test/vocab',
        licenseInformation: 'CC0 Test',
      });
    }
    await VocabularyWord.insertMany(smallBatch);

    const s1 = await createTestUser({ name: 'Pool Student 1', role: 'student', onboardingCompleted: true });
    const s2 = await createTestUser({ name: 'Pool Student 2', role: 'student', onboardingCompleted: true });

    const r1 = await getOrAssignDailyWordsForUser(s1.user, { dateStr: '2026-12-15', allowLiveScrape: false, allowBackfill: false });
    expect(r1.available).toBe(true);
    expect(r1.assignment.words).toHaveLength(5);

    // Only 2 unreserved words remain, so student 2 MUST receive controlled availability state (no duplicates!)
    const r2 = await getOrAssignDailyWordsForUser(s2.user, { dateStr: '2026-12-15', allowLiveScrape: false, allowBackfill: false });
    expect(r2.available).toBe(false);
    expect(r2.code).toBe('INSUFFICIENT_VOCABULARY');
    expect(r2.availableCount).toBe(2);

    const rot = await VocabularyRotation.findOne({ rotationDate: '2026-12-15' });
    expect(rot.allocationStatus).toBe('insufficient');
  });

  test('15. Onboarding/Auth gates and updated frontend static assets remain intact', async () => {
    const unauth = await request(app).get('/api/dashboard/overview');
    expect(unauth.status).toBe(401);

    const unonboarded = await createTestUser({ name: 'Unonboarded', role: 'student', onboardingCompleted: false });
    const blocked = await request(app)
      .get('/api/daily-challenge/today')
      .set('Authorization', `Bearer ${unonboarded.token}`);
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('ONBOARDING_REQUIRED');

    const htmlRes = await request(app).get('/');
    expect(htmlRes.status).toBe(200);
    expect(htmlRes.text).toMatch(/views-dragon-academy\.js\?v=\d+\.\d+/);
    expect(htmlRes.text).toMatch(/dragon-academy\.css\?v=\d+\.\d+/);
    expect(htmlRes.text).toMatch(/api\.js\?v=\d+\.\d+/);
    expect(htmlRes.text).toMatch(/app\.js\?v=\d+\.\d+/);

    const daJs = await request(app).get('/js/views-dragon-academy.js');
    expect(daJs.status).toBe(200);
    expect(daJs.text).toContain('res.assignment');
    expect(daJs.text).toContain('da-dc-learn-next-btn');
  });
});
