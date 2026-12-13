#!/usr/bin/env node

// ───────────────────────────────────────────────────────────────────
// MODULE: Iteration Evidence Capture
// ───────────────────────────────────────────────────────────────────

'use strict';

// Capture step for the deep-loop iteration loop.
//
// A leaf's citations, evidence strength, reads and contamination are its own
// claims until the runner records them. This writes one sidecar per accepted
// iteration so verify, the fan-out merge and the reducers can read what the
// runner measured instead of trusting the narrative. It runs after
// post_dispatch_validate, so a sidecar exists only for an iteration that
// already passed its shape gate.

// ─────────────────────────────────────────────────────────────────────────────
// 1. TSX BOOTSTRAP
// ─────────────────────────────────────────────────────────────────────────────

const TSX_LOADER = require.resolve('tsx');
const isTsxLoaded = process.env.DEEP_LOOP_TSX_LOADED === '1';

function runTsxBootstrap() {
  const { spawn } = require('node:child_process');
  const child = spawn(
    process.execPath,
    ['--import', TSX_LOADER, __filename, ...process.argv.slice(2)],
    {
      cwd: process.cwd(),
      env: require('./runtime-bootstrap.cjs').tsxChildEnv({ DEEP_LOOP_TSX_LOADED: '1' }),
      stdio: [process.stdin.isTTY ? 'ignore' : 'pipe', 'pipe', 'pipe'],
    },
  );

  if (!process.stdin.isTTY && child.stdin) {
    child.stdin.on('error', () => {});
    process.stdin.pipe(child.stdin);
  }

  child.stdout?.pipe(process.stdout);
  child.stderr?.pipe(process.stderr);

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      child.kill(signal);
    });
  }

  child.on('close', (status, signal) => {
    if (status !== null) {
      process.exit(status);
    }
    process.exit(signal === 'SIGINT' ? 130 : signal === 'SIGTERM' ? 143 : 1);
  });
}

if (require.main === module && !isTsxLoaded) {
  runTsxBootstrap();
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomBytes } = require('node:crypto');

// ─────────────────────────────────────────────────────────────────────────────
// 3. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const LOOP_TYPES = ['research', 'review'];

// A quote is checked against the whole cited range, because a verbatim phrase can sit
// anywhere inside it. The character cap bounds a pathologically large range, such as a
// generated file cited by line, so one citation cannot collapse and scan a whole file.
const QUOTE_SEARCH_MAX_CHARS = 1024 * 1024;

const FILE_REF_PATTERN = /^(.*):(\d+)(?:-(\d+))?$/;

// Web pages are leaf-supplied and can be arbitrarily large, so a snapshot is capped
// before it is redacted, rewritten and hashed. One page must not stall the step.
const SNAPSHOT_DIR = 'source-snapshots';
const SNAPSHOT_MAX_BYTES = 256 * 1024;

// Credential masking is a later phase's library. Resolving it lazily keeps that
// module optional and keeps this script's require graph small until a snapshot exists.
const SECRET_REDACTION_MODULE = '../lib/deep-loop/secret-redaction.cjs';

// The run's config sits beside the artifact it describes, and each loop type names its
// own file. Reading the file the executor audit reads ties the captured log format to
// the executor the run actually launched.
const CONFIG_BY_LOOP = Object.freeze({
  research: 'deep-research-config.json',
  review: 'deep-review-config.json',
});

// The executor capability table maps each kind to the shape of its captured stdout.
// Only the two JSONL shapes have a tool-event parser, so every other kind records its
// format without a read comparison. Native spawns no subprocess and has no log.
const LOG_FORMAT_BY_EXECUTOR = Object.freeze({
  native: null,
  'cli-claude-code': 'claude-stream-json',
  'cli-opencode': 'opencode-json',
  'cli-codex': 'text',
  'cli-cursor': 'text',
  'cli-devin': 'text',
  'cli-pi': 'text',
  'cli-deepseek-harness': 'dsh-json',
  'cli-mistral-vibe': 'text',
});

// A shell call can read a file without naming it in a path field, so the tool name is
// what separates a shell read from the file tools whose target is directly readable.
const SHELL_TOOL_NAMES = new Set(['bash', 'shell']);

// A search tool names the folder it searched, not each file it opened, so its path is a
// root rather than a read. Keeping roots apart lets a miss under one read as uncertain
// instead of proven: the tool may have matched the cited file without naming it.
const SEARCH_TOOL_NAMES = new Set(['grep', 'glob', 'list', 'ls']);

// The leaf declares how a finding was reached, and the runner decides what that
// declaration is worth. Only these kinds are recognised; a missing or misspelled one
// is read as unspecified so an old or mistyped row still gets a runner tier.
const ORACLE_KINDS = new Set([
  'execution',
  'static_analysis',
  'citation',
  'external',
  'model_judgment',
  'benchmark',
  'human_review',
]);

const USAGE = `Usage: record-iteration-evidence.cjs --loop-type ${LOOP_TYPES.join('|')} --artifact-dir <dir> --iteration <N> [--json]`;

// The seal material parsers accept a closed field set, so every value the capture
// step does not measure is fixed here. Fixed values keep a rerun on unchanged
// files on the same reference.
const SEAL_PLACEHOLDER_DIGEST = '0'.repeat(64);
const SEAL_PASS_ID = 'evidence-seal';
const SEAL_EVENT_STEM = 'deep_review.dimension_pass_completed';
const SEAL_EVENT_ID = 'evidence-seal';
const SEAL_AUTHORITY_EPOCH = 0;
const SEAL_PASS_VERSION = 'pass@1';
const SEAL_OBSERVATION_ID = 'evidence-seal';
const SEAL_OBSERVATION_REF = 'artifact:evidence-seal';
const SEAL_ANALYSIS_VERSION = 'analysis@1';

// ─────────────────────────────────────────────────────────────────────────────
// 4. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/** Left-pads an iteration number with zeros to three digits. */
function pad3(n) {
  return String(n).padStart(3, '0');
}

function parseArgs(argv) {
  const out = { json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--loop-type') { out.loopType = argv[i + 1]; i += 1; }
    else if (a === '--artifact-dir') { out.artifactDir = argv[i + 1]; i += 1; }
    else if (a === '--iteration') { out.iteration = parseInt(argv[i + 1], 10); i += 1; }
    else if (a === '--json') { out.json = true; }
    else { out.error = `unknown flag: ${a}`; }
  }
  return out;
}

// Citations name paths relative to the checkout, not to the caller's working
// directory, so the default root is found by walking up from this script. A copy
// installed without a checkout falls back to the working directory.
function findRepoRoot(startDir) {
  let current = path.resolve(startDir);
  while (true) {
    if (fs.existsSync(path.join(current, '.git'))) return current;
    const parent = path.dirname(current);
    if (parent === current) return process.cwd();
    current = parent;
  }
}

// A quote may wrap across lines, so both sides are collapsed before the match. The
// check is about the citation landing on the right lines, not about layout.
function collapseWhitespace(text) {
  return String(text).replace(/\s+/g, ' ').trim();
}

// Refuse every path that resolves outside the root before the file is opened: the
// leaf chose the ref, and a citation must not be able to read the host filesystem.
function resolveInsideRepo(repoRoot, refPath) {
  const absolute = path.resolve(repoRoot, refPath);
  const relative = path.relative(repoRoot, absolute);
  if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    return null;
  }
  return absolute;
}

// Lexical containment cannot see a symlink, and both the read and the rewrite follow
// one. The resolved path must still sit inside the folder it was chosen from, so a
// linked snapshot can never hash or overwrite a file the iteration does not own.
function resolveInsideRealParent(parentDir, candidatePath) {
  try {
    const parent = fs.realpathSync(parentDir);
    const candidate = fs.realpathSync(candidatePath);
    const relative = path.relative(parent, candidate);
    if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
      return null;
    }
    return candidate;
  } catch {
    return null;
  }
}

// A citation is repo-relative while an executor may report an absolute path or one
// reached through a `./` or `../` segment, so both sides of the coverage comparison are
// made repo-relative first. A path outside the checkout is dropped because no citation
// may reach one.
function normalizeRepoPath(repoRoot, value) {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const absolute = path.resolve(repoRoot, value.trim());
  const relative = path.relative(repoRoot, absolute);
  if (relative === '' || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    return null;
  }
  return relative.split(path.sep).join('/');
}

// The snapshot folder is per iteration, so a citation can only reach a page written
// for the iteration being captured.
function snapshotDirFor(artifactDir, iteration) {
  return path.join(artifactDir, SNAPSHOT_DIR, `iter-${pad3(iteration)}`);
}

// The narrative and the delta are the two files the seal pins, and every reader
// addresses them the same way.
function narrativeFile(artifactDir, iteration) {
  return path.join(path.resolve(artifactDir), 'iterations', `iteration-${pad3(iteration)}.md`);
}

function deltaFile(artifactDir, iteration) {
  return path.join(path.resolve(artifactDir), 'deltas', `iter-${pad3(iteration)}.jsonl`);
}

// The dispatcher keeps each child's stdout beside its narrative, and a single run's
// pass reads are judgeable only from that file.
function iterationLogFile(artifactDir, iteration) {
  return path.join(path.resolve(artifactDir), 'iterations', `iteration-${pad3(iteration)}.out`);
}

// A digest is the bytes on disk, so a later reader can recompute it. A missing file
// yields no digest rather than one for bytes that were never written.
function readFileDigest(filePath) {
  try {
    return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
  } catch {
    return null;
  }
}

// A caller may pass a redactor so a test can observe the mask without depending on
// which secret library the checkout carries. The fallback is the provider mask that
// already guards lineage logs, because a snapshot is page text on the same disk.
function resolveRedactor(redact) {
  if (typeof redact === 'function') return redact;
  try {
    const loaded = require(require.resolve(SECRET_REDACTION_MODULE));
    if (loaded && typeof loaded.redactSecrets === 'function') return loaded.redactSecrets;
  } catch {
    // The dedicated secret library is optional until its phase lands.
  }
  return require('./fanout-run.cjs').redactProviderText;
}

// Read the iteration's delta rows, skipping blank and unparsable lines so one bad
// line cannot hide the findings a leaf wrote. A missing delta yields no rows:
// verify has already gated the artifact, and the sidecar still records that the
// iteration carried no evidence.
function readDeltaRows(artifactDir, iteration) {
  let raw;
  try {
    raw = fs.readFileSync(path.join(artifactDir, 'deltas', `iter-${pad3(iteration)}.jsonl`), 'utf8');
  } catch {
    return [];
  }
  const rows = [];
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      rows.push(JSON.parse(trimmed));
    } catch {
      continue;
    }
  }
  return rows;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

// A web page cannot be re-hashed later unless the capture step leaves a copy the
// runner trusts, so the leaf's snapshot is truncated, masked and rewritten in place
// before it is hashed. The hash then pins the bytes that sit on disk, the quote is
// matched against those masked bytes, and only the relative path and the hash enter
// the sidecar, never the page text.
function bindSnapshot(artifactDir, iteration, citation, options = {}) {
  const root = path.resolve(artifactDir);
  const folder = snapshotDirFor(root, iteration);
  const name = typeof citation.snapshot === 'string' ? citation.snapshot.trim() : '';
  const absolute = name ? resolveInsideRepo(folder, name) : null;
  if (!absolute) return { status: 'unverifiable' };

  let buffer;
  try {
    // Only a regular file can be pinned: lstat refuses a symlink, FIFO or device, and
    // the real path must still sit in the iteration's own folder because a segment
    // above the leaf can be a link. Either would let the rewrite leave the artifact.
    if (!fs.lstatSync(absolute).isFile()) return { status: 'unverifiable' };
    if (!resolveInsideRealParent(folder, absolute)) return { status: 'unverifiable' };
    buffer = fs.readFileSync(absolute);
  } catch {
    return { status: 'unverifiable' };
  }

  const redactor = resolveRedactor(options.redact);
  const redacted = redactor(buffer.subarray(0, SNAPSHOT_MAX_BYTES).toString('utf8'));
  fs.writeFileSync(absolute, redacted);
  // Re-read so the hash covers the bytes a later verify will read, including any
  // replacement the write itself introduced.
  const rewritten = fs.readFileSync(absolute);

  const collapsedQuote = collapseWhitespace(typeof citation.quote === 'string' ? citation.quote : '');
  let status;
  if (!collapsedQuote) {
    status = 'unbound';
  } else {
    status = collapseWhitespace(redacted).includes(collapsedQuote) ? 'bound' : 'quote_not_found';
  }

  return {
    snapshotPath: path.relative(root, absolute),
    excerptSha256: createHash('sha256').update(rewritten).digest('hex'),
    status,
  };
}

// A research finding names its citations as quote-bound `citations`, while a review
// finding names the lines behind its claim as `evidenceRefs` and `file`. Reading only
// `citations` leaves a review iteration with no bound evidence at all, so a bare ref is
// bound too: it is hashed and reads unbound, because no quote arrived to match those
// lines. A ref that appears in both shapes is bound once.
function findingCitationEntries(row) {
  const entries = [];
  for (const citation of Array.isArray(row.citations) ? row.citations : []) {
    if (citation && typeof citation === 'object') entries.push(citation);
  }

  const named = new Set(entries.map(
    (citation) => (typeof citation.ref === 'string' ? citation.ref.trim() : ''),
  ));
  const bareRefs = Array.isArray(row.evidenceRefs) ? row.evidenceRefs : [];
  for (const value of [...bareRefs, row.file]) {
    const ref = typeof value === 'string' ? value.trim() : '';
    if (!ref || named.has(ref)) continue;
    named.add(ref);
    entries.push({ ref });
  }
  return entries;
}

// A citation is the leaf's own claim until the runner checks it. A file ref is read
// and hashed so a later verify can re-hash the same lines and catch drift, and its
// quote is matched inside those lines after whitespace collapse so a reference that
// landed on a nearby line does not pass as a verbatim citation. A web ref binds to
// its snapshot under the same rule, and a web ref with no usable snapshot stays
// unverifiable. The sidecar keeps hashes, refs, statuses and paths only: neither the
// quote nor the file text is written.
function bindCitations(rows, options = {}) {
  const repoRoot = path.resolve(options.repoRoot || findRepoRoot(__dirname));
  const artifactDir = path.resolve(options.artifactDir || repoRoot);
  const citations = [];

  for (const row of rows) {
    if (!row || typeof row !== 'object' || row.type !== 'finding') {
      continue;
    }
    const findingId = row.findingId || row.id;

    for (const citation of findingCitationEntries(row)) {
      const ref = typeof citation.ref === 'string' ? citation.ref.trim() : '';
      const entry = { findingId, ref };

      if (/^https?:\/\//.test(ref)) {
        Object.assign(entry, bindSnapshot(artifactDir, options.iteration, citation, { redact: options.redact }));
        citations.push(entry);
        continue;
      }

      const match = FILE_REF_PATTERN.exec(ref);
      const start = match ? parseInt(match[2], 10) : 0;
      const end = match ? (match[3] === undefined ? start : parseInt(match[3], 10)) : 0;
      const absolute = match && match[1] && start >= 1 && end >= start
        ? resolveInsideRepo(repoRoot, match[1])
        : null;
      if (!absolute) {
        entry.status = 'unresolved';
        citations.push(entry);
        continue;
      }

      let raw;
      try {
        raw = fs.readFileSync(absolute, 'utf8');
      } catch {
        entry.status = 'unresolved';
        citations.push(entry);
        continue;
      }

      const lines = raw.split(/\r?\n/);
      // A file ending in a newline carries a final empty element that is not a line,
      // so line numbers match what an editor shows.
      if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
      if (start > lines.length) {
        entry.status = 'unresolved';
        citations.push(entry);
        continue;
      }

      const citedLines = lines.slice(start - 1, end);
      entry.excerptSha256 = createHash('sha256').update(citedLines.join('\n')).digest('hex');
      const collapsedQuote = collapseWhitespace(typeof citation.quote === 'string' ? citation.quote : '');
      const searchText = collapseWhitespace(citedLines.join('\n').slice(0, QUOTE_SEARCH_MAX_CHARS));
      if (!collapsedQuote) {
        entry.status = 'unbound';
      } else {
        entry.status = searchText.includes(collapsedQuote) ? 'bound' : 'quote_not_found';
      }
      citations.push(entry);
    }
  }

  return citations;
}

// The run's executor kind comes from its config, read the way the executor audit reads
// it: kind, then type, then native. A missing config names no dispatched executor, so
// the capture records an unsupported status rather than assuming a log shape.
function configuredExecutorKind(loopType, artifactDir) {
  const configName = CONFIG_BY_LOOP[loopType];
  if (!configName) return 'native';
  let config;
  try {
    config = JSON.parse(fs.readFileSync(path.join(path.resolve(artifactDir), configName), 'utf8'));
  } catch {
    return 'native';
  }
  const executor = config && typeof config === 'object' ? config.executor : null;
  if (!executor || typeof executor !== 'object' || Array.isArray(executor)) return 'native';
  const kind = executor.kind ?? executor.type ?? 'native';
  return typeof kind === 'string' && kind.trim() !== '' ? kind.trim() : 'native';
}

// A file citation keeps its line range for the reader, but a read comparison covers the
// whole file, so only the path part of the ref is normalized.
function citationFilePath(ref) {
  const match = FILE_REF_PATTERN.exec(ref);
  return match && match[1] ? match[1] : ref;
}

// The runner can prove which files a pass read only from a log it parses, so only the
// two JSONL formats are compared. A citation the log never shows as read is reported
// rather than failed: a rotated or truncated log would otherwise accuse an honest pass,
// so a shell read or a log with no timed event records the result as uncertain. A fan-out
// lineage writes its log only after the subprocess returns, so its coverage is deferred
// to the merge that reads the whole lineage log.
function readCoverage(options = {}) {
  const artifactDir = path.resolve(options.artifactDir || '.');
  const repoRoot = path.resolve(options.repoRoot || findRepoRoot(__dirname));
  const kind = typeof options.executorKind === 'string'
    ? options.executorKind
    : configuredExecutorKind(options.loopType, artifactDir);
  const logFormat = Object.prototype.hasOwnProperty.call(options, 'logFormat')
    ? options.logFormat
    : (LOG_FORMAT_BY_EXECUTOR[kind] ?? null);
  const lineage = typeof options.lineage === 'boolean'
    ? options.lineage
    : path.basename(path.dirname(artifactDir)) === 'lineages';

  if (lineage) return { status: 'deferred', logFormat };
  if (logFormat !== 'claude-stream-json' && logFormat !== 'opencode-json') {
    return { status: 'unsupported', logFormat };
  }

  let log;
  try {
    log = fs.readFileSync(iterationLogFile(artifactDir, options.iteration), 'utf8');
  } catch {
    return { status: 'unsupported', logFormat, reason: 'log_missing' };
  }

  const { readTimedToolEvents, isSourceRead, readPathsFromToolEvent } = require('./fanout-salvage.cjs');
  const events = readTimedToolEvents(log);
  const timed = Array.isArray(events) ? events : [];
  let shellRead = false;
  const readPaths = new Set();
  const searchRoots = new Set();
  for (const event of timed) {
    if (!isSourceRead(event)) continue;
    const named = readPathsFromToolEvent(event);
    if (named.length === 0 && SHELL_TOOL_NAMES.has(String(event.tool).toLowerCase())) {
      shellRead = true;
      continue;
    }
    const searched = SEARCH_TOOL_NAMES.has(String(event.tool).toLowerCase());
    for (const value of named) {
      const normalized = normalizeRepoPath(repoRoot, value);
      if (!normalized) continue;
      readPaths.add(normalized);
      if (searched) searchRoots.add(normalized);
    }
  }
  const roots = [...searchRoots];

  const unreadCitations = [];
  const unchecked = [];
  let searchMiss = false;
  for (const citation of Array.isArray(options.citations) ? options.citations : []) {
    const ref = citation && typeof citation.ref === 'string' ? citation.ref.trim() : '';
    if (!ref) continue;
    if (/^https?:\/\//.test(ref)) {
      unchecked.push(ref);
      continue;
    }
    const cited = normalizeRepoPath(repoRoot, citationFilePath(ref));
    if (cited && readPaths.has(cited)) continue;
    // A citation under a searched folder was neither opened nor provably skipped, so it
    // is reported as uncertain the way a shell read is, not as an unread citation.
    if (cited && roots.some((root) => cited.startsWith(`${root}/`))) {
      searchMiss = true;
      continue;
    }
    unreadCitations.push(ref);
  }

  return {
    status: 'supported',
    logFormat,
    unreadCitations,
    unchecked,
    uncertain: shellRead || searchMiss || !Array.isArray(events) || timed.length === 0,
  };
}

// The tier rides on the same pass log the coverage check read, so the events are parsed
// only for a log the runner could parse. Every other state proves no shell call, and an
// unproven call must never lift a tier.
function readPassEvents(artifactDir, iteration, coverage) {
  if (!coverage || coverage.status !== 'supported') return [];
  let log;
  try {
    log = fs.readFileSync(iterationLogFile(artifactDir, iteration), 'utf8');
  } catch {
    return [];
  }
  const events = require('./fanout-salvage.cjs').readTimedToolEvents(log);
  return Array.isArray(events) ? events : [];
}

// A leaf's own tier is not evidence, so the runner sets it and ignores whatever the row
// declares. An execution claim backed by a shell call is the strongest tier capture may
// write; every other kind stays weak until a later read finds a second executor's
// confirmation, which capture never sees because it runs before those rows exist.
function deriveTrustTiers(rows, coverage, events) {
  const timed = Array.isArray(events) ? events : [];
  const shellCall = Boolean(coverage && coverage.status === 'supported')
    && timed.some((event) => event && SHELL_TOOL_NAMES.has(String(event.tool).toLowerCase()));

  const findings = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object' || row.type !== 'finding') continue;
    const oracleKind = ORACLE_KINDS.has(row.oracleKind) ? row.oracleKind : 'unspecified';
    findings.push({
      findingId: row.findingId || row.id,
      oracleKind,
      trustTier: oracleKind === 'execution' && shellCall ? 'medium' : 'weak',
    });
  }
  return findings;
}

// An iteration that rests on a benchmark answer key or on private data is contaminated
// for any downstream reader, and only the leaf can know that. The declaration is copied
// as stated and never inferred: a missing field reads as not declared, and a value of the
// wrong shape is recorded as malformed so its reader can warn instead of the capture
// failing on a leaf typo.
function readEvidenceUse(rows) {
  const undeclared = { benchmarkGold: false, privateData: false };
  const iterationRow = Array.isArray(rows)
    ? rows.find((row) => row && typeof row === 'object' && row.type === 'iteration')
    : null;
  const value = iterationRow ? iterationRow.evidenceUse : undefined;
  if (value === undefined || value === null) return undeclared;
  if (typeof value !== 'object' || Array.isArray(value)) {
    return { ...undeclared, malformed: true };
  }

  const flagsWellFormed = ['benchmarkGold', 'privateData'].every(
    (key) => value[key] === undefined || typeof value[key] === 'boolean',
  );
  if (!flagsWellFormed || (value.note !== undefined && typeof value.note !== 'string')) {
    return { ...undeclared, malformed: true };
  }

  const copied = {
    benchmarkGold: value.benchmarkGold === true,
    privateData: value.privateData === true,
  };
  if (typeof value.note === 'string') copied.note = value.note;
  return copied;
}

// The narrative is prose that cites pages, so it must never pass through the provider
// mask, which turns every URL into a placeholder and would destroy the citations the
// seal is meant to protect. Only the credential mask may rewrite it, and only when that
// library resolves; until then the narrative stays exactly as the leaf wrote it.
function resolveNarrativeRedactor(redactSecrets) {
  if (typeof redactSecrets === 'function') return redactSecrets;
  // An explicit null says no redactor is available, even after the optional library
  // lands, so a caller can observe the unmasked path on any checkout.
  if (redactSecrets === null) return null;
  try {
    const loaded = require(require.resolve(SECRET_REDACTION_MODULE));
    if (loaded && typeof loaded.redactSecrets === 'function') return loaded.redactSecrets;
  } catch {
    // The dedicated secret library is optional until its phase lands.
  }
  return null;
}

// The seal pins the narrative's bytes, so a reader must never see a half-written mask.
// The masked text goes to a sibling temporary file that keeps the narrative's mode and
// is renamed over it, so a crash or a full disk leaves the previous complete file.
function writeNarrativeAtomic(narrativePath, text) {
  const temporary = path.join(
    path.dirname(narrativePath),
    `.${path.basename(narrativePath)}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`,
  );
  const mode = fs.statSync(narrativePath).mode & 0o777;

  try {
    fs.writeFileSync(temporary, text, { encoding: 'utf8', mode });
    // The umask strips bits from the create mode, so restore the file's own bits.
    fs.chmodSync(temporary, mode);
    fs.renameSync(temporary, narrativePath);
  } catch (error) {
    fs.rmSync(temporary, { force: true });
    throw error;
  }
}

// The seal pins the narrative's bytes, so a credential that reached the narrative would
// be pinned with it. Masking before the seal keeps the digest over the bytes on disk,
// and writing only a changed result keeps a rerun on an already masked narrative from
// moving the bytes the earlier seal recorded. A missing narrative is not an error: the
// shape gate has already decided whether the iteration may be captured at all.
function maskNarrative(artifactDir, iteration, options = {}) {
  const narrativePath = narrativeFile(artifactDir, iteration);
  let text;
  try {
    text = fs.readFileSync(narrativePath, 'utf8');
  } catch {
    return { masked: false };
  }

  const redactor = resolveNarrativeRedactor(options.redactSecrets);
  if (!redactor) return { masked: false };

  const masked = redactor(text);
  if (typeof masked !== 'string' || masked === text) return { masked: false };

  writeNarrativeAtomic(narrativePath, masked);
  return { masked: true };
}

// The sealed-artifact libraries are TypeScript, so a plain-node require cannot
// resolve their `.js` specifiers. The tsx CommonJS hook makes that resolution work
// here and costs nothing until a seal is actually derived. The CLI entrypoint also
// re-execs under the loader, so a child run takes this path already warm.
function loadSealLibrary(loopType) {
  require('tsx/cjs');
  return loopType === 'review'
    ? require('../lib/deep-review-sealed-artifacts/index.ts')
    : require('../lib/deep-research-sealed-artifacts/index.ts');
}

function sealLocator(selector) {
  return {
    scheme: 'file',
    locatorDigest: SEAL_PLACEHOLDER_DIGEST,
    selector,
    revision: null,
  };
}

// The research parser accepts the analysis field set for a branch observation. The
// two measured digests take the narrative and source slots and repeat in the
// evidence list, so neither file can move without the derived reference moving.
function buildResearchSealMaterial(narrativeDigest, deltaDigest) {
  return {
    observationId: SEAL_OBSERVATION_ID,
    observationDigest: narrativeDigest,
    observationRef: SEAL_OBSERVATION_REF,
    sourceArtifactDigest: deltaDigest,
    evidenceDigests: [narrativeDigest, deltaDigest],
    status: 'observed',
    locator: sealLocator('evidence/seal'),
    analysisVersion: SEAL_ANALYSIS_VERSION,
  };
}

// The review parser accepts the dimension-pass field set. Every digest it needs is
// either measured or a fixed placeholder, and all three digest arrays hold the two
// measured digests so a file change moves the reference.
function buildReviewSealMaterial(narrativeDigest, deltaDigest) {
  return {
    passId: SEAL_PASS_ID,
    eventStem: SEAL_EVENT_STEM,
    eventId: SEAL_EVENT_ID,
    authorityEpoch: SEAL_AUTHORITY_EPOCH,
    orderedInputDigests: [narrativeDigest, deltaDigest],
    selectedTargetDigests: [narrativeDigest, deltaDigest],
    searchLedgerDigest: SEAL_PLACEHOLDER_DIGEST,
    diagnosticsDigest: SEAL_PLACEHOLDER_DIGEST,
    observationDigests: [narrativeDigest, deltaDigest],
    graphEventDigest: SEAL_PLACEHOLDER_DIGEST,
    iterationDigest: narrativeDigest,
    deltaDigest,
    dependencies: [],
    locator: sealLocator('evidence/seal:1'),
    passVersion: SEAL_PASS_VERSION,
  };
}

// The seal pins the two files an accepted iteration is judged on. The shared store
// derives a digest-addressed reference without publishing a blob, so verify and the
// fan-out merge can rebuild the same reference from the sidecar's fixed material and
// the bytes on disk. A missing file yields no seal: there are no bytes to pin.
function deriveEvidenceSeal(loopType, artifactDir, iteration) {
  const narrativeDigest = readFileDigest(narrativeFile(artifactDir, iteration));
  const deltaDigest = readFileDigest(deltaFile(artifactDir, iteration));
  if (!narrativeDigest || !deltaDigest) return null;

  const library = loadSealLibrary(loopType);
  const rootDirectory = path.resolve(artifactDir);
  const store = loopType === 'review'
    ? library.createDeepReviewSealedArtifactStore({ rootDirectory })
    : library.createDeepResearchSealedArtifactStore({ rootDirectory });
  const material = loopType === 'review'
    ? buildReviewSealMaterial(narrativeDigest, deltaDigest)
    : buildResearchSealMaterial(narrativeDigest, deltaDigest);
  const options = loopType === 'review'
    ? {
        canonicalizationVersion: library.DEEP_REVIEW_ARTIFACT_CANONICALIZATION_VERSION,
        mediaType: library.DEEP_REVIEW_ARTIFACT_MEDIA_TYPE,
      }
    : {
        canonicalizationVersion: library.DEEP_RESEARCH_ARTIFACT_CANONICALIZATION_VERSION,
        mediaType: library.DEEP_RESEARCH_ARTIFACT_MEDIA_TYPE,
      };
  const artifactKind = loopType === 'review'
    ? library.DeepReviewArtifactKinds.DIMENSION_PASS
    : library.DeepResearchArtifactKinds.BRANCH_OBSERVATION;

  const derived = store.derive(artifactKind, material, options);
  return {
    binding: derived.reference,
    files: { narrative: narrativeDigest, delta: deltaDigest },
    material,
  };
}

// The key order is the documented sidecar shape, so a reader diffing two captures
// sees a real field change and never a reordering.
function buildSidecar({ loopType, iteration }) {
  return {
    sidecarVersion: 1,
    iteration,
    loopType,
    seal: null,
    citations: [],
    readCoverage: null,
    findings: [],
    evidenceUse: { benchmarkGold: false, privateData: false },
  };
}

// Rewriting the same bytes on a rerun keeps the sidecar diff empty and lets a
// downstream check treat an unchanged capture as unchanged input.
function writeSidecar(artifactDir, iteration, sidecar) {
  const evidenceDir = path.join(artifactDir, 'evidence');
  fs.mkdirSync(evidenceDir, { recursive: true });
  const sidecarPath = path.join(evidenceDir, `iter-${pad3(iteration)}.json`);
  fs.writeFileSync(sidecarPath, `${JSON.stringify(sidecar, null, 2)}\n`);
  return sidecarPath;
}

function run({ loopType, artifactDir, iteration, repoRoot, redact, redactSecrets }) {
  // Mask before any seal work: the digest must cover the bytes a reader later sees.
  maskNarrative(artifactDir, iteration, { redactSecrets });
  const sidecar = buildSidecar({ loopType, iteration });
  const rows = readDeltaRows(artifactDir, iteration);
  sidecar.citations = bindCitations(rows, {
    repoRoot,
    artifactDir,
    iteration,
    redact,
  });
  // Coverage compares the reads the log records with the citations just bound, so it
  // runs after both exist and before the seal pins the sidecar's inputs.
  sidecar.readCoverage = readCoverage({
    artifactDir,
    iteration,
    loopType,
    citations: sidecar.citations,
    repoRoot,
  });
  // The tier reads the pass log coverage just chose, so it runs after coverage and
  // before the seal pins the delta the finding rows came from.
  sidecar.findings = deriveTrustTiers(
    rows,
    sidecar.readCoverage,
    readPassEvents(artifactDir, iteration, sidecar.readCoverage),
  );
  // The declaration rides on the iteration row, so it is copied after the findings that
  // read the same rows and before the seal pins the delta they came from.
  sidecar.evidenceUse = readEvidenceUse(rows);
  // The seal is derived after the mask and before the write, so the sidecar records
  // the reference for the bytes on disk rather than the leaf's pre-mask narrative.
  sidecar.seal = deriveEvidenceSeal(loopType, artifactDir, iteration);
  writeSidecar(artifactDir, iteration, sidecar);
  return sidecar;
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. CLI ENTRY
// ─────────────────────────────────────────────────────────────────────────────

function main(argv = process.argv.slice(2)) {
  try {
    const args = parseArgs(argv);
    if (
      args.error
      || !LOOP_TYPES.includes(args.loopType)
      || !args.artifactDir
      || !Number.isInteger(args.iteration)
      || args.iteration < 1
    ) {
      process.stderr.write(`${USAGE}\n`);
      return 2;
    }

    const sidecar = run({ loopType: args.loopType, artifactDir: args.artifactDir, iteration: args.iteration });
    if (args.json) {
      process.stdout.write(`${JSON.stringify(sidecar)}\n`);
    } else {
      process.stdout.write(`OK evidence/iter-${pad3(args.iteration)}.json\n`);
    }
    return 0;
  } catch (error) {
    // A capture failure exits 2, distinct from verify's rejection exit 1, so the
    // workflow never reads a broken capture as a failed iteration.
    process.stderr.write(`[record-iteration-evidence] ${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }
}

if (require.main === module && isTsxLoaded) {
  process.exit(main());
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  parseArgs,
  readDeltaRows,
  bindCitations,
  bindSnapshot,
  readCoverage,
  readPassEvents,
  deriveTrustTiers,
  readEvidenceUse,
  maskNarrative,
  deriveEvidenceSeal,
  buildSidecar,
  writeSidecar,
  run,
};
