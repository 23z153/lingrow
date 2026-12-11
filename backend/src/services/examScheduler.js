const Exam = require('../models/Exam');
const ExamAttempt = require('../models/ExamAttempt');
const examService = require('./examService');

let schedulerTimer = null;
let tickInFlight = false;

/**
 * Single DB-backed scheduler sweep:
 * 1. Auto-start scheduled exams whose scheduledStartAt <= now.
 * 2. Auto-close live exams whose endsAt <= now (and finalize unsubmitted attempts).
 * 3. Finalize individual student attempts whose deadlineAt <= now.
 * 4. Auto-release scheduled exam results whose releaseAt <= now.
 */
async function runSchedulerTick(nowInput = new Date()) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  if (tickInFlight) return { skipped: true };
  tickInFlight = true;

  const summary = {
    startedExams: 0,
    closedExams: 0,
    finalizedAttempts: 0,
    releasedResults: 0,
  };

  try {
    // 1. Auto-start due scheduled exams
    const dueScheduled = await Exam.find({
      status: 'scheduled',
      scheduledStartAt: { $lte: now },
    });

    for (const candidate of dueScheduled) {
      const startAt = candidate.scheduledStartAt || now;
      const endsAt = new Date(
        startAt.getTime() + (candidate.settings?.durationMinutes || 30) * 60000
      );
      const transitioned = await Exam.findOneAndUpdate(
        { _id: candidate._id, status: 'scheduled' },
        {
          $set: {
            status: 'live',
            startedAt: startAt,
            endsAt,
            snapshotFrozenAt: candidate.snapshotFrozenAt || now,
          },
        },
        { new: true }
      );
      if (transitioned) {
        summary.startedExams += 1;
      }
    }

    // 2. Auto-close expired live exams and finalize open attempts
    const expiredLive = await Exam.find({
      status: 'live',
      endsAt: { $lte: now },
    });

    for (const candidate of expiredLive) {
      const closeTime = candidate.endsAt || now;
      const setFields = {
        status: 'closed',
        closedAt: closeTime,
      };
      if (
        candidate.resultsPolicy?.mode === 'after_close' &&
        !candidate.resultsManuallyHidden &&
        !candidate.resultsReleasedAt
      ) {
        setFields.resultsReleasedAt = now;
      }
      const closed = await Exam.findOneAndUpdate(
        { _id: candidate._id, status: 'live' },
        { $set: setFields },
        { new: true }
      );
      if (closed) {
        summary.closedExams += 1;
        const finalized = await examService.finalizePendingAttemptsForExam(closed, now);
        summary.finalizedAttempts += finalized.length;
      }
    }

    // 3. Finalize individual student attempts whose personal deadline expired before exam endsAt
    const expiredAttempts = await ExamAttempt.find({
      status: 'in_progress',
      deadlineAt: { $lte: now },
    });

    if (expiredAttempts.length > 0) {
      const examIds = [...new Set(expiredAttempts.map((a) => String(a.examId)))];
      const exams = await Exam.find({ _id: { $in: examIds } });
      const examMap = new Map(exams.map((e) => [String(e._id), e]));

      for (const att of expiredAttempts) {
        const exam = examMap.get(String(att.examId));
        if (!exam) continue;
        await examService.gradeAndFinalizeAttempt(exam, att, {
          autoSubmitted: true,
          now,
        });
        summary.finalizedAttempts += 1;
      }
    }

    // 4. Auto-release scheduled results whose releaseAt <= now
    const releaseRes = await Exam.updateMany(
      {
        status: { $in: ['live', 'closed'] },
        'resultsPolicy.mode': 'scheduled',
        'resultsPolicy.releaseAt': { $lte: now },
        resultsReleasedAt: null,
        resultsManuallyHidden: { $ne: true },
      },
      {
        $set: { resultsReleasedAt: now },
      }
    );
    summary.releasedResults = releaseRes.modifiedCount || 0;
  } finally {
    tickInFlight = false;
  }

  return summary;
}

function startExamScheduler(intervalMs = 10000) {
  if (schedulerTimer) return schedulerTimer;
  // Run once quickly on startup so missed scheduled events catch up immediately after restarts
  runSchedulerTick().catch((err) => {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[examScheduler] initial tick error:', err);
    }
  });
  schedulerTimer = setInterval(() => {
    runSchedulerTick().catch((err) => {
      if (process.env.NODE_ENV !== 'test') {
        console.error('[examScheduler] tick error:', err);
      }
    });
  }, intervalMs);
  if (typeof schedulerTimer.unref === 'function') {
    schedulerTimer.unref();
  }
  return schedulerTimer;
}

function stopExamScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}

module.exports = {
  runSchedulerTick,
  startExamScheduler,
  stopExamScheduler,
};
