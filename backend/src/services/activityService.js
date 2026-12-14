'use strict';

const DailyActivity = require('../models/DailyActivity');
const User = require('../models/User');

const DEFAULT_TIMEZONE = 'Asia/Kolkata';

/**
 * Validates an IANA timezone string and returns a safe timezone (defaults to Asia/Kolkata).
 */
function resolveTimezone(tz) {
  const candidate = typeof tz === 'string' && tz.trim() ? tz.trim() : DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: candidate }).format(new Date());
    return candidate;
  } catch (_) {
    return DEFAULT_TIMEZONE;
  }
}

/**
 * Formats a Date into YYYY-MM-DD in the given IANA timezone.
 */
function getDateInTimezone(date = new Date(), tz = DEFAULT_TIMEZONE) {
  const safeTz = resolveTimezone(tz);
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

/**
 * Parses a YYYY-MM-DD string into UTC midnight timestamp (ms).
 */
function parseDateStrToUtcMs(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Exact calendar day difference (dateStrA - dateStrB) in days.
 */
function diffCalendarDays(dateStrA, dateStrB) {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((parseDateStrToUtcMs(dateStrA) - parseDateStrToUtcMs(dateStrB)) / msPerDay);
}

/**
 * Shifts a YYYY-MM-DD calendar date by deltaDays cleanly across month & year boundaries.
 */
function addDaysToDateStr(dateStr, deltaDays) {
  const utcMs = parseDateStrToUtcMs(dateStr) + deltaDays * 24 * 60 * 60 * 1000;
  const dt = new Date(utcMs);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Computes month metadata for a calendar month (month: 1..12).
 */
function getMonthMetadata(year, month) {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const startDateStr = `${year}-${String(month).padStart(2, '0')}-01`;
  const endDateStr = `${year}-${String(month).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;
  // JS getUTCDay(): 0=Sun..6=Sat -> convert to Monday-first offset 0=Mon..6=Sun
  const jsDay = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const firstWeekdayOffset = (jsDay + 6) % 7;
  const monthName = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, 1))
  );
  return { year, month, monthName, daysInMonth, startDateStr, endDateStr, firstWeekdayOffset };
}

/**
 * Computes currentStreak, longestStreak, totalActiveDays, and activeDaySet
 * from an array of YYYY-MM-DD strings with qualifying learning activity.
 */
function computeStreaksFromDates(activeDateStrings, todayDateStr) {
  const uniqueSorted = Array.from(
    new Set((activeDateStrings || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))
  ).sort();

  if (uniqueSorted.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      totalActiveDays: 0,
      lastActiveDateStr: null,
      activeToday: false,
      streakDaySet: new Set(),
    };
  }

  let longestStreak = 1;
  let run = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    const gap = diffCalendarDays(uniqueSorted[i], uniqueSorted[i - 1]);
    if (gap === 1) {
      run += 1;
      if (run > longestStreak) longestStreak = run;
    } else if (gap > 1) {
      run = 1;
    }
  }

  const lastActiveDateStr = uniqueSorted[uniqueSorted.length - 1];
  const activeToday = uniqueSorted.includes(todayDateStr);
  const yesterdayDateStr = addDaysToDateStr(todayDateStr, -1);

  // Current streak is active if the user completed an activity today or yesterday
  // (missing a full calendar day breaks the streak -> 0).
  let currentStreak = 0;
  let anchor = null;
  if (activeToday) {
    anchor = todayDateStr;
  } else if (uniqueSorted.includes(yesterdayDateStr)) {
    anchor = yesterdayDateStr;
  }

  if (anchor) {
    const activeSet = new Set(uniqueSorted);
    let cursor = anchor;
    while (activeSet.has(cursor)) {
      currentStreak += 1;
      cursor = addDaysToDateStr(cursor, -1);
    }
  }

  return {
    currentStreak,
    longestStreak,
    totalActiveDays: uniqueSorted.length,
    lastActiveDateStr,
    activeToday,
    streakDaySet: new Set(uniqueSorted),
  };
}

/**
 * Recalculates streaks from DailyActivity records in MongoDB and persists onto User.
 */
async function recalculateUserStreaks(userId, timezone = DEFAULT_TIMEZONE, referenceDate = new Date()) {
  const userDoc = await User.findById(userId).select('timezone streak longestStreak lastActiveDate');
  const tz = resolveTimezone(timezone || userDoc?.timezone);
  const todayDateStr = getDateInTimezone(referenceDate, tz);

  const activityDocs = await DailyActivity.find({
    userId,
    totalActivities: { $gt: 0 },
  })
    .select('activityDate')
    .sort({ activityDate: 1 })
    .lean();

  const dates = activityDocs.map((d) => d.activityDate);
  const stats = computeStreaksFromDates(dates, todayDateStr);

  const updateFields = {
    streak: stats.currentStreak,
    longestStreak: stats.longestStreak,
  };
  if (stats.lastActiveDateStr) {
    updateFields.lastActiveDate = new Date(`${stats.lastActiveDateStr}T12:00:00Z`);
  }

  await User.updateOne({ _id: userId }, { $set: updateFields });

  return {
    ...stats,
    timezone: tz,
    todayDateStr,
  };
}

/**
 * Records a meaningful learning activity for a user on a calendar date (in user's timezone).
 * Uses atomic upsert + optional dedupeKey to prevent duplicate inflation.
 */
async function recordLearningActivity({
  user,
  activityDate = null,
  xpEarned = 0,
  wordsLearned = 0,
  challengesCompleted = 0,
  activityType = 'learning',
  title = '',
  dedupeKey = null,
  incrementCount = true,
}) {
  const userId = user?._id || user;
  if (!userId) return null;

  let tz = user?.timezone;
  if (!tz) {
    const u = await User.findById(userId).select('timezone').lean();
    tz = u?.timezone;
  }
  const safeTz = resolveTimezone(tz);
  const dateStr =
    activityDate && /^\d{4}-\d{2}-\d{2}$/.test(activityDate)
      ? activityDate
      : getDateInTimezone(new Date(), safeTz);

  const safeXp = Math.max(0, Number(xpEarned) || 0);
  const safeWords = Math.max(0, Number(wordsLearned) || 0);
  const safeChallenges = Math.max(0, Number(challengesCompleted) || 0);
  const safeType = String(activityType || 'learning').trim();

  // Ensure document exists atomically
  try {
    await DailyActivity.findOneAndUpdate(
      { userId, activityDate: dateStr },
      {
        $setOnInsert: {
          userId,
          activityDate: dateStr,
          totalActivities: 0,
          xpEarned: 0,
          wordsLearned: 0,
          challengesCompleted: 0,
          activityTypes: [],
          dedupeKeys: [],
          recentItems: [],
        },
      },
      { upsert: true }
    );
  } catch (err) {
    if (err.code !== 11000) throw err;
  }

  const query = { userId, activityDate: dateStr };
  if (dedupeKey) {
    query.dedupeKeys = { $ne: String(dedupeKey) };
  }

  const incPayload = {
    xpEarned: safeXp,
    wordsLearned: safeWords,
    challengesCompleted: safeChallenges,
  };
  if (incrementCount) {
    incPayload.totalActivities = 1;
  }

  const updatePayload = {
    $inc: incPayload,
    $addToSet: { activityTypes: safeType },
  };
  if (dedupeKey) {
    updatePayload.$addToSet.dedupeKeys = String(dedupeKey);
  }
  if (incrementCount || title) {
    updatePayload.$push = {
      recentItems: {
        $each: [
          {
            type: safeType,
            title: title || safeType.replace(/_/g, ' '),
            xpEarned: safeXp,
            at: new Date(),
          },
        ],
        $slice: -15,
      },
    };
  }

  const updated = await DailyActivity.findOneAndUpdate(query, updatePayload, { new: true });
  const deduplicated = Boolean(dedupeKey && !updated);
  const doc = updated || (await DailyActivity.findOne({ userId, activityDate: dateStr }));

  const streaks = await recalculateUserStreaks(userId, safeTz);

  return {
    activity: doc,
    deduplicated,
    streaks,
  };
}

/**
 * Computes LeetCode-style intensity level (0..4) for a day's activity.
 */
function getActivityIntensity(dayDoc) {
  if (!dayDoc || !dayDoc.totalActivities) return 0;
  const acts = dayDoc.totalActivities || 0;
  const xp = dayDoc.xpEarned || 0;
  if (acts >= 5 || xp >= 90) return 4;
  if (acts >= 3 || xp >= 50) return 3;
  if (acts >= 2 || xp >= 25) return 2;
  return 1;
}

/**
 * Builds monthly activity calendar data for a given year & month (1..12).
 */
async function getMonthlyActivityCalendar(user, yearParam, monthParam) {
  const userId = user?._id || user;
  const tz = resolveTimezone(user?.timezone);
  const todayDateStr = getDateInTimezone(new Date(), tz);
  const [todayY, todayM] = todayDateStr.split('-').map(Number);

  const year = Number.isInteger(Number(yearParam)) && Number(yearParam) >= 2000 && Number(yearParam) <= 2100
    ? Number(yearParam)
    : todayY;
  const month = Number.isInteger(Number(monthParam)) && Number(monthParam) >= 1 && Number(monthParam) <= 12
    ? Number(monthParam)
    : todayM;

  const meta = getMonthMetadata(year, month);
  const docs = await DailyActivity.find({
    userId,
    activityDate: { $gte: meta.startDateStr, $lte: meta.endDateStr },
  }).lean();

  const byDate = new Map(docs.map((d) => [d.activityDate, d]));

  let activeDaysInMonth = 0;
  let totalActivitiesInMonth = 0;
  let xpInMonth = 0;
  let wordsInMonth = 0;
  let challengesInMonth = 0;

  const days = [];
  for (let d = 1; d <= meta.daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const doc = byDate.get(dateStr) || null;
    const totalActivities = doc?.totalActivities || 0;
    const xpEarned = doc?.xpEarned || 0;
    const wordsLearned = doc?.wordsLearned || 0;
    const challengesCompleted = doc?.challengesCompleted || 0;
    const streakMaintained = totalActivities > 0;

    if (streakMaintained) activeDaysInMonth += 1;
    totalActivitiesInMonth += totalActivities;
    xpInMonth += xpEarned;
    wordsInMonth += wordsLearned;
    challengesInMonth += challengesCompleted;

    days.push({
      dateStr,
      day: d,
      isToday: dateStr === todayDateStr,
      isFuture: dateStr > todayDateStr,
      totalActivities,
      xpEarned,
      wordsLearned,
      challengesCompleted,
      activityTypes: doc?.activityTypes || [],
      streakMaintained,
      intensityLevel: getActivityIntensity(doc),
    });
  }

  return {
    year: meta.year,
    month: meta.month,
    monthName: meta.monthName,
    timezone: tz,
    todayDateStr,
    daysInMonth: meta.daysInMonth,
    firstWeekdayOffset: meta.firstWeekdayOffset,
    days,
    summary: {
      activeDaysInMonth,
      totalActivitiesInMonth,
      xpInMonth,
      wordsInMonth,
      challengesInMonth,
    },
  };
}

module.exports = {
  DEFAULT_TIMEZONE,
  resolveTimezone,
  getDateInTimezone,
  diffCalendarDays,
  addDaysToDateStr,
  getMonthMetadata,
  computeStreaksFromDates,
  recalculateUserStreaks,
  recordLearningActivity,
  getActivityIntensity,
  getMonthlyActivityCalendar,
};
