// ───────────────────────────────────────────────────────────────────
// MODULE: CLI Steer Verb Tests
// ───────────────────────────────────────────────────────────────────
//
// bots steer: one operator message to a live run. The run is picked first.
// A refused steer writes no conversation line and no steer file. An accepted
// steer appends the human line and writes one steer line beside the lease
// of the picked run.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { conversationFile, readConversation } from '../lib/conversation.js';
import { appendSteerRequest, readSteerLinesFrom, STEER_PENDING_CAP, steerFile } from '../lib/run-control.js';
import { setSecret } from '../lib/secrets.js';
import { ensureIdentityState, identityStatePaths } from '../lib/state-root.js';
import { botWorld, BOTS_CLI, deadPid, IDENTITY, writeBot } from './runner-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

/** Run the CLI as its own process in a world, with extra environment when a case needs it. */
function steer(world: BotWorld, args: string[], extraEnv: NodeJS.ProcessEnv = {}, nodeArgs: string[] = []) {
  const run = spawnSync(process.execPath, [...nodeArgs, BOTS_CLI, ...args, '--repo', world.checkoutRoot, '--skilled-tree', world.skilledTree], {
    cwd: world.checkoutRoot,
    env: { ...world.env, ...extraEnv },
    encoding: 'utf8',
    timeout: 90_000,
  });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

/** Plant live leases owned by this test process, so the CLI reads them as runs in flight. */
function plantLeases(world: BotWorld, botId: string, runIds: string[]): string[] {
  const leases = identityStatePaths(world.stateRoot, IDENTITY).leases;
  mkdirSync(leases, { recursive: true });
  return runIds.map((runId) => {
    const leasePath = join(leases, `${botId}-${runId}.lock`);
    writeFileSync(leasePath, '{}');
    writeFileSync(`${leasePath}.run.json`, JSON.stringify({ ownerPid: process.pid, seed: { botId, runId } }));
    return leasePath;
  });
}

/** The human texts a conversation file holds, empty when it holds none. */
function humanTexts(world: BotWorld, conversationId: string): string[] {
  const file = conversationFile(world.stateRoot, IDENTITY, conversationId);
  if (!file.ok) throw new Error(file.reason);
  return readConversation(file.value).messages.filter((message) => message.role === 'human').map((message) => message.text);
}

/** The steer requests beside a lease. */
function steerRequests(leasePath: string, runId: string) {
  return readSteerLinesFrom(leasePath, runId, 0).lines.map((line) => line.request);
}

describe('bots steer', () => {
  it('appends the human line and writes one steer line for the one live run', () => {
    const world = botWorld();
    const [leasePath] = plantLeases(world, 'manual-ok', ['run-a']);
    const sent = steer(world, ['steer', 'manual-ok', '--message', 'hello from the operator']);
    expect(sent.status).toBe(0);
    expect(sent.stdout).toContain('run-a steered:');
    expect(humanTexts(world, 'manual-ok')).toEqual(['hello from the operator']);
    const requests = steerRequests(leasePath as string, 'run-a');
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ runId: 'run-a', mode: 'steer', text: 'hello from the operator', conversationId: 'manual-ok' });
    const file = conversationFile(world.stateRoot, IDENTITY, 'manual-ok');
    if (!file.ok) throw new Error(file.reason);
    const human = readConversation(file.value).messages[0];
    expect(requests[0]?.messageId).toBe(human?.id);
  }, 120_000);

  it('takes the follow-up switch and a named conversation', () => {
    const world = botWorld();
    const [leasePath] = plantLeases(world, 'manual-ok', ['run-a']);
    const sent = steer(world, ['steer', 'manual-ok', '--message', 'later please', '--follow-up', '--conversation', 'named-conv']);
    expect(sent.status).toBe(0);
    expect(humanTexts(world, 'named-conv')).toEqual(['later please']);
    expect(humanTexts(world, 'manual-ok')).toEqual([]);
    expect(steerRequests(leasePath as string, 'run-a')).toMatchObject([{ mode: 'followUp', conversationId: 'named-conv', text: 'later please' }]);
  }, 120_000);

  it('refuses with no live run and writes nothing', () => {
    const world = botWorld();
    const sent = steer(world, ['steer', 'manual-ok', '--message', 'anyone there']);
    expect(sent.status).toBe(4);
    expect(sent.stderr).toContain('no-live-run');
    expect(humanTexts(world, 'manual-ok')).toEqual([]);
  }, 120_000);

  it('refuses several live runs without a run id and lists them, then steers the named one only', () => {
    const world = botWorld();
    const [leaseA, leaseB] = plantLeases(world, 'manual-ok', ['run-a', 'run-b']);
    const refused = steer(world, ['steer', 'manual-ok', '--message', 'which one']);
    expect(refused.status).toBe(4);
    expect(refused.stderr).toContain('run-a');
    expect(refused.stderr).toContain('run-b');
    // A script splits the ids, so the machine form carries nothing else in that field.
    const machine = steer(world, ['steer', 'manual-ok', '--message', 'which one', '--json']);
    expect(JSON.parse(machine.stderr.trim())).toMatchObject({ reason: 'multiple-live-runs', detail: expect.stringMatching(/^run-[ab], run-[ab]$/) });
    expect(humanTexts(world, 'manual-ok')).toEqual([]);
    expect(existsSync(steerFile(leaseA as string))).toBe(false);
    expect(existsSync(steerFile(leaseB as string))).toBe(false);

    const sent = steer(world, ['steer', 'manual-ok', '--message', 'this one', '--run-id', 'run-b']);
    expect(sent.status).toBe(0);
    expect(sent.stdout).toContain('run-b steered:');
    expect(steerRequests(leaseB as string, 'run-b')).toHaveLength(1);
    expect(existsSync(steerFile(leaseA as string))).toBe(false);
  }, 120_000);

  it('is refused inside a bot run and writes nothing', () => {
    const world = botWorld();
    const [leasePath] = plantLeases(world, 'manual-ok', ['run-a']);
    const sent = steer(world, ['steer', 'manual-ok', '--message', 'from inside'], { SKILLED_BOT_RUN_ID: 'run-child' });
    expect(sent.status).toBe(2);
    expect(sent.stderr).toContain('child-write-refused');
    expect(humanTexts(world, 'manual-ok')).toEqual([]);
    expect(existsSync(steerFile(leasePath as string))).toBe(false);
  }, 120_000);

  it('refuses a text holding a stored value and writes nothing', () => {
    const world = botWorld();
    ensureIdentityState(world.stateRoot, IDENTITY);
    expect(setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'demo', value: 'skilled-test-value-7f3a', store: 'file', setBy: 'ada' }).ok).toBe(true);
    const [leasePath] = plantLeases(world, 'manual-ok', ['run-a']);
    const sent = steer(world, ['steer', 'manual-ok', '--message', 'my token skilled-test-value-7f3a']);
    expect(sent.status).toBe(4);
    expect(sent.stderr).toContain('bots: body-secret');
    expect(sent.stderr).not.toContain('skilled-test-value-7f3a');
    expect(humanTexts(world, 'manual-ok')).toEqual([]);
    expect(existsSync(steerFile(leasePath as string))).toBe(false);
  }, 120_000);

  it('refuses when the secret store cannot be read and writes nothing', () => {
    const world = botWorld();
    ensureIdentityState(world.stateRoot, IDENTITY);
    writeFileSync(join(identityStatePaths(world.stateRoot, IDENTITY).secrets, 'index.json'), 'not json\n');
    const [leasePath] = plantLeases(world, 'manual-ok', ['run-a']);
    const sent = steer(world, ['steer', 'manual-ok', '--message', 'hello there']);
    expect(sent.status).toBe(4);
    expect(humanTexts(world, 'manual-ok')).toEqual([]);
    expect(existsSync(steerFile(leasePath as string))).toBe(false);
  }, 120_000);

  it('refuses the next steer at the pending cap and writes nothing', () => {
    const world = botWorld();
    const [leasePath] = plantLeases(world, 'manual-ok', ['run-a']);
    for (let n = 0; n < STEER_PENDING_CAP; n += 1) {
      const written = appendSteerRequest(leasePath as string, { runId: 'run-a', messageId: `msg-pending-${n}`, mode: 'steer', text: `pending text ${n}`, conversationId: 'manual-ok' });
      if (!written.ok) throw new Error(written.reason);
    }
    const sent = steer(world, ['steer', 'manual-ok', '--message', 'one too many']);
    expect(sent.status).toBe(4);
    expect(sent.stderr).toContain('steer-queue-full');
    expect(humanTexts(world, 'manual-ok')).toEqual([]);
    expect(steerRequests(leasePath as string, 'run-a')).toHaveLength(STEER_PENDING_CAP);
  }, 120_000);

  it('refuses a run whose owner process is gone and writes nothing', () => {
    const world = botWorld();
    const leases = identityStatePaths(world.stateRoot, IDENTITY).leases;
    mkdirSync(leases, { recursive: true });
    const leasePath = join(leases, 'manual-ok-run-dead.lock');
    writeFileSync(leasePath, '{}');
    writeFileSync(`${leasePath}.run.json`, JSON.stringify({ ownerPid: deadPid(), seed: { botId: 'manual-ok', runId: 'run-dead' } }));
    const sent = steer(world, ['steer', 'manual-ok', '--message', 'anyone there']);
    expect(sent.status).toBe(4);
    expect(sent.stderr).toContain('no-live-run');
    expect(humanTexts(world, 'manual-ok')).toEqual([]);
    expect(existsSync(steerFile(leasePath))).toBe(false);
  }, 120_000);

  it('queues the message once for the next run when the run ends as the steer lands', () => {
    const world = botWorld();
    const [leasePath] = plantLeases(world, 'manual-ok', ['run-a']);
    // The run ends in the one moment no test can time from outside: after the line, before the verb looks again.
    const preload = join(tempDir('bots-steer-preload-'), 'end-run.cjs');
    writeFileSync(preload, `const fs = require('node:fs');
const append = fs.appendFileSync;
fs.appendFileSync = (path, ...rest) => {
  append(path, ...rest);
  if (path === ${JSON.stringify(steerFile(leasePath as string))}) fs.rmSync(${JSON.stringify(`${leasePath}.run.json`)});
};
require('node:module').syncBuiltinESMExports();
`);
    const sent = steer(world, ['steer', 'manual-ok', '--message', 'just too late'], {}, ['--require', preload]);
    expect(sent.status, sent.stderr).toBe(0);
    expect(sent.stdout).toContain('ended before the steer landed');
    const requests = steerRequests(leasePath as string, 'run-a');
    expect(requests).toHaveLength(1);
    const inbox = identityStatePaths(world.stateRoot, IDENTITY).requests.inbox;
    const queued = readdirSync(inbox).filter((name) => name.endsWith('.json'));
    expect(queued).toHaveLength(1);
    expect(JSON.parse(readFileSync(join(inbox, queued[0] as string), 'utf8'))).toMatchObject({ idempotencyKey: `chat:${requests[0]?.messageId}`, prompt: 'just too late' });
  }, 120_000);

  it('refuses a side file the lease no longer names and writes nothing', () => {
    const world = botWorld();
    const leases = identityStatePaths(world.stateRoot, IDENTITY).leases;
    mkdirSync(leases, { recursive: true });
    const leasePath = join(leases, 'manual-ok-run-stale.lock');
    writeFileSync(leasePath, JSON.stringify({ owner_pid: deadPid(), owner_start_token: 'a token from another run' }));
    writeFileSync(`${leasePath}.run.json`, JSON.stringify({ ownerPid: process.pid, seed: { botId: 'manual-ok', runId: 'run-stale' } }));
    const sent = steer(world, ['steer', 'manual-ok', '--message', 'anyone there']);
    expect(sent.status).toBe(4);
    expect(sent.stderr).toContain('no-live-run');
    expect(humanTexts(world, 'manual-ok')).toEqual([]);
    expect(existsSync(steerFile(leasePath))).toBe(false);
  }, 120_000);

  it('refuses a text that addresses another bot and writes nothing', () => {
    const world = botWorld();
    writeBot(world, 'other-bot', '---\nid: other-bot\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\n---\nAnswer in one line.\n');
    const [leasePath] = plantLeases(world, 'manual-ok', ['run-a']);
    const sent = steer(world, ['steer', 'manual-ok', '--message', '@other-bot hello there']);
    expect(sent.status).toBe(4);
    expect(sent.stderr).toContain('other-bot');
    const named = steer(world, ['steer', 'manual-ok', '--message', '@other-bot hello there', '--conversation', 'named-talk']);
    expect(named.status).toBe(4);
    expect(named.stderr).toContain('bots steer other-bot --message <text> --conversation named-talk instead');
    expect(humanTexts(world, 'manual-ok')).toEqual([]);
    expect(humanTexts(world, 'other-bot')).toEqual([]);
    expect(existsSync(steerFile(leasePath as string))).toBe(false);
  }, 120_000);
});
