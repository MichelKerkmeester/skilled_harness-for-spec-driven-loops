// ───────────────────────────────────────────────────────────────────
// MODULE: Bots Board Tests
// ───────────────────────────────────────────────────────────────────
//
// The board places every bot once, in the first group that applies of needs
// you, failed, working, scheduled, done and idle. The pure cases pin that
// precedence against a bot that shows up in several activity groups at once;
// the CLI cases pin `bots list` against a real world: each bot once, an empty
// checkout, a bot run calling it as a read, and a read that changes no file.

import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { buildBoard } from '../lib/board.js';
import { runBot } from '../lib/runner.js';
import { statusIndexFile } from '../lib/state-root.js';
import { writeItem } from './queue-support.js';
import { botWorld, filesUnder, IDENTITY, runCli } from './runner-support.js';
import { cleanupTemp, writeConfig } from './support.js';

import type { ActivityGroupId, ActivityPayload, ActivityRow } from '../lib/activity.js';
import type { BoardPayload } from '../lib/board.js';
import type { TimelinePayload } from '../lib/timeline.js';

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

  it('draws no row for a removed bot whose only item is withdrawn', () => {
    const world = botWorld();
    writeItem(world, 'removed-bot');
    const listed = runCli(world, ['list', '--json']);
    expect(listed.status, listed.stderr).toBe(0);
    const board = JSON.parse(listed.stdout) as BoardPayload;
    expect(board.rows.find((entry) => entry.id === 'removed-bot')).toBeUndefined();
  }, 60_000);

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

  it('prints a refusal as one prose line, and as the refusal object only under --json', () => {
    const world = botWorld();
    writeConfig(world.checkoutRoot, {});
    const plain = runCli(world, ['list']);
    expect(plain.status).toBe(4);
    expect(plain.stdout).toBe('');
    expect(plain.stderr).toBe('bots: identity-unknown: this repository has no identity; set "identity": "owner/name" in bots/config.json, or add an origin remote\n');
    const machine = runCli(world, ['list', '--json']);
    expect(machine.status).toBe(4);
    expect(JSON.parse(machine.stderr)).toMatchObject({ version: 1, reason: 'identity-unknown' });

    const broken = botWorld();
    mkdirSync(dirname(statusIndexFile(broken.stateRoot)), { recursive: true });
    writeFileSync(statusIndexFile(broken.stateRoot), 'not a database');
    for (const args of [['list'], ['show', 'manual-ok']]) {
      const read = runCli(broken, args);
      const first = read.stderr.split('\n')[0] ?? '';
      expect(first.startsWith('bots: index-unreadable: '), read.stderr).toBe(true);
      expect(read.stderr).not.toContain('{');
    }
    expect(JSON.parse(runCli(broken, ['list', '--json']).stderr.split('\n')[0] ?? '')).toMatchObject({ reason: 'index-unreadable' });
  }, 120_000);

  it('stays open inside a bot run and changes no file under the state root, cold, stale or warm', async () => {
    const world = botWorld();
    writeItem(world, 'needs-decision');
    expect((await runBot(world.input('manual-ok', { actor: 'ada' }))).kind).toBe('completed');
    // Every file's path, size and mtime, taken before the first read ever made on this state root.
    const fingerprint = (): Array<[string, number, number]> =>
      filesUnder(world.stateRoot).sort().map((file) => {
        const stat = statSync(file);
        return [file, stat.size, stat.mtimeMs];
      });
    const runsOf = (id: string): number =>
      (JSON.parse(runCli(world, ['show', id, '--json']).stdout) as TimelinePayload).entries.filter((entry) => entry.kind === 'run').length;

    const cold = fingerprint();
    const child = { ...world, env: { ...world.env, SKILLED_BOT_RUN_ID: 'r1' } };
    const listed = runCli(child, ['list', '--json']);
    expect(listed.status, listed.stderr).toBe(0);
    expect(listed.stderr).not.toContain('child-write-refused');
    expect((JSON.parse(listed.stdout) as BoardPayload).rows.find((entry) => entry.id === 'needs-decision')?.group).toBe('needs_you');
    expect(runCli(world, ['list']).status).toBe(0);
    expect(runCli(world, ['show', 'manual-ok', '--json', '--answered']).status).toBe(0);
    expect(runCli(world, ['show', 'manual-ok']).status).toBe(0);
    expect(runsOf('manual-ok')).toBe(1);
    expect(fingerprint()).toEqual(cold);

    // A run that ends after the last read: the next reads see it and still write nothing.
    expect((await runBot(world.input('manual-ok', { actor: 'ada' }))).kind).toBe('completed');
    const stale = fingerprint();
    expect(runCli(world, ['list', '--json']).status).toBe(0);
    expect(runsOf('manual-ok')).toBe(2);
    expect(fingerprint()).toEqual(stale);

    // An index the status read built, then left behind by another run, is read but never brought up to date.
    expect(runCli(world, ['status', '--json']).status).toBe(0);
    expect((await runBot(world.input('manual-ok', { actor: 'ada' }))).kind).toBe('completed');
    const behind = fingerprint();
    expect(runCli(world, ['list', '--json']).status).toBe(0);
    expect(runsOf('manual-ok')).toBe(3);
    expect(fingerprint()).toEqual(behind);
  }, 180_000);
});
