'use strict';

/**
 * Real IndicTrans2 integration tests (real local FastAPI model service).
 *
 * Skipped unless explicitly enabled:
 *
 *   RUN_INDICTRANS2_REAL_TESTS=1 \
 *   INDICTRANS2_SERVICE_URL=http://127.0.0.1:8001 \
 *   npx vitest run tests/indictrans2.real.test.js
 *
 * These tests perform real GPU/CPU model inference through the local service;
 * they never call Google and never download model weights.
 */

const request = require('supertest');
const createApp = require('../src/app');
const { createTestUser } = require('./helpers/createUser');
const {
  createIndicTrans2TranslationProvider,
} = require('../src/services/indictrans2TranslationProvider');
const {
  createTranslationProviderSelector,
} = require('../src/services/translationProvider');
const {
  createTamilTranslationService,
} = require('../src/services/tamilTranslationService');

const RUN_REAL = process.env.RUN_INDICTRANS2_REAL_TESTS === '1';
const describeReal = RUN_REAL ? describe : describe.skip;
const TAMIL_PATTERN = /[\u0B80-\u0BFF]/;

const SERVICE_URL = process.env.INDICTRANS2_SERVICE_URL || 'http://127.0.0.1:8001';

describeReal('IndicTrans2 real local service integration', () => {
  test('provider calls the live local service and returns real Tamil output', async () => {
    const provider = createIndicTrans2TranslationProvider({
      env: { INDICTRANS2_SERVICE_URL: SERVICE_URL },
      timeoutMs: 60000,
    });
    expect(provider.isConfigured()).toBe(true);
    const started = Date.now();
    const result = await provider.translate(
      'Education is the most powerful tool for changing the world.'
    );
    const elapsedMs = Date.now() - started;
    console.log('[real-provider]', JSON.stringify({ elapsedMs, ...result }));
    expect(result.provider).toBe('indictrans2');
    expect(result.providerVersion).toBe('en-indic-dist-200m');
    expect(result.sourceLanguage).toBe('en');
    expect(result.targetLanguage).toBe('ta');
    expect(result.translatedText.trim().length).toBeGreaterThan(0);
    expect(result.translatedText).toMatch(TAMIL_PATTERN);
  });

  test('full /api/translate/ta route returns real Tamil for learner contexts and hides internals', async () => {
    const student = await createTestUser({
      name: 'Real IndicTrans2 Student',
      role: 'student',
      level: 'Beginner',
      onboardingCompleted: true,
    });
    const provider = createTranslationProviderSelector({
      env: { TRANSLATION_PROVIDER: 'indictrans2' },
      indictrans2Provider: createIndicTrans2TranslationProvider({
        env: { INDICTRANS2_SERVICE_URL: SERVICE_URL },
        timeoutMs: 60000,
      }),
    });
    const service = createTamilTranslationService({ provider, maxEntries: 50 });
    const app = createApp({
      tamilTranslationService: service,
      tamilTranslationRateLimit: { max: 100, windowMs: 60000 },
    });

    const samples = [
      {
        context: 'grammar_explanation',
        text: 'The present perfect tense describes an action that started in the past and is still relevant now.',
      },
      {
        context: 'grammar_rule',
        text: 'A noun names a person, place, thing, or idea. A pronoun replaces a noun in a sentence. Every complete sentence needs a subject and a verb.',
      },
      {
        context: 'vocab_meaning',
        text: 'Resilience means the ability to recover quickly after difficulty.',
      },
      {
        context: 'vocab_example',
        text: 'She showed great resilience when she failed the test and tried again.',
      },
    ];

    for (const sample of samples) {
      const started = Date.now();
      const res = await request(app)
        .post('/api/translate/ta')
        .set('Authorization', `Bearer ${student.token}`)
        .send({ text: sample.text, context: sample.context });
      const elapsedMs = Date.now() - started;
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      expect(Object.keys(res.body).sort()).toEqual(['language', 'text']);
      expect(res.body.language).toBe('ta');
      expect(res.body.text.trim().length).toBeGreaterThan(0);
      expect(res.body.text).toMatch(TAMIL_PATTERN);
      console.log(
        '[real-route]',
        JSON.stringify({
          context: sample.context,
          elapsedMs,
          input: sample.text,
          output: res.body.text,
        })
      );
    }

    // Cache hit after the first request must not call the model again.
    const first = await request(app)
      .post('/api/translate/ta')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ text: samples[0].text, context: samples[0].context });
    expect(first.status).toBe(200);
    expect(service.getCacheSize()).toBe(samples.length);
  });

  test('real provider outage maps to safe 503 with no internal details', async () => {
    const student = await createTestUser({
      name: 'Real IndicTrans2 Outage Student',
      role: 'student',
      level: 'Beginner',
      onboardingCompleted: true,
    });
    const provider = createTranslationProviderSelector({
      env: { TRANSLATION_PROVIDER: 'indictrans2' },
      indictrans2Provider: createIndicTrans2TranslationProvider({
        env: { INDICTRANS2_SERVICE_URL: 'http://127.0.0.1:65530' },
        timeoutMs: 1000,
      }),
    });
    const service = createTamilTranslationService({ provider });
    const app = createApp({
      tamilTranslationService: service,
      tamilTranslationRateLimit: { max: 100, windowMs: 60000 },
    });
    const res = await request(app)
      .post('/api/translate/ta')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ text: 'Unavailable service test.', context: 'grammar_title' });
    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      error: 'Tamil translation is temporarily unavailable. Please try again.',
      code: 'TRANSLATION_UNAVAILABLE',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/65530|127\.0\.0\.1|indictrans2|model/i);
  });
});
