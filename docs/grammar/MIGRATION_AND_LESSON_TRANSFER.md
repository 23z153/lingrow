# Grammar Castle — Migration & Lesson Transfer Guide

This guide explains how to apply the Topics `#6`–`#9` → `#245`–`#248` migration, safely re-import the question bank, and transfer the **10 draft lessons (`#1`–`#10`)** to another database (staging, production, or a teammate's machine).

> **Important:** Run these commands in the exact order below. **Never** run `importQBank.js` before `migrateGrammarTopics6To9.js` on a database that still has the 4 seeded Intermediate/Advanced topics at `topicId` `6`–`9`.

---

## Step 1 — Migrate Topics `#6`–`#9` → `#245`–`#248` (Idempotent)

Script: [migrateGrammarTopics6To9.js](file:///D:/Lingrow/lingrow/backend/src/migrateGrammarTopics6To9.js)

What it does:
- Moves the 4 seeded topics (`Conditionals in Action`, `Essential Phrasal Verbs`, `Advanced Negative Inversions`, `Mixed Conditionals & Subjunctive Precision`) from `topicId: 6–9` to `topicId: 245–248`, **keeping their exact MongoDB `_id` and `level`**.
- Automatically writes an **EJSON backup** of `grammartopics`, `grammarprogresses`, `grammarattempts`, and `grammartestsessions` to `backups/grammar-migration-<timestamp>/` (git-ignored) before making any change.
- Aborts safely if any target `topicId` (`245`–`248`) is occupied by a different document.
- Safe to re-run: if already migrated, it writes nothing and reports `alreadyMigrated`.

```bash
cd backend

# 1. Preview changes (no backup written, no DB writes)
node src/migrateGrammarTopics6To9.js --dry-run

# 2. Run migration (creates timestamped backup in ../backups/)
node src/migrateGrammarTopics6To9.js
```

*(Optional: pass `--backup-dir /path/to/dir` to choose a custom backup folder. Point at another database by setting `MONGO_URI` in the shell environment before running.)*

---

## Step 2 — Safely Upsert `LinGrow_QBank` (Restores `#6`–`#9`)

Script: [importQBank.js](file:///D:/Lingrow/lingrow/backend/src/importQBank.js)

What it does:
- Refuses to overwrite Topics `#6`–`#9` if they still match the 4 seeded titles (reminds you to run Step 1 first).
- Upserts all 243 QBank files by `topicId`.
- **Preserves** existing topic `_id`s, question `_id`s/`questionId`s, `lesson` objects, `videoUrl`, and extra topics (`#244`–`#248`). Never calls `deleteMany({})`.

```bash
cd backend
npm run import-qbank
```

---

## Step 3 — Import the 10 Draft Lessons (`#1`–`#10`)

Source files: `LinGrow_Lessons/topic_1.json` through `LinGrow_Lessons/topic_10.json`  
Script: [importLessons.js](file:///D:/Lingrow/lingrow/backend/src/importLessons.js)

What it does:
- Validates every lesson against the target database's matching question bank (schema, visuals, answer indices, placeholders, raw HTML, copied test sentences).
- Always imports with **`status: "draft"`** — never auto-publishes.
- Skips already-published lessons so a re-import cannot accidentally revert live content.
- Never modifies `questions`, `_id`, or learner progress.

```bash
cd backend

# 1. Validate & preview against target DB (no writes)
node src/importLessons.js --topics=1,2,3,4,5,6,7,8,9,10 --dry-run

# 2. Import as draft
node src/importLessons.js --topics=1,2,3,4,5,6,7,8,9,10
```

### Alternative: Import via Admin API
You can also POST the JSON payload to `POST /api/admin/grammar-topics/lessons/import` (admin JWT required):
```json
{
  "lessons": [
    { "topicId": 1, "lesson": { "...from topic_1.json..." } }
  ]
}
```
All lessons imported via this endpoint also enter strictly as `status: "draft"`.

---

## Step 4 — Human Review & Publish
1. Sign in as an admin and open **Admin → Content Library**.
2. Click **Preview** on each topic (`#1`–`#10`) to check rendering and visuals.
3. Click **Publish lesson** only after human review. Student APIs never return `draft` lessons.

---

## Rollback Notes
- All backup files written by Step 1 are EJSON (preserving exact MongoDB `ObjectId`s) and live under `backups/` (git-ignored).
- To revert `topicId`s manually, restore the matching `*_grammartopics.json` snapshot into a fresh DB or move `245–248` back via `updateOne` only if `#6`–`#9` are not referenced by learner progress.
