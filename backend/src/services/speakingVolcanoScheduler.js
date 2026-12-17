'use strict';

const User = require('../models/User');
const Passage = require('../models/Passage');
const { getDateInTimezone } = require('./activityService');
const { getPersonalizedSpeakingVolcanoPassages } = require('./speakingVolcanoScraperService');

let schedulerTimer = null;
let initialTimer = null;
let tickInFlight = false;
let lastTickResult = null;

function resolveHighestUnlockedLevel(user) {
  const unlocked = typeof user?.getUnlockedLevels === 'function' ? user.getUnlockedLevels() : ['Beginner'];
  if (unlocked.includes('Advanced')) return 'Advanced';
  if (unlocked.includes('Intermediate')) return 'Intermediate';
  return 'Beginner';
}

/**
 * Single daily sweep across active onboarded students:
 * Ensures every student has 5 unique interest-personalized Read Aloud passages
 * scraped for their current local calendar day (`YYYY-MM-DD`).
 */
async function runDailySpeakingVolcanoTick(nowInput = new Date(), options = {}) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  if (tickInFlight) return { skipped: true };
  tickInFlight = true;

  const summary = {
    startedAt: now.toISOString(),
    studentsChecked: 0,
    studentsScraped: 0,
    passagesCreated: 0,
    errors: 0,
  };

  try {
    const students = await User.find({
      role: 'student',
      status: 'Active',
      onboardingCompleted: true,
    });

    for (const student of students) {
      summary.studentsChecked += 1;
      try {
        const batchDate = getDateInTimezone(now, student.timezone);
        const targetLevel = resolveHighestUnlockedLevel(student);
        const existingCount = await Passage.countDocuments({
          active: true,
          targetUser: student._id,
          level: targetLevel,
          batchDate,
        });

        if (existingCount >= 5) continue;

        const beforeCount = existingCount;
        const result = await getPersonalizedSpeakingVolcanoPassages({
          user: student,
          targetLevel,
          refresh: false,
          count: 5,
          forceScrape: Boolean(options.forceScrape),
          now,
        });
        const createdDelta = Math.max(0, (result.passages?.length || 0) - beforeCount);
        if (createdDelta > 0) {
          summary.studentsScraped += 1;
          summary.passagesCreated += createdDelta;
        }
      } catch (err) {
        summary.errors += 1;
        console.warn(`[speakingVolcanoScheduler] Error for student ${student.email}:`, err.message);
      }
    }

    lastTickResult = { ...summary, finishedAt: new Date().toISOString() };
    return lastTickResult;
  } finally {
    tickInFlight = false;
  }
}

function startSpeakingVolcanoScheduler(intervalMs = 60 * 60 * 1000) {
  if (process.env.NODE_ENV === 'test') return null;
  if (schedulerTimer) return schedulerTimer;

  initialTimer = setTimeout(() => {
    runDailySpeakingVolcanoTick().then((res) => {
      if (res && !res.skipped) {
        console.log(
          `[speakingVolcanoScheduler] Daily sweep complete: checked=${res.studentsChecked}, scraped=${res.studentsScraped}, created=${res.passagesCreated}`
        );
      }
    }).catch((err) => {
      console.error('[speakingVolcanoScheduler] Initial tick error:', err);
    });
  }, 5000);
  if (typeof initialTimer.unref === 'function') initialTimer.unref();

  schedulerTimer = setInterval(() => {
    runDailySpeakingVolcanoTick().catch((err) => {
      console.error('[speakingVolcanoScheduler] Periodic tick error:', err);
    });
  }, intervalMs);
  if (typeof schedulerTimer.unref === 'function') schedulerTimer.unref();

  return schedulerTimer;
}

function stopSpeakingVolcanoScheduler() {
  if (initialTimer) {
    clearTimeout(initialTimer);
    initialTimer = null;
  }
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}

function getSpeakingVolcanoSchedulerStatus() {
  return {
    active: Boolean(schedulerTimer),
    tickInFlight,
    lastTickResult,
  };
}

module.exports = {
  runDailySpeakingVolcanoTick,
  startSpeakingVolcanoScheduler,
  stopSpeakingVolcanoScheduler,
  getSpeakingVolcanoSchedulerStatus,
};
