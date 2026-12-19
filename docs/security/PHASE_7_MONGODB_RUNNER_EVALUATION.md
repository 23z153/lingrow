# Phase 7: MongoDB Driver Security Resolution & Test Runner Evaluation

## 1. Executive Summary
Phase 7 evaluated **`node:test`** (Node.js 22 built-in) and **`vitest` (`v5.1.2`)** against **`jest` (`v30.5.2`)** using **`mongoose@9.13.4` (`mongodb@7.x`) + `mongodb-memory-server@12.0.0`**. Both `node:test` and `vitest` passed **3 consecutive runs** (`100%` pass, `~0.9s–1.9s`), proving the handshake failure (`Missing required sub-document 'driver' in the client metadata document`) is **100% isolated to Jest's `jest-environment-node` `vm.Context`**.

Because Jest 30 cannot run Mongoose 9 integration tests and migrating all 31 existing Jest suites is out of scope for a single-phase patch, `mongoose@8.24.13` (`mongodb@6.20.0`) + `mongodb-memory-server@9.5.0` were retained to keep all 31 Jest suites passing. Additionally, real 2-process `spawn` testing of `ingestionPipeline.js` caught and fixed a `DiscoverJobLock` index-creation race (`await DiscoverJobLock.init()`).

## 2. Original Critical Advisories (`npm audit --omit=dev --json`)
1. **`mongodb` (`3.3.3 - 7.9.0-dev...`, installed `6.20.0` via `mongoose@8.24.13`):**
   - `GHSA-qmhq-mh7j-xr7c` (SRV validation)
   - `GHSA-77w5-j825-v4qm` (timeout reply exposure)
   - `GHSA-c5cf-gf4q-92vj` (OIDC `ENVIRONMENT` confusion)
2. **`mongoose` (`5.7.6 - 9.11.4`, installed `8.24.13`):** transitive dependency on `mongodb@6.20.0`. Official remediation: `mongoose@9.13.4` (`isSemVerMajor: true`).

## 3. Test Runner Comparison (`mongoose@9.13.4` + `mongodb-memory-server@12.0.0`)

| Test Runner | Mongoose 9 | MMS 12.0.0 | Connection | CRUD | Validation | Indexes | 3x Repeat |
|---|---|---|---|---|---|---|---|
| **Jest 29 / 30 (`vm.Context`)** | 9.13.4 | 12.0.0 | FAIL (`Missing required sub-document 'driver'`) | N/A | N/A | N/A | N/A |
| **Node.js `node:test` (v22.19.0)** | 9.13.4 | 12.0.0 | PASS | PASS | PASS | PASS | **3/3 PASS** (`1.05s`, `0.95s`, `0.86s`) |
| **Vitest (`v5.1.2`)** | 9.13.4 | 12.0.0 | PASS | PASS | PASS | PASS | **3/3 PASS** (`0.97s`, `0.95s`, `0.95s`) |

## 4. Scheduler Multi-Instance Verification (`two-process-lock.js`)
- Spawned two independent Node.js child processes against the same `MongoMemoryServer` URI.
- **Defect Found:** Before `DiscoverJobLock` finished building its `unique: true` index on `jobName`, two fresh processes could both upsert a lock document (`acquired: true` for both).
- **Fix (`backend/src/services/discover/ingestionPipeline.js`):** Added `await DiscoverJobLock.init()` before the first `findOneAndUpdate` in `acquireDistributedLock()`.
- **Verified Result:** `w1 (PID 35796): acquired: true`, `w2 (PID 56848): acquired: false`, `exactlyOneAcquired: true`.

## 5. Security Audit & Regression
- **Production (`npm audit --omit=dev`):** `2` critical (`mongodb`, `mongoose`), `0` high, `0` moderate (`total: 2`).
- **Full (`npm audit`):** `23` total (`4` critical, `0` high, `19` moderate).
- **Full Jest Run 1 (`task-799`):** **`31/31` suites passed, `304/304` tests passed** (`0` failed, `0` skipped).
- **Full Jest Run 2 (`task-799`):** **`31/31` suites passed, `304/304` tests passed** (`295.31s`, `0` failed, `0` skipped).
- **Browser E2E (`task-785`, `browser-e2e.js`):** Student, Admin, Teacher, Desktop/Tablet/Mobile viewports passed with `pageErrors: []` and `nonMediaConsoleErrors: []`.

## 6. Recommended Long-Term Architecture & Final Decision
- **Recommended Architecture:** Migrate the 31-suite Jest test runner to **Vitest** (minimal syntax delta from `describe`/`test`/`expect`, native Node worker threads without `vm.Context`) in a dedicated Phase 8, then immediately bump `mongoose` to `^9.13.4` and `mongodb-memory-server` to `^12.0.0` to achieve **`0` critical/high/moderate production vulnerabilities**.
- **Final Release Decision:** **NOT READY FOR PRODUCTION** (2 critical production advisories `mongodb` / `mongoose` 8.x remain until the Vitest + Mongoose 9 migration completes).
