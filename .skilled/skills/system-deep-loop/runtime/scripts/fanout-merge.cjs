// ───────────────────────────────────────────────────────────────────
// MODULE: Fan-Out Cross-Lineage Merge
// ───────────────────────────────────────────────────────────────────

// Input:  CLI args (--loop-type, --artifact-dir).
// Output: JSON to stdout.
// Exit:   0=ok, 1=script error, 3=input validation error.
//
// Reads every {artifact-dir}/lineages/{label}/ sub-packet and produces:
//   research: deduplicated deep-research-findings-registry.json +
//             fanout-attribution.md
//   review:   severity-rollup deep-review-findings-registry.json
//             (strongest-restriction: any lineage P0 → merged FAIL) +
//             fanout-attribution.md

'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const {
  parseIterationMarkdownFindings,
  latestIterationRecords,
  deltaRowIteration,
  findingKeys,
} = require('../lib/deep-loop/iteration-findings.cjs');
const { assertKnownFlags } = require('./lib/cli-guards.cjs');
const { deriveEvidenceSeal } = require('./record-iteration-evidence.cjs');
const { countDistinctFindings, groupFindingClusters } = require('../lib/deep-loop/finding-identity.cjs');
const {
  passEvidence,
  readLineageCommits,
  readTimedToolEvents,
  isSourceRead,
  readPathsFromToolEvent,
} = require('./fanout-salvage.cjs');
const { NODE_STATUSES } = require('./frontier-admit.cjs');
const { compareCodeUnit: compareText, summarizeTraceabilityResults } = require('./reduce-state.cjs');
const {
  activeReviewSeverityCounts,
  deriveReviewVerdict,
  lineageFailedRequiredGateIds,
  openSearchDebtCount,
} = require('./review-verdict.cjs');

const SEVERITY_RANK = { P0: 3, P1: 2, P2: 1 };

// Every option the CLI merge entrypoint reads. parseArgs accepts any --key,
// so without this list a misspelled flag would be silently ignored and change
// what the merge does.
const MERGE_FLAGS = ['loopType', 'artifactDir', 'enableNearDuplicateDedup'];

/**
 * Collects findings whose `severity` is outside the three-tier scale of SEVERITY_RANK.
 *
 * The review scale has exactly three tiers, so no value outside it carries a rank: the merge
 * would sort it below every P2 and let it raise nothing, and a finding that raises nothing is
 * indistinguishable from a finding nobody wrote. Only the producer can fix the word it stamped,
 * so the value is reported and attributed instead of absorbed -- the merge cannot invent a tier
 * the scale does not have, and guessing one would hide the defect a second way.
 */
function collectUnrankedSeverities(findings, lineage, out) {
  for (const finding of findings || []) {
    const severity = finding && finding.severity;
    // An absent severity is a different defect and the registry-shape warnings already cover a
    // missing field, so only a present-but-unranked value is reported here.
    if (severity === undefined || severity === null || severity === '') continue;
    if (Object.prototype.hasOwnProperty.call(SEVERITY_RANK, severity)) continue;
    const findingId = finding.findingId || finding.id || finding.title || '(unidentified)';
    const alreadyReported = out.some(
      (entry) => entry.lineage === lineage && entry.findingId === findingId && entry.severity === severity,
    );
    if (alreadyReported) continue;
    out.push({ severity: String(severity), lineage, findingId });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. TSX BOOTSTRAP
// ─────────────────────────────────────────────────────────────────────────────

const TSX_LOADER = require.resolve('./tsx-loader.mjs');

// The merged registry and attribution share the runtime's atomic-state helpers,
// which are TypeScript ESM. Re-exec once under the tsx loader so the dynamic
// import below resolves them; mirrors convergence.cjs. Only the CLI entrypoint
// re-execs — module consumers (unit tests) import the pure helpers directly.
if (require.main === module && process.env.DEEP_LOOP_TSX_LOADED !== '1') {
  const child = spawnSync(
    process.execPath,
    ['--import', TSX_LOADER, __filename, ...process.argv.slice(2)],
    {
      cwd: process.cwd(),
      env: require('./runtime-bootstrap.cjs').tsxChildEnv({ DEEP_LOOP_TSX_LOADED: '1' }),
      encoding: 'utf8',
    },
  );
  if (child.stdout) process.stdout.write(child.stdout);
  if (child.stderr) process.stderr.write(child.stderr);
  process.exit(child.status === null ? 1 : child.status);
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function inputError(message) {
  const err = new Error(message);
  err.code = 'INPUT_VALIDATION';
  return err;
}

function jsonOut(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function parseArgs(argv = process.argv.slice(2)) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) {
      throw inputError(`Unexpected positional argument: ${token}`);
    }
    const key = token.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) {
      args[key] = true;
    } else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

function ensureString(args, key) {
  if (!args[key] || typeof args[key] !== 'string') {
    throw inputError(`${key} is required`);
  }
  return args[key];
}

function isWithinRoot(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

function requireRealDirectory(root, directoryPath, label) {
  if (!fs.existsSync(directoryPath)) {
    throw inputError(`${label} does not exist: ${directoryPath}`);
  }
  const stat = fs.lstatSync(directoryPath);
  if (stat.isSymbolicLink() || !stat.isDirectory()) {
    throw inputError(`${label} must be a real directory: ${directoryPath}`);
  }
  const realDirectory = fs.realpathSync(directoryPath);
  if (!isWithinRoot(root, realDirectory)) {
    throw inputError(`${label} resolves outside the artifact root: ${directoryPath}`);
  }
  return realDirectory;
}

function resolveOptionalRealFile(root, filePath, label) {
  if (!fs.existsSync(filePath)) return null;
  const stat = fs.lstatSync(filePath);
  if (stat.isSymbolicLink() || !stat.isFile()) {
    throw inputError(`${label} must be a real file: ${filePath}`);
  }
  const realFile = fs.realpathSync(filePath);
  if (!isWithinRoot(root, realFile)) {
    throw inputError(`${label} resolves outside the artifact root: ${filePath}`);
  }
  return realFile;
}

function assertSafeOutputPath(root, filePath, label) {
  requireRealDirectory(root, path.dirname(filePath), `${label} parent`);
  if (!fs.existsSync(filePath)) return;
  const stat = fs.lstatSync(filePath);
  if (stat.isSymbolicLink() || !stat.isFile()) {
    throw inputError(`${label} must be a real file when it already exists: ${filePath}`);
  }
  const realFile = fs.realpathSync(filePath);
  if (!isWithinRoot(root, realFile)) {
    throw inputError(`${label} resolves outside the artifact root: ${filePath}`);
  }
}

function readJsonFile(root, filePath, label) {
  const realFile = resolveOptionalRealFile(root, filePath, label);
  if (!realFile) return null;
  try {
    return JSON.parse(fs.readFileSync(realFile, 'utf8'));
  } catch (error) {
    throw inputError(`${label} contains invalid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function readStateLog(root, stateLogPath, label) {
  const realFile = resolveOptionalRealFile(root, stateLogPath, label);
  if (!realFile) return [];
  const records = [];
  const lines = fs.readFileSync(realFile, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    if (!line.trim()) return;
    try {
      records.push(JSON.parse(line));
    } catch (error) {
      throw inputError(`${label} contains invalid JSONL at line ${index + 1}: ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  return records;
}


function loadIterationFindings(root, lineageDir, label) {
  const iterationsDir = path.join(lineageDir, 'iterations');
  if (!fs.existsSync(iterationsDir)) return new Map();
  requireRealDirectory(root, iterationsDir, `lineage ${label} iterations directory`);
  const findingsByRun = new Map();
  for (const entry of fs.readdirSync(iterationsDir, { withFileTypes: true })) {
    if (!/^iteration-\d+\.md$/.test(entry.name)) continue;
    if (entry.isSymbolicLink() || !entry.isFile()) {
      throw inputError(`lineage ${label} iteration source must be a real file: ${path.join(iterationsDir, entry.name)}`);
    }
    const sourcePath = path.join(iterationsDir, entry.name);
    const realFile = resolveOptionalRealFile(root, sourcePath, `lineage ${label} iteration source`);
    const run = Number(entry.name.match(/^iteration-(\d+)\.md$/)[1]);
    findingsByRun.set(run, parseIterationMarkdownFindings(
      fs.readFileSync(realFile, 'utf8'),
      run,
      path.relative(root, realFile).replace(/\\/g, '/'),
    ));
  }
  return findingsByRun;
}

function loadDeltaFindings(root, lineageDir, label) {
  const deltasDir = path.join(lineageDir, 'deltas');
  if (!fs.existsSync(deltasDir)) return new Map();
  requireRealDirectory(root, deltasDir, `lineage ${label} deltas directory`);
  const findingsByRun = new Map();
  const remember = (run, value) => {
    const bucket = findingsByRun.get(run) ?? [];
    bucket.push(value);
    findingsByRun.set(run, bucket);
  };
  for (const entry of fs.readdirSync(deltasDir, { withFileTypes: true })) {
    const nameMatch = entry.name.match(/^iter-(\d+)\.jsonl$/);
    if (!nameMatch) continue;
    const sourcePath = path.join(deltasDir, entry.name);
    if (entry.isSymbolicLink() || !entry.isFile()) {
      throw inputError(`lineage ${label} delta source must be a real file: ${sourcePath}`);
    }
    const realFile = resolveOptionalRealFile(root, sourcePath, `lineage ${label} delta source`);
    const fileRun = Number(nameMatch[1]);
    const sourceRelative = path.relative(root, realFile).replace(/\\/g, '/');
    const lines = fs.readFileSync(realFile, 'utf8').split(/\r?\n/);
    lines.forEach((line, rowIndex) => {
      if (!line.trim()) return;
      let record;
      const reject = (run, reason) => {
        process.stderr.write(JSON.stringify({
          type: 'delta_finding_rejected',
          severity: 'warn',
          source: sourceRelative,
          row: rowIndex + 1,
          reason,
          message: `Delta row ${rowIndex + 1} in ${sourceRelative} is rejected: ${reason}; it is left out of reconstruction.`,
        }) + '\n');
        remember(run, null);
      };
      try {
        record = JSON.parse(line);
      } catch {
        reject(fileRun, 'the row is not valid JSON');
        return;
      }
      if (!record || typeof record !== 'object' || record.type !== 'finding') return;
      const run = deltaRowIteration(record, fileRun);
      // A finding without its own id cannot be told apart from another lineage's finding at
      // dedup, and an id made up here would let two different findings collapse into one.
      if (typeof record.id !== 'string' || record.id.trim() === '') {
        reject(run, 'the finding row carries no string id');
        return;
      }
      // `claim` is the field a reasoning-model lineage writes its finding body under; `summary`
      // is its condensed restatement. Both carry the same durable text the other aliases do,
      // and a finding whose text is unreadable would otherwise be dropped without a trace.
      const text = firstNonEmptyString([record.title, record.label, record.finding, record.text, record.claim, record.summary]);
      if (!text) {
        process.stderr.write(JSON.stringify({
          type: 'delta_finding_unreadable',
          severity: 'warn',
          source: sourceRelative,
          row: rowIndex + 1,
          message: `Delta finding row ${rowIndex + 1} in ${sourceRelative} carries no readable finding text (checked title, label, finding, text, claim, summary); it is dropped from reconstruction.`,
        }) + '\n');
        remember(run, null);
        return;
      }
      remember(run, {
        id: record.id,
        title: text,
        text,
        addedAtIteration: run,
        _iteration_source: sourceRelative,
      });
    });
  }
  return findingsByRun;
}

function stableValue(value) {
  if (Array.isArray(value)) {
    return value.map(stableValue);
  }
  if (value && typeof value === 'object') {
    const sorted = {};
    for (const key of Object.keys(value).sort()) {
      sorted[key] = stableValue(value[key]);
    }
    return sorted;
  }
  return value;
}

function stableStringify(value) {
  return JSON.stringify(stableValue(value));
}

function normalizeSortText(value) {
  return typeof value === 'string' ? value.trim().toLowerCase().replace(/\s+/g, ' ') : '';
}

function contentSortKey(record) {
  const durableText = [
    record.title,
    record.summary,
    record.description,
    record.finding,
    record.question,
    record.direction,
    record.severity,
    record.status,
  ].map(normalizeSortText).filter(Boolean).join('\u0001');
  return durableText || stableStringify({ ...record, _lineages: undefined });
}

function contentIdentityKey(record) {
  const durableText = [
    record.title,
    record.summary,
    record.description,
    record.finding,
    record.question,
    record.direction,
  ].map(normalizeSortText).filter(Boolean).join('\u0001');
  return durableText || stableStringify({
    ...record,
    _conflictOf: undefined,
    _conflict_id: undefined,
    _conflicts: undefined,
    _lineages: undefined,
    _severity_by_lineage: undefined,
    _cluster_id: undefined,
    _corroboration: undefined,
    _uncorroborated: undefined,
    severity: undefined,
    status: undefined,
  });
}

function nearDuplicateContentKey(record) {
  const durableText = [
    record.summary,
    record.description,
    record.finding,
    record.question,
    record.direction,
  ].map(normalizeSortText).filter(Boolean).join('\u0001');
  return durableText || contentIdentityKey(record);
}

// Stopwords stripped before comparing titles so the overlap signal keys on the content
// nouns/verbs that distinguish one finding from another, not on filler.
const TITLE_STOPWORDS = new Set([
  'a', 'an', 'the', 'in', 'on', 'at', 'to', 'of', 'for', 'and', 'or', 'with', 'without',
  'is', 'are', 'was', 'were', 'be', 'no', 'not', 'so', 'that', 'this', 'it', 'its', 'as',
  'by', 'from', 'into', 'after', 'before', 'when', 'where', 'which', 'has', 'have',
]);

function titleContentTokens(record) {
  const raw = typeof record.title === 'string' ? record.title : '';
  return new Set(
    normalizeSortText(raw)
      .split(/[^a-z0-9]+/)
      .filter((tok) => tok && !TITLE_STOPWORDS.has(tok)),
  );
}

// Jaccard overlap of two title token sets. 1 when both are empty (no title signal to
// distinguish on → fall back to body-only collapse, the original contract for title-less
// findings).
function titleOverlap(aTokens, bTokens) {
  if (aTokens.size === 0 && bTokens.size === 0) return 1;
  if (aTokens.size === 0 || bTokens.size === 0) return 0;
  let shared = 0;
  for (const tok of aTokens) if (bTokens.has(tok)) shared += 1;
  const union = aTokens.size + bTokens.size - shared;
  return union === 0 ? 1 : shared / union;
}

// Below this title overlap two same-body findings are treated as DISTINCT (their titles
// name substantively different things — e.g. a generic "missing auth check" body whose
// titles name two different endpoints with no shared subject). At or above it the titles
// are paraphrases of one point that share their subject noun, and the same-body findings
// collapse, preserving the designed-for restatement collapse. The threshold is low because
// legitimate restatement titles often share only the one key subject noun ("cache",
// "retry") while genuinely-distinct titles share no content token at all.
const TITLE_DISTINCT_OVERLAP_THRESHOLD = 0.15;

// Title-aware near-dup match: two findings are near-duplicates
// only if their body-content key matches AND their titles are not substantively divergent.
// This closes the title blind spot — genuinely-distinct findings that share an identical
// body but carry different distinguishing titles no longer collapse — without breaking the
// designed-for collapse of restatements that share a body and paraphrase the same title.
function nearDuplicateMatches(a, b) {
  if (nearDuplicateContentKey(a) !== nearDuplicateContentKey(b)) return false;
  return titleOverlap(titleContentTokens(a), titleContentTokens(b)) >= TITLE_DISTINCT_OVERLAP_THRESHOLD;
}

function contentDigest(record) {
  return crypto.createHash('sha256').update(contentIdentityKey(record)).digest('hex').slice(0, 12);
}

function compareByContentThenId(left, right, idKeys) {
  const leftContent = contentSortKey(left);
  const rightContent = contentSortKey(right);
  if (leftContent < rightContent) return -1;
  if (leftContent > rightContent) return 1;

  const leftId = normalizeSortText(idKeys.map((key) => left[key]).find(Boolean));
  const rightId = normalizeSortText(idKeys.map((key) => right[key]).find(Boolean));
  if (leftId < rightId) return -1;
  if (leftId > rightId) return 1;

  const leftFull = stableStringify(left);
  const rightFull = stableStringify(right);
  if (leftFull < rightFull) return -1;
  if (leftFull > rightFull) return 1;
  return 0;
}

function sortByContentThenId(records, idKeys) {
  return [...records].sort((left, right) => compareByContentThenId(left, right, idKeys));
}

function addLineage(existing, label) {
  if (!existing._lineages) existing._lineages = [];
  if (!existing._lineages.includes(label)) existing._lineages.push(label);
  existing._lineages.sort();
}

function mergeLineageLabels(existing, incoming, label) {
  const lineages = new Set([...(existing._lineages || []), ...(incoming._lineages || []), label].filter(Boolean));
  return [...lineages].sort();
}

function comparableRecord(record) {
  const copy = { ...record };
  delete copy._conflictOf;
  delete copy._conflict_id;
  delete copy._conflicts;
  delete copy._lineages;
  delete copy._severity_by_lineage;
  delete copy._cluster_id;
  delete copy._corroboration;
  delete copy._uncorroborated;
  return copy;
}

function replaceRecord(target, source, lineages) {
  const next = { ...source, _lineages: lineages };
  for (const key of Object.keys(target)) {
    delete target[key];
  }
  Object.assign(target, next);
}

function chooseCanonicalRecord(existing, incoming, idKeys) {
  return compareByContentThenId(comparableRecord(incoming), comparableRecord(existing), idKeys) < 0
    ? incoming
    : existing;
}

function chooseReviewCanonicalRecord(existing, incoming, idKeys) {
  const incomingRank = SEVERITY_RANK[incoming.severity] ?? 0;
  const existingRank = SEVERITY_RANK[existing.severity] ?? 0;
  if (incomingRank > existingRank) return incoming;
  if (incomingRank < existingRank) return existing;
  return chooseCanonicalRecord(existing, incoming, idKeys);
}

function conflictSafeRecord(record, baseId, idKey) {
  const conflictId = `${baseId}--${contentDigest(record)}`;
  return {
    ...record,
    [idKey]: conflictId,
    _conflictOf: baseId,
    _conflict_id: conflictId,
  };
}

function attachConflictMarkers(records, baseId, idKey) {
  if (records.length < 2) return records;
  return records.map((record) => ({
    ...record,
    _conflicts: records
      .filter((other) => other !== record)
      .map((other) => ({
        relation: 'CONTRADICTS',
        originalId: baseId,
        peerId: other[idKey],
        peerLineages: other._lineages || [],
        basis: 'same-id-different-content',
      })),
  }));
}

function parseBooleanOption(value) {
  if (value === true) return true;
  if (typeof value !== 'string') return false;
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
}

function resolveMergeOptions(options = {}) {
  return {
    enableNearDuplicateDedup: parseBooleanOption(
      options.enableNearDuplicateDedup ?? process.env.SPECKIT_FANOUT_NEAR_DUP_DEDUP,
    ),
  };
}

function createFindingBucketIndex() {
  return {
    buckets: [],
    byContent: new Map(),
    byId: new Map(),
  };
}

function getFindingBucket(index, id, finding, enableNearDuplicateDedup) {
  const contentKey = enableNearDuplicateDedup ? nearDuplicateContentKey(finding) : '';
  const exactBucket = index.byId.get(id);
  if (exactBucket) {
    return exactBucket;
  }

  // Title-aware bucketing: a content key can host MORE than one
  // bucket when several genuinely-distinct findings share an identical body but carry
  // divergent titles. byContent maps a content key to the LIST of buckets seen for it; a
  // same-body finding joins the bucket whose records its title actually matches, and
  // otherwise opens a new bucket. Without this a distinct finding would share a bucket with
  // a different finding and be mis-tagged as a same-id conflict variant by
  // flattenFindingBucketIndex.
  const candidateBuckets = contentKey ? index.byContent.get(contentKey) : undefined;
  if (candidateBuckets) {
    const titleMatch = enableNearDuplicateDedup
      ? candidateBuckets.find((b) => b.records.some((entry) => nearDuplicateMatches(entry, finding)))
      : candidateBuckets[0];
    if (titleMatch) {
      index.byId.set(id, titleMatch);
      return titleMatch;
    }
  }

  const bucket = { baseId: id, records: [] };
  index.buckets.push(bucket);
  index.byId.set(id, bucket);
  if (contentKey) {
    if (candidateBuckets) candidateBuckets.push(bucket);
    else index.byContent.set(contentKey, [bucket]);
  }
  return bucket;
}

function flattenFindingBucketIndex(index, idKey, sortKeys) {
  const records = [];
  for (const { baseId, records: bucket } of index.buckets) {
    const variants = sortByContentThenId(bucket, sortKeys);
    if (variants.length === 1) {
      records.push(variants[0]);
      continue;
    }
    records.push(...attachConflictMarkers(
      variants.map((variant) => conflictSafeRecord(variant, baseId, idKey)),
      baseId,
      idKey,
    ));
  }
  return sortByContentThenId(records, sortKeys);
}

function addResearchFinding(bucket, finding, label, options = {}) {
  const matches = options.enableNearDuplicateDedup
    ? (entry) => nearDuplicateMatches(entry, finding)
    : (entry) => contentIdentityKey(entry) === contentIdentityKey(finding);
  const existing = bucket.find(matches);
  if (existing) {
    if (options.enableNearDuplicateDedup) {
      replaceRecord(existing, chooseCanonicalRecord(existing, finding, ['id', 'title']), mergeLineageLabels(existing, finding, label));
      return;
    }
    addLineage(existing, label);
    return;
  }
  bucket.push({ ...finding, _lineages: [label] });
}

// Each lineage's severity call is kept beside the one strongest-restriction keeps, so a
// disagreement between reviewers stays readable after the merge has picked a winner.
function severityByLineage(record) {
  const stored = record && record._severity_by_lineage;
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {};
  return { ...stored };
}

// One call per lineage, and the stronger of two calls from the same lineage wins: a later
// weaker restatement must not overwrite the rating the merge rules by.
function addSeverityCall(calls, label, severity) {
  const value = typeof severity === 'string' ? severity.trim() : '';
  if (value === '') return calls;
  const previous = calls[label];
  if (previous === undefined || (SEVERITY_RANK[value] ?? 0) >= (SEVERITY_RANK[previous] ?? 0)) {
    calls[label] = value;
  }
  return calls;
}

function sortedSeverityCalls(calls) {
  return Object.fromEntries(Object.keys(calls).sort(compareText).map((label) => [label, calls[label]]));
}

function mergeSeverityCalls(existing, incoming, label) {
  const calls = severityByLineage(existing);
  for (const [entryLabel, severity] of Object.entries(severityByLineage(incoming))) {
    addSeverityCall(calls, entryLabel, severity);
  }
  addSeverityCall(calls, label, incoming.severity);
  return sortedSeverityCalls(calls);
}

function withSeverityCalls(record, calls) {
  return Object.keys(calls).length > 0 ? { ...record, _severity_by_lineage: calls } : record;
}

function addReviewFinding(bucket, finding, label, options = {}) {
  const matches = options.enableNearDuplicateDedup
    ? (entry) => nearDuplicateMatches(entry, finding)
    : (entry) => contentIdentityKey(entry) === contentIdentityKey(finding);
  const existing = bucket.find(matches);
  if (!existing) {
    bucket.push(withSeverityCalls({ ...finding, _lineages: [label] }, mergeSeverityCalls(null, finding, label)));
    return;
  }

  const severityCalls = mergeSeverityCalls(existing, finding, label);
  if (options.enableNearDuplicateDedup) {
    replaceRecord(
      existing,
      chooseReviewCanonicalRecord(existing, finding, ['findingId', 'title']),
      mergeLineageLabels(existing, finding, label),
    );
    // Assign after the replace so the field's key order does not depend on which record
    // was kept, keeping the serialized registry identical across arrival orders.
    if (Object.keys(severityCalls).length > 0) existing._severity_by_lineage = severityCalls;
    return;
  }

  const incomingRank = SEVERITY_RANK[finding.severity] ?? 0;
  const existingRank = SEVERITY_RANK[existing.severity] ?? 0;
  if (incomingRank > existingRank) {
    Object.assign(existing, withSeverityCalls({
      ...finding,
      _lineages: mergeLineageLabels(existing, finding, label),
    }, severityCalls));
    return;
  }
  addLineage(existing, label);
  if (Object.keys(severityCalls).length > 0) existing._severity_by_lineage = severityCalls;
}

function flattenFindingBuckets(findingById, idKey, sortKeys) {
  const records = [];
  for (const [baseId, bucket] of findingById) {
    const variants = sortByContentThenId(bucket, sortKeys);
    if (variants.length === 1) {
      records.push(variants[0]);
      continue;
    }
    records.push(...attachConflictMarkers(
      variants.map((variant) => conflictSafeRecord(variant, baseId, idKey)),
      baseId,
      idKey,
    ));
  }
  return sortByContentThenId(records, sortKeys);
}

// ─────────────────────────────────────────────────────────────────────────────
// 2b. SCHEMA NORMALIZATION
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Normalize a registry object so that the canonical findings key is populated,
 * tolerating known aliases (e.g. `findings` → `keyFindings` for research,
 * `findings` → `openFindings` for review).
 *
 * Returns { registry, warnings } where warnings is an array of structured
 * schema_mismatch events for every alias hit or unusable-registry skip.
 *
 * @param {object|null} registry
 * @param {{ canonicalKey: string, aliases: Record<string, string>, lineage: string }} opts
 * @returns {{ registry: object|null, warnings: object[] }}
 */
function normalizeRegistrySchema(registry, { canonicalKey, aliases, lineage }) {
  if (!registry) return { registry, warnings: [] };
  const warnings = [];

  // Prefer a populated canonical array, but allow a populated alias to repair
  // an initialized-yet-empty canonical projection.
  if (Array.isArray(registry[canonicalKey]) && registry[canonicalKey].length > 0) {
    return { registry, warnings };
  }

  // Try each alias in priority order.
  for (const [aliasKey, targetKey] of Object.entries(aliases)) {
    if (Array.isArray(registry[aliasKey]) && registry[aliasKey].length > 0) {
      // Alias found — coerce to canonical key.
      registry[targetKey] = registry[aliasKey];
      warnings.push({
        type: 'schema_mismatch',
        severity: 'warn',
        lineage,
        message: `Registry uses non-canonical key "${aliasKey}" instead of "${targetKey}"; coerced ${registry[aliasKey].length} entries.`,
        aliasKey,
        canonicalKey: targetKey,
        coercedCount: registry[aliasKey].length,
      });
      return { registry, warnings };
    }
  }

  if (Array.isArray(registry[canonicalKey])) {
    return { registry, warnings };
  }

  // No usable findings array found — registry will be skipped.
  // We cannot count entries that don't exist, but report the skip.
  warnings.push({
    type: 'schema_mismatch',
    severity: 'warn',
    lineage,
    message: `Registry has no usable "${canonicalKey}" array (checked aliases: ${Object.keys(aliases).join(', ')}); lineage findings will be skipped.`,
    aliasKey: null,
    canonicalKey,
    coercedCount: 0,
  });

  return { registry, warnings };
}

// ─────────────────────────────────────────────────────────────────────────────
// 2c. REDUCER PROVENANCE
// ─────────────────────────────────────────────────────────────────────────────

// The research reducer stamps this description into the dashboard it writes beside
// the registry and strategy on every pass. A dashboard that exists without the stamp
// says the projections were written by hand, so the merge refuses the registry; a
// lineage with no dashboard leaves provenance unconfirmed and is merged with a
// warning, because the state-log reconstruction path is the contract for runs that
// wrote no projections of their own.
//
// An unreadable dashboard refuses only its own lineage: the reason travels back to
// the caller that reports it, so one broken link cannot abort every other lineage's
// merge the way the shared resolver's throw would.
const RESEARCH_REDUCER_DASHBOARD = {
  fileName: 'deep-research-dashboard.md',
  stamp: 'description: Auto-generated reducer view over the research packet.',
};

function inspectResearchReducerProvenance(root, label, lineageDir) {
  const dashboardPath = path.join(lineageDir, RESEARCH_REDUCER_DASHBOARD.fileName);
  let realFile;
  try {
    realFile = resolveOptionalRealFile(root, dashboardPath, `lineage ${label} dashboard`);
  } catch (error) {
    return { state: 'refused', reason: error instanceof Error ? error.message : String(error) };
  }
  if (!realFile) return { state: 'unverified', reason: null };
  const content = fs.readFileSync(realFile, 'utf8');
  return {
    state: content.includes(RESEARCH_REDUCER_DASHBOARD.stamp) ? 'reducer' : 'hand-written',
    reason: null,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. RESEARCH MERGE
// ─────────────────────────────────────────────────────────────────────────────

// Executor provenance is label-keyed so a reader can group merged findings by model
// without decoding lineage directory names. Labels are sorted before insertion so the
// serialized map does not depend on lineage arrival order.
function buildLineageExecutors(lineageData) {
  const executors = {};
  const sorted = [...lineageData].sort((a, b) => (a.label < b.label ? -1 : a.label > b.label ? 1 : 0));
  for (const { label, kind, model, reasoningEffort } of sorted) {
    executors[label] = {
      kind: kind ?? 'unknown',
      model: model ?? 'unknown',
      reasoningEffort: reasoningEffort ?? null,
    };
  }
  return executors;
}

// Lineages number the nodes they admit from their own store, so two lineages
// that each hold one dealt node both name their first child F-2-002. A merged
// node id is therefore qualified by its lineage label, its parent link with it,
// and the lineage's own id stays beside it. The partition guard reads the depth-1
// split the fan-out runner recorded against those lineage ids: a node dealt to a
// lineage that no lineage reports was lost, and the guard names it instead of
// letting the merged frontier look complete.
function qualifyFrontierId(label, nodeId) {
  return typeof nodeId === 'string' && nodeId !== '' && nodeId !== 'root' ? `${label}:${nodeId}` : nodeId;
}

// The merged frontier is built when any lineage reports one, or when the fan-out
// recorded a partition with at least one dealt node. A partition whose every
// lineage died before writing a frontier is the case the guard exists for, so
// it must not go silent there.
function shouldMergeFrontier(lineageData, frontierPartition) {
  const lineageHasFrontier = lineageData.some(
    ({ registry }) => registry && registry.frontier && Array.isArray(registry.frontier.nodes),
  );
  if (lineageHasFrontier) return true;
  if (!frontierPartition || typeof frontierPartition !== 'object') return false;
  return Object.values(frontierPartition).some((ids) => Array.isArray(ids) && ids.length > 0);
}

/** Merges every lineage's frontier nodes under lineage-qualified ids with per-status counts, and when a partition is given reports any assigned node no lineage returned. */
function mergeResearchFrontier(lineageData, frontierPartition) {
  const nodes = [];
  for (const lineage of [...lineageData].sort((left, right) => compareText(left.label, right.label))) {
    const { label, registry } = lineage;
    // A frontier node is a coverage claim, so a lineage that does not vouch keeps its nodes
    // listed but they count for nothing: the stats and the partition guard read trusted nodes.
    const vouches = lineageVouchesForCoverage(lineage);
    const lineageNodes = Array.isArray(registry?.frontier?.nodes) ? registry.frontier.nodes : [];
    for (const node of lineageNodes) {
      nodes.push({
        ...node,
        nodeId: qualifyFrontierId(label, node.nodeId),
        lineageNodeId: node.nodeId,
        ...(Object.prototype.hasOwnProperty.call(node, 'parentId') ? { parentId: qualifyFrontierId(label, node.parentId) } : {}),
        lineage: label,
        ...(vouches ? {} : { _untrusted: true }),
      });
    }
  }
  nodes.sort((left, right) => compareText(left.lineage, right.lineage) || compareText(left.lineageNodeId, right.lineageNodeId));
  const trusted = nodes.filter((node) => node._untrusted !== true);
  const stats = { total: trusted.length };
  for (const status of NODE_STATUSES) stats[status] = trusted.filter((node) => node.status === status).length;
  const reported = new Set(trusted.map((node) => node.lineageNodeId));
  const expected = frontierPartition && typeof frontierPartition === 'object'
    ? Object.values(frontierPartition).flatMap((ids) => (Array.isArray(ids) ? ids : []))
    : [];
  const missing = [...new Set(expected.filter((id) => !reported.has(id)))].sort(compareText);
  return {
    nodes,
    stats,
    ...(expected.length > 0 ? { partitionGuard: { passed: missing.length === 0, missing } } : {}),
  };
}

// A runner-derived tier says how the evidence behind a finding was established, and the
// order below is the order synthesis reads it in: the strongest evidence first, and a
// finding whose tier nobody could read listed last rather than dropped.
const EVIDENCE_TRUST_TIER_ORDER = ['strong', 'medium', 'weak', 'unrated'];

function evidenceTrustRank(tier) {
  const index = EVIDENCE_TRUST_TIER_ORDER.indexOf(tier);
  return index === -1 ? EVIDENCE_TRUST_TIER_ORDER.length - 1 : index;
}

// Capture caps a research tier at medium because it runs before any second executor can
// confirm a claim, so a registry that names a stronger tier for research evidence is read
// with that same cap instead of trusted.
function normalizeEvidenceTrustTier(value, allowStrong) {
  const tier = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!EVIDENCE_TRUST_TIER_ORDER.includes(tier)) return 'unrated';
  return !allowStrong && tier === 'strong' ? 'medium' : tier;
}

// One merged row per sidecar finding, so a reader can open the pass that reported it and
// see which lineage produced it. A row naming no finding id names nothing to open, and an
// unreadable tier is listed as unrated rather than dropped. A tier only describes what
// capture could prove, so a rejected lineage, a flagged pass or a seal that no longer
// derives makes the evidence unverifiable: the row reads unrated and carries the same
// untrust reason its key or open finding carries instead of a tier synthesis would rank.
function evidenceFindingRow(entry, lineage, iteration, allowStrong) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
  const findingId = typeof entry.findingId === 'string' ? entry.findingId.trim() : '';
  if (!findingId) return null;
  const ownIteration = Number(entry.iteration);
  const oracleKind = typeof entry.oracleKind === 'string' ? entry.oracleKind.trim() : '';
  const row = {
    findingId,
    iteration: Number.isFinite(ownIteration) ? ownIteration : iteration,
    oracleKind: oracleKind || 'unspecified',
    trustTier: normalizeEvidenceTrustTier(entry.trustTier, allowStrong),
    lineage: lineage.label,
  };
  const untrustReason = findingUntrustReason(lineage, row.iteration);
  if (untrustReason) {
    row.trustTier = 'unrated';
    row._untrusted = [{ lineage: row.lineage, reason: untrustReason }];
  }
  return row;
}

function sortEvidenceFindings(findings) {
  return findings.sort((left, right) =>
    evidenceTrustRank(left.trustTier) - evidenceTrustRank(right.trustTier)
    || compareText(left.lineage, right.lineage)
    || left.iteration - right.iteration
    || compareText(left.findingId, right.findingId));
}

// The registry's tier list is what synthesis ranks by, so the fan-in concatenates every
// lineage's list rather than re-deriving a tier it cannot see the sidecars for.
function collectResearchEvidenceFindings(lineageData) {
  const findings = [];
  for (const lineage of lineagesByLabel(lineageData)) {
    const entries = Array.isArray(lineage.registry?.evidenceIntegrity?.findings)
      ? lineage.registry.evidenceIntegrity.findings
      : [];
    for (const entry of entries) {
      const row = evidenceFindingRow(entry, lineage, 0, false);
      if (row) findings.push(row);
    }
  }
  return sortEvidenceFindings(findings);
}

// The citation and contamination lists drive synthesis warnings of their own, so the
// merged block carries them too instead of leaving synthesis to read a list the fan-out
// never fills. Every row keeps its lineage label because each lineage numbers its own
// iterations, which makes two rows from different lineages incomparable without it.
function evidenceRowObject(entry) {
  return entry && typeof entry === 'object' && !Array.isArray(entry) ? entry : null;
}

// A row is identified by everything a reader sees plus its lineage, so a registry read
// twice in one merge cannot list the same warning twice.
function uniqueEvidenceRows(rows) {
  const byKey = new Map();
  for (const row of rows) byKey.set(JSON.stringify(row), row);
  return [...byKey.values()];
}

function researchCitationRow(entry, lineage) {
  const row = evidenceRowObject(entry);
  if (!row) return null;
  const iteration = Number(row.iteration);
  if (!Number.isFinite(iteration)) return null;
  const ref = typeof row.ref === 'string' ? row.ref.trim() : '';
  const status = typeof row.status === 'string' ? row.status.trim() : '';
  // A row naming neither a ref nor a status is a warning with nothing to act on.
  if (!ref && !status) return null;
  const findingId = typeof row.findingId === 'string' ? row.findingId.trim() : '';
  return {
    iteration,
    ...(findingId ? { findingId } : {}),
    ref,
    status,
    lineage,
  };
}

function researchContaminationRow(entry, lineage) {
  const row = evidenceRowObject(entry);
  if (!row) return null;
  const iteration = Number(row.iteration);
  if (!Number.isFinite(iteration)) return null;
  const benchmarkGold = row.benchmarkGold === true;
  const privateData = row.privateData === true;
  // Only an explicit flag is a declaration, which is the same reading the reducer makes.
  if (!benchmarkGold && !privateData) return null;
  const note = typeof row.note === 'string' ? row.note.trim() : '';
  return {
    iteration,
    benchmarkGold,
    privateData,
    ...(note ? { note } : {}),
    lineage,
  };
}

function researchMalformedRow(entry, lineage) {
  const row = evidenceRowObject(entry);
  if (!row) return null;
  const iteration = Number(row.iteration);
  if (!Number.isFinite(iteration)) return null;
  const file = typeof row.file === 'string' ? row.file.trim() : '';
  return {
    iteration,
    ...(file ? { file } : {}),
    lineage,
  };
}

function collectResearchEvidenceCitations(lineageData) {
  const rows = [];
  for (const lineage of lineagesByLabel(lineageData)) {
    const entries = Array.isArray(lineage.registry?.evidenceIntegrity?.citations)
      ? lineage.registry.evidenceIntegrity.citations
      : [];
    for (const entry of entries) {
      const row = researchCitationRow(entry, lineage.label);
      if (row) rows.push(row);
    }
  }
  return uniqueEvidenceRows(rows).sort((left, right) =>
    compareText(left.lineage, right.lineage)
    || left.iteration - right.iteration
    || compareText(left.ref, right.ref)
    || compareText(left.findingId ?? '', right.findingId ?? '')
    || compareText(left.status, right.status));
}

function collectResearchEvidenceContamination(lineageData) {
  const rows = [];
  for (const lineage of lineagesByLabel(lineageData)) {
    const entries = Array.isArray(lineage.registry?.evidenceIntegrity?.contaminatedIterations)
      ? lineage.registry.evidenceIntegrity.contaminatedIterations
      : [];
    for (const entry of entries) {
      const row = researchContaminationRow(entry, lineage.label);
      if (row) rows.push(row);
    }
  }
  return uniqueEvidenceRows(rows).sort((left, right) =>
    compareText(left.lineage, right.lineage)
    || left.iteration - right.iteration);
}

function collectResearchEvidenceMalformed(lineageData) {
  const rows = [];
  for (const lineage of lineagesByLabel(lineageData)) {
    const entries = Array.isArray(lineage.registry?.evidenceIntegrity?.malformed)
      ? lineage.registry.evidenceIntegrity.malformed
      : [];
    for (const entry of entries) {
      const row = researchMalformedRow(entry, lineage.label);
      if (row) rows.push(row);
    }
  }
  return uniqueEvidenceRows(rows).sort((left, right) =>
    compareText(left.lineage, right.lineage)
    || left.iteration - right.iteration
    || compareText(left.file ?? '', right.file ?? ''));
}

function collectResearchEvidenceIntegrity(lineageData) {
  const citations = collectResearchEvidenceCitations(lineageData);
  const findings = collectResearchEvidenceFindings(lineageData);
  const contaminatedIterations = collectResearchEvidenceContamination(lineageData);
  const malformed = collectResearchEvidenceMalformed(lineageData);
  const block = {
    ...(citations.length > 0 ? { citations } : {}),
    ...(findings.length > 0 ? { findings } : {}),
    ...(contaminatedIterations.length > 0 ? { contaminatedIterations } : {}),
    ...(malformed.length > 0 ? { malformed } : {}),
  };
  return Object.keys(block).length > 0 ? block : null;
}

/**
 * Merge research findings registries from all lineages.
 * Deduplicates by findingId; cross-model attribution via lineage labels.
 * Returns the merged registry object.
 */
function mergeResearchRegistries(lineageData, options = {}) {
  const mergeOptions = resolveMergeOptions(options);
  const findingById = mergeOptions.enableNearDuplicateDedup ? createFindingBucketIndex() : new Map();
  const schemaWarnings = [];
  // lineage -> finding id -> untrust reason (null when trusted)
  const untrustByLineage = new Map();

  for (const lineage of lineageData) {
    const { label, registry: rawRegistry } = lineage;
    const { registry, warnings } = normalizeRegistrySchema(rawRegistry, {
      canonicalKey: 'keyFindings',
      aliases: { findings: 'keyFindings' },
      lineage: label,
    });
    for (const w of warnings) {
      schemaWarnings.push(w);
      process.stderr.write(JSON.stringify(w) + '\n');
    }
    if (!registry || !Array.isArray(registry.keyFindings)) continue;
    for (const finding of registry.keyFindings) {
      const id = finding.id || finding.title;
      if (!id) continue;
      recordUntrustReason(untrustByLineage, label, id, findingUntrustReason(lineage, finding.addedAtIteration));
      if (mergeOptions.enableNearDuplicateDedup) {
        addResearchFinding(getFindingBucket(findingById, id, finding, true).records, finding, label, mergeOptions);
      } else {
        if (!findingById.has(id)) findingById.set(id, []);
        addResearchFinding(findingById.get(id), finding, label, mergeOptions);
      }
    }
  }

  const mergedFindings = mergeOptions.enableNearDuplicateDedup
    ? flattenFindingBucketIndex(findingById, 'id', ['id', 'title'])
    : flattenFindingBuckets(findingById, 'id', ['id', 'title']);
  labelUntrustedFindings(mergedFindings, lineageData, untrustByLineage, 'id');
  const { findingClusters, clusterCandidates } = annotateFindingClusters(mergedFindings, lineageData, untrustByLineage, 'id');
  const evidenceIntegrity = collectResearchEvidenceIntegrity(lineageData);
  const untrustedLineages = listUntrustedLineages(lineageData);
  const readCoverage = listReadCoverage(lineageData);
  const openQuestionsById = new Map();
  const resolvedQuestionsById = new Map();
  const ruledOutById = new Map();
  const unvouchedAnswersById = new Map();

  for (const lineage of lineageData) {
    const { label, registry } = lineage;
    if (!registry) continue;
    // An answered question is a coverage claim, so only a lineage that vouches for coverage
    // may make it. An untrusted lineage's answer leaves the question open.
    const vouches = lineageVouchesForCoverage(lineage);
    for (const q of (Array.isArray(registry.openQuestions) ? registry.openQuestions : [])) {
      const id = q.id || q.question || q.text;
      if (!id) continue;
      if (!openQuestionsById.has(id)) openQuestionsById.set(id, { ...q, _lineages: [label] });
      else {
        const existing = openQuestionsById.get(id);
        addLineage(existing, label);
      }
    }
    // Resolved questions are produced per-lineage by the research reducer but
    // were previously dropped here, under-reporting answered coverage in the
    // merged registry. Collect them with the same id/_lineages discipline.
    for (const q of (Array.isArray(registry.resolvedQuestions) ? registry.resolvedQuestions : [])) {
      const id = q.id || q.question || q.text;
      if (!id) continue;
      const target = vouches ? resolvedQuestionsById : unvouchedAnswersById;
      if (!target.has(id)) target.set(id, { ...q, _lineages: [label] });
      else {
        const existing = target.get(id);
        addLineage(existing, label);
      }
    }
    for (const d of (Array.isArray(registry.ruledOutDirections) ? registry.ruledOutDirections : [])) {
      const id = d.id || d.direction;
      if (!id) continue;
      if (!ruledOutById.has(id)) ruledOutById.set(id, { ...d, _lineages: [label] });
    }
  }
  for (const [id, answer] of unvouchedAnswersById) {
    if (resolvedQuestionsById.has(id)) continue;
    if (!openQuestionsById.has(id)) openQuestionsById.set(id, { ...answer, resolved: false });
    else for (const label of answer._lineages) addLineage(openQuestionsById.get(id), label);
  }

  const totalIters = lineageData.reduce((sum, { registry }) => {
    return sum + (registry?.metrics?.iterationsCompleted ?? 0);
  }, 0);

  const avgConvergence =
    lineageData.length > 0
      ? lineageData.reduce((sum, { registry }) => sum + (registry?.metrics?.convergenceScore ?? 0), 0) /
        lineageData.length
      : 0;

  const hasFrontier = shouldMergeFrontier(lineageData, options.frontierPartition);

  return {
    mergedFrom: lineageData.map(({ label }) => label).sort(),
    lineageExecutors: buildLineageExecutors(lineageData),
    openQuestions: sortByContentThenId([...openQuestionsById.values()], ['id', 'question', 'text']),
    resolvedQuestions: sortByContentThenId([...resolvedQuestionsById.values()], ['id', 'question', 'text']),
    keyFindings: mergedFindings,
    findingClusters,
    clusterCandidates,
    ruledOutDirections: sortByContentThenId([...ruledOutById.values()], ['id', 'direction']),
    ...(evidenceIntegrity ? { evidenceIntegrity } : {}),
    metrics: {
      iterationsCompleted: totalIters,
      openQuestions: openQuestionsById.size,
      resolvedQuestions: resolvedQuestionsById.size,
      keyFindings: mergedFindings.length,
      sourceFindings: lineageData.reduce(
        (sum, { registry }) => sum + (Number(registry?.metrics?.sourceFindings) || registry?.keyFindings?.length || 0),
        0,
      ),
      reconstructionGaps: lineageData.reduce(
        (sum, { registry }) => sum + (Number(registry?.metrics?.reconstructionGaps) || 0),
        0,
      ),
      convergenceScore: Math.round(avgConvergence * 1000) / 1000,
      coverageBySources: {},
    },
    ...(untrustedLineages.length > 0 ? { untrustedLineages } : {}),
    ...(readCoverage.length > 0 ? { readCoverage } : {}),
    ...(schemaWarnings.length > 0 ? { schema_mismatch: schemaWarnings } : {}),
    ...(hasFrontier ? { frontier: mergeResearchFrontier(lineageData, options.frontierPartition) } : {}),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. REVIEW MERGE  (strongest-restriction)
// ─────────────────────────────────────────────────────────────────────────────

// A review lineage records what it covered in six surfaces. Merging them lets a guard
// read what the fan-out as a whole covered. Every merge below walks lineages in label
// order and sorts its output, so the merged registry never depends on arrival order.
const TRACEABILITY_STATUS_RANK = { fail: 5, blocked: 4, partial: 3, pass: 2, notApplicable: 1 };
const TRACEABILITY_UNDECIDED = new Set(['pending', 'deferred', 'skipped']);
const COVERAGE_BUCKETS = ['covered', 'ruledOut', 'deferred', 'blocked'];

function sortedUnion(lists) {
  return [...new Set(lists.flatMap((list) => (Array.isArray(list) ? list : [])))].sort(compareText);
}

function lineagesByLabel(lineageData) {
  return lineageData
    .filter((lineage) => lineage && lineage.registry && typeof lineage.registry === 'object')
    .sort((a, b) => compareText(a.label, b.label));
}

// A dimension counts as covered when any lineage covered it.
function mergeDimensionCoverage(lineages) {
  const merged = {};
  for (const { registry } of lineages) {
    const coverage = registry.dimensionCoverage;
    if (!coverage || typeof coverage !== 'object') continue;
    for (const [dimension, covered] of Object.entries(coverage)) {
      merged[dimension] = merged[dimension] === true || covered === true;
    }
  }
  return Object.fromEntries(Object.keys(merged).sort(compareText).map((key) => [key, merged[key]]));
}

function traceabilityRank(status) {
  if (TRACEABILITY_UNDECIDED.has(status)) return 0;
  return TRACEABILITY_STATUS_RANK[status] ?? 0;
}

// The strictest status wins per protocol, and an undecided status never replaces a
// decided one; a tie keeps the first lineage in label order. The summary is then
// recomputed from the merged results by the reducer's own summary function.
function mergeTraceability(lineages) {
  const byProtocol = new Map();
  for (const { registry } of lineages) {
    const results = registry.traceability?.results;
    if (!Array.isArray(results)) continue;
    for (const result of results) {
      if (!result || !result.protocolId) continue;
      const previous = byProtocol.get(result.protocolId);
      if (!previous || traceabilityRank(result.status) > traceabilityRank(previous.status)) {
        byProtocol.set(result.protocolId, result);
      }
    }
  }
  const results = [...byProtocol.keys()].sort(compareText).map((protocolId) => byProtocol.get(protocolId));
  return {
    summary: summarizeTraceabilityResults(results),
    results,
    unfinishedCoreProtocols: sortedUnion(lineages.map(({ registry }) => registry.traceability?.unfinishedCoreProtocols)),
  };
}

function mergeSearchCoverage(lineages) {
  const coverages = lineages
    .map(({ registry }) => registry.searchCoverage)
    .filter((coverage) => coverage && typeof coverage === 'object');
  // A lineage that never recorded a mode says nothing about it, the same way a
  // missing list or flag is skipped above, so only recorded modes are compared.
  const modes = [...new Set(coverages.map((coverage) => coverage.graphCoverageMode).filter(Boolean))];
  return {
    requiredBugClasses: sortedUnion(coverages.map((coverage) => coverage.requiredBugClasses)),
    ...Object.fromEntries(COVERAGE_BUCKETS.map((bucket) => [bucket, sortedUnion(coverages.map((coverage) => coverage[bucket]))])),
    // A mode every recording lineage shares is still true of the merged run; disagreeing modes are not.
    graphCoverageMode: modes.length === 1 ? modes[0] : null,
  };
}

// A bug class two lineages share has each flag ORed and its iterations unioned; the
// lineage list keeps those iteration numbers attributable.
function mergeCandidateCoverage(lineages) {
  const coverages = [];
  const byBugClass = {};
  for (const { label, registry } of lineages) {
    const coverage = registry.candidateCoverage;
    if (!coverage || typeof coverage !== 'object') continue;
    coverages.push(coverage);
    for (const [bugClass, entry] of Object.entries(coverage.byBugClass || {})) {
      const merged = byBugClass[bugClass]
        || { covered: false, ruledOut: false, deferred: false, blocked: false, iterations: [], lineages: [] };
      for (const bucket of COVERAGE_BUCKETS) merged[bucket] = merged[bucket] || entry?.[bucket] === true;
      const iterations = Array.isArray(entry?.iterations) ? entry.iterations : [];
      merged.iterations = [...new Set([...merged.iterations, ...iterations])].sort((a, b) => a - b);
      merged.lineages = sortedUnion([merged.lineages, [label]]);
      byBugClass[bugClass] = merged;
    }
  }
  return {
    ...Object.fromEntries(COVERAGE_BUCKETS.map((bucket) => [bucket, sortedUnion(coverages.map((coverage) => coverage[bucket]))])),
    byBugClass: Object.fromEntries(Object.keys(byBugClass).sort(compareText).map((key) => [key, byBugClass[key]])),
  };
}

// Pivot state belongs to one lineage, and a merged current focus would be invented,
// so each lineage's divergence is kept whole under its own label.
function mergeDivergenceByLineage(lineages) {
  const byLineage = {};
  for (const { label, registry } of lineages) {
    if (registry.divergence && typeof registry.divergence === 'object') byLineage[label] = registry.divergence;
  }
  return byLineage;
}

function mergeRuledOutCandidates(lineages) {
  const byKey = new Map();
  for (const { label, registry } of lineages) {
    if (!Array.isArray(registry.ruledOutCandidates)) continue;
    for (const candidate of registry.ruledOutCandidates) {
      if (!candidate || !candidate.id) continue;
      const key = JSON.stringify([label, candidate.id]);
      if (!byKey.has(key)) byKey.set(key, { ...candidate, lineage: label });
    }
  }
  return [...byKey.values()].sort((a, b) => compareText(a.lineage, b.lineage) || compareText(a.id, b.id));
}

const LINEAGE_LOG_PATTERN = /^fanout-lineage(\.\d+)?\.out$/;
const EVIDENCE_SIDECAR_PATTERN = /^iter-(\d+)\.json$/;
const FILE_REF_PATTERN = /^(.*):(\d+)(?:-(\d+))?$/;

// Comparing two seal references needs the sealed-artifact library's exact-equality
// helper, which is TypeScript and resolves only once the tsx hook is loaded. Deriving
// a seal already loads that hook on this path, and a second require is cached.
function loadSealedReferenceHelpers() {
  require('./runtime-bootstrap.cjs').registerTsx();
  return require('../lib/sealed-reference-artifacts/index.ts');
}

/**
 * List the iterations whose sealed bytes no longer derive the reference their sidecar
 * recorded. A seal binds a pass to a digest of the narrative and delta captured with it,
 * so a lineage whose files changed after capture cannot vouch for what that pass found.
 * The capture script owns the derivation, and reusing it keeps one definition of the
 * store factory, material and derive call on both sides of the check.
 *
 * A lineage with no evidence folder, or with a sidecar missing its seal or loop type,
 * yields nothing: an absent seal is an unsealed capture, not a broken one.
 *
 * @returns {number[]} mismatched iterations, ascending
 */
function readLineageSealMismatches(lineageDir) {
  let names;
  try {
    names = fs.readdirSync(path.join(lineageDir, 'evidence'))
      .filter((entry) => EVIDENCE_SIDECAR_PATTERN.test(entry))
      .sort();
  } catch {
    return [];
  }
  const helpers = names.length > 0 ? loadSealedReferenceHelpers() : null;
  const mismatched = [];
  for (const name of names) {
    const iteration = Number(EVIDENCE_SIDECAR_PATTERN.exec(name)[1]);
    let sidecar;
    try {
      sidecar = JSON.parse(fs.readFileSync(path.join(lineageDir, 'evidence', name), 'utf8'));
    } catch {
      continue;
    }
    if (!sidecar || typeof sidecar !== 'object' || Array.isArray(sidecar)) continue;
    if (!sidecar.seal || typeof sidecar.seal !== 'object' || Array.isArray(sidecar.seal)) continue;
    if (sidecar.loopType !== 'research' && sidecar.loopType !== 'review') continue;
    // A reference that will not derive from the bytes on disk is as unconfirmed as one
    // that derives to something else, so a failed re-derivation is a mismatch too.
    try {
      const derived = deriveEvidenceSeal(sidecar.loopType, lineageDir, iteration);
      if (derived && helpers.sameReference(derived.binding, sidecar.seal.binding)) continue;
    } catch {
      // Fall through: the seal cannot be confirmed.
    }
    mismatched.push(iteration);
  }
  return mismatched;
}

// A citation is recorded relative to the checkout while an executor may name an absolute
// path or reach one through a relative segment, so both sides of every comparison are made
// repo-relative first. A path outside its checkout is dropped because no citation may reach
// one, and a dropped path counts as uncovered rather than as a silent match.
function findCheckoutRoot(startDir) {
  let current = path.resolve(startDir);
  while (true) {
    if (fs.existsSync(path.join(current, '.git'))) return current;
    const parent = path.dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

function normalizeRepoPath(root, value) {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const absolute = path.resolve(root, value.trim());
  const relative = path.relative(root, absolute);
  if (relative === '' || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    return null;
  }
  return relative.split(path.sep).join('/');
}

// A read path from one lineage may come from that lineage's own worktree, whose bytes
// mirror the base checkout at a different prefix, so an absolute path is measured from the
// checkout that holds it instead of from the merging one.
function normalizeReadPath(repoRoot, value) {
  if (typeof value !== 'string' || value.trim() === '') return null;
  if (!path.isAbsolute(value.trim())) return normalizeRepoPath(repoRoot, value);
  const ownRoot = findCheckoutRoot(path.dirname(value.trim()));
  return ownRoot ? normalizeRepoPath(ownRoot, value) : null;
}

// A file citation keeps its line range for the reader, but a read comparison covers the
// whole file, so only the path part of the ref is normalized.
function citationFilePath(ref) {
  const match = FILE_REF_PATTERN.exec(ref);
  return match && match[1] ? match[1] : ref;
}

/**
 * Compute the file citations of each deferred lineage pass that no read in its own
 * window covered.
 *
 * A lineage writes its log only after its subprocess returns, so the capture step defers
 * coverage to this merge. Each pass is the tool calls between the previous gateway commit
 * and its own, the same window the pass-evidence row uses. Only the two JSONL formats
 * `readTimedToolEvents` parses are compared; any other format, and a log that is missing,
 * is reported as unsupported instead of flagging honest citations.
 *
 * @param {string} lineageDir - The lineage's artifact directory.
 * @returns {Object<number, {status:string, logFormat:string|null, unreadCitations?:string[], uncertain?:boolean, reason?:string}>}
 */
function readLineageUnreadCitations(lineageDir) {
  let names;
  try {
    names = fs.readdirSync(path.join(lineageDir, 'evidence'))
      .filter((entry) => EVIDENCE_SIDECAR_PATTERN.test(entry))
      .sort();
  } catch {
    return {};
  }

  const deferred = [];
  for (const name of names) {
    let sidecar;
    try {
      sidecar = JSON.parse(fs.readFileSync(path.join(lineageDir, 'evidence', name), 'utf8'));
    } catch {
      continue;
    }
    if (!sidecar || typeof sidecar !== 'object' || Array.isArray(sidecar)) continue;
    const coverage = sidecar.readCoverage;
    if (!coverage || coverage.status !== 'deferred') continue;
    deferred.push({
      iteration: Number(EVIDENCE_SIDECAR_PATTERN.exec(name)[1]),
      sidecar,
      logFormat: typeof coverage.logFormat === 'string' ? coverage.logFormat : null,
    });
  }
  if (deferred.length === 0) return {};

  let log = null;
  try {
    log = fs.readFileSync(path.join(lineageDir, 'logs', 'fanout-lineage.out'), 'utf8');
  } catch {
    // A missing log cannot prove or disprove a read, so it is reported below.
  }

  const repoRoot = findCheckoutRoot(__dirname) ?? process.cwd();
  const windowsByIteration = new Map();
  let windowStartMs = null;
  for (const commit of readLineageCommits(lineageDir)) {
    const committedMs = Date.parse(commit.committedAt);
    if (!Number.isFinite(committedMs)) continue;
    if (Number.isInteger(commit.iteration)) {
      if (!windowsByIteration.has(commit.iteration)) windowsByIteration.set(commit.iteration, []);
      windowsByIteration.get(commit.iteration).push({ startMs: windowStartMs, endMs: committedMs });
    }
    windowStartMs = committedMs;
  }
  const events = log === null ? null : readTimedToolEvents(log);

  const byIteration = {};
  for (const { iteration, sidecar, logFormat } of deferred) {
    if (logFormat !== 'claude-stream-json' && logFormat !== 'opencode-json') {
      byIteration[iteration] = { status: 'unsupported', logFormat };
      continue;
    }
    if (log === null) {
      byIteration[iteration] = { status: 'unsupported', logFormat, reason: 'log_missing' };
      continue;
    }

    const windows = windowsByIteration.get(iteration) || [];
    const inPass = Array.isArray(events)
      ? events.filter((event) => windows.some(
        (window) => (window.startMs === null || event.atMs > window.startMs) && event.atMs <= window.endMs,
      ))
      : [];
    // A log the parser cannot time, or one with no event in this pass, leaves a miss
    // unproven rather than proven, and a source read naming no path is a shell read the
    // log cannot attribute to a file.
    let uncertain = !Array.isArray(events) || inPass.length === 0;
    const readPaths = new Set();
    for (const event of inPass) {
      if (!isSourceRead(event)) continue;
      const named = readPathsFromToolEvent(event);
      if (named.length === 0) {
        uncertain = true;
        continue;
      }
      for (const value of named) {
        const normalized = normalizeReadPath(repoRoot, value);
        if (normalized) readPaths.add(normalized);
      }
    }

    const unreadCitations = [];
    for (const citation of Array.isArray(sidecar.citations) ? sidecar.citations : []) {
      const ref = citation && typeof citation.ref === 'string' ? citation.ref.trim() : '';
      // A web citation is checked against its snapshot, not against reads.
      if (!ref || /^https?:\/\//.test(ref)) continue;
      const cited = normalizeRepoPath(repoRoot, citationFilePath(ref));
      if (!cited || !readPaths.has(cited)) unreadCitations.push(ref);
    }
    byIteration[iteration] = { status: 'supported', logFormat, unreadCitations, uncertain };
  }
  return byIteration;
}

// The adversarial self-check that runs after the last capture is the only writer of a
// claim's second opinion, so the merge is the first reader that can see another executor
// confirmed a finding this lineage reported. A resumed run appends later passes to the same
// log, and the reducer reads only the last row per claim, so a confirmation a later pass
// refuted no longer stands. A row missing either field proves no second opinion and leaves
// the sidecar's tier standing.
function confirmedCrossExecutorFindings(lineage) {
  const lastAdjudicationByFinding = new Map();
  for (const record of Array.isArray(lineage?.stateRecords) ? lineage.stateRecords : []) {
    if (!record || typeof record !== 'object') continue;
    if (record.type !== 'event' || record.event !== 'claim_adjudication') continue;
    const findingId = typeof record.findingId === 'string' ? record.findingId.trim() : '';
    if (findingId) lastAdjudicationByFinding.set(findingId, record);
  }
  const confirmed = new Set();
  for (const [findingId, record] of lastAdjudicationByFinding) {
    if (record.verifierRelation === 'cross-executor' && record.checkStatus === 'confirmed') {
      confirmed.add(findingId);
    }
  }
  return confirmed;
}

// A review lineage's sidecar is written per accepted pass, so the merged list can carry
// every tier without re-reading each lineage. A lineage with no sidecars contributes
// nothing, which keeps a merge over lineages that never ran the capture step unchanged.
function readReviewEvidenceFindings(lineage) {
  const lineageDir = typeof lineage?.lineageDir === 'string' ? lineage.lineageDir : '';
  if (!lineageDir) return [];
  let names;
  try {
    names = fs.readdirSync(path.join(lineageDir, 'evidence'))
      .filter((entry) => EVIDENCE_SIDECAR_PATTERN.test(entry))
      .sort();
  } catch {
    return [];
  }
  const confirmed = confirmedCrossExecutorFindings(lineage);
  const findings = [];
  for (const name of names) {
    const iteration = Number(EVIDENCE_SIDECAR_PATTERN.exec(name)[1]);
    let sidecar;
    try {
      sidecar = JSON.parse(fs.readFileSync(path.join(lineageDir, 'evidence', name), 'utf8'));
    } catch {
      continue;
    }
    if (!sidecar || typeof sidecar !== 'object' || Array.isArray(sidecar)) continue;
    for (const entry of Array.isArray(sidecar.findings) ? sidecar.findings : []) {
      const row = evidenceFindingRow(entry, lineage, iteration, false);
      if (!row) continue;
      // Capture runs before the self-check, so only this read can lift a tier, and only
      // the lineage that reported the finding may lift it. A pass that lost trust keeps
      // its row unrated, because the confirmation cannot vouch for unverifiable evidence.
      if (!row._untrusted && confirmed.has(row.findingId)) row.trustTier = 'strong';
      findings.push(row);
    }
  }
  return findings;
}

/**
 * Read what the runner decided about a lineage and which of its passes its own log flags.
 *
 * The runner's verdict comes from the orchestration summary. A lineage with no entry there
 * (a hand-built tree, a merge with no runner, a lineage the runner never dispatched) reads
 * as `unreported`: it is not a rejection, but it does not vouch either. Pass flags use the same
 * log collection and untimed-log guard as the progress row, and only a pass flagged
 * `unexamined: true` counts: a pass that cannot be judged is unknown, not fabricated.
 *
 * @returns {{runnerStatus:string, failureClass:string|null, unexaminedPasses:Object<number,string[]>, sealMismatchIterations:number[], unreadCitationsByIteration:Object}}
 */
function readLineageTrust(orchestrationSummary, label, lineageDir) {
  const outcomes = Array.isArray(orchestrationSummary?.lineages) ? orchestrationSummary.lineages : [];
  const outcome = outcomes.find((entry) => entry && entry.label === label);
  const logs = [];
  try {
    const logsDir = path.join(lineageDir, 'logs');
    for (const name of fs.readdirSync(logsDir).filter((entry) => LINEAGE_LOG_PATTERN.test(entry)).sort()) {
      logs.push(fs.readFileSync(path.join(logsDir, name), 'utf8'));
    }
  } catch {
    // No log on disk leaves only the gateway commits to judge, which still catch a future stamp.
  }
  const commits = readLineageCommits(lineageDir);
  // An untimed attempt would read as zero calls inside a joined log and flag honest passes.
  const untimed = logs.some((text) => text.trim() !== ''
    && passEvidence(text, commits).every((pass) => pass.toolCalls === null));
  const unexaminedPasses = {};
  for (const pass of passEvidence(untimed ? '' : logs.join('\n'), commits)) {
    if (pass.unexamined === true) unexaminedPasses[pass.iteration] = pass.reasons;
  }
  return {
    runnerStatus: outcome && typeof outcome.status === 'string' ? outcome.status : 'unreported',
    failureClass: outcome && typeof outcome.failure_class === 'string' ? outcome.failure_class : null,
    unexaminedPasses,
    sealMismatchIterations: readLineageSealMismatches(lineageDir),
    unreadCitationsByIteration: readLineageUnreadCitations(lineageDir),
  };
}

function lineageUnexaminedIterations(lineage) {
  return Object.keys(lineage?.trust?.unexaminedPasses || {}).map(Number).sort((a, b) => a - b);
}

// A lineage vouches for coverage only when the runner reported and accepted it and no pass of
// it is flagged. Coverage is recorded per lineage, not per pass, so one flagged pass withholds all of it.
function lineageVouchesForCoverage(lineage) {
  const status = lineage?.trust?.runnerStatus;
  return status !== 'failed' && status !== 'unreported' && lineageUnexaminedIterations(lineage).length === 0;
}

// Why one lineage's report of a finding is untrusted, or null when it is trusted. The
// iteration is the pass that first reported the finding, which each loop names differently.
function findingUntrustReason(lineage, iteration) {
  const trust = lineage?.trust;
  if (!trust) return null;
  if (trust.runnerStatus === 'failed') return `runner_failed:${trust.failureClass ?? 'unknown'}`;
  if (trust.runnerStatus === 'unreported') return 'runner_unreported';
  const reasons = trust.unexaminedPasses?.[iteration];
  if (reasons) return `unexamined_pass:${iteration}:${reasons.join(',')}`;
  const sealMismatches = Array.isArray(trust.sealMismatchIterations) ? trust.sealMismatchIterations : [];
  return sealMismatches.includes(Number(iteration)) ? `evidence_seal_mismatch:${iteration}` : null;
}

function recordUntrustReason(untrustByLineage, label, id, reason) {
  if (!untrustByLineage.has(label)) untrustByLineage.set(label, new Map());
  untrustByLineage.get(label).set(id, reason);
}

// Why one lineage's own report of a merged finding is untrusted, or null when it is trusted.
// Dedup keeps one source's id, so the entry for that id is read first and a lineage with no
// entry is judged at the lineage level, the same lookup the untrusted label uses.
function lineageReportUntrustReason(record, label, idKey, untrustByLineage, lineageByLabel) {
  const id = record._conflictOf || record[idKey] || record.title;
  const perId = untrustByLineage.get(label);
  if (perId && perId.has(id)) return perId.get(id);
  return findingUntrustReason(lineageByLabel.get(label), undefined);
}

// A merged finding is untrusted only when every lineage that reported it is: one accepted
// lineage on an unflagged pass is enough to vouch for it. Untrusted findings stay in the
// list and in every count. The reasons are read back after the merge because dedup keeps
// one source's fields and would carry or drop a label by chance.
function labelUntrustedFindings(mergedFindings, lineageData, untrustByLineage, idKey) {
  const lineageByLabel = new Map(lineageData.map((lineage) => [lineage.label, lineage]));
  for (const record of mergedFindings) {
    const reasons = (record._lineages || []).map((label) => ({
      lineage: label,
      reason: lineageReportUntrustReason(record, label, idKey, untrustByLineage, lineageByLabel),
    }));
    if (reasons.length > 0 && reasons.every((entry) => entry.reason !== null)) {
      record._untrusted = reasons.sort((a, b) => compareText(a.lineage, b.lineage));
    }
  }
}

// Clusters answer whether two lineages described one gap in their own words; identity answers
// whether they filed one defect. The step annotates and never merges, so the merged list keeps
// one record per finding. A lineage whose own report of a member carries an untrust reason
// still joins the cluster but does not count toward corroboration, and a cluster holding one
// lineage is marked uncorroborated.
//
// One row per finding, not one row per lineage. Dedupe folds the same wording from several
// lineages into one record that keeps one text and one anchor set, so rows split by lineage
// answer the pair rule identically and join only through an anchor the record may not cite: a
// record citing a line range, or a hub file's first line, would split into one cluster per
// lineage, read as uncorroborated, and raise a near-miss candidate against itself.
function annotateFindingClusters(findings, lineageData, untrustByLineage, idKey) {
  const lineageByLabel = new Map(lineageData.map((lineage) => [lineage.label, lineage]));
  const rows = [];
  const findingIndexByRow = [];
  findings.forEach((finding, findingIndex) => {
    const key = finding._conflictOf || finding[idKey] || finding.title;
    const lineages = [...new Set(finding._lineages || [])].sort(compareText);
    if (!key || lineages.length === 0) return;
    rows.push({ key, lineage: lineages[0], lineages, record: finding });
    findingIndexByRow.push(findingIndex);
  });

  const { clusters, candidates } = groupFindingClusters(rows);
  const annotations = new Map();
  const findingClusters = clusters.map((cluster) => {
    // A cluster's lineages come from the records it holds, since one record can carry several.
    const lineages = new Set();
    const trustedLineages = new Set();
    for (const rowIndex of cluster.members) {
      const row = rows[rowIndex];
      const finding = findings[findingIndexByRow[rowIndex]];
      for (const label of row.lineages) {
        lineages.add(label);
        const reason = lineageReportUntrustReason(
          finding, label, idKey, untrustByLineage, lineageByLabel,
        );
        if (reason === null) trustedLineages.add(label);
      }
    }
    const annotation = {
      clusterId: cluster.clusterKey,
      corroboration: trustedLineages.size,
      uncorroborated: lineages.size === 1,
    };
    for (const rowIndex of cluster.members) {
      const findingIndex = findingIndexByRow[rowIndex];
      if (!annotations.has(findingIndex)) annotations.set(findingIndex, annotation);
    }
    return {
      clusterKey: cluster.clusterKey,
      lineageCount: lineages.size,
      lineages: [...lineages].sort(compareText),
      findingKeys: cluster.findingKeys,
    };
  });
  findingClusters.sort((a, b) => b.lineageCount - a.lineageCount || compareText(a.clusterKey, b.clusterKey));

  for (const [findingIndex, annotation] of annotations) {
    const finding = findings[findingIndex];
    finding._cluster_id = annotation.clusterId;
    finding._corroboration = annotation.corroboration;
    if (annotation.uncorroborated) finding._uncorroborated = true;
  }

  return { findingClusters, clusterCandidates: candidates };
}

function listUntrustedLineages(lineageData) {
  return lineagesByLabel(lineageData)
    .filter((lineage) => !lineageVouchesForCoverage(lineage))
    .map((lineage) => ({
      lineage: lineage.label,
      runnerStatus: lineage.trust.runnerStatus,
      failureClass: lineage.trust.failureClass,
      unexaminedPasses: lineageUnexaminedIterations(lineage),
    }));
}

// Every deferred pass the merge could judge, one row per lineage and iteration, so a
// reader sees which citations the run never read without walking each sidecar. Ordered
// by label then iteration so a merged registry never depends on arrival order.
function listReadCoverage(lineageData) {
  const entries = [];
  for (const lineage of lineagesByLabel(lineageData)) {
    const byIteration = lineage?.trust?.unreadCitationsByIteration;
    if (!byIteration || typeof byIteration !== 'object') continue;
    for (const [iteration, entry] of Object.entries(byIteration)) {
      entries.push({ lineage: lineage.label, iteration: Number(iteration), ...entry });
    }
  }
  return entries.sort((a, b) => compareText(a.lineage, b.lineage) || a.iteration - b.iteration);
}

function mergeReviewCoverageSurfaces(lineageData) {
  const lineages = lineagesByLabel(lineageData);
  const vouching = lineages.filter(lineageVouchesForCoverage);
  return {
    dimensionCoverage: mergeDimensionCoverage(vouching),
    traceability: mergeTraceability(lineages),
    searchCoverage: mergeSearchCoverage(vouching),
    candidateCoverage: mergeCandidateCoverage(vouching),
    divergenceByLineage: mergeDivergenceByLineage(lineages),
    ruledOutCandidates: mergeRuledOutCandidates(lineages),
  };
}

// Strongest-restriction keeps one severity per finding, so the losing calls would leave no
// trace. One id that lineages rated differently is listed against that id; a difference
// between the member ids of one identity is listed once against the identity rather than
// once per member.
function buildSeverityDisagreements(findings, identities) {
  const recordById = new Map();
  for (const finding of findings) {
    const id = finding.findingId || finding.title;
    if (id) recordById.set(id, finding);
  }

  const disagreements = [];
  for (const [id, finding] of recordById) {
    const calls = severityByLineage(finding);
    if (new Set(Object.values(calls)).size < 2) continue;
    disagreements.push({ id, kept: finding.severity, calls: sortedSeverityCalls(calls) });
  }

  for (const identity of identities) {
    const members = identity.findingIds.map((id) => recordById.get(id)).filter(Boolean);
    if (members.length < 2) continue;
    if (new Set(members.map((member) => member.severity)).size < 2) continue;
    const calls = {};
    for (const member of members) {
      for (const [label, severity] of Object.entries(severityByLineage(member))) {
        addSeverityCall(calls, label, severity);
      }
    }
    disagreements.push({ identityKey: identity.identityKey, kept: identity.severity, calls: sortedSeverityCalls(calls) });
  }

  return disagreements.sort((left, right) => compareText(left.id ?? left.identityKey, right.id ?? right.identityKey));
}

/**
 * Merge review findings registries with strongest-restriction severity rollup.
 * Any lineage with an active P0 finding causes the merged result to be FAIL.
 * Deduplication is by findingId; cross-lineage P0 wins if any lineage reports it.
 */
function mergeReviewRegistries(lineageData, options = {}) {
  const mergeOptions = resolveMergeOptions(options);
  const findingById = mergeOptions.enableNearDuplicateDedup ? createFindingBucketIndex() : new Map();
  const schemaWarnings = [];
  const unrankedSeverities = [];
  // A finding still active in at least one lineage must not also surface as resolved —
  // some other lineage having closed it doesn't mean the finding is closed overall.
  const activeFindingIds = new Set();
  // lineage -> finding id -> untrust reason (null when trusted), read back after the merge
  // because dedup keeps one source's fields and would carry or drop a label by chance.
  const untrustByLineage = new Map();

  for (const lineage of lineageData) {
    const { label, registry: rawRegistry } = lineage;
    const { registry, warnings } = normalizeRegistrySchema(rawRegistry, {
      canonicalKey: 'openFindings',
      aliases: { findings: 'openFindings' },
      lineage: label,
    });
    for (const w of warnings) {
      schemaWarnings.push(w);
      process.stderr.write(JSON.stringify(w) + '\n');
    }
    if (!registry || !Array.isArray(registry.openFindings)) continue;
    collectUnrankedSeverities(registry.openFindings, label, unrankedSeverities);
    for (const finding of registry.openFindings) {
      // Lineage registries emit the active-state under `disposition`; older reduced
      // shapes used `status`. Accept either so a live finding is never silently dropped
      // (a status-only filter merged an empty PASS over active P0s).
      if ((finding.disposition ?? finding.status) !== 'active') continue;
      const id = finding.findingId || finding.title;
      if (!id) continue;
      activeFindingIds.add(id);
      recordUntrustReason(untrustByLineage, label, id, findingUntrustReason(lineage, finding.firstSeen));
      if (mergeOptions.enableNearDuplicateDedup) {
        addReviewFinding(getFindingBucket(findingById, id, finding, true).records, finding, label, mergeOptions);
      } else {
        if (!findingById.has(id)) findingById.set(id, []);
        addReviewFinding(findingById.get(id), finding, label, mergeOptions);
      }
    }
  }

  // Resolved findings are tracked separately per lineage and were previously
  // dropped here, zeroing the merged resolved coverage. Collect them by id with
  // _lineages attribution, without touching open-finding/verdict semantics.
  const resolvedFindingById = mergeOptions.enableNearDuplicateDedup ? createFindingBucketIndex() : new Map();
  for (const { label, registry } of lineageData) {
    if (!registry || !Array.isArray(registry.resolvedFindings)) continue;
    collectUnrankedSeverities(registry.resolvedFindings, label, unrankedSeverities);
    for (const finding of registry.resolvedFindings) {
      const id = finding.findingId || finding.title;
      if (!id) continue;
      // Still active elsewhere — keep it out of the resolved list so it can't appear
      // in both merged lists at once.
      if (activeFindingIds.has(id)) continue;
      if (mergeOptions.enableNearDuplicateDedup) {
        addReviewFinding(getFindingBucket(resolvedFindingById, id, finding, true).records, finding, label, mergeOptions);
      } else if (resolvedFindingById.has(id)) {
        addLineage(resolvedFindingById.get(id), label);
      } else {
        resolvedFindingById.set(id, { ...finding, _lineages: [label] });
      }
    }
  }
  const mergedResolvedFindings = mergeOptions.enableNearDuplicateDedup
    ? flattenFindingBucketIndex(resolvedFindingById, 'findingId', ['findingId', 'title'])
    : sortByContentThenId([...resolvedFindingById.values()], ['findingId', 'title']);

  const mergedFindings = mergeOptions.enableNearDuplicateDedup
    ? flattenFindingBucketIndex(findingById, 'findingId', ['findingId', 'title'])
    : flattenFindingBuckets(findingById, 'findingId', ['findingId', 'title']);
  // Untrusted findings keep their severity, so a rejected lineage's P1 still moves the verdict.
  labelUntrustedFindings(mergedFindings, lineageData, untrustByLineage, 'findingId');
  const { findingClusters, clusterCandidates } = annotateFindingClusters(mergedFindings, lineageData, untrustByLineage, 'findingId');
  const evidenceFindings = sortEvidenceFindings(
    lineageData.flatMap((lineage) => readReviewEvidenceFindings(lineage)),
  );
  const untrustedLineages = listUntrustedLineages(lineageData);
  const readCoverage = listReadCoverage(lineageData);
  const activeP0 = mergedFindings.filter((f) => f.severity === 'P0' && (f.disposition ?? f.status) === 'active').length;
  const activeP1 = mergedFindings.filter((f) => f.severity === 'P1' && (f.disposition ?? f.status) === 'active').length;
  const activeP2 = mergedFindings.filter((f) => f.severity === 'P2' && (f.disposition ?? f.status) === 'active').length;
  // Lineages mint their own ids, so one defect filed by several lineages is several
  // rows. The verdict keeps reading the raw rows; the distinct counts are what a
  // round-over-round progress check compares, so a repeat is not read as no progress.
  const distinct = countDistinctFindings(mergedFindings.filter((f) => (f.disposition ?? f.status) === 'active'));
  const severityDisagreements = buildSeverityDisagreements(mergedFindings, distinct.identities);

  const failedRequiredGateIds = [...new Set(lineageData.flatMap((lineage) => lineageFailedRequiredGateIds(lineage)))].sort();

  // Both loops number their frontier nodes per lineage and split them the same way, so the
  // review fan-in reuses the same merge and partition guard rather than re-deriving them.
  const hasFrontier = shouldMergeFrontier(lineageData, options.frontierPartition);

  // Search debt is one obligation per bug class the search path still owes, so a class
  // two lineages both owe is one debt rather than two; the first lineage's record of it
  // is kept and the union is ordered by that key so arrival order cannot move it.
  const searchDebtByKey = new Map();
  for (const { registry } of lineageData) {
    if (!registry || !Array.isArray(registry.searchDebt)) continue;
    for (const obligation of registry.searchDebt) {
      if (!obligation || typeof obligation !== 'object') continue;
      const key = obligation.bugClass || obligation.id;
      if (!key) continue;
      if (!searchDebtByKey.has(key)) searchDebtByKey.set(key, obligation);
    }
  }
  const mergedSearchDebt = [...searchDebtByKey.keys()].sort().map((key) => searchDebtByKey.get(key));

  // Strongest-restriction verdict
  const { verdict: mergedVerdict } = deriveReviewVerdict({
    activeP0,
    activeP1,
    activeP2,
    openSearchDebt: mergedSearchDebt.length,
    failedRequiredGateIds,
  });

  // Same channel the registry-shape mismatches already use, so an unranked severity reaches
  // both the run's stderr and the merged registry a release decision reads.
  for (const entry of unrankedSeverities) {
    const warning = {
      type: 'schema_mismatch',
      severity: 'warn',
      lineage: entry.lineage,
      findingId: entry.findingId,
      unknownSeverity: entry.severity,
      message: `Finding "${entry.findingId}" from lineage "${entry.lineage}" carries severity "${entry.severity}", which is outside the review severity scale (P0|P1|P2). It is unranked, sorts below every P2, and cannot raise the merged verdict; collapse it to P2 where the finding is rated.`,
    };
    schemaWarnings.push(warning);
    process.stderr.write(JSON.stringify(warning) + '\n');
  }

  return {
    mergedFrom: lineageData.map(({ label }) => label).sort(),
    lineageExecutors: buildLineageExecutors(lineageData),
    mergedVerdict,
    failedRequiredGateIds,
    openFindings: mergedFindings,
    findingClusters,
    clusterCandidates,
    resolvedFindings: mergedResolvedFindings,
    findingsBySeverity: { P0: activeP0, P1: activeP1, P2: activeP2 },
    openFindingsCount: mergedFindings.length,
    resolvedFindingsCount: mergedResolvedFindings.length,
    activeP0,
    activeP1,
    activeP2,
    distinctActiveP0: distinct.P0,
    distinctActiveP1: distinct.P1,
    distinctActiveP2: distinct.P2,
    findingIdentities: distinct.identities.map(({ identityKey, file, severity, findingIds }) => ({ identityKey, file, severity, findingIds })),
    severityDisagreements,
    searchDebt: mergedSearchDebt,
    ...mergeReviewCoverageSurfaces(lineageData),
    ...(evidenceFindings.length > 0 ? { evidenceIntegrity: { findings: evidenceFindings } } : {}),
    ...(untrustedLineages.length > 0 ? { untrustedLineages } : {}),
    ...(readCoverage.length > 0 ? { readCoverage } : {}),
    ...(schemaWarnings.length > 0 ? { schema_mismatch: schemaWarnings } : {}),
    ...(hasFrontier ? { frontier: mergeResearchFrontier(lineageData, options.frontierPartition) } : {}),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. ATTRIBUTION
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Build fanout-attribution.md summarizing per-lineage convergence, iters, salvage, model.
 *
 * `options.refusedLineages` labels the lineages whose registries the merge refused;
 * their verdict cell reads REFUSED, so the table cannot present a lineage as merged
 * when the payload reports it refused.
 *
 * `options.mergedRegistry` lets a merge print what the registry already records: the
 * cross-lineage clusters with their lineage counts and the near-miss candidates the rule
 * left unjoined, plus, for a review merge, the severity splits, so the losing call reads
 * beside the one the merge kept.
 */
function buildAttributionMd(lineageData, loopType, options = {}) {
  const refusedLineages = new Set(options.refusedLineages ?? []);
  const lines = [
    `# Fan-Out Attribution`,
    ``,
    `Loop type: **${loopType}**  |  Lineage count: **${lineageData.length}**`,
    ``,
    `| Label | Kind | Model | Iterations | Convergence | Salvaged | Verdict |`,
    `|-------|------|-------|-----------|-------------|----------|---------|`,
  ];

  for (const { label, registry, stateRecords, kind, model } of lineageData) {
    const iters = stateRecords.filter((r) => r.type === 'iteration').length;
    const salvage = stateRecords.filter((r) => r.type === 'event' && r.event === 'salvaged_from_stdout').length;
    const convergenceScore = registry?.metrics?.convergenceScore ?? registry?.convergenceScore ?? 'n/a';
    const severityCounts = loopType === 'review' ? activeReviewSeverityCounts(registry) : null;
    const verdict =
      loopType === 'review'
        ? deriveReviewVerdict({
          activeP0: severityCounts.P0,
          activeP1: severityCounts.P1,
          activeP2: severityCounts.P2,
          openSearchDebt: openSearchDebtCount(registry),
          failedRequiredGateIds: lineageFailedRequiredGateIds({ registry, stateRecords }),
        }).verdict
        : 'n/a';
    lines.push(`| ${label} | ${kind ?? 'unknown'} | ${model ?? 'unknown'} | ${iters} | ${convergenceScore} | ${salvage} | ${refusedLineages.has(label) ? 'REFUSED' : verdict} |`);
  }

  if (options.mergedRegistry) {
    const clusters = Array.isArray(options.mergedRegistry.findingClusters)
      ? options.mergedRegistry.findingClusters
      : [];
    const mergedFindings = loopType === 'review'
      ? (Array.isArray(options.mergedRegistry.openFindings) ? options.mergedRegistry.openFindings : [])
      : (Array.isArray(options.mergedRegistry.keyFindings) ? options.mergedRegistry.keyFindings : []);
    const uncorroborated = mergedFindings.filter((finding) => finding?._uncorroborated === true).length;
    const corroborated = mergedFindings.length - uncorroborated;
    lines.push(
      '',
      '## Corroboration',
      '',
      'Counts below are lineages, not executor identities: a finding raised by one lineage',
      'counts once however many executors ran inside it.',
      '',
      `- Clusters: ${clusters.length}`,
      `- Findings: ${mergedFindings.length} (corroborated: ${corroborated})`,
      `- Uncorroborated: ${uncorroborated} (not corroborated by this rule)`,
    );
    const topClusters = [...clusters]
      .sort((a, b) => (
        (b?.lineageCount ?? 0) - (a?.lineageCount ?? 0)
        || compareText(a?.clusterKey ?? '', b?.clusterKey ?? '')
      ))
      .slice(0, 5);
    if (topClusters.length > 0) {
      lines.push('', 'Top clusters by lineage count:', '');
      for (const cluster of topClusters) {
        const lineages = Array.isArray(cluster.lineages) ? cluster.lineages.join(', ') : '';
        lines.push(`- ${cluster.clusterKey}: ${cluster.lineageCount} lineages (${lineages})`);
      }
    }
    // The rule joins only on both signals, so the pairs that met one land in the registry as
    // candidates. Printing them beside the clusters keeps the near misses a reader must judge
    // in the report, not only in the JSON.
    const candidates = Array.isArray(options.mergedRegistry.clusterCandidates)
      ? options.mergedRegistry.clusterCandidates
      : [];
    lines.push('', 'Near-miss candidates (one signal, not both):', '');
    if (candidates.length === 0) {
      lines.push('- none recorded');
    } else {
      for (const candidate of candidates) {
        const keys = Array.isArray(candidate?.findingKeys) ? candidate.findingKeys.join(' / ') : '';
        const lineages = Array.isArray(candidate?.lineages) ? candidate.lineages.join(', ') : '';
        const overlap = typeof candidate?.overlap === 'number' ? candidate.overlap.toFixed(2) : 'n/a';
        lines.push(`- ${keys}: overlap ${overlap} (${lineages})`);
      }
    }
  }

  if (loopType === 'review' && options.mergedRegistry) {
    const disagreements = Array.isArray(options.mergedRegistry.severityDisagreements)
      ? options.mergedRegistry.severityDisagreements
      : [];
    lines.push('', '## Severity disagreements', '');
    if (disagreements.length === 0) {
      lines.push('- none recorded');
    } else {
      for (const entry of disagreements) {
        const key = entry.id ?? entry.identityKey;
        const calls = Object.entries(entry.calls ?? {})
          .map(([label, severity]) => `${label}=${severity}`)
          .join(', ');
        lines.push(`- ${key}: kept ${entry.kept}; calls: ${calls}`);
      }
    }
  }

  lines.push('');
  return lines.join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. MAIN
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Reconstruct a minimal review findings registry from a lineage state log.
 *
 * Leaf-only review lineages may carry active findings only in their state log
 * iteration records (`findingDetails`), with no registry file on disk. This maps
 * those findingDetails into the openFindings shape mergeReviewRegistries consumes,
 * so registry-absent lineages are not silently dropped from merge/synthesis.
 *
 * @param {Array<Object>} stateRecords - Parsed JSONL state records.
 * @param {string} label - Lineage label, for attribution.
 * @returns {{openFindings:Array,Object}|null} Reconstructed registry, or null when no findings exist.
 */
function reconstructReviewRegistryFromState(stateRecords, label) {
  if (!Array.isArray(stateRecords)) return null;
  stateRecords = latestIterationRecords(stateRecords);
  const openFindings = [];
  const resolvedFindings = [];
  for (const record of stateRecords) {
    if (!record || record.type !== 'iteration' || !Array.isArray(record.findingDetails)) continue;
    for (const detail of record.findingDetails) {
      if (!detail || typeof detail !== 'object') continue;
      const id = detail.id || detail.findingId || detail.title;
      if (!id) continue;
      const isActive = (detail.disposition || detail.status || 'active') === 'active';
      const mapped = {
        findingId: id,
        title: detail.title || id,
        // A finding that lost its severity field must not fall into P2: P2 alone never
        // lifts mergedVerdict past PASS, so an unlabeled active P0/P1 would silently
        // pass review. P1 is the minimum default that keeps the verdict at CONDITIONAL
        // until the real severity is known.
        severity: detail.severity || 'P1',
        status: isActive ? 'active' : 'resolved',
        ...(detail.dimension ? { dimension: detail.dimension } : {}),
        ...(detail.file ? { file: detail.file } : {}),
        ...(detail.recommendation ? { recommendation: detail.recommendation } : {}),
        _lineages: [label],
        _reconstructed_from_state: true,
      };
      if (isActive) openFindings.push(mapped);
      else resolvedFindings.push(mapped);
    }
  }
  // A lineage that stopped before reducing has no registry to stamp, and its
  // terminal-gates row is the only trace that a required gate failed.
  const latestTerminalGates = stateRecords
    .filter((record) => record?.type === 'event' && record?.event === 'terminal_gates')
    .at(-1);
  const failedGateIds = Array.isArray(latestTerminalGates?.failedRequiredGateIds)
    ? latestTerminalGates.failedRequiredGateIds.map((id) => String(id))
    : [];
  const terminalGates = latestTerminalGates
    ? { run: latestTerminalGates.run, stopReason: latestTerminalGates.stopReason, failedRequiredGateIds: failedGateIds }
    : null;
  if (openFindings.length === 0 && resolvedFindings.length === 0 && !terminalGates) return null;
  const bySeverity = {
    P0: openFindings.filter((f) => f.severity === 'P0').length,
    P1: openFindings.filter((f) => f.severity === 'P1').length,
    P2: openFindings.filter((f) => f.severity === 'P2').length,
  };
  return {
    openFindings,
    resolvedFindings,
    findingsBySeverity: bySeverity,
    ...(terminalGates ? { terminalGates } : {}),
    _reconstructed: true,
  };
}

function firstNonEmptyString(values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const objectText = firstNonEmptyString([value.title, value.summary, value.text, value.finding, value.description]);
      if (objectText) return objectText;
    }
  }
  return '';
}

function normalizeResearchFindingCandidate(candidate, record, index) {
  const run = Number.isFinite(Number(record.run ?? record.iteration)) ? Math.floor(Number(record.run ?? record.iteration)) : 0;
  if (typeof candidate === 'string') {
    const text = candidate.trim();
    if (!text) return null;
    return {
      id: `state-finding-${run}-${index + 1}-${crypto.createHash('sha256').update(text).digest('hex').slice(0, 12)}`,
      title: text,
      text,
      addedAtIteration: run,
      _reconstructed_from_state: true,
    };
  }
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return null;
  const text = firstNonEmptyString([candidate.title, candidate.summary, candidate.text, candidate.finding, candidate.description]);
  if (!text) return null;
  return {
    id: candidate.id || candidate.findingId || `state-finding-${run}-${index + 1}-${crypto.createHash('sha256').update(text).digest('hex').slice(0, 12)}`,
    title: candidate.title || text,
    ...(candidate.summary ? { summary: candidate.summary } : {}),
    ...(candidate.text ? { text: candidate.text } : { text }),
    ...(candidate.confidence ? { confidence: candidate.confidence } : {}),
    addedAtIteration: candidate.addedAtIteration ?? run,
    ...(candidate._iteration_source ? { _iteration_source: candidate._iteration_source } : {}),
    _reconstructed_from_state: true,
  };
}

function researchCandidatesFromIteration(record, iterationFindingsByRun = new Map(), deltaFindingsByRun = new Map()) {
  if (!record || record.type !== 'iteration') return { candidates: [], unmatched: 0 };
  const run = Number.isFinite(Number(record.run ?? record.iteration)) ? Math.floor(Number(record.run ?? record.iteration)) : 0;
  const expectedCount = Number(record.findingsCount);
  const structured = [record.keyFindings, record.findings, record.findingDetails]
    .find((value) => Array.isArray(value) && value.length > 0);
  if (Array.isArray(structured)) {
    if (Number.isFinite(expectedCount) && expectedCount > 0 && structured.length !== Math.floor(expectedCount)) {
      throw inputError(`iteration ${run} findingsCount=${Math.floor(expectedCount)} does not match ${structured.length} structured finding(s)`);
    }
    return { candidates: structured, unmatched: 0 };
  }

  const iterationFindings = iterationFindingsByRun.get(run) ?? [];
  const graphFindings = Array.isArray(record.graphEvents)
    ? record.graphEvents
      .filter((event) => event?.type === 'node' && event?.kind === 'FINDING' && firstNonEmptyString([event.label, event.title, event.text]))
      .map((event, index) => ({
        id: event.id || `state-finding-${run}-${index + 1}`,
        title: firstNonEmptyString([event.label, event.title, event.text]),
        text: firstNonEmptyString([event.text, event.label, event.title]),
        addedAtIteration: run,
      }))
    : [];
  if (Number.isFinite(expectedCount) && expectedCount > 0) {
    const normalizedExpectedCount = Math.floor(expectedCount);
    if (iterationFindings.length === normalizedExpectedCount) return { candidates: iterationFindings, unmatched: 0 };
    if (graphFindings.length === normalizedExpectedCount) return { candidates: graphFindings, unmatched: 0 };
    const deltaFindings = deltaFindingsByRun.get(run) ?? [];
    if (deltaFindings.length === normalizedExpectedCount && deltaFindings.every(Boolean)) {
      return { candidates: deltaFindings, unmatched: 0 };
    }
    return { candidates: [], unmatched: normalizedExpectedCount };
  }

  if (iterationFindings.length > 0) return { candidates: iterationFindings, unmatched: 0 };
  if (graphFindings.length > 0) return { candidates: graphFindings, unmatched: 0 };
  return { candidates: [], unmatched: 0 };
}

/**
 * Rebuild a research findings registry from a lineage state log, counting what no evidence matches.
 *
 * Leaf-only research lineages may have substantive iteration records but no
 * registry file on disk. This maps state-log findings into keyFindings so the
 * research merge does not silently drop a registry-absent lineage.
 *
 * @param {Array<Object>} stateRecords - Parsed JSONL state records.
 * @param {string} label - Lineage label, for attribution.
 * @returns {{keyFindings:Array,Object}|null} Rebuilt registry with sourceFindings and reconstructionGaps metrics, or null when it holds neither findings nor counted gaps.
 */
function rebuildResearchRegistryFromState(stateRecords, label, iterationFindingsByRun = new Map(), deltaFindingsByRun = new Map()) {
  if (!Array.isArray(stateRecords)) return null;
  stateRecords = latestIterationRecords(stateRecords);
  const keyFindings = [];
  let reconstructionGaps = 0;
  for (const record of stateRecords) {
    const { candidates, unmatched } = researchCandidatesFromIteration(record, iterationFindingsByRun, deltaFindingsByRun);
    reconstructionGaps += unmatched;
    candidates.forEach((candidate, index) => {
      const mapped = normalizeResearchFindingCandidate(candidate, record, index);
      if (!mapped) return;
      keyFindings.push({ ...mapped, _lineages: [label] });
    });
  }
  if (keyFindings.length === 0 && reconstructionGaps === 0) return null;
  const iterationsCompleted = stateRecords.filter((record) => record?.type === 'iteration').length;
  const latestIteration = stateRecords.filter((record) => record?.type === 'iteration').at(-1);
  const convergenceScore = latestIteration?.convergenceSignals?.compositeStop
    ?? latestIteration?.newInfoRatio
    ?? 0;
  return {
    keyFindings,
    openQuestions: [],
    resolvedQuestions: [],
    ruledOutDirections: [],
    metrics: {
      iterationsCompleted,
      openQuestions: 0,
      resolvedQuestions: 0,
      keyFindings: keyFindings.length,
      sourceFindings: keyFindings.length,
      reconstructionGaps,
      convergenceScore,
      coverageBySources: {},
    },
    _reconstructed: true,
  };
}

/**
 * Reconstruct a minimal research findings registry from a lineage state log.
 *
 * Module consumers, the result-envelope legacy shadow among them, compare against this
 * shape, so it leaves out the gap metrics and returns null when no finding was rebuilt.
 *
 * @param {Array<Object>} stateRecords - Parsed JSONL state records.
 * @param {string} label - Lineage label, for attribution.
 * @returns {{keyFindings:Array,Object}|null} Reconstructed registry, or null when it rebuilt no finding.
 */
function reconstructResearchRegistryFromState(stateRecords, label, iterationFindingsByRun = new Map(), deltaFindingsByRun = new Map()) {
  const rebuilt = rebuildResearchRegistryFromState(stateRecords, label, iterationFindingsByRun, deltaFindingsByRun);
  if (!rebuilt || rebuilt.keyFindings.length === 0) return null;
  const metrics = { ...rebuilt.metrics };
  delete metrics.sourceFindings;
  delete metrics.reconstructionGaps;
  return { ...rebuilt, metrics };
}

function researchRegistryFindingCount(registry) {
  if (!registry) return 0;
  const findings = [registry.keyFindings, registry.findings]
    .find((value) => Array.isArray(value) && value.length > 0);
  return Array.isArray(findings) ? findings.length : 0;
}

function countOnlyResearchFindings(stateRecords) {
  return stateRecords.reduce((sum, record) => {
    if (!record || record.type !== 'iteration') return sum;
    const structured = [record.keyFindings, record.findings, record.findingDetails]
      .find((value) => Array.isArray(value) && value.length > 0);
    if (structured) return sum;
    const numeric = Number(record.findingsCount);
    if (!Number.isFinite(numeric) || numeric <= 0) return sum;
    return sum + Math.floor(numeric);
  }, 0);
}

// The cross-lineage merge keys a research finding by its id or title and drops any
// entry with neither, so only such entries count as present in a registry.
function mergeKeepsResearchFinding(finding) {
  return Boolean(finding) && typeof finding === 'object' && Boolean(finding.id || finding.title);
}

function keptResearchFindingKeys(findings) {
  return new Set(findings.filter(mergeKeepsResearchFinding).flatMap(findingKeys));
}

// Structured findings a state record lists by name, matched against the registry by
// the same keys the closeout uses, so a registry the closeout would reject for a
// missing finding is rebuilt here instead.
function researchStructuredFindingsMissingFromRegistry(stateRecords, registry) {
  const registryFindings = [registry?.keyFindings, registry?.findings]
    .find((value) => Array.isArray(value) && value.length > 0) || [];
  const registryKeys = keptResearchFindingKeys(registryFindings);
  return latestIterationRecords(stateRecords).reduce((sum, record) => {
    if (!record || record.type !== 'iteration') return sum;
    const structured = [record.keyFindings, record.findings]
      .find((value) => Array.isArray(value) && value.length > 0);
    if (!structured) return sum;
    return sum + structured
      .map(findingKeys)
      .filter((keys) => keys.length > 0 && !keys.some((key) => registryKeys.has(key)))
      .length;
  }, 0);
}

// Add the rebuilt findings a kept registry does not already hold, for a registry
// that is larger than the rebuild but still misses findings the state names. The
// rebuild's gap survives, and only the added findings raise the source count, which
// falls back to the registry size the way the cross-lineage merge reads it.
function appendMissingResearchFindings(registry, reconstructed) {
  const kept = [registry.keyFindings, registry.findings]
    .find((value) => Array.isArray(value) && value.length > 0) || [];
  const keptKeys = keptResearchFindingKeys(kept);
  const added = reconstructed.keyFindings.filter((finding) => !findingKeys(finding).some((key) => keptKeys.has(key)));
  const keyFindings = [...kept, ...added];
  const metrics = registry.metrics && typeof registry.metrics === 'object' ? registry.metrics : {};
  return {
    ...registry,
    keyFindings,
    metrics: {
      ...metrics,
      keyFindings: keyFindings.length,
      sourceFindings: (Number(metrics.sourceFindings) || kept.length) + added.length,
      reconstructionGaps: Math.max(
        Number(metrics.reconstructionGaps) || 0,
        Number(reconstructed.metrics?.reconstructionGaps) || 0,
      ),
    },
  };
}

function mergeReconstructedResearchRegistry(registry, reconstructed) {
  if (!registry) return reconstructed;
  return {
    ...registry,
    ...reconstructed,
    openQuestions: Array.isArray(registry.openQuestions) ? registry.openQuestions : reconstructed.openQuestions,
    resolvedQuestions: Array.isArray(registry.resolvedQuestions) ? registry.resolvedQuestions : reconstructed.resolvedQuestions,
    ruledOutDirections: Array.isArray(registry.ruledOutDirections) ? registry.ruledOutDirections : reconstructed.ruledOutDirections,
    metrics: {
      ...(registry.metrics && typeof registry.metrics === 'object' ? registry.metrics : {}),
      ...reconstructed.metrics,
    },
  };
}

async function main() {
  const { writeStateAtomic, writeTextAtomic } = await import('../lib/deep-loop/atomic-state.ts');
  const args = parseArgs();
  assertKnownFlags(args, MERGE_FLAGS, inputError);
  const loopType = ensureString(args, 'loopType');
  if (loopType !== 'research' && loopType !== 'review') {
    throw inputError('loopType must be "research" or "review"');
  }
  const artifactDir = path.resolve(ensureString(args, 'artifactDir'));
  if (!fs.existsSync(artifactDir)) {
    throw inputError(`artifactDir does not exist: ${artifactDir}`);
  }
  const artifactStat = fs.lstatSync(artifactDir);
  if (artifactStat.isSymbolicLink() || !artifactStat.isDirectory()) {
    throw inputError(`artifactDir must be a real directory: ${artifactDir}`);
  }
  const artifactRoot = fs.realpathSync(artifactDir);
  const lineagesDir = path.join(artifactDir, 'lineages');

  if (!fs.existsSync(lineagesDir)) {
    jsonOut({ status: 'ok', message: 'no lineages directory — nothing to merge', merged: 0 });
    return;
  }

  requireRealDirectory(artifactRoot, lineagesDir, 'lineages directory');
  const lineageEntries = fs.readdirSync(lineagesDir, { withFileTypes: true });
  const linkedLineage = lineageEntries.find((entry) => entry.isSymbolicLink());
  if (linkedLineage) {
    throw inputError(`lineage directory entries must not be symbolic links: ${path.join(lineagesDir, linkedLineage.name)}`);
  }
  const labelDirs = lineageEntries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  if (labelDirs.length === 0) {
    jsonOut({ status: 'ok', message: 'no lineage subdirs found', merged: 0 });
    return;
  }

  // Load per-lineage data
  const registryName = loopType === 'review' ? 'deep-review-findings-registry.json' : 'findings-registry.json';
  const compatibilityRegistryName = loopType === 'research' ? 'deep-research-findings-registry.json' : null;
  const stateLogName = loopType === 'review' ? 'deep-review-state.jsonl' : 'deep-research-state.jsonl';
  const summaryPath = path.join(artifactDir, 'orchestration-summary.json');
  const orchestrationSummary = readJsonFile(artifactRoot, summaryPath, 'orchestration summary') ?? {};

  const reconstructionWarnings = [];
  const lineageData = labelDirs.map((label) => {
    const lineageDir = path.join(lineagesDir, label);
    requireRealDirectory(artifactRoot, lineageDir, `lineage ${label} directory`);
    let registry = readJsonFile(artifactRoot, path.join(lineageDir, registryName), `lineage ${label} registry`);
    if (!registry && compatibilityRegistryName) {
      registry = readJsonFile(artifactRoot, path.join(lineageDir, compatibilityRegistryName), `lineage ${label} compatibility registry`);
    }
    // Provenance is checked only against an on-disk research registry: the review
    // path reconstructs missing registries from state for leaf-only lanes, and a
    // reconstructed registry has no projections of its own to fingerprint.
    const provenanceInspection = loopType === 'research' && registry
      ? inspectResearchReducerProvenance(artifactRoot, label, lineageDir)
      : null;
    const reducerProvenance = provenanceInspection?.state ?? null;
    const reducerProvenanceReason = provenanceInspection?.reason ?? null;
    const stateRecords = latestIterationRecords(
      readStateLog(artifactRoot, path.join(lineageDir, stateLogName), `lineage ${label} state log`),
    );
    const iterationFindingsByRun = loadIterationFindings(artifactRoot, lineageDir, label);
    // Leaf-only review/research lineages (orchestrator-managed direct-leaf convention) may carry
    // active findings only in their state log's findingDetails, with no registry file.
    // Without a registry, such a lineage was silently skipped by the registry-only merge,
    // dropping its findings from synthesis. Reconstruct a minimal registry from the
    // state log so leaf-only lineages reach merge without a separate reducer step.
    if (!registry && loopType === 'review') {
      registry = reconstructReviewRegistryFromState(stateRecords, label);
    }
    const registryCount = researchRegistryFindingCount(registry);
    const countOnlyTotal = countOnlyResearchFindings(stateRecords);
    const structuredMissing = loopType === 'research'
      ? researchStructuredFindingsMissingFromRegistry(stateRecords, registry)
      : 0;
    if (loopType === 'research' && (registryCount === 0 || registryCount < countOnlyTotal || structuredMissing > 0)) {
      // Reconstruction can throw when one iteration's findingsCount contradicts its
      // structured findings array. That must degrade only this lineage — left
      // uncaught, the throw unwinds out of this per-lineage loop and aborts the merge
      // for every other lineage along with it, dropping their findings too.
      // A lineage that wrote a few summary findings hides its count-only findings
      // unless a short registry is rebuilt too.
      const deltaFindingsByRun = loadDeltaFindings(artifactRoot, lineageDir, label);
      let reconstructed = null;
      try {
        reconstructed = rebuildResearchRegistryFromState(stateRecords, label, iterationFindingsByRun, deltaFindingsByRun);
      } catch (error) {
        const warning = {
          type: 'lineage_reconstruction_failed',
          severity: 'warn',
          lineage: label,
          message: error instanceof Error ? error.message : String(error),
        };
        reconstructionWarnings.push(warning);
        process.stderr.write(JSON.stringify(warning) + '\n');
      }
      if (reconstructed && (registryCount === 0 || reconstructed.keyFindings.length > registryCount)) {
        registry = mergeReconstructedResearchRegistry(registry, reconstructed);
      } else if (reconstructed && structuredMissing > 0) {
        registry = appendMissingResearchFindings(registry, reconstructed);
      } else if (registryCount > 0) {
        // A kept registry names its gap whether the rebuild came back short or threw,
        // and never lowers a gap it already recorded.
        registry = {
          ...registry,
          metrics: {
            ...(registry.metrics && typeof registry.metrics === 'object' ? registry.metrics : {}),
            reconstructionGaps: Math.max(
              Number(registry.metrics?.reconstructionGaps) || 0,
              countOnlyTotal - registryCount,
            ),
          },
        };
      }
    }
    // Executor provenance is persisted next to the lineage before dispatch; the state
    // log event and orchestration summary are fallbacks for artifacts that predate it.
    const invocationMetadata = readJsonFile(
      artifactRoot,
      path.join(lineageDir, 'invocation-metadata.json'),
      `lineage ${label} invocation metadata`,
    );
    const effectiveConfig =
      invocationMetadata && typeof invocationMetadata.effectiveConfig === 'object' && invocationMetadata.effectiveConfig !== null
        ? invocationMetadata.effectiveConfig
        : {};
    const executorRecord = stateRecords.find((r) => r.type === 'event' && r.event === 'executor_start');
    const summaryEntry = orchestrationSummary?.[label] ?? {};
    return {
      label,
      lineageDir,
      registry,
      reducerProvenance,
      reducerProvenanceReason,
      stateRecords,
      kind: effectiveConfig.kind ?? executorRecord?.kind ?? summaryEntry.kind ?? 'unknown',
      model: effectiveConfig.model ?? executorRecord?.model ?? summaryEntry.model ?? 'unknown',
      reasoningEffort: effectiveConfig.reasoningEffort ?? executorRecord?.reasoningEffort ?? summaryEntry.reasoningEffort ?? null,
      trust: readLineageTrust(orchestrationSummary, label, lineageDir),
    };
  });

  // A lineage whose dashboard shows the reducer never wrote its projections is
  // refused before the merge reads its registry; one whose provenance cannot be
  // confirmed is merged but reported, so no lineage is treated as
  // reducer-validated on silence.
  const refusedProvenance = new Set();
  const unverifiedProvenance = [];
  for (const entry of lineageData) {
    if (entry.reducerProvenance === 'hand-written' || entry.reducerProvenance === 'refused') {
      refusedProvenance.add(entry.label);
      process.stderr.write(`${JSON.stringify({
        type: 'lineage_reducer_provenance_missing',
        severity: 'error',
        lineage: entry.label,
        message: entry.reducerProvenance === 'refused'
          ? `lineage ${entry.label} refused: ${entry.reducerProvenanceReason}`
          : `lineage ${entry.label} refused: ${RESEARCH_REDUCER_DASHBOARD.fileName} lacks the reducer's "${RESEARCH_REDUCER_DASHBOARD.stamp}" stamp, so its registry was hand-written rather than reduced`,
      })}\n`);
    } else if (entry.reducerProvenance === 'unverified') {
      unverifiedProvenance.push(entry.label);
      process.stderr.write(`${JSON.stringify({
        type: 'lineage_reducer_provenance_unverified',
        severity: 'warn',
        lineage: entry.label,
        message: `lineage ${entry.label} merged with unverified provenance: no ${RESEARCH_REDUCER_DASHBOARD.fileName} confirms the reducer wrote its registry`,
      })}\n`);
    }
  }

  const lineagesWithRegistry = lineageData.filter(
    (entry) => entry.registry !== null && !refusedProvenance.has(entry.label),
  );

  let mergedRegistry;
  if (loopType === 'review') {
    mergedRegistry = mergeReviewRegistries(lineagesWithRegistry, {
      ...resolveMergeOptions(args),
      frontierPartition: orchestrationSummary.frontier_partition ?? null,
    });
  } else {
    mergedRegistry = mergeResearchRegistries(lineagesWithRegistry, {
      ...resolveMergeOptions(args),
      frontierPartition: orchestrationSummary.frontier_partition ?? null,
    });
  }

  // Write merged registry to base artifact dir (replacing single-executor path).
  // Atomic temp+fsync+rename so a mid-write kill never hands synthesis a
  // truncated registry — readers see the prior file or the complete new one.
  const mergedRegistryPath = path.join(artifactDir, registryName);
  let compatibilityRegistryPath = null;
  if (compatibilityRegistryName) {
    const serializedRegistry = `${JSON.stringify(mergedRegistry, null, 2)}\n`;
    compatibilityRegistryPath = path.join(artifactDir, compatibilityRegistryName);
    assertSafeOutputPath(artifactRoot, mergedRegistryPath, 'merged registry');
    assertSafeOutputPath(artifactRoot, compatibilityRegistryPath, 'compatibility registry');
    writeTextAtomic(mergedRegistryPath, serializedRegistry);
    writeTextAtomic(compatibilityRegistryPath, serializedRegistry);
  } else {
    assertSafeOutputPath(artifactRoot, mergedRegistryPath, 'merged registry');
    writeStateAtomic(mergedRegistryPath, mergedRegistry);
  }

  // Write attribution markdown atomically (same torn-write guarantee; text, not JSON).
  const attributionPath = path.join(artifactDir, 'fanout-attribution.md');
  assertSafeOutputPath(artifactRoot, attributionPath, 'fan-out attribution');
  writeTextAtomic(attributionPath, buildAttributionMd(lineageData, loopType, { refusedLineages: refusedProvenance, mergedRegistry }));

  if (mergedRegistry.frontier?.partitionGuard && !mergedRegistry.frontier.partitionGuard.passed) {
    process.stderr.write(`${JSON.stringify({ warning: 'frontier_partition_guard_failed', missing: mergedRegistry.frontier.partitionGuard.missing })}\n`);
  }

  jsonOut({
    status: 'ok',
    loop_type: loopType,
    merged_lineages: lineagesWithRegistry.length,
    skipped_no_registry: lineageData.filter((entry) => entry.registry === null).length,
    ...(refusedProvenance.size > 0 ? { refused_reducer_provenance: [...refusedProvenance].sort() } : {}),
    ...(unverifiedProvenance.length > 0 ? { reducer_provenance_warnings: [...unverifiedProvenance].sort() } : {}),
    merged_registry_path: mergedRegistryPath,
    ...(compatibilityRegistryPath ? { compatibility_registry_path: compatibilityRegistryPath } : {}),
    attribution_path: attributionPath,
    ...(reconstructionWarnings.length > 0 ? { reconstruction_warnings: reconstructionWarnings } : {}),
    ...(loopType === 'review'
      ? { merged_verdict: mergedRegistry.mergedVerdict, active_p0: mergedRegistry.activeP0, active_p1: mergedRegistry.activeP1, active_p2: mergedRegistry.activeP2, distinct_active_p0: mergedRegistry.distinctActiveP0, distinct_active_p1: mergedRegistry.distinctActiveP1, search_debt: mergedRegistry.searchDebt.length, failed_required_gate_ids: mergedRegistry.failedRequiredGateIds, ...(mergedRegistry.untrustedLineages ? { untrusted_lineages: mergedRegistry.untrustedLineages } : {}), ...(mergedRegistry.frontier?.partitionGuard ? { frontier_partition_guard: mergedRegistry.frontier.partitionGuard } : {}) }
      : {
        key_findings: mergedRegistry.keyFindings?.length ?? 0,
        ...(mergedRegistry.untrustedLineages ? { untrusted_lineages: mergedRegistry.untrustedLineages } : {}),
        ...(mergedRegistry.frontier?.partitionGuard ? { frontier_partition_guard: mergedRegistry.frontier.partitionGuard } : {}),
      }),
  });
}

// Exports for unit testing
module.exports = { mergeResearchRegistries, mergeResearchFrontier, mergeReviewRegistries, buildAttributionMd, reconstructReviewRegistryFromState, reconstructResearchRegistryFromState, normalizeRegistrySchema, readLineageTrust, loadDeltaFindings };

if (require.main === module) {
  main().catch((err) => {
    const code = err && err.code === 'INPUT_VALIDATION' ? 3 : 1;
    jsonOut({
      status: 'error',
      error: err instanceof Error ? err.message : String(err),
      code: err && err.code ? err.code : 'SCRIPT_ERROR',
    });
    if (code === 1) {
      process.stderr.write(
        JSON.stringify({ error: err instanceof Error ? err.message : String(err), stack: err && err.stack }) + '\n',
      );
    }
    process.exit(code);
  });
}
