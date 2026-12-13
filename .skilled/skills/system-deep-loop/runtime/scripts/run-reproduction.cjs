#!/usr/bin/env node

// ───────────────────────────────────────────────────────────────────
// MODULE: Deep-Loop Reproduction Runner
// ───────────────────────────────────────────────────────────────────

// A reproduction is evidence a claim carries, so the command must never run in
// the tree under review: the runner copies the review target into a scratch
// directory under the run's artifact directory, runs the command there under a
// timeout, and reports whether the expected exit was observed. A command that
// never ran has no evidence either way, so it reports as not run rather than as
// reproduced or not reproduced.

'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const {
  assertKnownFlags,
} = require('./lib/cli-guards.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

// Every key this entrypoint reads from the parsed arguments. A flag missing here
// is treated as an unknown option, so this list is the accepted set.
const RUN_REPRODUCTION_FLAGS = ['artifactDir', 'findingId', 'target', 'command', 'expectedExit', 'timeoutMs', 'cwd'];
// A reproduction that hangs must not hold the self-check open, so a run past
// this window is recorded as not run instead of waited on.
const DEFAULT_TIMEOUT_MS = 120_000;
// The tail is evidence for a reader, not a transcript: one noisy command must not
// flood the claim row or the report it reaches.
const MAX_TAIL_CHARS = 800;
const MAX_OUTPUT_BYTES = 8 * 1024 * 1024;
const SHELL = '/bin/sh';
// The scratch copies of every finding live together under the artifact
// directory, one folder per finding, so a run leaves its copies in one place.
const SCRATCH_FOLDER = 'repro';
// A reproduction is a report, not a mutation, so a non-reproduced claim is still
// a successful run and an unusable input is the only condition that stops it.
const EXIT_ERROR = 2;
// An exit code is what the shell can report, so an expectation outside that range
// could never be met and fails as input instead of as a silent mismatch.
const MAX_EXPECTED_EXIT = 255;
// The finding id names one scratch folder, so it must not carry a path separator
// or a traversal segment that could escape the artifact directory.
const FINDING_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function inputError(message) {
  const err = new Error(message);
  err.code = 'INPUT_VALIDATION';
  return err;
}

function jsonOut(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

// Containment is decided on the resolved relative path, so a sibling whose name
// merely starts with the scratch root's name is still outside it.
function isInsideRoot(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

// stdout carries the assertion text and stderr the stack that explains it, so the
// tail keeps both and cuts the oldest characters when the pair runs long.
function tailOf(stdout, stderr) {
  const text = `${stdout || ''}\n${stderr || ''}`.trim();
  return text.length > MAX_TAIL_CHARS ? text.slice(-MAX_TAIL_CHARS) : text;
}

// The redaction rule belongs to the module that owns it. This runner only calls
// it when it is present, so a tree without that module stores the tail as the
// command wrote it rather than growing a second rule that could drift.
function redactTail(tail) {
  const modulePath = path.join(__dirname, '..', 'lib', 'deep-loop', 'secret-redaction.cjs');
  if (!fs.existsSync(modulePath)) return tail;
  try {
    const loaded = require(modulePath);
    const redact = [loaded?.redactSecrets, loaded?.redact, loaded]
      .find((candidate) => typeof candidate === 'function');
    if (!redact) return '';
    const redacted = redact(tail);
    return typeof redacted === 'string' ? redacted : '';
  } catch {
    // A module that cannot load or redact leaves the tail unproven, and an
    // unproven tail is withheld rather than stored raw.
    return '';
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

function scratchRootFor(artifactDir, findingId) {
  return path.join(artifactDir, SCRATCH_FOLDER, findingId);
}

function notRun(findingId, reason) {
  return {
    status: 'ok',
    findingId,
    reproductionStatus: 'not-run',
    reproductionObservedExit: null,
    reproductionTail: '',
    reason,
  };
}

// A review run keeps its artifact directory inside the review target, and the
// scratch root lives under that artifact directory, so the destination is inside
// the source. Node refuses that copy as a copy into itself before any filter
// runs, so the walk skips the destination subtree and copies the rest.
function copyTree(source, destination, skipRoots) {
  if (skipRoots.some((root) => isInsideRoot(root, source))) return;
  const stats = fs.lstatSync(source);
  if (stats.isSymbolicLink()) {
    fs.symlinkSync(fs.readlinkSync(source), destination);
    return;
  }
  if (stats.isDirectory()) {
    fs.mkdirSync(destination, { recursive: true });
    for (const entry of fs.readdirSync(source)) {
      copyTree(path.join(source, entry), path.join(destination, entry), skipRoots);
    }
    return;
  }
  // A socket or fifo cannot be copied as a file, so the scratch copy holds the
  // regular files a reproduction reads and leaves the rest of the tree behind.
  if (stats.isFile()) fs.copyFileSync(source, destination);
}

function copyTargetIntoScratch(target, artifactDir, scratchRoot) {
  fs.mkdirSync(path.dirname(scratchRoot), { recursive: true });
  // A copy left by an earlier attempt would let a file the target no longer has
  // answer this run, so every reproduction starts from the target as it stands.
  fs.rmSync(scratchRoot, { recursive: true, force: true });
  // The artifact directory is skipped unless the target itself lives inside it,
  // because the whole target would then sit in the skipped subtree. The scratch
  // folder is always skipped so no reproduction copies another finding's copy.
  const scratchHome = path.dirname(scratchRoot);
  const skipRoots = isInsideRoot(artifactDir, target)
    ? [scratchHome]
    : [artifactDir, scratchHome];
  copyTree(target, scratchRoot, skipRoots);
}

/** Runs a claim reproduction in a scratch copy of the review target and returns the `reproductionStatus`, the observed exit and a short tail. */
function runReproduction({
  artifactDir,
  findingId,
  target,
  command,
  expectedExit,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  cwd = null,
} = {}) {
  const scratchRoot = scratchRootFor(artifactDir, findingId);
  const workingDir = cwd ?? scratchRoot;
  // The guard sits before the copy and the spawn, so a caller that points the
  // command at the live tree gets a recorded refusal and nothing executes.
  if (!isInsideRoot(scratchRoot, workingDir)) {
    return notRun(findingId, 'working-directory-outside-scratch-root');
  }
  if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
    throw inputError(`--target must be an existing directory: ${target}`);
  }
  copyTargetIntoScratch(target, artifactDir, scratchRoot);

  const result = spawnSync(SHELL, ['-c', command], {
    cwd: workingDir,
    encoding: 'utf8',
    timeout: timeoutMs,
    killSignal: 'SIGKILL',
    maxBuffer: MAX_OUTPUT_BYTES,
  });

  // A command that never observed an exit — timed out, overflowed its captured
  // output, killed by a signal, or never started — cannot match the expected
  // exit, so it reports as not run rather than as not reproduced.
  if (result.error?.code === 'ETIMEDOUT') return notRun(findingId, 'reproduction-timeout');
  if (result.error?.code === 'ENOBUFS') return notRun(findingId, 'reproduction-output-overflow');
  if (result.signal) return notRun(findingId, 'reproduction-terminated-by-signal');
  if (result.error) return notRun(findingId, `reproduction-command-not-started: ${result.error.message}`);
  if (typeof result.status !== 'number') return notRun(findingId, 'reproduction-command-not-started');

  return {
    status: 'ok',
    findingId,
    reproductionStatus: result.status === expectedExit ? 'reproduced' : 'not-reproduced',
    reproductionObservedExit: result.status,
    reproductionTail: redactTail(tailOf(result.stdout, result.stderr)),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. CLI ENTRY
// ─────────────────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith('--')) throw inputError(`Unexpected positional argument: ${token}`);
    const key = token.slice(2).replace(/-([a-z])/gu, (_, letter) => letter.toUpperCase());
    const next = argv[index + 1];
    if (next === undefined || next.startsWith('--')) {
      args[key] = true;
    } else {
      args[key] = next;
      index += 1;
    }
  }
  return args;
}

function pathArg(args, key, flag) {
  const value = args[key];
  if (typeof value !== 'string' || value === '') throw inputError(`--${flag} requires a value`);
  return value;
}

function findingIdArg(args) {
  const value = pathArg(args, 'findingId', 'finding-id');
  if (!FINDING_ID_PATTERN.test(value)) {
    throw inputError(`--finding-id must be a single folder name: ${value}`);
  }
  return value;
}

function expectedExitArg(args) {
  const value = pathArg(args, 'expectedExit', 'expected-exit');
  const expectedExit = Number(value);
  if (!Number.isInteger(expectedExit) || expectedExit < 0 || expectedExit > MAX_EXPECTED_EXIT) {
    throw inputError(`--expected-exit must be an integer between 0 and ${MAX_EXPECTED_EXIT}: ${value}`);
  }
  return expectedExit;
}

function timeoutArg(args) {
  if (args.timeoutMs === undefined) return DEFAULT_TIMEOUT_MS;
  const value = pathArg(args, 'timeoutMs', 'timeout-ms');
  const timeoutMs = Number(value);
  if (!Number.isInteger(timeoutMs) || timeoutMs <= 0) {
    throw inputError(`--timeout-ms must be a positive integer: ${value}`);
  }
  return timeoutMs;
}

function reproductionRequest(args) {
  return {
    artifactDir: path.resolve(pathArg(args, 'artifactDir', 'artifact-dir')),
    findingId: findingIdArg(args),
    target: path.resolve(pathArg(args, 'target', 'target')),
    command: pathArg(args, 'command', 'command'),
    expectedExit: expectedExitArg(args),
    timeoutMs: timeoutArg(args),
    cwd: args.cwd === undefined ? null : path.resolve(pathArg(args, 'cwd', 'cwd')),
  };
}

/** Prints the reproduction outcome as one JSON object and returns 0, or prints a JSON error and returns `EXIT_ERROR` on a bad flag or input. */
function main(argv = process.argv.slice(2)) {
  try {
    const args = parseArgs(argv);
    assertKnownFlags(args, RUN_REPRODUCTION_FLAGS, inputError);
    jsonOut(runReproduction(reproductionRequest(args)));
    return 0;
  } catch (error) {
    jsonOut({ status: 'error', error: error instanceof Error ? error.message : String(error) });
    return EXIT_ERROR;
  }
}

if (require.main === module) {
  process.exitCode = main();
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  isInsideRoot,
  main,
  runReproduction,
  scratchRootFor,
  tailOf,
};
