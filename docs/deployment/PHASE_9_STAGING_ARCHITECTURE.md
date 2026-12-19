# Phase 9 — Staging Architecture (isolated, production-mode)

## Topology used for the Phase 9 drill

```
Browser (Playwright/Chrome) ──► http://127.0.0.1:5056  (window.LINGROW_API_BASE)
                                      │
                          backend/server.js  (NODE_ENV=production)
                          ├─ Express app (src/app.js): /api/*, static frontend/
                          ├─ Discover scheduler (25s intervals in drill)
                          └─ mongoose 9.13.4 ──► mongodb driver 7.9.1
                                      │
                          MongoMemoryServer (mongod 8.3.16), db: lingrow_staging
```

- **Isolation:** staging DB name is `lingrow_staging` on a throwaway in-memory mongod instance owned by the drill harness. It never points at `lingrow_ai`, Atlas, or any production data. Recovery drill used a second instance with `lingrow_recovery`. Test-suite DB (`lingrow_test`, MMS per file) is separate.
- **Process startup sequence (`server.js`):** dotenv → production guards (JWT_SECRET required; `ALLOW_TEST_REGISTRATION=1` fatal) → `connectDB()` → `app.listen` → `startDiscoverScheduler()`. Shutdown handlers: SIGINT/SIGTERM → `stopDiscoverScheduler()` → `server.close()` → exit 0.
- **Readiness vs liveness:** `GET /api/health` = liveness (also reports Ollama/two-model status). `GET /api/readiness` (added Phase 9) = 200 only when `mongoose.connection.readyState === 1`, else 503 with `ready:false`.
- **Ports:** staging `5056` (documented in `backend/.env.staging.example`; 5060/5061 are WHATWG-forbidden ports and were replaced). Second app process `5057`, recovery app `5058`, invalid-DB probe `5059`. Frontend `api.js` uses same-origin on port 5000; on other ports the drill sets the supported `window.LINGROW_API_BASE` override.
- **Auth/security config in staging:** dedicated ephemeral JWT secret (32 random bytes, never printed/committed), `ALLOW_TEST_REGISTRATION=0` (server also hard-fails if `=1` in production), refresh cookie `HttpOnly; Secure; SameSite=Lax; Path=/api/auth`, CORS allow-list enforced in production (disallowed origins receive no `Access-Control-Allow-Origin`), auth rate-limit 500/15min, global API limit 1500/min.
- **Scheduler:** `DISCOVER_SCHEDULER_ENABLED=1` with 25s discovery/availability intervals for the drill (production defaults 4h/12h). `DiscoverJobLock.init()` awaited before first acquisition; owner = `String(process.pid)`.
- **External services:** Ollama at `127.0.0.1:11434` (offline in this environment → in-process fallback reported by `/api/health`); `YOUTUBE_API_KEY` unset → YouTube provider unconfigured, Lingrow-owned content only. No live YouTube integration is claimed.
- **Alternative topology (not exercised):** `docker-compose.yml` (mongo:7 + backend + ollama) remains the documented container path; Docker was not run in this phase.

## Environment variable contract (staging)

| Variable | Staging value (drill) | Notes |
|---|---|---|
| `NODE_ENV` | `production` | server fails fast without JWT secret |
| `PORT` | `5056` | dedicated staging port |
| `MONGO_URI` / `MONGODB_URI` | MMS URI + `/lingrow_staging` | never `lingrow_ai`/prod |
| `JWT_SECRET` | ephemeral random | never printed or committed |
| `ALLOW_TEST_REGISTRATION` | `0` | `1` is fatal in production |
| `CORS_ORIGIN` / `FRONTEND_URL` | `http://127.0.0.1:5056` | allow-list enforced in prod |
| `DISCOVER_SCHEDULER_ENABLED` | `1` | `0` disables timers |
| `YOUTUBE_API_KEY` | unset | graceful unconfigured mode |
| `ACCESS_TOKEN_EXPIRES_IN` / `REFRESH_TOKEN_EXPIRES_IN_DAYS` | `15m` / `7` | |

Real staging secrets belong in an untracked `.env.staging` (`.env*` is git-ignored; only placeholder `.env.example` is tracked).
