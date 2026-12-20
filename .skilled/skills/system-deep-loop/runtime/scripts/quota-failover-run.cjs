#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Quota Failover Run
// ───────────────────────────────────────────────────────────────────
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const { detectQuotaExhaustion, parseQuotaResetAt } = require('./lib/cli-guards.cjs');
const {
  applyContextBudget,
  formatNotSupportedWarnings,
} = require('./lib/context-budget.cjs');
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
  assertVibeKeychainSignIn,
  nativeVibeEnv,
  resolveVibeOperatorHome,
  vibeExportErrorText,
} = require('./lib/vibe-account-home.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const USAGE = 'usage: quota-failover-run.cjs <opencode|pi|vibe> [cli args...]';
const VIBE_KIND = 'cli-mistral-vibe';
// The channel a context budget reaches a failover attempt through, the same
// environment channel the pools file and the state file use.
const CONTEXT_BUDGET_ENV = 'DEEP_LOOP_CONTEXT_BUDGET';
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

// The context budget a failover attempt runs with, parsed from the environment.
// A missing or malformed value means no budget, never a guessed one.
function contextBudgetFromEnv(env) {
  const raw = env[CONTEXT_BUDGET_ENV];
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

// The env and args one attempt runs with: the pool's account and nothing that could
// carry the call to another one.
function attemptFor(executor, pool, args, env) {
  const childEnv = { ...env };
  // A context budget maps per executor kind; a control the kind cannot honor is
  // reported on stderr, never guessed.
  const budget = applyContextBudget(executor.kind, contextBudgetFromEnv(env));
  for (const warning of formatNotSupportedWarnings(budget)) {
    process.stderr.write(`${warning}\n`);
  }
  const withBudget = (attemptArgs, attemptEnv) => {
    if (budget.args.length === 0 && Object.keys(budget.env).length === 0) {
      return { args: attemptArgs, env: attemptEnv };
    }
    // Budget argv entries land just before the prompt the kind's dispatch shape
    // carries, or at the end when no prompt argument is identifiable.
    const promptIndex = promptArgIndex(executor, attemptArgs);
    const at = promptIndex === -1 ? attemptArgs.length : promptIndex;
    return {
      args: [...attemptArgs.slice(0, at), ...budget.args, ...attemptArgs.slice(at)],
      env: { ...attemptEnv, ...budget.env },
    };
  };
  if (executor.kind === 'cli-pi') {
    const agentDir = path.join(pool.dataHome, 'pi-agent');
    linkPiAgentDir(agentDir, env.PI_CODING_AGENT_DIR);
    childEnv.PI_CODING_AGENT_DIR = agentDir;
    return withBudget(args, childEnv);
  }
  if (pool.dataHome) {
    // Both would bill another account: the inherited key overrides the data home's
    // login, and without --standalone the background service answers with its own.
    delete childEnv.OPENCODE_API_KEY;
    childEnv.XDG_DATA_HOME = pool.dataHome;
  } else {
    childEnv.OPENCODE_API_KEY = env[pool.credentialEnv] ?? '';
  }
  return withBudget(args.includes('--standalone') ? args : ['--standalone', ...args], childEnv);
}

// Write handoff.md from a failed attempt's captured last state, so the next
// attempt continues from it instead of rerunning the bare prompt in a fresh
// session. Returns the path written, or null when no handoff could be written,
// which leaves the next attempt on the bare prompt.
function writeHandoff({ executor, pool, attempt, model, env }) {
  const stateFile = resolveQuotaStateFile(env);
  const directory = stateFile ? path.dirname(stateFile) : os.tmpdir();
  const handoffPath = path.join(directory, 'handoff.md');
  const lines = [
    '# Quota failover handoff',
    '',
    `- executor: ${executor.binary} (${executor.kind})`,
    `- pool: ${pool.id}`,
    ...(model ? [`- model: ${model}`] : []),
    `- exit code: ${attempt.code}`,
    `- at: ${new Date().toISOString()}`,
    '',
    '## Last output (stdout tail)',
    '',
    attempt.stdout || '(no stdout captured)',
    '',
    '## Last errors (stderr tail)',
    '',
    attempt.stderr || '(no stderr captured)',
    '',
  ];
  try {
    fs.writeFileSync(handoffPath, lines.join('\n'), 'utf8');
  } catch {
    return null;
  }
  return handoffPath;
}

// The preamble that starts the next attempt by reading the handoff file.
function handoffPreamble(handoffPath) {
  return `Read ${handoffPath} first: it records the previous attempt's last state after its account hit a usage limit. Continue the work from there instead of starting over.`;
}

// The index of the prompt argument a failover call carries, per the kind's
// dispatch shape: an opencode run message is its trailing positional, and a pi
// call carries its prompt right after -p when a value stands there, else as its
// trailing positional. Returns -1 when no prompt argument is identifiable.
function promptArgIndex(executor, args) {
  if (executor.kind === 'cli-pi') {
    const pIndex = args.indexOf('-p');
    if (pIndex !== -1 && pIndex + 1 < args.length && !args[pIndex + 1].startsWith('-')) {
      return pIndex + 1;
    }
  }
  const last = args.length - 1;
  return last >= 0 && typeof args[last] === 'string' && args[last] !== '' && !args[last].startsWith('-')
    ? last
    : -1;
}

// Prepend a preamble to the prompt a call carries. The argv prompt takes the
// preamble on one line, because call logs record argv line by line; a stdin
// prompt takes it as its own paragraph. Returns the args and stdin unchanged
// when no prompt is identifiable, which leaves the attempt on the bare prompt.
function prependToPrompt(executor, args, stdinBuffer, preamble) {
  const index = promptArgIndex(executor, args);
  if (index !== -1) {
    const next = [...args];
    next[index] = `${preamble} ${next[index]}`;
    return { args: next, stdinBuffer };
  }
  if (stdinBuffer !== null && stdinBuffer.length > 0) {
    return { args, stdinBuffer: Buffer.concat([Buffer.from(`${preamble}\n\n`, 'utf8'), stdinBuffer]) };
  }
  return { args, stdinBuffer };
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

// One Vibe call on the shared macOS Keychain sign-in: run in the caller's disposable home
// without token-store switches or a shell provider key, and end the call with a clear
// message when the plan limit is reached.
async function runVibeCall(executor, args, env, stdinBuffer) {
  const runHome = env.VIBE_HOME && String(env.VIBE_HOME).trim()
    ? path.resolve(String(env.VIBE_HOME))
    : '';
  const operatorHome = path.resolve(resolveVibeOperatorHome(env));
  if (!runHome) {
    process.stderr.write(`${LOG_PREFIX} a vibe run needs its own disposable VIBE_HOME\n`);
    return 2;
  }
  if (runHome === operatorHome) {
    process.stderr.write(`${LOG_PREFIX} a vibe run needs its own disposable VIBE_HOME, not its native home\n`);
    return 2;
  }
  const childEnv = nativeVibeEnv(env, runHome);
  try {
    assertVibeKeychainSignIn(childEnv);
  } catch (error) {
    process.stderr.write(`${LOG_PREFIX} ${error.message}\n`);
    return 2;
  }
  const startedMs = Date.now();
  const result = await runAttempt(executor.binary, args, childEnv, stdinBuffer);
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
        + '(sign in again with vibe --setup when the plan resets)\n',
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
 * the next declared account when one reports its usage limit. A Vibe call runs on the
 * shared keychain sign-in instead and ends on a usage limit without rotating accounts.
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
  // Set once an attempt fails on its usage limit and a handoff was written from
  // its last state; the next attempt then starts by reading that handoff.
  let handoff = null;
  for (const [position, pool] of ordered.entries()) {
    const attempt = attemptFor(executor, pool, args, env);
    const prompted = handoff
      ? prependToPrompt(executor, attempt.args, stdinBuffer, handoff)
      : { args: attempt.args, stdinBuffer };
    last = await runAttempt(executor.binary, prompted.args, attempt.env, prompted.stdinBuffer);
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
    if (next) {
      const handoffPath = writeHandoff({ executor, pool, attempt: last, model, env });
      handoff = handoffPath ? handoffPreamble(handoffPath) : null;
      if (!handoffPath) {
        process.stderr.write(`${LOG_PREFIX} no handoff could be written; the next attempt reruns the bare prompt\n`);
      }
    }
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

module.exports = { main, attemptFor, writeHandoff, prependToPrompt, promptArgIndex, contextBudgetFromEnv };

if (require.main === module) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error) => {
      process.stderr.write(`${LOG_PREFIX} ${error.message}\n`);
      process.exit(2);
    },
  );
}
