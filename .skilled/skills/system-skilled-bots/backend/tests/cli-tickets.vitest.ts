// ───────────────────────────────────────────────────────────────────
// MODULE: Tickets CLI Tests
// ───────────────────────────────────────────────────────────────────
//
// Two processes prove what direct calls cannot: the child refusal of the
// write subverbs, and one whole run of a tickets bot, from its precheck
// through the collect to the review items a completed run raises. No test
// here reaches the network.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { answerItem } from '../lib/answer.js';
import { rosterAdd } from '../lib/channel-link.js';
import { listNeedsYouItems, readNeedsYouItem } from '../lib/needs-you.js';
import { runBot } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import {
  checkTickets,
  CLICKUP_SECRET_NAME,
  confirmTicketProposal,
  readTicketState,
  resolveTicketProposal,
  setTicketFolder,
  TICKET_NOTES_UNTRUSTED_LABEL,
} from '../lib/ticket-proposals.js';
import { approveBots, BOTS_CLI, botWorld, IDENTITY, runCli, stubRunCount, writeBot } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { TicketFetch, TicketState } from '../lib/ticket-proposals.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

const BOT = 'meeting-tickets';
const SENTENCE = 'Mara will send the final column list by Friday.';
const NOTE = `# Standup\n\n${SENTENCE}\n`;
const TOKEN = 'fake-token-12345';

/** The wrapper bots.cjs a precheck and a postcheck call inside a world's checkout. */
function wrapperScript(world: BotWorld): string {
  return `const { spawnSync } = require('node:child_process');\nconst run = spawnSync(process.execPath, [${JSON.stringify(BOTS_CLI)}, ...process.argv.slice(2), '--repo', ${JSON.stringify(world.checkoutRoot)}, '--skilled-tree', ${JSON.stringify(world.skilledTree)}], { stdio: 'inherit', env: process.env });\nprocess.exit(run.status ?? 1);\n`;
}

/** The stored ticket state of the world's bot, or a throw when it does not read. */
function stateOf(world: BotWorld): TicketState {
  const read = readTicketState(world.stateRoot, IDENTITY, BOT);
  if (!read.ok) throw new Error(`${read.reason} ${read.detail ?? ''}`);
  if (read.value === null) throw new Error('no ticket state');
  return read.value;
}

/** A world whose checkout holds a tickets bot, its wrapper, the folder setup and the secret. */
function ticketsWorld(body: string[]): BotWorld {
  const world = botWorld();
  const notesFolder = join(world.checkoutRoot, 'notes');
  mkdirSync(notesFolder, { recursive: true });
  writeFileSync(join(notesFolder, 'standup.md'), NOTE);
  const wrapper = join(world.checkoutRoot, '.skilled', 'bin', 'bots.cjs');
  mkdirSync(dirname(wrapper), { recursive: true });
  writeFileSync(wrapper, wrapperScript(world));
  writeBot(world, BOT, [
    '---',
    `id: ${BOT}`,
    'trigger: {kind: manual}',
    'runtime: {kind: cli-codex}',
    'isolation: shared',
    `precheck: ${JSON.stringify(`node .skilled/bin/bots.cjs tickets check ${BOT} && rm -f tickets-proposed.json`)}`,
    `postcheck: ${JSON.stringify(`node .skilled/bin/bots.cjs tickets collect ${BOT} tickets-proposed.json`)}`,
    '---',
    ...body,
    '',
  ].join('\n'));
  approveBots(world);
  const set = setTicketFolder(world.stateRoot, IDENTITY, BOT, notesFolder, 'list-1');
  if (!set.ok) throw new Error(`${set.reason} ${set.detail ?? ''}`);
  const stored = setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: CLICKUP_SECRET_NAME, value: TOKEN, store: 'file', setBy: 'test' });
  if (!stored.ok) throw new Error(stored.reason);
  return world;
}

describe('child write refusal', () => {
  it('refuses the write subverbs inside a bot child and keeps read open', () => {
    const child = botWorld({ SKILLED_BOT_RUN_ID: 'run-x' });
    const notes = join(child.checkoutRoot, 'notes');
    mkdirSync(notes, { recursive: true });
    writeFileSync(join(notes, 'standup.md'), NOTE);
    const set = setTicketFolder(child.stateRoot, IDENTITY, BOT, notes, 'list-1');
    if (!set.ok) throw new Error(set.reason);

    const refused = runCli(child, ['tickets', 'collect', BOT, 'proposed.json']);
    expect(refused.status).toBe(2);
    expect(refused.stderr).toBe('bots: child-write-refused: tickets runs no write inside a bot run\n');
    expect(refused.stdout).toBe('');

    // read is a read: it is not refused as a child write and prints the pending note.
    // The check that pends the note is itself a write, so it runs here in the test process.
    const pended = checkTickets(child.stateRoot, IDENTITY, BOT);
    if (!pended.ok) throw new Error(pended.reason);
    const allowed = runCli(child, ['tickets', 'read', BOT]);
    expect(allowed.status).toBe(0);
    expect(allowed.stderr).not.toContain('child-write-refused');
    expect(allowed.stdout).toContain(TICKET_NOTES_UNTRUSTED_LABEL);
  });
});

describe('one whole run', () => {
  it('proves precheck, collect and the raised items together, and the way back after a failed confirm', async () => {
    const world = ticketsWorld([
      'Read the pending notes and propose one ticket.',
      `STUB:write=tickets-proposed.json|[{"title":"Send the final column list","sentence":"${SENTENCE}","source":"standup.md"}]`,
    ]);

    // The precheck pends the note, the run starts, the postcheck collects the proposal.
    const first = await runBot(world.input(BOT));
    expect(first).toMatchObject({ kind: 'completed' });
    expect(stubRunCount(world)).toBe(1);
    expect(existsSync(join(world.checkoutRoot, 'tickets-proposed.json'))).toBe(false);

    // The completed run raised one review item with an id of its own, open and showing its fields.
    const state = stateOf(world);
    expect(state.proposals).toHaveLength(1);
    const proposal = state.proposals[0]!;
    expect(proposal.status).toBe('pending');
    expect(proposal.itemId).not.toBeNull();
    expect(proposal.itemId).not.toBe(proposal.id);
    const items = listNeedsYouItems(world.stateRoot, IDENTITY).items.filter((entry) => entry.item.kind === 'ticket-proposal');
    expect(items).toHaveLength(1);
    const firstItem = items[0]!.item;
    expect(firstItem.id).toBe(proposal.itemId);
    expect(firstItem.ticketProposalId).toBe(proposal.id);
    expect(firstItem.answer).toBeNull();
    expect(firstItem.question).toContain('Send the final column list');
    expect(firstItem.question).toContain(SENTENCE);
    expect(firstItem.question).toContain('standup.md');
    expect(firstItem.question).toContain('list-1');

    // A chat never shows the whole item, so its confirm is refused and nothing is answered.
    expect(rosterAdd(world.stateRoot, IDENTITY, 'operator', 'owner').ok).toBe(true);
    const fromChat = answerItem({ checkoutRoot: world.checkoutRoot, itemId: firstItem.id, text: 'confirm', env: world.env, surface: 'channel:telegram', actor: 'operator' });
    expect(fromChat).toMatchObject({ ok: false, reason: 'approval-not-shown' });

    // The operator answers confirm. The answer lands, and the confirm fails before its post
    // because this lane has no network, so the error line names the way back.
    const answered = answerItem({ checkoutRoot: world.checkoutRoot, itemId: firstItem.id, text: 'confirm', env: world.env, surface: 'terminal', actor: 'operator' });
    expect(answered.ok && answered.value.ticketConfirm).toEqual({ botId: BOT, proposalId: proposal.id });
    const fetch: TicketFetch = async () => ({ status: 500, text: async () => '{}' });
    const failed = await confirmTicketProposal({ stateRoot: world.stateRoot, identity: IDENTITY, botId: BOT, proposalId: proposal.id, env: world.env, fetch });
    expect(failed.ok).toBe(false);
    expect(failed.ok === false && failed.detail).toContain(`bots tickets resolve ${BOT} ${proposal.id} --not-created`);
    expect(stateOf(world).proposals[0]).toMatchObject({ status: 'pending', itemId: firstItem.id });

    // The way back returns the proposal to pending and pends its note again.
    const resolved = resolveTicketProposal(world.stateRoot, IDENTITY, BOT, proposal.id, { notCreated: true });
    expect(resolved).toMatchObject({ ok: true, value: { status: 'pending' } });
    expect(stateOf(world).pending).toHaveProperty('standup.md');

    // The next run starts on the pending line and raises a second item with an id of its own.
    const second = await runBot(world.input(BOT));
    expect(second).toMatchObject({ kind: 'completed' });
    const after = stateOf(world);
    expect(after.proposals).toHaveLength(1);
    const raised = after.proposals[0]!;
    expect(raised.itemId).not.toBeNull();
    expect(raised.itemId).not.toBe(firstItem.id);
    const all = listNeedsYouItems(world.stateRoot, IDENTITY).items.filter((entry) => entry.item.kind === 'ticket-proposal');
    expect(all).toHaveLength(2);
    const secondItem = all.map((entry) => entry.item).find((item) => item.id === raised.itemId)!;
    expect(secondItem.id).not.toBe(firstItem.id);
    expect(secondItem.answer).toBeNull();
    expect(secondItem.ticketProposalId).toBe(proposal.id);
    // The first item still holds its answer, so the second raise overwrote nothing.
    const oldItem = readNeedsYouItem(world.stateRoot, IDENTITY, firstItem.id);
    expect(oldItem.ok && oldItem.value.answer?.text).toBe('confirm');

    // The second item can be answered, and a reject refuses the proposal.
    const rejected = answerItem({ checkoutRoot: world.checkoutRoot, itemId: secondItem.id, text: 'reject', env: world.env, surface: 'terminal', actor: 'operator' });
    expect(rejected.ok).toBe(true);
    expect(stateOf(world).proposals[0]?.status).toBe('refused');
  });
});
