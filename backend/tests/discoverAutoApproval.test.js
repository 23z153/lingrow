'use strict';

/**
 * Regression tests for trusted-channel automatic approval & publishing:
 * one-time admin trust, per-channel autoApprove/autoPublish flags, manual
 * fallback, scheduler idempotence/concurrency, audit, feed visibility.
 */

const request = require('supertest');
const createApp = require('../src/app');
const { createTestUser } = require('./helpers/createUser');
const TrustedChannel = require('../src/models/discover/TrustedChannel');
const Video = require('../src/models/discover/Video');
const ContentAuditLog = require('../src/models/discover/ContentAuditLog');
const { getProvider } = require('../src/services/discover/providers/ProviderRegistry');
const { runTrustedChannelDiscoveryCycle } = require('../src/services/discover/ingestionPipeline');
const { _resetDiscoverConfigCache } = require('../src/services/discover/discoverConfig');

const app = createApp();
let seq = 0;
function uniqChannelId() {
  seq += 1;
  return 'UC' + String(seq).padStart(4, '0') + 'a'.repeat(18);
}
function uniqExt() {
  seq += 1;
  return `auto-${Date.now()}-${seq}`;
}
function candidate(channelId, over = {}) {
  return {
    sourceType: 'youtube',
    externalId: over.externalId || uniqExt(),
    topicSlug: 'english',
    rawTitle: over.title || 'Everyday English lesson',
    rawDescription: 'a short english lesson for learners',
    channelTitle: over.channelTitle || 'Test Edu Channel',
    channelId,
    durationSeconds: over.durationSeconds !== undefined ? over.durationSeconds : 60,
    aspectRatio: 'unknown',
    isVertical: false,
    embedWidth: null,
    embedHeight: null,
    language: 'en',
    thumbnailUrl: '',
    publishedAt: new Date(),
    embeddable: over.embeddable !== undefined ? over.embeddable : true,
    privacyStatus: over.privacyStatus || 'public',
    shortFormVerificationMethod: 'unverified',
    shortFormEvidence: {},
  };
}
async function makeChannel(over = {}) {
  return TrustedChannel.create({
    channelId: over.channelId || uniqChannelId(),
    displayName: over.displayName || 'Test Edu Channel',
    interestSlugs: ['english'],
    category: 'education',
    isEnglishChannel: over.isEnglishChannel !== undefined ? over.isEnglishChannel : true,
    isTrusted: over.isTrusted !== undefined ? over.isTrusted : true,
    autoApproveEnabled: Boolean(over.autoApproveEnabled),
    autoPublishEnabled: Boolean(over.autoPublishEnabled),
    isActive: over.isActive !== undefined ? over.isActive : true,
  });
}
async function runWithCandidates(candidates) {
  const provider = getProvider('youtube');
  const orig = provider.discoverUploads;
  provider.discoverUploads = async () => ({ candidates, quotaUnits: 3, uploadsPlaylistId: 'UUtest' });
  try {
    return await runTrustedChannelDiscoveryCycle({ perChannel: 5 });
  } finally {
    provider.discoverUploads = orig;
  }
}

describe('channel policy defaults & admin controls', () => {
  test('new channel defaults to manual mode (auto flags off)', async () => {
    const ch = await TrustedChannel.create({ channelId: uniqChannelId(), displayName: 'Manual First' });
    expect(ch.isTrusted).toBe(false);
    expect(ch.autoApproveEnabled).toBe(false);
    expect(ch.autoPublishEnabled).toBe(false);
    expect(ch.isActive).toBe(true);
  });

  test('admin registration marks trusted but keeps manual mode by default', async () => {
    const admin = await createTestUser({ role: 'admin', onboardingCompleted: true });
    const channelId = uniqChannelId();
    const res = await request(app)
      .post('/api/v1/discover/admin/channels')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ channelId, displayName: 'Registered Via API' });
    expect(res.status).toBe(201);
    expect(res.body.channel.isTrusted).toBe(true);
    expect(res.body.channel.autoApproveEnabled).toBe(false);
    expect(res.body.channel.autoPublishEnabled).toBe(false);
  });

  test('enabling auto-approval requires trust; disabling cascades to auto-publish with audit', async () => {
    const admin = await createTestUser({ role: 'admin', onboardingCompleted: true });
    const untrusted = await makeChannel({ isTrusted: false });
    const denied = await request(app)
      .patch(`/api/v1/discover/admin/channels/${untrusted._id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ autoApproveEnabled: true });
    expect(denied.status).toBe(400);

    const ch = await makeChannel({ autoApproveEnabled: true, autoPublishEnabled: true });
    const off = await request(app)
      .patch(`/api/v1/discover/admin/channels/${ch._id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ autoApproveEnabled: false });
    expect(off.status).toBe(200);
    expect(off.body.channel.autoApproveEnabled).toBe(false);
    expect(off.body.channel.autoPublishEnabled).toBe(false);
    const audit = await ContentAuditLog.findOne({
      action: 'SOURCE_UPDATED',
      targetId: ch.channelId,
      'details.op': 'auto_approval_disabled',
    }).lean();
    expect(audit).toBeTruthy();
    expect(audit.actorRole).toBe('admin');
  });

  test('student cannot change channel automation', async () => {
    const student = await createTestUser({ role: 'student', level: 'Beginner', onboardingCompleted: true });
    const ch = await makeChannel({});
    const res = await request(app)
      .patch(`/api/v1/discover/admin/channels/${ch._id}`)
      .set('Authorization', `Bearer ${student.token}`)
      .send({ autoApproveEnabled: true });
    expect(res.status).toBe(403);
  });
});

describe('automatic approval pipeline', () => {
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

  test('auto-approve + auto-publish: eligible short is published, audited as system, visible in feed', async () => {
    const ch = await makeChannel({ autoApproveEnabled: true, autoPublishEnabled: true });
    const cand = candidate(ch.channelId, { title: 'Greetings for beginners' });
    const summary = await runWithCandidates([cand]);
    expect(summary.approved).toBe(1);
    expect(summary.autoPublished).toBe(1);

    const video = await Video.findOne({ externalId: cand.externalId }).lean();
    expect(video.status).toBe('APPROVED');
    expect(video.pipelineStatus).toBe('PUBLISHED');
    expect(video.shortFormStatus).toBe('VERIFIED_SHORT_FORM_LEARNING_VIDEO');
    expect(video.approvedAt).toBeTruthy();
    expect(video.autoApprovedAt).toBeTruthy();
    expect(video.autoApprovalReason).toMatch(/trusted_channel:/);
    expect(video.sourceChannelId).toBe(ch.channelId);

    const autoApproved = await ContentAuditLog.findOne({ action: 'AUTO_APPROVED', targetId: String(video._id) }).lean();
    expect(autoApproved).toBeTruthy();
    expect(autoApproved.actorRole).toBe('system');
    const autoPublished = await ContentAuditLog.findOne({ action: 'AUTO_PUBLISHED', targetId: String(video._id) }).lean();
    expect(autoPublished).toBeTruthy();
    expect(autoPublished.actorRole).toBe('system');

    const fresh = await TrustedChannel.findById(ch._id).lean();
    expect(fresh.totalAutoApproved).toBe(1);
    expect(fresh.totalPublished).toBe(1);

    const student = await createTestUser({ role: 'student', level: 'Beginner', onboardingCompleted: true });
    await request(app)
      .put('/api/v1/discover/interests')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ interests: ['english'], learningGoals: ['vocabulary'] });
    const feed = await request(app)
      .get('/api/v1/discover/feed?limit=10')
      .set('Authorization', `Bearer ${student.token}`);
    expect(feed.status).toBe(200);
    expect(feed.body.items.some((v) => v.externalId === cand.externalId)).toBe(true);
  });

  test('auto-approve without auto-publish: approved but held (ELIGIBLE), invisible to students', async () => {
    const ch = await makeChannel({ autoApproveEnabled: true, autoPublishEnabled: false });
    const cand = candidate(ch.channelId, {});
    await runWithCandidates([cand]);
    const video = await Video.findOne({ externalId: cand.externalId }).lean();
    expect(video.status).toBe('APPROVED');
    expect(video.pipelineStatus).toBe('ELIGIBLE');

    const student = await createTestUser({ role: 'student', level: 'Beginner', onboardingCompleted: true });
    await request(app)
      .put('/api/v1/discover/interests')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ interests: ['english'], learningGoals: ['vocabulary'] });
    const feed = await request(app)
      .get('/api/v1/discover/feed?limit=10')
      .set('Authorization', `Bearer ${student.token}`);
    expect(feed.body.items.some((v) => v.externalId === cand.externalId)).toBe(false);
    const detail = await request(app)
      .get(`/api/v1/discover/videos/${video._id}`)
      .set('Authorization', `Bearer ${student.token}`);
    expect(detail.status).toBe(404);
  });

  test('manual mode (auto-approve off): valid video held for admin review', async () => {
    const ch = await makeChannel({ autoApproveEnabled: false, autoPublishEnabled: false });
    const cand = candidate(ch.channelId, {});
    const summary = await runWithCandidates([cand]);
    expect(summary.approved).toBe(0);
    const video = await Video.findOne({ externalId: cand.externalId }).lean();
    expect(video.status).toBe('NEEDS_REVIEW');
    expect(video.pipelineStatus).toBe('QUARANTINED');
    const fresh = await TrustedChannel.findById(ch._id).lean();
    expect(fresh.totalReview).toBe(1);
  });

  test('inactive channel is not polled', async () => {
    const ch = await makeChannel({ isActive: false, autoApproveEnabled: true, autoPublishEnabled: true });
    const cand = candidate(ch.channelId, {});
    const provider = getProvider('youtube');
    const orig = provider.discoverUploads;
    let called = false;
    provider.discoverUploads = async () => { called = true; return { candidates: [cand], quotaUnits: 3 }; };
    try {
      const summary = await runTrustedChannelDiscoveryCycle({ perChannel: 5 });
      expect(summary.channelsPolled).toBe(0);
    } finally {
      provider.discoverUploads = orig;
    }
    expect(called).toBe(false);
    expect(await Video.countDocuments({ externalId: cand.externalId })).toBe(0);
  });

  test('long-form, missing-duration, unembeddable and unsafe uploads never auto-approve', async () => {
    const ch = await makeChannel({ autoApproveEnabled: true, autoPublishEnabled: true });
    const cases = [
      candidate(ch.channelId, { durationSeconds: 900 }),
      candidate(ch.channelId, { durationSeconds: 0 }),
      candidate(ch.channelId, { embeddable: false }),
      candidate(ch.channelId, { title: 'nsfw explicit lesson' }),
    ];
    await runWithCandidates(cases);
    for (const c of cases) {
      const v = await Video.findOne({ externalId: c.externalId }).lean();
      expect(v).toBeTruthy();
      expect(v.status).not.toBe('APPROVED');
      // Honest non-published states: QUARANTINED (review), REJECTED (unsafe/
      // permission), UNAVAILABLE (unembeddable) — never PUBLISHED/ELIGIBLE.
      expect(['QUARANTINED', 'REJECTED', 'UNAVAILABLE']).toContain(v.pipelineStatus);
    }
  });

  test('duplicate uploads are idempotent across runs', async () => {
    const ch = await makeChannel({ autoApproveEnabled: true, autoPublishEnabled: true });
    const cand = candidate(ch.channelId, {});
    await runWithCandidates([cand]);
    const again = await runWithCandidates([candidate(ch.channelId, { externalId: cand.externalId })]);
    expect(again.duplicatesSkipped).toBeGreaterThanOrEqual(1);
    expect(await Video.countDocuments({ externalId: cand.externalId })).toBe(1);
  });

  test('provider failure is recorded on the channel without creating videos (bounded, non-crashing)', async () => {
    const ch = await makeChannel({ autoApproveEnabled: true, autoPublishEnabled: true });
    const cand = candidate(ch.channelId, {});
    const provider = getProvider('youtube');
    const orig = provider.discoverUploads;
    provider.discoverUploads = async () => { throw new Error('This operation was aborted'); };
    try {
      const summary = await runTrustedChannelDiscoveryCycle({ perChannel: 5 });
      expect(summary.providerErrors.length).toBeGreaterThan(0);
    } finally {
      provider.discoverUploads = orig;
    }
    const fresh = await TrustedChannel.findById(ch._id).lean();
    expect(fresh.lastError).toMatch(/aborted/);
    expect(await Video.countDocuments({ externalId: cand.externalId })).toBe(0);
  });

  test('concurrent scheduler executions do not duplicate work', async () => {
    const ch = await makeChannel({ autoApproveEnabled: true, autoPublishEnabled: true });
    const cand = candidate(ch.channelId, {});
    const provider = getProvider('youtube');
    const orig = provider.discoverUploads;
    provider.discoverUploads = async () => {
      await new Promise((r) => setTimeout(r, 250));
      return { candidates: [cand], quotaUnits: 3 };
    };
    try {
      const [a, b] = await Promise.all([
        runTrustedChannelDiscoveryCycle({ perChannel: 5 }),
        runTrustedChannelDiscoveryCycle({ perChannel: 5 }),
      ]);
      const skipped = [a, b].filter((s) => s.skipped);
      expect(skipped).toHaveLength(1);
    } finally {
      provider.discoverUploads = orig;
    }
    expect(await Video.countDocuments({ externalId: cand.externalId })).toBe(1);
  });
});
