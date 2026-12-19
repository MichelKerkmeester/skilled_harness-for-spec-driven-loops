#!/usr/bin/env node
// Checks one mockup fidelity case against the recorded golden frames, then runs the whole crate
// gate so a frame can only pass while the code that draws it is green.
// Usage: node fidelity.cjs <case>
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const goldenPath = path.join(root, '.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/mockups.txt');

function frame(n) {
  const lines = fs.readFileSync(goldenPath, 'utf8').split('\n');
  const start = lines.findIndex((l) => l.startsWith(`=== Mockup ${n} `));
  if (start < 0) throw new Error(`mockup ${n} is not recorded`);
  const out = [];
  for (const l of lines.slice(start + 1)) {
    if (l.startsWith('style ') || l.startsWith('cursor ') || l.startsWith('=== ')) break;
    out.push(l);
  }
  return out;
}

const has = (n, text) => frame(n).some((l) => l.includes(text));
const row = (n, text) => frame(n).findIndex((l) => l.includes(text));
// Character column (not byte) of the first `│` on the frame row holding `text`.
const barColumn = (n, text) => {
  const l = frame(n)[row(n, text)];
  return l === undefined ? -1 : Array.from(l).indexOf('│');
};

const cases = {
  'bots-column': [
    ['mockup 1 bots column separator sits at column 30', () => barColumn(1, 'BOTS  4') === 30],
    ['mockup 1 draws nightly-report in full', () => has(1, 'nightly-report') && !has(1, 'nightly-rep…')],
    ['mockup 3 draws nightly-report in full', () => !has(3, 'nightly-rep…')],
  ],
  'date-forms': [
    ['mockup 1 schedule reads Next Mon 09:00', () => has(1, 'Next Mon 09:00')],
    ['mockup 3 next run reads Tomorrow 02:00 UTC', () => has(3, 'Tomorrow 02:00 UTC')],
  ],
  'transcript-chrome': [
    ['mockup 1 has no per-turn meta lines', () => !has(1, 'ada → archive') && !has(1, 'archive · now')],
    ['mockup 1 has no scroll marker row', () => !has(1, 'lines above')],
    ['mockup 1 opens the page with the Today divider and PgUp', () => has(1, 'Today') && has(1, 'PgUp')],
    ['mockup 1 draws no turn bullet', () => !has(1, '● ')],
    ['mockup 2 shows the 09:12 You turn under Today', () => has(2, '09:12  You') && has(2, 'Today')],
    ['mockup 2 has no meta line or scroll marker', () => !has(2, 'hello · 1m ago') && !has(2, 'lines above')],
  ],
  'run-detail-fullscreen': [
    ['mockup 4 first row is the RUN DETAIL title', () => frame(4)[0].trimStart().startsWith('RUN DETAIL')],
    ['mockup 4 draws no bots panel', () => !has(4, 'NEEDS YOU') && !has(4, 'FAILED  1') && !has(4, 'DONE  ')],
    ['mockup 4 keeps all three run record facts', () => has(4, 'Since approval   2 of 3 runs done')],
  ],
  'preview-delivery': [
    ['mockup 3 draws the Delivery heading', () => frame(3).some((l) => /│\s+Delivery\s*$/.test(l))],
    ['mockup 3 draws the unconfirmed delivery line', () => has(3, 'Report generated. Delivery not confirmed.')],
  ],
  'done-tab-glyph': [
    ['mockup 1 tab strip marks archive done', () => has(1, '✓ archive ×')],
    ['mockup 1 header still reads Updated 4s ago', () => has(1, 'Updated 4s ago')],
  ],
  'panel-order': [
    ['mockup 1 lists hello above digest', () => row(1, '? hello') >= 0 && row(1, '? hello') < row(1, '? digest')],
    ['mockup 2 lists hello above digest', () => row(2, '? hello') >= 0 && row(2, '? hello') < row(2, '? digest')],
    ['mockup 2 card reads DECISION  1 of 2', () => has(2, 'DECISION  1 of 2')],
  ],
};

const name = process.argv[2];
if (!cases[name]) {
  console.error(`unknown case "${name}"; known: ${Object.keys(cases).join(', ')}`);
  process.exit(2);
}
let ok = true;
for (const [label, test] of cases[name]) {
  let pass = false;
  try { pass = test(); } catch (e) { console.log(`error: ${e.message}`); }
  console.log(`${pass ? 'PASS' : 'FAIL'} ${label}`);
  ok = ok && pass;
}
if (!ok) process.exit(1);
const gate = spawnSync('bash', [path.join(__dirname, 'crate-gate.sh')], { stdio: 'inherit' });
process.exit(gate.status === 0 ? 0 : 1);
