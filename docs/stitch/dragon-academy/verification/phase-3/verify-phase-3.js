/* Tamil translation browser verification harness.
 *
 * Uses backend/node_modules/playwright-core + system Chrome. Serves the real
 * frontend/ folder from a temporary local static server and intercepts every
 * /api/** request with deterministic in-memory mocks (no backend DB writes, no
 * learner progress mutation, no provider/Google network calls).
 *
 * Run:
 *   node docs/stitch/dragon-academy/verification/tamil-translation/verify-tamil-translation.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const { chromium } = require(path.resolve(__dirname, '../../../../../backend/node_modules/playwright-core'));

const OUT = __dirname;
const SHOTS = path.join(OUT, 'screenshots');
const REPO = path.resolve(__dirname, '../../../../..');
const FRONTEND = path.join(REPO, 'frontend');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const XSS_PAYLOAD = '<img src=x onerror="window.__tamilXss=1"><script>window.__tamilXss=2</script>';

fs.mkdirSync(SHOTS, { recursive: true });

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function startStaticServer() {
  const server = http.createServer((req, res) => {
    try {
      const u = new URL(req.url, 'http://127.0.0.1');
      let pathname = decodeURIComponent(u.pathname || '/');
      if (pathname === '/' || pathname === '') pathname = '/index.html';
      const filePath = path.resolve(FRONTEND, `.${pathname}`);
      if (!filePath.startsWith(FRONTEND)) {
        res.writeHead(403); res.end('Forbidden'); return;
      }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found'); return;
      }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(filePath).pipe(res);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain' }); res.end('Server error');
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, origin: `http://127.0.0.1:${addr.port}` });
    });
  });
}

const MOCK_STUDENT = {
  _id: '000000000000000000000101',
  name: 'Tamil Test Learner',
  email: 'tamil.translation.test@example.com',
  role: 'student',
  level: 'Beginner',
  onboardingCompleted: true,
  interestsOnboardingCompleted: true,
  emailVerified: true,
  xp: 120,
  streak: 3,
  unlockedLevels: ['Beginner', 'Intermediate', 'Advanced'],
};

const LEVEL_CONFIG = {
  ranks: { Beginner: 1, Intermediate: 2, Advanced: 3 },
  tiers: {
    Beginner: { id: 'Beginner', rank: 1, title: 'Hatchling', badge: 'HATCHLING' },
    Intermediate: { id: 'Intermediate', rank: 2, title: 'Flame Keeper', badge: 'FLAME_KEEPER' },
    Advanced: { id: 'Advanced', rank: 3, title: 'Sky Guardian', badge: 'SKY_GUARDIAN' },
  },
  modules: {
    grammar: 'Beginner', vocabulary: 'Beginner', reading: 'Beginner', listening: 'Beginner',
    story: 'Beginner', situational: 'Beginner', weakwords: 'Beginner', tutor: 'Beginner',
    idioms: 'Intermediate', peer: 'Intermediate', 'read-aloud': 'Intermediate',
    simulator: 'Intermediate', 'world-stage': 'Advanced', debate: 'Advanced',
  },
};

const GRAMMAR_TOPICS = [
  {
    _id: 'g1', title: 'Nouns and Pronouns', category: 'Parts of Speech', level: 'Beginner',
    order: 1, unit: 'Foundations',
    description: 'Learn how nouns name people, places, things, and ideas, and how pronouns replace them.',
    ruleSummary: 'A noun names a person, place, thing, or idea.\nA pronoun replaces a noun in a sentence.',
    isLocked: false, isCompleted: false, bestScore: null, questionCount: 10, videoUrl: '',
  },
  {
    _id: 'g2', title: 'Simple Present Tense', category: 'Tenses', level: 'Beginner',
    order: 2, unit: 'Foundations',
    description: 'Use the simple present to talk about habits, routines, and facts.',
    ruleSummary: 'Use the base verb with I, you, we, and they.\nAdd -s or -es with he, she, and it.',
    isLocked: true, isCompleted: false, bestScore: null, questionCount: 10, videoUrl: '',
  },
  {
    _id: 'g3', title: 'Articles: A, An, The', category: 'Determiners', level: 'Beginner',
    order: 3, unit: 'Foundations',
    description: 'Choose the right article before a noun.',
    ruleSummary: 'Use a before consonant sounds, an before vowel sounds, and the for specific things.',
    isLocked: true, isCompleted: false, bestScore: null, questionCount: 10, videoUrl: '',
  },
];

const GRAMMAR_TEST_QUESTIONS = [
  {
    _id: 'q1',
    question: 'Which word is a noun in the sentence: "The dog runs fast."?',
    options: ['runs', 'fast', 'dog', 'the'],
    correctIndex: 2,
    explanation: '"Dog" names an animal, so it is a noun.',
  },
  {
    _id: 'q2',
    question: 'Choose the pronoun that replaces "Maya".',
    options: ['She', 'Her book', 'Maya runs', 'Quickly'],
    correctIndex: 0,
    explanation: '"She" is a subject pronoun that replaces Maya.',
  },
];

const VOCAB_WORDS = [
  {
    _id: 'w1', word: 'abundant', partOfSpeech: 'adjective',
    meaning: 'existing in large quantities; plentiful',
    example: 'The forest has abundant rainfall.',
    level: 'Intermediate', active: true, mastered: false,
  },
  {
    _id: 'w2', word: 'cautious', partOfSpeech: 'adjective',
    meaning: 'careful to avoid danger or mistakes',
    example: 'She was cautious when crossing the busy road.',
    level: 'Intermediate', active: true, mastered: false,
  },
  {
    _id: 'w3', word: 'diligent', partOfSpeech: 'adjective',
    meaning: 'showing careful and persistent effort',
    example: 'He is a diligent student who reviews every day.',
    level: 'Intermediate', active: true, mastered: false,
  },
];

const VOCAB_QUESTIONS = [
  {
    wordId: 'w1', word: 'abundant', typeLabel: 'Meaning Match',
    prompt: 'What does "abundant" mean?',
    options: ['very rare', 'existing in large quantities', 'extremely tired', 'carefully hidden'],
    correctIndex: 1,
    explanation: '"Abundant" means existing in large quantities.',
  },
];

const TAMIL_MAP = {
  'Nouns and Pronouns': 'பெயர்ச்சொற்கள் மற்றும் பிரதிப்பெயர்ச்சொற்கள்',
  'Simple Present Tense': 'எளிய நிகழ்காலம்',
  'Articles: A, An, The': 'கட்டுரைகள்: A, An, The',
  'Learn how nouns name people, places, things, and ideas, and how pronouns replace them.':
    'மனிதர்கள், இடங்கள், பொருட்கள் மற்றும் கருத்துகளைப் பெயரிடும் பெயர்ச்சொற்களையும், அவற்றை மாற்றும் பிரதிப்பெயர்ச்சொற்களையும் கற்றுக்கொள்ளுங்கள்.',
  'A noun names a person, place, thing, or idea.\nA pronoun replaces a noun in a sentence.':
    'ஒரு பெயர்ச்சொல் ஒரு நபர், இடம், பொருள் அல்லது கருத்தைக் குறிக்கும்.\nஒரு பிரதிப்பெயர்ச்சொல் வாக்கியத்தில் பெயர்ச்சொல்லுக்கு பதிலாக வரும்.',
  'No video for this topic. Read the rule summary and start your test.':
    'இந்தத் தலைப்புக்கு வீடியோ இல்லை. விதிச் சுருக்கத்தைப் படித்து உங்கள் தேர்வைத் தொடங்குங்கள்.',
  'Your test begins only when you tap Start. You can check each answer instantly; a checked answer locks in.':
    'நீங்கள் தொடங்கு என்பதைத் தட்டினால் மட்டுமே உங்கள் தேர்வு தொடங்கும். ஒவ்வொரு பதிலையும் உடனே சரிபார்க்கலாம்; சரிபார்க்கப்பட்ட பதில் பூட்டப்படும்.',
  'Which word is a noun in the sentence: "The dog runs fast."?':
    '“The dog runs fast.” என்ற வாக்கியத்தில் எந்தச் சொல் பெயர்ச்சொல்?',
  'Choose the pronoun that replaces "Maya".':
    '"Maya" என்பதற்கு பதிலாக வரும் பிரதிப்பெயர்ச்சொல்லைத் தேர்ந்தெடுக்கவும்.',
  '"Dog" names an animal, so it is a noun.':
    '“Dog” ஒரு விலங்கைக் குறிக்கிறது, எனவே அது ஒரு பெயர்ச்சொல்.',
  '"She" is a subject pronoun that replaces Maya.':
    '“She” என்பது Maya-வுக்கு பதிலாக வரும் எழுவாய் பிரதிப்பெயர்ச்சொல்.',
  'Topic passed! You unlocked the next topic.':
    'தலைப்பு தேர்ச்சி பெற்றது! அடுத்த தலைப்பைத் திறந்துவிட்டீர்கள்.',
  'abundant': 'ஏராளமான',
  'existing in large quantities; plentiful': 'மிக அதிக அளவில் உள்ள; ஏராளமான',
  'The forest has abundant rainfall.': 'காட்டில் ஏராளமான மழை பெய்கிறது.',
  '"Abundant" means existing in large quantities.': '“Abundant” என்றால் மிக அதிக அளவில் உள்ள என்பது பொருள்.',
  'cautious': 'கவனமான',
  'careful to avoid danger or mistakes': 'ஆபத்து அல்லது தவறுகளைத் தவிர்க்க கவனமாக இருப்பது',
  'She was cautious when crossing the busy road.': 'பரபரப்பான சாலையைக் கடக்கும்போது அவள் கவனமாக இருந்தாள்.',
  'diligent': 'உழைப்பாளி',
  'showing careful and persistent effort': 'கவனமான மற்றும் தொடர்ச்சியான முயற்சியைக் காட்டுதல்',
  'He is a diligent student who reviews every day.': 'அவன் தினமும் மீள்பார்வை செய்யும் உழைப்பாளி மாணவன்.',
  'Speak an original, natural English sentence aloud using the word "cautious".':
    '"cautious" என்ற சொல்லைப் பயன்படுத்தி இயல்பான ஆங்கில வாக்கியத்தை உரக்கச் சொல்லுங்கள்.',
  'Speak an original, natural English sentence aloud using the word "diligent".':
    '"diligent" என்ற சொல்லைப் பயன்படுத்தி இயல்பான ஆங்கில வாக்கியத்தை உரக்கச் சொல்லுங்கள்.',
  'Clear sentence with natural word use.': 'இயல்பான சொல் பயன்பாட்டுடன் தெளிவான வாக்கியம்.',
};

function mockTamil(text) {
  return TAMIL_MAP[text] || `தமிழ்: ${text}`;
}

function createMock(options = {}) {
  return {
    mode: options.mode || 'success',
    delayMs: options.delayMs || 0,
    failOnceTexts: new Set(options.failOnceTexts || []),
    failOnceContexts: new Set(options.failOnceContexts || []),
    translateCalls: [],
    grammarCheckCalls: [],
    grammarSubmitCalls: [],
    vocabAssessCalls: [],
    apiCalls: [],
    unknownApiCalls: [],
    modeOverride: null,
  };
}

async function json(route, status, body) {
  await route.fulfill({
    status,
    contentType: 'application/json; charset=utf-8',
    headers: { 'Cache-Control': 'no-store' },
    body: JSON.stringify(body),
  });
}

async function handleApi(route, request, mock) {
  const method = request.method();
  let url;
  try { url = new URL(request.url()); } catch (_) { return route.continue(); }
  const rawPath = url.pathname.replace(/^\/api/, '') || '/';
  let body = null;
  try { body = request.postDataJSON(); } catch (_) { body = request.postData() || null; }

  mock.apiCalls.push({ method, path: rawPath, body });
  if (method === 'OPTIONS') return json(route, 204, {});

  if (method === 'GET' && rawPath === '/auth/me') return json(route, 200, { user: MOCK_STUDENT });
  if (method === 'GET' && rawPath === '/levels/config') return json(route, 200, LEVEL_CONFIG);
  if (method === 'POST' && rawPath === '/auth/refresh') return json(route, 401, { error: 'mock refresh disabled' });

  // Grammar Castle mocks
  if (method === 'GET' && rawPath === '/grammar/progress') {
    return json(route, 200, { completedCount: 0, totalTopics: GRAMMAR_TOPICS.length, passPercent: 50, bestScores: {} });
  }
  if (method === 'GET' && rawPath === '/grammar') return json(route, 200, GRAMMAR_TOPICS);
  if (method === 'GET' && rawPath === '/grammar/g1') {
    return json(route, 200, {
      ...GRAMMAR_TOPICS[0],
      questions: GRAMMAR_TEST_QUESTIONS.map((q) => ({ ...q })),
    });
  }
  if (method === 'GET' && rawPath === '/grammar/g1/test') {
    return json(route, 200, {
      topicId: 'g1',
      title: GRAMMAR_TOPICS[0].title,
      attemptId: 'mock-attempt-1',
      questions: GRAMMAR_TEST_QUESTIONS.map((q) => ({ ...q })),
    });
  }
  if (method === 'POST' && /^\/grammar\/[^/]+\/check$/.test(rawPath)) {
    const qIdx = Number.isInteger(body?.questionId) ? body.questionId : null;
    const q = GRAMMAR_TEST_QUESTIONS.find((item) => item._id === body?.questionId)
      || GRAMMAR_TEST_QUESTIONS[qIdx]
      || GRAMMAR_TEST_QUESTIONS[0];
    const selectedOption = Number(body?.selectedOption);
    const result = {
      isCorrect: selectedOption === q.correctIndex,
      selectedOption,
      correctOption: q.correctIndex,
      explanation: q.explanation,
      locked: true,
    };
    mock.grammarCheckCalls.push({ path: rawPath, body: { ...body }, result });
    return json(route, 200, result);
  }
  if (method === 'POST' && /^\/grammar\/[^/]+\/submit$/.test(rawPath)) {
    mock.grammarSubmitCalls.push({ path: rawPath, body: { ...body } });
    const answers = Array.isArray(body?.answers) ? body.answers : [];
    const evaluatedAnswers = GRAMMAR_TEST_QUESTIONS.map((q, idx) => {
      const selectedOption = Number(answers[idx]);
      return {
        questionText: q.question,
        selectedOption,
        correctAnswer: q.correctIndex,
        isCorrect: selectedOption === q.correctIndex,
        explanation: q.explanation,
      };
    });
    const correctCount = evaluatedAnswers.filter((a) => a.isCorrect).length;
    return json(route, 200, {
      passed: true,
      score: 50,
      correctCount,
      totalQuestions: GRAMMAR_TEST_QUESTIONS.length,
      passPercent: 50,
      xpEarned: 25,
      message: 'Topic passed! You unlocked the next topic.',
      evaluatedAnswers,
      progress: { completedCount: 1, totalTopics: GRAMMAR_TOPICS.length },
      nextTopic: GRAMMAR_TOPICS[1],
    });
  }

  // Vocabulary Forest mocks
  if (method === 'GET' && rawPath === '/vocabulary') return json(route, 200, VOCAB_WORDS);
  if (method === 'GET' && rawPath === '/vocabulary/daily') {
    return json(route, 200, { dailyWords: VOCAB_WORDS, quizQuestions: [] });
  }
  if (method === 'POST' && rawPath === '/vocabulary/quiz') {
    return json(route, 200, { quizQuestions: VOCAB_QUESTIONS.map((q) => ({ ...q, options: [...q.options] })) });
  }
  if (method === 'POST' && rawPath === '/vocabulary/assessment') {
    mock.vocabAssessCalls.push({ path: rawPath, body: { ...body } });
    if (body?.answerType === 'spoken') {
      return json(route, 200, {
        isCorrect: true,
        score: 88,
        xpEarned: 15,
        feedback: 'Clear sentence with natural word use.',
      });
    }
    const q = VOCAB_QUESTIONS.find((item) => item.wordId === body?.wordId) || VOCAB_QUESTIONS[0];
    return json(route, 200, {
      isCorrect: Number(body?.selectedIndex) === q.correctIndex,
      xpEarned: Number(body?.selectedIndex) === q.correctIndex ? 10 : 0,
      explanation: q.explanation,
      masteredCount: 0,
    });
  }

  // Tamil translation proxy mock
  if (method === 'POST' && rawPath === '/translate/ta') {
    const entry = {
      text: body?.text,
      context: body?.context,
      keys: body && typeof body === 'object' ? Object.keys(body).sort() : [],
      body: body ? JSON.parse(JSON.stringify(body)) : null,
      at: Date.now(),
    };
    mock.translateCalls.push(entry);

    const mode = mock.modeOverride || mock.mode;
    if (mode === 'unavailable') {
      return json(route, 503, {
        error: 'Tamil translation is not configured right now.',
        code: 'TRANSLATION_NOT_CONFIGURED',
      });
    }
    if (mode === 'xss') {
      return json(route, 200, { language: 'ta', text: XSS_PAYLOAD });
    }
    if (mock.failOnceTexts.has(entry.text)) {
      mock.failOnceTexts.delete(entry.text);
      return json(route, 503, {
        error: 'Tamil translation is temporarily unavailable. Please try again.',
        code: 'TRANSLATION_UNAVAILABLE',
      });
    }
    if (mock.failOnceContexts.has(entry.context)) {
      mock.failOnceContexts.delete(entry.context);
      return json(route, 503, {
        error: 'Tamil translation is temporarily unavailable. Please try again.',
        code: 'TRANSLATION_UNAVAILABLE',
      });
    }
    if (mock.delayMs > 0) await sleep(mock.delayMs);
    return json(route, 200, { language: 'ta', text: mockTamil(entry.text) });
  }

  mock.unknownApiCalls.push({ method, path: rawPath, body });
  return json(route, 200, {});
}

function attachDiagnostics(page) {
  const diag = {
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    requests: [],
  };
  page.on('console', (m) => {
    if (m.type() === 'error') diag.consoleErrors.push({ text: m.text(), location: m.location() });
  });
  page.on('pageerror', (e) => diag.pageErrors.push({ message: e.message }));
  page.on('requestfailed', (req) => {
    diag.failedRequests.push({ url: req.url(), error: req.failure() ? req.failure().errorText : 'failed' });
  });
  page.on('request', (req) => {
    try {
      const u = new URL(req.url());
      if (u.pathname.startsWith('/api/')) diag.requests.push({ method: req.method(), path: u.pathname });
    } catch (_) { /* ignore */ }
  });
  return diag;
}

async function openPage(browser, { viewport, theme = 'light', reducedMotion = 'no-preference', mockOptions = {} }) {
  const mock = createMock(mockOptions);
  const context = await browser.newContext({
    viewport,
    colorScheme: theme,
    reducedMotion,
    deviceScaleFactor: 1,
  });
  await context.addInitScript(({ t }) => {
    try {
      window.LINGROW_API_BASE = window.location.origin;
      localStorage.setItem('lingrow_token', 'mock-token');
      localStorage.setItem('lingrow_theme', t);
      sessionStorage.clear();
    } catch (_) { /* ignore */ }
  }, { t: theme });
  await context.route('**/api/**', async (route, request) => {
    try {
      await handleApi(route, request, mock);
    } catch (err) {
      try { await json(route, 500, { error: 'Harness error' }); } catch (_) { /* ignore */ }
    }
  });
  await context.route(/^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net)\//, (route) => {
    return route.fulfill({ status: 200, contentType: 'text/css; charset=utf-8', body: '' });
  });
  const page = await context.newPage();
  const diag = attachDiagnostics(page);
  return { context, page, mock, diag };
}

async function screenshot(page, name) {
  const file = path.join(SHOTS, name);
  await page.screenshot({ path: file, fullPage: false });
  return path.relative(__dirname, file).replace(/\\/g, '/');
}

async function waitForTamilDone(page, selector, minCount = 1, timeout = 15000) {
  await page.waitForFunction(({ sel, min }) => {
    const nodes = Array.from(document.querySelectorAll(sel));
    return nodes.length >= min && nodes.every((node) => node.classList.contains('is-done') && !node.hidden);
  }, { sel: selector, min: minCount }, { timeout });
}

async function run() {
  const serverHandle = await startStaticServer();
  const BASE = serverHandle.origin;
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  const results = {
    feature: 'tamil-translation',
    generatedAt: new Date().toISOString(),
    browser: 'System Chrome via backend/node_modules/playwright-core (all /api/** mocked)',
    checks: {},
    failures: [],
    diagnostics: [],
    screenshots: [],
    translateCallsByScenario: {},
  };
  function check(cond, name, detail) {
    const ok = Boolean(cond);
    results.checks[name] = ok;
    if (!ok) {
      results.failures.push({ name, detail: detail === undefined ? null : detail });
      console.log(`FAIL ${name}${detail !== undefined ? ` :: ${JSON.stringify(detail)}` : ''}`);
    } else {
      console.log(`PASS ${name}`);
    }
    return ok;
  }
  function finishDiagnostics(label, diag) {
    const unexpectedConsoleErrors = diag.consoleErrors.filter((entry) => {
      const url = (entry.location && entry.location.url) || '';
      return !(url.endsWith('/api/translate/ta') && /status of 503/.test(entry.text || ''));
    });
    results.diagnostics.push({
      label,
      consoleErrors: diag.consoleErrors,
      unexpectedConsoleErrors,
      pageErrors: diag.pageErrors,
      failedRequests: diag.failedRequests,
    });
    check(diag.pageErrors.length === 0, `${label}: no uncaught page errors`, diag.pageErrors);
    check(unexpectedConsoleErrors.length === 0, `${label}: no unexpected console errors`, unexpectedConsoleErrors);
  }

  try {
    /* ---------------------------------------------------------------
       1. Grammar Castle functional flow (desktop, light)
       --------------------------------------------------------------- */
    {
      const { context, page, mock, diag } = await openPage(browser, {
        viewport: { width: 1440, height: 900 },
        theme: 'light',
        mockOptions: { delayMs: 350 },
      });

      await page.goto(`${BASE}/#grammar`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.da-grammar__hero', { timeout: 20000 });
      await page.waitForFunction(() => document.querySelectorAll('.grammar-topic').length === 3 && !!document.querySelector('[data-tamil-toggle]'), null, { timeout: 20000 });
      await page.waitForTimeout(120);

      const initial = await page.evaluate(() => {
        const toggle = document.querySelector('[data-tamil-toggle]');
        return {
          view: S.view,
          heroTitle: document.querySelector('.da-grammar__title')?.textContent.trim(),
          englishTitles: Array.from(document.querySelectorAll('.grammar-topic__title')).map((e) => e.textContent.trim()),
          toggleText: toggle.textContent.replace(/\s+/g, ' ').trim(),
          hasLanguagesIcon: !!toggle.querySelector('svg.lucide-languages'),
          pressed: toggle.getAttribute('aria-pressed'),
          expanded: toggle.getAttribute('aria-expanded'),
          liveRegionPolite: toggle.closest('.da-tamil-toolbar')?.querySelector('[data-tamil-live]')?.getAttribute('aria-live'),
          allSlotsHidden: Array.from(document.querySelectorAll('[data-tamil-slot]')).every((s) => s.hidden),
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      check(initial.view === 'grammar', 'grammar: route renders on #grammar', initial.view);
      check(initial.heroTitle === 'Grammar Castle', 'grammar: English hero title visible', initial.heroTitle);
      check(initial.englishTitles.some((t) => t.includes('Nouns and Pronouns')), 'grammar: English topic titles visible on load', initial.englishTitles);
      check(initial.toggleText.includes('தமிழில் பார்க்க'), 'grammar: compact toggle shows தமிழில் பார்க்க', initial.toggleText);
      check(initial.hasLanguagesIcon, 'grammar: toggle uses languages icon');
      check(initial.pressed === 'false' && initial.expanded === 'false', 'grammar: toggle exposes collapsed/default accessible state', initial);
      check(initial.liveRegionPolite === 'polite', 'grammar: screen-reader live region is polite');
      check(initial.allSlotsHidden, 'grammar: translation slots hidden before opt-in');
      check(mock.translateCalls.length === 0, 'grammar: zero translation requests before opt-in', mock.translateCalls.length);
      check(!initial.overflow, 'grammar: no horizontal overflow on 1440px before opt-in');

      await page.click('[data-tamil-toggle]');
      await page.waitForSelector('.grammar-topic .da-tamil-slot.is-loading', { timeout: 5000 });
      const loading = await page.evaluate(() => {
        const slot = document.querySelector('.grammar-topic .da-tamil-slot.is-loading');
        const toggle = document.querySelector('[data-tamil-toggle]');
        return {
          ariaBusy: slot.getAttribute('aria-busy'),
          hasSkeleton: !!slot.querySelector('.da-tamil-skeleton'),
          marker: slot.querySelector('.da-tamil-slot__marker')?.textContent,
          markerLang: slot.querySelector('.da-tamil-slot__marker')?.getAttribute('lang'),
          pressed: toggle.getAttribute('aria-pressed'),
          expanded: toggle.getAttribute('aria-expanded'),
        };
      });
      check(loading.ariaBusy === 'true' && loading.hasSkeleton, 'grammar: loading state shows accessible skeleton', loading);
      check(loading.marker === 'தமிழ்' && loading.markerLang === 'ta', 'grammar: loading slot has Tamil marker', loading);
      check(loading.pressed === 'true' && loading.expanded === 'true', 'grammar: toggle expanded state updates immediately', loading);

      await waitForTamilDone(page, '.grammar-topic .da-tamil-slot', 3);
      const translated = await page.evaluate(() => {
        const card = document.querySelector('.grammar-topic');
        const slot = card.querySelector('.da-tamil-slot');
        const body = slot.querySelector('.da-tamil-slot__body');
        const marker = slot.querySelector('.da-tamil-slot__marker');
        const toggle = document.querySelector('[data-tamil-toggle]');
        const cs = getComputedStyle(slot);
        const bodyCs = getComputedStyle(body);
        return {
          englishTitleStillVisible: card.querySelector('.grammar-topic__title').textContent.includes('Nouns and Pronouns'),
          tamilText: body.textContent,
          markerText: marker.textContent,
          markerLang: marker.getAttribute('lang'),
          bodyLang: body.getAttribute('lang'),
          hidden: slot.hidden,
          display: cs.display,
          background: cs.backgroundColor,
          color: cs.color,
          fontFamily: bodyCs.fontFamily,
          pressed: toggle.getAttribute('aria-pressed'),
          expanded: toggle.getAttribute('aria-expanded'),
          note: document.querySelector('[data-tamil-note]').textContent,
          live: document.querySelector('[data-tamil-live]').textContent,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      check(translated.englishTitleStillVisible, 'grammar: English title stays visible above Tamil');
      check(translated.tamilText.includes('பெயர்ச்சொற்கள் மற்றும் பிரதிப்பெயர்ச்சொற்கள்'), 'grammar: topic title Tamil translation rendered', translated.tamilText);
      check(translated.markerText === 'தமிழ்' && translated.markerLang === 'ta', 'grammar: translated slot carries தமிழ் marker', translated.markerText);
      check(translated.bodyLang === 'ta', 'grammar: translated body lang=ta', translated.bodyLang);
      check(!translated.hidden && translated.display !== 'none', 'grammar: translated slot visible');
      check(translated.pressed === 'true' && translated.expanded === 'true', 'grammar: toggle reflects expanded state after success');
      check(translated.note.includes('Tamil appears below the English content'), 'grammar: status note describes English-first layout', translated.note);
      check(translated.live.length > 0, 'grammar: screen-reader announcement fired', translated.live);
      check(translated.background !== 'rgba(0, 0, 0, 0)' && translated.background !== translated.color, 'grammar: slot has cobalt-tinted surface distinct from text', { bg: translated.background, color: translated.color });
      check(/Noto Sans Tamil|Latha|Nirmala UI|Tamil/.test(translated.fontFamily), 'grammar: Tamil font fallback stack applied', translated.fontFamily);
      check(!translated.overflow, 'grammar: no horizontal overflow after translation renders on 1440px');

      const titleCalls = mock.translateCalls.filter((c) => c.context === 'grammar_title');
      check(titleCalls.length === 3, 'grammar: three visible topic titles translated via three calls', mock.translateCalls.map((c) => ({ t: c.text, c: c.context })));
      check(titleCalls.every((c) => c.keys.every((k) => k === 'text' || k === 'context') && c.keys.includes('text')), 'grammar: translation request body contains only allowed fields', titleCalls.map((c) => c.keys));
      check(titleCalls.every((c) => c.body.text && c.body.context && !('target' in c.body) && !('source' in c.body)), 'grammar: frontend never sends target/source overrides', titleCalls.map((c) => c.body));

      results.screenshots.push(await screenshot(page, 'grammar-catalogue-1440-light.png'));

      // Toggle off / on: English remains, cache prevents extra provider calls.
      await page.click('[data-tamil-toggle]');
      const offState = await page.evaluate(() => {
        const slots = Array.from(document.querySelectorAll('.grammar-topic .da-tamil-slot'));
        const toggle = document.querySelector('[data-tamil-toggle]');
        return {
          allHidden: slots.every((s) => s.hidden && getComputedStyle(s).display === 'none'),
          englishVisible: document.querySelector('.grammar-topic__title').textContent.includes('Nouns and Pronouns'),
          pressed: toggle.getAttribute('aria-pressed'),
          expanded: toggle.getAttribute('aria-expanded'),
          live: document.querySelector('[data-tamil-live]').textContent,
        };
      });
      check(offState.allHidden && offState.englishVisible, 'grammar: toggling off hides Tamil and keeps English visible', offState);
      check(offState.pressed === 'false' && offState.expanded === 'false', 'grammar: toggle off updates accessible state');
      check(offState.live.includes('hidden'), 'grammar: toggle off announced to screen readers', offState.live);

      await page.click('[data-tamil-toggle]');
      await waitForTamilDone(page, '.grammar-topic .da-tamil-slot', 3);
      await page.waitForTimeout(100);
      check(mock.translateCalls.length === 3, 'grammar: toggling back on reuses cache with zero new translation requests', mock.translateCalls.length);

      // Open lesson: English lesson content + English-first separate Tamil blocks.
      await page.click('[data-start-grammar="g1"]');
      await page.waitForSelector('#da-grammar-lesson-title', { timeout: 15000 });
      await page.waitForSelector('.grammar-rule', { timeout: 15000 });
      await waitForTamilDone(page, '.grammar-lesson .da-tamil-slot', 5);
      const lesson = await page.evaluate(() => {
        const root = document.querySelector('.grammar-lesson');
        const title = root.querySelector('#da-grammar-lesson-title');
        const desc = root.querySelector('.grammar-lesson__desc');
        const rule = root.querySelector('.grammar-rule');
        const ruleBody = rule.querySelector('.grammar-rule__body');
        const ruleSlot = rule.querySelector(':scope > .da-tamil-slot');
        const titleSlot = title.querySelector('.da-tamil-slot');
        return {
          titleEnglish: title.textContent.includes('Nouns and Pronouns'),
          titleTamil: titleSlot?.querySelector('.da-tamil-slot__body')?.textContent || '',
          descEnglish: desc.textContent.includes('Learn how nouns name people'),
          descTamil: desc.querySelector('.da-tamil-slot__body')?.textContent || '',
          ruleEnglish: ruleBody.textContent.trim(),
          ruleSlotAfterBody: !!(ruleSlot && ruleSlot.previousElementSibling === ruleBody),
          ruleTamil: ruleSlot?.querySelector('.da-tamil-slot__body')?.textContent || '',
          noteSlotDone: !!root.querySelector('.grammar-lesson__note .da-tamil-slot.is-done'),
          hintSlotDone: !!root.querySelector('.da-grammar__start-hint .da-tamil-slot.is-done'),
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      check(lesson.titleEnglish && lesson.titleTamil.includes('பெயர்ச்சொற்கள்'), 'grammar lesson: English title with Tamil below', lesson);
      check(lesson.descEnglish && lesson.descTamil.includes('மனிதர்கள்') && lesson.descTamil.includes('கருத்துகளைப்'), 'grammar lesson: description English + Tamil below', lesson);
      check(lesson.ruleEnglish.includes('A noun names a person') && lesson.ruleSlotAfterBody && lesson.ruleTamil.includes('ஒரு பெயர்ச்சொல்'), 'grammar lesson: ruleSummary remains full English and Tamil is a separate block beneath it', lesson);
      check(lesson.noteSlotDone && lesson.hintSlotDone, 'grammar lesson: static instructions translated');
      check(!lesson.overflow, 'grammar lesson: no horizontal overflow at 1440px');

      const titleCallsAfterLesson = mock.translateCalls.filter((c) => c.context === 'grammar_title' && c.text === 'Nouns and Pronouns');
      check(titleCallsAfterLesson.length === 1, 'grammar lesson: shared title translation reuses cache (one call total)', titleCallsAfterLesson.length);
      const lessonContexts = new Set(mock.translateCalls.map((c) => c.context));
      check(lessonContexts.has('grammar_description') && lessonContexts.has('grammar_rule') && lessonContexts.has('grammar_instruction'), 'grammar lesson: expected contexts sent to proxy', Array.from(lessonContexts));

      results.screenshots.push(await screenshot(page, 'grammar-lesson-1440-light.png'));

      // Start 10-question test (2 mock questions).
      await page.click('#btn-start-test-10q');
      await page.waitForSelector('.grammar-test .grammar-q-card', { timeout: 15000 });
      await waitForTamilDone(page, '.grammar-q-card .da-tamil-slot', 2);
      const testPre = await page.evaluate(() => {
        const card = document.querySelector('.grammar-q-card');
        const title = card.querySelector('.grammar-q-card__title');
        return {
          questionEnglish: title.textContent.includes('Which word is a noun in the sentence'),
          questionTamil: title.querySelector('.da-tamil-slot__body')?.textContent || '',
          optionCount: card.querySelectorAll('.grammar-options .grammar-option').length,
          optionsHaveSlots: card.querySelectorAll('.grammar-options [data-tamil-slot]').length,
          optionsEnglish: Array.from(card.querySelectorAll('.grammar-options .ui-choice__label')).map((e) => e.textContent.trim()),
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      check(testPre.questionEnglish && testPre.questionTamil.includes('எந்தச் சொல் பெயர்ச்சொல்'), 'grammar test: question stem English + Tamil below', testPre);
      check(testPre.optionCount === 4 && testPre.optionsHaveSlots === 0 && testPre.optionsEnglish.includes('dog'), 'grammar test: answer options remain English and untranslated', testPre);

      // Check first answer correctly.
      await page.locator('input[name="q_0"][value="2"]').check({ force: true });
      await page.waitForFunction(() => {
        const btn = document.querySelector('[data-check-q="0"]');
        return btn && !btn.disabled;
      }, null, { timeout: 5000 });
      await page.click('[data-check-q="0"]');
      await page.waitForSelector('#check-feedback-0 .da-tamil-slot.is-done', { timeout: 10000 });
      const fb0 = await page.evaluate(() => {
        const fb = document.querySelector('#check-feedback-0');
        const card = document.querySelector('#grammar-q-card-0');
        return {
          english: fb.textContent.includes('Correct') && fb.textContent.includes('"Dog" names an animal'),
          tamil: fb.querySelector('.da-tamil-slot__body')?.textContent || '',
          inputsDisabled: Array.from(card.querySelectorAll('input[name="q_0"]')).every((i) => i.disabled),
          checkText: document.querySelector('[data-check-q="0"]').textContent.trim(),
        };
      });
      check(fb0.english && fb0.tamil.includes('விலங்கைக் குறிக்கிறது'), 'grammar test: answer feedback English + Tamil below', fb0);
      check(fb0.inputsDisabled && fb0.checkText === 'Checked', 'grammar test: existing lock-on-check behavior unchanged', fb0);

      // Check second answer incorrectly (answer is option A/0, choose B/1).
      await page.locator('input[name="q_1"][value="1"]').check({ force: true });
      await page.waitForFunction(() => {
        const btn = document.querySelector('[data-check-q="1"]');
        return btn && !btn.disabled;
      }, null, { timeout: 5000 });
      await page.click('[data-check-q="1"]');
      await page.waitForSelector('#check-feedback-1 .da-tamil-slot.is-done', { timeout: 10000 });
      const fb1 = await page.evaluate(() => {
        const fb = document.querySelector('#check-feedback-1');
        return {
          english: fb.textContent.includes('Not quite - the answer is A') && fb.textContent.includes('"She" is a subject pronoun'),
          tamil: fb.querySelector('.da-tamil-slot__body')?.textContent || '',
        };
      });
      check(fb1.english && fb1.tamil.includes('எழுவாய் பிரதிப்பெயர்ச்சொல்'), 'grammar test: incorrect feedback English + Tamil below', fb1);

      // Submit test -> results and answer review.
      await page.click('#submit-grammar-10q-btn');
      await page.waitForSelector('#grammar-results-10q .grammar-result', { timeout: 15000 });
      await waitForTamilDone(page, '#grammar-results-10q .da-tamil-slot', 5);
      if (await page.$('#celebration-close-btn')) {
        await page.click('#celebration-close-btn');
        await page.waitForTimeout(450);
      }
      const resultState = await page.evaluate(() => {
        const root = document.querySelector('#grammar-results-10q');
        const score = root.querySelector('.grammar-result__score')?.textContent.trim();
        const label = root.querySelector('.grammar-result__label')?.textContent.replace(/\s+/g, ' ').trim();
        const message = root.querySelector('.grammar-result__message');
        const reviews = Array.from(root.querySelectorAll('.grammar-review'));
        return {
          score,
          label,
          messageEnglish: message?.textContent.includes('Topic passed! You unlocked the next topic.'),
          messageTamil: message?.querySelector('.da-tamil-slot__body')?.textContent || '',
          reviewCount: reviews.length,
          reviewQuestionEnglish: reviews[0]?.querySelector('.grammar-review__q')?.textContent.includes('Which word is a noun'),
          reviewQuestionTamil: reviews[0]?.querySelector('.grammar-review__q .da-tamil-slot__body')?.textContent || '',
          reviewExplanationEnglish: reviews[0]?.querySelector('.grammar-review__why')?.textContent.includes('"Dog" names an animal'),
          reviewExplanationTamil: reviews[0]?.querySelector(':scope > .da-tamil-slot .da-tamil-slot__body')?.textContent || '',
          reviewAnswerRowsEnglish: Array.from(reviews[0]?.querySelectorAll('.grammar-review__row') || []).map((e) => e.textContent.replace(/\s+/g, ' ').trim()),
          resultsSlots: root.querySelectorAll('.da-tamil-slot').length,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      check(resultState.score === '50%' && resultState.label.includes('Topic passed and unlocked'), 'grammar results: existing score/pass rendering unchanged', resultState);
      check(resultState.messageEnglish && resultState.messageTamil.includes('தலைப்பு தேர்ச்சி'), 'grammar results: English feedback message + Tamil below', resultState);
      check(resultState.reviewCount === 2 && resultState.reviewQuestionEnglish && resultState.reviewQuestionTamil.includes('எந்தச் சொல் பெயர்ச்சொல்'), 'grammar results: review question English + Tamil below', resultState);
      check(resultState.reviewExplanationEnglish && resultState.reviewExplanationTamil.includes('விலங்கைக் குறிக்கிறது'), 'grammar results: review explanation English + Tamil block below', resultState);
      check(resultState.reviewAnswerRowsEnglish.some((t) => t.includes('Your answer')) && resultState.reviewAnswerRowsEnglish.some((t) => t.includes('dog')), 'grammar results: answer rows remain English and untranslated', resultState.reviewAnswerRowsEnglish);
      check(mock.grammarSubmitCalls.length === 1 && JSON.stringify(mock.grammarSubmitCalls[0].body.answers) === JSON.stringify([2, 1]), 'grammar results: existing submit payload/flow unchanged', mock.grammarSubmitCalls);
      check(!resultState.overflow, 'grammar results: no horizontal overflow at 1440px');

      results.screenshots.push(await screenshot(page, 'grammar-results-1440-light.png'));

      check(mock.unknownApiCalls.length === 0, 'grammar flow: all API calls matched mocks', mock.unknownApiCalls);
      results.translateCallsByScenario.grammarFunctional = {
        total: mock.translateCalls.length,
        contexts: Array.from(new Set(mock.translateCalls.map((c) => c.context))),
        anySourceOrTargetOverride: mock.translateCalls.some((c) => 'target' in (c.body || {}) || 'source' in (c.body || {})),
      };
      finishDiagnostics('grammar functional', diag);
      await context.close();
    }

    /* ---------------------------------------------------------------
       2. Grammar failure -> retry (failures are not cached)
       --------------------------------------------------------------- */
    {
      const { context, page, mock, diag } = await openPage(browser, {
        viewport: { width: 1440, height: 900 },
        theme: 'light',
        mockOptions: { delayMs: 80, failOnceTexts: ['Nouns and Pronouns'] },
      });
      await page.goto(`${BASE}/#grammar`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.querySelectorAll('.grammar-topic').length === 3 && !!document.querySelector('[data-tamil-toggle]'), null, { timeout: 20000 });
      await page.click('[data-tamil-toggle]');
      await page.waitForSelector('.grammar-topic .da-tamil-slot.is-error', { timeout: 10000 });
      await page.waitForFunction(() => document.querySelectorAll('.grammar-topic .da-tamil-slot.is-done').length === 2, null, { timeout: 10000 });
      const errorState = await page.evaluate(() => {
        const slot = document.querySelector('.grammar-topic .da-tamil-slot.is-error');
        const retry = slot?.querySelector('.da-tamil-retry');
        const toggle = document.querySelector('[data-tamil-toggle]');
        return {
          message: slot?.querySelector('.da-tamil-slot__message')?.textContent || '',
          retryText: retry?.textContent.trim(),
          retryAria: retry?.getAttribute('aria-label'),
          live: document.querySelector('[data-tamil-live]').textContent,
          togglePressed: toggle.getAttribute('aria-pressed'),
          english: document.querySelector('.grammar-topic__title').textContent.includes('Nouns and Pronouns'),
        };
      });
      check(errorState.message.includes("Tamil translation couldn't load") && errorState.retryText === 'Retry' && errorState.retryAria === 'Retry Tamil translation', 'failure state: friendly message + accessible retry button', errorState);
      check(errorState.live.includes("couldn't load") && errorState.english, 'failure state: live announcement and English fallback remain', errorState);
      check(mock.translateCalls.length === 3, 'failure state: initial batch attempted each title once', mock.translateCalls.length);

      await page.click('.grammar-topic .da-tamil-slot.is-error .da-tamil-retry');
      await waitForTamilDone(page, '.grammar-topic .da-tamil-slot', 3);
      const afterRetry = await page.evaluate(() => {
        const card = document.querySelector('.grammar-topic');
        return {
          tamil: card.querySelector('.da-tamil-slot__body')?.textContent || '',
          retryButtonsLeft: document.querySelectorAll('.grammar-topic .da-tamil-retry').length,
        };
      });
      check(afterRetry.tamil.includes('பெயர்ச்சொற்கள்') && afterRetry.retryButtonsLeft === 0, 'retry success: failed translation retried and rendered (failure not cached)', afterRetry);
      check(mock.translateCalls.length === 4, 'retry success: exactly one new translation request for retry', mock.translateCalls.length);
      finishDiagnostics('grammar retry', diag);
      await context.close();
    }

    /* ---------------------------------------------------------------
       3. Configuration unavailable state (sticky, zero further attempts)
       --------------------------------------------------------------- */
    {
      const { context, page, mock, diag } = await openPage(browser, {
        viewport: { width: 1440, height: 900 },
        theme: 'light',
        mockOptions: { mode: 'unavailable' },
      });
      await page.goto(`${BASE}/#grammar`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.querySelectorAll('.grammar-topic').length === 3 && !!document.querySelector('[data-tamil-toggle]'), null, { timeout: 20000 });
      await page.click('[data-tamil-toggle]');
      await page.waitForFunction(() => {
        const all = Array.from(document.querySelectorAll('.grammar-topic .da-tamil-slot'));
        return all.length === 3 && all.every((s) => s.classList.contains('is-unavailable'));
      }, null, { timeout: 10000 });
      const unavailableState = await page.evaluate(() => {
        const slots = Array.from(document.querySelectorAll('.grammar-topic .da-tamil-slot'));
        const note = document.querySelector('[data-tamil-note]');
        const toggle = document.querySelector('[data-tamil-toggle]');
        return {
          allUnavailable: slots.every((s) => s.classList.contains('is-unavailable') && s.querySelector('.da-tamil-slot__message')?.textContent.includes("isn't available right now")),
          note: note.textContent,
          noteUnavailable: note.classList.contains('is-unavailable'),
          togglePressed: toggle.getAttribute('aria-pressed'),
          englishTitles: Array.from(document.querySelectorAll('.grammar-topic__title')).map((e) => e.textContent),
          bodyText: document.body.textContent,
        };
      });
      check(unavailableState.allUnavailable, 'unavailable: all slots show friendly config-unavailable message', unavailableState);
      check(unavailableState.note.includes("isn't available right now") && unavailableState.noteUnavailable, 'unavailable: toolbar note explains configuration state', unavailableState.note);
      check(unavailableState.englishTitles.some((t) => t.includes('Nouns and Pronouns')), 'unavailable: English content stays visible and usable');
      check(!/GOOGLE_CLOUD|GOOGLE_APPLICATION|projectId|credentialPath/i.test(unavailableState.bodyText), 'unavailable: no provider configuration details exposed in DOM');

      const callsAtUnavailable = mock.translateCalls.length;
      check(callsAtUnavailable <= 3, 'unavailable: at most one proxy attempt per initially visible slot', callsAtUnavailable);
      await page.click('[data-tamil-toggle]');
      await page.click('[data-tamil-toggle]');
      await page.waitForTimeout(150);
      check(mock.translateCalls.length === callsAtUnavailable, 'unavailable: sticky state makes zero further proxy attempts on toggle', { before: callsAtUnavailable, after: mock.translateCalls.length });
      check(await page.evaluate(() => Array.from(document.querySelectorAll('.grammar-topic .da-tamil-slot')).every((s) => s.classList.contains('is-unavailable'))), 'unavailable: slots stay unavailable after toggle');
      // English search/filter still works.
      await page.fill('#grammar-search-input', 'Nouns');
      await page.waitForTimeout(120);
      const filteredCount = await page.evaluate(() => document.querySelectorAll('.grammar-topic').length);
      check(filteredCount === 1, 'unavailable: English catalogue search/filter remains functional', filteredCount);
      finishDiagnostics('grammar unavailable', diag);
      await context.close();
    }

    /* ---------------------------------------------------------------
       4. HTML/script output rendered as text (no XSS)
       --------------------------------------------------------------- */
    {
      const { context, page, mock, diag } = await openPage(browser, {
        viewport: { width: 1440, height: 900 },
        theme: 'light',
        mockOptions: { mode: 'xss' },
      });
      await page.goto(`${BASE}/#grammar`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.querySelectorAll('.grammar-topic').length === 3 && !!document.querySelector('[data-tamil-toggle]'), null, { timeout: 20000 });
      await page.click('[data-tamil-toggle]');
      await waitForTamilDone(page, '.grammar-topic .da-tamil-slot', 3);
      const xss = await page.evaluate((payload) => {
        const slots = Array.from(document.querySelectorAll('.grammar-topic .da-tamil-slot'));
        return {
          textMatches: slots.every((s) => s.querySelector('.da-tamil-slot__body')?.textContent === payload),
          injectedElements: document.querySelectorAll('.da-tamil-slot img, .da-tamil-slot script').length,
          xssFlag: typeof window.__tamilXss,
          slotHtmlHasNoImg: slots.every((s) => !s.querySelector('img') && !s.querySelector('script')),
        };
      }, XSS_PAYLOAD);
      check(xss.textMatches && xss.slotHtmlHasNoImg && xss.injectedElements === 0, 'xss: provider HTML/script payload rendered strictly as text', xss);
      check(xss.xssFlag === 'undefined', 'xss: no script executed from translated output', xss.xssFlag);
      finishDiagnostics('grammar xss', diag);
      await context.close();
    }

    /* ---------------------------------------------------------------
       5. Keyboard accessibility + reduced motion
       --------------------------------------------------------------- */
    {
      const { context, page, mock, diag } = await openPage(browser, {
        viewport: { width: 1440, height: 900 },
        theme: 'dark',
        reducedMotion: 'reduce',
        mockOptions: { delayMs: 400 },
      });
      await page.goto(`${BASE}/#grammar`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.querySelectorAll('.grammar-topic').length === 3 && !!document.querySelector('[data-tamil-toggle]'), null, { timeout: 20000 });
      let focusedToggle = false;
      for (let i = 0; i < 80; i += 1) {
        await page.keyboard.press('Tab');
        focusedToggle = await page.evaluate(() => !!document.activeElement && document.activeElement.matches('[data-tamil-toggle]'));
        if (focusedToggle) break;
      }
      check(focusedToggle, 'keyboard: toggle reachable via Tab');
      const focusState = await page.evaluate(() => {
        const t = document.querySelector('[data-tamil-toggle]');
        const cs = getComputedStyle(t);
        return {
          focusVisible: t.matches(':focus-visible'),
          outlineStyle: cs.outlineStyle,
          outlineWidth: parseFloat(cs.outlineWidth) || 0,
          outlineColor: cs.outlineColor,
        };
      });
      check(focusState.focusVisible && focusState.outlineStyle !== 'none' && focusState.outlineWidth > 0, 'keyboard: toggle has visible focus indicator', focusState);

      await page.keyboard.press('Enter');
      await page.waitForSelector('.grammar-topic .da-tamil-slot.is-loading .da-tamil-skeleton', { timeout: 5000 });
      const reduced = await page.evaluate(() => {
        const skel = document.querySelector('.da-tamil-skeleton');
        const toggle = document.querySelector('[data-tamil-toggle]');
        return {
          skelAnimation: getComputedStyle(skel).animationName,
          togglePressed: toggle.getAttribute('aria-pressed'),
          toggleExpanded: toggle.getAttribute('aria-expanded'),
        };
      });
      check(reduced.skelAnimation === 'none', 'reduced motion: loading skeleton animation disabled', reduced.skelAnimation);
      check(reduced.togglePressed === 'true' && reduced.toggleExpanded === 'true', 'keyboard: Enter toggles translations on and updates state', reduced);
      await page.keyboard.press('Space');
      const afterSpace = await page.evaluate(() => {
        const toggle = document.querySelector('[data-tamil-toggle]');
        return {
          pressed: toggle.getAttribute('aria-pressed'),
          expanded: toggle.getAttribute('aria-expanded'),
          allHidden: Array.from(document.querySelectorAll('.grammar-topic .da-tamil-slot')).every((s) => s.hidden),
        };
      });
      check(afterSpace.pressed === 'false' && afterSpace.expanded === 'false' && afterSpace.allHidden, 'keyboard: Space toggles translations off and hides slots', afterSpace);
      check(mock.translateCalls.length >= 1, 'keyboard: keyboard-triggered enable made translation request', mock.translateCalls.length);
      finishDiagnostics('grammar keyboard/reduced-motion', diag);
      await context.close();
    }

    /* ---------------------------------------------------------------
       6. Vocabulary Forest functional flow (desktop, light)
       --------------------------------------------------------------- */
    {
      const { context, page, mock, diag } = await openPage(browser, {
        viewport: { width: 1440, height: 900 },
        theme: 'light',
        mockOptions: { delayMs: 300 },
      });
      await page.goto(`${BASE}/#vocabulary`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.da-vocabulary .da-vocabulary-card', { timeout: 20000 });
      await page.waitForSelector('.da-vocabulary [data-tamil-toggle]', { timeout: 10000 });
      await page.waitForTimeout(120);

      const initial = await page.evaluate(() => {
        const toggle = document.querySelector('.da-vocabulary [data-tamil-toggle]');
        const card = document.querySelector('.da-vocabulary-card');
        return {
          view: S.view,
          heading: document.querySelector('.da-vocabulary .section-title')?.textContent.replace(/\s+/g, ' ').trim(),
          frontWord: card.querySelector('.flashcard-front')?.textContent.includes('abundant'),
          toggleText: toggle.textContent.replace(/\s+/g, ' ').trim(),
          hasIcon: !!toggle.querySelector('svg.lucide-languages'),
          pressed: toggle.getAttribute('aria-pressed'),
          expanded: toggle.getAttribute('aria-expanded'),
          allSlotsHidden: Array.from(document.querySelectorAll('.da-vocabulary [data-tamil-slot]')).every((s) => s.hidden),
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      check(initial.view === 'vocabulary' && initial.heading?.includes('Daily Vocabulary'), 'vocabulary: route renders Vocabulary Forest', initial);
      check(initial.frontWord, 'vocabulary: English word visible on flashcard front');
      check(initial.toggleText.includes('தமிழில் பார்க்க') && initial.hasIcon, 'vocabulary: compact toggle shows icon + தமிழில் பார்க்க', initial);
      check(initial.pressed === 'false' && initial.expanded === 'false' && initial.allSlotsHidden, 'vocabulary: translation is off by default and slots hidden');
      check(mock.translateCalls.length === 0, 'vocabulary: zero translation requests on initial load', mock.translateCalls.length);
      check(!initial.overflow, 'vocabulary: no horizontal overflow at 1440px before opt-in');

      // Flip card: English definition/example visible before opt-in.
      await page.click('#deck-flip-btn');
      const flipped = await page.evaluate(() => {
        const card = document.querySelector('.da-vocabulary-card');
        const inner = card.querySelector('.flashcard-3d-inner');
        const back = card.querySelector('.flashcard-back');
        return {
          flipped: inner.classList.contains('flipped'),
          definitionEnglish: back.textContent.includes('existing in large quantities'),
          exampleEnglish: back.textContent.includes('The forest has abundant rainfall.'),
          slotsHidden: Array.from(card.querySelectorAll('[data-tamil-slot]')).every((s) => s.hidden),
        };
      });
      check(flipped.flipped && flipped.definitionEnglish && flipped.exampleEnglish, 'vocabulary: existing flashcard flip and English meaning/example work', flipped);
      check(flipped.slotsHidden, 'vocabulary: Tamil slots stay hidden until toggle');

      await page.click('.da-vocabulary [data-tamil-toggle]');
      await page.waitForSelector('.da-vocabulary .da-vocabulary-card .da-tamil-slot.is-loading', { timeout: 5000 });
      const loading = await page.evaluate(() => {
        const slot = document.querySelector('.da-vocabulary .da-vocabulary-card .da-tamil-slot.is-loading');
        const toggle = document.querySelector('.da-vocabulary [data-tamil-toggle]');
        return {
          ariaBusy: slot.getAttribute('aria-busy'),
          skeleton: !!slot.querySelector('.da-tamil-skeleton'),
          marker: slot.querySelector('.da-tamil-slot__marker')?.textContent,
          pressed: toggle.getAttribute('aria-pressed'),
          expanded: toggle.getAttribute('aria-expanded'),
        };
      });
      check(loading.ariaBusy === 'true' && loading.skeleton && loading.marker === 'தமிழ்', 'vocabulary: loading skeleton + Tamil marker shown', loading);
      check(loading.pressed === 'true' && loading.expanded === 'true', 'vocabulary: toggle expanded state on enable', loading);

      await waitForTamilDone(page, '.da-vocabulary .da-vocabulary-card .da-tamil-slot', 2);
      const cardTranslated = await page.evaluate(() => {
        const card = document.querySelector('.da-vocabulary-card');
        const front = card.querySelector('.flashcard-front');
        const back = card.querySelector('.flashcard-back');
        const slots = Array.from(card.querySelectorAll('.da-tamil-slot'));
        const firstCs = getComputedStyle(slots[0]);
        const bodyCs = getComputedStyle(slots[0].querySelector('.da-tamil-slot__body'));
        return {
          wordStillVisible: front.textContent.includes('abundant'),
          definitionEnglish: back.textContent.includes('existing in large quantities; plentiful'),
          exampleEnglish: back.textContent.includes('The forest has abundant rainfall.'),
          slots: slots.map((s) => ({
            context: s.dataset.tamilContext,
            text: s.querySelector('.da-tamil-slot__body')?.textContent || '',
            marker: s.querySelector('.da-tamil-slot__marker')?.textContent || '',
            lang: s.querySelector('.da-tamil-slot__body')?.getAttribute('lang'),
            hidden: s.hidden,
            display: getComputedStyle(s).display,
          })),
          background: firstCs.backgroundColor,
          color: firstCs.color,
          fontFamily: bodyCs.fontFamily,
          note: document.querySelector('.da-vocabulary [data-tamil-note]').textContent,
          live: document.querySelector('.da-vocabulary [data-tamil-live]').textContent,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          layout: (() => {
            const inner = card.querySelector('.flashcard-3d-inner');
            const slotRects = slots.map((s) => s.getBoundingClientRect());
            const innerRect = inner.getBoundingClientRect();
            const nextRect = document.querySelector('#deck-next-btn').getBoundingClientRect();
            return {
              innerHeight: innerRect.height,
              slotsWithinCard: slotRects.every((r) => r.bottom <= innerRect.bottom + 1 && r.top >= innerRect.top - 1 && r.right <= innerRect.right + 1 && r.left >= innerRect.left - 1),
              controlsBelowCard: nextRect.top >= innerRect.bottom - 1,
            };
          })(),
        };
      });
      check(cardTranslated.wordStillVisible && cardTranslated.definitionEnglish && cardTranslated.exampleEnglish, 'vocabulary: English word, meaning, and example remain visible with Tamil on', cardTranslated);
      check(cardTranslated.slots.length === 2 && cardTranslated.slots[0].context === 'vocab_meaning' && cardTranslated.slots[0].text.includes('ஏராளமான') && cardTranslated.slots[0].marker === 'தமிழ்' && cardTranslated.slots[0].lang === 'ta', 'vocabulary: meaning translated below English with தமிழ் marker', cardTranslated.slots);
      check(cardTranslated.slots[1].context === 'vocab_example' && cardTranslated.slots[1].text.includes('காட்டில் ஏராளமான மழை'), 'vocabulary: example sentence meaning translated below English', cardTranslated.slots);
      check(cardTranslated.slots.every((s) => !s.hidden && s.display !== 'none'), 'vocabulary: translated slots visible');
      check(cardTranslated.background !== 'rgba(0, 0, 0, 0)' && cardTranslated.background !== cardTranslated.color, 'vocabulary: slot surface styled distinctly from text', { bg: cardTranslated.background, color: cardTranslated.color });
      check(/Noto Sans Tamil|Latha|Nirmala UI|Tamil/.test(cardTranslated.fontFamily), 'vocabulary: Tamil font fallback stack applied', cardTranslated.fontFamily);
      check(cardTranslated.live.length > 0, 'vocabulary: screen-reader announcement fired', cardTranslated.live);
      check(cardTranslated.layout.slotsWithinCard && cardTranslated.layout.controlsBelowCard, 'vocabulary: translated slots stay inside the flashcard and controls stay clear below', cardTranslated.layout);
      check(!cardTranslated.overflow, 'vocabulary: no horizontal overflow after translation at 1440px');
      await page.waitForTimeout(700);

      const firstCalls = mock.translateCalls.length;
      check(firstCalls === 2, 'vocabulary: meaning and example each requested once', mock.translateCalls.map((c) => ({ text: c.text, context: c.context })));
      check(mock.translateCalls.every((c) => c.keys.every((k) => k === 'text' || k === 'context')), 'vocabulary: request body fields limited to text/context', mock.translateCalls.map((c) => c.keys));
      results.screenshots.push(await screenshot(page, 'vocabulary-flashcard-1440-light.png'));

      // Toggle off/on reuses cache.
      await page.click('.da-vocabulary [data-tamil-toggle]');
      const off = await page.evaluate(() => {
        const card = document.querySelector('.da-vocabulary-card');
        return {
          allHidden: Array.from(card.querySelectorAll('.da-tamil-slot')).every((s) => s.hidden),
          englishStillVisible: card.querySelector('.flashcard-back').textContent.includes('existing in large quantities'),
          pressed: document.querySelector('.da-vocabulary [data-tamil-toggle]').getAttribute('aria-pressed'),
        };
      });
      check(off.allHidden && off.englishStillVisible && off.pressed === 'false', 'vocabulary: toggle off hides Tamil and preserves English flashcard', off);
      await page.click('.da-vocabulary [data-tamil-toggle]');
      await waitForTamilDone(page, '.da-vocabulary .da-vocabulary-card .da-tamil-slot', 2);
      await page.waitForTimeout(100);
      check(mock.translateCalls.length === firstCalls, 'vocabulary: toggle back on reuses frontend cache (zero new requests)', mock.translateCalls.length);

      // Navigate cards 2 and 3 (existing flow) while translation is on.
      await page.click('#deck-next-btn');
      await page.waitForFunction(() => document.querySelector('.da-vocabulary-card .flashcard-front')?.textContent.includes('cautious'), null, { timeout: 5000 });
      await waitForTamilDone(page, '.da-vocabulary .da-vocabulary-card .da-tamil-slot', 2);
      check(mock.translateCalls.some((c) => c.context === 'vocab_meaning' && c.text === 'careful to avoid danger or mistakes'), 'vocabulary: next card meaning translated on demand');
      await page.click('#deck-next-btn');
      await page.waitForFunction(() => document.querySelector('.da-vocabulary-card .flashcard-front')?.textContent.includes('diligent'), null, { timeout: 5000 });
      await waitForTamilDone(page, '.da-vocabulary .da-vocabulary-card .da-tamil-slot', 2);
      await page.waitForSelector('#skip-vocab-transition-btn', { timeout: 5000 });
      await page.click('#skip-vocab-transition-btn');
      await page.click('#deck-go-assessment-btn');
      await page.waitForSelector('#vqa-card-0 [data-qidx="0"]', { timeout: 15000 });

      const beforeAnswerExplanationCalls = mock.translateCalls.filter((c) => c.context === 'vocab_explanation').length;
      check(beforeAnswerExplanationCalls === 0, 'vocabulary assessment: explanation not translated before evaluation', beforeAnswerExplanationCalls);
      const assessmentBefore = await page.evaluate(() => {
        const card = document.querySelector('#vqa-card-0');
        return {
          promptEnglish: card.textContent.includes('What does "abundant" mean?'),
          options: Array.from(card.querySelectorAll('[data-qidx="0"]')).map((b) => b.textContent.replace(/\s+/g, ' ').trim()),
          optionsHaveSlots: card.querySelectorAll('[data-qidx="0"] [data-tamil-slot]').length,
          totalTranslateCalls: null,
        };
      });
      check(assessmentBefore.promptEnglish && assessmentBefore.options.length === 4 && assessmentBefore.options.some((o) => o.includes('existing in large quantities')) && assessmentBefore.optionsHaveSlots === 0, 'vocabulary assessment: prompt and English options unchanged before answer', assessmentBefore);

      await page.click('#vqa-card-0 [data-qidx="0"][data-oidx="1"]');
      await page.waitForSelector('#vqa-feedback-0 .da-tamil-slot.is-done', { timeout: 10000 });
      const assessmentAfter = await page.evaluate(() => {
        const card = document.querySelector('#vqa-card-0');
        const fb = document.querySelector('#vqa-feedback-0');
        return {
          pillEnglish: fb.querySelector('.pill')?.textContent.includes('Correct!'),
          explanationEnglish: fb.querySelector('.pill')?.textContent.includes('"Abundant" means existing in large quantities.'),
          explanationTamil: fb.querySelector('.da-tamil-slot__body')?.textContent || '',
          selectedDisabled: Array.from(card.querySelectorAll('[data-qidx="0"]')).every((b) => b.disabled),
          selectedLabelEnglish: card.querySelector('[data-qidx="0"][data-oidx="1"]')?.textContent.includes('existing in large quantities'),
          proceedVisible: !!document.querySelector('#proceed-to-step3-btn'),
        };
      });
      check(assessmentAfter.pillEnglish && assessmentAfter.explanationEnglish && assessmentAfter.explanationTamil.includes('“Abundant” என்றால்'), 'vocabulary assessment: explanation translated on demand after evaluation', assessmentAfter);
      check(assessmentAfter.selectedDisabled && assessmentAfter.selectedLabelEnglish && assessmentAfter.proceedVisible, 'vocabulary assessment: existing answer lock/scoring flow unchanged', assessmentAfter);
      check(mock.vocabAssessCalls.some((c) => c.body.selectedIndex === 1 && c.body.correctIndex === 1), 'vocabulary assessment: existing assessment payload sent', mock.vocabAssessCalls);
      const explCalls = mock.translateCalls.filter((c) => c.context === 'vocab_explanation');
      check(explCalls.length === 1 && explCalls[0].text === '"Abundant" means existing in large quantities.', 'vocabulary assessment: translate request sends explanation only, not student answer', explCalls.map((c) => c.body));
      check(!mock.translateCalls.some((c) => JSON.stringify(c.body).includes('selectedOption') || JSON.stringify(c.body).includes('existing in large quantities"')), 'vocabulary assessment: no student answer/option leaked to translation API');

      // Step 3 Speak It: meaning + instruction + spoken feedback; transcript never translated.
      await page.click('#proceed-to-step3-btn');
      await page.waitForSelector('#spoken-rec-btn', { timeout: 10000 });
      await waitForTamilDone(page, '.da-vocabulary .da-tamil-slot', 2);
      const spokenStart = await page.evaluate(() => {
        const root = document.querySelector('.da-vocabulary');
        const task = root.querySelector('.passage-box');
        return {
          word: root.textContent.includes('cautious'),
          meaningEnglish: root.textContent.includes('careful to avoid danger or mistakes'),
          meaningTamil: root.querySelector('.da-tamil-slot[data-tamil-context="vocab_meaning"] .da-tamil-slot__body')?.textContent || '',
          instructionEnglish: task.textContent.includes('Speak an original, natural English sentence aloud'),
          instructionTamil: task.querySelector('.da-tamil-slot__body')?.textContent || '',
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      check(spokenStart.word && spokenStart.meaningEnglish && spokenStart.meaningTamil.includes('கவனமாக'), 'vocabulary speaking: English word/meaning visible with Tamil meaning below', spokenStart);
      check(spokenStart.instructionEnglish && spokenStart.instructionTamil.includes('ஆங்கில வாக்கியத்தை உரக்கச் சொல்லுங்கள்'), 'vocabulary speaking: task instruction English + Tamil below', spokenStart);
      check(!spokenStart.overflow, 'vocabulary speaking: no horizontal overflow at 1440px');

      // Stub the mic recognizer (browser UI only) so no real audio permissions are needed.
      await page.evaluate(() => {
        SpeechInput.supported = true;
        SpeechInput.listening = false;
        SpeechInput.start = (opts) => {
          SpeechInput.listening = true;
          if (opts && typeof opts.onResult === 'function') opts.onResult({ final: '', interim: 'I am cautious.' });
          setTimeout(() => {
            SpeechInput.listening = false;
            if (opts && typeof opts.onEnd === 'function') opts.onEnd('I am cautious about busy roads.');
          }, 25);
        };
        SpeechInput.stop = () => { SpeechInput.listening = false; };
      });
      const transcript = 'I am cautious about busy roads.';
      await page.click('#spoken-rec-btn');
      await page.waitForFunction(() => {
        const result = document.querySelector('#spoken-rec-result');
        const slot = result?.querySelector('.da-tamil-slot.is-done');
        return !!slot && result.textContent.includes('Clear sentence with natural word use.');
      }, null, { timeout: 10000 });
      const spokenDone = await page.evaluate(() => {
        const result = document.querySelector('#spoken-rec-result');
        return {
          resultText: result.textContent.replace(/\s+/g, ' ').trim(),
          feedbackEnglish: result.textContent.includes('Clear sentence with natural word use.'),
          feedbackTamil: result.querySelector('.da-tamil-slot__body')?.textContent || '',
          passed: result.textContent.includes('Passed!'),
        };
      });
      check(spokenDone.feedbackEnglish && spokenDone.feedbackTamil.includes('இயல்பான சொல் பயன்பாட்டுடன்') && spokenDone.passed, 'vocabulary speaking: spoken feedback English + Tamil below', spokenDone);
      check(mock.vocabAssessCalls.some((c) => c.body.answerType === 'spoken' && c.body.spokenSentence === transcript), 'vocabulary speaking: original assessment request still carries transcript', mock.vocabAssessCalls.filter((c) => c.body.answerType === 'spoken'));
      check(!mock.translateCalls.some((c) => JSON.stringify(c.body).includes(transcript) || JSON.stringify(c.body).includes('I am cautious.')), 'vocabulary speaking: student spoken answer never sent to translation API', mock.translateCalls.filter((c) => JSON.stringify(c.body).includes('cautious about')));
      results.screenshots.push(await screenshot(page, 'vocabulary-speaking-1440-light.png'));

      results.translateCallsByScenario.vocabularyFunctional = {
        total: mock.translateCalls.length,
        contexts: Array.from(new Set(mock.translateCalls.map((c) => c.context))),
      };
      check(mock.unknownApiCalls.length === 0, 'vocabulary flow: all API calls matched mocks', mock.unknownApiCalls);
      finishDiagnostics('vocabulary functional', diag);
      await context.close();
    }

    /* ---------------------------------------------------------------
       7. Stale response / navigation race guard (and module preference)
       --------------------------------------------------------------- */
    {
      const { context, page, mock, diag } = await openPage(browser, {
        viewport: { width: 1440, height: 900 },
        theme: 'light',
        mockOptions: { delayMs: 700 },
      });
      await page.goto(`${BASE}/#grammar`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.querySelectorAll('.grammar-topic').length === 3 && !!document.querySelector('[data-tamil-toggle]'), null, { timeout: 20000 });
      await page.click('[data-tamil-toggle]');
      await page.waitForSelector('.grammar-topic .da-tamil-slot.is-loading', { timeout: 5000 });
      await page.evaluate(() => setView('vocabulary'));
      await page.waitForSelector('.da-vocabulary .da-vocabulary-card', { timeout: 15000 });
      await page.waitForTimeout(950);
      const afterStale = await page.evaluate(() => ({
        view: S.view,
        hasVocabulary: !!document.querySelector('.da-vocabulary'),
        hasGrammar: !!document.querySelector('.da-grammar'),
        staleGrammarSlotBodies: document.querySelectorAll('.da-vocabulary .da-tamil-slot__body').length,
        vocabularyWord: document.querySelector('.da-vocabulary-card .flashcard-front')?.textContent.includes('abundant'),
        vocabPref: localStorage.getItem('lingrow.tamil.vocabulary'),
        grammarPref: localStorage.getItem('lingrow.tamil.grammar'),
      }));
      check(afterStale.view === 'vocabulary' && afterStale.hasVocabulary && !afterStale.hasGrammar && afterStale.vocabularyWord, 'stale response: late grammar response does not overwrite vocabulary view', afterStale);
      check(afterStale.staleGrammarSlotBodies === 0, 'stale response: detached grammar slots were not painted into vocabulary DOM', afterStale);
      check(afterStale.grammarPref === '1' && afterStale.vocabPref !== '1', 'preference: grammar opt-in persisted independently; vocabulary remains opt-in', { grammar: afterStale.grammarPref, vocabulary: afterStale.vocabPref });

      // Start a slow vocabulary translation, then navigate back to grammar before it resolves.
      await page.click('.da-vocabulary [data-tamil-toggle]');
      await page.waitForSelector('.da-vocabulary .da-vocabulary-card .da-tamil-slot.is-loading', { timeout: 5000 });
      await page.evaluate(() => setView('grammar'));
      await page.waitForSelector('.da-grammar__hero', { timeout: 15000 });
      await waitForTamilDone(page, '.grammar-topic .da-tamil-slot', 3);
      await page.waitForTimeout(850);
      const backToGrammar = await page.evaluate(() => ({
        view: S.view,
        hasGrammar: !!document.querySelector('.da-grammar'),
        hasVocabulary: !!document.querySelector('.da-vocabulary'),
        grammarSlotsDone: document.querySelectorAll('.grammar-topic .da-tamil-slot.is-done').length,
        staleVocabText: document.body.textContent.includes('தமிழ்: I am cautious.'),
        grammarTogglePressed: document.querySelector('[data-tamil-toggle]')?.getAttribute('aria-pressed'),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      }));
      check(backToGrammar.hasGrammar && !backToGrammar.hasVocabulary && !backToGrammar.staleVocabText, 'stale response: late vocabulary response does not leak into grammar view', backToGrammar);
      check(backToGrammar.grammarTogglePressed === 'true' && backToGrammar.grammarSlotsDone === 3, 'preference: grammar Tamil preference restored on return using cache', backToGrammar);
      check(!backToGrammar.overflow, 'stale response: layout intact after navigation races');

      results.translateCallsByScenario.staleNavigation = {
        total: mock.translateCalls.length,
        contexts: Array.from(new Set(mock.translateCalls.map((c) => c.context))),
      };
      finishDiagnostics('stale navigation', diag);
      await context.close();
    }

    /* ---------------------------------------------------------------
       8. Responsive + light/dark matrix (1440 / 768 / 390)
       --------------------------------------------------------------- */
    const matrix = [
      { key: 'desktop', width: 1440, height: 900 },
      { key: 'tablet', width: 768, height: 1024 },
      { key: 'mobile', width: 390, height: 844 },
    ];
    const styleMatrix = {};
    for (const combo of matrix) {
      styleMatrix[combo.key] = {};
      for (const theme of ['light', 'dark']) {
        const { context, page, mock, diag } = await openPage(browser, {
          viewport: { width: combo.width, height: combo.height },
          theme,
          mockOptions: { delayMs: 0 },
        });
        await page.goto(`${BASE}/#grammar`, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => document.querySelectorAll('.grammar-topic').length === 3 && !!document.querySelector('[data-tamil-toggle]'), null, { timeout: 20000 });
        await page.click('[data-tamil-toggle]');
        await waitForTamilDone(page, '.grammar-topic .da-tamil-slot', 3);
        await page.waitForTimeout(120);
        const grammarMetrics = await page.evaluate(() => {
          const doc = document.documentElement;
          const root = document.querySelector('.da-grammar');
          const slot = document.querySelector('.grammar-topic .da-tamil-slot');
          const toggle = document.querySelector('[data-tamil-toggle]');
          const toolbar = document.querySelector('.da-tamil-toolbar');
          const rect = root.getBoundingClientRect();
          const slotCs = getComputedStyle(slot);
          const toolbarCs = getComputedStyle(toolbar);
          const toggleCs = getComputedStyle(toggle);
          return {
            viewport: window.innerWidth,
            docScrollWidth: doc.scrollWidth,
            bodyScrollWidth: document.body.scrollWidth,
            rootLeft: Math.round(rect.left),
            rootRight: Math.round(rect.right),
            slotBg: slotCs.backgroundColor,
            slotColor: slotCs.color,
            toolbarBg: toolbarCs.backgroundColor,
            toggleColor: toggleCs.color,
            toggleText: toggle.textContent.replace(/\s+/g, ' ').trim(),
            toggleVisible: !!(toggle.offsetWidth && toggle.offsetHeight),
          };
        });
        check(grammarMetrics.docScrollWidth <= grammarMetrics.viewport + 1 && grammarMetrics.rootLeft >= -1 && grammarMetrics.rootRight <= grammarMetrics.viewport + 1,
          `matrix ${combo.key}/${theme}: grammar no horizontal overflow`, grammarMetrics);
        check(grammarMetrics.toggleVisible && grammarMetrics.toggleText.includes('தமிழில் பார்க்க'), `matrix ${combo.key}/${theme}: grammar toggle visible`, grammarMetrics.toggleText);
        const gShot = await screenshot(page, `grammar-${combo.key}-${theme}.png`);
        results.screenshots.push(gShot);

        await page.evaluate(() => setView('vocabulary'));
        await page.waitForSelector('.da-vocabulary .da-vocabulary-card', { timeout: 15000 });
        await page.waitForSelector('.da-vocabulary [data-tamil-toggle]', { timeout: 5000 });
        await page.click('#deck-flip-btn');
        await page.click('.da-vocabulary [data-tamil-toggle]');
        await waitForTamilDone(page, '.da-vocabulary .da-vocabulary-card .da-tamil-slot', 2);
        await page.waitForTimeout(750);
        const vocabMetrics = await page.evaluate(() => {
          const doc = document.documentElement;
          const root = document.querySelector('.da-vocabulary');
          const slot = document.querySelector('.da-vocabulary-card .da-tamil-slot');
          const toggle = document.querySelector('.da-vocabulary [data-tamil-toggle]');
          const toolbar = document.querySelector('.da-vocabulary .da-tamil-toolbar');
          const rect = root.getBoundingClientRect();
          const slotCs = getComputedStyle(slot);
          const toolbarCs = getComputedStyle(toolbar);
          return {
            viewport: window.innerWidth,
            docScrollWidth: doc.scrollWidth,
            bodyScrollWidth: document.body.scrollWidth,
            rootLeft: Math.round(rect.left),
            rootRight: Math.round(rect.right),
            slotBg: slotCs.backgroundColor,
            slotColor: slotCs.color,
            slotPadding: slotCs.padding,
            toolbarBg: toolbarCs.backgroundColor,
            toolbarColor: toolbarCs.color,
            toggleVisible: !!(toggle.offsetWidth && toggle.offsetHeight),
            toggleText: toggle.textContent.replace(/\s+/g, ' ').trim(),
            englishVisible: root.textContent.includes('abundant') && root.textContent.includes('The forest has abundant rainfall.'),
          };
        });
        check(vocabMetrics.docScrollWidth <= vocabMetrics.viewport + 1 && vocabMetrics.rootLeft >= -1 && vocabMetrics.rootRight <= vocabMetrics.viewport + 1,
          `matrix ${combo.key}/${theme}: vocabulary no horizontal overflow`, vocabMetrics);
        check(vocabMetrics.toggleVisible && vocabMetrics.toggleText.includes('தமிழில் பார்க்க') && vocabMetrics.englishVisible,
          `matrix ${combo.key}/${theme}: vocabulary toggle + English visible`, vocabMetrics);
        check(mock.translateCalls.length >= 4, `matrix ${combo.key}/${theme}: translations loaded for both views`, mock.translateCalls.length);
        const vShot = await screenshot(page, `vocabulary-${combo.key}-${theme}.png`);
        results.screenshots.push(vShot);

        styleMatrix[combo.key][theme] = {
          grammar: { slotBg: grammarMetrics.slotBg, slotColor: grammarMetrics.slotColor, toolbarBg: grammarMetrics.toolbarBg },
          vocabulary: { slotBg: vocabMetrics.slotBg, slotColor: vocabMetrics.slotColor, toolbarBg: vocabMetrics.toolbarBg, toolbarColor: vocabMetrics.toolbarColor },
        };

        // Keep only real app API requests to this harness origin; all are mocked.
        check(diag.failedRequests.filter((r) => r.url.startsWith(BASE)).length === 0, `matrix ${combo.key}/${theme}: no failed local/app requests`, diag.failedRequests);
        check(mock.unknownApiCalls.length === 0, `matrix ${combo.key}/${theme}: all API calls mocked`, mock.unknownApiCalls);
        finishDiagnostics(`matrix ${combo.key}/${theme}`, diag);
        await context.close();
      }
      const light = styleMatrix[combo.key].light;
      const dark = styleMatrix[combo.key].dark;
      check(light.grammar.slotBg !== dark.grammar.slotBg, `theme ${combo.key}: grammar slot surface adapts light/dark`, { light: light.grammar.slotBg, dark: dark.grammar.slotBg });
      check(light.vocabulary.toolbarBg !== dark.vocabulary.toolbarBg, `theme ${combo.key}: vocabulary toolbar surface adapts light/dark`, { light: light.vocabulary.toolbarBg, dark: dark.vocabulary.toolbarBg });
      check(light.grammar.slotColor !== dark.grammar.slotColor || light.grammar.slotColor === 'rgb(238, 241, 250)', `theme ${combo.key}: grammar text color defined in both themes`, { light: light.grammar.slotColor, dark: dark.grammar.slotColor });
    }
    results.themeStyles = styleMatrix;

    results.passed = results.failures.length === 0;
    results.checksCount = Object.keys(results.checks).length;
    results.failedCount = results.failures.length;
  } catch (err) {
    results.failures.push({ name: 'harness-exception', detail: String(err && err.stack || err) });
    results.passed = false;
    console.error(err);
  } finally {
    await browser.close();
    await new Promise((resolve) => serverHandle.server.close(resolve));
  }

  fs.writeFileSync(path.join(OUT, 'verification-results.json'), JSON.stringify(results, null, 2));
  console.log(`\nChecks: ${Object.keys(results.checks).length}, failures: ${results.failures.length}`);
  console.log(`Results written to ${path.join(OUT, 'verification-results.json')}`);
  if (results.failures.length) process.exitCode = 1;
}

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
