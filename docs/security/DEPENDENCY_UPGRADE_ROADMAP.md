# Dependency Upgrade Roadmap — LinGrow AI Backend

> **Discover Phase 10 Update (hybrid discovery & 60:40 feed):** Implemented keyless YouTube RSS channel discovery (`DISCOVER_YOUTUBE_RSS_ENABLED`, no API key), honest short-form taxonomy with strict verified-only feed, exact cumulative 60:40 allocation, auto-publish for verified owned content, YT IFrame player. Suites 31→32, tests 304→316, all passing. Remaining limitation: RSS cannot verify duration/embeddability, so YouTube discoveries quarantine pending a future Data-API confirmation phase. See `docs/discover/PHASE_10_IMPLEMENTATION_REPORT.md`. No dependency changes.
>
> **Phase 10 Update (independent audit):** Challenged the Phase 9 conclusion from source. Re-verified: prod audit 0, suite 3× 304/304, two-process lock 3/3, staging harness 45/45, browser 7/7, and **genuine Linux SIGTERM (WSL2) 3 rounds exit 0**. Fixed at source: missing `.dockerignore` (Dockerfile would bake `.env` + host `node_modules` into image — HIGH, build still unverified, no Docker on host), `node:22-alpine` pin, healthcheck→readiness. Still NOT VERIFIED: Docker build/parity, TLS/proxy topology, native backup/PITR, retention/erasure + legal review, in-flight SIGTERM. Decision: **READY FOR CONDITIONAL PRODUCTION REVIEW**. See `PHASE_10_INDEPENDENT_PRODUCTION_READINESS_REPORT.md` (manifest: `PHASE_10_SOURCE_HASH_MANIFEST.txt`, 201 files). Dependencies unchanged in Phase 10.
>
> **Phase 9 Update:** Production-mode staging validated on branch `security/phase9-staging-operational-readiness` (same HEAD as Phase 8; Phase 8 work still uncommitted). Full Vitest suite re-passed (31/31, 304/304). Production audit remains **0**; full audit **2 moderate dev-only** (`nodemon`/`minimatch`, unchanged). No dependency changes in Phase 9. Added `/api/readiness` (DB-state-accurate), production CORS enforcement, and `db.js` fail-fast + credential-sanitized logging. Backup/restore drill passed (driver EJSON; mongodump unavailable on host). See `docs/deployment/PHASE_9_STAGING_OPERATIONAL_REPORT.md`. Status: **READY FOR INDEPENDENT PRODUCTION REVIEW**.
>
> **Phase 8 Update (COMPLETE):** Migrated all 31 Jest suites (304 tests) to **Vitest `5.1.2`** and upgraded **`mongoose@9.13.4`** (`mongodb@7.9.1`) + **`mongodb-memory-server@12.0.0`**. Jest removed. Three consecutive full Vitest runs on the final tree: **31/31 suites, 304/304 tests, 0 failed, 0 skipped** each. Production audit now **0 vulnerabilities** — `GHSA-qmhq-mh7j-xr7c`, `GHSA-77w5-j825-v4qm`, `GHSA-c5cf-gf4q-92vj` resolved. Full audit: `2` moderate dev-only (`nodemon`/`minimatch`). Mongoose 9 compat fix: 36× `new:true` → `returnDocument:'after'` in production code. Scheduler two-process lock race verified 3/3. Browser regression 7/7 clean. See `PHASE_8_VITEST_MONGODB_UPGRADE_REPORT.md`. Recommendation: **PRODUCTION RELEASE CANDIDATE** (no deployment made).
>
> **Phase 7 Update:** Isolated experiments proved **`node:test`** and **`vitest` (`v5.1.2`)** both pass **3/3** runs with `mongoose@9.13.4` + `mongodb-memory-server@12.0.0`, confirming Jest's `vm.Context` is the sole blocker. Recommended next step: migrate the 31 Jest suites to Vitest, then upgrade `mongoose` to `^9.13.4` to reach `0` production vulnerabilities.
>
> **Phase 6 Update:** Upgraded `jest` (`29.7.0 -> 30.5.2`), reducing full audit from `24` to `23`. Tested `mongoose@9.13.4` (`mongodb@7.x`) + `mongodb-memory-server@12.0.0` under Jest 30; confirmed `Missing required sub-document 'driver' in the client metadata document` persists in Jest 30's `vm.Context` (`jest-environment-node`). Retained `mongoose@8.24.13` (`mongodb@6.20.0`) + `mongodb-memory-server@9.5.0`. Adopting Mongoose 9 requires migrating tests off Jest's `vm.Context` (e.g. `node --test` or Vitest) or an upstream `mongodb@7.x` fix.
>
> **Phase 5 Update:** Production vulnerabilities reduced from `10` (`2` critical, `6` high, `2` moderate) to **`2` (`2` critical, `0` high, `0` moderate)**:
> - **Completed:** `nodemailer` (`6.10.1 -> ^10.6.6`), `express` (`4.22.2 -> ^4.22.3`, resolving `qs`/`express`), and removed unused `@xenova/transformers` (eliminating 5 high vulnerabilities).
> - **Deferred (`mongoose@9.13.4` / `mongodb@7.x`):** Tested in Phase 5; `mongodb@7.x` fails the handshake inside Jest 29's `vm.Context` (`Missing required sub-document 'driver' in the client metadata document`). Requires upgrading Jest (`29 -> 30+`) alongside Mongoose 9.

Generated from `npm ls` and `npm audit --omit=dev` (`10` Phase 4 baseline → `2` Phase 5 remaining).

## 1. Classification Summary

| Category | Packages | Current | Target |
|---|---|---|---|
| **Safe Patch/Minor (Already Applied)** | `body-parser`, `proxy-addr`, `morgan`, `ip-address`, `mongoose` (`8.24.3 -> 8.24.13`), `qs` (`6.15.3 -> 6.15.5`) | — | Applied via `npm audit fix` |
| **Major-Version Migrations** | `mongoose` (`mongodb`), `nodemailer` | `8.24.13` / `6.10.1` | `9.13.4` / `10.6.6` |
| **Transitive / Architectural Decision** | `@xenova/transformers` (`onnxruntime-web`, `onnx-proto`, `protobufjs`, `sharp`) | `2.17.2` | Migrate to `@huggingface/transformers@3.x` (ESM/dynamic import) |
| **Framework-Pinned Transitive** | `qs` (via `express@4.22.2`) | `6.15.5` | Express 5 migration (`express@5.x`) |

---

## 2. Major Migration Plans

### A. `mongoose` (`8.24.13` → `9.13.4`) & `mongodb` (`6.20.0`)
- **Vulnerabilities:** `mongodb` driver SRV validation (`GHSA-qmhq-mh7j-xr7c`), timeout reply exposure (`GHSA-77w5-j825-v4qm`), OIDC `ALLOWED_HOSTS` bypass (`GHSA-c5cf-gf4q-92vj`).
- **Affected Files:** `backend/src/config/db.js`, all 42+ models in `backend/src/models/` and `backend/src/models/discover/`, `backend/tests/setup.js`.
- **Breaking Changes & Risks:** Mongoose 9 drops legacy callback/query patterns, tightens `strictQuery`/`Buffer` coercion, and upgrades the underlying `mongodb` driver to 7.x (`mongodb-memory-server` compatibility must be verified).
- **Mitigation Today:** `db.js` uses explicit `DIRECT_ATLAS_FALLBACKS` rather than untrusted user-supplied SRV URIs; OIDC auth is not used.
- **Test Changes:** Full 30-suite `npm test` + `MongoMemoryServer` compatibility check.
- **Complexity:** Medium-High (2–3 days).
- **Rollback Strategy:** Revert `package.json` and `package-lock.json` to `mongoose@8.24.13` and run `npm ci`.

### B. `nodemailer` (`6.10.1` → `10.6.6`)
- **Vulnerabilities:** SMTP OAuth2 TLS validation, DKIM header unfolding DoS, `addressparser` edge cases, SMTP AUTH regex backtracking.
- **Affected Files:** `backend/src/services/emailService.js`.
- **Breaking Changes & Risks:** Major version jump (`6.x` → `10.x`) changes minimum Node/TLS defaults and transport option validation.
- **Mitigation Today:** Only used in `emailService.js` for transactional verification emails with admin-configured `SMTP_HOST`; OAuth2 SMTP is not used.
- **Test Changes:** Unit/integration tests for `emailService.js` mock and SMTP transport initialization.
- **Complexity:** Low-Medium (0.5–1 day).
- **Rollback Strategy:** Pin `nodemailer@6.10.1` in `package.json` and run `npm ci`.

### C. `@xenova/transformers` (`2.17.2` → `@huggingface/transformers@3.x`)
- **Vulnerabilities:** Transitive `protobufjs` (`<=7.6.5`), `onnx-proto`, `onnxruntime-web`, `sharp` (`npm audit` suggests downgrading to `1.4.2`, which is a breaking downgrade).
- **Affected Files:** `backend/src/services/localLlamaEngine.js`.
- **Architectural Decision:** `@xenova/transformers` is superseded by `@huggingface/transformers` (v3+, ESM-first). Since LinGrow backend is CommonJS, upgrading requires dynamic `await import('@huggingface/transformers')` wrappers.
- **Complexity:** Medium (1–2 days).
- **Rollback Strategy:** Restore `@xenova/transformers@2.17.2` in `package.json` and run `npm ci`.

### D. `qs` (`6.15.5` via `express@4.22.2`)
- **Vulnerabilities:** `GHSA-4mjr-xmp4-gh2g`, `GHSA-6pq8-jhm2-2vcw` (`qs` DoS on `isBuffer` / `stringify` comma format).
- **Affected Files:** `backend/src/app.js` and all Express routes.
- **Mitigation Today:** Express 4 uses `qs` for query parsing; we coerce and allow-list query parameters (`String()`, `isValidId()`, enum checks) in `discover.js`, and `express.json({ limit: '1mb' })` bounds payloads. Full fix requires Express 5 (`express@5.x`) migration.
- **Complexity:** High (3–5 days for full Express 4 → 5 route/error-middleware migration).
- **Rollback Strategy:** Revert `express` to `4.22.2` via `npm ci`.
