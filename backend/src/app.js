const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const path = require('path');

function createApp(options = {}) {
  if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
    throw new Error('FATAL: JWT_SECRET environment variable is required in production.');
  }

  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_TEST_REGISTRATION === '1') {
    throw new Error('FATAL: ALLOW_TEST_REGISTRATION cannot be enabled in production.');
  }

  const app = express();

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps, curl, or same-origin)
        if (!origin) return callback(null, true);
        const allowed = (process.env.CORS_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
        // If no specific CORS_ORIGIN is set or contains wildcard, allow requesting origin (LAN IP, localhost, etc.)
        if (!allowed.length || allowed.includes('*') || allowed.includes(origin)) {
          return callback(null, true);
        }
        // In production with an explicit allow-list, disallowed origins get no CORS grant.
        if (process.env.NODE_ENV === 'production') {
          return callback(null, false);
        }
        return callback(null, true);
      },
      credentials: true, // required so the refresh-token cookie is sent/accepted cross-origin
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

  // Auth endpoints get a tighter limit — they're the most abuse-prone
  // (credential stuffing, token-guessing) and don't need 120 req/min.
  // High-capacity rate limiting for stability during rapid reloads & concurrent student traffic
  app.use(
    '/api/auth',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 500, // Generous limit allowing fast page reloads and verification checks
      standardHeaders: true,
      legacyHeaders: false,
      skip: (req) => req.method === 'GET' && req.path === '/me' // Don't throttle session resume checks
    })
  );
  app.use('/api', rateLimit({ windowMs: 60 * 1000, max: 1500, standardHeaders: true, legacyHeaders: false }));

  const { getModelConfig } = require('./services/ollamaClient');
  const { executeWebSearch } = require('./services/webSearchService');
  const { answerQuestion } = require('./services/twoModelPipeline');

  app.get('/api/health', async (req, res) => {
    const config = await getModelConfig();
    res.json({
      ok: true,
      service: 'lingrow-ai-backend',
      timestamp: new Date().toISOString(),
      twoModelPipeline: {
        status: config.ollamaOnline ? 'operational' : 'in_process_fallback',
        primaryModel: config.primaryModel,
        verifierModel: config.verifierModel,
        gpu: config.gpuInfo,
        target: 'RTX 3050 Laptop GPU (6GB VRAM) Sequential Execution',
      },
    });
  });

  // Readiness: reflects actual MongoDB connectivity (unlike liveness-only /api/health).
  app.get('/api/readiness', (req, res) => {
    const mongoose = require('mongoose');
    const state = mongoose.connection.readyState;
    const ready = state === 1;
    res.status(ready ? 200 : 503).json({
      ready,
      database: ready ? mongoose.connection.name : 'unavailable',
      state,
      timestamp: new Date().toISOString(),
    });
  });

  const { requireAuth } = require('./middleware/auth');

  app.get('/api/models', requireAuth, async (req, res) => {
    const config = await getModelConfig();
    res.json(config);
  });

  // Section 20 Standalone Chat & Search Endpoints (authenticated: these invoke
  // local LLM inference / external search and must never be anonymous)
  app.post('/api/chat', requireAuth, async (req, res) => {
    try {
      const { question, message } = req.body;
      const prompt = question || message;
      if (!prompt) return res.status(400).json({ error: 'question or message is required' });

      const result = await answerQuestion({
        question: prompt,
        userId: req.user?._id || null,
        studentProfile: req.user ? { name: req.user.name, department: req.user.department, level: req.user.level } : null,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/search', requireAuth, async (req, res) => {
    try {
      const { query, q } = req.body;
      const searchQ = query || q;
      if (!searchQ) return res.status(400).json({ error: 'query is required' });
      const results = await executeWebSearch(searchQ, 5);
      res.json(results);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  const { requireOnboarded, requireModuleAccess } = require('./middleware/levelGate');

  // Pre-onboarding and authentication routes
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/onboarding', require('./routes/onboarding'));
  app.use('/api/levels', require('./routes/levels'));

  // Additive Tamil translation proxy for Grammar Castle and Vocabulary Forest.
  // Fixed target language (ta); authenticated + onboarded learners only so
  // provider configuration is never exposed to unauthenticated requests.
  const { createTranslateRouter } = require('./routes/translate');
  app.use(
    '/api/translate',
    requireAuth,
    requireOnboarded,
    createTranslateRouter({
      service: options.tamilTranslationService,
      ...(options.tamilTranslationRateLimit || {}),
    })
  );

  // Beginner Modules (requireAuth + requireOnboarded + module gating)
  app.use('/api/grammar', requireAuth, requireOnboarded, requireModuleAccess('grammar'), require('./routes/grammar'));
  app.use('/api/vocabulary', requireAuth, requireOnboarded, requireModuleAccess('vocabulary'), require('./routes/vocabulary'));
  app.use('/api/listening', requireAuth, requireOnboarded, requireModuleAccess('listening'), require('./routes/listening'));
  app.use('/api/story', requireAuth, requireOnboarded, requireModuleAccess('story'), require('./routes/story'));
  app.use('/api/situational', requireAuth, requireOnboarded, requireModuleAccess('situational'), require('./routes/situational'));
  app.use('/api/weakwords', requireAuth, requireOnboarded, requireModuleAccess('weakwords'), require('./routes/weakwords'));
  app.use('/api/tutor', requireAuth, requireOnboarded, requireModuleAccess('tutor'), require('./routes/tutor'));

  // Intermediate Modules
  app.use('/api/practice', requireAuth, requireOnboarded, require('./routes/practice'));
  app.use('/api/simulation', requireAuth, requireOnboarded, requireModuleAccess('simulator'), require('./routes/simulation'));
  app.use('/api/idioms', requireAuth, requireOnboarded, requireModuleAccess('idioms'), require('./routes/idioms'));
  app.use('/api/peer', requireAuth, requireOnboarded, requireModuleAccess('peer'), require('./routes/peer'));

  // Advanced Modules
  app.use('/api/world-stage', requireAuth, requireOnboarded, requireModuleAccess('world-stage'), require('./routes/worldStage'));
  app.use('/api/debate', requireAuth, require('./routes/debate'));

  // Student Utilities requiring Onboarding (Item 10: gd & tests open to all onboarded students)
  app.use('/api/gd', requireAuth, requireOnboarded, require('./routes/gd'));
  app.use('/api/tests', requireAuth, requireOnboarded, require('./routes/test'));
  app.use('/api/exams', requireAuth, requireOnboarded, require('./routes/exam'));
  app.use('/api/reading', requireAuth, requireOnboarded, require('./routes/reading'));
  app.use('/api/profile', requireAuth, require('./routes/profile'));
  app.use('/api/challenges', requireAuth, requireOnboarded, require('./routes/challenges'));
  app.use('/api/dashboard', requireAuth, requireOnboarded, require('./routes/dashboard'));
  app.use('/api/daily-challenge', requireAuth, requireOnboarded, require('./routes/dailyChallenge'));
  app.use('/api/lessons', requireAuth, requireOnboarded, require('./routes/lessons'));
  app.use('/api/notifications', requireAuth, requireOnboarded, require('./routes/notifications'));
  app.use('/api/progress', requireAuth, requireOnboarded, require('./routes/progress'));

  // Discover & Interest-Based Short-Form Video Learning Realm (handles auth/RBAC internally)
  app.use('/api/v1/discover', require('./routes/discover'));

  // Teacher & Administrator Routes (Exempt from student learner gates)
  app.use('/api/teacher', require('./routes/teacher'));
  app.use('/api/admin', require('./routes/admin'));

  // Serve the built frontend (optional — the frontend can also be hosted separately).
  const frontendDist = path.join(__dirname, '..', '..', 'frontend');
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    // Missing local media assets must not fall back to SPA HTML; a 200 HTML
    // response causes <video> to fail with "Unable to play media".
    if (/^\/(videos|media)\//i.test(req.path)) {
      return res.status(404).json({ error: 'Media not found' });
    }
    res.sendFile(path.join(frontendDist, 'index.html'));
  });

  app.use((err, req, res, next) => {
    if (process.env.NODE_ENV !== 'test') console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = createApp;
