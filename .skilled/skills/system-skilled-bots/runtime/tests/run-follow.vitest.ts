// ───────────────────────────────────────────────────────────────────
// MODULE: Run Follow Tests
// ───────────────────────────────────────────────────────────────────
//
// The follower behind `bots show --follow`, driven over hand-written steps
// files with a stand-in wait and liveness check, so no run is started.

import { spawnSync } from 'node:child_process';
import { appendFileSync, lstatSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { followRun } from '../lib/run-follow.js';
import { cleanupTemp, tempDir } from './support.js';

import type { FollowInput } from '../lib/run-follow.js';

afterEach(cleanupTemp);

const AT = '2026-12-22T10:00:00.000Z';

function clock(at: string): string {
  const date = new Date(at);
  return [date.getHours(), date.getMinutes(), date.getSeconds()].map((part) => String(part).padStart(2, '0')).join(':');
}

function step(seq: number, type: string, fields: Record<string, unknown> = {}, v = 1): string {
  return `${JSON.stringify({ v, seq, at: AT, type, ...fields })}\n`;
}

const RUN = step(1, 'run', { runId: 'run-1', runtime: 'cli-codex', source: 'Codex', model: 'm-1' });
const END = step(2, 'end', { outcome: 'completed' });

/** Follow a temp run folder. `waits` runs one action per wait, and the runner is gone once they are used up. */
function follow(
  waits: Array<(folder: string) => void> = [],
  options: Partial<FollowInput> = {},
  folder = tempDir('bots-follow-'),
) {
  let out = '';
  let turns = 0;
  const pending = [...waits];
  const result = followRun({
    runId: 'run-1',
    botId: 'demo',
    runFolder: folder,
    after: 0,
    jsonl: true,
    out: (chunk) => {
      out += chunk.toString();
    },
    alive: () => pending.length > 0,
    wait: async () => {
      turns += 1;
      pending.shift()?.(folder);
    },
    stopped: () => turns > 20,
    ...options,
  });
  return result.then((ended) => ({ ...ended, out }));
}

function seeded(text: string): string {
  const folder = tempDir('bots-follow-');
  writeFileSync(join(folder, 'events.jsonl'), text);
  return folder;
}

describe('run follow', () => {
  it('prints every record type as readable rows', async () => {
    const lines = [
      RUN,
      step(2, 'task', { text: 'one\ntwo\nthree\nfour\nfive\nsix\nseven' }),
      step(3, 'thinking', { id: 't1', form: 'withheld' }),
      step(4, 'thinking', { id: 't2', form: 'withheld' }),
      step(5, 'thinking', { id: 't3', form: 'summary', text: 'count the lines' }),
      step(6, 'say', { id: 's1', text: 'reading\nnow', cut: { at: 1, lines: 7, chars: 90 } }),
      step(7, 'tool', { id: 'c1', kind: 'command', name: 'shell', title: 'cat notes.txt', state: 'running' }),
      step(8, 'tool', {
        id: 'c1',
        state: 'failed',
        exit: 1,
        ms: 4200,
        output: Array.from({ length: 12 }, (_, index) => `line ${index + 1}`).join('\n') + '\n',
        files: [{ path: 'a.txt', change: 'update', patch: Array.from({ length: 41 }, (_, index) => `+${index}`).join('\n') }],
      }),
      step(9, 'plan', { id: 'p', items: [{ text: 'read', state: 'done' }, { text: 'count', state: 'now' }, { text: 'say', state: 'open' }] }),
      step(10, 'usage', { id: 'u', in: 1200, out: 300, thinkingTokens: 40, costUsd: 0.0021, scope: 'step' }),
      step(11, 'note', { level: 'warn', text: 'retrying\u001b[31m' }),
      step(12, 'gap', { why: 'unread', count: 3 }),
      step(13, 'later-type', { text: 'ignored' }),
      step(14, 'end', { outcome: 'failed', reason: 'stopped-by-operator' }),
    ];
    const ended = await follow([], { jsonl: false }, seeded(lines.join('')));
    const row = (word: string, text: string) => `${clock(AT)}  ${word.padEnd(9)}${text}`;
    const more = (text: string) => `${' '.repeat(19)}${text}`;
    expect(ended.code).toBe(0);
    expect(ended.out.split('\n')).toEqual([
      'run run-1 of demo: cli-codex, m-1',
      row('task', 'one'),
      ...['two', 'three', 'four', 'five', '(2 more lines)'].map(more),
      row('thinking', 'this model does not share its thinking'),
      row('thinking', 'count the lines'),
      row('says', 'reading'),
      more('(7 more lines)'),
      more('now'),
      row('start', 'command: cat notes.txt'),
      row('failed', 'command: cat notes.txt (exit 1, 4.2s)'),
      more('(2 more lines)'),
      ...Array.from({ length: 10 }, (_, index) => more(`line ${index + 3}`)),
      more('update a.txt'),
      ...Array.from({ length: 40 }, (_, index) => more(`+${index}`)),
      more('(1 more line)'),
      row('plan', '1 of 3 done, now: count'),
      row('usage', 'in 1200, out 300, thinking 40, $0.0021'),
      row('note', 'warn: retrying[31m'),
      row('gap', 'some output could not be read (3)'),
      row('end', 'failed: stopped-by-operator'),
      '',
    ]);
  });

  it('shows a growing thought and answer once, whole, when they are finished', async () => {
    const lines = [
      RUN,
      step(2, 'thinking', { id: 't1', form: 'full', add: 'count ' }),
      step(3, 'thinking', { id: 't1', form: 'full', add: 'the ' }),
      step(4, 'thinking', { id: 't1', form: 'full', text: 'count the lines' }),
      step(5, 'say', { id: 's1', add: 'three ' }),
      step(6, 'say', { id: 's1', text: 'three lines' }),
      step(7, 'end', { outcome: 'completed' }),
    ];
    const ended = await follow([], { jsonl: false }, seeded(lines.join('')));
    expect(ended.out.split('\n').slice(1, -1)).toEqual([
      `${clock(AT)}  thinking count the lines`,
      `${clock(AT)}  says     three lines`,
      `${clock(AT)}  end      completed`,
    ]);
  });

  it('waits for the rest of a half line', async () => {
    const folder = seeded(RUN + END.slice(0, 10));
    let atWait = '';
    let seen = '';
    const ended = await follow(
      [() => {
        atWait = seen;
        appendFileSync(join(folder, 'events.jsonl'), END.slice(10));
      }],
      { out: (chunk) => { seen += chunk.toString(); } },
      folder,
    );
    expect(atWait).toBe(RUN);
    expect(seen).toBe(RUN + END);
    expect(ended.code).toBe(0);
  });

  it('skips the records up to --after', async () => {
    const ended = await follow([], { after: 1 }, seeded(RUN + END));
    expect(ended.out).toBe(END);
    expect(ended.code).toBe(0);
  });

  it('repeats nothing when the file is replaced', async () => {
    const folder = seeded(RUN);
    const ended = await follow(
      [(dir) => {
        // Shorter than what was read, as a removed secret can make it, so the old place in the file is wrong.
        writeFileSync(join(dir, 'next'), step(1, 'run', { runId: 'run-1' }) + END);
        renameSync(join(dir, 'next'), join(dir, 'events.jsonl'));
      }],
      {},
      folder,
    );
    expect(ended.out).toBe(RUN + END);
    expect(ended.code).toBe(0);
  });

  it('says follow-incomplete when the runner is gone without an end', async () => {
    const ended = await follow([], {}, seeded(RUN));
    expect(ended).toEqual({ code: 1, line: 'bots: follow-incomplete: run run-1 has no end and its runner is gone', out: RUN });
  });

  it('waits while a live run has no file yet and stops when only the log appears', async () => {
    let waits = 0;
    const ended = await follow([
      () => { waits += 1; },
      (folder) => {
        waits += 1;
        writeFileSync(join(folder, 'stdout.log'), 'raw\n');
      },
      () => { waits += 1; },
    ]);
    expect(ended).toEqual({ code: 4, line: 'bots: steps-not-kept: No steps were kept for this run.', out: '' });
    expect(waits).toBe(2);
  });

  it('refuses a steps file that is a link', async () => {
    const folder = tempDir('bots-follow-');
    symlinkSync(join(seeded(RUN + END), 'events.jsonl'), join(folder, 'events.jsonl'));
    const ended = await follow([], {}, folder);
    expect(ended).toEqual({ code: 4, line: 'bots: steps-file-refused: run-1', out: '' });
  });

  it('refuses a steps file that is a socket', async () => {
    const folder = tempDir('bots-follow-');
    // Bound by a process that is then killed, which leaves the socket file. Named relative to its
    // folder, because the full path of a socket has a short limit.
    spawnSync(process.execPath, ['-e', "require('node:net').createServer().listen('events.jsonl', () => process.kill(process.pid, 'SIGKILL'))"], { cwd: folder, stdio: 'ignore' });
    expect(lstatSync(join(folder, 'events.jsonl')).isSocket()).toBe(true);
    expect(await follow([], {}, folder)).toEqual({ code: 4, line: 'bots: steps-file-refused: run-1', out: '' });
  });

  it('names the size of a cut inside one long line', async () => {
    const cut = { at: 1, lines: 0, chars: 90 };
    const lines = [
      step(1, 'say', { id: 's1', text: 'start\nend', cut }),
      step(2, 'tool', { id: 'c1', kind: 'command', title: 'x', state: 'ok', output: 'start\nend', cut }),
      step(3, 'tool', { id: 'c2', kind: 'command', title: 'y', state: 'ok', output: 'all', cut: { at: 0, lines: 0, chars: 0, byCli: true } }),
      step(4, 'end', { outcome: 'completed' }),
    ];
    const ended = await follow([], { jsonl: false }, seeded(lines.join('')));
    expect(ended.out.split('\n').map((line) => line.slice(19))).toEqual([
      'start', '(90 more characters)', 'end',
      'command: x', '(90 more characters)', 'start', 'end',
      'command: y', 'all',
      'completed', '',
    ]);
  });

  it('refuses a higher version', async () => {
    const ended = await follow([], {}, seeded(step(1, 'run', {}, 2)));
    expect(ended).toEqual({ code: 4, line: 'bots: steps-version-unsupported: 2', out: '' });
  });
});
