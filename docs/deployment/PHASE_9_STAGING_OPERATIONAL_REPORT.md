# Phase 9 — Staging Deployment, Backup/Restore Drill & Operational Readiness Report

## 1. Git starting state

- Started on `security/phase8-vitest-mongodb-upgrade` @ `712d76808450378e57943fd8725ae75c33efcf0a`; created `security/phase9-staging-operational-readiness` from that actual HEAD.
- **Important:** Phase 8's implementation is *uncommitted* (dirty worktree: `package.json`/lockfile, `vitest.config.mjs`, migrated tests, Discover Realm, docs). The new branch is the same commit as Phase 8 with those uncommitted changes carried over untouched — it does **not** represent a committed Phase 8 base. Nothing was reset, cleaned, stashed, committed, pushed, or deployed; `main` untouched.
- Phase 9 source edits (small, targeted): `backend/src/app.js` (readiness endpoint + production CORS enforcement), `backend/src/config/db.js` (production fail-fast + credential-sanitized logs, see §6/§16).

## 2. Phase 8 independent verification

- Node `v22.19.0`; installed: mongoose `9.13.4`, mongodb `7.9.1` (+7.10.0 via MMS), MMS `12.0.0`, vitest `5.1.2`, jest absent.
- Production audit: **0 total** (0 critical/high/moderate/low). Full audit: **2 moderate** (dev-only `nodemon`/`minimatch`). `GHSA-qmhq-mh7j-xr7c`, `GHSA-77w5-j825-v4qm`, `GHSA-c5cf-gf4q-92vj` remain resolved.
- Full Vitest suite run once before staging (after the app.js edits, which tests do exercise; the later `db.js` edit is not imported by any test — grepped): **31/31 suites, 304/304 tests, 0 failed, 0 skipped**, 303.59s, exit 0. Test script: `cross-env NODE_ENV=test vitest run`.

## 3. Staging architecture

See `PHASE_9_STAGING_ARCHITECTURE.md`. Isolated MMS instance, DB `lingrow_staging`, production-mode server on port 5056, ephemeral JWT secret, scheduler on (25s drill intervals), YouTube unconfigured, Ollama offline-fallback. Ports 5060/5061 were abandoned mid-drill (WHATWG-forbidden ports) in favour of 5056–5059.

## 4. Environment configuration

Per §3 table in the architecture doc. Production guards verified live: missing `ALLOW_TEST_REGISTRATION=1` in production is fatal (by code + startup guard), JWT secret mandatory in production.

## 5. Startup evidence

Production-mode process (pid 66284 in final run): DB connected to `…/lingrow_staging`, `[server] LinGrow AI backend running on http://0.0.0.0:5056`, static frontend `GET /` 200, `/api/health` 200, `/api/readiness` 200 `{ready:true, database:"lingrow_staging", state:1}`. Indexes present on `discovervideos` incl. unique `sourceType_1_externalId_1`. No unhandled rejections observed in captured logs. A lingering real `mongod`/port conflicts: none (dedicated drill ports).

## 6. Database and index verification

Live connection + index listing verified (§5). Two `db.js` defects found by inspection and fixed before the final drill:

1. **Silent wrong-database fallback:** on configured-URI failure it fell back to local `lingrow_ai`, then to in-memory MongoDB — in production this diverges data invisibly. Now: in production, attempts 3/4 are skipped and the process exits 1 (fail fast). Non-production behaviour unchanged.
2. **Credential leak in logs:** connection-failure log printed the raw URI (Atlas passwords). Now sanitized (`user:****@`) everywhere.

Invalid-DB probe (port 27099): process exit `1`, nothing listening, sanitized `[db] Fatal` log ✅.

## 7. Authentication results (real staging HTTP flows)

| Check | Result |
|---|---|
| Registration in production mode | 403 ✅ |
| Wrong password | 401 ✅ |
| Login | 200 + token ✅ |
| Refresh cookie | `HttpOnly; Secure; SameSite=Lax; Path=/api/auth; Max-Age=604800` ✅ |
| Refresh rotation | new cookie issued, differs ✅ |
| Old refresh-token reuse | 401 ✅ |
| Logout → refresh | 401 (session invalidated) ✅ |
| `/api/auth/me` without/with token | 401 / 200 ✅ |
| Password storage | bcrypt (`setPassword`/`checkPassword`), refresh tokens stored hashed only |

Cookie note: `Secure` requires HTTPS in real staging (loopback exception applies locally); `SameSite=Lax` is appropriate for the same-site API path. Recommend TLS termination in real staging.

## 8. Student workflow results

Interests PUT 200 → feed contains **only** the approved+verified video (excludes PENDING, REJECTED, expired, permission-unverified) ✅; feed items strip internal fields (`approvedBy`, `createdBy`, `rejectionReason`, `reportCount` absent — serializer at `recommendationEngine.js:204`) ✅; like ✅, save ✅ (appears in `/saved`); English Booster fetch 200, quiz awards 20 XP first completion ✅; progress A=20 XP vs student B=0 XP (per-user isolation) ✅.

## 9. Teacher workflow results

Create collection 201 (`title`+`targetClass` payload; class assignment enforced for teachers) ✅; students-progress 200 ✅; **section isolation verified**: teacher assigned `CSE-A` sees student A but not student B (`ECE-B`), and vice versa ✅.

## 10. Administrator workflow results

Moderation list 200; approve pending video 200 → appears in student feed; reject second pending 200 → stays out of feed; `ContentAuditLog` grew 0→2 ✅. Role gates: student→admin/teacher endpoints 403 ✅.

## 11. Scheduler evidence

Timer fired at 25s interval: lock doc `discover_ingestion_cycle` created with owner = main server PID, released after cycle (lockedUntil epoch). Second production-mode process on the same DB (port 5057): after 30s the collection still had **exactly one owner PID**. Combined with Phase 8's two-process race (3/3), lock exclusivity, `DiscoverJobLock.init()` ordering, owner-verified release and expired-lease recovery stand verified. Failed-cycle lock retention: `runDiscoveryCycle` releases in `finally` (code-inspected; cycle errors logged).

## 12. Backup and restore evidence

See `PHASE_9_BACKUP_RESTORE_DRILL.md`. Backup 75ms / integrity SHA-256 verified (57 collections); restore into separate `lingrow_recovery` 1,907ms, counts identical, indexes recreated, interaction→video relationship intact, lock collection deliberately excluded (recreated on boot), recovery-booted app login+feed read 200. Original staging DB untouched by restore.

## 13. Logging and monitoring findings

- Startup: `[db] connected -> …` (sanitized), `[server] running…`. Morgan request logging in production mode; scheduler errors logged with `[discover:scheduler]` prefix.
- Secret scan of captured server logs: JWT secret, seed password, credentialed URIs **absent** ✅ (after db.js sanitization fix).
- Readiness verified separately from liveness (§16): DB killed → readiness 503 `{ready:false, database:"unavailable", state:0}` while health stays 200 ✅.
- No external monitoring/APM integration exists in the app — documented limitation; recommend log shipping + uptime checks on `/api/readiness` in real staging.

## 14. Browser regression (actual staging app, production mode)

Playwright + system Chrome against `http://127.0.0.1:5056` (supported `LINGROW_API_BASE` override), 7 scenarios — student desktop/tablet/mobile (login→dashboard→Discover opens), teacher & admin desktop/mobile (login→dashboard): **all pass, 0 page errors, 0 non-media console errors, 0 failed requests** ✅. Browser-verified scope ends at view rendering; like/save/booster were exercised via the real API (§8), not clicked. No video playback or live YouTube claimed (media fixture `/media/*.mp4` does not exist in staging; Lingrow-owned *content records* were used).

## 15. Security audit

- `npm audit --omit=dev`: **0** total (0 critical, 0 high). `npm audit`: **2 moderate**, dev-only `nodemon`/`minimatch` (fix available; retained — no prod exposure). Driver tree: prod `mongodb@7.9.1`, dev `7.10.0`; no unsafe overrides; no downgrades.
- `.env*` git-ignored; only placeholder `.env.example` tracked (verified: `change_this_to_a_long_random_string`, `user:pass@…` example). No staging secrets in repo or logs.
- `/api/tests` is the assessment/quiz feature (auth+onboarded gated), not a test-only debug route; no debug endpoints found. CORS production enforcement added (§16) — evil origin received no `Access-Control-Allow-Origin`, allowed origin did ✅.
- Rate limiting: auth limiter (500/15min) engaged after 500 attempts in 49s of concurrent bad logins → 429 ✅. Global API limiter 1500/min present.
- This is an operational/security *review*, not a certification.

## 16. Failure and recovery tests

| Scenario | Result |
|---|---|
| MongoDB unavailable at startup (bad port) | Exit 1, no listener, sanitized fatal log ✅ |
| MongoDB disconnect after startup | Readiness 503 `ready:false`; liveness 200 ✅ |
| Invalid auth / expired-reuse refresh / post-logout refresh | 401 ✅ |
| Rate-limited auth | 429 after 500/15min ✅ |
| Scheduler two-process contention | Single lock owner ✅ |
| App restart on same DB | Readiness 200, login 200 (data persisted) ✅ |
| Graceful shutdown (SIGTERM) | **Partial:** on Windows the harness SIGTERM force-terminates the child (no OS signals), so the `server.js` handler (stop scheduler → `server.close` → exit 0) did **not** execute here. Handler is standard and code-verified; Linux/Docker exit-0 verification is an outstanding item. |
| Background-job failure | Scheduler logs cycle errors; lock released in `finally` (code-inspected). No forced-failure injection performed. |

## 17. Known limitations

- Staging ran on a local in-memory mongod — TLS, Docker topology, Atlas networking, and Linux signal handling were **not** exercised.
- Backup used driver-level EJSON (mongodump unavailable on host); production should use mongodump/snapshots and re-drill.
- YouTube unconfigured (graceful by design); Ollama offline (in-process fallback). Live external integrations unverified.
- No external monitoring, alerting, or log aggregation exists yet.
- Refresh-cookie `Secure` needs HTTPS termination in real staging.
- mongodump-grade PITR/encryption-at-rest untested.

## 18. Rollback instructions

1. Stop staging processes (SIGTERM on Linux / taskkill on Windows drill hosts); staging data is disposable by design.
2. Code rollback for Phase 9 edits only: revert the `app.js` readiness/CORS blocks and the `db.js` production fail-fast/sanitization (git diff on those two files shows exact hunks).
3. Full rollback: `git switch security/phase8-vitest-mongodb-upgrade` (same commit; uncommitted Phase 8 work remains in the tree regardless of branch), then re-run `npm test` (Vitest 31/304) to confirm baseline.
4. Never use the drill backup files (full credential hashes) anywhere but a throwaway DB; delete `%TEMP%\phase9-backup-*` after review or archive encrypted.

## 19. Outstanding risks

- Linux/production SIGTERM graceful-exit-0 unverified (Windows harness limitation).
- No mongodump-based backup, no tested restore on the *real* staging topology (Docker/Atlas), no TLS staging.
- Auth limiter is generous (500/15min) — acceptable for institutional traffic, revisit for internet-facing deployment.
- CORS dev-mode remains permissive by design when `NODE_ENV != production` — ensure real staging runs `production`.
- Dev-only moderate advisories (nodemon) untracked by any auto-update.

## 20. Final release recommendation

**READY FOR INDEPENDENT PRODUCTION REVIEW**

Every Phase 9 acceptance row is satisfied with direct evidence except the explicitly-documented Windows SIGTERM limitation (code-verified handler, Linux run outstanding) — that is an operational verification gap, not a product defect, and is recorded above rather than papered over. Staging isolation, production-mode startup, DB-state-accurate readiness, full auth lifecycle (incl. rotation/reuse/logout), tenant/section isolation, Discover feed eligibility + internal-field stripping, teacher/admin moderation with audit, scheduler lock exclusivity across two real processes, backup→separate-DB restore with app-level read-back, browser regression against the real staging server, secret hygiene, and failure behaviour all passed (45/45 harness checks, final run 158.6s). This phase made **no** production deployment and touched no production data, credentials, or infrastructure. Production readiness also requires the outstanding items in §19 and an independent review of the still-uncommitted Phase 8 tree before any release branch is cut.
