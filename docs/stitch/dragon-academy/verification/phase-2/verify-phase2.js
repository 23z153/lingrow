/* Phase 2 browser verification for the Dragon Academy map (kingdoms view).
   Run from anywhere: node docs/stitch/dragon-academy/verification/phase-2/verify-phase2.js
   Requires the local backend/frontend on http://127.0.0.1:5000 and backend/node_modules/playwright-core. */
'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require(path.resolve(__dirname, '../../../../../backend/node_modules/playwright-core'));

const OUT = __dirname;
const REPO = path.resolve(__dirname, '../../../../..');
const BASE = 'http://127.0.0.1:5000';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const REGIONS = [
  { key: 'build', name: 'Build', modules: ['grammar', 'vocabulary', 'idioms', 'weakwords', 'lessons'] },
  { key: 'listen', name: 'Listen and read', modules: ['listening', 'reading', 'discover', 'story'] },
  { key: 'speak', name: 'Speak', modules: ['read-aloud', 'situational', 'simulator', 'world-stage'] },
  { key: 'together', name: 'Together', modules: ['peer-gd', 'peer-1on1', 'debate'] },
  { key: 'prove', name: 'Prove', modules: ['exams', 'adventures'] },
];
const ALL_MODULES = REGIONS.flatMap((r) => r.modules);
const REGION_OF = {};
REGIONS.forEach((r) => r.modules.forEach((id) => { REGION_OF[id] = r.key; }));
const MIN_LEVEL = {
  grammar: 'Beginner', vocabulary: 'Beginner', idioms: 'Intermediate', weakwords: 'Beginner', lessons: 'Beginner',
  listening: 'Beginner', reading: 'Beginner', discover: 'Beginner', story: 'Beginner',
  'read-aloud': 'Intermediate', situational: 'Beginner', simulator: 'Intermediate', 'world-stage': 'Advanced',
  'peer-gd': 'Intermediate', 'peer-1on1': 'Intermediate', debate: 'Advanced',
  exams: 'Beginner', adventures: 'Beginner',
};
const MODULE_META = {
  grammar: { route: 'grammar', tab: null, plain: 'Grammar' },
  vocabulary: { route: 'vocabulary', tab: null, plain: 'Vocabulary' },
  idioms: { route: 'idioms', tab: null, plain: 'Idioms & phrasal verbs' },
  weakwords: { route: 'weakwords', tab: null, plain: 'Weak words' },
  lessons: { route: 'lessons', tab: null, plain: 'Lessons' },
  listening: { route: 'listening', tab: null, plain: 'Listening' },
  reading: { route: 'reading', tab: null, plain: 'Reading' },
  discover: { route: 'discover', tab: null, plain: 'Discover' },
  story: { route: 'story', tab: null, plain: 'Stories' },
  'read-aloud': { route: 'read-aloud', tab: null, plain: 'Read aloud' },
  situational: { route: 'situational', tab: null, plain: 'Everyday conversations' },
  simulator: { route: 'simulator', tab: null, plain: 'Communication simulator' },
  'world-stage': { route: 'world-stage', tab: null, plain: 'Public speaking' },
  'peer-gd': { route: 'peer', tab: 'gd', plain: 'Group discussion' },
  'peer-1on1': { route: 'peer', tab: '1-on-1', plain: 'Peer practice' },
  debate: { route: 'debate', tab: null, plain: 'Debate' },
  exams: { route: 'exams', tab: null, plain: 'Exam Hall' },
  adventures: { route: 'adventures', tab: null, plain: 'Adventure quests' },
};
const RANKS = { Beginner: 1, Intermediate: 2, Advanced: 3 };
function lockedFor(level) {
  return ALL_MODULES.filter((id) => RANKS[level] < RANKS[MIN_LEVEL[id]]);
}
function openFor(level) {
  return ALL_MODULES.filter((id) => RANKS[level] >= RANKS[MIN_LEVEL[id]]);
}

const MAP_API = [
  '/api/dashboard/overview',
  '/api/grammar/progress',
  '/api/vocabulary',
  '/api/weakwords/daily',
  '/api/lessons',
  '/api/reading/progress',
  '/api/story/attempts/me',
  '/api/situational/attempts/me',
  '/api/exams/my',
  '/api/challenges',
  '/api/idioms/stats',
  '/api/simulation/stats',
  '/api/world-stage/stats',
  '/api/peer/sessions/me',
  '/api/debate/attempts/me',
];
const MAP_SOURCE = {
  overview: '/api/dashboard/overview',
  grammar: '/api/grammar/progress',
  vocab: '/api/vocabulary',
  weak: '/api/weakwords/daily',
  lessons: '/api/lessons',
  reading: '/api/reading/progress',
  story: '/api/story/attempts/me',
  situational: '/api/situational/attempts/me',
  exams: '/api/exams/my',
  challenges: '/api/challenges',
  idioms: '/api/idioms/stats',
  simulation: '/api/simulation/stats',
  worldStage: '/api/world-stage/stats',
  peer: '/api/peer/sessions/me',
  debate: '/api/debate/attempts/me',
};
const SOURCE_FOR_MODULE = {
  grammar: 'grammar', vocabulary: 'vocab', idioms: 'idioms', weakwords: 'weak', lessons: 'lessons',
  listening: 'overview', reading: 'reading', story: 'story', 'read-aloud': 'overview',
  situational: 'situational', simulator: 'simulation', 'world-stage': 'worldStage',
  'peer-gd': 'peer', 'peer-1on1': 'peer', debate: 'debate', exams: 'exams', adventures: 'challenges',
};

const results = {
  phase: 'phase-2',
  generatedAt: new Date().toISOString(),
  repo: REPO,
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
function safeName(s) { return String(s).replace(/[^a-z0-9_-]+/gi, '-').toLowerCase(); }

function attachDiagnostics(page, label) {
  const diag = { label, step: '', consoleErrors: [], pageErrors: [], failedRequests: [], requests: [], nonGet: [], pendingApi: new Set() };
  const doneReq = (req) => { diag.pendingApi.delete(req); };
  page.on('console', (m) => {
    if (m.type() === 'error') diag.consoleErrors.push({ label, step: diag.step || null, text: m.text(), location: m.location() });
  });
  page.on('pageerror', (e) => diag.pageErrors.push({ label, step: diag.step || null, message: e.message }));
  page.on('requestfailed', (req) => {
    doneReq(req);
    diag.failedRequests.push({ label, step: diag.step || null, url: req.url(), error: req.failure() ? req.failure().errorText : 'failed' });
  });
  page.on('response', (res) => doneReq(res.request()));
  page.on('request', (req) => {
    let u;
    try { u = new URL(req.url()); } catch (_) { return; }
    if (u.origin !== BASE) return;
    const item = { label, method: req.method(), pathname: u.pathname, url: u.pathname + u.search };
    diag.requests.push(item);
    if (req.method() !== 'GET') diag.nonGet.push(item);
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
    } else {
      stableSince = null;
    }
    await sleep(100);
  }
  return diag.pendingApi.size === 0;
}

async function newPage(browser, { viewport, theme = 'light', reducedMotion = 'no-preference' }) {
  const context = await browser.newContext({
    viewport,
    colorScheme: theme,
    reducedMotion,
  });
  await context.addInitScript((t) => {
    try { localStorage.setItem('lingrow_theme', t); } catch (_) {}
  }, theme);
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
  return await page.evaluate(() => ({
    name: S.user.name,
    email: S.user.email,
    level: S.user.level,
    role: S.user.role,
    xp: S.user.xp,
    onboardingCompleted: S.user.onboardingCompleted,
    interestsOnboardingCompleted: S.user.interestsOnboardingCompleted,
    initialView: S.view,
  }));
}

async function mapReady(page) {
  await page.waitForSelector('.da-map', { timeout: 20000 });
  await page.waitForFunction(() => {
    const map = document.querySelector('.da-map');
    if (!map) return false;
    if (document.querySelector('.da-map__canvas--loading')) return false;
    if (document.querySelector('.da-map__state--error')) return true;
    return document.querySelectorAll('[data-map-region].da-map__realm').length > 0;
  }, null, { timeout: 25000 });
  await page.waitForFunction(() => {
    const imgs = [...document.querySelectorAll('.da-map__img')];
    return imgs.length > 0 && imgs.every((im) => im.complete);
  }, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(250);
  await scrollView(page, 'top');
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

async function homeReady(page) {
  await page.waitForSelector('.da-home', { timeout: 20000 });
  await page.waitForFunction(() => document.querySelectorAll('.da-path-node').length === 5, null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(700);
  await scrollView(page, 'top');
}

async function homeSnapshot(page) {
  return page.evaluate(() => {
    const el = (s) => document.querySelector(s);
    const txt = (s) => ((el(s) && el(s).innerText) || '').replace(/\s+/g, ' ').trim();
    return {
      view: S.view,
      daHomePresent: Boolean(el('.da-home')),
      title: txt('.da-greeting__title'),
      pathNodes: document.querySelectorAll('.da-path-node').length,
      openMapButtons: [...document.querySelectorAll('[data-map-kingdoms]')].map((b) => b.innerText.replace(/\s+/g, ' ').trim()),
      hasHorizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
}

async function prepareMap(page, { levelOverride = null, harnessInterests = false, clearCache = false, markDiag = null } = {}) {
  if (clearCache) {
    await page.evaluate(() => { if (typeof Api !== 'undefined' && Api.invalidateCache) Api.invalidateCache(); });
  }
  const startIndex = markDiag ? markDiag.requests.length : 0;
  await page.evaluate(({ lv, hi }) => {
    if (S.user && S.user.role === 'student') {
      if (hi && !S.user.interestsOnboardingCompleted) S.user.interestsOnboardingCompleted = true;
    }
    if (lv) S.user.level = lv;
    return setView('kingdoms');
  }, { lv: levelOverride, hi: harnessInterests });
  await mapReady(page);
  const reqs = markDiag ? markDiag.requests.slice(startIndex) : [];
  return reqs;
}

async function selectRegion(page, key, width) {
  const sel = width > 1024
    ? `.da-map__realm[data-map-region="${key}"]`
    : `.da-map__vitem[data-map-region="${key}"]`;
  const region = REGIONS.find((r) => r.key === key);
  await page.locator(sel).click();
  await page.waitForFunction((name) => {
    const t = document.querySelector('.da-map__detail-title');
    return t && t.innerText.trim() === name;
  }, region.name, { timeout: 5000 });
  await page.waitForTimeout(150);
}

async function mapSnapshot(page) {
  return page.evaluate(() => {
    const el = (s, root = document) => root.querySelector(s);
    const all = (s, root = document) => [...root.querySelectorAll(s)];
    const txt = (e) => ((e && e.innerText) || '').replace(/\s+/g, ' ').trim();
    const visible = (e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const map = el('.da-map');
    const boardCards = all('.da-map__realm[data-map-region]').map((e) => ({
      key: e.getAttribute('data-map-region'),
      name: txt(el('.da-map__realm-name', e)),
      label: txt(el('.da-map__badge', e)),
      selected: e.getAttribute('aria-pressed'),
      access: txt(el('.da-map__realm-access', e)),
      progress: txt(el('.da-map__realm-progress', e)),
      ariaLabel: e.getAttribute('aria-label'),
      className: e.className,
      visible: visible(e),
      rect: (() => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })(),
    }));
    const mobileItems = all('.da-map__vitem[data-map-region]').map((e) => ({
      key: e.getAttribute('data-map-region'),
      name: txt(el('.da-map__vname', e)),
      label: txt(el('.da-map__badge', e)),
      selected: e.getAttribute('aria-pressed'),
      meta: txt(el('.da-map__vmeta', e)),
      ariaLabel: e.getAttribute('aria-label'),
      className: e.className,
      visible: visible(e),
    }));
    const fitems = all('[data-map-filter]').map((e) => ({
      key: e.getAttribute('data-map-filter'),
      label: txt(e),
      pressed: e.getAttribute('aria-pressed'),
      countText: txt(el('[data-map-filter-count]', e)),
      rect: (() => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })(),
      visible: visible(e),
    }));
    const rows = all('.da-map__module[data-map-module]').map((e) => ({
      id: e.getAttribute('data-map-module'),
      locked: e.classList.contains('is-locked'),
      status: (el('.da-map__module-state', e) && el('.da-map__module-state', e).innerText || '').trim(),
      statusClass: el('.da-map__module-state', e) ? el('.da-map__module-state', e).className : '',
      summary: txt(el('.da-map__module-stat', e)),
      detail: txt(el('.da-map__module-detail', e)),
      unlock: txt(el('.da-map__module-unlock', e)),
      name: txt(el('.da-map__module-name', e)),
      sub: txt(el('.da-map__module-sub', e)),
      ariaLabel: e.getAttribute('aria-label'),
      rect: (() => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })(),
    }));
    const pbar = all('.da-map__progress-card [role="progressbar"]').map((e) => ({
      label: e.getAttribute('aria-label'),
      now: e.getAttribute('aria-valuenow'),
      min: e.getAttribute('aria-valuemin'),
      max: e.getAttribute('aria-valuemax'),
      barWidth: e.querySelector('span') ? e.querySelector('span').style.width : '',
    }));
    const overflowEls = [];
    all('.da-map *').forEach((e) => {
      if (!visible(e)) return;
      const r = e.getBoundingClientRect();
      if (r.right > window.innerWidth + 1 || r.left < -1) {
        overflowEls.push({
          cls: typeof e.className === 'string' ? e.className : e.tagName,
          left: Math.round(r.left),
          right: Math.round(r.right),
          w: Math.round(r.width),
        });
      }
    });
    const allButtons = all('.da-map button').filter(visible);
    const nestedInteractive = all('.da-map button button, .da-map button a, .da-map a button, .da-map [role="button"] button').length;
    const emptyAccessible = all('.da-map button').filter((b) => visible(b) && !(b.getAttribute('aria-label') || '').trim() && !(b.innerText || '').trim()).length;
    const doc = document.documentElement;
    const inspector = el('.da-map__inspector');
    const detail = el('.da-map__detail');
    const routeDash = el('.da-map__route-dash');
    const routeImage = el('.da-map__img');
    const card = el('.da-map__realm');
    return {
      view: typeof S !== 'undefined' ? S.view : null,
      theme: doc.getAttribute('data-theme'),
      surfaceToken: map ? getComputedStyle(map).getPropertyValue('--da-surface').trim() : null,
      mapFont: map ? getComputedStyle(map).fontFamily : null,
      header: {
        title: txt(el('.da-map__title')),
        sub: txt(el('.da-map__sub')),
        chips: all('.da-map__chip').map(txt),
        backLabel: txt(el('.da-map__back')),
      },
      toolbar: {
        filters: fitems,
        hint: txt(el('.da-map__hint')),
      },
      boardCards,
      mobileItems,
      inspector: {
        title: txt(el('.da-map__detail-title')),
        fantasy: txt(el('.da-map__detail-fantasy')),
        badge: txt(el('.da-map__detail-badge')),
        progressCardText: txt(el('.da-map__progress-card')),
        activityNote: txt(el('.da-map__activity-note')),
        progressbars: pbar,
        modulesHeader: txt(el('.da-map__modules-head')),
        asideLabel: inspector ? inspector.getAttribute('aria-label') : null,
        innerText: txt(detail),
      },
      rows,
      alerts: all('.da-map__alert').map(txt),
      fatalText: txt(el('.da-map__state--error')),
      emptyBoardText: txt(el('.da-map__state--empty')),
      emptyInspectorText: txt(el('.da-map__state--panel')),
      emptyListText: txt(el('.da-map__vlist-empty')),
      loading: Boolean(el('.da-map__canvas--loading')),
      skeletons: all('.da-map .da-skeleton').length,
      liveRegion: (() => { const l = el('#da-map-live'); return l ? { role: l.getAttribute('role'), live: l.getAttribute('aria-live'), text: l.textContent } : null; })(),
      headings: all('.da-map h1, .da-map h2, .da-map h3').map((h) => ({ tag: h.tagName, text: txt(h), id: h.id || null })),
      selectedBoard: boardCards.filter((c) => c.selected === 'true').length,
      selectedMobile: mobileItems.filter((c) => c.selected === 'true').length,
      metrics: {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        docScrollW: doc.scrollWidth,
        docClientW: doc.clientWidth,
        hasHorizontalOverflow: doc.scrollWidth > window.innerWidth,
        overflowEls,
        viewScroll: (() => { const v = el('#view'); return v ? { top: Math.round(v.scrollTop), scrollH: v.scrollHeight, clientH: v.clientHeight } : null; })(),
        boardDisplay: el('.da-map__board') ? getComputedStyle(el('.da-map__board')).display : null,
        inspectorDisplay: inspector ? getComputedStyle(inspector).display : null,
        mobileListDisplay: el('.da-map__mobile-list') ? getComputedStyle(el('.da-map__mobile-list')).display : null,
        modulesDisplay: el('.da-map__modules') ? getComputedStyle(el('.da-map__modules')).display : null,
        modulesColumns: el('.da-map__modules') ? getComputedStyle(el('.da-map__modules')).gridTemplateColumns : null,
        imgCount: all('.da-map__img').length,
        imgBroken: all('.da-map__img.is-broken').length,
      },
      route: {
        animationName: routeDash ? getComputedStyle(routeDash).animationName : null,
        animationDuration: routeDash ? getComputedStyle(routeDash).animationDuration : null,
      },
      motion: {
        prefersReduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        imgTransitionDuration: routeImage ? getComputedStyle(routeImage).transitionDuration : null,
        cardTransitionDuration: card ? getComputedStyle(card).transitionDuration : null,
        cardHoverTransform: card ? getComputedStyle(card).transform : null,
      },
      buttons: {
        totalVisible: allButtons.length,
        minWidth: allButtons.length ? Math.min(...allButtons.map((b) => Math.round(b.getBoundingClientRect().width))) : 0,
        minHeight: allButtons.length ? Math.min(...allButtons.map((b) => Math.round(b.getBoundingClientRect().height))) : 0,
        below44: allButtons.map((b) => ({
          cls: typeof b.className === 'string' ? b.className : b.tagName,
          text: txt(b).slice(0, 40),
          w: Math.round(b.getBoundingClientRect().width),
          h: Math.round(b.getBoundingClientRect().height),
          ident: b.getAttribute('data-map-region') || b.getAttribute('data-map-module') || b.getAttribute('data-map-filter') || b.getAttribute('data-map-back-home') || '',
        })).filter((b) => b.w < 44 || b.h < 44),
      },
      a11y: {
        nestedInteractive,
        emptyAccessible,
        progressbarCount: pbar.length,
        progressbarValuesValid: pbar.every((p) => Number(p.now) >= 0 && Number(p.now) <= 100),
        asideLabel: inspector ? inspector.getAttribute('aria-label') : null,
      },
    };
  });
}

function checkMapSnapshot(snap, label, { level, width, theme, expectOverflowFree = true } = {}) {
  const open = openFor(level);
  const locked = lockedFor(level);
  check(snap.view === 'kingdoms', `${label}: view is kingdoms`, snap.view);
  check(snap.header.title === 'Academy World', `${label}: heading`, snap.header.title);
  check(snap.header.chips.some((c) => c.includes(`${open.length} of 18 modules open`)), `${label}: header open count ${open.length}/18`, snap.header.chips);
  check(snap.boardCards.length === 5, `${label}: 5 board regions`, snap.boardCards.length);
  check(snap.mobileItems.length === 5, `${label}: 5 mobile regions`, snap.mobileItems.length);
  check(snap.boardCards.filter((c) => c.selected === 'true').length === 1, `${label}: one selected board region`, snap.boardCards.map((c) => [c.key, c.selected]));
  check(snap.mobileItems.filter((c) => c.selected === 'true').length === 1, `${label}: one selected mobile region`, snap.mobileItems.map((c) => [c.key, c.selected]));
  check(snap.alerts.length === 0, `${label}: no partial error alerts`, snap.alerts);
  check(!snap.fatalText, `${label}: no fatal error`, snap.fatalText);
  check(snap.loading === false, `${label}: not loading`);
  check(snap.skeletons === 0, `${label}: no skeletons after load`, snap.skeletons);
  check(snap.metrics.hasHorizontalOverflow === false, `${label}: no horizontal document overflow`, {
    docScrollW: snap.metrics.docScrollW, innerWidth: snap.metrics.innerWidth,
  });
  if (expectOverflowFree) {
    check(snap.metrics.overflowEls.length === 0, `${label}: no .da-map element outside viewport`, snap.metrics.overflowEls.slice(0, 5));
  }
  const activeCount = snap.boardCards.filter((c) => c.className.includes('is-progress')).length;
  const completedCount = snap.boardCards.filter((c) => c.className.includes('is-completed')).length;
  const fAll = snap.toolbar.filters.find((f) => f.key === 'all');
  const fActive = snap.toolbar.filters.find((f) => f.key === 'active');
  const fCompleted = snap.toolbar.filters.find((f) => f.key === 'completed');
  check(fAll && fAll.countText === '(5)', `${label}: All filter count`, fAll && fAll.countText);
  check(fActive && fActive.countText === `(${activeCount})`, `${label}: In Progress filter count matches cards`, { countText: fActive && fActive.countText, activeCount });
  check(fCompleted && fCompleted.countText === `(${completedCount})`, `${label}: Completed filter count matches cards`, { countText: fCompleted && fCompleted.countText, completedCount });
  check(snap.selectedBoard === 1 && snap.selectedMobile === 1, `${label}: single selected region`, { board: snap.selectedBoard, mobile: snap.selectedMobile });
  check(snap.metrics.imgCount >= 5 && snap.metrics.imgBroken === 0, `${label}: local artwork loaded`, {
    imgCount: snap.metrics.imgCount, imgBroken: snap.metrics.imgBroken,
  });
  check(snap.a11y.nestedInteractive === 0, `${label}: no nested interactive elements`, snap.a11y.nestedInteractive);
  check(snap.a11y.emptyAccessible === 0, `${label}: no unnamed buttons`, snap.a11y.emptyAccessible);
  check(snap.a11y.progressbarValuesValid, `${label}: progressbar aria values valid`, snap.inspector.progressbars);
  check(snap.inspector.asideLabel === 'Selected realm details', `${label}: inspector aria-label`, snap.inspector.asideLabel);
  check(snap.liveRegion && snap.liveRegion.role === 'status' && snap.liveRegion.live === 'polite', `${label}: polite live region`, snap.liveRegion);
  if (width >= 1025) {
    check(snap.metrics.boardDisplay !== 'none', `${label}: desktop board visible`, snap.metrics.boardDisplay);
    check(snap.metrics.mobileListDisplay === 'none', `${label}: desktop mobile list hidden`, snap.metrics.mobileListDisplay);
  } else {
    check(snap.metrics.boardDisplay === 'none', `${label}: <=1024 board hidden`, snap.metrics.boardDisplay);
    check(snap.metrics.inspectorDisplay !== 'none', `${label}: <=1024 inspector spotlight visible`, snap.metrics.inspectorDisplay);
    check(snap.metrics.mobileListDisplay === 'block', `${label}: <=1024 vertical list visible`, snap.metrics.mobileListDisplay);
  }
  check(snap.theme === theme, `${label}: theme applied`, snap.theme);
  for (const r of REGIONS) {
    const card = snap.boardCards.find((c) => c.key === r.key);
    const expectedLocked = r.modules.every((id) => locked.includes(id));
    const expectedOpen = r.modules.filter((id) => !locked.includes(id)).length;
    check(Boolean(card), `${label}: region ${r.key} present`);
    if (!card) continue;
    check(card.name === r.name, `${label}: region ${r.key} name`, card.name);
    check(card.className.includes('is-locked') === expectedLocked, `${label}: region ${r.key} locked class`, {
      className: card.className, expectedLocked,
    });
    if (expectedOpen === 0) {
      check(card.access.startsWith('Locked'), `${label}: region ${r.key} locked access text`, card.access);
    } else {
      check(card.access === `${expectedOpen} of ${r.modules.length} modules open`, `${label}: region ${r.key} open access text`, card.access);
    }
  }
  const fmap = Object.fromEntries(snap.toolbar.filters.map((f) => [f.key, f]));
  check(fmap.all && fmap.all.pressed === 'true', `${label}: All pressed by default`, fmap.all && fmap.all.pressed);
  check(fmap.active && fmap.active.pressed === 'false' && fmap.completed && fmap.completed.pressed === 'false', `${label}: other filters unpressed`);
}

function checkRegionRows(snap, label, region, level) {
  const locked = lockedFor(level);
  const expectedIds = region.modules;
  const actualIds = snap.rows.map((r) => r.id);
  check(snap.inspector.title === region.name, `${label}: inspector title ${region.name}`, snap.inspector.title);
  check(JSON.stringify(actualIds) === JSON.stringify(expectedIds), `${label}: ${region.key} module ids`, actualIds);
  check(snap.inspector.progressbars.length >= 1, `${label}: ${region.key} has access progressbar`);
  for (const row of snap.rows) {
    const meta = MODULE_META[row.id];
    const shouldLock = locked.includes(row.id);
    check(row.locked === shouldLock, `${label}: ${row.id} locked=${shouldLock}`, { locked: row.locked });
    check(row.name === meta.plain, `${label}: ${row.id} plain name`, row.name);
    if (shouldLock) {
      check(row.status === 'Locked', `${label}: ${row.id} status Locked`, row.status);
      check(row.unlock.includes(`Reach ${MIN_LEVEL[row.id]}`), `${label}: ${row.id} unlock text`, row.unlock);
      check(row.ariaLabel.includes('(locked)') && row.ariaLabel.includes(`Reach ${MIN_LEVEL[row.id]}`), `${label}: ${row.id} locked aria label`, row.ariaLabel);
    } else if (row.id === 'discover') {
      check(row.status === 'Progress unavailable', `${label}: discover honest unavailable status`, row.status);
      check(row.summary === 'Progress is tracked inside Discover.', `${label}: discover summary`, row.summary);
    } else {
      check(row.status !== 'Locked', `${label}: ${row.id} not locked`, row.status);
    }
    if (row.status === 'Locked') check(shouldLock, `${label}: ${row.id} no unexpected Locked`);
    if (row.status === 'Completed') check(row.summary.length > 0, `${label}: ${row.id} completed has real summary`);
  }
  check(snap.inspector.modulesHeader.includes(`${region.modules.filter((id) => !locked.includes(id)).length} open`), `${label}: ${region.key} module header open count`, snap.inspector.modulesHeader);
}

async function fetchMapApi(page) {
  return page.evaluate(async () => {
    const call = async (fn) => {
      try { return await fn(); } catch (e) { return { __error: e.message || String(e) }; }
    };
    const [overview, grammar, vocab, weak, lessons, reading, story, situational, exams, challenges, idioms, simulation, worldStage, peer, debate] = await Promise.all([
      call(() => Api.dashboardOverview()),
      call(() => Api.grammarProgress()),
      call(() => Api.vocab()),
      call(() => Api.getWeakWordsDaily()),
      call(() => Api.lessons()),
      call(() => Api.readingProgress()),
      call(() => Api.myStoryAttempts()),
      call(() => Api.mySituationalAttempts()),
      call(() => Api.myExams()),
      call(() => Api.getChallenges()),
      call(() => Api.getIdiomsStats()),
      call(() => Api.simulationStats()),
      call(() => Api.worldStageStats()),
      call(() => Api.myPeerSessions()),
      call(() => Api.myDebateAttempts()),
    ]);
    const num = (v) => (v === null || v === undefined || v === '' ? null : (Number.isFinite(Number(v)) ? Number(v) : null));
    const levels = challenges && challenges.levels ? challenges.levels : {};
    let advTotal = 0, advDone = 0;
    ['Beginner', 'Intermediate', 'Advanced'].forEach((k) => {
      if (levels[k]) { advTotal += num(levels[k].total) || 0; advDone += num(levels[k].completed) || 0; }
    });
    const states = idioms && idioms.states ? idioms.states : null;
    const inReview = states ? ['learning', 'familiar', 'strong'].reduce((s, k) => s + (num(states[k]) || 0), 0) : 0;
    const examsArr = exams && Array.isArray(exams.exams) ? exams.exams : null;
    const submitted = examsArr ? examsArr.filter((e) => e && e.attempt && e.attempt.status === 'submitted').length : null;
    const inProgressExams = examsArr ? examsArr.filter((e) => e && e.attempt && e.attempt.status === 'in_progress').length : null;
    const vocabArr = Array.isArray(vocab) ? vocab : null;
    const vocabMastered = vocabArr ? vocabArr.filter((w) => w && w.mastered === true).length : null;
    const lessonsArr = Array.isArray(lessons) ? lessons : null;
    const oa = overview && overview.overallActivity ? overview.overallActivity : {};
    return {
      raw: { overview: oa, grammar: grammar && { completedCount: grammar.completedCount, totalTopics: grammar.totalTopics }, vocabLen: vocabArr && vocabArr.length, vocabMastered, weak: weak && { today: weak.wordsLearntToday, goal: weak.dailyGoal, lifetime: weak.totalWordsLearnt }, lessons: lessonsArr && { total: lessonsArr.length, completed: lessonsArr.filter((l) => l && l.completed === true).length, locked: lessonsArr.filter((l) => l && l.isLocked === true).length }, reading: reading && { totalCompleted: reading.totalCompleted, avgScore: reading.avgScore, avgWpm: reading.avgWpm }, storyLen: Array.isArray(story) ? story.length : story, situationalLen: Array.isArray(situational) ? situational.length : situational, exams: examsArr && { total: examsArr.length, submitted, inProgress: inProgressExams }, challenges: { total: advTotal, completed: advDone }, idioms: idioms && { total: idioms.total, mastered: idioms.mastered, inReview, states }, simulation: simulation && { totalSessions: simulation.totalSessions, avgScore: simulation.avgScore }, worldStage: worldStage && { totalSessions: worldStage.totalSessions, avgScore: worldStage.avgScore }, peerLen: Array.isArray(peer) ? peer.length : peer, debateLen: Array.isArray(debate) ? debate.length : debate },
      expected: {
        grammar: grammar && grammar.totalTopics > 0 ? `${grammar.completedCount} of ${grammar.totalTopics} topics completed` : 'No grammar topics available',
        vocabulary: vocabArr && vocabArr.length > 0 ? `${vocabMastered} of ${vocabArr.length} words mastered` : 'No vocabulary words available',
        idioms: idioms && idioms.total > 0 ? `${idioms.mastered} of ${idioms.total} expressions mastered` : 'No idioms or phrasal verbs available',
        idiomsDetail: inReview > 0 ? `${inReview} in review` : '',
        weakwords: (() => {
          if (!weak) return null;
          const today = num(weak.wordsLearntToday), goal = num(weak.dailyGoal), life = num(weak.totalWordsLearnt);
          const parts = [];
          if (today !== null && goal !== null && goal > 0) parts.push(`${today} of ${goal} daily words today`);
          else if (today !== null) parts.push(`${today} daily word${today === 1 ? '' : 's'} today`);
          if (life !== null) parts.push(`${life} word${life === 1 ? '' : 's'} learnt overall`);
          return parts.join(' · ');
        })(),
        lessons: lessonsArr && lessonsArr.length > 0 ? `${lessonsArr.filter((l) => l && l.completed === true).length} of ${lessonsArr.length} lessons completed` : 'No lessons available',
        listening: num(oa.listeningCount) === null ? null : (num(oa.listeningCount) > 0 ? `${num(oa.listeningCount)} listening attempt${num(oa.listeningCount) === 1 ? '' : 's'} recorded` : 'No listening attempts recorded yet'),
        reading: reading && num(reading.totalCompleted) !== null ? (num(reading.totalCompleted) > 0 ? `${num(reading.totalCompleted)} reading passage${num(reading.totalCompleted) === 1 ? '' : 's'} completed` : 'No reading passages completed yet') : null,
        story: Array.isArray(story) ? (story.length > 0 ? `${story.length} stor${story.length === 1 ? 'y' : 'ies'} written` : 'No stories written yet') : null,
        readAloud: num(oa.readAloudCount) === null ? null : (num(oa.readAloudCount) > 0 ? `${num(oa.readAloudCount)} read-aloud attempt${num(oa.readAloudCount) === 1 ? '' : 's'} recorded` : 'No read-aloud attempts recorded yet'),
        situational: Array.isArray(situational) ? (situational.length > 0 ? `${situational.length} everyday conversation attempt${situational.length === 1 ? '' : 's'} recorded` : 'No conversation attempts recorded yet') : null,
        simulator: simulation && num(simulation.totalSessions) !== null ? (num(simulation.totalSessions) > 0 ? `${num(simulation.totalSessions)} simulator session${num(simulation.totalSessions) === 1 ? '' : 's'} completed` : 'No simulator sessions completed yet') : null,
        worldStage: worldStage && num(worldStage.totalSessions) !== null ? (num(worldStage.totalSessions) > 0 ? `${num(worldStage.totalSessions)} public speaking session${num(worldStage.totalSessions) === 1 ? '' : 's'} completed` : 'No World Stage sessions completed yet') : null,
        peer: Array.isArray(peer) ? (peer.length > 0 ? `${peer.length} peer session${peer.length === 1 ? '' : 's'} recorded across Together modes` : 'No peer sessions recorded yet') : null,
        debate: Array.isArray(debate) ? (debate.length > 0 ? `${debate.length} debate attempt${debate.length === 1 ? '' : 's'} recorded` : 'No debate attempts recorded yet') : null,
        exams: examsArr ? (examsArr.length > 0 ? `${submitted} of ${examsArr.length} assigned exam${examsArr.length === 1 ? '' : 's'} submitted` : 'No exams assigned yet') : null,
        adventures: advTotal > 0 ? `${advDone} of ${advTotal} adventure quests completed` : 'No adventure quests available',
      },
    };
  });
}

function verifyApiMatches(api, rows, label) {
  const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
  const exp = api.expected;
  const pairs = [
    ['grammar', exp.grammar], ['vocabulary', exp.vocabulary], ['idioms', exp.idioms],
    ['weakwords', exp.weakwords], ['lessons', exp.lessons], ['listening', exp.listening],
    ['reading', exp.reading], ['story', exp.story], ['read-aloud', exp.readAloud],
    ['situational', exp.situational], ['simulator', exp.simulator], ['world-stage', exp.worldStage],
    ['peer-gd', exp.peer], ['peer-1on1', exp.peer], ['debate', exp.debate],
    ['exams', exp.exams], ['adventures', exp.adventures],
  ];
  for (const [id, expected] of pairs) {
    const row = byId[id];
    check(Boolean(row), `${label}: row ${id} exists`);
    if (!row) continue;
    if (row.locked) continue;
    if (expected !== null && expected !== undefined) {
      check(row.summary === expected, `${label}: ${id} summary matches real API`, { ui: row.summary, api: expected });
    }
  }
  if (byId.idioms && !byId.idioms.locked) {
    check(byId.idioms.detail === exp.idiomsDetail, `${label}: idioms detail matches real API states`, { ui: byId.idioms.detail, api: exp.idiomsDetail });
  }
  if (byId.discover && !byId.discover.locked) {
    check(byId.discover.summary === 'Progress is tracked inside Discover.', `${label}: discover summary honest`);
  }
}

function mapApiRequests(reqs) {
  const paths = reqs.filter((r) => r.pathname.startsWith('/api/')).map((r) => r.pathname);
  return {
    all: reqs.filter((r) => r.pathname.startsWith('/api/')).map((r) => r.pathname),
    mapPaths: paths.filter((p) => MAP_API.includes(p)),
  };
}

function expectedSourcesFor(level) {
  const open = openFor(level);
  const sources = new Set(['overview']);
  open.forEach((id) => {
    if (SOURCE_FOR_MODULE[id]) sources.add(SOURCE_FOR_MODULE[id]);
  });
  return [...sources].map((s) => MAP_SOURCE[s]);
}
function blockedSourcesFor(level) {
  const allSources = new Set(Object.values(SOURCE_FOR_MODULE));
  const openSources = new Set(expectedSourcesFor(level));
  return [...allSources].filter((p) => !openSources.has(p));
}

async function testGatedRequests(diag, startIndex, level, label) {
  const slice = diag.requests.slice(startIndex);
  const api = mapApiRequests(slice);
  const expected = expectedSourcesFor(level);
  const blocked = blockedSourcesFor(level);
  const counts = {};
  api.mapPaths.forEach((p) => { counts[p] = (counts[p] || 0) + 1; });
  for (const p of expected) check((counts[p] || 0) >= 1, `${label}: expected map API requested ${p}`, counts);
  for (const p of blocked) check((counts[p] || 0) === 0, `${label}: locked/irrelevant API NOT requested ${p}`, counts);
  check(!api.mapPaths.includes('/api/discover'), `${label}: no /api/discover call`, api.mapPaths);
  return { level, expected, blocked, counts, allMapPaths: api.mapPaths, allApiPaths: api.all };
}

async function closeLockModal(page) {
  await page.click('#lock-modal-close-btn');
  await page.waitForSelector('#dragon-level-lock-modal', { state: 'detached', timeout: 5000 });
}

async function openLockModalFor(page, id, width) {
  await selectRegion(page, REGION_OF[id], width);
  const diagBefore = await page.evaluate(() => window.__noop || null);
  await page.locator(`.da-map__module[data-map-module="${id}"]`).click();
  await page.waitForSelector('#dragon-level-lock-modal', { timeout: 5000 });
  const modal = await page.evaluate(() => {
    const m = document.getElementById('dragon-level-lock-modal');
    return {
      title: m ? (m.querySelector('h2') || {}).innerText : null,
      text: m ? m.innerText.replace(/\s+/g, ' ').trim() : null,
      progressBtn: Boolean(m && m.querySelector('#lock-modal-progress-btn')),
    };
  });
  const stayed = await page.evaluate(() => S.view === 'kingdoms');
  return { modal, stayed };
}

function countNewMapPaths(diag, startIndex) {
  return diag.requests.slice(startIndex).filter((r) => r.pathname.startsWith('/api/') && MAP_API.includes(r.pathname)).map((r) => r.pathname);
}

async function run() {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  try {
    /* ================= 1. Responsive + theme matrix, Advanced (real onboarded account) ================= */
    const matrixCases = [
      { id: 'advanced-desktop-light-1440', email: 'student@lingrow.demo', level: 'Advanced', width: 1440, height: 1000, theme: 'light', harness: null },
      { id: 'advanced-desktop-dark-1440', email: 'student@lingrow.demo', level: 'Advanced', width: 1440, height: 1000, theme: 'dark', harness: null },
      { id: 'advanced-tablet-light-768', email: 'student@lingrow.demo', level: 'Advanced', width: 768, height: 1024, theme: 'light', harness: null },
      { id: 'advanced-tablet-dark-768', email: 'student@lingrow.demo', level: 'Advanced', width: 768, height: 1024, theme: 'dark', harness: null },
      { id: 'advanced-mobile-light-390', email: 'student@lingrow.demo', level: 'Advanced', width: 390, height: 844, theme: 'light', harness: null },
      { id: 'advanced-mobile-dark-390', email: 'student@lingrow.demo', level: 'Advanced', width: 390, height: 844, theme: 'dark', harness: null },
      { id: 'intermediate-desktop-light-1440', email: 'reelqa1@lingrow.demo', level: 'Intermediate', width: 1440, height: 1000, theme: 'light', harness: 'interests-flag-in-memory' },
      { id: 'intermediate-desktop-dark-1440', email: 'reelqa1@lingrow.demo', level: 'Intermediate', width: 1440, height: 1000, theme: 'dark', harness: 'interests-flag-in-memory' },
      { id: 'intermediate-mobile-light-390', email: 'reelqa1@lingrow.demo', level: 'Intermediate', width: 390, height: 844, theme: 'light', harness: 'interests-flag-in-memory' },
      { id: 'beginner-matrix-desktop-light-1440', email: 'student@lingrow.demo', level: 'Beginner', width: 1440, height: 1000, theme: 'light', harness: 'level-override-in-memory' },
      { id: 'beginner-matrix-mobile-light-390', email: 'student@lingrow.demo', level: 'Beginner', width: 390, height: 844, theme: 'light', harness: 'level-override-in-memory' },
    ];
    results.checks.responsiveTheme = {};

    for (const c of matrixCases) {
      const { context, page } = await newPage(browser, { viewport: { width: c.width, height: c.height }, theme: c.theme });
      const diag = attachDiagnostics(page, c.id);
      try {
        const account = await login(page, c.email);
        results.accounts[c.id] = { ...account, harness: c.harness };
        let homeInfo = null;
        let mapRequests = [];
        if (c.level === 'Advanced') {
          await homeReady(page);
          homeInfo = await homeSnapshot(page);
          if (c.id === 'advanced-desktop-light-1440') {
            await shot(page, 'home-advanced-1440-light-open-map.png');
            results.checks.phase1Home = homeInfo;
          }
          if (c.harness === null) {
            await page.evaluate(() => { if (typeof Api !== 'undefined' && Api.invalidateCache) Api.invalidateCache(); });
            const startIdx = diag.requests.length;
            await page.locator('[data-map-kingdoms]').click();
            await mapReady(page);
            mapRequests = await testGatedRequests(diag, startIdx, c.level, c.id);
          } else {
            mapRequests = await prepareMap(page, { clearCache: true, markDiag: diag, levelOverride: c.level });
            mapRequests = await testGatedRequests(diag, diag.requests.length - mapRequests.length, c.level, c.id);
          }
        } else {
          const opts = { clearCache: true, markDiag: diag };
          if (c.harness === 'interests-flag-in-memory') opts.harnessInterests = true;
          if (c.harness === 'level-override-in-memory') opts.levelOverride = c.level;
          const beforeLen = diag.requests.length;
          await prepareMap(page, opts);
          mapRequests = await testGatedRequests(diag, beforeLen, c.level, c.id);
        }

        if (c.harness === 'interests-flag-in-memory') {
          results.harnessNotes.push(`${c.id}: login lands on interests-onboarding because the seeded Intermediate account has interestsOnboardingCompleted=false; the verification set S.user.interestsOnboardingCompleted=true in browser memory only (no DB write) to reach the map. All API data and level gates are real for the account.`);
        }
        if (c.harness === 'level-override-in-memory') {
          results.harnessNotes.push(`${c.id}: no seeded Beginner account has onboardingCompleted=true. This run used the real Advanced account session and set S.user.level='Beginner' in browser memory only to exercise the renderer's Beginner lock matrix and API-skipping behavior. It is a front-end lock-matrix simulation, not an end-to-end real Beginner backend session.`);
        }

        let snap = await mapSnapshot(page);
        checkMapSnapshot(snap, c.id, { level: c.level, width: c.width, theme: c.theme });
        check(snap.metrics.imgCount >= 5, `${c.id}: artwork count`, snap.metrics.imgCount);

        const regionDetails = {};
        for (const r of REGIONS) {
          await selectRegion(page, r.key, c.width);
          const rs = await mapSnapshot(page);
          checkRegionRows(rs, `${c.id} ${r.key}`, r, c.level);
          check(rs.inspector.progressbars.length >= 1, `${c.id} ${r.key}: progressbar present`);
          regionDetails[r.key] = {
            title: rs.inspector.title,
            badge: rs.inspector.badge,
            progressCardText: rs.inspector.progressCardText,
            activityNote: rs.inspector.activityNote,
            modulesHeader: rs.inspector.modulesHeader,
            progressbars: rs.inspector.progressbars,
            rows: rs.rows.map((x) => ({ id: x.id, locked: x.locked, name: x.name, status: x.status, summary: x.summary, detail: x.detail, unlock: x.unlock, ariaLabel: x.ariaLabel })),
          };
        }

        // Screenshots for this matrix cell, using a meaningful selected region.
        const selectedKey = c.level === 'Intermediate' ? 'together' : (c.level === 'Beginner' ? 'speak' : 'build');
        await selectRegion(page, selectedKey, c.width);
        await scrollView(page, 'top');
        const baseName = `map-${c.level.toLowerCase()}${c.harness === 'level-override-in-memory' ? '-matrix' : ''}-${c.width}${c.width === 1440 ? '-desktop' : c.width === 768 ? '-tablet' : '-mobile'}-${c.theme}`;
        await shot(page, `${baseName}-top.png`, 'top');
        if (c.width === 1440) {
          await shot(page, `${baseName}-lower.png`, 'bottom');
        } else if (c.width === 768) {
          await scrollView(page, 420);
          await shot(page, `${baseName}-spotlight.png`, null);
          await shot(page, `${baseName}-list.png`, 'bottom');
        } else {
          await scrollView(page, 360);
          await shot(page, `${baseName}-spotlight.png`, null);
          await shot(page, `${baseName}-list.png`, 'bottom');
        }
        await scrollView(page, 'top');

        // Real API comparison for full Advanced data (and locked-row data on other levels).
        let apiCompare = null;
        if (c.id === 'advanced-desktop-light-1440') {
          const apiData = await fetchMapApi(page);
          const allRows = REGIONS.flatMap((r) => regionDetails[r.key].rows);
          verifyApiMatches(apiData, allRows, c.id);
          apiCompare = { api: apiData.raw, expected: apiData.expected };
        }

        // Filter interactions on desktop Advanced / Intermediate plus mobile empty state.
        const filterResults = {};
        if (c.id === 'advanced-desktop-light-1440') {
          await page.locator('[data-map-filter="active"]').click();
          await page.waitForTimeout(200);
          const sActive = await mapSnapshot(page);
          check(sActive.boardCards.length === 4, 'advanced filter active: 4 regions', sActive.boardCards.map((x) => x.key));
          check(sActive.boardCards.every((x) => x.className.includes('is-progress')), 'advanced filter active: all in progress', sActive.boardCards.map((x) => x.className));
          check(sActive.toolbar.filters.find((f) => f.key === 'active').pressed === 'true', 'advanced filter active pressed');
          filterResults.active = { cards: sActive.boardCards.map((x) => x.key), counts: sActive.toolbar.filters.map((f) => f.label) };
          await shot(page, 'filter-in-progress-1440-light.png', 'top');

          await page.locator('[data-map-filter="completed"]').click();
          await page.waitForTimeout(200);
          const sDone = await mapSnapshot(page);
          check(sDone.boardCards.length === 0, 'advanced filter completed: 0 cards', sDone.boardCards.length);
          check(sDone.emptyBoardText.includes('No completed realms yet'), 'advanced filter completed: empty title', sDone.emptyBoardText);
          check(sDone.emptyInspectorText.includes('No realms match Completed'), 'advanced filter completed: empty inspector', sDone.emptyInspectorText);
          check(sDone.emptyListText.includes('No realms match this filter'), 'advanced filter completed: empty mobile list', sDone.emptyListText);
          check(sDone.toolbar.filters.find((f) => f.key === 'completed').countText === '(0)', 'advanced filter completed count 0');
          filterResults.completed = { cards: sDone.boardCards.length, emptyBoardText: sDone.emptyBoardText, emptyInspectorText: sDone.emptyInspectorText, emptyListText: sDone.emptyListText };
          await shot(page, 'state-empty-completed-1440-light.png', 'top');

          // Show all realms action inside empty inspector
          await page.locator('[data-map-show-all]').click();
          await page.waitForTimeout(200);
          const sAll = await mapSnapshot(page);
          check(sAll.boardCards.length === 5, 'show all realms restores 5 cards', sAll.boardCards.length);
          check(sAll.toolbar.filters.find((f) => f.key === 'all').pressed === 'true', 'show all restores All filter');

          // Filter focus retention
          await page.locator('[data-map-filter="active"]').focus();
          await page.locator('[data-map-filter="active"]').click();
          await page.waitForTimeout(200);
          const activeFilterAfter = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-map-filter'));
          check(activeFilterAfter === 'active', 'filter button retains focus after repaint', activeFilterAfter);
          await page.locator('[data-map-filter="all"]').click();
          await page.waitForTimeout(200);
          filterResults.afterShowAll = { cards: (await mapSnapshot(page)).boardCards.length };
        }
        if (c.id === 'intermediate-desktop-light-1440') {
          await page.locator('[data-map-filter="active"]').click();
          await page.waitForTimeout(200);
          const sEmpty = await mapSnapshot(page);
          check(sEmpty.emptyBoardText.includes('No realms in progress yet'), 'intermediate active filter empty message', sEmpty.emptyBoardText);
          filterResults.emptyInProgress = { board: sEmpty.emptyBoardText, inspector: sEmpty.emptyInspectorText, count: sEmpty.toolbar.filters.find((f) => f.key === 'active').countText };
          await page.locator('[data-map-filter="all"]').click();
          await page.waitForTimeout(200);
        }
        if (c.id === 'intermediate-mobile-light-390') {
          await page.locator('[data-map-filter="active"]').click();
          await page.waitForTimeout(200);
          await shot(page, 'state-empty-in-progress-390-light.png', 'top');
          await page.locator('[data-map-filter="all"]').click();
          await page.waitForTimeout(200);
        }

        // Back to home + reopen full map on desktop Advanced light.
        let backHome = null;
        if (c.id === 'advanced-desktop-light-1440') {
          await shot(page, 'inspector-speak-1440-light.png', 'top'); // currently Build; fix selection below before shot? handled next
          await selectRegion(page, 'speak', 1440);
          await shot(page, 'inspector-speak-1440-light.png', 'top');
          await selectRegion(page, 'prove', 1440);
          await shot(page, 'inspector-prove-1440-light.png', 'top');
          await page.locator('[data-map-back-home]').click();
          await page.waitForFunction(() => S.view === 'map', null, { timeout: 10000 });
          await homeReady(page);
          backHome = await homeSnapshot(page);
          check(backHome.daHomePresent, 'back to home renders Phase 1 .da-home', backHome);
          check(backHome.hasHorizontalOverflow === false, 'back to home no horizontal overflow', backHome);
          await shot(page, 'home-after-back-1440-light.png');
          await page.locator('[data-map-kingdoms]').click();
          await mapReady(page);
          check((await mapSnapshot(page)).view === 'kingdoms', 'Home Open full map reopens map after back');
          results.checks.phase1HomeBackNavigation = backHome;
        }

        // Locked module modal checks for Intermediate matrix cells (all locked modules once on desktop).
        let lockChecks = [];
        const locked = lockedFor(c.level);
        if (locked.length && (c.width === 1440 || c.level === 'Beginner')) {
          for (const id of locked) {
            const before = diag.requests.length;
            const m = await openLockModalFor(page, id, c.width);
            const newMapReqs = countNewMapPaths(diag, before);
            const expectedReq = MIN_LEVEL[id];
            check(m.stayed, `${c.id} locked ${id}: stays on kingdoms`, m.stayed);
            check(m.modal.title.includes(`${MODULE_META[id].plain} is Locked`), `${c.id} locked ${id}: modal title`, m.modal.title);
            check(m.modal.text.includes(expectedReq), `${c.id} locked ${id}: modal required level ${expectedReq}`, m.modal.text);
            check(m.modal.text.includes(c.level), `${c.id} locked ${id}: modal current level ${c.level}`, m.modal.text);
            check(m.modal.progressBtn, `${c.id} locked ${id}: modal has progression button`);
            check(newMapReqs.length === 0, `${c.id} locked ${id}: no map API request from locked click`, newMapReqs);
            lockChecks.push({ id, required: expectedReq, stayed: m.stayed, title: m.modal.title, modalText: m.modal.text, newMapReqs });
            if (c.id === 'intermediate-desktop-light-1440' && id === 'world-stage') {
              await shot(page, 'modal-world-stage-advanced-gate-1440-light.png', null);
            }
            if (c.id === 'beginner-matrix-desktop-light-1440' && id === 'idioms') {
              await shot(page, 'modal-beginner-matrix-idioms-1440-light.png', null);
            }
            if (c.id === 'beginner-matrix-mobile-light-390' && id === 'idioms') {
              await shot(page, 'modal-beginner-matrix-idioms-390-light.png', null);
            }
            await closeLockModal(page);
          }
          if (c.id === 'beginner-matrix-desktop-light-1440') {
            await selectRegion(page, 'speak', 1440);
            await shot(page, 'map-beginner-matrix-desktop-1440-light-speak.png', 'top');
          }
        }

        results.checks.responsiveTheme[c.id] = {
          account, harness: c.harness, home: homeInfo, gatedRequests: mapRequests,
          snapshot: {
            header: snap.header, filters: snap.toolbar.filters, boardCards: snap.boardCards,
            metrics: snap.metrics, headingCount: snap.headings.length, a11y: snap.a11y,
          },
          regionDetails, filterResults, backHome, lockChecks, apiCompare,
          finalConsoleErrors: diag.consoleErrors, finalPageErrors: diag.pageErrors, failedRequests: diag.failedRequests,
        };
        check(diag.consoleErrors.length === 0, `${c.id}: no console errors`, diag.consoleErrors);
        check(diag.pageErrors.length === 0, `${c.id}: no page errors`, diag.pageErrors);
        check(diag.failedRequests.length === 0, `${c.id}: no failed requests`, diag.failedRequests);
      } catch (err) {
        failures.push({ name: `${c.id}: scenario crashed`, detail: err.stack || err.message });
        console.error(`CASE CRASH ${c.id}:`, err && (err.stack || err.message));
        try { await shot(page, `_error-${c.id}.png`); } catch (_) {}
      }
      recordDiag(diag);
      await context.close();
    }

    /* ================= 2. Module navigation (all 18) + Peer tabs + keyboard on Advanced ================= */
    {
      const { context, page } = await newPage(browser, { viewport: { width: 1440, height: 1000 }, theme: 'light' });
      const diag = attachDiagnostics(page, 'navigation-advanced');
      try {
        const account = await login(page, 'student@lingrow.demo');
        await homeReady(page);
        await page.evaluate(() => { if (typeof Api !== 'undefined' && Api.invalidateCache) Api.invalidateCache(); });
        await page.locator('[data-map-kingdoms]').click();
        await mapReady(page);
        const navResults = {};
        const nonGetBefore = diag.nonGet.filter((r) => r.pathname !== '/api/auth/login').length;
        for (const id of ALL_MODULES) {
          diag.step = id;
          const meta = MODULE_META[id];
          await selectRegion(page, REGION_OF[id], 1440);
          const row = page.locator(`.da-map__module[data-map-module="${id}"]`);
          check(await row.count() === 1, `navigation: row ${id} visible`);
          await row.click();
          let tabActive = null;
          let sectionDisplay = null;
          if (meta.route === 'peer') {
            const tabId = meta.tab === 'gd' ? '#peer-tab-gd' : '#peer-tab-1on1';
            const sectionId = meta.tab === 'gd' ? '#peer-gd-section' : '#peer-1on1-section';
            await page.waitForFunction(({ route, tabId }) => S.view === route && document.querySelector(tabId) && document.querySelector(tabId).classList.contains('active'), { route: meta.route, tabId }, { timeout: 12000 });
            tabActive = await page.evaluate((tid) => document.querySelector(tid) ? document.querySelector(tid).classList.contains('active') : false, tabId);
            sectionDisplay = await page.evaluate((sid) => { const s = document.querySelector(sid); return s ? getComputedStyle(s).display : null; }, sectionId);
            check(tabActive === true, `navigation: ${id} activates peer tab`, { tabActive, sectionDisplay });
            check(sectionDisplay !== 'none', `navigation: ${id} shows its section`, sectionDisplay);
            if (id === 'peer-gd') await shot(page, 'nav-peer-gd-1440-light.png', null);
            if (id === 'peer-1on1') await shot(page, 'nav-peer-1on1-1440-light.png', null);
          } else {
            await page.waitForFunction((route) => S.view === route, meta.route, { timeout: 12000 });
          }
          const observedView = await page.evaluate(() => S.view);
          check(observedView === meta.route, `navigation: ${id} -> view ${meta.route}`, observedView);
          navResults[id] = { expectedView: meta.route, expectedTab: meta.tab, observedView, tabActive, sectionDisplay };
          console.log(`NAV ${id} -> ${observedView}; returning to kingdoms`);
          // Let the module view finish its initial async paint before navigating
          // away, as a real student would. (Reading's renderer paints mount after
          // its feed fetch with no view guard; returning within ~200ms lets that
          // stale paint overwrite the freshly mounted map. Pre-existing bug in
          // views-reading.js, outside the Phase 2 modification boundary.)
          await waitApiIdle(diag, 10000);
          await page.waitForTimeout(300);
          diag.step = `${id}:return-to-kingdoms`;
          await page.evaluate(() => setView('kingdoms'));
          await mapReady(page);
          diag.step = '';
        }
        const nonGetAfterLogin = diag.nonGet.filter((r) => r.pathname !== '/api/auth/login');
        // Discover's own renderer POSTs a video-interact beacon ~100ms after the
        // Discover view opens (verified standalone). That is module-originated
        // app behavior, not a map-initiated request, so it is recorded separately
        // and excluded from the map-navigation assertion.
        const moduleOriginatedNonGet = nonGetAfterLogin.filter((r) => /^\/api\/v1\/discover\/videos\/[^/]+\/interact$/.test(r.pathname));
        const mapOriginatedNonGet = nonGetAfterLogin.filter((r) => !moduleOriginatedNonGet.includes(r));
        check(mapOriginatedNonGet.length === 0, 'navigation: no map-originated non-GET API requests during map/module navigation', { mapOriginatedNonGet, moduleOriginatedNonGet });
        results.checks.navigation = { account, modules: navResults, nonGetAfterLogin, mapOriginatedNonGet, moduleOriginatedNonGet };
        results.harnessNotes.push('Navigation loop waits for in-flight API requests to settle before returning to the map. Reproduced standalone: returning from Reading within ~200ms of entering it lets the Reading renderer (frontend/js/views-reading.js renderFeed/renderProgress: unconditional mount.innerHTML after await, no view-token guard) overwrite the freshly mounted map and leave a blank view with S.view=kingdoms. Pre-existing app race outside the Phase 2 allowed boundary (only VIEW_RENDERERS.kingdoms may change); normal use (student spends time in Reading before navigating back) is unaffected.');

        // Focus / keyboard / ARIA checks on fresh map
        await scrollView(page, 'top');
        const initialFocus = await page.evaluate(() => ({ tag: document.activeElement && document.activeElement.tagName, cls: document.activeElement && document.activeElement.className }));
        check(initialFocus.cls === 'da-map__title', 'a11y: map h1 receives focus on view render', initialFocus);
        const tabSeq = [];
        for (let i = 0; i < 5; i++) {
          await page.keyboard.press('Tab');
          tabSeq.push(await page.evaluate(() => {
            const a = document.activeElement;
            const cs = getComputedStyle(a);
            return {
              tag: a.tagName,
              cls: typeof a.className === 'string' ? a.className : '',
              filter: a.getAttribute && a.getAttribute('data-map-filter'),
              region: a.getAttribute && a.getAttribute('data-map-region'),
              module: a.getAttribute && a.getAttribute('data-map-module'),
              outlineStyle: cs.outlineStyle,
              outlineWidth: cs.outlineWidth,
              outlineColor: cs.outlineColor,
            };
          }));
        }
        const focusVisibleOk = tabSeq.some((x) => x.outlineStyle === 'solid' && parseFloat(x.outlineWidth) >= 2);
        check(focusVisibleOk, 'a11y: keyboard focus-visible outline present', tabSeq);
        check(tabSeq[0].filter === 'all', 'a11y: Tab from map title reaches All filter first', tabSeq[0]);

        // Keyboard select region -> inspector updates and focus restored
        await page.focus('.da-map__realm[data-map-region="speak"]');
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => document.querySelector('.da-map__detail-title') && document.querySelector('.da-map__detail-title').innerText.trim() === 'Speak', null, { timeout: 5000 });
        await page.waitForTimeout(150);
        const afterKeyboardRegion = await page.evaluate(() => ({
          title: document.querySelector('.da-map__detail-title').innerText.trim(),
          activeRegion: document.activeElement && document.activeElement.getAttribute('data-map-region'),
          pressed: document.querySelector('.da-map__realm[data-map-region="speak"]').getAttribute('aria-pressed'),
          live: document.querySelector('#da-map-live').textContent,
        }));
        check(afterKeyboardRegion.title === 'Speak', 'a11y: keyboard Enter selects Speak region', afterKeyboardRegion);
        check(afterKeyboardRegion.activeRegion === 'speak', 'a11y: focus restored to selected region after repaint', afterKeyboardRegion);
        check(afterKeyboardRegion.pressed === 'true', 'a11y: selected region aria-pressed true after keyboard', afterKeyboardRegion);
        await page.waitForTimeout(100);
        const liveText = await page.evaluate(() => document.querySelector('#da-map-live').textContent);
        check(liveText.includes('Speak selected'), 'a11y: selection announced in live region', liveText);

        // Keyboard module activation (grammar) navigates
        await selectRegion(page, 'build', 1440);
        await page.focus('.da-map__module[data-map-module="grammar"]');
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => S.view === 'grammar', null, { timeout: 12000 });
        check(await page.evaluate(() => S.view === 'grammar'), 'a11y: keyboard Enter on module navigates to grammar');
        results.checks.keyboardA11y = { account, initialFocus, tabSeq, afterKeyboardRegion, liveText, focusVisibleOk };

        // Reduced motion context
        const rm = await newPage(browser, { viewport: { width: 1440, height: 1000 }, theme: 'light', reducedMotion: 'reduce' });
        const rmDiag = attachDiagnostics(rm.page, 'reduced-motion');
        try {
          await login(rm.page, 'student@lingrow.demo');
          await homeReady(rm.page);
          await rm.page.locator('[data-map-kingdoms]').click();
          await mapReady(rm.page);
          const rmSnap = await mapSnapshot(rm.page);
          check(rmSnap.motion.prefersReduced === true, 'reduced motion: media query active');
          check(rmSnap.route.animationName === 'none', 'reduced motion: route animation disabled', rmSnap.route);
          check(parseFloat(rmSnap.motion.cardTransitionDuration) <= 0.001, 'reduced motion: card transition duration collapsed', rmSnap.motion);
          check(rmSnap.motion.cardHoverTransform === 'none', 'reduced motion: no hover transform', rmSnap.motion.cardHoverTransform);
          await rm.page.locator('.da-map__realm[data-map-region="speak"]').hover();
          await rm.page.waitForTimeout(80);
          const hoverTransform = await rm.page.evaluate(() => getComputedStyle(document.querySelector('.da-map__realm[data-map-region="speak"]')).transform);
          check(hoverTransform === 'none', 'reduced motion: hover transform stays none', hoverTransform);
          results.checks.reducedMotion = { motion: rmSnap.motion, route: rmSnap.route, hoverTransform, consoleErrors: rmDiag.consoleErrors, pageErrors: rmDiag.pageErrors };
          await shot(rm.page, 'reduced-motion-1440-light.png', 'top');
        } finally {
          recordDiag(rmDiag);
          await rm.context.close();
        }
      } catch (err) {
        failures.push({ name: 'navigation/a11y scenario crashed', detail: err.stack || err.message });
        console.error('CASE CRASH navigation:', err && (err.stack || err.message));
        try { await shot(page, '_error-navigation.png'); } catch (_) {}
      }
      recordDiag(diag);
      await context.close();
    }

    /* ================= 3. Touch targets on mobile ================= */
    {
      const { context, page } = await newPage(browser, { viewport: { width: 390, height: 844 }, theme: 'light' });
      const diag = attachDiagnostics(page, 'mobile-touch');
      try {
        await login(page, 'student@lingrow.demo');
        await homeReady(page);
        await page.locator('[data-map-kingdoms]').click();
        await mapReady(page);
        await selectRegion(page, 'together', 390);
        const snap = await mapSnapshot(page);
        check(snap.buttons.below44.length === 0, 'mobile: all visible map buttons >=44px in both dimensions', snap.buttons.below44);
        check(snap.metrics.hasHorizontalOverflow === false, 'mobile: no horizontal overflow');
        check(snap.metrics.overflowEls.length === 0, 'mobile: no element outside viewport', snap.metrics.overflowEls.slice(0, 5));
        // Mobile selection updates spotlight
        const beforeTitle = snap.inspector.title;
        await selectRegion(page, 'prove', 390);
        const after = await mapSnapshot(page);
        check(beforeTitle === 'Together' && after.inspector.title === 'Prove', 'mobile: list selection updates spotlight', { beforeTitle, after: after.inspector.title });
        check(after.selectedMobile === 1 && after.selectedBoard === 1, 'mobile: one selected item after list selection');
        await shot(page, 'mobile-spotlight-prove-390-light.png', 'top');
        results.checks.mobileTouch = {
          buttons: snap.buttons, metrics: snap.metrics, beforeTitle, afterTitle: after.inspector.title,
          after: { inspectorText: after.inspector.innerText, rows: after.rows.map((r) => r.id) },
        };
      } catch (err) {
        failures.push({ name: 'mobile touch scenario crashed', detail: err.stack || err.message });
      }
      recordDiag(diag);
      await context.close();
    }

    /* ================= 4. Actual Beginner account onboarding gate (limitation evidence) ================= */
    {
      const { context, page } = await newPage(browser, { viewport: { width: 1440, height: 1000 }, theme: 'light' });
      const diag = attachDiagnostics(page, 'actual-beginner-gate');
      try {
        const account = await login(page, 'student.c@lingrow.demo');
        check(account.level === 'Beginner', 'actual beginner account level', account.level);
        check(account.initialView === 'onboarding', 'actual beginner account lands on onboarding', account.initialView);
        check((await page.locator('.da-map').count()) === 0, 'actual beginner account cannot enter map without onboarding');
        const probe = await page.evaluate(async () => {
          const token = localStorage.getItem('lingrow_token');
          const r = await fetch('/api/dashboard/overview', { headers: token ? { Authorization: 'Bearer ' + token } : {} });
          const body = await r.json().catch(() => ({}));
          return { status: r.status, error: body.error || null };
        });
        check(probe.status === 403 && /Onboarding required/i.test(probe.error || ''), 'actual beginner map API is blocked by onboarding', probe);
        await shot(page, 'actual-beginner-onboarding-gate-1440-light.png', 'top');
        results.accounts['actual-beginner'] = { ...account, mapApiProbe: probe };
        results.checks.actualBeginnerGate = { account, probe };
      } catch (err) {
        failures.push({ name: 'actual beginner gate scenario crashed', detail: err.stack || err.message });
      }
      recordDiag(diag);
      await context.close();
    }

    /* ================= 5. Loading, partial error, fatal error + retry states ================= */
    {
      const { context, page } = await newPage(browser, { viewport: { width: 1440, height: 1000 }, theme: 'light' });
      const diag = attachDiagnostics(page, 'states');
      try {
        await login(page, 'student@lingrow.demo');
        await homeReady(page);
        await page.evaluate(() => { if (typeof Api !== 'undefined' && Api.invalidateCache) Api.invalidateCache(); });

        // Loading (delay all map endpoints)
        const stateRoute = async (route) => {
          const u = new URL(route.request().url());
          if (MAP_API.includes(u.pathname)) {
            await sleep(2200);
          }
          await route.continue();
        };
        await page.route('**/api/**', stateRoute);
        await page.locator('[data-map-kingdoms]').click();
        await page.waitForSelector('.da-map__canvas--loading', { timeout: 5000 });
        const loadingSnap = await mapSnapshot(page);
        check(loadingSnap.loading === true, 'loading: loading canvas present');
        check(loadingSnap.skeletons > 0, 'loading: skeleton elements present', loadingSnap.skeletons);
        check(loadingSnap.fatalText === '', 'loading: no fatal error during loading');
        await shot(page, 'state-loading-1440-light.png', 'top');
        await mapReady(page);
        await page.unroute('**/api/**', stateRoute);
        const loadedSnap = await mapSnapshot(page);
        check(loadedSnap.loading === false && loadedSnap.skeletons === 0 && loadedSnap.boardCards.length === 5, 'loading: resolves to map data', {
          loading: loadedSnap.loading, skeletons: loadedSnap.skeletons, cards: loadedSnap.boardCards.length,
        });

        // Partial error: abort /api/idioms/stats only
        await page.evaluate(() => { if (typeof Api !== 'undefined' && Api.invalidateCache) Api.invalidateCache(); });
        const partialHandler = async (route) => {
          const u = new URL(route.request().url());
          if (u.pathname === '/api/idioms/stats') return route.abort();
          return route.continue();
        };
        await page.route('**/api/**', partialHandler);
        await page.evaluate(() => setView('kingdoms'));
        await mapReady(page);
        await selectRegion(page, 'build', 1440);
        const partialSnap = await mapSnapshot(page);
        check(partialSnap.alerts.length === 1 && partialSnap.alerts[0].includes('Idioms & phrasal verbs'), 'partial error: alert names Idioms source', partialSnap.alerts);
        const idiomsRow = partialSnap.rows.find((r) => r.id === 'idioms');
        check(idiomsRow && idiomsRow.summary.includes('Could not load Idioms & phrasal verbs'), 'partial error: idioms row says unavailable', idiomsRow);
        check(partialSnap.boardCards.length === 5, 'partial error: other regions still render', partialSnap.boardCards.length);
        await shot(page, 'state-partial-error-1440-light.png', 'top');
        await page.unroute('**/api/**', partialHandler);
        await page.locator('[data-map-retry]').click();
        await mapReady(page);
        await selectRegion(page, 'build', 1440);
        const partialRecovered = await mapSnapshot(page);
        check(partialRecovered.alerts.length === 0, 'partial retry: alert cleared', partialRecovered.alerts);
        const idiomsRowRecovered = partialRecovered.rows.find((r) => r.id === 'idioms');
        check(idiomsRowRecovered && idiomsRowRecovered.summary === '1 of 24 expressions mastered', 'partial retry: idioms data recovered', idiomsRowRecovered);
        await shot(page, 'state-partial-retry-recovered-1440-light.png', 'top');

        // Fatal error: abort all map endpoints
        await page.evaluate(() => { if (typeof Api !== 'undefined' && Api.invalidateCache) Api.invalidateCache(); });
        const fatalHandler = async (route) => {
          const u = new URL(route.request().url());
          if (MAP_API.includes(u.pathname)) return route.abort();
          return route.continue();
        };
        await page.route('**/api/**', fatalHandler);
        await page.evaluate(() => setView('kingdoms'));
        await page.waitForSelector('.da-map__state--error', { timeout: 12000 });
        const fatalSnap = await mapSnapshot(page);
        check(fatalSnap.fatalText.includes("We couldn't load the academy map data"), 'fatal error: honest error title', fatalSnap.fatalText);
        check(fatalSnap.boardCards.length === 0 && fatalSnap.rows.length === 0, 'fatal error: no placeholder data', { cards: fatalSnap.boardCards.length, rows: fatalSnap.rows.length });
        check(await page.locator('[data-map-retry]').count() === 1, 'fatal error: retry button present');
        await shot(page, 'state-fatal-error-1440-light.png', 'top');
        await page.unroute('**/api/**', fatalHandler);
        await page.locator('[data-map-retry]').click();
        await mapReady(page);
        const recoveredSnap = await mapSnapshot(page);
        check(recoveredSnap.fatalText === '' && recoveredSnap.boardCards.length === 5 && recoveredSnap.alerts.length === 0, 'fatal retry: recovered to real map', {
          fatal: recoveredSnap.fatalText, cards: recoveredSnap.boardCards.length, alerts: recoveredSnap.alerts,
        });
        await shot(page, 'state-fatal-retry-recovered-1440-light.png', 'top');
        results.checks.states = {
          loading: { skeletons: loadingSnap.skeletons, loading: loadingSnap.loading, resolvedCards: loadedSnap.boardCards.length },
          partialError: { alerts: partialSnap.alerts, idiomsRow, recoveredAlerts: partialRecovered.alerts, recoveredIdiomsRow: idiomsRowRecovered },
          fatalError: { fatalText: fatalSnap.fatalText, cards: fatalSnap.boardCards.length, rows: fatalSnap.rows.length, retryPresent: true, recoveredCards: recoveredSnap.boardCards.length },
        };
        results.harnessNotes.push('States scenario deliberately aborts map API requests via Playwright route interception; the resulting net::ERR_FAILED console errors and failed requests recorded under label "states" are harness-induced simulations of partial/fatal API failure, not application errors. Likewise the single 403 console error under label "actual-beginner-gate" is the expected response to the deliberate onboarding-blocked probe.');
      } catch (err) {
        failures.push({ name: 'states scenario crashed', detail: err.stack || err.message });
        console.error('CASE CRASH states:', err && (err.stack || err.message));
        try { await shot(page, '_error-states.png'); } catch (_) {}
      }
      recordDiag(diag);
      await context.close();
    }

    /* ================= 6. File-integrity + Phase 1 baseline hashes ================= */
    {
      const crypto = require('crypto');
      const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
      const baselinePath = path.join(OUT, 'backups', 'baseline-hashes.json');
      const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8').replace(/^\uFEFF/, ''));
      const protectedNow = baseline.protectedFiles.map((p) => {
        const buf = fs.readFileSync(path.join(REPO, p.path));
        return { path: p.path, expected: p.sha256, actual: sha(buf), unchanged: sha(buf) === p.sha256, bytes: buf.length };
      });
      const phase1Now = baseline.phase1VerificationFiles.map((p) => {
        const buf = fs.readFileSync(path.join(REPO, p.path));
        return { path: p.path, expected: p.sha256, actual: sha(buf), unchanged: sha(buf) === p.sha256 };
      });
      const currentCss = fs.readFileSync(path.join(REPO, 'frontend/css/dragon-stitch.css'));
      const cssBackupRel = baseline.backups.find((b) => b.source === 'frontend/css/dragon-stitch.css').backup;
      const cssBackup = fs.readFileSync(path.join(REPO, cssBackupRel));
      const cssPrefixUnchanged = Buffer.compare(currentCss.subarray(0, cssBackup.length), cssBackup) === 0;
      const currentJs = fs.readFileSync(path.join(REPO, 'frontend/js/views-dragon-academy.js'), 'utf8');
      const jsBackupRel = baseline.backups.find((b) => b.source === 'frontend/js/views-dragon-academy.js').backup;
      const jsBackup = fs.readFileSync(path.join(REPO, jsBackupRel), 'utf8');
      const oldStart = jsBackup.indexOf('VIEW_RENDERERS[\'kingdoms\']');
      const oldNext = jsBackup.indexOf('VIEW RENDERERS', oldStart);
      const newStart = currentJs.indexOf('VIEW_RENDERERS[\'kingdoms\']');
      const newNext = currentJs.indexOf('VIEW_RENDERERS[\'adventures\']', newStart);
      // Prefix boundary is the banner comment immediately preceding the kingdoms
      // renderer (part of the allowed kingdoms section), not the renderer line.
      const oldPrefixEnd = jsBackup.lastIndexOf('/*', oldStart);
      const newPrefixEnd = currentJs.lastIndexOf('/*', newStart);
      const jsPrefixSame = oldPrefixEnd > 0 && newPrefixEnd > 0 && jsBackup.slice(0, oldPrefixEnd) === currentJs.slice(0, newPrefixEnd);
      const oldSuffixStart = jsBackup.indexOf('VIEW_RENDERERS[\'adventures\']', oldStart);
      const jsSuffixSame = oldSuffixStart > 0 && newNext > 0 && jsBackup.slice(oldSuffixStart) === currentJs.slice(newNext);
      results.checks.integrity = {
        protectedFiles: protectedNow,
        phase1VerificationFiles: { total: phase1Now.length, unchanged: phase1Now.filter((f) => f.unchanged).length, changed: phase1Now.filter((f) => !f.unchanged) },
        cssBackupBytes: cssBackup.length, currentCssBytes: currentCss.length, cssPrefixUnchanged,
        jsBackupBytes: Buffer.byteLength(jsBackup), currentJsBytes: Buffer.byteLength(currentJs), jsPrefixSame, jsSuffixSame,
      };
      check(protectedNow.every((p) => p.unchanged), 'integrity: protected files unchanged', protectedNow);
      check(phase1Now.every((p) => p.unchanged), 'integrity: Phase 1 evidence unchanged', phase1Now.filter((f) => !f.unchanged));
      check(cssPrefixUnchanged, 'integrity: existing CSS untouched (only appended .da-map styles)', { cssBackupBytes: cssBackup.length, currentCssBytes: currentCss.length });
      check(jsPrefixSame && jsSuffixSame, 'integrity: views-dragon-academy only kingdoms renderer changed', { jsPrefixSame, jsSuffixSame });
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
    matrixCases: Object.keys(results.checks.responsiveTheme || {}).length,
  };
  fs.writeFileSync(path.join(OUT, 'browser-verification.json'), JSON.stringify(results, null, 2), 'utf8');
  console.log(JSON.stringify(results.summary, null, 2));
  if (failures.length) {
    console.log('FAILURES:', JSON.stringify(failures.slice(0, 30), null, 2));
    process.exitCode = 1;
  }
  if (results.consoleErrors.length) console.log('CONSOLE ERRORS:', JSON.stringify(results.consoleErrors.slice(0, 10), null, 2));
  if (results.pageErrors.length) console.log('PAGE ERRORS:', JSON.stringify(results.pageErrors.slice(0, 10), null, 2));
  if (results.failedRequests.length) console.log('FAILED REQUESTS:', JSON.stringify(results.failedRequests.slice(0, 10), null, 2));
}

run().catch((err) => {
  console.error('VERIFICATION SCRIPT CRASH:', err);
  try {
    results.summary = { checksFailed: failures.length, crashed: String(err && err.message) };
    fs.writeFileSync(path.join(OUT, 'browser-verification-partial.json'), JSON.stringify(results, null, 2), 'utf8');
  } catch (_) {}
  process.exit(1);
});
