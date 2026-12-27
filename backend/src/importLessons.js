'use strict';

/**
 * Repeatable CLI importer for Grammar Castle draft lessons (`LinGrow_Lessons/topic_<id>.json`).
 *
 * Guarantees:
 * - Always imports lessons with `status: "draft"` (never auto-publishes).
 * - Validates each lesson against the matching topic's question bank in the target DB.
 * - Never modifies or deletes topic `_id`, `questions`, `videoUrl`, or progress.
 * - Supports `--dry-run` and `--topics=1,2,3,...` (defaults to all `topic_*.json` present).
 *
 * Usage:
 *   node src/importLessons.js --dry-run
 *   node src/importLessons.js --topics=1,2,3,4,5,6,7,8,9,10
 *   node src/importLessons.js
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const connectDB = require('./config/db');
const GrammarTopic = require('./models/GrammarTopic');
const { validateLesson } = require('./services/lessonValidator');

function parseArgs(argv = process.argv.slice(2)) {
  const dryRun = argv.includes('--dry-run');
  let topicsFilter = null;
  let lessonsDir = path.join(__dirname, '..', '..', 'LinGrow_Lessons');
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith('--topics=')) {
      topicsFilter = argv[i].slice('--topics='.length).split(',').map((n) => Number(n.trim())).filter((n) => Number.isInteger(n) && n > 0);
    } else if (argv[i].startsWith('--dir=')) {
      lessonsDir = path.resolve(process.cwd(), argv[i].slice('--dir='.length));
    }
  }
  return { dryRun, topicsFilter, lessonsDir };
}

async function importLessons({ dryRun = false, topicsFilter = null, lessonsDir } = {}) {
  if (!fs.existsSync(lessonsDir)) {
    throw new Error(`Lessons directory not found: ${lessonsDir}`);
  }

  let files = fs.readdirSync(lessonsDir).filter((f) => /^topic_\d+\.json$/.test(f));
  files.sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));

  if (Array.isArray(topicsFilter) && topicsFilter.length > 0) {
    const allow = new Set(topicsFilter);
    files = files.filter((f) => allow.has(Number(f.match(/\d+/)[0])));
  }

  const report = { dryRun, imported: 0, skipped: 0, failed: 0, results: [] };

  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(lessonsDir, file), 'utf8'));
    const topic = await GrammarTopic.findOne({ topicId: raw.topicId });
    if (!topic) {
      report.failed += 1;
      report.results.push({ file, topicId: raw.topicId, ok: false, error: 'Matching topicId not found in database (run migrateGrammarTopics6To9.js and import-qbank first)' });
      continue;
    }

    const draftLesson = {
      ...raw.lesson,
      status: 'draft', // Always import as draft; only a human publishes.
      publishedAt: null,
      updatedAt: new Date(),
    };

    const validation = validateLesson(draftLesson, { questions: topic.questions || [] });
    if (!validation.valid) {
      report.failed += 1;
      report.results.push({ file, topicId: topic.topicId, title: topic.title, ok: false, errors: validation.errors, warnings: validation.warnings });
      continue;
    }

    // Never silently downgrade an already-published lesson during a bulk re-import.
    if (topic.lesson && topic.lesson.status === 'published') {
      report.skipped += 1;
      report.results.push({ file, topicId: topic.topicId, title: topic.title, ok: true, status: 'kept_published', note: 'Already published; skipped to avoid reverting live content' });
      continue;
    }

    if (!dryRun) {
      topic.lesson = draftLesson;
      await topic.save();
    }
    report.imported += 1;
    report.results.push({ file, topicId: topic.topicId, title: topic.title, ok: true, status: 'draft', warnings: validation.warnings });
  }

  if (!dryRun && report.imported > 0) {
    try {
      const grammarRoutes = require('./routes/grammar');
      if (typeof grammarRoutes.invalidateTopicCache === 'function') {
        grammarRoutes.invalidateTopicCache();
      }
    } catch (_) {}
  }

  return report;
}

if (require.main === module) {
  (async () => {
    const args = parseArgs();
    await connectDB();
    const report = await importLessons(args);
    console.log(JSON.stringify(report, null, 2));
    await mongoose.disconnect();
    process.exit(report.failed > 0 ? 1 : 0);
  })().catch(async (err) => {
    console.error('[importLessons] Error:', err.message);
    try { await mongoose.disconnect(); } catch (_) {}
    process.exit(1);
  });
}

module.exports = { importLessons, parseArgs };
