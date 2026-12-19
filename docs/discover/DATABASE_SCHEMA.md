# Database Schema — Discover Realm

All models live in `backend/src/models/discover/` and reference existing `User` (`_id`) identities:

1. `Interest` (`DiscoverInterest`): `slug` (unique), `name`, `group`, `isActive`, `order`, `keywords`. Index: `{ group: 1, isActive: 1, order: 1 }`.
2. `UserInterest` (`DiscoverUserInterest`): `user` (unique ref `User`), `interests[]`, `englishLevel`, `learningGoals[]`, `preferredLanguage`, `interestRatio`.
3. `VideoSource` (`DiscoverVideoSource`): `sourceType` (unique), `isActive`, `capabilities`, `rateLimitPerMinute`, `dailyQuotaLimit`, `quotaUsedToday`, `nextScheduledRun`, `lastStatus` (no secrets stored).
4. `VideoCandidate` (`DiscoverVideoCandidate`): raw discovered candidates; unique index `{ sourceType: 1, externalId: 1 }`.
5. `Video` (`DiscoverVideo`): canonical catalog with `status` (`PENDING|APPROVED|REJECTED|NEEDS_REVIEW|UNAVAILABLE|EXPIRED`), `playbackType`, `playbackRef`, `durationSeconds`, `isVertical`, `language`, `mainCategory`, `isEnglishLearning`, `expiresAt`. Indexes: `{ sourceType: 1, externalId: 1 }` (unique), `{ status: 1, mainCategory: 1, language: 1 }`, `{ status: 1, isEnglishLearning: 1, publishedAt: -1 }`.
6. `VideoPermission` (`DiscoverVideoPermission`): `video` (unique ref), `permissionVerified`, `embedAllowed`, `shortFormVerified`, `shortFormVerificationMethod`, `evidence`, `licenseType`, `licenseExpiresAt`.
7. `VideoClassification` (`DiscoverVideoClassification`): `video` (unique ref), `mainCategory`, `subcategories[]`, `difficulty`, `contentType`, `learningSuitability`, `confidence`, `classifiedBy`, `classifiedFrom` (`metadata_only|authorized_transcript`).
8. `VideoValidation` (`DiscoverVideoValidation`): audit trail of validation checks and evidence per video.
9. `VideoInteraction` (`DiscoverVideoInteraction`): unique `{ user: 1, video: 1 }`, `{ user: 1, lastInteractedAt: -1 }`, `{ user: 1, saved: 1, updatedAt: -1 }`.
10. `FeedSession` (`DiscoverFeedSession`): cursor pagination state with TTL (`expiresAt`).
11. `LearningActivity` (`DiscoverLearningActivity`): per-video English Booster vocabulary, sentence patterns, listening/speaking prompts, and quiz questions.
12. `LearningProgress` (`DiscoverLearningProgress`): per-user `completedActivityKeys[]` (idempotent XP), `wordsLearned[]`, quiz/speaking/pronunciation counters, `xpEarned`.
13. `ContentReport` (`DiscoverContentReport`): user-submitted reports (`OPEN|RESOLVED|DISMISSED`).
14. `ContentAuditLog` (`DiscoverContentAuditLog`): immutable log of admin/system moderation & source actions.
15. `TeacherCollection` (`DiscoverTeacherCollection`): class-scoped video/topic collections.
