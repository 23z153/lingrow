# Phase 8 Initial State

- **Git Branch:** `security/phase8-vitest-mongodb-upgrade` (branched from `security/phase7-mongodb-runner-evaluation`, base commit `712d76808450378e57943fd8725ae75c33efcf0a`).
- **Node.js / npm:** `v22.19.0` / `10.9.3`
- **Starting Key Dependencies (`backend/package.json`):**
  - `mongoose@8.24.13` (`mongodb@6.20.0`)
  - `mongodb-memory-server@9.5.0`
  - `jest@30.5.2`
  - `express@4.22.3` (`qs@6.16.3`)
  - `nodemailer@10.6.6`
  - `playwright-core@1.66.0`
- **Starting Baseline:**
  - Jest full suite (`Phase 7`): `31/31` suites, `304/304` tests passing (x2 consecutive runs).
  - Production audit (`npm audit --omit=dev`): `2` critical (`mongodb`, `mongoose`: `GHSA-qmhq-mh7j-xr7c`, `GHSA-77w5-j825-v4qm`, `GHSA-c5cf-gf4q-92vj`), `0` high, `0` moderate.
  - Full audit (`npm audit`): `23` (`4` critical, `0` high, `19` moderate).
