# Deployment Guide — Discover Realm

## Environment Variables
- `YOUTUBE_API_KEY` *(optional)*: Official YouTube Data API v3 key. If unset, YouTube discovery is gracefully disabled and LinGrow/Institution/Creator videos remain operational.
- `DISCOVER_SCHEDULER_ENABLED` *(optional, default `1`)*: Set to `0` to disable background intervals.
- `DISCOVER_DISCOVERY_INTERVAL_MS` *(optional, default `14400000` / 4h)*
- `DISCOVER_AVAILABILITY_INTERVAL_MS` *(optional, default `43200000` / 12h)*

## Local & Docker Startup
- **Local:** `cd backend && npm start` (runs on `http://localhost:5000`).
- **Docker:** `docker compose up --build` (uses existing `mongo`, `ollama`, and `backend` services).
- **Controlled Staging:** Copy `backend/.env.staging.example` to `backend/.env.staging` (supplying a dedicated `lingrow_staging` database URI, unique `JWT_SECRET`, `NODE_ENV=production`, `ALLOW_TEST_REGISTRATION=0`, and optional `YOUTUBE_API_KEY`).

## Release Gate Checklist (Blocks Release If Any Fail)
- **Automated:** Full 30-suite `npm test` passes (`0` failures); `GET /api/health` returns `200`; Playwright browser E2E (`pageErrors: []`).
- **Manual Approval:** Staging secrets isolated from production; `ALLOW_TEST_REGISTRATION=0`; `YOUTUBE_API_KEY` verified (if enabled); rollback tag/commit recorded.
