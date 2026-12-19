# Phase 3 Staging Validation Report — Discover Realm

## 1. Phase 3 Objectives
1. Resolve the pre-existing `tests/onboardingLevels.test.js` parallel `/start` `429` race condition.
2. Execute real headless Chrome browser E2E verification across Student, Admin, and Teacher journeys (desktop, tablet, and mobile viewports).
3. Validate `YouTubeProvider` configuration status, unconfigured graceful degradation, and redirect/SSRF hardening.
4. Audit remaining dependency vulnerabilities and verify full backend regression.
5. Prepare and document controlled staging readiness.

## 2. Starting Baseline
- Full backend suite: `30` suites (`29` passed, `1` failed), `301` tests (`300` passed, `1` failed — `onboardingLevels.test.js`).
- Browser E2E: not yet executed (`playwright` not installed).
- `YOUTUBE_API_KEY`: not configured in `backend/.env`.
- Production vulnerabilities (`npm audit --omit=dev`): `10` (`2` critical, `6` high, `2` moderate).

## 3. Onboarding Race Root Cause & Fix
- **Root Cause (`backend/src/routes/onboarding.js`):** In `POST /api/onboarding/placement/start`, two concurrent requests after attempt expiry could both pass Step 3 (`activeAttempt` check) before either inserted the new attempt. Request 1 then created the 2nd attempt in the 24h window, causing Request 2 to hit Step 4 (`attemptsLast24h >= 2`) and return `429 PLACEMENT_ATTEMPTS_RATE_LIMIT_EXCEEDED` instead of reaching Step 5's `11000` duplicate-key handler.
- **Fix:** Extracted `buildResumedAttemptPayload(attempt)` and added a concurrent-active re-check inside Step 4 (`if (attemptsLast24h >= 2)`): if an active unexpired, unsubmitted attempt exists for the user, it is resumed (`200`, `resumed: true`) rather than falsely rate-limited. Genuine 3rd attempts after 2 expired/submitted attempts still receive `429`.
- **Concurrency Test Results:**
  - Added 5-way parallel `/start` test in `backend/tests/onboardingLevels.test.js`.
  - Executed `tests/onboardingLevels.test.js` **3 consecutive times**: `50/50` passed on all 3 runs (`150/150`).

## 4. Browser Environment & Journeys Tested
- **Setup:** Added `playwright-core` to `backend/package.json` `devDependencies` (zero production dependency changes) using local Google Chrome (`C:\Program Files\Google\Chrome\Application\chrome.exe`) against an isolated in-memory test server (`127.0.0.1:5055`).
- **Journeys Verified (`pageErrors: []`, `nonMediaConsoleErrors: []`):**
  - **Student:** Login -> Discover Realm -> Interests (`Artificial Intelligence`, `Python`) -> Save -> Page Reload -> Persistence verified -> Vertical feed (`Approved AI Short #3` -> Next -> `Approved AI Short #1`) -> Like & Save -> English Booster (`+ Save Word`, Quiz `+20 XP`, Replay Quiz `Completed` with 0 duplicate XP) -> Progress & Saved tab.
  - **Responsive Viewports:** Desktop (`1280x800`), Tablet (`768x1024`, stage card width `744px`), Mobile (`390x844`, stage card width `366px`).
  - **Admin:** Login -> System Health -> Discover Moderation queue (`Pending Moderation Short` visible) -> Approve (`200 OK`).
  - **Teacher:** Login -> Class Overview -> Discover Class Collections & Student Progress (`Browser Student` visible).
- **Bug Found & Fixed During Browser E2E:** `frontend/js/discover/discover-feed.js` accessed `e.currentTarget.classList` after `await`, which is `null` in browsers post-dispatch. Captured `const btn = e.currentTarget;` before `await`.
- **Screenshot Artifacts (Scratch):** `e2e-student-desktop.png`, `e2e-student-mobile.png`, `e2e-admin.png`, `e2e-teacher.png`.

## 5. YouTube Provider Verification
- `YOUTUBE_API_KEY` is **not configured** in `backend/.env` (`YOUTUBE_API_KEY_CONFIGURED: false`).
- `YouTubeProvider` (`backend/src/services/discover/providers/YouTubeProvider.js`) hardcodes `https://www.googleapis.com/youtube/v3` with `redirect: 'error'` and 8s `AbortController` timeout.
- Verified unconfigured graceful degradation (`lastStatus: 'unconfigured'`), mocked discovery, `QUOTA_EXCEEDED` handling, and LinGrow-owned content feed operation. Live YouTube Data API calls remain untested until a key is provisioned in staging.

## 6. Dependency Audit (`npm audit --omit=dev`)
- **Count:** `10` total (`2` critical, `6` high, `2` moderate) — unchanged after adding `playwright-core` as a `devDependency`.
- **Unresolved Paths (all require semver-major upgrades):**
  - `mongodb` / `mongoose` (critical -> `mongoose@9.13.4`)
  - `nodemailer` (high -> `nodemailer@10.6.6`)
  - `@xenova/transformers` -> `onnxruntime-web`, `onnx-proto`, `protobufjs`, `sharp` (high -> `@xenova/transformers@1.4.2`)
  - `qs` (moderate, via `express@4.x`)

## 7. Security Regression Results
- Enhanced `backend/src/services/discover/urlSafety.js` (`isSafeMediaRef`, `isPrivateIpOrHost`) to block IPv6 loopback/link-local/ULA (`::1`, `fe80:`, `fc/fd`), IPv4-mapped IPv6 (`::ffff:127.0.0.1`), integer/hex IP representations (`2130706433`), embedded URL credentials, `//`, `/\`, and `javascript:`/`data:` schemes.
- Added atomic `findOneAndUpdate` upserts for `getOrCreateBoosterForVideo` and `getOrCreateUserProgress` in `backend/src/services/discover/englishBoosterService.js` so concurrent quiz submissions never fail with `E11000` or award duplicate XP.
- `tests/discover.test.js` passed **3 consecutive runs** (`14/14` each run, `42/42` total).

## 8. Full Test Suite Results
- **Full 30-Suite Run (`task-458`):** `29/30` suites passed, `300/302` tests passed.
  - `tests/onboardingLevels.test.js`: **PASS (`50/50`)**
  - `tests/discover.test.js`: **PASS (`14/14`)**
  - `tests/debateXpBadges.test.js`: **PASS (`20/20`)**
  - `tests/adminGrammarImport.test.js` hit a transient Windows `listen EACCES: permission denied 0.0.0.0:53771` in `MongoMemoryServer.create`; fixed `backend/tests/setup.js` to bind `ip: '127.0.0.1'` with 1 retry, and `tests/adminGrammarImport.test.js` passed **`2/2`** (`task-465`).

## 9. Staging Configuration & Remaining Limitations
- **Staging Ready:** Node `v22.19.0`, `MONGO_URI` (Atlas/local), `JWT_SECRET`, `CORS_ORIGIN`, `DISCOVER_SCHEDULER_ENABLED=1`, `YOUTUBE_API_KEY` (optional — Discover runs with LinGrow/Institution content when unset).
- **Limitations:** Live `YOUTUBE_API_KEY` discovery not tested; 10 semver-major production vulnerabilities remain in `mongoose`/`nodemailer`/`@xenova/transformers`/`qs`.

## 10. Final Recommendation
**READY FOR CONTROLLED STAGING** — Deploy to a controlled staging environment, provision `YOUTUBE_API_KEY` to run a live YouTube ingestion smoke test, and schedule a separate major-version dependency upgrade sprint (`mongoose@9`, `nodemailer@10`).
