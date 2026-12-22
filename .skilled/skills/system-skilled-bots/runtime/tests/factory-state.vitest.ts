// ───────────────────────────────────────────────────────────────────
// MODULE: Factory State Tests
// ───────────────────────────────────────────────────────────────────
//
// The state folder's file writes and the repository lock. Who may hold the
// lock depends on real parents, real deaths and real start times, so the
// lock cases run in processes of their own instead of with made-up pids.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { acquireFactoryLock, factoryPaths, itemFile, jobFile, readFactoryJson, reviewFile } from '../factory/factory-state.js';
import { writeStateFile } from '../lib/state-root.js';
import { cleanupTemp, tempDir } from './support.js';

import type { ChildProcess } from 'node:child_process';

/** Runs once right after the next hard link, the moment a second process may change the lock again. */
const afterLink = vi.hoisted(() => ({ run: null as (() => void) | null }));

vi.mock('node:fs', async (original) => {
  const real = await original<typeof import('node:fs')>();
  const linkSync: typeof real.linkSync = (from, to) => {
    real.linkSync(from, to);
    const { run } = afterLink;
    afterLink.run = null;
    run?.();
  };
  return { ...real, linkSync };
});

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const RUNTIME = resolve(import.meta.dirname, '..');

/** The start of every child: the module under test, a line per event on stdout and a wait for stdin. */
const CHILD_HEAD = `
const { appendFileSync, closeSync, existsSync, openSync, rmSync } = require('node:fs');
const { spawn } = require('node:child_process');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
require(require.resolve('tsx/esm/api', { paths: [${JSON.stringify(RUNTIME)}] })).register();
const say = (word) => process.stdout.write(word + '\\n');
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const load = () => import(pathToFileURL(${JSON.stringify(join(RUNTIME, 'factory', 'factory-state.ts'))}).href);
`;

/** Asks once, says what it got and keeps the lock until stdin closes. */
const HOLD = `${CHILD_HEAD}
(async () => {
  const { acquireFactoryLock } = await load();
  const got = acquireFactoryLock(process.argv[1]);
  say(got.ok ? 'got' : got.reason);
  process.stdin.on('end', () => { if (got.ok) got.value.release(); process.exit(0); }).resume();
})();`;

/** Takes the lock, then starts a child of its own that asks for the same lock. */
const HOLD_WITH_CHILD = `${CHILD_HEAD}
(async () => {
  const { acquireFactoryLock } = await load();
  const got = acquireFactoryLock(process.argv[1]);
  say(got.ok ? 'got' : got.reason);
  // It shares this process's stdout and waits on a file, not on stdin, so it outlives a kill of its parent.
  spawn(process.execPath, ['-e', process.argv[2], process.argv[1], process.argv[3]], { stdio: ['ignore', 'inherit', 'inherit'] });
  setInterval(() => {}, 1000);
})();`;

/** Asks, says 'child:<answer>' and its pid, and leaves once the named file is gone. */
const CHILD_UNTIL_FILE_GONE = `${CHILD_HEAD}
(async () => {
  const { acquireFactoryLock } = await load();
  const got = acquireFactoryLock(process.argv[1]);
  say('child:' + (got.ok ? 'got' : got.reason));
  while (existsSync(process.argv[2])) await wait(20);
  if (got.ok) got.value.release();
  say('child:gone');
})();`;

/** Takes and gives back the lock many times, and proves with an exclusive file that nobody else is inside. */
const CHURN = `${CHILD_HEAD}
(async () => {
  const { acquireFactoryLock } = await load();
  say('ready');
  while (!existsSync(process.argv[2])) await wait(5);
  let wins = 0;
  const until = Date.now() + 60_000;
  while (wins < 5 && Date.now() < until) {
    const got = acquireFactoryLock(process.argv[1]);
    if (!got.ok) { await wait(2); continue; }
    const inside = process.argv[2] + '.inside';
    try { closeSync(openSync(inside, 'wx')); } catch { say('overlap'); process.exit(1); }
    await wait(2);
    rmSync(inside);
    got.value.release();
    wins += 1;
  }
  say('wins:' + wins);
})();`;

const started: ChildProcess[] = [];

afterEach(() => {
  for (const child of started.splice(0)) child.kill('SIGKILL');
  cleanupTemp();
});

interface Helper {
  child: ChildProcess;
  /** Resolves once stdout holds the word as a line, and fails with the output when the process ends first. */
  line: (word: string | RegExp) => Promise<string>;
  ended: Promise<void>;
}

function helper(command: string, args: string[]): Helper {
  const child = spawn(command, args, { cwd: RUNTIME, stdio: ['pipe', 'pipe', 'pipe'] });
  started.push(child);
  let out = '';
  let err = '';
  child.stdout.on('data', (chunk: Buffer) => { out += chunk.toString(); });
  child.stderr.on('data', (chunk: Buffer) => { err += chunk.toString(); });
  const ended = new Promise<void>((done) => { child.on('exit', () => done()); });
  const line = async (word: string | RegExp): Promise<string> => {
    const until = Date.now() + 60_000;
    while (Date.now() < until) {
      const found = out.split('\n').slice(0, -1).find((entry) => (typeof word === 'string' ? entry === word : word.test(entry)));
      if (found !== undefined) return found;
      await new Promise((done) => setTimeout(done, 10));
    }
    throw new Error(`no line ${String(word)} in: ${out} ${err}`);
  };
  return { child, line, ended };
}

function node(script: string, ...args: string[]): Helper {
  return helper(process.execPath, ['-e', script, ...args]);
}

/** A process whose parent is a shell, so the lock's holder is never its parent. */
function stranger(lock: string): Helper {
  return helper('/bin/sh', ['-c', '"$0" -e "$1" "$2"; exit $?', process.execPath, HOLD, lock]);
}

// ───────────────────────────────────────────────────────────────────
// 2. PATHS AND FILES
// ───────────────────────────────────────────────────────────────────

describe('paths and files', () => {
  it('names each path under the state folder', () => {
    const paths = factoryPaths('/state/factory/acme/widgets');
    expect(paths).toEqual({
      root: '/state/factory/acme/widgets',
      profile: '/state/factory/acme/widgets/profile.json',
      clone: '/state/factory/acme/widgets/clone',
      botsState: '/state/factory/acme/widgets/bots-state',
      lock: '/state/factory/acme/widgets/lock',
      heartbeat: '/state/factory/acme/widgets/heartbeat.json',
      items: '/state/factory/acme/widgets/items',
      days: '/state/factory/acme/widgets/days',
      jobs: '/state/factory/acme/widgets/jobs',
      reviews: '/state/factory/acme/widgets/reviews',
      job: '/state/factory/acme/widgets/job',
      currentJob: '/state/factory/acme/widgets/job/current.json',
      jobInput: '/state/factory/acme/widgets/job/input',
      gitBaseline: '/state/factory/acme/widgets/git-baseline.json',
      trees: '/state/factory/acme/widgets/trees',
      evidence: '/state/factory/acme/widgets/evidence',
      packages: '/state/factory/acme/widgets/packages',
      standards: '/state/factory/acme/widgets/standards.json',
    });
    expect(itemFile(paths, 'github-12')).toBe('/state/factory/acme/widgets/items/github-12.json');
    expect(jobFile(paths, 'run-1')).toBe('/state/factory/acme/widgets/jobs/run-1.json');
  });

  it('names the places of bot trees, design evidence, merge-base packages and the last standards checks', () => {
    expect(factoryPaths('/state')).toMatchObject({
      trees: '/state/trees',
      evidence: '/state/evidence',
      packages: '/state/packages',
      standards: '/state/standards.json',
    });
  });

  it('names one review record per item and head, and refuses a name that would leave its folder', () => {
    const paths = factoryPaths('/state');
    const head = 'a'.repeat(40);
    expect(reviewFile(paths, 'pr-7', head)).toBe(`/state/reviews/pr-7-${head}.json`);
    expect(() => reviewFile(paths, '../pr-7', head)).toThrow('item-id-invalid');
    expect(() => reviewFile(paths, 'pr-7', 'main')).toThrow('head-invalid');
    expect(() => reviewFile(paths, 'pr-7', `${head}/..`)).toThrow('head-invalid');
  });

  it('refuses an id that would leave its folder', () => {
    const paths = factoryPaths('/state');
    expect(() => itemFile(paths, '../profile')).toThrow('item-id-invalid');
    expect(() => jobFile(paths, 'a/b')).toThrow('job-id-invalid');
  });

  it('writes a record owner-only, replaces it whole and leaves no temporary file', () => {
    const root = tempDir();
    const path = join(root, 'jobs', 'run-1.json');
    writeStateFile(path, { step: 'checked', text: 'a much longer first value' });
    writeStateFile(path, { step: 'pushed' });
    expect(readFactoryJson(path)).toEqual({ ok: true, value: { step: 'pushed' } });
    expect(statSync(path).mode & 0o777).toBe(0o600);
    expect(statSync(join(root, 'jobs')).mode & 0o777).toBe(0o700);
    expect(readdirSync(join(root, 'jobs'))).toEqual(['run-1.json']);
  });

  it('tells a missing file from one that is no JSON', () => {
    const root = tempDir();
    writeFileSync(join(root, 'half.json'), '{"step": ');
    expect(readFactoryJson(join(root, 'none.json'))).toMatchObject({ ok: false, reason: 'missing' });
    expect(readFactoryJson(join(root, 'half.json'))).toMatchObject({ ok: false, reason: 'unreadable' });
    expect(readFactoryJson(root)).toMatchObject({ ok: false, reason: 'unreadable' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. LOCK
// ───────────────────────────────────────────────────────────────────

describe('lock', () => {
  it('names its holder by pid and start time, refuses a second ask and is free after the release', () => {
    const lock = join(tempDir(), 'lock');
    const first = acquireFactoryLock(lock);
    if (!first.ok) throw new Error(first.reason);
    const files = readdirSync(lock);
    expect(files).toHaveLength(1);
    const record = JSON.parse(readFileSync(join(lock, files[0]), 'utf8')) as { holders: Array<{ pid: number; startToken: string }> };
    expect(record.holders).toEqual([{ pid: process.pid, startToken: expect.stringMatching(/\d{4}$/) }]);
    expect(statSync(join(lock, files[0])).mode & 0o777).toBe(0o600);

    expect(acquireFactoryLock(lock)).toMatchObject({ ok: false, reason: 'locked', detail: expect.stringContaining(String(process.pid)) });
    first.value.release();
    first.value.release();
    const second = acquireFactoryLock(lock);
    expect(second.ok).toBe(true);
    if (second.ok) second.value.release();
  });

  it('gives one of two starts at once the lock and never lets two be inside', async () => {
    const lock = join(tempDir(), 'lock');
    const go = join(tempDir(), 'go');
    // A dead holder first, so the starts also race for the takeover.
    const dead = node(HOLD, lock);
    await dead.line('got');
    dead.child.kill('SIGKILL');
    await dead.ended;
    // One shell above each, so no start is the child of another one.
    const starts = Array.from({ length: 4 }, () => helper('/bin/sh', ['-c', '"$0" -e "$1" "$2" "$3"; exit $?', process.execPath, CHURN, lock, go]));
    await Promise.all(starts.map((start) => start.line('ready')));
    writeFileSync(go, '');
    const ends = await Promise.all(starts.map((start) => start.line(/^(wins:|overlap)/)));
    expect(ends).toEqual(['wins:5', 'wins:5', 'wins:5', 'wins:5']);
    expect(readdirSync(lock)).toHaveLength(1);
  });

  it('refuses a stranger and lets a child of the holder in beside it', async () => {
    const lock = join(tempDir(), 'lock');
    const own = acquireFactoryLock(lock);
    expect(own.ok).toBe(true);
    const other = stranger(lock);
    expect(await other.line(/./)).toBe('locked');

    const child = node(HOLD, lock);
    expect(await child.line(/./)).toBe('got');
    // The first child is at work now, so a second one would do the same work beside it.
    const second = node(HOLD, lock);
    expect(await second.line(/./)).toBe('locked');

    // The child's release leaves the holder's own entry, so the stranger still waits.
    child.child.stdin?.end();
    await child.ended;
    expect(await stranger(lock).line(/./)).toBe('locked');
    if (own.ok) own.value.release();
    expect(await stranger(lock).line(/./)).toBe('got');
  });

  it('is held by a child whose parent lets go in the moment the child joins', () => {
    const lock = join(tempDir(), 'lock');
    mkdirSync(lock, { recursive: true });
    const parent = { pid: process.ppid, startToken: null };
    writeFileSync(join(lock, '1.json'), JSON.stringify({ holders: [parent] }));
    afterLink.run = () => {
      const joined = JSON.parse(readFileSync(join(lock, '2.json'), 'utf8')) as { holders: Array<{ pid: number }> };
      const left = joined.holders.filter((holder) => holder.pid !== parent.pid);
      writeFileSync(join(lock, '3.json'), JSON.stringify({ holders: left }));
      rmSync(join(lock, '1.json'));
      rmSync(join(lock, '2.json'));
    };
    const got = acquireFactoryLock(lock);
    expect(got.ok).toBe(true);
    expect(acquireFactoryLock(lock)).toMatchObject({ ok: false, reason: 'locked' });
    if (got.ok) got.value.release();
    expect(readdirSync(lock)).toEqual(['4.json']);
  });

  it('loses to a newer list when it was so slow that its own number was free again', () => {
    const lock = join(tempDir(), 'lock');
    const other = { holders: [{ pid: 1, startToken: null }] };
    afterLink.run = () => writeFileSync(join(lock, '3.json'), JSON.stringify(other));
    expect(acquireFactoryLock(lock)).toEqual({ ok: false, reason: 'locked', detail: 'held by pid 1' });
    expect(readdirSync(lock)).toEqual(['3.json']);
  });

  it('stays held by a living child after its parent died, and is taken over after the child', async () => {
    const lock = join(tempDir(), 'lock');
    const keep = join(tempDir(), 'keep');
    writeFileSync(keep, '');
    const parent = node(HOLD_WITH_CHILD, lock, CHILD_UNTIL_FILE_GONE, keep);
    await parent.line('got');
    await parent.line('child:got');
    parent.child.kill('SIGKILL');
    await parent.ended;
    expect(acquireFactoryLock(lock)).toMatchObject({ ok: false, reason: 'locked' });

    rmSync(keep);
    await parent.line('child:gone');
    const taken = acquireFactoryLock(lock);
    expect(taken.ok).toBe(true);
    if (taken.ok) taken.value.release();
  });

  it('takes over from a dead holder', async () => {
    const lock = join(tempDir(), 'lock');
    const dead = node(HOLD, lock);
    await dead.line('got');
    expect(acquireFactoryLock(lock)).toMatchObject({ ok: false, reason: 'locked' });
    dead.child.kill('SIGKILL');
    await dead.ended;
    const taken = acquireFactoryLock(lock);
    expect(taken.ok).toBe(true);
    if (taken.ok) taken.value.release();
  });

  it('does not take a living process under a reused pid for the holder', () => {
    const lock = join(tempDir(), 'lock');
    mkdirSync(lock, { recursive: true });
    writeFileSync(join(lock, '1.json'), JSON.stringify({ holders: [{ pid: process.pid, startToken: 'Thu Jan 1 00:00:00 1970' }] }));
    const taken = acquireFactoryLock(lock);
    expect(taken.ok).toBe(true);
    if (taken.ok) taken.value.release();
  });

  it('stays closed and names the file when the lock cannot be read', () => {
    const lock = join(tempDir(), 'lock');
    mkdirSync(lock, { recursive: true });
    writeFileSync(join(lock, '1.json'), '');
    expect(acquireFactoryLock(lock)).toMatchObject({ ok: false, reason: 'locked', detail: expect.stringContaining(join(lock, '1.json')) });
    expect(existsSync(join(lock, '1.json'))).toBe(true);
  });
});
