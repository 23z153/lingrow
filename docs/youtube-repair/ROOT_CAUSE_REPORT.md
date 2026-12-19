# Root Cause Report

## Reported symptom
User reported: "student Reel module currently displays a \"Can't load\" message" after YouTube Data API key was configured and a manual ingestion test fetched 2 YouTube candidates.

## Reproduction attempts (actual running app)
- **App:** `http://127.0.0.1:5000` (local backend restarted after `.env` key/flag were added; PID after restart 80848).
- **Account:** seeded student `student@lingrow.demo` / `password123` (Advanced).
- **Browser:** in-app Chromium, opened `/#discover`, logged in via API token + reload.

### Attempt 1 (live browser)
- URL/hash: `http://127.0.0.1:5000/#discover`
- UI result: Reel shell rendered, 10 reel items, active item playing (`html5`, `playerPlaying: true`), no empty/error state.
- Visible text showed Discover/Reel UI (no "Can't load", no "Couldn't load your Reels").
- Console errors: none.
- Screenshot: `screenshots/reel-loaded-desktop.jpeg`.

### Attempt 2 (direct API)
- `GET /api/v1/discover/feed?limit=10` with valid student Bearer token.
- HTTP **200**.
- Body: `items` length 10, `hasMore:true`, `nextCursor` present, `totalEligible:44`, allocation `interestCount:6 englishCount:4` (60:40), `strictVerifiedShortsOnly:true`.
- No error field.

### Code search for the reported string
- Frontend source contains no `Can't load` string. Reel error UI uses `Couldn't load your Reels` (`frontend/js/discover/discover-feed.js`).
- The only "failed to load" string in Discover JS is `YouTube IFrame API failed to load` in `frontend/js/discover/discover-player.js` (YouTube API script load failure).

## Root cause determination
**No reproducible "Can't load" defect was observed in the current running application.** The feed API and Reel UI both loaded successfully.

### Most likely prior causes (evidence-based, not guessed)
1. **Backend not restarted after `.env` change (resolved before this verification).** The YouTube key/`DISCOVER_YOUTUBE_DATA_API_ENABLED=true` were appended to `backend/.env` at user request; the running backend process had been started earlier and would not see new env until restart. I restarted the backend; after restart `/admin/ingestion/daily-report` reported `youtubeDataApiEnabled:true`.
2. **Stale YouTube ContentSource DB row (resolved).** `discovervideosources` YouTube row was `isActive:false, lastStatus:unconfigured, lastRunAt:null` (seeded before key existed). I updated it to `isActive:true, isConfigured:true, lastStatus:idle`.
3. **User-observed message may have been paraphrased.** The actual code message for feed-load failure is `Couldn't load your Reels`; the user reported `Can't load`.

### What was NOT the cause
- YouTube Data API key validity: confirmed working (`videos.list` for `M7lc1UVf-VE` returned HTTP 200, embeddable true).
- Feed eligibility/quarantine: 2 newly fetched YouTube videos were correctly quarantined/NEEDS_REVIEW and were not shown to students; existing eligible feed still returned 10 items.
- Mongo/auth/feed-session: API returned 200 with valid feed payload.

## Fix applied
No frontend/backend feed-loader code defect was reproducible. Fixes applied were configuration/state reconciliation only:
- `backend/.env`: appended `YOUTUBE_API_KEY=<redacted>` and `DISCOVER_YOUTUBE_DATA_API_ENABLED=true` (did not overwrite existing content; key not printed; file remains gitignored).
- Restarted backend to load env.
- Updated stale `discovervideosources` YouTube row to active/configured/idle.
- Triggered a small controlled ingestion run to confirm end-to-end YouTube discovery (`maxTopics=1,maxPerTopic=2`).

## Regression guard
- Existing full Vitest suite passes (39 files, 372 tests).
- `backend/tests/discoverPhase10.test.js` RSS polling test made env-deterministic by saving/restoring `DISCOVER_YOUTUBE_DATA_API_ENABLED` (the real `.env` key now exists). Assertions unchanged/not weakened.
