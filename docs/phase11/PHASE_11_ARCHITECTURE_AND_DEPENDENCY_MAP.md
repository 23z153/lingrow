# Phase 11 — Architecture and Dependency Map

Stack (unchanged): Node 22 CommonJS · Express 4 · Mongoose 9 / MongoDB 7 driver · vanilla JS frontend (static from `frontend/`) · Ollama local (`qwen2.5:3b` configured+installed, `deepseek-r1:1.5b` also installed) · Vitest/Supertest/MMS tests.

## Backend routers (`backend/src/app.js` mounts; all behind global `/api` rate-limit 1500/min unless noted)
| Mount | Auth chain | Purpose |
|---|---|---|
| `/api/auth` | public + refresh cookie | register (disabled in prod), login, refresh rotation, logout, verify-email |
| `/api/onboarding`, `/api/levels` | auth / public config | placement + level config |
| `/api/chat`, `/api/search`, `/api/models` | **requireAuth (fixed P11-D1)** | standalone AI chat, web search, model config |
| `/api/grammar|vocabulary|listening|story|situational|weakwords|tutor|simulation|idioms|peer|world-stage|gd|tests|challenges|lessons|notifications|progress|practice` | requireAuth + onboarded + module gate | learning modules |
| `/api/debate` | requireAuth only | debate arena |
| `/api/v1/discover` | requireAuth (+ per-route student/teacher/admin gates) | Discover Realm (Phase 10/10B) |
| `/api/teacher` | requireAuth + role(teacher,admin) + **assigned-class scoping (fixed P11-D2)** | class overview, attempts, comments |
| `/api/admin` | requireAuth + role(admin) router-wide | users, grammar topics, stats, tutor logs, question-bank scrape |

Health/readiness: `/api/health` (liveness + Ollama/model status), `/api/readiness` (503 unless mongoose readyState 1).

## Frontend (`frontend/index.html` → `js/app.js` VIEW_RENDERERS)
Modules: `api.js` (fetch wrapper, silent refresh-retry on 401), `app.js` (shell, nav, serialized setView — 10D), `views-student/teacher/admin/onboarding/dragon-academy/simulator/weakwords/idioms/world-stage`, `discover/*` (feed, player (IFrame API), preferences, interactions, booster, progress, admin), `speech.js`, `dragon-mascot.js`, `icons.js`. CSS: style, dragon-academy, weakwords, world-stage, discover. Init order: index script tags → DOMContentLoaded → session resume → `enterApp` → hash/session view restore.

## Data & services
59 models: 43 core (User, attempts/progress per module, TutorMessage/Memory, Notification, Test/TestAttempt, Passage, DailyWord…) + 16 Discover (Video, VideoPermission, VideoClassification/Validation, VideoCandidate, TrustedChannel, FeedSession, UserInterest, interactions, audit/report…). Services: ollamaClient (cascade), twoModelPipeline, ragService, memoryService, intentRouter, progressService/progressionEngine (XP), audienceEngine, simulation/worldStage/gd engines, emailService (SMTP optional, mock fallback), webSearch/scraper services (public APIs), Discover providers/pipeline/scheduler.

## Cross-module dependencies that matter
Auth token → `requireAuth` loads DB user per request (suspension honored everywhere) → module gates use `levelAccess` config; Discover booster XP flows through shared `awardXP` into main progress **and** mirrored `LearningProgress` (verified consistent — no disconnect defect); tutor memory/messages user-scoped; notifications user-scoped with duplicate-answer guards; scheduler locks shared between ingestion/channel/verification jobs.

## Operational status summary
Complete+integrated: auth/session, onboarding, all learning modules (suite-covered), tutor/RAG (local Ollama live), Discover (RSS keyless; Data API opt-in **not configured** — no key in env), scheduler/locks, notifications (in-app; email SMTP **not configured** → mock fallback), Docker Compose files present (build not exercised — no Docker on host, carried from Phase 10 audit).
