/**
 * idiomSrs.js — Deterministic spaced-repetition scheduler for Whispering Grove.
 *
 * Five learning states: new → learning → familiar → strong → mastered
 *
 * Suggested review ladder (not unconditional):
 *   learning   → 1 day     (just met the expression)
 *   familiar   → 2 days    (one successful contextual use)
 *   strong     → 7 days    (two consecutive successes / high scores)
 *   mastered   → 14 days   (three consecutive successes)
 *   mastered+  → up to 30 days (high score on review grows the interval)
 *
 * Transitions depend on the score AND the consecutive-success streak, so a
 * lucky single answer cannot jump an expression to "mastered". Failures move
 * the state one step down and schedule a short relearn interval.
 *
 * The engine is pure and deterministic (only relative day counts are
 * returned; the caller stamps the actual date), which makes it testable.
 *
 * Backward compatibility: the legacy `mastery` field (new/familiar/mastered)
 * is still written by the route with its original rules. `legacyMastery`
 * here is only a read-side projection used by stats for docs that predate
 * the `state` field.
 */

const STATES = ['new', 'learning', 'familiar', 'strong', 'mastered'];
const MAX_INTERVAL_DAYS = 30;

const BASE_INTERVAL = {
  new: 0,
  learning: 1,
  familiar: 2,
  strong: 7,
  mastered: 14,
};

// Consecutive successful reviews normally required before advancing.
const ADVANCE_STREAK = {
  new: 1,
  learning: 1,
  familiar: 2,
  strong: 3,
  mastered: Infinity,
};

// A high score can shortcut the streak requirement.
const SHORTCUT_SCORE = {
  new: 60,
  learning: 60,
  familiar: 85,
  strong: 90,
  mastered: 101,
};

function clampScore(score) {
  const n = Number(score);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function nextState(current) {
  const idx = STATES.indexOf(current);
  return STATES[Math.min(STATES.length - 1, (idx === -1 ? 0 : idx) + 1)];
}

function prevState(current) {
  const idx = STATES.indexOf(current);
  return STATES[Math.max(0, (idx === -1 ? 0 : idx) - 1)];
}

/**
 * Compute the next scheduling state for an expression review.
 *
 * @param {Object} input
 * @param {string} [input.state='new']       current 5-state value
 * @param {number} [input.intervalDays=0]    current interval
 * @param {number} [input.streak=0]          consecutive successes
 * @param {number} [input.lapses=0]          total failures
 * @param {number} [input.score=0]           0-100 performance score
 * @param {boolean} [input.passed=true]      whether the activity passed
 * @returns {{state:string, intervalDays:number, nextReviewInDays:number,
 *            streak:number, lapses:number, advanced:boolean, dropped:boolean}}
 */
function scheduleReview({
  state = 'new',
  intervalDays = 0,
  streak = 0,
  lapses = 0,
  score = 0,
  passed = true,
} = {}) {
  const current = STATES.includes(state) ? state : 'new';
  const safeScore = clampScore(score);
  const safeInterval = Number.isFinite(Number(intervalDays)) ? Math.max(0, Number(intervalDays)) : 0;
  const safeStreak = Number.isFinite(Number(streak)) ? Math.max(0, Number(streak)) : 0;
  const safeLapses = Number.isFinite(Number(lapses)) ? Math.max(0, Number(lapses)) : 0;

  // -------- Failure path: step down, short relearn interval --------
  if (!passed) {
    const dropped = prevState(current);
    return {
      state: dropped,
      intervalDays: 1,
      nextReviewInDays: 1,
      streak: 0,
      lapses: safeLapses + 1,
      advanced: false,
      dropped: dropped !== current,
    };
  }

  // -------- Success path --------
  const nextStreak = safeStreak + 1;
  const canAdvance =
    nextStreak >= ADVANCE_STREAK[current] || safeScore >= SHORTCUT_SCORE[current];

  if (current === 'mastered') {
    // Already mastered: grow the interval on good reviews, cap at 30 days.
    const grown = Math.min(
      MAX_INTERVAL_DAYS,
      Math.max(BASE_INTERVAL.mastered, Math.round(Math.max(safeInterval, BASE_INTERVAL.mastered) * (safeScore >= 85 ? 1.5 : 1.2)))
    );
    return {
      state: 'mastered',
      intervalDays: grown,
      nextReviewInDays: grown,
      streak: nextStreak,
      lapses: safeLapses,
      advanced: false,
      dropped: false,
    };
  }

  if (canAdvance) {
    const advanced = nextState(current);
    let interval = BASE_INTERVAL[advanced];
    if (safeScore >= 90 && advanced === 'mastered') interval = 30;
    return {
      state: advanced,
      intervalDays: interval,
      nextReviewInDays: interval,
      streak: nextStreak,
      lapses: safeLapses,
      advanced: true,
      dropped: false,
    };
  }

  // Passed but not ready to advance: gently stretch the current interval.
  const stretched = Math.min(
    MAX_INTERVAL_DAYS,
    Math.max(1, Math.round(Math.max(safeInterval, 1) * 1.2))
  );
  return {
    state: current,
    intervalDays: stretched,
    nextReviewInDays: stretched,
    streak: nextStreak,
    lapses: safeLapses,
    advanced: false,
    dropped: false,
  };
}

/** Read-side projection for progress documents that predate `state`. */
function legacyMastery(state, mastery) {
  if (STATES.includes(state) && state !== 'new') {
    if (state === 'mastered') return 'mastered';
    if (state === 'learning') return 'familiar';
    return 'familiar';
  }
  return ['new', 'familiar', 'mastered'].includes(mastery) ? mastery : 'new';
}

module.exports = {
  STATES,
  MAX_INTERVAL_DAYS,
  BASE_INTERVAL,
  scheduleReview,
  legacyMastery,
};
