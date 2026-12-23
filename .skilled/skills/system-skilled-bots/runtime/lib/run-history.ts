// ───────────────────────────────────────────────────────────────────
// MODULE: Run History
// ───────────────────────────────────────────────────────────────────
//
// What a reader asks for when they want every run rather than one bot's
// latest answer: one entry per run record under the state root, newest
// first, and one line per entry for a terminal.
//
// Every record comes from the source the status index is built from,
// through that source's own reader, so a record the index would refuse is
// refused here too and named as skipped instead of dropped. It is a pure
// read: nothing is created, written or renamed, so calling it on a state
// root that does not exist answers empty and leaves the path absent. An
// unknown cost stays null the whole way through, because a cost that was
// never measured must not read as a free run.

import { formatSinceApproval, sinceApprovalOf } from './activity.js';
import { approvalKeyOf, readApproval } from './approval.js';
import { identityKey } from './identity.js';
import { pullRequestLine, readRunRecord, vendorFacts } from './run-record.js';
import { grantIdParts, isSafeSegment } from './state-root.js';
import { identityKeys, openIndexInMemory, readIndex, readRecords } from './status-index.js';

import type { SinceApproval } from './activity.js';
import type { InjectionWarning } from './injection-scan.js';
import type { RunChange } from './run-changes.js';
import type { DeliveryEntry, PullRequestEvidence, RequestGrant, RunRecord, VendorFacts } from './run-record.js';
import type { GrantIdParts } from './state-root.js';
import type { RunSummary } from './status-index.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────────

/** One run as the history lists it. */
export interface RunHistoryEntry {
  /** The repository the run belonged to, as `owner/name`. */
  identity: string;
  botId: string;
  runId: string;
  /** When the run was dispatched, an ISO instant. */
  dispatchedAt: string;
  /** The raw stop or failure reason, kept as the record holds it. */
  exitReason: string;
  /** Who can fix a failed run, null for a run that did not fail. */
  exitClass: string | null;
  /** Measured elapsed minutes, null when the run measured none. */
  durationMinutes: number | null;
  /** Measured cost in US dollars, null when the cost is unknown. */
  costUsd: number | null;
  /**
   * Where the cost came from and who pays, or why it is unknown; null on a record that names none.
   * Only the JSON read carries it: the plain line keeps its old form.
   */
  costSource: string | null;
}

/** What one history read returns: the entries newest first and the record files that did not read. */
export interface RunHistory {
  entries: RunHistoryEntry[];
  skipped: string[];
}

// ───────────────────────────────────────────────────────────────────
// 2. READ
// ───────────────────────────────────────────────────────────────────

/** One record as an entry, carrying a null measure through as null so an unknown cost never reads as zero. */
function entryOf(record: RunRecord): RunHistoryEntry {
  return {
    identity: record.identity.repository,
    botId: record.identity.botId,
    runId: record.identity.runId,
    dispatchedAt: record.dispatch.dispatchedAt,
    exitReason: record.exit.reason,
    exitClass: record.exit.class,
    durationMinutes: record.budget.measured.elapsedMinutes,
    costUsd: record.budget.measured.costUsd,
    costSource: record.budget.measured.costSource ?? null,
  };
}

/**
 * Newest first by dispatch instant, then by run id, so two runs of one fire
 * keep a fixed order between reads instead of swapping places.
 */
function newestFirst(a: RunHistoryEntry, b: RunHistoryEntry): number {
  if (a.dispatchedAt !== b.dispatchedAt) return a.dispatchedAt < b.dispatchedAt ? 1 : -1;
  if (a.runId !== b.runId) return a.runId < b.runId ? 1 : -1;
  return 0;
}

/**
 * List every run record under the state root, newest first, with the paths
 * of the records that did not read. Only the records folders are read, so a
 * state root that does not exist answers empty rather than throwing.
 */
export function listRunHistory(stateRoot: string): RunHistory {
  const entries: RunHistoryEntry[] = [];
  const skipped: string[] = [];
  for (const key of identityKeys(stateRoot)) {
    const read = readRecords(stateRoot, key);
    skipped.push(...read.skipped);
    for (const record of read.records) entries.push(entryOf(record));
  }
  entries.sort(newestFirst);
  return { entries, skipped };
}

// ───────────────────────────────────────────────────────────────────
// 3. LINE
// ───────────────────────────────────────────────────────────────────

/**
 * One tab-separated line for an entry: the dispatch instant, identity, bot,
 * run, exit, duration and cost, in that order.
 */
export function formatRunLine(entry: RunHistoryEntry): string {
  // An unknown cost prints a dash and never `$0`, so a run whose cost was
  // not measured cannot read as a run that cost nothing.
  const duration = entry.durationMinutes === null ? 'duration -' : `duration ${Number(entry.durationMinutes.toFixed(1))}m`;
  const cost = entry.costUsd === null ? 'cost -' : `cost $${Number(entry.costUsd.toFixed(4))}`;
  return [entry.dispatchedAt, entry.identity, entry.botId, entry.runId, entry.exitReason, duration, cost].join('\t');
}

// ───────────────────────────────────────────────────────────────────
// 4. ONE RUN
// ───────────────────────────────────────────────────────────────────

/** What one run did, as `bots runs show` prints it. */
export interface RunDetail {
  identity: string;
  botId: string;
  runId: string;
  source: string;
  dispatchedAt: string;
  exit: { reason: string; class: string | null; detail: string | null; refusal: string | null };
  durationMinutes: number | null;
  costUsd: number | null;
  costSource: string | null;
  noUpdate: boolean;
  delivery: DeliveryEntry[];
  /** The pull request step's own evidence, or null when the bot declares no such step. */
  pullRequest: PullRequestEvidence | null;
  /** That evidence as the one line the record reads it as, or null with no evidence. */
  pullRequestLine: string | null;
  /** The vendor task of a delegated run. Absent on a local run. */
  vendor?: VendorFacts;
  runFolder: string;
  /** A tree the run kept, with its branch and what changed in it; null when the run kept none. `workCommit` is absent when the request named none. */
  worktree: { path: string; branch: string | null; workCommit?: string; keptReason: string | null; diffStat: string | null } | null;
  /** The files the run changed, measured without the bot's own word for it; null when it kept no copy and could not write. */
  change: RunChange | null;
  /** The run's final answer, from the copy the post-run scan redacted and checked again; null when there is none. */
  answer: string | null;
  /** The runs of the bot done and failed under the approval now in force, or null when no approval reads. */
  sinceApproval: SinceApproval | null;
  /** Who answered the question behind this run, null when none was. With a `grantId` in the grant nobody saw it. */
  answeredBy: string | null;
  /** Its kind reads bypass when a bypass answered the run's own question. */
  grant: (Omit<RequestGrant, 'kind'> & { kind: GrantIdParts['kind'] }) | null;
  /** The injection rules the queued request's text tripped, audit only. Absent when it tripped none. */
  injectionWarnings?: InjectionWarning[];
}

/** The record of one run, looked up by its id in one identity, or across every identity when none is named; null when none holds it. */
export function findRunRecord(stateRoot: string, runId: string, identity: string | null = null): RunRecord | null {
  if (!isSafeSegment(runId)) return null;
  if (identity !== null) {
    const read = readRunRecord(stateRoot, identity, runId);
    return read.ok ? read.value.record : null;
  }
  for (const key of identityKeys(stateRoot)) {
    const read = readRunRecord(stateRoot, decodeURIComponent(key), runId);
    if (read.ok) return read.value.record;
  }
  return null;
}

/** The success window of a run's bot from the status index snapshot and its approval, or null when none reads. */
export function sinceApprovalForRun(stateRoot: string, record: RunRecord): SinceApproval | null {
  const approval = readApproval(stateRoot, record.identity.repository, record.identity.botId);
  if (approval === null) return null;
  const opened = openIndexInMemory(stateRoot);
  if (!opened.ok) return null;
  try {
    const snapshot = readIndex(opened.value);
    const key = identityKey(record.identity.repository);
    const summaries: RunSummary[] = [];
    for (const row of snapshot.runs) {
      if (row.identityKey !== key || row.botId !== record.identity.botId) continue;
      try {
        summaries.push(JSON.parse(row.summary) as RunSummary);
      } catch {
        // A summary that does not parse names no run to count.
      }
    }
    return sinceApprovalOf(summaries, approvalKeyOf(approval), approval.approvedAt);
  } finally {
    opened.value.close();
  }
}

/** A measured change in the words git counts one in, or null when it was not counted. */
function diffStatOf(change: RunChange | null): string | null {
  if (change === null || change.state !== 'read') return null;
  // Above the most files that are named, the folders count the files that `files` does not name.
  const count = change.folders.reduce((sum, folder) => sum + folder.new + folder.changed + folder.deleted, change.files.length);
  if (count === 0) return 'no changes';
  const lines = (sum: number | null, word: string, sign: string): string => (sum === null || sum === 0 ? '' : `, ${sum} ${word}${sum === 1 ? '' : 's'}(${sign})`);
  return `${count} file${count === 1 ? '' : 's'} changed${lines(change.added, 'insertion', '+')}${lines(change.removed, 'deletion', '-')}`;
}

/** The detail of one run from its record, the answer, the measured change and success window a caller read. */
export function runDetail(record: RunRecord, answer: string | null, change: RunChange | null, sinceApproval: SinceApproval | null = null): RunDetail {
  const tree = record.evidence.worktree;
  const kept = tree !== undefined && tree !== null && tree.disposition === 'kept' && record.evidence.worktreePath !== null;
  const pull = record.evidence.pullRequest ?? null;
  const vendor = vendorFacts(record.evidence);
  return {
    identity: record.identity.repository,
    botId: record.identity.botId,
    runId: record.identity.runId,
    source: record.dispatch.source,
    dispatchedAt: record.dispatch.dispatchedAt,
    exit: { reason: record.exit.reason, class: record.exit.class, detail: record.exit.detail ?? null, refusal: record.exit.refusal?.cause ?? null },
    durationMinutes: record.budget.measured.elapsedMinutes,
    costUsd: record.budget.measured.costUsd,
    costSource: record.budget.measured.costSource ?? null,
    noUpdate: record.noUpdate === true,
    delivery: record.delivery,
    pullRequest: pull,
    pullRequestLine: pull === null ? null : pullRequestLine(pull),
    ...(vendor === null ? {} : { vendor }),
    runFolder: record.evidence.runFolder,
    worktree: kept
      ? {
          path: record.evidence.worktreePath as string,
          branch: record.evidence.branch,
          ...(tree.workCommit !== undefined ? { workCommit: tree.workCommit } : {}),
          keptReason: tree.keptReason,
          diffStat: diffStatOf(change),
        }
      : null,
    change,
    answer,
    sinceApproval,
    answeredBy: record.answeredBy ?? null,
    grant: answerGrant(record),
    ...(record.request.injectionWarnings !== undefined && record.request.injectionWarnings.length > 0 ? { injectionWarnings: record.request.injectionWarnings } : {}),
  };
}

/** The approval behind a run: the one it goes on from, or the standing grant that answered its own question. */
function answerGrant(record: RunRecord): RunDetail['grant'] {
  if (record.request.grant !== undefined && record.request.grant !== null) return record.request.grant;
  const grantId = record.answeredByGrant;
  const parts = grantId === undefined ? null : grantIdParts(grantId);
  if (grantId === undefined || parts === null) return null;
  return { itemId: record.identity.runId, kind: parts.kind, scope: 'once', by: record.answeredBy ?? 'unknown', grantId };
}

/** The detail as terminal lines: one fact per line, then the answer under its own heading. */
export function formatRunDetail(detail: RunDetail): string[] {
  const duration = detail.durationMinutes === null ? '-' : `${Number(detail.durationMinutes.toFixed(1))}m`;
  const cost = detail.costUsd === null ? '-' : `$${Number(detail.costUsd.toFixed(4))}`;
  const lines = [
    `run ${detail.runId}`,
    `bot ${detail.botId} (${detail.identity})`,
    `dispatched ${detail.dispatchedAt} from ${detail.source}`,
    `exit ${detail.exit.reason}${detail.exit.class !== null ? ` class ${detail.exit.class}` : ''}${detail.exit.refusal !== null ? ` refused ${detail.exit.refusal}` : ''}${detail.exit.detail !== null ? `: ${detail.exit.detail}` : ''}`,
    `duration ${duration} cost ${cost}${detail.noUpdate ? ' no update' : ''}`,
  ];
  if (detail.sinceApproval !== null) lines.push(formatSinceApproval(detail.sinceApproval));
  if (detail.injectionWarnings !== undefined) {
    lines.push(`warning request text tripped ${detail.injectionWarnings.map((warning) => `${warning.rule} (${warning.severity})`).join(', ')}; nothing was refused`);
  }
  for (const entry of detail.delivery) lines.push(`delivery ${entry.channel} ${entry.target} ${entry.state}${entry.evidence !== null ? ` ${entry.evidence}` : ''}`);
  if (detail.vendor !== undefined) lines.push(`vendor ${detail.vendor.state}${detail.vendor.url === null ? '' : ` ${detail.vendor.url}`}`);
  // The pull request line is the step's own words, made in one place, so what the
  // operator reads here is what the run message says.
  if (detail.pullRequestLine !== null) lines.push(detail.pullRequestLine);
  if (detail.worktree !== null) {
    const commit = detail.worktree.workCommit !== undefined ? ` commit ${detail.worktree.workCommit.slice(0, 12)}` : '';
    lines.push(`worktree ${detail.worktree.path} branch ${detail.worktree.branch ?? '-'}${commit} kept ${detail.worktree.keptReason ?? '-'}${detail.worktree.diffStat !== null ? `: ${detail.worktree.diffStat}` : ''}`);
  }
  lines.push(`run folder ${detail.runFolder}`);
  lines.push(detail.answer === null ? 'answer: none' : 'answer:');
  if (detail.answer !== null) lines.push(...detail.answer.split(/\r?\n/));
  return lines;
}
