# Phase 11 — Performance Report (measured, local staging)

Environment: Windows workstation, Node 22.19.0 server, MongoMemoryServer (local mongod 8.3.16), system Chrome headless. Single-run samples unless noted — indicative, not load-test-grade.

## API timings (in-process fetch against production-mode server)
| Endpoint | Status | Time |
|---|---|---|
| GET /api/health (first call, incl. Ollama tag probe) | 200 | 576ms |
| GET /api/readiness | 200 | 2ms |
| POST /api/auth/login (bcrypt verify) | 200 | 87ms |
| GET /api/v1/discover/feed?limit=8 | 200 | 49ms |
| GET /api/progress/me | 200 | 9ms |
| GET /api/tutor/history (empty) | 200 | 4ms |
| GET /api/teacher/students with student token | 403 | 3ms |

## Browser
- Login→dashboard (incl. page load + auth): 1.66–1.95s across 15 viewport/role journeys; dominant cost is static JS (views-student.js ~305KB uncompressed, app.js ~70KB) served locally — no compression/minification pipeline exists (documented optimization candidate, not changed this phase).
- Discover feed API itself: ~10–50ms in harness/playback runs.

## AI
- Rules classification: <10ms. Ollama `qwen2.5:3b`: 0.7–3.4s per classification (10D bench, fits 6s budget). Tutor two-model pipeline latency is model-bound (seconds); timeouts/fallbacks verified in suites. No per-request classification on feed reads (background only) — feed stays read-only over pre-processed content.

## DB queries
Feed uses bounded candidate query (≤150) + batch permission lookup + indexes on (status, category, language), (status, isEnglishLearning), (status, shortFormStatus), (sourceType, externalId) unique. No N+1 observed in audited feed path; teacher progress uses two bounded queries. No index changes were needed or made.

## Limitations
Single-user local measurements; no concurrency/load testing, no Atlas/network variance, no memory profiling series beyond process observation during suites (workers idle-normal). No speculative optimizations were introduced; no before/after improvement is claimed.
