'use strict';

/**
 * Regression tests for Reel content-supply recovery:
 * - YouTubeProvider.searchChannels / discoverUploads mapping (stubbed fetch).
 * - validateVideoForPublish orientation gate for trusted LEARNING_VIDEO.
 * - Daily ingestion report extended metrics.
 * - Admin channel search endpoint authorization.
 */

const request = require('supertest');
const createApp = require('../src/app');
const { createTestUser } = require('./helpers/createUser');
const Video = require('../src/models/discover/Video');
const VideoPermission = require('../src/models/discover/VideoPermission');
const YouTubeProvider = require('../src/services/discover/providers/YouTubeProvider');
const { validateVideoForPublish } = require('../src/services/discover/videoValidationService');
const { getDailyIngestionReport } = require('../src/services/discover/ingestionReportService');

const app = createApp();

function stubFetch(routes) {
  return async (url) => {
    const u = new URL(String(url));
    const key = u.pathname.split('/').pop();
    const body = routes[key];
    if (!body) throw new Error('unexpected endpoint ' + u.pathname);
    return { ok: true, status: 200, json: async () => body };
  };
}

describe('YouTubeProvider channel search & uploads discovery (stubbed)', () => {
  const CHANNEL_ID = 'UC' + 'a'.repeat(22);

  test('searchChannels maps real API fields and uploads playlist', async () => {
    const provider = new YouTubeProvider({
      fetchImpl: stubFetch({
        search: {
          items: [{ id: { channelId: CHANNEL_ID }, snippet: { title: 'BBC Learning English' } }],
        },
        channels: {
          items: [{
            id: CHANNEL_ID,
            snippet: { title: 'BBC Learning English', customUrl: '@bbclearningenglish', description: 'Official' },
            statistics: { subscriberCount: '11300000' },
            contentDetails: { relatedPlaylists: { uploads: 'UU' + 'a'.repeat(22) } },
          }],
        },
        videos: {},
        playlistItems: {},
      }),
    });
    process.env.YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY || 'test-key';
    const out = await provider.searchChannels({ q: 'BBC Learning English', maxResults: 5 });
    expect(out).toHaveLength(1);
    expect(out[0].channelId).toBe(CHANNEL_ID);
    expect(out[0].title).toBe('BBC Learning English');
    expect(out[0].subscriberCount).toBe(11300000);
    expect(out[0].uploadsPlaylistId).toBe('UU' + 'a'.repeat(22));
  });

  test('discoverUploads batches playlistItems + videos.list and parses duration/embeddable', async () => {
    const provider = new YouTubeProvider({
      fetchImpl: stubFetch({
        channels: {
          items: [{
            id: CHANNEL_ID,
            snippet: { title: 'BBC Learning English' },
            contentDetails: { relatedPlaylists: { uploads: 'UUuploads123' } },
          }],
        },
        playlistItems: {
          items: [
            { snippet: { resourceId: { videoId: 'abc123def45' } } },
            { snippet: { resourceId: { videoId: 'xyz987uvw65' } } },
          ],
        },
        videos: {
          items: [
            {
              id: 'abc123def45',
              snippet: { title: 'Short lesson', description: 'd', channelTitle: 'BBC Learning English', channelId: CHANNEL_ID, publishedAt: '2026-12-16T00:00:00Z', thumbnails: { high: { url: 'https://i.ytimg.com/vi/abc123def45/hqdefault.jpg' } } },
              contentDetails: { duration: 'PT61S' },
              status: { embeddable: true, privacyStatus: 'public' },
              player: {},
            },
            {
              id: 'xyz987uvw65',
              snippet: { title: 'Long video', description: 'd', channelTitle: 'BBC Learning English', channelId: CHANNEL_ID, publishedAt: '2026-12-15T00:00:00Z', thumbnails: {} },
              contentDetails: { duration: 'PT12M3S' },
              status: { embeddable: false, privacyStatus: 'public' },
              player: {},
            },
          ],
        },
        search: {},
      }),
    });
    process.env.YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY || 'test-key';
    const { candidates, quotaUnits } = await provider.discoverUploads(CHANNEL_ID, { topicSlug: 'english', maxResults: 25 });
    expect(quotaUnits).toBe(3);
    expect(candidates).toHaveLength(2);
    expect(candidates[0]).toMatchObject({ externalId: 'abc123def45', durationSeconds: 61, embeddable: true, channelId: CHANNEL_ID });
    expect(candidates[1]).toMatchObject({ externalId: 'xyz987uvw65', durationSeconds: 723, embeddable: false });
  });
});

async function seedYoutubeVideo({ externalId, trusted }) {
  const video = await Video.create({
    sourceType: 'youtube',
    externalId,
    status: 'PENDING',
    pipelineStatus: 'PROCESSING',
    shortFormStatus: 'VERIFIED_SHORT_FORM_LEARNING_VIDEO',
    playbackType: 'youtube_iframe',
    playbackRef: `https://www.youtube-nocookie.com/embed/${externalId}?enablejsapi=1&rel=0&modestbranding=1`,
    title: `Recovery test ${externalId}`,
    description: 'short english lesson',
    durationSeconds: 60,
    aspectRatio: 'unknown',
    isVertical: false,
    orientationVerified: false,
    language: 'en',
    mainCategory: 'english',
    subcategories: ['english'],
    isEnglishLearning: true,
    allocationCategory: 'ENGLISH',
  });
  const perm = await VideoPermission.create({
    video: video._id,
    sourceType: 'youtube',
    permissionVerified: true,
    embedAllowed: true,
    shortFormVerified: true,
    shortFormVerificationMethod: 'youtube_data_api_duration_embed',
    evidence: { trustedChannel: trusted, source: 'youtube_data_api_v3', durationSeconds: 60 },
    licenseType: 'youtube_standard_embed',
  });
  return { video, perm };
}

describe('validateVideoForPublish orientation gate', () => {
  test('trusted-channel LEARNING_VIDEO (vertical unconfirmed) can be APPROVED', async () => {
    const { video, perm } = await seedYoutubeVideo({ externalId: `cr-trusted-${Date.now()}`, trusted: true });
    const res = await validateVideoForPublish({
      video,
      permission: perm,
      classification: { confidence: 0.9, englishCategory: true },
      availabilityCheck: { available: true, reason: 'Data API: public and embeddable' },
      shortFormCheck: { eligible: true, method: 'youtube_data_api_duration_embed', evidence: perm.evidence },
    });
    expect(res.recommendedStatus).toBe('APPROVED');
    const orientation = res.checks.find((c) => c.name === 'orientation');
    expect(orientation.passed).toBe(true);
    expect(orientation.reason).toMatch(/no Shorts claim/i);
  });

  test('untrusted LEARNING_VIDEO still requires human review (orientation unconfirmed)', async () => {
    const { video, perm } = await seedYoutubeVideo({ externalId: `cr-untrusted-${Date.now()}`, trusted: false });
    const res = await validateVideoForPublish({
      video,
      permission: perm,
      classification: { confidence: 0.9, englishCategory: true },
      availabilityCheck: { available: true, reason: 'Data API: public and embeddable' },
      shortFormCheck: { eligible: true, method: 'youtube_data_api_duration_embed', evidence: perm.evidence },
    });
    expect(res.recommendedStatus).toBe('NEEDS_REVIEW');
  });
});

describe('Feed pagination with a depleted pool (no stranded remainder)', () => {
  test('exhausted INTEREST pool fills from ENGLISH honestly instead of empty-page looping', async () => {
    const student = await createTestUser({ role: 'student', level: 'Beginner', onboardingCompleted: true });
    await request(app)
      .put('/api/v1/discover/interests')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ interests: ['python'], learningGoals: ['vocabulary'] });

    async function seed({ externalId, category, isEnglishLearning }) {
      const video = await Video.create({
        sourceType: 'lingrow',
        externalId,
        status: 'APPROVED',
        pipelineStatus: 'PUBLISHED',
        shortFormStatus: 'VERIFIED_SHORT',
        allocationCategory: isEnglishLearning ? 'ENGLISH' : 'INTEREST',
        orientationVerified: true,
        playbackType: 'html5_video',
        playbackRef: `https://example.com/media/${externalId}.mp4`,
        title: `Video ${externalId}`,
        description: 'educational short',
        durationSeconds: 45,
        aspectRatio: '9:16',
        isVertical: true,
        language: 'en',
        mainCategory: category,
        subcategories: [category],
        isEnglishLearning,
        englishLevel: 'B1',
      });
      await VideoPermission.create({
        video: video._id,
        sourceType: 'lingrow',
        permissionVerified: true,
        embedAllowed: true,
        shortFormVerified: true,
        shortFormVerificationMethod: 'lingrow_studio_vertical_asset',
        licenseType: 'lingrow_owned',
      });
      return video;
    }

    for (let i = 0; i < 2; i += 1) await seed({ externalId: `cr-int-${i}`, category: 'python', isEnglishLearning: false });
    for (let i = 0; i < 12; i += 1) await seed({ externalId: `cr-eng-${i}`, category: 'english', isEnglishLearning: true });

    const page1 = await request(app)
      .get('/api/v1/discover/feed?limit=10')
      .set('Authorization', `Bearer ${student.token}`);
    expect(page1.status).toBe(200);
    // Strict 60:40 quotas first: INTEREST pool (2) exhausts its quota of 6,
    // ENGLISH serves its quota of 4 — no cross-pool filling yet.
    expect(page1.body.items).toHaveLength(6);
    expect(page1.body.allocation.interestCount).toBe(2);
    expect(page1.body.allocation.englishCount).toBe(4);
    expect(page1.body.incompleteBatch).toBe(true);
    expect(page1.body.depletedCategories).toContain('INTEREST');

    // Walk every page: pagination must terminate (hasMore=false) and drain
    // all 14 eligible videos uniquely — never strand the ENGLISH remainder
    // in empty pages once englishQuota computes to 0.
    const all = [...page1.body.items];
    let cursor = page1.body.nextCursor;
    let pages = 1;
    while (cursor && pages < 8) {
      const page = await request(app)
        .get(`/api/v1/discover/feed?limit=10&cursor=${cursor}`)
        .set('Authorization', `Bearer ${student.token}`);
      expect(page.status).toBe(200);
      pages += 1;
      all.push(...page.body.items);
      if (!page.body.hasMore) { cursor = null; break; }
      cursor = page.body.nextCursor;
      expect(page.body.items.length).toBeGreaterThan(0);
    }
    expect(cursor).toBeNull();
    expect(all).toHaveLength(14);
    expect(new Set(all.map((v) => String(v._id))).size).toBe(14);
    expect(all.filter((v) => v.allocationCategory === 'ENGLISH')).toHaveLength(12);
  });
});

describe('Daily report extended metrics & channel search auth', () => {
  test('report includes duplicate/metadata/awaiting/playable fields', async () => {
    const report = await getDailyIngestionReport({});
    expect(typeof report.duplicateCandidates).toBe('number');
    expect(typeof report.metadataVerifiedVideos).toBe('number');
    expect(typeof report.awaitingReviewVideos).toBe('number');
    expect(typeof report.playableVideos).toBe('number');
    expect(report.playableVideos).toBeLessThanOrEqual(report.eligibleVideos);
    expect(report.duplicateCandidates).toBe(Math.max(0, report.candidatesDiscovered - report.uniqueCandidates));
  });

  test('channel search endpoint denies non-admins', async () => {
    const student = await createTestUser({ role: 'student', level: 'Beginner', onboardingCompleted: true });
    const res = await request(app)
      .get('/api/v1/discover/admin/channels/search?q=test')
      .set('Authorization', `Bearer ${student.token}`);
    expect(res.status).toBe(403);
  });
});
