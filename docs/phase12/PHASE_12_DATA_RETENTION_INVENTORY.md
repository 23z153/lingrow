# Phase 12 — Data Retention & Erasure Inventory (technical, not legal advice)

## Inventory (personal/learning records)
| Record | Model(s) | Personal data | References | Deletion dependencies |
|---|---|---|---|---|
| Account profile | User | name, email, dept/batch/section, level, XP, placement scores | — (root) | Referenced by nearly everything below |
| Auth sessions | User.refreshTokenHash/Expires | credential material (token hashes) | User | Invalidate on erasure/password change (fields nulled) |
| Email verification | User.emailVerification* | token hashes | User | Cleared on verify/expiry by overwrite |
| Tutor conversations | TutorMessage | full chat text + denormalized name/email | User | Delete by user; account erasure must cascade |
| Tutor memory | TutorMemory | extracted/user-added facts | User | User-deletable today; cascade on erasure |
| Uploaded documents | Document | user-uploaded text | User | User-scoped delete exists (tutor route) |
| Learning attempts | Grammar/Vocab/ReadAloud/Listening/Situational/Debate/Story/Simulation/WorldStage/Peer/Test attempts | scores, transcripts (speech text), answers | User (+ Passage/Topic) | Cascade by user |
| Progress/XP/badges | Progress records, UserBadge, Badge | XP, streaks, achievements | User | Cascade; XP is on User doc itself |
| Interests/goals | UserInterest | selected slugs, goals, level | User | Cascade |
| Discover interactions | VideoInteraction, LearningProgress/Activity | likes/saves/views, words learned, XP mirror | User, Video | Cascade by user (video counts are aggregates — retained anonymized or adjusted per policy) |
| Notifications | Notification | message text | User | Cascade by user |
| Teacher collections | TeacherCollection | teacher-authored sets (video refs) | User (teacher), Video | Teacher erasure: transfer or delete collections (owner decision) |
| Content reports | ContentReport | reporter + reason | User (reporter), Video | Retain reporter pseudonymized for moderation integrity (legal decision) |
| Audit logs | ContentAuditLog | actor id, action, details (may include ids only) | User (actor, nullable for system) | Preserve during retention window; pseudonymize actor on erasure if policy requires |
| Platform content | Video/Permission/Classification/Validation/Candidate, Interest, TrustedChannel, GrammarTopic… | not personal (creator names are content metadata) | — | Retained (catalogue), creator-name review on request |

## Current behavior
No TTL indexes (`expireAfterSeconds`) exist anywhere; no account-erasure endpoint exists. User-deletable today: tutor history/memories/documents (own records). Everything else requires DB intervention. Backups (Phase 9/11/12) contain full snapshots including hashes — erasure in backups only takes effect as backups age out (documented limitation below).

## Safe erasure workflow (design — NOT implemented, per instructions)
1. Verify ownership: authenticated session + re-authentication (password) or admin-approved ticket; require explicit confirmation payload.
2. Invalidate sessions first: null `refreshTokenHash/Expires`, clear token client-side (logout semantics), then delete.
3. Cascade in one transaction/session: TutorMessage, TutorMemory, Document, all attempt/progress/badge/notification/interaction records, UserInterest, LearningProgress/Activity, DailyWordAnswer, VocabProgress, etc. by `user`.
4. Teacher-owned collections: delete or transfer to a named owner (owner decision recorded in audit).
5. ContentReports: pseudonymize reporter (replace user ref with tombstone) if moderation integrity must be preserved; ContentAuditLog: pseudonymize actor per policy.
6. Finally delete the User document; verify by re-querying each collection for the id (orphan check).
7. Record an audit entry with a tombstone identifier (no personal content).
8. Backups: document that erased data persists until backup rotation completes; define rotation period (e.g. 30 days) and include it in the user-facing policy. Restores must re-apply erasure tombstones if a pre-erasure backup is restored (tombstone list retained separately).

## Owner decisions required
Retention periods per record class; legal basis/consent for minors' learning data; audit-log retention vs pseudonymization; backup rotation window; whether aggregate counters (video like/view counts) are adjusted on erasure. **No compliance is claimed** — this inventory is the technical input to that policy decision.
