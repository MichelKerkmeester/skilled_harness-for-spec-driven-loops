// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Publisher Start Tests
// ───────────────────────────────────────────────────────────────────
//
// How a publish starts and starts again: a job of a run that started
// unlocked is refused before the clone is read, and a publish killed at
// every point where a real one could die is finished by the next start.
// No test reaches the login keychain or the real GitHub.

import { rmSync, writeFileSync } from 'node:fs';

import { afterEach, describe, expect, it } from 'vitest';

import { recordFile } from '../lib/state-root.js';
import { worldGit } from './support/factory-support.js';
import {
  BRANCH, closeFakeGithubs, commentWorld, drive, fakeGithub, openWorld, optOut, publish, remoteRefs, storedItem, storedJob, tokenFiles, updateWorld,
} from './support/factory-publisher-support.js';
import { cleanupTemp } from './support.js';

import type { PublishPoint } from '../factory/publisher.js';
import type { PublishJob } from '../factory/records.js';
import type { FakeGithub } from './support/fake-github.js';
import type { FactoryWorld } from './support/factory-support.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

afterEach(async () => {
  await closeFakeGithubs();
  cleanupTemp();
});

// ───────────────────────────────────────────────────────────────────
// 2. RUNS THAT STARTED UNLOCKED
// ───────────────────────────────────────────────────────────────────

describe('launch-unlocked', () => {
  const plant: Array<[string, (world: FactoryWorld) => void]> = [
    ['a run that opted out', optOut],
    ['a missing record', (world) => rmSync(recordFile(world.loaded.paths.botsState, world.loaded.identity, 'run-1'))],
    ['a damaged record', (world) => writeFileSync(recordFile(world.loaded.paths.botsState, world.loaded.identity, 'run-1'), '{}')],
  ];

  it.each(plant)('refuses an open job of %s before the clone is read', async (_, arrange) => {
    const world = openWorld();
    arrange(world);
    // Would end the job with another word if the clone were looked at first.
    rmSync(world.loaded.paths.gitBaseline);
    const github = await fakeGithub(world);
    const before = remoteRefs(world);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:launch-unlocked' });
    expect(storedJob(world).result).toBe('refused:launch-unlocked');
    expect(remoteRefs(world)).toBe(before);
    expect(github.requests).toEqual([]);
  });

  it.each(plant)('refuses a comment job of %s', async (_, arrange) => {
    const { world, github } = await commentWorld();
    arrange(world);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:launch-unlocked' });
    expect(github.requests).toEqual([]);
  });

  it('accepts a job that a person made by hand, which names no run', async () => {
    const world = openWorld({ job: { runId: null } });
    rmSync(recordFile(world.loaded.paths.botsState, world.loaded.identity, 'run-1'));
    expect(await publish(world, await fakeGithub(world))).toEqual({ ok: true, value: 'published' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. RESTART
// ───────────────────────────────────────────────────────────────────

describe('kill', () => {
  const around = (...steps: Array<PublishJob['step'] & string>): PublishPoint[] =>
    [...steps.flatMap((step): PublishPoint[] => [`before:${step}`, `after:${step}`]), 'after:finished'];
  const rows: Array<[PublishJob['mode'], PublishPoint]> = [
    ...around('checked', 'committed', 'pushed', 'opened', 'linked').map((point): [PublishJob['mode'], PublishPoint] => ['open', point]),
    ...around('checked', 'committed', 'pushed', 'linked').map((point): [PublishJob['mode'], PublishPoint] => ['update', point]),
    ...around('checked', 'linked').map((point): [PublishJob['mode'], PublishPoint] => ['comment', point]),
  ];

  async function arrange(mode: PublishJob['mode']): Promise<{ world: FactoryWorld; github: FakeGithub; parent: string }> {
    if (mode === 'open') {
      const world = openWorld();
      return { world, github: await fakeGithub(world), parent: world.base };
    }
    const { world, github, tree } = mode === 'update' ? await updateWorld({ job: { text: 'Fixed.' } }) : await commentWorld();
    return { world, github, parent: tree.head };
  }

  it.each(rows)('in %s mode at %s is finished by the next start', async (mode, point) => {
    const { world, github, parent } = await arrange(mode);
    expect(await drive(world, github, point)).toMatchObject({ signal: 'SIGKILL', out: '' });
    // The step is on disk before its action, or the next start would not know that the action may have happened.
    expect(storedJob(world).step).toBe(point.split(':')[1]);
    // The kill at the push comes while the token lies in its file, or finding none at the end would prove nothing.
    if (point.endsWith(':pushed')) expect(tokenFiles(world)).toEqual(['run-1.json']);
    // GitHub shows a pushed commit as the head of its pull request.
    if (mode === 'update') github.pulls[0].headSha = worldGit(world, world.remote, 'rev-parse', BRANCH);

    const result = mode === 'comment' ? 'commented' : 'published';
    expect(await publish(world, github)).toEqual({ ok: true, value: result });
    expect(storedJob(world)).toMatchObject({ step: 'finished', result });
    expect(worldGit(world, world.remote, 'rev-list', '--count', `${parent}..${BRANCH}`)).toBe(mode === 'comment' ? '0' : '1');
    expect(remoteRefs(world).split('\n')).toHaveLength(2);
    expect(github.pulls).toHaveLength(1);
    expect(github.comments).toHaveLength(mode === 'open' ? 0 : 1);
    if (mode !== 'comment') {
      const item = storedItem(world, mode === 'open' ? 'github-12' : 'pr-1');
      expect(item).toMatchObject({ pullRequest: 1, branch: BRANCH, headCommit: worldGit(world, world.remote, 'rev-parse', BRANCH) });
      expect(tokenFiles(world)).toEqual([]);
    }
  });
});
