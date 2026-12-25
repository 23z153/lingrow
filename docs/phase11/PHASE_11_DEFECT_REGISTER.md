# Phase 11 — Defect Register

| ID | Sev | Module | Defect | Root cause | Fix | Regression test | Evidence |
|---|---|---|---|---|---|---|---|
| P11-D1 | P1 | app.js standalone endpoints | `/api/chat`, `/api/search`, `/api/models` invoked LLM/search/model-config **without authentication** (`req.user` always undefined) | Routes registered before auth import with no gate | `requireAuth` on all three (import moved up) | `phase11Integration.test.js`: anon 401 ×3, authed 400/200 | Enabling code + test pass in full suite |
| P11-D2 | P1 | teacher.js | Any teacher could list/read **all** students and comment on **any** attempt (no assigned-class check), inconsistent with Discover scoping | Router checked role only; ownership never enforced | Mirror Discover logic: assignedClasses scoping on list/detail/comment/classes (admin/unassigned unchanged) | `phase11Integration.test.js`: list/detail/comment boundaries | Tests pass; harness teacher isolation still 200/403-correct |
| UI-1 | P3 | frontend templates | 1–2 inputs per role view lack `<label>`/aria-label (chatbot/search) | Template inputs created without labels | **Not fixed** (multi-template touch in stabilization phase); owner action: add aria-labels | — (browser probe counts) | PHASE_11_UI_ACCESSIBILITY_REPORT |
| — | info | frontend race (10D) | Stale-renderer paint race | Completion-order painting | Fixed in 10D (token+queue); residual bounded paint-after-logout documented | race browser script + static guard test | Phase 10D reports |
| — | info | test infra | Full-suite hang from orphaned mongod contention (10C) | Fataled debug script left orphan; workers stalled | Environmental; diagnosed (gate4 alone 9/9), clean rerun | — | Phase 10C/11 evidence |

No P0 defects found. No other P1/P2 defects reproduced during journey/integration audits; suspected disconnects checked and cleared: Discover XP ↔ main XP (wired via `awardXP`, test-proven), notifications scoping, tutor memory isolation, email graceful mock fallback (unconfigured, labelled).

## Live-verification additions (post-Phase 11)
| ID | Sev | Module | Defect | Fix + evidence |
|---|---|---|---|---|
| DEF-1 | P1 | teacher/admin/notifications/peer routes + server | Invalid ObjectId in unguarded async handlers crashed the whole process (live-reproduced: `GET /api/teacher/students/not-an-id` → CastError → exit 1) | ID guards on teacher detail/comment, admin status/delete, notification read (malformed IDs → 404), and peer end/rate (malformed IDs → 400, valid-but-missing session IDs → 404) + global `unhandledRejection` guard in `server.js`; regression tests (invalid-ID barrage + peer participation) in `phase11Integration.test.js`; live matrix re-run clean |
| DEF-2 | P2 | peer.js | Session end/rate had no participant check (IDOR) | Participant-only 403; tests for outsider vs participant |
| DEF-3 | P2 | views-student lessons | Blank page on empty lessons catalog | Empty-state render; live re-verified + test |
| DEF-4 | P3 | tutor intent routing | Some correction phrasings route to generic fallback reply instead of correction (live qwen follow-ups correct) | Open — routing tuning future work |
| UI-1 | P3 | frontend templates | 1–2 unlabeled inputs per role view | Open — owner action (aria-labels) |

## Phase 12 updates

| ID | Sev | Module | Defect (Phase 12 status) | Root cause | Fix | Regression test | Evidence |
|---|---|---|---|---|---|---|---|
| DEF-4 | P3 | backend/src/services/intentRouter.js, twoModelPipeline.js | Correction/rewrite phrasing matched no grammar trigger; casual catch-all swallowed learning requests; Lane 3 configured draft model (qwen2.5:7b) not installed on host; GEC detector missed subject-verb errors so quoted sentences falsely "corrected" | Missing grammar triggers; no learning-request guard; hardcoded draft model not installed; GEC not targeting the quoted sentence | Added correction/rewrite grammar triggers + LEARNING_REQUEST_SIGNALS in intentRouter; Lane 2 targets quoted sentence via regex; installed-model fallback for draft/verifier; GEC fall-through to draft+verifier when only Capitalization errors | backend/tests/phase12Regression.test.js (14 routing cases + follow-up + injection + accessibility scan) | Routing bench 10/14 -> 14/14; live correction now explains "I went..." via draft+verifier (~1.8s); follow-up context correct; injection refused; full suite green |
| UI-1 | P3 | frontend/js (9 files) | ~39 unlabeled inputs across role views (aria-labels missing) | Template inputs created without labels | Scripted aria-label injection (87 labels) across app.js, views-student.js, views-teacher.js, views-admin.js, views-simulator.js, views-world-stage.js, views-idioms.js, views-onboarding.js, discover/discover-interactions.js; automated static scan test added | phase12Regression.test.js accessibility scan | Rescan: 0 unlabeled controls |
| global unhandledRejection | info | backend/server.js | Unexpected rejections / uncaught exceptions killed the process silently (no tiered policy) | None | Tiered policy: expected CastError -> log and continue; unexpected rejection/uncaughtException -> log then controlled graceful shutdown (exit 1) | subprocess error-handling probe (CastError survives w/ readiness 200; generic rejection -> controlled exit 1) | Probe results recorded in PHASE_12_ERROR_HANDLING_AND_RECOVERY.md |
