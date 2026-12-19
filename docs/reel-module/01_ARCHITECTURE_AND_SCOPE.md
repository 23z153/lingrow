# 01 — Student Reel Module (Discover Realm): Architecture & Scope

**QA date:** 2026-12-17
**Repository:** `C:\Users\HP\Downloads\lingrow-ai-updated (1)`
**Branch:** `security/phase9-staging-operational-readiness`
**HEAD at start:** `712d76808450378e57943fd8725ae75c33efcf0a`
**Backup:** `C:\Users\HP\AppData\Local\Temp\opencode\backups\lingrow-ai-backup-20261217-095952`
(`BACKUP_MANIFEST_SHA256.txt`, 5,205 entries) — taken before any QA code change.
**Runtime:** Node v22.19.0, npm 10.9.3, Express 4.22.3, Mongoose 9.13.4, Vitest 5.1.2.
**Live app:** `http://127.0.0.1:5000` (existing `node server.js`, PID 43012 at start; no duplicate server started).
`GET /api/health` → 200, `GET /api/readiness` → 200 (db `lingrow_ai`).
**Database:** MongoDB `127.0.0.1:27017`, database `lingrow_ai`.

## 1. Scope

End-to-end QA of the Student Reel Module ("Discover Realm") covering:

1. Architecture and route mapping
2. 60:40 Interest/English allocation
3. Content eligibility and validation
4. Real playback (HTML5 video + YouTube IFrame)
5. Student interactions and English Booster
6. Cursor pagination, prefetch and performance
7. Security and cross-student isolation
8. Responsive layout at 5 viewports
9. Accessibility
10. Automated regression (baseline + focused + full suite)
11. Defect remediation with smallest safe change + regression tests

## 2. Architecture Map

### Backend mounting
- `backend/src/routes/discover.js` mounted in `backend/src/app.js` at `/api/v1/discover`.
- Auth gates: `...studentGate` (auth + onboarded student + level gate) on student routes,
  `requireRole('teacher','admin')` on teacher routes and `requireRole('admin')` on admin routes.
- Write endpoints additionally use `writeLimiter`.

### Core services (`backend/src/services/discover/`)
| Concern | File |
|---|---|
| Configuration (ratios, duration bounds, flags) | `discoverConfig.js` |
| 60:40 recommendation engine, cursor/session state | `recommendationEngine.js` |
| Eligibility & publish validation | `videoValidationService.js` |
| YouTube verification & evidence matrix | `youtubeVerificationService.js` |
| Classification | `videoClassificationService.js` |
| Ingestion pipeline / scheduler jobs | `ingestionPipeline.js` |
| English Booster generation | `boosterService.js` (via `getOrCreateBoosterForVideo`) |
| Source providers | `providers/*` (`YouTubeProvider`, `YouTubeRssProvider`, etc.) |

### Models (`backend/src/models/discover/`)
`Video` (`discovervideos`), `VideoPermission`, `VideoInteraction`, `ContentReport`
(`discovercontentreports`), `ContentAuditLog`, `VideoSource`, `TrustedChannel`,
`VideoCandidate`, `VideoValidation`, `VideoClassification`, `UserInterest`,
`LearningProgress`, `LearningActivity`, `FeedSession`, `JobLock`, `TeacherCollection`.

### Frontend (`frontend/js/discover/`, `frontend/css/discover.css`)
| File | Responsibility |
|---|---|
| `discover-feed.js` | Feed shell, tabs (Feed / Interests / Progress & Saved), stage card, allocation pill, rail buttons, nav buttons, keyboard `ArrowUp/ArrowDown` + `j/k`, touch swipe, prefetch |
| `discover-player.js` | `html5_video` `<video>` player and `youtube_iframe` YT IFrame API player with error/fallback states; diagnostic helpers `getPlayerState/getVideoId/playVideo` |
| `discover-booster.js` | English Booster panel: vocabulary (pronounce/save), sentence patterns, speaking, quiz |
| `discover-api.js` | Fetch wrappers for `/api/v1/discover/*` |
| `discover-interests.js` / `discover-progress.js` (related views) | Interests & progress tabs |
| `frontend/css/discover.css` | Reel layout, stage card, side panel, booster cards, responsive breakpoint at 920px |

### API endpoint inventory (38 routes in `backend/src/routes/discover.js`)
- **Student (14):** `GET/PUT /interests`; `GET /feed`, `/saved`, `/progress`; `GET /videos/:id`;
  `POST /videos/:id/interact`, `/save`, `/report`; `DELETE /videos/:id/save`;
  `GET /videos/:id/booster`; `POST /videos/:id/booster/quiz`, `/speaking`, `/vocab-save`.
- **Teacher (3):** `GET/POST /teacher/collections`, `GET /teacher/students-progress`.
- **Admin (21):** candidates, moderation, `videos/create`, approve/reject/review, sources GET/POST,
  channels GET/POST/PATCH/poll, quarantine, verification/run, jobs GET/run,
  reports GET/resolve, interests POST/PATCH, analytics.

## 3. Test Data (isolated fixtures)

All QA data was created through admin APIs or directly in the dev DB under a dedicated namespace:

- **Fixtures:** 20 `reel-e2e-int-*` (Interest) + 14 `reel-e2e-eng-*` (English) + earlier `reel-fix-*` / `reel-badref-safe-*`
  → 38 eligible feed fixtures at start of browser tests.
- **Real playback fixtures added during this QA:**
  - `reel-real-mp4-flower` (Lingrow, admin-created, `playbackType: html5_video`,
    `playbackRef: https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4`, auto-approved).
  - YouTube IFrame fixture `6b2374d806540508759ad27a` (`externalId: M7lc1UVf-VE`,
    `playbackType: youtube_iframe`, `playbackRef: https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?...`,
    inserted directly into `discovervideos` + `discovervideopermissions` because live YouTube approval requires a Data API key).
- **QA students:** `reelqa1@lingrow.demo`, `reelqa2@lingrow.demo` (admin-created, self-onboarded as Intermediate,
  interests `['python']`).
- **DB snapshot after QA:** 64 videos total (44 APPROVED = 43 lingrow + 1 youtube; 15 NEEDS_REVIEW; 5 PENDING),
  2 QA users, 7 OPEN reports, 47 interaction documents.

## 4. Safety / Change Control

- No `git reset`, `git clean`, or `git checkout --` was run.
- Existing tracked modifications in the working tree were left untouched.
- `.env` / credentials were not read into reports or modified.
- No commits, pushes, or deployments were performed.
- Temporary responsive-test harness `frontend/__qa_viewport__.html` was created during testing and deleted afterward.
- Code changes made by QA are limited to `frontend/css/discover.css`, `frontend/js/discover/discover-feed.js`,
  and new tests in `backend/tests/discoverReelUiRegression.test.js` (see report 06).
