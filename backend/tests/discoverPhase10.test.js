'use strict';

const request = require('supertest');
const createApp = require('../src/app');
const { createTestUser } = require('./helpers/createUser');

const Video = require('../src/models/discover/Video');
const VideoPermission = require('../src/models/discover/VideoPermission');
const TrustedChannel = require('../src/models/discover/TrustedChannel');
const { buildConfig } = require('../src/services/discover/discoverConfig');
const { parseChannelFeed, buildFeedUrl, isValidChannelId } = require('../src/services/discover/providers/YouTubeRssProvider');
const YouTubeRssProvider = require('../src/services/discover/providers/YouTubeRssProvider');
const { runChannelFeedPollingCycle } = require('../src/services/discover/ingestionPipeline');
const { classifyWithRules, classifyVideo } = require('../src/services/discover/videoClassificationService');
const { validateVideoForPublish, isVideoEligibleForStudentFeed, effectiveShortFormStatus } = require('../src/services/discover/videoValidationService');

const app = createApp();

const FEED_XML = (entries) => `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
<title>Test Channel</title>
${entries.map((e) => `<entry><id>yt:video:${e.id}</id><yt:videoId>${e.id}</yt:videoId><link rel="alternate" href="https://www.youtube.com/watch?v=${e.id}"/><title>${e.title}</title><published>2026-01-01T00:00:00+00:00</published><media:group><media:thumbnail url="https://i.ytimg.com/vi/${e.id}/hqdefault.jpg"/><media:description>${e.desc || ''}</media:description></media:group><author><name>Test Channel</name></author></entry>`).join('\n')}
</feed>`;

const okFetch = (xml) => async () => ({ ok: true, status: 200, headers: { get: () => null }, text: async () => xml });

async function seedFeedVideo({ externalId, category = 'python', isEnglishLearning = false, shortFormStatus = 'VERIFIED_SHORT', durationSeconds = 45, sourceType = 'lingrow' }) {
  const video = await Video.create({
    sourceType,
    externalId,
    status: 'APPROVED',
    pipelineStatus: 'PUBLISHED',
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
  });
  await VideoPermission.create({
    video: video._id,
    sourceType,
    permissionVerified: true,
    embedAllowed: true,
    shortFormVerified: shortFormStatus === 'VERIFIED_SHORT',
    shortFormVerificationMethod: sourceType === 'youtube' ? 'youtube_shorts_probe_and_dimensions' : 'lingrow_studio_vertical_asset',
    licenseType: sourceType === 'youtube' ? 'youtube_standard_embed' : 'lingrow_owned',
  });
  return video;
}

describe('Phase 10 hybrid discovery + 60:40 feed', () => {
  let student;

  beforeEach(async () => {
    student = await createTestUser({ role: 'student', level: 'Beginner', onboardingCompleted: true });
  });

  test('config: defaults are 60/40, invalid ratios and duration bounds are rejected', () => {
    const cfg = buildConfig({});
    expect(cfg.interestRatio).toBe(0.6);
    expect(cfg.englishRatio).toBe(0.4);
    expect(cfg.strictVerifiedShortsOnly).toBe(true);
    expect(cfg.allowUnverifiedShortForm).toBe(false);
    expect(() => buildConfig({ DISCOVER_INTEREST_RATIO: '0.7', DISCOVER_ENGLISH_RATIO: '0.4' })).toThrow(/sum to 1.0/);
    expect(() => buildConfig({ DISCOVER_PREFERRED_MIN_DURATION_SECONDS: '120', DISCOVER_PREFERRED_MAX_DURATION_SECONDS: '90' })).toThrow(/preferredMin/);
    expect(() => buildConfig({ DISCOVER_CLASSIFICATION_CONFIDENCE_THRESHOLD: '1.5' })).toThrow(/within \[0, 1\]/);
  });

  test('RSS parser: valid feed, entity decoding, invalid XML and bad entries handled safely', () => {
    const xml = FEED_XML([
      { id: 'aaa111bbb22', title: 'Python in 45 Seconds &amp; More', desc: 'learn python fast' },
      { id: 'not valid!!', title: 'Bad entry' },
      { id: 'ccc333ddd44', title: 'English Grammar kondrav tenses', desc: 'grammar basics' },
    ]);
    const entries = parseChannelFeed(xml);
    expect(entries).toHaveLength(2);
    expect(entries[0].externalId).toBe('aaa111bbb22');
    expect(entries[0].title).toContain('& More');
    expect(entries[0].durationSeconds).toBeNull();
    expect(() => parseChannelFeed('<html><body>not a feed</body></html>')).toThrow(/not a YouTube Atom/);
    expect(() => parseChannelFeed('')).toThrow(/not a YouTube Atom/);
    expect(isValidChannelId('UC' + '1'.repeat(22))).toBe(true);
    expect(isValidChannelId('not-a-channel')).toBe(false);
    expect(buildFeedUrl('UC' + '1'.repeat(22))).toContain('feeds/videos.xml?channel_id=UC');
  });

  test('RSS polling ingests, deduplicates, quarantines unknown-duration videos, tracks channel health', async () => {
    const prevApi = process.env.DISCOVER_YOUTUBE_DATA_API_ENABLED;
    process.env.DISCOVER_YOUTUBE_DATA_API_ENABLED = 'false'; // RSS-only path; real key in .env must not leak into this deterministic test
    try {
    const channel = await TrustedChannel.create({
      channelId: 'UC' + '1'.repeat(22),
      displayName: 'Python Channel',
      interestSlugs: ['python'],
      category: 'python',
    });
    const xml = FEED_XML([
      { id: 'rssvid00001', title: 'Python lists explained quickly', desc: 'python tutorial' },
      { id: 'rssvid00002', title: 'Something vague', desc: 'misc clip' },
    ]);
    const summary = await runChannelFeedPollingCycle({ fetchImpl: okFetch(xml), forceChannelIds: [channel.channelId] });
    expect(summary.candidatesDiscovered).toBe(2);
    expect(summary.quarantined).toBe(2);

    const videos = await Video.find({ sourceType: 'youtube' }).lean();
    expect(videos).toHaveLength(2);
    for (const v of videos) {
      expect(v.shortFormStatus).toBe('UNKNOWN_DURATION');
      expect(v.durationSeconds).toBe(0);
      expect(v.pipelineStatus).toBe('QUARANTINED');
      expect(v.status).not.toBe('APPROVED');
    }
    const after = await TrustedChannel.findById(channel._id);
    expect(after.lastStatus).toBe('success');
    expect(after.consecutiveFailures).toBe(0);
    expect(after.lastSuccessAt).toBeTruthy();

    // Second poll: duplicates prevented, nothing new created.
    const again = await runChannelFeedPollingCycle({ fetchImpl: okFetch(xml), forceChannelIds: [channel.channelId] });
    expect(again.candidatesDiscovered).toBe(0);
    expect(again.duplicatesSkipped).toBe(2);
    expect(await Video.countDocuments({ sourceType: 'youtube' })).toBe(2);

    // Failure tracking with backoff-exhaustion path.
    const badChannel = await TrustedChannel.create({ channelId: 'UC' + '2'.repeat(22), displayName: 'Bad Channel' });
    const failingFetch = async () => ({ ok: false, status: 503, headers: { get: () => null }, text: async () => '' });
    const failed = await runChannelFeedPollingCycle({ fetchImpl: failingFetch, forceChannelIds: [badChannel.channelId] });
    expect(failed.providerErrors.length).toBeGreaterThan(0);
    const badAfter = await TrustedChannel.findById(badChannel._id);
    expect(badAfter.lastStatus).toBe('failed');
    expect(badAfter.consecutiveFailures).toBeGreaterThanOrEqual(1);
    } finally {
      if (prevApi === undefined) delete process.env.DISCOVER_YOUTUBE_DATA_API_ENABLED;
      else process.env.DISCOVER_YOUTUBE_DATA_API_ENABLED = prevApi;
    }
  });

  test('strict feed: unverified candidates and unknown durations never enter', async () => {
    const verified = await seedFeedVideo({ externalId: 'strict-ok', category: 'python' });
    const candidate = await seedFeedVideo({ externalId: 'strict-cand', category: 'python', shortFormStatus: 'SHORT_FORM_CANDIDATE', sourceType: 'youtube' });
    const unknown = await seedFeedVideo({ externalId: 'strict-unk', category: 'python', shortFormStatus: 'UNKNOWN_DURATION', durationSeconds: 0, sourceType: 'youtube' });

    expect(effectiveShortFormStatus(candidate, await VideoPermission.findOne({ video: candidate._id }))).toBe('SHORT_FORM_CANDIDATE');
    expect(await isVideoEligibleForStudentFeed(verified)).toBe(true);
    expect(await isVideoEligibleForStudentFeed(candidate)).toBe(false);
    expect(await isVideoEligibleForStudentFeed(unknown)).toBe(false);

    const res = await request(app).get('/api/v1/discover/feed?limit=10').set('Authorization', `Bearer ${student.token}`);
    expect(res.status).toBe(200);
    const ids = res.body.items.map((v) => String(v._id));
    expect(ids).toContain(String(verified._id));
    expect(ids).not.toContain(String(candidate._id));
    expect(ids).not.toContain(String(unknown._id));
  });

  test('allocation: exact 5=3+2, 10=6+4, 20=12+8 with pagination continuity and no duplicates', async () => {
    for (let i = 0; i < 12; i++) await seedFeedVideo({ externalId: `alloc-int-${i}`, category: 'python' });
    for (let i = 0; i < 8; i++) await seedFeedVideo({ externalId: `alloc-eng-${i}`, category: 'english', isEnglishLearning: true });

    const withInterests = async (u) => {
      await request(app).put('/api/v1/discover/interests').set('Authorization', `Bearer ${u.token}`).send({ interests: ['python'] });
    };
    const counts = (items) => ({
      INTEREST: items.filter((v) => v.allocationCategory === 'INTEREST').length,
      ENGLISH: items.filter((v) => v.allocationCategory === 'ENGLISH').length,
    });

    const s5 = await createTestUser({ role: 'student' });
    await withInterests(s5);
    const r5 = await request(app).get('/api/v1/discover/feed?limit=5').set('Authorization', `Bearer ${s5.token}`);
    expect(r5.body.items).toHaveLength(5);
    expect(counts(r5.body.items)).toEqual({ INTEREST: 3, ENGLISH: 2 });
    expect(new Set(r5.body.items.map((v) => String(v._id))).size).toBe(5);

    const s10 = await createTestUser({ role: 'student' });
    await withInterests(s10);
    const r10 = await request(app).get('/api/v1/discover/feed?limit=10').set('Authorization', `Bearer ${s10.token}`);
    expect(counts(r10.body.items)).toEqual({ INTEREST: 6, ENGLISH: 4 });

    const s20 = await createTestUser({ role: 'student' });
    await withInterests(s20);
    const r20 = await request(app).get('/api/v1/discover/feed?limit=20').set('Authorization', `Bearer ${s20.token}`);
    expect(counts(r20.body.items)).toEqual({ INTEREST: 12, ENGLISH: 8 });

    // Pagination continuity: two pages of 5 preserve cumulative 6+4, disjoint.
    const sp = await createTestUser({ role: 'student' });
    await withInterests(sp);
    const p1 = await request(app).get('/api/v1/discover/feed?limit=5').set('Authorization', `Bearer ${sp.token}`);
    const p2 = await request(app).get(`/api/v1/discover/feed?limit=5&cursor=${p1.body.nextCursor}`).set('Authorization', `Bearer ${sp.token}`);
    const all = [...p1.body.items, ...p2.body.items];
    expect(counts(all)).toEqual({ INTEREST: 6, ENGLISH: 4 });
    expect(new Set(all.map((v) => String(v._id))).size).toBe(10);
  });

  test('allocation: insufficient pools return an incomplete batch (never filled, never duplicated)', async () => {
    for (let i = 0; i < 4; i++) await seedFeedVideo({ externalId: `depleted-int-${i}`, category: 'python' });
    await request(app).put('/api/v1/discover/interests').set('Authorization', `Bearer ${student.token}`).send({ interests: ['python'] });
    const res = await request(app).get('/api/v1/discover/feed?limit=10').set('Authorization', `Bearer ${student.token}`);
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(4);
    expect(res.body.items.every((v) => v.allocationCategory === 'INTEREST')).toBe(true);
    expect(res.body.incompleteBatch).toBe(true);
    expect(res.body.depletedCategories).toEqual(expect.arrayContaining(['ENGLISH']));
    expect(res.body.allocation.englishCount).toBe(0);
  });

  test('classification: english taxonomy, difficulty mapping, and low-confidence quarantine gate', async () => {
    const grammar = classifyWithRules({ title: 'English grammar: present perfect tense', description: 'grammar lesson for beginners learning english' });
    expect(grammar.englishCategory).toBe('grammar');
    expect(grammar.englishDifficulty).toBeTruthy();
    const python = classifyWithRules({ title: 'Python lists in 45 seconds', description: 'python programming tutorial' });
    expect(python.englishCategory).toBeNull();

    const video = await seedFeedVideo({ externalId: 'classify-me', category: 'python' });
    const saved = await classifyVideo(video, { useOllama: false });
    expect(saved.video.toString()).toBe(String(video._id));
    const perm = await VideoPermission.findOne({ video: video._id });
    const low = await validateVideoForPublish({ video, permission: perm, classification: { confidence: 0.4 } });
    expect(low.recommendedStatus).toBe('NEEDS_REVIEW');
    const high = await validateVideoForPublish({ video, permission: perm, classification: { confidence: 0.9 } });
    expect(high.recommendedStatus).toBe('APPROVED');
  });

  test('auto-publish: eligible owned content passes validation with no teacher approval step', async () => {
    const video = await seedFeedVideo({ externalId: 'auto-publish-1', category: 'python' });
    await Video.updateOne({ _id: video._id }, { $set: { status: 'PENDING', pipelineStatus: 'CLASSIFIED' } });
    const fresh = await Video.findById(video._id);
    const classification = await classifyVideo(fresh, { useOllama: false });
    const validation = await validateVideoForPublish({
      video: fresh,
      permission: await VideoPermission.findOne({ video: fresh._id }),
      classification,
      shortFormCheck: { eligible: true, method: 'lingrow_studio_vertical_asset', evidence: { durationSeconds: 45 } },
    });
    expect(validation.recommendedStatus).toBe('APPROVED');
  });

  test('security: students/teachers cannot manage trusted channels; invalid IDs rejected', async () => {
    const teacher = await createTestUser({ role: 'teacher' });
    const body = { channelId: 'UC' + '3'.repeat(22), displayName: 'Nope' };
    const asStudent = await request(app).post('/api/v1/discover/admin/channels').set('Authorization', `Bearer ${student.token}`).send(body);
    expect(asStudent.status).toBe(403);
    const asTeacher = await request(app).post('/api/v1/discover/admin/channels').set('Authorization', `Bearer ${teacher.token}`).send(body);
    expect(asTeacher.status).toBe(403);
    const admin = await createTestUser({ role: 'admin' });
    const badId = await request(app).post('/api/v1/discover/admin/channels').set('Authorization', `Bearer ${admin.token}`).send({ channelId: 'not-valid', displayName: 'X' });
    expect(badId.status).toBe(400);
    const quarantineAsStudent = await request(app).get('/api/v1/discover/admin/quarantine').set('Authorization', `Bearer ${student.token}`);
    expect(quarantineAsStudent.status).toBe(403);
  });

  test('allocation: concurrent first-page requests for two students keep independent exact quotas', async () => {
    for (let i = 0; i < 12; i++) await seedFeedVideo({ externalId: `conc-int-${i}`, category: 'python' });
    for (let i = 0; i < 8; i++) await seedFeedVideo({ externalId: `conc-eng-${i}`, category: 'english', isEnglishLearning: true });
    const a = await createTestUser({ role: 'student' });
    const b = await createTestUser({ role: 'student' });
    for (const u of [a, b]) {
      await request(app).put('/api/v1/discover/interests').set('Authorization', `Bearer ${u.token}`).send({ interests: ['python'] });
    }
    const [ra, rb] = await Promise.all([
      request(app).get('/api/v1/discover/feed?limit=10').set('Authorization', `Bearer ${a.token}`),
      request(app).get('/api/v1/discover/feed?limit=10').set('Authorization', `Bearer ${b.token}`),
    ]);
    const counts = (items) => ({
      INTEREST: items.filter((v) => v.allocationCategory === 'INTEREST').length,
      ENGLISH: items.filter((v) => v.allocationCategory === 'ENGLISH').length,
    });
    expect(counts(ra.body.items)).toEqual({ INTEREST: 6, ENGLISH: 4 });
    expect(counts(rb.body.items)).toEqual({ INTEREST: 6, ENGLISH: 4 });
  });

  test('short-form boundaries: 180s passes, 181s and unknown duration never enter the strict feed', async () => {
    const at180 = await seedFeedVideo({ externalId: 'dur-180', category: 'python', durationSeconds: 180 });
    const at181 = await seedFeedVideo({ externalId: 'dur-181', category: 'python', durationSeconds: 181 });
    const perm180 = await VideoPermission.findOne({ video: at180._id });
    const perm181 = await VideoPermission.findOne({ video: at181._id });

    const v180 = await validateVideoForPublish({ video: at180, permission: perm180, classification: { confidence: 0.9 } });
    expect(v180.recommendedStatus).toBe('APPROVED');
    const v181 = await validateVideoForPublish({ video: at181, permission: perm181, classification: { confidence: 0.9 } });
    expect(v181.recommendedStatus).toBe('NEEDS_REVIEW');
    expect(v181.checks.find((c) => c.name === 'duration').passed).toBe(false);

    // Even if a >180s video were manually APPROVED, the feed gate excludes it.
    expect(await isVideoEligibleForStudentFeed(at181)).toBe(false);
    expect(await isVideoEligibleForStudentFeed(at180)).toBe(true);

    const res = await request(app).get('/api/v1/discover/feed?limit=10').set('Authorization', `Bearer ${student.token}`);
    const ids = res.body.items.map((v) => String(v._id));
    expect(ids).toContain(String(at180._id));
    expect(ids).not.toContain(String(at181._id));

    // Unavailable videos never pass validation.
    const unavail = await validateVideoForPublish({
      video: at180,
      permission: perm180,
      classification: { confidence: 0.9 },
      availabilityCheck: { available: false, reason: 'Removed by uploader' },
    });
    expect(unavail.recommendedStatus).toBe('UNAVAILABLE');
  });

  test('RSS provider capabilities: keyless discovery without Data API key', () => {
    const provider = new YouTubeRssProvider({ fetchImpl: okFetch(FEED_XML([])) });
    const caps = provider.getProviderCapabilities();
    expect(caps.requiresApiKey).toBe(false);
    expect(caps.discoveryMode).toBe('channel_rss');
    expect(provider.isConfigured()).toBe(true);
  });
});
