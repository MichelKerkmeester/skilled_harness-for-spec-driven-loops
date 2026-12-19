#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Quota Failover Run
// ───────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const { detectQuotaExhaustion, parseQuotaResetAt } = require('./lib/cli-guards.cjs');
const {
  createQuotaAccountState,
  exhaustedUntilMs,
  resolveQuotaStateFile,
} = require('./lib/quota-account-state.cjs');
const {
  accountKeyOf,
  buildQuotaPoolRegistry,
  linkPiAgentDir,
  resolveQuotaPoolsSource,
} = require('./lib/quota-pool-registry.cjs');
const {
  copyBackIfNewer,
  nativeVibeEnv,
  resolveVibeNativeHome,
  seedVibeHome,
  vibeExportErrorText,
} = require('./lib/vibe-account-home.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const USAGE = 'usage: quota-failover-run.cjs <opencode|pi|vibe> [cli args...]';
const VIBE_KIND = 'cli-mistral-vibe';
const EXECUTORS = Object.freeze({
  opencode: Object.freeze({ binary: 'opencode', kind: 'cli-opencode' }),
  pi: Object.freeze({ binary: 'pi', kind: 'cli-pi' }),
  vibe: Object.freeze({ binary: 'vibe', kind: VIBE_KIND }),
});
// Only the tail of each stream is kept for the limit check; the full output still
// streams through to the caller.
const TAIL_BYTES = 64 * 1024;
const LOG_PREFIX = '[quota-failover]';

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function flagValue(args, flag) {
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === flag && i + 1 < args.length) return args[i + 1];
    if (args[i].startsWith(`${flag}=`)) return args[i].slice(flag.length + 1);
  }
  return null;
}

// The export record Vibe wrote for this attempt, or null. A record older than the attempt
// belongs to an earlier run in the same output folder and says nothing about this one.
function readVibeExport(args, sinceMs) {
  const outputDir = flagValue(args, '--output-dir');
  if (!outputDir) return null;
  const exportPath = path.join(outputDir, 'export.json');
  try {
    if (fs.statSync(exportPath).mtimeMs < sinceMs) return null;
    return JSON.parse(fs.readFileSync(exportPath, 'utf8'));
  } catch {
    return null;
  }
}

function modelOf(args) {
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if ((arg === '-m' || arg === '--model') && i + 1 < args.length) return args[i + 1];
    if (arg.startsWith('--model=')) return arg.slice('--model='.length);
  }
  return null;
}

// OpenCode names a reasoning variant after `#`; the pool names the model alone.
function baseModel(model) {
  return model.split('#')[0];
}

function readStdinIfPiped() {
  if (process.stdin.isTTY) return null;
  try {
    return fs.readFileSync(0);
  } catch {
    return null;
  }
}

function appendTail(tail, chunk) {
  const next = Buffer.concat([tail, chunk]);
  return next.length > TAIL_BYTES ? next.subarray(next.length - TAIL_BYTES) : next;
}

// The env and args one attempt runs with: the pool's account and nothing that could
// carry the call to another one.
function attemptFor(executor, pool, args, env) {
  const childEnv = { ...env };
  if (executor.kind === 'cli-pi') {
    const agentDir = path.join(pool.dataHome, 'pi-agent');
    linkPiAgentDir(agentDir, env.PI_CODING_AGENT_DIR);
    childEnv.PI_CODING_AGENT_DIR = agentDir;
    return { args, env: childEnv };
  }
  if (pool.dataHome) {
    // Both would bill another account: the inherited key overrides the data home's
    // login, and without --standalone the background service answers with its own.
    delete childEnv.OPENCODE_API_KEY;
    childEnv.XDG_DATA_HOME = pool.dataHome;
  } else {
    childEnv.OPENCODE_API_KEY = env[pool.credentialEnv] ?? '';
  }
  return { args: args.includes('--standalone') ? args : ['--standalone', ...args], env: childEnv };
}

function runAttempt(binary, args, env, stdinBuffer) {
  return new Promise((resolve) => {
    const child = spawn(binary, args, {
      env,
      stdio: [stdinBuffer === null ? 'inherit' : 'pipe', 'pipe', 'pipe'],
    });
    let stdoutTail = Buffer.alloc(0);
    let stderrTail = Buffer.alloc(0);
    child.stdout.on('data', (chunk) => {
      process.stdout.write(chunk);
      stdoutTail = appendTail(stdoutTail, chunk);
    });
    child.stderr.on('data', (chunk) => {
      process.stderr.write(chunk);
      stderrTail = appendTail(stderrTail, chunk);
    });
    if (stdinBuffer !== null) child.stdin.end(stdinBuffer);
    const forward = (signal) => child.kill(signal);
    process.on('SIGINT', forward);
    process.on('SIGTERM', forward);
    const settle = (code, spawnError) => {
      process.off('SIGINT', forward);
      process.off('SIGTERM', forward);
      resolve({
        code,
        spawnError,
        stdout: stdoutTail.toString('utf8'),
        stderr: stderrTail.toString('utf8'),
      });
    };
    child.on('error', (error) => settle(127, error));
    child.on('close', (code, signal) => settle(code ?? (signal ? 128 : 1), null));
  });
}

// One Vibe call on the one native account: seed the caller's disposable home from ~/.vibe,
// run in file-store mode without a shell provider key, copy a newer token back and end the
// call with a clear message when the plan limit is reached.
async function runVibeCall(executor, args, env, stdinBuffer) {
  const runHome = env.VIBE_HOME && String(env.VIBE_HOME).trim()
    ? path.resolve(String(env.VIBE_HOME))
    : '';
  const nativeHome = path.resolve(resolveVibeNativeHome(env));
  if (!runHome) {
    process.stderr.write(`${LOG_PREFIX} a vibe run needs its own disposable VIBE_HOME\n`);
    return 2;
  }
  if (runHome === nativeHome) {
    process.stderr.write(`${LOG_PREFIX} a vibe run needs its own disposable VIBE_HOME, not its native home\n`);
    return 2;
  }
  let childEnv;
  try {
    seedVibeHome(nativeHome, runHome);
    childEnv = nativeVibeEnv(env, runHome);
  } catch (error) {
    process.stderr.write(`${LOG_PREFIX} ${error.message}\n`);
    return 2;
  }
  const startedMs = Date.now();
  const result = await runAttempt(executor.binary, args, childEnv, stdinBuffer);
  try {
    copyBackIfNewer(runHome, nativeHome);
  } catch (error) {
    process.stderr.write(`${LOG_PREFIX} vibe sign-in not copied back to the native home: ${error.message}\n`);
  }
  if (result.spawnError) {
    process.stderr.write(`${LOG_PREFIX} cannot run ${executor.binary}: ${result.spawnError.message}\n`);
    return result.code;
  }
  // Vibe can exit 0 after a run that did not finish, so only its export record names
  // the outcome.
  const vibeExport = readVibeExport(args, startedMs);
  if (result.code === 0) {
    if (!flagValue(args, '--output-dir')) {
      process.stderr.write(`${LOG_PREFIX} cannot read the vibe outcome without --output-dir; trusting exit 0\n`);
      return 0;
    }
    const finished = vibeExport
      && typeof vibeExport === 'object'
      && Number.isInteger(vibeExport.exit_code)
      && vibeExport.exit_code === 0
      && (vibeExport.outcome === undefined || vibeExport.outcome === 'finished');
    if (finished) return 0;
  }
  // Vibe names how a headless run ended in its export record, so its error joins stderr.
  const vibeText = vibeExportErrorText(vibeExport);
  const refusalStderr = vibeText ? `${result.stderr}\n${vibeText}` : result.stderr;
  const exhaustion = detectQuotaExhaustion(refusalStderr, result.code === 0 ? '' : result.stdout);
  if (exhaustion && exhaustion.kind === 'quota') {
    process.stderr.write(
      `${LOG_PREFIX} vibe usage limit reached, ending the run without account rotation `
        + '(sign in again with VIBE_TOKEN_STORE=file vibe --setup when the plan resets)\n',
    );
    return result.code !== 0 ? result.code : 1;
  }
  if (result.code === 0) {
    const exportExit = vibeExport && Number.isInteger(vibeExport.exit_code) ? vibeExport.exit_code : null;
    return exportExit !== null && exportExit !== 0 ? exportExit : 1;
  }
  return result.code;
}

// Accounts not known to be exhausted go first, in declared order. When every account is
// marked, the one whose hold ends first gets one try, since a mark can be stale.
function orderCandidates(candidates, registry, state) {
  const fresh = candidates.filter((pool) => !registry.isPoolExhausted(pool));
  if (fresh.length > 0) return fresh;
  const untilOf = (pool) => state.untilOf(accountKeyOf(pool)) ?? 0;
  return [...candidates].sort((a, b) => untilOf(a) - untilOf(b)).slice(0, 1);
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Run one OpenCode or pi call on the first declared account with quota left, moving to
 * the next declared account when one reports its usage limit. A Vibe call runs on the one
 * native sign-in instead and ends on a usage limit without rotating accounts.
 *
 * A model no pool declares runs unchanged. Output streams through as it arrives, so a
 * call that fails on its limit part-way has already printed what it printed before the
 * retry.
 *
 * @param {string[]} argv - `<opencode|pi|vibe>` then the CLI's own args.
 * @param {Object} [env] - Environment for pools, the native Vibe home and the child.
 * @returns {Promise<number>} The exit code to leave with.
 */
async function main(argv, env = process.env) {
  const [executorName, ...args] = argv;
  const executor = EXECUTORS[executorName];
  if (!executor) {
    process.stderr.write(`${USAGE}\n`);
    return 2;
  }
  const stdinBuffer = readStdinIfPiped();
  if (executor.kind === VIBE_KIND) {
    return runVibeCall(executor, args, env, stdinBuffer);
  }
  const model = modelOf(args);

  let registry = null;
  let state = null;
  if (model) {
    state = createQuotaAccountState({ filePath: resolveQuotaStateFile(env) });
    const source = resolveQuotaPoolsSource(null, env);
    registry = buildQuotaPoolRegistry(source.pools, { accountState: state });
  }
  const candidates = registry ? registry.poolsForModel(baseModel(model), executor.kind) : [];
  if (candidates.length === 0) {
    const plain = await runAttempt(executor.binary, args, env, stdinBuffer);
    if (plain.spawnError) process.stderr.write(`${LOG_PREFIX} cannot run ${executor.binary}: ${plain.spawnError.message}\n`);
    return plain.code;
  }

  const ordered = orderCandidates(candidates, registry, state);
  let last = null;
  for (const [position, pool] of ordered.entries()) {
    const attempt = attemptFor(executor, pool, args, env);
    last = await runAttempt(executor.binary, attempt.args, attempt.env, stdinBuffer);
    if (last.spawnError) {
      process.stderr.write(`${LOG_PREFIX} cannot run ${executor.binary}: ${last.spawnError.message}\n`);
      return last.code;
    }
    // Pi's exit code is no availability signal, so a clean pi exit still has its stderr
    // read. A clean OpenCode exit is trusted: its answer text may quote a limit message.
    if (last.code === 0 && executor.kind !== 'cli-pi') return 0;
    const exhaustion = detectQuotaExhaustion(last.stderr, last.code === 0 ? '' : last.stdout);
    if (last.code === 0 && (!exhaustion || exhaustion.kind !== 'quota')) return 0;
    if (!exhaustion || exhaustion.kind !== 'quota') return last.code;
    const nowMs = Date.now();
    const untilMs = exhaustedUntilMs({
      resetAtMs: parseQuotaResetAt(last.stderr, last.stdout, nowMs),
      text: `${last.stderr}\n${last.stdout}`,
      nowMs,
    });
    registry.markPoolExhausted(pool, untilMs);
    const next = ordered[position + 1];
    process.stderr.write(
      `${LOG_PREFIX} ${pool.id} hit its usage limit; skipped until ${new Date(untilMs).toISOString()}`
        + `${next ? `; retrying on ${next.id}` : ''}\n`,
    );
  }
  process.stderr.write(`${LOG_PREFIX} no account with quota left for ${baseModel(model)}\n`);
  return last ? last.code : 1;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = { main };

if (require.main === module) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error) => {
      process.stderr.write(`${LOG_PREFIX} ${error.message}\n`);
      process.exit(2);
    },
  );
}
