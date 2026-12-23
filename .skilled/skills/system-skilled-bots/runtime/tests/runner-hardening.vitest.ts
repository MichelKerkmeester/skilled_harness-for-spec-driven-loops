// ───────────────────────────────────────────────────────────────────
// MODULE: Runner Hardening Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove the runner's hardening: a run that throws still closes
// with one record and releases its lease. A parked item stays traceable, and
// a bot is held without dispatch when its needs-you state cannot be read or
// listed.

import { chmodSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseDefinition } from '../lib/definition.js';
import { readNeedsYouItem } from '../lib/needs-you.js';
import { routeOutcome } from '../lib/request-drain.js';
import { exitCodeFor, EXIT_CODES, leaseFile, leaseKey, runBot } from '../lib/runner.js';
import { PROVIDER_UNAVAILABLE, readRunRecord, STUCK_REPEATING_ERROR } from '../lib/run-record.js';
import { setSecret } from '../lib/secrets.js';
import { ensureIdentityState, identityStatePaths } from '../lib/state-root.js';
import { summarizeRecord } from '../lib/status-index.js';
import { createStuckJudge, lineOutcome } from '../lib/stuck-judge.js';
import { cleanupTemp } from './support.js';
import { botWorld, IDENTITY, runCli, stubRunCount, writeBot } from './runner-support.js';

import type { CommandBuilder } from '../lib/dispatch.js';

import type { BotWorld } from './runner-support.js';

// The item writer can be made to refuse or to throw, so a test reaches the
// two failure paths a real run only meets on a damaged state root.
const control = vi.hoisted(() => ({ mode: 'real' as 'real' | 'refuse' | 'throw', sendFails: false }));

vi.mock('../lib/result-ledger.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/result-ledger.js')>();
  return {
    ...actual,
    sendResultEvent: (...args: Parameters<typeof actual.sendResultEvent>) =>
      control.sendFails
        ? Promise.resolve({ ok: false as const, reason: 'append: APPEND_FAILED', attempts: 3 })
        : actual.sendResultEvent(...args),
  };
});

vi.mock('../lib/needs-you.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/needs-you.js')>();
  return {
    ...actual,
    writeNeedsYouItem: (...args: Parameters<typeof actual.writeNeedsYouItem>) => {
      if (control.mode === 'refuse') return { ok: false as const, reason: 'item-field-invalid', detail: 'question' };
      if (control.mode === 'throw') throw new Error('item writer broke');
      return actual.writeNeedsYouItem(...args);
    },
  };
});

afterEach(() => {
  control.mode = 'real';
  control.sendFails = false;
  cleanupTemp();
});

function records(world: BotWorld): string[] {
  return readdirSync(identityStatePaths(world.stateRoot, IDENTITY).records);
}

function leaseFiles(world: BotWorld): string[] {
  const dir = identityStatePaths(world.stateRoot, IDENTITY).leases;
  return existsSync(dir) ? readdirSync(dir) : [];
}

describe('runner hardening', () => {
  it('closes a run that throws right after taking its lease with one record, and releases the lease', async () => {
    const world = botWorld();
    // The first run creates the state folders; a directory where the lease side file goes
    // then makes the write after the lease throw.
    expect((await runBot(world.input('manual-ok'))).kind).toBe('completed');
    const lease = leaseFile(world.stateRoot, IDENTITY, leaseKey(IDENTITY, 'manual-ok', 'specs/demo/001-tidy'));
    mkdirSync(`${lease}.run.json`);
    const outcome = await runBot(world.input('manual-ok'));
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'runner-error', class: 'environment' });
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.exit).toMatchObject({ reason: 'runner-error', class: 'environment' });
    expect(leaseFiles(world).filter((name) => name.endsWith('.lock'))).toEqual([]);
    expect(stubRunCount(world)).toBe(1);
  });

  it('keeps the parked item traceable when the result event of a parked run cannot be recorded', async () => {
    const world = botWorld();
    control.sendFails = true;
    const outcome = await runBot(world.input('needs-decision'));
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'result-event-unrecorded', class: 'hub' });
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
    if (!read.ok) throw new Error(read.reason);
    // The item still holds the bot, so the failed exit names it.
    expect(read.value.record.exit).toMatchObject({ reason: 'result-event-unrecorded', needsYouItemId: outcome.runId });
    expect(readNeedsYouItem(world.stateRoot, IDENTITY, outcome.runId as string).ok).toBe(true);
  });

  it('holds a bot whose needs-you folder cannot be listed, without dispatch', async () => {
    const world = botWorld();
    expect((await runBot(world.input('manual-ok'))).kind).toBe('completed');
    const folder = identityStatePaths(world.stateRoot, IDENTITY).needsYou;
    chmodSync(folder, 0o000);
    try {
      const held = await runBot(world.input('manual-ok'));
      expect(held).toMatchObject({ kind: 'refused', cause: 'needs-you-unlistable' });
      expect(exitCodeFor(held)).toBe(EXIT_CODES.refused);
    } finally {
      chmodSync(folder, 0o700);
    }
    expect(stubRunCount(world)).toBe(1);
  });

  it('ends a parked run as a hub failure when its item is refused, never pointing at a missing item', async () => {
    const world = botWorld();
    control.mode = 'refuse';
    const outcome = await runBot(world.input('needs-decision'));
    expect(outcome).toMatchObject({ kind: 'failed', class: 'hub', reason: 'needs-you-item-refused:item-field-invalid' });
    expect(exitCodeFor(outcome)).toBe(EXIT_CODES.runFailure);
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.exit).toMatchObject({ class: 'hub', needsYouItemId: null });
    expect(readdirSync(identityStatePaths(world.stateRoot, IDENTITY).needsYou)).toEqual([]);
  });

  it('closes a run that throws with exactly one record and releases its lease', async () => {
    const world = botWorld();
    control.mode = 'throw';
    const outcome = await runBot(world.input('needs-decision'));
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'runner-error', class: 'hub' });
    expect(records(world)).toEqual([`${outcome.runId}.json`]);
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.exit).toMatchObject({ reason: 'runner-error', class: 'hub' });
    expect(leaseFiles(world)).toEqual([]);
    expect(stubRunCount(world)).toBe(1);
  });

  it('holds a bot on a needs-you item that does not read, without dispatch', async () => {
    const world = botWorld();
    const folder = identityStatePaths(world.stateRoot, IDENTITY).needsYou;
    // A first run creates the state folders; then a damaged item lands beside them.
    expect((await runBot(world.input('manual-ok'))).kind).toBe('completed');
    writeFileSync(join(folder, 'damaged-1.json'), '{ broken');
    const held = await runBot(world.input('manual-ok'));
    expect(held).toMatchObject({ kind: 'refused', cause: 'needs-you-unreadable', itemId: 'damaged-1' });
    expect(exitCodeFor(held)).toBe(EXIT_CODES.refused);
    expect(stubRunCount(world)).toBe(1);
    expect(leaseFiles(world)).toEqual([]);
  });

  it('fails a run whose result event cannot be recorded, with one record and no lease', async () => {
    const world = botWorld();
    control.sendFails = true;
    const outcome = await runBot(world.input('manual-ok'));
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'result-event-unrecorded', class: 'hub' });
    expect(records(world)).toEqual([`${outcome.runId}.json`]);
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.request.resultEventId).toBeNull();
    expect(leaseFiles(world)).toEqual([]);
    expect(stubRunCount(world)).toBe(1);
  });
});

describe('the stuck judge', () => {
  /** A child that writes `line(n)` every 40 ms for 60 lines, then answers. */
  function looping(line: string): CommandBuilder {
    return () => ({
      command: process.execPath,
      args: ['-e', `let n = 0; const t = setInterval(() => { process.stdout.write(${line} + '\\n'); if (++n >= 60) { clearInterval(t); process.stdout.write('done'); } }, 40)`],
    });
  }

  function stuckBot(world: BotWorld, extra = 'stuck_repeats: 3'): void {
    writeBot(world, 'looper', ['---', 'id: looper', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', extra, '---', 'Read the config.', ''].join('\n'));
  }

  it('ends a run repeating one tool error as stuck-repeating-error, a reason the drain quarantines', async () => {
    const world = botWorld();
    stuckBot(world);
    const outcome = await runBot(world.input('looper', { buildCommand: looping("'Error: ENOENT: no such file or directory, open config.yml'"), controlPollMs: 50 }));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'failed', reason: STUCK_REPEATING_ERROR, class: 'author' });
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.exit.reason).toBe(STUCK_REPEATING_ERROR);
    expect(routeOutcome(outcome)).toEqual({ kind: 'quarantine', reason: STUCK_REPEATING_ERROR, detail: null });
    expect(leaseFiles(world)).toEqual([]);
  }, 60_000);

  it('leaves a run alone whose varying error changes text between repeats', async () => {
    const world = botWorld();
    stuckBot(world);
    const outcome = await runBot(world.input('looper', { buildCommand: looping("'Error: attempt ' + n + ' timed out'"), controlPollMs: 50 }));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'completed' });
  }, 60_000);

  it('stays off for a bot that does not set stuck_repeats', async () => {
    const world = botWorld();
    stuckBot(world, 'memory: true');
    const outcome = await runBot(world.input('looper', { buildCommand: looping("'Error: ENOENT: no such file or directory, open config.yml'"), controlPollMs: 50 }));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'completed' });
  }, 60_000);

  it('does not count the same error separated by successful tool calls', () => {
    const judge = createStuckJudge(3);
    const failed = '{"type":"user","message":{"content":[{"type":"tool_result","is_error":true,"content":"exit 1"}]}}';
    const worked = '{"type":"user","message":{"content":[{"type":"tool_result","is_error":false,"content":"ok"}]}}';
    const asked = '{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Bash"}]}}';
    expect(judge.feed([failed, asked, worked, asked, failed, asked, worked, asked, failed, ''].join('\n'))).toBeNull();
    // Only the tool call between is no success, so three failures in a row still count.
    expect(createStuckJudge(3).feed([failed, asked, failed, asked, failed, ''].join('\n'))).not.toBeNull();
  });

  it('does not count two errors as repeats when they differ only past their first 300 characters', () => {
    const judge = createStuckJudge(3);
    const head = `Error: ${'x'.repeat(330)}`;
    expect(judge.feed([`${head} case-a`, `${head} case-b`, `${head} case-c`, ''].join('\n'))).toBeNull();
  });

  it('keeps a vault secret the child repeats inside its error out of the record, the status index and runs show', async () => {
    const world = botWorld();
    const value = 'skilled-test-value-5e9d';
    ensureIdentityState(world.stateRoot, IDENTITY);
    const set = setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'demo', value, store: 'file', setBy: 'ada' });
    if (!set.ok) throw new Error(set.reason);
    stuckBot(world, 'stuck_repeats: 3\nsecrets: demo');
    const outcome = await runBot(world.input('looper', { buildCommand: looping("'Error: auth rejected for key ' + process.env.SKILLED_BOT_SECRET_DEMO"), controlPollMs: 50 }));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'failed', reason: STUCK_REPEATING_ERROR });
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.exit.detail).toMatch(/3 times in a row/);
    expect(JSON.stringify(read.value.record)).not.toContain(value);
    expect(JSON.stringify(summarizeRecord(read.value.record, 10))).not.toContain(value);
    const shown = runCli(world, ['runs', 'show', outcome.runId as string]);
    expect(shown.status, shown.stderr).toBe(0);
    expect(shown.stdout).toContain(STUCK_REPEATING_ERROR);
    expect(`${shown.stdout}${shown.stderr}`).not.toContain(value);
  }, 60_000);

  it('keeps a provider outage the executor keeps reporting in its own error event as provider-unavailable, so the queue still waits and retries it', async () => {
    const world = botWorld();
    stuckBot(world);
    const outage: CommandBuilder = () => ({
      command: process.execPath,
      args: ['-e', "let n = 0; const t = setInterval(() => { process.stderr.write('Error: 429 Too Many Requests: rate limit reached\\n'); process.stdout.write(JSON.stringify({ type: 'error', message: '429 Too Many Requests: rate limit reached' }) + '\\n'); if (++n >= 60) { clearInterval(t); process.exit(1); } }, 40)"],
    });
    const outcome = await runBot(world.input('looper', { buildCommand: outage, controlPollMs: 50 }));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'failed', reason: PROVIDER_UNAVAILABLE });
  }, 60_000);

  it('ends a repeated tool error as stuck even when one 429 line went to stderr', async () => {
    const world = botWorld();
    stuckBot(world);
    const warned: CommandBuilder = () => ({
      command: process.execPath,
      args: ['-e', "process.stderr.write('warning: 429 from provider, retried once\\n'); let n = 0; const t = setInterval(() => { process.stdout.write('Error: ENOENT: no such file or directory, open config.yml\\n'); if (++n >= 60) { clearInterval(t); process.exit(1); } }, 40)"],
    });
    const outcome = await runBot(world.input('looper', { buildCommand: warned, controlPollMs: 50 }));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'failed', reason: STUCK_REPEATING_ERROR });
  }, 60_000);

  it('ends a repeated tool 401 Unauthorized as stuck, not as the provider\'s outage', async () => {
    const world = botWorld();
    stuckBot(world);
    const outcome = await runBot(world.input('looper', { buildCommand: looping("'Error: curl https://api.example.test returned 401 Unauthorized'"), controlPollMs: 50 }));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'failed', reason: STUCK_REPEATING_ERROR });
  }, 60_000);

  it('reads stuck errors from JSON tool results, holds a cut line for its end, and refuses a key it cannot judge', () => {
    expect(lineOutcome('{"type":"user","message":{"content":[{"type":"tool_result","is_error":true,"content":"exit 1: no such file"}]}}')).toEqual({ kind: 'error', text: 'exit 1: no such file', source: 'tool' });
    expect(lineOutcome('{"type":"error","message":"429 rate limit"}')).toEqual({ kind: 'error', text: '429 rate limit', source: 'executor' });
    expect(lineOutcome('{"type":"result","is_error":true,"result":"overloaded"}')).toEqual({ kind: 'error', text: 'overloaded', source: 'executor' });
    expect(lineOutcome('Error: 429 Too Many Requests')).toEqual({ kind: 'error', text: 'Error: 429 Too Many Requests', source: 'tool' });
    expect(lineOutcome('{"type":"user","message":{"content":[{"type":"tool_result","is_error":false,"content":"ok"}]}}')).toEqual({ kind: 'success' });
    expect(lineOutcome('{"type":"assistant","message":{"content":[{"type":"text","text":"Trying again."}]}}')).toBeNull();
    expect(lineOutcome('all tests passed')).toEqual({ kind: 'success' });
    const judge = createStuckJudge(3);
    expect(judge.feed('Error: denied\nError: den')).toBeNull();
    const stuck = judge.feed('ied\nError: denied\n');
    // The reason holds no error text and no digest of it, which a short secret in a known sentence could be guessed back from.
    expect(stuck).toEqual({ detail: 'the same tool error came 3 times in a row', executorError: false });
    const body = (kind: string, value: string) => ['---', 'id: x', 'trigger: {kind: manual}', `runtime: {kind: ${kind}}`, 'sandbox: read-only', `stuck_repeats: ${value}`, '---', 'Work.', ''].join('\n');
    expect(parseDefinition(body('cli-codex', '5'))).toMatchObject({ ok: true, value: { stuckRepeats: 5 } });
    expect(parseDefinition(body('cli-codex', '2'))).toMatchObject({ ok: false, reason: 'stuck_repeats-invalid' });
    expect(parseDefinition(body('cli-pi', '5'))).toMatchObject({ ok: false, reason: 'stuck_repeats-unsupported' });
  });
});

describe('live steps', () => {
  it('does not end a Codex run for three equal warnings, and does for three equal failed commands', () => {
    const three = (item: Record<string, unknown>) => [0, 1, 2]
      .map((n) => `${JSON.stringify({ type: 'item.completed', item: { id: `item_${n}`, ...item } })}\n`).join('');
    const warnings = three({ type: 'error', message: 'the model list could not be refreshed' });
    const failed = three({ type: 'command_execution', command: 'cat config.yml', aggregated_output: 'no such file', exit_code: 1, status: 'failed' });
    const declined = three({ type: 'command_execution', command: 'rm notes.txt', aggregated_output: '', exit_code: null, status: 'declined' });
    const stuck = { detail: 'the same tool error came 3 times in a row', executorError: false };
    expect(createStuckJudge(3, { skipWarnings: true }).feed(warnings)).toBeNull();
    expect(createStuckJudge(3, { skipWarnings: true }).feed(failed)).toEqual(stuck);
    expect(createStuckJudge(3, { skipWarnings: true }).feed(declined)).toEqual(stuck);
    // What a call was given is no outcome: neither a failing call that sends a finished state nor a working one that sends an error reads as it.
    const calls = (args: Record<string, unknown>, end: Record<string, unknown>) => ['item_1', 'item_2', 'item_3'].flatMap((id) => {
      const call = { id, type: 'mcp_tool_call', server: 'tasks', tool: 'update', arguments: args };
      return [
        { type: 'item.started', item: { ...call, result: null, error: null, status: 'in_progress' } },
        { type: 'item.completed', item: { ...call, ...end } },
      ];
    }).map((event) => `${JSON.stringify(event)}\n`).join('');
    const refusedCalls = calls({ status: 'completed' }, { result: null, error: { message: 'no such task' }, status: 'failed' });
    const workingCalls = calls({ type: 'error', message: 'as reported' }, { result: { content: [] }, error: null, status: 'completed' });
    expect(createStuckJudge(3, { skipWarnings: true }).feed(refusedCalls)).toEqual(stuck);
    expect(createStuckJudge(3, { skipWarnings: true }).feed(workingCalls)).toBeNull();
    // Any other run is judged as before, so the same warnings still count there.
    expect(createStuckJudge(3).feed(warnings)).toEqual(stuck);
  });
});
