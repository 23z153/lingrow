'use strict';

/**
 * Explicit translation-provider selection.
 *
 * Backward-compatible default: Google Cloud Translation Advanced, matching the
 * pre-IndicTrans2 behaviour. Setting TRANSLATION_PROVIDER=indictrans2 selects
 * the local model service. An optional, explicitly configured fallback
 * (TRANSLATION_FALLBACK_PROVIDER=google) may be attempted only after the
 * primary provider fails. Failed primary requests are never reported as
 * successes, and fallback output is tagged non-cacheable so it is not stored
 * under the primary provider's cache identity.
 */

const { createGoogleTranslationProvider, PROVIDER_ID: GOOGLE_PROVIDER_ID } = require('./googleTranslationProvider');
const { createIndicTrans2TranslationProvider, PROVIDER_ID: INDICTRANS2_PROVIDER_ID } = require('./indictrans2TranslationProvider');

const SUPPORTED_PRIMARY_PROVIDERS = Object.freeze([GOOGLE_PROVIDER_ID, INDICTRANS2_PROVIDER_ID]);
const SUPPORTED_FALLBACK_PROVIDERS = Object.freeze([GOOGLE_PROVIDER_ID, INDICTRANS2_PROVIDER_ID]);

function trimEnv(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

const PROVIDER_ALIASES = Object.freeze({
  google: GOOGLE_PROVIDER_ID,
  [GOOGLE_PROVIDER_ID]: GOOGLE_PROVIDER_ID,
  indictrans2: INDICTRANS2_PROVIDER_ID,
  [INDICTRANS2_PROVIDER_ID]: INDICTRANS2_PROVIDER_ID,
});

function normalizeProviderChoice(rawValue) {
  const value = trimEnv(rawValue);
  if (!value) return '';
  return PROVIDER_ALIASES[value] || value;
}

function normalizeResult(result) {
  if (!result) return null;
  if (typeof result === 'string') return { translatedText: result };
  if (typeof result.translatedText === 'string') return result;
  if (typeof result.text === 'string') return { ...result, translatedText: result.text };
  return null;
}

function buildProvider({ name, env, googleProvider, indictrans2Provider, fetchImpl, timeoutMs }) {
  if (name === GOOGLE_PROVIDER_ID) {
    if (googleProvider) return googleProvider;
    return createGoogleTranslationProvider({
      env,
      ...(fetchImpl ? { fetchImpl } : {}),
      ...(timeoutMs !== undefined ? { timeoutMs } : {}),
    });
  }
  if (name === INDICTRANS2_PROVIDER_ID) {
    if (indictrans2Provider) return indictrans2Provider;
    return createIndicTrans2TranslationProvider({
      env,
      ...(fetchImpl ? { fetchImpl } : {}),
      ...(timeoutMs !== undefined ? { timeoutMs } : {}),
    });
  }
  throw new Error('Unsupported translation provider configuration.');
}

function createTranslationProviderSelector(options = {}) {
  const env = options.env || process.env;
  const primaryName = normalizeProviderChoice(env.TRANSLATION_PROVIDER) || GOOGLE_PROVIDER_ID;
  if (!SUPPORTED_PRIMARY_PROVIDERS.includes(primaryName)) {
    throw new Error('Unsupported TRANSLATION_PROVIDER configuration.');
  }

  const fallbackRaw = normalizeProviderChoice(env.TRANSLATION_FALLBACK_PROVIDER);
  if (fallbackRaw && !SUPPORTED_FALLBACK_PROVIDERS.includes(fallbackRaw)) {
    throw new Error('Unsupported TRANSLATION_FALLBACK_PROVIDER configuration.');
  }
  if (fallbackRaw && fallbackRaw === primaryName) {
    throw new Error('TRANSLATION_FALLBACK_PROVIDER must differ from TRANSLATION_PROVIDER.');
  }

  const primary = buildProvider({
    name: primaryName,
    env,
    googleProvider: options.googleProvider,
    indictrans2Provider: options.indictrans2Provider,
    fetchImpl: options.fetchImpl,
    timeoutMs: options.timeoutMs,
  });

  const fallback = fallbackRaw
    ? buildProvider({
      name: fallbackRaw,
      env,
      googleProvider: options.googleProvider,
      indictrans2Provider: options.indictrans2Provider,
      fetchImpl: options.fetchImpl,
      timeoutMs: options.timeoutMs,
    })
    : null;

  function configured(provider) {
    if (!provider) return false;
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

  return {
    id: primary.id || primaryName,
    version: primary.version || '',
    primaryProvider: primaryName,
    fallbackProvider: fallbackRaw || null,
    getConfig() {
      return {
        configured: configured(primary) || configured(fallback),
        primaryProvider: primaryName,
        fallbackProvider: fallbackRaw || null,
      };
    },
    isConfigured() {
      return configured(primary) || configured(fallback);
    },
    async translate(text, requestOptions) {
      let primaryError = null;
      if (configured(primary)) {
        try {
          const primaryResult = normalizeResult(await primary.translate(text, requestOptions));
          if (primaryResult && typeof primaryResult.translatedText === 'string' && primaryResult.translatedText.trim()) {
            return {
              ...primaryResult,
              provider: primaryResult.provider || primary.id || primaryName,
              providerVersion: primaryResult.providerVersion || primary.version || '',
              cacheable: true,
            };
          }
          primaryError = Object.assign(new Error('Translation provider returned an invalid response.'), {
            code: 'TRANSLATION_UNAVAILABLE',
          });
        } catch (err) {
          primaryError = err;
        }
      } else {
        primaryError = Object.assign(new Error('Translation provider unavailable.'), {
          code: 'TRANSLATION_UNAVAILABLE',
        });
      }

      if (!configured(fallback)) throw primaryError;

      try {
        const fallbackResult = normalizeResult(await fallback.translate(text, requestOptions));
        if (!fallbackResult || typeof fallbackResult.translatedText !== 'string' || !fallbackResult.translatedText.trim()) {
          throw Object.assign(new Error('Translation fallback returned an invalid response.'), {
            code: 'TRANSLATION_UNAVAILABLE',
          });
        }
        return {
          ...fallbackResult,
          provider: fallbackResult.provider || fallback.id || fallbackRaw,
          providerVersion: fallbackResult.providerVersion || fallback.version || '',
          cacheable: false,
          fallbackUsed: true,
        };
      } catch (fallbackError) {
        throw fallbackError && fallbackError.code ? fallbackError : primaryError;
      }
    },
  };
}

function createDefaultProvider() {
  return createTranslationProviderSelector({ env: process.env });
}

module.exports = {
  GOOGLE_PROVIDER_ID,
  INDICTRANS2_PROVIDER_ID,
  SUPPORTED_PRIMARY_PROVIDERS,
  SUPPORTED_FALLBACK_PROVIDERS,
  normalizeProviderChoice,
  createTranslationProviderSelector,
  defaultProvider: createDefaultProvider(),
};
