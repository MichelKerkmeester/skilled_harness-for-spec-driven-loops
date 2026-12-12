// ───────────────────────────────────────────────────────────────────
// MODULE: Bots Board Tests
// ───────────────────────────────────────────────────────────────────
//
// The board places every bot once, in the first group that applies of needs
// you, failed, working, scheduled, done and idle. The pure cases pin that
// precedence against a bot that shows up in several activity groups at once;
// the CLI cases pin `bots list` against a real world: each bot once, an empty
// checkout, a bot run calling it as a read, and a read that changes no file.

import { readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { buildBoard } from '../lib/board.js';
import { runBot } from '../lib/runner.js';
import { writeItem } from './queue-support.js';
import { botWorld, filesUnder, IDENTITY, runCli } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { ActivityGroupId, ActivityPayload, ActivityRow } from '../lib/activity.js';
import type { BoardPayload } from '../lib/board.js';

afterEach(cleanupTemp);

function row(botId: string, state: ActivityGroupId, at: string, extra: Partial<ActivityRow> = {}): ActivityRow {
  return { botId, identity: IDENTITY, state, at, actor: null, runId: null, schedule: null, reason: null, detail: null, progress: null, ...extra };
}

function activityOf(rows: ActivityRow[]): ActivityPayload {
  const ids = [...new Set(rows.map((entry) => entry.state))];
  return { version: 1, groups: ids.map((id) => ({ id, title: id, rows: rows.filter((entry) => entry.state === id) })) };
}

describe('buildBoard', () => {
  it('places a bot with a cron fire, a queued run and an open item once, in needs you', () => {
    const activity = activityOf([
      row('digest', 'scheduled', '2026-12-13T09:00:00.000Z', { schedule: 'every day at 09:00' }),
      row('digest', 'recurring', '2026-12-13T09:00:00.000Z', { schedule: 'every day at 09:00' }),
      row('digest', 'scheduled', '2026-12-12T08:00:00.000Z'),
      row('digest', 'needs_you', '2026-12-12T07:00:00.000Z'),
      row('digest', 'done', '2026-12-11T07:00:00.000Z', { runId: 'r1' }),
    ]);
    const board = buildBoard({ identity: IDENTITY, bots: ['digest'], activity, items: [{ botId: 'digest', state: 'open' }], routines: [] });
    expect(board.rows).toHaveLength(1);
    expect(board.rows[0]).toMatchObject({ id: 'digest', group: 'needs_you', openItems: 1, schedule: 'every day at 09:00', nextFireAt: '2026-12-13T09:00:00.000Z' });
  });

  it('follows the precedence and reads only the newest finished run', () => {
    const activity = activityOf([
      row('broke', 'failed', '2026-12-12T10:00:00.000Z', { runId: 'f1', reason: 'crashed' }),
      row('broke', 'working', '2026-12-12T11:00:00.000Z', { runId: 'w1' }),
      row('mended', 'failed', '2026-12-11T10:00:00.000Z', { runId: 'f2' }),
      row('mended', 'done', '2026-12-12T10:00:00.000Z', { runId: 'd2' }),
      row('busy', 'working', '2026-12-12T11:00:00.000Z', { runId: 'w3' }),
      row('busy', 'scheduled', '2026-12-12T12:00:00.000Z'),
      row('halted', 'stopped', '2026-12-12T10:00:00.000Z', { runId: 's4' }),
      row('elsewhere', 'failed', '2026-12-12T10:00:00.000Z', { identity: 'other/repo' }),
    ]);
    const board = buildBoard({
      identity: IDENTITY,
      bots: ['broke', 'mended', 'busy', 'halted', 'quiet', 'waiting'],
      activity,
      // An expired or answered item no longer needs anyone.
      items: [{ botId: 'waiting', state: 'expired' }, { botId: 'quiet', state: 'answered' }],
      routines: [],
    });
    expect(board.rows.map((entry) => [entry.id, entry.group])).toEqual([
      ['broke', 'failed'],
      ['busy', 'working'],
      ['halted', 'done'],
      ['mended', 'done'],
      ['quiet', 'idle'],
      ['waiting', 'idle'],
    ]);
    expect(board.rows.find((entry) => entry.id === 'mended')?.lastRun).toMatchObject({ runId: 'd2', state: 'done' });
  });

  it('takes the schedule from the routine block before the installed fire', () => {
    const activity = activityOf([row('digest', 'recurring', '2026-12-13T09:00:00.000Z', { schedule: 'cron words' })]);
    const board = buildBoard({
      identity: IDENTITY,
      bots: ['digest'],
      activity,
      items: [],
      routines: [{ botId: 'digest', starts: [{ summary: 'weekdays at 09:00' }], nextFireAt: '2026-12-14T09:00:00.000Z' }],
    });
    expect(board.rows[0]).toMatchObject({ group: 'scheduled', schedule: 'weekdays at 09:00', nextFireAt: '2026-12-14T09:00:00.000Z' });
  });
});

describe('bots list', () => {
  it('names each bot of the checkout once, an open item placing its bot in needs you', async () => {
    const world = botWorld();
    writeItem(world, 'needs-decision');
    expect((await runBot(world.input('manual-ok', { actor: 'ada' }))).kind).toBe('completed');

    const listed = runCli(world, ['list', '--json']);
    expect(listed.status, listed.stderr).toBe(0);
    const board = JSON.parse(listed.stdout) as BoardPayload;
    const ids = board.rows.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.sort()).toEqual(readdirSync(join(world.checkoutRoot, 'bots'), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort());
    expect(board.rows.find((entry) => entry.id === 'needs-decision')?.group).toBe('needs_you');
    expect(board.rows.find((entry) => entry.id === 'manual-ok')?.group).toBe('done');

    const one = runCli(world, ['list', '--json', '--state', 'needs_you']);
    expect((JSON.parse(one.stdout) as BoardPayload).rows.map((entry) => entry.id)).toEqual(['needs-decision']);
    const refused = runCli(world, ['list', '--state', 'urgent']);
    expect(refused.status).toBe(2);
    expect(refused.stderr.split('\n')[0]).toBe('bots: --state takes needs_you, failed, working, scheduled, done, idle');
  }, 120_000);

  it('prints an empty rows array when the checkout defines no bot', () => {
    const world = botWorld();
    for (const entry of readdirSync(join(world.checkoutRoot, 'bots'), { withFileTypes: true })) {
      if (entry.isDirectory()) rmSync(join(world.checkoutRoot, 'bots', entry.name), { recursive: true });
    }
    const listed = runCli(world, ['list', '--json']);
    expect(listed.status, listed.stderr).toBe(0);
    expect((JSON.parse(listed.stdout) as BoardPayload).rows).toEqual([]);
  }, 60_000);

  it('stays open inside a bot run and changes no file under the state root', async () => {
    const world = botWorld();
    writeItem(world, 'needs-decision');
    expect((await runBot(world.input('manual-ok', { actor: 'ada' }))).kind).toBe('completed');
    // The first read may bring a stale index up to date; every read after it must write nothing.
    expect(runCli(world, ['list', '--json']).status).toBe(0);
    const before = new Map(filesUnder(world.stateRoot).map((file) => [file, statSync(file).mtimeMs]));

    const child = { ...world, env: { ...world.env, SKILLED_BOT_RUN_ID: 'r1' } };
    const listed = runCli(child, ['list', '--json']);
    expect(listed.status, listed.stderr).toBe(0);
    expect(listed.stderr).not.toContain('child-write-refused');
    expect(runCli(world, ['show', 'manual-ok', '--json', '--answered']).status).toBe(0);

    const after = new Map(filesUnder(world.stateRoot).map((file) => [file, statSync(file).mtimeMs]));
    expect(after).toEqual(before);
  }, 120_000);
});
