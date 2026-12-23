// ───────────────────────────────────────────────────────────────────
// MODULE: Bots Board
// ───────────────────────────────────────────────────────────────────
//
// Every bot of one checkout once, in the group of its most urgent state.
//
// The activity read draws one row per run, open item, live run, queued request
// and schedule fire, so one bot shows up several times there. This module folds
// those rows, the open inbox items and the routine rows into one row per bot.
// Six groups replace activity's seven: a stopped run reads as done and a
// recurring fire reads as scheduled, and a bot with nothing to show is idle.
//
// This module is pure. It reads no file and asks no clock, so the CLI gathers
// the sources and a test can hand in any mix of them.

import { identityKey } from './identity.js';
import { HANDED_OFF } from './run-record.js';

import type { ActivityPayload, ActivityRow } from './activity.js';

// ───────────────────────────────────────────────────────────────────
// 1. GROUPS
// ───────────────────────────────────────────────────────────────────

/** The six groups, most urgent first. A bot lands in the first one that applies. */
export const BOARD_GROUPS = ['needs_you', 'failed', 'working', 'scheduled', 'done', 'idle'] as const;

/** One board group id. */
export type BoardGroupId = (typeof BOARD_GROUPS)[number];

// ───────────────────────────────────────────────────────────────────
// 2. TYPES
// ───────────────────────────────────────────────────────────────────

/** One inbox item as the inbox read prints it; only the fields the board counts. */
export interface BoardItem {
  botId: string;
  state: string;
}

/** One routine row as the routines read prints it; only the fields the board shows. */
export interface BoardRoutine {
  botId: string;
  starts: Array<{ summary?: string | null }>;
  nextFireAt: string | null;
}

/** The last finished run of a bot: when, how it ended and why. */
export interface BoardLastRun {
  runId: string | null;
  at: string;
  state: 'done' | 'failed' | 'stopped';
  reason: string | null;
}

/** One bot, once. */
export interface BoardRow {
  id: string;
  group: BoardGroupId;
  /** Open needs-you items of this bot. */
  openItems: number;
  /** The schedule in words, from the routine block or the installed schedule. Null when the bot has none. */
  schedule: string | null;
  /** The next fire, ISO 8601, or null when nothing is due. */
  nextFireAt: string | null;
  lastRun: BoardLastRun | null;
}

/** The whole board. The version lets a reader refuse a payload it does not know. */
export interface BoardPayload {
  version: 1;
  identity: string | null;
  rows: BoardRow[];
}

/** Everything the board needs, already read. */
export interface BoardSources {
  /** The checkout's identity; rows of any other identity are left out. Null while the checkout has none. */
  identity: string | null;
  /** The bots the checkout defines. A bot with rows but no definition still gets a row. */
  bots: readonly string[];
  activity: ActivityPayload;
  /** The checkout's inbox items, which are already scoped to its identity. */
  items: readonly BoardItem[];
  routines: readonly BoardRoutine[];
}

// ───────────────────────────────────────────────────────────────────
// 3. BUILD
// ───────────────────────────────────────────────────────────────────

/** What one bot's rows say, gathered before a group is picked. */
interface BotFacts {
  openItems: number;
  working: boolean;
  scheduled: boolean;
  lastRun: BoardLastRun | null;
  fireAt: string | null;
  fireSchedule: string | null;
}

function emptyFacts(): BotFacts {
  return { openItems: 0, working: false, scheduled: false, lastRun: null, fireAt: null, fireSchedule: null };
}

/** The earlier of two ISO times, either of which may be missing. */
function earlier(left: string | null, right: string): string {
  if (left === null) return right;
  return Date.parse(right) < Date.parse(left) ? right : left;
}

function noteRow(facts: BotFacts, row: ActivityRow): void {
  if (row.state === 'working') facts.working = true;
  if (row.state === 'scheduled' || row.state === 'recurring') {
    facts.scheduled = true;
    // A fire row carries its schedule in words; a queued request carries none and is no fire.
    if (row.state === 'recurring') {
      facts.fireAt = earlier(facts.fireAt, row.at);
      if (facts.fireSchedule === null) facts.fireSchedule = row.schedule;
    }
  }
  if (row.state === 'done' || row.state === 'failed' || row.state === 'stopped') {
    // Only the newest finished run counts, so a failure the bot has since run past is no longer urgent.
    if (facts.lastRun === null || Date.parse(row.at) > Date.parse(facts.lastRun.at)) {
      facts.lastRun = { runId: row.runId, at: row.at, state: row.state, reason: row.reason };
    }
  }
}

function groupOf(facts: BotFacts): BoardGroupId {
  if (facts.openItems > 0) return 'needs_you';
  if (facts.lastRun?.state === 'failed') return 'failed';
  if (facts.working) return 'working';
  if (facts.scheduled) return 'scheduled';
  if (facts.lastRun !== null) return 'done';
  return 'idle';
}

function compareText(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

/**
 * Fold the sources into one row per bot, ordered by group and then by id. An
 * open item is what makes a bot need you; an expired or answered one does not.
 */
export function buildBoard(sources: BoardSources): BoardPayload {
  const own = sources.identity === null ? null : identityKey(sources.identity);
  const facts = new Map<string, BotFacts>();
  const factsOf = (botId: string): BotFacts => {
    let held = facts.get(botId);
    if (held === undefined) {
      held = emptyFacts();
      facts.set(botId, held);
    }
    return held;
  };

  for (const botId of sources.bots) factsOf(botId);
  if (own !== null) {
    for (const group of sources.activity.groups) {
      for (const row of group.rows) {
        if (identityKey(row.identity) !== own) continue;
        // An open item is counted from the inbox, which reads the item files themselves.
        if (row.state === 'needs_you') continue;
        noteRow(factsOf(row.botId), row);
      }
    }
  }
  for (const item of sources.items) {
    if (item.state === 'open') factsOf(item.botId).openItems += 1;
  }
  const routines = new Map(sources.routines.map((routine) => [routine.botId, routine]));

  const rows: BoardRow[] = [...facts].map(([id, held]) => {
    const routine = routines.get(id);
    return {
      id,
      group: groupOf(held),
      openItems: held.openItems,
      schedule: routine?.starts[0]?.summary ?? held.fireSchedule,
      nextFireAt: routine?.nextFireAt ?? held.fireAt,
      lastRun: held.lastRun,
    };
  });
  rows.sort((left, right) => BOARD_GROUPS.indexOf(left.group) - BOARD_GROUPS.indexOf(right.group) || compareText(left.id, right.id));
  return { version: 1, identity: sources.identity, rows };
}

// ───────────────────────────────────────────────────────────────────
// 4. TEXT
// ───────────────────────────────────────────────────────────────────

/** The board as terminal lines: one tab-separated line per bot, the group first. */
export function formatBoard(payload: BoardPayload): string[] {
  return payload.rows.map((row) => {
    const parts = [row.group, row.id, `open ${row.openItems}`];
    if (row.schedule !== null) parts.push(`schedule ${row.schedule}`);
    if (row.nextFireAt !== null) parts.push(`next ${row.nextFireAt}`);
    // A run a vendor took over is done for the runner while its work is not, so its line says which it is.
    if (row.lastRun !== null) parts.push(`last ${row.lastRun.reason === HANDED_OFF ? HANDED_OFF : row.lastRun.state} ${row.lastRun.at}`);
    return parts.join('\t');
  });
}
