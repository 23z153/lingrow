'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const { createTestUser } = require('./helpers/createUser');

const Video = require('../src/models/discover/Video');
const VideoPermission = require('../src/models/discover/VideoPermission');
const TrustedChannel = require('../src/models/discover/TrustedChannel');
const { _resetDiscoverConfigCache } = require('../src/services/discover/discoverConfig');
const { classifyYouTubeEvidence } = require('../src/services/discover/youtubeVerificationService');
const { runChannelFeedPollingCycle, runVerificationSweep } = require('../src/services/discover/ingestionPipeline');

const app = createApp();
const CH = 'UC' + '1'.repeat(22);
const CH_OTHER = 'UC' + '9'.repeat(22);

const FEED_XML = (entries) => `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
<title>Chan</title>
${entries.map((e) => `<entry><id>yt:video:${e.id}</id><yt:videoId>${e.id}</yt:videoId><link rel="alternate" href="https://www.youtube.com/watch?v=${e.id}"/><title>${e.title}</title><published>2026-01-01T00:00:00+00:00</published><media:group><media:description>${e.desc || ''}</media:description></media:group><author><name>Chan</name></author></entry>`).join('\n')}
</feed>`;
const okFetch = (xml) => async () => ({ ok: true, status: 200, headers: { get: () => null }, text: async () => xml });

function metaFor(id, overrides = {}) {
  return {
    sourceType: 'youtube', externalId: id, title: 't', description: 'd',
    channelId: CH, channelTitle: 'Chan', durationSeconds: 45,
    embedWidth: 1080, embedHeight: 1920, isVertical: true,
    embeddable: true, privacyStatus: 'public', uploadStatus: 'processed',
    madeForKids: false, language: 'en', thumbnailUrl: '', ...overrides,
  };
}
const providerWith = (metaMap) => ({
  isConfigured: () => true,
  getMetadata: async (id) => metaMap[id] || null,
});

async function seedFeedVideo({ externalId, category = 'python', isEnglishLearning = false, shortFormStatus = 'VERIFIED_SHORT', sourceType = 'lingrow', durationSeconds = 45 }) {
  const video = await Video.create({
    sourceType, externalId, status: 'APPROVED', pipelineStatus: 'PUBLISHED', shortFormStatus,
    allocationCategory: isEnglishLearning ? 'ENGLISH' : 'INTEREST', orientationVerified: true,
    playbackType: sourceType === 'youtube' ? 'youtube_iframe' : 'html5_video',
    playbackRef: sourceType === 'youtube' ? externalId : `/media/${externalId}.mp4`,
    title: `Video ${externalId}`, description: 'educational short', durationSeconds,
    aspectRatio: '9:16', isVertical: true, language: 'en', mainCategory: category,
    subcategories: [category], isEnglishLearning, englishLevel: 'B1',
  });
  await VideoPermission.create({
    video: video._id, sourceType, permissionVerified: true, embedAllowed: true,
    shortFormVerified: true,
    shortFormVerificationMethod: sourceType === 'youtube' ? 'youtube_shorts_probe_and_dimensions' : 'lingrow_studio_vertical_asset',
    licenseType: sourceType === 'youtube' ? 'youtube_standard_embed' : 'lingrow_owned',
  });
  return video;
}

describe('Phase 10B permitted YouTube verification & auto-publishing', () => {
  let student;
  const savedEnv = {};

  beforeAll(() => {
    for (const k of ['YOUTUBE_API_KEY', 'DISCOVER_YOUTUBE_DATA_API_ENABLED']) savedEnv[k] = process.env[k];
    process.env.YOUTUBE_API_KEY = 'test-key-do-not-leak';
    process.env.DISCOVER_YOUTUBE_DATA_API_ENABLED = 'true';
    _resetDiscoverConfigCache();
  });
  afterAll(() => {
    for (const k of Object.keys(savedEnv)) {
      if (savedEnv[k] === undefined) delete process.env[k]; else process.env[k] = savedEnv[k];
    }
    _resetDiscoverConfigCache();
  });

  beforeEach(async () => {
    student = await createTestUser({ role: 'student', level: 'Beginner', onboardingCompleted: true });
  });

  test('evidence matrix: A/B/unknown/not-short/unavailable classifications are honest', () => {
    const trusted = new Set([CH]);
    expect(classifyYouTubeEvidence(metaFor('x'), { trustedChannelIds: trusted }).status).toBe('VERIFIED_YOUTUBE_SHORT');
    expect(classifyYouTubeEvidence(metaFor('x', { channelId: CH_OTHER }), { trustedChannelIds: trusted }).status).toBe('VERIFIED_SHORT_FORM_LEARNING_VIDEO');
    expect(classifyYouTubeEvidence(metaFor('x', { isVertical: false, embedWidth: 1280, embedHeight: 720 }), { trustedChannelIds: trusted }).status).toBe('VERIFIED_SHORT_FORM_LEARNING_VIDEO');
    expect(classifyYouTubeEvidence(metaFor('x', { durationSeconds: 0 }), { trustedChannelIds: trusted }).status).toBe('UNKNOWN_DURATION');
    expect(classifyYouTubeEvidence(metaFor('x', { durationSeconds: 181 }), { trustedChannelIds: trusted }).status).toBe('NOT_SHORT_FORM');
    expect(classifyYouTubeEvidence(metaFor('x', { embeddable: false }), { trustedChannelIds: trusted }).status).toBe('UNAVAILABLE');
    expect(classifyYouTubeEvidence(metaFor('x', { privacyStatus: 'private' }), { trustedChannelIds: trusted }).status).toBe('UNAVAILABLE');
    expect(classifyYouTubeEvidence(null, { trustedChannelIds: trusted }).status).toBe('UNAVAILABLE');
  });

  test('RSS + Data-API verification: trusted vertical video auto-publishes as VERIFIED_YOUTUBE_SHORT and enters strict feed', async () => {
    const channel = await TrustedChannel.create({ channelId: CH, displayName: 'Python Chan', interestSlugs: ['python'], category: 'python', isTrusted: true, autoApproveEnabled: true, autoPublishEnabled: true }); // explicit automation opt-in (new per-channel policy)
    const xml = FEED_XML([{ id: 'promo000001', title: 'Python tuples in 45 seconds', desc: 'python tutorial basics' }]);
    const provider = providerWith({ promo000001: metaFor('promo000001') });

    const summary = await runChannelFeedPollingCycle({ fetchImpl: okFetch(xml), verificationProvider: provider, forceChannelIds: [CH] });
    expect(summary.published).toBeGreaterThanOrEqual(1);

    const video = await Video.findOne({ externalId: 'promo000001' });
    expect(video).toBeTruthy();
    expect(video.shortFormStatus).toBe('VERIFIED_YOUTUBE_SHORT');
    expect(video.status).toBe('APPROVED');
    expect(video.pipelineStatus).toBe('PUBLISHED');
    expect(video.durationSeconds).toBe(45);

    await request(app).put('/api/v1/discover/interests').set('Authorization', `Bearer ${student.token}`).send({ interests: ['python'] });
    const feed = await request(app).get('/api/v1/discover/feed?limit=10').set('Authorization', `Bearer ${student.token}`);
    expect(feed.body.items.map((v) => String(v._id))).toContain(String(video._id));
    expect(channel.channelId).toBe(CH);
  });

  test('RSS + verification: untrusted channel still publishes as VERIFIED_SHORT_FORM_LEARNING_VIDEO (never upgraded to A)', async () => {
    await TrustedChannel.create({ channelId: CH, displayName: 'Python Chan', interestSlugs: ['python'], category: 'python', isTrusted: true, autoApproveEnabled: true, autoPublishEnabled: true }); // explicit automation opt-in (new per-channel policy)
    const xml = FEED_XML([{ id: 'promo000002', title: 'Python sets in 40 seconds', desc: 'python tutorial basics' }]);
    const provider = providerWith({ promo000002: metaFor('promo000002', { channelId: CH_OTHER }) });

    await runChannelFeedPollingCycle({ fetchImpl: okFetch(xml), verificationProvider: provider, forceChannelIds: [CH] });
    const video = await Video.findOne({ externalId: 'promo000002' });
    expect(video.shortFormStatus).toBe('VERIFIED_SHORT_FORM_LEARNING_VIDEO');
    expect(video.status).toBe('APPROVED');
    expect(video.pipelineStatus).toBe('PUBLISHED');
  });

  test('unverified RSS remains quarantined and out of the strict feed', async () => {
    await TrustedChannel.create({ channelId: CH, displayName: 'Python Chan', interestSlugs: ['python'], category: 'python' });
    const xml = FEED_XML([{ id: 'promo000003', title: 'Python dicts in 50 seconds', desc: 'python tutorial basics' }]);
    // Provider configured but returns no metadata (e.g. video gone) -> no upgrade.
    await runChannelFeedPollingCycle({ fetchImpl: okFetch(xml), verificationProvider: providerWith({}), forceChannelIds: [CH] });
    const video = await Video.findOne({ externalId: 'promo000003' });
    expect(video.shortFormStatus).toBe('UNAVAILABLE');
    expect(video.status).not.toBe('APPROVED');

    await request(app).put('/api/v1/discover/interests').set('Authorization', `Bearer ${student.token}`).send({ interests: ['python'] });
    const feed = await request(app).get('/api/v1/discover/feed?limit=10').set('Authorization', `Bearer ${student.token}`);
    expect(feed.body.items.map((v) => String(v._id))).not.toContain(String(video._id));
  });

  test('verification sweep promotes a previously quarantined RSS discovery', async () => {
    await TrustedChannel.create({ channelId: CH, displayName: 'Python Chan', interestSlugs: ['python'], category: 'python' });
    const video = await Video.create({
      sourceType: 'youtube', externalId: 'sweep00001', status: 'REJECTED', pipelineStatus: 'QUARANTINED',
      shortFormStatus: 'UNKNOWN_DURATION', playbackType: 'youtube_iframe',
      playbackRef: 'https://www.youtube-nocookie.com/embed/sweep00001',
      title: 'Python loops in 50 seconds', description: 'python tutorial basics',
      creatorName: 'Chan', durationSeconds: 0, aspectRatio: 'unknown', isVertical: false,
      language: 'en', mainCategory: 'python', subcategories: ['python'],
    });
    await VideoPermission.create({
      video: video._id, sourceType: 'youtube', permissionVerified: false, embedAllowed: false,
      shortFormVerified: false, shortFormVerificationMethod: 'unverified',
      evidence: { source: 'youtube_channel_rss', durationKnown: false }, licenseType: 'youtube_standard_embed',
    });

    const summary = await runVerificationSweep({ verificationProvider: providerWith({ sweep00001: metaFor('sweep00001') }) });
    expect(summary.published).toBe(1);
    const after = await Video.findById(video._id);
    expect(after.shortFormStatus).toBe('VERIFIED_YOUTUBE_SHORT');
    expect(after.status).toBe('APPROVED');
    expect(after.pipelineStatus).toBe('PUBLISHED');
    expect(after.durationSeconds).toBe(45);
  });

  test('mixed A/B/owned pools keep exact 60:40 allocation', async () => {
    const a = await seedFeedVideo({ externalId: 'mixA0000001', category: 'python', shortFormStatus: 'VERIFIED_YOUTUBE_SHORT', sourceType: 'youtube' });
    await seedFeedVideo({ externalId: 'mixB0000001', category: 'python', shortFormStatus: 'VERIFIED_SHORT_FORM_LEARNING_VIDEO', sourceType: 'youtube' });
    for (let i = 0; i < 4; i++) await seedFeedVideo({ externalId: `mix-int-${i}`, category: 'python' });
    for (let i = 0; i < 4; i++) await seedFeedVideo({ externalId: `mix-eng-${i}`, category: 'english', isEnglishLearning: true });

    await request(app).put('/api/v1/discover/interests').set('Authorization', `Bearer ${student.token}`).send({ interests: ['python'] });
    const res = await request(app).get('/api/v1/discover/feed?limit=10').set('Authorization', `Bearer ${student.token}`);
    const interest = res.body.items.filter((v) => v.allocationCategory === 'INTEREST');
    const english = res.body.items.filter((v) => v.allocationCategory === 'ENGLISH');
    expect(interest).toHaveLength(6);
    expect(english).toHaveLength(4);
    expect(res.body.items.map((v) => String(v._id))).toContain(String(a._id));
  });

  test('security: students cannot trigger the verification sweep', async () => {
    const res = await request(app).post('/api/v1/discover/admin/verification/run').set('Authorization', `Bearer ${student.token}`).send({});
    expect(res.status).toBe(403);
  });
});
