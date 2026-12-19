# Phase 12 — Release Candidate Record (no commit made)

## Identity
- Branch: `security/phase9-staging-operational-readiness`
- HEAD: `712d76808450378e57943fd8725ae75c33efcf0a` (unchanged; release = working tree on top)
- Baseline source hash manifest: `docs/security/PHASE_10_SOURCE_HASH_MANIFEST.txt` (Phase 10 point) superseded for release purposes by the Phase 12 verified backup below.
- **Phase 12 backup (release snapshot source):** `%TEMP%\opencode\phase12-backup-20261213-221251\` — `workspace.zip` SHA-256 `BD869A7207550D18027F9EAB9AEC28C01AA902B9B90B67F49817E750055E4C79`, `git.zip` included, `manifest.json` (568 files), `git-status-initial.txt`, `branch.txt`, `head.txt`. Recovery-verified 568/568 before implementation; re-verified at close.
- Predecessor backups retained: Phase 11 (`phase11-backup-20261212-231717`), Phase 10D (`phase10d-backup-20261212-223546`).

## Dependency versions (lockfile unchanged in Phase 12)
Node v22.19.0 (dev) · Express 4.22.3 · Mongoose 9.13.4 (mongodb 7.9.1) · mongodb-memory-server 12.0.0 (dev) · Vitest 5.1.2 (dev) · Supertest 7.2.2 (dev) · bcryptjs 2.4.3 · jsonwebtoken 9.0.3 · nodemailer 10.6.6. Production audit at last check emphasizes: 0 critical/high (Phase 10 audit; no dependency changes since).

## Environment requirements
See `backend/.env.staging.example` (now incl. Phase 10 discovery vars) + `.env.example`. Production minimum: `NODE_ENV=production`, `JWT_SECRET` (≥32 random bytes), `MONGO_URI` (private), `CORS_ORIGIN`, `FRONTEND_URL`, `PORT`; optional: `YOUTUBE_API_KEY` + `DISCOVER_YOUTUBE_DATA_API_ENABLED=true`, SMTP vars, Ollama (`OLLAMA_BASE_URL`, model `qwen2.5:3b` pulled).

## Verification evidence for this candidate
Full suite **37/358 green (366.77s)**, staging harness **45/45**, browser journeys/playback/race (Phase 10D/11 + 12 reruns), Ollama benchmark (configured model live), error-handling subprocess probes, accessibility scan 0 unlabeled. Details: `PHASE_12_TEST_EVIDENCE.md`.

## Startup (local, ephemeral demo DB)
```
cd backend
npm ci            # or npm install (lockfile committed in tree)
npm run dev       # or: npm start  (production mode w/ real env)
npm test          # 37 suites / 358 tests (MongoMemoryServer, ephemeral)
```
Demo accounts on seeded ephemeral DBs only (`student@lingrow.demo` etc. / `password123` in harness fixtures — **change/disable for any real deployment**).

## Rollback
1. Stop the server (`SIGTERM` → graceful exit 0 on Linux; taskkill on Windows dev).
2. Restore the Phase 12 backup: extract `workspace.zip` + `git.zip` over a clean copy of the repo, `npm ci` in `backend/`.
3. Or `git switch security/phase9-staging-operational-readiness` and re-apply the recorded dirty diff (`git-status-initial.txt` in the backup + `git diff` at release time).
4. Database: ephemeral/demo data is disposable; production data (when deployed) restores from the Phase 9 backup/restore procedure (separate recovery DB first, never overwrite live).

## Known limitations (carried, explicit)
Live Data-API key absent; Docker runtime unproven (static review only); TLS/proxy undecided; retention/erasure policy pending owner/legal decision; tree uncommitted pending owner-approved snapshot commit.
