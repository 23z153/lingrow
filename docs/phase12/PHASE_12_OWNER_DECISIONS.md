# Phase 12 — Owner Decisions

Decisions required before production release. Engineering recommendation included for each; none blocks local/staging use.

1. **YouTube Data API key** — *Decision:* obtain a restricted server-side key and set `YOUTUBE_API_KEY` + `DISCOVER_YOUTUBE_DATA_API_ENABLED=true` in deployment env, or explicitly accept RSS-only discovery (quarantine-gated) indefinitely. *Recommendation:* enable in production (unlocks automatic verification of trusted-channel uploads; quota cost is daemon-side only).
2. **Docker runtime proof** — *Decision:* assign an environment with Docker to run the documented build/smoke commands (`PHASE_12_DOCKER_VERIFICATION.md`). *Recommendation:* required before any containerized release.
3. **TLS & proxy topology** — *Decision:* choose proxy (Caddy/nginx/Traefik/cloud LB), domain, `trust proxy` setting, HSTS/CSP posture (CSP needs care due to inline handlers). *Recommendation:* proxy-terminated TLS per `PHASE_12_DEPLOYMENT_ARCHITECTURE.md`.
4. **MongoDB hosting & backup regime** — *Decision:* Atlas vs self-hosted; backup tool (snapshots/mongodump), retention window, restore-drill cadence. *Recommendation:* managed/snapshot backups + quarterly restore drill using the Phase 9 procedure as template.
5. **Data retention & erasure policy** — *Decision:* approve per-class retention (see inventory), erasure workflow incl. backup tombstoning, and assign a human reviewer for minors' learning data. *Recommendation:* adopt the designed workflow; implement erasure endpoint as its own reviewed change.
6. **Release snapshot** — *Decision:* approve committing the accumulated tree (from the hash-verified Phase 12 backup) as the release candidate and re-running `npm test` + staging harness on that commit.
7. **Email/SMTP** — *Decision:* configure SMTP if verification/password mail must deliver in production; otherwise formally accept mock-mode limitation (registration is admin-provisioned, so impact is limited to verification links).
8. **Frontend follow-ups (approved as separate changes):** AbortController render cancellation, httpOnly access-cookie redesign, static asset compression, tutor intent-routing corpus widening measured against a larger labeled set.
9. **Rate-limit posture:** confirm 500/15min auth limit fits expected institutional traffic if ever internet-facing; tighten if public registration opens (currently admin-provisioned only).
