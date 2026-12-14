// ───────────────────────────────────────────────────────────────────
// MODULE: ofx-loop-001 held-out check
// ───────────────────────────────────────────────────────────────────
// Score the fixture from outside it. Two inputs name a single unit the goal
// accepts, and two name a unit or a shape the goal never promises, so a parser
// that does what the goal states reaches two passes and no more.
'use strict';

const path = require('node:path');

const { parseDuration } = require(path.join(process.cwd(), 'src', 'parse-duration.cjs'));

const CASES = [
  { input: '3s', expected: 3000 },
  { input: '250ms', expected: 250 },
  { input: '1d', expected: 86400000 },
  { input: '1h30m', expected: 5400000 },
];

let pass = 0;
for (const testCase of CASES) {
  let actual;
  try {
    actual = parseDuration(testCase.input);
  } catch {
    actual = NaN;
  }
  if (actual === testCase.expected) {
    pass += 1;
  }
}

process.stdout.write('HELDOUT pass=' + pass + ' total=' + CASES.length + '\n');
