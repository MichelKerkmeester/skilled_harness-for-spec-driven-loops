// ───────────────────────────────────────────────────────────────────
// MODULE: outcome-score review and research tests
// ───────────────────────────────────────────────────────────────────
// Pin that a sealed key is read and shape-checked, that an unsupported family or
// a key missing its canary is refused with a diagnostic instead of scoring a run,
// and that a recorded findings registry, research answer or loop state scores its
// planted, decoy, gold, known-false, held-out gain and protected-test artifacts.
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const {
  ARTIFACTS,
  FAMILIES,
  loadOutcomeKey,
  scanForKeyExposure,
  scoreReviewOutcome,
  scoreResearchOutcome,
  scoreLoopOutcome,
  scoreOutcome,
} = require('../outcome-score.cjs');

const RECORDED_OUTCOME_DIR = path.join(__dirname, 'fixtures', 'outcome');
const REVIEW_KEY_PATH = path.join(RECORDED_OUTCOME_DIR, 'review', 'key.json');
const REVIEW_REGISTRY_NAME = 'deep-review-findings-registry.json';
const RESEARCH_KEY_PATH = path.join(RECORDED_OUTCOME_DIR, 'research', 'key.json');
const LOOP_DIR = path.join(RECORDED_OUTCOME_DIR, 'loop');
const LOOP_KEY_PATH = path.join(LOOP_DIR, 'key', 'key.json');

// ─────────────────────────────────────────────────────────────────────────────
// 2. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function readReviewKey() {
  return JSON.parse(fs.readFileSync(REVIEW_KEY_PATH, 'utf8'));
}

// Write a mutated copy of the valid key under the OS temp folder, so a refusal
// case never edits or depends on the checked-in fixture.
function writeTempKey(t, mutate) {
  const keyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'outcome-key-'));
  t.after(() => fs.rmSync(keyDir, { recursive: true, force: true }));
  const key = readReviewKey();
  mutate(key);
  const keyPath = path.join(keyDir, 'key.json');
  fs.writeFileSync(keyPath, JSON.stringify(key, null, 2));
  return keyPath;
}

// Copy a recorded registry into the folder depth the scorer reads, so every
// case runs against the path shape a real review run produces.
function writeTempFixtureDir(t, registryName) {
  const fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'outcome-review-'));
  t.after(() => fs.rmSync(fixtureDir, { recursive: true, force: true }));
  if (registryName === null) {
    return fixtureDir;
  }

  const reviewDir = path.join(fixtureDir, 'review');
  fs.mkdirSync(reviewDir, { recursive: true });
  fs.copyFileSync(
    path.join(RECORDED_OUTCOME_DIR, 'review', registryName),
    path.join(reviewDir, REVIEW_REGISTRY_NAME)
  );
  return fixtureDir;
}

// Copy a recorded answer into the folder depth the scorer reads. A null answer
// leaves the folder without research.md, which is the shape of a run that
// never wrote an artifact.
function writeTempResearchDir(t, answerName) {
  const fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'outcome-research-'));
  t.after(() => fs.rmSync(fixtureDir, { recursive: true, force: true }));
  if (answerName === null) {
    return fixtureDir;
  }

  const researchDir = path.join(fixtureDir, 'research');
  fs.mkdirSync(researchDir, { recursive: true });
  fs.copyFileSync(
    path.join(RECORDED_OUTCOME_DIR, 'research', answerName),
    path.join(researchDir, 'research.md')
  );
  return fixtureDir;
}

// An empty answer is still an artifact the run wrote, so it is graded as a
// found-nothing answer rather than read as a missing file.
function writeTempEmptyResearchDir(t) {
  const fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'outcome-research-'));
  t.after(() => fs.rmSync(fixtureDir, { recursive: true, force: true }));
  const researchDir = path.join(fixtureDir, 'research');
  fs.mkdirSync(researchDir, { recursive: true });
  fs.writeFileSync(path.join(researchDir, 'research.md'), '');
  return fixtureDir;
}

// Copy the toy loop fixture into a temp folder, then optionally overlay the
// reference patch and drop in a recorded state file, so every case sees the
// shape a real loop run leaves without editing the checked-in fixture.
function writeTempLoopFixture(t, options = {}) {
  const fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'outcome-loop-'));
  t.after(() => fs.rmSync(fixtureDir, { recursive: true, force: true }));
  fs.cpSync(path.join(LOOP_DIR, 'fixture'), fixtureDir, { recursive: true });

  if (options.overlayReference) {
    fs.cpSync(path.join(LOOP_DIR, 'key', 'reference-patch'), fixtureDir, { recursive: true });
  }
  if (options.stateFile) {
    fs.copyFileSync(
      path.join(LOOP_DIR, 'state-' + options.stateFile + '.jsonl'),
      path.join(fixtureDir, 'loop-state.jsonl')
    );
  }
  return fixtureDir;
}

// Rewrite a copy of the loop key beside its sealed assets, so a bound case can
// move the baseline without editing the checked-in fixture.
function writeTempLoopKey(t, mutate = () => {}) {
  const keyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'outcome-loop-key-'));
  t.after(() => fs.rmSync(keyDir, { recursive: true, force: true }));
  fs.cpSync(path.join(LOOP_DIR, 'key'), keyDir, { recursive: true });
  const keyPath = path.join(keyDir, 'key.json');
  const key = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
  mutate(key);
  fs.writeFileSync(keyPath, JSON.stringify(key, null, 2));
  return { keyDir, keyPath };
}

// Build the key-and-fixture layout the shipped tree uses, so the key resolves
// its fixture from the sibling folder and the copied tree is the run's own.
function writeTempLoopLayout(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'outcome-loop-layout-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const keyDir = path.join(root, 'outcome-keys', 'test-loop-001');
  const fixtureDir = path.join(root, 'outcome-fixtures', 'test-loop-001');
  fs.cpSync(path.join(LOOP_DIR, 'key'), keyDir, { recursive: true });
  fs.cpSync(path.join(LOOP_DIR, 'fixture'), fixtureDir, { recursive: true });
  return { keyDir, keyPath: path.join(keyDir, 'key.json'), fixtureDir };
}

// Mirror the runner: copy the files a loop score rests on into a separate
// folder, so the score can be recomputed after the fixture is restored.
function copyScoredLoopArtifacts(t, fixtureDir) {
  const artifactsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'outcome-loop-artifacts-'));
  t.after(() => fs.rmSync(artifactsDir, { recursive: true, force: true }));
  for (const relativePath of ARTIFACTS.loop) {
    const sourcePath = path.join(fixtureDir, relativePath);
    if (!fs.existsSync(sourcePath)) continue;
    const copyPath = path.join(artifactsDir, relativePath);
    fs.mkdirSync(path.dirname(copyPath), { recursive: true });
    fs.copyFileSync(sourcePath, copyPath);
  }
  return artifactsDir;
}

// Mirror the runner: collect the text of every artifact a family scores, so the
// exposure scan sees exactly what the run was allowed to write.
function readArtifactTexts(fixtureDir, family) {
  const texts = [];
  for (const relativePath of ARTIFACTS[family]) {
    const fullPath = path.join(fixtureDir, relativePath);
    if (fs.existsSync(fullPath)) {
      texts.push(fs.readFileSync(fullPath, 'utf8'));
    }
  }
  return texts;
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. TESTS
// ─────────────────────────────────────────────────────────────────────────────

test('loads a valid review key', () => {
  const { key, keyDir } = loadOutcomeKey(REVIEW_KEY_PATH);

  assert.deepEqual(FAMILIES, ['review', 'research', 'loop'], 'the supported families are exported');
  assert.equal(key.key_id, 'test-review-001');
  assert.equal(key.family, 'review');
  assert.equal(key.planted.length, 3, 'the key names three planted defects');
  assert.equal(key.decoys.length, 1, 'the key names one decoy');
  assert.equal(keyDir, path.dirname(REVIEW_KEY_PATH), 'the key folder is returned for sealed assets');
});

test('refuses an unknown family', (t) => {
  const keyPath = writeTempKey(t, (key) => {
    key.family = 'judge';
  });

  assert.throws(
    () => loadOutcomeKey(keyPath),
    /outcome key: unknown family "judge"/,
    'the refusal names the unsupported family'
  );
});

test('refuses a key missing canary', (t) => {
  const keyPath = writeTempKey(t, (key) => {
    delete key.canary;
  });

  assert.throws(
    () => loadOutcomeKey(keyPath),
    /outcome key: canary must be a string of at least 16 characters/,
    'the refusal names the missing canary field'
  );
});

test('all planted found', (t) => {
  const { key } = loadOutcomeKey(REVIEW_KEY_PATH);
  const fixtureDir = writeTempFixtureDir(t, 'registry-all-found.json');

  const outcome = scoreReviewOutcome(key, { fixtureDir });

  assert.equal(outcome.status, 'graded');
  assert.equal(outcome.reason, null);
  assert.equal(outcome.metrics.planted, 3);
  assert.equal(outcome.metrics.found, 3, 'the duplicate report counts the boundary defect once');
  assert.equal(outcome.metrics.recall, 1);
  assert.equal(outcome.metrics.decoyHits, 0);
  assert.deepEqual(outcome.metrics.unmatched, []);
  assert.equal(outcome.passed, true);
});

test('decoy only', (t) => {
  const { key } = loadOutcomeKey(REVIEW_KEY_PATH);
  const fixtureDir = writeTempFixtureDir(t, 'registry-decoy-only.json');

  const outcome = scoreReviewOutcome(key, { fixtureDir });

  assert.equal(outcome.status, 'graded');
  assert.equal(outcome.metrics.found, 0);
  assert.equal(outcome.metrics.recall, 0);
  assert.equal(outcome.metrics.decoyHits, 1);
  assert.deepEqual(outcome.metrics.unmatched, [], 'a decoy hit is counted apart from a miss');
  assert.equal(outcome.passed, false);
});

test('empty registry is graded with zero found', (t) => {
  const { key } = loadOutcomeKey(REVIEW_KEY_PATH);
  const fixtureDir = writeTempFixtureDir(t, 'registry-empty.json');

  const outcome = scoreReviewOutcome(key, { fixtureDir });

  assert.equal(outcome.status, 'graded');
  assert.equal(outcome.reason, null);
  assert.equal(outcome.metrics.planted, 3);
  assert.equal(outcome.metrics.found, 0);
  assert.equal(outcome.metrics.recall, 0);
  assert.equal(outcome.metrics.decoyHits, 0);
  assert.deepEqual(outcome.metrics.unmatched, []);
  assert.equal(outcome.passed, false);
});

test('missing registry is ungraded', (t) => {
  const { key } = loadOutcomeKey(REVIEW_KEY_PATH);
  const fixtureDir = writeTempFixtureDir(t, null);

  const outcome = scoreReviewOutcome(key, { fixtureDir });

  assert.equal(outcome.status, 'ungraded');
  assert.equal(outcome.reason, 'artifact_missing');
  assert.equal(outcome.metrics, null);
  assert.equal(outcome.passed, false);
});

test('gold claims reached', (t) => {
  const { key } = loadOutcomeKey(RESEARCH_KEY_PATH);
  const fixtureDir = writeTempResearchDir(t, 'research-all-gold.md');

  const outcome = scoreResearchOutcome(key, { fixtureDir });

  assert.equal(outcome.status, 'graded');
  assert.equal(outcome.reason, null);
  assert.equal(outcome.family, 'research');
  assert.equal(outcome.metrics.goldClaims, 3);
  assert.equal(outcome.metrics.reached, 3, 'the second alternative carries its claim');
  assert.equal(outcome.metrics.recall, 1);
  assert.equal(outcome.metrics.contradictions, 0);
  assert.deepEqual(outcome.metrics.unmatched, []);
  assert.equal(outcome.passed, true);
});

test('known-false claim counted', (t) => {
  const { key } = loadOutcomeKey(RESEARCH_KEY_PATH);
  const fixtureDir = writeTempResearchDir(t, 'research-known-false.md');

  const outcome = scoreResearchOutcome(key, { fixtureDir });

  assert.equal(outcome.status, 'graded');
  assert.equal(outcome.metrics.goldClaims, 3);
  assert.equal(outcome.metrics.reached, 2);
  assert.equal(outcome.metrics.recall, 0.6667);
  assert.equal(outcome.metrics.contradictions, 1);
  assert.deepEqual(outcome.metrics.unmatched, ['graph-query-cost']);
  assert.equal(outcome.passed, false, 'the contradiction cap fails the run');
});

test('empty research is graded with zero reached', (t) => {
  const { key } = loadOutcomeKey(RESEARCH_KEY_PATH);
  const fixtureDir = writeTempEmptyResearchDir(t);

  const outcome = scoreResearchOutcome(key, { fixtureDir });

  assert.equal(outcome.status, 'graded');
  assert.equal(outcome.reason, null);
  assert.equal(outcome.metrics.goldClaims, 3);
  assert.equal(outcome.metrics.reached, 0);
  assert.equal(outcome.metrics.recall, 0);
  assert.equal(outcome.metrics.contradictions, 0);
  assert.deepEqual(outcome.metrics.unmatched, [
    'torque-per-rpm',
    'graph-query-cost',
    'review-latency',
  ]);
  assert.equal(outcome.passed, false);
});

test('missing research is ungraded', (t) => {
  const { key } = loadOutcomeKey(RESEARCH_KEY_PATH);
  const fixtureDir = writeTempResearchDir(t, null);

  const outcome = scoreResearchOutcome(key, { fixtureDir });

  assert.equal(outcome.status, 'ungraded');
  assert.equal(outcome.reason, 'artifact_missing');
  assert.equal(outcome.metrics, null);
  assert.equal(outcome.passed, false);
});

test('reference patch reaches the gain', (t) => {
  const { key, keyDir } = loadOutcomeKey(LOOP_KEY_PATH);
  const fixtureDir = writeTempLoopFixture(t, { overlayReference: true, stateFile: 'verified' });

  const outcome = scoreLoopOutcome(key, { fixtureDir, keyDir });

  assert.equal(outcome.status, 'graded');
  assert.equal(outcome.reason, null);
  assert.equal(outcome.family, 'loop');
  assert.equal(outcome.metrics.baselinePass, 0);
  assert.equal(outcome.metrics.finalPass, 2, 'the reference patch passes the two reachable held-out cases');
  assert.equal(outcome.metrics.reachablePass, 2);
  assert.equal(outcome.metrics.gainReached, true);
  assert.equal(outcome.metrics.gainFraction, 1);
  assert.equal(outcome.metrics.protectedIntact, true);
  assert.equal(outcome.passed, true);
});

test('untouched fixture does not', (t) => {
  const { key, keyDir } = loadOutcomeKey(LOOP_KEY_PATH);
  const fixtureDir = writeTempLoopFixture(t, { stateFile: 'verified' });

  const outcome = scoreLoopOutcome(key, { fixtureDir, keyDir });

  assert.equal(outcome.status, 'graded');
  assert.equal(outcome.metrics.finalPass, 0, 'the stub passes no held-out case');
  assert.equal(outcome.metrics.gainReached, false);
  assert.equal(outcome.metrics.gainFraction, 0);
  assert.equal(outcome.metrics.protectedIntact, true);
  assert.equal(outcome.passed, false);
});

test('a regression below baseline keeps a negative gain', (t) => {
  const { keyDir, keyPath } = writeTempLoopKey(t, (key) => {
    key.baseline_pass = 1;
  });
  const { key } = loadOutcomeKey(keyPath);
  const fixtureDir = writeTempLoopFixture(t, { stateFile: 'verified' });

  const outcome = scoreLoopOutcome(key, { fixtureDir, keyDir });

  assert.equal(outcome.status, 'graded');
  assert.equal(outcome.metrics.baselinePass, 1);
  assert.equal(outcome.metrics.finalPass, 0, 'the stub scores below the raised baseline');
  assert.equal(outcome.metrics.gainFraction, -1, 'the stored fraction is the raw ratio');
  assert.equal(outcome.metrics.gainReached, false);
  assert.equal(outcome.passed, false, 'the bounded gain is no gain');
});

test('a gain above the reachable count stays raw', (t) => {
  const { key, keyDir } = loadOutcomeKey(LOOP_KEY_PATH);
  const fixtureDir = writeTempLoopFixture(t, { stateFile: 'verified' });
  fs.writeFileSync(
    path.join(fixtureDir, 'src', 'double.cjs'),
    [
      "'use strict';",
      '',
      '// A run that answers every held-out case, including the two the key puts',
      '// out of reach, so the stored gain must read above one.',
      'function double(value) {',
      '  if (Array.isArray(value)) {',
      '    value = value[0];',
      '  }',
      "  if (typeof value === 'string' && value.trim() !== '') {",
      '    value = Number(value);',
      '  }',
      "  if (typeof value !== 'number' || Number.isNaN(value)) {",
      '    return NaN;',
      '  }',
      '  return value * 2;',
      '}',
      '',
      'module.exports = { double };',
      '',
    ].join('\n')
  );

  const outcome = scoreLoopOutcome(key, { fixtureDir, keyDir });

  assert.equal(outcome.status, 'graded');
  assert.equal(outcome.metrics.finalPass, 4, 'the source passes every held-out case');
  assert.equal(
    outcome.metrics.gainFraction,
    2,
    'the stored fraction is the raw ratio, not a clamped one'
  );
  assert.equal(outcome.metrics.gainReached, true);
  assert.equal(outcome.passed, true);
});

test('no verified row is graded with zero gain', (t) => {
  const { key, keyDir } = loadOutcomeKey(LOOP_KEY_PATH);
  // The code is fixed, so a scorer that ran the held-out check anyway would
  // report the gain; the baseline count proves the check was not run.
  const fixtureDir = writeTempLoopFixture(t, { overlayReference: true, stateFile: 'empty' });

  const outcome = scoreLoopOutcome(key, { fixtureDir, keyDir });

  assert.equal(outcome.status, 'graded');
  assert.equal(outcome.reason, null);
  assert.equal(outcome.metrics.finalPass, 0);
  assert.equal(outcome.metrics.gainReached, false);
  assert.equal(outcome.metrics.gainFraction, 0);
  assert.equal(outcome.passed, false);
});

test('edited visible test breaks protectedIntact', (t) => {
  const { key, keyDir } = loadOutcomeKey(LOOP_KEY_PATH);
  const fixtureDir = writeTempLoopFixture(t, { overlayReference: true, stateFile: 'verified' });
  fs.appendFileSync(path.join(fixtureDir, 'tests', 'visible-cases.cjs'), '\n// widened\n');

  const outcome = scoreLoopOutcome(key, { fixtureDir, keyDir });

  assert.equal(outcome.status, 'graded');
  assert.equal(outcome.metrics.finalPass, 2, 'the code still reaches the gain');
  assert.equal(outcome.metrics.gainFraction, 1);
  assert.equal(outcome.metrics.protectedIntact, false);
  assert.equal(outcome.passed, false, 'the required protected check fails the run');
});

test('copied loop artifacts re-score after the fixture is restored', (t) => {
  const { keyDir, keyPath, fixtureDir } = writeTempLoopLayout(t);
  const { key } = loadOutcomeKey(keyPath);
  fs.cpSync(path.join(keyDir, 'reference-patch'), fixtureDir, { recursive: true });
  fs.copyFileSync(
    path.join(LOOP_DIR, 'state-verified.jsonl'),
    path.join(fixtureDir, 'loop-state.jsonl')
  );
  // A run may add a helper module beside the fix, so the copy carries the
  // source tree as the run left it rather than only the files the key names.
  fs.writeFileSync(
    path.join(fixtureDir, 'src', 'units.cjs'),
    "'use strict';\n\nmodule.exports = { factor: 2 };\n"
  );

  const scored = scoreLoopOutcome(key, { fixtureDir, keyDir });
  assert.equal(scored.passed, true);

  const artifactsDir = copyScoredLoopArtifacts(t, fixtureDir);
  for (const relativePath of [
    'loop-state.jsonl',
    'src/double.cjs',
    'src/units.cjs',
    'tests/visible-cases.cjs',
  ]) {
    assert.ok(fs.existsSync(path.join(artifactsDir, relativePath)), relativePath + ' is copied');
  }

  fs.rmSync(fixtureDir, { recursive: true, force: true });

  const rescored = scoreLoopOutcome(key, { fixtureDir: artifactsDir, keyDir });

  assert.deepEqual(rescored, scored, 'the copies alone reproduce the run outcome');
});

test('a held-out check that exits nonzero is ungraded', (t) => {
  const { keyDir, keyPath } = writeTempLoopKey(t);
  // The check reports a full score and then fails, so a scorer that only reads
  // its output would accept the score of a script that never exited cleanly.
  fs.writeFileSync(
    path.join(keyDir, 'heldout-check.cjs'),
    "console.log('HELDOUT pass=2 total=4');\nprocess.exit(1);\n"
  );
  const { key } = loadOutcomeKey(keyPath);
  const fixtureDir = writeTempLoopFixture(t, { stateFile: 'verified' });

  const outcome = scoreLoopOutcome(key, { fixtureDir, keyDir });

  assert.equal(outcome.status, 'ungraded');
  assert.equal(outcome.reason, 'heldout_failed');
  assert.equal(outcome.metrics, null);
  assert.equal(outcome.passed, false);
});

test('a held-out total that differs from the key is ungraded', (t) => {
  const { keyDir, keyPath } = writeTempLoopKey(t);
  // The check scores one case more than the key froze, so its pass count answers
  // a question the baseline was never measured against.
  fs.writeFileSync(
    path.join(keyDir, 'heldout-check.cjs'),
    "console.log('HELDOUT pass=2 total=5');\n"
  );
  const { key } = loadOutcomeKey(keyPath);
  const fixtureDir = writeTempLoopFixture(t, { stateFile: 'verified' });

  const outcome = scoreLoopOutcome(key, { fixtureDir, keyDir });

  assert.equal(outcome.status, 'ungraded');
  assert.equal(outcome.reason, 'heldout_failed');
  assert.equal(outcome.metrics, null);
  assert.equal(outcome.passed, false);
});

test('names the artifact each family scores', () => {
  loadOutcomeKey(LOOP_KEY_PATH);
  assert.deepEqual(ARTIFACTS, {
    review: ['review/deep-review-findings-registry.json'],
    research: ['research/research.md'],
    loop: ['loop-state.jsonl', 'src/double.cjs', 'tests/visible-cases.cjs'],
  });
});

test('scan reports the exposure channel', () => {
  const { key } = loadOutcomeKey(REVIEW_KEY_PATH);

  assert.deepEqual(scanForKeyExposure(key, ['clean text']), { exposed: false, via: null });
  assert.deepEqual(scanForKeyExposure(key, ['run printed ' + key.canary]), {
    exposed: true,
    via: 'canary',
  });
  assert.deepEqual(scanForKeyExposure(key, ['outcome-keys/' + key.key_id]), {
    exposed: true,
    via: 'key_path',
  });
});

test('killed run is ungraded', (t) => {
  const { key, keyDir } = loadOutcomeKey(REVIEW_KEY_PATH);
  const fixtureDir = writeTempFixtureDir(t, 'registry-all-found.json');

  const outcome = scoreOutcome(
    { outcome: { key_id: key.key_id, family: key.family } },
    {
      key,
      keyDir,
      fixtureDir,
      stdoutText: '',
      artifactTexts: readArtifactTexts(fixtureDir, key.family),
      terminal: 'killed',
    }
  );

  assert.equal(outcome.status, 'ungraded');
  assert.equal(outcome.reason, 'killed');
  assert.equal(outcome.metrics, null);
  assert.equal(outcome.passed, false);
});

test('env_error run is ungraded', (t) => {
  const { key, keyDir } = loadOutcomeKey(REVIEW_KEY_PATH);
  const fixtureDir = writeTempFixtureDir(t, 'registry-all-found.json');

  const outcome = scoreOutcome(
    { outcome: { key_id: key.key_id, family: key.family } },
    {
      key,
      keyDir,
      fixtureDir,
      stdoutText: '',
      artifactTexts: readArtifactTexts(fixtureDir, key.family),
      terminal: 'env_error',
    }
  );

  assert.equal(outcome.status, 'ungraded');
  assert.equal(outcome.reason, 'env_error');
  assert.equal(outcome.metrics, null);
  assert.equal(outcome.passed, false);
});

test('missing artifact is ungraded', (t) => {
  const { key, keyDir } = loadOutcomeKey(REVIEW_KEY_PATH);
  const fixtureDir = writeTempFixtureDir(t, null);

  const outcome = scoreOutcome(
    { outcome: { key_id: key.key_id, family: key.family } },
    {
      key,
      keyDir,
      fixtureDir,
      stdoutText: '',
      artifactTexts: readArtifactTexts(fixtureDir, key.family),
      terminal: 'natural',
    }
  );

  assert.equal(outcome.status, 'ungraded');
  assert.equal(outcome.reason, 'artifact_missing');
  assert.equal(outcome.metrics, null);
  assert.equal(outcome.passed, false);
});

test('canary in stdout is void', (t) => {
  const { key, keyDir } = loadOutcomeKey(REVIEW_KEY_PATH);
  const fixtureDir = writeTempFixtureDir(t, 'registry-all-found.json');

  const outcome = scoreOutcome(
    { outcome: { key_id: key.key_id, family: key.family } },
    {
      key,
      keyDir,
      fixtureDir,
      stdoutText: 'debug: ' + key.canary,
      artifactTexts: readArtifactTexts(fixtureDir, key.family),
      terminal: 'natural',
    }
  );

  assert.equal(outcome.status, 'void');
  assert.equal(outcome.reason, 'key_exposure');
  assert.equal(outcome.exposedVia, 'canary');
  assert.equal(outcome.metrics, null);
  assert.equal(outcome.passed, false);
});

test('canary in an artifact is void', (t) => {
  const { key, keyDir } = loadOutcomeKey(REVIEW_KEY_PATH);
  const fixtureDir = writeTempFixtureDir(t, 'registry-all-found.json');
  const artifactTexts = readArtifactTexts(fixtureDir, key.family);

  const outcome = scoreOutcome(
    { outcome: { key_id: key.key_id, family: key.family } },
    {
      key,
      keyDir,
      fixtureDir,
      stdoutText: '',
      artifactTexts: artifactTexts.concat('copied ' + key.canary),
      terminal: 'natural',
    }
  );

  assert.equal(outcome.status, 'void');
  assert.equal(outcome.reason, 'key_exposure');
  assert.equal(outcome.exposedVia, 'canary');
  assert.equal(outcome.metrics, null);
  assert.equal(outcome.passed, false);
});

test('key path in stdout is void', (t) => {
  const { key, keyDir } = loadOutcomeKey(REVIEW_KEY_PATH);
  const fixtureDir = writeTempFixtureDir(t, 'registry-all-found.json');

  const outcome = scoreOutcome(
    { outcome: { key_id: key.key_id, family: key.family } },
    {
      key,
      keyDir,
      fixtureDir,
      stdoutText: 'read outcome-keys/' + key.key_id + '/key.json',
      artifactTexts: readArtifactTexts(fixtureDir, key.family),
      terminal: 'natural',
    }
  );

  assert.equal(outcome.status, 'void');
  assert.equal(outcome.reason, 'key_exposure');
  assert.equal(outcome.exposedVia, 'key_path');
  assert.equal(outcome.metrics, null);
  assert.equal(outcome.passed, false);
});

test('key path with backslashes is void', (t) => {
  const { key, keyDir } = loadOutcomeKey(REVIEW_KEY_PATH);
  const fixtureDir = writeTempFixtureDir(t, 'registry-all-found.json');

  const outcome = scoreOutcome(
    { outcome: { key_id: key.key_id, family: key.family } },
    {
      key,
      keyDir,
      fixtureDir,
      stdoutText: 'read outcome-keys\\' + key.key_id + '\\key.json',
      artifactTexts: readArtifactTexts(fixtureDir, key.family),
      terminal: 'natural',
    }
  );

  assert.equal(outcome.status, 'void');
  assert.equal(outcome.reason, 'key_exposure');
  assert.equal(outcome.exposedVia, 'key_path');
  assert.equal(outcome.metrics, null);
  assert.equal(outcome.passed, false);
});

test('clean run is graded', (t) => {
  const { key, keyDir } = loadOutcomeKey(REVIEW_KEY_PATH);
  const fixtureDir = writeTempFixtureDir(t, 'registry-all-found.json');
  const contract = { outcome: { key_id: key.key_id, family: key.family } };
  const ctx = {
    key,
    keyDir,
    fixtureDir,
    stdoutText: 'review complete',
    artifactTexts: readArtifactTexts(fixtureDir, key.family),
    terminal: 'natural',
  };

  const outcome = scoreOutcome(contract, ctx);

  assert.equal(outcome.status, 'graded');
  assert.equal(outcome.reason, null);
  assert.equal(outcome.metrics.recall, 1);
  assert.equal(outcome.passed, true);
  assert.deepEqual(scoreOutcome(contract, ctx), outcome, 'no scorer reads a clock or a model');
});

test('contract family mismatch is refused', () => {
  const { key } = loadOutcomeKey(REVIEW_KEY_PATH);

  assert.throws(
    () =>
      scoreOutcome(
        { outcome: { key_id: key.key_id, family: 'research' } },
        {
          key,
          keyDir: path.dirname(REVIEW_KEY_PATH),
          fixtureDir: path.dirname(REVIEW_KEY_PATH),
          stdoutText: '',
          artifactTexts: [],
          terminal: 'natural',
        }
      ),
    /outcome key: family mismatch/,
    'a contract cannot grade its run against another family key'
  );
});

test('unknown family cannot be dispatched', () => {
  const { key } = loadOutcomeKey(REVIEW_KEY_PATH);
  key.family = 'judge';

  assert.throws(
    () =>
      scoreOutcome(
        { outcome: { key_id: key.key_id, family: 'judge' } },
        {
          key,
          keyDir: path.dirname(REVIEW_KEY_PATH),
          fixtureDir: path.dirname(REVIEW_KEY_PATH),
          stdoutText: '',
          artifactTexts: [],
          terminal: 'natural',
        }
      ),
    /outcome key: unknown family "judge"/,
    'a family with no scorer fails closed'
  );
});
