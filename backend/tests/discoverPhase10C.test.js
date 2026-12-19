'use strict';

/**
 * Phase 10C acceptance tests — Data API failure modes are MOCKED fetch
 * responses (no real API key exists in this environment). Live-key evidence
 * is tracked separately in PHASE_10C_YOUTUBE_API_EVIDENCE.md.
 */
const fs = require('fs');
const path = require('path');

const YouTubeProvider = require('../src/services/discover/providers/YouTubeProvider');
const { classifyYouTubeEvidence, verifyYouTubeVideo } = require('../src/services/discover/youtubeVerificationService');
const { runVerificationSweep } = require('../src/services/discover/ingestionPipeline');
const { _resetDiscoverConfigCache } = require('../src/services/discover/discoverConfig');
const { createTestUser } = require('./helpers/createUser');
const request = require('supertest');
const createApp = require('../src/app');
const app = createApp();

const CH = 'UC' + '1'.repeat(22);

function providerWithFetch(fetchImpl) {
  process.env.YOUTUBE_API_KEY = 'mock-key-not-real';
  return new YouTubeProvider({ fetchImpl });
}
const jsonRes = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

describe('Phase 10C Data API failure modes (MOCKED)', () => {
  const savedKey = process.env.YOUTUBE_API_KEY;
  afterAll(() => {
    if (savedKey === undefined) delete process.env.YOUTUBE_API_KEY; else process.env.YOUTUBE_API_KEY = savedKey;
    _resetDiscoverConfigCache();
  });

  test('HTTP 403 quota maps to QUOTA_EXCEEDED; other 403/404/429/5xx surface status without approval', async () => {
    const quota = providerWithFetch(async () => jsonRes(403, { error: { message: 'The request cannot be completed because you have exceeded your quota.' } }));
    await expect(quota.getMetadata('vid00000001')).rejects.toMatchObject({ code: 'QUOTA_EXCEEDED' });

    for (const status of [403, 404, 429, 500, 503]) {
      const p = providerWithFetch(async () => jsonRes(status, { error: { message: `err ${status}` } }));
      await expect(p.getMetadata('vid00000001')).rejects.toMatchObject({ status });
    }
  });

  test('network failure and malformed JSON body never produce metadata', async () => {
    const net = providerWithFetch(async () => { throw new Error('socket hang up'); });
    await expect(net.getMetadata('vid00000001')).rejects.toThrow(/socket hang up/);

    const malformed = providerWithFetch(async () => ({ ok: true, status: 200, json: async () => { throw new Error('Unexpected token'); } }));
    // _ytGet treats unparseable body as {} -> no items -> null metadata (-> UNAVAILABLE downstream).
    await expect(malformed.getMetadata('vid00000001')).resolves.toBeNull();
  });

  test('timeout aborts the request instead of hanging the pipeline', async () => {
    const slow = providerWithFetch((_url, opts) => new Promise((_, reject) => {
      opts.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    }));
    await expect(slow._ytGet('videos', { part: 'snippet', id: 'x' }, 60)).rejects.toThrow();
  });

  test('verifyYouTubeVideo: unconfigured provider and throwing provider both yield null (video stays quarantined)', async () => {
    const unconfigured = new YouTubeProvider({ fetchImpl: async () => jsonRes(200, { items: [] }) });
    delete process.env.YOUTUBE_API_KEY;
    expect(unconfigured.isConfigured()).toBe(false);
    await expect(verifyYouTubeVideo('vid00000001', { provider: unconfigured, trustedChannelIds: new Set([CH]) })).resolves.toBeNull();
    process.env.YOUTUBE_API_KEY = 'mock-key-not-real';

    const throwing = providerWithFetch(async () => jsonRes(500, { error: { message: 'boom' } }));
    await expect(verifyYouTubeVideo('vid00000001', { provider: throwing, trustedChannelIds: new Set([CH]) })).resolves.toBeNull();
  });

  test('evidence classification: missing embed/duration metadata never upgrades', () => {
    expect(classifyYouTubeEvidence({}, { trustedChannelIds: new Set([CH]) }).status).toBe('UNAVAILABLE');
    expect(classifyYouTubeEvidence({ embeddable: true, privacyStatus: 'public', channelId: CH }, { trustedChannelIds: new Set([CH]) }).status).toBe('UNKNOWN_DURATION');
    expect(classifyYouTubeEvidence(null, { trustedChannelIds: new Set([CH]) }).status).toBe('UNAVAILABLE');
  });

  test('verification sweep with unconfigured provider is a safe no-op', async () => {
    process.env.DISCOVER_YOUTUBE_DATA_API_ENABLED = 'true';
    _resetDiscoverConfigCache();
    try {
      const summary = await runVerificationSweep({ verificationProvider: { isConfigured: () => false, getMetadata: async () => null } });
      expect(summary.skipped).toBe(1);
      expect(summary.published).toBe(0);
    } finally {
      delete process.env.DISCOVER_YOUTUBE_DATA_API_ENABLED;
      _resetDiscoverConfigCache();
    }
  });

  test('frontend assets contain no API key material', () => {
    const feDir = path.join(__dirname, '..', '..', 'frontend', 'js');
    const files = [];
    (function walk(d) {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) files.push(p);
      }
    })(feDir);
    for (const f of files) {
      const text = fs.readFileSync(f, 'utf8');
      // The env-var NAME may appear in user-facing help text; key MATERIAL must not.
      expect(text).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
      expect(text).not.toMatch(/[?&]key=[A-Za-z0-9_-]{20,}/);
    }
  });

  test('security: student cannot trigger verification sweep', async () => {
    const student = await createTestUser({ role: 'student' });
    const res = await request(app).post('/api/v1/discover/admin/verification/run').set('Authorization', `Bearer ${student.token}`).send({});
    expect(res.status).toBe(403);
  });
});
