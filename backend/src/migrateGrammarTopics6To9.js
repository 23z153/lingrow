'use strict';

/**
 * Repeatable, idempotent migration: moves the 4 seeded Intermediate/Advanced
 * GrammarTopic documents from topicId 6–9 to topicId 245–248 while keeping
 * their exact MongoDB `_id` and `level`.
 *
 * MUST RUN BEFORE `backend/src/importQBank.js` on any database that still has
 * the 4 seeded topics sitting at topicId 6–9.
 *
 * Usage:
 *   node src/migrateGrammarTopics6To9.js --dry-run
 *   node src/migrateGrammarTopics6To9.js
 *   node src/migrateGrammarTopics6To9.js --backup-dir ../backups/custom
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const { EJSON } = require('bson');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const connectDB = require('./config/db');

const MIGRATION_MAP = [
  { from: 6, to: 245, title: 'Conditionals in Action (Zero, First, Second & Third)' },
  { from: 7, to: 246, title: 'Essential Phrasal Verbs for Fluent Speech' },
  { from: 8, to: 247, title: 'Advanced Negative Inversions & Rhetorical Fronting' },
  { from: 9, to: 248, title: 'Mixed Conditionals & Subjunctive Precision' },
];

const SEEDED_TITLE_SET = new Set(MIGRATION_MAP.map((m) => m.title));

function parseArgs(argv = process.argv.slice(2)) {
  const dryRun = argv.includes('--dry-run');
  let backupDir = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--backup-dir' && argv[i + 1]) {
      backupDir = path.resolve(process.cwd(), argv[i + 1]);
      i += 1;
    } else if (argv[i].startsWith('--backup-dir=')) {
      backupDir = path.resolve(process.cwd(), argv[i].slice('--backup-dir='.length));
    }
  }
  return { dryRun, backupDir };
}

async function backupGrammarCollections(db, targetDir) {
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = targetDir || path.join(__dirname, '..', '..', 'backups', `grammar-migration-${ts}`);
  fs.mkdirSync(dir, { recursive: true });

  const collections = ['grammartopics', 'grammarprogresses', 'grammarattempts', 'grammartestsessions'];
  const summary = [];
  for (const name of collections) {
    const exists = await db.listCollections({ name }).hasNext();
    const docs = exists ? await db.collection(name).find({}).toArray() : [];
    const file = path.join(dir, `${ts}_${name}.json`);
    fs.writeFileSync(file, EJSON.stringify(docs, { relaxed: false }, 2), 'utf8');
    summary.push({ collection: name, count: docs.length, file });
  }
  return { dir, summary };
}

async function runMigration(db, { dryRun = false, backupDir = null } = {}) {
  const col = db.collection('grammartopics');
  const plan = {
    dryRun,
    wouldMove: [],
    alreadyMigrated: [],
    skipped: [],
    conflicts: [],
    backup: null,
    moved: [],
  };

  for (const item of MIGRATION_MAP) {
    const atTarget = await col.findOne({ topicId: item.to });
    const atSource = await col.findOne({ topicId: item.from });
    const byTitle = await col.findOne({ title: item.title });

    if (atTarget && atTarget.title === item.title) {
      plan.alreadyMigrated.push({
        topicId: item.to,
        _id: String(atTarget._id),
        level: atTarget.level,
        title: item.title,
      });
      continue;
    }

    if (atSource && atSource.title === item.title) {
      if (atTarget) {
        plan.conflicts.push({
          from: item.from,
          to: item.to,
          reason: `Target topicId ${item.to} is occupied by "${atTarget.title}" (${atTarget._id})`,
        });
        continue;
      }
      plan.wouldMove.push({
        _id: String(atSource._id),
        from: item.from,
        to: item.to,
        level: atSource.level,
        title: atSource.title,
      });
      continue;
    }

    if (byTitle) {
      plan.alreadyMigrated.push({
        topicId: byTitle.topicId,
        _id: String(byTitle._id),
        level: byTitle.level,
        title: byTitle.title,
        note: `Found at topicId ${byTitle.topicId} (not ${item.from})`,
      });
      continue;
    }

    plan.skipped.push({ from: item.from, to: item.to, title: item.title, reason: 'Seeded topic not present in database' });
  }

  if (plan.conflicts.length > 0) {
    const err = new Error(`Migration aborted due to ${plan.conflicts.length} conflict(s): ${JSON.stringify(plan.conflicts)}`);
    err.plan = plan;
    throw err;
  }

  if (dryRun || plan.wouldMove.length === 0) {
    return plan;
  }

  // Always back up before modifying any documents.
  plan.backup = await backupGrammarCollections(db, backupDir);

  for (const m of plan.wouldMove) {
    const res = await col.updateOne(
      { _id: new mongoose.Types.ObjectId(m._id), topicId: m.from },
      { $set: { topicId: m.to } }
    );
    if (res.modifiedCount !== 1) {
      throw new Error(`Expected to move 1 document for _id=${m._id} (${m.from} -> ${m.to}), modified=${res.modifiedCount}`);
    }
    const verify = await col.findOne({ _id: new mongoose.Types.ObjectId(m._id) });
    if (!verify || verify.topicId !== m.to || verify.level !== m.level) {
      throw new Error(`Verification failed after moving _id=${m._id} to topicId=${m.to}`);
    }
    plan.moved.push(m);
  }

  try {
    const grammarRoutes = require('./routes/grammar');
    if (typeof grammarRoutes.invalidateTopicCache === 'function') {
      grammarRoutes.invalidateTopicCache();
    }
  } catch (_) {}

  return plan;
}

if (require.main === module) {
  (async () => {
    const args = parseArgs();
    await connectDB();
    const plan = await runMigration(mongoose.connection.db, args);
    console.log(JSON.stringify(plan, null, 2));
    if (plan.dryRun) {
      console.log('[migrate] Dry run complete — no backup written and no database documents modified.');
    } else if (plan.moved.length > 0) {
      console.log(`[migrate] Moved ${plan.moved.length} topic(s) to topicId 245–248. Now run: npm run import-qbank`);
    } else {
      console.log('[migrate] Already migrated — 0 changes needed.');
    }
    await mongoose.disconnect();
    process.exit(0);
  })().catch(async (err) => {
    console.error('[migrate] Error:', err.message);
    try { await mongoose.disconnect(); } catch (_) {}
    process.exit(1);
  });
}

module.exports = {
  MIGRATION_MAP,
  SEEDED_TITLE_SET,
  runMigration,
  backupGrammarCollections,
  parseArgs,
};
