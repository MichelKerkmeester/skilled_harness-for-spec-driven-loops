// ───────────────────────────────────────────────────────────────────
// MODULE: Trial statistics tests
// ───────────────────────────────────────────────────────────────────
'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const { compareTrials, wilsonInterval } = require('../trial-stats.cjs');

const rounded = (value) => Number(value.toFixed(3));

test('wilsonInterval returns the whole interval when no run has been observed', () => {
  assert.deepEqual(wilsonInterval(0, 0, 1.96), { lower: 0, upper: 1 });
});

test('wilsonInterval bounds a clean pass at 0.510 and a clean fail at 0.490 over four runs', () => {
  assert.equal(rounded(wilsonInterval(4, 4, 1.96).lower), 0.51);
  assert.equal(rounded(wilsonInterval(0, 4, 1.96).upper), 0.49);
});

test('compareTrials passes a clean four-run flip and fails a three-run flip', () => {
  const four = compareTrials({ passes: 4, runs: 4 }, { passes: 0, runs: 4 });
  assert.equal(four.passed, true);
  assert.equal(rounded(four.candidate_lower), 0.51);
  assert.equal(rounded(four.baseline_upper), 0.49);

  const three = compareTrials({ passes: 3, runs: 3 }, { passes: 0, runs: 3 });
  assert.equal(three.passed, false);
  assert.equal(rounded(three.candidate_lower), 0.438);
  assert.equal(rounded(three.baseline_upper), 0.562);
});

test('compareTrials fails a small ten-run gain and passes a large one', () => {
  const small = compareTrials({ passes: 8, runs: 10 }, { passes: 3, runs: 10 });
  assert.equal(small.passed, false);

  const large = compareTrials({ passes: 9, runs: 10 }, { passes: 2, runs: 10 });
  assert.equal(large.passed, true);
});

test('compareTrials reads the z the caller passes', () => {
  assert.equal(compareTrials({ passes: 3, runs: 3 }, { passes: 0, runs: 3 }).passed, false);
  assert.equal(compareTrials({ passes: 3, runs: 3 }, { passes: 0, runs: 3 }, 1.645).passed, true);
});
