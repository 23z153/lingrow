# Phase 11 — Release Readiness Decision

## Decision: **CONDITIONALLY READY**

Core journeys work end-to-end with direct evidence (338/338 tests, 45/45 staging harness, 15 browser journeys, live playback/Ollama/RSS), two P1 security/authorization defects were found and fixed with regression tests, and no P0 defects remain open. The conditions below are owner/deployment decisions and external-credential items — not code failures — which is why this is "conditionally" rather than a clean ready, and why it is not "not ready" either.

## Conditions (owner actions; see PHASE_11_OWNER_ACTIONS.md)
1. **Live YouTube Data API verification** — obtain a restricted server-side key, set `YOUTUBE_API_KEY` + `DISCOVER_YOUTUBE_DATA_API_ENABLED=true`, run the documented live checklist. (Code complete; mock-proven.)
2. **Docker proof** — build/run the image in a Docker-enabled environment (healthcheck, restart, SIGTERM, volumes).
3. **TLS/proxy topology** — terminate HTTPS, set `trust proxy` deliberately, confirm Secure cookies/CORS over TLS.
4. **Retention/erasure policy** — legal/product decision + implementation (no TTLs/erasure endpoint today).
5. **Committed release snapshot** — the entire Phase 8–11 tree is still uncommitted on `712d768…`; cut a reviewed commit from the verified Phase 11 backup point and re-run the suite on that commit.
6. **Email** — configure SMTP if verification mail must actually deliver (mock fallback today).

## Explicitly not claimed
Production readiness, penetration-tested security, live YouTube Data-API verification, Docker-runtime verification, or legal compliance. Passing tests alone were not treated as sufficient — the two P1 defects were found by inspection beyond the green suite, which is exactly the residual risk an independent release review should keep probing.
