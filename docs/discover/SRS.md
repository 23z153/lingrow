# Software Requirements Specification (SRS) — Discover Realm

## 1. Functional Requirements
- **FR-1 Interest Management:** Students can select/remove multiple interests, set CEFR level, learning goals, preferred language, and interest/English ratio (`0..1`).
- **FR-2 Vertical Short-Form Feed:** Paginated cursor-based feed with swipe/touch/keyboard navigation, loading/empty/error/retry states, mute toggle, like, save, not-interested, and report actions.
- **FR-3 Authorized Content & Providers:** Provider adapter interface (`BaseContentProvider`, `YouTubeProvider`, `LingrowProvider`, `ProviderRegistry`). No unauthorized scraping or media downloading.
- **FR-4 Validation & Moderation:** Explicit statuses (`PENDING`, `APPROVED`, `REJECTED`, `NEEDS_REVIEW`, `UNAVAILABLE`, `EXPIRED`). Only `APPROVED` videos with verified `VideoPermission` and non-expired licenses appear in student feeds.
- **FR-5 English Booster:** Vocabulary, sentence patterns, listening prompt, pronunciation/speaking practice (reusing `speech.js`), and quiz with idempotent XP.
- **FR-6 RBAC & Isolation:** Student progress/saved videos are private; teachers are scoped to `assignedClasses`; admin actions are audit-logged.

## 2. Non-Functional Requirements
- **Performance:** Bounded MongoDB queries, indexed schemas, lazy player loading, cursor pagination without duplicates.
- **Reliability:** Graceful degradation when `YOUTUBE_API_KEY` or Ollama is unavailable; isolated provider failures; job overlap locking.
