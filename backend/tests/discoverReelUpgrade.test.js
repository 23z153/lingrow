'use strict';

/**
 * Regression tests for the Reels & daily ingestion upgrade:
 *  - Daily discovery target configuration and honest daily ingestion report.
 *  - Admin-only report endpoint, invalid date handling, deterministic counts.
 *  - Cumulative 60:40 allocation across pagination using the same session
 *    cursor with no duplicate videos (5=3/2, 10=6/4).
 */

const request = require('supertest');
const createApp = require('../src/app');
const { createTestUser } = require('./helpers/createUser');
const Video = require('../src/models/discover/Video');
const VideoPermission = require('../src/models/discover/VideoPermission');
const VideoCandidate = require('../src/models/discover/VideoCandidate');
const { buildConfig } = require('../src/services/discover/discoverConfig');
const { getDailyIngestionReport } = require('../src/services/discover/ingestionReportService');

const app = createApp();

async function seedVideo({
  externalId,
  sourceType = 'lingrow',
  category = 'python',
  isEnglishLearning = false,
  shortFormStatus = 'VERIFIED_SHORT',
  durationSeconds = 45,
  status = 'APPROVED',
  pipelineStatus = 'PUBLISHED',
  permissionVerified = true,
  embedAllowed = true,
  shortFormVerified = true,
  createdAt = null,
}) {
  const doc = {
    sourceType,
    externalId,
    status,
    pipelineStatus,
    shortFormStatus,
    allocationCategory: isEnglishLearning ? 'ENGLISH' : 'INTEREST',
    orientationVerified: true,
    playbackType: sourceType === 'youtube' ? 'youtube_iframe' : 'html5_video',
    playbackRef: sourceType === 'youtube' ? externalId : `/media/${externalId}.mp4`,
    title: `Video ${externalId}`,
    description: 'educational short',
    durationSeconds,
    aspectRatio: '9:16',
    isVertical: true,
    language: 'en',
    mainCategory: category,
    subcategories: [category],
    isEnglishLearning,
    englishLevel: 'B1',
  };
  const video = await Video.create(doc);
  await VideoPermission.create({
    video: video._id,
    sourceType,
    permissionVerified,
    embedAllowed,
    shortFormVerified,
    shortFormVerificationMethod: sourceType === 'youtube'
      ? 'youtube_shorts_probe_and_dimensions'
      : 'lingrow_studio_vertical_asset',
    licenseType: sourceType === 'youtube' ? 'youtube_standard_embed' : 'lingrow_owned',
  });
  if (createdAt) {
    await Video.collection.updateOne({ _id: video._id }, { $set: { createdAt } });
  }
  return video;
}

describe('Daily discovery target & ingestion report', () => {
  test('config: default daily target is 1000 and configurable/validated', () => {
    expect(buildConfig({}).dailyDiscoveryTarget).toBe(1000);
    expect(buildConfig({ DISCOVER_DAILY_TARGET: '250' }).dailyDiscoveryTarget).toBe(250);
    expect(() => buildConfig({ DISCOVER_DAILY_TARGET: '0' })).toThrow(/DISCOVER_DAILY_TARGET/);
  });

  test('report endpoint is admin-only and returns honest zero counts with limitations', async () => {
    const admin = await createTestUser({ role: 'admin', onboardingCompleted: true });
    const student = await createTestUser({ role: 'student', level: 'Beginner', onboardingCompleted: true });
    const teacher = await createTestUser({ role: 'teacher', onboardingCompleted: true });

    const deniedStudent = await request(app)
      .get('/api/v1/discover/admin/ingestion/daily-report')
      .set('Authorization', `Bearer ${student.token}`);
    expect(deniedStudent.status).toBe(403);

    const deniedTeacher = await request(app)
      .get('/api/v1/discover/admin/ingestion/daily-report')
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(deniedTeacher.status).toBe(403);

    const res = await request(app)
      .get('/api/v1/discover/admin/ingestion/daily-report')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(res.status).toBe(200);
    expect(res.body.report.target).toBe(1000);
    expect(res.body.report.uniqueCandidates).toBe(0);
    expect(res.body.report.targetMet).toBe(false);
    expect(res.body.report.shortfall).toBe(1000);
    expect(Array.isArray(res.body.report.providerBreakdown)).toBe(true);
    expect(Array.isArray(res.body.report.limitations)).toBe(true);
    expect(res.body.report.limitations.join(' ')).toMatch(/target not met/i);
    expect(res.body.jobStatus).toBeTruthy();
  });

  test('invalid date query returns 400', async () => {
    const admin = await createTestUser({ role: 'admin', onboardingCompleted: true });
    const res = await request(app)
      .get('/api/v1/discover/admin/ingestion/daily-report?date=not-a-date')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(res.status).toBe(400);
  });

  test('report counts candidates, unique, verified, eligible, quarantined, rejected and providers honestly', async () => {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    /* Out-of-day rows must not leak into today's report. */
    const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

    await VideoCandidate.create([
      { sourceType: 'youtube', externalId: 'rep-yt-1', rawTitle: 'YT One', discoveredAt: now },
      { sourceType: 'youtube', externalId: 'rep-yt-2', rawTitle: 'YT Two', discoveredAt: now },
      { sourceType: 'lingrow', externalId: 'rep-own-1', rawTitle: 'Owned One', discoveredAt: now },
      { sourceType: 'youtube', externalId: 'rep-yt-old', rawTitle: 'Old', discoveredAt: yesterday },
    ]);

    await seedVideo({ externalId: 'rep-elig-1', sourceType: 'lingrow', createdAt: now });
    await seedVideo({
      externalId: 'rep-yt-q1',
      sourceType: 'youtube',
      shortFormStatus: 'UNKNOWN_DURATION',
      durationSeconds: 0,
      status: 'NEEDS_REVIEW',
      pipelineStatus: 'QUARANTINED',
      permissionVerified: false,
      embedAllowed: false,
      shortFormVerified: false,
      createdAt: now,
    });
    await seedVideo({
      externalId: 'rep-yt-rej',
      sourceType: 'youtube',
      shortFormStatus: 'NOT_SHORT_FORM',
      durationSeconds: 200,
      status: 'REJECTED',
      pipelineStatus: 'REJECTED',
      permissionVerified: false,
      shortFormVerified: false,
      createdAt: now,
    });
    await seedVideo({ externalId: 'rep-old-1', sourceType: 'lingrow', createdAt: yesterday });

    const report = await getDailyIngestionReport({ date: new Date(`${today}T12:00:00Z`) });
    expect(report.date).toBe(today);
    expect(report.target).toBe(1000);
    expect(report.candidatesDiscovered).toBe(3);
    expect(report.uniqueCandidates).toBe(3);
    expect(report.verifiedVideos).toBe(1);
    expect(report.eligibleVideos).toBe(1);
    expect(report.publishedVideos).toBe(1);
    expect(report.quarantinedVideos).toBe(1);
    expect(report.rejectedVideos).toBe(1);
    expect(report.approvedVideos).toBe(1);
    expect(report.targetMet).toBe(false);
    expect(report.shortfall).toBe(997);

    const byProvider = Object.fromEntries(report.providerBreakdown.map((p) => [p.sourceType, p]));
    expect(byProvider.youtube.candidates).toBe(2);
    expect(byProvider.youtube.videos).toBe(2);
    expect(byProvider.youtube.eligible).toBe(0);
    expect(byProvider.lingrow.candidates).toBe(1);
    expect(byProvider.lingrow.videos).toBe(1);
    expect(byProvider.lingrow.eligible).toBe(1);
  });
});

describe('Cumulative 60:40 feed allocation across cursor pagination', () => {
  test('5 = 3 interest + 2 english, second page continues the ratio with no duplicates', async () => {
    const student = await createTestUser({ role: 'student', level: 'Beginner', onboardingCompleted: true });
    await request(app)
      .put('/api/v1/discover/interests')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ interests: ['python'], learningGoals: ['vocabulary'] });

    for (let i = 0; i < 12; i += 1) {
      await seedVideo({ externalId: `alloc-int-${i}`, category: 'python', isEnglishLearning: false, durationSeconds: 30 + i });
    }
    for (let i = 0; i < 10; i += 1) {
      await seedVideo({ externalId: `alloc-eng-${i}`, category: 'english', isEnglishLearning: true, durationSeconds: 30 + i });
    }

    const first = await request(app)
      .get('/api/v1/discover/feed?limit=5')
      .set('Authorization', `Bearer ${student.token}`);
    expect(first.status).toBe(200);
    expect(first.body.items).toHaveLength(5);
    expect(first.body.allocation.interestCount).toBe(3);
    expect(first.body.allocation.englishCount).toBe(2);
    expect(first.body.nextCursor).toBeTruthy();

    const second = await request(app)
      .get(`/api/v1/discover/feed?limit=5&cursor=${first.body.nextCursor}`)
      .set('Authorization', `Bearer ${student.token}`);
    expect(second.status).toBe(200);
    expect(second.body.items).toHaveLength(5);
    expect(second.body.allocation.interestCount).toBe(3);
    expect(second.body.allocation.englishCount).toBe(2);

    const ids = [...first.body.items, ...second.body.items].map((v) => String(v._id));
    expect(new Set(ids).size).toBe(10);
    const interestTotal = [...first.body.items, ...second.body.items].filter((v) => v.allocationCategory === 'INTEREST').length;
    const englishTotal = [...first.body.items, ...second.body.items].filter((v) => v.allocationCategory === 'ENGLISH').length;
    expect(interestTotal).toBe(6);
    expect(englishTotal).toBe(4);
  });
});
