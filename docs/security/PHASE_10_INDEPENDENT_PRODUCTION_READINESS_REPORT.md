# Phase 10 — Independent Production Readiness Audit & Linux Deployment Parity

**Decision: READY FOR CONDITIONAL PRODUCTION REVIEW** (see §20). No deployment, no production access, no commits/pushes were made.

## 1. Repository and Git baseline

- Branch: `security/phase9-staging-operational-readiness` @ HEAD `712d76808450378e57943fd8725ae75c33efcf0a` (identical to Phase 7/8/9 branch tips — **all phase work is uncommitted**).
- 43 dirty/untracked entries (tracked modifications across Phases 5–10 + untracked Discover Realm, `vitest.config.mjs`, docs, frontend discover assets, `.dockerignore` added this phase). Nothing reset/cleaned/stashed/overwritten; `main` untouched.
- Phase 10 source edits: `.dockerignore` (new), `backend/Dockerfile` (base image + healthcheck). No runtime `backend/src` edits this phase.

## 2. Source hash manifest

`docs/security/PHASE_10_SOURCE_HASH_MANIFEST.txt` — 201 files (backend/src, backend/tests, frontend/js+css, server/config/Docker files), SHA-256, generated after Phase 10 edits. Use it to detect any subsequent tree drift.

## 3. Dependency security review — VERIFIED

- Node `v22.19.0`; mongoose `9.13.4`, mongodb `7.9.1` (prod) + `7.10.0` (dev via MMS 12.0.0), vitest `5.1.2`, jest absent. No `overrides`, no downgrades (tree compared against Phase 8/9 state).
- `npm audit --omit=dev`: **total 0** (critical/high/moderate/low all 0). `npm audit`: **2 moderate** dev-only (`nodemon`/`minimatch`).
- `GHSA-qmhq-mh7j-xr7c`, `GHSA-77w5-j825-v4qm`, `GHSA-c5cf-gf4q-92vj`: absent from both audits — **VERIFIED resolved** in the installed tree (not just version inference).
- This is a dependency/operational review, **not** a penetration test or certification.

## 4. Architecture review — VERIFIED with moderate findings (§14–16)

Preserved stack confirmed (Express 4 + Mongoose 9 + vanilla JS frontend + local Ollama two-model pipeline with in-process fallback + Discover Realm). Review highlights:

- `requireAuth` re-loads the user from DB and rejects `Suspended` on **every** request; role comes from DB, not the JWT claim. Refresh also checks suspension. Passwords bcrypt; refresh tokens stored hashed only; single active refresh hash per user.
- Router-wide gates: `admin.js` → `requireRole('admin')`, `teacher.js` → `requireRole('teacher','admin')`; student modules behind `requireAuth+requireOnboarded+moduleAccess`. No debug/swagger/graphql endpoints found; `/api/tests` is the auth-gated assessment feature.
- `db.js` (post-Phase-9): production fails fast on bad DB config (no silent local/in-memory fallback), logs sanitized. Residual: hard-coded Atlas fallback hostnames (low recon value).
- Feed serializer strips `approvedBy/createdBy/rejectionReason/reportCount` (`recommendationEngine.js:204`) — re-verified live in staging harness.
- Error handling: global handler returns generic 500, but several route catches echo `err.message` (minor info disclosure); unknown `/api/*` GETs fall through to Express HTML 404 instead of JSON (contract inconsistency, low).

## 5. Authentication review — VERIFIED

Re-executed live against production-mode staging (45-check harness, §12): registration 403 in prod, wrong-password 401, login 200, rotation issues a *new* refresh cookie, **old-token reuse 401**, logout invalidates (refresh-after-logout 401), `/api/auth/me` 401/200. Cookie: `HttpOnly; Secure; SameSite=Lax; Path=/api/auth; Max-Age=604800` (7d staging config). Limits: single-session design (second login supersedes first device's refresh), no theft-detection family revocation on reuse (reuse simply fails), auth limiter 500/15min (generous; engaged → 429 in harness).

## 6. Authorization and tenant-isolation review — VERIFIED

Student→admin/teacher endpoints 403; teacher collections restricted to own record + assigned classes (`targetClass` checked against `assignedClasses`); **section isolation re-verified live both directions** (CSE-A teacher cannot see ECE-B student progress and vice versa); per-user progress isolation (20 XP vs 0); tutor messages/memories/documents all queried/deleted scoped to `req.user._id`. No cross-user access defect found in reviewed routes.

## 7. Linux/Docker verification — NOT VERIFIED (Docker unavailable); source-fixed defects

Docker is **not installed on this host** (`docker` command absent) — no image build or container run is claimed. Source inspection of `backend/Dockerfile` + `docker-compose.yml` found:

- **HIGH (fixed at source, build unverified):** no `.dockerignore` existed, and `COPY backend/ ./backend/` runs *after* `npm ci --omit=dev` — a build from a developer machine would overwrite Linux `node_modules` with host (Windows) binaries and copy `backend/.env` (real secrets) into the image. Added root `.dockerignore` (`**/node_modules`, `**/.env*`, `.git`).
- **MODERATE (fixed at source):** floating `node:20-alpine` vs Mongoose engines `>=20.19.0` → pinned `node:22-alpine` (matches dev Node 22.19). Healthcheck used liveness `/api/health` → now `/api/readiness`.
- **PASSES by inspection:** exec-form `CMD ["node","server.js"]` (Node is PID 1 → SIGTERM reaches it), `USER node` (non-root), compose publishes only backend `:5000` (mongo internal-only), `depends_on: service_healthy`.
- Compose notes: `mongo` has no auth (acceptable only because unpublished; never publish it), `ollama` service has GPU deploy constraints that can block `compose up` on GPU-less hosts, backend defaults to DB name `lingrow_ai` in compose (local-dev naming; staging must override).

## 8. SIGTERM evidence — VERIFIED (Linux/WSL2), in-flight PARTIALLY VERIFIED

Genuine Linux run (WSL2 Ubuntu, Node 22.19.0, prod-deps copy, MMS mongod, DB `lingrow_p10`), 3 rounds × (spawn → readiness+login → scheduler lock owned by server PID → real `SIGTERM` → **exit code 0 in ~150ms**, no unhandled rejections in logs → restart same DB → readiness+login → SIGTERM exit 0): **15/15 checks pass**.

Honest limits: in every round the observed lock document showed the cycle had already completed and released (`lockedUntil` epoch) by signal time, so shutdown *during* an in-flight cycle was not captured. Code path: handler clears timers, `server.close()` drains HTTP, then `process.exit(0)` — an in-flight cycle's DB work can be cut, and its lock then remains until TTL expiry (discovery default 10 min). No unhandled rejection path was observed when idle.

## 9. TLS and network findings — NOT VERIFIED

The repo contains **no TLS termination, reverse-proxy config, HTTPS redirect, `trust proxy`, or security-headers middleware**. The app assumes a platform/proxy in front. Consequences if deployed bare: `Secure` cookies rejected over HTTP except loopback; rate-limit keyed by IP (no proxy trust → all users behind a proxy share one bucket; enabling trust-proxy later without care allows `X-Forwarded-For` spoofing). CORS allow-list enforcement (prod) verified, but the full TLS/proxy topology must be chosen, configured, and tested by the deployment owner. Database port exposure: compose keeps mongo unpublished ✅ (by inspection).

## 10. Backup and disaster recovery review — PARTIALLY VERIFIED

Phase 9's EJSON drill (independently re-run in Phase 10: backup 116ms / restore 1,893ms, 57 collections, counts+indexes+relationships verified, app read-back on recovery DB 200) proves **logical export/restore of application documents with this driver**. It does not prove native backup consistency, PITR, encryption-at-rest, retention, or Atlas snapshot behaviour. Scheduler locks are excluded from backup and recreated — correct decision, re-verified. No RPO/RTO is claimed beyond the measured staging numbers (seconds-level, toy data volume). Production strategy still required: mongodump/snapshots on the real topology + a restore drill *there*.

## 11. Privacy findings — PARTIALLY VERIFIED (legal review outstanding)

Data inventory: auth/profile fields, placement + speech scores, `TutorMessage.text` (full chat text + denormalised name/email), `TutorMemory` facts, read-aloud/debate/simulation attempt transcripts, Discover interactions/progress. Positives: tutor chats/memories/documents are user-scoped **and user-deletable** (`deleteMany`, `clearStudentMemories`); no secret/token logging found; third-party flows are public-content APIs (YouTube when keyed, dictionary/Wikipedia/HN/DEV scrapers) and **local** Ollama — no third-party LLM API. Gaps: **no account-erasure endpoint, no retention TTLs anywhere** (`expireAfterSeconds`: none) — deletion today means manual DB work. This is a policy/legal gap requiring a human reviewer (retention schedule, student-data rights, institute policy); no compliance is claimed.

## 12. Full test results — VERIFIED

Vitest ×3 consecutive on the final tree (MMS-isolated): **31/31 suites, 304/304 tests, 0 failed, 0 skipped** each (319.66s / 318.18s / 318.01s, exit 0). Two-process scheduler race re-run ×3 rounds: exactly one winner + expiry recovery each round. Staging harness re-run: **45/45** (auth lifecycle, role/section isolation, feed eligibility + internal-field stripping, moderation+audit, backup/restore, rate-limit, invalid-DB exit-1, DB-kill readiness 503).

## 13. Browser results — VERIFIED (scope-limited)

Against the actual isolated production-mode staging server (not mocks): 7/7 scenarios — student login/dashboard/Discover at desktop/tablet/mobile, teacher & admin login/dashboard desktop+mobile — 0 page errors, 0 non-media console errors, 0 failed requests. **Not** browser-click-verified: like/save/booster/moderation clicks (API-verified instead), video playback, any live YouTube/Ollama behaviour.

## 14. Critical findings

None found in the verified scope.

## 15. High findings

| # | Severity | Location | Evidence | Fix status |
|---|---|---|---|---|
| H-1 | High (pre-fix) | `backend/Dockerfile` + missing `.dockerignore` | `COPY backend/` after `npm ci` overwrites Linux modules with host binaries and bakes `backend/.env` into the image | **Fixed at source** (`.dockerignore` added); image build **NOT VERIFIED** (no Docker on host) |

## 16. Moderate findings

| # | Severity | Location | Evidence / recommendation |
|---|---|---|---|
| M-1 | Moderate | app/proxy layer | No TLS/proxy/trust-proxy/security-headers in repo (§9). Owner must deploy TLS termination + set proxy trust deliberately. NOT VERIFIED |
| M-2 | Moderate | `frontend/js/api.js:26` | Access token in `localStorage` — XSS exposes a 15-min token + silent refresh. Recommend httpOnly access-cookie redesign (scheduled work, not done here) |
| M-3 | Moderate | privacy/retention | No erasure endpoint, no retention TTLs (§11). Needs policy + implementation + legal review |
| M-4 | Moderate | backup/DR | Native backup/PITR/encryption/retention unproven on real topology (§10) |
| M-5 | Moderate | `backend/server.js` shutdown | In-flight cycle can be cut by `exit(0)`; lock retained ≤ TTL 10min. Acceptable if documented; consider awaiting job completion with timeout. PARTIALLY VERIFIED |
| M-6 | Moderate→Low | error contract | Unknown `/api/*` GET → HTML 404; some catches echo `err.message`. Normalize API 404/errors |
| M-7 | Low | session design | No reuse-theft family revocation; single-session only. Documented behaviour |

## 17. Unverified requirements

Docker image build & container lifecycle (startup, restart, logs, volumes, healthcheck execution); TLS/proxy/forwarded-headers topology; MongoDB network restrictions on the real topology; native backup tooling (mongodump/snapshots) and PITR; Linux in-flight SIGTERM; live YouTube and Ollama integrations; any penetration test; legal/privacy compliance review.

## 18. Fixes implemented (Phase 10)

- `.dockerignore` added (H-1 source fix).
- `backend/Dockerfile`: `node:20-alpine` → `node:22-alpine`; healthcheck → `/api/readiness`.
- No runtime source changes; no test changes (none needed — no runtime defect reproduced).

## 19. Outstanding risks

Uncommitted Phase 8–10 tree (release must start from a committed, reviewed snapshot — manifest §2); deployment topology decisions (TLS, proxy trust, DB hosting/auth, backup tooling) all still open; Windows-only development history means Linux is now proven only for SIGTERM/startup, not full Docker parity; generous auth rate-limit (500/15min) and permissive non-prod CORS defaults must not leak into production config; dev-only moderate advisories (nodemon) remain.

## 20. Final release recommendation

**READY FOR CONDITIONAL PRODUCTION REVIEW**

Rationale: every executable technical check independently re-run in this audit passed — dependency tree clean in production (0 findings, GHSA verified), 3× full regression (304/304), two-process lock (3/3), staging auth/isolation/Discover/moderation flows (45/45), browser regression on the real staging server (7/7), and genuine Linux SIGTERM handling (3 rounds, exit 0). No critical findings; the one high finding (Docker build-context secret/module contamination) is fixed at source. It is **not** "READY FOR CONTROLLED PRODUCTION RELEASE REVIEW" because material deployment requirements remain *unverified*, not failed: Docker image build/container parity, TLS/proxy topology, native backup/PITR on the real database topology, retention/erasure policy with legal review, and in-flight-shutdown semantics. Conditions to lift: (1) build & smoke-test the Docker image (incl. `.dockerignore` effectiveness) in a Docker-enabled environment; (2) choose and test the TLS/proxy topology incl. `trust proxy` and cookie behaviour over HTTPS; (3) run a mongodump/snapshot restore drill on the intended DB topology and set retention/encryption; (4) adopt a data-retention/erasure policy with an accountable human reviewer; (5) commit the Phase 8–10 tree as a reviewed release snapshot and re-run this audit's §12 checks on that commit. Until then: **do not deploy publicly.**
