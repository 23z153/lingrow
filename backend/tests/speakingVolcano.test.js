'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const Passage = require('../src/models/Passage');
const { createTestUser } = require('./helpers/createUser');
const {
  cleanScrapedExtract,
  trimToShortPassage,
  isDisambiguationOrList,
  getPersonalizedSpeakingVolcanoPassages,
} = require('../src/services/speakingVolcanoScraperService');
const { runDailySpeakingVolcanoTick } = require('../src/services/speakingVolcanoScheduler');
const { cleanWhisperTranscript, transcribePcm16 } = require('../src/services/localSttService');

const app = createApp();

function makeWikiResponse(pages) {
  const pagesObj = {};
  pages.forEach((p, idx) => {
    pagesObj[String(p.pageid || idx + 100)] = {
      pageid: p.pageid || idx + 100,
      title: p.title,
      fullurl: p.url || `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title)}`,
      extract: p.extract,
    };
  });
  return {
    ok: true,
    json: async () => ({ query: { pages: pagesObj } }),
  };
}

describe('Speaking Volcano — Interest-Personalized Copyright-Free Passage Scraper', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    delete process.env.ENABLE_LIVE_SCRAPER_IN_TEST;
  });

  test('cleanScrapedExtract and trimToShortPassage produce clean short read-aloud prose', () => {
    const raw =
      'Solar energy (/ˈsoʊlər/) [1] is radiant light and heat from the Sun [citation needed] that is harnessed using modern technologies. ' +
      'Photovoltaic panels convert sunlight directly into clean electricity for homes, schools, and businesses around the world. ' +
      'Solar power reduces carbon emissions and strengthens energy independence in rural communities. ' +
      'Engineers continue improving battery storage so clean electricity remains available even after sunset.';
    const cleaned = cleanScrapedExtract(raw);
    expect(cleaned).not.toContain('[1]');
    expect(cleaned).not.toContain('[citation needed]');
    expect(cleaned).not.toContain('/ˈsoʊlər/');

    const trimmed = trimToShortPassage(cleaned, 'Beginner');
    expect(trimmed).not.toBeNull();
    expect(trimmed.wordCount).toBeGreaterThanOrEqual(45);
    expect(trimmed.wordCount).toBeLessThanOrEqual(85);
    expect(trimmed.text).toMatch(/[.!?]$/);

    expect(isDisambiguationOrList('List of solar power stations', 'This is a list...')).toBe(true);
    expect(isDisambiguationOrList('Solar energy', 'Solar energy is radiant light.')).toBe(false);
  });

  test('scrapes unique copyright-free passages per user based on survey interests and freeText', async () => {
    process.env.ENABLE_LIVE_SCRAPER_IN_TEST = '1';

    let callCounter = 0;
    global.fetch = jest.fn(async (url) => {
      callCounter += 1;
      const u = String(url);
      const isSimple = u.includes('simple.wikipedia.org');
      const prefix = isSimple ? 'Simple' : 'Wiki';
      const batch = [];
      for (let i = 1; i <= 4; i += 1) {
        const id = callCounter * 100 + i;
        batch.push({
          pageid: id,
          title: `${prefix} Discovery Topic ${id}`,
          url: `https://${isSimple ? 'simple' : 'en'}.wikipedia.org/wiki/Topic_${id}`,
          extract:
            `Modern ${prefix.toLowerCase()} research into topic ${id} helps learners understand how complex natural and engineered systems evolve steadily over time. ` +
            'Researchers test hypotheses using careful observation, repeatable experiments, and shared public data across international collaboration teams. ' +
            'Clear communication allows students, scientists, and engineers to explain complex ideas accurately to diverse everyday audiences. ' +
            'When communities apply open knowledge responsibly, they create practical solutions that improve daily life and long-term global sustainability.',
        });
      }
      return makeWikiResponse(batch);
    });

    const userA = await createTestUser({
      name: 'Student Alpha',
      role: 'student',
      level: 'Intermediate',
      onboardingCompleted: true,
    });
    userA.user.interests = ['ai-data', 'science-space', 'environment'];
    userA.user.interestsFreeText = 'quantum sensors';
    userA.user.interestsOnboardingCompleted = true;
    await userA.user.save();

    const userB = await createTestUser({
      name: 'Student Beta',
      role: 'student',
      level: 'Intermediate',
      onboardingCompleted: true,
    });
    userB.user.interests = ['ai-data', 'science-space', 'environment'];
    userB.user.interestsOnboardingCompleted = true;
    await userB.user.save();

    const resA = await request(app)
      .get('/api/practice/passages')
      .set('Authorization', `Bearer ${userA.token}`);

    expect(resA.status).toBe(200);
    expect(Array.isArray(resA.body)).toBe(true);
    expect(resA.body.length).toBe(5);
    resA.body.forEach((p) => {
      expect(p.source).toBe('scraped');
      expect(p.license).toBe('CC BY-SA 4.0');
      expect(p.sourceUrl).toContain('wikipedia.org');
      expect(['ai-data', 'science-space', 'environment']).toContain(p.interestKeys[0]);
    });

    const resB = await request(app)
      .get('/api/practice/passages')
      .set('Authorization', `Bearer ${userB.token}`);

    expect(resB.status).toBe(200);
    expect(resB.body.length).toBe(5);

    const titlesA = new Set(resA.body.map((p) => p.title));
    const titlesB = new Set(resB.body.map((p) => p.title));
    for (const t of titlesB) {
      expect(titlesA.has(t)).toBe(false);
    }

    // Refresh gives User A brand new unique passages
    const resARefresh = await request(app)
      .get('/api/practice/passages?refresh=1')
      .set('Authorization', `Bearer ${userA.token}`);

    expect(resARefresh.status).toBe(200);
    expect(resARefresh.body.length).toBe(5);
    for (const p of resARefresh.body) {
      expect(titlesA.has(p.title)).toBe(false);
    }

    // Submitting a read-aloud attempt on a personalized passage succeeds
    const targetPassage = resARefresh.body[0];
    const attemptRes = await request(app)
      .post('/api/practice/attempts')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        passageId: targetPassage._id,
        transcript: targetPassage.text,
        seconds: 22,
      });

    expect(attemptRes.status).toBe(201);
    expect(attemptRes.body.attempt).toBeDefined();
    expect(attemptRes.body.attempt.accuracy).toBeGreaterThanOrEqual(80);
  });

  test('Beginner users prioritize Simple English Wikipedia', async () => {
    process.env.ENABLE_LIVE_SCRAPER_IN_TEST = '1';

    const requestedUrls = [];
    global.fetch = jest.fn(async (url) => {
      requestedUrls.push(String(url));
      const id = requestedUrls.length * 10 + 1;
      return makeWikiResponse([
        {
          pageid: id,
          title: `Simple Science ${id}`,
          url: `https://simple.wikipedia.org/wiki/Simple_Science_${id}`,
          extract:
            'Stars are giant balls of hot gas that shine brightly in the night sky for billions of years. ' +
            'Planets move around stars in steady paths called orbits because of gravity. ' +
            'Earth is our home planet and has liquid water, fresh air, and living plants. ' +
            'Astronomers use strong telescopes on mountains and in space to study distant galaxies and learn how the universe grows.',
        },
      ]);
    });

    const beginner = await createTestUser({
      name: 'Beginner Learner',
      role: 'student',
      level: 'Beginner',
      onboardingCompleted: true,
    });
    beginner.user.interests = ['science-space', 'sports', 'travel-food'];
    beginner.user.interestsOnboardingCompleted = true;
    await beginner.user.save();

    const res = await request(app)
      .get('/api/practice/passages')
      .set('Authorization', `Bearer ${beginner.token}`);

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(5);
    expect(requestedUrls.some((u) => u.includes('simple.wikipedia.org'))).toBe(true);
    expect(res.body[0].sourceName).toBe('Simple English Wikipedia');

    const storedCount = await Passage.countDocuments({ targetUser: beginner.user._id });
    expect(storedCount).toBe(5);
  });

  test('automatically scrapes brand-new passages tomorrow via daily rollover and scheduler tick', async () => {
    process.env.ENABLE_LIVE_SCRAPER_IN_TEST = '1';

    let batchCounter = 0;
    global.fetch = jest.fn(async () => {
      batchCounter += 1;
      const pages = [];
      for (let i = 1; i <= 5; i += 1) {
        const id = batchCounter * 1000 + i;
        pages.push({
          pageid: id,
          title: `Daily Topic ${id}`,
          url: `https://en.wikipedia.org/wiki/Daily_Topic_${id}`,
          extract:
            `Daily topic ${id} explores how deliberate language practice and scientific curiosity strengthen communication across modern international workplaces. ` +
            'Reading short engaging passages aloud each morning helps learners refine rhythm, clarity, stress patterns, and pronunciation accuracy. ' +
            'Consistent daily speaking habits build lasting vocal confidence when presenting complex ideas to peers, mentors, and technical teams. ' +
            'When speakers practice fresh material every single day, they expand vocabulary naturally while keeping spoken fluency sharp.',
        });
      }
      return makeWikiResponse(pages);
    });

    const student = await createTestUser({
      name: 'Daily Learner',
      role: 'student',
      level: 'Intermediate',
      onboardingCompleted: true,
    });
    student.user.interests = ['technology-software', 'science-space', 'education-careers'];
    student.user.timezone = 'Asia/Kolkata';
    await student.user.save();

    const day1 = new Date('2026-12-17T10:00:00+05:30');
    const day2 = new Date('2026-12-18T00:05:00+05:30');

    // Day 1: scheduler tick scrapes 5 passages for 2026-12-17
    const tickDay1 = await runDailySpeakingVolcanoTick(day1, { forceScrape: true });
    expect(tickDay1.studentsScraped).toBe(1);
    expect(tickDay1.passagesCreated).toBe(5);

    // Calling tick again on Day 1 is idempotent (already has 5 for 2026-12-17)
    const tickDay1Repeat = await runDailySpeakingVolcanoTick(day1, { forceScrape: true });
    expect(tickDay1Repeat.studentsScraped).toBe(0);
    expect(tickDay1Repeat.passagesCreated).toBe(0);

    const day1Result = await getPersonalizedSpeakingVolcanoPassages({
      user: student.user,
      targetLevel: 'Intermediate',
      now: day1,
      forceScrape: true,
    });
    expect(day1Result.batchDate).toBe('2026-12-17');
    expect(day1Result.passages.length).toBe(5);
    const day1Titles = new Set(day1Result.passages.map((p) => p.title));

    // Day 2 (Tomorrow): scheduler tick automatically detects new date 2026-12-18 and scrapes 5 brand-new passages
    const tickDay2 = await runDailySpeakingVolcanoTick(day2, { forceScrape: true });
    expect(tickDay2.studentsScraped).toBe(1);
    expect(tickDay2.passagesCreated).toBe(5);

    const day2Result = await getPersonalizedSpeakingVolcanoPassages({
      user: student.user,
      targetLevel: 'Intermediate',
      now: day2,
      forceScrape: true,
    });
    expect(day2Result.batchDate).toBe('2026-12-18');
    expect(day2Result.passages.length).toBe(5);
    for (const p of day2Result.passages) {
      expect(day1Titles.has(p.title)).toBe(false);
    }
  });

  test('local STT service cleans silence tags and handles /api/practice/transcribe safely', async () => {
    expect(cleanWhisperTranscript('Hello [BLANK_AUDIO] world (silence)')).toBe('Hello world');
    const emptyRes = await transcribePcm16(Buffer.alloc(16000));
    expect(emptyRes).toEqual({
      text: '',
      engine: 'whisper-local',
      model: 'Xenova/whisper-base.en',
      speechMetrics: null,
    });

    const student = await createTestUser({
      name: 'STT Tester',
      role: 'student',
      level: 'Beginner',
      onboardingCompleted: true,
    });

    const unauth = await request(app)
      .post('/api/practice/transcribe')
      .set('Content-Type', 'application/octet-stream')
      .send(Buffer.alloc(3200));
    expect(unauth.status).toBe(401);

    const res = await request(app)
      .post('/api/practice/transcribe')
      .set('Authorization', `Bearer ${student.token}`)
      .set('Content-Type', 'application/octet-stream')
      .send(Buffer.alloc(8000));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      text: '',
      engine: 'whisper-local',
      model: 'Xenova/whisper-base.en',
      speechMetrics: null,
    });
  });
});
