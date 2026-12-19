# Phase 10C — YouTube Data API Evidence

## Credential availability (checked without printing values)

- `backend/.env` keys present: MONGO_URI, JWT_SECRET, ACCESS_TOKEN_EXPIRES_IN, REFRESH_TOKEN_EXPIRES_IN_DAYS, PORT, NODE_ENV, FRONTEND_URL, CORS_ORIGIN. **No `YOUTUBE_API_KEY`** (absent, not merely empty). Process env: also absent.
- Result: **live keyed verification NOT TESTED — blocked by missing credentials.** No fake key was generated and no mocked response is presented as live.

## Code inspected

- `providers/YouTubeProvider.js` — `_ytGet` (key from `process.env.YOUTUBE_API_KEY`, `redirect:'error'`, AbortController timeout, quota detection `403 + /quota/i → QUOTA_EXCEEDED`, HTTP status preserved on errors, message passthrough without the URL/key), `getMetadata` (`videos.list?part=snippet,contentDetails,status,player`; strict `embeddable === true`, `privacyStatus`, `channelId`, ISO-8601 duration parse, embed dims).
- `youtubeVerificationService.js` — evidence classification (see matrix in PHASE_10B_VERIFICATION_MATRIX.md) and `verifyYouTubeVideo` (unconfigured/throwing provider → `null` → stays quarantined).
- `ingestionPipeline.js` — verification at RSS ingest + bounded sweep; errors sanitize `key=***`; per-channel failures recorded without aborting other channels; audit entries for publish/quarantine decisions.
- `discoverConfig.js` — `DISCOVER_YOUTUBE_DATA_API_ENABLED` defaults **false** (opt-in preserved).

## Mocked failure-mode tests (labelled MOCKED — `tests/discoverPhase10C.test.js`, 8/8 pass)

| Case | Mocked behavior | Outcome |
|---|---|---|
| 403 quota | error body with quota message | `code=QUOTA_EXCEEDED` |
| 403 / 404 / 429 / 500 / 503 | error status | thrown with `status` preserved; verification → null; no approval |
| Network throw | fetch rejects | propagates; sweep catches → stays quarantined |
| Malformed JSON body | `res.json()` throws | treated as `{}` → no items → null metadata → UNAVAILABLE downstream |
| Timeout | fetch never resolves, aborts at timeout | AbortError raised (60ms test bound), no hang |
| Missing key | provider unconfigured | `verifyYouTubeVideo` → null; sweep skipped safely (0 published) |
| Missing duration/embed in metadata | partial objects | UNKNOWN_DURATION / UNAVAILABLE — never upgraded |

## Live RSS evidence (keyless, real network)

`GET https://www.youtube.com/feeds/videos.xml?channel_id=UC_x5XG1OV2P6uZZ5FSM9Ttw` → HTTP 200, 15 entries parsed (Phase 10). RSS remains discovery-only; it sets no permission flags.

## Owner setup instructions (to enable live verification)

1. Create/select a Google Cloud project; enable **YouTube Data API v3**; create a **Server-side API key** (restrict it to the YouTube Data API; never embed it in frontend code).
2. In the deployment's server environment (never committed): `YOUTUBE_API_KEY=<key>` and `DISCOVER_YOUTUBE_DATA_API_ENABLED=true`.
3. Register trusted channels (`POST /admin/channels`), then `POST /admin/verification/run` or wait for the poll cycle + sweep.
4. Expected first live check: `videos.list` returns 200; duration/embeddable/channel are parsed; a trusted vertical ≤180s video becomes `VERIFIED_YOUTUBE_SHORT` → `APPROVED/PUBLISHED` → strict feed. Quota: each verification costs 1 unit; the sweep is bounded (25/run) — monitor quota in Google Cloud Console.
