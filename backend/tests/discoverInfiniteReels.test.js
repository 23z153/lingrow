'use strict';

/**
 * Regression tests for continuous infinite-reel discovery scaling:
 * - YouTubeProvider.discoverUploads multi-page pagination + onPage checkpointing.
 * - Trusted discovery checkpoint persistence/resume + quota exhaustion gate.
 * - Feed draining beyond 70/150 records with cumulative 60:40.
 */

const request = require('supertest');
const createApp = require('../src/app');
const { createTestUser } = require('./helpers/createUser');
const TrustedChannel = require('../src/models/discover/TrustedChannel');
const Video = require('../src/models/discover/Video');
const VideoPermission = require('../src/models/discover/VideoPermission');
const VideoSource = require('../src/models/discover/VideoSource');
const YouTubeProvider = require('../src/services/discover/providers/YouTubeProvider');
const { getProvider } = require('../src/services/discover/providers/ProviderRegistry');
const { runTrustedChannelDiscoveryCycle } = require('../src/services/discover/ingestionPipeline');
const { _resetDiscoverConfigCache } = require('../src/services/discover/discoverConfig');

const app = createApp();
let seq = 1000;
function uniqChannelId() { seq += 1; return 'UC' + String(seq).padStart(4, '0') + 'b'.repeat(18); }
function uniqExt() { seq += 1; return `inf-${Date.now()}-${seq}`; }

function pageFetch(pages) {
  // pages: [{items:[ids], nextPageToken?}]
  return async (url) => {
    const u = new URL(String(url));
    const ep = u.pathname.split('/').pop();
    if (ep === 'channels') {
      return { ok: true, status: 200, json: async () => ({ items: [{ id: 'UCx', snippet: { title: 'Chan' }, contentDetails: { relatedPlaylists: { uploads: 'UUPL' } } }] }) };
    }
    if (ep === 'playlistItems') {
      const token = u.searchParams.get('pageToken') || '';
      const page = token === 'PAGE2' ? pages[1] : pages[0];
      return {
        ok: true, status: 200,
        json: async () => ({
          items: (page.items || []).map((id) => ({ snippet: { resourceId: { videoId: id } } })),
          ...(page.nextPageToken ? { nextPageToken: page.nextPageToken } : {}),
        }),
      };
    }
    if (ep === 'videos') {
      const ids = (u.searchParams.get('id') || '').split(',').filter(Boolean);
      return {
        ok: true, status: 200,
        json: async () => ({
          items: ids.map((id) => ({
            id,
            snippet: { title: `Lesson ${id}`, description: 'english lesson', channelTitle: 'Chan', channelId: 'UCchanchanchanchanchan1', publishedAt: '2026-12-16T00:00:00Z', thumbnails: {} },
            contentDetails: { duration: 'PT45S' },
            status: { embeddable: true, privacyStatus: 'public' },
            player: {},
          })),
        }),
      };
    }
    throw new Error('unexpected ' + ep);
  };
}

describe('YouTubeProvider multi-page uploads discovery', () => {
  test('follows nextPageToken across pages, batches metadata, reports checkpoint callbacks', async () => {
    process.env.YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY || 'test-key';
    const provider = new YouTubeProvider({
      fetchImpl: pageFetch([
        { items: ['page1vid001', 'page1vid002'], nextPageToken: 'PAGE2' },
        { items: ['page2vid001'] },
      ]),
    });
    const seen = [];
    const out = await provider.discoverUploads('UC' + 'a'.repeat(22), {
      topicSlug: 'english',
      maxResults: 50,
      maxPages: 5,
      onPage: async (p) => seen.push(p),
    });
    expect(out.candidates.map((c) => c.externalId)).toEqual(['page1vid001', 'page1vid002', 'page2vid001']);
    expect(out.exhausted).toBe(true);
    expect(out.nextPageToken).toBe('');
    expect(out.pagesProcessed).toBe(2);
    // channels(1) + playlistItems x2 (2) + videos x2 (2)
    expect(out.quotaUnits).toBe(5);
    expect(seen).toHaveLength(2);
    expect(seen[0].nextPageToken).toBe('PAGE2');
    expect(seen[1].exhausted).toBe(true);
  });

  test('respects maxPages budget and returns resumable token', async () => {
    process.env.YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY || 'test-key';
    const provider = new YouTubeProvider({
      fetchImpl: pageFetch([
        { items: ['onlypage001'], nextPageToken: 'PAGE2' },
        { items: ['onlypage002'] },
      ]),
    });
    const out = await provider.discoverUploads('UC' + 'a'.repeat(22), { maxPages: 1 });
    expect(out.candidates.map((c) => c.externalId)).toEqual(['onlypage001']);
    expect(out.exhausted).toBe(false);
    expect(out.nextPageToken).toBe('PAGE2');
    expect(out.pagesProcessed).toBe(1);
  });

  test('starting from a checkpoint token resumes at that page', async () => {
    process.env.YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY || 'test-key';
    const provider = new YouTubeProvider({
      fetchImpl: pageFetch([
        { items: ['firstpage01'], nextPageToken: 'PAGE2' },
        { items: ['secondpage1'] },
      ]),
    });
    const out = await provider.discoverUploads('UC' + 'a'.repeat(22), { pageToken: 'PAGE2', maxPages: 5 });
    expect(out.candidates.map((c) => c.externalId)).toEqual(['secondpage1']);
    expect(out.exhausted).toBe(true);
  });
});

describe('trusted discovery checkpoint + quota gates', () => {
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

  function cand(channelId, externalId) {
    return {
      sourceType: 'youtube', externalId, topicSlug: 'english',
      rawTitle: 'Checkpoint lesson', rawDescription: 'english lesson',
      channelTitle: 'Chan', channelId, durationSeconds: 45,
      aspectRatio: 'unknown', isVertical: false, embedWidth: null, embedHeight: null,
      language: 'en', thumbnailUrl: '', publishedAt: new Date(),
      embeddable: true, privacyStatus: 'public',
      shortFormVerificationMethod: 'unverified', shortFormEvidence: {},
    };
  }

  test('checkpoint token persists on the channel and resumes next run', async () => {
    const ch = await TrustedChannel.create({
      channelId: uniqChannelId(), displayName: 'Checkpoint Chan', interestSlugs: ['english'],
      isEnglishChannel: true, isTrusted: true, autoApproveEnabled: true, autoPublishEnabled: true,
    });
    const provider = getProvider('youtube');
    const orig = provider.discoverUploads;
    const receivedTokens = [];
    provider.discoverUploads = async (cid, opts) => {
      receivedTokens.push(opts.pageToken || '');
      if (!opts.pageToken) {
        return { candidates: [cand(cid, uniqExt())], quotaUnits: 3, uploadsPlaylistId: 'UUckpt', nextPageToken: 'TOK2', exhausted: false, pagesProcessed: 1 };
      }
      return { candidates: [cand(cid, uniqExt())], quotaUnits: 2, uploadsPlaylistId: 'UUckpt', nextPageToken: '', exhausted: true, pagesProcessed: 1 };
    };
    try {
      const run1 = await runTrustedChannelDiscoveryCycle({ perChannel: 50, maxPages: 1, channelIds: [ch.channelId] });
      expect(run1.newCandidates).toBe(1);
      const mid = await TrustedChannel.findById(ch._id).lean();
      expect(mid.uploadsCheckpointToken).toBe('TOK2');
      expect(mid.uploadsPlaylistId).toBe('UUckpt');

      const run2 = await runTrustedChannelDiscoveryCycle({ perChannel: 50, maxPages: 1, channelIds: [ch.channelId] });
      expect(run2.newCandidates).toBe(1);
      const done = await TrustedChannel.findById(ch._id).lean();
      expect(done.uploadsCheckpointToken).toBe('');
    } finally {
      provider.discoverUploads = orig;
    }
    expect(receivedTokens).toEqual(['', 'TOK2']);
  });

  test('quota budget exhaustion pauses trusted discovery without provider calls', async () => {
    const ch = await TrustedChannel.create({
      channelId: uniqChannelId(), displayName: 'Quota Chan', interestSlugs: ['english'],
      isEnglishChannel: true, isTrusted: true, autoApproveEnabled: true, autoPublishEnabled: true,
    });
    await VideoSource.findOneAndUpdate(
      { sourceType: 'youtube' },
      { $set: { quotaUsedToday: 99999, quotaResetAt: new Date(Date.now() + 3600000), dailyQuotaLimit: 10000 } },
      { upsert: true, setDefaultsOnInsert: true }
    );
    const provider = getProvider('youtube');
    const orig = provider.discoverUploads;
    let called = false;
    provider.discoverUploads = async () => { called = true; return { candidates: [], quotaUnits: 0 }; };
    try {
      const summary = await runTrustedChannelDiscoveryCycle({ perChannel: 50, channelIds: [ch.channelId] });
      expect(summary.quotaExhausted).toBe(true);
      expect(summary.newCandidates).toBe(0);
    } finally {
      provider.discoverUploads = orig;
    }
    expect(called).toBe(false);
  });
});

describe('large feed pagination beyond 70/150 records', () => {
  test('drains 170 eligible videos uniquely with cumulative 60:40 for first 150', async () => {
    const student = await createTestUser({ role: 'student', level: 'Beginner', onboardingCompleted: true });
    await request(app)
      .put('/api/v1/discover/interests')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ interests: ['python'], learningGoals: ['vocabulary'] });

    async function seed({ externalId, category, isEnglishLearning }) {
      const video = await Video.create({
        sourceType: 'lingrow', externalId, status: 'APPROVED', pipelineStatus: 'PUBLISHED',
        shortFormStatus: 'VERIFIED_SHORT', allocationCategory: isEnglishLearning ? 'ENGLISH' : 'INTEREST',
        orientationVerified: true, playbackType: 'html5_video',
        playbackRef: `https://example.com/media/${externalId}.mp4`,
        title: `Video ${externalId}`, description: 'educational short', durationSeconds: 45,
        aspectRatio: '9:16', isVertical: true, language: 'en',
        mainCategory: category, subcategories: [category], isEnglishLearning, englishLevel: 'B1',
      });
      await VideoPermission.create({
        video: video._id, sourceType: 'lingrow', permissionVerified: true, embedAllowed: true,
        shortFormVerified: true, shortFormVerificationMethod: 'lingrow_studio_vertical_asset', licenseType: 'lingrow_owned',
      });
    }
    for (let i = 0; i < 102; i += 1) await seed({ externalId: `big-int-${i}`, category: 'python', isEnglishLearning: false });
    for (let i = 0; i < 68; i += 1) await seed({ externalId: `big-eng-${i}`, category: 'english', isEnglishLearning: true });

    const all = [];
    let cursor = null;
    let pages = 0;
    do {
      const page = await request(app)
        .get(`/api/v1/discover/feed?limit=50${cursor ? `&cursor=${cursor}` : ''}`)
        .set('Authorization', `Bearer ${student.token}`);
      expect(page.status).toBe(200);
      pages += 1;
      all.push(...page.body.items);
      cursor = page.body.hasMore ? page.body.nextCursor : null;
      expect(pages).toBeLessThan(10);
    } while (cursor);

    expect(all).toHaveLength(170);
    expect(new Set(all.map((v) => String(v._id))).size).toBe(170);
    const first150 = all.slice(0, 150);
    expect(first150.filter((v) => v.allocationCategory === 'INTEREST')).toHaveLength(90);
    expect(first150.filter((v) => v.allocationCategory === 'ENGLISH')).toHaveLength(60);
  });
});
