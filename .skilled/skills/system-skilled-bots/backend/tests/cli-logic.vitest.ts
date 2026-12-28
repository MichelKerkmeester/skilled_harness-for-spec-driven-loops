// ───────────────────────────────────────────────────────────────────
// MODULE: Run Control And Explain Verb Tests
// ───────────────────────────────────────────────────────────────────
//
// The verbs that end, explain and open a run from the command line: `bots
// stop` ends a live run, `bots activity --explain` says why each of a bot's
// rows is where it is, `bots runs show` prints what one run did, `bots status
// --json` counts the items waiting in other repositories, and a chat message
// sent to a busy bot says it waits instead of ending with no reply. `bots help
// <verb>` and `bots <verb> --help` print that verb's lines of the full help.

import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { approveDefinition } from '../lib/approval.js';
import { conversationFile, readConversation } from '../lib/conversation.js';
import { writeNeedsYouItem, needsYouExpiry } from '../lib/needs-you.js';
import { requestStop } from '../lib/run-control.js';
import { readRunRecord, writeRunRecord } from '../lib/run-record.js';
import { runBot } from '../lib/runner.js';
import { writeItem } from './queue-support.js';
import { activityReport } from '../lib/status.js';
import { setSwitch } from '../lib/switches.js';
import { approveBots, BOTS_CLI, botWorld, IDENTITY, runCli, waitFor } from './runner-support.js';
import { cleanupTemp, HAS_SKILLED, tempDir } from './support.js';

import type { ConversationMessage } from '../lib/conversation.js';
import type { CommandBuilder } from '../lib/dispatch.js';
import type { PullRequestEvidence } from '../lib/run-record.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

/** A failed create call whose push already landed, and the words that evidence reads as. */
const PUSHED_FAILURE: PullRequestEvidence = {
  state: 'failed',
  reason: 'pr-api-failed',
  detail: 'HTTP 422: Validation Failed',
  branch: 'bots/fix',
  base: 'main',
  pushed: true,
  number: null,
  url: null,
};
const PUSHED_FAILURE_LINE = 'pr-failed (branch pushed): pr-api-failed: HTTP 422: Validation Failed';

const longRun: CommandBuilder = () => ({ command: process.execPath, args: ['-e', "process.stdout.write('{\"type\":\"assistant\"}\\n'); setTimeout(() => {}, 60_000)"] });

/** Run the CLI without blocking this process, so a run in this process keeps its timers going. */
function cliAsync(world: BotWorld, args: string[]): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [BOTS_CLI, ...args, '--repo', world.checkoutRoot, '--skilled-tree', world.skilledTree], { cwd: world.checkoutRoot, env: world.env });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}

function working(world: BotWorld): number {
  const payload = activityReport({ stateRoot: world.stateRoot, now: new Date() });
  if (!payload.ok) return 0;
  return payload.value.groups.find((group) => group.id === 'working')?.rows.length ?? 0;
}

/** The messages a conversation holds, read back the way the transcript reads them. */
function messagesOf(world: BotWorld, conversationId: string): ConversationMessage[] {
  const file = conversationFile(world.stateRoot, IDENTITY, conversationId);
  if (!file.ok) throw new Error(file.reason);
  return readConversation(file.value).messages;
}

describe('bots stop', () => {
  it('says there is nothing to stop for an idle bot and exits 4', () => {
    const world = botWorld();
    const run = runCli(world, ['stop', 'manual-ok']);
    expect(run.status).toBe(4);
    expect(run.stderr).toContain('no-live-run');
  });

  it('ends a live run and says so', async () => {
    const world = botWorld();
    const running = runBot(world.input('manual-ok', { buildCommand: longRun, controlPollMs: 50 }));
    await waitFor(() => working(world) === 1, 20_000);
    const stop = await cliAsync(world, ['stop', 'manual-ok']);
    expect(stop.status, stop.stderr).toBe(0);
    expect(stop.stdout).toMatch(/^bots: manual-ok run \S+ stopped$/m);
    expect(await running).toMatchObject({ kind: 'failed', reason: 'stopped-by-operator' });
  }, 60_000);
});

describe('bots activity --explain', () => {
  it('prints each of the bot\'s rows with its reason and detail', async () => {
    const world = botWorld();
    await runBot(world.input('manual-ok', { buildCommand: () => ({ command: process.execPath, args: ['-e', 'process.exit(1)'] }) }));
    const run = runCli(world, ['activity', '--explain', 'manual-ok']);
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toMatch(/^manual-ok failed \S+ run \S+: crash \(class environment\)$/m);
  }, 60_000);

  it('says when the bot has no rows', () => {
    const world = botWorld();
    const run = runCli(world, ['activity', '--explain', 'manual-ok']);
    expect(run.status).toBe(0);
    expect(run.stdout).toContain('bots: no activity for manual-ok');
  });

  it('leaves a withdrawn question out of the needs-you group', () => {
    const now = new Date('2026-11-25T21:14:04.000Z');
    const created = new Date('2026-11-25T21:12:04.000Z');

    const disabled = botWorld();
    writeItem(disabled, 'manual-ok', { createdAt: created });
    expect(setSwitch(disabled.stateRoot, IDENTITY, 'manual-ok', 'disabled').ok).toBe(true);
    const afterDisable = activityReport({ stateRoot: disabled.stateRoot, now });
    if (!afterDisable.ok) throw new Error(`${afterDisable.reason} ${afterDisable.detail ?? ''}`);
    expect(afterDisable.value.groups.find((group) => group.id === 'needs_you')).toBeUndefined();

    const removed = botWorld();
    writeItem(removed, 'manual-ok', { createdAt: created });
    rmSync(join(removed.checkoutRoot, 'bots', 'manual-ok', 'BOT.md'));
    const afterRemoval = activityReport({ stateRoot: removed.stateRoot, checkoutRoot: removed.checkoutRoot, env: removed.env, now });
    if (!afterRemoval.ok) throw new Error(`${afterRemoval.reason} ${afterRemoval.detail ?? ''}`);
    expect(afterRemoval.value.groups.find((group) => group.id === 'needs_you')).toBeUndefined();
  });
});

describe('bots runs show', () => {
  it('prints what one run did, its answer included, and the same as JSON', async () => {
    const world = botWorld();
    const outcome = await runBot(world.input('manual-ok', { buildCommand: () => ({ command: process.execPath, args: ['-e', "process.stdout.write('Tidied four notes.')"] }) }));
    if (outcome.runId === null) throw new Error('no run id');
    const text = runCli(world, ['runs', 'show', outcome.runId]);
    expect(text.status, text.stderr).toBe(0);
    expect(text.stdout).toContain(`run ${outcome.runId}`);
    expect(text.stdout).toMatch(/^exit converged$/m);
    expect(text.stdout).toContain('Tidied four notes.');
    const json = runCli(world, ['runs', 'show', outcome.runId, '--json']);
    expect(json.status, json.stderr).toBe(0);
    const payload = JSON.parse(json.stdout) as { version: number; run: { runId: string; botId: string; answer: string | null; exit: { reason: string } } };
    expect(payload.run).toMatchObject({ runId: outcome.runId, botId: 'manual-ok', answer: 'Tidied four notes.', exit: { reason: 'converged' } });
  }, 60_000);

  it('refuses a run id no record names', () => {
    const world = botWorld();
    const run = runCli(world, ['runs', 'show', '20261205T000000Z-00000000']);
    expect(run.status).toBe(4);
    expect(run.stderr).toContain('run-unknown');
  });

  it('prints the pull request line and carries the evidence as JSON', async () => {
    const world = botWorld();
    const outcome = await runBot(world.input('manual-ok', { buildCommand: () => ({ command: process.execPath, args: ['-e', "process.stdout.write('Tidied four notes.')"] }) }));
    if (outcome.runId === null) throw new Error('no run id');
    // None of the fixture bots declares a pull request step, so the record is rewritten to hold one.
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId);
    if (!read.ok) throw new Error(read.reason);
    const written = writeRunRecord(world.stateRoot, { ...read.value.record, evidence: { ...read.value.record.evidence, pullRequest: PUSHED_FAILURE } });
    expect(written.ok).toBe(true);

    const text = runCli(world, ['runs', 'show', outcome.runId]);
    expect(text.status, text.stderr).toBe(0);
    expect(text.stdout).toContain(PUSHED_FAILURE_LINE);

    const json = runCli(world, ['runs', 'show', outcome.runId, '--json']);
    expect(json.status, json.stderr).toBe(0);
    const payload = JSON.parse(json.stdout) as { run: { pullRequest: PullRequestEvidence | null; pullRequestLine: string | null } };
    expect(payload.run.pullRequest).toEqual(PUSHED_FAILURE);
    expect(payload.run.pullRequestLine).toBe(PUSHED_FAILURE_LINE);
  }, 60_000);
});

describe('bots status counts what waits elsewhere', () => {
  it('counts open items of other identities and never names their questions', () => {
    const world = botWorld();
    approveDefinition({ stateRoot: world.stateRoot, identity: 'other/repo', checkoutRoot: '/nonexistent-bots-checkout', botId: 'remote-bot', definitionDigest: `sha256:${'a'.repeat(64)}`, by: 'enable' });
    const created = new Date();
    for (const id of ['other-1', 'other-2']) {
      const written = writeNeedsYouItem(world.stateRoot, {
        id,
        runId: id,
        botId: 'remote-bot',
        identity: 'other/repo',
        question: 'Ship the private roadmap?',
        options: null,
        createdAt: created.toISOString(),
        expiresAt: needsYouExpiry(created, 7),
        evidence: [],
        prompt: 'x',
        specFolder: null,
        answer: null,
        resumeRequestId: null,
      });
      if (!written.ok) throw new Error(written.reason);
    }
    const run = runCli(world, ['status', '--json']);
    expect(run.status, run.stderr).toBe(0);
    const payload = JSON.parse(run.stdout) as { checkout: { identity: string; waitingElsewhere: Array<{ identity: string; waiting: number }> } };
    expect(payload.checkout.identity).toBe(IDENTITY);
    // The checkout those questions belong to is not registered here, so no path can be named for it.
    expect(payload.checkout.waitingElsewhere).toEqual([{ identity: 'other/repo', checkout: null, waiting: 2 }]);
    expect(JSON.stringify(payload.checkout)).not.toContain('roadmap');
  });
});

describe('a chat message to a busy bot', () => {
  it('says the message waits for the bot instead of ending with no reply', async () => {
    const world = botWorld();
    const running = runBot(world.input('manual-ok', { buildCommand: longRun, controlPollMs: 50 }));
    await waitFor(() => working(world) === 1, 20_000);
    const chat = await cliAsync(world, ['chat', 'manual-ok', '--message', 'Are you there?']);
    requestStop({ stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok', by: 'ada' });
    await running;
    expect(chat.status).toBe(6);
    expect(chat.stderr).toMatch(/manual-ok is busy with another run; your message waits and runs when it is free/);
    expect(messagesOf(world, 'manual-ok').filter((message) => message.role === 'human').map((message) => message.text)).toEqual(['Are you there?']);
  }, 60_000);
});

describe('bots verb help', () => {
  const { USAGE, VERB_SPECS } = createRequire(import.meta.url)(BOTS_CLI) as { USAGE: string; VERB_SPECS: Record<string, unknown> };
  const bare = (args: string[]) => spawnSync(process.execPath, [BOTS_CLI, ...args], { encoding: 'utf8', timeout: 60_000 });

  it('prints run\'s lines of the full help for help run and run --help, and nothing of another verb', () => {
    const help = bare(['help', 'run']);
    expect(help.status).toBe(0);
    expect(help.stdout.split('\n')[0]).toMatch(/^ {2}run <id> /);
    expect(help.stdout).not.toMatch(/^ {2}(disable|stop|list) /m);
    expect(USAGE).toContain(help.stdout.trimEnd());
    const flag = bare(['run', '--help']);
    expect(flag.status).toBe(0);
    expect(flag.stdout).toBe(help.stdout);
  });

  it('prints every entry of a verb with several forms, and lines for every verb in the table', () => {
    const grants = bare(['help', 'grants']).stdout;
    expect(grants).toMatch(/^ {2}grants list /m);
    expect(grants).toMatch(/^ {2}grants revoke /m);
    for (const verb of Object.keys(VERB_SPECS)) {
      const run = bare(['help', verb]);
      expect(run.status, verb).toBe(0);
      expect(run.stdout, verb).toMatch(new RegExp(`^ {2}${verb}\\b`));
    }
  }, 120_000);

  it('refuses help for a word that is not a verb with exit 2', () => {
    const typo = bare(['help', 'teleport']);
    expect(typo.status).toBe(2);
    expect(typo.stderr.split('\n')[0]).toBe('bots: unknown verb: teleport');
    expect(bare(['help', 'run', 'stop']).status).toBe(2);
  });

  /** A copy of the CLI holding only the files the parser and help text load. */
  function cliCopy(withFactory: boolean): string {
    const tree = tempDir('bots-help-');
    const bin = join(tree, '.skilled', 'bin');
    const backend = join(tree, '.skilled', 'skills', 'system-skilled-bots', 'backend');
    mkdirSync(bin, { recursive: true });
    mkdirSync(join(backend, 'lib'), { recursive: true });
    if (withFactory) mkdirSync(join(backend, 'factory'));
    const cliPath = join(bin, 'bots.cjs');
    copyFileSync(BOTS_CLI, cliPath);
    copyFileSync(
      resolve(dirname(BOTS_CLI), '..', 'skills', 'system-skilled-bots', 'backend', 'lib', 'channel.ts'),
      join(backend, 'lib', 'channel.ts'),
    );
    return cliPath;
  }

  it('leaves the factory out of every help text when its folder is absent', () => {
    const cliPath = cliCopy(false);
    const forms = [
      ['help'],
      ['--help'],
      ['help', 'all'],
      ...Object.keys(VERB_SPECS).map((verb) => ['help', verb]),
    ];
    for (const args of forms) {
      const run = spawnSync(process.execPath, [cliPath, ...args], { encoding: 'utf8', timeout: 60_000 });
      expect(run.status, args.join(' ')).toBe(0);
      expect(run.stdout, args.join(' ')).not.toMatch(/factory/i);
    }
  }, 120_000);

  it.skipIf(!HAS_SKILLED)('keeps the factory help text exactly when its folder is present (needs the backend factory folder)', () => {
    const cliPath = cliCopy(true);
    for (const args of [['help'], ['help', 'all'], ['help', 'setup']]) {
      const run = spawnSync(process.execPath, [cliPath, ...args], { encoding: 'utf8', timeout: 60_000 });
      expect(run.status, args.join(' ')).toBe(0);
      expect(run.stdout, args.join(' ')).toBe(bare(args).stdout);
    }
  }, 120_000);
});

describe('bots inbox and show list a withdrawn item after expired ones', () => {
  it('inbox and show list a withdrawn item after expired ones', () => {
    const world = botWorld();
    approveBots(world);
    writeItem(world, 'manual-ok');
    const day = 24 * 60 * 60 * 1000;
    writeItem(world, 'needs-decision', { createdAt: new Date(Date.now() - 3 * day), expiryDays: 1 });
    const withdrawn = writeItem(world, 'needs-decision');
    const switched = setSwitch(world.stateRoot, IDENTITY, 'needs-decision', 'disabled');
    expect(switched.ok).toBe(true);

    const inbox = runCli(world, ['inbox', '--json']);
    expect(inbox.status, inbox.stderr).toBe(0);
    const inboxPayload = JSON.parse(inbox.stdout) as { items: Array<{ id: string; state: string; withdrawnCause?: string | null }> };
    expect(inboxPayload.items.map((item) => item.state)).toEqual(['open', 'expired', 'withdrawn']);
    expect(inboxPayload.items.at(-1)).toMatchObject({ id: withdrawn.id, state: 'withdrawn', withdrawnCause: 'bot-disabled' });

    const show = runCli(world, ['show', 'needs-decision', '--json']);
    expect(show.status, show.stderr).toBe(0);
    const shown = JSON.parse(show.stdout) as { entries: Array<{ kind: string; id?: string; state?: string; withdrawnCause?: string | null }> };
    const items = shown.entries.filter((entry) => entry.kind === 'item');
    expect(items.map((entry) => entry.state)).toEqual(['expired', 'withdrawn']);
    expect(items[1]).toMatchObject({ id: withdrawn.id, state: 'withdrawn', withdrawnCause: 'bot-disabled' });
  }, 60_000);
});
