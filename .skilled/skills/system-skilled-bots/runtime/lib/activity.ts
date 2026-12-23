// ───────────────────────────────────────────────────────────────────
// MODULE: Bots Activity
// ───────────────────────────────────────────────────────────────────
//
// The seven groups, their titles and their order follow OpenBot's
// app/src/lib/bot-lifecycle/activity-groups.ts (MIT, see
// THIRD-PARTY-NOTICES.md beside the runtime). A reader who knows that screen
// finds the same groups here in the same order, so the two reads can be
// compared without a translation table.
//
// This module is pure. It reads no file and prints nothing, so the text form
// and the JSON form are built from one payload and cannot disagree about what
// a group holds or where a row belongs.
//
// status.ts gathers the sources: the index snapshot, the live lease side
// files, the queued requests and the next fire of each installed schedule.
// Nothing here opens a path or asks the clock, so a caller decides what "now"
// means and a test can pin it.

import { HANDED_OFF, vendorLine } from './run-record.js';

import type { VendorFacts } from './run-record.js';
import type { IndexSnapshot, RunSummary } from './status-index.js';

// ───────────────────────────────────────────────────────────────────
// 1. GROUPS
// ───────────────────────────────────────────────────────────────────

/** The seven groups a reader sees, in the order they are shown. */
export const ACTIVITY_GROUPS = [
  { id: 'needs_you', title: 'Needs you' },
  { id: 'working', title: 'Working' },
  { id: 'scheduled', title: 'Scheduled' },
  { id: 'done', title: 'Done' },
  { id: 'stopped', title: 'Stopped' },
  { id: 'failed', title: 'Failed' },
  { id: 'recurring', title: 'Recurring' },
] as const;

/** One group id, taken from the group list so the two cannot drift apart. */
export type ActivityGroupId = (typeof ACTIVITY_GROUPS)[number]['id'];

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/**
 * One row of one group. Every row carries the same fields whatever its group, and only a recorded
 * run fills the trigger and duration, because only its record knows what started it and when it ended.
 */
export interface ActivityRow {
  trigger?: string | null;
  durationMs?: number | null;
  botId: string;
  identity: string;
  state: ActivityGroupId;
  at: string;
  actor: string | null;
  runId: string | null;
  schedule: string | null;
  /**
   * Why the row is where it is, in the runtime's own words: the refusal cause or exit reason of a
   * failed or stopped run, `no-update` for a quiet completed run, `handed-off` for a completed run
   * whose vendor still holds the work, the cause a queued request waits on. Null when the state says it all.
   */
  reason: string | null;
  /** What the reason alone does not say, such as the provider marker, the exit class or a wait's end. Null for none. */
  detail: string | null;
  /** What a live run is doing, read from its output log. Null on every other row. */
  progress: RunProgress | null;
  /** The vendor task of a delegated run as one line: its state, the pull request and the vendor's page. Absent on a local run. */
  vendor?: string;
}

/** One step of a live run, so a list can say what the bot is doing. */
export interface RunStep {
  /** The kind of a tool call, or `thinking` or `say`. */
  kind: string;
  /** One line: the tool's title or the first line of the thought or speech. `Thinking` for a thought with no words to show. */
  title: string;
  /** When the step began, ISO 8601. */
  since: string;
  /**
   * False once the step has ended, so a reader does not show a finished step as the current one. The
   * read of a run always sets it. A step without it comes from elsewhere and says nothing either way.
   */
  running?: boolean;
}

/** How far a live run has got, read from the tail of its stdout log without printing any of its text. */
export interface RunProgress {
  /** Bytes the child has written to its stdout log so far. */
  outputBytes: number;
  /** When the log last grew, ISO 8601, or null before the child wrote anything. */
  lastOutputAt: string | null;
  /** The type word of the last JSON event the child printed, such as `assistant` or `tool_use`, or null for plain text. */
  lastEvent: string | null;
  /** The step the run is at, from its cleaned steps file. Absent when there is none to show. No text output prints it. */
  step?: RunStep | null;
}

/** One group and the rows it holds, in the order the group list gives. */
export interface ActivityGroup {
  id: ActivityGroupId;
  title: string;
  rows: ActivityRow[];
}

/** The whole read. The version lets a reader refuse a payload it does not know. */
export interface ActivityPayload {
  version: 1;
  groups: ActivityGroup[];
}

/** The start a schedule row was installed from, as the describe seam takes it. */
export interface CronStart {
  kind: 'cron';
  expression: string;
}

/** Turns a cron start into the words a reader sees, or null when it cannot. */
export type DescribeStart = (start: CronStart) => string | null;

/** A run in flight, read from a held lease side file. */
export interface LiveRun {
  identity: string;
  botId: string;
  runId: string;
  dispatchedAt: string;
  actor: string | null;
  /** What the run is doing, when its output log could be read. */
  progress?: RunProgress | null;
  /** Set when the run died and its executor child still works and holds the bot. */
  leftoverChild?: { pid: number; deadline: string } | null;
}

/** A run request queued and not yet claimed. */
export interface QueuedRequest {
  identity: string;
  botId: string;
  enqueuedAt: string;
  /** Why the request waits: a busy bot or a provider outage. Absent when it never waited. */
  waitCause?: string | null;
  /** The earliest time a drain may run it. Absent means now. */
  notBefore?: string | null;
}

/** The next fire of one installed, unheld cron schedule. */
export interface ScheduleFire {
  identity: string;
  botId: string;
  at: string;
  actor: string | null;
  expression: string;
}

/** Everything the read needs, already gathered. Nothing here is read from disk. */
export interface ActivitySources {
  snapshot: IndexSnapshot;
  live: LiveRun[];
  queued: QueuedRequest[];
  fires: ScheduleFire[];
  now: Date;
  describe?: DescribeStart;
  /** Keys of snapshot items a derived read says are withdrawn, so they draw no needs_you row. */
  withdrawn?: ReadonlySet<string>;
  /** The vendor facts of each delegated run by its run key, from the record as it stands now. */
  vendors?: ReadonlyMap<string, VendorFacts>;
}

/** The key an item row and the withdrawn set share. */
export function withdrawnKey(identityKey: string, itemId: string): string {
  return `${identityKey}\u0000${itemId}`;
}

// ───────────────────────────────────────────────────────────────────
// 3. BUILD
// ───────────────────────────────────────────────────────────────────

/** One run row of the snapshot, named through the snapshot type so no second import is needed. */
type SnapshotRunRow = IndexSnapshot['runs'][number];

/** A run summary as the index stores it. A summary written before the actor existed has no key. */
type SummaryWithActor = RunSummary & { actor?: string | null };

/** The summary a run row carries, or null when its JSON does not parse. */
function parseSummary(row: SnapshotRunRow): SummaryWithActor | null {
  try {
    return JSON.parse(row.summary) as SummaryWithActor;
  } catch {
    return null;
  }
}

/**
 * The reason and detail a run row carries: why a run stopped or failed, that a completed one found
 * nothing to tell, or that its work went on at a vendor.
 */
function runWhy(summary: SummaryWithActor, state: ActivityGroupId, vendor: VendorFacts | null): { reason: string | null; detail: string | null } {
  const detail = typeof summary.exitDetail === 'string' && summary.exitDetail !== '' ? summary.exitDetail : null;
  if (state === 'done') {
    const reason = vendor?.working === true ? HANDED_OFF : summary.noUpdate === true ? 'no-update' : null;
    return { reason, detail: vendor === null ? null : vendorLine(vendor) };
  }
  const reason = summary.refusalCause ?? summary.exitReason;
  if (state === 'failed') return { reason, detail: detail ?? (summary.exitClass !== null ? `class ${summary.exitClass}` : null) };
  return { reason, detail };
}

/** One line for what a live run is doing, built from its progress and never from its output text. */
export function progressLine(progress: RunProgress | null | undefined, now: Date): string | null {
  if (progress === null || progress === undefined) return null;
  if (progress.lastOutputAt === null) return 'no output yet';
  const idle = Math.max(0, Math.round((now.getTime() - Date.parse(progress.lastOutputAt)) / 1000));
  const event = progress.lastEvent === null ? 'output' : `event ${progress.lastEvent}`;
  return `last ${event} ${idle}s ago, ${progress.outputBytes} bytes`;
}

/** The reason a working row carries when the run died and its executor child still holds the bot. */
export const LEFTOVER_CHILD = 'leftover-child';

/** What a leftover child's row says: whose child it is, when it is ended anyway, and how to end it now. */
export function leftoverLine(botId: string, leftover: { pid: number; deadline: string }): string {
  return `child pid ${leftover.pid} of a run that died holds the bot until ${leftover.deadline}; bots stop ${botId} ends it now`;
}

/** The actor a summary names, or null when it names none. */
function summaryActor(summary: SummaryWithActor): string | null {
  return typeof summary.actor === 'string' ? summary.actor : null;
}

/** The key an item and a run row share, so an item can find the run that parked on it. */
export function runKey(identityKey: string, runId: string): string {
  return `${identityKey}\u0000${runId}`;
}

/**
 * The group a run row lands in, or null when it draws no row at all. A parked
 * run is drawn as its open item, so it is left out here. A refusal with no
 * class is a stop rather than a fault, and a clean run records no class.
 */
export function runGroup(summary: SummaryWithActor): ActivityGroupId | null {
  if (summary.exitReason === 'awaiting-decision') return null;
  const refusal = summary.refusalCause ?? null;
  const exitClass = summary.exitClass ?? null;
  if (refusal !== null) return exitClass === null ? 'stopped' : 'failed';
  return exitClass === null ? 'done' : 'failed';
}

/** The window of finished runs under one approval: what completed and what failed. */
export interface SinceApproval {
  approvedAt: string;
  done: number;
  failed: number;
}

/**
 * Count the runs of one bot whose summary carries this approval key, grouping
 * them the way the activity read does so stopped and parked runs count as
 * neither.
 */
export function sinceApprovalOf(runs: readonly SummaryWithActor[], approvalKey: string, approvedAt: string): SinceApproval {
  let done = 0;
  let failed = 0;
  for (const summary of runs) {
    if (summary.approvalKey !== approvalKey) continue;
    const group = runGroup(summary);
    if (group === 'done') done += 1;
    else if (group === 'failed') failed += 1;
  }
  return { approvedAt, done, failed };
}

/** The one line the success window prints on a status row and a run detail. */
export function formatSinceApproval(since: SinceApproval): string {
  const total = since.done + since.failed;
  return total === 0 ? `since approval ${since.approvedAt}: no runs yet` : `since approval ${since.approvedAt}: ${since.done} of ${total} runs done`;
}

/** Compare two strings by code unit, so the order never depends on the locale. */
function compareText(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

/** Compare two run ids, with a null one last. */
function compareRunId(left: string | null, right: string | null): number {
  if (left === null) return right === null ? 0 : 1;
  if (right === null) return -1;
  return compareText(left, right);
}

/** The order inside one group: `at` first, then identity, botId and runId. */
function compareRows(newestFirst: boolean): (left: ActivityRow, right: ActivityRow) => number {
  return (left, right) => {
    const leftAt = Date.parse(left.at);
    const rightAt = Date.parse(right.at);
    if (leftAt !== rightAt) return newestFirst ? rightAt - leftAt : leftAt - rightAt;
    const byIdentity = compareText(left.identity, right.identity);
    if (byIdentity !== 0) return byIdentity;
    const byBotId = compareText(left.botId, right.botId);
    if (byBotId !== 0) return byBotId;
    return compareRunId(left.runId, right.runId);
  };
}

/**
 * Group every row the sources hold. A retired identity is left out, a parked
 * run draws no row of its own and a group with no rows is left out too, so the
 * payload names only what a reader can act on.
 */
export function buildActivity(sources: ActivitySources): ActivityPayload {
  const retired = new Set(sources.snapshot.retired.map((row) => row.identityKey));
  const describe = sources.describe;
  const rows: ActivityRow[] = [];
  const actorByRun = new Map<string, string | null>();

  for (const run of sources.snapshot.runs) {
    if (retired.has(run.identityKey)) continue;
    const summary = parseSummary(run);
    if (summary === null) continue;
    const actor = summaryActor(summary);
    actorByRun.set(runKey(run.identityKey, run.runId), actor);
    const state = runGroup(summary);
    if (state === null) continue;
    const vendor = sources.vendors?.get(runKey(run.identityKey, run.runId)) ?? null;
    const elapsed = Date.parse(summary.endedAt ?? '') - Date.parse(summary.dispatchedAt);
    rows.push({
      botId: run.botId, identity: run.identity, state, at: summary.dispatchedAt, actor, runId: summary.runId,
      trigger: typeof summary.source === 'string' ? summary.source : null,
      durationMs: elapsed >= 0 ? elapsed : null,
      schedule: null, ...runWhy(summary, state, vendor), progress: null,
      ...(vendor === null ? {} : { vendor: vendorLine(vendor) }),
    });
  }

  for (const item of sources.snapshot.items) {
    if (retired.has(item.identityKey)) continue;
    if (sources.withdrawn?.has(withdrawnKey(item.identityKey, item.itemId)) === true) continue;
    if (item.answeredAt !== null) continue;
    if (!(sources.now.getTime() < Date.parse(item.expiresAt))) continue;
    rows.push({
      botId: item.botId,
      identity: item.identity,
      state: 'needs_you',
      at: item.createdAt,
      actor: actorByRun.get(runKey(item.identityKey, item.runId)) ?? null,
      runId: item.runId,
      schedule: null,
      reason: null,
      detail: null,
      progress: null,
    });
  }

  for (const live of sources.live) {
    const progress = live.progress ?? null;
    const leftover = live.leftoverChild ?? null;
    const reason = leftover === null ? null : LEFTOVER_CHILD;
    const detail = leftover === null ? progressLine(progress, sources.now) : leftoverLine(live.botId, leftover);
    rows.push({ botId: live.botId, identity: live.identity, state: 'working', at: live.dispatchedAt, actor: live.actor, runId: live.runId, schedule: null, reason, detail, progress });
  }

  for (const queued of sources.queued) {
    const waits = typeof queued.notBefore === 'string' && Date.parse(queued.notBefore) > sources.now.getTime();
    rows.push({
      botId: queued.botId,
      identity: queued.identity,
      state: 'scheduled',
      at: queued.enqueuedAt,
      actor: null,
      runId: null,
      schedule: null,
      reason: queued.waitCause ?? null,
      detail: waits ? `waits until ${queued.notBefore as string}` : null,
      progress: null,
    });
  }

  for (const fire of sources.fires) {
    const schedule = describe === undefined ? null : (describe({ kind: 'cron', expression: fire.expression }) ?? null);
    rows.push({ botId: fire.botId, identity: fire.identity, state: 'scheduled', at: fire.at, actor: fire.actor, runId: null, schedule, reason: null, detail: null, progress: null });
    rows.push({ botId: fire.botId, identity: fire.identity, state: 'recurring', at: fire.at, actor: fire.actor, runId: null, schedule, reason: null, detail: null, progress: null });
  }

  const groups: ActivityGroup[] = [];
  for (const group of ACTIVITY_GROUPS) {
    const newestFirst = group.id !== 'scheduled' && group.id !== 'recurring';
    const held = rows.filter((row) => row.state === group.id).sort(compareRows(newestFirst));
    if (held.length > 0) groups.push({ id: group.id, title: group.title, rows: held });
  }

  return { version: 1, groups };
}

// ───────────────────────────────────────────────────────────────────
// 4. TEXT
// ───────────────────────────────────────────────────────────────────

/**
 * The payload as terminal lines: one heading per group, then one tab-separated
 * line per row. A null actor or run id prints `-`, and the schedule, reason
 * and detail fields are printed only when they are set. An empty payload gives no lines, so the caller
 * prints its own empty message.
 */
export function formatActivity(payload: ActivityPayload): string[] {
  const lines: string[] = [];
  for (const group of payload.groups) {
    lines.push(`${group.id}\t${group.title}`);
    for (const row of group.rows) {
      const parts = [row.botId, row.identity, row.at, `actor ${row.actor ?? '-'}`, `run ${row.runId ?? '-'}`];
      if (row.schedule !== null) parts.push(`schedule ${row.schedule}`);
      if (row.reason !== null) parts.push(`reason ${row.reason}`);
      if (row.detail !== null) parts.push(`detail ${row.detail}`);
      lines.push(`\t${parts.join('\t')}`);
    }
  }
  return lines;
}

// ───────────────────────────────────────────────────────────────────
// 5. EXPLAIN
// ───────────────────────────────────────────────────────────────────

/**
 * One bot's rows as sentences a person reads: the bot, the group, the time,
 * the run, then why the row is there and what more is known. A row with no
 * reason says only where it is.
 */
export function formatExplain(payload: ActivityPayload, botId: string): string[] {
  const lines: string[] = [];
  for (const group of payload.groups) {
    for (const row of group.rows) {
      if (row.botId !== botId) continue;
      const head = `${row.botId} ${row.state} ${row.at} run ${row.runId ?? '-'}`;
      const why = row.reason === null ? (row.detail === null ? 'no reason recorded' : row.detail) : row.detail === null ? row.reason : `${row.reason} (${row.detail})`;
      lines.push(`${head}: ${why}`);
    }
  }
  return lines;
}
