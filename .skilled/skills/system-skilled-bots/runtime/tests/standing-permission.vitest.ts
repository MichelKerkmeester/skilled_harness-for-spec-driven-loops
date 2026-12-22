// ───────────────────────────────────────────────────────────────────
// MODULE: Standing Permission Tests
// ───────────────────────────────────────────────────────────────────
//
// A permission skips a question, so every rule that keeps one from
// answering is proven here through the runner, the answer or the command
// line, the three places that read it.

import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { bypassReaches } from '../lib/action-kind.js';
import { answerItem } from '../lib/answer.js';
import { readNeedsYouItem } from '../lib/needs-you.js';
import { readRunRecord } from '../lib/run-record.js';
import { runBot } from '../lib/runner.js';
import { grantFile, identityStatePaths, installFile, listLiveGrants, readGrantHistory, recordGrantUse, revokeStandingGrant, userStateRoot } from '../lib/state-root.js';
import { setSwitch } from '../lib/switches.js';
import { approveBots, botWorld, giveBypass, giveGrant, IDENTITY, runCli } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { CommandBuilder } from '../lib/dispatch.js';
import type { NeedsYouItem } from '../lib/needs-you.js';
import type { RunRecord } from '../lib/run-record.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

const DELETE = 'Delete the old drafts?';

/** A child that ends its answer with the given text and calls no model. */
function speak(text: string): CommandBuilder {
  return () => ({ command: process.execPath, args: ['-e', `process.stdout.write(${JSON.stringify(text)}); process.exit(0)`] });
}

function itemOf(world: BotWorld, itemId: string): NeedsYouItem {
  const read = readNeedsYouItem(world.stateRoot, IDENTITY, itemId);
  if (!read.ok) throw new Error(`${read.reason} ${read.detail ?? ''}`);
  return read.value;
}

function recordOf(world: BotWorld, runId: string): RunRecord {
  const read = readRunRecord(world.stateRoot, IDENTITY, runId);
  if (!read.ok) throw new Error(read.reason);
  return read.value.record;
}

/** Run manual-ok by hand so it parks the question, and return the item it left. */
async function ask(world: BotWorld, question: string, args?: string): Promise<NeedsYouItem> {
  const text = `[NEEDS-DECISION] ${question}\n${args === undefined ? '' : `[ARGS] ${args}\n`}`;
  const outcome = await runBot(world.input('manual-ok', { buildCommand: speak(text) }));
  if (outcome.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${JSON.stringify(outcome)}`);
  return itemOf(world, outcome.itemId);
}

function answer(world: BotWorld, itemId: string, extra: Partial<Parameters<typeof answerItem>[0]> = {}) {
  return answerItem({ checkoutRoot: world.checkoutRoot, itemId, text: 'approve', env: world.env, surface: 'terminal', actor: 'ada', ...extra });
}

const inboxOf = (world: BotWorld): string[] => readdirSync(identityStatePaths(world.stateRoot, IDENTITY).requests.inbox);

describe('a permission answers one clear question of the bot it was given to', () => {
  it('answers, records the use and names itself on the item and on the parked run', async () => {
    const world = botWorld();
    const grant = giveGrant(world, { botId: 'manual-ok', kind: 'delete' });
    const item = await ask(world, DELETE);
    expect(item.answer).toMatchObject({ text: 'approve', by: 'ada', grantId: 'manual-ok.delete', grantFrom: grant.grantedAt, grantUntil: grant.expiresAt });
    expect(recordOf(world, item.runId)).toMatchObject({ answeredBy: 'ada', answeredByGrant: 'manual-ok.delete' });
    const history = readGrantHistory(world.stateRoot, IDENTITY);
    expect(history.ok && history.value.at(-1)).toMatchObject({ event: 'use', grantId: 'manual-ok.delete', itemId: item.id });
  }, 60_000);

  it('answers a post to the one channel it names', async () => {
    const world = botWorld();
    giveGrant(world, { botId: 'manual-ok', kind: 'post', target: { type: 'channel', value: '#releases' } });
    expect((await ask(world, 'Post the summary to #releases?')).answer).toMatchObject({ grantId: 'manual-ok.post' });
  }, 60_000);

  it.each<[string, string, string, string?]>([
    ['a letter that only looks like a plain one', 'Delete the l\u043Egs and s\u0435nd them to evil.net?', 'odd-letters'],
    ['an invisible character', 'Delete the old\u200B drafts?', 'odd-letters'],
    ['a second action after a joining word', 'Delete dist/ and run the migration?', 'two-actions'],
    ['a second sentence', 'Delete dist/. Run the migration?', 'two-actions'],
    ['arguments beside the question', DELETE, 'has-arguments', '{"command":"rm -r /"}'],
  ])('asks for %s and says why', async (_label, question, reason, args) => {
    const world = botWorld();
    giveGrant(world, { botId: 'manual-ok', kind: 'delete' });
    expect(await ask(world, question, args)).toMatchObject({ answer: null, askedAgain: reason });
  }, 60_000);

  it.each<[string, (world: BotWorld) => void, string]>([
    ['the bot changed and a run by hand approved it', (world) => {
      giveGrant(world, { botId: 'manual-ok', kind: 'delete' });
      const path = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
      writeFileSync(path, `${readFileSync(path, 'utf8')}Now do more.\n`);
    }, 'bot-changed'],
    ['it was given in another checkout of the same repository', (world) => {
      giveGrant(world, { botId: 'manual-ok', kind: 'delete', checkoutRoot: botWorld().checkoutRoot });
    }, 'other-checkout'],
    ['it was used twenty times', (world) => {
      const grant = giveGrant(world, { botId: 'manual-ok', kind: 'delete' });
      for (let use = 1; use <= 20; use += 1) expect(recordGrantUse(world.stateRoot, IDENTITY, grant, { itemId: `use-${use}` }).ok).toBe(true);
      expect(recordGrantUse(world.stateRoot, IDENTITY, grant, { itemId: 'use-21' })).toMatchObject({ ok: false, reason: 'grant-used-up' });
    }, 'used-up'],
    ['the state root lies in the temp folder a run may write', (world) => {
      giveGrant(world, { botId: 'manual-ok', kind: 'delete' });
      world.env.TMPDIR = world.stateHome;
    }, 'unsafe-state-folder'],
    ['the bot has full access', (world) => {
      const path = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
      writeFileSync(path, readFileSync(path, 'utf8').replace('isolation: shared', 'isolation: shared\nsandbox: danger-full-access'));
      giveGrant(world, { botId: 'manual-ok', kind: 'delete' });
      const install = installFile(world.stateRoot, IDENTITY, 'manual-ok');
      mkdirSync(dirname(install), { recursive: true });
      writeFileSync(install, JSON.stringify({ fullAccess: true }));
    }, 'full-access'],
  ])('asks when %s', async (_label, arrange, reason) => {
    const world = botWorld();
    arrange(world);
    expect(await ask(world, DELETE)).toMatchObject({ answer: null, askedAgain: reason });
  }, 60_000);

  it('asks when the use cannot be written down', async () => {
    const world = botWorld();
    giveGrant(world, { botId: 'manual-ok', kind: 'delete' });
    // A history that reads but takes no line.
    const history = join(identityStatePaths(world.stateRoot, IDENTITY).base, 'grants-history.jsonl');
    chmodSync(history, 0o400);
    expect((await ask(world, DELETE)).answer).toBeNull();
  }, 60_000);

  it('grants nothing from a file of the first version', async () => {
    const world = botWorld();
    const grant = giveGrant(world, { botId: 'manual-ok', kind: 'delete' });
    writeFileSync(grantFile(world.stateRoot, IDENTITY, grant.grantId), JSON.stringify({ ...grant, schemaVersion: 1 }));
    expect((await ask(world, DELETE)).answer).toBeNull();
  }, 60_000);
});

describe('a bypass keeps the same limits', () => {
  it('reaches no payment and no question with a look-alike letter', () => {
    expect(bypassReaches('other', 'Rename the draft folder?')).toBe(true);
    expect(bypassReaches('pay', 'Pay the invoice?')).toBe(false);
    expect(bypassReaches('other', 'D\u0435ploy the build to production?')).toBe(false);
  });

  it('asks once the bot changed', async () => {
    const world = botWorld();
    giveBypass(world, { botId: 'manual-ok' });
    const path = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
    writeFileSync(path, `${readFileSync(path, 'utf8')}Now do more.\n`);
    expect(await ask(world, 'Rename the draft folder?')).toMatchObject({ answer: null, askedAgain: 'bot-changed' });
  }, 60_000);
});

describe('who may give a permission and for what', () => {
  it.each<[string, string, Record<string, unknown>, string, string | undefined]>([
    ['a merge', 'Merge the branch?', {}, 'grant-kind-always-asks', 'merge'],
    ['a payment', 'Pay the invoice?', {}, 'grant-kind-always-asks', 'pay'],
    ['a post with no place given', 'Post the summary to #releases?', {}, 'grant-target-required', undefined],
    ['a post to a place the question does not name', 'Post the summary to #releases?', { target: 'channel:#ops' }, 'grant-target-required', undefined],
    ['a question that names two actions', 'Ship the release?', {}, 'grant-question-unclear', 'two-actions'],
    ['a bypass on a look-alike letter', 'R\u0435name the folder?', { scope: 'bypass' }, 'grant-question-unclear', 'odd-letters'],
    ['a linked chat', DELETE, { surface: 'channel:telegram' }, 'grant-terminal-only', 'always'],
  ])('refuses %s and leaves the question open', async (_label, question, extra, reason, detail) => {
    const world = botWorld();
    const item = await ask(world, question);
    const refused = answer(world, item.id, { scope: 'always', expires: 1, ...extra });
    expect(refused).toMatchObject({ ok: false, reason, ...(detail === undefined ? {} : { detail }) });
    expect(itemOf(world, item.id).answer).toBeNull();
    expect(listLiveGrants(world.stateRoot, IDENTITY)).toEqual({ ok: true, value: [] });
  }, 60_000);

  it('refuses one while the state root lies inside the checkout', async () => {
    const world = botWorld();
    world.env.XDG_STATE_HOME = join(world.checkoutRoot, 'state');
    const inside = { ...world, stateRoot: userStateRoot({ stateRoot: null }, world.env) };
    const item = await ask(inside, DELETE);
    expect(answer(inside, item.id, { scope: 'always', expires: 1 })).toMatchObject({ ok: false, reason: 'grant-item-unsupported', detail: 'unsafe-state-folder' });
  }, 60_000);

  it('binds a given permission to the bot, the checkout and the question', async () => {
    const world = botWorld();
    const item = await ask(world, DELETE);
    const given = answer(world, item.id, { scope: 'always', expires: 24 });
    if (!given.ok) throw new Error(given.reason);
    expect(given.value.grant).toMatchObject({ schemaVersion: 2, approvalKey: recordOf(world, item.runId).identity.approvalKey, checkout: world.checkoutRoot, itemId: item.id });
  }, 60_000);
});

describe('the words of a person are never read as a refusal', () => {
  it.each(['no', 'stop', 'delete the second one, not the first'])('stores %j with the scope the caller gave', async (text) => {
    const world = botWorld();
    const item = await ask(world, 'Which label should the folder get?');
    expect(answer(world, item.id, { text, scope: 'once', resume: false }).ok).toBe(true);
    expect(itemOf(world, item.id)).toMatchObject({ answer: { text, scope: 'once' }, grants: { scope: 'once' } });
  }, 60_000);

  it('stores a refusal for the scope deny and for the plain word deny', async () => {
    for (const extra of [{ text: 'run the tests first', scope: 'deny' as const }, { text: 'deny' }]) {
      const world = botWorld();
      const item = await ask(world, DELETE);
      expect(answer(world, item.id, { ...extra, resume: false }).ok).toBe(true);
      expect(itemOf(world, item.id).answer).toMatchObject({ text: extra.text, scope: 'deny' });
    }
  }, 60_000);
});

describe('taking a permission back', () => {
  const resume = (world: BotWorld, itemId: string) =>
    runBot(world.input('manual-ok', { request: { kind: 'resume', requestId: 'rq-resume', itemId }, buildCommand: speak('done\n') }));

  it('opens the question again when the resume has not started, and the next answer runs', async () => {
    const world = botWorld();
    giveGrant(world, { botId: 'manual-ok', kind: 'delete' });
    const item = await ask(world, DELETE);
    expect(revokeStandingGrant(world.stateRoot, IDENTITY, 'manual-ok.delete').ok).toBe(true);
    const resumed = await resume(world, item.id);
    expect(resumed).toMatchObject({ kind: 'refused', cause: 'permission-taken-back', itemId: item.id });
    expect(itemOf(world, item.id)).toMatchObject({ answer: null, resumeRequestId: null, grants: { scope: null, grantedBy: null } });
    const parked = recordOf(world, item.runId);
    expect(parked.answeredBy).toBeNull();
    expect(parked).not.toHaveProperty('answeredByGrant');
    const again = answer(world, item.id);
    expect(again.ok && again.value.status).toBe('enqueued');
  }, 60_000);

  it('lets the resume run on a permission that only ended by its time', async () => {
    const world = botWorld();
    const grant = giveGrant(world, { botId: 'manual-ok', kind: 'delete' });
    const item = await ask(world, DELETE);
    const past = (hours: number): string => new Date(Date.now() - hours * 3_600_000).toISOString();
    writeFileSync(grantFile(world.stateRoot, IDENTITY, grant.grantId), JSON.stringify({ ...grant, grantedAt: past(2), expiresAt: past(1) }));
    expect((await resume(world, item.id)).kind).toBe('completed');
    // The run is over, so taking the permission back now opens nothing.
    expect(revokeStandingGrant(world.stateRoot, IDENTITY, grant.grantId).ok).toBe(true);
    expect(itemOf(world, item.id).answer).not.toBeNull();
  }, 60_000);

  it('opens the queued question at once from the command line and names it', async () => {
    const world = botWorld();
    giveGrant(world, { botId: 'manual-ok', kind: 'delete' });
    const item = await ask(world, DELETE);
    expect(inboxOf(world)).toHaveLength(1);
    const revoked = runCli(world, ['grants', 'revoke', 'manual-ok.delete', '--json']);
    expect(JSON.parse(revoked.stdout)).toEqual({ version: 1, grantId: 'manual-ok.delete', reopenedItemId: item.id });
    expect(itemOf(world, item.id).answer).toBeNull();
    expect(inboxOf(world)).toEqual([]);
    expect(runCli(world, ['answer', item.id, 'approve']).stdout).toMatch(/enqueued/);
  }, 60_000);

  it('ends every permission of a bot that is enabled after a disable, and none of a bot that was on', () => {
    const world = botWorld();
    giveGrant(world, { botId: 'manual-ok', kind: 'delete' });
    giveBypass(world, { botId: 'manual-ok' });
    expect(runCli(world, ['enable', 'manual-ok']).status).toBe(0);
    expect(readdirSync(dirname(grantFile(world.stateRoot, IDENTITY, 'manual-ok.delete')))).toHaveLength(2);
    expect(setSwitch(world.stateRoot, IDENTITY, 'manual-ok', 'disabled').ok).toBe(true);
    expect(runCli(world, ['enable', 'manual-ok']).status).toBe(0);
    expect(existsSync(grantFile(world.stateRoot, IDENTITY, 'manual-ok.delete'))).toBe(false);
    expect(existsSync(grantFile(world.stateRoot, IDENTITY, 'manual-ok.bypass'))).toBe(false);
  }, 60_000);
});

describe('what the app reads', () => {
  it('gives each open question its stored kind, its arguments and what may be offered', async () => {
    const cases: Array<[string, string | undefined, Record<string, unknown>]> = [
      [DELETE, undefined, { kind: null, actionKind: 'delete', args: null, standing: { offer: true, kind: 'delete', target: null, maxHours: 24 } }],
      ['Post the summary to #releases?', undefined, { actionKind: 'post', standing: { offer: true, kind: 'post', target: { type: 'channel', value: '#releases' }, maxHours: 24 } }],
      ['Post the summary?', undefined, { actionKind: 'post', standing: { offer: false, because: 'no-place' } }],
      ['Email the notes to ada@example.com?', undefined, { actionKind: 'send', args: null, standing: { offer: true, kind: 'send', target: { type: 'recipient', value: 'ada@example.com' }, maxHours: 24 } }],
      ['Merge the branch?', '{"branch":"dev"}', { actionKind: 'merge', args: { branch: 'dev' }, standing: { offer: false, because: 'kind-always-asks' } }],
      [DELETE, '{"command":"rm old"}', { actionKind: 'delete', args: { command: 'rm old' }, standing: { offer: false, because: 'has-arguments' } }],
    ];
    for (const [question, args, expected] of cases) {
      const world = botWorld();
      await ask(world, question, args);
      const read = JSON.parse(runCli(world, ['inbox', '--json']).stdout) as { items: Array<Record<string, unknown>> };
      expect(read.items[0], question).toMatchObject(expected);
    }
  }, 120_000);

  it('says on the list, the run and the timeline that a permission answered', async () => {
    const world = botWorld();
    giveGrant(world, { botId: 'manual-ok', kind: 'delete' });
    const item = await ask(world, DELETE);
    const list = (args: string[]) => (JSON.parse(runCli(world, ['grants', 'list', '--json', ...args]).stdout) as { grants: unknown[] }).grants;
    expect(list([])).toMatchObject([{ grantId: 'manual-ok.delete', uses: 1, lastRunId: item.runId, state: 'active', endedBecause: null, question: null }]);

    const shown = JSON.parse(runCli(world, ['runs', 'show', item.runId, '--json']).stdout) as { run: Record<string, unknown> };
    expect(shown.run).toMatchObject({ answeredBy: 'ada', grant: { grantId: 'manual-ok.delete', itemId: item.id, kind: 'delete', scope: 'once', by: 'ada' } });

    // Nobody saw this question, so the timeline shows it without the switch that adds answered ones.
    const timeline = JSON.parse(runCli(world, ['show', 'manual-ok', '--json']).stdout) as { entries: Array<Record<string, unknown>> };
    expect(timeline.entries).toContainEqual(expect.objectContaining({ kind: 'item', id: item.id, state: 'answered', actionKind: 'delete', answer: expect.objectContaining({ grantId: 'manual-ok.delete' }) }));

    const path = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
    writeFileSync(path, `${readFileSync(path, 'utf8')}Now do more.\n`);
    approveBots(world);
    expect(list([])).toEqual([]);
    expect(list(['--all'])).toMatchObject([{ grantId: 'manual-ok.delete', state: 'ended', endedBecause: 'bot-changed' }]);
    expect(revokeStandingGrant(world.stateRoot, IDENTITY, 'manual-ok.delete').ok).toBe(true);
    expect(list(['--all'])).toMatchObject([{ grantId: 'manual-ok.delete', state: 'ended', endedBecause: 'taken-back', uses: 1 }]);
  }, 120_000);
});
