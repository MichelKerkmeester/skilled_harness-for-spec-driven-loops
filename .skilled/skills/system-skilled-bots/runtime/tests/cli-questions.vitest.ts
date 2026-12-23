// ───────────────────────────────────────────────────────────────────
// MODULE: CLI Questions Tests
// ───────────────────────────────────────────────────────────────────
//
// What the command prints about a question and takes as its answer. The screen
// draws these fields and decides nothing, so a wrong one here is a wrong card:
// a kind that hides a clash, a place a bot named itself or a yes that was
// offered beside text nobody could read.

import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { promptBody } from '../lib/channel-email.js';
import { promptRung } from '../lib/channel-format.js';
import * as delivery from '../lib/delivery.js';
import * as needsYou from '../lib/needs-you.js';
import { questionFacts, shownChange } from '../lib/question-facts.js';
import * as runChanges from '../lib/run-changes.js';
import * as runRecord from '../lib/run-record.js';
import { writeCandidate } from '../lib/fixture-candidate.js';
import { proposalFile, writeProposal } from '../lib/skill-proposal.js';
import { queueOf, writeItem } from './queue-support.js';
import { BOTS_CLI, botWorld, commitAll, IDENTITY, runCli, writeBot } from './runner-support.js';
import { writeRecord } from './status-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { NeedsYouItem } from '../lib/needs-you.js';
import type { QuestionFacts } from '../lib/question-facts.js';
import type { RunRecord } from '../lib/run-record.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

const { openPrompts } = createRequire(import.meta.url)(BOTS_CLI) as {
  openPrompts(...args: unknown[]): Array<{ itemId: string; text: string; choices: string[]; words: boolean }>;
};

type Row = QuestionFacts & Pick<NeedsYouItem, 'id' | 'botId'> & { args: unknown; standing: { offer: boolean; covers?: string; because?: string } | null };

/** Store one question of manual-ok the way a run does, with what it shows. */
function ask(world: BotWorld, question: string, shown?: unknown, extra: Partial<NeedsYouItem> = {}): NeedsYouItem {
  const prepared = needsYou.prepareApprovalItem({ ...writeItem(world, 'manual-ok', { question }), options: null, ...extra }, ...(shown === undefined ? [] : [shown]));
  if (!prepared.ok) throw new Error(`${prepared.reason} ${prepared.detail ?? ''}`);
  const written = needsYou.writeNeedsYouItem(world.stateRoot, prepared.value);
  if (!written.ok) throw new Error(written.reason);
  return prepared.value;
}

/** The record of the run behind a question. */
function recordOf(world: BotWorld, runId: string, evidence: Partial<RunRecord['evidence']> = {}): RunRecord {
  const plain = writeRecord(world.stateRoot, { identity: IDENTITY, botId: 'manual-ok', runId, dispatchedAt: '2026-11-20T09:00:00.000Z', repositoryPath: world.checkoutRoot });
  const record = { ...plain, evidence: { ...plain.evidence, ...evidence } };
  expect(runRecord.writeRunRecord(world.stateRoot, record).ok).toBe(true);
  return record;
}

function factsOf(world: BotWorld, item: NeedsYouItem, known: ReadonlyMap<string, string> | null = new Map()): QuestionFacts {
  return questionFacts({ stateRoot: world.stateRoot, identity: IDENTITY, item, state: 'open', env: world.env, known: () => known });
}

function inbox(world: BotWorld): Map<string, Row> {
  const read = runCli(world, ['inbox', '--json']);
  expect(read.stderr).toBe('');
  return new Map((JSON.parse(read.stdout) as { items: Row[] }).items.map((row) => [row.id, row]));
}

/** A bot with a tree of its own that edits a file there and asks. Returns the run it parked. */
function parkedEdit(world: BotWorld): string {
  writeBot(world, 'editor', '---\nid: editor\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: worktree\n---\nEdit and ask.\nSTUB:park-edit=parked.txt\n');
  commitAll(world.checkoutRoot);
  const ran = runCli(world, ['run', 'editor']);
  const [item] = needsYou.listNeedsYouItems(world.stateRoot, IDENTITY).items;
  if (item === undefined) throw new Error(`the run parked no question: ${ran.stderr}`);
  return item.item.runId;
}

// ───────────────────────────────────────────────────────────────────
// 1. THE QUESTION
// ───────────────────────────────────────────────────────────────────

describe('what the command prints about a question', () => {
  it('names the kind, the clash, the offer and the place of each card', () => {
    const world = botWorld();
    const fits = ask(world, 'Delete the old drafts?', { command: 'rm -r drafts' });
    const clashes = ask(world, 'Delete the old build?', { command: 'npm run deploy' });
    const names = ask(world, 'Which channel should I post to?');
    const plain = ask(world, 'Keep this change?');
    recordOf(world, fits.runId, { branch: 'main' });

    const rows = inbox(world);
    expect(rows.get(fits.id)).toMatchObject({
      asks: 'approval', asked: 'Delete the old drafts?', args: { command: 'rm -r drafts' }, masked: false, commandKinds: ['delete'], kindShown: 'delete', clash: null, yesNo: false,
      where: { kind: 'checkout', branch: 'main' }, standing: { offer: true, covers: 'action' }, notice: null, changedKeys: null, askedAgainAt: null, proposal: null,
    });
    expect(rows.get(clashes.id)).toMatchObject({ kindShown: null, clash: { row: 'other', command: 'deploy', question: 'delete' }, standing: { offer: false, because: 'kind-always-asks' }, where: null });
    expect(rows.get(names.id)).toMatchObject({ asks: 'answer', yesNo: false, kindShown: null, commandKinds: null });
    expect(rows.get(plain.id)).toMatchObject({ asks: 'answer', yesNo: true });
  });

  it('writes the home folder as ~ and says when the run had a copy', () => {
    const world = botWorld();
    const item = ask(world, 'Delete the old drafts?', { command: 'rm -r drafts' });
    const worktree = { postureSource: 'definition' as const, baseCommit: null, links: [], createdDirs: [], setupMs: 1, disposition: 'kept' as const, keptReason: 'dirty', detail: null };
    recordOf(world, item.runId, { worktreePath: join(world.home, 'trees', 'hello'), branch: 'worktrees/412-hello', worktree });
    expect(factsOf(world, item).where).toEqual({ kind: 'copy', path: '~/trees/hello', branch: 'worktrees/412-hello' });
    recordOf(world, item.runId, { worktreePath: `${world.home}-other/hello`, branch: 'b', worktree });
    expect(factsOf(world, item).where?.path).toBe(`${world.home}-other/hello`);
  });

  it('works the new fields out for a question from before they were stored', () => {
    const world = botWorld();
    const { asks: _asks, commandKinds: _kinds, masked: _masked, ...older } = ask(world, 'Delete the old drafts?', { command: 'rm -r drafts [redacted: KEY]' });
    expect(factsOf(world, older)).toMatchObject({ asks: 'approval', commandKinds: ['delete'], masked: true });
  });

  it('names a spend stop that an older version stored as a failure, and no other failure', () => {
    const world = botWorld();
    const stop = { ...writeItem(world, 'manual-ok', { question: 'Bot manual-ok reached its spend window: spent $2 of $1 across 24 hours.' }), kind: 'failure-notice' as const, options: null };
    expect(factsOf(world, stop).notice).toBe('spend');
    expect(factsOf(world, { ...stop, notice: 'failure' }).notice).toBe('spend');
    expect(factsOf(world, { ...stop, question: 'The run of 02:00 failed.', notice: 'failure' }).notice).toBe('failure');
  });

  it('asks for no approval in the notice after repeated failures, whatever its reason says', () => {
    const world = botWorld();
    const item = { ...writeItem(world, 'manual-ok', { question: needsYou.fatigueQuestion(10, 'the merge failed') }), options: null };
    expect(factsOf(world, item)).toMatchObject({ asks: null, yesNo: false, kindShown: null, clash: null, notice: 'fatigue' });
  });
});

describe('what the command prints about a proposal', () => {
  it('gives a skill with the digest of its draft, and no text while the stored secrets do not read', () => {
    const world = botWorld();
    const { identity } = recordOf(world, '20261125T210208Z-0a1b2c3d');
    const written = writeProposal({ stateRoot: world.stateRoot, identity: IDENTITY, checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, runId: identity.runId, name: 'report', expiryDays: 7, env: world.env });
    if (!written.ok) throw new Error(written.reason);
    const row = inbox(world).get(written.value.itemId);
    const body = readFileSync(proposalFile(world.stateRoot, IDENTITY, identity.runId, 'draft'), 'utf8');
    expect(row).toMatchObject({ asks: null, args: null, where: null, proposal: { bot: 'manual-ok', name: 'report', body, placeholder: true, draftDigest: expect.stringMatching(/^[0-9a-f]{64}$/) } });

    const read = needsYou.readNeedsYouItem(world.stateRoot, IDENTITY, written.value.itemId);
    if (!read.ok) throw new Error(read.reason);
    expect(factsOf(world, read.value, null).proposal).toMatchObject({ name: 'report', body: null, draftDigest: null });

    const refused = runCli(world, ['answer', written.value.itemId, 'confirm', '--shown', '0'.repeat(64)]);
    expect(refused.status).not.toBe(0);
    expect(refused.stderr).toContain('proposal-changed');
  });

  it('names the bot of a memory and of a test, and gives a test the digest its yes is bound to', () => {
    const world = botWorld();
    const fact = { kind: 'memory-proposal' as const, botId: 'memory-proposals', proposalType: 'user' as const, proposalFact: 'Prefers ISO dates.', proposalBotId: 'manual-ok' };
    expect(factsOf(world, { ...writeItem(world, 'manual-ok'), ...fact }).proposal).toEqual({ bot: 'manual-ok', type: 'user', fact: 'Prefers ISO dates.' });

    const { identity } = recordOf(world, '20261125T210208Z-0a1b2c3d');
    const expected = { outcome: 'completed', answerContains: ['Which street'] };
    writeFileSync(join(world.checkoutRoot, 'bots', 'manual-ok', 'acceptance.json'), JSON.stringify({ prompt: 'An order without a street', expect: expected }));
    const written = writeCandidate({ stateRoot: world.stateRoot, identity: IDENTITY, checkoutRoot: world.checkoutRoot, runId: identity.runId, expiryDays: 7, env: world.env });
    if (!written.ok) throw new Error(written.reason);
    const read = needsYou.readNeedsYouItem(world.stateRoot, IDENTITY, written.value.itemId);
    if (!read.ok) throw new Error(read.reason);
    const { proposal } = factsOf(world, read.value);
    expect(proposal).toMatchObject({ bot: 'manual-ok', name: identity.runId, body: 'An order without a street', expected });
    const file = written.value.candidatePath;
    const before = readFileSync(file);
    expect(proposal?.draftDigest).toBe(createHash('sha256').update(before).digest('hex'));

    // The file changes after the card was drawn: the yes is refused and the item stays open. The no still lands.
    const digest = String(proposal?.draftDigest);
    writeFileSync(file, before.toString('utf8').replace('An order without a street', 'Another order'));
    const refused = runCli(world, ['answer', written.value.itemId, 'confirm', '--shown', digest]);
    expect(refused.status).toBe(4);
    expect(refused.stderr).toContain('proposal-changed');
    expect(needsYou.readNeedsYouItem(world.stateRoot, IDENTITY, written.value.itemId)).toMatchObject({ ok: true, value: { answer: null } });
    writeFileSync(file, before);
    // The settle writes the file, so the same answer sent twice must not read as a changed one.
    for (const _ of [1, 2]) expect(runCli(world, ['answer', written.value.itemId, 'confirm', '--shown', digest]).status).toBe(0);
    expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({ state: 'promoted', prompt: 'An order without a street' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 2. THE ANSWER
// ───────────────────────────────────────────────────────────────────

describe('what the command takes as an answer', () => {
  it('holds a yes back, gives its permission for that action alone and takes both back', () => {
    const world = botWorld();
    runCli(world, ['enable', 'manual-ok']);
    const item = ask(world, 'Delete the old drafts?', { command: 'rm -r drafts' });
    const given = runCli(world, ['answer', '--scope', 'always', '--expires', '2', '--hold', '10', '--json', item.id, 'approve']);
    expect(given.stderr).toBe('');
    const { requestId, grant } = JSON.parse(given.stdout) as { requestId: string; grant: { grantId: string; covers: string; action: string } };
    expect(grant).toMatchObject({ covers: 'action', action: '{"command":"rm -r drafts"}' });
    expect(JSON.parse(readFileSync(join(queueOf(world).inbox, `${requestId}.json`), 'utf8'))).toHaveProperty('notBefore');
    const listed = runCli(world, ['grants', 'list', '--json']);
    expect((JSON.parse(listed.stdout) as { grants: unknown[] }).grants).toMatchObject([{ grantId: grant.grantId, covers: 'action', action: grant.action, uses: 0, maxUses: 20 }]);
    expect(runCli(world, ['grants', 'list']).stdout).toContain(`\tfor ${grant.action}`);

    const shown = runCli(world, ['show', 'manual-ok', '--answered', '--json']);
    const entry = (JSON.parse(shown.stdout) as { entries: Array<Record<string, unknown>> }).entries.find((each) => each.id === item.id);
    expect(entry).toMatchObject({ asked: 'Delete the old drafts?', args: { command: 'rm -r drafts' }, surface: 'terminal', kindShown: 'delete' });

    const back = runCli(world, ['answer', '--take-back', item.id]);
    expect(back.stdout).toBe(`{"version":1,"id":"${item.id}","result":"reopened"}\n`);
    expect(JSON.parse(runCli(world, ['grants', 'list', '--json']).stdout)).toEqual({ version: 1, grants: [] });
  });

  it.each([
    [['--take-back', 'x', 'yes'], 'answer --take-back takes no text'],
    [['--take-back', 'x', '--hold', '5'], 'answer --take-back takes no --hold'],
  ])('refuses %j', (args, message) => {
    const refused = runCli(botWorld(), ['answer', ...args]);
    expect(refused.status).toBe(2);
    expect(refused.stderr).toContain(message);
  });

  it('refuses words that are no yes, a wait that is no number and every form inside a bot run', () => {
    const world = botWorld();
    const item = ask(world, 'Delete the old drafts?', { command: 'rm -r drafts' });
    expect(runCli(world, ['answer', item.id, 'go ahead then', '--scope', 'once']).stderr).toContain('approval-needs-yes');
    expect(runCli(world, ['answer', item.id, 'yes', '--hold', 'soon']).stderr).toContain('hold-invalid');
    const child = { ...world, env: { ...world.env, SKILLED_BOT_RUN_ID: 'r1' } };
    for (const args of [['answer', item.id, 'yes'], ['answer', item.id, '--take-back'], ['grants', 'list', '--json']]) {
      expect(runCli(child, args).stderr, args.join(' ')).toContain('child-write-refused');
    }
    expect(needsYou.readNeedsYouItem(world.stateRoot, IDENTITY, item.id)).toMatchObject({ ok: true, value: { answer: null } });
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. THE CHANGE AND THE CHATS
// ───────────────────────────────────────────────────────────────────

describe('what a run changed', () => {
  it('stands in the run without a stored secret, and without git in its tree', () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    const runId = parkedEdit(world);
    const read = runRecord.readRunRecord(world.stateRoot, IDENTITY, runId);
    if (!read.ok) throw new Error(read.reason);
    const { record } = read.value;
    const tree = record.evidence.worktreePath as string;
    // A setting a bot wrote in its own tree names a program that git would start there.
    writeFileSync(join(world.home, 'trap.sh'), `#!/bin/sh\ntouch ${join(world.home, 'sprung')}\n`);
    chmodSync(join(world.home, 'trap.sh'), 0o755);
    writeFileSync(join(tree, '.gitattributes'), '*.txt diff=trap\n');
    writeFileSync(join(tree, 'parked.txt'), 'key swordfish-swordfish\n');

    const shown = runCli({ ...world, env: { ...world.env, API_TOKEN: 'swordfish-swordfish', GIT_EXTERNAL_DIFF: join(world.home, 'trap.sh') } }, ['runs', 'show', runId, '--json']);
    const { run } = JSON.parse(shown.stdout) as { run: { change: runChanges.RunChange; worktree: { diffStat: string } } };
    expect(run.change).toMatchObject({ state: 'read', folders: [], added: 2, removed: 0 });
    expect(run.change.files.map((file) => [file.path, file.status]).sort()).toEqual([['.gitattributes', 'new'], ['parked.txt', 'new']]);
    expect(shown.stdout).not.toContain('swordfish');
    expect(run.worktree.diffStat).toBe('2 files changed, 2 insertions(+)');
    expect(() => readFileSync(join(world.home, 'sprung'))).toThrow();
  });

  it('is null for a run that could write nothing', () => {
    const world = botWorld();
    expect(shownChange(world.stateRoot, recordOf(world, 'r1'), world.env)).toBeNull();
  });
});

describe('what a chat without buttons is told', () => {
  const prompts = (world: BotWorld) => openPrompts(needsYou, runRecord, delivery, runChanges, world.stateRoot, IDENTITY, world.env, world.checkoutRoot, new Map());

  it('shows the whole action beside YES and NO, and takes words where words are asked for', () => {
    const world = botWorld();
    const action = ask(world, 'Delete the old drafts?', { command: 'rm -r drafts' });
    recordOf(world, action.runId);
    const words = ask(world, 'Which channel should I use?');
    const byId = new Map(prompts(world).map((prompt) => [prompt.itemId, prompt]));
    expect(byId.get(action.id)).toMatchObject({ choices: ['YES', 'NO'], words: false });
    expect(byId.get(action.id)?.text).toContain('rm -r drafts');
    expect(byId.get(words.id)).toMatchObject({ choices: [], words: true });
  });

  it('offers NO alone while nobody can say what the run changed', () => {
    const world = botWorld();
    ask(world, 'Delete the old drafts?', { command: 'rm -r drafts' });
    expect(prompts(world)).toMatchObject([{ choices: ['NO'], words: false }]);
  });

  it('asks a mail for the word NO where only a no is taken, and draws no button for a question that needs words', () => {
    expect(promptBody('Delete it?', ['NO'], 'ref')).toContain('with NO alone on the first line');
    expect(promptBody('Delete it?', ['YES', 'NO'], 'ref')).toContain('with YES or NO alone');
    expect(promptRung('telegram', [])).toBe('numbered');
    expect(promptRung('telegram', ['NO'])).toBe('buttons');
  });
});
