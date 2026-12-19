# Phase 11 — Owner Actions

Ordered by release impact. None require code changes beyond item 4/5 decisions already implemented as documented options.

1. **YouTube Data API key (enables live verification):** create/select a Google Cloud project, enable YouTube Data API v3, create a server-restricted API key. Set deployment env: `YOUTUBE_API_KEY=…`, `DISCOVER_YOUTUBE_DATA_API_ENABLED=true`. Then run: register a trusted channel → poll → `POST /admin/verification/run` → confirm a video reaches `VERIFIED_YOUTUBE_SHORT`/`VERIFIED_SHORT_FORM_LEARNING_VIDEO` → `PUBLISHED` → strict feed. Never expose the key client-side.
2. **Docker proof:** in a Docker-enabled environment: `docker compose build && docker compose up` (mongo+backend; ollama service optional/skippable on GPU-less hosts), verify `/api/readiness`, restart behavior, SIGTERM exit-0, and that the image contains no `.env` (`.dockerignore` in place).
3. **TLS/proxy:** terminate HTTPS at your chosen proxy/LB; set `trust proxy` to match (rate-limit keying depends on it); verify `Secure` refresh cookies and CORS allow-list over TLS; confirm MongoDB is not publicly exposed (compose keeps it internal).
4. **Data retention & erasure (legal/product):** decide retention periods for tutor messages/memories, speech transcripts, attempts; implement erasure endpoint/TTLs; assign a human reviewer. (Today: user-deletable tutor data only.)
5. **Release snapshot:** commit the accumulated tree (Phase 11 backup at `%TEMP%\opencode\phase11-backup-20261212-231717`, 553 files hash-verified) as a reviewed commit/branch; re-run `npm test` (expect 36/338) and the staging harness on that commit.
6. **Email (if needed):** set `SMTP_HOST/USER/PASS/FROM`; verify delivery; the mock fallback (dev link) already covers local/non-prod.
7. **Ollama on fresh hosts:** ensure `qwen2.5:3b` is pulled (1.9 GB; fits 8 GB VRAM / 20 GB disk measured here) — configured model, no config change needed. Do not substitute the reasoning 1.5B for the 6s background budget.
8. **Frontend quick wins (P3):** add `aria-label`s to chatbot/search inputs (UI-1); consider httpOnly access-cookie redesign and static-asset compression as separate reviewed changes.
