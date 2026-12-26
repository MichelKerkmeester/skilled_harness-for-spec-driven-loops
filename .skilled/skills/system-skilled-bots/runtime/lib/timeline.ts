// ───────────────────────────────────────────────────────────────────
// MODULE: Bots Timeline
// ───────────────────────────────────────────────────────────────────
//
// One bot's whole story as one ordered list: its schedule first, then its
// conversation messages, its runs and its questions, oldest first.
//
// A question a chat run parked is stored twice, once as a bot message that
// reads `needs you: <question> (item <id>)` and once as the item itself. The
// join keys on the item id, so the question draws once, as the item, which
// carries its options, its expiry and its answer. A message whose item is not
// shown stays, so nothing said in the conversation disappears.
//
// A source that did not read is marked rather than failing the whole read, so
// a broken transcript still leaves the runs and the questions on the page.
//
// This module is pure. It reads no file and asks no clock.

import { NEEDS_YOU_PREFIX } from './conversation.js';
import { identityKey } from './identity.js';

import type { ActivityPayload, RunProgress } from './activity.js';
import type { ConversationMessage } from './conversation.js';
import type { QuestionFacts, QuestionPayload } from './question-facts.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────────

/** The same fields, each one null when it is not known. */
type Nullable<T> = { [K in keyof T]: T[K] | null };

/** Whether one source read. */
export type SourceState = 'ok' | 'error';

/** The schedule line: what starts the bot, in words, and when it fires next. */
export interface ScheduleEntry {
  kind: 'schedule';
  summary: string | null;
  nextFireAt: string | null;
}

/** One stored conversation message. */
export interface MessageEntry {
  kind: 'message';
  id: string;
  at: string;
  role: ConversationMessage['role'];
  by: string;
  text: string;
  runId: string | null;
}

/** One run: in flight, queued, or finished. */
export interface RunEntry {
  kind: 'run';
  trigger?: string | null;
  durationMs?: number | null;
  at: string;
  runId: string | null;
  state: 'working' | 'queued' | 'done' | 'failed' | 'stopped';
  actor: string | null;
  reason: string | null;
  detail: string | null;
  progress: RunProgress | null;
  /** The vendor task of a delegated run as one line. Absent on a local run. */
  vendor?: string;
}

/** One question, with what the inbox read says about it and its answer once it has one. */
export interface ItemEntry extends Partial<Nullable<QuestionFacts>> {
  kind: 'item';
  id: string;
  at: string;
  itemKind: string | null;
  question: string;
  state: string;
  options: string[] | null;
  expiresAt: string;
  answer: unknown;
  grants: unknown;
  /** What the inbox read says about the action, passed on as it stands so a card needs no second read. */
  actionKind?: string | null;
  args?: unknown;
  standing?: unknown;
  askedAgain?: string | null;
  /** Where an answer came from, null when it does not say. Absent on every other item. */
  surface?: string | null;
  /** Why a withdrawn item can no longer be answered, absent on every other item. */
  withdrawnCause?: string | null;
  /** The stored questions of a batch with the facts of each one. Absent on every other item. */
  questions?: QuestionPayload[];
}

/** One entry of the timeline. */
export type TimelineEntry = ScheduleEntry | MessageEntry | RunEntry | ItemEntry;

/** One bot's timeline. */
export interface TimelinePayload {
  version: 1;
  botId: string;
  transcript: SourceState;
  runs: SourceState;
  items: SourceState;
  /** True when older runs were left out to keep the newest ones. */
  truncated: boolean;
  entries: TimelineEntry[];
}

/** One inbox item as the inbox read prints it. */
export interface TimelineItem extends Partial<QuestionFacts> {
  id: string;
  botId: string;
  kind: string | null;
  question: string;
  state: string;
  options: string[] | null;
  createdAt: string;
  expiresAt: string;
  answer: unknown;
  grants: unknown;
  actionKind?: string | null;
  args?: unknown;
  standing?: unknown;
  askedAgain?: string | null;
  withdrawnCause?: string | null;
  /** The stored questions of a batch with the facts of each one, as the inbox read prints them. Absent on every other item. */
  questions?: QuestionPayload[];
}

/** One routine row as the routines read prints it; only the fields the schedule line shows. */
export interface TimelineRoutine {
  botId: string;
  starts: Array<{ summary?: string | null }>;
  nextFireAt: string | null;
}

/** Everything one bot's timeline needs, each source null when it did not read. */
export interface TimelineSources {
  botId: string;
  identity: string | null;
  messages: readonly ConversationMessage[] | null;
  activity: ActivityPayload | null;
  items: readonly TimelineItem[] | null;
  routine: TimelineRoutine | null;
  /** Show answered items too. Open and expired ones always show, and so does one a standing grant answered. */
  answered: boolean;
}

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The most runs one timeline holds; older ones are left out and the payload says so. */
export const TIMELINE_MAX_RUNS = 200;

/** The order entries that share one instant take, so the order never depends on the source order. */
const KIND_ORDER: Record<TimelineEntry['kind'], number> = { schedule: 0, message: 1, run: 2, item: 3 };

/** The facts of a question an entry passes on as the inbox read printed them, so a card on the page needs no second read. */
const FACT_KEYS = Object.keys({
  asks: true, asked: true, yesNo: true, masked: true, commandKinds: true, kindShown: true, clash: true, where: true,
  notice: true, changedKeys: true, askedAgainAt: true, proposal: true,
} satisfies Record<keyof QuestionFacts, true>) as (keyof QuestionFacts)[];

// The id a parked-question message ends with, as the conversation module writes it.
const ITEM_SUFFIX = /\(item ([^()\s]+)\)$/;

// ───────────────────────────────────────────────────────────────────
// 3. BUILD
// ───────────────────────────────────────────────────────────────────

/** The item id a parked-question message names, or null for any other message. */
export function parkedItemId(message: Pick<ConversationMessage, 'role' | 'text'>): string | null {
  if (message.role !== 'bot' || !message.text.startsWith(NEEDS_YOU_PREFIX)) return null;
  return ITEM_SUFFIX.exec(message.text)?.[1] ?? null;
}

/** Whether a standing grant gave an item's answer. Nobody saw that question, so the timeline always tells it. */
function answeredByGrant(item: TimelineItem): boolean {
  return typeof item.answer === 'object' && item.answer !== null && typeof (item.answer as { grantId?: unknown }).grantId === 'string';
}

/** Where an answer came from: `terminal`, which the screen is too, or `channel:<name>`. */
function surfaceOf(answer: unknown): string | null {
  const surface = typeof answer === 'object' && answer !== null ? (answer as { surface?: unknown }).surface : undefined;
  return typeof surface === 'string' ? surface : null;
}

function runEntries(sources: TimelineSources): { runs: RunEntry[]; truncated: boolean } {
  if (sources.activity === null || sources.identity === null) return { runs: [], truncated: false };
  const own = identityKey(sources.identity);
  const rows = sources.activity.groups.flatMap((group) => group.rows).filter((row) => row.botId === sources.botId && identityKey(row.identity) === own);
  // A schedule fire is drawn twice by activity, as scheduled and recurring, and belongs to the schedule
  // line; a queued request is scheduled alone.
  const fires = new Set(rows.filter((row) => row.state === 'recurring').map((row) => row.at));
  const runs: RunEntry[] = [];
  for (const row of rows) {
    if (row.state === 'needs_you' || row.state === 'recurring') continue;
    if (row.state === 'scheduled' && fires.has(row.at)) continue;
    const state = row.state === 'scheduled' ? 'queued' : row.state;
    runs.push({
      kind: 'run', at: row.at, runId: row.runId, state, actor: row.actor,
      trigger: row.trigger ?? null, durationMs: row.durationMs ?? null,
      reason: row.reason, detail: row.detail, progress: row.progress,
      ...(row.vendor === undefined ? {} : { vendor: row.vendor }),
    });
  }
  runs.sort((left, right) => Date.parse(right.at) - Date.parse(left.at));
  return { runs: runs.slice(0, TIMELINE_MAX_RUNS), truncated: runs.length > TIMELINE_MAX_RUNS };
}

function scheduleEntry(sources: TimelineSources): ScheduleEntry | null {
  const fire = sources.activity?.groups
    .flatMap((group) => group.rows)
    .find((row) => row.state === 'recurring' && row.botId === sources.botId && sources.identity !== null && identityKey(row.identity) === identityKey(sources.identity));
  const summary = sources.routine?.starts[0]?.summary ?? fire?.schedule ?? null;
  const nextFireAt = sources.routine?.nextFireAt ?? fire?.at ?? null;
  if (sources.routine === null && fire === undefined) return null;
  return { kind: 'schedule', summary, nextFireAt };
}

function compareEntries(left: TimelineEntry, right: TimelineEntry): number {
  const leftAt = left.kind === 'schedule' ? Number.NEGATIVE_INFINITY : Date.parse(left.at);
  const rightAt = right.kind === 'schedule' ? Number.NEGATIVE_INFINITY : Date.parse(right.at);
  if (leftAt !== rightAt) return leftAt < rightAt ? -1 : 1;
  const byKind = KIND_ORDER[left.kind] - KIND_ORDER[right.kind];
  if (byKind !== 0) return byKind;
  const leftId = 'id' in left ? left.id : left.kind === 'run' ? (left.runId ?? '') : '';
  const rightId = 'id' in right ? right.id : right.kind === 'run' ? (right.runId ?? '') : '';
  return leftId < rightId ? -1 : leftId > rightId ? 1 : 0;
}

/**
 * Join one bot's sources into one timeline, the schedule first and every other
 * entry oldest first. The newest runs are kept when there are more than the
 * timeline holds.
 */
export function buildTimeline(sources: TimelineSources): TimelinePayload {
  const items: ItemEntry[] = (sources.items ?? [])
    .filter((item) => item.botId === sources.botId && (sources.answered || item.state !== 'answered' || answeredByGrant(item)))
    .map((item) => ({
      kind: 'item',
      id: item.id,
      at: item.createdAt,
      itemKind: item.kind,
      question: item.question,
      state: item.state,
      options: item.options,
      expiresAt: item.expiresAt,
      answer: item.answer,
      grants: item.grants,
      actionKind: item.actionKind ?? null,
      args: item.args ?? null,
      standing: item.standing ?? null,
      askedAgain: item.askedAgain ?? null,
      ...Object.fromEntries(FACT_KEYS.map((key) => [key, item[key] ?? null])),
      // The answer object passes on as it stands, so a batch answer keeps its per-question answers inside it.
      ...(item.questions === undefined ? {} : { questions: item.questions }),
      ...(item.state === 'answered' ? { surface: surfaceOf(item.answer) } : {}),
      ...(typeof item.withdrawnCause === 'string' ? { withdrawnCause: item.withdrawnCause } : {}),
    }));
  const shownItems = new Set(items.map((item) => item.id));

  const messages: MessageEntry[] = [];
  for (const message of sources.messages ?? []) {
    const parked = parkedItemId(message);
    if (parked !== null && shownItems.has(parked)) continue;
    messages.push({ kind: 'message', id: message.id, at: message.at, role: message.role, by: message.by, text: message.text, runId: message.runId });
  }

  const { runs, truncated } = runEntries(sources);
  const schedule = scheduleEntry(sources);
  const entries: TimelineEntry[] = [...(schedule === null ? [] : [schedule]), ...messages, ...runs, ...items].sort(compareEntries);

  return {
    version: 1,
    botId: sources.botId,
    transcript: sources.messages === null ? 'error' : 'ok',
    runs: sources.activity === null ? 'error' : 'ok',
    items: sources.items === null ? 'error' : 'ok',
    truncated,
    entries,
  };
}

// ───────────────────────────────────────────────────────────────────
// 4. TEXT
// ───────────────────────────────────────────────────────────────────

/** The timeline as terminal lines, one per entry, with a line for each source that did not read. */
export function formatTimeline(payload: TimelinePayload): string[] {
  const lines: string[] = [];
  for (const source of ['transcript', 'runs', 'items'] as const) {
    if (payload[source] === 'error') lines.push(`${source} unavailable`);
  }
  if (payload.truncated) lines.push(`older runs left out; the newest ${TIMELINE_MAX_RUNS} are shown`);
  for (const entry of payload.entries) {
    if (entry.kind === 'schedule') lines.push(`schedule\t${entry.summary ?? '-'}\tnext ${entry.nextFireAt ?? '-'}`);
    else if (entry.kind === 'message') lines.push(`${entry.at}\t${entry.role === 'human' ? entry.by : payload.botId}\t${entry.text.split('\n')[0]}`);
    else if (entry.kind === 'run') lines.push(`${entry.at}\trun ${entry.state}\t${entry.runId ?? '-'}${entry.reason === null ? '' : `\treason ${entry.reason}`}${entry.vendor === undefined ? '' : `\t${entry.vendor}`}`);
    else lines.push(`${entry.at}\titem ${entry.state}\t${entry.id}\t${entry.question}${typeof entry.withdrawnCause === 'string' ? `\twithdrawn ${entry.withdrawnCause}` : ''}`);
  }
  return lines;
}
