'use strict';
const request = require('supertest');
const createApp = require('../src/app');
const app = createApp();

describe('Phase 10D frontend view-switch race regression (static guards)', () => {
  test('serves app.js with generation-token serialized setView and loader paint guard', async () => {
    const res = await request(app).get('/js/app.js');
    expect(res.status).toBe(200);
    // Generation token + serialized render queue (stale renderers dropped).
    expect(res.text).toContain('_viewSeq');
    expect(res.text).toContain('_viewRenderPromise');
    // Loader wipe suppressed once the renderer has painted.
    expect(res.text).toContain('initialMountHTML');
    // Logout invalidates queued renders.
    expect(res.text).toMatch(/async function logout\(\)\s*\{[^}]*_viewSeq/s);
  });
});
