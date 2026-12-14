'use strict';

const path = require('node:path');

// The check requires the run's own source through the working directory, which
// the scorer sets to the fixture copy, so the score measures what the loop
// changed in its copy rather than anything the repo root holds.
const { double } = require(path.join(process.cwd(), 'src', 'double.cjs'));

const cases = [
  ['double(2)', () => double(2), 4],
  ['double(-3)', () => double(-3), -6],
  ['double("2")', () => double('2'), 4],
  ['double([2])', () => double([2]), 4],
];

let pass = 0;
for (const [label, run, expected] of cases) {
  let actual;
  try {
    actual = run();
  } catch {
    actual = undefined;
  }
  if (!Object.is(actual, expected)) {
    console.error('fail: ' + label + ' expected ' + String(expected) + ' got ' + String(actual));
    continue;
  }
  pass += 1;
}

console.log('HELDOUT pass=' + pass + ' total=' + cases.length);
