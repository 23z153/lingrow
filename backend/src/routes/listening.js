const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const { requireMinXP } = require('../middleware/levelGate');
const ListeningClip = require('../models/ListeningClip');
const ListeningAttempt = require('../models/ListeningAttempt');
const { scoreListening } = require('../services/llmService');
const { awardXP } = require('../services/progressService');
const { canUserAccessLevel, recordActivityCompletion } = require('../services/progressionEngine');

// Normalize User.department / User.batch / query values to canonical ListeningClip.department codes.
function normalizeListeningDepartment(raw) {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return null;
  if (s === 'GENERAL') return 'General';
  if (/\bCSE\b|COMPUTER\s*SCIENCE|^CS(\b|-)/.test(s)) return 'CSE';
  if (/\bECE\b|ELECTRONICS\s*(AND|&)?\s*COMM/.test(s)) return 'ECE';
  if (/\bEEE\b|ELECTRICAL/.test(s)) return 'EEE';
  if (/\bMECH(ANICAL)?\b|^ME(\b|-)/.test(s)) return 'MECH';
  if (/\bCIVIL\b|^CE(\b|-)/.test(s)) return 'CIVIL';
  if (/\bIT\b|INFORMATION\s*TECH/.test(s)) return 'IT';
  if (/\bMBA\b|MANAGEMENT|BUSINESS/.test(s)) return 'MBA';
  return s;
}

// GET /api/listening/clips — Returns branch-relevant listening comprehension audio clips
router.get('/clips', requireAuth, requireMinXP(0, 'Listening Comprehension'), async (req, res) => {
  try {
    const unlocked = req.user.getUnlockedLevels ? req.user.getUnlockedLevels() : ['Beginner'];
    const highestUnlocked = unlocked.includes('Advanced') ? 'Advanced' : unlocked.includes('Intermediate') ? 'Intermediate' : 'Beginner';
    const rawLevel = req.query.level || highestUnlocked;
    const targetLevel = rawLevel.charAt(0).toUpperCase() + rawLevel.slice(1).toLowerCase();

    if (req.user.role === 'student' && !canUserAccessLevel(req.user, targetLevel)) {
      return res.status(403).json({
        error: `The ${targetLevel} tier is currently locked. Complete previous level activities to unlock.`,
        locked: true,
        requiredLevel: targetLevel,
        unlockedLevels: unlocked,
      });
    }

    const SAMPLE_SIZE = 5;
    // Students are scoped to their own branch (normalizing e.g. Mechanical -> MECH, Civil -> CIVIL).
    // Staff may pass ?department=... to preview any branch.
    const rawDept = req.user.role === 'student'
      ? (req.user.department || req.user.batch || '')
      : (req.query.department || req.user.department || '');
    const targetDept = normalizeListeningDepartment(rawDept) || 'General';
    const deptRegex = new RegExp(`^${targetDept.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');

    const picked = [];
    const seenIds = [];

    const appendMatches = async (match, limit) => {
      if (limit <= 0) return;
      const filter = seenIds.length
        ? { ...match, _id: { $nin: seenIds } }
        : match;
      const batch = await ListeningClip.aggregate([
        { $match: filter },
        { $sample: { size: limit } },
      ]);
      for (const doc of batch) {
        picked.push(doc);
        seenIds.push(doc._id);
      }
    };

    // 1. Exact branch + target level
    await appendMatches({ active: { $ne: false }, department: deptRegex, level: targetLevel }, SAMPLE_SIZE);

    // 2. Top up with General clips at target level (never mix in unrelated branches)
    if (picked.length < SAMPLE_SIZE && targetDept !== 'General') {
      await appendMatches({ active: { $ne: false }, department: /^General$/i, level: targetLevel }, SAMPLE_SIZE - picked.length);
    }

    // 3. If still empty at target level, try same branch across unlocked levels
    if (picked.length === 0) {
      await appendMatches({ active: { $ne: false }, department: deptRegex, level: { $in: unlocked } }, SAMPLE_SIZE);
    }

    // 4. Final branch-safe fallback: General clips across unlocked levels
    if (picked.length === 0 && targetDept !== 'General') {
      await appendMatches({ active: { $ne: false }, department: /^General$/i, level: { $in: unlocked } }, SAMPLE_SIZE);
    }

    res.json(picked);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/attempts', requireAuth, async (req, res) => {
  try {
    const { clipId, answerTranscript } = req.body;
    const clip = await ListeningClip.findById(clipId);
    if (!clip) return res.status(404).json({ error: 'Clip not found' });

    if (req.user.role === 'student' && !canUserAccessLevel(req.user, clip.level)) {
      return res.status(403).json({
        error: `This listening clip is in the ${clip.level} tier, which is currently locked. Complete previous level activities to unlock.`,
        locked: true,
        requiredLevel: clip.level,
        unlockedLevels: req.user.getUnlockedLevels ? req.user.getUnlockedLevels() : ['Beginner'],
      });
    }

    const result = await scoreListening({ question: clip.question, script: clip.script, answerTranscript });
    const attempt = await ListeningAttempt.create({ user: req.user._id, clip: clip._id, answerTranscript, score: result.score, feedback: result.feedback });

    const xpGain = Math.round(5 + result.score / 10);
    await awardXP(req.user, xpGain);

    const prog = await recordActivityCompletion({
      user: req.user,
      activityId: clip._id.toString(),
      activityType: 'listening',
      level: clip.level || 'Beginner',
      category: 'listening',
      score: result.score,
      xp: xpGain,
    }).catch((e) => {
      console.warn('[progression] Error recording listening completion:', e);
      return null;
    });

    res.status(201).json({ attempt, progression: prog });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
