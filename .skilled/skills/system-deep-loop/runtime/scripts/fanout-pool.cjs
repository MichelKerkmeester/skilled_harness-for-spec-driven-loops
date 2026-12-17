// ───────────────────────────────────────────────────────────────────
// MODULE: Deep-Loop Fan-Out Worker Pool
// ───────────────────────────────────────────────────────────────────

'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const path = require('node:path');
const { classifyLineageFailure } = require('./lib/cli-guards.cjs');
const { QUOTA_ACTIONS, decideQuotaAction, isQuotaFamilyClass } = require('./lib/quota-recovery.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const LAG_CEILING_ACTION_ABORT_REQUEUE = 'abort-requeue';
const WAVE_ASSIGNMENT_MODEL = 'wave';
const WAVE_PLANNER_STATUS_DORMANT = 'dormant';
const WAVE_PLANNER_DORMANT_MESSAGE = 'wave planner is dormant until conflict-safety substrate is available';
const POST_EXIT_ORPHAN_REASON = 'orphaned_after_subprocess_exit';
// One literal shared by the emitting CLI and the pool that counts it, so the two cannot drift.
const CONTAINMENT_ADVISORY_STATUS = 'completed_with_containment_advisory';
const DEFAULT_PRIORITY_AGE_UP_MS = 600000;
const UNSET_PRIORITY_RANK = 5;
const MAX_PRIORITY = 9;
// A worker that answers every attempt with `preempted` never advances, and each requeue
// resets the stall clock, so without a cap neither the queue nor the stall detector would
// ever end its turn. Past this many requeues the attempt settles rejected instead.
const MAX_PREEMPT_REQUEUES = 3;

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeTimestamp(value) {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'string' && value.trim() !== '') {
    return value;
  }
  return new Date().toISOString();
}

/**
 * Resolve the pool width: unset means one at a time, and a set value that cannot be
 * a width is refused rather than quietly turned into a serial run nobody asked for.
 */
function normalizeConcurrency(value) {
  if (value === undefined || value === null) {
    return 1;
  }
  if (!Number.isInteger(value) || value < 1) {
    const received = Number.isNaN(value) ? 'NaN' : JSON.stringify(value);
    throw new TypeError(`concurrency must be a positive integer, received ${received}`);
  }
  return value;
}

/**
 * Read a lineage priority as an integer inside the 0-9 band. Anything else counts as
 * unset: the config schema owns refusing an out-of-range value, and the pool only ranks.
 *
 * @param {*} value - Candidate priority.
 * @returns {number|null} The priority, or null when unset.
 */
function normalizePriority(value) {
  return Number.isInteger(value) && value >= 0 && value <= MAX_PRIORITY ? value : null;
}

/** Age a rank one step per full age-up window waited, floored at 0 so waiting only helps an entry. */
function effectivePriorityRank(priority, waitedMs, ageUpMs) {
  const base = priority === null ? UNSET_PRIORITY_RANK : priority;
  return Math.max(0, base - Math.floor(Math.max(0, waitedMs) / ageUpMs));
}

function labelFor(item, index) {
  if (isRecord(item) && typeof item.label === 'string' && item.label.trim() !== '') {
    return item.label;
  }
  return `item-${index}`;
}

/** Returns the pool's lag, pending and failed gauges clamped at zero, plus the oldest pending lag when it is known. */
function buildPoolGauges({ total, settled, pending, failed, oldestPendingLagMs }) {
  const gauges = {
    lag: Math.max(0, total - settled),
    pending: Math.max(0, pending),
    failed: Math.max(0, failed),
  };
  if (Number.isFinite(oldestPendingLagMs)) {
    gauges.oldest_pending_lag_ms = Math.max(0, Math.floor(oldestPendingLagMs));
  }
  return gauges;
}

function normalizeMaxRetries(value) {
  if (value === undefined || value === null) {
    return 0;
  }
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    return 0;
  }
  return Math.floor(n);
}

function normalizeNonNegativeDuration(value) {
  if (value === undefined || value === null) {
    return 0;
  }
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    return 0;
  }
  return Math.floor(n);
}

function normalizeLagCeilingAction(value) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const action = String(value).trim();
  if (action !== LAG_CEILING_ACTION_ABORT_REQUEUE) {
    throw new TypeError('lagCeilingAction must be "abort-requeue" when set');
  }
  return action;
}

function normalizeRetryCountMap(value) {
  const counts = new Map();
  if (!isRecord(value)) {
    return counts;
  }
  for (const [label, count] of Object.entries(value)) {
    const n = Number(count);
    if (typeof label === 'string' && label && Number.isFinite(n) && n > 0) {
      counts.set(label, Math.floor(n));
    }
  }
  return counts;
}

function buildFailureClassRollup(results) {
  const rollup = {
    timeout: 0,
    exit: 0,
    salvage_miss: 0,
    artifact_miss: 0,
    projection_refusal: 0,
    unattributed_state_log: 0,
    needs_input: 0,
    quota: 0,
    rate_limit: 0,
  };
  for (const result of results) {
    if (!result || result.status !== 'rejected') {
      continue;
    }
    const failureClass = result.error && typeof result.error.failure_class === 'string'
      ? result.error.failure_class
      : 'exit';
    if (Object.prototype.hasOwnProperty.call(rollup, failureClass)) {
      rollup[failureClass] += 1;
    }
  }
  return rollup;
}

function normalizeError(error) {
  const classification = classifyLineageFailure(error);
  const code = error && typeof error === 'object' && typeof error.code === 'string'
    ? error.code
    : undefined;
  const reason = error && typeof error === 'object' && typeof error.reason === 'string'
    ? error.reason
    : undefined;
  return {
    name: error && error.name ? String(error.name) : 'Error',
    message: error && error.message ? String(error.message) : String(error),
    ...classification,
    ...(code !== undefined ? { code } : {}),
    ...(reason ? { reason } : {}),
  };
}

function normalizePositiveDuration(value, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) {
    return fallback;
  }
  return Math.floor(n);
}

function normalizeAttemptLiveness(value) {
  if (!isRecord(value)) {
    return { alive: true };
  }

  if (value.alive === false || value.exited === true || value.status === 'exited') {
    const exitedAtMs = Number(value.exitedAtMs ?? value.exited_at_ms ?? value.exitedAt);
    const pid = Number(value.pid);
    return {
      alive: false,
      ...(Number.isFinite(exitedAtMs) ? { exitedAtMs } : {}),
      ...(Number.isInteger(pid) && pid > 0 ? { pid } : {}),
    };
  }

  return { alive: true };
}

function buildPostExitOrphanError({ label, graceMs, liveness }) {
  const error = new Error(
    `lineage ${label} subprocess exited but worker did not settle within ${graceMs}ms`,
  );
  error.name = 'OrphanedAfterSubprocessExitError';
  error.exitCode = null;
  error.timedOut = false;
  error.reason = POST_EXIT_ORPHAN_REASON;
  if (Number.isInteger(liveness?.pid) && liveness.pid > 0) {
    error.pid = liveness.pid;
  }
  return error;
}

function buildLagCeilingTimeoutError({ label, lagMs, lagCeilingMs }) {
  const error = new Error(
    `lineage ${label} exceeded lag ceiling ${lagCeilingMs}ms after ${Math.max(0, Math.floor(lagMs))}ms without pool progress`,
  );
  error.name = 'AbortError';
  error.timedOut = true;
  error.exitCode = null;
  return error;
}

/**
 * Build the rejected settlement for an item whose worker keeps answering `preempted`.
 *
 * The attempt stopped at its own safe point rather than crashing, so the error names the
 * requeue cap that ended it, and the item settles instead of holding a slot forever.
 *
 * @param {Object} activeAttempt - The attempt being settled.
 * @param {Object} result - The worker's fulfilled result that reported the preempt.
 * @param {number} requeues - Preempt requeues this label has now spent.
 * @returns {Object} A rejected settlement result.
 */
function buildPreemptLimitResult(activeAttempt, result, requeues) {
  const error = new Error(
    `lineage ${activeAttempt.label} reported preempted ${requeues} times, over the ${MAX_PREEMPT_REQUEUES}-requeue cap`,
  );
  error.name = 'PreemptLimitError';
  error.exitCode = null;
  return {
    label: activeAttempt.label,
    status: 'rejected',
    index: activeAttempt.index,
    attempt: activeAttempt.attempt,
    started_at_iso: activeAttempt.startedAtIso,
    completed_at_iso: result.completed_at_iso,
    duration_ms: result.duration_ms,
    retry_attempts: activeAttempt.retryCount,
    error: normalizeError(error),
  };
}

function throwDormantWavePlannerError() {
  throw new Error(WAVE_PLANNER_DORMANT_MESSAGE);
}

/**
 * Create the dormant wave-planner contract for future dependency-aware dispatch.
 *
 * The methods name the future planning phases without routing production traffic
 * through them. Runtime dispatch stays on `runCappedPool` until conflict safety
 * can make overlapping write domains unrepresentable.
 *
 * @returns {Object} Dormant planner interface.
 */
function createWavePlannerInterface() {
  return Object.freeze({
    assignmentModel: WAVE_ASSIGNMENT_MODEL,
    status: WAVE_PLANNER_STATUS_DORMANT,
    selectEligibleAssignments: throwDormantWavePlannerError,
    packDisjointGroups: throwDormantWavePlannerError,
    capConcurrentGroups: throwDormantWavePlannerError,
    planWave: throwDormantWavePlannerError,
  });
}

/** Reads the status ledger's JSON object rows, returning an empty list when the ledger is missing or unreadable and skipping malformed rows. */
function readLedgerRecords(ledgerPath) {
  if (!ledgerPath || !fs.existsSync(ledgerPath)) {
    return [];
  }

  let content;
  try {
    content = fs.readFileSync(ledgerPath, 'utf8');
  } catch {
    return [];
  }

  const records = [];
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    try {
      const parsed = JSON.parse(trimmed);
      if (isRecord(parsed)) {
        records.push(parsed);
      }
    } catch {
      // A malformed status row cannot safely create retry credit.
    }
  }
  return records;
}

/** Counts the attempts each lineage label has already spent, from its `retry_scheduled` and `orphan_requeued` ledger rows. */
function readRetryCountsFromLedger(ledgerPath) {
  const counts = {};
  for (const record of readLedgerRecords(ledgerPath)) {
    if (typeof record.label !== 'string') {
      continue;
    }
    // orphan_requeued consumes an attempt exactly like retry_scheduled does: the
    // lineage started, never reached a terminal event before the process died, and
    // is being requeued for another try. Ignoring it here used to hand a resumed
    // orphan a fresh maxRetries budget on top of the attempt it already spent,
    // letting it exceed the intended total-attempts cap across a crash/resume.
    if (record.event !== 'retry_scheduled' && record.event !== 'orphan_requeued') {
      continue;
    }
    counts[record.label] = (counts[record.label] || 0) + 1;
  }
  return counts;
}

/**
 * Probe whether a recorded lineage process still exists.
 *
 * The probe sends signal 0 only, so nothing is delivered: it just asks the kernel
 * whether the target is there. Lineages spawn detached as process group leaders,
 * so the group is probed first: a pid-only probe reports the leader dead once it
 * exits while its group lives on, and the pid probe covers the reverse. EPERM
 * proves the target exists under another owner; only ESRCH on both probes proves
 * it is gone.
 *
 * @param {*} pid - Recorded process id.
 * @param {Object} [options] - `kill` injects the probe for tests.
 * @returns {boolean} True when the group or the process answers.
 */
function isLineageAlive(pid, options = {}) {
  const numericPid = Number(pid);
  if (!Number.isInteger(numericPid) || numericPid <= 0) {
    return false;
  }
  const kill = typeof options.kill === 'function' ? options.kill : process.kill.bind(process);
  const probe = (target) => {
    try {
      kill(target, 0);
      return true;
    } catch (error) {
      if (error && error.code === 'EPERM') {
        return true;
      }
      if (error && error.code === 'ESRCH') {
        return false;
      }
      return true;
    }
  };
  if (process.platform === 'win32') {
    return probe(numericPid);
  }
  return probe(-numericPid) || probe(numericPid);
}

function collectOpenLineages(records) {
  const open = new Map();
  const spawnedPids = new Map();
  for (const record of records) {
    if (!isRecord(record) || typeof record.label !== 'string' || !record.label) {
      continue;
    }
    // A preempted attempt ended with its work kept and the lineage went back to the
    // queue, so the attempt is closed: a restart must not requeue it as an orphan or
    // charge the next try a retry it never failed.
    if (record.event === 'preempted' || record.status === 'preempted') {
      open.delete(record.label);
      spawnedPids.delete(record.label);
    } else if (record.event === 'started') {
      open.set(record.label, record);
      // A new attempt invalidates the pid of the attempt before it, so only a
      // spawned row after the latest started row may decide liveness.
      spawnedPids.delete(record.label);
    } else if (
      record.event === 'completed'
      || record.event === 'failed'
      || record.event === 'orphan_requeued'
      // An operator stop closes the lineage on purpose; requeuing it as an
      // orphan would charge its rerun a retry it never failed.
      || record.event === 'stopped'
    ) {
      open.delete(record.label);
      spawnedPids.delete(record.label);
    } else if (record.event === 'spawned' && open.has(record.label)) {
      spawnedPids.set(record.label, record);
    }
  }
  return { open, spawnedPids };
}

/**
 * List started lineages whose recorded process still answers.
 *
 * A label with no spawned row is never live: a ledger written before the row
 * existed cannot prove a process is still running, and treating it as live would
 * block every re-run of an old run.
 *
 * @param {Array<Object>} records - Ledger rows in write order.
 * @param {Object} [options] - `isAlive` injects the probe for tests.
 * @returns {Array<Object>} { label, pid, started_at_iso } per live label.
 */
function detectLiveLineages(records, options = {}) {
  const isAlive = typeof options.isAlive === 'function' ? options.isAlive : isLineageAlive;
  const { open, spawnedPids } = collectOpenLineages(records);
  const live = [];
  for (const [label, started] of open) {
    const spawned = spawnedPids.get(label);
    if (!spawned) {
      continue;
    }
    const pid = Number(spawned.pid);
    if (!isAlive(pid)) {
      continue;
    }
    live.push({
      label,
      pid,
      started_at_iso: typeof started.at === 'string' ? started.at : null,
    });
  }
  return live;
}

/** Lists the lineages that started but never reached a terminal event and whose spawned process is no longer alive. */
function detectOrphanedLineages(records, options = {}) {
  const isAlive = typeof options.isAlive === 'function' ? options.isAlive : isLineageAlive;
  const { open, spawnedPids } = collectOpenLineages(records);
  const orphans = [];
  for (const [label, started] of open) {
    const spawned = spawnedPids.get(label);
    if (spawned && isAlive(Number(spawned.pid))) {
      continue;
    }
    orphans.push({
      label,
      index: Number.isFinite(Number(started.index)) ? Number(started.index) : null,
      started_at_iso: typeof started.at === 'string' ? started.at : null,
    });
  }
  return orphans;
}

/** Appends an `orphan_requeued` ledger row for each orphaned lineage and returns the orphans it marked. */
function markOrphanedLineages(ledgerPath, options = {}) {
  const orphans = detectOrphanedLineages(readLedgerRecords(ledgerPath), { isAlive: options.isAlive });
  if (!orphans.length) {
    return [];
  }
  const now = typeof options.now === 'function' ? options.now : () => new Date();
  for (const orphan of orphans) {
    appendStatusLedger(ledgerPath, {
      event: 'orphan_requeued',
      label: orphan.label,
      index: orphan.index,
      started_at_iso: orphan.started_at_iso,
      at: normalizeTimestamp(now()),
      status: 'requeued',
    });
  }
  return orphans;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Run a single pool item through the worker and capture its result or error.
 *
 * Never throws: a worker rejection is captured as a `rejected` result so one
 * failing lineage cannot sink the whole pool (mirrors council `settleSeat`).
 *
 * @param {Object} params - Settlement parameters.
 * @param {*} params.item - The work item (e.g. a lineage descriptor).
 * @param {number} params.index - Zero-based item index (preserves order).
 * @param {Function} params.worker - Async worker: (item, { index, signal? }) => output.
 * @param {Function} params.now - Callable returning a Date or ISO timestamp.
 * @param {Function} [params.onEvent] - Optional callback for ledger events.
 * @param {AbortSignal} [params.abortSignal] - Optional per-attempt abort signal.
 * @param {number} [params.attempt] - One-based attempt number.
 * @param {boolean} [params.emitSettledEvent] - False when the caller emits terminal events.
 * @param {string} [params.startedAtIso] - Stable started timestamp for synthetic settlement.
 * @param {number} [params.startedAtMs] - Stable started clock for duration accounting.
 * @param {number|null} [params.priority] - The lineage's priority, when the pool orders by rank.
 * @param {number|null} [params.effectiveRank] - The aged rank the entry started at, when priorities order the queue.
 * @returns {Promise<Object>} Result with label, status, timing, output|error.
 */
async function settleItem({
  item,
  index,
  worker,
  now,
  onEvent,
  attempt: rawAttempt,
  emitSettledEvent: shouldEmitSettledEvent,
  abortSignal,
  reportProgress,
  startedAtIso: rawStartedAtIso,
  startedAtMs: rawStartedAtMs,
  priority,
  effectiveRank,
}) {
  const attempt = Number.isFinite(Number(rawAttempt)) ? Number(rawAttempt) : 1;
  const emitSettledEvent = shouldEmitSettledEvent !== false;
  const label = labelFor(item, index);
  const startedAtIso = normalizeTimestamp(rawStartedAtIso ?? now());
  const startedAtMs = Number.isFinite(Number(rawStartedAtMs)) ? Number(rawStartedAtMs) : Date.now();

  if (typeof onEvent === 'function') {
    onEvent({
      event: 'started',
      label,
      index,
      attempt,
      at: startedAtIso,
      ...(Number.isFinite(effectiveRank)
        ? { priority: Number.isInteger(priority) ? priority : null, effective_rank: effectiveRank }
        : {}),
    });
  }

  try {
    const baseContext = { index, label, attempt };
    const withSignal = abortSignal ? { ...baseContext, signal: abortSignal } : baseContext;
    const workerContext = typeof reportProgress === 'function'
      ? { ...withSignal, reportProgress }
      : withSignal;
    const output = await worker(item, workerContext);
    const completedAtIso = normalizeTimestamp(now());
    const durationMs = Math.max(0, Date.now() - startedAtMs);
    if (emitSettledEvent && typeof onEvent === 'function') {
      onEvent({ event: 'completed', label, index, attempt, at: completedAtIso, duration_ms: durationMs });
    }
    return {
      label,
      status: 'fulfilled',
      attempt,
      started_at_iso: startedAtIso,
      completed_at_iso: completedAtIso,
      duration_ms: durationMs,
      output,
    };
  } catch (error) {
    const completedAtIso = normalizeTimestamp(now());
    const durationMs = Math.max(0, Date.now() - startedAtMs);
    const normalizedError = normalizeError(error);
    if (emitSettledEvent && typeof onEvent === 'function') {
      onEvent({ event: 'failed', label, index, attempt, at: completedAtIso, duration_ms: durationMs, error: normalizedError });
    }
    return {
      label,
      status: 'rejected',
      attempt,
      started_at_iso: startedAtIso,
      completed_at_iso: completedAtIso,
      duration_ms: durationMs,
      error: normalizedError,
    };
  }
}

/**
 * Run items through a worker with at most `concurrency` in flight.
 *
 * This is the fan-out generalization of council `dispatchCouncilSeats`: same
 * never-throws per-item settlement and ordered results, plus a concurrency cap
 * so a large lineage set runs K-at-a-time (the proven `xargs -P K` shape).
 *
 * @param {Object} options - Pool configuration.
 * @param {Array} options.items - Work items (each ideally has a `label`).
 * @param {number} [options.concurrency] - Max items in flight; unset runs one at a
 *   time, and a set value is refused unless it is a positive integer.
 * @param {Function} options.worker - Async worker: (item, { index, signal? }) => output.
 *   An output `{ preempted: true }` requeues the item with no retry charge, at most
 *   three times; past that the item settles rejected so the pool always ends.
 * @param {Function} [options.now] - Callable returning a Date/ISO timestamp.
 * @param {Function} [options.onEvent] - Optional ledger-event callback; a `started` event
 *   carries `priority` and `effective_rank` while a queued priority orders the pick.
 * @param {Function} [options.priorityOf] - Maps an item and its index to an integer
 *   priority from 0 (most urgent) to 9, or null when the lineage sets none.
 * @param {number} [options.ageUpMs] - Drop one rank step per full window an entry waits;
 *   defaults to 600000.
 * @param {Function} [options.nowMs] - Numeric clock priority aging reads; defaults to Date.now.
 * @param {string} [options.lagCeilingAction] - Optional `abort-requeue` action.
 * @param {Object} [options.quotaRecovery] - How `rate_limit` and `quota` failures recover:
 *   `registry` (quota pools, empty by default), `modelIdOf(item)`, `reroute({ item, index,
 *   label, target })` returning true once the item points at the target or a string naming
 *   why it refused, `onQuotaExhausted({ item, index, label, resetAtMs })` called on a
 *   `quota` failure before any reroute, and
 *   `waitUntilReset({ item, index, label, resetAtMs, delayMs })` awaited before a requeue.
 *   These failures follow the recovery decision, not `maxRetries`.
 * @returns {Promise<Object>} { results: [...ordered], summary: { total,
 *   succeeded, failed, all_failed, concurrency, preempted } }.
 * @throws {TypeError} If items is not an array, worker is not a function, or a set
 *   concurrency is not a positive integer.
 */
function runCappedPool(options) {
  if (!isRecord(options)) {
    throw new TypeError('runCappedPool options must be an object');
  }
  const { items, worker } = options;
  if (!Array.isArray(items)) {
    throw new TypeError('items must be an array');
  }
  if (typeof worker !== 'function') {
    throw new TypeError('worker must be a function');
  }

  const concurrency = normalizeConcurrency(options.concurrency);
  const now = typeof options.now === 'function' ? options.now : () => new Date();
  const onEvent = typeof options.onEvent === 'function' ? options.onEvent : undefined;
  // `now` renders ledger timestamps; `nowMs` is the numeric clock priority aging reads, and
  // stays injectable so a caller can place the pool at any point after its first enqueue.
  const readNowMs = typeof options.nowMs === 'function' ? options.nowMs : Date.now;
  const priorityOf = typeof options.priorityOf === 'function' ? options.priorityOf : null;
  const ageUpMs = normalizePositiveDuration(options.ageUpMs, DEFAULT_PRIORITY_AGE_UP_MS);
  const maxRetries = normalizeMaxRetries(options.maxRetries);
  const retryCounts = normalizeRetryCountMap(options.initialRetryCounts);
  const results = new Array(items.length);
  const queue = items.map((_item, index) => index);
  const itemPriorities = priorityOf
    ? items.map((item, index) => normalizePriority(priorityOf(item, index)))
    : null;
  // Every entry joins the queue at pool start and a retry requeues it without refreshing
  // that first wait, so aging is measured from one shared enqueue instant.
  const firstEnqueuedAtMs = itemPriorities ? readNowMs() : 0;
  const poolStartedAtMs = Date.now();
  const lagCeilingMs = normalizeNonNegativeDuration(options.lagCeilingMs ?? options.lag_ceiling_ms ?? options.lag_ceiling);
  const lagCeilingAction = normalizeLagCeilingAction(options.lagCeilingAction ?? options.lag_ceiling_action);
  const shouldAbortStalledLineages = lagCeilingAction === LAG_CEILING_ACTION_ABORT_REQUEUE;
  const postExitGraceMs = normalizeNonNegativeDuration(
    options.postExitGraceMs ?? options.post_exit_grace_ms ?? options.postSubprocessExitGraceMs,
  );
  const postExitPollMs = normalizePositiveDuration(
    options.postExitPollMs ?? options.post_exit_poll_ms,
    postExitGraceMs > 0 ? Math.min(postExitGraceMs, 1000) : 1000,
  );
  const getAttemptLiveness = typeof options.getAttemptLiveness === 'function'
    ? options.getAttemptLiveness
    : null;
  const shouldWatchPostExitOrphans = postExitGraceMs > 0 && getAttemptLiveness !== null;
  if (shouldAbortStalledLineages && lagCeilingMs <= 0) {
    throw new TypeError('lagCeilingAction "abort-requeue" requires lagCeilingMs > 0');
  }
  let lagCeilingTimer = null;
  let postExitWatchdogTimer = null;
  let lagCeilingExceeded = false;
  let nextAttemptId = 1;
  // A preempt is not a failure, so preempted lineages settle outside `failed`. The count is
  // per lineage: one lineage preempted twice is still one preempted lineage, which a Set of
  // labels keeps true and a per-settlement counter would not.
  const preemptedLabels = new Set();
  // Requeues each label has already spent on a preempt, so a worker stuck on that answer
  // cannot requeue itself forever.
  const preemptRequeues = new Map();
  const quotaRecovery = isRecord(options.quotaRecovery) ? options.quotaRecovery : {};
  const quotaRegistry = isRecord(quotaRecovery.registry) ? quotaRecovery.registry : { models: [] };
  // When each label last took a quota recovery, so the decider can cap them per hour.
  const quotaRecoveryHistory = new Map();
  // Items waiting out a provider limit sit here, off the queue, so they hold no slot and
  // the pool stays open until each one is requeued.
  const delayedItems = new Map();

  // STALL DETECTOR (not queue backpressure). The lag metric is the time since the pool
  // last made progress — i.e. since the last item settled (or pool start if nothing has
  // settled yet) — measured ONLY while work is still pending. On a healthy fan-out wider
  // than its concurrency, items settle regularly, so each completion resets this clock and
  // the gap stays small: normal second-wave backpressure does NOT trip the ceiling. The
  // gap only grows past the ceiling when NOTHING settles while work waits — a genuinely
  // stalled tail (a worker hung holding a slot). This deliberately replaces the prior
  // time-since-queued-at-pool-start metric, which conflated normal backpressure with a
  // stall and false-fired on every width>concurrency pool.
  let lastProgressAtMs = Date.now();
  const markProgress = () => {
    lastProgressAtMs = Date.now();
  };

  const oldestPendingLagMs = () => {
    // A stall is only meaningful while there is still queued work waiting for a slot.
    if (lagCeilingMs <= 0 || queue.length === 0) return undefined;
    return Date.now() - lastProgressAtMs;
  };

  const buildCurrentGauges = () => {
    const settled = results.filter(Boolean).length;
    const failed = results.filter((result) => result && result.status === 'rejected').length;
    return buildPoolGauges({
      total: items.length,
      settled,
      pending: queue.length,
      failed,
      oldestPendingLagMs: oldestPendingLagMs(),
    });
  };

  // Priority ordering engages only while some queued entry sets a priority, so a run that
  // sets none keeps the plain queue head and today's index order. A rank ages by one step
  // per full window waited and an equal rank falls to the lower item index, which keeps the
  // pick deterministic when every rank floors to 0.
  const pickQueuedIndex = () => {
    const anyQueuedPriority = itemPriorities !== null
      && queue.some((index) => itemPriorities[index] !== null);
    if (!anyQueuedPriority) {
      return { index: queue.shift(), priority: null, effectiveRank: null };
    }
    const waitedMs = Math.max(0, readNowMs() - firstEnqueuedAtMs);
    let position = 0;
    let rank = effectivePriorityRank(itemPriorities[queue[0]], waitedMs, ageUpMs);
    for (let candidate = 1; candidate < queue.length; candidate += 1) {
      const candidateRank = effectivePriorityRank(itemPriorities[queue[candidate]], waitedMs, ageUpMs);
      if (candidateRank < rank || (candidateRank === rank && queue[candidate] < queue[position])) {
        position = candidate;
        rank = candidateRank;
      }
    }
    const [index] = queue.splice(position, 1);
    return { index, priority: itemPriorities[index], effectiveRank: rank };
  };

  return new Promise((resolve) => {
    if (items.length === 0) {
      // No slots were ever held, so the width is configuration only and the mean is 0.
      resolve(buildPoolSummary(results, {
        configured: concurrency,
        peakActive: 0,
        occupancyMs: 0,
        wallMs: 0,
      }, preemptedLabels.size));
      return;
    }

    let active = 0;
    let peakActive = 0;
    // Slot-time integral: each occupancy change contributes the workers in flight times
    // the interval they held their slots, so the mean reflects held time, not a sample.
    let occupancyMs = 0;
    let occupancyMarkMs = Date.now();
    let resolved = false;

    const changeActive = (delta) => {
      const nowMs = Date.now();
      occupancyMs += active * Math.max(0, nowMs - occupancyMarkMs);
      occupancyMarkMs = nowMs;
      active += delta;
      if (active > peakActive) {
        peakActive = active;
      }
    };

    const activeAttempts = new Map();
    const clearLagCeilingTimer = () => {
      if (lagCeilingTimer) {
        clearTimeout(lagCeilingTimer);
        lagCeilingTimer = null;
      }
    };
    const clearPostExitWatchdogTimer = () => {
      if (postExitWatchdogTimer) {
        clearTimeout(postExitWatchdogTimer);
        postExitWatchdogTimer = null;
      }
    };

    const emitLagCeilingWarning = (gauges = buildCurrentGauges()) => {
      if (!onEvent || lagCeilingMs <= 0 || lagCeilingExceeded || queue.length === 0) return;
      if ((gauges.oldest_pending_lag_ms ?? 0) < lagCeilingMs) return;
      lagCeilingExceeded = true;
      onEvent({
        event: 'lag_ceiling_exceeded',
        at: normalizeTimestamp(now()),
        severity: 'warning',
        ...(lagCeilingAction ? { action: lagCeilingAction } : {}),
        // The lag metric is time-since-last-progress while work is pending: a genuine
        // stall signal, not queue backpressure. oldest_pending_lag_ms keeps its name for
        // ledger shape compatibility but now carries the stall duration.
        metric: 'time_since_last_completion',
        lag_ceiling_ms: lagCeilingMs,
        oldest_pending_lag_ms: gauges.oldest_pending_lag_ms,
        gauges,
      });
    };

    const scheduleLagCeilingCheck = () => {
      clearLagCeilingTimer();
      if (lagCeilingMs <= 0 || queue.length === 0) return;
      if (!onEvent && !shouldAbortStalledLineages) return;
      if (!shouldAbortStalledLineages && lagCeilingExceeded) return;
      const lag = oldestPendingLagMs() ?? 0;
      const delayMs = Math.max(0, lagCeilingMs - lag);
      lagCeilingTimer = setTimeout(() => {
        lagCeilingTimer = null;
        handleLagCeilingExceeded();
        if (!resolved) {
          scheduleLagCeilingCheck();
        }
      }, delayMs);
      lagCeilingTimer.unref?.();
    };

    const emitEvent = onEvent
      ? (event) => {
          onEvent({
            ...event,
            gauges: buildCurrentGauges(),
          });
          emitLagCeilingWarning();
        }
      : undefined;

    const buildSyntheticAbortResult = (activeAttempt, gauges, error) => {
      const lagMs = gauges.oldest_pending_lag_ms ?? lagCeilingMs;
      const completedAtIso = normalizeTimestamp(now());
      const durationMs = Math.max(0, Date.now() - activeAttempt.startedAtMs);
      return {
        label: activeAttempt.label,
        status: 'rejected',
        index: activeAttempt.index,
        attempt: activeAttempt.attempt,
        started_at_iso: activeAttempt.startedAtIso,
        completed_at_iso: completedAtIso,
        duration_ms: durationMs,
        error: {
          ...normalizeError(error),
          aborted: true,
          abort_reason: 'lag_ceiling_exceeded',
        },
      };
    };

    const buildPostExitOrphanResult = (activeAttempt, liveness, error) => {
      const completedAtIso = normalizeTimestamp(now());
      const durationMs = Math.max(0, Date.now() - activeAttempt.startedAtMs);
      return {
        label: activeAttempt.label,
        status: 'rejected',
        index: activeAttempt.index,
        attempt: activeAttempt.attempt,
        started_at_iso: activeAttempt.startedAtIso,
        completed_at_iso: completedAtIso,
        duration_ms: durationMs,
        error: {
          ...normalizeError(error),
          reason: POST_EXIT_ORPHAN_REASON,
          post_exit_grace_ms: postExitGraceMs,
          ...(Number.isInteger(liveness.pid) && liveness.pid > 0 ? { pid: liveness.pid } : {}),
          ...(Number.isFinite(liveness.exitedAtMs) ? { subprocess_exited_at_ms: Math.floor(liveness.exitedAtMs) } : {}),
        },
      };
    };

    const emitSettledResult = (result, isTerminal) => {
      if (!emitEvent) return;
      const baseEvent = {
        event: result.status === 'fulfilled' ? 'completed' : 'failed',
        label: result.label,
        index: result.index,
        attempt: result.attempt,
        at: result.completed_at_iso,
        duration_ms: result.duration_ms,
        terminal: isTerminal,
      };
      if (result.status === 'rejected') {
        emitEvent({ ...baseEvent, error: result.error });
      } else if (result.output && result.output.status === CONTAINMENT_ADVISORY_STATUS) {
        // A complete lane keeps its success; the flag carries the containment caveat.
        emitEvent({ ...baseEvent, containment_advisory: true });
      } else {
        emitEvent(baseEvent);
      }
    };

    const handleSettledResult = (activeAttempt, result) => {
      const { index, label, retryCount } = activeAttempt;
      result.index = index;
      // A preempted attempt stopped at the lineage's own pause point with its work kept, so
      // it returns to the queue without spending a retry and is counted as a preempt rather
      // than a failure. Requeuing leaves the entry's original wait intact for priority aging.
      if (result.status === 'fulfilled' && isRecord(result.output) && result.output.preempted === true) {
        const requeues = (preemptRequeues.get(label) || 0) + 1;
        preemptRequeues.set(label, requeues);
        if (requeues > MAX_PREEMPT_REQUEUES) {
          // Past the cap the item settles rejected. A worker that preempts instead of
          // working makes no progress, and requeuing it again would keep the pool open
          // forever because every requeue resets the stall clock.
          const exhausted = buildPreemptLimitResult(activeAttempt, result, requeues);
          results[index] = exhausted;
          emitSettledResult(exhausted, true);
          return;
        }
        preemptedLabels.add(label);
        if (emitEvent) {
          emitEvent({
            event: 'preempted',
            label,
            index,
            attempt: result.attempt,
            at: result.completed_at_iso,
            duration_ms: result.duration_ms,
            terminal: false,
          });
        }
        queue.push(index);
        return;
      }
      if (result.status === 'fulfilled') {
        result.retry_attempts = retryCount;
        results[index] = result;
        emitSettledResult(result, true);
        return;
      }

      if (isQuotaFamilyClass(result.error.failure_class)) {
        handleQuotaFailure(activeAttempt, result);
        return;
      }

      const canRetry = result.error.retryable === true && retryCount < maxRetries;
      if (canRetry) {
        const nextRetryCount = retryCount + 1;
        retryCounts.set(label, nextRetryCount);
        emitSettledResult(result, false);
        queue.push(index);
        if (emitEvent) {
          emitEvent({
            event: 'retry_scheduled',
            label,
            index,
            at: normalizeTimestamp(now()),
            retry_count: nextRetryCount,
            next_attempt: nextRetryCount + 1,
            max_retries: maxRetries,
            failure_class: result.error.failure_class,
            retry_verdict: result.error.retry_verdict,
          });
        }
        return;
      }

      result.retry_attempts = retryCount;
      result.retry_exhausted = result.error.retryable === true && retryCount >= maxRetries;
      results[index] = result;
      emitSettledResult(result, true);
    };

    const requeueDelayedItem = (index) => {
      if (!delayedItems.has(index)) return;
      const entry = delayedItems.get(index);
      // A timer can fire a little early; the item still waits out its full delay.
      const remainingMs = entry.notBeforeMs - Date.now();
      if (remainingMs > 0 && entry.timer) {
        entry.timer = setTimeout(() => requeueDelayedItem(index), remainingMs);
        return;
      }
      delayedItems.delete(index);
      if (resolved) return;
      queue.push(index);
      pump();
    };

    const delayRequeue = (index, label, decision) => {
      const delayMs = Math.max(0, Math.floor(decision.delay_ms ?? 0));
      const entry = { notBeforeMs: Date.now() + delayMs, timer: null };
      delayedItems.set(index, entry);
      const waitUntilReset = typeof quotaRecovery.waitUntilReset === 'function'
        ? quotaRecovery.waitUntilReset
        : null;
      if (decision.action === QUOTA_ACTIONS.WAIT_UNTIL_RESET && waitUntilReset) {
        entry.notBeforeMs = 0;
        Promise.resolve()
          .then(() => waitUntilReset({ item: items[index], index, label, resetAtMs: decision.reset_at, delayMs }))
          .catch(() => {})
          .then(() => requeueDelayedItem(index));
        return;
      }
      // Left referenced on purpose: an unref'd timer would let the process exit while
      // the pool still owes this item a run.
      entry.timer = setTimeout(() => requeueDelayedItem(index), delayMs);
    };

    const handleQuotaFailure = (activeAttempt, result) => {
      const { index, label, retryCount } = activeAttempt;
      const nowMs = Date.now();
      const history = quotaRecoveryHistory.get(label) || [];
      const modelId = typeof quotaRecovery.modelIdOf === 'function' ? quotaRecovery.modelIdOf(items[index]) : undefined;
      // Said before any reroute moves the item, so the hook sees the account that ran out.
      if (result.error.failure_class === 'quota' && typeof quotaRecovery.onQuotaExhausted === 'function') {
        try {
          quotaRecovery.onQuotaExhausted({ item: items[index], index, label, resetAtMs: result.error.reset_at });
        } catch {
          // Remembering the account is an optimization; recovery goes on without it.
        }
      }
      let decision = decideQuotaAction(result.error.failure_class, result.error.reset_at, quotaRegistry, {
        nowMs,
        recentRecoveryAtMs: history,
        modelId,
      });
      if (decision.action === QUOTA_ACTIONS.REROUTE) {
        const outcome = typeof quotaRecovery.reroute === 'function'
          ? quotaRecovery.reroute({ item: items[index], index, label, target: decision.target, decision })
          : false;
        // A hook that refuses may say why, and that reason is what the terminal row keeps.
        if (outcome !== true) {
          const reason = typeof outcome === 'string' && outcome
            ? outcome
            : `reroute to ${decision.target} was not applied`;
          decision = { action: QUOTA_ACTIONS.FAIL, reason };
        }
      }

      if (decision.action === QUOTA_ACTIONS.FAIL) {
        result.retry_attempts = retryCount;
        result.retry_exhausted = false;
        result.error.quota_action = decision.action;
        result.error.quota_reason = decision.reason;
        results[index] = result;
        emitSettledResult(result, true);
        return;
      }

      history.push(nowMs);
      quotaRecoveryHistory.set(label, history);
      const nextRetryCount = retryCount + 1;
      retryCounts.set(label, nextRetryCount);
      emitSettledResult(result, false);
      const delayMs = decision.action === QUOTA_ACTIONS.REROUTE ? 0 : decision.delay_ms;
      if (delayMs > 0) {
        delayRequeue(index, label, decision);
      } else {
        queue.push(index);
      }
      if (emitEvent) {
        emitEvent({
          event: 'retry_scheduled',
          label,
          index,
          at: normalizeTimestamp(now()),
          retry_count: nextRetryCount,
          next_attempt: nextRetryCount + 1,
          max_retries: maxRetries,
          failure_class: result.error.failure_class,
          retry_verdict: result.error.retry_verdict,
          quota_action: decision.action,
          delay_ms: delayMs,
          quota_reason: decision.reason,
          ...(decision.target ? { quota_target: decision.target } : {}),
          ...(Number.isFinite(decision.reset_at) ? { reset_at: new Date(decision.reset_at).toISOString() } : {}),
        });
      }
    };

    const buildPoolErrorResult = (activeAttempt, error) => ({
      label: activeAttempt.label,
      status: 'rejected',
      index: activeAttempt.index,
      attempt: activeAttempt.attempt,
      started_at_iso: activeAttempt.startedAtIso,
      completed_at_iso: normalizeTimestamp(now()),
      duration_ms: Math.max(0, Date.now() - activeAttempt.startedAtMs),
      error: normalizeError({ name: 'PoolError', message: String(error) }),
    });

    const settleActiveAttempt = (activeAttempt, result) => {
      if (activeAttempt.settled) {
        return;
      }
      activeAttempt.settled = true;
      activeAttempts.delete(activeAttempt.id);
      handleSettledResult(activeAttempt, result);
      changeActive(-1);
      // Every settlement (success, failure, or retry re-queue) is forward progress:
      // reset the stall clock so a healthy pool's steady completions keep the lag
      // metric small and only a true stall (no settlement) lets it grow.
      markProgress();
      scheduleLagCeilingCheck();
      pump();
    };

    const abortStalledAttempt = (gauges) => {
      if (!shouldAbortStalledLineages || activeAttempts.size === 0 || queue.length === 0) return false;
      if ((gauges.oldest_pending_lag_ms ?? 0) < lagCeilingMs) return false;
      const activeAttempt = activeAttempts.values().next().value;
      if (!activeAttempt || activeAttempt.settled) return false;

      const error = buildLagCeilingTimeoutError({
        label: activeAttempt.label,
        lagMs: gauges.oldest_pending_lag_ms ?? lagCeilingMs,
        lagCeilingMs,
      });
      const result = buildSyntheticAbortResult(activeAttempt, gauges, error);
      activeAttempt.abortController.abort(error);
      if (onEvent) {
        onEvent({
          event: 'lag_ceiling_abort',
          label: activeAttempt.label,
          index: activeAttempt.index,
          attempt: activeAttempt.attempt,
          at: result.completed_at_iso,
          action: lagCeilingAction,
          lag_ceiling_ms: lagCeilingMs,
          oldest_pending_lag_ms: gauges.oldest_pending_lag_ms,
          gauges: buildCurrentGauges(),
        });
      }
      settleActiveAttempt(activeAttempt, result);
      return true;
    };

    const handleLagCeilingExceeded = () => {
      if (lagCeilingMs <= 0 || queue.length === 0) return;
      const gauges = buildCurrentGauges();
      if ((gauges.oldest_pending_lag_ms ?? 0) < lagCeilingMs) return;
      emitLagCeilingWarning(gauges);
      abortStalledAttempt(gauges);
    };

    const handlePostExitWatchdog = () => {
      if (!shouldWatchPostExitOrphans || activeAttempts.size === 0) return false;
      const nowMs = Date.now();
      let nextDelayMs = postExitPollMs;
      for (const activeAttempt of activeAttempts.values()) {
        if (!activeAttempt || activeAttempt.settled) continue;
        let liveness;
        try {
          liveness = normalizeAttemptLiveness(getAttemptLiveness(activeAttempt));
        } catch {
          continue;
        }
        if (liveness.alive !== false) {
          activeAttempt.subprocessExitedAtMs = null;
          continue;
        }

        // The tracked subprocess can exit while a child it spawned keeps writing the
        // lineage's artifacts (a print-mode CLI that hands off to a worker process).
        // Fresh artifact progress within the grace window proves the lineage is still
        // producing real output, so its slot is not an orphaned dead one — do not
        // requeue it. A slot that has exited AND written nothing new is still reaped.
        const lastArtifactMs = activeAttempt.lastArtifactProgressAtMs;
        if (Number.isFinite(lastArtifactMs) && (nowMs - lastArtifactMs) < postExitGraceMs) {
          activeAttempt.subprocessExitedAtMs = null;
          nextDelayMs = Math.min(nextDelayMs, postExitGraceMs);
          continue;
        }

        const exitedAtMs = Number.isFinite(liveness.exitedAtMs)
          ? liveness.exitedAtMs
          : (activeAttempt.subprocessExitedAtMs ?? nowMs);
        activeAttempt.subprocessExitedAtMs = exitedAtMs;
        liveness.exitedAtMs = exitedAtMs;
        const elapsedMs = Math.max(0, nowMs - exitedAtMs);
        if (elapsedMs < postExitGraceMs) {
          nextDelayMs = Math.min(nextDelayMs, postExitGraceMs - elapsedMs);
          continue;
        }

        const error = buildPostExitOrphanError({ label: activeAttempt.label, graceMs: postExitGraceMs, liveness });
        const result = buildPostExitOrphanResult(activeAttempt, liveness, error);
        activeAttempt.abortController?.abort(error);
        settleActiveAttempt(activeAttempt, result);
        return true;
      }

      schedulePostExitWatchdogCheck(nextDelayMs);
      return false;
    };

    const schedulePostExitWatchdogCheck = (delayMs = postExitPollMs) => {
      clearPostExitWatchdogTimer();
      if (!shouldWatchPostExitOrphans || resolved || activeAttempts.size === 0) return;
      postExitWatchdogTimer = setTimeout(() => {
        postExitWatchdogTimer = null;
        if (!resolved) handlePostExitWatchdog();
      }, Math.max(1, Math.floor(delayMs)));
    };

    const pump = () => {
      if (resolved) {
        return;
      }
      if (queue.length === 0 && active === 0 && delayedItems.size === 0) {
        resolved = true;
        clearLagCeilingTimer();
        clearPostExitWatchdogTimer();
        resolve(buildPoolSummary(results, {
          configured: concurrency,
          peakActive,
          occupancyMs,
          wallMs: Date.now() - poolStartedAtMs,
        }, preemptedLabels.size));
        return;
      }
      while (active < concurrency && queue.length > 0) {
        const { index, priority, effectiveRank } = pickQueuedIndex();
        const label = labelFor(items[index], index);
        const retryCount = retryCounts.get(label) || 0;
        const attempt = retryCount + 1;
        const startedAtIso = normalizeTimestamp(now());
        const startedAtMs = Date.now();
        const abortController = shouldAbortStalledLineages || shouldWatchPostExitOrphans ? new AbortController() : null;
        const activeAttempt = {
          id: nextAttemptId,
          index,
          label,
          retryCount,
          attempt,
          startedAtIso,
          startedAtMs,
          abortController,
          settled: false,
        };
        nextAttemptId += 1;
        activeAttempts.set(activeAttempt.id, activeAttempt);
        changeActive(1);
        // A non-streaming worker (e.g. a CLI print mode that returns output only at
        // the end) produces no incremental signal, so the stall/orphan guards would
        // judge a genuinely-working lineage idle. Let the worker report real forward
        // progress (artifact writes) back into the same clock a settlement resets, so
        // an actively-working lineage is not aborted or orphaned while it is silent.
        const reportProgress = (shouldAbortStalledLineages || shouldWatchPostExitOrphans)
          ? () => {
            if (activeAttempt.settled) return;
            activeAttempt.lastArtifactProgressAtMs = Date.now();
            markProgress();
            scheduleLagCeilingCheck();
          }
          : undefined;
        settleItem({
          item: items[index],
          index,
          worker,
          now,
          onEvent: emitEvent,
          attempt,
          emitSettledEvent: false,
          abortSignal: abortController ? abortController.signal : undefined,
          reportProgress,
          startedAtIso,
          startedAtMs,
          priority,
          effectiveRank,
        })
          .then((result) => {
            settleActiveAttempt(activeAttempt, result);
          })
          .catch((error) => {
            // The item settler is meant to capture worker failures; this keeps
            // an unexpected bug in the settler from wedging the whole pool.
            settleActiveAttempt(activeAttempt, buildPoolErrorResult(activeAttempt, error));
          });
      }
      scheduleLagCeilingCheck();
      schedulePostExitWatchdogCheck();
    };

    pump();
  });
}

/**
 * Build the ordered-results + summary envelope for a completed pool run.
 *
 * A lane whose artefacts are complete but which wrote out of scope still
 * succeeded, so it stays inside `succeeded`; that caveat gets its own count because it is
 * otherwise invisible to a reader of the summary.
 *
 * @param {Array<Object>} results - Per-item settlement results (ordered).
 * @param {Object} [widthRecord] - The width the pool ran at: the `configured` width,
 *   the `peakActive` slots actually held, the slot-time integral `occupancyMs` and the
 *   pool `wallMs`.
 * @param {number} [preempted] - Distinct lineages the pool requeued after a preempt, so a
 *   lineage preempted twice counts once and one that later settles failed still counts.
 * @returns {Object} { results, summary: { total, succeeded, failed, all_failed,
 *   completed_with_containment_advisory, concurrency, preempted, gauges,
 *   failure_classes } }.
 */
function buildPoolSummary(results, widthRecord = null, preempted = 0) {
  const total = results.length;
  const succeeded = results.filter((result) => result && result.status === 'fulfilled').length;
  const failed = total - succeeded;
  const completedWithContainmentAdvisory = results.filter((result) => {
    if (!result || !result.output) {
      return false;
    }
    return result.output.status === CONTAINMENT_ADVISORY_STATUS;
  }).length;
  const width = isRecord(widthRecord) ? widthRecord : {};
  const configured = normalizeConcurrency(width.configured);
  const observedPeak = normalizeNonNegativeDuration(width.peakActive);
  const occupancyMs = normalizeNonNegativeDuration(width.occupancyMs);
  const wallMs = normalizeNonNegativeDuration(width.wallMs);
  const gauges = buildPoolGauges({ total, settled: total, pending: 0, failed });
  const failureClasses = buildFailureClassRollup(results);
  return {
    results,
    summary: {
      total,
      succeeded,
      failed,
      all_failed: total > 0 && failed === total,
      completed_with_containment_advisory: completedWithContainmentAdvisory,
      concurrency: {
        configured,
        observed_peak: observedPeak,
        mean_in_flight: wallMs > 0 ? occupancyMs / wallMs : 0,
      },
      preempted: normalizeNonNegativeDuration(preempted),
      gauges,
      failure_classes: failureClasses,
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. STATUS LEDGER
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Append one JSONL event to the orchestration status ledger.
 *
 * Follows the `orchestration-status.log` ledger pattern: one line per lineage
 * lifecycle event (started / completed / failed / salvaged / converged).
 *
 * @param {string} ledgerPath - Path to the JSONL ledger file.
 * @param {Object} entry - A serializable event object.
 */
function appendStatusLedger(ledgerPath, entry) {
  fs.mkdirSync(path.dirname(ledgerPath), { recursive: true });
  fs.appendFileSync(ledgerPath, `${JSON.stringify(entry)}\n`);
}

/**
 * Write the orchestration summary JSON for a completed fan-out run.
 *
 * @param {string} summaryPath - Path to the summary JSON file.
 * @param {Object} summary - Summary payload (e.g. the pool summary plus
 *   salvage counts and per-lineage rollups).
 */
function writeOrchestrationSummary(summaryPath, summary) {
  fs.mkdirSync(path.dirname(summaryPath), { recursive: true });
  fs.writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  CONTAINMENT_ADVISORY_STATUS,
  runCappedPool,
  settleItem,
  buildPoolSummary,
  buildPoolGauges,
  classifyLineageFailure,
  detectOrphanedLineages,
  detectLiveLineages,
  isLineageAlive,
  readLedgerRecords,
  createWavePlannerInterface,
  markOrphanedLineages,
  readRetryCountsFromLedger,
  appendStatusLedger,
  writeOrchestrationSummary,
};
