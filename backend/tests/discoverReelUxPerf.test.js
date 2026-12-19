'use strict';

/**
 * Regression guards for the Reel UX/performance upgrade:
 * - Back navigation, share action, tap-to-toggle, prefetch window.
 * - Bounded poster window + single preload node discipline.
 * - AbortController plumbing for obsolete feed requests.
 * - Feed query index for the student candidate query.
 */

const fs = require('fs');
const path = require('path');
const Video = require('../src/models/discover/Video');

const FE = path.join(__dirname, '..', '..', 'frontend');
const feedJs = fs.readFileSync(path.join(FE, 'js', 'discover', 'discover-feed.js'), 'utf8');
const apiJs = fs.readFileSync(path.join(FE, 'js', 'api.js'), 'utf8');
const discoverApiJs = fs.readFileSync(path.join(FE, 'js', 'discover', 'discover-api.js'), 'utf8');
const shellJs = fs.readFileSync(path.join(FE, 'js', 'discover', 'discover.js'), 'utf8');
const css = fs.readFileSync(path.join(FE, 'css', 'discover.css'), 'utf8');

describe('Reel UX/performance guards', () => {
  test('back button returns to dashboard', () => {
    expect(shellJs).toMatch(/discover-back-btn/);
    expect(shellJs).toMatch(/window\.setView\('dashboard'\)/);
    expect(css).toMatch(/\.discover-back-btn\s*\{/);
  });

  test('share action uses native share/clipboard without fake engagement', () => {
    expect(feedJs).toMatch(/data-reel-action="share"/);
    expect(feedJs).toMatch(/navigator\.share/);
    expect(feedJs).toMatch(/navigator\.clipboard\.writeText/);
    expect(feedJs).toMatch(/handleShare\(s, video\)/);
  });

  test('tap on stage toggles play; buttons excluded', () => {
    expect(feedJs).toMatch(/target\.closest\('\.reel-stage'\)/);
    expect(feedJs).toMatch(/!target\.closest\('button, a'\)/);
    expect(feedJs).toMatch(/player\.togglePlay\(\)/);
  });

  test('rolling prefetch window: next media metadata only, following poster only, YT preconnect once', () => {
    expect(feedJs).toMatch(/function preparePrefetchWindow/);
    expect(feedJs).toMatch(/v\.preload = 'metadata'/);
    expect(feedJs).toMatch(/link\.rel = 'preload'/);
    expect(feedJs).toMatch(/rel = 'preconnect'/);
    expect(feedJs).toMatch(/ytPreconnected/);
    expect(feedJs).toMatch(/clearPreloads\(s\)/);
    /* Prefetch must not create extra players. */
    const prefetchBlock = feedJs.slice(feedJs.indexOf('function preparePrefetchWindow'), feedJs.indexOf('function prunePosterWindow'));
    expect(prefetchBlock).not.toMatch(/renderPlayer/);
    expect(prefetchBlock).not.toMatch(/new YT\.Player/);
  });

  test('poster window bounds retained bitmaps and restores near reels', () => {
    expect(feedJs).toMatch(/function prunePosterWindow/);
    expect(feedJs).toMatch(/img\.dataset\.thumb/);
    expect(feedJs).toMatch(/removeAttribute\('src'\)/);
  });

  test('feed requests are abortable and stale aborts are ignored', () => {
    expect(apiJs).toMatch(/options && options\.signal/);
    expect(discoverApiJs).toMatch(/signal = null/);
    expect(feedJs).toMatch(/new AbortController\(\)/);
    expect(feedJs).toMatch(/s\.abort\.abort\(\)/);
    expect(feedJs).toMatch(/err\.name === 'AbortError'/);
    expect(feedJs).toMatch(/getFeed\(\{ limit: BATCH_SIZE, cursor, signal:/);
  });

  test('single renderPlayer call site retained', () => {
    expect((feedJs.match(/renderPlayer\(/g) || []).length).toBe(1);
  });

  test('reel starts unmuted with browser-policy muted fallback synced to UI', () => {
    expect(feedJs).toMatch(/muted: false, \/\/ start unmuted/);
    expect(feedJs).toMatch(/patch\.mutedFallback/);
    expect(feedJs).toMatch(/function syncMuteButtons/);
    const playerJs = fs.readFileSync(path.join(FE, 'js', 'discover', 'discover-player.js'), 'utf8');
    expect(playerJs).toMatch(/mutedFallback: true/);
  });

  test('feed candidate query has a supporting compound index', () => {
    const idx = Video.schema.indexes().map(([keys]) => Object.keys(keys).join(','));
    expect(idx).toContain('status,language,pipelineStatus,publishedAt');
  });
});
