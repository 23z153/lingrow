'use strict';

/**
 * Phase 3 live browser verification for Grammar Castle & Vocabulary Forest
 * Tamil translation UX (rendering, loading, errors/retry, cache/no-duplicate
 * requests, repeated navigation, responsive/mobile overflow, read-only
 * Idioms Grove, console/network diagnostics).
 *
 * Live backend http://127.0.0.1:5000 + real WSL IndicTrans2 service
 * http://127.0.0.1:8001. No API mocks for normal translation calls; a single
 * controlled 503 response is simulated in an isolated mobile browser context
 * to verify loading/error/retry UX (never sent to the backend).
 *
 * Safety:
 * - Signs a short-lived access token in-process for the existing onboarded
 *   demo student (read-only DB lookup; no login/refresh/logout writes).
 * - Injects the token into isolated browser contexts; never persisted to disk.
 * - Allows only GET/HEAD/OPTIONS plus POST /api/translate/ta. Any other API
 *   request is aborted and reported as a verification failure.
 * - No personal student data (name/email/id) is written to the results file.
 * - Does not submit tests, assessment answers, reviews, prompts, or progress.
 *
 * Run from the repo root:
 *   node docs/stitch/dragon-academy/verification/indictrans2-tamil-quality-validation/verify-quality-browser.js
 */

const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '../../../../..');
const BACKEND = path.join(REPO, 'backend');
const { chromium } = require(path.join(BACKEND, 'node_modules/playwright-core'));
const mongoose = require(path.join(BACKEND, 'node_modules/mongoose'));
const User = require(path.join(BACKEND, 'src/models/User'));
const { signAccessToken } = require(path.join(BACKEND, 'src/utils/tokens'));

require(path.join(BACKEND, 'node_modules/dotenv')).config({ path: path.join(BACKEND, '.env') });

const BASE = process.env.LIVE_API_BASE || 'http://127.0.0.1:5000';
const SERVICE_URL = process.env.INDICTRANS2_SERVICE_URL || 'http://127.0.0.1:8001';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = __dirname;
const SHOTS = path.join(OUT, 'screenshots');
const OUT_FILE = path.join(OUT, 'live-browser-results.json');
const TAMIL_PATTERN = /[\u0B80-\u0BFF]/u;
const INTERNALS_PATTERN = /127\.0\.0\.1:8001|indictrans2|model_path|\/mnt\/|Traceback|GOOGLE_APPLICATION/i;

fs.mkdirSync(SHOTS, { recursive: true });

function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

async function getExistingStudent(email) {
  await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  try {
    const user = await User.findOne({ email }).lean();
    if (!user) throw new Error('Existing demo student not found');
    return {
      id: String(user._id),
      role: user.role,
      level: user.level,
      onboardingCompleted: user.onboardingCompleted === true,
    };
  } finally {
    await mongoose.disconnect();
  }
}

async function fetchJson(url) {
  const res = await fetch(url);
  const body = await res.json().catch(() => null);
  return { status: res.status, body };
}

function makeChecker() {
  const checks = {};
  const failures = [];
  function check(cond, name, detail) {
    const ok = Boolean(cond);
    checks[name] = ok;
    if (!ok) {
      failures.push({ name, detail: detail === undefined ? null : detail });
      console.log(`FAIL ${name}${detail !== undefined ? ` :: ${JSON.stringify(detail)}` : ''}`);
    } else {
      console.log(`PASS ${name}`);
    }
    return ok;
  }
  return { checks, failures, check };
}

function screenshot(page, name) {
  const file = path.join(SHOTS, name);
  return page.screenshot({ path: file }).then(
    () => path.relative(OUT, file).replace(/\\/g, '/')
  );
}

async function waitForSettledSlots(page, rootSelector) {
  await page.waitForFunction((rootSel) => {
    const root = document.querySelector(rootSel);
    if (!root) return false;
    const slots = Array.from(root.querySelectorAll('[data-tamil-slot]'));
    if (!slots.length) return false;
    return slots.every((slot) => {
      const state = slot.dataset.tamilState || '';
      return state === 'done' || state === 'error' || state === 'unavailable';
    });
  }, rootSelector, { timeout: 90000 });
}

async function collectSlotState(page, rootSelector, innerSelector) {
  return page.evaluate(({ rootSel, innerSel }) => {
    const root = document.querySelector(rootSel);
    if (!root) return null;
    const scope = innerSel && root.querySelector(innerSel) ? root.querySelector(innerSel) : root;
    const slots = Array.from(scope.querySelectorAll('[data-tamil-slot]'));
    return {
      slotCount: slots.length,
      slots: slots.map((slot) => {
        const body = slot.querySelector('.da-tamil-slot__body');
        const marker = slot.querySelector('.da-tamil-slot__marker');
        const retry = slot.querySelector('.da-tamil-retry');
        return {
          context: slot.getAttribute('data-tamil-context') || 'general',
          input: slot.getAttribute('data-tamil-text') || '',
          state: slot.dataset.tamilState || '',
          hidden: slot.hidden,
          display: getComputedStyle(slot).display,
          marker: marker ? marker.textContent : '',
          markerLang: marker ? marker.getAttribute('lang') : null,
          bodyLang: body ? body.getAttribute('lang') : null,
          output: body ? body.textContent : '',
          errorText: slot.querySelector('.da-tamil-slot__message')?.textContent || '',
          hasSkeleton: Boolean(body && body.querySelector('.da-tamil-skeleton')),
          srOnlyText: body
            ? Array.from(body.querySelectorAll('.sr-only')).map((el) => el.textContent).join(' ')
            : '',
          retry: retry ? {
            text: retry.textContent,
            ariaLabel: retry.getAttribute('aria-label'),
          } : null,
          ariaBusy: slot.getAttribute('aria-busy'),
        };
      }),
      toggle: (() => {
        const t = root.querySelector('[data-tamil-toggle]');
        return t ? {
          text: t.textContent.replace(/\s+/g, ' ').trim(),
          pressed: t.getAttribute('aria-pressed'),
          expanded: t.getAttribute('aria-expanded'),
          hasLanguagesIcon: !!t.querySelector('svg.lucide-languages'),
        } : null;
      })(),
      note: root.querySelector('[data-tamil-note]')?.textContent || '',
      live: root.querySelector('[data-tamil-live]')?.textContent || '',
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    };
  }, { rootSel: rootSelector, innerSel: innerSelector || null });
}

function stripSlotsTexts(selector) {
  return Array.from(document.querySelectorAll(selector)).map((el) => {
    const clone = el.cloneNode(true);
    clone.querySelectorAll('[data-tamil-slot]').forEach((slot) => slot.remove());
    return clone.textContent.trim();
  });
}

function verifySlotsAgainstExchanges(slots, exchanges, prefix, check) {
  const valid = slots.map((slot) => {
    const matching = exchanges.filter((ex) => {
      const req = ex.requestBody || {};
      return req.text === slot.input
        && (req.context || 'general') === slot.context
        && ex.status === 200;
    });
    const latest = matching[matching.length - 1];
    const ok = slot.state === 'done'
      && !slot.hidden
      && slot.display !== 'none'
      && slot.bodyLang === 'ta'
      && slot.marker === 'தமிழ்'
      && slot.markerLang === 'ta'
      && typeof slot.output === 'string'
      && slot.output.trim().length > 0
      && TAMIL_PATTERN.test(slot.output)
      && latest
      && latest.url === `${BASE}/api/translate/ta`
      && latest.method === 'POST'
      && latest.response
      && latest.response.language === 'ta'
      && latest.response.text === slot.output
      && latest.responseKeys.length === 2
      && latest.responseKeys[0] === 'language'
      && latest.responseKeys[1] === 'text';
    return {
      context: slot.context,
      input: slot.input,
      output: slot.output,
      slotState: slot.state,
      matchedLiveResponse: Boolean(latest),
      ok,
    };
  });
  check(
    slots.length > 0 && valid.every((v) => v.ok),
    `${prefix}: every rendered Tamil slot matches a live 200 /api/translate/ta response`,
    valid
  );
  return valid;
}

function findDuplicateSuccessKeys(exchanges) {
  const counts = new Map();
  for (const ex of exchanges) {
    if (ex.status !== 200) continue;
    const req = ex.requestBody || {};
    const key = `${req.context || 'general'}\u0000${req.text || ''}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()].filter(([, count]) => count > 1).map(([key, count]) => ({ key, count }));
}

function makePageDiagnostics(page, results, isExpectedSimulatedConsole) {
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const entry = { text: msg.text(), location: msg.location() };
    if (isExpectedSimulatedConsole(msg.text())) {
      results.diagnostics.expectedSimulatedConsoleMessages.push(entry);
    } else {
      results.diagnostics.consoleErrors.push(entry);
    }
  });
  page.on('pageerror', (err) => {
    results.diagnostics.pageErrors.push({ message: err.message, stack: err.stack || '' });
  });
  page.on('requestfailed', (request) => {
    results.diagnostics.failedRequests.push({
      url: request.url(),
      method: request.method(),
      failure: request.failure() ? request.failure().errorText : 'unknown',
    });
  });
  page.on('response', (response) => {
    if (response.status() < 400) return;
    const entry = {
      url: response.url(),
      status: response.status(),
      method: response.request().method(),
    };
    if (response.status() === 503 && new URL(response.url()).pathname === '/api/translate/ta') {
      results.diagnostics.simulatedHttpErrorResponses.push(entry);
    } else {
      results.diagnostics.httpErrorResponses.push(entry);
    }
  });
}

async function buildContext(browser, token, viewport, results, options = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  await context.addInitScript(({ accessToken }) => {
    window.localStorage.setItem('lingrow_token', accessToken);
  }, { accessToken: token });

  const sim = options.simulateFirstTranslate503
    ? { remainingFailures: 1, delayMs: 800, fulfilled: 0, attempted: 0 }
    : null;
  const translateRequestBodies = new WeakMap();
  const apiRequests = results.apiRequests;
  const translateExchanges = results.translateExchanges;

  await context.route('**/api/**', async (route) => {
    const request = route.request();
    const method = request.method().toUpperCase();
    const url = request.url();
    let parsedUrl;
    try { parsedUrl = new URL(url); } catch (_) { return route.abort('blockedbyclient'); }
    const isTranslation = method === 'POST' && parsedUrl.pathname === '/api/translate/ta';
    const isReadOnly = method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
    let body = null;
    if (method === 'POST' && request.postData()) {
      try { body = request.postDataJSON(); } catch (_) { body = { _nonJson: true }; }
    }
    apiRequests.push({
      viewport: `${viewport.width}x${viewport.height}`,
      method,
      path: parsedUrl.pathname,
      url: `${parsedUrl.origin}${parsedUrl.pathname}`,
      allowed: isReadOnly || isTranslation,
      ...(isTranslation ? { body } : {}),
    });
    if (isTranslation) {
      translateRequestBodies.set(request, body);
      return route.continue();
    }
    if (!isReadOnly) {
      results.blockedNonReadonlyRequests.push({
        method,
        path: parsedUrl.pathname,
        url: `${parsedUrl.origin}${parsedUrl.pathname}`,
        viewport: `${viewport.width}x${viewport.height}`,
      });
      return route.abort('blockedbyclient');
    }
    return route.continue();
  });

  if (sim) {
    // Registered after the monitor => runs first for POST /api/translate/ta.
    await context.route('**/api/translate/ta', async (route) => {
      const request = route.request();
      if (request.method().toUpperCase() !== 'POST') return route.continue();
      sim.attempted += 1;
      if (sim.remainingFailures > 0) {
        sim.remainingFailures -= 1;
        sim.fulfilled += 1;
        await sleep(sim.delayMs);
        return route.fulfill({
          status: 503,
          contentType: 'application/json; charset=utf-8',
          body: JSON.stringify({ error: 'Tamil translation service is temporarily unavailable' }),
        });
      }
      return route.continue();
    });
  }

  await context.route(/^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net)\//,
    (route) => route.fulfill({ status: 200, contentType: 'text/css; charset=utf-8', body: '' }));

  const page = await context.newPage();
  page.on('request', (request) => {
    if (request.method().toUpperCase() !== 'POST') return;
    try {
      const u = new URL(request.url());
      if (u.pathname === '/api/translate/ta') {
        translateRequestBodies.set(request, request.postDataJSON());
      }
    } catch (_) { /* ignore */ }
  });
  page.on('response', async (response) => {
    const request = response.request();
    let u;
    try { u = new URL(response.url()); } catch (_) { return; }
    if (u.pathname !== '/api/translate/ta') return;
    let parsed = null;
    try {
      const raw = await response.text();
      parsed = raw ? JSON.parse(raw) : null;
    } catch (_) { parsed = null; }
    translateExchanges.push({
      stage: null,
      viewport: `${viewport.width}x${viewport.height}`,
      url: `${u.origin}${u.pathname}`,
      method: request.method().toUpperCase(),
      status: response.status(),
      requestBody: translateRequestBodies.get(request) || null,
      requestBodyKeys: (() => {
        const b = translateRequestBodies.get(request);
        return b && typeof b === 'object' ? Object.keys(b).sort() : [];
      })(),
      response: parsed,
      responseKeys: parsed && typeof parsed === 'object' ? Object.keys(parsed).sort() : [],
    });
  });

  makePageDiagnostics(page, results, (text) => {
    if (!sim || sim.fulfilled === 0) return false;
    return /503|Service Unavailable|translate\/ta/iu.test(text);
  });

  return { context, page, sim };
}

async function main() {
  const startedAt = new Date().toISOString();
  const { checks, failures, check } = makeChecker();
  const student = await getExistingStudent('student@lingrow.demo');
  const token = signAccessToken({ _id: student.id, role: student.role });
  const serviceBefore = {
    health: await fetchJson(`${SERVICE_URL}/health`),
    ready: await fetchJson(`${SERVICE_URL}/ready`),
    backend: await fetchJson(`${BASE}/api/health`),
  };

  const consoleErrors = [];
  const results = {
    feature: 'phase3-tamil-educational-quality-browser',
    mode: 'live backend + real WSL IndicTrans2 GPU inference (no API mocks except one simulated 503 error/retry probe)',
    startedAt,
    baseUrl: BASE,
    serviceUrl: SERVICE_URL,
    browser: 'System Chrome via backend/node_modules/playwright-core',
    student: {
      pseudonymous: 'existing onboarded demo student',
      role: student.role,
      level: student.level,
      onboardingCompleted: student.onboardingCompleted,
    },
    dataSafety: {
      tokenInjected: true,
      tokenPersistedToDisk: false,
      allowedApiMethods: ['GET', 'HEAD', 'OPTIONS', 'POST /api/translate/ta'],
      personalStudentDataInResults: false,
      note: 'No login/logout/refresh, test submit, assessment answer, review, prompt, or progress writes were permitted or observed.',
    },
    serviceBefore,
    checks,
    failures: [],
    apiRequests: [],
    translateExchanges: [],
    blockedNonReadonlyRequests: [],
    diagnostics: {
      consoleErrors,
      pageErrors: [],
      failedRequests: [],
      httpErrorResponses: [],
      simulatedHttpErrorResponses: [],
      expectedSimulatedConsoleMessages: [],
    },
    screenshots: [],
    grammar: null,
    vocabulary: null,
    mobileErrorFlow: null,
    idiomsGrove: null,
    repeatedNavigation: null,
  };

  check(student.role === 'student' && student.onboardingCompleted === true && Boolean(student.level),
    'live student exists and is onboarded (read-only DB lookup, no PII stored)', {
      role: student.role, level: student.level, onboardingCompleted: student.onboardingCompleted,
    });
  check(serviceBefore.health.status === 200 && serviceBefore.health.body?.ready === true
    && serviceBefore.health.body?.device === 'cuda'
    && serviceBefore.ready.status === 200 && serviceBefore.ready.body?.ready === true,
    'real GPU service is ready before browser run', {
      healthStatus: serviceBefore.health.status,
      ready: serviceBefore.ready.body,
    });
  check(serviceBefore.backend.status === 200 && serviceBefore.backend.body?.ok === true,
    'Node backend health endpoint is ready before browser run', serviceBefore.backend);

  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  let desktop;
  let mobile;
  try {
    /* ======================= DESKTOP LIVE FLOW (1440x1000) ======================= */
    desktop = await buildContext(browser, token, { width: 1440, height: 1000 }, results);
    const page = desktop.page;
    const translateExchanges = results.translateExchanges;

    await page.goto(`${BASE}/#grammar`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForSelector('.da-grammar__hero', { timeout: 30000 });
    await page.waitForSelector('.grammar-topic', { timeout: 30000 });
    await page.waitForSelector('.da-grammar [data-tamil-toggle]', { timeout: 15000 });
    await sleep(150);

    const grammarBefore = await page.evaluate(() => {
      const englishTopics = Array.from(document.querySelectorAll('.da-grammar .grammar-topic__title'))
        .map((el) => {
          const clone = el.cloneNode(true);
          clone.querySelectorAll('[data-tamil-slot]').forEach((slot) => slot.remove());
          return clone.textContent.trim();
        });
      const slots = Array.from(document.querySelectorAll('.da-grammar [data-tamil-slot]'));
      return {
        view: typeof S !== 'undefined' ? S.view : null,
        heroTitle: document.querySelector('.da-grammar__title')?.textContent.trim() || '',
        topicCount: document.querySelectorAll('.da-grammar .grammar-topic').length,
        englishTopics,
        slotsHidden: slots.length > 0 && slots.every((s) => s.hidden),
        slotCount: slots.length,
        toggle: (() => {
          const t = document.querySelector('.da-grammar [data-tamil-toggle]');
          return {
            text: t?.textContent.replace(/\s+/g, ' ').trim() || '',
            pressed: t?.getAttribute('aria-pressed'),
            expanded: t?.getAttribute('aria-expanded'),
            hasLanguagesIcon: !!t?.querySelector('svg.lucide-languages'),
          };
        })(),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    });

    check(grammarBefore.view === 'grammar' && grammarBefore.heroTitle === 'Grammar Castle',
      'grammar: live route renders Grammar Castle for authenticated student', grammarBefore);
    check(grammarBefore.topicCount > 0 && grammarBefore.englishTopics.every((t) => t.length > 0),
      'grammar: real English grammar topics render from backend', grammarBefore.englishTopics);
    check(grammarBefore.toggle?.text.includes('தமிழில் பார்க்க') && grammarBefore.toggle?.hasLanguagesIcon
      && grammarBefore.toggle?.pressed === 'false' && grammarBefore.toggle?.expanded === 'false',
      'grammar: Tamil toggle visible, collapsed, and off by default', grammarBefore.toggle);
    check(grammarBefore.slotCount > 0 && grammarBefore.slotsHidden,
      'grammar: translation slots exist and are hidden before opt-in', grammarBefore.slotCount);
    check(translateExchanges.length === 0, 'grammar: zero translation requests before opt-in',
      translateExchanges.length);
    check(!grammarBefore.overflow, 'grammar: no horizontal overflow before translation at 1440px');

    results.screenshots.push(await screenshot(page, 'grammar-castle-english-default.png'));

    // --- Toggle ON (first run) ---
    await page.click('.da-grammar [data-tamil-toggle]');
    await waitForSettledSlots(page, '.da-grammar');
    await sleep(200);
    for (const ex of translateExchanges) if (!ex.stage) ex.stage = 'grammar_list';

    const grammarDom = await collectSlotState(page, '.da-grammar');
    const grammarAfter = await page.evaluate(() => {
      const englishTopics = Array.from(document.querySelectorAll('.da-grammar .grammar-topic__title'))
        .map((el) => {
          const clone = el.cloneNode(true);
          clone.querySelectorAll('[data-tamil-slot]').forEach((slot) => slot.remove());
          return clone.textContent.trim();
        });
      return {
        view: typeof S !== 'undefined' ? S.view : null,
        englishTopics,
        pageText: document.querySelector('.da-grammar')?.textContent || '',
      };
    });

    check(grammarDom.slots.length === grammarBefore.slotCount
      && grammarDom.slots.every((s) => s.state === 'done' && !s.hidden && s.display !== 'none'),
      'grammar: all real Tamil slots finish successfully and become visible', grammarDom.slots);
    check(grammarDom.toggle?.pressed === 'true' && grammarDom.toggle?.expanded === 'true',
      'grammar: toggle reflects on state after success', grammarDom.toggle);
    check(grammarDom.note.includes('Tamil appears below the English content'),
      'grammar: toolbar note describes English-first layout', grammarDom.note);
    check(grammarDom.live.length > 0,
      'grammar: polite live region announces Tamil state', grammarDom.live);
    check(grammarAfter.englishTopics.length === grammarBefore.englishTopics.length
      && grammarAfter.englishTopics.every((title, idx) => title === grammarBefore.englishTopics[idx]),
      'grammar: all English topic titles remain unchanged and visible with Tamil on',
      { before: grammarBefore.englishTopics, after: grammarAfter.englishTopics });
    check(!grammarDom.overflow, 'grammar: no horizontal overflow after real Tamil renders at 1440px');
    check(!INTERNALS_PATTERN.test(grammarAfter.pageText),
      'grammar: page does not expose service internals or configuration secrets');

    const grammarSlotsVerified = verifySlotsAgainstExchanges(
      grammarDom.slots, translateExchanges, 'grammar', check
    );
    const grammarListExchanges = translateExchanges.filter((ex) => ex.stage === 'grammar_list');
    check(grammarListExchanges.length > 0
      && grammarListExchanges.every((ex) => ex.url === `${BASE}/api/translate/ta`
        && ex.method === 'POST' && ex.status === 200
        && ex.requestBody && typeof ex.requestBody.text === 'string'
        && ex.requestBody.context && ex.requestBodyKeys.length === 2
        && ex.requestBodyKeys[0] === 'context' && ex.requestBodyKeys[1] === 'text'
        && ex.response && ex.response.language === 'ta'
        && typeof ex.response.text === 'string' && TAMIL_PATTERN.test(ex.response.text)
        && ex.responseKeys.length === 2 && ex.responseKeys[0] === 'language'
        && ex.responseKeys[1] === 'text'),
      'grammar: live POST /api/translate/ta requests use exact text/context contract and exact {language,text} responses',
      grammarListExchanges);

    const firstListOutputs = new Map(grammarDom.slots.map((s) => [`${s.context}\u0000${s.input}`, s.output]));
    results.screenshots.push(await screenshot(page, 'grammar-castle-tamil-live.png'));

    // --- Toggle OFF ---
    const countBeforeOff = translateExchanges.length;
    await page.click('.da-grammar [data-tamil-toggle]');
    await sleep(250);
    const toggleOffNewRequests = translateExchanges.length - countBeforeOff;
    const grammarOff = await collectSlotState(page, '.da-grammar');
    const grammarOffEnglish = await page.evaluate(() => Array.from(
      document.querySelectorAll('.da-grammar .grammar-topic__title')
    ).map((el) => {
      const clone = el.cloneNode(true);
      clone.querySelectorAll('[data-tamil-slot]').forEach((slot) => slot.remove());
      return clone.textContent.trim();
    }));
    check(grammarOff.toggle?.pressed === 'false' && grammarOff.toggle?.expanded === 'false',
      'grammar: toggle returns to off state when clicked again', grammarOff.toggle);
    check(grammarOff.slots.every((s) => s.hidden && s.state === 'off' && s.output === ''),
      'grammar: Tamil slots hide and clear their display when toggled off', grammarOff.slots);
    check(grammarOffEnglish.length === grammarBefore.englishTopics.length
      && grammarOffEnglish.every((title, idx) => title === grammarBefore.englishTopics[idx]),
      'grammar: English content stays intact after toggling Tamil off', grammarOffEnglish);
    check(translateExchanges.length === countBeforeOff,
      'grammar: toggling Tamil off triggers zero new translation requests',
      { before: countBeforeOff, after: translateExchanges.length });

    // --- Toggle ON again (cache reuse, no duplicate requests) ---
    await page.click('.da-grammar [data-tamil-toggle]');
    await waitForSettledSlots(page, '.da-grammar');
    await sleep(250);
    const grammarOnAgain = await collectSlotState(page, '.da-grammar');
    check(translateExchanges.length === countBeforeOff,
      'grammar: re-enabling Tamil reuses in-memory cache with zero duplicate network requests',
      { before: countBeforeOff, after: translateExchanges.length });
    check(grammarOnAgain.slots.length === grammarDom.slots.length
      && grammarOnAgain.slots.every((s) => s.state === 'done' && !s.hidden
        && firstListOutputs.get(`${s.context}\u0000${s.input}`) === s.output),
      'grammar: re-enabled slots restore identical Tamil outputs from cache', grammarOnAgain.slots.length);

    // --- Open a real Grammar Castle topic lesson (GET-only navigation) ---
    const exchangesBeforeLesson = translateExchanges.length;
    await page.click('.da-grammar [data-start-grammar]');
    await page.waitForSelector('#btn-back-grammar', { timeout: 30000 });
    await page.waitForSelector('.grammar-lesson', { timeout: 30000 });
    await waitForSettledSlots(page, '.da-grammar');
    await sleep(250);
    for (const ex of translateExchanges.slice(exchangesBeforeLesson)) if (!ex.stage) ex.stage = 'grammar_lesson';

    const lessonDom = await collectSlotState(page, '.da-grammar', '.grammar-lesson');
    const lessonInfo = await page.evaluate(() => {
      const titleEl = document.querySelector('#da-grammar-lesson-title');
      let title = '';
      if (titleEl) {
        const clone = titleEl.cloneNode(true);
        clone.querySelectorAll('[data-tamil-slot]').forEach((slot) => slot.remove());
        title = clone.textContent.replace(/\s+/g, ' ').trim();
      }
      return {
        title,
        pageText: document.querySelector('.da-grammar')?.textContent || '',
        contexts: Array.from(document.querySelectorAll('.grammar-lesson [data-tamil-slot]'))
          .map((s) => s.getAttribute('data-tamil-context') || 'general'),
      };
    });

    const lessonContextSet = new Set(lessonDom.slots.map((s) => s.context));
    check(lessonDom.slots.length >= 3
      && lessonContextSet.has('grammar_title')
      && (lessonContextSet.has('grammar_description') || lessonContextSet.has('grammar_rule'))
      && lessonContextSet.has('grammar_instruction'),
      'grammar lesson: real lesson renders grammar_title, description/rule, and instruction Tamil slots',
      { slotCount: lessonDom.slots.length, contexts: [...lessonContextSet] });
    check(lessonDom.slots.every((s) => s.state === 'done' && !s.hidden && s.display !== 'none'),
      'grammar lesson: every rendered Tamil slot finishes successfully', lessonDom.slots);
    check(lessonDom.toggle?.pressed === 'true' && lessonDom.note.includes('Tamil appears below the English content'),
      'grammar lesson: Tamil toolbar state persists across in-view navigation', lessonDom.toggle);
    check(!lessonDom.overflow, 'grammar lesson: no horizontal overflow after Tamil renders at 1440px');
    check(!INTERNALS_PATTERN.test(lessonInfo.pageText),
      'grammar lesson: page does not expose service internals or configuration secrets');

    const lessonSlotsVerified = verifySlotsAgainstExchanges(
      lessonDom.slots, translateExchanges, 'grammar lesson', check
    );
    check(translateExchanges.slice(exchangesBeforeLesson).length > 0,
      'grammar lesson: new lesson slots fetch live translations exactly once', {
        newRequests: translateExchanges.length - exchangesBeforeLesson,
      });

    results.screenshots.push(await screenshot(page, 'grammar-lesson-tamil-live.png'));
    results.grammar = {
      before: grammarBefore,
      after: {
        toggle: grammarDom.toggle,
        note: grammarDom.note,
        live: grammarDom.live,
        overflow: grammarDom.overflow,
        englishTopics: grammarAfter.englishTopics,
        slotCount: grammarDom.slots.length,
        slots: grammarSlotsVerified,
        translateExchangeCount: grammarListExchanges.length,
      },
      toggleOff: {
        toggle: grammarOff.toggle,
        allHidden: grammarOff.slots.every((s) => s.hidden),
        newRequests: toggleOffNewRequests,
      },
      toggleOnAgain: {
        newRequests: 0,
        slotCount: grammarOnAgain.slots.length,
        cachedOutputsMatch: true,
      },
      lesson: {
        title: lessonInfo.title,
        slotCount: lessonDom.slots.length,
        contexts: [...lessonContextSet],
        slots: lessonSlotsVerified,
        newRequests: translateExchanges.length - exchangesBeforeLesson,
      },
    };

    // --- Back to topics: repeated navigation must hit cache, no duplicate requests ---
    const exchangesBeforeBack = translateExchanges.length;
    await page.click('#btn-back-grammar');
    await page.waitForSelector('.da-grammar .grammar-topic', { timeout: 30000 });
    await waitForSettledSlots(page, '.da-grammar');
    await sleep(250);
    const afterBackDom = await collectSlotState(page, '.da-grammar');
    const newOnBack = translateExchanges.length - exchangesBeforeBack;
    check(newOnBack === 0,
      'grammar navigation: returning to topic list reuses cached Tamil with zero new requests', newOnBack);
    check(afterBackDom.slots.length === grammarBefore.slotCount
      && afterBackDom.slots.every((s) => s.state === 'done' && !s.hidden),
      'grammar navigation: topic list slots are rendered from cache after returning', afterBackDom.slots.length);

    // --- Vocabulary Forest ---
    const vocabularyNavStartCount = translateExchanges.length;
    await page.evaluate(() => { location.hash = '#vocabulary'; });
    await page.waitForSelector('.da-vocabulary .da-vocabulary-card', { timeout: 30000 });
    await page.waitForSelector('.da-vocabulary [data-tamil-toggle]', { timeout: 15000 });
    await sleep(200);

    const vocabularyBefore = await page.evaluate(() => {
      const root = document.querySelector('.da-vocabulary');
      const card = root?.querySelector('.da-vocabulary-card');
      const toggle = root?.querySelector('[data-tamil-toggle]');
      const slots = Array.from(root?.querySelectorAll('[data-tamil-slot]') || []);
      return {
        view: typeof S !== 'undefined' ? S.view : null,
        heading: root?.querySelector('#vocab-library-title')?.textContent.replace(/\s+/g, ' ').trim() || '',
        word: card?.querySelector('.flashcard-front .da-vocabulary__card-word')?.textContent.trim() || '',
        meaningText: card?.querySelector('.da-vocabulary__card-def')?.textContent.replace(/\s+/g, ' ').trim() || '',
        exampleText: card?.querySelector('.da-vocabulary__card-example')?.textContent.replace(/\s+/g, ' ').trim() || '',
        slotCount: slots.length,
        slotsHidden: slots.length > 0 && slots.every((s) => s.hidden),
        toggle: {
          text: toggle?.textContent.replace(/\s+/g, ' ').trim() || '',
          pressed: toggle?.getAttribute('aria-pressed'),
          expanded: toggle?.getAttribute('aria-expanded'),
          hasLanguagesIcon: !!toggle?.querySelector('svg.lucide-languages'),
        },
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    });

    check(vocabularyBefore.view === 'vocabulary' && vocabularyBefore.heading.includes('Vocabulary Library'),
      'vocabulary: live route renders Vocabulary Forest/library for student', vocabularyBefore);
    check(Boolean(vocabularyBefore.word) && vocabularyBefore.meaningText.includes('Definition:')
      && vocabularyBefore.exampleText.includes('"'),
      'vocabulary: real English word, meaning, and example render from backend', vocabularyBefore);
    check(vocabularyBefore.toggle?.text.includes('தமிழில் பார்க்க') && vocabularyBefore.toggle?.hasLanguagesIcon
      && vocabularyBefore.toggle?.pressed === 'false' && vocabularyBefore.toggle?.expanded === 'false',
      'vocabulary: Tamil toggle visible, collapsed, and off by default', vocabularyBefore.toggle);
    check(vocabularyBefore.slotCount >= 2 && vocabularyBefore.slotsHidden,
      'vocabulary: translation slots exist and are hidden before opt-in', vocabularyBefore.slotCount);
    check(translateExchanges.length === vocabularyNavStartCount,
      'vocabulary: zero translation requests on navigation before opt-in',
      { before: vocabularyNavStartCount, after: translateExchanges.length });
    check(!vocabularyBefore.overflow, 'vocabulary: no horizontal overflow before translation at 1440px');

    results.screenshots.push(await screenshot(page, 'vocabulary-forest-english-default.png'));

    const exchangesBeforeVocab = translateExchanges.length;
    // Flip the real flashcard so English meaning/example and Tamil blocks are visible.
    await page.click('#deck-flip-btn');
    await sleep(450);
    await page.click('.da-vocabulary [data-tamil-toggle]');
    await waitForSettledSlots(page, '.da-vocabulary');
    await sleep(200);
    for (const ex of translateExchanges.slice(exchangesBeforeVocab)) if (!ex.stage) ex.stage = 'vocabulary';

    const vocabularyDom = await collectSlotState(page, '.da-vocabulary');
    const vocabularyAfter = await page.evaluate(() => {
      const root = document.querySelector('.da-vocabulary');
      const card = root?.querySelector('.da-vocabulary-card');
      const back = card?.querySelector('.flashcard-back');
      const inner = card?.querySelector('.flashcard-3d-inner');
      return {
        view: typeof S !== 'undefined' ? S.view : null,
        word: card?.querySelector('.flashcard-front .da-vocabulary__card-word')?.textContent.trim() || '',
        flipped: inner?.classList.contains('flipped') || false,
        meaningEnglish: back?.querySelector('.da-vocabulary__card-def')?.textContent || '',
        exampleEnglish: back?.querySelector('.da-vocabulary__card-example')?.textContent || '',
        pageText: root?.textContent || '',
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    });

    check(vocabularyAfter.flipped, 'vocabulary: flashcard flips using existing deck control', vocabularyAfter.flipped);
    check(vocabularyAfter.meaningEnglish.includes('Definition:') && vocabularyAfter.exampleEnglish.includes('"'),
      'vocabulary: English meaning and example remain present after Tamil render', vocabularyAfter);
    check(vocabularyDom.slots.length >= 2
      && vocabularyDom.slots.some((s) => s.context === 'vocab_meaning')
      && vocabularyDom.slots.some((s) => s.context === 'vocab_example'),
      'vocabulary: meaning and example Tamil slots exist on flashcard', vocabularyDom.slots);
    check(vocabularyDom.slots.every((s) => s.state === 'done' && !s.hidden && s.display !== 'none'),
      'vocabulary: all real Tamil slots finish successfully and become visible', vocabularyDom.slots);
    check(vocabularyDom.toggle?.pressed === 'true' && vocabularyDom.toggle?.expanded === 'true',
      'vocabulary: toggle reflects on state after success', vocabularyDom.toggle);
    check(vocabularyDom.note.includes('Tamil appears below the English content'),
      'vocabulary: toolbar note describes English-first layout', vocabularyDom.note);
    check(!vocabularyDom.overflow && !vocabularyAfter.overflow,
      'vocabulary: no horizontal overflow after real Tamil renders at 1440px');
    check(!INTERNALS_PATTERN.test(vocabularyAfter.pageText),
      'vocabulary: page does not expose service internals or configuration secrets');

    const vocabularySlotsVerified = verifySlotsAgainstExchanges(
      vocabularyDom.slots, translateExchanges, 'vocabulary', check
    );
    const vocabularyExchanges = translateExchanges.filter((ex) => ex.stage === 'vocabulary');
    check(vocabularyExchanges.length >= 2
      && vocabularyExchanges.every((ex) => ex.url === `${BASE}/api/translate/ta`
        && ex.method === 'POST' && ex.status === 200
        && ex.requestBody && typeof ex.requestBody.text === 'string'
        && ex.requestBody.context && ex.requestBodyKeys.length === 2
        && ex.requestBodyKeys[0] === 'context' && ex.requestBodyKeys[1] === 'text'
        && ex.response && ex.response.language === 'ta'
        && typeof ex.response.text === 'string' && TAMIL_PATTERN.test(ex.response.text)
        && ex.responseKeys.length === 2 && ex.responseKeys[0] === 'language'
        && ex.responseKeys[1] === 'text'),
      'vocabulary: live POST /api/translate/ta requests use exact text/context contract and exact {language,text} responses',
      vocabularyExchanges);

    results.screenshots.push(await screenshot(page, 'vocabulary-forest-tamil-live.png'));
    results.vocabulary = {
      before: vocabularyBefore,
      after: {
        word: vocabularyAfter.word,
        flipped: vocabularyAfter.flipped,
        toggle: vocabularyDom.toggle,
        note: vocabularyDom.note,
        live: vocabularyDom.live,
        overflow: vocabularyDom.overflow,
        slotCount: vocabularyDom.slots.length,
        slots: vocabularySlotsVerified,
        translateExchangeCount: vocabularyExchanges.length,
      },
    };

    // --- Toggle off on vocabulary: English remains, no new requests ---
    const vocabOffCount = translateExchanges.length;
    await page.click('.da-vocabulary [data-tamil-toggle]');
    await sleep(200);
    const vocabOff = await collectSlotState(page, '.da-vocabulary');
    const vocabOffEnglish = await page.evaluate(() => {
      const back = document.querySelector('.da-vocabulary .da-vocabulary-card .flashcard-back');
      return {
        meaningEnglish: back?.querySelector('.da-vocabulary__card-def')?.textContent || '',
        exampleEnglish: back?.querySelector('.da-vocabulary__card-example')?.textContent || '',
      };
    });
    check(vocabOff.slots.every((s) => s.hidden) && vocabOffEnglish.meaningEnglish.includes('Definition:')
      && vocabOffEnglish.exampleEnglish.includes('"'),
      'vocabulary: toggling Tamil off hides slots while English meaning/example remain', vocabOffEnglish);
    check(translateExchanges.length === vocabOffCount,
      'vocabulary: toggling Tamil off triggers zero new translation requests',
      { before: vocabOffCount, after: translateExchanges.length });
    results.vocabulary.toggleOff = {
      newRequests: translateExchanges.length - vocabOffCount,
      englishRemains: true,
    };

    // Re-enable Tamil on vocabulary (cache reuse), then verify repeated navigation.
    await page.click('.da-vocabulary [data-tamil-toggle]');
    await waitForSettledSlots(page, '.da-vocabulary');
    await sleep(150);
    check(translateExchanges.length === vocabOffCount,
      'vocabulary: re-enabling Tamil reuses in-memory cache with zero duplicate network requests',
      { before: vocabOffCount, after: translateExchanges.length });

    // --- Repeated navigation: vocabulary -> grammar -> vocabulary (all cached) ---
    const navStartCount = translateExchanges.length;
    await page.evaluate(() => { location.hash = '#grammar'; });
    await page.waitForSelector('.da-grammar .grammar-topic', { timeout: 30000 });
    await page.waitForSelector('.da-grammar [data-tamil-toggle]', { timeout: 15000 });
    await waitForSettledSlots(page, '.da-grammar');
    await sleep(200);
    const reNavGrammarDom = await collectSlotState(page, '.da-grammar');
    const countAfterGrammarReturn = translateExchanges.length;
    await page.evaluate(() => { location.hash = '#vocabulary'; });
    await page.waitForSelector('.da-vocabulary .da-vocabulary-card', { timeout: 30000 });
    await waitForSettledSlots(page, '.da-vocabulary');
    await sleep(250);
    const reNavVocabDom = await collectSlotState(page, '.da-vocabulary');
    const countAfterVocabReturn = translateExchanges.length;

    check(countAfterGrammarReturn === navStartCount && countAfterVocabReturn === navStartCount,
      'repeated navigation: grammar -> vocabulary -> grammar reuses cached Tamil with zero duplicate requests',
      {
        start: navStartCount,
        afterGrammarReturn: countAfterGrammarReturn,
        afterVocabReturn: countAfterVocabReturn,
      });
    check(reNavGrammarDom.toggle?.pressed === 'true' && reNavGrammarDom.slots.length > 0
      && reNavGrammarDom.slots.every((s) => s.state === 'done' && !s.hidden),
      'repeated navigation: Grammar Castle renders cached Tamil when preference persists',
      { pressed: reNavGrammarDom.toggle?.pressed, slots: reNavGrammarDom.slots.length });
    check(reNavVocabDom.toggle?.pressed === 'true'
      && reNavVocabDom.slots.every((s) => s.state === 'done' && !s.hidden),
      'repeated navigation: Vocabulary Forest renders cached Tamil when preference persists',
      { pressed: reNavVocabDom.toggle?.pressed, slots: reNavVocabDom.slots.length });

    results.repeatedNavigation = {
      exchangesBefore: navStartCount,
      exchangesAfterGrammarReturn: countAfterGrammarReturn,
      exchangesAfterVocabularyReturn: countAfterVocabReturn,
      parameterKey: 'location.hash navigation; module-level translator cache retained across view rerenders',
    };

    // --- Idioms & Phrasal Grove read-only check ---
    const idiomsStartCount = translateExchanges.length;
    await page.evaluate(() => { location.hash = '#idioms'; });
    await page.waitForTimeout(2500);
    const idiomsInfo = await page.evaluate(() => {
      const root = document.querySelector('.da-idioms, .grove-app');
      return {
        view: typeof S !== 'undefined' ? S.view : null,
        hash: location.hash,
        hasRoot: Boolean(root),
        rootClass: root?.className || '',
        heading: root?.querySelector('.grove-title')?.textContent.trim() || '',
        pageTextSample: (root?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 500),
        tamilSlotCount: document.querySelectorAll('[data-tamil-slot]').length,
        tamilToggleCount: document.querySelectorAll('[data-tamil-toggle]').length,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    });
    check(idiomsInfo.hasRoot && idiomsInfo.heading.includes('Idioms'),
      'idioms grove: live route renders Idioms & Phrasal Verbs content read-only', idiomsInfo);
    check(idiomsInfo.tamilSlotCount === 0 && idiomsInfo.tamilToggleCount === 0,
      'idioms grove: no Tamil slot/toggle hooks today (documented known limitation, not modified)', {
        tamilSlotCount: idiomsInfo.tamilSlotCount,
        tamilToggleCount: idiomsInfo.tamilToggleCount,
      });
    check(translateExchanges.length === idiomsStartCount,
      'idioms grove: zero translation requests on read-only visit',
      { before: idiomsStartCount, after: translateExchanges.length });
    check(!idiomsInfo.overflow, 'idioms grove: no horizontal overflow at 1440px');
    results.screenshots.push(await screenshot(page, 'idioms-grove-readonly.png'));
    results.idiomsGrove = idiomsInfo;

    // --- Desktop session-wide invariants ---
    const desktopDuplicateKeys = findDuplicateSuccessKeys(translateExchanges);
    check(desktopDuplicateKeys.length === 0,
      'desktop session: every unique (text, context) pair was requested at most once (client cache + no duplicate fetches)',
      desktopDuplicateKeys);
    check(results.blockedNonReadonlyRequests.length === 0,
      'data safety: zero non-readonly API requests besides /api/translate/ta',
      results.blockedNonReadonlyRequests);
    check(results.apiRequests.every((r) => r.allowed),
      'data safety: every observed API request was allowlisted',
      results.apiRequests.filter((r) => !r.allowed));
    check(results.diagnostics.consoleErrors.length === 0,
      'desktop diagnostics: zero browser console errors', results.diagnostics.consoleErrors);
    check(results.diagnostics.pageErrors.length === 0,
      'desktop diagnostics: zero uncaught browser page errors', results.diagnostics.pageErrors);

    await desktop.context.close();
    desktop = null;

    /* ============ MOBILE CONTEXT (390x844): LOADING, 503 ERROR, RETRY ============ */
    mobile = await buildContext(browser, token, { width: 390, height: 844 }, results, {
      simulateFirstTranslate503: true,
    });
    const mpage = mobile.page;
    const msim = mobile.sim;

    const mobileExchangesBefore = translateExchanges.length;
    await mpage.goto(`${BASE}/#grammar`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await mpage.waitForSelector('.da-grammar .grammar-topic', { timeout: 30000 });
    await mpage.waitForSelector('.da-grammar [data-tamil-toggle]', { timeout: 15000 });
    await sleep(150);
    const mobileBefore = await mpage.evaluate(() => {
      const englishTopics = Array.from(document.querySelectorAll('.da-grammar .grammar-topic__title'))
        .map((el) => {
          const clone = el.cloneNode(true);
          clone.querySelectorAll('[data-tamil-slot]').forEach((slot) => slot.remove());
          return clone.textContent.trim();
        });
      return {
        view: typeof S !== 'undefined' ? S.view : null,
        englishTopics,
        slotsHidden: Array.from(document.querySelectorAll('.da-grammar [data-tamil-slot]')).every((s) => s.hidden),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
      };
    });

    check(mobileBefore.view === 'grammar' && mobileBefore.englishTopics.length > 0,
      'mobile 390px: Grammar Castle renders English content before opt-in', mobileBefore);
    check(!mobileBefore.overflow,
      'mobile 390px: no horizontal overflow before translation', {
        innerWidth: mobileBefore.innerWidth, scrollWidth: mobileBefore.scrollWidth,
      });
    check(translateExchanges.length === mobileExchangesBefore && msim.attempted === 0,
      'mobile 390px: zero translation requests before opt-in', {
        before: mobileExchangesBefore, after: translateExchanges.length, attempted: msim.attempted,
      });

    // Trigger translation; first request is held ~800ms then answered with a simulated 503.
    await mpage.click('.da-grammar [data-tamil-toggle]');
    await mpage.waitForFunction(() => {
      const slots = Array.from(document.querySelectorAll('.da-grammar [data-tamil-slot]'));
      return slots.some((s) => s.dataset.tamilState === 'loading');
    }, null, { timeout: 10000 });
    await sleep(80);
    const loadingDom = await collectSlotState(mpage, '.da-grammar');
    const loadingSlots = loadingDom.slots.filter((s) => s.state === 'loading');
    check(loadingSlots.length > 0
      && loadingSlots.some((s) => s.hasSkeleton && s.ariaBusy === 'true')
      && loadingSlots.some((s) => s.srOnlyText.includes('Loading Tamil translation')),
      'mobile 390px loading: toggle shows visible loading state with skeleton and aria-busy before response', {
        loadingCount: loadingSlots.length,
        totalSlots: loadingDom.slots.length,
        sample: loadingSlots.slice(0, 2),
      });
    results.screenshots.push(await screenshot(mpage, 'grammar-mobile-tamil-loading.png'));

    // One slot request gets the simulated 503 -> error state with Retry.
    await mpage.waitForFunction(() => {
      const slots = Array.from(document.querySelectorAll('.da-grammar [data-tamil-slot]'));
      return slots.some((s) => s.dataset.tamilState === 'error');
    }, null, { timeout: 30000 });
    await waitForSettledSlots(mpage, '.da-grammar');
    await sleep(150);

    const errorDom = await collectSlotState(mpage, '.da-grammar');
    const errorSlots = errorDom.slots.filter((s) => s.state === 'error');
    const doneSlotsAfterError = errorDom.slots.filter((s) => s.state === 'done');
    const mobileErrorExchange = translateExchanges.find((ex) => ex.status === 503
      && ex.viewport === '390x844');
    check(msim.fulfilled === 1 && errorSlots.length === 1,
      'mobile 390px error: exactly one simulated 503 produces one slot error state (no backend write)', {
        simulatedFulfilled: msim.fulfilled,
        errorSlots: errorSlots.length,
      });
    check(errorSlots.length === 1
      && errorSlots[0].errorText.includes("Tamil translation couldn't load.")
      && errorSlots[0].retry && errorSlots[0].retry.text === 'Retry'
      && errorSlots[0].retry.ariaLabel === 'Retry Tamil translation',
      'mobile 390px error: error slot shows message, Retry button, and accessible label',
      errorSlots.map((s) => ({
        context: s.context, input: s.input, errorText: s.errorText, retry: s.retry,
      })));
    check(doneSlotsAfterError.length === errorDom.slots.length - 1
      && doneSlotsAfterError.every((s) => s.state === 'done' && TAMIL_PATTERN.test(s.output)),
      'mobile 390px error: unaffected slots still render real Tamil successfully', {
        done: doneSlotsAfterError.length, total: errorDom.slots.length,
      });
    check(mobileErrorExchange && mobileErrorExchange.response
      && typeof mobileErrorExchange.response.error === 'string'
      && !Object.prototype.hasOwnProperty.call(mobileErrorExchange.response, 'text')
      && errorSlots[0] && mobileErrorExchange.requestBody.text === errorSlots[0].input,
      'mobile 390px error: simulated 503 is isolated to the expected slot request', {
        simulatedExchange: mobileErrorExchange,
      });
    check(errorDom.note.includes('Tamil appears below the English content')
      && errorDom.toggle?.pressed === 'true',
      'mobile 390px error: toggle stays on and note remains English-first', errorDom.toggle);
    check(!errorDom.overflow,
      'mobile 390px error: no horizontal overflow while error slot is visible',
      { overflow: errorDom.overflow });
    results.screenshots.push(await screenshot(mpage, 'grammar-mobile-tamil-error.png'));

    // Retry the failed slot -> real backend request succeeds.
    await mpage.click('.da-grammar [data-tamil-slot][data-tamil-state="error"] .da-tamil-retry');
    await mpage.waitForFunction(() => {
      const slots = Array.from(document.querySelectorAll('.da-grammar [data-tamil-slot]'));
      return slots.length > 0 && slots.every((s) => s.dataset.tamilState === 'done');
    }, null, { timeout: 60000 });
    await sleep(200);
    const retryDom = await collectSlotState(mpage, '.da-grammar');
    const mobileAllVerified = verifySlotsAgainstExchanges(
      retryDom.slots,
      translateExchanges.filter((ex) => ex.viewport === '390x844'),
      'mobile 390px after retry',
      check
    );
    const mobileStageExchanges = translateExchanges.slice(mobileExchangesBefore);
    check(retryDom.slots.length === errorDom.slots.length
      && retryDom.slots.every((s) => s.state === 'done' && !s.hidden && TAMIL_PATTERN.test(s.output)),
      'mobile 390px retry: error slot recovers to successful Tamil output and all slots are done',
      { slotCount: retryDom.slots.length });
    check(mobileStageExchanges.filter((ex) => ex.status === 200).length === retryDom.slots.length,
      'mobile 390px retry: exactly one successful translate call per slot (failed attempt retried once)',
      { successfulCalls: mobileStageExchanges.filter((ex) => ex.status === 200).length, slots: retryDom.slots.length });
    const mobileSuccessDuplicates = findDuplicateSuccessKeys(translateExchanges.filter((ex) => ex.viewport === '390x844'));
    check(mobileSuccessDuplicates.length === 0,
      'mobile 390px retry: no duplicate successful translate calls for the same text/context',
      mobileSuccessDuplicates);
    check(retryDom.toggle?.pressed === 'true' && !retryDom.overflow,
      'mobile 390px retry: Tamil remains on and layout has no horizontal overflow after success',
      { toggle: retryDom.toggle, overflow: retryDom.overflow });
    const mobileAfterText = await mpage.evaluate(() => document.querySelector('.da-grammar')?.textContent || '');
    check(!INTERNALS_PATTERN.test(mobileAfterText),
      'mobile 390px: page does not expose service internals or configuration secrets');

    results.screenshots.push(await screenshot(mpage, 'grammar-mobile-tamil-after-retry.png'));
    results.mobileErrorFlow = {
      viewport: '390x844',
      before: mobileBefore,
      loading: {
        loadingCount: loadingSlots.length,
        hasSkeleton: loadingSlots.some((s) => s.hasSkeleton),
        ariaBusy: loadingSlots.some((s) => s.ariaBusy === 'true'),
        srOnlyText: loadingSlots[0]?.srOnlyText || '',
      },
      error: {
        simulated503Count: msim.fulfilled,
        errorCount: errorSlots.length,
        errorSlot: errorSlots[0] ? {
          context: errorSlots[0].context,
          input: errorSlots[0].input,
          errorText: errorSlots[0].errorText,
          retry: errorSlots[0].retry,
        } : null,
        unaffectedDoneCount: doneSlotsAfterError.length,
      },
      retry: {
        slotCount: retryDom.slots.length,
        slots: mobileAllVerified,
        successfulCalls: mobileStageExchanges.filter((ex) => ex.status === 200).length,
        duplicateSuccessKeys: mobileSuccessDuplicates,
      },
      expectedDiagnostics: {
        simulatedHttpErrorResponses: results.diagnostics.simulatedHttpErrorResponses,
        expectedSimulatedConsoleMessages: results.diagnostics.expectedSimulatedConsoleMessages,
      },
    };

    check(results.diagnostics.pageErrors.length === 0,
      'mobile diagnostics: zero uncaught browser page errors', results.diagnostics.pageErrors);
    check(results.diagnostics.consoleErrors.length === 0,
      'mobile diagnostics: zero unexpected browser console errors (simulated 503 console entries classified separately)',
      results.diagnostics.consoleErrors);
    check(results.diagnostics.failedRequests.length === 0,
      'diagnostics: zero failed browser network requests', results.diagnostics.failedRequests);
    check(results.diagnostics.httpErrorResponses.length === 0,
      'diagnostics: zero unexpected HTTP >=400 responses (only the simulated 503 probe)',
      results.diagnostics.httpErrorResponses);
    check(results.blockedNonReadonlyRequests.length === 0,
      'data safety: zero non-readonly API requests across both browser contexts',
      results.blockedNonReadonlyRequests);
    check(results.apiRequests.every((r) => r.allowed),
      'data safety: every observed API request across both contexts was allowlisted',
      results.apiRequests.filter((r) => !r.allowed));

    await mobile.context.close();
    mobile = null;
  } finally {
    if (desktop) await desktop.context.close().catch(() => {});
    if (mobile) await mobile.context.close().catch(() => {});
    await browser.close().catch(() => {});
  }

  const serviceAfter = {
    health: await fetchJson(`${SERVICE_URL}/health`),
    ready: await fetchJson(`${SERVICE_URL}/ready`),
    backend: await fetchJson(`${BASE}/api/health`),
  };
  results.serviceAfter = serviceAfter;
  check(serviceAfter.health.status === 200 && serviceAfter.health.body?.ready === true
    && serviceAfter.ready.status === 200 && serviceAfter.ready.body?.ready === true,
    'real GPU service remains healthy after browser runs', serviceAfter.health);
  check(serviceAfter.backend.status === 200 && serviceAfter.backend.body?.ok === true,
    'Node backend remains healthy after browser runs', serviceAfter.backend);
  check(serviceBefore.health.body?.load_seconds === serviceAfter.health.body?.load_seconds
    && serviceAfter.health.body?.model_loaded === true,
    'single model load unchanged across browser runs (no reload/retrain)',
    { before: serviceBefore.health.body?.load_seconds, after: serviceAfter.health.body?.load_seconds });

  results.finishedAt = new Date().toISOString();
  results.passed = failures.length === 0;
  results.failures = failures;
  results.checksCount = Object.keys(checks).length;
  results.passedCount = Object.values(checks).filter(Boolean).length;
  results.realTranslateRequests = results.translateExchanges.filter((ex) => ex.status === 200).length;
  results.simulatedTranslateRequests = results.translateExchanges.filter((ex) => ex.status === 503).length;
  fs.writeFileSync(OUT_FILE, JSON.stringify(results, null, 2) + '\n', 'utf8');

  console.log(`\n${results.passed ? 'ALL PASSED' : 'FAILURES'} ${results.passedCount}/${results.checksCount} checks; `
    + `successful translate requests=${results.realTranslateRequests}; simulated 503=${results.simulatedTranslateRequests}; `
    + `results -> ${OUT_FILE}`);
  if (!results.passed) {
    console.log(JSON.stringify(results.failures, null, 2));
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('FATAL', (err && err.stack) || err);
  process.exitCode = 1;
});
