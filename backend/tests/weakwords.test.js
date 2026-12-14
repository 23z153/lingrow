const request = require('supertest');
const createApp = require('../src/app');
const User = require('../src/models/User');
const WeakWord = require('../src/models/WeakWord');
const { createTestUser } = require('./helpers/createUser');

const app = createApp();

describe('Weak Words Lab API Routes', () => {
  let studentToken;
  let studentUser;
  let teacherToken;
  let otherStudentToken;

  beforeEach(async () => {
    // 1. Create a student
    const student = await createTestUser({
      name: 'WeakWord Student',
      role: 'student',
      level: 'Beginner',
      onboardingCompleted: true,
    });
    studentToken = student.token;
    studentUser = student.user;

    // 2. Create another student for access control testing
    const otherStudent = await createTestUser({
      name: 'Other Student',
      role: 'student',
      level: 'Beginner',
      onboardingCompleted: true,
    });
    otherStudentToken = otherStudent.token;

    // 3. Create a teacher
    const teacher = await createTestUser({
      name: 'Teacher Smith',
      role: 'teacher',
      assignedClasses: ['A'],
      onboardingCompleted: true,
    });
    teacherToken = teacher.token;
  });

  test('POST /api/weakwords/bulk validates, sanitizes, and upserts words', async () => {
    const res = await request(app)
      .post('/api/weakwords/bulk')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        words: ['Algorithm', 'asynchronous!', 'Scalable', 'a'], // 'a' is too short
        source: 'read-aloud',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.count).toBe(3);

    const wordsInDb = await WeakWord.find({ userId: studentUser._id });
    expect(wordsInDb.length).toBe(3);

    const algo = wordsInDb.find((w) => w.word === 'algorithm');
    expect(algo).toBeDefined();
    expect(algo.missCount).toBe(1);
    expect(algo.stage).toBe('new');
    expect(algo.source).toBe('read-aloud');
    expect(algo.phonetic).toBeDefined();

    // Re-posting same word increments missCount and resets stage to learning
    const res2 = await request(app)
      .post('/api/weakwords/bulk')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        words: ['algorithm'],
        source: 'read-aloud',
      });

    expect(res2.status).toBe(201);
    const updatedAlgo = await WeakWord.findById(algo._id);
    expect(updatedAlgo.missCount).toBe(2);
    expect(updatedAlgo.stage).toBe('learning');
    expect(updatedAlgo.correctStreak).toBe(0);
  });

  test('GET /api/weakwords/due returns due non-mastered words up to limit', async () => {
    const now = Date.now();
    await WeakWord.create([
      {
        userId: studentUser._id,
        word: 'due1',
        nextReviewAt: new Date(now - 10000),
        stage: 'new',
      },
      {
        userId: studentUser._id,
        word: 'due2',
        nextReviewAt: new Date(now - 5000),
        stage: 'learning',
      },
      {
        userId: studentUser._id,
        word: 'futureword',
        nextReviewAt: new Date(now + 100000),
        stage: 'learning',
      },
      {
        userId: studentUser._id,
        word: 'masteredword',
        nextReviewAt: new Date(now - 10000),
        stage: 'mastered',
      },
    ]);

    const res = await request(app)
      .get('/api/weakwords/due?limit=5')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(2);
    const words = res.body.map((w) => w.word);
    expect(words).toContain('due1');
    expect(words).toContain('due2');
    expect(words).not.toContain('futureword');
    expect(words).not.toContain('masteredword');
  });

  test('GET /api/weakwords returns all words and accurate stage counts', async () => {
    const now = Date.now();
    await WeakWord.create([
      { userId: studentUser._id, word: 'word1', stage: 'new', nextReviewAt: new Date(now - 1000) },
      { userId: studentUser._id, word: 'word2', stage: 'learning', nextReviewAt: new Date(now + 50000) },
      { userId: studentUser._id, word: 'word3', stage: 'almost', nextReviewAt: new Date(now - 1000) },
      { userId: studentUser._id, word: 'word4', stage: 'mastered', nextReviewAt: new Date(now + 100000) },
    ]);

    const res = await request(app)
      .get('/api/weakwords')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.words.length).toBe(4);
    expect(res.body.counts.new).toBe(1);
    expect(res.body.counts.learning).toBe(1);
    expect(res.body.counts.almost).toBe(1);
    expect(res.body.counts.mastered).toBe(1);
    expect(res.body.counts.due).toBe(2); // word1 & word3
    expect(res.body.counts.total).toBe(4);
  });

  test('POST /api/weakwords/:id/result implements spaced repetition, XP, and Word Smith badge', async () => {
    const wordDoc = await WeakWord.create({
      userId: studentUser._id,
      word: 'persist',
      stage: 'learning',
      correctStreak: 1,
      nextReviewAt: new Date(),
    });

    // 1. Wrong answer resets streak to 0, stage to learning, next review +1 day, 0 XP
    const wrongRes = await request(app)
      .post(`/api/weakwords/${wordDoc._id}/result`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ correct: false });

    expect(wrongRes.status).toBe(200);
    expect(wrongRes.body.word.correctStreak).toBe(0);
    expect(wrongRes.body.word.stage).toBe('learning');
    expect(wrongRes.body.xpAwarded).toBe(0);

    // 2. Correct review streak 1 (+5 XP, stage 'learning')
    const correct1 = await request(app)
      .post(`/api/weakwords/${wordDoc._id}/result`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ correct: true });

    expect(correct1.status).toBe(200);
    expect(correct1.body.word.correctStreak).toBe(1);
    expect(correct1.body.word.stage).toBe('learning');
    expect(correct1.body.xpAwarded).toBe(5);

    // 3. Correct review streak 2 (+5 XP, stage 'almost')
    const correct2 = await request(app)
      .post(`/api/weakwords/${wordDoc._id}/result`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ correct: true });

    expect(correct2.status).toBe(200);
    expect(correct2.body.word.correctStreak).toBe(2);
    expect(correct2.body.word.stage).toBe('almost');
    expect(correct2.body.xpAwarded).toBe(5);

    // 4. Correct review streak 3 -> Mastered (+15 XP = 5 base + 10 mastery bonus)
    const correct3 = await request(app)
      .post(`/api/weakwords/${wordDoc._id}/result`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ correct: true });

    expect(correct3.status).toBe(200);
    expect(correct3.body.word.correctStreak).toBe(3);
    expect(correct3.body.word.stage).toBe('mastered');
    expect(correct3.body.xpAwarded).toBe(15);
    expect(correct3.body.becameMastered).toBe(true);

    // 5. Test Word Smith badge unlock on 10 mastered words
    const batchMastered = [];
    for (let i = 0; i < 9; i++) {
      batchMastered.push({
        userId: studentUser._id,
        word: `mastered_${i}`,
        stage: 'mastered',
        correctStreak: 3,
      });
    }
    await WeakWord.create(batchMastered);

    // Now persist another word and master it to trigger 10th mastered badge
    const tenthWord = await WeakWord.create({
      userId: studentUser._id,
      word: 'triumphant',
      stage: 'almost',
      correctStreak: 2,
    });

    const badgeRes = await request(app)
      .post(`/api/weakwords/${tenthWord._id}/result`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ correct: true });

    expect(badgeRes.status).toBe(200);
    expect(badgeRes.body.becameMastered).toBe(true);
    expect(badgeRes.body.badgeUnlocked).toBeDefined();
    expect(badgeRes.body.badgeUnlocked.name).toBe('Word Smith');
  });

  test('Access control: student cannot review or delete another student word', async () => {
    const wordDoc = await WeakWord.create({
      userId: studentUser._id,
      word: 'privateword',
    });

    const reviewRes = await request(app)
      .post(`/api/weakwords/${wordDoc._id}/result`)
      .set('Authorization', `Bearer ${otherStudentToken}`)
      .send({ correct: true });

    expect(reviewRes.status).toBe(403);

    const delRes = await request(app)
      .delete(`/api/weakwords/${wordDoc._id}`)
      .set('Authorization', `Bearer ${otherStudentToken}`);

    expect(delRes.status).toBe(404);
  });

  test('DELETE /api/weakwords/:id removes a weak word successfully', async () => {
    const wordDoc = await WeakWord.create({
      userId: studentUser._id,
      word: 'deleteme',
    });

    const res = await request(app)
      .delete(`/api/weakwords/${wordDoc._id}`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const found = await WeakWord.findById(wordDoc._id);
    expect(found).toBeNull();
  });

  test('GET /api/weakwords/class-summary aggregates top missed words for teachers, rejects students', async () => {
    // 1. Student access should be rejected with 403
    const studentCheck = await request(app)
      .get('/api/weakwords/class-summary')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(studentCheck.status).toBe(403);

    // 2. Populate some missed words across studentUser
    await WeakWord.create([
      { userId: studentUser._id, word: 'pronunciation', missCount: 7, stage: 'learning' },
      { userId: studentUser._id, word: 'hierarchy', missCount: 5, stage: 'new' },
    ]);

    // 3. Teacher access should succeed
    const teacherCheck = await request(app)
      .get('/api/weakwords/class-summary')
      .set('Authorization', `Bearer ${teacherToken}`);

    expect(teacherCheck.status).toBe(200);
    expect(teacherCheck.body.topMissed).toBeDefined();
    expect(Array.isArray(teacherCheck.body.topMissed)).toBe(true);

    const pronun = teacherCheck.body.topMissed.find((w) => w.word === 'pronunciation');
    expect(pronun).toBeDefined();
    expect(pronun.totalMisses).toBeGreaterThanOrEqual(7);
  });

  test('GET /api/weakwords/daily returns 5 daily words with meanings, EXP, and words learnt progress', async () => {
    const res = await request(app)
      .get('/api/weakwords/daily')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.words)).toBe(true);
    expect(res.body.words.length).toBe(5);
    expect(res.body.dailyGoal).toBe(5);
    expect(res.body.wordsLearntToday).toBe(0);
    expect(res.body.totalWordsLearnt).toBe(0);
    expect(typeof res.body.xp).toBe('number');
    expect(res.body.xpProgress).toBeDefined();

    for (const w of res.body.words) {
      expect(w.word).toEqual(expect.any(String));
      expect(w.syllabification).toEqual(expect.any(String));
      expect(w.syllabification.length).toBeGreaterThan(2);
      expect(w.meaning).toEqual(expect.any(String));
      expect(w.meaning.length).toBeGreaterThan(5);
      expect(w.phonetic).toEqual(expect.any(String));
      expect(w.completed).toBe(false);
    }
  });

  test('POST /api/weakwords/daily/complete updates EXP, words learnt, prevents duplicate farming, and awards daily 5 bonus', async () => {
    const dailyRes = await request(app)
      .get('/api/weakwords/daily')
      .set('Authorization', `Bearer ${studentToken}`);

    const dailyWords = dailyRes.body.words;
    expect(dailyWords.length).toBe(5);

    // 1. Complete first word -> +10 XP, wordsLearntToday = 1
    const c1 = await request(app)
      .post('/api/weakwords/daily/complete')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ word: dailyWords[0].word });

    expect(c1.status).toBe(200);
    expect(c1.body.newlyCompleted).toBe(true);
    expect(c1.body.xpAwarded).toBe(10);
    expect(c1.body.wordsLearntToday).toBe(1);
    expect(c1.body.totalWordsLearnt).toBe(1);

    // 2. Re-completing same word on same day -> 0 extra XP
    const c1Dup = await request(app)
      .post('/api/weakwords/daily/complete')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ word: dailyWords[0].word });

    expect(c1Dup.status).toBe(200);
    expect(c1Dup.body.newlyCompleted).toBe(false);
    expect(c1Dup.body.xpAwarded).toBe(0);
    expect(c1Dup.body.wordsLearntToday).toBe(1);

    // 3. Complete remaining 4 words; 5th word awards +10 base + 20 goal bonus = 30 XP
    for (let i = 1; i <= 3; i++) {
      const ci = await request(app)
        .post('/api/weakwords/daily/complete')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ word: dailyWords[i].word });
      expect(ci.status).toBe(200);
      expect(ci.body.xpAwarded).toBe(10);
      expect(ci.body.bonusAwarded).toBe(0);
    }

    const c5 = await request(app)
      .post('/api/weakwords/daily/complete')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ word: dailyWords[4].word });

    expect(c5.status).toBe(200);
    expect(c5.body.newlyCompleted).toBe(true);
    expect(c5.body.xpAwarded).toBe(30);
    expect(c5.body.bonusAwarded).toBe(20);
    expect(c5.body.wordsLearntToday).toBe(5);
    expect(c5.body.totalWordsLearnt).toBe(5);
    expect(c5.body.xpEarnedToday).toBe(70);
  });

  test('Live web scraping parser extracts 5 enriched words from internet feeds when enabled', async () => {
    const { scrapeDailyFiveWords } = require('../src/services/weakWordService');
    const origAllow = process.env.ALLOW_LIVE_SCRAPE_IN_TEST;
    const origFetch = global.fetch;

    process.env.ALLOW_LIVE_SCRAPE_IN_TEST = '1';
    global.fetch = jest.fn(async (url) => {
      if (url.includes('merriam-webster.com')) {
        return {
          ok: true,
          text: async () => `
            <rss><channel>
              <item><title>orotund</title><merriam:shortdef>full and clear in sound</merriam:shortdef><itunes:summary>adjective // an orotund voice</itunes:summary></item>
              <item><title>debonair</title><merriam:shortdef>fashionable and confident</merriam:shortdef><itunes:summary>adjective // a debonair host</itunes:summary></item>
            </channel></rss>
          `,
        };
      }
      if (url.includes('api.datamuse.com')) {
        return {
          ok: true,
          json: async () => [
            { word: 'sagacious', defs: ['adj\thaving keen mental discernment and wisdom'] },
            { word: 'artifice', defs: ['n\tclever or cunning devices used to trick'] },
            { word: 'cognition', defs: ['n\tthe mental action of acquiring knowledge'] },
          ],
        };
      }
      if (url.includes('api.dictionaryapi.dev')) {
        const w = decodeURIComponent(url.split('/').pop());
        return {
          ok: true,
          json: async () => [{
            word: w,
            phonetic: `/mock-${w}/`,
            phonetics: [{ text: `/mock-${w}/`, audio: `https://example.com/${w}.mp3` }],
            meanings: [{
              partOfSpeech: 'noun',
              definitions: [{
                definition: `Verified dictionary meaning for ${w}.`,
                example: `Example sentence containing ${w}.`,
              }],
            }],
          }],
        };
      }
      return { ok: false };
    });

    try {
      const scraped = await scrapeDailyFiveWords('2099-12-31');
      expect(scraped.sourceType).toBe('scraped');
      expect(scraped.words.length).toBe(5);
      expect(scraped.words[0].phonetic).toContain('/mock-');
      expect(scraped.words[0].audioUrl).toContain('.mp3');
      expect(scraped.words[0].meaning.length).toBeGreaterThan(5);
      expect(scraped.words[2].meaning).toEqual(expect.any(String));
    } finally {
      global.fetch = origFetch;
      if (origAllow === undefined) delete process.env.ALLOW_LIVE_SCRAPE_IN_TEST;
      else process.env.ALLOW_LIVE_SCRAPE_IN_TEST = origAllow;
    }
  });

  test('Post-5 daily assessment enforces completion, hides answers upfront, grades accurately, and prevents duplicate XP', async () => {
    const WeakWordDailyProgress = require('../src/models/WeakWordDailyProgress');

    // 1. Load today's 5 words
    const dailyRes = await request(app)
      .get('/api/weakwords/daily')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(dailyRes.status).toBe(200);
    expect(dailyRes.body.words).toHaveLength(5);
    expect(dailyRes.body.assessmentUnlocked).toBe(false);
    expect(dailyRes.body.assessmentCompleted).toBe(false);
    expect(dailyRes.body.assessmentQuestions).toHaveLength(5);
    dailyRes.body.assessmentQuestions.forEach((q) => {
      expect(q.options).toHaveLength(4);
      expect(q.correctIndex).toBeUndefined();
      expect(q.explanation).toBeUndefined();
    });

    // 2. Submitting assessment before finishing all 5 words returns 400
    const premature = await request(app)
      .post('/api/weakwords/daily/assessment')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ answers: [0, 0, 0, 0, 0] });
    expect(premature.status).toBe(400);

    // 3. Complete all 5 words
    let lastCompleteRes;
    for (const w of dailyRes.body.words) {
      lastCompleteRes = await request(app)
        .post('/api/weakwords/daily/complete')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ word: w.word });
      expect(lastCompleteRes.status).toBe(200);
    }
    expect(lastCompleteRes.body.assessmentUnlocked).toBe(true);
    expect(lastCompleteRes.body.assessmentCompleted).toBe(false);

    // 4. Fetch stored correct answers to verify 100% score grading & concurrency idempotency
    const progDoc = await WeakWordDailyProgress.findOne({
      userId: studentUser._id,
      dateStr: dailyRes.body.dateStr,
    }).lean();
    expect(progDoc).toBeTruthy();
    const correctAnswers = progDoc.assessmentQuestions.map((q) => q.correctIndex);

    const [sub1, sub2] = await Promise.all([
      request(app)
        .post('/api/weakwords/daily/assessment')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ answers: correctAnswers }),
      request(app)
        .post('/api/weakwords/daily/assessment')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ answers: correctAnswers }),
    ]);

    const statuses = [sub1.status, sub2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const winner = sub1.status === 200 ? sub1 : sub2;
    expect(winner.body.assessmentCompleted).toBe(true);
    expect(winner.body.assessmentResult.score).toBe(100);
    expect(winner.body.assessmentResult.correctCount).toBe(5);
    expect(winner.body.xpAwarded).toBe(50);
    expect(winner.body.xpEarnedToday).toBe(120); // 70 from 5 words + bonus, +50 from assessment
    expect(winner.body.assessmentQuestions[0].correctIndex).toBe(correctAnswers[0]);
    expect(winner.body.assessmentQuestions[0].explanation).toBeTruthy();

    // 5. Re-fetching GET /api/weakwords/daily preserves completed assessment state
    const afterRes = await request(app)
      .get('/api/weakwords/daily')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(afterRes.status).toBe(200);
    expect(afterRes.body.assessmentCompleted).toBe(true);
    expect(afterRes.body.assessmentResult.score).toBe(100);
  });

  test('Scraper decodes HTML entities, normalizes protocol-relative audio URLs, and handles missing dictionary examples', async () => {
    const { scrapeDailyFiveWords } = require('../src/services/weakWordService');
    const { fetchFromFreeDictionaryApi } = require('../src/services/wordScraperService');
    const origAllow = process.env.ALLOW_LIVE_SCRAPE_IN_TEST;
    const origFetch = global.fetch;

    process.env.ALLOW_LIVE_SCRAPE_IN_TEST = '1';
    global.fetch = jest.fn(async (url) => {
      if (url.includes('merriam-webster.com')) {
        return {
          ok: true,
          text: async () => `
            <rss><channel>
              <item>
                <title>eloquent</title>
                <merriam:shortdef>marked by &ldquo;fluent&rdquo; &amp; <em>clear</em> expression</merriam:shortdef>
                <itunes:summary>adjective // an eloquent&rsquo;s tone</itunes:summary>
              </item>
            </channel></rss>
          `,
        };
      }
      if (url.includes('api.datamuse.com')) {
        return {
          ok: true,
          json: async () => [
            { word: 'sagacious', defs: ['adj\thaving keen &amp; wise judgment'] },
            { word: 'artifice', defs: ['n\tclever or cunning devices'] },
            { word: 'cognition', defs: ['n\tthe mental action of acquiring knowledge'] },
            { word: 'veracity', defs: ['n\tconformity to facts and accuracy'] },
          ],
        };
      }
      if (url.includes('api.dictionaryapi.dev')) {
        const w = decodeURIComponent(url.split('/').pop());
        return {
          ok: true,
          json: async () => [{
            word: w,
            phonetic: `/ipa-${w}/`,
            phonetics: [{ text: `/ipa-${w}/`, audio: `//ssl.example.com/${w}.mp3` }],
            meanings: [{
              partOfSpeech: 'adjective',
              definitions: [{ definition: `Dictionary definition of ${w}.` }], // No example!
            }],
          }],
        };
      }
      return { ok: false };
    });

    try {
      const scraped = await scrapeDailyFiveWords('2099-11-15');
      expect(scraped.sourceType).toBe('scraped');
      expect(scraped.words).toHaveLength(5);
      expect(scraped.words[0].meaning).not.toContain('&ldquo;');
      expect(scraped.words[0].meaning).not.toContain('<em>');
      expect(scraped.words[0].audioUrl).toBe('https://ssl.example.com/eloquent.mp3');

      const vocabEntry = await fetchFromFreeDictionaryApi('eloquent');
      expect(vocabEntry).not.toBeNull();
      expect(vocabEntry.normalizedWord).toBe('eloquent');
      expect(vocabEntry.pronunciation).toBe('https://ssl.example.com/eloquent.mp3');
      expect(vocabEntry.exampleSentence.length).toBeGreaterThan(10);
    } finally {
      global.fetch = origFetch;
      if (origAllow === undefined) delete process.env.ALLOW_LIVE_SCRAPE_IN_TEST;
      else process.env.ALLOW_LIVE_SCRAPE_IN_TEST = origAllow;
    }
  });
});
