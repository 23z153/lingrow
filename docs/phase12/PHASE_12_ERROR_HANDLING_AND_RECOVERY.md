# Phase 12 — Error Handling & Recovery Review

## Finding
Phase 11 added a blanket `unhandledRejection` handler that logged and continued for **every** rejection. Review verdict: it prevents the proven invalid-ObjectId crash class, but it can also mask state-corrupting failures and leaves requests hanging silently.

## New tiered policy (`backend/server.js`)
- **Expected request-scoped errors (`CastError`):** log sanitized message, keep serving. Rationale: a rejected query cannot corrupt process state; targeted 404 guards (Phase 11) already cover the known sites, this is defense-in-depth.
- **Unexpected `unhandledRejection`:** log, then **controlled shutdown** — stop scheduler timers, close HTTP server (drain in-flight, 5s force-exit bound), exit 1. The process supervisor (Docker/systemd) restarts a clean instance instead of serving in unknown state.
- **`uncaughtException`:** log + controlled shutdown exit 1 (state untrusted by definition).
- **Signals:** SIGINT/SIGTERM share the same graceful path (exit 0). Success path unchanged.
- Express sync errors still reach the centralized error middleware in `app.js`; async handlers with try/catch unchanged. Log lines are message-only (300-char cap), no stacks/secrets/user data.

## Subprocess evidence (isolated, real server.js)
| Probe | Outcome |
|---|---|
| Emit CastError-named rejection after readiness | Process **stays up**, readiness still 200 |
| Emit generic Error rejection | Log line `controlled shutdown`, **exit code 1 within 12s** |
| SIGTERM | Phase 10 WSL Linux evidence: exit 0 in ~150ms ×3 rounds (handler shared with new path) |

## Known residual
A rejected promise whose handler never responds leaves that one request hanging until client timeout (Express 4 async limitation); the targeted ID guards prevent the known triggers. A full asyncHandler sweep across all routes is the systematic follow-up (documented, not done here to keep the change minimal). Background jobs already catch/log their own failures and release locks in `finally`.
