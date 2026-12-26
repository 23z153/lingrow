'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const {
  validateTranslationRequest,
  defaultService,
} = require('../services/tamilTranslationService');

const DEFAULT_RATE_LIMIT_WINDOW_MS = 60 * 1000;
const DEFAULT_RATE_LIMIT_MAX = 120;

function parseBoundedInt(value, fallback, max) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, max);
}

function logSafeFailure(code) {
  if (process.env.NODE_ENV !== 'test') {
    // Log only a stable error code — never source text, credentials, tokens, or
    // raw upstream responses.
    console.error(`[translate] request failed: ${code}`);
  }
}

function createTranslateRouter(options = {}) {
  const service = options.service || defaultService;
  const windowMs = options.windowMs !== undefined
    ? parseBoundedInt(options.windowMs, DEFAULT_RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000)
    : parseBoundedInt(process.env.TAMIL_TRANSLATION_RATE_LIMIT_WINDOW_MS, DEFAULT_RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000);
  const max = options.max !== undefined
    ? parseBoundedInt(options.max, DEFAULT_RATE_LIMIT_MAX, 1000)
    : parseBoundedInt(process.env.TAMIL_TRANSLATION_RATE_LIMIT_MAX, DEFAULT_RATE_LIMIT_MAX, 1000);

  const limiter = rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({
      error: 'Too many translation requests. Please wait and try again.',
      code: 'RATE_LIMITED',
    }),
  });

  const router = express.Router();

  router.post('/ta', limiter, async (req, res) => {
    const validation = validateTranslationRequest(req.body);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error, code: validation.code });
    }

    try {
      const result = await service.translateText({
        text: validation.text,
        context: validation.context,
      });
      const translatedText = result && typeof result.text === 'string' ? result.text : '';
      if (!translatedText.trim()) {
        throw Object.assign(new Error('Tamil translation is temporarily unavailable.'), {
          code: 'TRANSLATION_UNAVAILABLE',
        });
      }
      return res.json({ language: 'ta', text: translatedText });
    } catch (err) {
      const code = err && typeof err.code === 'string' ? err.code : 'TRANSLATION_UNAVAILABLE';

      if (code === 'INVALID_INPUT' || code === 'INVALID_CONTEXT') {
        return res.status(400).json({
          error: (err && typeof err.message === 'string' && err.message) || 'Invalid translation request.',
          code,
        });
      }
      if (code === 'TRANSLATION_TIMEOUT') {
        logSafeFailure(code);
        return res.status(504).json({
          error: 'Tamil translation timed out. Please try again.',
          code,
        });
      }
      if (code === 'TRANSLATION_NOT_CONFIGURED') {
        logSafeFailure(code);
        return res.status(503).json({
          error: 'Tamil translation is not configured right now.',
          code,
        });
      }

      logSafeFailure(code === 'TRANSLATION_UNAVAILABLE' ? code : 'TRANSLATION_UNAVAILABLE');
      return res.status(503).json({
        error: 'Tamil translation is temporarily unavailable. Please try again.',
        code: 'TRANSLATION_UNAVAILABLE',
      });
    }
  });

  return router;
}

module.exports = {
  DEFAULT_RATE_LIMIT_WINDOW_MS,
  DEFAULT_RATE_LIMIT_MAX,
  createTranslateRouter,
};
