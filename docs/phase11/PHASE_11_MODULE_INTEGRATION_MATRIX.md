# Phase 11 — Module Integration Matrix

Status key: ✅ complete+integrated · ◐ partial · 🔌 disconnected/unconfigured · ⛔ unverified here

| Module | Frontend | API | DB persistence | Auth/roles | Tests | Status |
|---|---|---|---|---|---|---|
| Auth & session (JWT + refresh cookie) | login view, silent refresh-retry | `/api/auth/*` | User.refreshTokenHash | all roles; suspended rejected per-request | auth suite + harness | ✅ |
| Onboarding/placement | views-onboarding | `/api/onboarding`, `/api/levels` | PlacementAttempt, User.level | student | onboardingLevels (50 tests) | ✅ |
| Grammar/Vocab/Listening/Story/Situational | views-student sections | module-gated routes | attempts/progress models | student+onboarded | dedicated suites | ✅ |
| AI Tutor + RAG + memory | tutor view + chatbot drawer | `/api/tutor/*`, `/api/chat` (auth-fixed) | TutorMessage/Memory (user-scoped, deletable) | student | tutorLiveTask, twoModelPipeline, memory tests | ✅ (Ollama local live; default model installed) |
| WeakWords/Idioms | views-weakwords/idioms | `/api/weakwords`, `/api/idioms` | daily sets/progress | student | weakwords/idioms suites | ✅ |
| Simulation / World Stage / Debate / GD / Peer | dedicated views | respective routes | session/attempt models | student (debate: auth-only) | simulation/debate/gd suites | ✅ |
| Tests/Challenges/Lessons | student views | `/api/tests|challenges|lessons` | Test/TestAttempt… | student (+teacher creation via test routes) | suites | ✅ |
| Progress & XP | dashboard/progress views | `/api/progress` | User.xp + Progress records | student | progress suite + P11 booster→XP test | ✅ (Discover XP mirrors into main XP via awardXP) |
| Notifications | drawer/badges | `/api/notifications` | Notification (user-scoped) | owner-only reads | P11 isolation test + daily-word suite | ✅ in-app; email ⛔ SMTP not configured (mock fallback) |
| Discover feed (60:40) | discover/* (player, pills) | `/api/v1/discover/*` | Video/FeedSession/interactions | student gate; teacher/admin sub-routes | discover + Phase10/10B/10C suites | ✅ keyless RSS; ◐ Data-API verification mock-proven (no key) |
| Discover admin (channels/quarantine/jobs) | discover-admin | admin-gated routes | TrustedChannel/audit logs | admin only (403 tested) | Phase10/10B/10C suites | ✅ |
| Teacher portal | views-teacher | `/api/teacher/*` (+ discover teacher) | attempts/users | teacher+admin, **assigned-class scoped (fixed)** | P11 scoping tests + gate suites | ✅ |
| Admin portal | views-admin | `/api/admin/*` router-gated | users/topics/stats | admin only | gate suites + P11 gate test | ✅ |
| Email delivery | — | verification/resend | User email fields | — | mock fallback path | 🔌 not configured (SMTP absent) |
| YouTube Data API verification | — | server-side only | Video/permission evidence | config-gated (default off) | mocked matrix (10C) | 🔌 requires owner key |
| Docker deployment | — | Dockerfile/compose | mongo volume | USER node, exec CMD | inspection only | ⛔ Docker unavailable on host |

No module was found "implemented but disconnected" at P0/P1 level after fixes; email and Data-API are configuration-gated absences, documented rather than faked.
