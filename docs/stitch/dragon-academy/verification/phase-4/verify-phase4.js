/* Phase 4 browser verification for the Speaking Simulator redesign.
   Run against a local server on http://127.0.0.1:5000:
     node docs/stitch/dragon-academy/verification/phase-4/verify-phase4.js
   Voice-mode checks use a SIMULATED SpeechInput/MicUI stub (no real mic);
   text-mode turns, hints, pending-turn recovery, end/report are real API calls. */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { chromium } = require(path.resolve(__dirname, '../../../../../backend/node_modules/playwright-core'));

const OUT = __dirname;
const REPO = path.resolve(__dirname, '../../../../..');
const BASE = 'http://127.0.0.1:5000';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const results = {
  phase: 'phase-4',
  generatedAt: new Date().toISOString(),
  appUrl: BASE,
  browser: 'Google Chrome via backend/node_modules/playwright-core',
  checks: {},
  accounts: {},
  harnessNotes: [],
  failures: [],
  consoleErrors: [],
  pageErrors: [],
  failedRequests: [],
};
const failures = results.failures;
function check(cond, name, detail) {
  if (!cond) failures.push({ name, detail: detail === undefined ? null : detail });
  return Boolean(cond);
}
function recordDiag(diag) {
  if (diag.consoleErrors.length) results.consoleErrors.push(...diag.consoleErrors);
  if (diag.pageErrors.length) results.pageErrors.push(...diag.pageErrors);
  if (diag.failedRequests.length) results.failedRequests.push(...diag.failedRequests);
}
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function attachDiagnostics(page, label) {
  const diag = {
    label, step: '', consoleErrors: [], pageErrors: [], failedRequests: [],
    requests: [], creates: [], turns: [], ends: [], hints: [],
  };
  page.on('console', (m) => {
    if (m.type() === 'error') diag.consoleErrors.push({ label, step: diag.step || null, text: m.text(), location: m.location() });
  });
  page.on('pageerror', (e) => diag.pageErrors.push({ label, step: diag.step || null, message: e.message }));
  page.on('requestfailed', (req) => {
    diag.failedRequests.push({ label, step: diag.step || null, url: req.url(), error: req.failure() ? req.failure().errorText : 'failed' });
  });
  page.on('response', async (res) => {
    let u;
    try { u = new URL(res.url()); } catch (_) { return; }
    if (u.origin !== BASE) return;
    const method = res.request().method();
    try {
      if (method === 'POST' && /^\/api\/simulation\/sessions$/.test(u.pathname)) {
        const body = await res.json().catch(() => ({}));
        diag.creates.push({ label, step: diag.step || null, status: res.status(), sessionId: body.session && body.session._id, scenarioId: body.session && body.session.scenarioId });
      } else if (method === 'POST' && /^\/api\/simulation\/sessions\/[^/]+\/turn$/.test(u.pathname)) {
        const body = await res.json().catch(() => ({}));
        diag.turns.push({ label, step: diag.step || null, status: res.status(), turnCount: body.turnCount, aiReplyText: body.aiReply && body.aiReply.text ? String(body.aiReply.text).slice(0, 120) : null });
      } else if (method === 'POST' && /^\/api\/simulation\/sessions\/[^/]+\/end$/.test(u.pathname)) {
        const body = await res.json().catch(() => ({}));
        diag.ends.push({ label, step: diag.step || null, status: res.status(), xpAwarded: body.xpAwarded, overallScore: body.evaluation && body.evaluation.overallScore });
      } else if (method === 'POST' && /^\/api\/simulation\/sessions\/[^/]+\/hint$/.test(u.pathname)) {
        const body = await res.json().catch(() => ({}));
        diag.hints.push({ label, step: diag.step || null, status: res.status(), hasHint: Boolean(body.hint), starters: (body.suggestedStarters || []).length });
      }
    } catch (_) {}
  });
  page.on('request', (req) => {
    let u;
    try { u = new URL(req.url()); } catch (_) { return; }
    if (u.origin !== BASE) return;
    diag.requests.push({ label, step: diag.step || null, method: req.method(), pathname: u.pathname });
  });
  page.on('dialog', (d) => { d.accept().catch(() => {}); });
  return diag;
}

function countRequests(diag, method, regex) {
  return diag.requests.filter((r) => r.method === method && regex.test(r.pathname)).length;
}

async function newPage(browser, { viewport, theme = 'light', reducedMotion = 'no-preference' }) {
  const context = await browser.newContext({ viewport, colorScheme: theme, reducedMotion });
  await context.addInitScript((t) => { try { localStorage.setItem('lingrow_theme', t); } catch (_) {} }, theme);
  const page = await context.newPage();
  return { context, page };
}

async function login(page, email) {
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#f-email', { timeout: 20000 });
  await page.fill('#f-email', email);
  await page.fill('#f-password', 'password123');
  await page.click('#auth-submit');
  await page.waitForSelector('#app.active', { timeout: 20000 });
  await page.waitForFunction(() => typeof S !== 'undefined' && S && S.user && typeof S.view === 'string' && S.view.length > 0, null, { timeout: 20000 });
  await page.waitForTimeout(700);
  return page.evaluate(() => ({
    name: S.user.name, email: S.user.email, level: S.user.level, role: S.user.role,
    xp: S.user.xp, onboardingCompleted: S.user.onboardingCompleted,
    interestsOnboardingCompleted: S.user.interestsOnboardingCompleted, initialView: S.view,
  }));
}

async function scrollView(page, pos) {
  await page.evaluate((p) => {
    const v = document.getElementById('view');
    if (!v) return;
    if (p === 'top') v.scrollTop = 0;
    else if (p === 'bottom') v.scrollTop = v.scrollHeight;
    else v.scrollTop = Number(p) || 0;
  }, pos);
  await page.waitForTimeout(120);
}

async function shot(page, filename, scroll = 'top') {
  if (scroll !== null) await scrollView(page, scroll);
  await page.screenshot({ path: path.join(OUT, filename), fullPage: false });
}

async function gotoSimulator(page, { harnessInterests = false } = {}) {
  await page.evaluate((hi) => {
    if (typeof Api !== 'undefined' && Api.invalidateCache) Api.invalidateCache();
    if (hi && S.user && !S.user.interestsOnboardingCompleted) S.user.interestsOnboardingCompleted = true;
    return setView('simulator');
  }, harnessInterests);
}

async function waitHub(page) {
  await page.waitForSelector('.da-speaking__hero', { timeout: 25000 });
  await page.waitForFunction(() => document.querySelectorAll('.sim-env-card').length >= 5, null, { timeout: 25000 });
  await page.waitForTimeout(300);
  await scrollView(page, 'top');
}

async function hubSnapshot(page) {
  return page.evaluate(() => {
    const el = (s, r = document) => r.querySelector(s);
    const all = (s, r = document) => [...r.querySelectorAll(s)];
    const txt = (e) => ((e && e.innerText) || '').replace(/\s+/g, ' ').trim();
    const doc = document.documentElement;
    return {
      view: S.view,
      heroTitle: txt(el('.da-speaking__title')),
      heroChips: all('.da-speaking__hero-chip').map(txt),
      envCards: all('.sim-env-card').map((c) => ({ id: c.dataset.env, title: txt(el('.sim-env-title', c)) })),
      historyText: txt(el('.sim-history-count')),
      overflow: doc.scrollWidth > window.innerWidth,
      theme: doc.getAttribute('data-theme'),
      scopePresent: Boolean(el('.da-speaking')),
    };
  });
}

async function openFirstScenarioConfig(page, envId = 'interview') {
  await page.locator(`.sim-env-card[data-env="${envId}"] .btn-open-env`).click();
  await page.waitForSelector('.sim-scenario-card', { timeout: 20000 });
  await page.waitForTimeout(400);
  const firstId = await page.evaluate(() => document.querySelector('.sim-scenario-card')?.dataset.scenarioId);
  await page.locator(`.sim-scenario-card[data-scenario-id="${firstId}"] .btn-configure-scenario`).click();
  await page.waitForSelector('#sim-config-modal', { timeout: 10000 });
  await page.waitForTimeout(350);
  return firstId;
}

async function configureAndBegin(page, { mode = 'text', duration = '5' } = {}) {
  await page.selectOption('#sim-mode-select', mode);
  await page.selectOption('#sim-duration-select', duration);
  await page.locator('#btn-start-simulation').click();
  await page.waitForSelector('.sim-live-wrap', { timeout: 25000 });
  await page.waitForTimeout(500);
}

async function waitMessages(page, minCount, timeout = 45000) {
  await page.waitForFunction((n) => {
    const stream = document.querySelector('#sim-chat-stream');
    return stream && stream.querySelectorAll('.sim-msg-row').length >= n;
  }, minCount, { timeout });
}

async function waitTurnResponses(diag, minCount, timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (diag.turns.filter((t) => t.status === 200).length >= minCount) return true;
    await sleep(300);
  }
  return false;
}

async function waitSessionStudents(page, sessionId, minCount, timeoutMs = 30000) {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < timeoutMs) {
    last = await page.evaluate(async (sid) => {
      try {
        const res = await Api.getSimulationSession(sid);
        const msgs = (res.session && res.session.messages) || [];
        return {
          studentCount: msgs.filter((m) => m.sender === 'student').length,
          lastStudentText: (msgs.filter((m) => m.sender === 'student').pop() || {}).text || null,
          senders: msgs.map((m) => m.sender),
        };
      } catch (e) { return { studentCount: -1, error: e.message }; }
    }, sessionId);
    if (last && last.studentCount >= minCount) return last;
    await sleep(600);
  }
  return last;
}

async function run() {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  try {
    /* ============ 1. Advanced desktop light: hub -> select -> config -> text conversation -> recovery -> endx1 -> report ============ */
    {
      const { context, page } = await newPage(browser, { viewport: { width: 1440, height: 1000 }, theme: 'light' });
      const diag = attachDiagnostics(page, 'advanced-desktop-light');
      try {
        const account = await login(page, 'student@lingrow.demo');
        results.accounts['advanced'] = account;
        diag.step = 'entry-via-map';
        await page.waitForSelector('.da-home', { timeout: 20000 });
        await page.evaluate(() => { if (typeof Api !== 'undefined' && Api.invalidateCache) Api.invalidateCache(); });
        await page.locator('[data-map-kingdoms]').click();
        await page.waitForFunction(() => document.querySelectorAll('[data-map-region].da-map__realm').length === 5, null, { timeout: 25000 });
        await page.locator('.da-map__realm[data-map-region="speak"]').click();
        await page.waitForSelector('.da-map__module[data-map-module="simulator"]', { timeout: 10000 });
        await page.locator('.da-map__module[data-map-module="simulator"]').click();
        await page.waitForFunction(() => S.view === 'simulator', null, { timeout: 15000 });
        await waitHub(page);
        check((await page.evaluate(() => S.view)) === 'simulator', 'entry: map Speak simulator opens simulator route');

        const stats = await page.evaluate(async () => Api.simulationStats());
        diag.step = 'hub';
        let snap = await hubSnapshot(page);
        check(snap.heroTitle === 'Communication simulator', 'hub: hero title', snap.heroTitle);
        check(snap.envCards.length === 5, 'hub: five environment cards', snap.envCards);
        check(snap.heroChips.some((c) => c.includes(`${stats.totalSessions} simulations done`)), 'hub: sessions chip matches stats API', { ui: snap.heroChips, apiTotal: stats.totalSessions });
        check(snap.overflow === false, 'hub: no horizontal overflow');
        check(snap.scopePresent, 'hub: .da-speaking scope present');
        await shot(page, 'hub-advanced-1440-light.png');
        await page.locator('.sim-env-card[data-env="interview"]').scrollIntoViewIfNeeded();
        await shot(page, 'hub-envs-advanced-1440-light.png', null);

        diag.step = 'scenario-select';
        const createsBefore = countRequests(diag, 'POST', /^\/api\/simulation\/sessions$/);
        await page.locator('.sim-env-card[data-env="interview"]').scrollIntoViewIfNeeded();
        await page.locator('.sim-env-card[data-env="interview"] .btn-open-env').click();
        await page.waitForSelector('.sim-scenario-card', { timeout: 20000 });
        await page.waitForTimeout(400);
        const scenarioIds = await page.evaluate(() => [...document.querySelectorAll('.sim-scenario-card')].map((c) => c.dataset.scenarioId));
        check(scenarioIds.length > 0, 'select: scenarios listed for interview', scenarioIds);
        await shot(page, 'scenarios-advanced-1440-light.png');
        const firstId = scenarioIds[0];
        await page.locator(`.sim-scenario-card[data-scenario-id="${firstId}"] .btn-configure-scenario`).click();
        await page.waitForSelector('#sim-config-modal', { timeout: 10000 });
        await page.waitForTimeout(350);
        check(countRequests(diag, 'POST', /^\/api\/simulation\/sessions$/) === createsBefore, 'config: opening modal creates NO session');
        await shot(page, 'config-advanced-1440-light.png');
        const createRespBefore = diag.creates.length;

        diag.step = 'text-live';
        await configureAndBegin(page, { mode: 'text', duration: '5' });
        check(countRequests(diag, 'POST', /^\/api\/simulation\/sessions$/) === createsBefore + 1, 'live: Begin creates exactly one session', { before: createsBefore, after: countRequests(diag, 'POST', /^\/api\/simulation\/sessions$/) });
        const createResp = diag.creates[diag.creates.length - 1];
        check(createResp && createResp.status === 201 && createResp.sessionId, 'live: session created (201)', createResp);
        const partner = await page.evaluate(() => document.querySelector('.da-speaking__partner')?.innerText.replace(/\s+/g, ' ').trim());
        check(partner && partner.includes('Finish'), 'live: partner banner with Finish present', partner);
        await waitMessages(page, 1, 20000);

        // Pending-turn recovery: abort the first turn POST once
        diag.step = 'pending-recovery';
        let abortNextTurn = true;
        const turnAbortHandler = async (route) => {
          const u = new URL(route.request().url());
          if (abortNextTurn && route.request().method() === 'POST' && /^\/api\/simulation\/sessions\/[^/]+\/turn$/.test(u.pathname)) {
            abortNextTurn = false;
            return route.abort();
          }
          return route.continue();
        };
        await page.route('**/api/simulation/**', turnAbortHandler);
        await page.fill('#sim-text-input', 'I built a small timetable API for our college, and it works smoothly now.');
        await page.locator('#btn-send-text').click();
        await page.waitForSelector('#btn-retry-turn', { timeout: 25000 });
        await page.waitForTimeout(300);
        await shot(page, 'live-pending-retry-advanced-1440-light.png', null);
        await page.unroute('**/api/simulation/**', turnAbortHandler);
        diag.step = 'pending-retry-send';
        await page.locator('#btn-retry-turn').click();
        const retryTurnOk = await waitTurnResponses(diag, 1, 60000);
        check(retryTurnOk, 'recovery: retried turn received 200 from server', diag.turns);
        const turnsAfterRecovery = await waitSessionStudents(page, createResp.sessionId, 1, 30000);
        check(turnsAfterRecovery.studentCount === 1, 'recovery: retried turn persisted exactly once (no duplicate)', turnsAfterRecovery);
        check(turnsAfterRecovery.lastStudentText && turnsAfterRecovery.lastStudentText.includes('timetable API'), 'recovery: student text preserved', turnsAfterRecovery);

        // Hint
        diag.step = 'hint';
        const hintsBefore = diag.hints.length;
        await page.locator('#btn-request-hint').click();
        await page.waitForFunction(() => document.querySelector('#sim-hint-content')?.innerText.includes('Tip:'), null, { timeout: 20000 });
        check(diag.hints.length === hintsBefore + 1 && diag.hints[diag.hints.length - 1].hasHint, 'hint: server hint rendered', diag.hints[diag.hints.length - 1]);
        await page.locator('.sim-input-dock').scrollIntoViewIfNeeded();
        await shot(page, 'live-text-advanced-1440-light.png', null);

        // Second turn (plain text)
        diag.step = 'text-turn-2';
        await page.evaluate(() => document.querySelectorAll('#sim-text-form')[0] && (document.querySelector('#sim-text-form').hidden = false));
        await page.fill('#sim-text-input', 'The main challenge was caching, so we added a simple cache layer.');
        await page.locator('#btn-send-text').click();
        const turn2Ok = await waitTurnResponses(diag, 2, 60000);
        check(turn2Ok, 'text turn 2: server responded 200', diag.turns);
        const afterTurn2 = await waitSessionStudents(page, createResp.sessionId, 2, 30000);
        check(afterTurn2 && afterTurn2.studentCount === 2, 'text turn 2: persisted as second student message', afterTurn2);

        // End with deliberate double activation: exactly one /end request may fire
        diag.step = 'end-guard';
        await page.locator('.da-speaking__partner').scrollIntoViewIfNeeded();
        const endsBefore = countRequests(diag, 'POST', /\/end$/);
        await page.evaluate(() => {
          const b = document.querySelector('#btn-finish-simulation');
          if (b) b.click();
          const b2 = document.querySelector('#btn-finish-simulation');
          if (b2) b2.click();
        });
        await page.waitForSelector('.sim-gauge-number', { timeout: 30000 });
        await page.waitForTimeout(600);
        await sleep(1500);
        const endPosts = countRequests(diag, 'POST', /\/end$/);
        check(endPosts === endsBefore + 1, 'end guard: double activation fires exactly one /end request', { before: endsBefore, after: endPosts });
        await dismissMascot(page);
        const endResp = diag.ends[diag.ends.length - 1];
        const reportUi = await page.evaluate(() => ({
          overall: document.querySelector('.sim-gauge-number')?.innerText.trim(),
          cats: document.querySelector('.sim-cat-breakdown')?.innerText.replace(/\s+/g, ' ').trim(),
          metrics: document.querySelector('.sim-metrics-grid')?.innerText.replace(/\s+/g, ' ').trim(),
        }));
        check(endResp && reportUi.overall === String(endResp.overallScore), 'report: gauge matches end-response overallScore', { ui: reportUi.overall, api: endResp });
        check(reportUi.cats.includes('/20') && reportUi.cats.includes('/15'), 'report: genuine weighted scales shown (/20, /15)', reportUi.cats);
        await page.locator('.sim-score-gauge-card').scrollIntoViewIfNeeded();
        await shot(page, 'report-advanced-1440-light.png', null);

        // History after completion
        diag.step = 'history';
        await page.locator('#btn-rep-hub').click();
        await waitHub(page);
        const inHistory = await page.evaluate(async (sid) => {
          const h = await Api.simulationHistory();
          return h.some((s) => s._id === sid);
        }, createResp.sessionId);
        check(inHistory === true, 'history: completed session appears in history API');

        results.checks.advancedTextFlow = { sessionId: createResp.sessionId, turnsAfterRecovery, hint: diag.hints[diag.hints.length - 1], endResp, reportUi, endPostsDelta: endPosts - endsBefore };
        check(diag.pageErrors.length === 0, 'advanced text flow: no page errors', diag.pageErrors);
      } catch (err) {
        failures.push({ name: 'advanced text flow crashed', detail: err.stack || err.message });
        console.error('CASE CRASH advanced-text:', err && (err.stack || err.message));
        try { await shot(page, '_error-advanced-text.png'); } catch (_) {}
      }
      recordDiag(diag);
      await context.close();
    }

    /* ============ 2. Simulated voice-mode states (stubbed SpeechInput/MicUI — NOT a real microphone) ============ */
    {
      const { context, page } = await newPage(browser, { viewport: { width: 390, height: 844 }, theme: 'dark' });
      const diag = attachDiagnostics(page, 'simulated-voice-mobile-dark');
      try {
        await login(page, 'student@lingrow.demo');
        await gotoSimulator(page);
        await waitHub(page);
        diag.step = 'voice-setup';
        await openFirstScenarioConfig(page, 'interview');
        await configureAndBegin(page, { mode: 'voice', duration: '5' });
        await waitMessages(page, 1, 20000);

        // Install simulated speech stack (test harness only; production code untouched).
        // SpeechInput/SpeechOutput are lexical consts, so stub their METHODS.
        await page.evaluate(() => {
          window.__simOpts = null;
          SpeechInput.start = function (opts) {
            SpeechInput.listening = true;
            window.__simOpts = opts;
            if (opts && opts.onResult) opts.onResult({ final: '', interim: 'Simulated spoken answer' });
          };
          SpeechInput.stop = function () {
            SpeechInput.listening = false;
            const o = window.__simOpts;
            window.__simOpts = null;
            if (o && o.onEnd) o.onEnd('Simulated spoken answer for verification.');
          };
          if (window.MicUI) window.MicUI.startWaveform = async () => ({ ok: true });
          if (window.SpeechOutput) { window.SpeechOutput.speak = () => {}; window.SpeechOutput.stop = () => {}; }
        });
        results.harnessNotes.push('Voice-mode check on mobile-dark used a STUBBED SpeechInput/MicUI.startWaveform/SpeechOutput (simulated media inputs). No microphone permission was requested and no real recording/transcription occurred; production speech.js/mic-ui.js were not modified.');

        diag.step = 'voice-record-start';
        await page.locator('#sim-mic-mount [data-mic-action]').click();
        await page.waitForFunction(() => document.querySelector('[data-mic-state="recording"]') !== null, null, { timeout: 10000 });
        await page.locator('.sim-input-dock').scrollIntoViewIfNeeded();
        await shot(page, 'live-voice-SIMULATED-recording-mobile-390-dark.png', null);

        diag.step = 'voice-record-stop';
        await page.locator('#sim-mic-mount [data-mic-action]').click();
        const voiceTurnOk = await waitTurnResponses(diag, 1, 60000);
        check(voiceTurnOk, 'simulated voice: stub transcript submitted as a real turn (200)', diag.turns);
        const voiceCreate = diag.creates[diag.creates.length - 1];
        const voiceSession = voiceCreate ? await waitSessionStudents(page, voiceCreate.sessionId, 1, 30000) : null;
        check(voiceSession && voiceSession.lastStudentText && voiceSession.lastStudentText.includes('Simulated spoken answer'), 'simulated voice: stub transcript persisted as student message', voiceSession);
        await page.locator('.sim-input-dock').scrollIntoViewIfNeeded();
        await shot(page, 'live-voice-SIMULATED-result-mobile-390-dark.png', null);
        results.checks.simulatedVoice = { turns: diag.turns, voiceSessionHint: voiceSession };
        check(diag.pageErrors.length === 0, 'simulated voice: no page errors', diag.pageErrors);
      } catch (err) {
        failures.push({ name: 'simulated voice scenario crashed', detail: err.stack || err.message });
        console.error('CASE CRASH simulated-voice:', err && (err.stack || err.message));
        try { await shot(page, '_error-simulated-voice.png'); } catch (_) {}
      }
      recordDiag(diag);
      await context.close();
    }

    /* ============ 3. Responsive matrix (hub + select + config) ============ */
    const matrix = [
      { id: 'tablet-768-light', width: 768, height: 1024, theme: 'light' },
      { id: 'mobile-390-light', width: 390, height: 844, theme: 'light' },
      { id: 'desktop-1440-dark', width: 1440, height: 1000, theme: 'dark' },
    ];
    results.checks.responsive = {};
    for (const c of matrix) {
      const { context, page } = await newPage(browser, { viewport: { width: c.width, height: c.height }, theme: c.theme });
      const diag = attachDiagnostics(page, c.id);
      try {
        await login(page, 'student@lingrow.demo');
        await gotoSimulator(page);
        await waitHub(page);
        const snap = await hubSnapshot(page);
        check(snap.envCards.length === 5, `${c.id}: five env cards`, snap.envCards.length);
        check(snap.overflow === false, `${c.id}: hub no horizontal overflow`);
        check(snap.theme === c.theme, `${c.id}: theme applied`, snap.theme);
        await shot(page, `hub-${c.id}.png`);
        diag.step = 'matrix-config';
        await openFirstScenarioConfig(page, 'interview');
        await shot(page, `config-${c.id}.png`, null);
        const modalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        check(modalOverflow === false, `${c.id}: config modal no horizontal overflow`);
        results.checks.responsive[c.id] = { heroChips: snap.heroChips, envCount: snap.envCards.length };
        check(diag.pageErrors.length === 0, `${c.id}: no page errors`, diag.pageErrors);
      } catch (err) {
        failures.push({ name: `${c.id} scenario crashed`, detail: err.stack || err.message });
        console.error(`CASE CRASH ${c.id}:`, err && (err.stack || err.message));
        try { await shot(page, `_error-${c.id}.png`); } catch (_) {}
      }
      recordDiag(diag);
      await context.close();
    }

    /* ============ 4. Intermediate (real account): Advanced scenario tier gate ============ */
    {
      const { context, page } = await newPage(browser, { viewport: { width: 1440, height: 1000 }, theme: 'light' });
      const diag = attachDiagnostics(page, 'intermediate');
      try {
        const account = await login(page, 'reelqa1@lingrow.demo');
        results.accounts['intermediate'] = account;
        await gotoSimulator(page, { harnessInterests: true });
        await waitHub(page);
        const found = await page.evaluate(async () => {
          const envs = await Api.simulationEnvironments();
          for (const env of envs) {
            const list = await Api.simulationScenarios({ environment: env.id });
            const adv = (list || []).find((s) => s.level === 'Advanced');
            if (adv) return { envId: env.id, scenario: { scenarioId: adv.scenarioId, title: adv.title, level: adv.level, characterId: adv.characters && adv.characters[0] && adv.characters[0].characterId } };
          }
          return null;
        });
        check(Boolean(found), 'intermediate: an Advanced scenario exists to probe', found);
        let probe = null;
        if (found) {
          probe = await page.evaluate(async ({ scenarioId, characterId }) => {
            try {
              await Api.createSimulationSession({ scenarioId, characterId, level: 'Intermediate', mode: 'text', feedbackMode: 'learning', targetDurationMinutes: 5, learningObjective: '' });
              return { ok: true };
            } catch (e) {
              return { ok: false, status: e.status, locked: !!(e.data && e.data.locked), requiredLevel: (e.data && e.data.requiredLevel) || e.requiredLevel || null, message: e.message };
            }
          }, found.scenario);
          check(probe.ok === false && probe.status === 403 && probe.locked === true, 'intermediate: backend rejects Advanced scenario creation (403 locked)', probe);
          diag.step = 'intermediate-tier-ui';
          await page.locator(`.sim-env-card[data-env="${found.envId}"] .btn-open-env`).click();
          await page.waitForSelector('.sim-scenario-card', { timeout: 20000 });
          await page.waitForTimeout(400);
          const tierUi = await page.evaluate((sid) => {
            const card = document.querySelector(`.sim-scenario-card[data-scenario-id="${sid}"]`);
            if (!card) return null;
            return {
              cls: card.className,
              text: card.innerText.replace(/\s+/g, ' ').trim().slice(0, 220),
              hasConfigure: Boolean(card.querySelector('.btn-configure-scenario')),
            };
          }, found.scenario.scenarioId);
          check(tierUi && tierUi.cls.includes('is-tier-locked') && tierUi.hasConfigure === false, 'intermediate: Advanced scenario card tier-locked without Configure button', tierUi);
          await shot(page, 'scenarios-intermediate-tierlocked-1440-light.png');
          results.checks.intermediate = { account, found, probe, tierUi };
        }
        results.harnessNotes.push('Intermediate account reelqa1@lingrow.demo has interestsOnboardingCompleted=false; verification set it in browser memory only. Tier gate probe used the real account token and was rejected by the backend (no session created).');
        check(diag.pageErrors.length === 0, 'intermediate: no page errors', diag.pageErrors);
      } catch (err) {
        failures.push({ name: 'intermediate scenario crashed', detail: err.stack || err.message });
        console.error('CASE CRASH intermediate:', err && (err.stack || err.message));
        try { await shot(page, '_error-intermediate.png'); } catch (_) {}
      }
      recordDiag(diag);
      await context.close();
    }

    /* ============ 5. Real Beginner gate (onboarding + module gate probe) ============ */
    {
      const { context, page } = await newPage(browser, { viewport: { width: 1440, height: 1000 }, theme: 'light' });
      const diag = attachDiagnostics(page, 'actual-beginner-gate');
      try {
        const account = await login(page, 'student.c@lingrow.demo');
        check(account.level === 'Beginner' && account.initialView === 'onboarding', 'actual beginner: lands on onboarding', account);
        const probe = await page.evaluate(async () => {
          const token = localStorage.getItem('lingrow_token');
          const r = await fetch('/api/simulation/environments', { headers: token ? { Authorization: 'Bearer ' + token } : {} });
          const body = await r.json().catch(() => ({}));
          return { status: r.status, code: body.code || null, requiredLevel: body.requiredLevel || null, error: body.error || null };
        });
        check(probe.status === 403, 'actual beginner: simulator API is blocked (403)', probe);
        await shot(page, 'actual-beginner-onboarding-gate-1440-light.png', 'top');
        results.checks.actualBeginnerGate = { account, probe };
      } catch (err) {
        failures.push({ name: 'actual beginner gate scenario crashed', detail: err.stack || err.message });
        console.error('CASE CRASH beginner-gate:', err && (err.stack || err.message));
      }
      recordDiag(diag);
      await context.close();
    }

    /* ============ 6. Reduced motion ============ */
    {
      const { context, page } = await newPage(browser, { viewport: { width: 1440, height: 1000 }, theme: 'light', reducedMotion: 'reduce' });
      const diag = attachDiagnostics(page, 'reduced-motion');
      try {
        await login(page, 'student@lingrow.demo');
        await gotoSimulator(page);
        await waitHub(page);
        const motion = await page.evaluate(() => ({
          prefersReduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          cardTransition: getComputedStyle(document.querySelector('.sim-env-card')).transitionDuration,
        }));
        check(motion.prefersReduced === true, 'reduced motion: media active');
        check(parseFloat(motion.cardTransition) <= 0.001, 'reduced motion: transitions collapsed', motion);
        results.checks.reducedMotion = motion;
        await shot(page, 'reduced-motion-hub-1440-light.png');
      } catch (err) {
        failures.push({ name: 'reduced motion scenario crashed', detail: err.stack || err.message });
      }
      recordDiag(diag);
      await context.close();
    }

    /* ============ 7. Integrity ============ */
    {
      const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
      const baseline = JSON.parse(fs.readFileSync(path.join(OUT, 'backups', 'baseline-hashes.json'), 'utf8').replace(/^\uFEFF/, ''));
      const protectedPaths = Object.keys(baseline.files).filter((p) => p !== 'frontend/js/views-simulator.js' && p !== 'frontend/css/dragon-stitch.css');
      const protectedNow = protectedPaths.map((p) => {
        const buf = fs.readFileSync(path.join(REPO, p));
        return { path: p, baseline: baseline.files[p].sha256, actual: sha(buf), unchanged: sha(buf) === baseline.files[p].sha256 };
      });
      const cssBakName = baseline.backups.find((b) => b.file.startsWith('dragon-stitch.css.')).file;
      const curCss = fs.readFileSync(path.join(REPO, 'frontend/css/dragon-stitch.css'));
      const oldCss = fs.readFileSync(path.join(OUT, 'backups', cssBakName));
      const cssPrefixSame = Buffer.compare(curCss.subarray(0, oldCss.length), oldCss) === 0;
      const curSim = fs.readFileSync(path.join(REPO, 'frontend/js/views-simulator.js'));
      results.checks.integrity = {
        protectedNow,
        cssPrefixSame,
        backupCssBytes: oldCss.length,
        currentCssBytes: curCss.length,
        current: {
          'frontend/js/views-simulator.js': { bytes: curSim.length, sha256: sha(curSim) },
          'frontend/css/dragon-stitch.css': { bytes: curCss.length, sha256: sha(curCss) },
        },
        baselineTargets: {
          'frontend/js/views-simulator.js': baseline.files['frontend/js/views-simulator.js'],
          'frontend/css/dragon-stitch.css': baseline.files['frontend/css/dragon-stitch.css'],
        },
      };
      check(protectedNow.every((p) => p.unchanged), 'integrity: all protected/shared files unchanged (incl. views-student.js, speech.js, mic-ui.js, turn-ui.js)', protectedNow.filter((p) => !p.unchanged));
      check(cssPrefixSame, 'integrity: dragon-stitch.css append-only (.da-home/.da-map/.da-grammar byte-identical prefix)', { backup: oldCss.length, current: curCss.length });
    }
  } finally {
    await browser.close();
  }

  results.generatedAt = new Date().toISOString();
  results.summary = {
    checksFailed: failures.length,
    consoleErrorCount: results.consoleErrors.length,
    pageErrorCount: results.pageErrors.length,
    failedRequestCount: results.failedRequests.length,
  };
  fs.writeFileSync(path.join(OUT, 'browser-verification.json'), JSON.stringify(results, null, 2), 'utf8');
  console.log(JSON.stringify(results.summary, null, 2));
  if (failures.length) {
    console.log('FAILURES:', JSON.stringify(failures.slice(0, 30), null, 2));
    process.exitCode = 1;
  }
}

async function dismissMascot(page) {
  const present = await page.evaluate(() => Boolean(document.querySelector('#dragon-failure-overlay, #dragon-celebration-overlay')));
  if (!present) return false;
  await page.evaluate(() => {
    document.querySelectorAll('#dragon-failure-overlay .celebration-close-x, #dragon-celebration-overlay .celebration-close-x').forEach((b) => b.click());
  });
  await page.waitForTimeout(300);
  return true;
}

run().catch((err) => {
  console.error('VERIFICATION SCRIPT CRASH:', err);
  try {
    results.summary = { checksFailed: failures.length, crashed: String(err && err.message) };
    fs.writeFileSync(path.join(OUT, 'browser-verification-partial.json'), JSON.stringify(results, null, 2), 'utf8');
  } catch (_) {}
  process.exit(1);
});
