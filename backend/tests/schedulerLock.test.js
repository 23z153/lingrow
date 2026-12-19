'use strict';

const mongoose = require('mongoose');
const Video = require('../src/models/discover/Video');
const {
  runDiscoveryCycle,
  acquireDistributedLock,
  releaseDistributedLock,
  DiscoverJobLock,
  startDiscoverScheduler,
  stopDiscoverScheduler,
} = require('../src/services/discover/ingestionPipeline');

describe('Phase 6: Mongoose 9 + MongoDB Driver 7 + MMS 12 + Scheduler Lock Compatibility', () => {
  test('CRUD, validation failure, and index inspection work under Mongoose 9 + Jest 30', async () => {
    expect(mongoose.connection.readyState).toBe(1);

    // 1. Register & create document
    const created = await Video.create({
      sourceType: 'lingrow',
      externalId: 'm9-compat-1',
      status: 'APPROVED',
      playbackType: 'html5_video',
      playbackRef: '/media/m9.mp4',
      title: 'Mongoose 9 Compat Video',
      durationSeconds: 30,
      isVertical: true,
      language: 'en',
      mainCategory: 'artificial-intelligence',
    });
    expect(created._id).toBeTruthy();

    // 2. Read back
    const found = await Video.findById(created._id).lean();
    expect(found.title).toBe('Mongoose 9 Compat Video');

    // 3. Update
    const updated = await Video.findByIdAndUpdate(
      created._id,
      { $set: { title: 'Mongoose 9 Updated' } },
      { returnDocument: 'after' }
    );
    expect(updated.title).toBe('Mongoose 9 Updated');

    // 4. Validate failing document
    await expect(
      Video.create({
        sourceType: 'invalid_source',
        externalId: 'm9-bad',
        playbackRef: '/media/bad.mp4',
        title: 'Bad',
        durationSeconds: 30,
        mainCategory: 'python',
      })
    ).rejects.toThrow();

    // 5. Create and inspect indexes
    await Video.init();
    const indexes = await Video.collection.getIndexes();
    expect(indexes).toHaveProperty('sourceType_1_externalId_1');
  });

  test('Distributed DiscoverJobLock prevents concurrent multi-instance execution and recovers expired leases', async () => {
    await DiscoverJobLock.deleteMany({});

    // Instance 1 acquires lock
    const acq1 = await acquireDistributedLock('test_lock_job', 60000, 'instance-1');
    expect(acq1).toBe(true);

    // Instance 2 cannot acquire active lock
    const acq2 = await acquireDistributedLock('test_lock_job', 60000, 'instance-2');
    expect(acq2).toBe(false);

    // Instance 2 cannot release Instance 1's lock
    await releaseDistributedLock('test_lock_job', 'instance-2');
    const stillLocked = await acquireDistributedLock('test_lock_job', 60000, 'instance-2');
    expect(stillLocked).toBe(false);

    // Instance 1 releases lock -> Instance 2 can acquire
    await releaseDistributedLock('test_lock_job', 'instance-1');
    const acq2After = await acquireDistributedLock('test_lock_job', 60000, 'instance-2');
    expect(acq2After).toBe(true);

    // Expired lease recovery
    await DiscoverJobLock.updateOne(
      { jobName: 'test_lock_job' },
      { $set: { lockedUntil: new Date(Date.now() - 5000) } }
    );
    const recovered = await acquireDistributedLock('test_lock_job', 60000, 'instance-3');
    expect(recovered).toBe(true);

    // Concurrent in-process runDiscoveryCycle skips second call
    const [r1, r2] = await Promise.all([
      runDiscoveryCycle({ maxTopics: 1, maxPerTopic: 1 }),
      runDiscoveryCycle({ maxTopics: 1, maxPerTopic: 1 }),
    ]);
    expect(Boolean(r1.skipped)).toBe(false);
    expect(Boolean(r2.skipped)).toBe(true);

    // Scheduler start/stop clean
    startDiscoverScheduler();
    stopDiscoverScheduler();
  });
});
