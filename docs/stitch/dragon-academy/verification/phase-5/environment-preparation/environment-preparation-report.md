# Phase 5 — Browser Environment Preparation Report

## Status
**BROWSER ENVIRONMENT READY**

This is environment preparation only (not Phase 5 verification).

## 1. Baseline (before any action)

- **Branch:** `ui-redesign/dragon-map-shell`
- **HEAD:** `16d6a922648cee2d8e1eaebb0df7be50e80e0da2`
- **Initial `git status --short`:**
```
 M frontend/index.html
 M frontend/js/map-home.js
 M frontend/js/views-dragon-academy.js
 M frontend/js/views-simulator.js
 M frontend/js/views-student.js
 M frontend/js/views-world-stage.js
?? docs/stitch/
?? frontend/css/dragon-stitch.css
?? frontend/img/stitch/
?? opencode.jsonc
```

### Baseline hashes (SHA-256)
| File | Bytes | SHA-256 |
|---|---:|---|
| `frontend/js/views-world-stage.js` | 57711 | `735CF05C052517A2A0467ABAC0872E9A02CB0F53C8EF30D5FCC33A97EBA18F49` |
| `frontend/css/dragon-stitch.css` | 135943 | `65860C54CDCE68E8DBD91DC2432F1B77B65636139E76A9F9A4618A1299F45164` |
| `frontend/index.html` | 7589 | `C654900BB441843DE72F4E5485FD82F0D41E1EB6317B2DB86611020B44741334` |
| `frontend/js/map-home.js` | 59153 | `F12946772A0B0233BF5F6D2A3C3ABF975B737E7E3593682B73D235F9B7C0B645` |
| `frontend/js/views-dragon-academy.js` | 172135 | `F888BE2C24C8B134AB9760B59CB5F3C07DC78DF1D9045A9F43174A973AD412FE` |
| `frontend/js/views-student.js` | 309799 | `5EDEF566B040C7D07471103C422065116223C69432E6D51FCF5CB7D33315A322` |
| `frontend/js/views-simulator.js` | 58510 | `5F07714739F9A2A6EA73AB7F7BE0BB6C5362BE97531E803FF465C7EF53A747F0` |
| `backend/src/routes/worldStage.js` | 12475 | `F68764D5916ABD827D2033E9A4999717D003CE45FBF6D3F9AA1ECDCED68D5C20` |
| `backend/src/services/worldStageEngine.js` | 18510 | `EC383C0BCF8D04AF57CB7CD9B51A3F76DF5FA039AB89F11249EA7542757D1EED` |
| `backend/src/services/performanceEvaluator.js` | 9184 | `C97949BA0CB8F5D81D50456C48A8BCD9E6444FA2CC2E1828551423A35E06B10F` |
| `frontend/js/speech.js` | 19619 | `B301855DC6434020B3E28F4EA40EE453EEA6BCF1F1B68ECF5ABE8E9995C0DFDF` |
| `frontend/js/mic-ui.js` | 5953 | `8EEA74BAD792F4C9B5CA76792EB52A3303DF371E2A2F56C703DD8557FBB88DF2` |

## 2. Tooling inspection

| Item | Result |
|---|---|
| Python | `Python 3.10.11` |
| Playwright (Python package) | `playwright 1.65.2` (`pip show`; importable) |
| Playwright executable | `C:\Users\HP\AppData\Local\Programs\Python\Python310\Scripts\playwright.exe` |
| Node.js | `v22.19.0` |
| npm | `10.9.3` |
| Playwright browser binaries (found) | `%LOCALAPPDATA%\ms-playwright\`: `.links`, `chromium-1255`, `chromium-1260`, `chromium_headless_shell-1255`, `chromium_headless_shell-1260`, `ffmpeg-1013`, `winldd-1007` |
| System Chrome/Edge on PATH | Not found (`msedge`/`chrome` not on PATH) |
| In-repo Playwright config | None found |
| Node Playwright package in project | Not installed locally |

**No browser/tooling installation performed.** Existing Python Playwright + existing Chromium binaries were sufficient.

## 3. Browser readiness (smoke)

- Command (read-only smoke, no app source changes): Python Playwright `chromium.launch(headless=True)` -> `page.goto('http://127.0.0.1:5000/', wait_until='load')` (about:blank smoke also passed before app start).
- Result: **LAUNCH_OK** / page load **200**.
- URL: `http://127.0.0.1:5000/`
- Title: `LinGrow AI: Dragon Academy — Train Your Mind. Awaken Your Dragon. Master English.`
- Login/app container present: `true`
- Console errors: `[]`
- Page errors: `[]`
- Screenshot (evidence): `docs/stitch/dragon-academy/verification/phase-5/environment-preparation/frontend-load.png`
- No microphone permission requested. No World Stage session created.

## 4. MongoDB readiness

- Check: TCP connect to `127.0.0.1:27017` — **MONGO_UP** (already running; not restarted).

## 5. Backend readiness

- `backend/.env` present: **yes** (keys observed, values redacted): `MONGO_URI, JWT_SECRET, ACCESS_TOKEN_EXPIRES_IN, REFRESH_TOKEN_EXPIRES_IN_DAYS, PORT, NODE_ENV, FRONTEND_URL, CORS_ORIGIN, YOUTUBE_API_KEY, DISCOVER_YOUTUBE_DATA_API_ENABLED`.
- Existing start scripts (`backend/package.json`): `start=node server.js`, `dev=nodemon server.js` (plus seed/test/import scripts not used).
- Backend was not running on port 5000 initially.
- Started using existing command: `npm start` (workdir `backend/`, background). PID 23504 (shell `sh_2a9a3aa3f001d0DKFs826SL1Kf`).
- Startup log (redacted/safe): DB connected to local MongoDB `lingrow_ai`; server running on `http://0.0.0.0:5000` (`http://localhost:5000`). Pre-existing warning: `@xenova/transformers` missing (local STT preload). Pre-existing startup scheduler log: `speakingVolcanoScheduler Daily sweep complete: checked=3, scraped=0, created=0` (normal startup behavior; no records created by this task).
- Health check (inspected implementation before calling; read-only): `GET /api/health` -> **200** `{"ok":true,"service":"lingrow-ai-backend"}`.
- Readiness check (inspected implementation before calling; read-only DB state): `GET /api/readiness` -> **200** `{"ready":true,"database":"lingrow_ai","state":1,...}`.
- Backend not exposed publicly by this task; no config changed.

## 6. Frontend readiness

- Frontend served by existing backend static serving (`backend/src/app.js` serves `frontend/` and `index.html` fallback) — no new framework/build system.
- `GET http://127.0.0.1:5000/` -> **200**, HTML length 7579, contains app/login markup.
- Browser navigation confirmed (see §3).

## 7. Demo-account readiness (redacted)

- Demo accounts are documented in `README.md` (credentials not printed here).
- Read-only auth check performed against existing documented Advanced student demo account via `POST /api/auth/login` (localhost). Result: **authenticated** (role=`student`, level=`Advanced`, token returned). No account created/reset.
- Side effect note: normal login issues an auth token/session as part of existing auth flow; no World Stage session created; no account/profile data changed intentionally.

## 8. Commands executed (no secrets)

- `git branch --show-current`, `git rev-parse HEAD`, `git status --short`
- Baseline hash script (Node, SHA-256 over listed files)
- `python --version`, `python -m pip show playwright`, `where.exe playwright`
- `node --version`, `npm --version`
- `Get-ChildItem $env:LOCALAPPDATA\ms-playwright`
- Playwright launch smoke (Python, `about:blank` then `http://127.0.0.1:5000/`)
- Mongo TCP connect check (`127.0.0.1:27017`)
- Backend `.env` key-name inspection (values redacted)
- `npm start` in `backend/` (background)
- `GET /api/health`, `GET /api/readiness`, `GET /`
- Redacted demo-account login check (credentials not printed)

## 9. Errors / blockers

- No blocking errors. Pre-existing warnings observed (not caused by this task): missing `@xenova/transformers` for local STT preload; Mongoose deprecation warning seen in earlier test runs (not in this startup). 
- `msedge`/`chrome` not on PATH, but existing Playwright Chromium binaries were available and worked.

## 10. Final integrity

- **Final `git status --short`:** identical to initial (see below).
- **Final hashes:** identical to baseline for all tracked source files checked (see table in §1; recomputed after checks).
- No application source file changed.
- No application dependency or lockfile changed.
- No database content modified by this task (Mongo was already running; startup scheduler reported 0 created; login is normal auth flow; no World Stage session created).
- No World Stage session created.
- No microphone accessed.
- No commit created.

### Final `git status --short`
```
 M frontend/index.html
 M frontend/js/map-home.js
 M frontend/js/views-dragon-academy.js
 M frontend/js/views-simulator.js
 M frontend/js/views-student.js
 M frontend/js/views-world-stage.js
?? docs/stitch/
?? frontend/css/dragon-stitch.css
?? frontend/img/stitch/
?? opencode.jsonc
```

## Final decision
**BROWSER ENVIRONMENT READY**

Browser (Playwright Python 1.65.2 + existing Chromium), frontend (localhost:5000), backend (health/readiness OK), MongoDB (127.0.0.1:27017), and approved documented demo authentication are ready. This is not Phase 5 verification.
