#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Fan-Out Overhead Benchmark
// ───────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// The commit belongs to the checkout that owns this script, not the caller's cwd.
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..', '..', '..');
const FANOUT_RUN_PATH = path.join(__dirname, 'fanout-run.cjs');

const DEFAULT_WIDTHS = '1,2,4,8';
const DEFAULT_RUNS = 3;
const DEFAULT_STUB_LATENCY_MS = 250;
const MIN_WIDTH = 1;
const MAX_WIDTH = 8;
const STUB_BINARY_NAME = 'opencode';
const STUB_OPENCODE_VERSION = '2.3.2';
const STUB_EXECUTOR_KIND = 'cli-opencode';
const STUB_EXECUTOR_MODEL = 'opencode-go/glm-5.1';
const EVIDENCE_CLASS = 'fake-executor';
const REPORT_SCHEMA_VERSION = 1;
const UNKNOWN_LABEL = 'unknown';
const RECORDED_LABEL = 'recorded';
const LOG_PREFIX = '[bench-fanout-overhead]';
const SPEC_FOLDER = 'fanout-overhead-spec';
const LOOP_TYPE = 'research';
const GIT_COMMIT_PATTERN = /^[0-9a-f]{40}$/;
const EXIT_RUN_FAILED = 1;
const EXIT_USAGE = 2;

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function usage() {
  return [
    'Usage: node bench-fanout-overhead.cjs [--widths <csv>] [--runs <n>]',
    '       [--stub-latency-ms <ms>] [--out <file>] [--extra-path-first <dir>]',
    '       [--keep-temp]',
    '',
    'Runs fanout-run.cjs at each width with stub executor binaries leading PATH',
    'and writes a JSON report of wall time, lineage duration, contention and cost.',
    'The width 1 baseline always runs first, even when it is not listed.',
    'The run removes its temp root on exit, except for a report written into that root;',
    '--keep-temp keeps the whole root for inspection.',
    '--extra-path-first is a test hook that proves the PATH guard refuses to run.',
  ].join('\n');
}

function refuse(message) {
  process.stderr.write(`${LOG_PREFIX} ${message}\n`);
  process.exit(EXIT_USAGE);
}

function failRun(message, result) {
  process.stderr.write(`${LOG_PREFIX} ${message}\n`);
  const stderr = typeof result?.stderr === 'string' ? result.stderr.trim() : '';
  const stdout = typeof result?.stdout === 'string' ? result.stdout.trim() : '';
  if (stderr) process.stderr.write(`${stderr.slice(-4000)}\n`);
  if (stdout) process.stderr.write(`${stdout.slice(-4000)}\n`);
  process.exit(EXIT_RUN_FAILED);
}

function parseArgs(argv) {
  const options = {
    widths: DEFAULT_WIDTHS,
    runs: DEFAULT_RUNS,
    stubLatencyMs: DEFAULT_STUB_LATENCY_MS,
    out: null,
    extraPathFirst: null,
    keepTemp: false,
    help: false,
  };
  const flags = new Map([
    ['--widths', 'widths'],
    ['--runs', 'runs'],
    ['--stub-latency-ms', 'stubLatencyMs'],
    ['--out', 'out'],
    ['--extra-path-first', 'extraPathFirst'],
  ]);

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--help' || token === '-h') {
      options.help = true;
      continue;
    }
    if (token === '--keep-temp') {
      options.keepTemp = true;
      continue;
    }
    if (!token.startsWith('--')) {
      refuse(`unexpected argument: ${token}`);
    }
    const equalsIndex = token.indexOf('=');
    const flag = equalsIndex > 0 ? token.slice(0, equalsIndex) : token;
    const key = flags.get(flag);
    if (!key) refuse(`unknown option: ${flag}`);
    let value = equalsIndex > 0 ? token.slice(equalsIndex + 1) : argv[index + 1];
    if (equalsIndex < 0) {
      if (value === undefined || value.startsWith('--')) {
        refuse(`${flag} needs a value`);
      }
      index += 1;
    }
    if (value === '') refuse(`${flag} needs a value`);
    options[key] = value;
  }
  return options;
}

function parseWidths(raw) {
  const entries = raw.split(',').map((entry) => entry.trim()).filter(Boolean);
  if (entries.length === 0) refuse('--widths needs at least one width');
  const widths = new Set([MIN_WIDTH]);
  for (const entry of entries) {
    if (!/^\d+$/.test(entry)) refuse(`invalid --widths entry "${entry}": widths are whole numbers`);
    const width = Number(entry);
    if (width < MIN_WIDTH) {
      refuse(`invalid --widths entry "${entry}": concurrency: Too small: expected number to be >=${MIN_WIDTH}`);
    }
    if (width > MAX_WIDTH) {
      refuse(
        `invalid --widths entry "${entry}": concurrency: Too big: expected number to be <=${MAX_WIDTH}`
          + ` (the fan-out schema caps concurrency at ${MAX_WIDTH})`,
      );
    }
    widths.add(width);
  }
  return [...widths].sort((left, right) => left - right);
}

function parseRuns(raw) {
  if (!/^\d+$/.test(raw)) refuse(`--runs must be a whole number, got "${raw}"`);
  const runs = Number(raw);
  if (runs < 1) refuse('--runs must be at least 1');
  return runs;
}

function parseStubLatency(raw) {
  if (!/^\d+$/.test(raw)) refuse(`--stub-latency-ms must be a non-negative whole number, got "${raw}"`);
  return Number(raw);
}

function buildStubSource(latencyMs) {
  // The runner fulfils a lineage only when its state log holds an iteration and the
  // loop's terminal stop row, so the stub records that shape after its latency.
  return `#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const LATENCY_MS = ${latencyMs};
const VERSION = ${JSON.stringify(STUB_OPENCODE_VERSION)};
const STATE_ENV_KEYS = [
  'SPECKIT_OPENCODE_STATE_DIR',
  'SPECKIT_CLAUDE_CODE_STATE_DIR',
  'SPECKIT_DEEPSEEK_HARNESS_STATE_DIR',
];

if (process.argv[2] === '--version') {
  process.stdout.write(VERSION + '\\n');
  process.exit(0);
}

function lineageDirFromEnv() {
  for (const key of STATE_ENV_KEYS) {
    const value = process.env[key];
    if (value) return path.dirname(value);
  }
  return null;
}

function appendRows(filePath, rows) {
  fs.appendFileSync(filePath, rows.map((row) => JSON.stringify(row) + '\\n').join(''), 'utf8');
}

function writeCompletedResearchState(lineageDir) {
  const statePath = path.join(lineageDir, 'deep-research-state.jsonl');
  const now = new Date().toISOString();
  appendRows(statePath, [
    { type: 'config', timestamp: now },
    { type: 'iteration', iteration: 1, run: 1, status: 'complete', timestamp: now },
    { type: 'event', event: 'synthesis_complete', stopReason: 'converged', timestamp: now },
  ]);
  const iterationsDir = path.join(lineageDir, 'iterations');
  fs.mkdirSync(iterationsDir, { recursive: true });
  fs.writeFileSync(path.join(iterationsDir, 'iteration-001.md'), '# Iteration 1\\n', 'utf8');
  const framesDir = path.join(lineageDir, 'deep-research-ledger', 'frames');
  fs.mkdirSync(framesDir, { recursive: true });
  fs.writeFileSync(path.join(framesDir, 'stub.frame'), '', 'utf8');
}

setTimeout(() => {
  const lineageDir = lineageDirFromEnv();
  if (lineageDir) {
    fs.mkdirSync(lineageDir, { recursive: true });
    fs.writeFileSync(path.join(lineageDir, 'research.md'), 'ok\\n', 'utf8');
    fs.writeFileSync(path.join(lineageDir, 'review-report.md'), 'ok\\n', 'utf8');
    writeCompletedResearchState(lineageDir);
  }
  process.stdout.write('stub-done\\n');
  process.exit(0);
}, LATENCY_MS);
`;
}

function writeStub(stubDir, latencyMs) {
  fs.mkdirSync(stubDir, { recursive: true });
  const stubPath = path.join(stubDir, STUB_BINARY_NAME);
  fs.writeFileSync(stubPath, buildStubSource(latencyMs), { mode: 0o755 });
  return stubPath;
}

function buildChildEnv(stubDir, extraPathFirst) {
  const prefix = extraPathFirst ? [extraPathFirst, stubDir] : [stubDir];
  const inheritedPath = process.env.PATH ?? '';
  return {
    ...process.env,
    PATH: [...prefix, inheritedPath].filter(Boolean).join(path.delimiter),
  };
}

function assertStubLeadsPath(env, stubDir) {
  const [firstEntry = ''] = String(env.PATH ?? '').split(path.delimiter);
  if (path.resolve(firstEntry) === path.resolve(stubDir)) return;
  refuse(
    `refusing to spawn ${path.basename(FANOUT_RUN_PATH)}: the first PATH entry is "${firstEntry}", `
      + `not the stub executor directory "${stubDir}". This benchmark must never resolve a real `
      + 'executor; drop --extra-path-first or point it at the stub directory.',
  );
}

function buildFanoutConfig(width) {
  return {
    executors: Array.from({ length: width }, (_, index) => ({
      label: `stub-${index + 1}`,
      kind: STUB_EXECUTOR_KIND,
      model: STUB_EXECUTOR_MODEL,
      iterations: 1,
    })),
    concurrency: width,
    maxRetries: 0,
  };
}

function readJsonFile(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function readLedgerRecords(ledgerPath) {
  if (!fs.existsSync(ledgerPath)) return [];
  let content;
  try {
    content = fs.readFileSync(ledgerPath, 'utf8');
  } catch {
    return [];
  }
  const records = [];
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) records.push(parsed);
    } catch {
      // A torn row cannot contribute a duration or a contention count.
    }
  }
  return records;
}

function sumLineageDurationMs(records) {
  let total = 0;
  let counted = 0;
  for (const record of records) {
    if (record.event !== 'completed') continue;
    if (!Number.isFinite(record.duration_ms)) continue;
    total += record.duration_ms;
    counted += 1;
  }
  return counted > 0 ? total : null;
}

function readProviderCostUsd(summary) {
  const cost = summary?.provider_cost_usd;
  if (cost === null || typeof cost !== 'object') return null;
  return Number.isFinite(cost.total) ? cost.total : null;
}

function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

function summarizeValues(values) {
  const known = values.filter((value) => Number.isFinite(value));
  if (known.length === 0) return { median: null, min: null, max: null, spread: null };
  const min = Math.min(...known);
  const max = Math.max(...known);
  return { median: median(known), min, max, spread: max - min };
}

function summarizeProviderCost(samples) {
  const values = samples.map((sample) => sample.provider_cost_usd.value);
  if (values.length === 0 || !values.every((value) => Number.isFinite(value))) {
    return { value: null, label: UNKNOWN_LABEL };
  }
  return {
    value: Math.round(values.reduce((sum, value) => sum + value, 0) * 1e6) / 1e6,
    label: RECORDED_LABEL,
  };
}

function readGitCommit() {
  const result = spawnSync('git', ['rev-parse', 'HEAD'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  if (result.status !== 0) return null;
  const commit = result.stdout.trim();
  return GIT_COMMIT_PATTERN.test(commit) ? commit : null;
}

// The report is a run's only durable output, so a report written into the temp root
// outlives the cleanup while the stub binaries and the run trees do not.
function reportEntryToKeep(tempRoot, outPath) {
  if (!fs.existsSync(outPath)) return null;
  const relative = path.relative(tempRoot, outPath);
  if (relative === '' || path.isAbsolute(relative)) return null;
  if (relative === '..' || relative.startsWith(`..${path.sep}`)) return null;
  return path.join(tempRoot, relative.split(path.sep)[0]);
}

function removeTempRoot(tempRoot, outPath) {
  if (!fs.existsSync(tempRoot)) return;
  const keptEntry = reportEntryToKeep(tempRoot, outPath);
  for (const entry of fs.readdirSync(tempRoot)) {
    const entryPath = path.join(tempRoot, entry);
    if (entryPath === keptEntry) continue;
    fs.rmSync(entryPath, { recursive: true, force: true });
  }
  if (keptEntry === null) fs.rmSync(tempRoot, { recursive: true, force: true });
}

function registerTempRootCleanup(tempRoot, outPath, keepTemp) {
  if (keepTemp) return () => {};
  let cleared = false;
  const clear = () => {
    if (cleared) return;
    cleared = true;
    try {
      removeTempRoot(tempRoot, outPath);
    } catch (error) {
      // A leftover temp tree cannot invalidate a finished run, so the exit status stands;
      // the note keeps the surviving tree visible instead of silent.
      const message = error instanceof Error ? error.message : String(error);
      process.stderr.write(`${LOG_PREFIX} could not remove ${tempRoot}: ${message}\n`);
    }
  };
  // process.exit() from a refusal unwinds no stack, so the exit hook is the only handler
  // those paths reach.
  process.once('exit', clear);
  return clear;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

function runOnce({ width, runIndex, tempRoot, stubDir, childEnv }) {
  const artifactDir = path.join(tempRoot, SPEC_FOLDER, LOOP_TYPE, `width-${width}-run-${runIndex}`);
  assertStubLeadsPath(childEnv, stubDir);
  const startedAt = process.hrtime.bigint();
  const result = spawnSync(
    process.execPath,
    [
      FANOUT_RUN_PATH,
      '--spec-folder', SPEC_FOLDER,
      '--loop-type', LOOP_TYPE,
      '--fanout-config-json', JSON.stringify(buildFanoutConfig(width)),
      '--base-artifact-dir', artifactDir,
      // A one-lineage matrix is refused as a fan-out, and the baseline is exactly that
      // case; naming the lineage is the runner's supported single-lineage path.
      ...(width === MIN_WIDTH ? ['--only-lineage', 'stub-1'] : []),
    ],
    {
      cwd: tempRoot,
      env: childEnv,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  const wallMs = Math.round(Number(process.hrtime.bigint() - startedAt) / 1e6);
  if (result.error) failRun(`could not spawn ${FANOUT_RUN_PATH}: ${result.error.message}`, result);
  if (result.status !== 0) {
    failRun(`width ${width} run ${runIndex} exited with status ${result.status}`, result);
  }

  const summaryPath = path.join(artifactDir, 'orchestration-summary.json');
  const summary = readJsonFile(summaryPath);
  if (summary === null) {
    failRun(`width ${width} run ${runIndex} wrote no readable ${path.basename(summaryPath)}`);
  }
  const records = readLedgerRecords(path.join(artifactDir, 'orchestration-status.log'));
  const contentionCount = records.filter((record) => record.event === 'containment_git_contention').length;
  const lineageDurationMs = sumLineageDurationMs(records);
  const providerCostUsd = readProviderCostUsd(summary);

  return {
    run: runIndex,
    wall_ms: wallMs,
    lineage_duration_ms: lineageDurationMs,
    containment_git_contention_count: contentionCount,
    provider_cost_usd: {
      value: providerCostUsd,
      label: providerCostUsd === null ? UNKNOWN_LABEL : RECORDED_LABEL,
    },
  };
}

function buildWidthReport(width, samples, baselineMedian) {
  const wall = summarizeValues(samples.map((sample) => sample.wall_ms));
  const overheadRatio = width === MIN_WIDTH
    ? 1
    : (Number.isFinite(baselineMedian) && baselineMedian > 0 && Number.isFinite(wall.median)
      ? wall.median / baselineMedian
      : null);
  return {
    width,
    baseline: width === MIN_WIDTH,
    runs: samples,
    wall_ms: wall,
    lineage_duration_ms: summarizeValues(samples.map((sample) => sample.lineage_duration_ms)),
    overhead_ratio: overheadRatio,
    containment_git_contention_count: samples.reduce(
      (total, sample) => total + sample.containment_git_contention_count,
      0,
    ),
    provider_cost_usd: summarizeProviderCost(samples),
  };
}

function main(argv) {
  const options = parseArgs(argv);
  if (options.help) {
    process.stdout.write(`${usage()}\n`);
    return 0;
  }
  const widths = parseWidths(options.widths);
  const runs = parseRuns(options.runs);
  const stubLatencyMs = parseStubLatency(options.stubLatencyMs);
  const extraPathFirst = options.extraPathFirst === null ? null : path.resolve(options.extraPathFirst);

  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-fanout-overhead-'));
  const outPath = options.out === null
    ? path.join(tempRoot, 'fanout-overhead-report.json')
    : path.resolve(options.out);
  const clearTempRoot = registerTempRootCleanup(tempRoot, outPath, options.keepTemp);
  if (options.keepTemp) process.stdout.write(`${LOG_PREFIX} keeping the temp root: ${tempRoot}\n`);

  try {
    const stubDir = path.join(tempRoot, 'stub-bin');
    fs.mkdirSync(path.join(tempRoot, SPEC_FOLDER, LOOP_TYPE), { recursive: true });
    writeStub(stubDir, stubLatencyMs);
    const childEnv = buildChildEnv(stubDir, extraPathFirst);

    const widthReports = [];
    let baselineMedian = null;
    for (const width of widths) {
      const samples = [];
      for (let runIndex = 1; runIndex <= runs; runIndex += 1) {
        process.stdout.write(`${LOG_PREFIX} width ${width} run ${runIndex}/${runs}\n`);
        const sample = runOnce({ width, runIndex, tempRoot, stubDir, childEnv });
        const duration = sample.lineage_duration_ms === null
          ? UNKNOWN_LABEL
          : `${sample.lineage_duration_ms} ms`;
        process.stdout.write(
          `${LOG_PREFIX} width ${width} run ${runIndex} wall ${sample.wall_ms} ms, lineage duration ${duration}\n`,
        );
        samples.push(sample);
      }
      const widthReport = buildWidthReport(width, samples, baselineMedian);
      if (width === MIN_WIDTH) baselineMedian = widthReport.wall_ms.median;
      widthReports.push(widthReport);
    }

    const report = {
      schemaVersion: REPORT_SCHEMA_VERSION,
      evidenceClass: EVIDENCE_CLASS,
      generatedAt: new Date().toISOString(),
      gitCommit: readGitCommit(),
      stubLatencyMs,
      runsPerWidth: runs,
      widths: widthReports,
    };
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    process.stdout.write(`${LOG_PREFIX} report: ${outPath}\n`);
    return 0;
  } finally {
    clearTempRoot();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. CLI
// ─────────────────────────────────────────────────────────────────────────────

if (require.main === module) {
  try {
    process.exit(main(process.argv.slice(2)));
  } catch (error) {
    process.stderr.write(
      `${LOG_PREFIX} unexpected failure: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exit(EXIT_RUN_FAILED);
  }
}
