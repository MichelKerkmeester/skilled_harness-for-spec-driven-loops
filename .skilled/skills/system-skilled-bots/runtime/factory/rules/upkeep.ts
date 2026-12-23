// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Upkeep Rule
// ───────────────────────────────────────────────────────────────────
//
// When a chore is due, which packet its items share and what each end of its
// run means. A chore has no ticket and no tracker: its items are the only
// memory of it, so the open pull request and the pause are read from them.

import { parseResultLine } from '../records.js';
import { ticketRule } from './ticket.js';

import type { ItemState, WorkItem } from '../records.js';
import type { Ending, FactoryRule, Proposal, RuleContext, RuleResult } from './ticket.js';

// ───────────────────────────────────────────────────────────────────
// 1. THE ITEMS OF A CHORE
// ───────────────────────────────────────────────────────────────────

const CHORE_ITEM = /^chore-(.+)-\d{4}-\d{2}-\d{2}$/;

const PAUSE_MS = 7 * 24 * 60 * 60 * 1000;

/** Endings of a failed item that do not say the chore did anything wrong. */
const NOT_THE_CHORES_FAULT: readonly string[] = ['red-base', 'blocked', 'pull-request-closed'];

/** The chore an item id stands for, or null for an item of another kind. */
const slugOf = (itemId: string): string | null => CHORE_ITEM.exec(itemId)?.[1] ?? null;

/** The items of one chore, oldest first. The date ends the id, so the ids sort by day. */
const itemsOf = (items: readonly WorkItem[], slug: string): WorkItem[] =>
  items.filter(({ id }) => slugOf(id) === slug).sort((a, b) => a.id.localeCompare(b.id));

/**
 * The packet of a chore item, or null for an item that is no chore. All items of
 * one chore share a packet, so `nextNumber` is used only for the first one.
 */
export function upkeepPacket(
  items: readonly WorkItem[], itemId: string, specTrack: string, nextNumber: string,
): Pick<WorkItem, 'packetNumber' | 'packetPath'> | null {
  const slug = slugOf(itemId);
  if (slug === null) return null;
  const earlier = itemsOf(items, slug).filter(({ packetPath }) => packetPath !== null).at(-1);
  if (earlier !== undefined) return { packetNumber: earlier.packetNumber, packetPath: earlier.packetPath };
  return { packetNumber: nextNumber, packetPath: `${specTrack}/${nextNumber}-upkeep-${slug}` };
}

// ───────────────────────────────────────────────────────────────────
// 2. PROPOSALS
// ───────────────────────────────────────────────────────────────────

const hasFailed = ({ state, lastEnding }: WorkItem): boolean =>
  state === 'failed' && lastEnding !== null && !NOT_THE_CHORES_FAULT.includes(lastEnding.word);

/** Two failures in a row stop a chore for a while. It then tries once more, so no person has to lift the pause. */
function isPaused(earlier: readonly WorkItem[], now: Date): boolean {
  const lastTwo = earlier.slice(-2);
  if (lastTwo.length < 2 || !lastTwo.every(hasFailed)) return false;
  return now.getTime() - Date.parse(lastTwo[1].lastEnding!.at) < PAUSE_MS;
}

function proposalFor(context: RuleContext, botId: string, slug: string): Proposal[] {
  const itemId = `chore-${slug}-${context.today}`;
  const known = itemsOf(context.items, slug);
  // A queued item is a claim that never became a run. It says nothing about the chore, and the one of today is still due.
  const earlier = known.filter(({ state }) => state !== 'queued');
  if (earlier.some(({ id }) => id === itemId)) return [];

  const skip = (reason: string): Proposal[] => [{ kind: 'skip', itemId, reason }];
  const open = context.openPullRequests;
  // A list that could not be read never counts as empty.
  if (!open.ok) return skip('pull-query-failed');
  if (earlier.some(({ pullRequest }) => open.value.some(({ number }) => number === pullRequest))) return skip('chore-open');
  if (isPaused(earlier, context.clock())) return skip('chore-paused');

  return [{
    kind: 'start',
    itemId,
    botId,
    requestKey: `${itemId}:${(known.find(({ id }) => id === itemId)?.attempt ?? 0) + 1}`,
    // The bot reads its chore from the job file, and a request needs a text.
    prompt: `Chore: ${slug}`,
    inputs: {},
    item: { kind: 'upkeep', source: 'chore', title: `Upkeep: ${slug}`, url: null },
  }];
}

async function propose(context: RuleContext): Promise<Proposal[]> {
  return Object.entries(context.profile.bots)
    .filter(([, bot]) => bot.rule === 'upkeep')
    .flatMap(([botId, bot]) => bot.chores.flatMap((slug) => proposalFor(context, botId, slug)));
}

// ───────────────────────────────────────────────────────────────────
// 3. ENDINGS
// ───────────────────────────────────────────────────────────────────

/** A chore waits for no answer, so what would hold a ticket ends its item. */
function onResult(context: RuleContext, result: RuleResult): Ending {
  if (result.kind === 'answer') {
    const line = parseResultLine(result.answer ?? '');
    const ended = (state: ItemState, word: string): Ending => ({ state, word, reason: line.reason });
    switch (line.word) {
      case 'no-change':
        return ended('done', line.word);
      case 'blocked':
      case 'red-base':
        return ended('failed', line.word);
      // A chore has no plan that a person could turn down.
      case 'rejected':
        return ended('failed', 'result-word-not-allowed');
    }
  }
  return ticketRule.onResult(context, result);
}

/** Each chore of an upkeep bot gives at most one run a day. */
export const upkeepRule: FactoryRule = { kind: 'upkeep', propose, onResult };
