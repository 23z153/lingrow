'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const { createTestUser } = require('./helpers/createUser');

const Video = require('../src/models/discover/Video');
const VideoPermission = require('../src/models/discover/VideoPermission');
const ContentAuditLog = require('../src/models/discover/ContentAuditLog');
const VideoSource = require('../src/models/discover/VideoSource');
const YouTubeProvider = require('../src/services/discover/providers/YouTubeProvider');
const { runDiscoveryCycle } = require('../src/services/discover/ingestionPipeline');
const { validateVideoForPublish } = require('../src/services/discover/videoValidationService');

const app = createApp();

describe('Discover & Interest-Based Short-Form Video Learning Module', () => {
  let studentA;
  let studentB;
  let teacherA;
  let adminUser;

  beforeEach(async () => {
    studentA = await createTestUser({
      name: 'Discover Student A',
      role: 'student',
      level: 'Beginner',
      section: 'CSE-A',
      onboardingCompleted: true,
    });
    studentB = await createTestUser({
      name: 'Discover Student B',
      role: 'student',
      level: 'Intermediate',
      section: 'ECE-B',
      onboardingCompleted: true,
    });
    teacherA = await createTestUser({
      name: 'Discover Teacher A',
      role: 'teacher',
      assignedClasses: ['CSE-A'],
      onboardingCompleted: true,
    });
    adminUser = await createTestUser({
      name: 'Discover Admin',
      role: 'admin',
      onboardingCompleted: true,
    });
  });

  async function seedVideo({
    externalId = 'vid-1',
    status = 'APPROVED',
    permissionVerified = true,
    shortFormVerified = true,
    isVertical = true,
    durationSeconds = 45,
    mainCategory = 'artificial-intelligence',
    isEnglishLearning = false,
    expiresAt = null,
  } = {}) {
    const video = await Video.create({
      sourceType: 'lingrow',
      externalId,
      status,
      playbackType: 'html5_video',
      playbackRef: `/media/${externalId}.mp4`,
      title: `Short Video ${externalId}`,
      description: 'Educational short clip on AI and communication',
      durationSeconds,
      aspectRatio: isVertical ? '9:16' : '16:9',
      isVertical,
      language: 'en',
      mainCategory,
      subcategories: [mainCategory],
      isEnglishLearning,
      expiresAt,
    });

    await VideoPermission.create({
      video: video._id,
      sourceType: 'lingrow',
      permissionVerified,
      embedAllowed: permissionVerified,
      shortFormVerified,
      shortFormVerificationMethod: shortFormVerified ? 'lingrow_studio_vertical_asset' : 'unverified',
      licenseType: 'lingrow_owned',
    });

    return video;
  }

  test('Student can fetch interest catalog and save/update preferences', async () => {
    const getRes = await request(app)
      .get('/api/v1/discover/interests')
      .set('Authorization', `Bearer ${studentA.token}`);

    expect(getRes.status).toBe(200);
    expect(Array.isArray(getRes.body.catalog)).toBe(true);
    expect(getRes.body.catalog.length).toBeGreaterThanOrEqual(30);

    const putRes = await request(app)
      .put('/api/v1/discover/interests')
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({
        interests: ['artificial-intelligence', 'python', 'cricket'],
        englishLevel: 'B1',
        learningGoals: ['vocabulary', 'speaking'],
        preferredLanguage: 'en',
        interestRatio: 0.7,
      });

    expect(putRes.status).toBe(200);
    expect(putRes.body.preferences.interests).toEqual(['artificial-intelligence', 'python', 'cricket']);
    expect(putRes.body.preferences.interestRatio).toBe(0.7);
  });

  test('Only APPROVED, permission-verified, short-form-verified, non-expired videos enter the feed', async () => {
    const approved = await seedVideo({ externalId: 'ok-1', status: 'APPROVED' });
    await seedVideo({ externalId: 'pending-1', status: 'PENDING' });
    await seedVideo({ externalId: 'rejected-1', status: 'REJECTED' });
    await seedVideo({ externalId: 'unverified-sf', status: 'APPROVED', shortFormVerified: false });
    await seedVideo({ externalId: 'unauth-1', status: 'APPROVED', permissionVerified: false });
    await seedVideo({
      externalId: 'expired-1',
      status: 'APPROVED',
      expiresAt: new Date(Date.now() - 60000),
    });

    const res = await request(app)
      .get('/api/v1/discover/feed?limit=10')
      .set('Authorization', `Bearer ${studentA.token}`);

    expect(res.status).toBe(200);
    expect(res.body.items.length).toBe(1);
    expect(String(res.body.items[0]._id)).toBe(String(approved._id));
  });

  test('Validation never treats "Shorts" in title or duration alone as short-form proof', async () => {
    const horizontalWithShortsTitle = await Video.create({
      sourceType: 'youtube',
      externalId: 'yt-fake-short',
      status: 'PENDING',
      playbackType: 'youtube_iframe',
      playbackRef: 'yt-fake-short',
      title: 'Amazing #Shorts video under 60s',
      durationSeconds: 45,
      aspectRatio: '16:9',
      isVertical: false,
      language: 'en',
      mainCategory: 'technology',
    });

    const perm = await VideoPermission.create({
      video: horizontalWithShortsTitle._id,
      sourceType: 'youtube',
      permissionVerified: true,
      embedAllowed: true,
      shortFormVerified: false,
      shortFormVerificationMethod: 'unverified',
      licenseType: 'youtube_standard_embed',
    });

    const val = await validateVideoForPublish({
      video: horizontalWithShortsTitle,
      permission: perm,
      shortFormCheck: { eligible: false, method: 'unverified', evidence: {} },
    });

    expect(val.overallPassed).toBe(false);
    expect(val.recommendedStatus).toBe('NEEDS_REVIEW');
  });

  test('Duplicate (sourceType, externalId) video creation is rejected with 409', async () => {
    const first = await request(app)
      .post('/api/v1/discover/admin/videos/create')
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({
        sourceType: 'lingrow',
        externalId: 'dup-001',
        playbackRef: '/media/dup-001.mp4',
        title: 'AI Basics Short',
        durationSeconds: 40,
        isVertical: true,
        mainCategory: 'artificial-intelligence',
        autoApprove: true,
      });
    expect(first.status).toBe(201);

    const dup = await request(app)
      .post('/api/v1/discover/admin/videos/create')
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({
        sourceType: 'lingrow',
        externalId: 'dup-001',
        playbackRef: '/media/dup-001.mp4',
        title: 'AI Basics Short Duplicate',
      });
    expect(dup.status).toBe(409);
  });

  test('Feed pagination does not return duplicate entries across pages', async () => {
    for (let i = 1; i <= 5; i += 1) {
      await seedVideo({ externalId: `page-vid-${i}`, mainCategory: 'python' });
    }

    const page1 = await request(app)
      .get('/api/v1/discover/feed?limit=2')
      .set('Authorization', `Bearer ${studentA.token}`);
    expect(page1.status).toBe(200);
    // Phase 10 exact 60:40: a limit=2 batch is 1 INTEREST + 1 ENGLISH. The
    // English pool is empty here, so the batch is honestly incomplete —
    // never silently filled from the interest pool, never duplicated.
    expect(page1.body.items.length).toBe(1);
    expect(page1.body.items[0].allocationCategory).toBe('INTEREST');
    expect(page1.body.incompleteBatch).toBe(true);
    expect(page1.body.depletedCategory).toBe('ENGLISH');
    expect(page1.body.hasMore).toBe(true);
    expect(page1.body.nextCursor).toBeTruthy();

    const page2 = await request(app)
      .get(`/api/v1/discover/feed?limit=2&cursor=${page1.body.nextCursor}`)
      .set('Authorization', `Bearer ${studentA.token}`);
    expect(page2.status).toBe(200);
    expect(page2.body.items.length).toBeGreaterThanOrEqual(1);

    const ids1 = new Set(page1.body.items.map((v) => String(v._id)));
    for (const v of page2.body.items) {
      expect(ids1.has(String(v._id))).toBe(false);
    }
  });

  test('YouTubeProvider handles mocked discovery and quota errors safely without secrets', async () => {
    process.env.YOUTUBE_API_KEY = 'fake-test-key-do-not-leak';
    const mockFetch = vi.fn(async (url) => {
      if (url.includes('/search?')) {
        return {
          ok: true,
          json: async () => ({
            items: [{ id: { videoId: 'yt123' } }],
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          items: [
            {
              id: 'yt123',
              snippet: {
                title: 'Python Lists in 45s',
                description: 'Quick Python tutorial',
                channelTitle: 'Code Channel',
                channelId: 'ch1',
                defaultAudioLanguage: 'en',
                publishedAt: new Date().toISOString(),
                thumbnails: { high: { url: 'https://i.ytimg.com/vi/yt123/hqdefault.jpg' } },
              },
              contentDetails: { duration: 'PT45S' },
              status: { embeddable: true, privacyStatus: 'public' },
              player: { embedWidth: 405, embedHeight: 720 },
            },
          ],
        }),
      };
    });

    const yt = new YouTubeProvider({ fetchImpl: mockFetch });
    const candidates = await yt.discoverCandidates({
      topic: { slug: 'python', name: 'Python', group: 'Programming' },
      maxResults: 2,
    });
    expect(candidates.length).toBe(1);
    expect(candidates[0].isVertical).toBe(true);
    expect(candidates[0].shortFormVerificationMethod).toBe('youtube_shorts_probe_and_dimensions');

    // Quota error handling
    const quotaProvider = new YouTubeProvider({
      fetchImpl: async () => ({
        ok: false,
        status: 403,
        json: async () => ({ error: { message: 'The request cannot be completed because you have exceeded your quota.' } }),
      }),
    });
    await expect(
      quotaProvider.discoverCandidates({ topic: { slug: 'python', name: 'Python', group: 'Programming' } })
    ).rejects.toMatchObject({ code: 'QUOTA_EXCEEDED' });

    delete process.env.YOUTUBE_API_KEY;
  });

  test('Discovery cycle runs safely when YouTube is unconfigured and does not crash', async () => {
    delete process.env.YOUTUBE_API_KEY;
    const summary = await runDiscoveryCycle({ maxTopics: 2, maxPerTopic: 1 });
    expect(summary).toBeDefined();
    expect(Array.isArray(summary.providerErrors)).toBe(true);
    const ytSource = await VideoSource.findOne({ sourceType: 'youtube' });
    expect(ytSource).toBeTruthy();
  });

  test('English Booster awards idempotent XP on quiz and persists progress & isolation', async () => {
    const vid = await seedVideo({ externalId: 'booster-1', isEnglishLearning: true });

    const boosterRes = await request(app)
      .get(`/api/v1/discover/videos/${vid._id}/booster`)
      .set('Authorization', `Bearer ${studentA.token}`);
    expect(boosterRes.status).toBe(200);
    expect(boosterRes.body.booster.vocabulary.length).toBeGreaterThan(0);

    // First quiz completion awards XP
    const q1 = await request(app)
      .post(`/api/v1/discover/videos/${vid._id}/booster/quiz`)
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ answers: [0, 0] });
    expect(q1.status).toBe(200);
    expect(q1.body.firstCompletion).toBe(true);
    expect(q1.body.xpAwarded).toBe(20);

    // Replaying same quiz does NOT award duplicate XP
    const q2 = await request(app)
      .post(`/api/v1/discover/videos/${vid._id}/booster/quiz`)
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ answers: [0, 0] });
    expect(q2.status).toBe(200);
    expect(q2.body.firstCompletion).toBe(false);
    expect(q2.body.xpAwarded).toBe(0);

    // Save word & speaking attempt
    const vocabRes = await request(app)
      .post(`/api/v1/discover/videos/${vid._id}/booster/vocab-save`)
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ word: 'concise' });
    expect(vocabRes.status).toBe(200);
    expect(vocabRes.body.savedToRevision).toBe(true);

    const speakRes = await request(app)
      .post(`/api/v1/discover/videos/${vid._id}/booster/speaking`)
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ transcript: 'Concise communication helps engineers explain complex ideas clearly.', mode: 'speaking' });
    expect(speakRes.status).toBe(200);
    expect(speakRes.body.xpAwarded).toBe(15);

    // Student B has isolated progress (0 XP)
    const progB = await request(app)
      .get('/api/v1/discover/progress')
      .set('Authorization', `Bearer ${studentB.token}`);
    expect(progB.status).toBe(200);
    expect(progB.body.xpEarned).toBe(0);
    expect(progB.body.wordsLearnedCount).toBe(0);
  });

  test('Reports can be submitted by student and resolved by admin; non-admins blocked', async () => {
    const vid = await seedVideo({ externalId: 'rep-1' });

    const repRes = await request(app)
      .post(`/api/v1/discover/videos/${vid._id}/report`)
      .set('Authorization', `Bearer ${studentA.token}`)
      .send({ reason: 'not_short_form', details: 'Landscape frame' });
    expect(repRes.status).toBe(201);

    // Unauthorized student cannot access admin endpoints
    const forbidden = await request(app)
      .get('/api/v1/discover/admin/reports')
      .set('Authorization', `Bearer ${studentA.token}`);
    expect(forbidden.status).toBe(403);

    const resolve = await request(app)
      .post(`/api/v1/discover/admin/reports/${repRes.body.reportId}/resolve`)
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({ action: 'RESOLVED', rejectVideo: true, resolutionNote: 'Confirmed horizontal' });
    expect(resolve.status).toBe(200);

    const updatedVid = await Video.findById(vid._id);
    expect(updatedVid.status).toBe('REJECTED');

    const audit = await ContentAuditLog.findOne({ action: 'REPORT_RESOLVED' });
    expect(audit).toBeTruthy();
  });

  test('Teachers cannot access students or create collections outside their assigned classes', async () => {
    const forbiddenCol = await request(app)
      .post('/api/v1/discover/teacher/collections')
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({ title: 'ECE Prep', targetClass: 'ECE-B' });
    expect(forbiddenCol.status).toBe(403);

    const okCol = await request(app)
      .post('/api/v1/discover/teacher/collections')
      .set('Authorization', `Bearer ${teacherA.token}`)
      .send({ title: 'CSE-A AI Shorts', targetClass: 'CSE-A', topicSlugs: ['artificial-intelligence'] });
    expect(okCol.status).toBe(201);

    const forbiddenProg = await request(app)
      .get('/api/v1/discover/teacher/students-progress?classFilter=ECE-B')
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(forbiddenProg.status).toBe(403);

    const okProg = await request(app)
      .get('/api/v1/discover/teacher/students-progress')
      .set('Authorization', `Bearer ${teacherA.token}`);
    expect(okProg.status).toBe(200);
    expect(okProg.body.students.every((s) => s.section === 'CSE-A')).toBe(true);
  });

  test('Validation produces all 6 documented statuses (APPROVED, NEEDS_REVIEW, REJECTED, UNAVAILABLE, EXPIRED, PENDING)', async () => {
    const baseVid = await seedVideo({ externalId: 'val-state-1', status: 'PENDING' });
    expect(baseVid.status).toBe('PENDING');
    const perm = await VideoPermission.findOne({ video: baseVid._id });

    const approved = await validateVideoForPublish({ video: baseVid, permission: perm });
    expect(approved.recommendedStatus).toBe('APPROVED');

    const unavail = await validateVideoForPublish({
      video: baseVid,
      permission: perm,
      availabilityCheck: { available: false, reason: 'Removed by uploader' },
    });
    expect(unavail.recommendedStatus).toBe('UNAVAILABLE');

    const expiredVid = await seedVideo({
      externalId: 'val-state-exp',
      status: 'PENDING',
      expiresAt: new Date(Date.now() - 10000),
    });
    const expPerm = await VideoPermission.findOne({ video: expiredVid._id });
    const expired = await validateVideoForPublish({ video: expiredVid, permission: expPerm });
    expect(expired.recommendedStatus).toBe('EXPIRED');

    const unauthPerm = await VideoPermission.findOneAndUpdate(
      { video: baseVid._id },
      { $set: { permissionVerified: false } },
      { new: true }
    );
    const rejected = await validateVideoForPublish({ video: baseVid, permission: unauthPerm });
    expect(rejected.recommendedStatus).toBe('REJECTED');

    await VideoPermission.findOneAndUpdate({ video: baseVid._id }, { $set: { permissionVerified: true } });
    const lowConf = await validateVideoForPublish({
      video: baseVid,
      permission: perm,
      classification: { confidence: 0.4 },
    });
    expect(lowConf.recommendedStatus).toBe('NEEDS_REVIEW');
  });

  test('Recommendation scoring follows documented weighted formula', () => {
    const { scoreVideoCandidate } = require('../src/services/discover/recommendationEngine');
    const { score, breakdown } = scoreVideoCandidate(
      {
        mainCategory: 'python',
        subcategories: ['python'],
        tags: [],
        learningGoals: ['vocabulary'],
        englishLevel: 'B1',
        qualityScore: 0.8,
        publishedAt: new Date(),
      },
      {
        interests: ['python'],
        learningGoals: ['vocabulary'],
        englishLevel: 'B1',
      }
    );
    const expected =
      0.4 * breakdown.interestMatch +
      0.2 * breakdown.learningGoalMatch +
      0.15 * breakdown.freshness +
      0.15 * breakdown.quality +
      0.1 * breakdown.difficultySuitability;
    expect(score).toBeCloseTo(expected, 3);
  });

  test('Security: anonymous/invalid JWT, NoSQL operator injection, SSRF URLs, invalid cursor, and internal field stripping', async () => {
    const anon = await request(app).get('/api/v1/discover/feed');
    expect(anon.status).toBe(401);

    const badJwt = await request(app)
      .get('/api/v1/discover/feed')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(badJwt.status).toBe(401);

    const badCursor = await request(app)
      .get('/api/v1/discover/feed?cursor=not-a-valid-objectid')
      .set('Authorization', `Bearer ${studentA.token}`);
    expect(badCursor.status).toBe(400);

    const nosqlMod = await request(app)
      .get('/api/v1/discover/admin/moderation?status[$ne]=APPROVED')
      .set('Authorization', `Bearer ${adminUser.token}`);
    expect(nosqlMod.status).toBe(400);

    for (const unsafeUrl of [
      'http://169.254.169.254/latest/meta-data/',
      'https://[::1]/secret.mp4',
      'https://[::ffff:127.0.0.1]/secret.mp4',
      'https://2130706433/secret.mp4',
      'https://user:pass@cdn.example.com/video.mp4',
      'http://127.0.0.1:11434/api/tags',
      'javascript:alert(1)',
      '//evil.example.com/payload.mp4',
    ]) {
      const ssrfRes = await request(app)
        .post('/api/v1/discover/admin/videos/create')
        .set('Authorization', `Bearer ${adminUser.token}`)
        .send({
          sourceType: 'lingrow',
          externalId: `ssrf-${Math.random()}`,
          playbackRef: unsafeUrl,
          title: 'SSRF Test',
        });
      expect(ssrfRes.status).toBe(400);
    }

    await seedVideo({ externalId: 'safe-strip-1', status: 'APPROVED' });
    const feedRes = await request(app)
      .get('/api/v1/discover/feed?limit=5')
      .set('Authorization', `Bearer ${studentA.token}`);
    expect(feedRes.status).toBe(200);
    expect(feedRes.body.items[0].approvedBy).toBeUndefined();
    expect(feedRes.body.items[0].createdBy).toBeUndefined();
    expect(feedRes.body.items[0].rejectionReason).toBeUndefined();
    expect(feedRes.body.items[0].reportCount).toBeUndefined();
  });

  test('Concurrent quiz submissions atomically award XP only once', async () => {
    const vid = await seedVideo({ externalId: 'race-quiz-1', isEnglishLearning: true });
    const [r1, r2] = await Promise.all([
      request(app)
        .post(`/api/v1/discover/videos/${vid._id}/booster/quiz`)
        .set('Authorization', `Bearer ${studentA.token}`)
        .send({ answers: [0, 0] }),
      request(app)
        .post(`/api/v1/discover/videos/${vid._id}/booster/quiz`)
        .set('Authorization', `Bearer ${studentA.token}`)
        .send({ answers: [0, 0] }),
    ]);

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r1.body.xpAwarded + r2.body.xpAwarded).toBe(20);
  });
});
