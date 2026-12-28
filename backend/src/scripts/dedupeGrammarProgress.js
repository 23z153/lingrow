'use strict';

require('dotenv').config();
const GrammarProgress = require('../models/GrammarProgress');

/**
 * Safely merge duplicate GrammarProgress documents for the same userId.
 *
 * - Dry-run by default: logs what would be merged/removed without mutating data.
 * - With apply=true: updates the oldest document (keeper) with the union of
 *   completedTopicIds and the max score per key in bestScores, deletes ONLY the
 *   redundant duplicate documents, and rebuilds/verifies the unique userId index.
 *
 * Usage:
 *   node src/scripts/dedupeGrammarProgress.js           # dry-run
 *   node src/scripts/dedupeGrammarProgress.js --apply   # merge duplicates & build index
 */
function mergeBestScores(docs) {
  const merged = {};
  for (const doc of docs) {
    const raw = doc.bestScores;
    if (!raw) continue;
    const entries = raw instanceof Map ? raw.entries() : Object.entries(raw);
    for (const [k, v] of entries) {
      const num = Number(v);
      if (!Number.isFinite(num)) continue;
      if (merged[k] === undefined || num > merged[k]) {
        merged[k] = num;
      }
    }
  }
  return merged;
}

function mergeCompletedTopicIds(docs) {
  const seen = new Set();
  const merged = [];
  for (const doc of docs) {
    for (const id of doc.completedTopicIds || []) {
      const key = String(id);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push(id);
    }
  }
  return merged;
}

async function dedupeGrammarProgress({ apply = false, logger = console } = {}) {
  const duplicateGroups = await GrammarProgress.aggregate([
    { $group: { _id: '$userId', count: { $sum: 1 }, ids: { $push: '$_id' } } },
    { $match: { count: { $gt: 1 } } },
  ]);

  const summary = {
    apply,
    duplicateUsers: duplicateGroups.length,
    documentsRemoved: 0,
    indexCreated: false,
    details: [],
  };

  for (const group of duplicateGroups) {
    const docs = await GrammarProgress.find({ userId: group._id })
      .sort({ createdAt: 1, _id: 1 })
      .lean();

    if (docs.length <= 1) continue;

    const keeper = docs[0];
    const duplicates = docs.slice(1);
    const duplicateIds = duplicates.map((d) => d._id);
    const mergedCompleted = mergeCompletedTopicIds(docs);
    const mergedScores = mergeBestScores(docs);

    const detail = {
      userId: String(group._id),
      keptId: String(keeper._id),
      removedIds: duplicateIds.map(String),
      completedCount: mergedCompleted.length,
      bestScoresCount: Object.keys(mergedScores).length,
    };
    summary.details.push(detail);

    if (apply) {
      // Update keeper first so no progress is lost even if interrupted.
      await GrammarProgress.collection.updateOne(
        { _id: keeper._id },
        {
          $set: {
            completedTopicIds: mergedCompleted,
            bestScores: mergedScores,
            updatedAt: new Date(),
          },
        }
      );
      const delRes = await GrammarProgress.deleteMany({ _id: { $in: duplicateIds } });
      summary.documentsRemoved += delRes.deletedCount || 0;
      logger.log(
        `[dedupeGrammarProgress] Merged userId=${detail.userId}: kept=${detail.keptId}, ` +
          `removed=${delRes.deletedCount}, completed=${detail.completedCount}, scores=${detail.bestScoresCount}`
      );
    } else {
      logger.log(
        `[dedupeGrammarProgress] [DRY RUN] userId=${detail.userId}: would keep=${detail.keptId}, ` +
          `remove=${duplicateIds.length} (${detail.removedIds.join(', ')}), ` +
          `merged completed=${detail.completedCount}, scores=${detail.bestScoresCount}`
      );
    }
  }

  if (apply) {
    await GrammarProgress.createIndexes();
    summary.indexCreated = true;
    logger.log('[dedupeGrammarProgress] Verified/created GrammarProgress indexes.');
  } else if (duplicateGroups.length === 0) {
    logger.log('[dedupeGrammarProgress] No duplicate GrammarProgress records found.');
  } else {
    logger.log(
      `[dedupeGrammarProgress] [DRY RUN] Found ${duplicateGroups.length} user(s) with duplicates. ` +
        'Re-run with --apply to merge and rebuild the unique index.'
    );
  }

  return summary;
}

if (require.main === module) {
  const apply = process.argv.includes('--apply');
  const connectDB = require('../config/db');
  connectDB()
    .then(() => dedupeGrammarProgress({ apply }))
    .then((summary) => {
      console.log('[dedupeGrammarProgress] Done:', {
        apply: summary.apply,
        duplicateUsers: summary.duplicateUsers,
        documentsRemoved: summary.documentsRemoved,
        indexCreated: summary.indexCreated,
      });
      process.exit(0);
    })
    .catch((err) => {
      console.error('[dedupeGrammarProgress] Error:', err);
      process.exit(1);
    });
}

module.exports = { dedupeGrammarProgress, mergeBestScores, mergeCompletedTopicIds };
