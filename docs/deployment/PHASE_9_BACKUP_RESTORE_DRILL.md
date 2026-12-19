# Phase 9 — Backup / Restore Drill (staging only)

## Method choice

Host inspection: `mongodump`, `mongorestore`, `mongosh`, `mongod`, `mongo` are **not installed** on this machine (no Docker run either). The drill therefore used the application's own MongoDB Node driver (`mongodb@7.9.1` via Mongoose) to perform a logical EJSON export/import — the same driver-level mechanism available to any operator script:

1. **Backup:** for every collection in `lingrow_staging` except `discoverjoblocks` (see lock decision below): `find({}).toArray()` → `BSON.EJSON.stringify` → per-collection file + SHA-256 + document count + index specs in `manifest.json`.
2. **Integrity:** re-hash every file and re-count parsed documents against the manifest → all match.
3. **Restore:** fresh MongoMemoryServer instance, database `lingrow_recovery`: `insertMany(EJSON.parse(...))` per collection, then recreate every non-`_id` index from the captured specs. **The original staging database was never overwritten.**
4. **Verification:** per-collection count comparison (staging vs recovery), index listing on `discovervideos`, relationship check (`discovervideointeractions.user → users`, `.video → discovervideos`), and an application-level read: a production-mode server booted against `lingrow_recovery` performed login + Discover feed read successfully.

## Scheduler-lock decision

`discoverjoblocks` is **excluded** from backup/restore. Locks are ephemeral coordination state, not application data: restoring a stale lock could block ingestion or, worse, falsely appear owned. On recovery boot the scheduler recreates the collection/index via `DiscoverJobLock.init()` and acquires fresh leases. All durable data (users incl. refresh-token hashes, interests, interactions, progress, moderation audit logs, content) is included.

## Evidence (final drill run)

| Item | Result |
|---|---|
| Backup duration | **75 ms** (57 collections, manifest + SHA-256 verified) |
| Restore duration | **1,907 ms** (counts matched for every collection; 0 mismatches) |
| Indexes restored | `discovervideos`: `_id_, status_1, language_1, mainCategory_1, isEnglishLearning_1, sourceType_1_externalId_1, status_1_mainCategory_1_language_1, status_1_isEnglishLearning_1_publishedAt_-1` |
| Relationship check | interaction → video linked ✅ |
| App read on recovery DB | login 200, feed 200 containing the approved staging video ✅ |
| Backup location (this run) | `%TEMP%\phase9-backup-2026-12-11T17-21-58-242Z` (ephemeral; copy the method, not this path, for real staging) |

## Limitations / production guidance

- Logical EJSON export is correct for this data scale but is **not** a substitute for `mongodump`/snapshot backups at production scale; install MongoDB tools (or use Atlas snapshots) before production and repeat this drill with them.
- No point-in-time recovery, cross-region replication, or encryption-at-rest was exercised.
- Backup files contain full staging data (including password hashes) — treat with the same secrecy as the database; never commit them.
