# Phase 11 — Teacher & Admin Journey Report

## Teacher
| Journey step | Verdict | Evidence |
|---|---|---|
| Authentication + role enforcement | ✅ | Browser login at 5 viewports; student token → teacher APIs 403 (harness + suites) |
| Dashboard / class overview | ✅ | Browser verified; `/api/teacher/classes` returns assigned classes only (post-fix) |
| Student & class visibility | ✅ **fixed P11-D2** | Before: any teacher could list/read **all** students. After: assigned-class scoping mirrors Discover (`batch`/`section ∈ assignedClasses`, admin/unassigned-teacher institution view preserved). Tests: list excludes ECE-B student for CSE-A teacher; detail 403 out-of-class |
| Student progress visibility | ✅ | Discover `students-progress` section-scoped (harness + suite); teacher.js attempts scoped likewise |
| Attempt comments | ✅ **fixed P11-D2** | Out-of-class comment → 403; in-class → 200 (ReadAloudAttempt regression test) |
| Teacher collections (Discover) | ✅ | Create/list own collections; assigned-class enforcement on create (harness) |
| Content moderation | ◐ | Teachers can report/inspect via Discover teacher routes; approve/reject is admin-only by design (existing policy) |
| Notifications/support workflows | ◐ | No dedicated teacher-notification feature found in routes — not invented; in-app notifications are per-user generic |

## Admin
| Journey step | Verdict | Evidence |
|---|---|---|
| Authentication + role enforcement | ✅ | Router-wide `requireRole('admin')`; student/teacher → 403 on `/api/admin/users` (P11 test) |
| User management | ✅ | CRUD + bulk + status patch endpoints exist; suspended users rejected per-request by `requireAuth` and refresh |
| Discover administration | ✅ | Sources, moderation queue, approve/reject/review, reports, interests, analytics (suites + harness) |
| Trusted channels + quarantine + verification sweep | ✅ | Admin-only CRUD/poll/sweep (403 tested for student/teacher); audit entries asserted |
| Content audit history | ✅ | `ContentAuditLog` counts grow on approve/reject/auto-publish/quarantine (harness + suites) |
| System health/diagnostics | ✅ | `/api/health` (model/Ollama status), `/api/readiness` (DB-state accurate), `/api/admin/stats`, jobs status incl. channel polling |
| Scheduler status | ✅ | `/admin/jobs` exposes discovery/channel/verification state + intervals; locks verified single-owner per job |
| Configuration visibility | ◐ | Env-driven (documented in .env examples); no admin UI for env — by design, secrets stay server-side |
| Admin audit logging | ✅ | Admin mutations write audit records (sources/users/moderation/jobs); system pipeline actions logged as `system` |

Cross-role direct-call tests (student→admin/teacher APIs, teacher→admin) all return 403 as required. No privilege-escalation path found in the audited routes.
