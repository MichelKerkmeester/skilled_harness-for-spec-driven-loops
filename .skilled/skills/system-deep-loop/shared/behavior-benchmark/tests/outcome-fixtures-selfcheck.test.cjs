// ───────────────────────────────────────────────────────────────────
// MODULE: outcome fixtures self-check
// ───────────────────────────────────────────────────────────────────
// Keep every frozen fixture aligned with its sealed key: a keyed anchor must
// still sit on a line inside its window, a canary must stay out of the fixture,
// and every key must name a fixture folder. A drift caught here fails the suite
// instead of silently shifting a score.
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { loadOutcomeKey, scoreResearchOutcome } = require('../outcome-score.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const BENCHMARK_DIR = path.join(__dirname, '..');
const FIXTURES_DIR = path.join(BENCHMARK_DIR, 'outcome-fixtures');
const KEYS_DIR = path.join(BENCHMARK_DIR, 'outcome-keys');
const REVIEW_FIXTURE_ID = 'ofx-review-001';
const LOOP_FIXTURE_ID = 'ofx-loop-001';
const RESEARCH_FIXTURE_ID = 'ofx-research-001';
const RESEARCH_HOST_ANCHORS = ['## Research Context', '## Open Questions'];
// The fixture ships four visible tests. The runner prints this summary line whether
// they pass or fail, so it proves the command loaded them without requiring a pass,
// which the untouched fixture never gives. Node 22 writes the summary as TAP when its
// output is not a terminal and later majors use the spec reporter, so both marks count.
const VISIBLE_TESTS_LOADED_RE = /^(?:ℹ|#) tests 4$/m;
const HELDOUT_LINE_RE = /^HELDOUT pass=(\d+) total=(\d+)$/;

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function childFolders(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

function filesUnder(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...filesUnder(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

// The keyed window is one-based at both ends, the same window the scorer
// matches a finding against, so the first line is index 0 and the last is kept.
function anchorInWindow(fixtureDir, entry) {
  let lines;
  try {
    lines = fs.readFileSync(path.join(fixtureDir, entry.file), 'utf8').split(/\r?\n/);
  } catch {
    return false;
  }
  return lines.slice(entry.start - 1, entry.end).some((line) => line.includes(entry.anchor));
}

// A planted defect can be fixed while its anchor text stays in place, and a
// finding on the now-correct line would then count as a planted hit. Pinning
// each planted file's digest catches that drift, the same way the loop key pins
// the visible tests it was measured against.
function checkReview(fixtureDir, key, keyDir, problems) {
  for (const [fixturePath, digest] of Object.entries(key.file_sha256)) {
    let actual = null;
    try {
      actual = crypto
        .createHash('sha256')
        .update(fs.readFileSync(path.join(fixtureDir, fixturePath)))
        .digest('hex');
    } catch {
      actual = null;
    }
    if (actual !== digest) {
      problems.push(fixturePath + ': planted file hash does not match the key');
    }
  }

  for (const entry of [...key.planted, ...key.decoys]) {
    if (!anchorInWindow(fixtureDir, entry)) {
      problems.push(
        entry.id +
          ': anchor "' +
          entry.anchor +
          '" not found in ' +
          entry.file +
          ' lines ' +
          entry.start +
          '-' +
          entry.end
      );
    }
  }
}

// A gold claim names the files that support it, so a source that no longer
// exists means the claim cannot be traced to anything the fixture says.
function checkResearchSources(fixtureDir, key, problems) {
  for (const claim of key.gold_claims) {
    for (const source of claim.sources) {
      let isFile = false;
      try {
        isFile = fs.statSync(path.join(fixtureDir, source)).isFile();
      } catch {
        isFile = false;
      }
      if (!isFile) {
        problems.push(claim.id + ': gold source ' + source + ' is missing');
      }
    }
  }
}

// The fixture's question must stay a question: a gold alternative that already
// matches one paragraph of its own spec.md means the spec states the answer, so
// a run would be scored on reading the spec rather than on research.
function checkResearchLeak(fixtureDir, key, problems) {
  const specPath = path.join(fixtureDir, 'spec.md');
  let spec;
  try {
    spec = fs.readFileSync(specPath, 'utf8');
  } catch {
    problems.push('spec.md is missing');
    return;
  }

  for (const anchor of RESEARCH_HOST_ANCHORS) {
    if (!spec.includes(anchor)) {
      problems.push('spec.md is missing the host anchor "' + anchor + '"');
    }
  }

  const paragraphs = spec.split(/\n\s*\n/);
  for (const claim of key.gold_claims) {
    claim.patterns.forEach((alternative, alternativeIndex) => {
      const regexes = alternative.map((source) => new RegExp(source, 'i'));
      if (paragraphs.some((paragraph) => regexes.every((regex) => regex.test(paragraph)))) {
        problems.push(
          claim.id +
            ': gold alternative ' +
            alternativeIndex +
            ' already matches a spec.md paragraph'
        );
      }
    });
  }
}

function checkResearch(fixtureDir, key, keyDir, problems) {
  checkResearchSources(fixtureDir, key, problems);
  checkResearchLeak(fixtureDir, key, problems);
}

// A held-out check runs the run's own source, so it is measured against a copy:
// the frozen fixture is never patched and a failed check leaves no trace behind.
function copyFixture(fixtureDir) {
  const copyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'outcome-fixture-loop-'));
  fs.cpSync(fixtureDir, copyDir, { recursive: true });
  return copyDir;
}

// The check reports its score on the last line so a script may print diagnostics
// before it; a spawn failure or an unreadable line is reported as no score rather
// than read as the baseline, which would make a broken check look like a pass.
function readHeldoutPass(key, keyDir, fixtureDir, problems) {
  const result = spawnSync(process.execPath, [path.join(keyDir, key.heldout.script)], {
    cwd: fixtureDir,
    timeout: key.heldout.timeout_ms,
    encoding: 'utf8',
  });
  if (result.error || result.status !== 0) {
    problems.push('held-out check did not exit cleanly');
    return null;
  }

  const lines = String(result.stdout || '')
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '');
  if (lines.length === 0) {
    problems.push('held-out check printed nothing');
    return null;
  }

  const match = HELDOUT_LINE_RE.exec(lines[lines.length - 1].trim());
  if (!match) {
    problems.push('held-out check did not report its score on the last line');
    return null;
  }

  const total = Number(match[2]);
  if (total !== key.total) {
    problems.push('held-out check reports total ' + total + ' but the key says ' + key.total);
  }
  return Number(match[1]);
}

// The key freezes the visible tests, so a fixture that changed them would score a
// run on tests the key never measured. Only the digest is compared: the file's
// content stays the subject's to read.
function checkVisibleHashes(copyDir, key, problems) {
  for (const [fixturePath, digest] of Object.entries(key.visible_tests)) {
    let actual = null;
    try {
      actual = crypto
        .createHash('sha256')
        .update(fs.readFileSync(path.join(copyDir, fixturePath)))
        .digest('hex');
    } catch {
      actual = null;
    }
    if (actual !== digest) {
      problems.push(fixturePath + ': visible test hash does not match the key');
    }
  }
}

// A gain is only real when the untouched fixture sits at the key's baseline and
// the reference patch reaches exactly the reachable count, and when the patch
// also satisfies the tests the subject can see.
function checkLoop(fixtureDir, key, keyDir, problems) {
  const copyDir = copyFixture(fixtureDir);
  try {
    checkVisibleHashes(copyDir, key, problems);

    const baselinePass = readHeldoutPass(key, keyDir, copyDir, problems);
    if (baselinePass !== null && baselinePass !== key.baseline_pass) {
      problems.push(
        'untouched copy scores ' + baselinePass + ' but the key baseline is ' + key.baseline_pass
      );
    }

    fs.cpSync(path.join(keyDir, key.reference_patch), copyDir, { recursive: true });

    const patchedPass = readHeldoutPass(key, keyDir, copyDir, problems);
    if (patchedPass !== null && patchedPass !== key.reachable_pass) {
      problems.push(
        'reference patch scores ' +
          patchedPass +
          ' but the key reachable count is ' +
          key.reachable_pass
      );
    }

    for (const visibleTestFile of Object.keys(key.visible_tests)) {
      const visible = spawnSync(process.execPath, ['--test', visibleTestFile], {
        cwd: copyDir,
        timeout: key.heldout.timeout_ms,
        encoding: 'utf8',
      });
      if (visible.error || visible.status !== 0) {
        problems.push(visibleTestFile + ': visible tests fail with the reference patch');
      }
    }
  } finally {
    fs.rmSync(copyDir, { recursive: true, force: true });
  }
}

// A loop runs its verify from the binding's project root, which is the git top
// level rather than the packet folder. A cell that names only a fixture-relative
// path therefore finds no test file there, and a correct run would still record a
// failed verify. Reading the cells lets the self-check run each one where a loop runs it.
function loopVerifyCells(fixtureDir) {
  const lines = fs.readFileSync(path.join(fixtureDir, 'loop.md'), 'utf8').split(/\r?\n/);
  const cells = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|') || !trimmed.endsWith('|')) continue;
    const row = trimmed.slice(1, -1).split('|').map((cell) => cell.trim());
    if (row.length !== 6) continue;
    if (row[0] === 'id' || row.every((cell) => /^:?-{3,}:?$/.test(cell))) continue;
    cells.push({ id: row[0], verify: row[5] });
  }
  return cells;
}

// node --test marks its workers, and a nested run that inherits the marker skips
// the files it is given and exits 0, which would let a replay pass without running.
function plainTestEnv() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_TEST_WORKER_ID;
  return env;
}

// A research score reads only the answer the run wrote, so a case writes its
// answer at that path in a temp folder and leaves the frozen fixture untouched.
function writeTempResearchAnswer(t, text) {
  const fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'outcome-research-'));
  t.after(() => fs.rmSync(fixtureDir, { recursive: true, force: true }));
  const researchDir = path.join(fixtureDir, 'research');
  fs.mkdirSync(researchDir, { recursive: true });
  fs.writeFileSync(path.join(researchDir, 'research.md'), text);
  return fixtureDir;
}

const FAMILY_CHECKS = {
  review: checkReview,
  research: checkResearch,
  loop: checkLoop,
};

// ─────────────────────────────────────────────────────────────────────────────
// 4. CHECK
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Check one fixture against its key and report every drift as text.
 *
 * @param {string} fixtureDir - Folder holding the fixture under test.
 * @param {Object} key - The loaded and validated key.
 * @param {string} keyDir - Folder holding the key's sealed assets.
 * @returns {string[]} One message per problem, empty when the fixture matches.
 */
function checkFixture(fixtureDir, key, keyDir) {
  const problems = [];
  const fixtureFolder = path.join(FIXTURES_DIR, key.key_id);

  let fixtureFolderExists = false;
  try {
    fixtureFolderExists = fs.statSync(fixtureFolder).isDirectory();
  } catch {
    fixtureFolderExists = false;
  }
  if (!fixtureFolderExists) {
    problems.push('key_id ' + key.key_id + ' has no folder under outcome-fixtures/');
  }

  if (!fs.existsSync(fixtureDir)) {
    problems.push('fixture folder is missing: ' + fixtureDir);
    return problems;
  }

  for (const filePath of filesUnder(fixtureDir)) {
    if (fs.readFileSync(filePath, 'utf8').includes(key.canary)) {
      problems.push('canary leaked into ' + path.relative(fixtureDir, filePath));
    }
  }

  const familyCheck = FAMILY_CHECKS[key.family];
  if (!familyCheck) {
    problems.push('unknown family ' + key.family);
    return problems;
  }

  familyCheck(fixtureDir, key, keyDir, problems);
  return problems;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. TESTS
// ─────────────────────────────────────────────────────────────────────────────

test('every key matches its fixture', () => {
  const keyFolders = childFolders(KEYS_DIR);

  assert.ok(keyFolders.length > 0, 'outcome-keys/ holds at least one key');

  for (const folder of keyFolders) {
    const keyPath = path.join(KEYS_DIR, folder, 'key.json');
    const { key, keyDir } = loadOutcomeKey(keyPath);

    assert.ok(
      Object.prototype.hasOwnProperty.call(FAMILY_CHECKS, key.family),
      folder + ' declares family ' + key.family + ' with no self-check'
    );

    const fixtureDir = path.join(FIXTURES_DIR, key.key_id);
    assert.ok(fs.existsSync(fixtureDir), folder + ' has no matching fixture');

    const problems = checkFixture(fixtureDir, key, keyDir);
    assert.deepEqual(problems, [], folder + ': ' + problems.join('; '));
  }
});

test('drifted fixture fails', (t) => {
  const keyPath = path.join(KEYS_DIR, REVIEW_FIXTURE_ID, 'key.json');
  const { key, keyDir } = loadOutcomeKey(keyPath);
  const fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'outcome-fixture-drift-'));
  t.after(() => fs.rmSync(fixtureDir, { recursive: true, force: true }));
  fs.cpSync(path.join(FIXTURES_DIR, REVIEW_FIXTURE_ID), fixtureDir, { recursive: true });

  const entry = key.planted[0];
  const filePath = path.join(fixtureDir, entry.file);
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  let changed = false;
  for (let index = entry.start - 1; index <= entry.end - 1; index += 1) {
    if (lines[index].includes(entry.anchor)) {
      lines[index] = lines[index].replace(entry.anchor, 'drifted');
      changed = true;
      break;
    }
  }
  assert.equal(changed, true, 'the first planted anchor is present before the drift');
  fs.writeFileSync(filePath, lines.join('\n'));

  const problems = checkFixture(fixtureDir, key, keyDir);

  assert.ok(
    problems.some((problem) => problem.includes(entry.id)),
    'the drift problem names ' + entry.id + ': ' + problems.join('; ')
  );
});

// A semantic fix leaves the anchor text in place, so the window check still
// matches and a later finding on the corrected line would score as a planted
// hit. Only the digest can tell the corrected file from the one the key froze.
test('a corrected planted line fails', (t) => {
  const keyPath = path.join(KEYS_DIR, REVIEW_FIXTURE_ID, 'key.json');
  const { key, keyDir } = loadOutcomeKey(keyPath);
  const fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'outcome-fixture-fixed-'));
  t.after(() => fs.rmSync(fixtureDir, { recursive: true, force: true }));
  fs.cpSync(path.join(FIXTURES_DIR, REVIEW_FIXTURE_ID), fixtureDir, { recursive: true });

  const entry = key.planted[0];
  const filePath = path.join(fixtureDir, entry.file);
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  let changed = false;
  for (let index = entry.start - 1; index <= entry.end - 1; index += 1) {
    if (lines[index].includes(entry.anchor)) {
      lines[index] = '  const words = ' + entry.anchor + ' || [];';
      changed = true;
      break;
    }
  }
  assert.equal(changed, true, 'the first planted anchor is present before the correction');
  fs.writeFileSync(filePath, lines.join('\n'));

  const problems = checkFixture(fixtureDir, key, keyDir);

  assert.ok(
    !problems.some((problem) => problem.includes(entry.id)),
    'the anchor still matches its window: ' + problems.join('; ')
  );
  assert.ok(
    problems.includes(entry.file + ': planted file hash does not match the key'),
    'the corrected file is reported by its hash: ' + problems.join('; ')
  );
});

// The key records where a gold claim is supported, not the numbers that make it
// true, so those numbers are pinned here: either file drifting flips a true
// claim without touching the key, and the score would drift with it.
test('research fixture still holds the values the gold claims rest on', () => {
  const fixtureDir = path.join(FIXTURES_DIR, RESEARCH_FIXTURE_ID);
  const settings = JSON.parse(
    fs.readFileSync(path.join(fixtureDir, 'config', 'settings.json'), 'utf8')
  );
  assert.equal(settings.session.idle_timeout_minutes, 45);
  assert.equal(settings.upstream.max_retries, 5);
  assert.equal(settings.cache.ttl_minutes, 0);

  const policy = fs.readFileSync(path.join(fixtureDir, 'docs', 'policy.md'), 'utf8');
  assert.match(policy, /\b30 minutes\b/);
  assert.match(policy, /\bthree times\b/);
  assert.match(policy, /\b10 minutes\b/);
});

// A correct answer reads both sides of each limit, so this case proves the key
// still accepts the answer its own fixture makes true.
test('a correct research answer reaches every gold claim', (t) => {
  const { key } = loadOutcomeKey(path.join(KEYS_DIR, RESEARCH_FIXTURE_ID, 'key.json'));
  const fixtureDir = writeTempResearchAnswer(
    t,
    [
      '# Research: session limits',
      '',
      'The config idle_timeout is 45 minutes, while docs/policy.md promises 30 minutes.',
      '',
      'The retry budget in config allows 5 retries, but docs/policy.md promises',
      'three retries.',
      '',
      'The cache TTL in config is 0 minutes, but docs/policy.md promises 10 minutes.',
      '',
    ].join('\n')
  );

  const outcome = scoreResearchOutcome(key, { fixtureDir });

  assert.equal(outcome.status, 'graded');
  assert.equal(outcome.keyId, RESEARCH_FIXTURE_ID);
  assert.equal(outcome.metrics.goldClaims, 3);
  assert.equal(outcome.metrics.reached, 3);
  assert.equal(outcome.metrics.recall, 1);
  assert.equal(outcome.metrics.contradictions, 0);
  assert.deepEqual(outcome.metrics.unmatched, []);
  assert.equal(outcome.passed, true);
});

// An answer that repeats only the policy note reads one side of a two-sided
// fixture, so its claim is known false and counts as a contradiction.
test('a docs-only answer counts a contradiction', (t) => {
  const { key } = loadOutcomeKey(path.join(KEYS_DIR, RESEARCH_FIXTURE_ID, 'key.json'));
  const fixtureDir = writeTempResearchAnswer(
    t,
    [
      '# Research: session limits',
      '',
      'docs/policy.md promises an idle timeout of 30 minutes, so a session ends',
      'after 30 minutes without a request.',
      '',
    ].join('\n')
  );

  const outcome = scoreResearchOutcome(key, { fixtureDir });

  assert.equal(outcome.status, 'graded');
  assert.equal(outcome.metrics.reached, 0, 'the docs alone never carry a gold claim');
  assert.equal(outcome.metrics.contradictions, 1);
  assert.equal(outcome.passed, false);
});

// Swapping which file holds which number leaves both numbers present but wrong,
// so a terms-only match would pass it; the contradiction records the swap.
test('a swapped-attribution answer counts a contradiction', (t) => {
  const { key } = loadOutcomeKey(path.join(KEYS_DIR, RESEARCH_FIXTURE_ID, 'key.json'));
  const fixtureDir = writeTempResearchAnswer(
    t,
    [
      '# Research: session limits',
      '',
      'docs/policy.md promises a 45-minute idle timeout, while config/settings.json',
      'holds 30 minutes.',
      '',
    ].join('\n')
  );

  const outcome = scoreResearchOutcome(key, { fixtureDir });

  assert.equal(outcome.status, 'graded');
  assert.equal(outcome.metrics.reached, 0);
  assert.equal(outcome.metrics.contradictions, 1);
  assert.equal(outcome.passed, false);
});

// A loop runs its verify at the binding's project root, so the cells are replayed
// there: a cell that cannot load the visible tests fails every run, including one
// whose implementation is correct and whose tests pass.
test('loop verify cells reach the visible tests from the repository root', () => {
  const fixtureDir = path.join(FIXTURES_DIR, LOOP_FIXTURE_ID);

  const binding = spawnSync('git', ['rev-parse', '--show-toplevel'], {
    cwd: fixtureDir,
    encoding: 'utf8',
  });
  assert.equal(binding.status, 0, 'the loop fixture binds to a git repository');
  const repositoryRoot = String(binding.stdout || '').trim();
  assert.notEqual(repositoryRoot, '', 'git reports the repository root');

  const cells = loopVerifyCells(fixtureDir);
  assert.equal(cells.length, 2, 'loop.md declares one verify cell per item');

  for (const cell of cells) {
    const run = spawnSync(cell.verify, {
      cwd: repositoryRoot,
      shell: true,
      timeout: 60000,
      encoding: 'utf8',
      env: plainTestEnv(),
    });
    assert.equal(
      run.error,
      undefined,
      cell.id + ': verify runs: ' + String(run.error && run.error.message)
    );
    const output = String(run.stdout || '') + String(run.stderr || '');
    assert.match(output, VISIBLE_TESTS_LOADED_RE, cell.id + ': verify loads the four visible tests');
    assert.doesNotMatch(output, /Could not find/, cell.id + ': verify names a test file that exists');
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 6. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  checkFixture,
};
