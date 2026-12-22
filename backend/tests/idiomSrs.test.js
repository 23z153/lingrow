const { scheduleReview, legacyMastery, STATES, MAX_INTERVAL_DAYS } = require('../src/services/idiomSrs');

describe('Whispering Grove SRS engine', () => {
  test('exposes the five learning states in order', () => {
    expect(STATES).toEqual(['new', 'learning', 'familiar', 'strong', 'mastered']);
  });

  test('a new expression that passes moves to learning with a 1-day interval', () => {
    const r = scheduleReview({ state: 'new', score: 100, passed: true });
    expect(r.state).toBe('learning');
    expect(r.intervalDays).toBe(1);
    expect(r.nextReviewInDays).toBe(1);
    expect(r.advanced).toBe(true);
    expect(r.streak).toBe(1);
  });

  test('learning advances to familiar with a 2-day interval', () => {
    const r = scheduleReview({ state: 'learning', intervalDays: 1, streak: 1, score: 90, passed: true });
    expect(r.state).toBe('familiar');
    expect(r.intervalDays).toBe(2);
    expect(r.streak).toBe(2);
  });

  test('familiar does not advance on a single mediocre pass', () => {
    const r = scheduleReview({ state: 'familiar', intervalDays: 2, streak: 0, score: 70, passed: true });
    expect(r.state).toBe('familiar');
    expect(r.advanced).toBe(false);
  });

  test('familiar advances to strong after two consecutive successes', () => {
    const r = scheduleReview({ state: 'familiar', intervalDays: 2, streak: 1, score: 75, passed: true });
    expect(r.state).toBe('strong');
    expect(r.intervalDays).toBe(7);
  });

  test('a high score shortcuts the streak requirement', () => {
    const r = scheduleReview({ state: 'familiar', intervalDays: 2, streak: 0, score: 90, passed: true });
    expect(r.state).toBe('strong');
  });

  test('strong advances to mastered after three successes (14-day interval)', () => {
    const r = scheduleReview({ state: 'strong', intervalDays: 7, streak: 2, score: 80, passed: true });
    expect(r.state).toBe('mastered');
    expect(r.intervalDays).toBe(14);
  });

  test('an excellent score on strong gives the 30-day interval', () => {
    const r = scheduleReview({ state: 'strong', intervalDays: 7, streak: 0, score: 95, passed: true });
    expect(r.state).toBe('mastered');
    expect(r.intervalDays).toBe(30);
  });

  test('mastered keeps growing the interval but never beyond the cap', () => {
    const r1 = scheduleReview({ state: 'mastered', intervalDays: 14, streak: 5, score: 95, passed: true });
    expect(r1.state).toBe('mastered');
    expect(r1.intervalDays).toBe(21);
    const r2 = scheduleReview({ state: 'mastered', intervalDays: 30, streak: 6, score: 95, passed: true });
    expect(r2.intervalDays).toBe(MAX_INTERVAL_DAYS);
  });

  test('a failure steps the state down and schedules a 1-day relearn', () => {
    const r = scheduleReview({ state: 'mastered', intervalDays: 21, streak: 6, lapses: 1, score: 20, passed: false });
    expect(r.state).toBe('strong');
    expect(r.intervalDays).toBe(1);
    expect(r.nextReviewInDays).toBe(1);
    expect(r.streak).toBe(0);
    expect(r.lapses).toBe(2);
    expect(r.dropped).toBe(true);
  });

  test('a failure from new stays new', () => {
    const r = scheduleReview({ state: 'new', score: 0, passed: false });
    expect(r.state).toBe('new');
    expect(r.lapses).toBe(1);
  });

  test('scores are clamped to 0-100 and bad input is treated as 0', () => {
    expect(scheduleReview({ state: 'new', score: 500, passed: true }).state).toBe('learning');
    expect(scheduleReview({ state: 'new', score: -5, passed: true }).streak).toBe(1);
    expect(scheduleReview({ state: 'new', score: NaN, passed: false }).state).toBe('new');
  });

  test('an unknown state is treated as new', () => {
    const r = scheduleReview({ state: 'legendary', score: 100, passed: true });
    expect(r.state).toBe('learning');
  });

  test('the engine is deterministic', () => {
    const input = { state: 'familiar', intervalDays: 2, streak: 1, lapses: 0, score: 77, passed: true };
    expect(scheduleReview(input)).toEqual(scheduleReview(input));
  });

  test('legacy mastery projection is backward compatible', () => {
    expect(legacyMastery(undefined, 'mastered')).toBe('mastered');
    expect(legacyMastery(undefined, 'familiar')).toBe('familiar');
    expect(legacyMastery(undefined, 'new')).toBe('new');
    expect(legacyMastery('mastered', 'new')).toBe('mastered');
    expect(legacyMastery('familiar', 'new')).toBe('familiar');
    expect(legacyMastery('new', 'mastered')).toBe('mastered');
  });
});
