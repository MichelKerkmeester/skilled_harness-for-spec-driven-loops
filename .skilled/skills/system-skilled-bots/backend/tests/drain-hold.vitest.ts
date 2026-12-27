// ───────────────────────────────────────────────────────────────────
// MODULE: Drain Hold Tests
// ───────────────────────────────────────────────────────────────────
//
// An answer from the app is held for ten seconds, so the person can take it
// back. The pass that finds it waits, because the next one starts a minute
// later. The clock and the sleep are stubs here, so no test waits.

import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { appendMessage, CHAT_SOURCE, conversationFile, humanMessage } from '../lib/conversation.js';
import { writeNeedsYouItem } from '../lib/needs-you.js';
import { HOLD_WAIT_MS, routeOutcome } from '../lib/request-drain.js';
import { enqueueFromCheckout } from '../lib/request-queue.js';
import { drain, entries, queueOf, writeItem } from './queue-support.js';
import { botWorld, IDENTITY } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { RunBotInput, RunOutcome } from '../lib/runner.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

const START = Date.now();

/**
 * Queue one request that is due some milliseconds after the pass starts. A held one is stamped before the
 * pass, since two requests queued in one millisecond with no chat message behind them have no order.
 */
function hold(world: BotWorld, eventId: string, dueIn: number, conversationId?: string): string {
  const sent = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'manual-ok', source: 'webhook', eventId, ...(conversationId === undefined ? {} : { conversationId }) }, world.env);
  if (!sent.ok) throw new Error(sent.reason);
  if (dueIn > 0) {
    const file = join(queueOf(world).inbox, `${sent.value.requestId}.json`);
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), enqueuedAt: new Date(START - 1).toISOString(), notBefore: new Date(START + dueIn).toISOString() }));
  }
  return sent.value.requestId;
}

/** One pass on a clock that only its own sleeps move. */
async function pass(world: BotWorld, onSleep: (at: number) => void = () => {}): Promise<{ ran: string[]; at: number[]; lines: number }> {
  let clock = START;
  const ran: string[] = [];
  const at: number[] = [];
  const report = await drain(world, {
    clock: () => new Date(clock),
    sleep: async (ms) => {
      clock += ms;
      onSleep(clock - START);
    },
    runBot: async (input: RunBotInput): Promise<RunOutcome> => {
      ran.push(input.request !== undefined && 'requestId' in input.request ? (input.request.requestId ?? '') : '');
      at.push(clock - START);
      return { kind: 'completed', runId: 'run-done', recordPath: null, answer: null };
    },
  });
  if (!report.ok) throw new Error(report.reason);
  return { ran, at, lines: report.value.lines.length };
}

describe('a request that is almost due', () => {
  it('runs in the same pass, after everything that is due', async () => {
    const world = botWorld();
    const held = hold(world, 'held', 10_000);
    const due = hold(world, 'due', 0);
    expect(await pass(world)).toEqual({ ran: [due, held], at: [0, 10_000], lines: 2 });
  });

  it('stays for the next pass when it is due later than the wait', async () => {
    const world = botWorld();
    const held = hold(world, 'held', HOLD_WAIT_MS + 1);
    expect(await pass(world)).toEqual({ ran: [], at: [], lines: 0 });
    expect(entries(queueOf(world).inbox)).toEqual([`${held}.json`]);
  });

  it('is gone without a word when its answer was taken back while the pass waited', async () => {
    const world = botWorld();
    const held = hold(world, 'held', 10_000);
    const took = await pass(world, (at) => {
      if (at === 5_000) rmSync(join(queueOf(world).inbox, `${held}.json`));
    });
    expect(took).toEqual({ ran: [], at: [], lines: 0 });
  });

  it('keeps the later line of its conversation behind it', async () => {
    const world = botWorld();
    const first = hold(world, 'first', 3_000, 'chat-1');
    const second = hold(world, 'second', 0, 'chat-1');
    expect(await pass(world)).toEqual({ ran: [first, second], at: [3_000, 3_000], lines: 2 });
  });
});

describe('a parked approval in its conversation', () => {
  it('shows the action and does not ask for the answer there', async () => {
    const world = botWorld();
    const file = conversationFile(world.stateRoot, IDENTITY, 'chat-1');
    if (!file.ok) throw new Error(file.reason);
    const asked = appendMessage(file.value, humanMessage({ id: 'telegram:update:1', conversationId: 'chat-1', botId: 'manual-ok', text: '@manual-ok tidy up', by: 'ada' }));
    if (!asked.ok) throw new Error(asked.reason);
    const sent = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'manual-ok', source: CHAT_SOURCE, eventId: 'telegram:update:1', prompt: 'P', conversationId: 'chat-1' }, world.env);
    if (!sent.ok) throw new Error(sent.reason);
    const output = '[NEEDS-DECISION] Delete the old build folder?\n[ARGS] {"command":"rm -r dist"}\n';
    const report = await drain(world, {
      runOptions: { guard: { ancestryCmdlines: [], statePaths: [] }, buildCommand: () => ({ command: process.execPath, args: ['-e', `process.stdout.write(${JSON.stringify(output)})`] }) },
    });
    if (!report.ok) throw new Error(report.reason);
    const line = report.value.lines[0];
    expect(line?.reply?.text).toMatch(/^needs you: manual-ok wants to delete\nDelete the old build folder\?\n\nCommand\nrm -r dist \(item [^()\s]+\)$/);
  }, 60_000);
});

describe('a parked batch in its conversation', () => {
  /** Drain one chat request whose stub run parks the given batch item. The reply text it appended is named. */
  async function parkedBatchReply(world: BotWorld, questions: Array<{ text: string }>): Promise<{ text: string; itemId: string }> {
    const stored = writeItem(world, 'manual-ok');
    const item = {
      ...stored,
      question: questions[0]?.text as string,
      options: ['email', 'chat'],
      asks: 'answer' as const,
      answer: null,
      questions: questions.map((question, index) => ({
        id: `q${index + 1}`,
        text: question.text,
        required: true,
        options: index === 0 ? [{ label: 'email', description: null }, { label: 'chat', description: null }] : null,
        asks: 'answer' as const,
      })),
    };
    const written = writeNeedsYouItem(world.stateRoot, item);
    if (!written.ok) throw new Error(written.reason);
    const file = conversationFile(world.stateRoot, IDENTITY, 'chat-1');
    if (!file.ok) throw new Error(file.reason);
    const asked = appendMessage(file.value, humanMessage({ id: 'telegram:update:1', conversationId: 'chat-1', botId: 'manual-ok', text: '@manual-ok tidy up', by: 'ada' }));
    if (!asked.ok) throw new Error(asked.reason);
    const sent = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'manual-ok', source: CHAT_SOURCE, eventId: 'telegram:update:1', prompt: 'P', conversationId: 'chat-1' }, world.env);
    if (!sent.ok) throw new Error(sent.reason);
    const report = await drain(world, {
      runBot: async (): Promise<RunOutcome> => ({ kind: 'awaiting-decision', runId: 'run-batch', recordPath: null, itemId: item.id }),
    });
    if (!report.ok) throw new Error(report.reason);
    const text = report.value.lines[0]?.reply?.text ?? '';
    return { text, itemId: item.id };
  }

  it('shows every question in the appended conversation message', async () => {
    const { text, itemId } = await parkedBatchReply(botWorld(), [
      { text: 'Which channel should hold the notes?' },
      { text: 'Which notes folder should I use?' },
    ]);
    expect(text).toContain('Which channel should hold the notes?');
    expect(text).toContain('Which notes folder should I use?');
    expect(text).toContain(`(item ${itemId})`);
  });

  it('holds no part of a stored value split over both questions', async () => {
    const firstHalf = 'drain-split-';
    const secondHalf = 'value-7k2m9x';
    const { text } = await parkedBatchReply(botWorld({ DRAIN_BATCH_SECRET: `${firstHalf}${secondHalf}` }), [
      { text: `Which channel should hold the notes? ${firstHalf}` },
      { text: `${secondHalf} is the notes folder?` },
    ]);
    expect(text).toContain('see bots inbox');
    expect(text).not.toContain(firstHalf);
    expect(text).not.toContain(secondHalf);
  });
});

describe('an action too long to hand on', () => {
  it('is not tried again', () => {
    expect(routeOutcome({ kind: 'failed', reason: 'action-too-long', class: 'author', runId: 'r', recordPath: null, recursionGuard: false })).toMatchObject({ kind: 'quarantine', reason: 'action-too-long' });
  });
});
