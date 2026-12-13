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

const { loadOutcomeKey } = require('../outcome-score.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const BENCHMARK_DIR = path.join(__dirname, '..');
const FIXTURES_DIR = path.join(BENCHMARK_DIR, 'outcome-fixtures');
const KEYS_DIR = path.join(BENCHMARK_DIR, 'outcome-keys');
const REVIEW_FIXTURE_ID = 'ofx-review-001';
const RESEARCH_HOST_ANCHORS = ['## Research Context', '## Open Questions'];
const VISIBLE_TEST_FILE = 'tests/visible.test.cjs';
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

// A key is only as good as the fixture it describes: every anchor it names must
// still be readable at the keyed line, or a score measured against it is wrong.
function checkReview(fixtureDir, key, keyDir, problems) {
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

    const visible = spawnSync(process.execPath, ['--test', VISIBLE_TEST_FILE], {
      cwd: copyDir,
      timeout: key.heldout.timeout_ms,
      encoding: 'utf8',
    });
    if (visible.error || visible.status !== 0) {
      problems.push('visible tests fail with the reference patch');
    }
  } finally {
    fs.rmSync(copyDir, { recursive: true, force: true });
  }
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

// ─────────────────────────────────────────────────────────────────────────────
// 6. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  checkFixture,
};
