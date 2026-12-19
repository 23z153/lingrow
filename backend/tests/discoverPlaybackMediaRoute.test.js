'use strict';

const request = require('supertest');
const createApp = require('../src/app');

const app = createApp();

describe('Discover playback media route guard', () => {
  test('missing local /videos asset returns 404 JSON, not SPA HTML', async () => {
    const res = await request(app).get('/videos/reel-e2e-eng-14');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({ error: 'Media not found' });
    expect(String(res.text || '')).not.toMatch(/<!doctype html>/i);
  });

  test('missing local /media asset returns 404 JSON, not SPA HTML', async () => {
    const res = await request(app).get('/media/missing.mp4');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({ error: 'Media not found' });
  });

  test('SPA routes still return HTML', async () => {
    const res = await request(app).get('/some-spa-route');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
  });
});
