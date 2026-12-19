# Phase 11 — Operational Readiness

## Verified locally
- **Startup (production mode):** guards enforce JWT secret + forbid test registration; DB connect with sanitized logs; server listens; scheduler starts only when enabled (NODE_ENV≠test, flag on).
- **Health vs readiness:** `/api/health` liveness (200 even if DB drops — by design), `/api/readiness` 503 when mongoose not connected (verified by killing mongod mid-run, harness).
- **DB fail-fast:** invalid URI in production → exit 1, sanitized fatal log, no listener (harness). Non-prod fallbacks unchanged.
- **Scheduler:** distributed locks per job (ingestion, channel polling, verification sweep) with `init()` ordering; two-process single-owner per job (harness); graceful SIGTERM exit-0 on Linux (Phase 10 audit, WSL) ×3 rounds.
- **Backup/restore:** Phase 11 pre-work backup verified 553/553 (see exec summary); staging backup/restore drill (Phase 9) re-verified inside harness run (counts/indexes/relationships/app read-back on separate recovery DB).
- **Logging:** morgan in prod mode; pipeline errors sanitized (no keys); secret scan of captured logs clean.

## Not verified / deployment-owned
- **Docker:** no Docker on this host — Dockerfile/compose inspected only (non-root user, exec CMD, healthcheck→readiness, `.dockerignore` present since 10D fix). Image build/start must be proven in a Docker-enabled environment.
- **TLS/proxy:** none in repo; deployment must terminate HTTPS, decide `trust proxy`, and confirm Secure-cookie behavior over TLS.
- **Email:** SMTP not configured (mock fallback with dev link in non-prod); live delivery unverified.
- **YouTube Data API:** disabled, no key (owner action documented).
- **Monitoring:** no APM/uptime integration in repo; recommend external checks against `/api/readiness` + log shipping.
- **Atlas/managed Mongo:** not used here (local/MMS only); connection-string handling is code-verified, network restrictions are deployment-owned.

## Runbook pointers
Staging: `docs/deployment/PHASE_9_STAGING_ARCHITECTURE.md`; backup drill: `PHASE_9_BACKUP_RESTORE_DRILL.md`; rollback: Phase 11 preservation snapshot + `git status` comparison in the final report (no destructive commands required).
