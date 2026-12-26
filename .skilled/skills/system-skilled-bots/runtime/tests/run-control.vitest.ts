// ───────────────────────────────────────────────────────────────────
// MODULE: Run Control Tests
// ───────────────────────────────────────────────────────────────────
//
// A run in flight can now be ended and watched. `bots stop` asks the run to
// end through a file beside its lease, the run's own control timer reads it
// and ends the child's process group, and the record takes a reason of its
// own with the operator class. A bot that declares `stall_minutes` has its
// run ended and classed stalled once its child writes nothing for that long.
// The activity read gives a live run a progress field from its output log,
// with no text of the output itself, and the current step from its cleaned
// steps file, which a bot's own child is never given.

import { appendFileSync, existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { enqueueFromCheckout, readQuarantineReasons } from '../lib/request-queue.js';
import { failureStreak } from '../lib/routine-state.js';
import { liveRunFiles, readRunProgress, readRunStep, readStopRequest, requestStop, STALLED, stopFile, STOPPED_BY_OPERATOR } from '../lib/run-control.js';
import { identityStatePaths, recordFile } from '../lib/state-root.js';
import { runBot } from '../lib/runner.js';
import { OUTPUT_CAPPED, readRunRecord } from '../lib/run-record.js';
import { activityReport } from '../lib/status.js';
import { drain, queueOf } from './queue-support.js';
import { botWorld, IDENTITY, waitFor, writeBot } from './runner-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { CommandBuilder } from '../lib/dispatch.js';
import type { RunOutcome } from '../lib/runner.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

/** A child that prints one JSON event, then works silently for a minute while ignoring SIGTERM. */
const longRun: CommandBuilder = () => ({
  command: process.execPath,
  args: ['-e', "process.on('SIGTERM', () => {}); process.stdout.write(JSON.stringify({ type: 'assistant', text: 'secret-ish words' }) + '\\n'); setTimeout(() => {}, 60_000)"],
});

function workingRows(world: BotWorld) {
  const payload = activityReport({ stateRoot: world.stateRoot, now: new Date() });
  if (!payload.ok) throw new Error(payload.reason);
  return payload.value.groups.find((group) => group.id === 'working')?.rows ?? [];
}

describe('bots stop and the stall watchdog', () => {
  it('says there is no live run to stop for an idle bot', () => {
    const world = botWorld();
    // A runner world's environment carries the test marker, so a bots child it spawns is refused real Messages access.
    expect(world.env['SKILLED_BOTS_TEST']).toBe('1');
    expect(requestStop({ stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok', by: 'ada' })).toMatchObject({ ok: false, reason: 'no-live-run' });
  });

  it('shows no working row for a side file whose lease names another owner, as stop finds no run', async () => {
    const world = botWorld();
    const running = runBot(world.input('manual-ok', { buildCommand: longRun, controlPollMs: 50 }));
    await waitFor(() => workingRows(world).length === 1, 20_000);
    const live = liveRunFiles(world.stateRoot, IDENTITY, 'manual-ok')[0] as { leasePath: string; sidePath: string; runId: string };
    const side = JSON.parse(readFileSync(live.sidePath, 'utf8')) as { seed: Record<string, unknown> };
    const stale = join(dirname(live.leasePath), 'manual-ok-stale.lock');
    writeFileSync(stale, JSON.stringify({ owner_pid: process.pid + 1 }));
    writeFileSync(`${stale}.run.json`, JSON.stringify({ ownerPid: process.pid, acquireNonce: null, seed: { ...side.seed, runId: 'run-stale' } }));
    expect(workingRows(world)).toHaveLength(1);
    expect(liveRunFiles(world.stateRoot, IDENTITY, 'manual-ok').map((run) => run.runId)).toEqual([live.runId]);
    expect(requestStop({ stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok', by: 'ada' }).ok).toBe(true);
    await running;
  }, 60_000);

  it('ends a live run on request, names the operator and keeps it out of the streak', async () => {
    const world = botWorld();
    const started = Date.now();
    const running = runBot(world.input('manual-ok', { buildCommand: longRun, controlPollMs: 50 }));
    await waitFor(() => workingRows(world).length === 1, 20_000);
    const asked = requestStop({ stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok', by: 'ada' });
    if (!asked.ok) throw new Error(asked.reason);
    expect(asked.value.runIds).toHaveLength(1);
    const outcome = await running;
    expect(Date.now() - started).toBeLessThan(30_000);
    expect(outcome).toMatchObject({ kind: 'failed', reason: STOPPED_BY_OPERATOR, class: 'operator' });
    if (outcome.runId === null) throw new Error('no run id');
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.exit).toMatchObject({ reason: STOPPED_BY_OPERATOR, class: 'operator', detail: 'by ada' });
    expect(failureStreak(world.stateRoot, IDENTITY, 'manual-ok')).toBe(0);
  }, 60_000);

  it('stops only the named run when a bot has two live runs', () => {
    const world = botWorld();
    const leases = identityStatePaths(world.stateRoot, IDENTITY).leases;
    mkdirSync(leases, { recursive: true });
    // Two leases of one bot, each owned by this live process, stand in for two runs in flight.
    for (const runId of ['run-a', 'run-b']) {
      const lease = join(leases, `manual-ok-${runId}.lock`);
      writeFileSync(lease, '{}');
      writeFileSync(`${lease}.run.json`, JSON.stringify({ ownerPid: process.pid, seed: { botId: 'manual-ok', runId } }));
    }
    const asked = requestStop({ stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok', by: 'ada', runId: 'run-b' });
    expect(asked).toEqual({ ok: true, value: { runIds: ['run-b'] } });
    expect(readStopRequest(join(leases, 'manual-ok-run-b.lock'), 'run-b')).toMatchObject({ runId: 'run-b', by: 'ada' });
    expect(existsSync(stopFile(join(leases, 'manual-ok-run-a.lock')))).toBe(false);
    expect(requestStop({ stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok', by: 'ada', runId: 'run-c' })).toMatchObject({ ok: false, reason: 'no-live-run' });
  });

  it('reads a stop request only for the run it names', () => {
    const world = botWorld();
    expect(readStopRequest(`${world.stateRoot}/nowhere.lock`, 'run-a')).toBeNull();
  });

  it('gives a live run a progress field from its output log, without its text', async () => {
    const world = botWorld();
    const running = runBot(world.input('manual-ok', { buildCommand: longRun, controlPollMs: 50 }));
    await waitFor(() => (workingRows(world)[0]?.progress?.outputBytes ?? 0) > 0, 20_000);
    const row = workingRows(world)[0];
    expect(row?.progress).toMatchObject({ lastEvent: 'assistant' });
    expect(row?.detail).toMatch(/^last event assistant \d+s ago, \d+ bytes$/);
    expect(JSON.stringify(row)).not.toContain('secret-ish');
    requestStop({ stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok', by: 'ada' });
    await running;
  }, 60_000);

  it('ends a run whose child writes nothing for its stall bound and classes it stalled', async () => {
    const world = botWorld();
    writeBot(world, 'stall-bot', ['---', 'id: stall-bot', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', 'stall_minutes: 2', '---', 'Work quietly.', ''].join('\n'));
    // One budget minute lasts 200 ms here, so the bound is 400 ms of silence.
    const outcome = await runBot(world.input('stall-bot', { buildCommand: longRun, controlPollMs: 50, minuteMs: 200 }));
    expect(outcome).toMatchObject({ kind: 'failed', reason: STALLED, class: 'environment' });
    // A stall says the child went quiet, not that the bot is broken, so it stays out of the streak.
    expect(failureStreak(world.stateRoot, IDENTITY, 'stall-bot')).toBe(0);
  }, 60_000);

  it('does not take a clock that jumps, as after sleep, for silence of the child', async () => {
    const world = botWorld();
    writeBot(world, 'stall-bot', ['---', 'id: stall-bot', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', 'stall_minutes: 2', '---', 'Work quietly.', ''].join('\n'));
    const running = runBot(world.input('stall-bot', { buildCommand: longRun, controlPollMs: 50 }));
    await waitFor(() => workingRows(world)[0]?.progress?.lastEvent === 'assistant', 20_000);
    // The runner has to see the child's output first, or the bound would only count from after the jump.
    await new Promise((resolve) => setTimeout(resolve, 10 * 50));
    const realNow = Date.now.bind(Date);
    const realUptime = performance.now.bind(performance);
    const clocks = [
      vi.spyOn(Date, 'now').mockImplementation(() => realNow() + 10 * 60_000),
      vi.spyOn(performance, 'now').mockImplementation(() => realUptime() + 10 * 60_000),
    ];
    try {
      await new Promise((resolve) => setTimeout(resolve, 10 * 50));
    } finally {
      clocks.forEach((clock) => clock.mockRestore());
    }
    requestStop({ stateRoot: world.stateRoot, identity: IDENTITY, botId: 'stall-bot', by: 'ada' });
    expect(await running).toMatchObject({ kind: 'failed', reason: STOPPED_BY_OPERATOR });
  }, 60_000);

  it('quarantines the request of a run an operator stopped, rather than running it again', async () => {
    const world = botWorld();
    const sent = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'manual-ok', source: 'webhook', eventId: 'evt-stop' }, world.env);
    if (!sent.ok) throw new Error(sent.reason);
    const stopped = async (): Promise<RunOutcome> => ({ kind: 'failed', reason: STOPPED_BY_OPERATOR, class: 'operator', runId: 'run-stop', recordPath: null, recursionGuard: false });
    const report = await drain(world, { runBot: stopped });
    if (!report.ok) throw new Error(report.reason);
    expect(readQuarantineReasons(queueOf(world))).toMatchObject([{ requestId: sent.value.requestId, reason: STOPPED_BY_OPERATOR }]);
  });
});

/** A child that writes 2 MiB, one marker among it, and then works on silently. */
const twoMib: CommandBuilder = () => ({
  command: process.execPath,
  args: ['-e', "for (let i = 0; i < 32; i += 1) process.stdout.write('x'.repeat(65_536)); process.stdout.write('CEILING-MARKER-4a1\\n'); setTimeout(() => {}, 60_000)"],
});

/** The same 2 MiB, written and then left behind by a child that exits clean. */
const twoMibAndDone: CommandBuilder = () => ({
  command: process.execPath,
  args: ['-e', "for (let i = 0; i < 32; i += 1) process.stdout.write('x'.repeat(65_536)); process.stdout.write('CEILING-MARKER-4a1\\n')"],
});

/** A child that writes exactly this many bytes and then works on silently. */
const exactlyBytes = (bytes: number): CommandBuilder => () => ({
  command: process.execPath,
  args: ['-e', `process.on('SIGTERM', () => {}); process.stdout.write('x'.repeat(${bytes})); setTimeout(() => {}, 60_000)`],
});

/** A child that writes nothing at all while it works. */
const silentRun: CommandBuilder = () => ({
  command: process.execPath,
  args: ['-e', "process.on('SIGTERM', () => {}); setTimeout(() => {}, 60_000)"],
});

describe('output ceiling', () => {
  it('ends a run at its output ceiling, by name and with no answer', async () => {
    const world = botWorld();
    writeBot(world, 'capped-bot', ['---', 'id: capped-bot', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', 'max_output_mib: 1', '---', 'Summarise the notes.', ''].join('\n'));
    const started = Date.now();
    const outcome = await runBot(world.input('capped-bot', { buildCommand: twoMib, controlPollMs: 50 }));
    expect(Date.now() - started).toBeLessThan(30_000);
    expect(outcome).toMatchObject({ kind: 'failed', reason: OUTPUT_CAPPED, class: 'budget' });
    if (outcome.runId === null) throw new Error('no run id');
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.exit).toMatchObject({ reason: OUTPUT_CAPPED, class: 'budget' });
    // The detail names sizes only: never a byte of what the child wrote.
    expect(read.value.record.exit.detail).toMatch(/^[0-9]+ bytes written of a [0-9]+ byte ceiling$/);
    // Nothing was sent anywhere: no answer is decoded or delivered from a stream cut at the ceiling.
    expect(read.value.record.delivery.map((entry) => entry.channel)).toEqual(['local-only']);
    // The record keeps no output text, so the marker the child wrote never reaches it.
    expect(readFileSync(recordFile(world.stateRoot, IDENTITY, outcome.runId), 'utf8')).not.toContain('CEILING-MARKER-4a1');
  }, 60_000);

  it('leaves a run under its ceiling alone, with no ceiling and with one above it', async () => {
    const world = botWorld();
    writeBot(world, 'uncapped-bot', ['---', 'id: uncapped-bot', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', '---', 'Summarise the notes.', ''].join('\n'));
    writeBot(world, 'roomy-bot', ['---', 'id: roomy-bot', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', 'max_output_mib: 4', '---', 'Summarise the notes.', ''].join('\n'));
    for (const botId of ['uncapped-bot', 'roomy-bot']) {
      const outcome = await runBot(world.input(botId, { buildCommand: twoMibAndDone, controlPollMs: 50 }));
      expect(outcome, botId).toMatchObject({ kind: 'completed' });
      if (outcome.runId === null) throw new Error('no run id');
      const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId);
      if (!read.ok) throw new Error(read.reason);
      expect(read.value.record.exit.reason, botId).not.toBe(OUTPUT_CAPPED);
    }
  }, 60_000);

  it('never trips its ceiling on a log that holds nothing', async () => {
    const world = botWorld();
    writeBot(world, 'quiet-bot', ['---', 'id: quiet-bot', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', 'max_output_mib: 1', '---', 'Work quietly.', ''].join('\n'));
    const running = runBot(world.input('quiet-bot', { buildCommand: silentRun, controlPollMs: 50 }));
    await waitFor(() => workingRows(world).length === 1, 20_000);
    // An unwritten log is the size a poll reads before its child writes, so no ceiling can be reached yet.
    await new Promise((resolve) => setTimeout(resolve, 4 * 50));
    const asked = requestStop({ stateRoot: world.stateRoot, identity: IDENTITY, botId: 'quiet-bot', by: 'ada' });
    if (!asked.ok) throw new Error(asked.reason);
    const outcome = await running;
    expect(outcome).toMatchObject({ kind: 'failed', reason: STOPPED_BY_OPERATOR, class: 'operator' });
  }, 60_000);

  it('trips at exactly its ceiling and not one byte under', async () => {
    const world = botWorld();
    writeBot(world, 'exact-bot', ['---', 'id: exact-bot', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', 'max_output_mib: 1', '---', 'Summarise the notes.', ''].join('\n'));
    const exact = await runBot(world.input('exact-bot', { buildCommand: exactlyBytes(1024 * 1024), controlPollMs: 50 }));
    expect(exact).toMatchObject({ kind: 'failed', reason: OUTPUT_CAPPED, class: 'budget' });
    if (exact.runId === null) throw new Error('no run id');
    const read = readRunRecord(world.stateRoot, IDENTITY, exact.runId);
    if (!read.ok) throw new Error(read.reason);
    // The size reaches the ceiling exactly, so the two numbers the detail names are the same one.
    expect(read.value.record.exit.detail?.match(/\d+/g)).toEqual(['1048576', '1048576']);

    writeBot(world, 'under-bot', ['---', 'id: under-bot', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', 'max_output_mib: 1', '---', 'Summarise the notes.', ''].join('\n'));
    const running = runBot(world.input('under-bot', { buildCommand: exactlyBytes(1024 * 1024 - 1), controlPollMs: 50 }));
    await waitFor(() => workingRows(world)[0]?.progress?.outputBytes === 1024 * 1024 - 1, 20_000);
    await new Promise((resolve) => setTimeout(resolve, 4 * 50));
    // One byte short of the ceiling leaves the run alone, so only the operator's stop can end it.
    const asked = requestStop({ stateRoot: world.stateRoot, identity: IDENTITY, botId: 'under-bot', by: 'ada' });
    if (!asked.ok) throw new Error(asked.reason);
    const under = await running;
    expect(under).toMatchObject({ kind: 'failed', reason: STOPPED_BY_OPERATOR, class: 'operator' });
  }, 60_000);

  it('quarantines the request of a run the ceiling ended, rather than running it again', async () => {
    const world = botWorld();
    const sent = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'manual-ok', source: 'webhook', eventId: 'evt-cap' }, world.env);
    if (!sent.ok) throw new Error(sent.reason);
    const capped = async (): Promise<RunOutcome> => ({ kind: 'failed', reason: OUTPUT_CAPPED, class: 'budget', runId: 'run-cap', recordPath: null, recursionGuard: false });
    const report = await drain(world, { runBot: capped });
    if (!report.ok) throw new Error(report.reason);
    expect(readQuarantineReasons(queueOf(world))).toMatchObject([{ requestId: sent.value.requestId, reason: OUTPUT_CAPPED }]);
  });
});

const at = (second: number): string => `2026-12-22T10:00:${String(second).padStart(2, '0')}.000Z`;

/** A run folder whose steps file holds these records, as the recorder writes them. */
function stepsFolder(records: Array<Record<string, unknown>>, folder: string = tempDir('bots-steps-')): string {
  const lines = records.map((record, index) => JSON.stringify({ v: 1, seq: index + 1, at: at(index), ...record }));
  writeFileSync(join(folder, 'events.jsonl'), lines.map((line) => `${line}\n`).join(''));
  return folder;
}

const opening = [{ type: 'run', runId: 'run-a' }, { type: 'task', text: 'Build it.' }];
const build = { type: 'tool', id: 't1', kind: 'command', name: 'Bash', title: 'npm run build', state: 'running' };

describe('the current step of a live run', () => {
  it('rides the working row while the output log is empty, and never inside a bot run', () => {
    const world = botWorld();
    const runFolder = stepsFolder([...opening, build, { type: 'say', id: 's1', text: 'Building now.' }]);
    writeFileSync(join(runFolder, 'stdout.log'), '');
    const leases = identityStatePaths(world.stateRoot, IDENTITY).leases;
    mkdirSync(leases, { recursive: true });
    const lease = join(leases, 'manual-ok.lock');
    writeFileSync(lease, '{}');
    const seed = { identity: IDENTITY, botId: 'manual-ok', runId: 'run-a', dispatchedAt: at(0), evidence: { runFolder } };
    writeFileSync(`${lease}.run.json`, JSON.stringify({ ownerPid: process.pid, seed }));
    const progressUnder = (env: NodeJS.ProcessEnv) => {
      const payload = activityReport({ stateRoot: world.stateRoot, now: new Date(), env });
      if (!payload.ok) throw new Error(payload.reason);
      return payload.value.groups.find((group) => group.id === 'working')?.rows[0]?.progress;
    };
    expect(progressUnder({})).toEqual({ outputBytes: 0, lastOutputAt: null, lastEvent: null, step: { kind: 'command', title: 'npm run build', since: at(2), running: true } });
    const none = { outputBytes: 0, lastOutputAt: null, lastEvent: null };
    expect(progressUnder({ SKILLED_BOT_RUN_ID: 'x' })).toEqual(none);
    expect(progressUnder({ AI_SESSION_CHILD: '1' })).toEqual(none);
  });

  it('is read only when asked for, beside a log that has grown', () => {
    const runFolder = stepsFolder([...opening, build]);
    writeFileSync(join(runFolder, 'stdout.log'), 'plain words\n');
    expect(readRunProgress(runFolder)).not.toHaveProperty('step');
    expect(readRunProgress(runFolder, { step: true })).toMatchObject({ outputBytes: 12, step: { kind: 'command', title: 'npm run build' } });
  });

  it('is the newest running tool, else the newest tool, thought or speech', () => {
    const read = { type: 'tool', id: 't2', kind: 'read', name: 'Read', title: 'notes.md', state: 'running' };
    expect(readRunStep(stepsFolder([...opening, build, read]))).toEqual({ kind: 'read', title: 'notes.md', since: at(3), running: true });
    // A later record carries only what changed, so the call keeps its first title and time.
    expect(readRunStep(stepsFolder([...opening, build, read, { type: 'tool', id: 't2', state: 'ok' }]))).toEqual({ kind: 'command', title: 'npm run build', since: at(2), running: true });
    const done = { type: 'tool', id: 't1', state: 'ok' };
    // A step that has ended says so, so a list does not show it as the current one.
    expect(readRunStep(stepsFolder([...opening, build, done]))).toEqual({ kind: 'command', title: 'npm run build', since: at(2), running: false });
    expect(readRunStep(stepsFolder([...opening, build, done, { type: 'thinking', id: 'k1', form: 'withheld' }]))).toEqual({ kind: 'thinking', title: 'Thinking', since: at(4), running: false });
    const thought = { type: 'thinking', id: 'k1', form: 'summary', text: '\nThe install page still names the old flag.\nNext.' };
    expect(readRunStep(stepsFolder([...opening, build, done, thought]))).toEqual({ kind: 'thinking', title: 'The install page still names the old flag.', since: at(4), running: false });
    const long = `\n${'a'.repeat(199)}\u{1f642}tail\nsecond line`;
    expect(readRunStep(stepsFolder([...opening, build, done, { type: 'say', id: 's1', text: long }]))).toEqual({ kind: 'say', title: `${'a'.repeat(199)}\u{1f642}`, since: at(4), running: false });
  });

  it('is a thought or a speech that still grows, with the letters that came so far', () => {
    const grown = [{ type: 'thinking', id: 'k1', form: 'text', add: 'The install page' }, { type: 'thinking', id: 'k1', form: 'text', add: ' names the old flag.' }];
    expect(readRunStep(stepsFolder([...opening, ...grown]))).toEqual({ kind: 'thinking', title: 'The install page names the old flag.', since: at(2), running: true });
    const finished = { type: 'thinking', id: 'k1', form: 'text', text: 'The install page names the old flag. Fix it.' };
    expect(readRunStep(stepsFolder([...opening, ...grown, finished]))).toEqual({ kind: 'thinking', title: 'The install page names the old flag. Fix it.', since: at(2), running: false });
    // A tool that works beside it is what the run waits for.
    expect(readRunStep(stepsFolder([...opening, build, ...grown]))).toMatchObject({ kind: 'command', running: true });
  });

  it('names the growing text when a tool ended beside it', () => {
    // A call's end comes as a later record that carries only what changed, so the call keeps its first title.
    const ended = { type: 'tool', id: 't1', state: 'ok', exit: 0, output: 'built' };
    const growing = [
      { type: 'say', id: 's1', add: 'The build' },
      { type: 'say', id: 's1', add: ' passed.' },
    ];
    expect(readRunStep(stepsFolder([...opening, build, ended, ...growing]))).toEqual({
      kind: 'say',
      title: 'The build passed.',
      since: at(4),
      running: true,
    });
  });

  it('names the call still at work when a newer call ended beside it', () => {
    const newer = { type: 'tool', id: 't2', kind: 'read', name: 'Read', title: 'notes.md', state: 'running' };
    const newerEnded = { type: 'tool', id: 't2', state: 'ok', output: 'file words' };
    // The newer call ended, so what the run waits for is the older one still marked running.
    expect(readRunStep(stepsFolder([...opening, build, newer, newerEnded]))).toEqual({
      kind: 'command',
      title: 'npm run build',
      since: at(2),
      running: true,
    });
  });

  it('names an ended call only as ended when the tail cuts an older call out', () => {
    // The older call began before the tail begins, so only its end record stands in the tail.
    const olderStart = { type: 'tool', id: 't0', kind: 'command', name: 'Bash', title: 'npm run old', state: 'running' };
    const filler = Array.from({ length: 20 }, (_, index) => ({ type: 'note', level: 'info', text: `${index} ${'x'.repeat(10_000)}` }));
    const records = [
      ...opening,
      olderStart,
      ...filler,
      build,
      { type: 'tool', id: 't1', state: 'ok', exit: 0 },
      { type: 'tool', id: 't0', state: 'ok', exit: 0, output: 'old output' },
    ];
    // The call whose start fell out is passed over, and the ended call is named, but not as running.
    expect(readRunStep(stepsFolder(records))).toEqual({ kind: 'command', title: 'npm run build', since: at(23), running: false });
  });

  it('skips a half written last line and gives nothing once the run has ended', () => {
    const runFolder = stepsFolder([...opening, build]);
    appendFileSync(join(runFolder, 'events.jsonl'), '{"v":1,"seq":4,"type":"tool","id":"t2","kind":"read","title":"half');
    expect(readRunStep(runFolder)).toMatchObject({ title: 'npm run build' });
    expect(readRunStep(stepsFolder([...opening, build, { type: 'end', outcome: 'completed' }]))).toBeNull();
  });

  it('gives nothing for a file that holds no step, is missing, is newer or is not a plain file', () => {
    expect(readRunStep(null)).toBeNull();
    expect(readRunStep(tempDir('bots-steps-'))).toBeNull();
    expect(readRunStep(stepsFolder(opening))).toBeNull();
    expect(readRunStep(stepsFolder([{ ...build, v: 2 }]))).toBeNull();
    const linked = tempDir('bots-steps-');
    symlinkSync(join(stepsFolder([...opening, build]), 'events.jsonl'), join(linked, 'events.jsonl'));
    expect(readRunStep(linked)).toBeNull();
    const directory = tempDir('bots-steps-');
    mkdirSync(join(directory, 'events.jsonl'));
    expect(readRunStep(directory)).toBeNull();
  });

  it('gives one short line a strict JSON reader accepts, whatever stands in the file', () => {
    // A run can reach its own folder, and one bad string would cost the reader the rows of every bot.
    const half = '\ud83d';
    expect(readRunStep(stepsFolder([...opening, { ...build, title: `echo ${half}` }]))?.title).toBe('echo \ufffd');
    expect(readRunStep(stepsFolder([...opening, { type: 'say', id: 's1', text: `cut ${half}` }]))?.title).toBe('cut \ufffd');
    expect(readRunStep(stepsFolder([...opening, { ...build, title: `${'x'.repeat(300)}\nsecond` }]))?.title).toBe('x'.repeat(200));
    expect(readRunStep(stepsFolder([...opening, build, { ...build, id: 't2', kind: half }]))).toMatchObject({ kind: 'command' });
    expect(readRunStep(stepsFolder([...opening, build, { ...build, id: 't2', at: `2026-12-22 (${half})` }]))?.since).not.toContain(half);
  });

  it('reads only the tail of a long file and never guesses the title of a call whose start fell out of it', () => {
    const filler = Array.from({ length: 20 }, (_, index) => ({ type: 'note', level: 'info', text: `${index} ${'x'.repeat(10_000)}` }));
    const early = [...opening, build, ...filler];
    expect(readRunStep(stepsFolder([...early, { type: 'tool', id: 't1', output: 'still going' }]))).toBeNull();
    expect(readRunStep(stepsFolder([...early, { type: 'say', id: 's1', text: 'Nearly there.' }]))).toMatchObject({ kind: 'say', title: 'Nearly there.' });
  });
});
