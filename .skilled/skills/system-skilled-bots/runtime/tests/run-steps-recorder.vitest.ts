// ───────────────────────────────────────────────────────────────────
// MODULE: Run Steps Recorder Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove that the recorder writes clean steps while a log grows,
// and that nothing which goes wrong with it reaches the run: a broken worker,
// a slow text and a swapped file each leave one named gap or nothing at all.
// Each test writes the log itself, so no executor and no bot is started.

import { appendFileSync, mkdirSync, openSync, readFileSync, renameSync, statSync, symlinkSync, writeFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { endSteps, startStepRecorder, STEPS_FILE } from '../lib/run-steps-recorder.js';
import { waitFor } from './runner-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { StepRecorder } from '../lib/run-steps-recorder.js';
import type { StepRecord } from '../lib/run-steps.js';

const RUN_ID = 'run-recorder-1';

afterEach(cleanupTemp);

function start(runFolder: string, extra: Partial<Parameters<typeof startStepRecorder>[0]> = {}): StepRecorder | null {
  return startStepRecorder({
    runId: RUN_ID,
    runFolder,
    stdoutLog: join(runFolder, 'stdout.log'),
    kind: 'cli-codex',
    model: 'gpt-test',
    task: 'Count the lines.',
    known: new Map(),
    ...extra,
  });
}

function started(runFolder: string, extra: Parameters<typeof start>[1] = {}): StepRecorder {
  const recorder = start(runFolder, extra);
  if (recorder === null) throw new Error('the recorder did not start');
  return recorder;
}

function steps(runFolder: string): StepRecord[] {
  return readFileSync(join(runFolder, STEPS_FILE), 'utf8').split('\n').filter((line) => line !== '').map((line) => JSON.parse(line) as StepRecord);
}

/** Checks the count on the way, because every record must continue it whoever wrote it. */
function shape(runFolder: string): string[] {
  const records = steps(runFolder);
  expect(records.map((record) => record.seq)).toEqual(records.map((_, index) => index + 1));
  return records.map((record) => [record.type, record.why, record.outcome].filter((part) => part !== undefined).join(':'));
}

function message(text: string): string {
  return `${JSON.stringify({ type: 'item.completed', item: { id: 'item_1', type: 'agent_message', text } })}\n`;
}

describe('step recorder', () => {
  it('writes a line soon after it lands, with split bytes joined and late secrets hidden', async () => {
    const runFolder = tempDir();
    const log = join(runFolder, 'stdout.log');
    const recorder = started(runFolder);
    expect(shape(runFolder)).toEqual(['run', 'task']);

    // The token is given before the log exists, as the runner gives it before the child starts.
    recorder.addSecret('gateway-run-token', 'madeForThisRun1234');
    writeFileSync(log, message('token madeForThisRun1234 end'));
    await waitFor(() => steps(runFolder).length > 2);
    expect(steps(runFolder)[2]?.text).toBe('token [redacted: gateway-run-token] end');

    const bytes = Buffer.from(message('caf\u00e9'));
    const inside = bytes.indexOf(0xc3) + 1;
    appendFileSync(log, bytes.subarray(0, inside));
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(steps(runFolder)).toHaveLength(3);
    appendFileSync(log, bytes.subarray(inside));
    await waitFor(() => steps(runFolder).length > 3);
    expect(steps(runFolder)[3]?.text).toBe('caf\u00e9');

    // A busy computer can hold up any one line, so one of several must be quick.
    const waits: number[] = [];
    for (let count = 5; count < 11 && !waits.some((ms) => ms < 1000); count += 1) {
      const from = Date.now();
      appendFileSync(log, message(`line ${count}`));
      await waitFor(() => steps(runFolder).length === count);
      waits.push(Date.now() - from);
    }
    expect(Math.min(...waits)).toBeLessThan(1000);
    // A child that is killed leaves half a line, which is counted and never shown.
    appendFileSync(log, 'half a li');
    await recorder.stop(10_000);
    expect(steps(runFolder).at(-1)).toMatchObject({ type: 'gap', why: 'unread', count: 1 });
    expect(new Set(shape(runFolder).slice(2, -1))).toEqual(new Set(['say']));
  });

  it('stops reading a Pi session that shrinks or is replaced, with one gap', async () => {
    const said = (text: string): string => `${JSON.stringify({ type: 'message', id: text, message: { role: 'assistant', content: [{ type: 'text', text }] } })}\n`;
    for (const change of ['shrunk', 'replaced']) {
      const runFolder = tempDir();
      const home = tempDir();
      const cwd = tempDir();
      const folder = join(home, '.pi', 'agent', 'sessions', `--${cwd.slice(1).replaceAll('/', '-')}--`);
      const file = join(folder, '2026_the-session.jsonl');
      mkdirSync(folder, { recursive: true });
      writeFileSync(file, said('from the run before'));
      const piSession = { home, cwd, sessionId: 'the-session', startOffset: statSync(file).size };
      const recorder = started(runFolder, { kind: 'cli-pi', piSession });
      appendFileSync(file, said('new'));
      await waitFor(() => steps(runFolder).some((step) => step.text === 'new'));
      if (change === 'shrunk') writeFileSync(file, '');
      else {
        writeFileSync(`${file}.new`, said('of another file').repeat(20));
        renameSync(`${file}.new`, file);
      }
      await new Promise((resolve) => setTimeout(resolve, 600));
      appendFileSync(file, said('after').repeat(20));
      await recorder.stop(10_000);
      expect(shape(runFolder), change).toEqual(['run', 'task', 'say', 'usage', 'gap:unread']);
    }
  });

  it('makes a private file and refuses one that is there already', async () => {
    const runFolder = tempDir();
    const recorder = started(runFolder);
    expect(statSync(join(runFolder, STEPS_FILE)).mode & 0o777).toBe(0o600);
    await recorder.stop(10_000);

    const linked = tempDir();
    const target = join(linked, 'target.txt');
    writeFileSync(target, 'mine\n');
    symlinkSync(target, join(linked, STEPS_FILE));
    expect(start(linked)).toBeNull();
    expect(readFileSync(target, 'utf8')).toBe('mine\n');
  });

  it('leaves one gap for a line of 40 MB and reads the next step', async () => {
    const runFolder = tempDir();
    const log = openSync(join(runFolder, 'stdout.log'), 'w');
    writeSync(log, '{"type":"item.completed","item":{"id":"item_0","type":"agent_message","text":"');
    const block = Buffer.alloc(1024 * 1024, 'a');
    for (let count = 0; count < 40; count += 1) writeSync(log, block);
    writeSync(log, `"}}\n${message('after the long line')}`);
    await started(runFolder).stop(60_000);
    expect(shape(runFolder)).toEqual(['run', 'task', 'gap:line-too-long', 'say']);
    expect(steps(runFolder)[3]?.text).toBe('after the long line');
  });

  it('leaves one gap when its worker breaks', async () => {
    const runFolder = tempDir();
    // A log whose folder is a file fails in the worker at its first look.
    writeFileSync(join(runFolder, 'plain'), '');
    const recorder = started(runFolder, { stdoutLog: join(runFolder, 'plain', 'stdout.log') });
    await waitFor(() => steps(runFolder).length > 2);
    recorder.addSecret('late', 'neverReachesAnyone1');
    await recorder.stop(2000);
    await endSteps({ runId: RUN_ID, runFolder, outcome: 'completed', reason: null });
    expect(shape(runFolder)).toEqual(['run', 'task', 'gap:recorder-stopped', 'end:completed']);
  });

  it('stops in time while a text is slow to clean', async () => {
    const runFolder = tempDir();
    // Every small value of an object is cleaned by itself, which makes one such line take about a second.
    const input = Object.fromEntries(Array.from({ length: 60_000 }, (_, index) => [`k${index}`, 'v']));
    const slow = `${JSON.stringify({ type: 'item.completed', item: { id: 'item_1', type: 'mcp_tool_call', server: 's', tool: 't', arguments: input, status: 'completed' } })}\n`;
    writeFileSync(join(runFolder, 'stdout.log'), message('first') + slow.repeat(60));
    const recorder = started(runFolder, { known: new Map([['vault:demo', 'inventedValue1234']]) });
    await waitFor(() => steps(runFolder).length > 2);
    const from = Date.now();
    await recorder.stop(1000);
    expect(Date.now() - from).toBeLessThan(3000);
    expect(shape(runFolder).at(-1)).toBe('gap:recorder-behind');
    await endSteps({ runId: RUN_ID, runFolder, outcome: 'failed', reason: 'stopped-by-operator' });
    const last = shape(runFolder);
    expect(last.slice(-2)).toEqual(['gap:recorder-behind', 'end:failed']);
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(shape(runFolder)).toEqual(last);
  });

  it('ends a file once, makes none and writes through no link', async () => {
    const runFolder = tempDir();
    const end = { runId: RUN_ID, runFolder, outcome: 'refused', reason: 'approval-missing' };
    writeFileSync(join(runFolder, 'stdout.log'), `${JSON.stringify({ type: 'item.started', item: { id: 'item_1', type: 'command_execution', command: 'sleep 9' } })}\n`);
    started(runFolder);
    await waitFor(() => steps(runFolder).length > 2);
    // Nobody stopped the recorder, so this does, and what lands in the log later is not read any more.
    await endSteps(end);
    await endSteps(end);
    appendFileSync(join(runFolder, 'stdout.log'), message('too late'));
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(shape(runFolder).slice(-2)).toEqual(['tool:the run ended first', 'end:refused']);
    expect(steps(runFolder).at(-1)?.reason).toBe('approval-missing');

    const empty = tempDir();
    await endSteps({ ...end, runFolder: empty });
    expect(() => statSync(join(empty, STEPS_FILE))).toThrow('ENOENT');

    writeFileSync(join(empty, 'target.txt'), 'mine\n');
    symlinkSync(join(empty, 'target.txt'), join(empty, STEPS_FILE));
    await endSteps({ ...end, runFolder: empty });
    expect(readFileSync(join(empty, 'target.txt'), 'utf8')).toBe('mine\n');

    const folder = tempDir();
    mkdirSync(join(folder, STEPS_FILE));
    await expect(endSteps({ ...end, runFolder: folder })).resolves.toBeUndefined();
  });
});
