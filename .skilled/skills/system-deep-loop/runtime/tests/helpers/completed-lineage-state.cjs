// ───────────────────────────────────────────────────────────────────
// MODULE: Completed Lineage State Fixture
// ───────────────────────────────────────────────────────────────────
//
// The fan-out runner fulfils a lineage only when its state log holds an iteration and,
// after it, the loop's terminal stop row, all stamped inside the lineage's own run. A stub
// executor that stands in for a lineage which finished therefore records that shape. The
// rows are written straight to the state log, and every iteration row gains the ledger
// event the append gateway would have written for it: built with the mode's own schema and
// scoped by the session id the runner put in the prompt, because the runner admits a row
// only with such an event behind it. A stub that already recorded rows through the gateway
// keeps them and gains only the terminal row.
//
// Usable from a stub written as a Node script (require it) or as a shell script
// (`node completed-lineage-state.cjs <lineageDir> [research|review ...]`).

'use strict';

const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const runtimeRoot = path.resolve(__dirname, '..', '..');
const ZERO_DIGEST = '0'.repeat(64);
const REPLAY = Object.freeze({ final_digest: ZERO_DIGEST, fingerprint_version: 1, replay_input_digests: {} });
// `ps` renders a newline inside an argument as a literal `\012`, so the id stops at a backslash.
const SESSION_LINE = /session_id: ([^\s\\]+)/;

const LOOP_FILES = {
  research: { stateLog: 'deep-research-state.jsonl', ledger: 'deep-research-ledger', terminal: 'synthesis_complete' },
  review: { stateLog: 'deep-review-state.jsonl', ledger: 'deep-review-ledger', terminal: 'terminal_gates' },
};

function appendRows(filePath, rows) {
  fs.appendFileSync(filePath, rows.map((row) => `${JSON.stringify(row)}\n`).join(''), 'utf8');
}

// A pipe handed over non-blocking answers EAGAIN until the runner has written, so the read
// waits briefly between tries and gives up after a bound rather than hanging a stub.
function readStdin() {
  const chunks = [];
  const buffer = Buffer.alloc(65536);
  const pause = new Int32Array(new SharedArrayBuffer(4));
  const deadline = Date.now() + 5000;
  for (;;) {
    let bytes;
    try {
      bytes = fs.readSync(0, buffer, 0, buffer.length, null);
    } catch (error) {
      if (error.code !== 'EAGAIN' || Date.now() > deadline) break;
      Atomics.wait(pause, 0, 0, 10);
      continue;
    }
    if (bytes === 0) break;
    chunks.push(Buffer.from(buffer.subarray(0, bytes)));
  }
  return Buffer.concat(chunks).toString('utf8');
}

// The session id inside a file, read only when it is a small regular file.
function sessionIdInFile(filePath) {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size > 4 * 1024 * 1024) return null;
    return fs.readFileSync(filePath, 'utf8').match(SESSION_LINE)?.[1] ?? null;
  } catch {
    return null;
  }
}

// The runner names the lane's session only in the prompt. The prompt reaches a stub on
// stdin (codex, as a socket when Node spawned the stub), in a file its argv names (Vibe's
// --prompt-file) or in its argv (every other kind), and a stub may have saved it into the
// lineage directory before calling this helper. Stdin is read only when it is a pipe, a
// socket or a file, so a stub launched without input (stdin is /dev/null) never blocks here.
function discoverSessionId(lineageDir) {
  try {
    const stat = fs.fstatSync(0);
    if (stat.isFIFO() || stat.isSocket() || stat.isFile()) {
      const match = readStdin().match(SESSION_LINE);
      if (match) return match[1];
    }
  } catch {
    // No readable stdin; fall back to the ancestors' argv.
  }
  // A hermetic PATH may leave out the system directories, so ps is named by its path.
  const ps = fs.existsSync('/bin/ps') ? '/bin/ps' : 'ps';
  let pid = process.pid;
  for (let depth = 0; depth < 6 && pid > 1; depth += 1) {
    let line;
    try {
      line = execFileSync(ps, ['-ww', '-o', 'ppid=,command=', '-p', String(pid)], { encoding: 'utf8' });
    } catch {
      break;
    }
    const match = line.match(SESSION_LINE);
    if (match) return match[1];
    const [ppid, ...argv] = line.trim().split(/\s+/);
    const promptFileAt = argv.indexOf('--prompt-file');
    if (promptFileAt !== -1 && argv[promptFileAt + 1]) {
      const inFile = sessionIdInFile(argv[promptFileAt + 1]);
      if (inFile) return inFile;
    }
    pid = Number.parseInt(ppid, 10);
  }
  try {
    for (const name of fs.readdirSync(lineageDir)) {
      const inFile = sessionIdInFile(path.join(lineageDir, name));
      if (inFile) return inFile;
    }
  } catch {
    // No lineage directory yet.
  }
  return null;
}

let schemas = null;
function loadSchemas() {
  if (schemas) return schemas;
  // A hermetic test points TMPDIR at the checkout it watches, so a compile cache tsx wrote
  // there would read as the lane's own churn.
  process.env.TSX_DISABLE_CACHE = '1';
  require('tsx/cjs');
  schemas = {
    research: require(path.join(runtimeRoot, 'lib', 'deep-research-ledger-schema', 'deep-research-ledger-schema.ts')),
    review: require(path.join(runtimeRoot, 'lib', 'deep-review-ledger-schema', 'index.ts')),
  };
  return schemas;
}

function iterationEvent(loopType, iteration, sessionId) {
  const schemas = loadSchemas();
  if (loopType === 'research') {
    return {
      event_type: 'deep-research.ledger.iteration-completed',
      event_version: 1,
      payload: schemas.research.createDeepResearchLedgerPayload(
        'deep_research.iteration_completed',
        { runId: sessionId, lineageId: sessionId, iteration },
        ZERO_DIGEST,
        REPLAY,
        {
          status: 'complete',
          rawNewInfoRatio: 0.5,
          trustedEvidenceYield: 0,
          outputDigest: ZERO_DIGEST,
          ruledOutApproachRefs: [],
          nextFocusCausationId: `stub-next-focus-${iteration}`,
        },
      ),
    };
  }
  return {
    event_type: 'deep-review.ledger.iteration-recorded',
    event_version: 1,
    payload: schemas.review.createDeepReviewLedgerPayload(
      'deep_review.iteration_recorded',
      { runId: sessionId, sessionId },
      ZERO_DIGEST,
      REPLAY,
      { record: { type: 'iteration', iteration, run: iteration, status: 'complete', sessionId } },
    ),
  };
}

// The iterations that already have an event from this session; another run's frame backs nothing here.
function framedIterations(framesDir, sessionId) {
  const framed = new Set();
  for (const name of fs.readdirSync(framesDir).filter((entry) => entry.endsWith('.frame'))) {
    try {
      const frame = JSON.parse(fs.readFileSync(path.join(framesDir, name), 'utf8'));
      const event = JSON.parse(Buffer.from(frame.canonical_event_bytes, 'base64').toString('utf8'));
      const scope = event?.payload?.scope ?? {};
      if ((scope.runId ?? scope.sessionId) !== sessionId) continue;
      const iteration = scope.iteration ?? event?.payload?.data?.record?.iteration;
      if (Number.isInteger(iteration)) framed.add(iteration);
    } catch {
      // An unreadable frame backs nothing.
    }
  }
  return framed;
}

function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  const members = Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`);
  return `{${members.join(',')}}`;
}

function chainHead(framesDir) {
  let sequence = 0;
  let recordHash = ZERO_DIGEST;
  const names = fs.readdirSync(framesDir).filter((entry) => entry.endsWith('.frame')).sort();
  for (const name of names) {
    try {
      const frame = JSON.parse(fs.readFileSync(path.join(framesDir, name), 'utf8'));
      if (Number.isInteger(frame.sequence) && frame.sequence > sequence && typeof frame.record_hash === 'string') {
        sequence = frame.sequence;
        recordHash = frame.record_hash;
      }
    } catch {
      // An unreadable frame does not extend the chain.
    }
  }
  return { sequence, recordHash };
}

function writeIterationFrames(loopType, statePath, framesDir, sessionId) {
  const iterations = new Set();
  for (const line of fs.readFileSync(statePath, 'utf8').split(/\r?\n/)) {
    try {
      const row = JSON.parse(line);
      if (row?.type === 'iteration' && Number.isInteger(row.iteration)) iterations.add(row.iteration);
    } catch {
      // Blank or partial lines are not rows.
    }
  }
  const framed = framedIterations(framesDir, sessionId);
  let { sequence, recordHash: prevRecordHash } = chainHead(framesDir);
  const ledgerId = path.basename(path.dirname(framesDir));
  for (const iteration of [...iterations].filter((value) => !framed.has(value)).sort((a, b) => a - b)) {
    sequence += 1;
    const event = iterationEvent(loopType, iteration, sessionId);
    const canonicalEventBytes = Buffer.from(JSON.stringify(event), 'utf8').toString('base64');
    const hashInput = {
      frame_version: 1,
      ledger_id: ledgerId,
      sequence,
      prev_record_hash: prevRecordHash,
      canonical_event_hash: createHash('sha256').update(canonicalJson(event), 'utf8').digest('hex'),
      authorization_ref: {},
      receipt: {},
      canonical_event_bytes: canonicalEventBytes,
    };
    const recordHash = createHash('sha256').update(canonicalJson(hashInput), 'utf8').digest('hex');
    const frame = { ...hashInput, record_hash: recordHash };
    fs.writeFileSync(path.join(framesDir, `${String(sequence).padStart(16, '0')}.frame`), JSON.stringify(frame), 'utf8');
    prevRecordHash = recordHash;
  }
}

function writeCompletedLineageState(lineageDir, loopTypes = ['research', 'review'], options = {}) {
  const sessionId = options.sessionId || discoverSessionId(lineageDir) || 'stub-session-unknown';
  for (const loopType of loopTypes) {
    const files = LOOP_FILES[loopType];
    if (!files) throw new Error(`unknown loop type ${loopType}`);
    fs.mkdirSync(lineageDir, { recursive: true });
    const statePath = path.join(lineageDir, files.stateLog);
    if (!fs.existsSync(statePath) || fs.statSync(statePath).size === 0) {
      appendRows(statePath, [
        { type: 'config', timestamp: new Date().toISOString() },
        { type: 'iteration', iteration: 1, run: 1, status: 'complete', timestamp: new Date().toISOString() },
      ]);
      // The salvage sweep fails a recorded iteration whose markdown is missing.
      const iterationsDir = path.join(lineageDir, 'iterations');
      fs.mkdirSync(iterationsDir, { recursive: true });
      const iterationPath = path.join(iterationsDir, 'iteration-001.md');
      if (!fs.existsSync(iterationPath)) fs.writeFileSync(iterationPath, '# Iteration 1\n', 'utf8');
    }
    appendRows(statePath, [
      { type: 'event', event: files.terminal, stopReason: 'converged', timestamp: new Date().toISOString() },
    ]);
    const framesDir = path.join(lineageDir, files.ledger, 'frames');
    fs.mkdirSync(framesDir, { recursive: true });
    writeIterationFrames(loopType, statePath, framesDir, sessionId);
  }
}

if (require.main === module) {
  const [lineageDir, ...loopTypes] = process.argv.slice(2);
  if (!lineageDir) {
    process.stderr.write('Usage: node completed-lineage-state.cjs <lineageDir> [research|review ...]\n');
    process.exit(2);
  }
  writeCompletedLineageState(lineageDir, loopTypes.length > 0 ? loopTypes : undefined);
}

module.exports = { writeCompletedLineageState };
