'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const createApp = require('../src/app');
const { createTestUser } = require('./helpers/createUser');
const {
  ALLOWED_CONTEXTS,
  MAX_TEXT_LENGTH,
  createTamilTranslationService,
} = require('../src/services/tamilTranslationService');
const {
  PROVIDER_ID,
  PROVIDER_VERSION,
  createGoogleTranslationProvider,
} = require('../src/services/googleTranslationProvider');

function makeFakeProvider(overrides = {}) {
  const calls = [];
  const provider = {
    id: PROVIDER_ID,
    version: PROVIDER_VERSION,
    calls,
    isConfigured: () => true,
    async translate(text, options) {
      calls.push({ text, options });
      if (typeof overrides.impl === 'function') {
        return overrides.impl(text, options, calls.length);
      }
      return { translatedText: `TAMIL(${text})` };
    },
  };
  if (overrides.isConfigured !== undefined) provider.isConfigured = overrides.isConfigured;
  if (overrides.getConfig !== undefined) provider.getConfig = overrides.getConfig;
  if (overrides.translate !== undefined) {
    const customTranslate = overrides.translate;
    provider.translate = async (text, options) => {
      calls.push({ text, options });
      return customTranslate(text, options);
    };
  }
  return provider;
}

describe('Google Cloud Translation Advanced provider adapter (mocked transport)', () => {
  test('missing configuration makes zero auth/fetch requests and returns NOT_CONFIGURED', async () => {
    let authCalls = 0;
    let fetchCalls = 0;
    const provider = createGoogleTranslationProvider({
      env: {},
      resolveCredentialPath: () => null,
      authFactory: () => {
        authCalls += 1;
        throw new Error('auth should not be constructed');
      },
      fetchImpl: async () => {
        fetchCalls += 1;
        throw new Error('fetch should not run');
      },
    });

    expect(provider.getConfig().configured).toBe(false);
    expect(provider.isConfigured()).toBe(false);
    await expect(provider.translate('Hello')).rejects.toMatchObject({ code: 'TRANSLATION_NOT_CONFIGURED' });
    expect(authCalls).toBe(0);
    expect(fetchCalls).toBe(0);
  });

  test('missing credential file or invalid project/location stays unconfigured with zero network calls', async () => {
    const missingFile = path.join(os.tmpdir(), `lingrow-missing-${Date.now()}.json`);
    let fetchCalls = 0;
    let authCalls = 0;
    const provider = createGoogleTranslationProvider({
      env: {
        GOOGLE_CLOUD_PROJECT_ID: 'lingrow-test-project',
        GOOGLE_APPLICATION_CREDENTIALS: missingFile,
      },
      authFactory: () => {
        authCalls += 1;
        return {};
      },
      fetchImpl: async () => {
        fetchCalls += 1;
        return { ok: true };
      },
    });
    await expect(provider.translate('Hello')).rejects.toMatchObject({ code: 'TRANSLATION_NOT_CONFIGURED' });
    expect(authCalls).toBe(0);
    expect(fetchCalls).toBe(0);

    const badLocation = createGoogleTranslationProvider({
      env: {
        GOOGLE_CLOUD_PROJECT_ID: 'lingrow-test-project',
        GOOGLE_CLOUD_LOCATION: 'bad/location',
        GOOGLE_APPLICATION_CREDENTIALS: missingFile,
      },
      resolveCredentialPath: () => missingFile,
      authFactory: () => { authCalls += 1; return {}; },
      fetchImpl: async () => { fetchCalls += 1; return { ok: true }; },
    });
    expect(badLocation.isConfigured()).toBe(false);

    const badProject = createGoogleTranslationProvider({
      env: {
        GOOGLE_CLOUD_PROJECT_ID: 'bad/project id',
        GOOGLE_CLOUD_LOCATION: 'global',
        GOOGLE_APPLICATION_CREDENTIALS: missingFile,
      },
      resolveCredentialPath: () => missingFile,
      authFactory: () => { authCalls += 1; return {}; },
      fetchImpl: async () => { fetchCalls += 1; return { ok: true }; },
    });
    expect(badProject.isConfigured()).toBe(false);
    expect(authCalls).toBe(0);
    expect(fetchCalls).toBe(0);
  });

  test('configured provider calls the official v3 REST endpoint with fixed en->ta text/plain body and no learner data', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lingrow-creds-'));
    const credPath = path.join(tmpDir, 'adc.json');
    fs.writeFileSync(credPath, JSON.stringify({ type: 'authorized_user', client_id: 'test-client' }));

    const fetchCalls = [];
    const authCalls = [];
    const provider = createGoogleTranslationProvider({
      env: {
        GOOGLE_CLOUD_PROJECT_ID: 'lingrow-test-project',
        GOOGLE_CLOUD_LOCATION: 'global',
        GOOGLE_APPLICATION_CREDENTIALS: credPath,
      },
      authFactory: (opts) => {
        authCalls.push(opts);
        return {
          async getClient() {
            return { async getAccessToken() { return { token: 'mock-access-token' }; } };
          },
        };
      },
      fetchImpl: async (url, init) => {
        fetchCalls.push({ url, init, body: JSON.parse(init.body) });
        return {
          ok: true,
          status: 200,
          async json() { return { translations: [{ translatedText: 'வணக்கம்' }] }; },
        };
      },
    });

    try {
      expect(provider.isConfigured()).toBe(true);
      const result = await provider.translate('Hello');
      expect(result.translatedText).toBe('வணக்கம்');
      expect(result.sourceLanguage).toBe('en');
      expect(result.targetLanguage).toBe('ta');
      expect(authCalls).toEqual([{ scopes: ['https://www.googleapis.com/auth/cloud-translation'], keyFile: credPath }]);
      expect(fetchCalls).toHaveLength(1);
      expect(fetchCalls[0].url).toBe('https://translation.googleapis.com/v3/projects/lingrow-test-project/locations/global:translateText');
      expect(fetchCalls[0].init.method).toBe('POST');
      expect(fetchCalls[0].init.headers.Authorization).toBe('Bearer mock-access-token');
      expect(fetchCalls[0].body).toEqual({
        contents: ['Hello'],
        mimeType: 'text/plain',
        sourceLanguageCode: 'en',
        targetLanguageCode: 'ta',
      });
      expect(JSON.stringify(fetchCalls[0].body)).not.toMatch(/test@example|password|token|context/i);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('non-OK provider response maps to safe TRANSLATION_UNAVAILABLE without leaking provider body', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lingrow-creds-err-'));
    const credPath = path.join(tmpDir, 'adc.json');
    fs.writeFileSync(credPath, JSON.stringify({ type: 'authorized_user' }));
    const configured = createGoogleTranslationProvider({
      env: { GOOGLE_CLOUD_PROJECT_ID: 'lingrow-test-project', GOOGLE_APPLICATION_CREDENTIALS: credPath },
      authFactory: () => ({
        async getClient() { return { async getAccessToken() { return { token: 'mock-token' }; } }; },
      }),
      fetchImpl: async () => ({ ok: false, status: 403, body: { cancel: async () => {} } }),
      timeoutMs: 500,
    });
    try {
      await expect(configured.translate('Hello')).rejects.toMatchObject({
        code: 'TRANSLATION_UNAVAILABLE',
        providerStatus: 403,
      });
      // The rejected error must not contain the raw upstream response text.
      await configured.translate('Hello').catch((err) => {
        expect(err.message).not.toContain('mock-token');
        expect(err.message).not.toContain('credential');
      });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  test('timeout maps to TRANSLATION_TIMEOUT and aborts the in-flight fetch', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lingrow-creds-timeout-'));
    const credPath = path.join(tmpDir, 'adc.json');
    fs.writeFileSync(credPath, JSON.stringify({ type: 'authorized_user' }));
    let aborted = false;
    let fetchCalled = 0;
    const provider = createGoogleTranslationProvider({
      env: { GOOGLE_CLOUD_PROJECT_ID: 'lingrow-test-project', GOOGLE_APPLICATION_CREDENTIALS: credPath },
      authFactory: () => ({
        async getClient() { return { async getAccessToken() { return { token: 'mock-token' }; } }; },
      }),
      fetchImpl: (url, init) => new Promise((resolve, reject) => {
        fetchCalled += 1;
        init.signal.addEventListener('abort', () => {
          aborted = true;
          const err = new Error('aborted');
          err.name = 'AbortError';
          reject(err);
        });
      }),
      timeoutMs: 25,
    });
    try {
      await expect(provider.translate('Slow text')).rejects.toMatchObject({ code: 'TRANSLATION_TIMEOUT' });
      expect(fetchCalled).toBe(1);
      expect(aborted).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Tamil translation service (mocked provider)', () => {
  test('validates empty, non-string, oversized and control-character input without calling the provider', async () => {
    const provider = makeFakeProvider();
    const service = createTamilTranslationService({ provider });

    const invalidInputs = [
      null,
      [],
      {},
      { text: '' },
      { text: '   ' },
      { text: 123 },
      { text: 'x'.repeat(MAX_TEXT_LENGTH + 1) },
      { text: 'bad\u0000text' },
      { text: 'Hello', context: '' },
      { text: 'Hello', context: 'not-a-context' },
      { text: 'Hello', context: 42 },
      { text: 'Hello', context: 'x'.repeat(65) },
    ];

    for (const input of invalidInputs) {
      await expect(service.translateText(input)).rejects.toMatchObject({ code: expect.stringMatching(/^INVALID_/) });
    }
    expect(provider.calls).toHaveLength(0);

    const acceptedContexts = await Promise.all(
      ALLOWED_CONTEXTS.slice(0, 4).map((context, i) => service.translateText({ text: `Accepted ${i}`, context }))
    );
    expect(acceptedContexts.every((r) => r.language === 'ta')).toBe(true);
    expect(provider.calls).toHaveLength(4);
  });

  test('calls provider and returns a Tamil response; output is returned as plain text (including HTML/script-like strings)', async () => {
    const payload = '<script>alert("x")</script><img src=x onerror=alert(1)>';
    const provider = makeFakeProvider({ impl: async () => ({ translatedText: payload }) });
    const service = createTamilTranslationService({ provider });

    const result = await service.translateText({ text: 'Hello', context: 'grammar_title' });
    expect(result).toMatchObject({
      language: 'ta',
      text: payload,
      provider: PROVIDER_ID,
      providerVersion: PROVIDER_VERSION,
      cached: false,
    });
    expect(provider.calls).toHaveLength(1);
    expect(provider.calls[0]).toEqual({
      text: 'Hello',
      options: { sourceLanguage: 'en', targetLanguage: 'ta' },
    });
    expect(JSON.stringify(provider.calls[0])).not.toMatch(/grammar_title|password|email|token/i);
  });

  test('cache reuses successful translations across normalization/context differences and respects context separation', async () => {
    const provider = makeFakeProvider();
    const service = createTamilTranslationService({ provider });

    const first = await service.translateText({ text: '  Hello\r\nworld  ', context: 'grammar_rule' });
    const second = await service.translateText({ text: 'Hello\nworld', context: 'grammar_rule' });
    expect(first.cached).toBe(false);
    expect(second.cached).toBe(true);
    expect(second.text).toBe(first.text);
    expect(provider.calls).toHaveLength(1);

    const differentContext = await service.translateText({ text: 'Hello\nworld', context: 'grammar_title' });
    expect(differentContext.cached).toBe(false);
    expect(provider.calls).toHaveLength(2);
    expect(service.getCacheSize()).toBe(2);
  });

  test('cache is bounded and TTL expiry forces a fresh provider call', async () => {
    let clock = 1000;
    const provider = makeFakeProvider();
    const service = createTamilTranslationService({
      provider,
      maxEntries: 2,
      ttlMs: 100,
      now: () => clock,
    });

    await service.translateText({ text: 'One' });
    await service.translateText({ text: 'Two' });
    await service.translateText({ text: 'Three' });
    expect(service.getCacheSize()).toBe(2);

    // One was evicted (bounded LRU), so it calls the provider again.
    await service.translateText({ text: 'One' });
    expect(provider.calls).toHaveLength(4);

    // Two is still within TTL; moving clock beyond TTL expires it.
    clock += 101;
    await service.translateText({ text: 'Two' });
    expect(provider.calls).toHaveLength(5);
    expect(service.getCacheSize()).toBeLessThanOrEqual(2);
  });

  test('coalesces duplicate concurrent requests into one provider call', async () => {
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    let providerCalls = 0;
    const provider = makeFakeProvider({
      translate: async (text, options) => {
        providerCalls += 1;
        await gate;
        return { translatedText: `Tamil:${text}` };
      },
    });
    const service = createTamilTranslationService({ provider });

    const p1 = service.translateText({ text: 'Concurrent text', context: 'grammar_rule' });
    const p2 = service.translateText({ text: 'Concurrent text', context: 'grammar_rule' });
    await Promise.resolve();
    release();
    const [r1, r2] = await Promise.all([p1, p2]);

    expect(providerCalls).toBe(1);
    expect(provider.calls).toHaveLength(1);
    expect(r1.text).toBe('Tamil:Concurrent text');
    expect(r2.text).toBe('Tamil:Concurrent text');
    expect([r1.coalesced, r2.coalesced].filter(Boolean)).toHaveLength(1);
    expect(service.getInFlightCount()).toBe(0);
  });

  test('provider failures are not cached; a retry can succeed', async () => {
    let attempt = 0;
    const provider = makeFakeProvider({
      impl: async () => {
        attempt += 1;
        if (attempt === 1) throw new Error('upstream secret raw error');
        return { translatedText: 'மீண்டும் முயற்சி' };
      },
    });
    const service = createTamilTranslationService({ provider });

    const first = await service.translateText({ text: 'Retry me', context: 'vocab_meaning' }).catch((err) => err);
    expect(first.code).toBe('TRANSLATION_UNAVAILABLE');
    expect(first.message).not.toContain('upstream secret');
    expect(service.getCacheSize()).toBe(0);
    expect(service.getInFlightCount()).toBe(0);

    const second = await service.translateText({ text: 'Retry me', context: 'vocab_meaning' });
    expect(second.text).toBe('மீண்டும் முயற்சி');
    expect(second.cached).toBe(false);
    expect(provider.calls).toHaveLength(2);
  });

  test('empty provider output is treated as failure and never cached', async () => {
    let attempt = 0;
    const provider = makeFakeProvider({
      impl: async () => {
        attempt += 1;
        return attempt === 1 ? { translatedText: '   ' } : { translatedText: 'சரி' };
      },
    });
    const service = createTamilTranslationService({ provider });
    await expect(service.translateText({ text: 'Empty output' })).rejects.toMatchObject({ code: 'TRANSLATION_UNAVAILABLE' });
    expect(service.getCacheSize()).toBe(0);
    const retry = await service.translateText({ text: 'Empty output' });
    expect(retry.text).toBe('சரி');
  });

  test('unconfigured provider returns NOT_CONFIGURED, makes zero provider calls and does not use cache', async () => {
    let configured = true;
    const provider = makeFakeProvider({ isConfigured: () => configured });
    const service = createTamilTranslationService({ provider });

    const first = await service.translateText({ text: 'Configured text' });
    expect(first.text).toBe('TAMIL(Configured text)');
    expect(provider.calls).toHaveLength(1);

    configured = false;
    const err = await service.translateText({ text: 'Configured text' }).catch((e) => e);
    expect(err.code).toBe('TRANSLATION_NOT_CONFIGURED');
    expect(provider.calls).toHaveLength(1);
  });

  test('timeout error from provider maps to TRANSLATION_TIMEOUT', async () => {
    const provider = makeFakeProvider({
      translate: async () => {
        const err = new Error('raw timeout details');
        err.code = 'TRANSLATION_TIMEOUT';
        throw err;
      },
    });
    const service = createTamilTranslationService({ provider });
    const err = await service.translateText({ text: 'Timeout' }).catch((e) => e);
    expect(err.code).toBe('TRANSLATION_TIMEOUT');
    expect(err.message).not.toContain('raw timeout');
  });
});

describe('POST /api/translate/ta route (authenticated, mocked provider)', () => {
  let student;
  let provider;
  let service;

  beforeEach(async () => {
    student = await createTestUser({
      name: 'Translation Student',
      role: 'student',
      level: 'Beginner',
      onboardingCompleted: true,
    });
    provider = makeFakeProvider();
    service = createTamilTranslationService({ provider });
  });

  function buildApp(overrides = {}) {
    return createApp({
      tamilTranslationService: overrides.service || service,
      tamilTranslationRateLimit: overrides.rateLimit || { max: 100, windowMs: 60000 },
    });
  }

  test('rejects unauthenticated requests before exposing configuration or calling the provider', async () => {
    const app = buildApp();
    const res = await request(app)
      .post('/api/translate/ta')
      .send({ text: 'Hello', context: 'grammar_title' });
    expect(res.status).toBe(401);
    expect(provider.calls).toHaveLength(0);
    expect(JSON.stringify(res.body)).not.toMatch(/GOOGLE_CLOUD|project|credential|provider/i);
  });

  test('rejects non-onboarded students and does not call the provider', async () => {
    const app = buildApp();
    const pendingStudent = await createTestUser({
      name: 'Pending Student',
      role: 'student',
      level: 'Beginner',
      onboardingCompleted: false,
    });
    const res = await request(app)
      .post('/api/translate/ta')
      .set('Authorization', `Bearer ${pendingStudent.token}`)
      .send({ text: 'Hello' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ONBOARDING_REQUIRED');
    expect(provider.calls).toHaveLength(0);
  });

  test('success returns only language + text, fixed Tamil target, and ignores attempted target/source overrides', async () => {
    const app = buildApp();
    const res = await request(app)
      .post('/api/translate/ta')
      .set('Authorization', `Bearer ${student.token}`)
      .send({
        text: 'What is a sentence?',
        context: 'grammar_title',
        target: 'fr',
        targetLanguageCode: 'fr',
        sourceLanguageCode: 'ta',
        userId: 'someone-else',
        answer: 'student private answer',
      });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ language: 'ta', text: 'TAMIL(What is a sentence?)' });
    expect(Object.keys(res.body).sort()).toEqual(['language', 'text']);
    expect(provider.calls).toHaveLength(1);
    expect(provider.calls[0]).toEqual({
      text: 'What is a sentence?',
      options: { sourceLanguage: 'en', targetLanguage: 'ta' },
    });
    expect(JSON.stringify(provider.calls[0])).not.toMatch(/student private answer|someone-else|fr/);
  });

  test('cache hit through the route makes only one provider call', async () => {
    const app = buildApp();
    for (let i = 0; i < 2; i += 1) {
      const res = await request(app)
        .post('/api/translate/ta')
        .set('Authorization', `Bearer ${student.token}`)
        .send({ text: 'Repeatable rule', context: 'grammar_rule' });
      expect(res.status).toBe(200);
      expect(res.body.text).toBe('TAMIL(Repeatable rule)');
    }
    expect(provider.calls).toHaveLength(1);
  });

  test('concurrent duplicate route requests coalesce to one provider call', async () => {
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    let calls = 0;
    const slowProvider = makeFakeProvider({
      translate: async (text) => {
        calls += 1;
        await gate;
        return { translatedText: `Tamil:${text}` };
      },
    });
    const app = buildApp({ service: createTamilTranslationService({ provider: slowProvider }) });

    const p1 = request(app)
      .post('/api/translate/ta')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ text: 'Same concurrent text', context: 'vocab_example' });
    const p2 = request(app)
      .post('/api/translate/ta')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ text: 'Same concurrent text', context: 'vocab_example' });
    await new Promise((resolve) => setTimeout(resolve, 50));
    release();
    const [res1, res2] = await Promise.all([p1, p2]);
    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(res1.body).toEqual({ language: 'ta', text: 'Tamil:Same concurrent text' });
    expect(res2.body).toEqual({ language: 'ta', text: 'Tamil:Same concurrent text' });
    expect(calls).toBe(1);
  });

  test('rejects empty, non-string, oversized input and invalid contexts with 400 and zero provider calls', async () => {
    const app = buildApp();
    const badBodies = [
      {},
      { text: '' },
      { text: '   ' },
      { text: ['not', 'string'] },
      { text: 'x'.repeat(MAX_TEXT_LENGTH + 1) },
      { text: 'Bad\u0000control' },
      { text: 'Hello', context: '' },
      { text: 'Hello', context: 'invalid_context' },
      { text: 'Hello', context: 'x'.repeat(65) },
    ];
    for (const body of badBodies) {
      const res = await request(app)
        .post('/api/translate/ta')
        .set('Authorization', `Bearer ${student.token}`)
        .send(body);
      expect(res.status).toBe(400);
      expect(['INVALID_INPUT', 'INVALID_CONTEXT']).toContain(res.body.code);
    }
    expect(provider.calls).toHaveLength(0);
  });

  test('missing configuration returns clean 503 unavailable with zero provider translate calls', async () => {
    const unconfiguredProvider = makeFakeProvider({ isConfigured: () => false });
    const app = buildApp({ service: createTamilTranslationService({ provider: unconfiguredProvider }) });
    const res = await request(app)
      .post('/api/translate/ta')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ text: 'Hello', context: 'grammar_title' });
    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      error: 'Tamil translation is not configured right now.',
      code: 'TRANSLATION_NOT_CONFIGURED',
    });
    expect(unconfiguredProvider.calls).toHaveLength(0);
    expect(JSON.stringify(res.body)).not.toMatch(/GOOGLE_CLOUD|GOOGLE_APPLICATION|projectId|credentialPath/i);
  });

  test('provider failure returns safe 503 without provider internals and is not cached', async () => {
    let attempt = 0;
    const flakyProvider = makeFakeProvider({
      impl: async () => {
        attempt += 1;
        if (attempt === 1) throw new Error('provider-secret-details raw upstream body');
        return { translatedText: 'வெற்றி' };
      },
    });
    const app = buildApp({ service: createTamilTranslationService({ provider: flakyProvider }) });

    const first = await request(app)
      .post('/api/translate/ta')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ text: 'Failure text', context: 'grammar_explanation' });
    expect(first.status).toBe(503);
    expect(first.body).toEqual({
      error: 'Tamil translation is temporarily unavailable. Please try again.',
      code: 'TRANSLATION_UNAVAILABLE',
    });
    expect(JSON.stringify(first.body)).not.toContain('provider-secret');
    expect(JSON.stringify(first.body)).not.toContain('upstream');

    const second = await request(app)
      .post('/api/translate/ta')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ text: 'Failure text', context: 'grammar_explanation' });
    expect(second.status).toBe(200);
    expect(second.body).toEqual({ language: 'ta', text: 'வெற்றி' });
    expect(flakyProvider.calls).toHaveLength(2);
  });

  test('provider timeout maps to 504 with safe code', async () => {
    const timeoutService = {
      async translateText() {
        const err = new Error('raw internal timeout');
        err.code = 'TRANSLATION_TIMEOUT';
        throw err;
      },
    };
    const app = buildApp({ service: timeoutService });
    const res = await request(app)
      .post('/api/translate/ta')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ text: 'Timeout text' });
    expect(res.status).toBe(504);
    expect(res.body.code).toBe('TRANSLATION_TIMEOUT');
    expect(JSON.stringify(res.body)).not.toContain('raw internal');
  });

  test('unexpected internal service error is mapped to generic 503 without leaking message', async () => {
    const brokenService = {
      async translateText() {
        throw new Error('SECRET_INTERNAL_STACK_DETAILS');
      },
    };
    const app = buildApp({ service: brokenService });
    const res = await request(app)
      .post('/api/translate/ta')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ text: 'Any text' });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('TRANSLATION_UNAVAILABLE');
    expect(JSON.stringify(res.body)).not.toContain('SECRET_INTERNAL');
  });

  test('rate limit rejects excess requests with safe 429 and does not call provider past limit', async () => {
    const app = buildApp({ rateLimit: { max: 2, windowMs: 60000 } });
    const send = (text) => request(app)
      .post('/api/translate/ta')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ text, context: 'grammar_title' });

    expect((await send('One')).status).toBe(200);
    expect((await send('Two')).status).toBe(200);
    const third = await send('Three');
    expect(third.status).toBe(429);
    expect(third.body).toEqual({
      error: 'Too many translation requests. Please wait and try again.',
      code: 'RATE_LIMITED',
    });
    expect(provider.calls).toHaveLength(2);
  });

  test('HTML/script-like provider output is returned as JSON text for text-only client rendering', async () => {
    const htmlProvider = makeFakeProvider({
      impl: async () => ({ translatedText: '<img src=x onerror=alert(1)> <script>alert(2)</script>' }),
    });
    const app = buildApp({ service: createTamilTranslationService({ provider: htmlProvider }) });
    const res = await request(app)
      .post('/api/translate/ta')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ text: 'Hello', context: 'grammar_title' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      language: 'ta',
      text: '<img src=x onerror=alert(1)> <script>alert(2)</script>',
    });
    expect(res.headers['content-type']).toMatch(/application\/json/);
  });
});
