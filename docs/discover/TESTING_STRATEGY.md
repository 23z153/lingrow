# Testing Strategy — Discover Realm

- **Framework:** Jest + Supertest + `mongodb-memory-server` (`backend/tests/discover.test.js`).
- **Covered Scenarios:**
  1. Interest catalog seeding & preference updates.
  2. Strict feed gating (`APPROVED` + verified permission + verified short-form + non-expired only).
  3. Rejection of title/duration-only short-form heuristics.
  4. Duplicate `(sourceType, externalId)` prevention (`409`).
  5. Cursor pagination deduplication.
  6. Mocked `YouTubeProvider` discovery & quota-exceeded error handling.
  7. Safe unconfigured provider degradation in `runDiscoveryCycle()`.
  8. English Booster idempotent XP, vocab save, speaking attempt, and cross-student isolation.
  9. Content reporting, admin resolution, audit logging, and RBAC (`403`).
  10. Teacher class-scoping enforcement (`403` outside `assignedClasses`).
- **Command:** `cd backend && npm test` (or `npx cross-env NODE_ENV=test jest tests/discover.test.js --runInBand`).
