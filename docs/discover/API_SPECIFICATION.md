# API Specification — Discover Realm (`/api/v1/discover`)

All routes require `Authorization: Bearer <token>`.

## Student Endpoints (`requireOnboarded`, `requireModuleAccess('discover')`)
- `GET /interests` — Returns active interest catalog and user preferences.
- `PUT /interests` — Updates `interests[]`, `englishLevel`, `learningGoals[]`, `preferredLanguage`, `interestRatio`.
- `GET /feed?limit=8&cursor=<id>&topic=<slug>` — Returns paginated `APPROVED` videos, `nextCursor`, `hasMore`, and `providerStatus`.
- `GET /videos/:id` — Returns eligible video details, classification, and user interaction state.
- `POST /videos/:id/interact` — Body `{ type: 'view'|'like'|'unlike'|'not_interested'|'complete', watchSeconds }`.
- `POST /videos/:id/save` / `DELETE /videos/:id/save` — Bookmark / unbookmark video.
- `GET /saved?page=1&limit=12` — Paginated saved videos.
- `POST /videos/:id/report` — Body `{ reason, details }`.
- `GET /videos/:id/booster` — Returns English Booster activities for the video.
- `POST /videos/:id/booster/quiz` — Body `{ answers: number[] }`; awards idempotent XP.
- `POST /videos/:id/booster/speaking` — Body `{ transcript, mode: 'speaking'|'pronunciation' }`.
- `POST /videos/:id/booster/vocab-save` — Body `{ word }`; saves to revision & links to `VocabProgress`.
- `GET /progress` — Returns user's Discover XP, words learned, quiz accuracy, and attempt counts.

## Teacher Endpoints (`requireRole('teacher', 'admin')`)
- `GET /teacher/collections` — Lists collections owned by teacher (or all for admin).
- `POST /teacher/collections` — Creates a class collection (enforces `assignedClasses` scope).
- `GET /teacher/students-progress` — Returns Discover progress scoped to teacher's `assignedClasses`.

## Admin Endpoints (`requireRole('admin')`)
- `GET /admin/candidates` — Paginated raw discovered candidates.
- `GET /admin/moderation` — Moderation queue (`PENDING` / `NEEDS_REVIEW`) with permission, classification, and validation evidence.
- `POST /admin/videos/create` — Creates LinGrow/Institution/Creator authorized video.
- `POST /admin/videos/:id/approve` / `reject` / `review` — Moderates video (audit-logged).
- `GET /admin/sources` / `POST /admin/sources` — View/update provider source config & quotas.
- `GET /admin/jobs` / `POST /admin/jobs/run` — View scheduler status or trigger a discovery cycle.
- `GET /admin/reports` / `POST /admin/reports/:id/resolve` — View/resolve content reports.
- `POST /admin/interests` / `PATCH /admin/interests/:slug` — Add or toggle interest categories.
- `GET /admin/analytics` — Aggregate counts and recent audit logs.
