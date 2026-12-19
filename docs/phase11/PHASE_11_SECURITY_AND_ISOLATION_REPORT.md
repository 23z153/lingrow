# Phase 11 — Security and Isolation Report

Scope: code + live tests this phase. **Not a penetration test or certification.**

## Fixed defects (this phase)
- **P11-D1 (P1): unauthenticated AI/search surface.** `POST /api/chat`, `POST /api/search`, `GET /api/models` had no auth middleware (`req.user` was always undefined). Anonymous network callers could drive LLM inference and external search. Fixed with `requireAuth`; regression test: anonymous → 401, authenticated validation/config → 400/200.
- **P11-D2 (P1): teacher authorization gap.** `/api/teacher/students(/:id)`, attempt comments, and `/classes` ignored `assignedClasses` (any teacher could read any student's attempts). Fixed to mirror Discover's assigned-class enforcement; regression tests for list/detail/comment boundaries. Admins and unassigned teachers retain institution view (existing intended fallback).

## Verified controls
- **Authentication:** bcrypt passwords; access JWT (15m) + rotating refresh cookie (HttpOnly, Secure-in-prod, SameSite=Lax, Path=/api/auth, hashed at rest, single active hash); reuse of a rotated token → 401; logout invalidates server-side; suspended accounts rejected in `requireAuth` **and** refresh; expired tokens rejected (test).
- **Authorization:** router-wide admin gate; teacher/admin gates per route; student module gates (onboarded + level); Discover student/teacher/admin sub-gates re-verified by harness (403s).
- **Object-level isolation:** tutor history/memories/documents, notifications, progress, saved videos, booster progress all scoped by `req.user._id` (tests + harness). NoSQL-operator inputs: validated IDs/casts, JSON body limits (1mb), query filters built from allow-listed fields (existing injection suite in discover tests still green).
- **CORS:** production allow-list enforced (evil origin gets no ACAO; verified Phase 9 harness, unchanged). Credentials mode requires explicit origin.
- **Rate limiting:** auth 500/15min (429 verified), global API 1500/min, write limiter on mutations.
- **Secrets:** frontend key-material scan test; logs scanned clean (harness); `db.js` sanitized URIs; pipeline strips `key=` from errors; `.env` untracked/ignored, values never printed this phase.
- **XSS surface:** feed serializer strips internal fields; player validates video IDs and safe media refs; discovered content titles rendered via text/esc helpers in existing views (gate4 suites green). **Residual:** access token in `localStorage` (documented since Phase 10 audit; XSS would expose a 15-min token + silent refresh — redesign to httpOnly access cookie is future work, owner: frontend/security).
- **CSRF:** cookie-authenticated mutations are same-site (SameSite=Lax refresh cookie; access token is header-borne, not cookie-borne) — residual risk low for the current topology; production TLS/proxy decisions remain deployment-owned.
- **File uploads:** not present in audited flows (no multipart endpoints found in mounted routers); document upload route (`/api/tutor/documents/upload`) is auth+user-scoped (existing tests).
- **Audit logging:** admin mutations + pipeline decisions recorded (ContentAuditLog), verified by counts in harness/suites.

## Residual risks & owners
localStorage token (frontend/security), TLS/proxy & `trust proxy` (deployment), retention/erasure policy (product/legal), generous auth limiter 500/15min (acceptable for institutional deployment; revisit if internet-facing), single-session refresh (documented behavior).
