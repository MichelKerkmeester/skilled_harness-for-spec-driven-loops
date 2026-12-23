// ───────────────────────────────────────────────────────────────────
// MODULE: Team Roles Tests
// ───────────────────────────────────────────────────────────────────
//
// A host shared by several people needs roles: a schema 2 roster names a
// per-bot owner and approver lists per action kind, every definition approval
// records who acted, and a multi-owner run reads executor credentials only
// from its owner's vault namespace. A schema 1 roster keeps today's rules.

import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { osActor } from '../lib/actor.js';
import { answerItem } from '../lib/answer.js';
import { approveDefinition, checkApproval, digestOf, readApproval } from '../lib/approval.js';
import { isApprover, readRoster, rosterAdd } from '../lib/channel-link.js';
import { enableSchedule, installSchedule } from '../lib/installer.js';
import { readNeedsYouItem } from '../lib/needs-you.js';
import { defaultRepoConfig } from '../lib/repo-config.js';
import { runBot } from '../lib/runner.js';
import { forgetSecret, ownerSecretsFolder, resolveSecret, setSecret } from '../lib/secrets.js';
import { approvalFile, identityStatePaths, operatorsFile, userStateRoot } from '../lib/state-root.js';
import { writeItem } from './queue-support.js';
import { botWorld, IDENTITY, runCli, stubReceipt, stubRunCount, writeBot } from './runner-support.js';
import { cleanupTemp, isolatedEnv, tempDir, tempRepo, tempSkilledTree, writeConfig } from './support.js';

import type { InstallerSeams } from '../lib/installer.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

/** Write the operators.json roster of a world by hand, the way an operator sets schema 2. */
function writeRoster(world: BotWorld, roster: unknown): void {
  const path = operatorsFile(world.stateRoot, IDENTITY);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(roster)}\n`);
}

/** A world whose roster names the owner ada, the members alice and bob, and alice as manual-ok's owner. */
function sharedWorld(): BotWorld {
  const world = botWorld();
  writeRoster(world, {
    schemaVersion: 2,
    owner: 'ada',
    members: ['alice', 'bob'],
    bots: {
      'manual-ok': { owner: 'alice', approvers: { 'external-send': ['alice'] } },
    },
  });
  return world;
}

const SEND_QUESTION = 'Send the weekly notes to the customer?';
// A yes that passes the roster is given at the terminal. A chat takes one only for an item its message showed in full.

describe('per-bot owners and per-kind approvers', () => {
  it('refuses a member who is not listed for the action kind and accepts a listed approver', () => {
    const world = sharedWorld();
    expect(readRoster(world.stateRoot, IDENTITY)).toMatchObject({ schemaVersion: 2, owner: 'ada' });
    const item = writeItem(world, 'manual-ok', { question: SEND_QUESTION });

    const refused = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId: item.id,
      text: 'approve',
      env: world.env,
      surface: 'channel',
      actor: 'bob',
    });
    expect(refused).toMatchObject({ ok: false, reason: 'not-approver-for-kind' });
    const afterRefusal = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!afterRefusal.ok) throw new Error(afterRefusal.reason);
    expect(afterRefusal.value.answer).toBeNull();

    const accepted = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId: item.id,
      text: 'approve',
      env: world.env,
      surface: 'terminal',
      actor: 'alice',
    });
    expect(accepted).toMatchObject({ ok: true, value: { status: 'enqueued' } });
  });

  it('keeps a schema 1 roster permissive for every member and every kind', () => {
    const world = botWorld();
    writeRoster(world, { schemaVersion: 1, owner: 'ada', members: ['bob'] });
    expect(isApprover(world.stateRoot, IDENTITY, 'bob', { botId: 'manual-ok', kind: 'send' })).toBe('approver');
    const item = writeItem(world, 'manual-ok', { question: SEND_QUESTION });
    const accepted = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId: item.id,
      text: 'approve',
      env: world.env,
      surface: 'terminal',
      actor: 'bob',
    });
    expect(accepted).toMatchObject({ ok: true, value: { status: 'enqueued' } });
  });

  it('falls back to the bot owner for a kind whose approver list is empty or absent', () => {
    const world = botWorld();
    writeRoster(world, {
      schemaVersion: 2,
      owner: 'ada',
      members: ['alice', 'bob'],
      bots: {
        'manual-ok': { owner: 'alice', approvers: { send: [] } },
        'claude-ok': { owner: 'alice' },
      },
    });

    expect(isApprover(world.stateRoot, IDENTITY, 'bob', { botId: 'manual-ok', kind: 'send' })).toBe('not-approver-for-kind');
    expect(isApprover(world.stateRoot, IDENTITY, 'alice', { botId: 'manual-ok', kind: 'send' })).toBe('approver');
    expect(isApprover(world.stateRoot, IDENTITY, 'alice', { botId: 'manual-ok', kind: 'delete' })).toBe('approver');
    expect(isApprover(world.stateRoot, IDENTITY, 'bob', { botId: 'manual-ok', kind: 'delete' })).toBe('not-approver-for-kind');

    const sendItem = writeItem(world, 'manual-ok', { question: SEND_QUESTION });
    expect(
      answerItem({ checkoutRoot: world.checkoutRoot, itemId: sendItem.id, text: 'approve', env: world.env, surface: 'channel', actor: 'bob' }),
    ).toMatchObject({ ok: false, reason: 'not-approver-for-kind' });
    expect(
      answerItem({ checkoutRoot: world.checkoutRoot, itemId: sendItem.id, text: 'approve', env: world.env, surface: 'terminal', actor: 'alice' }),
    ).toMatchObject({ ok: true });

    const deleteItem = writeItem(world, 'manual-ok', { question: 'Delete the old notes?' });
    expect(
      answerItem({ checkoutRoot: world.checkoutRoot, itemId: deleteItem.id, text: 'approve', env: world.env, surface: 'channel', actor: 'bob' }),
    ).toMatchObject({ ok: false, reason: 'not-approver-for-kind' });
    expect(
      answerItem({ checkoutRoot: world.checkoutRoot, itemId: deleteItem.id, text: 'approve', env: world.env, surface: 'terminal', actor: 'alice' }),
    ).toMatchObject({ ok: true });
  });

  it('checks fifty listed approvers and refuses an unlisted member', () => {
    const world = botWorld();
    const approvers = Array.from({ length: 50 }, (_, index) => `approver-${index}`);
    writeRoster(world, {
      schemaVersion: 2,
      owner: 'ada',
      members: [...approvers, 'bob'],
      bots: { 'manual-ok': { owner: 'ada', approvers: { send: approvers } } },
    });

    const item = writeItem(world, 'manual-ok', { question: SEND_QUESTION });
    expect(
      answerItem({ checkoutRoot: world.checkoutRoot, itemId: item.id, text: 'approve', env: world.env, surface: 'channel', actor: 'bob' }),
    ).toMatchObject({ ok: false, reason: 'not-approver-for-kind' });
    const listed = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId: item.id,
      text: 'approve',
      env: world.env,
      surface: 'terminal',
      actor: approvers[49] as string,
    });
    expect(listed).toMatchObject({ ok: true });
  });

  it('refuses a torn roster with roster-unreadable and leaves the item open', () => {
    const world = botWorld();
    const path = operatorsFile(world.stateRoot, IDENTITY);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, '{ not json');
    expect(isApprover(world.stateRoot, IDENTITY, 'alice')).toBe('roster-unreadable');

    const item = writeItem(world, 'manual-ok');
    const refused = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId: item.id,
      text: 'approve',
      env: world.env,
      surface: 'terminal',
      actor: 'alice',
    });
    expect(refused).toMatchObject({ ok: false, reason: 'roster-unreadable' });
    const stored = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer).toBeNull();
  });

  it('warns about an unknown bot entry in bots channel --check and leaves the known entry alone', () => {
    const world = botWorld();
    writeRoster(world, {
      schemaVersion: 2,
      owner: 'ada',
      members: ['alice'],
      bots: {
        'manual-ok': { owner: 'alice', approvers: {} },
        'ghost-bot': { owner: 'alice', approvers: { send: ['alice'] } },
      },
    });

    const checked = runCli(world, ['channel', '--check']);
    expect(checked.status, checked.stderr).toBe(0);
    expect(checked.stderr).toContain('ghost-bot');
    expect(checked.stderr).toMatch(/ignored/i);
    expect(checked.stderr).not.toContain('manual-ok');
  });
});

describe('definition approvals record their actor', () => {
  /** A temp checkout with one cron bot and an in-memory installer scheduler. */
  function installWorld() {
    const checkoutRoot = tempRepo();
    writeConfig(checkoutRoot, { identity: IDENTITY });
    mkdirSync(join(checkoutRoot, 'bots', 'digest'), { recursive: true });
    writeFileSync(
      join(checkoutRoot, 'bots', 'digest', 'BOT.md'),
      ['---', 'id: digest', 'trigger: {kind: cron, expression: "*/15 * * * *"}', 'runtime: {kind: cli-codex}', 'isolation: shared', '---', 'Count the open notes.', ''].join('\n'),
    );
    mkdirSync(join(checkoutRoot, '.skilled', 'bin'), { recursive: true });
    writeFileSync(join(checkoutRoot, '.skilled', 'bin', 'bots.cjs'), '// stand-in runner\n');
    const tsx = join(checkoutRoot, '.skilled', 'skills', 'system-skilled-bots', 'runtime', 'node_modules', 'tsx');
    mkdirSync(tsx, { recursive: true });
    writeFileSync(join(tsx, 'package.json'), '{}');
    const skilledTree = tempSkilledTree(true);
    const env = isolatedEnv(tempDir('bots-roles-statehome-'));
    env.TMPDIR = tempDir('bots-roles-tmp-');
    const seams: Partial<InstallerSeams> = {
      agentsDir: tempDir('bots-roles-agents-'),
      accountHome: tempDir('bots-roles-account-'),
      domain: 'gui/501',
      launchctl: (args: string[]) => {
        if (args[0] === 'print-disabled') return { status: 0, stdout: 'disabled services = {\n}\n', stderr: '' };
        if (args[0] === 'print') return { status: 113, stdout: '', stderr: 'not loaded' };
        return { status: 0, stdout: '', stderr: '' };
      },
      plutil: (args: string[]) => {
        const run = spawnSync('/usr/bin/plutil', args, { encoding: 'utf8' });
        return { status: run.status, stdout: run.stdout ?? '', stderr: run.stderr ?? '' };
      },
      checker: () => ({ exitCode: 0, lines: ['PASS: stub: checker stubbed'] }),
    };
    return { checkoutRoot, skilledTree, env, seams };
  }

  it('writes approvedByActor on install, enable and manual-run approvals', async () => {
    const installed = installWorld();
    const install = installSchedule({
      checkoutRoot: installed.checkoutRoot,
      skilledTree: installed.skilledTree,
      botId: 'digest',
      env: installed.env,
      seams: installed.seams,
    });
    if (!install.ok) throw new Error(`${install.reason}: ${install.detail ?? ''}`);
    const contextStateRoot = userStateRoot(defaultRepoConfig(), installed.env);
    expect(readApproval(contextStateRoot, IDENTITY, 'digest')).toMatchObject({
      approvedBy: 'install',
      approvedByActor: osActor(),
    });

    const enabled = enableSchedule({
      checkoutRoot: installed.checkoutRoot,
      skilledTree: installed.skilledTree,
      botId: 'digest',
      env: installed.env,
      seams: installed.seams,
    });
    expect(enabled.ok).toBe(true);
    expect(readApproval(contextStateRoot, IDENTITY, 'digest')).toMatchObject({
      approvedBy: 'enable',
      approvedByActor: osActor(),
    });

    const world = botWorld();
    const outcome = await runBot(world.input('manual-ok', { actor: 'alice' }));
    expect(outcome.kind).toBe('completed');
    expect(readApproval(world.stateRoot, IDENTITY, 'manual-ok')).toMatchObject({
      approvedBy: 'manual-run',
      approvedByActor: 'alice',
    });
  }, 60_000);

  it('still reads an approval file written before approvedByActor existed', async () => {
    const world = botWorld();
    const outcome = await runBot(world.input('manual-ok', { actor: 'alice' }));
    expect(outcome.kind).toBe('completed');
    const path = approvalFile(world.stateRoot, IDENTITY, 'manual-ok');
    const legacy = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
    delete legacy.approvedByActor;
    writeFileSync(path, `${JSON.stringify(legacy)}\n`);

    expect(readApproval(world.stateRoot, IDENTITY, 'manual-ok')).toMatchObject({ approvedBy: 'manual-run' });
    const bot = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
    expect(
      checkApproval({
        stateRoot: world.stateRoot,
        identity: IDENTITY,
        checkoutRoot: world.checkoutRoot,
        botId: 'manual-ok',
        definitionDigest: digestOf(readFileSync(bot)),
      }),
    ).toBeNull();
  }, 60_000);

  it('records an explicit actor on a direct definition approval', () => {
    const world = botWorld();
    const bot = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
    const approved = approveDefinition({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      checkoutRoot: world.checkoutRoot,
      botId: 'manual-ok',
      definitionDigest: digestOf(readFileSync(bot)),
      by: 'install',
      actor: 'carol',
    });
    expect(approved.approvedByActor).toBe('carol');
    expect(readApproval(world.stateRoot, IDENTITY, 'manual-ok')).toMatchObject({ approvedBy: 'install', approvedByActor: 'carol' });
  });
});

describe('per-owner executor credentials', () => {
  it('reads only the bot owner namespace on a multi-owner host and refuses when the owner has none', async () => {
    const world = botWorld();
    writeRoster(world, {
      schemaVersion: 2,
      owner: 'ada',
      members: ['alice', 'bob'],
      bots: {
        'claude-ok': { owner: 'alice', approvers: {} },
        'manual-ok': { owner: 'bob', approvers: {} },
      },
    });
    const shared = 'shared-host-credential-value-001';
    const aliceToken = 'alice-owner-credential-value-002';
    const bobToken = 'bob-owner-credential-value-003';
    expect(setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'claude-code-oauth-token', value: shared, store: 'file', setBy: 'ada' }).ok).toBe(true);
    expect(setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'claude-code-oauth-token', value: aliceToken, store: 'file', setBy: 'alice', owner: 'alice' }).ok).toBe(true);
    expect(setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'claude-code-oauth-token', value: bobToken, store: 'file', setBy: 'bob', owner: 'bob' }).ok).toBe(true);
    expect(ownerSecretsFolder(world.stateRoot, IDENTITY, 'alice')).toBe(join(identityStatePaths(world.stateRoot, IDENTITY).secrets, 'owners', 'alice'));
    expect(resolveSecret(world.stateRoot, IDENTITY, 'claude-code-oauth-token', { owner: 'alice' })).toEqual({ ok: true, value: aliceToken });

    const outcome = await runBot(world.input('claude-ok'));
    expect(outcome.kind).toBe('completed');
    if (outcome.kind !== 'completed') throw new Error('completed-expected');
    expect(stubReceipt(world, outcome.runId)?.env.CLAUDE_CODE_OAUTH_TOKEN).toBe(aliceToken);
    expect(stubReceipt(world, outcome.runId)?.env.CLAUDE_CODE_OAUTH_TOKEN).not.toBe(shared);
    expect(stubReceipt(world, outcome.runId)?.env.CLAUDE_CODE_OAUTH_TOKEN).not.toBe(bobToken);

    expect(forgetSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'claude-code-oauth-token', owner: 'alice' }).ok).toBe(true);
    const before = stubRunCount(world);
    const refused = await runBot(world.input('claude-ok'));
    expect(refused).toMatchObject({ kind: 'refused', cause: 'owner-credential-missing' });
    expect(stubRunCount(world)).toBe(before);
  }, 60_000);

  it('keeps the shared vault for a schema 1 roster and for a single-owner schema 2 roster', async () => {
    const world = botWorld();
    const shared = 'single-owner-credential-value-004';
    expect(setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'claude-code-oauth-token', value: shared, store: 'file', setBy: 'ada' }).ok).toBe(true);
    expect(rosterAdd(world.stateRoot, IDENTITY, 'ada', 'owner').ok).toBe(true);
    const outcome = await runBot(world.input('claude-ok'));
    expect(outcome.kind).toBe('completed');
    if (outcome.kind !== 'completed') throw new Error('completed-expected');
    expect(stubReceipt(world, outcome.runId)?.env.CLAUDE_CODE_OAUTH_TOKEN).toBe(shared);
  }, 60_000);

  it('refuses a torn roster before dispatch even when the shared vault holds a token', async () => {
    const world = botWorld();
    const shared = 'shared-host-credential-value-006';
    expect(setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'claude-code-oauth-token', value: shared, store: 'file', setBy: 'ada' }).ok).toBe(true);
    const path = operatorsFile(world.stateRoot, IDENTITY);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, '{"schemaVersion": 2, "owner": "ada", "bots": {');
    const before = stubRunCount(world);
    const refused = await runBot(world.input('claude-ok'));
    expect(refused).toMatchObject({ kind: 'refused', cause: 'roster-unreadable' });
    expect(stubRunCount(world)).toBe(before);
  }, 60_000);

  it('scans owner namespace secrets in answers and fails closed when an owner index is unreadable', () => {
    const world = sharedWorld();
    const aliceToken = 'alice-owner-secret-value-007';
    expect(
      setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'claude-code-oauth-token', value: aliceToken, store: 'file', setBy: 'alice', owner: 'alice' }).ok,
    ).toBe(true);
    const item = writeItem(world, 'manual-ok', { question: SEND_QUESTION });
    const refused = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId: item.id,
      text: `The token is ${aliceToken}`,
      env: world.env,
      surface: 'terminal',
      actor: 'alice',
    });
    expect(refused).toMatchObject({ ok: false, reason: 'answer-secret' });

    writeFileSync(join(ownerSecretsFolder(world.stateRoot, IDENTITY, 'alice'), 'index.json'), '{ not json');
    const unreadable = answerItem({
      checkoutRoot: world.checkoutRoot,
      itemId: item.id,
      text: 'approve',
      env: world.env,
      surface: 'terminal',
      actor: 'alice',
    });
    expect(unreadable).toMatchObject({ ok: false, reason: 'secret-store-unreadable' });
  });

  it('strips a host-exported provider key from a multi-owner child env', async () => {
    const world = botWorld();
    writeRoster(world, {
      schemaVersion: 2,
      owner: 'ada',
      members: ['alice', 'bob'],
      bots: {
        'claude-ok': { owner: 'alice', approvers: {} },
        'manual-ok': { owner: 'bob', approvers: {} },
      },
    });
    const aliceToken = 'alice-owner-credential-value-008';
    expect(
      setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'claude-code-oauth-token', value: aliceToken, store: 'file', setBy: 'alice', owner: 'alice' }).ok,
    ).toBe(true);
    world.env.ANTHROPIC_API_KEY = 'host-exported-anthropic-key-009';
    const outcome = await runBot(world.input('claude-ok'));
    expect(outcome.kind).toBe('completed');
    if (outcome.kind !== 'completed') throw new Error('completed-expected');
    const env = stubReceipt(world, outcome.runId)?.env;
    expect(env?.CLAUDE_CODE_OAUTH_TOKEN).toBe(aliceToken);
    expect(env?.ANTHROPIC_API_KEY).toBeUndefined();
  }, 60_000);

  it('refuses an unmapped executor kind on a multi-owner host naming the kind', async () => {
    const world = botWorld();
    writeBot(
      world,
      'opencode-ok',
      ['---', 'id: opencode-ok', 'trigger: {kind: manual}', 'runtime: {kind: cli-opencode, model: opencode-go/deepseek-v4.1-flash}', 'isolation: shared', 'sandbox: read-only', '---', 'Review the notes.', ''].join('\n'),
    );
    writeRoster(world, {
      schemaVersion: 2,
      owner: 'ada',
      members: ['alice', 'bob'],
      bots: {
        'claude-ok': { owner: 'alice', approvers: {} },
        'manual-ok': { owner: 'bob', approvers: {} },
        'opencode-ok': { owner: 'alice', approvers: {} },
      },
    });
    const before = stubRunCount(world);
    const refused = await runBot(world.input('opencode-ok'));
    expect(refused).toMatchObject({ kind: 'refused', cause: 'owner-credential-missing' });
    if (refused.kind !== 'refused') throw new Error('refusal-expected');
    expect(refused.detail).toContain('cli-opencode');
    expect(stubRunCount(world)).toBe(before);
  }, 60_000);
});
