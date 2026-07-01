const assert = require('assert');
const { calculateStreak, calculateBestStreak, getCompletionRate, getMonthDays } = require('../app.js');

const records = {
  '2026-06-30': { habits: { water: true, exercise: true } },
  '2026-07-01': { habits: { water: true, exercise: true } },
  '2026-07-02': { habits: { water: true, exercise: false } },
  '2026-07-03': { habits: { water: true, exercise: true } },
  '2026-07-04': { habits: { water: true, exercise: true } }
};

const habits = [{ id: 'water' }, { id: 'exercise' }];

assert.strictEqual(calculateStreak('2026-07-04', records, habits), 2);
assert.strictEqual(calculateBestStreak(records, habits), 2);
assert.strictEqual(getCompletionRate('2026-07', records, habits), 60);
assert.strictEqual(getMonthDays(new Date('2026-07-01')).length, 31);

console.log('Tests passed');
