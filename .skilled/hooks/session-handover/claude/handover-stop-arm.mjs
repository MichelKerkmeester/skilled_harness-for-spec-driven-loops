// ───────────────────────────────────────────────────────────────────
// MODULE: Claude Session Stop Arm
// ───────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { readStdin, parseJsonFailOpen } from '../../shared/hook-adapter-shared.cjs';
import { isHookEnabled } from '../../shared/hook-flags.mjs';
import {
  arm,
  appendLog,
  armableRecord,
  dropNestedLoop,
  isEntrypoint,
  markDeferred,
  readRelaunchFile,
  resolveKillerTarget,
} from '../lib/relaunch-core.cjs';
import nudge from '../lib/nudge.cjs';
import { readClaudeUltracode } from '../lib/context-usage.cjs';

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const CONCERN = 'session-handover';
const KILLER_PATH = path.join(
  path.dirname(fileURLToPath(import.meta.url)), '..', 'lib', 'killer.cjs',
);

// Claude starts a monitor on every artifact page a session publishes, so a comment on the page
// can wake the session, and lists that monitor among the session's background tasks. It never
// finishes and runs no work a hop would cut short, so counting it would park the hop for the
// rest of the session. A monitor the session started itself carries the command or the MCP
// tool it runs, so only a monitor with neither and the artifact description is skipped.
const ARTIFACT_WATCH_DESCRIPTION = 'live updates for artifact ';

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function done() {
  process.exit(0);
}

// The label reaches the log and the terminal notice, so it keeps only plain label characters
// and a bounded length. A task without a usable label still counts as running work, as
// `unknown`.
function taskType(task) {
  const label = typeof task?.type === 'string'
    ? task.type.replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 64)
    : '';
  return label === '' ? 'unknown' : label;
}

function isArtifactWatch(task) {
  return task?.type === 'monitor'
    && task.command == null
    && task.server == null
    && task.tool == null
    && typeof task.description === 'string'
    && task.description.startsWith(ARTIFACT_WATCH_DESCRIPTION);
}

function taskTypes(tasks, separator) {
  return [...new Set(tasks.map(taskType))].join(separator);
}

// Logging is best-effort: a state-dir failure must never break the hook.
function logEvent(event, fields, env) {
  try {
    appendLog(event, fields, env);
  } catch {}
}

// A Stop that leaves a record pending marks it, so a prompt the operator sends while the
// record waits withdraws it. Without the mark the record would refuse every question
// until a later Stop armed it or the operator ran cancel.
function markParked(loopId, env) {
  try {
    markDeferred({ loopId, env });
  } catch (error) {
    logEvent('stop-arm-error', { stage: 'defer', loopId, message: error.message }, env);
  }
}

// The killer supervises a dying session, so it must outlive this hook process.
async function spawnKiller(loopId, targetPid, transcriptPath, env, spawnProcess) {
  try {
    const child = spawnProcess(
      process.execPath,
      [KILLER_PATH, '--loop-id', loopId, '--target-pid', targetPid, '--transcript', transcriptPath],
      { detached: true, stdio: 'ignore', env },
    );
    if (typeof child?.once !== 'function') {
      child.unref();
      return;
    }
    const started = await new Promise((resolve) => {
      child.once('error', (error) => {
        logEvent('stop-arm-error', { stage: 'spawn', loopId, message: error.message }, env);
        resolve(false);
      });
      child.once('spawn', () => resolve(true));
    });
    if (started) child.unref();
  } catch (error) {
    logEvent('stop-arm-error', { stage: 'spawn', loopId, message: error.message }, env);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Arm this session's relaunch record at Stop and start the killer that ends the session.
 *
 * @param {Object} payload - Parsed Claude Stop payload.
 * @param {Object} [dependencies] - Seams for tests.
 * @param {NodeJS.ProcessEnv} [dependencies.env=process.env] - Runtime environment.
 * @param {number} [dependencies.pid=process.pid] - Pid the loop-child walk climbs from.
 * @param {string} [dependencies.processTable] - `pid ppid` pairs; the live table when omitted.
 * @param {Function} [dependencies.spawn] - Spawns the killer; child_process.spawn when omitted.
 * @param {Function} [dependencies.write] - Writes an operator notice; process.stdout.write when omitted.
 * @returns {Promise<Object|null>} The armed record, or null when nothing was armed.
 */
async function armPendingRecord(payload, dependencies = {}) {
  const env = dependencies.env || process.env;
  // A runtime started from this loop session's shell inherits the loop variables, so it
  // must act as a session outside the loop.
  dropNestedLoop(env);
  const loopId = env.SKILLED_LOOP_ID;
  if (!loopId) return null;

  let record;
  try {
    record = readRelaunchFile(loopId, env);
  } catch (error) {
    logEvent('stop-arm-error', { stage: 'read', loopId, message: error.message }, env);
    return null;
  }
  const sessionId = payload?.session_id;
  if (!armableRecord(record, { loopId, sessionId, runtime: 'claude', env }).armable) return null;

  // Session-scoped crons end with the session the hop replaces, so the log keeps how many
  // were in flight once the hop became possible. Only the count is written: the list
  // reaches the operator through the note `prepare` validated before this Stop ran.
  const sessionCrons = payload.session_crons;
  if (Array.isArray(sessionCrons) && sessionCrons.length > 0) {
    logEvent('session-crons', {
      loopId,
      sessionId: record.sessionId,
      crons: sessionCrons.length,
    }, env);
  }

  // The killer watches the transcript for idleness, so a payload without its path cannot
  // arm: the record keeps its pending status and gains a deferral mark that lets a prompt
  // withdraw it, and a Stop with no typed prompt tries again. The prompt that withdraws the
  // record cannot tell this cause from the other stamping paths, so the notice prints here,
  // where the cause is known. Arming instead would strand an armed record with no killer
  // watching it.
  if (typeof payload.transcript_path !== 'string' || !payload.transcript_path) {
    logEvent('missing-transcript-path', { loopId, sessionId: record.sessionId }, env);
    markParked(loopId, env);
    // As with the background-task notice, `systemMessage` without a `decision` key is
    // shown to the operator while the turn still ends.
    try {
      const write = dependencies.write || ((text) => process.stdout.write(text));
      write(`${JSON.stringify({
        systemMessage: 'Session handover could not arm the hop because this Stop carried no transcript path. '
          + 'Your next prompt withdraws the hand-over, and a later Stop that carries the '
          + 'path arms it instead.',
      })}\n`);
    } catch (error) {
      logEvent('stop-arm-error', { stage: 'notice', loopId, message: error.message }, env);
    }
    return null;
  }

  // Live background work would be killed mid-run, so the record stays as it is and
  // the next Stop retries once the tasks have drained. An armed record reaches here
  // only when its killer has died, and a fresh killer would end the same live work.
  const backgroundTasks = Array.isArray(payload.background_tasks) ? payload.background_tasks : [];
  const runningWork = backgroundTasks.filter((task) => !isArtifactWatch(task));
  if (runningWork.length > 0) {
    // The types name what holds the hop, so a stalled hand-over can be traced from the log.
    logEvent('deferred-background-tasks', {
      loopId,
      sessionId: record.sessionId,
      tasks: runningWork.length,
      types: taskTypes(runningWork, ','),
    }, env);
    markParked(loopId, env);
    // A deferred hop is otherwise silent, so the operator cannot tell the session is
    // parked or how to call it off. The notice carries `systemMessage` and never a
    // `decision` key: Claude shows it and still ends the turn instead of continuing it.
    try {
      const tasks = runningWork.length;
      const write = dependencies.write || ((text) => process.stdout.write(text));
      write(`${JSON.stringify({
        systemMessage: `Session handover is waiting on ${tasks} background `
          + `task${tasks === 1 ? '' : 's'} (${taskTypes(runningWork, ', ')}); the hop goes `
          + 'ahead at the first Stop after they finish. Send a prompt or run '
          + `\`${nudge.CLI_COMMAND} cancel\` `
          + 'to call it off.',
      })}\n`);
    } catch (error) {
      logEvent('stop-arm-error', { stage: 'notice', loopId, message: error.message }, env);
    }
    return null;
  }

  // The hook runs under a `bash -c` shell, so its parent is no stable target. CLAUDE_PID
  // is kept while it names a process below the loop; otherwise the walk finds the loop's
  // direct child. Resolving before arming leaves the record pending when neither exists.
  const targetPid = resolveKillerTarget(loopId, {
    preferredPid: env.CLAUDE_PID,
    pid: dependencies.pid ?? process.pid,
    processTable: dependencies.processTable,
  });
  if (targetPid === null) {
    logEvent('stop-arm-error', { stage: 'target-pid', loopId }, env);
    markParked(loopId, env);
    // No later Stop and no prompt can recover the cause by then: the next prompt only
    // withdraws the stamped record. The cause is known here, so the notice prints at the
    // Stop and names what the operator can do.
    try {
      const write = dependencies.write || ((text) => process.stdout.write(text));
      write(`${JSON.stringify({
        systemMessage: 'Session handover could not arm the hop because this Stop found no session process '
          + 'below the loop. Your next prompt withdraws the hand-over, and a later Stop tries again.',
      })}\n`);
    } catch (error) {
      logEvent('stop-arm-error', { stage: 'notice', loopId, message: error.message }, env);
    }
    return null;
  }

  let armed;
  try {
    // The CLI's help has no spelling for the default mode, so only a value the payload
    // actually named is stamped; an absent or empty one leaves the record untouched.
    const permissionMode = payload.permission_mode;
    // The payload does not name ultracode, so the transcript is read again here: a parked
    // record can wait long after prepare, and the operator may have switched it meanwhile.
    const ultracode = readClaudeUltracode(payload.transcript_path);
    armed = arm({
      loopId,
      cwd: payload.cwd || process.cwd(),
      settings: {
        ...(typeof permissionMode === 'string' && permissionMode !== '' ? { permissionMode } : {}),
        ...(ultracode === null ? {} : { ultracode }),
      },
      env,
    });
  } catch (error) {
    logEvent('stop-arm-error', { stage: 'arm', loopId, message: error.message }, env);
    markParked(loopId, env);
    // The arm error is gone before the next prompt can read it, and that prompt only
    // withdraws the stamped record, so the notice prints here while the cause is known.
    try {
      const write = dependencies.write || ((text) => process.stdout.write(text));
      write(`${JSON.stringify({
        systemMessage: 'Session handover could not arm the hop because arming the record failed. '
          + 'Your next prompt withdraws the hand-over, and a later Stop tries again.',
      })}\n`);
    } catch (noticeError) {
      logEvent('stop-arm-error', { stage: 'notice', loopId, message: noticeError.message }, env);
    }
    return null;
  }
  // An arm that returns no armed record found none it could arm, so nothing is left pending.
  if (armed === null || armed.status !== 'armed') return null;

  // The artifact watches end with the session this hop replaces, so the log records how many
  // the armed hop goes ahead past.
  const subscriptions = backgroundTasks.filter(isArtifactWatch);
  if (subscriptions.length > 0) {
    logEvent('subscription-tasks', {
      loopId,
      sessionId: record.sessionId,
      tasks: subscriptions.length,
      types: taskTypes(subscriptions, ','),
    }, env);
  }

  await spawnKiller(
    loopId,
    String(targetPid),
    payload.transcript_path,
    env,
    dependencies.spawn || spawn,
  );
  return armed;
}

async function main() {
  let enabled = false;
  try {
    enabled = isHookEnabled(CONCERN, undefined, undefined, { runtime: 'claude' });
  } catch {}
  if (!enabled) return done();

  const payload = parseJsonFailOpen(await readStdin());
  if (payload === null || typeof payload !== 'object') return done();

  await armPendingRecord(payload);
  return done();
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. ENTRYPOINT
// ─────────────────────────────────────────────────────────────────────────────

if (isEntrypoint(import.meta.url)) main().catch(done);

export { armPendingRecord };
