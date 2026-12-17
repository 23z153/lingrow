'use strict';

const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const ReadingPassage = require('./models/ReadingPassage');
const curatedPassages = require('./data/curatedReadingPassages');
const { computeReadability } = require('./services/readabilityService');
const { cefrForTier, clampTier } = require('./config/readingConfig');

/**
 * Idempotently imports all curated Scholar's Citadel passages by slug using bulkWrite.
 * Can be called programmatically (e.g., from seed.js or tests) or via CLI.
 */
async function importCuratedPassages({ silent = false } = {}) {
  const docs = curatedPassages.map((raw) => {
    const metrics = computeReadability(raw.body);
    const tier = clampTier(raw.tier);
    const slug = String(raw.slug || '').trim().toLowerCase();
    if (!slug) {
      throw new Error(`Curated passage "${raw.title}" is missing a slug.`);
    }
    return {
      slug,
      title: String(raw.title || '').trim(),
      body: String(raw.body || '').trim(),
      interestKeys: Array.isArray(raw.interestKeys) ? raw.interestKeys : [],
      subtopic: String(raw.subtopic || '').trim(),
      tier,
      cefr: raw.cefr || cefrForTier(tier),
      wordCount: metrics.wordCount,
      readability: {
        fleschKincaid: metrics.fleschKincaid,
        avgSentenceLength: metrics.avgSentenceLength,
      },
      glossary: Array.isArray(raw.glossary) ? raw.glossary : [],
      questions: Array.isArray(raw.questions) ? raw.questions : [],
      source: 'curated',
      verified: true,
      needsReview: false,
      status: 'approved',
    };
  });

  if (docs.length > 0) {
    const ops = docs.map((doc) => ({
      updateOne: {
        filter: { slug: doc.slug },
        update: {
          $set: doc,
          $setOnInsert: {
            qualityStats: { timesRead: 0, averageScore: 0, flagCount: 0, thumbsUp: 0, thumbsDown: 0 },
          },
        },
        upsert: true,
      },
    }));
    await ReadingPassage.bulkWrite(ops, { ordered: false });
  }

  if (!silent) {
    console.log(`[importPassages] Imported/updated ${docs.length} curated reading passages.`);
  }
  return { count: docs.length };
}

async function runCli() {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/lingrow';
  await mongoose.connect(mongoUri);
  try {
    await importCuratedPassages({ silent: false });
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  runCli()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[importPassages] Failed:', err);
      process.exit(1);
    });
}

module.exports = {
  importCuratedPassages,
};
