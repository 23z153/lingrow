# Architecture — Discover Realm

## Integration with Existing Dragon Academy
Discover Realm is implemented natively inside the existing Node.js/Express + MongoDB/Mongoose + Vanilla JS Dragon Academy application:
- **Backend Entry & Routing:** Mounted at `/api/v1/discover` in `backend/src/app.js`, reusing `requireAuth`, `requireRole`, `requireOnboarded`, and `requireModuleAccess('discover')`.
- **Scheduler Lifecycle:** `startDiscoverScheduler()` and `stopDiscoverScheduler()` are wired into `backend/server.js` with graceful `SIGINT`/`SIGTERM` shutdown.
- **AI Reuse:** `videoClassificationService.js` uses deterministic rules first and optionally calls `ollamaClient.chatCompletion()` with timeouts and JSON validation.
- **Progression Reuse:** `englishBoosterService.js` awards XP via `progressService.awardXP()`, records completions via `progressionEngine.recordActivityCompletion()`, and links saved words to `VocabWord`/`VocabProgress`.
- **Frontend:** Vanilla JS modules under `frontend/js/discover/` and `frontend/css/discover.css` loaded by `frontend/index.html` and registered in `VIEW_RENDERERS['discover']` (`frontend/js/app.js`).
