// ───────────────────────────────────────────────────────────────────
// MODULE: Show Follow Verb Tests
// ───────────────────────────────────────────────────────────────────
//
// `bots show <bot> --follow` as its own process, over hand-made run folders,
// records and lease side files, so no run and no executor is started.

import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { closingRecords, createStepStream } from '../lib/run-steps.js';
import { endSteps, startStepRecorder, STEPS_FILE } from '../lib/run-steps-recorder.js';
import { identityStatePaths } from '../lib/state-root.js';
import { BOTS_CLI, botWorld, IDENTITY, runCli, waitFor } from './runner-support.js';
import { writeRecord } from './status-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

function step(seq: number, type: string, fields: Record<string, unknown> = {}): string {
  return `${JSON.stringify({ v: 1, seq, at: '2026-12-22T10:00:00.000Z', type, ...fields })}\n`;
}

const RUN = step(1, 'run', { runId: 'run-1', runtime: 'cli-codex', source: 'Codex' });
const TASK = step(2, 'task', { text: 'count the lines of the café notes' });
const END = step(3, 'end', { outcome: 'completed' });

/** A run folder holding a steps file and the raw log beside it. */
function runFolder(steps: string | null): string {
  const folder = tempDir('bots-follow-');
  writeFileSync(join(folder, 'stdout.log'), 'raw\n');
  if (steps !== null) writeFileSync(join(folder, 'events.jsonl'), steps);
  return folder;
}

function ended(world: BotWorld, runId: string, folder: string, botId = 'manual-ok', dispatchedAt = '2026-12-22T09:00:00.000Z'): void {
  writeRecord(world.stateRoot, { identity: IDENTITY, botId, runId, dispatchedAt, repositoryPath: world.checkoutRoot, runFolder: folder });
}

/** A run in flight as its lease side file names it, owned by this test process. */
function inFlight(world: BotWorld, runId: string, folder: string): void {
  const leases = identityStatePaths(world.stateRoot, IDENTITY).leases;
  mkdirSync(leases, { recursive: true });
  writeFileSync(join(leases, 'manual-ok.lock'), '{}');
  writeFileSync(join(leases, 'manual-ok.lock.run.json'), JSON.stringify({ ownerPid: process.pid, seed: { botId: 'manual-ok', runId, evidence: { runFolder: folder } } }));
}

function follow(world: BotWorld, args: string[] = []) {
  return runCli(world, ['show', 'manual-ok', '--follow', ...args]);
}

/** Start a follow and collect what it prints while it stays open. */
function followOpen(world: BotWorld) {
  const child = spawn(process.execPath, [BOTS_CLI, 'show', 'manual-ok', '--follow', '--jsonl', '--repo', world.checkoutRoot, '--skilled-tree', world.skilledTree], { cwd: world.checkoutRoot, env: world.env });
  const seen = { stdout: '', stderr: '' };
  child.stdout.on('data', (chunk) => {
    seen.stdout += String(chunk);
  });
  child.stderr.on('data', (chunk) => {
    seen.stderr += String(chunk);
  });
  const closed = new Promise<number | null>((resolve) => child.on('close', resolve));
  return { child, seen, closed };
}

describe('bots show --follow', () => {
  it('prints the newest run byte for byte and exits 0', () => {
    const world = botWorld();
    ended(world, 'run-0', runFolder(null), 'manual-ok', '2026-12-22T08:00:00.000Z');
    ended(world, 'run-1', runFolder(RUN + TASK + END));
    expect(follow(world, ['--jsonl'])).toEqual({ status: 0, stdout: RUN + TASK + END, stderr: '' });
  });

  it('prints a line added while the run is in flight and exits 0 at its end', async () => {
    const world = botWorld();
    const folder = runFolder(RUN);
    inFlight(world, 'run-1', folder);
    const open = followOpen(world);
    await waitFor(() => open.seen.stdout === RUN);
    appendFileSync(join(folder, 'events.jsonl'), END);
    expect(await open.closed).toBe(0);
    expect(open.seen).toEqual({ stdout: RUN + END, stderr: '' });
  });

  it('refuses a run of another bot as unknown', () => {
    const world = botWorld();
    ended(world, 'run-1', runFolder(RUN + END), 'other-bot');
    expect(follow(world, ['--run', 'run-1'])).toEqual({ status: 4, stdout: '', stderr: 'bots: run-unknown: run-1\n' });
  });

  it('says a bot with no run has no runs', () => {
    expect(follow(botWorld())).toEqual({ status: 4, stdout: '', stderr: 'bots: no-runs: manual-ok\n' });
  });

  it('says an old run kept no steps', () => {
    const world = botWorld();
    ended(world, 'run-1', runFolder(null));
    expect(follow(world)).toEqual({ status: 4, stdout: '', stderr: 'bots: steps-not-kept: No steps were kept for this run.\n' });
  });

  it('refuses inside a bot run with nothing on stdout', () => {
    const world = botWorld();
    ended(world, 'run-1', runFolder(RUN + END));
    world.env.SKILLED_BOT_RUN_ID = 'run-9';
    expect(follow(world)).toEqual({
      status: 2,
      stdout: '',
      stderr: 'bots: child-read-refused: show --follow prints the steps of a run and runs no form inside a bot run\n',
    });
  });

  it('refuses the four mistyped forms as usage', () => {
    const world = botWorld();
    const cases: Array<[string[], string]> = [
      [['--run', 'x'], '--run needs --follow'],
      [['--follow', '--json'], '--follow takes no --json'],
      [['--follow', '--run', '../x'], '--run takes a run id'],
      [['--follow', '--after', '1.5'], '--after takes a whole number'],
    ];
    for (const [args, message] of cases) {
      const run = runCli(world, ['show', 'manual-ok', ...args]);
      expect(run.status, message).toBe(2);
      // --json turns the refusal into the usage object every verb prints, with typed words masked.
      if (args.includes('--json')) expect(JSON.parse(run.stdout), message).toMatchObject({ ok: false, refusal: 'usage' });
      else expect(run.stderr, message).toContain(`bots: ${message}\n`);
    }
  });

  it('exits 0 on SIGINT', async () => {
    const world = botWorld();
    inFlight(world, 'run-1', runFolder(RUN));
    const open = followOpen(world);
    await waitFor(() => open.seen.stdout === RUN);
    open.child.kill('SIGINT');
    expect(await open.closed).toBe(0);
    expect(open.seen.stderr).toBe('');
  });

  it('exits 0 on SIGTERM while its reader takes nothing', async () => {
    const world = botWorld();
    // More than a pipe holds, so lines are still waiting for the reader when the signal comes.
    inFlight(world, 'run-1', runFolder(RUN + step(2, 'say', { id: 's1', text: 'x'.repeat(4_000_000) })));
    const open = followOpen(world);
    open.child.stdout.once('data', () => open.child.stdout.pause());
    await waitFor(() => open.seen.stdout !== '');
    const exited = new Promise<number | string | null>((resolve) => open.child.on('exit', (code, signal) => resolve(code ?? signal)));
    open.child.kill('SIGTERM');
    const late = setTimeout(() => open.child.kill('SIGKILL'), 5_000);
    expect(await exited).toBe(0);
    clearTimeout(late);
    expect(open.seen.stderr).toBe('');
  });

  it('exits 0 with no stop line when the reader is gone before a run without an end is read out', async () => {
    const world = botWorld();
    ended(world, 'run-1', runFolder(RUN + step(2, 'say', { id: 's1', text: 'x'.repeat(4_000_000) })));
    const open = followOpen(world);
    open.child.stdout.once('data', () => open.child.stdout.destroy());
    expect(await open.closed).toBe(0);
    expect(open.seen.stderr).toBe('');
  });

  it('ends when another process has taken the pid of a runner that died', async () => {
    const world = botWorld();
    inFlight(world, 'run-1', runFolder(RUN));
    const lease = join(identityStatePaths(world.stateRoot, IDENTITY).leases, 'manual-ok.lock');
    const old = new Date(Date.now() - 60 * 60_000);
    // A lease nobody refreshed is only a reason to look closer: this owner still lives.
    utimesSync(lease, old, old);
    const open = followOpen(world);
    await waitFor(() => open.seen.stdout === RUN);
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(open.child.exitCode).toBe(null);
    writeFileSync(lease, JSON.stringify({ owner_pid: process.pid, owner_start_token: 'an earlier process' }));
    utimesSync(lease, old, old);
    const late = setTimeout(() => open.child.kill('SIGKILL'), 5_000);
    expect(await open.closed).toBe(1);
    clearTimeout(late);
    expect(open.seen.stderr).toBe('bots: follow-incomplete: run run-1 has no end and its runner is gone\n');
  });

  it('prints a finished run the real writer recorded, with the hidden mark where a secret stood', async () => {
    const world = botWorld();
    // Built from parts at run time, so no string in this file looks like a real key.
    const secret = ['invented', 'value', String(1000 + 237)].join('-');
    const name = 'demo-token';
    const mark = `[redacted: ${name}]`;
    const folder = tempDir('bots-follow-');
    const log = join(folder, 'stdout.log');
    const recorder = startStepRecorder({
      runId: 'run-1',
      runFolder: folder,
      stdoutLog: log,
      kind: 'cli-codex',
      model: 'gpt-test',
      task: 'count the lines of the notes',
      known: new Map([[name, secret]]),
    });
    if (recorder === null) throw new Error('the recorder did not start');
    const event = (fields: Record<string, unknown>): string => `${JSON.stringify(fields)}\n`;
    // The secret stands in a thought, in a command and in the command's output, as a child would print it.
    writeFileSync(
      log,
      event({ type: 'item.completed', item: { id: 'item_0', type: 'reasoning', text: `thinking of ${secret} here` } }) +
        event({ type: 'item.started', item: { id: 'item_1', type: 'command_execution', command: `echo ${secret}` } }) +
        event({
          type: 'item.completed',
          item: { id: 'item_1', type: 'command_execution', command: `echo ${secret}`, aggregated_output: `${secret}\n`, exit_code: 0, status: 'completed' },
        }) +
        event({ type: 'item.completed', item: { id: 'item_2', type: 'agent_message', text: 'done counting' } }),
    );
    const stepsPath = join(folder, STEPS_FILE);
    const count = (): number => readFileSync(stepsPath, 'utf8').split('\n').filter((line) => line !== '').length;
    // The run and task records stand already; the four events above make six once the worker has read them all.
    await waitFor(() => count() >= 6);
    await recorder.stop(10_000);
    await endSteps({ runId: 'run-1', runFolder: folder, outcome: 'completed', reason: null });
    ended(world, 'run-1', folder);

    // runCli answers only when the call ends by itself; a follow that waited for ever would time out instead.
    const run = follow(world, ['--run', 'run-1', '--jsonl']);
    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
    // Every record the writer put in the file, in order, each once, byte for byte.
    expect(run.stdout).toBe(readFileSync(stepsPath, 'utf8'));
    const records = run.stdout.trimEnd().split('\n').map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(records.map((record) => record.seq)).toEqual(records.map((_, index) => index + 1));
    expect(records.map((record) => record.type)).toEqual(['run', 'task', 'thinking', 'tool', 'tool', 'say', 'end']);
    // The raw log really held the secret, so the cleaning proved below is not vacuous.
    expect(readFileSync(log, 'utf8')).toContain(secret);
    expect(run.stdout).not.toContain(secret);
    expect(run.stderr).not.toContain(secret);
    expect(records.find((record) => record.type === 'thinking')?.text).toContain(mark);
    const tools = records.filter((record) => record.type === 'tool');
    expect(tools).toHaveLength(2);
    for (const tool of tools) expect(tool.title).toContain(mark);
    expect(tools.find((tool) => tool.state === 'ok')?.output).toContain(mark);
    // A text that held no secret passes through unchanged.
    expect(records.find((record) => record.type === 'say')?.text).toBe('done counting');
  });

  it('prints a finished run whose held-back values stand masked, byte for byte as the fixture holds them', () => {
    const world = botWorld();
    // Built from parts at run time, so no string in this file looks like a real key.
    const secret = ['invented', 'value', String(1000 + 237)].join('-');
    const name = 'demo-token';
    const mark = `[redacted: ${name}]`;
    const at = '2026-12-22T10:00:00.000Z';
    const folder = tempDir('bots-follow-');
    // The real writer with its clock fixed, the way the steps tests fix it, so the records
    // equal the fixture byte for byte and no field depends on the clock or the folder.
    const stream = createStepStream({ kind: 'cli-mistral-vibe', known: new Map([[name, secret]]), now: () => at });
    const event = (fields: Record<string, unknown>): string => `${JSON.stringify(fields)}\n`;
    // The raw log lines, each holding the raw value: a thought, a command line with its
    // output, and an edit's patch.
    const raw = [
      event({ type: 'reasoning', id: 'r1', text: `thinking of ${secret} here`, summary: [] }),
      event({
        type: 'effect',
        id: 'e1',
        title: 'bash',
        toolCallId: 'call-e1',
        detail: { kind: 'shell', toolName: 'bash', input: { command: `echo ${secret}` } },
        state: {
          status: 'completed',
          output: { output: `token=${secret}\nmode=quiet\n` },
          outputText: '',
          durationMs: 0,
          display: { success: true, message: 'demo' },
        },
      }),
      event({
        type: 'effect',
        id: 'e2',
        title: 'edit',
        toolCallId: 'call-e2',
        detail: {
          kind: 'file_edit',
          toolName: 'edit',
          input: {
            filePath: 'src/demo.ts',
            oldString: `const key = '${secret}';\n`,
            newString: 'const key = readEnv();\n',
            replaceAll: false,
          },
        },
        state: {
          status: 'completed',
          output: { file: 'src/demo.ts' },
          outputText: '',
          durationMs: 0,
          display: { success: true, message: 'demo' },
        },
      }),
    ];
    // The raw log really held the value, so the cleaning proved below is not vacuous.
    const log = join(folder, 'stdout.log');
    writeFileSync(log, raw.join(''));
    expect(readFileSync(log, 'utf8')).toContain(secret);
    const records = [
      ...stream.first({ runId: 'run-1', model: 'gpt-test' }, 'count the lines of the notes'),
      ...raw.flatMap((line) => stream.line(line)),
    ];
    const kept = records.map((record) => `${JSON.stringify(record)}\n`).join('');
    const closing = closingRecords(kept, 'completed', null, at)
      .map((record) => `${JSON.stringify(record)}\n`)
      .join('');
    writeFileSync(join(folder, STEPS_FILE), kept + closing);
    ended(world, 'run-1', folder);

    // Read back through the real command.
    const run = follow(world, ['--run', 'run-1', '--jsonl']);
    expect(run.status).toBe(0);
    expect(run.stderr).toBe('');
    // The result equals the fixture the crate's screen test reads, byte for byte, and holds
    // the value nowhere. When the masking breaks, this case fails.
    const fixture = readFileSync(
      resolve(import.meta.dirname, '..', '..', 'app', 'tests', 'fixtures', 'payloads', 'steps-held-back.jsonl'),
      'utf8',
    );
    expect(fixture).toContain(mark);
    expect(run.stdout).toBe(fixture);
    expect(run.stdout).not.toContain(secret);
    expect(run.stderr).not.toContain(secret);
  });

  it('says steps-not-kept for a finished run without a steps file and ends by itself', () => {
    const world = botWorld();
    ended(world, 'run-1', runFolder(null));
    // The same call as the recorded run above, over a folder that holds only its raw log.
    expect(follow(world, ['--run', 'run-1', '--jsonl'])).toEqual({
      status: 4,
      stdout: '',
      stderr: 'bots: steps-not-kept: No steps were kept for this run.\n',
    });
  });

  it('skips a broken line in the middle of a steps file and prints the records around it', () => {
    const world = botWorld();
    // Half a record, as a writer killed mid-line leaves behind.
    const broken = '{"v":1,"seq":3,"at":"2026-12-22T10:00:00.000Z","type":"sa';
    ended(world, 'run-1', runFolder(RUN + TASK + `${broken}\n` + END));
    expect(follow(world, ['--run', 'run-1', '--jsonl'])).toEqual({ status: 0, stdout: RUN + TASK + END, stderr: '' });
  });
});
