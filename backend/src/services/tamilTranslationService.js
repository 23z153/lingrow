'use strict';

/**
 * Tamil translation service.
 *
 * - Validates the minimal request contract `{ text, context? }` for learner
 *   curriculum text only. The target language is fixed to Tamil (`ta`).
 * - Calls the configured provider (IndicTrans2 or Google Cloud Translation
 *   Advanced via translationProvider.js).
 * - Reuses a bounded in-memory TTL/LRU cache keyed by normalized source text,
 *   source/target language, learning context, and provider/version.
 * - Coalesces identical concurrent requests.
 * - Never caches failures and never returns fabricated fallback text.
 */

const crypto = require('crypto');
const { enhanceTamilTranslation } = require('./tamilTerminologyEnhancer');

const SOURCE_LANGUAGE = 'en';
const TARGET_LANGUAGE = 'ta';
const MAX_TEXT_LENGTH = 2000;
const MAX_CONTEXT_LENGTH = 64;
const DEFAULT_CACHE_MAX_ENTRIES = 2000;
const DEFAULT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const ALLOWED_CONTEXTS = Object.freeze([
  'general',
  'grammar_title',
  'grammar_description',
  'grammar_rule',
  'grammar_instruction',
  'grammar_question',
  'grammar_explanation',
  'grammar_feedback',
  'vocab_word',
  'vocab_meaning',
  'vocab_example',
  'vocab_instruction',
  'vocab_explanation',
  'vocab_feedback',
  'vocab_usage_note',
  'vocab_synonym',
  'vocab_antonym',
]);

const CONTROL_CHARS_PATTERN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

function serviceError(code, message) {
  const err = new Error(message || code);
  err.code = code;
  return err;
}

function normalizeCacheText(text) {
  return text.trim().replace(/\r\n?/g, '\n');
}

/**
 * Validates untrusted input. Returns `{ ok: true, text, context }` or a safe
 * error descriptor that contains no internal details.
 */
function validateTranslationRequest(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ok: false, code: 'INVALID_INPUT', error: 'Request body must include a text string.' };
  }

  const { text, context } = input;
  if (typeof text !== 'string') {
    return { ok: false, code: 'INVALID_INPUT', error: 'text must be a string.' };
  }

  if (text.length > MAX_TEXT_LENGTH) {
    return {
      ok: false,
      code: 'INVALID_INPUT',
      error: `text must be at most ${MAX_TEXT_LENGTH} characters.`,
    };
  }

  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false, code: 'INVALID_INPUT', error: 'text must not be empty.' };
  }

  if (CONTROL_CHARS_PATTERN.test(trimmed)) {
    return { ok: false, code: 'INVALID_INPUT', error: 'text contains unsupported control characters.' };
  }

  let normalizedContext = 'general';
  if (context !== undefined) {
    if (typeof context !== 'string') {
      return { ok: false, code: 'INVALID_CONTEXT', error: 'context must be a string.' };
    }
    if (context.length > MAX_CONTEXT_LENGTH) {
      return {
        ok: false,
        code: 'INVALID_CONTEXT',
        error: `context must be at most ${MAX_CONTEXT_LENGTH} characters.`,
      };
    }
    const trimmedContext = context.trim();
    if (!trimmedContext || !ALLOWED_CONTEXTS.includes(trimmedContext)) {
      return { ok: false, code: 'INVALID_CONTEXT', error: 'Unsupported translation context.' };
    }
    normalizedContext = trimmedContext;
  }

  return { ok: true, text: trimmed, context: normalizedContext };
}

function parsePositiveInt(value, fallback, max) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, max);
}

function createTamilTranslationService(options = {}) {
  const provider = options.provider;
  if (!provider || typeof provider.translate !== 'function') {
    throw new Error('A translation provider with translate(text) is required.');
  }

  const providerId = typeof provider.id === 'string' && provider.id
    ? provider.id
    : 'google-cloud-translation-advanced';
  const providerVersion = typeof provider.version === 'string' && provider.version
    ? provider.version
    : 'v3';
  const env = options.env || process.env;
  const maxEntries = options.maxEntries !== undefined
    ? parsePositiveInt(options.maxEntries, DEFAULT_CACHE_MAX_ENTRIES, 10000)
    : parsePositiveInt(env.TAMIL_TRANSLATION_CACHE_MAX, DEFAULT_CACHE_MAX_ENTRIES, 10000);
  const ttlMs = options.ttlMs !== undefined
    ? parsePositiveInt(options.ttlMs, DEFAULT_CACHE_TTL_MS, 30 * 24 * 60 * 60 * 1000)
    : parsePositiveInt(env.TAMIL_TRANSLATION_CACHE_TTL_MS, DEFAULT_CACHE_TTL_MS, 30 * 24 * 60 * 60 * 1000);
  const now = typeof options.now === 'function' ? options.now : () => Date.now();

  const cache = new Map();
  const inFlight = new Map();

  function providerIsConfigured() {
    try {
      if (typeof provider.isConfigured === 'function') return provider.isConfigured() !== false;
      if (typeof provider.getConfig === 'function') {
        const config = provider.getConfig();
        return Boolean(config && config.configured);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function cacheKeyFor(normalizedText, context) {
    const canonical = JSON.stringify({
      sourceLanguage: SOURCE_LANGUAGE,
      targetLanguage: TARGET_LANGUAGE,
      context,
      provider: providerId,
      providerVersion,
      text: normalizedText,
    });
    return crypto.createHash('sha256').update(canonical).digest('hex');
  }

  function readCache(key) {
    const entry = cache.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= now()) {
      cache.delete(key);
      return null;
    }
    // Refresh LRU position on hit.
    cache.delete(key);
    cache.set(key, entry);
    return entry.translatedText;
  }

  function writeCache(key, translatedText) {
    if (maxEntries <= 0) return;
    if (cache.has(key)) cache.delete(key);
    cache.set(key, { translatedText, expiresAt: now() + ttlMs });
    while (cache.size > maxEntries) {
      const oldestKey = cache.keys().next().value;
      cache.delete(oldestKey);
    }
  }

  async function requestProvider(text, context) {
    if (!providerIsConfigured()) {
      throw serviceError('TRANSLATION_NOT_CONFIGURED', 'Tamil translation is not configured.');
    }

    let result;
    try {
      result = await provider.translate(text, {
        sourceLanguage: SOURCE_LANGUAGE,
        targetLanguage: TARGET_LANGUAGE,
      });
    } catch (err) {
      if (err && err.code === 'TRANSLATION_NOT_CONFIGURED') {
        throw serviceError('TRANSLATION_NOT_CONFIGURED', 'Tamil translation is not configured.');
      }
      if (err && err.code === 'TRANSLATION_TIMEOUT') {
        throw serviceError('TRANSLATION_TIMEOUT', 'Tamil translation timed out.');
      }
      throw serviceError('TRANSLATION_UNAVAILABLE', 'Tamil translation is temporarily unavailable.');
    }

    const translatedText = typeof result === 'string'
      ? result
      : result && typeof result.translatedText === 'string'
        ? result.translatedText
        : result && typeof result.text === 'string'
          ? result.text
          : '';

    if (!translatedText.trim()) {
      throw serviceError('TRANSLATION_UNAVAILABLE', 'Tamil translation is temporarily unavailable.');
    }

    const actualProviderId = result && typeof result.provider === 'string' && result.provider
      ? result.provider
      : providerId;
    const actualProviderVersion = result && typeof result.providerVersion === 'string' && result.providerVersion
      ? result.providerVersion
      : providerVersion;
    // Apply deterministic context-aware terminology enhancement after the
    // provider returns and before caching/coalescing results. The provider
    // call contract and the public response shape stay unchanged.
    const enhancedText = enhanceTamilTranslation({
      sourceText: text,
      translatedText,
      context,
    }) || translatedText;

    return {
      translatedText: enhancedText,
      providerId: actualProviderId,
      providerVersion: actualProviderVersion,
      cacheable: !(result && result.cacheable === false),
    };
  }

  async function translateText(input) {
    const validation = validateTranslationRequest(input);
    if (!validation.ok) {
      throw serviceError(validation.code, validation.error);
    }

    // Feature disabled / zero provider work when credentials or project are absent.
    if (!providerIsConfigured()) {
      throw serviceError('TRANSLATION_NOT_CONFIGURED', 'Tamil translation is not configured.');
    }

    const normalizedText = normalizeCacheText(validation.text);
    const key = cacheKeyFor(normalizedText, validation.context);

    const cached = readCache(key);
    if (cached !== null) {
      return {
        language: TARGET_LANGUAGE,
        text: cached,
        provider: providerId,
        providerVersion,
        cached: true,
      };
    }

    const existing = inFlight.get(key);
    if (existing) {
      const pendingResult = await existing;
      return {
        language: TARGET_LANGUAGE,
        text: pendingResult.translatedText,
        provider: pendingResult.providerId,
        providerVersion: pendingResult.providerVersion,
        cached: false,
        coalesced: true,
      };
    }

    const pending = Promise.resolve()
      .then(() => requestProvider(validation.text, validation.context))
      .then((result) => {
        if (result.cacheable) writeCache(key, result.translatedText);
        return result;
      });

    inFlight.set(key, pending);
    try {
      const result = await pending;
      return {
        language: TARGET_LANGUAGE,
        text: result.translatedText,
        provider: result.providerId,
        providerVersion: result.providerVersion,
        cached: false,
      };
    } finally {
      if (inFlight.get(key) === pending) inFlight.delete(key);
    }
  }

  function clearCache() {
    cache.clear();
    inFlight.clear();
  }

  return {
    providerId,
    providerVersion,
    cacheTtlMs: ttlMs,
    cacheMaxEntries: maxEntries,
    translateText,
    clearCache,
    getCacheSize: () => cache.size,
    getInFlightCount: () => inFlight.size,
  };
}

const { defaultProvider } = require('./translationProvider');
const defaultService = createTamilTranslationService({ provider: defaultProvider });

module.exports = {
  SOURCE_LANGUAGE,
  TARGET_LANGUAGE,
  MAX_TEXT_LENGTH,
  MAX_CONTEXT_LENGTH,
  DEFAULT_CACHE_MAX_ENTRIES,
  DEFAULT_CACHE_TTL_MS,
  ALLOWED_CONTEXTS,
  normalizeCacheText,
  validateTranslationRequest,
  createTamilTranslationService,
  defaultService,
};
