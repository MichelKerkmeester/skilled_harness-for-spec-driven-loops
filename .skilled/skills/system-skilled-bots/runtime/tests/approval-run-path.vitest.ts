// ───────────────────────────────────────────────────────────────────
// MODULE: Approval Run-Path Tests
// ───────────────────────────────────────────────────────────────────
//
// A parked ungated question binds its item to the arguments its [ARGS]
// line declared, and the resume spends the one-time nonce before any child
// starts. A gated question parks and resumes without a binding.

import { chmodSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

import { afterEach, describe, expect, it } from 'vitest';

import { acquireLoopLock, releaseLoopLock } from '../../../system-deep-loop/runtime/lib/deep-loop/loop-lock.js';
import { approvalKeyOf, readApproval } from '../lib/approval.js';
import { canonicalArguments } from '../lib/approval-ladder.js';
import { answerItem } from '../lib/answer.js';
import { readNeedsYouItem } from '../lib/needs-you.js';
import { requestStop } from '../lib/run-control.js';
import { readRunRecord, writeRunRecord } from '../lib/run-record.js';
import { leaseFile, leaseKey, runBot } from '../lib/runner.js';
import { identityStatePaths, needsYouFile, recordFile } from '../lib/state-root.js';
import { approveBots, botWorld, giveBypass, IDENTITY, runCli, writeBot } from './runner-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { CommandBuilder } from '../lib/dispatch.js';
import type { NeedsYouItem } from '../lib/needs-you.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

const SEND_QUESTION = 'Email the weekly notes to the team?';
const SEND_ARGS = '{"to":"a@example.com"}';

/** A fake executor that prints a fixed final answer, so the runner parses it as the child's decision. */
function speak(text: string, seen: string[] = []): CommandBuilder {
  return ({ prompt }) => {
    seen.push(prompt);
    return { command: process.execPath, args: ['-e', `process.stdout.write(${JSON.stringify(text)}); process.exit(0)`] };
  };
}

async function park(world: BotWorld, text: string): Promise<NeedsYouItem> {
  const outcome = await runBot(world.input('manual-ok', { buildCommand: speak(text) }));
  if (outcome.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${outcome.kind}`);
  const item = readNeedsYouItem(world.stateRoot, IDENTITY, outcome.itemId);
  if (!item.ok) throw new Error(`${item.reason}${item.detail !== undefined ? `: ${item.detail}` : ''}`);
  return item.value;
}

function approve(world: BotWorld, itemId: string): void {
  const answered = answerItem({
    checkoutRoot: world.checkoutRoot,
    itemId,
    text: 'approve',
    env: world.env,
    surface: 'terminal',
    actor: 'ada',
    resume: false,
  });
  if (!answered.ok) throw new Error(`${answered.reason}${answered.detail !== undefined ? `: ${answered.detail}` : ''}`);
}

/** Point a parked record's approval key at the approval now in force, so a fixture that re-approves reaches the path under test. */
function syncParkedApproval(world: BotWorld, runId: string): void {
  const approval = readApproval(world.stateRoot, IDENTITY, 'manual-ok');
  const read = readRunRecord(world.stateRoot, IDENTITY, runId);
  if (!read.ok) throw new Error(read.reason);
  const written = writeRunRecord(world.stateRoot, {
    ...read.value.record,
    identity: { ...read.value.record.identity, approvalKey: approval === null ? null : approvalKeyOf(approval) },
  });
  if (!written.ok) throw new Error(written.reason);
}

describe('approval binding on the runner park path', () => {
  it('binds a parked send question to the arguments its ARGS line declared and shows them', async () => {
    const world = botWorld();
    const item = await park(world, `[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] ${SEND_ARGS}\n`);

    expect(item.grants?.kind).toBe('send');
    expect(item.approvalKind).toBe('send');
    expect(item.approvedArgs).toBe(canonicalArguments({ to: 'a@example.com' }));
    expect(typeof item.nonce).toBe('string');
    expect(item.nonceSpentAt ?? null).toBeNull();
    expect(item.question).toContain(SEND_QUESTION);
    expect(item.question).toContain(`Arguments: ${SEND_ARGS}`);
  });

  it('binds an empty object when the decision carries no ARGS line', async () => {
    const world = botWorld();
    const item = await park(world, `[NEEDS-DECISION] ${SEND_QUESTION}\n`);

    expect(item.approvedArgs).toBe('{}');
    expect(typeof item.nonce).toBe('string');
    expect(item.question).toContain('Arguments: {}');
  });

  it('fails a run with args-invalid and writes no item when the ARGS line is malformed', async () => {
    const world = botWorld();
    const outcome = await runBot(world.input('manual-ok', { buildCommand: speak(`[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] {"to":\n`) }));

    expect(outcome).toMatchObject({ kind: 'failed', reason: 'args-invalid', class: 'author' });
    const folder = identityStatePaths(world.stateRoot, IDENTITY).needsYou;
    expect(existsSync(folder) ? readdirSync(folder) : []).toEqual([]);
  }, 30_000);
});

describe('characters a strict JSON reader refuses', () => {
  const LONE = /\\ud[89a-f][0-9a-f]{2}/i;

  it('prints an inbox and a timeline without half an emoji, also for an item stored with one', async () => {
    const world = botWorld();
    const question = `Email the notes ${'a'.repeat(103)}\u{1f4e6} to the team?`;
    const item = await park(world, `[NEEDS-DECISION] ${question}\n`);
    expect(item.grants?.action).toBe(`${question.slice(0, 119)}\ufffd`);

    // An item written before the cut was repaired still holds the half.
    const file = needsYouFile(world.stateRoot, IDENTITY, item.id);
    const stored = JSON.parse(readFileSync(file, 'utf8')) as NeedsYouItem;
    writeFileSync(file, JSON.stringify({ ...stored, grants: { ...stored.grants, action: question.slice(0, 120) } }));
    expect(readFileSync(file, 'utf8')).toMatch(LONE);
    for (const args of [['inbox', '--json'], ['show', 'manual-ok', '--json']]) {
      const printed = runCli(world, args);
      expect(printed.status, printed.stderr).toBe(0);
      expect(printed.stdout).toContain(item.id);
      expect(printed.stdout, args[0]).not.toMatch(LONE);
    }
  }, 60_000);

  it('fails a run whose ARGS line holds half a surrogate pair and writes no item', async () => {
    const world = botWorld();
    const outcome = await runBot(world.input('manual-ok', { buildCommand: speak('[NEEDS-DECISION] Delete the logs?\n[ARGS] {"command":"rm -r logs","note":"\\ud800"}\n') }));

    expect(outcome).toMatchObject({ kind: 'failed', reason: 'args-invalid', class: 'author' });
    const folder = identityStatePaths(world.stateRoot, IDENTITY).needsYou;
    expect(existsSync(folder) ? readdirSync(folder) : []).toEqual([]);
  }, 30_000);
});

describe('approval binding on the runner resume path', () => {
  it('spends the nonce before the child starts and carries the approved arguments in the resumed prompt', async () => {
    const world = botWorld();
    const item = await park(world, `[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] ${SEND_ARGS}\n`);
    approve(world, item.id);

    let seenPrompt: string | null = null;
    let spentWhenBuilt: string | null = null;
    const buildCommand: CommandBuilder = ({ prompt }) => {
      seenPrompt = prompt;
      const current = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
      spentWhenBuilt = current.ok ? current.value.nonceSpentAt ?? null : null;
      return { command: process.execPath, args: ['-e', "process.stdout.write('done\\n'); process.exit(0)"] };
    };
    const resumed = await runBot(world.input('manual-ok', { buildCommand, request: { kind: 'resume', requestId: 'rq-approval-once', itemId: item.id } }));

    expect(resumed.kind).toBe('completed');
    expect(typeof spentWhenBuilt).toBe('string');
    expect(seenPrompt).toContain(`Approved action (use exactly this, ask again for anything else): ${SEND_ARGS}`);
    const after = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!after.ok) throw new Error(after.reason);
    expect(after.value.nonceSpentAt).toBe(spentWhenBuilt);
  }, 30_000);

  it('refuses a second resume of the same item approval-reused with no child started', async () => {
    const world = botWorld();
    const item = await park(world, `[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] ${SEND_ARGS}\n`);
    approve(world, item.id);

    const firstPrompts: string[] = [];
    const first = await runBot(world.input('manual-ok', { buildCommand: speak('done\n', firstPrompts), request: { kind: 'resume', requestId: 'rq-approval-first', itemId: item.id } }));
    expect(first.kind).toBe('completed');
    expect(firstPrompts).toHaveLength(1);

    const secondPrompts: string[] = [];
    const second = await runBot(world.input('manual-ok', { buildCommand: speak('done\n', secondPrompts), request: { kind: 'resume', requestId: 'rq-approval-second', itemId: item.id } }));

    expect(second).toMatchObject({ kind: 'refused', cause: 'approval-reused', itemId: item.id });
    expect(secondPrompts).toEqual([]);
  }, 30_000);

  it('refuses a tampered stored approvedArgs approval-args-mismatch with no child started', async () => {
    const world = botWorld();
    const item = await park(world, `[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] ${SEND_ARGS}\n`);
    approve(world, item.id);

    const path = needsYouFile(world.stateRoot, IDENTITY, item.id);
    const stored = JSON.parse(readFileSync(path, 'utf8')) as NeedsYouItem;
    writeFileSync(path, JSON.stringify({ ...stored, approvedArgs: canonicalArguments({ to: 'other@example.com' }) }));

    const prompts: string[] = [];
    const outcome = await runBot(world.input('manual-ok', { buildCommand: speak('done\n', prompts), request: { kind: 'resume', requestId: 'rq-approval-tampered', itemId: item.id } }));

    expect(outcome).toMatchObject({ kind: 'refused', cause: 'approval-args-mismatch', itemId: item.id });
    expect(prompts).toEqual([]);
    expect((JSON.parse(readFileSync(path, 'utf8')) as NeedsYouItem).nonceSpentAt ?? null).toBeNull();
  }, 30_000);

  it('leaves the nonce unspent when a held lease refuses a bound resume, and the retry starts one child', async () => {
    const world = botWorld();
    const item = await park(world, `[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] ${SEND_ARGS}\n`);
    approve(world, item.id);
    const key = leaseKey(IDENTITY, 'manual-ok', item.specFolder);
    const lease = leaseFile(world.stateRoot, IDENTITY, key);
    const nowIso = new Date().toISOString();
    const held = acquireLoopLock(lease, {
      ownerPid: process.pid,
      startedAtIso: nowIso,
      ttlMs: 60_000,
      lastHeartbeatIso: nowIso,
      packetId: key,
      runtimeKind: 'main',
      ownerKind: 'process',
      phase: 'running',
    });
    if (!held.acquired) throw new Error('expected to hold the lease');
    try {
      const refusedPrompts: string[] = [];
      const refused = await runBot(world.input('manual-ok', {
        buildCommand: speak('done\n', refusedPrompts),
        request: { kind: 'resume', requestId: 'rq-approval-held', itemId: item.id },
      }));
      expect(refused).toMatchObject({ kind: 'refused', cause: 'lease-held' });
      expect(refusedPrompts).toEqual([]);
      const unspent = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
      if (!unspent.ok) throw new Error(unspent.reason);
      expect(unspent.value.nonceSpentAt ?? null).toBeNull();
    } finally {
      releaseLoopLock(lease, process.pid, held.lock.acquireNonce);
    }

    const retryPrompts: string[] = [];
    const retry = await runBot(world.input('manual-ok', {
      buildCommand: speak('done\n', retryPrompts),
      request: { kind: 'resume', requestId: 'rq-approval-held-retry', itemId: item.id },
    }));
    expect(retry.kind).toBe('completed');
    expect(retryPrompts).toHaveLength(1);
    const spent = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!spent.ok) throw new Error(spent.reason);
    expect(typeof spent.value.nonceSpentAt).toBe('string');
  }, 30_000);

  it('releases the nonce when the bound resume builder throws ExecutorUnavailableError and the retry starts one child', async () => {
    const world = botWorld();
    const item = await park(world, `[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] ${SEND_ARGS}\n`);
    approve(world, item.id);
    const unavailable: CommandBuilder = () => {
      const error = new Error('no executor is installed');
      error.name = 'ExecutorUnavailableError';
      throw error;
    };
    const refused = await runBot(world.input('manual-ok', {
      buildCommand: unavailable,
      request: { kind: 'resume', requestId: 'rq-approval-builder-throws', itemId: item.id },
    }));

    expect(refused).toMatchObject({ kind: 'failed', reason: 'executor-unavailable' });
    const unspent = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!unspent.ok) throw new Error(unspent.reason);
    expect(unspent.value.nonceSpentAt ?? null).toBeNull();

    const prompts: string[] = [];
    const retry = await runBot(world.input('manual-ok', {
      buildCommand: speak('done\n', prompts),
      request: { kind: 'resume', requestId: 'rq-approval-builder-throws', itemId: item.id },
    }));
    expect(retry.kind).toBe('completed');
    expect(prompts).toHaveLength(1);
    const spent = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!spent.ok) throw new Error(spent.reason);
    expect(typeof spent.value.nonceSpentAt).toBe('string');
  }, 30_000);

  it('releases the nonce when a bound resume is refused gateway-unavailable and the retry starts one child', async () => {
    const world = botWorld();
    const item = await park(world, `[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] ${SEND_ARGS}\n`);
    approve(world, item.id);
    writeBot(world, 'manual-ok', [
      '---',
      'id: manual-ok',
      'trigger: {kind: manual}',
      'runtime: {kind: cli-codex}',
      'isolation: shared',
      'spec_folder: specs/demo/001-tidy',
      'metered: true',
      'gateway: true',
      '---',
      'Tidy the notes folder. FIXTURE-PROMPT-TEXT-7f3a',
      '',
    ].join('\n'));
    approveBots(world);
    syncParkedApproval(world, item.runId);
    const firstPrompts: string[] = [];
    const refused = await runBot(world.input('manual-ok', {
      buildCommand: speak('done\n', firstPrompts),
      request: { kind: 'resume', requestId: 'rq-approval-gateway-down', itemId: item.id },
    }));

    expect(refused).toMatchObject({ kind: 'failed', reason: 'gateway-unavailable' });
    expect(firstPrompts).toEqual([]);
    const unspent = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!unspent.ok) throw new Error(unspent.reason);
    expect(unspent.value.nonceSpentAt ?? null).toBeNull();

    writeBot(world, 'manual-ok', [
      '---',
      'id: manual-ok',
      'trigger: {kind: manual}',
      'runtime: {kind: cli-codex}',
      'isolation: shared',
      'spec_folder: specs/demo/001-tidy',
      '---',
      'Tidy the notes folder. FIXTURE-PROMPT-TEXT-7f3a',
      '',
    ].join('\n'));
    approveBots(world);
    syncParkedApproval(world, item.runId);
    const retryPrompts: string[] = [];
    const retry = await runBot(world.input('manual-ok', {
      buildCommand: speak('done\n', retryPrompts),
      request: { kind: 'resume', requestId: 'rq-approval-gateway-down', itemId: item.id },
    }));
    expect(retry.kind).toBe('completed');
    expect(retryPrompts).toHaveLength(1);
    const spent = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!spent.ok) throw new Error(spent.reason);
    expect(typeof spent.value.nonceSpentAt).toBe('string');
  }, 30_000);

  it('releases the nonce when the bound resume command cannot spawn and the retry starts one child', async () => {
    const world = botWorld();
    const item = await park(world, `[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] ${SEND_ARGS}\n`);
    approve(world, item.id);
    const missing: CommandBuilder = () => ({ command: '/nonexistent-skilled-bots-executor/run', args: [] });
    const failed = await runBot(world.input('manual-ok', {
      buildCommand: missing,
      request: { kind: 'resume', requestId: 'rq-approval-spawn-error', itemId: item.id },
    }));

    expect(failed).toMatchObject({ kind: 'failed', reason: 'crash' });
    const unspent = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!unspent.ok) throw new Error(unspent.reason);
    expect(unspent.value.nonceSpentAt ?? null).toBeNull();

    const prompts: string[] = [];
    const retry = await runBot(world.input('manual-ok', {
      buildCommand: speak('done\n', prompts),
      request: { kind: 'resume', requestId: 'rq-approval-spawn-error', itemId: item.id },
    }));
    expect(retry.kind).toBe('completed');
    expect(prompts).toHaveLength(1);
    const spent = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!spent.ok) throw new Error(spent.reason);
    expect(typeof spent.value.nonceSpentAt).toBe('string');
  }, 30_000);

  it('keeps the parked worktree and records zero iterations when a bound resume cannot spawn and the retry starts one child', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    writeBot(world, 'manual-ok', [
      '---',
      'id: manual-ok',
      'trigger: {kind: manual}',
      'runtime: {kind: cli-codex}',
      'isolation: worktree',
      'spec_folder: specs/demo/001-tidy',
      '---',
      'Tidy the notes folder. FIXTURE-PROMPT-TEXT-7f3a',
      '',
    ].join('\n'));
    const item = await park(world, `[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] ${SEND_ARGS}\n`);
    const parked = readRunRecord(world.stateRoot, IDENTITY, item.runId);
    if (!parked.ok) throw new Error(parked.reason);
    const tree = parked.value.record.evidence.worktreePath as string;
    expect(typeof tree).toBe('string');
    expect(existsSync(tree)).toBe(true);
    approve(world, item.id);

    const missing: CommandBuilder = () => ({ command: '/nonexistent-skilled-bots-executor/run', args: [] });
    const failed = await runBot(world.input('manual-ok', {
      buildCommand: missing,
      request: { kind: 'resume', requestId: 'rq-approval-worktree-spawn', itemId: item.id },
    }));

    expect(failed).toMatchObject({ kind: 'failed', reason: 'crash' });
    const failedRecord = readRunRecord(world.stateRoot, IDENTITY, failed.runId as string);
    if (!failedRecord.ok) throw new Error(failedRecord.reason);
    expect(failedRecord.value.record.budget.measured.iterations).toBe(0);
    expect(failedRecord.value.record.evidence.worktree).toMatchObject({ disposition: 'kept', keptReason: 'awaiting-decision' });
    expect(existsSync(tree)).toBe(true);

    const prompts: string[] = [];
    const retry = await runBot(world.input('manual-ok', {
      buildCommand: speak('done\n', prompts),
      request: { kind: 'resume', requestId: 'rq-approval-worktree-spawn', itemId: item.id },
    }));
    expect(retry.kind).toBe('completed');
    expect(prompts).toHaveLength(1);
  }, 60_000);

  it('releases the nonce when the bound resume dispatch throws before spawn on a refused env key', async () => {
    const world = botWorld();
    const item = await park(world, `[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] ${SEND_ARGS}\n`);
    approve(world, item.id);
    const unadmitted: CommandBuilder = () => ({
      command: process.execPath,
      args: ['-e', "process.stdout.write('done\\n'); process.exit(0)"],
      env: { SKILLED_BOTS_UNLISTED_TEST_KEY: '1' },
    });
    const failed = await runBot(world.input('manual-ok', {
      buildCommand: unadmitted,
      request: { kind: 'resume', requestId: 'rq-approval-env-throws', itemId: item.id },
    }));

    expect(failed).toMatchObject({ kind: 'failed' });
    const unspent = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!unspent.ok) throw new Error(unspent.reason);
    expect(unspent.value.nonceSpentAt ?? null).toBeNull();
  }, 30_000);

  it('keeps the dispatch failure and records an unwritable release failure in the run detail', async () => {
    const world = botWorld();
    const item = await park(world, `[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] ${SEND_ARGS}\n`);
    approve(world, item.id);
    const folder = identityStatePaths(world.stateRoot, IDENTITY).needsYou;
    const builder: CommandBuilder = () => {
      chmodSync(folder, 0o500);
      const error = new Error('no executor is installed');
      error.name = 'ExecutorUnavailableError';
      throw error;
    };
    try {
      const failed = await runBot(world.input('manual-ok', {
        buildCommand: builder,
        request: { kind: 'resume', requestId: 'rq-approval-release-refused', itemId: item.id },
      }));

      expect(failed).toMatchObject({ kind: 'failed', reason: 'executor-unavailable' });
      const read = readRunRecord(world.stateRoot, IDENTITY, failed.runId as string);
      if (!read.ok) throw new Error(read.reason);
      expect(read.value.record.exit.detail).toContain('approval release failed');
    } finally {
      chmodSync(folder, 0o700);
    }
  }, 30_000);

  it('records only the release failure when a builder throws raw executor output and release fails', async () => {
    const world = botWorld();
    const item = await park(world, `[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] ${SEND_ARGS}\n`);
    approve(world, item.id);
    const folder = identityStatePaths(world.stateRoot, IDENTITY).needsYou;
    const builder: CommandBuilder = () => {
      chmodSync(folder, 0o500);
      const error = new Error('RAW-PROBE-OUTPUT');
      error.name = 'ExecutorUnavailableError';
      throw error;
    };
    try {
      const failed = await runBot(world.input('manual-ok', {
        buildCommand: builder,
        request: { kind: 'resume', requestId: 'rq-approval-release-detail', itemId: item.id },
      }));

      expect(failed).toMatchObject({ kind: 'failed', reason: 'executor-unavailable' });
      const read = readRunRecord(world.stateRoot, IDENTITY, failed.runId as string);
      if (!read.ok) throw new Error(read.reason);
      expect(read.value.record.exit.detail).toBe('approval release failed: approval-unreadable');
      const raw = readFileSync(recordFile(world.stateRoot, IDENTITY, failed.runId as string), 'utf8');
      expect(raw).not.toContain('RAW-PROBE-OUTPUT');
      const stream = read.value.record.evidence.observabilityStream;
      if (stream === null) throw new Error('expected the run to have an observability stream');
      const observed = readFileSync(stream, 'utf8');
      expect(observed).not.toContain('RAW-PROBE-OUTPUT');
      expect(observed).toContain('approval release failed');
    } finally {
      chmodSync(folder, 0o700);
    }
  }, 30_000);

  it('records the release failure on the read-only-unconfined refusal after the spend', async () => {
    const world = botWorld();
    const item = await park(world, `[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] ${SEND_ARGS}\n`);
    approve(world, item.id);
    const folder = identityStatePaths(world.stateRoot, IDENTITY).needsYou;
    const builder: CommandBuilder = () => {
      chmodSync(folder, 0o500);
      const error = new Error('READONLY-RAW');
      error.name = 'OpencodeReadOnlyUnconfinedError';
      throw error;
    };
    try {
      const refused = await runBot(world.input('manual-ok', {
        buildCommand: builder,
        request: { kind: 'resume', requestId: 'rq-approval-readonly-release-refused', itemId: item.id },
      }));

      if (refused.kind !== 'refused') throw new Error(`expected a refused run, got ${refused.kind}`);
      expect(refused.cause).toBe('read-only-unconfined');
      expect(refused.detail).toBe('READONLY-RAW; approval release failed: approval-unreadable');
      const read = readRunRecord(world.stateRoot, IDENTITY, refused.runId as string);
      if (!read.ok) throw new Error(read.reason);
      expect(read.value.record.exit.refusal?.detail).toBe('READONLY-RAW; approval release failed: approval-unreadable');
    } finally {
      chmodSync(folder, 0o700);
    }
  }, 30_000);

  it('re-reads a stop request written before the spend point and leaves the nonce unspent with no child', async () => {
    const world = botWorld();
    const item = await park(world, `[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] ${SEND_ARGS}\n`);
    approve(world, item.id);
    let stopWritten = false;
    const prompts: string[] = [];
    const outcome = await runBot(world.input('manual-ok', {
      buildCommand: speak('done\n', prompts),
      beforeApprovalSpend: () => {
        stopWritten = requestStop({ stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok', by: 'ada' }).ok;
      },
      request: { kind: 'resume', requestId: 'rq-approval-stop-before-spend', itemId: item.id },
    }));

    expect(stopWritten).toBe(true);
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'stopped-by-operator' });
    expect(prompts).toEqual([]);
    const unspent = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!unspent.ok) throw new Error(unspent.reason);
    expect(unspent.value.nonceSpentAt ?? null).toBeNull();
  }, 30_000);

  it('parks a gated question with no binding and resumes it as before', async () => {
    const world = botWorld();
    const item = await park(world, '[NEEDS-DECISION] Post the announcement to the blog?\n');

    expect(item.grants?.kind).toBe('post');
    expect(item.approvedArgs ?? null).toBeNull();
    expect(item.argsDigest ?? null).toBeNull();
    expect(item.approvalKind ?? null).toBeNull();
    expect(item.nonce ?? null).toBeNull();
    expect(item.question).toBe('Post the announcement to the blog?');

    approve(world, item.id);
    const prompts: string[] = [];
    const resumed = await runBot(world.input('manual-ok', { buildCommand: speak('done\n', prompts), request: { kind: 'resume', requestId: 'rq-approval-gated', itemId: item.id } }));

    expect(resumed.kind).toBe('completed');
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).not.toContain('Approved action');
    const after = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    if (!after.ok) throw new Error(after.reason);
    expect(after.value.nonceSpentAt ?? null).toBeNull();
  }, 30_000);
});

/** Answer an item and run its resume. The child then prints `says`. */
async function goOn(world: BotWorld, itemId: string, given: { text: string; scope: 'once' | 'deny' }, says: string, prompts: string[] = []) {
  const answered = answerItem({ checkoutRoot: world.checkoutRoot, itemId, text: given.text, scope: given.scope, env: world.env, surface: 'terminal', actor: 'ada', resume: false });
  if (!answered.ok) throw new Error(`${answered.reason} ${answered.detail ?? ''}`);
  return runBot(world.input('manual-ok', { buildCommand: speak(says, prompts), request: { kind: 'resume', requestId: `rq-${itemId}`, itemId } }));
}

describe('what the next run is told', () => {
  it.each([
    ['send', 'Email the weekly notes to the team?', '{"to":"a@example.com"}'],
    ['merge', 'Merge the fix branch?', '{"command":"git merge fix"}'],
    ['deploy', 'Deploy the site?', '{"command":"npm run deploy"}'],
    ['credentials', 'Use the api key for this call?', '{"name":"MAIL_KEY"}'],
  ])('starts a run on a no with a reason for %s, and approves nothing', async (kind, question, args) => {
    const world = botWorld();
    const item = await park(world, `[NEEDS-DECISION] ${question}\n[ARGS] ${args}\n`);
    expect(item).toMatchObject({ asks: 'approval', approvalKind: kind, masked: false });
    const prompts: string[] = [];
    expect((await goOn(world, item.id, { text: 'Move it to archive/ first', scope: 'deny' }, 'done\n', prompts)).kind).toBe('completed');
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain('Answer: Move it to archive/ first');
    expect(prompts[0]).toContain(`Declined action: ${args}`);
    expect(prompts[0]).not.toMatch(/approved/i);
    const after = readNeedsYouItem(world.stateRoot, IDENTITY, item.id);
    expect(after.ok && (after.value.nonceSpentAt ?? null)).toBeNull();
  }, 60_000);

  it('keeps an approved action out of the third run of a chain', async () => {
    const world = botWorld();
    const first = await park(world, `[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] ${SEND_ARGS}\n`);
    const second: string[] = [];
    const parked = await goOn(world, first.id, { text: 'yes', scope: 'once' }, '[NEEDS-DECISION] Which day comes next?\n', second);
    if (parked.kind !== 'awaiting-decision') throw new Error(parked.kind);
    expect(second[0]).toContain(`Approved action (use exactly this, ask again for anything else): ${SEND_ARGS}`);
    const next = readNeedsYouItem(world.stateRoot, IDENTITY, parked.itemId);
    if (!next.ok) throw new Error(next.reason);
    expect(next.value).toMatchObject({ asks: 'answer', grants: null, basePrompt: first.basePrompt, earlier: [{ question: SEND_QUESTION, answer: 'yes' }] });
    const third: string[] = [];
    expect((await goOn(world, parked.itemId, { text: 'Friday', scope: 'once' }, 'done\n', third)).kind).toBe('completed');
    expect(third[0]).toContain(`Earlier question: ${SEND_QUESTION} Answer: yes. This is over and approves nothing now.`);
    expect(third[0]).toContain('This is an answer and not an approval.');
    expect(third[0]).not.toContain('Approved action');
    expect(third[0]).not.toContain(SEND_ARGS);
  }, 60_000);

  it.each([
    ['the next prompt', 15_000, 'x', /characters$/],
    ['the limit in bytes', 9_000, '\u00e9', /bytes$/],
  ])('fails a run whose action does not fit %s and asks nothing', async (_name, length, letter, detail) => {
    const world = botWorld();
    // The first case leaves room for the action in the limit of bytes and none beside a long bot text.
    if (letter === 'x') {
      const path = `${world.checkoutRoot}/bots/manual-ok/BOT.md`;
      writeFileSync(path, `${readFileSync(path, 'utf8')}${'Keep the notes short. '.repeat(700)}\n`);
    }
    const outcome = await runBot(world.input('manual-ok', { buildCommand: speak(`[NEEDS-DECISION] ${SEND_QUESTION}\n[ARGS] ${JSON.stringify({ body: letter.repeat(length) })}\n`) }));
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'action-too-long', class: 'author' });
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
    expect(read.ok && read.value.record.exit.detail).toMatch(detail);
    expect(readNeedsYouItem(world.stateRoot, IDENTITY, outcome.runId as string)).toMatchObject({ ok: false, reason: 'item-missing' });
  }, 60_000);

  it('raises no memory proposal for a fact with a character nobody can see', async () => {
    const world = botWorld();
    const outcome = await runBot(world.input('manual-ok', { buildCommand: speak('done\n[REMEMBER] general Releases go out on\u{E0041} Tuesday\n') }));
    expect(outcome.kind).toBe('completed');
    expect(readNeedsYouItem(world.stateRoot, IDENTITY, outcome.runId as string)).toMatchObject({ ok: false, reason: 'item-missing' });
  }, 60_000);

  it('lets the pass answer a question a yes settles and none that wants a name', async () => {
    const world = botWorld();
    giveBypass(world, { botId: 'manual-ok' });
    expect((await park(world, '[NEEDS-DECISION] Which folder should I read?\n')).answer).toBeNull();
    const other = botWorld();
    giveBypass(other, { botId: 'manual-ok' });
    expect((await park(other, '[NEEDS-DECISION] Should I also update the changelog?\n')).answer).toMatchObject({ text: 'yes', grantId: 'manual-ok.bypass' });
  }, 60_000);
});
