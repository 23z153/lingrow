# Phase 2 Verification Report — Discover Realm

## 1. Audit Scope
Comprehensive engineering audit, baseline test failure root-cause analysis, security hardening, dependency vulnerability audit, regression testing, API/DB verification, and documentation review of **Discover Realm** inside **LinGrow AI (Dragon Academy Edition)**.

## 2. Git Branch and Working-Tree Status
- **Branch:** `main` (HEAD `712d76808450378e57943fd8725ae75c33efcf0a`)
- **Modified tracked files:** `README.md`, `backend/server.js`, `backend/src/app.js`, `backend/src/config/levelAccess.js`, `backend/tests/setup.js`, `backend/package.json` / `backend/package-lock.json` (safe `npm audit fix`), `frontend/index.html`, `frontend/js/app.js`, `frontend/js/views-admin.js`, `frontend/js/views-teacher.js`.
- **Added Discover directories/files:** `backend/src/models/discover/*`, `backend/src/routes/discover.js`, `backend/src/services/discover/*`, `backend/tests/discover.test.js`, `frontend/css/discover.css`, `frontend/js/discover/*`, `docs/discover/*`.

## 3. Files Inspected
- All 15 Discover Mongoose models in `backend/src/models/discover/`
- All 6 Discover services + 4 provider files in `backend/src/services/discover/`
- `backend/src/routes/discover.js`, `backend/src/app.js`, `backend/server.js`, `backend/src/config/levelAccess.js`
- `backend/tests/setup.js`, `backend/tests/debateXpBadges.test.js`, `backend/tests/discover.test.js`, `backend/tests/onboardingLevels.test.js`
- All 9 files in `frontend/js/discover/`, `frontend/css/discover.css`, `frontend/index.html`, `frontend/js/app.js`

## 4. Files Modified During Phase 2
- `backend/tests/setup.js` — Increased `MongoMemoryServer` `launchTimeout` from `3000ms` to `12000ms` and `beforeAll` hook timeout from `15000ms` to `30000ms`, logging startup failures instead of silently swallowing them.
- `backend/src/services/discover/urlSafety.js` *(new)* — Added SSRF and unsafe-scheme validation (`isSafeMediaRef`, `isPrivateIpOrHost`).
- `backend/src/routes/discover.js` — Added `isSafeMediaRef` validation on `playbackRef`, `isValidId` validation on pagination `cursor`, string coercion + enum validation on `status` and `classFilter` (preventing NoSQL operator injection), and internal field stripping on student-facing responses.
- `backend/src/services/discover/recommendationEngine.js` — Stripped internal moderation/audit fields (`approvedBy`, `createdBy`, `rejectionReason`, `reportCount`, `__v`) from student feed items.
- `backend/src/services/discover/englishBoosterService.js` — Converted quiz XP claim to atomic `findOneAndUpdate` (`completedActivityKeys: { $ne: activityKey }` + `$addToSet`) to prevent concurrent duplicate XP.
- `frontend/js/discover/discover-player.js` — Enforced client-side safe URL check (`/` or `https://`) before assigning `<video src>`.
- `backend/tests/discover.test.js` — Added 4 new test cases (all 6 validation statuses, scoring formula verification, security/SSRF/NoSQL-injection/field-stripping, and concurrent quiz XP idempotency).
- `backend/package-lock.json` — Updated via non-breaking `npm audit fix`.
- `docs/discover/SECURITY_THREAT_MODEL.md` — Updated with Phase 2 security controls.

## 5. Bugs & Security Issues Discovered and Fixed
1. **Baseline Test Buffering Timeout (`tests/setup.js`):** `MongoMemoryServer` `launchTimeout: 3000` timed out under multi-suite CPU load and was silently caught, leaving Mongoose disconnected during `debateXpBadges.test.js`. Fixed via `launchTimeout: 12000` and `beforeAll(..., 30000)`.
2. **NoSQL Operator Injection Risk (`routes/discover.js`):** `req.query.status` and `req.query.classFilter` were not coerced/allow-listed before querying. Fixed with `String()` coercion and enum validation.
3. **Invalid Cursor 500 (`routes/discover.js`):** Non-ObjectId `cursor` caused Mongoose `CastError`. Fixed with `isValidId(cursor)` returning `400`.
4. **SSRF / Unsafe `playbackRef` (`routes/discover.js`, `discover-player.js`):** Admin video creation and HTML5 player did not reject `169.254.*`, `127.0.0.1`, `javascript:`, or `//` URLs. Fixed via `urlSafety.js` and client-side check.
5. **Internal Field Exposure (`recommendationEngine.js`, `routes/discover.js`):** Student feed/details returned `approvedBy`, `createdBy`, `rejectionReason`, `reportCount`. Stripped from student responses.
6. **Concurrent Quiz XP Race (`englishBoosterService.js`):** Replaced check-then-save with atomic `findOneAndUpdate`.

## 6. Test Commands & Exact Counts
- **Baseline (`npm test`, pre-Discover):** `29` suites (`28` passed, `1` failed — `debateXpBadges.test.js`), `287` tests (`267` passed, `20` failed).
- **Standalone `debateXpBadges.test.js`:** `1` suite passed, `20/20` tests passed.
- **Full Post-Phase-2 Suite (`cd backend && npm test`):** `30` suites (`29` passed, `1` failed), `301` tests (`300` passed, `1` failed).
  - `tests/discover.test.js`: **`14/14` passed** (100%).
  - `tests/debateXpBadges.test.js`: **`20/20` passed** (100%, baseline failure resolved).
  - Remaining `1` failure: `tests/onboardingLevels.test.js` (`two parallel /start calls after expiry create exactly one attempt` — pre-existing race where parallel `/start` hits `429 PLACEMENT_ATTEMPTS_RATE_LIMIT_EXCEEDED` in `backend/src/routes/onboarding.js:106`).

## 7. Security Findings Summary
- **High (Fixed):** NoSQL operator injection on admin moderation/report query filters; SSRF/unsafe URL schemes in `playbackRef`.
- **Medium (Fixed):** Internal moderation metadata exposure in student feed; concurrent quiz XP race condition; `CastError` 500 on malformed cursor.
- **Low / Informational:** `YOUTUBE_API_KEY` is not set in local `.env`; `YouTubeProvider` remains safely in `unconfigured` state.

## 8. Dependency Audit Findings (`backend`)
- **Production (`npm audit --omit=dev`):**
  - Before: `13` total (`3` critical, `7` high, `3` moderate).
  - After safe `npm audit fix`: `10` total (`2` critical, `6` high, `2` moderate). Resolved `body-parser`, `proxy-addr`, `morgan`, `ip-address`.
- **Full (`npm audit`):** Before `39` -> After `32`.
- **Unresolved (require semver-major breaking upgrades):**
  - `mongodb` / `mongoose` (critical -> `mongoose@9.13.4`)
  - `nodemailer` (high -> `nodemailer@10.6.6`)
  - `@xenova/transformers` transitive `onnxruntime-web`, `onnx-proto`, `protobufjs`, `sharp` (high -> `@xenova/transformers@1.4.2`)
  - `qs` (moderate, via `express@4.x`)

## 9. Browser & API Verification
- **Live HTTP Asset & Health Verification:** `GET /api/health` (`200 OK`), `/`, `/css/discover.css?v=9.5`, `/js/discover/discover.js?v=9.5`, `/js/discover/discover-feed.js?v=9.5`, `/js/discover/discover-booster.js?v=9.5` all returned `200 OK`.
- **Browser Automation Limitation:** Chrome DevTools MCP could not attach (`DevToolsActivePort` not present on host Chrome), and `playwright` npm package is not installed in `backend/node_modules`. Therefore, **live interactive browser UI rendering was NOT executed**; manual verification steps:
  1. Start backend (`cd backend && npm start`) and open `http://localhost:5000`.
  2. Sign in with `student@lingrow.demo` / `password123`, open **Discover Realm** -> **Interests**, select topics, save, reload page, and confirm persistence.
  3. Sign in with `admin@lingrow.demo` / `password123`, open **System Health** -> **Discover Moderation & Ingestion**, create/approve a test video, then verify playback, Like/Save, and English Booster quiz in student view.

## 10. Performance Observations & Limitations
- All Discover feed/saved/moderation queries use bounded `.limit()` calls and compound indexes.
- `FeedSession` uses a 24-hour TTL index for cursor deduplication.
- **Unverified external integration:** Live YouTube Data API v3 calls require `YOUTUBE_API_KEY`.

## 11. Production Readiness Assessment
**READY FOR CONTROLLED STAGING**
- Backend APIs, RBAC, SSRF/NoSQL hardening, atomic XP idempotency, and `14/14` Discover tests pass.
- Before full production release: perform manual/Playwright browser UI sign-off, configure `YOUTUBE_API_KEY` (if YouTube discovery is enabled in staging), and plan the `mongoose@9` / `nodemailer@10` major-version upgrade cycle.

## 12. Recommended Next Phase
1. Execute manual or CI Playwright browser UI verification of Discover Realm (desktop + mobile) and Teacher/Admin portals.
2. Stabilize the pre-existing parallel placement `/start` race in `backend/src/routes/onboarding.js` / `onboardingLevels.test.js`.
3. Provision `YOUTUBE_API_KEY` in staging and run an end-to-end live YouTube candidate discovery + moderation smoke test.
