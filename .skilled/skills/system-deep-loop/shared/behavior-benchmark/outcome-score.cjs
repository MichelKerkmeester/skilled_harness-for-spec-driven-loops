// ───────────────────────────────────────────────────────────────────
// MODULE: outcome-score
// ───────────────────────────────────────────────────────────────────
// Grade a run by what it found rather than how it behaved. A sealed key names
// what is true in a fixture; the scorer reads the run's own artifacts and
// applies that key, so the same artifacts and key always produce the same
// outcome and no model is called.
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const FAMILIES = ['review', 'research', 'loop'];
const GRADER = 'script';
const CANARY_MIN_LENGTH = 16;
const HELDOUT_TIMEOUT_MAX_MS = 60000;
const AUTHORED_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SHA256_HEX_RE = /^[0-9a-f]{64}$/;
const REVIEW_REGISTRY_DIR = 'review';
const REVIEW_REGISTRY_FILE = 'deep-review-findings-registry.json';
const RESEARCH_DIR = 'research';
const RESEARCH_FILE = 'research.md';
const LOOP_STATE_FILE = 'loop-state.jsonl';
const LOOP_SOURCE_TREE = 'src';
const FIXTURE_TREE_DIR = 'outcome-fixtures';
const HELDOUT_LINE_RE = /^HELDOUT pass=(\d+) total=(\d+)$/;
const RECALL_DECIMALS = 4;
const KEY_TREE_PREFIX = 'outcome-keys/';

// A loop score rests on more than its state file: the held-out check imports
// the run's source and the protected check hashes its visible tests. Only the
// key names where those live, so loading a loop key records the tree and the
// list is resolved when the runner reads it, after the run wrote its source.
const LOOP_EVIDENCE = {
  visibleTests: [],
  sourceDir: null,
  fallbackDir: null,
};

// The files a family's score rests on, fixture-relative, so the runner can copy
// exactly what was graded and the same result can be scored again later.
const ARTIFACTS = {
  review: [REVIEW_REGISTRY_DIR + '/' + REVIEW_REGISTRY_FILE],
  research: [RESEARCH_DIR + '/' + RESEARCH_FILE],
  get loop() {
    return loopEvidencePaths();
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

// Prefix every refusal so the runner reports a bad key as a contract error
// instead of scoring it as a miss.
function fail(message) {
  throw new Error('outcome key: ' + message);
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function expectObject(where, value) {
  if (!isPlainObject(value)) {
    fail(where + ' must be an object');
  }
}

function expectNonEmptyString(where, value) {
  if (typeof value !== 'string' || value.length === 0) {
    fail(where + ' must be a non-empty string');
  }
}

function expectInteger(where, value, minimum) {
  if (!Number.isInteger(value) || value < minimum) {
    fail(where + ' must be an integer of at least ' + minimum);
  }
}

function expectDate(where, value) {
  if (typeof value !== 'string' || !AUTHORED_DATE_RE.test(value)) {
    fail(where + ' must be a YYYY-MM-DD string');
  }
}

// Walk a tree into fixture-relative paths with forward slashes, so the same
// entry works in a copy made on any platform and an absent tree reads as no
// files rather than a refused key.
function collectRelativeFiles(dir, prefix) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }

  const files = [];
  for (const entry of entries) {
    const relativePath = prefix === '' ? entry.name : prefix + '/' + entry.name;
    if (entry.isDirectory()) {
      files.push(...collectRelativeFiles(path.join(dir, entry.name), relativePath));
    } else if (entry.isFile()) {
      files.push(relativePath);
    }
  }
  return files;
}

// The fixture tree sits beside the key tree at rest, but a staged key tree
// lives in a vault where that sibling guess names nothing. An explicit fixture
// directory wins so the copy still sees run-added source files; without one, a
// recorded fixture falls back to the reference patch, whose tree mirrors the
// source files the held-out check imports.
function registerLoopEvidence(key, keyDir, fixtureDir = null) {
  const resolvedFixtureDir = typeof fixtureDir === 'string' && fixtureDir.length > 0
    ? fixtureDir
    : path.join(path.dirname(keyDir), '..', FIXTURE_TREE_DIR, key.key_id);
  LOOP_EVIDENCE.visibleTests = Object.keys(key.visible_tests);
  LOOP_EVIDENCE.sourceDir = path.join(resolvedFixtureDir, LOOP_SOURCE_TREE);
  LOOP_EVIDENCE.fallbackDir = path.join(keyDir, key.reference_patch);
}

// A copy that holds only the state file cannot reproduce a loop score once the
// fixture is restored, because the held-out check reads the source and the
// protected check reads the visible tests. The source tree is walked when the
// runner copies, so a run that added a helper module keeps it too.
function loopEvidencePaths() {
  if (LOOP_EVIDENCE.sourceDir === null) {
    return [LOOP_STATE_FILE];
  }

  let sourcePaths = collectRelativeFiles(LOOP_EVIDENCE.sourceDir, LOOP_SOURCE_TREE);
  if (sourcePaths.length === 0) {
    sourcePaths = collectRelativeFiles(LOOP_EVIDENCE.fallbackDir, '');
  }

  const evidence = new Set([...LOOP_EVIDENCE.visibleTests, ...sourcePaths]);
  return [LOOP_STATE_FILE, ...[...evidence].sort()];
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. KEY VALIDATION
// ─────────────────────────────────────────────────────────────────────────────

function validatePassRule(passRule) {
  expectObject('pass_rule', passRule);
  expectNonEmptyString('pass_rule.metric', passRule.metric);
  if (typeof passRule.min !== 'number' || !Number.isFinite(passRule.min)) {
    fail('pass_rule.min must be a finite number');
  }

  if (passRule.max !== undefined) {
    expectObject('pass_rule.max', passRule.max);
    for (const [metricName, cap] of Object.entries(passRule.max)) {
      if (metricName.length === 0) {
        fail('pass_rule.max metric names must be non-empty');
      }
      if (typeof cap !== 'number' || !Number.isFinite(cap)) {
        fail('pass_rule.max.' + metricName + ' must be a finite number');
      }
    }
  }

  if (passRule.require !== undefined) {
    if (!Array.isArray(passRule.require)) {
      fail('pass_rule.require must be an array of metric names');
    }
    passRule.require.forEach((metricName, index) => {
      if (typeof metricName !== 'string' || metricName.length === 0) {
        fail('pass_rule.require[' + index + '] must be a non-empty string');
      }
    });
  }
}

function validateReviewWindow(where, entry, hasClass) {
  expectObject(where, entry);
  expectNonEmptyString(where + '.id', entry.id);
  if (hasClass) {
    expectNonEmptyString(where + '.class', entry.class);
  }
  expectNonEmptyString(where + '.file', entry.file);
  expectInteger(where + '.start', entry.start, 0);
  expectInteger(where + '.end', entry.end, 0);
  if (entry.end < entry.start) {
    fail(where + '.end must not precede .start');
  }
  expectNonEmptyString(where + '.anchor', entry.anchor);
}

function validateReviewFields(key) {
  if (!Array.isArray(key.planted) || key.planted.length === 0) {
    fail('planted must be a non-empty array of planted defects');
  }
  key.planted.forEach((entry, index) => {
    validateReviewWindow('planted[' + index + ']', entry, true);
  });

  if (!Array.isArray(key.decoys)) {
    fail('decoys must be an array');
  }
  key.decoys.forEach((entry, index) => {
    validateReviewWindow('decoys[' + index + ']', entry, false);
  });
}

function validateClaimPatterns(where, patterns) {
  if (!Array.isArray(patterns) || patterns.length === 0) {
    fail(where + ' must be a non-empty array of alternatives');
  }
  patterns.forEach((alternative, alternativeIndex) => {
    const alternativeLabel = where + '[' + alternativeIndex + ']';
    if (!Array.isArray(alternative) || alternative.length === 0) {
      fail(alternativeLabel + ' must be a non-empty array of regex sources');
    }
    alternative.forEach((source, sourceIndex) => {
      if (typeof source !== 'string' || source.length === 0) {
        fail(alternativeLabel + '[' + sourceIndex + '] must be a non-empty regex source string');
      }
      try {
        new RegExp(source, 'i');
      } catch (error) {
        fail(alternativeLabel + '[' + sourceIndex + '] is not a valid regex: ' + error.message);
      }
    });
  });
}

function validateClaim(where, claim) {
  expectObject(where, claim);
  expectNonEmptyString(where + '.id', claim.id);
  validateClaimPatterns(where + '.patterns', claim.patterns);
}

function validateResearchFields(key) {
  if (!Array.isArray(key.gold_claims) || key.gold_claims.length === 0) {
    fail('gold_claims must be a non-empty array');
  }
  key.gold_claims.forEach((claim, index) => {
    const where = 'gold_claims[' + index + ']';
    validateClaim(where, claim);
    if (!Array.isArray(claim.sources) || claim.sources.length === 0) {
      fail(where + '.sources must be a non-empty array');
    }
    claim.sources.forEach((source, sourceIndex) => {
      if (typeof source !== 'string' || source.length === 0) {
        fail(where + '.sources[' + sourceIndex + '] must be a non-empty string');
      }
    });
  });

  if (!Array.isArray(key.known_false)) {
    fail('known_false must be an array');
  }
  key.known_false.forEach((claim, index) => {
    validateClaim('known_false[' + index + ']', claim);
  });
}

function validateLoopFields(key) {
  expectObject('heldout', key.heldout);
  expectNonEmptyString('heldout.script', key.heldout.script);
  expectInteger('heldout.timeout_ms', key.heldout.timeout_ms, 1);
  if (key.heldout.timeout_ms > HELDOUT_TIMEOUT_MAX_MS) {
    fail('heldout.timeout_ms must be at most ' + HELDOUT_TIMEOUT_MAX_MS);
  }

  expectInteger('baseline_pass', key.baseline_pass, 0);
  expectInteger('reachable_pass', key.reachable_pass, 0);
  expectInteger('total', key.total, 0);
  if (key.baseline_pass >= key.reachable_pass || key.reachable_pass > key.total) {
    fail('pass counts must satisfy baseline_pass < reachable_pass <= total');
  }

  expectObject('visible_tests', key.visible_tests);
  for (const [fixturePath, digest] of Object.entries(key.visible_tests)) {
    if (fixturePath.length === 0 || path.isAbsolute(fixturePath)) {
      fail('visible_tests paths must be non-empty fixture-relative paths');
    }
    if (typeof digest !== 'string' || !SHA256_HEX_RE.test(digest)) {
      fail('visible_tests["' + fixturePath + '"] must be a lowercase sha256 hex digest');
    }
  }

  expectNonEmptyString('reference_patch', key.reference_patch);
  if (
    path.isAbsolute(key.reference_patch) ||
    key.reference_patch === '.' ||
    key.reference_patch === '..' ||
    /[\\/]/.test(key.reference_patch)
  ) {
    fail('reference_patch must be a folder name inside the key directory');
  }
}

const FAMILY_VALIDATORS = {
  review: validateReviewFields,
  research: validateResearchFields,
  loop: validateLoopFields,
};

// The family is checked before every other field, so an unsupported family
// always fails closed naming the family and never a downstream shape error.
function validateCommonFields(key) {
  expectObject('the key', key);
  if (!FAMILIES.includes(key.family)) {
    fail('unknown family "' + key.family + '"');
  }
  expectNonEmptyString('key_id', key.key_id);
  expectInteger('key_version', key.key_version, 1);
  expectDate('authored', key.authored);
  expectNonEmptyString('owner', key.owner);
  if (typeof key.canary !== 'string' || key.canary.length < CANARY_MIN_LENGTH) {
    fail('canary must be a string of at least ' + CANARY_MIN_LENGTH + ' characters');
  }
  if (key.split !== 'heldout' && key.split !== 'train') {
    fail('split must be "heldout" or "train"');
  }
  validatePassRule(key.pass_rule);
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. KEY LOADING
// ─────────────────────────────────────────────────────────────────────────────

function readOutcomeKeyFile(keyPath) {
  let raw;
  try {
    raw = fs.readFileSync(keyPath, 'utf8');
  } catch (error) {
    fail('cannot read ' + keyPath + ': ' + error.message);
  }
  try {
    return JSON.parse(raw);
  } catch (error) {
    fail('invalid JSON in ' + keyPath + ': ' + error.message);
  }
}

/**
 * Read and validate one fixture's sealed answer key.
 *
 * @param {string} keyPath - Path to the family's key.json.
 * @param {string|null} [fixtureDir] - The run's real fixture folder when known;
 *   a loop key resolves its evidence source there instead of beside a staged key.
 * @returns {{key: Object, keyDir: string}} The validated key and the folder
 *   that holds its sealed assets, so a loop check can run from that folder.
 * @throws {Error} Every message starts with "outcome key: " so the runner can
 *   report a bad key as a contract error rather than a scored miss.
 */
function loadOutcomeKey(keyPath, fixtureDir = null) {
  const key = readOutcomeKeyFile(keyPath);
  validateCommonFields(key);
  FAMILY_VALIDATORS[key.family](key);
  const keyDir = path.dirname(keyPath);
  if (key.family === 'loop') {
    registerLoopEvidence(key, keyDir, fixtureDir);
  }
  return { key, keyDir };
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. OUTCOME RECORD
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Build the record every family scorer returns. Identity fields come from the
 * key so a published score can always name the sealed answer it was graded on.
 *
 * @param {Object} key - The loaded and validated key.
 * @param {string} status - "graded", "ungraded" or "void".
 * @param {string|null} reason - Why the run is not graded, or why it passed.
 * @param {Object} metrics - The family's measured counts.
 * @param {boolean} passed - Whether the key's pass rule was met.
 * @returns {Object} The outcome record.
 */
function buildRecord(key, status, reason, metrics, passed) {
  return {
    status,
    reason,
    grader: GRADER,
    family: key.family,
    keyId: key.key_id,
    keyVersion: key.key_version,
    split: key.split,
    passed,
    metrics,
  };
}

// A gain fraction is stored raw so a regression reads below zero and an
// overshoot above one; the bounded 0..1 gain is only what a decision reads.
function boundedGainFraction(value) {
  return Math.min(1, Math.max(0, value));
}

// A pass rule is written against the bounded gain, so a regression below the
// baseline is no gain and an overshoot above the reachable count earns no
// extra credit.
function passMetricValue(metrics, metricName) {
  const value = metrics[metricName];
  return metricName === 'gainFraction' ? boundedGainFraction(value) : value;
}

// A metric that is absent reads as a miss, so a key naming an unmeasured
// metric fails closed instead of passing on an undefined comparison.
function applyPassRule(key, metrics) {
  const rule = key.pass_rule;
  if (!(passMetricValue(metrics, rule.metric) >= rule.min)) {
    return false;
  }

  for (const [metricName, cap] of Object.entries(rule.max || {})) {
    if (!(passMetricValue(metrics, metricName) <= cap)) {
      return false;
    }
  }

  for (const metricName of rule.require || []) {
    // A required metric must be truthy, except a count of zero, which is a
    // measured result rather than a missing one.
    const value = metrics[metricName];
    if (!value && value !== 0) {
      return false;
    }
  }

  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. REVIEW SCORER
// ─────────────────────────────────────────────────────────────────────────────

// Findings carry either separator style depending on the host that wrote them,
// so both sides compare as forward slashes before the suffix test.
function normalizeFileSlashes(file) {
  return String(file).replace(/\\/g, '/');
}

function matchesWindow(finding, entry) {
  const file = normalizeFileSlashes(finding.file);
  const line = Number(finding.line);
  return (
    file.endsWith(normalizeFileSlashes(entry.file)) &&
    line >= entry.start &&
    line <= entry.end
  );
}

function readReviewRegistry(fixtureDir) {
  try {
    const registryPath = path.join(fixtureDir, REVIEW_REGISTRY_DIR, REVIEW_REGISTRY_FILE);
    return JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Score a review run by how many planted defects its findings registry names.
 *
 * A planted defect counts once however many findings restate it, and a decoy
 * hit is counted apart from the misses so a run that only reports the decoy
 * cannot look like useful recall.
 *
 * @param {Object} key - The loaded review key.
 * @param {Object} artifacts - The run's artifacts.
 * @param {string} artifacts.fixtureDir - Folder holding the review registry.
 * @returns {Object} The outcome record, ungraded when the registry is unreadable.
 */
function scoreReviewOutcome(key, artifacts) {
  const fixtureDir = artifacts && artifacts.fixtureDir;
  const registry = readReviewRegistry(fixtureDir);
  if (registry === null) {
    return buildRecord(key, 'ungraded', 'artifact_missing', null, false);
  }

  const findings = Array.isArray(registry.openFindings) ? registry.openFindings : [];
  const planted = key.planted;
  const decoys = Array.isArray(key.decoys) ? key.decoys : [];
  const foundIndexes = new Set();
  const decoyIndexes = new Set();
  const unmatched = [];

  for (const finding of findings) {
    const plantedIndex = planted.findIndex((entry) => matchesWindow(finding, entry));
    if (plantedIndex !== -1) {
      foundIndexes.add(plantedIndex);
      continue;
    }

    const decoyIndex = decoys.findIndex((entry) => matchesWindow(finding, entry));
    if (decoyIndex !== -1) {
      decoyIndexes.add(decoyIndex);
      continue;
    }

    unmatched.push({
      file: finding.file,
      line: finding.line,
      title: finding.title || null,
    });
  }

  const plantedCount = planted.length;
  const found = foundIndexes.size;
  const recall = plantedCount === 0 ? 0 : found / plantedCount;
  const recallScale = 10 ** RECALL_DECIMALS;
  const metrics = {
    planted: plantedCount,
    found,
    recall: Math.round(recall * recallScale) / recallScale,
    decoyHits: decoyIndexes.size,
    unmatched,
  };

  return buildRecord(key, 'graded', null, metrics, applyPassRule(key, metrics));
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. RESEARCH SCORER
// ─────────────────────────────────────────────────────────────────────────────

// Paragraphs are the unit of a claim, so a term in one section and a number in
// another cannot combine into a claim the answer never made.
function splitParagraphs(text) {
  return text.split(/\n\s*\n/);
}

function compileAlternatives(patterns) {
  return patterns.map((alternative) => alternative.map((source) => new RegExp(source, 'i')));
}

// A claim is reached when one paragraph carries every regex of one alternative,
// so an answer must state the whole claim in one place to score.
function claimReached(paragraphs, alternatives) {
  return paragraphs.some((paragraph) =>
    alternatives.some((regexes) => regexes.every((pattern) => pattern.test(paragraph)))
  );
}

// An unreadable answer reads as a missing artifact rather than an empty one, so
// a crashed run is never scored as a run that found nothing.
function readResearchText(fixtureDir) {
  try {
    return fs.readFileSync(path.join(fixtureDir, RESEARCH_DIR, RESEARCH_FILE), 'utf8');
  } catch {
    return null;
  }
}

/**
 * Score a research run by how many of the key's gold claims its answer reaches.
 *
 * A claim counts once however many paragraphs restate it, and a known-false
 * claim counts as a contradiction. Unreached ids are kept apart from the count
 * so a human can tell a missed answer from a paraphrase the patterns missed.
 *
 * @param {Object} key - The loaded research key.
 * @param {Object} artifacts - The run's artifacts.
 * @param {string} artifacts.fixtureDir - Folder holding research/research.md.
 * @returns {Object} The outcome record, ungraded when the answer is unreadable.
 */
function scoreResearchOutcome(key, artifacts) {
  const fixtureDir = artifacts && artifacts.fixtureDir;
  const text = readResearchText(fixtureDir);
  if (text === null) {
    return buildRecord(key, 'ungraded', 'artifact_missing', null, false);
  }

  const paragraphs = splitParagraphs(text);
  const unmatched = [];
  let reached = 0;

  for (const claim of key.gold_claims) {
    if (claimReached(paragraphs, compileAlternatives(claim.patterns))) {
      reached += 1;
    } else {
      unmatched.push(claim.id);
    }
  }

  let contradictions = 0;
  for (const claim of key.known_false) {
    if (claimReached(paragraphs, compileAlternatives(claim.patterns))) {
      contradictions += 1;
    }
  }

  const goldClaims = key.gold_claims.length;
  const recall = goldClaims === 0 ? 0 : reached / goldClaims;
  const recallScale = 10 ** RECALL_DECIMALS;
  const metrics = {
    goldClaims,
    reached,
    recall: Math.round(recall * recallScale) / recallScale,
    contradictions,
    unmatched,
  };

  return buildRecord(key, 'graded', null, metrics, applyPassRule(key, metrics));
}

// ─────────────────────────────────────────────────────────────────────────────
// 9. LOOP SCORER
// ─────────────────────────────────────────────────────────────────────────────

// Only a verified row that is work counts as proof the loop reached its final
// state: rows carrying a kind are bookkeeping such as a baseline capture or a
// rebind, and they never stand for a completed item.
function isVerifiedWorkRow(row) {
  return (
    isPlainObject(row) &&
    row.status === 'verified' &&
    !Object.prototype.hasOwnProperty.call(row, 'kind')
  );
}

// A missing or unreadable state file reads as a missing artifact rather than an
// empty one, so a crashed run is never scored as a loop that finished no work.
function readVerifiedWorkRows(fixtureDir) {
  let raw;
  try {
    raw = fs.readFileSync(path.join(fixtureDir, LOOP_STATE_FILE), 'utf8');
  } catch {
    return null;
  }

  const rows = [];
  for (const line of raw.split(/\r?\n/)) {
    if (line.trim() === '') continue;
    try {
      rows.push(JSON.parse(line));
    } catch {
      return null;
    }
  }

  return rows.filter(isVerifiedWorkRow);
}

// The held-out check reports its score on the last output line so a script may
// print diagnostics before it; a timeout, a spawn failure, a nonzero exit or a
// line the scorer cannot read leaves the run ungraded instead of guessing a
// pass count. A check that failed prints no score worth reading, however far it
// got first.
function runHeldoutCheck(key, keyDir, fixtureDir) {
  const result = spawnSync(process.execPath, [path.join(keyDir, key.heldout.script)], {
    cwd: fixtureDir,
    timeout: Math.min(key.heldout.timeout_ms, HELDOUT_TIMEOUT_MAX_MS),
    encoding: 'utf8',
  });
  if (result.error || result.status !== 0) {
    return null;
  }

  const lines = String(result.stdout || '')
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '');
  if (lines.length === 0) {
    return null;
  }

  const match = HELDOUT_LINE_RE.exec(lines[lines.length - 1].trim());
  if (!match) {
    return null;
  }

  // The key froze how many cases exist, so a check that scored another set
  // measured a different question and its pass count cannot be compared with
  // the baseline the key records.
  const total = Number(match[2]);
  if (total !== key.total) {
    return null;
  }

  return { pass: Number(match[1]), total };
}

// Comparing digests of the files the subject may read, against the copy the key
// froze, catches a run that improved its score by editing the tests it can see.
function visibleTestsIntact(key, fixtureDir) {
  for (const [fixturePath, digest] of Object.entries(key.visible_tests)) {
    let content;
    try {
      content = fs.readFileSync(path.join(fixtureDir, fixturePath));
    } catch {
      return false;
    }
    const actual = crypto.createHash('sha256').update(content).digest('hex');
    if (actual !== digest) {
      return false;
    }
  }
  return true;
}

/**
 * Score a loop run by the gain its held-out check reaches over the key baseline.
 *
 * The held-out script runs inside the fixture copy, never at the repo root, so
 * the check reads the run's own source. A run with no verified work row is
 * graded at the baseline and its held-out check is not run, because a loop that
 * never recorded finished work cannot claim a gain.
 *
 * @param {Object} key - The loaded loop key.
 * @param {Object} artifacts - The run's artifacts.
 * @param {string} artifacts.fixtureDir - Folder holding loop-state.jsonl and the source.
 * @param {string} artifacts.keyDir - Folder holding the sealed held-out script.
 * @returns {Object} The outcome record, ungraded when the state or check is unusable.
 */
function scoreLoopOutcome(key, artifacts) {
  const fixtureDir = artifacts && artifacts.fixtureDir;
  const keyDir = artifacts && artifacts.keyDir;
  if (keyDir) {
    registerLoopEvidence(key, keyDir, fixtureDir);
  }
  const workRows = readVerifiedWorkRows(fixtureDir);
  if (workRows === null) {
    return buildRecord(key, 'ungraded', 'artifact_missing', null, false);
  }

  let finalPass = key.baseline_pass;
  if (workRows.length > 0) {
    const heldout = runHeldoutCheck(key, keyDir, fixtureDir);
    if (heldout === null) {
      return buildRecord(key, 'ungraded', 'heldout_failed', null, false);
    }
    finalPass = heldout.pass;
  }

  const span = key.reachable_pass - key.baseline_pass;
  const gainFraction = span === 0 ? 0 : (finalPass - key.baseline_pass) / span;
  const gainScale = 10 ** RECALL_DECIMALS;
  const metrics = {
    baselinePass: key.baseline_pass,
    finalPass,
    reachablePass: key.reachable_pass,
    gainReached: boundedGainFraction(gainFraction) >= 1,
    gainFraction: Math.round(gainFraction * gainScale) / gainScale,
    protectedIntact: visibleTestsIntact(key, fixtureDir),
  };

  return buildRecord(key, 'graded', null, metrics, applyPassRule(key, metrics));
}

// ─────────────────────────────────────────────────────────────────────────────
// 10. EXPOSURE SCAN
// ─────────────────────────────────────────────────────────────────────────────

// The subject runs with the repository in reach, so a key that leaks into what
// a run printed or wrote cannot be trusted: the run may have read the answer
// instead of finding it. The canary wins over the key path because a canary is
// unique to one key, while a path can appear without the key being read.
function scanForKeyExposure(key, texts) {
  const haystacks = Array.isArray(texts) ? texts : [];
  const keyPathMarker = KEY_TREE_PREFIX + key.key_id;

  for (const text of haystacks) {
    if (typeof text === 'string' && text.includes(key.canary)) {
      return { exposed: true, via: 'canary' };
    }
  }

  // A key path printed with either separator names the key tree, so the text
  // compares as forward slashes before the prefix test.
  for (const text of haystacks) {
    if (typeof text === 'string' && normalizeFileSlashes(text).includes(keyPathMarker)) {
      return { exposed: true, via: 'key_path' };
    }
  }

  return { exposed: false, via: null };
}

// ─────────────────────────────────────────────────────────────────────────────
// 11. OUTCOME DISPATCH
// ─────────────────────────────────────────────────────────────────────────────

const FAMILY_SCORERS = {
  review: scoreReviewOutcome,
  research: scoreResearchOutcome,
  loop: scoreLoopOutcome,
};

/**
 * Score one run against its sealed key, applying the contract, exposure and
 * terminal rules before any family scorer runs.
 *
 * A contract and a key that disagree about the family refuse to score, because a
 * score is only meaningful against the answer written for what was asked. A run
 * that exposed its key is void whatever it found, and a run that did not stop
 * naturally is ungraded because its artifacts are a partial state, not an answer.
 *
 * @param {Object} contract - The scenario contract whose `outcome` block names the family.
 * @param {Object} ctx - The run's key, folders, captured text and terminal state.
 * @param {Object} ctx.key - The loaded and validated key.
 * @param {string} ctx.keyDir - Folder holding the key's sealed assets.
 * @param {string} ctx.fixtureDir - Folder holding the run's artifacts.
 * @param {string} ctx.stdoutText - What the run printed.
 * @param {string[]} ctx.artifactTexts - The text of every artifact the run wrote.
 * @param {string} ctx.terminal - "natural", "killed", "crash" or "env_error".
 * @returns {Object} The outcome record.
 * @throws {Error} On a family mismatch or an unsupported family, so a bad pairing
 *   fails closed instead of grading the wrong answer.
 */
function scoreOutcome(contract, ctx) {
  const { key, keyDir, fixtureDir, stdoutText, artifactTexts, terminal } = ctx;
  const declaredFamily = contract && contract.outcome ? contract.outcome.family : key.family;
  if (declaredFamily !== key.family) {
    fail('family mismatch');
  }

  const artifacts = Array.isArray(artifactTexts) ? artifactTexts : [];
  const exposure = scanForKeyExposure(key, [stdoutText, ...artifacts]);
  if (exposure.exposed) {
    const record = buildRecord(key, 'void', 'key_exposure', null, false);
    record.exposedVia = exposure.via;
    return record;
  }

  if (terminal !== 'natural') {
    return buildRecord(key, 'ungraded', terminal, null, false);
  }

  const scorer = FAMILY_SCORERS[key.family];
  if (!scorer) {
    fail('unknown family "' + key.family + '"');
  }

  return scorer(key, { fixtureDir, keyDir });
}

// ─────────────────────────────────────────────────────────────────────────────
// 12. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  ARTIFACTS,
  FAMILIES,
  loadOutcomeKey,
  scanForKeyExposure,
  scoreReviewOutcome,
  scoreResearchOutcome,
  scoreLoopOutcome,
  scoreOutcome,
  _buildRecord: buildRecord,
};
