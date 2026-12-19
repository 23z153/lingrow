'use strict';

/**
 * Regression guards for the Discover Reels UI upgrade.
 *
 * DEF-R1: Reel feed must be a full-screen vertical 9:16 scroll-snap experience
 *         with no classroom side panel / booster UI on the viewing surface.
 * DEF-R2: Like / Save / Mute controls expose and update aria-pressed.
 * DEF-R3: Discover admin create rejects non-numeric durationSeconds.
 * DEF-R4: Vertical feed navigation (wheel, touch, keyboard, Space) and
 *         single-active-player / cleanup lifecycle.
 * DEF-R5: Infinite loading uses cursor pagination, dedupes by id, guards
 *         against duplicate in-flight pagination requests and stale responses.
 * DEF-R6: Player reports actual playback (state 1) separately from cueing.
 */

const fs = require('fs');
const path = require('path');
const request = require('supertest');
const createApp = require('../src/app');
const { createTestUser } = require('./helpers/createUser');

const app = createApp();
const FE = path.join(__dirname, '..', '..', 'frontend');
const css = fs.readFileSync(path.join(FE, 'css', 'discover.css'), 'utf8');
const feedJs = fs.readFileSync(path.join(FE, 'js', 'discover', 'discover-feed.js'), 'utf8');
const playerJs = fs.readFileSync(path.join(FE, 'js', 'discover', 'discover-player.js'), 'utf8');
const shellJs = fs.readFileSync(path.join(FE, 'js', 'discover', 'discover.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(FE, 'index.html'), 'utf8');

describe('Discover Reels UI regressions', () => {
  test('DEF-R1: reel mode is full-screen vertical 9:16 with scroll snap', () => {
    expect(css).toMatch(/\.view\.view--reel\s*\{[^}]*padding:\s*0;[^}]*overflow:\s*hidden;/);
    expect(css).toMatch(/\.reel-feed\s*\{[^}]*overflow-y:\s*auto;[^}]*scroll-snap-type:\s*y mandatory;/);
    expect(css).toMatch(/\.reel-item\s*\{[^}]*scroll-snap-align:\s*start;[^}]*scroll-snap-stop:\s*always;/);
    expect(css).toMatch(/\.reel-stage\s*\{[^}]*aspect-ratio:\s*9 \/ 16;/);
    expect(css).toMatch(/\.reel-bottom-overlay\s*\{/);
    expect(css).toMatch(/\.reel-actions\s*\{/);
    expect(css).toMatch(/\.reel-empty\s*\{/);
    expect(css).toMatch(/\.reel-skeleton-shimmer\s*\{/);
    /* The legacy two-column classroom grid must be gone. */
    expect(css).not.toMatch(/\.discover-feed-layout/);
    expect(css).not.toMatch(/\.discover-side-panel/);
    expect(css).not.toMatch(/\.discover-stage-card/);
  });

  test('DEF-R1: Reel viewing surface removes classroom / booster UI', () => {
    expect(feedJs).not.toMatch(/Open English Booster/i);
    expect(feedJs).not.toMatch(/renderBoosterPanel/);
    expect(feedJs).not.toMatch(/discover-booster-panel/);
    expect(feedJs).not.toMatch(/booster\/quiz|booster\/speaking|vocab-save/);
    expect(feedJs).not.toMatch(/discover-side-panel/);
    expect(feedJs).not.toMatch(/discover-feed-layout/);
    expect(feedJs).not.toMatch(/quiz-option|speaking-form|grammar-exercise|worksheet/i);
    /* Backend booster APIs and independent modules remain available. */
    expect(fs.existsSync(path.join(FE, 'js', 'discover', 'discover-booster.js'))).toBe(true);
    expect(indexHtml).toMatch(/discover\/discover-booster\.js/);
  });

  test('DEF-R2: Like/Save/Mute buttons expose and update aria-pressed', () => {
    expect(feedJs).toMatch(/data-reel-action="like"[^>]*aria-pressed="\$\{liked\}"/);
    expect(feedJs).toMatch(/data-reel-action="save"[^>]*aria-pressed="\$\{saved\}"/);
    expect(feedJs).toMatch(/data-reel-action="mute"[^>]*aria-pressed="\$\{s\.muted\}"/);
    expect(feedJs).toMatch(/btn\.setAttribute\('aria-pressed',\s*String\(active\)\)/);
    expect(feedJs).toMatch(/btn\.setAttribute\('aria-pressed',\s*String\(s\.muted\)\)/);
  });

  test('DEF-R4: wheel, touch, keyboard and Space navigation with cleanup', () => {
    expect(feedJs).toMatch(/addEventListener\(type,\s*fn,\s*options\)/);
    expect(feedJs).toMatch(/'wheel'/);
    expect(feedJs).toMatch(/'touchstart'/);
    expect(feedJs).toMatch(/'touchend'/);
    expect(feedJs).toMatch(/'keydown'/);
    expect(feedJs).toMatch(/e\.key === 'ArrowDown'/);
    expect(feedJs).toMatch(/e\.key === 'ArrowUp'/);
    expect(feedJs).toMatch(/e\.key === ' ' \|\| e\.code === 'Space'/);
    expect(feedJs).toMatch(/togglePlay\(\)/);
    expect(feedJs).toMatch(/typeof IntersectionObserver !== 'function'/);
    expect(feedJs).toMatch(/new IntersectionObserver/);
    expect(feedJs).toMatch(/observer\.disconnect\(\)/);
    expect(feedJs).toMatch(/removeEventListener/);
    expect(shellJs).toMatch(/window\.LinGrowDiscover\.cleanup = cleanupDiscover/);
  });

  test('DEF-R4: only one active player exists and previous playback is released', () => {
    /* One render site; it always runs cleanupPlayer first. */
    expect((feedJs.match(/renderPlayer\(/g) || []).length).toBe(1);
    expect(feedJs).toMatch(/function setActiveIndex[\s\S]*?cleanupPlayer\(\)[\s\S]*?renderPlayer\(/);
    expect(feedJs).toMatch(/player\.cleanupPlayer\(\)/);
    expect(playerJs).toMatch(/function cleanupPlayer\(\)/);
    expect(playerJs).toMatch(/stopVideo\(\)/);
    expect(playerJs).toMatch(/player\.destroy\(\)/);
    expect(playerJs).toMatch(/renderSeq/);
    expect(feedJs).toMatch(/setActiveIndex\(s,\s*0,\s*\{\s*force:\s*true/);
  });

  test('DEF-R5: infinite loading uses safe cursor pagination and dedupe', () => {
    expect(feedJs).toMatch(/const BATCH_SIZE = 10;/);
    expect(feedJs).toMatch(/getFeed\(\{\s*limit:\s*BATCH_SIZE,\s*cursor(?:\s*,\s*signal:[^}]+)?\s*\}\)/);
    expect(feedJs).toMatch(/if \(s\.loadingMore\) return s\.loadMorePromise/);
    expect(feedJs).toMatch(/s\.token !== token \|\| s\.token !== feedSeq/);
    expect(feedJs).toMatch(/if \(s\.byId\.has\(id\)\) continue;/);
    expect(feedJs).toMatch(/s\.nextCursor = more\.nextCursor \|\| null;/);
    expect(feedJs).toMatch(/s\.hasMore = Boolean\(more\.hasMore\)/);
    expect(feedJs).toMatch(/s\.loadMoreFailed = true/);
    expect(feedJs).toMatch(/data-reel-retry="more"/);
    expect(feedJs).not.toMatch(/limit:\s*(100|200|500|1000)\b/);
  });

  test('DEF-R6: player distinguishes actual playback from cueing/buffering', () => {
    expect(playerJs).toMatch(/playing:\s*data === 1,/);
    expect(playerJs).toMatch(/buffering:\s*data === 3,/);
    expect(playerJs).toMatch(/cued:\s*data === 5 \|\| data === -1,/);
    expect(playerJs).toMatch(/return state === 1;/);
    expect(playerJs).toMatch(/notifyState\(\{\s*ready:\s*true,\s*playing:\s*false,\s*cued:\s*true\s*\}\)/);
  });

  test('Shell hides the floating chatbot while the immersive reel is active', () => {
    expect(css).toMatch(/body\.discover-reel-active #global-chatbot-fab\s*\{\s*display:\s*none !important;/);
    expect(feedJs).toMatch(/discover-reel-active/);
    expect(feedJs).toMatch(/view--reel/);
  });
});

describe('DEF-R3: Discover admin create rejects non-numeric durationSeconds', () => {
  test('object operator payload returns 400 instead of 500', async () => {
    const admin = await createTestUser({ role: 'admin', onboardingCompleted: true });
    const res = await request(app)
      .post('/api/v1/discover/admin/videos/create')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        sourceType: 'lingrow',
        externalId: `def-r3-${Date.now()}`,
        playbackRef: '/videos/def-r3.mp4',
        title: 'Bad duration payload',
        durationSeconds: { $gt: 5 },
      });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/durationSeconds must be a number/);
  });
});
