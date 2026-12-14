'use strict';

const router = require('express').Router();
const User = require('../models/User');
const DailyActivity = require('../models/DailyActivity');
const DailyVocabularyAssignment = require('../models/DailyVocabularyAssignment');
const VocabProgress = require('../models/VocabProgress');
const WeakWord = require('../models/WeakWord');
const WeakWordDailyProgress = require('../models/WeakWordDailyProgress');
const GrammarProgress = require('../models/GrammarProgress');
const GrammarTopic = require('../models/GrammarTopic');
const GrammarAttempt = require('../models/GrammarAttempt');
const ReadAloudAttempt = require('../models/ReadAloudAttempt');
const ListeningAttempt = require('../models/ListeningAttempt');
const DebateAttempt = require('../models/DebateAttempt');
const SimulationSession = require('../models/SimulationSession');
const ExamAttempt = require('../models/ExamAttempt');
const { getDragonEvolution } = require('../services/progressService');
const { TIER_DETAILS, LEVELS } = require('../config/levelAccess');
const {
  recalculateUserStreaks,
  getMonthlyActivityCalendar,
  getDateInTimezone,
  resolveTimezone,
} = require('../services/activityService');

/**
 * Computes XP-based dragon evolution & current learner level progress from real DB records.
 */
function buildLevelProgress(userDoc) {
  const xp = Number(userDoc?.xp) || 0;
  const dragon = getDragonEvolution(xp);
  const currentLevel = userDoc?.level || LEVELS.BEGINNER;
  const tierInfo = TIER_DETAILS[currentLevel] || TIER_DETAILS[LEVELS.BEGINNER];
  return {
    level: currentLevel,
    tierTitle: tierInfo.displayName,
    rank: tierInfo.rank,
    badge: tierInfo.badge,
    dragon,
  };
}

/**
 * GET /api/dashboard/overview
 * Returns personalized student dashboard overview sourced strictly from MongoDB records.
 */
router.get('/overview', async (req, res) => {
  try {
    const userId = req.user._id;
    const userDoc = await User.findById(userId).lean();
    if (!userDoc) return res.status(404).json({ error: 'User not found' });

    const tz = resolveTimezone(userDoc.timezone);
    const todayDateStr = getDateInTimezone(new Date(), tz);

    const [
      streaks,
      activityDocs,
      completedDailyChallenges,
      masteredVocabProgress,
      masteredWeakWords,
      weakDailyDocs,
      grammarProgress,
      totalGrammarTopics,
      recentGrammarAttempts,
      recentReadAloudAttempts,
      readAloudCount,
      listeningCount,
      debateCount,
      simulationCount,
      examsCompleted,
    ] = await Promise.all([
      recalculateUserStreaks(userId, tz),
      DailyActivity.find({ userId }).sort({ activityDate: -1 }).lean(),
      DailyVocabularyAssignment.find({ userId, status: 'completed' })
        .sort({ completedAt: -1, updatedAt: -1 })
        .populate('assignedWordIds')
        .lean(),
      VocabProgress.find({ user: userId, mastered: true })
        .populate('word')
        .sort({ updatedAt: -1 })
        .lean(),
      WeakWord.find({ userId, stage: 'mastered' }).sort({ updatedAt: -1 }).lean(),
      WeakWordDailyProgress.find({ userId }).select('completedWords').lean(),
      GrammarProgress.findOne({ user: userId }).lean(),
      GrammarTopic.countDocuments(),
      GrammarAttempt.find({ user: userId }).sort({ createdAt: -1 }).limit(5).populate('topic', 'title').lean(),
      ReadAloudAttempt.find({ user: userId }).sort({ createdAt: -1 }).limit(5).populate('passage', 'title').lean(),
      ReadAloudAttempt.countDocuments({ user: userId }),
      ListeningAttempt.countDocuments({ user: userId }),
      DebateAttempt.countDocuments({ user: userId }),
      SimulationSession.countDocuments({ userId }),
      ExamAttempt.countDocuments({ studentId: userId, status: 'submitted' }),
    ]);

    // Aggregate activity totals from DailyActivity
    let totalActivities = 0;
    let totalChallengesCompleted = 0;
    const recentActivityList = [];

    for (const act of activityDocs) {
      totalActivities += act.totalActivities || 0;
      totalChallengesCompleted += act.challengesCompleted || 0;
      for (const item of act.recentItems || []) {
        recentActivityList.push({
          type: item.type,
          title: item.title,
          xpEarned: item.xpEarned || 0,
          dateStr: act.activityDate,
          at: item.at || act.updatedAt,
        });
      }
    }

    // Include legacy pre-DailyActivity attempts if DailyActivity has no items yet
    if (recentActivityList.length === 0) {
      for (const ga of recentGrammarAttempts) {
        recentActivityList.push({
          type: 'grammar',
          title: ga.topic?.title ? `Grammar: ${ga.topic.title}` : 'Grammar Trial',
          xpEarned: ga.xpEarned || 0,
          dateStr: getDateInTimezone(ga.createdAt, tz),
          at: ga.createdAt,
        });
      }
      for (const ra of recentReadAloudAttempts) {
        recentActivityList.push({
          type: 'read_aloud',
          title: ra.passage?.title ? `Read Aloud: ${ra.passage.title}` : 'Read Aloud Practice',
          xpEarned: 0,
          dateStr: getDateInTimezone(ra.createdAt, tz),
          at: ra.createdAt,
        });
      }
    }

    recentActivityList.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

    // Deduplicated vocabulary words mastered across modules
    const masteredWordMap = new Map();
    const registerMasteredWord = (wordText, meta) => {
      const key = String(wordText || '').toLowerCase().trim();
      if (!key || masteredWordMap.has(key)) return;
      masteredWordMap.set(key, meta);
    };

    for (const challenge of completedDailyChallenges) {
      for (const w of challenge.assignedWordIds || []) {
        registerMasteredWord(w.normalizedWord || w.word, {
          word: w.word,
          partOfSpeech: w.partOfSpeech,
          meaning: w.meaning,
          phonetic: w.phonetic,
          source: 'Daily Challenge',
          masteredAt: challenge.completedAt || challenge.updatedAt,
        });
      }
    }
    for (const vp of masteredVocabProgress) {
      if (vp.word?.word) {
        registerMasteredWord(vp.word.word, {
          word: vp.word.word,
          partOfSpeech: vp.word.partOfSpeech || 'vocabulary',
          meaning: vp.word.meaning || '',
          phonetic: '',
          source: 'Vocabulary Forest',
          masteredAt: vp.updatedAt,
        });
      }
    }
    for (const ww of masteredWeakWords) {
      registerMasteredWord(ww.word, {
        word: ww.word,
        partOfSpeech: 'vocabulary',
        meaning: ww.exampleSentence || '',
        phonetic: ww.phonetic || '',
        source: 'Weak Words Lab',
        masteredAt: ww.updatedAt,
      });
    }
    for (const wd of weakDailyDocs) {
      for (const w of wd.completedWords || []) {
        registerMasteredWord(w, {
          word: w.charAt(0).toUpperCase() + w.slice(1),
          partOfSpeech: 'vocabulary',
          meaning: '',
          phonetic: '',
          source: 'Weak Words Lab',
          masteredAt: wd.updatedAt || null,
        });
      }
    }

    const recentlyMasteredVocabulary = Array.from(masteredWordMap.values())
      .sort((a, b) => new Date(b.masteredAt || 0).getTime() - new Date(a.masteredAt || 0).getTime())
      .slice(0, 10);

    const levelProgress = buildLevelProgress(userDoc);
    const grammarTopicsCompleted = (grammarProgress?.completedTopicIds || []).length;
    const todayActivityDoc = activityDocs.find((d) => d.activityDate === todayDateStr) || null;

    res.json({
      student: {
        id: userDoc._id,
        name: userDoc.name,
        email: userDoc.email,
        role: userDoc.role,
        level: levelProgress.level,
        tierTitle: levelProgress.tierTitle,
        rank: levelProgress.rank,
        department: userDoc.department || '',
        batch: userDoc.batch || '',
        section: userDoc.section || '',
        timezone: tz,
      },
      xp: Number(userDoc.xp) || 0,
      levelProgress,
      streaks: {
        currentStreak: streaks.currentStreak,
        longestStreak: streaks.longestStreak,
        totalActiveDays: streaks.totalActiveDays,
        lastActiveDate: streaks.lastActiveDateStr,
        activeToday: streaks.activeToday,
      },
      stats: {
        totalXp: Number(userDoc.xp) || 0,
        currentStreak: streaks.currentStreak,
        longestStreak: streaks.longestStreak,
        totalActiveDays: streaks.totalActiveDays,
        totalVocabularyMastered: masteredWordMap.size,
        totalActivities,
        challengesCompleted: totalChallengesCompleted,
        todayActivities: todayActivityDoc?.totalActivities || 0,
        todayXp: todayActivityDoc?.xpEarned || 0,
      },
      overallActivity: {
        grammarTopicsCompleted,
        totalGrammarTopics,
        vocabularyMastered: masteredWordMap.size,
        dailyChallengesCompleted: completedDailyChallenges.length,
        readAloudCount,
        listeningCount,
        debateCount,
        simulationCount,
        examsCompleted,
      },
      recentActivity: recentActivityList.slice(0, 12),
      recentlyMasteredVocabulary,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/dashboard/activity?month=12&year=2026
 * Returns LeetCode-style single-month calendar data for the authenticated student.
 */
router.get('/activity', async (req, res) => {
  try {
    const userDoc = await User.findById(req.user._id).select('timezone').lean();
    if (!userDoc) return res.status(404).json({ error: 'User not found' });

    const monthRaw = req.query.month;
    const yearRaw = req.query.year;

    if (monthRaw !== undefined && (!Number.isInteger(Number(monthRaw)) || Number(monthRaw) < 1 || Number(monthRaw) > 12)) {
      return res.status(400).json({ error: 'month must be an integer between 1 and 12' });
    }
    if (yearRaw !== undefined && (!Number.isInteger(Number(yearRaw)) || Number(yearRaw) < 2000 || Number(yearRaw) > 2100)) {
      return res.status(400).json({ error: 'year must be an integer between 2000 and 2100' });
    }

    const calendar = await getMonthlyActivityCalendar(userDoc, yearRaw, monthRaw);
    res.json(calendar);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/dashboard/streaks
 * Returns exact DB-calculated streak metrics for the authenticated student.
 */
router.get('/streaks', async (req, res) => {
  try {
    const userDoc = await User.findById(req.user._id).select('timezone').lean();
    if (!userDoc) return res.status(404).json({ error: 'User not found' });

    const streaks = await recalculateUserStreaks(req.user._id, userDoc.timezone);
    res.json({
      currentStreak: streaks.currentStreak,
      longestStreak: streaks.longestStreak,
      totalActiveDays: streaks.totalActiveDays,
      lastActiveDate: streaks.lastActiveDateStr,
      activeToday: streaks.activeToday,
      timezone: streaks.timezone,
      todayDateStr: streaks.todayDateStr,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
