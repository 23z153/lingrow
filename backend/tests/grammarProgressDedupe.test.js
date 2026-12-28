'use strict';

const mongoose = require('mongoose');
const GrammarProgress = require('../src/models/GrammarProgress');
const { dedupeGrammarProgress } = require('../src/scripts/dedupeGrammarProgress');

describe('dedupeGrammarProgress script', () => {
  it('dry-run reports duplicates without deleting, and --apply merges & builds unique index', async () => {
    const userId = new mongoose.Types.ObjectId();
    const otherUserId = new mongoose.Types.ObjectId();
    const topicA = new mongoose.Types.ObjectId();
    const topicB = new mongoose.Types.ObjectId();
    const topicC = new mongoose.Types.ObjectId();

    // Drop unique index temporarily to simulate pre-existing duplicate docs from the race condition
    try {
      await GrammarProgress.collection.dropIndex('userId_1');
    } catch (_err) {
      // Index may not exist yet in a fresh test DB
    }

    const keeperId = new mongoose.Types.ObjectId();
    const dup1Id = new mongoose.Types.ObjectId();
    const dup2Id = new mongoose.Types.ObjectId();

    await GrammarProgress.collection.insertMany([
      {
        _id: keeperId,
        userId,
        completedTopicIds: [topicA],
        bestScores: { [String(topicA)]: 70, [String(topicB)]: 40 },
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      },
      {
        _id: dup1Id,
        userId,
        completedTopicIds: [topicA, topicB],
        bestScores: { [String(topicA)]: 85, [String(topicB)]: 65 },
        createdAt: new Date('2026-01-02T00:00:00Z'),
        updatedAt: new Date('2026-01-02T00:00:00Z'),
      },
      {
        _id: dup2Id,
        userId,
        completedTopicIds: [topicC],
        bestScores: { [String(topicC)]: 90 },
        createdAt: new Date('2026-01-03T00:00:00Z'),
        updatedAt: new Date('2026-01-03T00:00:00Z'),
      },
      {
        _id: new mongoose.Types.ObjectId(),
        userId: otherUserId,
        completedTopicIds: [topicA],
        bestScores: { [String(topicA)]: 100 },
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      },
    ]);

    const quietLogger = { log: () => {} };

    // 1. Dry run must not delete anything
    const drySummary = await dedupeGrammarProgress({ apply: false, logger: quietLogger });
    expect(drySummary.duplicateUsers).toBe(1);
    expect(drySummary.documentsRemoved).toBe(0);
    expect(drySummary.indexCreated).toBe(false);
    expect(await GrammarProgress.countDocuments({ userId })).toBe(3);

    // 2. Apply merges union of completedTopicIds + max bestScores, deletes only duplicates, builds unique index
    const applySummary = await dedupeGrammarProgress({ apply: true, logger: quietLogger });
    expect(applySummary.duplicateUsers).toBe(1);
    expect(applySummary.documentsRemoved).toBe(2);
    expect(applySummary.indexCreated).toBe(true);

    const remaining = await GrammarProgress.find({ userId }).lean();
    expect(remaining).toHaveLength(1);
    expect(String(remaining[0]._id)).toBe(String(keeperId));
    expect(remaining[0].completedTopicIds.map(String).sort()).toEqual(
      [String(topicA), String(topicB), String(topicC)].sort()
    );
    expect(remaining[0].bestScores).toEqual({
      [String(topicA)]: 85,
      [String(topicB)]: 65,
      [String(topicC)]: 90,
    });

    // Unrelated user untouched
    expect(await GrammarProgress.countDocuments({ userId: otherUserId })).toBe(1);

    // Unique index is enforced
    await expect(
      GrammarProgress.collection.insertOne({
        userId,
        completedTopicIds: [],
        bestScores: {},
      })
    ).rejects.toMatchObject({ code: 11000 });

    // 3. Re-running is idempotent
    const secondRun = await dedupeGrammarProgress({ apply: true, logger: quietLogger });
    expect(secondRun.duplicateUsers).toBe(0);
    expect(secondRun.documentsRemoved).toBe(0);
  });
});
