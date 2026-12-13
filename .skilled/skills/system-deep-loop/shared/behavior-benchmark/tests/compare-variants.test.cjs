// ───────────────────────────────────────────────────────────────────
// MODULE: compare-variants tests
// ───────────────────────────────────────────────────────────────────
// Pin that two result directories pair by scenario and sample, that only
// graded, held-out, executed rows survive the filter, that a differing identity
// or an ambiguous leg refuses with exit 2 naming the scenario, that an
// unreadable result file fails naming its path, and that the verdict follows the
// pair minimum, the Wilson bound and the regression cap rather than the raw win
// count.
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { loadResults, primaryMetric } = require('../compare-variants.cjs');

const CLI_PATH = path.join(__dirname, '..', 'compare-variants.cjs');
const INCUMBENT_SCORE = 0.5;
const CHALLENGER_WIN = 0.75;
const CHALLENGER_LOSS = 0.25;
const SCENARIO_HASH = 'a'.repeat(64);
const OTHER_SCENARIO_HASH = 'b'.repeat(64);

// ─────────────────────────────────────────────────────────────────────────────
// 2. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'compare-variants-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function scenarioIds(count) {
  return Array.from(
    { length: count },
    (_, index) => 'rvb-scenario-' + String(index + 1).padStart(2, '0')
  );
}

// Build the row shape the runner writes, so the tool reads synthetic results
// with the same field names a real run produces.
function gradedRow(options = {}) {
  const {
    scenarioId,
    leg = 'incumbent',
    family = 'review',
    metricName = 'recall',
    score = INCUMBENT_SCORE,
    sampleIndex,
    status = 'graded',
    split = 'heldout',
    executionState = 'executed',
    scenarioSha256 = SCENARIO_HASH,
    keyId = 'ofx-review',
    keyVersion = 1,
  } = options;

  return {
    schemaVersion: 2,
    scenarioId,
    leg,
    provenance: {
      grader: 'script',
      evidenceClass: 'fake-executor',
      executionState,
      scenarioSha256,
    },
    ...(sampleIndex === undefined ? {} : { sampleIndex, sampleCount: 2 }),
    outcome: {
      status,
      reason: null,
      grader: 'script',
      family,
      keyId,
      keyVersion,
      split,
      passed: status === 'graded',
      metrics: status === 'graded' ? { [metricName]: score } : null,
    },
  };
}

function fileNameFor(row) {
  const sample = row.sampleIndex === undefined
    ? ''
    : '.sample-' + String(row.sampleIndex).padStart(3, '0');
  return row.scenarioId + '-' + row.leg + sample + '.result.json';
}

function writeRows(dir, rows) {
  for (const row of rows) {
    fs.writeFileSync(path.join(dir, fileNameFor(row)), JSON.stringify(row, null, 2) + '\n');
  }
}

// Both sides score every scenario listed, so a test only states the difference
// it cares about.
function writePairedDirs(t, scenarios, incumbentFor, challengerFor) {
  const incumbentDir = tempDir(t);
  const challengerDir = tempDir(t);
  writeRows(incumbentDir, scenarios.map((scenarioId) => incumbentFor(scenarioId)));
  writeRows(challengerDir, scenarios.map((scenarioId) => challengerFor(scenarioId)));
  return { incumbentDir, challengerDir };
}

function compareDirs(incumbentDir, challengerDir, extraArgs = []) {
  return spawnSync(
    process.execPath,
    [CLI_PATH, '--incumbent', incumbentDir, '--challenger', challengerDir, ...extraArgs],
    { encoding: 'utf8' }
  );
}

function parseReport(result) {
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. VERDICTS
// ─────────────────────────────────────────────────────────────────────────────

test('twelve challenger wins adopt and the report repeats exactly', (t) => {
  const { incumbentDir, challengerDir } = writePairedDirs(
    t,
    scenarioIds(12),
    (scenarioId) => gradedRow({ scenarioId, leg: 'incumbent' }),
    (scenarioId) => gradedRow({ scenarioId, leg: 'challenger', score: CHALLENGER_WIN })
  );

  const first = compareDirs(incumbentDir, challengerDir);
  const report = parseReport(first);
  assert.equal(report.pairs, 12);
  assert.equal(report.b, 12);
  assert.equal(report.c, 0);
  assert.equal(report.ties, 0);
  assert.equal(report.dropped, 0);
  assert.ok(report.interval.lower > 0.5, 'expected a lower bound above one half');
  assert.ok(report.interval.upper <= 1);
  assert.equal(report.verdict, 'adopt');

  const second = compareDirs(incumbentDir, challengerDir);
  assert.equal(second.stdout, first.stdout);
});

test('a three-to-two split stays inconclusive', (t) => {
  const scenarios = scenarioIds(5);
  const wins = new Set(scenarios.slice(0, 3));
  const { incumbentDir, challengerDir } = writePairedDirs(
    t,
    scenarios,
    (scenarioId) => gradedRow({ scenarioId, leg: 'incumbent' }),
    (scenarioId) => gradedRow({
      scenarioId,
      leg: 'challenger',
      score: wins.has(scenarioId) ? CHALLENGER_WIN : CHALLENGER_LOSS,
    })
  );

  const report = parseReport(compareDirs(incumbentDir, challengerDir, ['--min-pairs', '5']));
  assert.equal(report.pairs, 5);
  assert.equal(report.b, 3);
  assert.equal(report.c, 2);
  assert.ok(report.interval.lower <= 0.5, 'three wins of five cannot clear one half');
  assert.equal(report.verdict, 'inconclusive');
});

test('fewer pairs than the minimum stays inconclusive', (t) => {
  const { incumbentDir, challengerDir } = writePairedDirs(
    t,
    scenarioIds(6),
    (scenarioId) => gradedRow({ scenarioId, leg: 'incumbent' }),
    (scenarioId) => gradedRow({ scenarioId, leg: 'challenger', score: CHALLENGER_WIN })
  );

  const report = parseReport(compareDirs(incumbentDir, challengerDir));
  assert.equal(report.pairs, 6);
  assert.equal(report.b, 6);
  assert.equal(report.c, 0);
  assert.ok(report.interval.lower > 0.5, 'the sample is clean, only too small');
  assert.equal(report.verdict, 'inconclusive');
});

test('a below-minimum sample of pure losses stays inconclusive', (t) => {
  const { incumbentDir, challengerDir } = writePairedDirs(
    t,
    scenarioIds(3),
    (scenarioId) => gradedRow({ scenarioId, leg: 'incumbent' }),
    (scenarioId) => gradedRow({ scenarioId, leg: 'challenger', score: CHALLENGER_LOSS })
  );

  const report = parseReport(compareDirs(incumbentDir, challengerDir));
  assert.equal(report.pairs, 3);
  assert.equal(report.b, 0);
  assert.equal(report.c, 3);
  assert.ok(report.interval.upper > 0.5, 'only the regression cap could reject this sample');
  assert.equal(report.verdict, 'inconclusive');

  const atMinimum = parseReport(compareDirs(incumbentDir, challengerDir, ['--min-pairs', '3']));
  assert.equal(atMinimum.pairs, 3);
  assert.equal(atMinimum.verdict, 'reject');
});

test('regressions over the cap with no gain reject', (t) => {
  const scenarios = scenarioIds(12);
  const losses = new Set(scenarios.slice(0, 2));
  const { incumbentDir, challengerDir } = writePairedDirs(
    t,
    scenarios,
    (scenarioId) => gradedRow({ scenarioId, leg: 'incumbent' }),
    (scenarioId) => gradedRow({
      scenarioId,
      leg: 'challenger',
      score: losses.has(scenarioId) ? CHALLENGER_LOSS : INCUMBENT_SCORE,
    })
  );

  const report = parseReport(compareDirs(incumbentDir, challengerDir));
  assert.equal(report.pairs, 12);
  assert.equal(report.b, 0);
  assert.equal(report.c, 2);
  assert.equal(report.ties, 10);
  assert.ok(report.interval.upper > 0.5, 'the interval alone would not reject this sample');
  assert.equal(report.verdict, 'reject');
});

test('a regression cap admits the same pairs the default cap refuses', (t) => {
  const scenarios = scenarioIds(12);
  const losses = new Set(scenarios.slice(0, 2));
  const { incumbentDir, challengerDir } = writePairedDirs(
    t,
    scenarios,
    (scenarioId) => gradedRow({ scenarioId, leg: 'incumbent' }),
    (scenarioId) => gradedRow({
      scenarioId,
      leg: 'challenger',
      score: losses.has(scenarioId) ? CHALLENGER_LOSS : CHALLENGER_WIN,
    })
  );

  const capped = parseReport(compareDirs(incumbentDir, challengerDir, ['--max-regressions', '2']));
  assert.equal(capped.b, 10);
  assert.equal(capped.c, 2);
  assert.ok(capped.interval.lower > 0.5, 'ten wins of twelve clear one half on its own');
  assert.equal(capped.verdict, 'adopt');

  const strict = parseReport(compareDirs(incumbentDir, challengerDir));
  assert.equal(strict.c, 2);
  assert.equal(strict.verdict, 'inconclusive');
});

test('two empty directories print inconclusive with zero pairs', (t) => {
  const report = parseReport(compareDirs(tempDir(t), tempDir(t)));
  assert.deepEqual(report, {
    pairs: 0,
    b: 0,
    c: 0,
    ties: 0,
    dropped: 0,
    interval: { lower: 0, upper: 1 },
    verdict: 'inconclusive',
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. REFUSALS
// ─────────────────────────────────────────────────────────────────────────────

test('a differing scenario hash exits 2 naming the scenario', (t) => {
  const { incumbentDir, challengerDir } = writePairedDirs(
    t,
    scenarioIds(2),
    (scenarioId) => gradedRow({ scenarioId, leg: 'incumbent' }),
    (scenarioId) => gradedRow({
      scenarioId,
      leg: 'challenger',
      score: CHALLENGER_WIN,
      scenarioSha256: OTHER_SCENARIO_HASH,
    })
  );

  const result = compareDirs(incumbentDir, challengerDir);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /rvb-scenario-01/);
  assert.equal(result.stdout, '');
});

test('a differing key version exits 2 naming only that scenario', (t) => {
  const scenarios = scenarioIds(3);
  const { incumbentDir, challengerDir } = writePairedDirs(
    t,
    scenarios,
    (scenarioId) => gradedRow({ scenarioId, leg: 'incumbent' }),
    (scenarioId) => gradedRow({
      scenarioId,
      leg: 'challenger',
      score: CHALLENGER_WIN,
      keyVersion: scenarioId === 'rvb-scenario-02' ? 2 : 1,
    })
  );

  const result = compareDirs(incumbentDir, challengerDir);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /rvb-scenario-02/);
  assert.doesNotMatch(result.stderr, /rvb-scenario-01/);
  assert.equal(result.stdout, '');
});

test('two legs of one scenario in a directory exit 2 naming the scenario', (t) => {
  const { incumbentDir, challengerDir } = writePairedDirs(
    t,
    scenarioIds(12),
    (scenarioId) => gradedRow({ scenarioId, leg: 'incumbent' }),
    (scenarioId) => gradedRow({ scenarioId, leg: 'challenger', score: CHALLENGER_WIN })
  );

  writeRows(challengerDir, [
    gradedRow({ scenarioId: 'rvb-scenario-01', leg: 'other-leg', score: CHALLENGER_LOSS }),
  ]);

  const result = compareDirs(incumbentDir, challengerDir);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /rvb-scenario-01/);
  assert.match(result.stderr, /challenger and other-leg/);
  assert.equal(result.stdout, '');
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. FILTERING AND LOADING
// ─────────────────────────────────────────────────────────────────────────────

test('ungraded, non-heldout and incomplete pairs are dropped and counted', (t) => {
  const scenarios = scenarioIds(12);
  const { incumbentDir, challengerDir } = writePairedDirs(
    t,
    scenarios,
    (scenarioId) => gradedRow({ scenarioId, leg: 'incumbent' }),
    (scenarioId) => gradedRow({ scenarioId, leg: 'challenger', score: CHALLENGER_WIN })
  );

  writeRows(incumbentDir, [
    gradedRow({ scenarioId: 'rvb-ungraded', leg: 'incumbent', status: 'ungraded' }),
    gradedRow({ scenarioId: 'rvb-non-heldout', leg: 'incumbent' }),
    gradedRow({ scenarioId: 'rvb-incomplete', leg: 'incumbent' }),
  ]);
  writeRows(challengerDir, [
    gradedRow({ scenarioId: 'rvb-ungraded', leg: 'challenger', score: CHALLENGER_WIN }),
    gradedRow({ scenarioId: 'rvb-non-heldout', leg: 'challenger', score: CHALLENGER_WIN, split: 'train' }),
    gradedRow({ scenarioId: 'rvb-incomplete', leg: 'challenger', score: CHALLENGER_WIN, executionState: 'incomplete' }),
  ]);

  const report = parseReport(compareDirs(incumbentDir, challengerDir));
  assert.equal(report.pairs, 12);
  assert.equal(report.b, 12);
  assert.equal(report.c, 0);
  assert.equal(report.dropped, 3);
  assert.equal(report.verdict, 'adopt');
});

test('an aggregate result file is skipped', (t) => {
  const { incumbentDir, challengerDir } = writePairedDirs(
    t,
    scenarioIds(12),
    (scenarioId) => gradedRow({ scenarioId, leg: 'incumbent' }),
    (scenarioId) => gradedRow({ scenarioId, leg: 'challenger', score: CHALLENGER_WIN })
  );

  const aggregate = {
    schemaVersion: 2,
    scenarioId: 'rvb-aggregate',
    leg: 'incumbent',
    samplesRequested: 12,
    samplesCompleted: 12,
    samples: [],
  };
  fs.writeFileSync(
    path.join(incumbentDir, 'rvb-aggregate-incumbent.result.json'),
    JSON.stringify(aggregate, null, 2) + '\n'
  );

  assert.equal(loadResults(incumbentDir).length, 12);
  const report = parseReport(compareDirs(incumbentDir, challengerDir));
  assert.equal(report.pairs, 12);
  assert.equal(report.dropped, 0);
});

test('a result file that is not a JSON object names the file', (t) => {
  const { incumbentDir, challengerDir } = writePairedDirs(
    t,
    scenarioIds(12),
    (scenarioId) => gradedRow({ scenarioId, leg: 'incumbent' }),
    (scenarioId) => gradedRow({ scenarioId, leg: 'challenger', score: CHALLENGER_WIN })
  );

  fs.writeFileSync(path.join(incumbentDir, 'rvb-null.result.json'), 'null\n');

  assert.throws(() => loadResults(incumbentDir), /rvb-null\.result\.json/);
  const result = compareDirs(incumbentDir, challengerDir);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /rvb-null\.result\.json/);
  assert.equal(result.stdout, '');
});

test('an artifacts folder holding a result file is never read', (t) => {
  const { incumbentDir, challengerDir } = writePairedDirs(
    t,
    scenarioIds(12),
    (scenarioId) => gradedRow({ scenarioId, leg: 'incumbent' }),
    (scenarioId) => gradedRow({ scenarioId, leg: 'challenger', score: CHALLENGER_WIN })
  );

  const artifactsDir = path.join(incumbentDir, 'rvb-scenario-01-incumbent-artifacts');
  fs.mkdirSync(artifactsDir);
  fs.writeFileSync(
    path.join(artifactsDir, 'rvb-nested.result.json'),
    JSON.stringify(gradedRow({ scenarioId: 'rvb-nested', leg: 'incumbent' }), null, 2) + '\n'
  );
  fs.writeFileSync(
    path.join(artifactsDir, 'summary.json'),
    JSON.stringify({ scenarioId: 'rvb-nested', exitCode: 0 }, null, 2) + '\n'
  );

  assert.equal(loadResults(incumbentDir).length, 12);
  const report = parseReport(compareDirs(incumbentDir, challengerDir));
  assert.equal(report.pairs, 12);
  assert.equal(report.dropped, 0);
});

test('samples pair by index within the same scenario', (t) => {
  const scenarios = scenarioIds(3);
  const rows = [];
  for (const scenarioId of scenarios) {
    for (const sampleIndex of [1, 2, 3, 4]) {
      rows.push({ scenarioId, sampleIndex, leg: 'incumbent' });
    }
  }
  const { incumbentDir, challengerDir } = writePairedDirs(
    t,
    scenarios,
    (scenarioId) => gradedRow({ scenarioId, leg: 'incumbent', sampleIndex: 1 }),
    (scenarioId) => gradedRow({ scenarioId, leg: 'challenger', sampleIndex: 1, score: CHALLENGER_WIN })
  );

  writeRows(incumbentDir, rows.slice(1).map((row) => gradedRow(row)));
  writeRows(
    challengerDir,
    rows.slice(1).map((row) => gradedRow({ ...row, leg: 'challenger', score: CHALLENGER_WIN }))
  );

  const report = parseReport(compareDirs(incumbentDir, challengerDir));
  assert.equal(report.pairs, 12);
  assert.equal(report.b, 12);
  assert.equal(report.c, 0);
  assert.equal(report.dropped, 0);
});

// ─────────────────────────────────────────────────────────────────────────────
// 6. METRIC
// ─────────────────────────────────────────────────────────────────────────────

test('primaryMetric reads recall for review and research and gainFraction for loop', () => {
  assert.equal(primaryMetric({ family: 'review', metrics: { recall: 0.75, gainFraction: 0.1 } }), 0.75);
  assert.equal(primaryMetric({ family: 'research', metrics: { recall: 0.5, gainFraction: 0.9 } }), 0.5);
  assert.equal(primaryMetric({ family: 'loop', metrics: { gainFraction: 0.25, recall: 0.9 } }), 0.25);
  assert.throws(
    () => primaryMetric({ family: 'unknown', metrics: {} }),
    /unsupported outcome family/
  );
});
