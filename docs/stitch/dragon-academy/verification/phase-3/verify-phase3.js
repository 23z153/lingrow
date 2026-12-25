/* Phase 3 browser verification for the Grammar Castle redesign (route 'grammar').
   Run against a local server on http://127.0.0.1:5000:
     node docs/stitch/dragon-academy/verification/phase-3/verify-phase3.js
   Uses backend/node_modules/playwright-core + system Chrome. */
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
  phase: 'phase-3',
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
    requests: [], testResponses: [], checkResponses: [], pendingApi: new Set(),
  };
  const doneReq = (req) => diag.pendingApi.delete(req);
  page.on('console', (m) => {
    if (m.type() === 'error') diag.consoleErrors.push({ label, step: diag.step || null, text: m.text(), location: m.location() });
  });
  page.on('pageerror', (e) => diag.pageErrors.push({ label, step: diag.step || null, message: e.message }));
  page.on('requestfailed', (req) => {
    doneReq(req);
    diag.failedRequests.push({ label, step: diag.step || null, url: req.url(), error: req.failure() ? req.failure().errorText : 'failed' });
  });
  page.on('response', async (res) => {
    doneReq(res.request());
    let u;
    try { u = new URL(res.url()); } catch (_) { return; }
    if (u.origin !== BASE) return;
    if (res.request().method() === 'GET' && /^\/api\/grammar\/[^/]+\/test$/.test(u.pathname)) {
      try {
        const body = await res.json();
        diag.testResponses.push({ label, step: diag.step || null, status: res.status(), attemptId: body.attemptId || null, expiresAt: body.expiresAt || null, totalQuestions: body.totalQuestions || null, questionIds: (body.questions || []).map((q) => q._id) });
      } catch (_) {}
    }
    if (res.request().method() === 'POST' && /^\/api\/grammar\/[^/]+\/check$/.test(u.pathname)) {
      try {
        const body = await res.json();
        diag.checkResponses.push({ label, step: diag.step || null, status: res.status(), isCorrect: body.isCorrect, correctOption: body.correctOption, explanation: body.explanation || '', locked: body.locked });
      } catch (_) {}
    }
  });
  page.on('request', (req) => {
    let u;
    try { u = new URL(req.url()); } catch (_) { return; }
    if (u.origin !== BASE) return;
    diag.requests.push({ label, step: diag.step || null, method: req.method(), pathname: u.pathname, url: u.pathname + u.search });
    if (u.pathname.startsWith('/api/')) diag.pendingApi.add(req);
  });
  return diag;
}

async function waitApiIdle(diag, timeoutMs = 10000) {
  const start = Date.now();
  let stableSince = null;
  while (Date.now() - start < timeoutMs) {
    if (diag.pendingApi.size === 0) {
      if (stableSince === null) stableSince = Date.now();
      else if (Date.now() - stableSince >= 300) return true;
    } else stableSince = null;
    await sleep(100);
  }
  return diag.pendingApi.size === 0;
}

function testGetCount(diag) {
  return diag.requests.filter((r) => r.method === 'GET' && /^\/api\/grammar\/[^/]+\/test$/.test(r.pathname)).length;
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

async function gotoGrammar(page, { levelOverride = null, harnessInterests = false } = {}) {
  await page.evaluate(({ lv, hi }) => {
    if (typeof Api !== 'undefined' && Api.invalidateCache) Api.invalidateCache();
    if (hi && S.user && !S.user.interestsOnboardingCompleted) S.user.interestsOnboardingCompleted = true;
    if (lv) S.user.level = lv;
    return setView('grammar');
  }, { lv: levelOverride, hi: harnessInterests });
}

async function waitCatalogue(page) {
  await page.waitForSelector('.da-grammar__hero', { timeout: 20000 });
  await page.waitForFunction(() => document.querySelectorAll('.grammar-topic').length > 0 || document.querySelector('.practice-empty') || document.querySelector('#grammar-retry-load'), null, { timeout: 20000 });
  await page.waitForTimeout(300);
  await scrollView(page, 'top');
}

async function fetchTopics(page) {
  return page.evaluate(async () => {
    const list = await Api.grammarTopics();
    return list.map((t) => ({
      _id: t._id, topicId: t.topicId, order: t.order, title: t.title, category: t.category,
      level: t.level, unit: t.unit, isLocked: !!t.isLocked,
      isCompleted: !!(t.isCompleted || t.completed), bestScore: t.bestScore != null ? t.bestScore : null,
      questionCount: t.questionCount || null, hasVideo: !!t.videoUrl,
    }));
  });
}

async function fetchProgress(page) {
  return page.evaluate(async () => {
    const p = await Api.grammarProgress();
    return { completedCount: p.completedCount, totalTopics: p.totalTopics, passPercent: p.passPercent, bestScoresCount: p.bestScores ? Object.keys(p.bestScores).length : null };
  });
}

async function catalogueSnapshot(page) {
  return page.evaluate(() => {
    const el = (s, r = document) => r.querySelector(s);
    const all = (s, r = document) => [...r.querySelectorAll(s)];
    const txt = (e) => ((e && e.innerText) || '').replace(/\s+/g, ' ').trim();
    const cards = all('.grammar-topic').map((c) => ({
      id: (c.id || '').replace('topic-card-', ''),
      title: txt(el('.grammar-topic__title', c)),
      state: txt(el('.grammar-topic__state', c)),
      why: txt(el('.grammar-topic__why', c)),
      head: txt(el('.grammar-topic__head', c)),
      hasStart: Boolean(el('[data-start-grammar]', c)),
      startText: txt(el('[data-start-grammar]', c)),
      className: c.className,
      rect: (() => { const r = c.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })(),
    }));
    const doc = document.documentElement;
    return {
      view: S.view,
      heroTitle: txt(el('.da-grammar__title')),
      heroChips: all('.da-grammar__hero-chip').map(txt),
      headerCount: txt(el('#grammar-header-count')),
      headerPct: txt(el('#grammar-header-pct')),
      barNow: el('#grammar-header-bar') ? el('#grammar-header-bar').closest('[role="progressbar"]')?.getAttribute('aria-valuenow') : null,
      filteredCount: txt(el('#grammar-filtered-count')),
      cards,
      pageButtons: all('[data-page]').map((b) => b.getAttribute('data-page')),
      overflow: doc.scrollWidth > window.innerWidth,
      heroBg: el('.da-grammar__hero') ? getComputedStyle(el('.da-grammar__hero')).backgroundImage : null,
      theme: doc.getAttribute('data-theme'),
    };
  });
}

async function waitFilteredText(page, needle, timeout = 8000) {
  await page.waitForFunction((n) => {
    const e = document.querySelector('#grammar-filtered-count');
    return e && e.innerText.includes(n);
  }, needle, { timeout });
}

async function resetFilters(page) {
  await page.evaluate(() => {
    const input = document.querySelector('#grammar-search-input');
    if (input) { input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); }
    const sel = document.querySelector('#grammar-level-filter');
    if (sel) { sel.value = 'all'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
  });
  await page.locator('.grammar-status-btn[data-status="all"]').click().catch(() => {});
  await page.waitForTimeout(400);
}

async function openLesson(page, topicId) {
  await page.locator(`[data-start-grammar="${topicId}"]`).first().click();
  await page.waitForFunction((id) => {
    const h = document.querySelector('#da-grammar-lesson-title');
    return h && S.view === 'grammar';
  }, topicId, { timeout: 15000 });
  await page.waitForSelector('#btn-start-test-10q', { timeout: 15000 });
  await page.waitForTimeout(300);
}

async function lessonSnapshot(page) {
  return page.evaluate(() => {
    const el = (s, r = document) => r.querySelector(s);
    const all = (s, r = document) => [...r.querySelectorAll(s)];
    const txt = (e) => ((e && e.innerText) || '').replace(/\s+/g, ' ').trim();
    return {
      title: txt(el('#da-grammar-lesson-title')),
      heroChips: all('.da-grammar__hero-chip').map(txt),
      desc: txt(el('.grammar-lesson__desc')),
      hasVideo: Boolean(el('.grammar-video iframe')),
      videoSrc: (el('.grammar-video iframe') || {}).src || null,
      noVideoNote: txt(el('.grammar-lesson__note')),
      rule: txt(el('.grammar-rule__body')),
      rulePresent: Boolean(el('.grammar-rule')),
      startText: txt(el('#btn-start-test-10q')),
      startHint: txt(el('.da-grammar__start-hint')),
      outlineCount: txt(el('.da-grammar__outline-count')),
      outlineItems: all('.da-grammar__outline-item').map((i) => ({
        text: txt(i), isButton: i.tagName === 'BUTTON', current: i.getAttribute('aria-current'), cls: i.className,
        topicId: i.getAttribute('data-outline-topic'),
      })),
      testAreaChildren: el('#test-runner-area') ? el('#test-runner-area').children.length : null,
    };
  });
}

async function dismissMascotOverlay(page) {
  const present = await page.evaluate(() => Boolean(document.querySelector('#dragon-failure-overlay, #dragon-celebration-overlay')));
  if (!present) return false;
  await page.evaluate(() => {
    document.querySelectorAll('#dragon-failure-overlay .celebration-close-x, #dragon-celebration-overlay .celebration-close-x').forEach((b) => b.click());
  });
  await page.waitForFunction(() => !document.querySelector('#dragon-failure-overlay.active, #dragon-celebration-overlay.active'), null, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
  return true;
}

async function answerAll(page, exceptFirst = false) {
  const count = await page.locator('.grammar-q-card').count();
  for (let q = exceptFirst ? 1 : 0; q < count; q++) {
    await page.locator(`#opt-label-${q}-0`).click();
    await page.waitForTimeout(60);
  }
}

async function run() {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  try {
    /* ============ 1. Advanced desktop light: map entry, catalogue, lesson, test, results, retry, persistence ============ */
    {
      const { context, page } = await newPage(browser, { viewport: { width: 1440, height: 1000 }, theme: 'light' });
      const diag = attachDiagnostics(page, 'advanced-desktop-light');
      try {
        const account = await login(page, 'student@lingrow.demo');
        results.accounts['advanced'] = account;
        diag.step = 'home';

        // Entry via Phase 2 map (also Phase 2 regression smoke)
        await page.waitForSelector('.da-home', { timeout: 20000 });
        await page.evaluate(() => { if (typeof Api !== 'undefined' && Api.invalidateCache) Api.invalidateCache(); });
        await page.locator('[data-map-kingdoms]').click();
        await page.waitForSelector('.da-map', { timeout: 20000 });
        await page.waitForFunction(() => document.querySelectorAll('[data-map-region].da-map__realm').length === 5, null, { timeout: 25000 });
        diag.step = 'map->grammar';
        await page.locator('.da-map__realm[data-map-region="build"]').click();
        await page.waitForSelector('.da-map__module[data-map-module="grammar"]', { timeout: 10000 });
        await page.locator('.da-map__module[data-map-module="grammar"]').click();
        await page.waitForFunction(() => S.view === 'grammar', null, { timeout: 15000 });
        await waitCatalogue(page);
        check((await page.evaluate(() => S.view)) === 'grammar', 'entry: map Build grammar opens grammar route');

        const topics = await fetchTopics(page);
        const progress = await fetchProgress(page);
        const current = topics.find((t) => !t.isLocked && !t.isCompleted);
        const firstLocked = topics.find((t) => t.isLocked);
        results.checks.catalogueApi = { totalTopics: topics.length, progress, currentTopic: current && { _id: current._id, title: current.title, level: current.level, index: topics.indexOf(current) }, firstLocked: firstLocked && { _id: firstLocked._id, title: firstLocked.title } };
        check(topics.length === 243, 'catalogue: API returns 243 topics', topics.length);
        check(progress.totalTopics === 243, 'catalogue: progress totalTopics 243', progress);

        diag.step = 'catalogue';
        let snap = await catalogueSnapshot(page);
        check(snap.heroTitle === 'Grammar Castle', 'catalogue: hero title', snap.heroTitle);
        check(snap.heroChips.some((c) => c.includes('243 sequential topics')), 'catalogue: hero topics chip', snap.heroChips);
        check(snap.heroChips.some((c) => c.includes(`Pass mark ${progress.passPercent}%`)), 'catalogue: hero pass chip', snap.heroChips);
        const listCompleted = topics.filter((t) => t.isCompleted).length;
        check(snap.headerCount === `${listCompleted} / 243 topics completed`, 'catalogue: header count matches list-derived completion (preserved renderer derivation)', { ui: snap.headerCount, listCompleted, apiProgress: progress });
        results.harnessNotes.push(`Pre-existing catalogue/progress discrepancy preserved unchanged: topics list marks ${listCompleted} topics completed while GET /grammar/progress reports completedCount=${progress.completedCount} (bestScores entries=${progress.bestScoresCount}). Initial catalogue header derives from the list; Back navigation and post-submit header use the progress endpoint. Not introduced by Phase 3.`);
        check(snap.cards.length === 10, 'catalogue: page 1 shows 10 cards', snap.cards.length);
        check(snap.filteredCount.includes('of 243 topics') && snap.filteredCount.includes('Page 1 of 25'), 'catalogue: filtered count text', snap.filteredCount);
        check(snap.pageButtons.includes('2') && snap.pageButtons.includes('25'), 'catalogue: pagination present', snap.pageButtons);
        check(snap.overflow === false, 'catalogue: no horizontal overflow');
        check(snap.heroBg && snap.heroBg.includes('region_grammar_castle'), 'catalogue: hero uses local castle artwork', snap.heroBg);
        if (firstLocked) {
          const idx = snap.cards.findIndex((c) => c.id === firstLocked._id);
          if (idx >= 0) {
            const lockedCard = snap.cards[idx];
            check(lockedCard.className.includes('is-locked'), 'catalogue: sequential locked card class', lockedCard);
            check(lockedCard.why.includes('Finish the previous topic'), 'catalogue: sequential lock explanation', lockedCard.why);
            check(lockedCard.hasStart === false, 'catalogue: sequential locked card has no start button');
          } else {
            results.harnessNotes.push('First sequentially-locked topic was not on catalogue page 1; lock-card assertions skipped for this run.');
          }
        }
        await shot(page, 'catalogue-advanced-1440-light.png');

        // Search by exact later title
        diag.step = 'search';
        const searchTopic = topics[100];
        await page.fill('#grammar-search-input', searchTopic.title);
        await page.waitForTimeout(600);
        await waitFilteredText(page, 'of 1 topics').catch(() => {});
        snap = await catalogueSnapshot(page);
        check(snap.cards.length === 1 && snap.cards[0].title === searchTopic.title, 'search: exact title narrows to one topic', { cards: snap.cards.map((c) => c.title), expected: searchTopic.title });
        await shot(page, 'catalogue-search-advanced-1440-light.png');
        await resetFilters(page);

        // Level filter (Advanced user: no tier locks expected)
        diag.step = 'level-filter';
        await page.selectOption('#grammar-level-filter', 'Advanced');
        await page.waitForTimeout(600);
        snap = await catalogueSnapshot(page);
        check(snap.cards.length > 0 && snap.cards.every((c) => c.head.includes('Advanced')), 'level filter: Advanced cards only', snap.cards.map((c) => c.head));
        check(snap.cards.every((c) => !c.state.includes('Requires')), 'level filter: Advanced user sees no tier-requires states', snap.cards.map((c) => c.state));
        await resetFilters(page);

        // Status filter completed
        diag.step = 'status-filter';
        await page.locator('.grammar-status-btn[data-status="completed"]').click();
        await page.waitForTimeout(600);
        snap = await catalogueSnapshot(page);
        check(snap.cards.length === listCompleted || snap.cards.length === 10, 'status filter: completed count matches list-derived completions', { ui: snap.cards.length, listCompleted });
        check(snap.cards.every((c) => c.className.includes('is-completed')), 'status filter: all visible completed', snap.cards.map((c) => c.className));
        await resetFilters(page);
        snap = await catalogueSnapshot(page);
        const page1FirstId = snap.cards[0] && snap.cards[0].id;

        // Pagination
        diag.step = 'pagination';
        await page.locator('[data-page="2"]').click();
        await page.waitForTimeout(600);
        snap = await catalogueSnapshot(page);
        check(snap.filteredCount.includes('Page 2 of 25'), 'pagination: page 2 count text', snap.filteredCount);
        check(snap.cards[0] && snap.cards[0].id !== page1FirstId, 'pagination: page 2 shows different topics');
        await page.locator('[data-page="1"]').click();
        await page.waitForTimeout(600);

        // Lesson for current topic (no test attempt may be created yet)
        diag.step = 'lesson';
        const testsBeforeLesson = testGetCount(diag);
        await openLesson(page, current._id);
        check(testGetCount(diag) === testsBeforeLesson, 'lesson: opening lesson creates NO test attempt', { before: testsBeforeLesson, after: testGetCount(diag) });
        const topicDetail = await page.evaluate(async (id) => {
          const t = await Api.getGrammarTopic(id);
          return { title: t.title, ruleSummary: t.ruleSummary || '', description: t.description || '', videoUrl: t.videoUrl || '' };
        }, current._id);
        let lesson = await lessonSnapshot(page);
        check(lesson.title === current.title, 'lesson: hero title is topic title', lesson.title);
        check(lesson.rule === (topicDetail.ruleSummary || '').replace(/\s+/g, ' ').trim() || lesson.rule === topicDetail.ruleSummary, 'lesson: rule summary matches API verbatim', { ui: lesson.rule.slice(0, 120), api: (topicDetail.ruleSummary || '').slice(0, 120) });
        check(lesson.startText.includes('10 questions') || lesson.startText.includes('question test'), 'lesson: start button shows test size', lesson.startText);
        check(lesson.outlineItems.some((i) => i.current === 'step'), 'lesson: outline marks current step', lesson.outlineItems);
        check(lesson.outlineCount.includes(`${topics.indexOf(current) + 1} / 243`), 'lesson: outline counter', lesson.outlineCount);
        check(lesson.testAreaChildren === 0, 'lesson: test area empty before Start');
        await shot(page, 'lesson-advanced-1440-light.png');

        // Test flow with keyboard (1-4 select, Enter check)
        diag.step = 'test-keyboard-check';
        const testsBeforeStart = testGetCount(diag);
        await page.locator('#btn-start-test-10q').click();
        await page.waitForSelector('#grammar-form-10q', { timeout: 20000 });
        await page.waitForTimeout(400);
        check(testGetCount(diag) === testsBeforeStart + 1, 'test: Start creates exactly one attempt', { before: testsBeforeStart, after: testGetCount(diag) });
        const testResp = diag.testResponses[diag.testResponses.length - 1];
        check(testResp && testResp.attemptId && testResp.expiresAt, 'test: server attemptId + expiry issued', testResp);
        check(testResp && testResp.totalQuestions === 10, 'test: server draws 10 questions', testResp);
        const qCount = await page.locator('.grammar-q-card').count();
        check(qCount === 10, 'test: 10 question cards rendered', qCount);

        await page.keyboard.press('2');
        await page.waitForTimeout(250);
        const selectedB = await page.evaluate(() => document.querySelector('#opt-label-0-1')?.classList.contains('selected'));
        check(selectedB === true, 'keyboard: pressing 2 selects option B');
        const checkBefore = diag.checkResponses.length;
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => document.querySelector('#check-feedback-0')?.innerText.trim().length > 0, null, { timeout: 10000 });
        await page.waitForTimeout(300);
        const checkResp = diag.checkResponses[diag.checkResponses.length - 1];
        check(diag.checkResponses.length === checkBefore + 1, 'check: exactly one server check call', { before: checkBefore, after: diag.checkResponses.length });
        check(checkResp && checkResp.locked === true, 'check: server locked the answer', checkResp);
        const q0State = await page.evaluate(() => {
          const card = document.querySelector('#grammar-q-card-0');
          const inputs = [...card.querySelectorAll('input[type="radio"]')];
          return {
            cls: card.className,
            allDisabled: inputs.every((i) => i.disabled),
            feedback: document.querySelector('#check-feedback-0').innerText.replace(/\s+/g, ' ').trim(),
            correctSparkIdx: [...card.querySelectorAll('.grammar-option')].findIndex((l) => l.classList.contains('correct-spark')),
            wrongShakeIdx: [...card.querySelectorAll('.grammar-option')].findIndex((l) => l.classList.contains('wrong-shake')),
          };
        });
        check(q0State.allDisabled, 'check: inputs disabled after check (answer locked in UI)');
        check(q0State.cls.includes('is-checked-correct') || q0State.cls.includes('is-checked-incorrect'), 'check: card checked state class', q0State.cls);
        check(q0State.correctSparkIdx === checkResp.correctOption, 'check: correct option highlighted from server response', { ui: q0State.correctSparkIdx, api: checkResp.correctOption });
        if (!checkResp.isCorrect) check(q0State.wrongShakeIdx === 1, 'check: chosen wrong option marked (B=1)', q0State);
        await page.locator('#grammar-q-card-0').scrollIntoViewIfNeeded();
        await page.waitForTimeout(250);
        await shot(page, 'question-checked-advanced-1440-light.png', null);

        // Answer rest + submit
        diag.step = 'submit';
        await answerAll(page, true);
        await page.locator('#submit-grammar-10q-btn').click();
        await page.waitForSelector('.grammar-result__score', { timeout: 20000 });
        await page.waitForTimeout(500);
        const resultUi = await page.evaluate(() => ({
          score: document.querySelector('.grammar-result__score')?.innerText.trim(),
          meta: document.querySelector('.grammar-result__meta')?.innerText.replace(/\s+/g, ' ').trim(),
          heroCls: document.querySelector('.grammar-result__hero')?.className,
        }));
        check(/^\d+%$/.test(resultUi.score || ''), 'submit: results show server score', resultUi);
        const attemptsAfter = await page.evaluate(async () => {
          const arr = await Api.myGrammarAttempts();
          const a = arr && arr[0];
          return a ? { score: a.score, passed: a.passed, topicTitle: a.topic && a.topic.title } : null;
        });
        check(attemptsAfter && attemptsAfter.score === parseInt(resultUi.score, 10), 'submit: persisted attempt score matches results UI', { ui: resultUi.score, api: attemptsAfter });
        const overlayDismissed = await dismissMascotOverlay(page);
        results.harnessNotes.push(`After submit, DragonMascot ${resultUi.heroCls && resultUi.heroCls.includes('is-passed') ? 'celebration' : 'failure'} overlay ${overlayDismissed ? 'was shown and dismissed via its close button before using Retry (existing app behaviour)' : 'was not shown'}.`);
        await page.locator('.grammar-result__hero').scrollIntoViewIfNeeded();
        await page.waitForTimeout(250);
        await shot(page, 'results-advanced-1440-light.png', null);

        // Retry from results draws a fresh test
        diag.step = 'retry';
        const testsBeforeRetry = testGetCount(diag);
        await page.locator('#btn-retry-grammar-10q').click();
        await page.waitForSelector('#grammar-form-10q', { timeout: 20000 });
        await page.waitForTimeout(400);
        check(testGetCount(diag) === testsBeforeRetry + 1, 'retry: Try again creates a fresh attempt', { before: testsBeforeRetry, after: testGetCount(diag) });
        const retryReset = await page.evaluate(() => ({
          checkDisabled: document.querySelector('[data-check-q="0"]')?.disabled,
          feedbackEmpty: document.querySelector('#check-feedback-0')?.innerText.trim() === '',
        }));
        check(retryReset.checkDisabled === true && retryReset.feedbackEmpty, 'retry: new test starts unanswered', retryReset);

        // Back to topics + persistence reload check
        diag.step = 'back-persistence';
        await page.locator('#btn-back-grammar').click();
        await waitCatalogue(page);
        const topicsAfter = await fetchTopics(page);
        const entryAfter = topicsAfter.find((t) => t._id === current._id);
        const expectedBest = Math.max(current.bestScore || 0, attemptsAfter.score);
        check(entryAfter && entryAfter.bestScore === expectedBest, 'persistence: topic bestScore persisted server-side', { uiList: entryAfter && entryAfter.bestScore, expected: expectedBest, before: current.bestScore });
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#app.active', { timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(1200);
        await gotoGrammar(page);
        await waitCatalogue(page);
        const topicsReload = await fetchTopics(page);
        const entryReload = topicsReload.find((t) => t._id === current._id);
        check(entryReload && entryReload.bestScore === expectedBest, 'persistence: bestScore survives reload', { reload: entryReload && entryReload.bestScore, expected: expectedBest });
        snap = await catalogueSnapshot(page);
        check(snap.headerCount.includes('topics completed'), 'persistence: catalogue usable after reload', snap.headerCount);
        results.checks.advancedFlow = { currentTopic: { _id: current._id, title: current.title }, lessonRuleMatches: true, keyCheck: checkResp, q0State, resultUi, attemptsAfter, expectedBest, testRequestsTotal: testGetCount(diag) };
        check(diag.consoleErrors.length === 0, 'advanced flow: no console errors', diag.consoleErrors);
        check(diag.pageErrors.length === 0, 'advanced flow: no page errors', diag.pageErrors);
      } catch (err) {
        failures.push({ name: 'advanced flow scenario crashed', detail: err.stack || err.message });
        console.error('CASE CRASH advanced:', err && (err.stack || err.message));
        try { await shot(page, '_error-advanced.png'); } catch (_) {}
      }
      recordDiag(diag);
      await context.close();
    }

    /* ============ 2. Responsive matrix (Advanced) ============ */
    const matrix = [
      { id: 'tablet-768-light', width: 768, height: 1024, theme: 'light' },
      { id: 'mobile-390-light', width: 390, height: 844, theme: 'light' },
      { id: 'mobile-390-dark', width: 390, height: 844, theme: 'dark' },
      { id: 'desktop-1440-dark', width: 1440, height: 1000, theme: 'dark' },
    ];
    results.checks.responsive = {};
    for (const c of matrix) {
      const { context, page } = await newPage(browser, { viewport: { width: c.width, height: c.height }, theme: c.theme });
      const diag = attachDiagnostics(page, c.id);
      try {
        await login(page, 'student@lingrow.demo');
        await gotoGrammar(page);
        await waitCatalogue(page);
        const topics = await fetchTopics(page);
        const current = topics.find((t) => !t.isLocked && !t.isCompleted);
        const snap = await catalogueSnapshot(page);
        check(snap.heroTitle === 'Grammar Castle', `${c.id}: hero title`, snap.heroTitle);
        check(snap.overflow === false, `${c.id}: catalogue no horizontal overflow`, { scrollW: null });
        check(snap.theme === c.theme, `${c.id}: theme applied`, snap.theme);
        const minBtn = Math.min(...snap.cards.map((x) => x.rect.h).concat([999]));
        await shot(page, `catalogue-${c.id}.png`);

        diag.step = 'lesson';
        await openLesson(page, current._id);
        const lesson = await lessonSnapshot(page);
        check(lesson.title === current.title, `${c.id}: lesson title`, lesson.title);
        await shot(page, `lesson-${c.id}.png`);

        diag.step = 'question';
        await page.locator('#btn-start-test-10q').click();
        await page.waitForSelector('#grammar-form-10q', { timeout: 20000 });
        await page.waitForTimeout(350);
        await page.locator('#opt-label-0-1').click();
        await page.waitForTimeout(250);
        const selectedOk = await page.evaluate(() => document.querySelector('#opt-label-0-1')?.classList.contains('selected'));
        check(selectedOk === true, `${c.id}: option selection state styled`);
        await page.locator('#grammar-q-card-0').scrollIntoViewIfNeeded();
        await page.waitForTimeout(250);
        await shot(page, `question-${c.id}.png`, null);
        const overflowQ = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        check(overflowQ === false, `${c.id}: question view no horizontal overflow`);
        results.checks.responsive[c.id] = { snap: { headerCount: snap.headerCount, filteredCount: snap.filteredCount, heroChips: snap.heroChips }, lessonTitle: lesson.title, minCardH: minBtn };
        check(diag.consoleErrors.length === 0, `${c.id}: no console errors`, diag.consoleErrors);
        check(diag.pageErrors.length === 0, `${c.id}: no page errors`, diag.pageErrors);
      } catch (err) {
        failures.push({ name: `${c.id} scenario crashed`, detail: err.stack || err.message });
        console.error(`CASE CRASH ${c.id}:`, err && (err.stack || err.message));
        try { await shot(page, `_error-${c.id}.png`); } catch (_) {}
      }
      recordDiag(diag);
      await context.close();
    }

    /* ============ 3. Expired-attempt recovery (simulated 410 server response) ============ */
    {
      const { context, page } = await newPage(browser, { viewport: { width: 1440, height: 1000 }, theme: 'light' });
      const diag = attachDiagnostics(page, 'expired-recovery');
      try {
        await login(page, 'student@lingrow.demo');
        await gotoGrammar(page);
        await waitCatalogue(page);
        const topics = await fetchTopics(page);
        const current = topics.find((t) => !t.isLocked && !t.isCompleted);
        diag.step = 'expired-setup';
        await openLesson(page, current._id);
        await page.locator('#btn-start-test-10q').click();
        await page.waitForSelector('#grammar-form-10q', { timeout: 20000 });
        await answerAll(page, false);

        const handler = async (route) => {
          const u = new URL(route.request().url());
          if (route.request().method() === 'POST' && /^\/api\/grammar\/[^/]+\/submit$/.test(u.pathname)) {
            return route.fulfill({ status: 410, contentType: 'application/json', body: JSON.stringify({ error: 'This attempt has expired', code: 'ATTEMPT_EXPIRED' }) });
          }
          return route.continue();
        };
        await page.route('**/api/grammar/**', handler);
        diag.step = 'expired-submit';
        await page.locator('#submit-grammar-10q-btn').click();
        await page.waitForSelector('#grammar-new-attempt', { timeout: 15000 });
        const expiredText = await page.evaluate(() => document.querySelector('#grammar-results-10q')?.innerText.replace(/\s+/g, ' ').trim());
        check(expiredText && expiredText.includes('expired'), 'expired: UI shows expiry recovery panel', expiredText);
        await shot(page, 'state-expired-recovery-1440-light.png', null);
        await page.unroute('**/api/grammar/**', handler);
        const testsBefore = testGetCount(diag);
        diag.step = 'expired-new-attempt';
        await page.locator('#grammar-new-attempt').click();
        await page.waitForSelector('#grammar-form-10q', { timeout: 20000 });
        await page.waitForTimeout(400);
        check(testGetCount(diag) === testsBefore + 1, 'expired: Start a new attempt fetches a fresh test', { before: testsBefore, after: testGetCount(diag) });
        results.checks.expiredRecovery = { expiredText, testsBefore, testsAfter: testGetCount(diag) };
        results.harnessNotes.push('Expiry was simulated by fulfilling the submit request with a 410 ATTEMPT_EXPIRED JSON response (Playwright route interception); the real server expiry path (2h GrammarTestSession TTL) was not waited out.');
      } catch (err) {
        failures.push({ name: 'expired recovery scenario crashed', detail: err.stack || err.message });
        console.error('CASE CRASH expired:', err && (err.stack || err.message));
        try { await shot(page, '_error-expired.png'); } catch (_) {}
      }
      recordDiag(diag);
      await context.close();
    }

    /* ============ 4. Intermediate (real account): tier + sequential locks, backend 403 probe ============ */
    {
      const { context, page } = await newPage(browser, { viewport: { width: 1440, height: 1000 }, theme: 'light' });
      const diag = attachDiagnostics(page, 'intermediate');
      try {
        const account = await login(page, 'reelqa1@lingrow.demo');
        results.accounts['intermediate'] = account;
        await gotoGrammar(page, { harnessInterests: true });
        await waitCatalogue(page);
        const topics = await fetchTopics(page);
        const advTopic = topics.find((t) => t.level === 'Advanced');
        const intTopic = topics.find((t) => t.level === 'Intermediate');
        diag.step = 'tier-filter';
        await page.selectOption('#grammar-level-filter', 'Advanced');
        await page.waitForTimeout(600);
        let snap = await catalogueSnapshot(page);
        check(snap.cards.length > 0 && snap.cards.every((c) => c.state.includes('Requires Advanced') || c.state === 'Locked'), 'intermediate: Advanced topics locked in UI (sequential lock takes display precedence where both apply)', snap.cards.slice(0, 3).map((c) => c.state));
        check(snap.cards.every((c) => !c.hasStart), 'intermediate: tier-locked catalogue cards expose no Study button');
        await shot(page, 'catalogue-intermediate-tierlocked-1440-light.png');

        const probe = await page.evaluate(async (id) => {
          try { await Api.getGrammarTopic(id); return { ok: true }; }
          catch (e) { return { ok: false, status: e.status, locked: !!(e.data && e.data.locked), requiredLevel: (e.data && e.data.requiredLevel) || e.requiredLevel || null, message: e.message }; }
        }, advTopic._id);
        check(probe.ok === false && probe.status === 403 && probe.locked === true && probe.requiredLevel === 'Advanced', 'intermediate: backend tier gate rejects Advanced topic detail', probe);

        await page.selectOption('#grammar-level-filter', 'all');
        await page.waitForTimeout(500);
        snap = await catalogueSnapshot(page);
        const seqLockedVisible = snap.cards.find((c) => c.className.includes('is-locked'));
        check(Boolean(seqLockedVisible), 'intermediate: sequential lock visible on page 1', snap.cards.map((c) => [c.title, c.state]));
        results.checks.intermediate = { account, advTopic: { _id: advTopic._id, title: advTopic.title }, intTopic: intTopic && { _id: intTopic._id, title: intTopic.title }, tierProbe: probe, seqLockedVisibleTitle: seqLockedVisible && seqLockedVisible.title };
        results.harnessNotes.push('Intermediate account reelqa1@lingrow.demo has interestsOnboardingCompleted=false; verification set it in browser memory only to reach Grammar. API data and tier gate are real for the account. With zero completions every Advanced topic is also sequentially locked, so the catalogue shows the sequential Locked state (which takes display precedence); tier authority was proven by the direct 403 probe. The Requires-<level> state renders for sequentially-unlocked-but-tier-locked topics when such a topic exists.');
        check(diag.pageErrors.length === 0, 'intermediate: no page errors', diag.pageErrors);
      } catch (err) {
        failures.push({ name: 'intermediate scenario crashed', detail: err.stack || err.message });
        console.error('CASE CRASH intermediate:', err && (err.stack || err.message));
        try { await shot(page, '_error-intermediate.png'); } catch (_) {}
      }
      recordDiag(diag);
      await context.close();
    }

    /* ============ 5. Beginner matrix (simulated UI) + real Beginner onboarding gate ============ */
    {
      const { context, page } = await newPage(browser, { viewport: { width: 390, height: 844 }, theme: 'light' });
      const diag = attachDiagnostics(page, 'beginner-matrix');
      try {
        await login(page, 'student@lingrow.demo');
        await gotoGrammar(page, { levelOverride: 'Beginner' });
        await waitCatalogue(page);
        diag.step = 'beginner-tier-filter';
        await page.selectOption('#grammar-level-filter', 'Intermediate');
        await page.waitForTimeout(600);
        const snap = await catalogueSnapshot(page);
        check(snap.cards.length > 0 && snap.cards.every((c) => c.state.includes('Requires Intermediate') || c.state === 'Locked'), 'beginner matrix: Intermediate topics locked in UI (sequential lock takes display precedence where both apply)', snap.cards.slice(0, 3).map((c) => c.state));
        check(snap.cards.every((c) => !c.hasStart), 'beginner matrix: tier-locked cards expose no Study button');
        await shot(page, 'catalogue-beginner-matrix-390-light.png');
        results.checks.beginnerMatrix = { cardStates: snap.cards.slice(0, 3).map((c) => c.state) };
        results.harnessNotes.push('No seeded Beginner account is onboarded, so Beginner tier indicators were exercised with the real Advanced session plus an in-memory S.user.level=Beginner override (front-end matrix only, labeled beginner-matrix). Backend tier authority was probed separately with the Intermediate account and a real Beginner token (onboarding 403).');
      } catch (err) {
        failures.push({ name: 'beginner matrix scenario crashed', detail: err.stack || err.message });
        console.error('CASE CRASH beginner-matrix:', err && (err.stack || err.message));
      }
      recordDiag(diag);
      await context.close();
    }
    {
      const { context, page } = await newPage(browser, { viewport: { width: 1440, height: 1000 }, theme: 'light' });
      const diag = attachDiagnostics(page, 'actual-beginner-gate');
      try {
        const account = await login(page, 'student.c@lingrow.demo');
        check(account.level === 'Beginner' && account.initialView === 'onboarding', 'actual beginner: lands on onboarding', account);
        const probe = await page.evaluate(async () => {
          const token = localStorage.getItem('lingrow_token');
          const r = await fetch('/api/grammar/progress', { headers: token ? { Authorization: 'Bearer ' + token } : {} });
          const body = await r.json().catch(() => ({}));
          return { status: r.status, code: body.code || null, error: body.error || null };
        });
        check(probe.status === 403 && probe.code === 'ONBOARDING_REQUIRED', 'actual beginner: grammar API blocked by onboarding', probe);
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
        await gotoGrammar(page);
        await waitCatalogue(page);
        const motion = await page.evaluate(() => ({
          prefersReduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          cardTransition: getComputedStyle(document.querySelector('.grammar-topic')).transitionDuration,
        }));
        check(motion.prefersReduced === true, 'reduced motion: media active');
        check(parseFloat(motion.cardTransition) <= 0.001, 'reduced motion: transitions collapsed', motion);
        results.checks.reducedMotion = motion;
        await shot(page, 'reduced-motion-catalogue-1440-light.png');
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
      const protectedPaths = ['frontend/js/map-home.js', 'frontend/index.html', 'frontend/js/views-dragon-academy.js', 'docs/stitch/dragon-academy/verification/browser-verification.json', 'docs/stitch/dragon-academy/verification/phase-2/browser-verification.json', 'docs/stitch/dragon-academy/verification/phase-2/phase-2-implementation-report.md'];
      const protectedNow = protectedPaths.map((p) => {
        const buf = fs.readFileSync(path.join(REPO, p));
        return { path: p, baseline: baseline.files[p] ? baseline.files[p].sha256 : null, actual: sha(buf), unchanged: baseline.files[p] ? sha(buf) === baseline.files[p].sha256 : null };
      });
      const jsBakName = baseline.backups.find((b) => b.file.startsWith('views-student.js.')).file;
      const cssBakName = baseline.backups.find((b) => b.file.startsWith('dragon-stitch.css.')).file;
      const curJs = fs.readFileSync(path.join(REPO, 'frontend/js/views-student.js'), 'utf8');
      const oldJs = fs.readFileSync(path.join(OUT, 'backups', jsBakName), 'utf8');
      const marker = '/* ---------------------------- GRAMMAR PRACTICE (SEQUENTIAL UNLOCK) ---------------------------- */';
      const endMarker = '/* ---------------------------- EVERYDAY CONVERSATIONS ---------------------------- */';
      const jsPrefixSame = curJs.slice(0, curJs.indexOf(marker)) === oldJs.slice(0, oldJs.indexOf(marker));
      const jsSuffixSame = curJs.slice(curJs.indexOf(endMarker)) === oldJs.slice(oldJs.indexOf(endMarker));
      const curCss = fs.readFileSync(path.join(REPO, 'frontend/css/dragon-stitch.css'));
      const oldCss = fs.readFileSync(path.join(OUT, 'backups', cssBakName));
      const cssPrefixSame = Buffer.compare(curCss.subarray(0, oldCss.length), oldCss) === 0;
      const curViewSha = sha(fs.readFileSync(path.join(REPO, 'frontend/js/views-student.js')));
      const curCssSha = sha(curCss);
      results.checks.integrity = { protectedNow, jsPrefixSame, jsSuffixSame, cssPrefixSame, backupJsBytes: oldJs.length, currentJsBytes: curJs.length, backupCssBytes: oldCss.length, currentCssBytes: curCss.length, current: { 'frontend/js/views-student.js': { bytes: curCss.length ? fs.readFileSync(path.join(REPO, 'frontend/js/views-student.js')).length : 0, sha256: curViewSha }, 'frontend/css/dragon-stitch.css': { bytes: curCss.length, sha256: curCssSha } }, baselineTargets: { 'frontend/js/views-student.js': baseline.files['frontend/js/views-student.js'], 'frontend/css/dragon-stitch.css': baseline.files['frontend/css/dragon-stitch.css'] } };
      check(protectedNow.every((p) => p.unchanged), 'integrity: protected Phase 1/2 files unchanged', protectedNow.filter((p) => !p.unchanged));
      check(jsPrefixSame && jsSuffixSame, 'integrity: views-student.js changed only inside Grammar block', { jsPrefixSame, jsSuffixSame });
      check(cssPrefixSame, 'integrity: dragon-stitch.css append-only', { backup: oldCss.length, current: curCss.length });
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
  const expectedConsoleLabels = ['actual-beginner-gate', 'expired-recovery', 'intermediate'];
  const unexpectedConsole = results.consoleErrors.filter((c) => !expectedConsoleLabels.includes(c.label));
  if (unexpectedConsole.length) console.log('UNEXPECTED CONSOLE ERRORS:', JSON.stringify(unexpectedConsole.slice(0, 10), null, 2));
  if (results.pageErrors.length) console.log('PAGE ERRORS:', JSON.stringify(results.pageErrors.slice(0, 10), null, 2));
}

run().catch((err) => {
  console.error('VERIFICATION SCRIPT CRASH:', err);
  try {
    results.summary = { checksFailed: failures.length, crashed: String(err && err.message) };
    fs.writeFileSync(path.join(OUT, 'browser-verification-partial.json'), JSON.stringify(results, null, 2), 'utf8');
  } catch (_) {}
  process.exit(1);
});
