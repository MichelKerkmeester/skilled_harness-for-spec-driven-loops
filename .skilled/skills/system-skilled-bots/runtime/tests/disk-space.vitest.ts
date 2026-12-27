// ───────────────────────────────────────────────────────────────────
// MODULE: Disk Space Tests
// ───────────────────────────────────────────────────────────────────
//
// A finished bot copy is handed to the reaper by name, and only then: a copy
// with an open question, a live lease, unmerged work or no bot run record at
// all stays. The daily stamp holds the clean-up to once a day unless the
// disk is low, unreadable free space never refuses a run, and a low disk
// refuses a run that wants a copy before the copy is made.

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { CLEANUP_STAMP_FILE, cleanFinishedCopies, diskSpaceLow, listKeptTrees, prepareWorktreeDisk } from '../lib/disk-space.js';
import { needsYouExpiry, writeNeedsYouItem } from '../lib/needs-you.js';
import { defaultRepoConfig, parseRepoConfig } from '../lib/repo-config.js';
import { AWAITING_DECISION, readRunRecord, writeRunRecord } from '../lib/run-record.js';
import { runBot } from '../lib/runner.js';
import { identityStatePaths } from '../lib/state-root.js';
import { BOTS_CLI, IDENTITY, botWorld } from './runner-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { NeedsYouItem } from '../lib/needs-you.js';
import type { RunRecord } from '../lib/run-record.js';

afterEach(cleanupTemp);

const GB = 1024 ** 3;
const DAY_MS = 24 * 60 * 60 * 1000;

function git(cwd: string, env: NodeJS.ProcessEnv, args: string[]): string {
  return execFileSync('git', args, { cwd, env, encoding: 'utf8' });
}

/** One kept record for a copy, in the shape the runner writes at a run's end. */
function keptRecord(input: { botId: string; runId: string; path: string; branch: string; keptReason: string; awaiting?: boolean }): RunRecord {
  return {
    schemaVersion: 1,
    identity: { repository: IDENTITY, repositoryPath: '/work/acme/tool', botId: input.botId, runId: input.runId, definitionDigest: 'sha256:abc123' },
    request: { requestId: `req-${input.runId}`, leaseNonce: 'nonce-1', resultEventId: 'evt-1', firedSlot: '2026-11-23T09:00:00Z' },
    dispatch: { source: 'launchd', scheduledAt: '2026-11-23T09:00:00Z', dispatchedAt: '2026-11-23T09:00:04Z', latenessSeconds: 4, latenessClass: 'on-time', skippedSlots: null },
    budget: { declared: { maxIterations: 6, maxDurationMinutes: 120, timeoutSeconds: 900 }, measured: { iterations: 3, elapsedMinutes: 12.5, costUsd: null, costSource: null } },
    posture: { isolation: 'worktree', sandbox: 'workspace-write', executorKind: 'cli-codex', model: null, apps: [] },
    exit: input.awaiting === true
      ? { reason: AWAITING_DECISION, class: 'operator', needsYouItemId: input.runId }
      : { reason: 'converged', class: null, needsYouItemId: null },
    evidence: {
      runFolder: '/tmp/run',
      ledgerDir: null,
      receiptDir: null,
      observabilityStream: null,
      worktreePath: realpathSync(input.path),
      branch: input.branch,
      worktree: { postureSource: 'definition', baseCommit: 'abc123', links: [], createdDirs: [], setupMs: 1, disposition: 'kept', keptReason: input.keptReason, detail: null },
    },
    delivery: [],
  };
}

interface World {
  repo: string;
  base: string;
  stateRoot: string;
  env: NodeJS.ProcessEnv;
  paths: Record<string, string>;
}

/** A repo with one copy per keep reason, each aged so only its own rule holds it. */
function makeWorld(): World {
  const repo = tempDir('disk-repo-');
  const base = tempDir('disk-base-');
  const home = tempDir('disk-home-');
  const stateRoot = tempDir('disk-state-');
  const env: NodeJS.ProcessEnv = { ...process.env, HOME: home, GIT_CONFIG_NOSYSTEM: '1', SPECKIT_WORKTREE_BASE: base };
  const nohooks = join(repo, '.nohooks');
  mkdirSync(nohooks, { recursive: true });
  git(repo, env, ['init', '-q']);
  git(repo, env, ['config', 'core.hooksPath', nohooks]);
  git(repo, env, ['config', 'user.email', 't@t.t']);
  git(repo, env, ['config', 'user.name', 't']);
  writeFileSync(join(repo, 'README'), 'readme\n');
  git(repo, env, ['add', 'README']);
  git(repo, env, ['commit', '-q', '-m', 'init']);

  const paths: Record<string, string> = {};
  const addCopy = (folder: string, branch: string): string => {
    const path = join(base, folder);
    git(repo, env, ['worktree', 'add', '-q', '-b', branch, path, 'HEAD']);
    paths[folder] = path;
    return path;
  };
  const age = (folder: string): void => {
    const old = new Date('2020-01-01T00:00:00Z');
    const admin = join(repo, '.git', 'worktrees', folder);
    for (const file of [join(repo, '.git', 'logs', 'refs', 'heads', 'worktrees', folder), join(admin, 'logs', 'HEAD'), join(admin, 'index')]) {
      if (existsSync(file)) utimesSync(file, old, old);
    }
  };

  const alpha = addCopy('001-bot-alpha', 'worktrees/001-bot-alpha');
  const beta = addCopy('002-bot-beta', 'worktrees/002-bot-beta');
  writeFileSync(join(beta, 'unmerged.txt'), 'work\n');
  git(beta, env, ['add', 'unmerged.txt']);
  git(beta, env, ['commit', '-q', '-m', 'unmerged work']);
  const gamma = addCopy('003-bot-gamma', 'worktrees/003-bot-gamma');
  const delta = addCopy('004-bot-delta', 'worktrees/004-bot-delta');
  const person = addCopy('005-personal', 'worktrees/005-personal');
  void person;
  for (const folder of Object.keys(paths)) age(folder);

  const records = identityStatePaths(stateRoot, IDENTITY).records;
  mkdirSync(records, { recursive: true });
  const put = (record: RunRecord): void => {
    const written = writeRunRecord(stateRoot, record);
    if (!written.ok) throw new Error(written.reason);
  };
  put(keptRecord({ botId: 'alpha', runId: 'run-alpha', path: alpha, branch: 'worktrees/001-bot-alpha', keptReason: 'dirty' }));
  put(keptRecord({ botId: 'beta', runId: 'run-beta', path: beta, branch: 'worktrees/002-bot-beta', keptReason: 'unmerged' }));
  put(keptRecord({ botId: 'gamma', runId: 'run-gamma', path: gamma, branch: 'worktrees/003-bot-gamma', keptReason: 'awaiting-decision', awaiting: true }));
  put(keptRecord({ botId: 'delta', runId: 'run-delta', path: delta, branch: 'worktrees/004-bot-delta', keptReason: 'dirty' }));

  const now = new Date();
  const item: NeedsYouItem = {
    id: 'run-gamma',
    runId: 'run-gamma',
    botId: 'gamma',
    identity: IDENTITY,
    question: 'Which way?',
    options: ['a', 'b'],
    createdAt: now.toISOString(),
    expiresAt: needsYouExpiry(now, 7),
    evidence: [],
    prompt: 'prompt',
    specFolder: null,
    answer: null,
    resumeRequestId: null,
  };
  const itemWritten = writeNeedsYouItem(stateRoot, item);
  if (!itemWritten.ok) throw new Error(itemWritten.reason);

  const leases = identityStatePaths(stateRoot, IDENTITY).leases;
  mkdirSync(leases, { recursive: true });
  writeFileSync(join(leases, 'delta.lock'), `${JSON.stringify({
    owner_pid: process.pid,
    started_at_iso: now.toISOString(),
    ttl_ms: 600_000,
    last_heartbeat_iso: now.toISOString(),
    packet_id: `system-skilled-bots|${IDENTITY.toLowerCase()}|delta|-`,
    runtime_kind: 'main',
    owner_kind: 'process',
  })}\n`);

  return { repo, base, stateRoot, env, paths };
}

function cleanupInput(world: World, extra: {
  freeBytesAt?: (folder: string) => number | null;
  now?: Date;
  currentRunId?: string;
  currentLeaseNonce?: string | null;
  resumedRunId?: string | null;
  reapTimeoutMs?: number;
  reaperScript?: string;
} = {}) {
  return {
    checkoutRoot: world.repo,
    skilledTree: world.repo,
    stateRoot: world.stateRoot,
    identity: IDENTITY,
    config: { minFreeDiskGb: 5 },
    env: world.env,
    freeBytesAt: extra.freeBytesAt ?? (() => 100 * GB),
    ...(extra.now !== undefined ? { now: extra.now } : {}),
    ...(extra.currentRunId !== undefined ? { currentRunId: extra.currentRunId } : {}),
    ...(extra.currentLeaseNonce !== undefined ? { currentLeaseNonce: extra.currentLeaseNonce } : {}),
    ...(extra.resumedRunId !== undefined ? { resumedRunId: extra.resumedRunId } : {}),
    ...(extra.reapTimeoutMs !== undefined ? { reapTimeoutMs: extra.reapTimeoutMs } : {}),
    ...(extra.reaperScript !== undefined ? { reaperScript: extra.reaperScript } : {}),
  };
}

/** The copies a capture reap seam was handed, in call order. */
function captureReap(world: World, extra: Parameters<typeof cleanupInput>[1] = {}): { named: string[]; calls: string[][]; result: ReturnType<typeof cleanFinishedCopies> } {
  const named: string[] = [];
  const calls: string[][] = [];
  const result = cleanFinishedCopies({
    ...cleanupInput(world, extra),
    reap: (paths: readonly string[]) => { calls.push([...paths]); named.push(...paths); },
  });
  return { named, calls, result };
}

/** One needs-you item for a run, open or answered as asked. */
function putItem(world: World, runId: string, botId: string, answered: boolean): void {
  const now = new Date();
  const item: NeedsYouItem = {
    id: runId,
    runId,
    botId,
    identity: IDENTITY,
    question: 'Which way?',
    options: ['a', 'b'],
    createdAt: now.toISOString(),
    expiresAt: needsYouExpiry(now, 7),
    evidence: [],
    prompt: 'prompt',
    specFolder: null,
    answer: answered ? { text: 'a', answeredAt: now.toISOString(), by: 'tester' } : null,
    resumeRequestId: answered ? `req-${runId}` : null,
  };
  const written = writeNeedsYouItem(world.stateRoot, item);
  if (!written.ok) throw new Error(written.reason);
}

/** A live lease side file naming one run and its copy. */
function putSideLease(world: World, input: { file: string; botId: string; runId: string; nonce: string; path: string; branch: string }): void {
  const leases = identityStatePaths(world.stateRoot, IDENTITY).leases;
  mkdirSync(leases, { recursive: true });
  writeFileSync(join(leases, input.file), `${JSON.stringify({
    ownerPid: process.pid,
    acquireNonce: input.nonce,
    seed: { botId: input.botId, runId: input.runId, evidence: { branch: input.branch, worktreePath: realpathSync(input.path) } },
  })}\n`);
}

/** The bot lock file paired with a lease side file. */
function putBotLock(world: World, input: { file: string; botId: string; nonce: string }): void {
  const leases = identityStatePaths(world.stateRoot, IDENTITY).leases;
  mkdirSync(leases, { recursive: true });
  const now = new Date().toISOString();
  writeFileSync(join(leases, input.file), `${JSON.stringify({
    owner_pid: process.pid,
    started_at_iso: now,
    ttl_ms: 600_000,
    last_heartbeat_iso: now,
    packet_id: `system-skilled-bots|${IDENTITY.toLowerCase()}|${input.botId}|-`,
    runtime_kind: 'main',
    owner_kind: 'process',
    acquire_nonce: input.nonce,
  })}\n`);
}

/** A second kept record naming the alpha copy, as a resume run killed on the same tree would leave. */
function putSecondAlphaRecord(world: World): void {
  const written = writeRunRecord(world.stateRoot, keptRecord({
    botId: 'alpha',
    runId: 'run-alpha2',
    path: world.paths['001-bot-alpha'] as string,
    branch: 'worktrees/001-bot-alpha',
    keptReason: 'dirty',
  }));
  if (!written.ok) throw new Error(written.reason);
}

/** A finished copy of one bot, untouched for years, with the record that kept it. */
function putAgedCopy(repo: string, base: string, stateRoot: string, env: NodeJS.ProcessEnv, botId: string, folder: string): string {
  const path = join(base, folder);
  const branch = `worktrees/${folder}`;
  git(repo, env, ['worktree', 'add', '-q', '-b', branch, path, 'HEAD']);
  const old = new Date('2020-01-01T00:00:00Z');
  const admin = join(repo, '.git', 'worktrees', folder);
  for (const file of [join(repo, '.git', 'logs', 'refs', 'heads', 'worktrees', folder), join(admin, 'logs', 'HEAD'), join(admin, 'index')]) {
    if (existsSync(file)) utimesSync(file, old, old);
  }
  const written = writeRunRecord(stateRoot, keptRecord({ botId, runId: `run-${botId}`, path, branch, keptReason: 'dirty' }));
  if (!written.ok) throw new Error(written.reason);
  return path;
}

describe('the daily clean-up', () => {
  it('removes only the finished copy and keeps the questioned, leased, unmerged and personal ones', () => {
    const world = makeWorld();
    const result = cleanFinishedCopies(cleanupInput(world));
    expect(result.attempted).toBe(true);
    expect(existsSync(world.paths['001-bot-alpha'])).toBe(false);
    expect(existsSync(world.paths['002-bot-beta'])).toBe(true);
    expect(existsSync(world.paths['003-bot-gamma'])).toBe(true);
    expect(existsSync(world.paths['004-bot-delta'])).toBe(true);
    expect(existsSync(world.paths['005-personal'])).toBe(true);
  });

  it('holds to once a day by its stamp, then runs again once the stamp is old', () => {
    const world = makeWorld();
    cleanFinishedCopies(cleanupInput(world));
    const zeta = putAgedCopy(world.repo, world.base, world.stateRoot, world.env, 'zeta', '006-bot-zeta');

    const held = cleanFinishedCopies(cleanupInput(world));
    expect(held.attempted).toBe(false);
    expect(existsSync(zeta)).toBe(true);

    const stamp = join(identityStatePaths(world.stateRoot, IDENTITY).base, CLEANUP_STAMP_FILE);
    const yesterday = new Date(Date.now() - 25 * 60 * 60 * 1000);
    utimesSync(stamp, yesterday, yesterday);
    const again = cleanFinishedCopies(cleanupInput(world));
    expect(again.attempted).toBe(true);
    expect(existsSync(zeta)).toBe(false);
  });

  it('runs despite a fresh stamp when the disk is low', () => {
    const world = makeWorld();
    writeFileSync(join(identityStatePaths(world.stateRoot, IDENTITY).base, CLEANUP_STAMP_FILE), new Date().toISOString());
    const result = cleanFinishedCopies(cleanupInput(world, { freeBytesAt: () => 0 }));
    expect(result.attempted).toBe(true);
    expect(existsSync(world.paths['001-bot-alpha'])).toBe(false);
  });

  it('names no copy when a needs-you item does not read', () => {
    const world = makeWorld();
    const folder = identityStatePaths(world.stateRoot, IDENTITY).needsYou;
    writeFileSync(join(folder, 'run-broken.json'), 'not json\n');
    const named: string[] = [];
    const result = cleanFinishedCopies({
      ...cleanupInput(world),
      reap: (paths: readonly string[]) => { named.push(...paths); },
    });
    expect(result.attempted).toBe(true);
    expect(named).toEqual([]);
    expect(existsSync(world.paths['001-bot-alpha'])).toBe(true);
  });

  it('lets only one of two runs at once clean up, by stale stamp and by low disk', () => {
    for (const low of [false, true]) {
      const world = makeWorld();
      if (low) writeFileSync(join(identityStatePaths(world.stateRoot, IDENTITY).base, CLEANUP_STAMP_FILE), new Date().toISOString());
      const calls: string[][] = [];
      const inner: { current: ReturnType<typeof cleanFinishedCopies> | null } = { current: null };
      let entered = false;
      const input = {
        ...cleanupInput(world, {
          freeBytesAt: () => {
            if (!entered) {
              entered = true;
              inner.current = cleanFinishedCopies(input);
            }
            return low ? 0 : 100 * GB;
          },
        }),
        reap: (paths: readonly string[]) => { calls.push([...paths]); },
      };
      const outer = cleanFinishedCopies(input);
      expect(outer.attempted).toBe(true);
      expect(inner.current?.attempted).toBe(false);
      expect(inner.current?.paths).toEqual([]);
      expect(calls).toHaveLength(1);
      expect(calls[0]).toContain(world.paths['001-bot-alpha']);
    }
  });

  it('stands down while a live cleanup lock stands, and takes over a dead owner one', () => {
    const world = makeWorld();
    const lockPath = join(identityStatePaths(world.stateRoot, IDENTITY).base, 'worktree-cleanup.lock');
    writeFileSync(lockPath, `${JSON.stringify({ pid: process.pid, nonce: 'other-nonce', token: null, startedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString() })}\n`);
    const held = captureReap(world);
    expect(held.result.attempted).toBe(false);
    expect(held.named).toEqual([]);
    expect(existsSync(world.paths['001-bot-alpha'])).toBe(true);

    const dead = spawnSync(process.execPath, ['-e', '']);
    if (dead.pid === undefined) throw new Error('no dead pid');
    writeFileSync(lockPath, `${JSON.stringify({ pid: dead.pid, nonce: 'dead-nonce', token: null, startedAt: new Date().toISOString() })}\n`);
    const taken = captureReap(world);
    expect(taken.result.attempted).toBe(true);
    expect(taken.named).toContain(world.paths['001-bot-alpha']);
    expect(existsSync(lockPath)).toBe(false);
  });

  it('holds a copy by an open item of any record that names it, not only the newest', () => {
    const world = makeWorld();
    putSecondAlphaRecord(world);
    putItem(world, 'run-alpha', 'alpha', false);
    const { named } = captureReap(world);
    expect(named).not.toContain(world.paths['001-bot-alpha']);
  });

  it('holds a copy by an answered item of the run that parked it', () => {
    const world = makeWorld();
    putItem(world, 'run-alpha', 'alpha', true);
    const { named } = captureReap(world);
    expect(named).not.toContain(world.paths['001-bot-alpha']);
  });

  it('names nothing when a later run record does not read', () => {
    const world = makeWorld();
    putSecondAlphaRecord(world);
    putItem(world, 'run-alpha2', 'alpha', false);
    const records = identityStatePaths(world.stateRoot, IDENTITY).records;
    writeFileSync(join(records, 'run-alpha2.json'), 'not json\n');
    const { named, result } = captureReap(world);
    expect(result.attempted).toBe(true);
    expect(named).toEqual([]);
    expect(existsSync(world.paths['001-bot-alpha'])).toBe(true);
  });

  it('names nothing when a record names a copy only in part', () => {
    const world = makeWorld();
    const records = identityStatePaths(world.stateRoot, IDENTITY).records;
    const source = JSON.parse(readFileSync(join(records, 'run-alpha.json'), 'utf8')) as { identity: { runId: string }; evidence: { branch: string } };
    source.identity.runId = 'run-partial';
    source.evidence.branch = '';
    writeFileSync(join(records, 'run-partial.json'), `${JSON.stringify(source)}\n`);
    const { named } = captureReap(world);
    expect(named).toEqual([]);
  });

  it('holds a copy by the question of a record that never says what became of it', () => {
    for (const drop of ['null', 'absent']) {
      const world = makeWorld();
      const records = identityStatePaths(world.stateRoot, IDENTITY).records;
      const source = JSON.parse(readFileSync(join(records, 'run-alpha.json'), 'utf8')) as { identity: { runId: string }; evidence: { worktree?: unknown } };
      source.identity.runId = 'run-alpha2';
      if (drop === 'null') source.evidence.worktree = null;
      else delete source.evidence.worktree;
      writeFileSync(join(records, 'run-alpha2.json'), `${JSON.stringify(source)}\n`);
      expect(captureReap(world).named).toContain(world.paths['001-bot-alpha']);
      rmSync(join(identityStatePaths(world.stateRoot, IDENTITY).base, CLEANUP_STAMP_FILE));
      putItem(world, 'run-alpha2', 'alpha', false);
      const { named, result } = captureReap(world);
      expect(result.attempted).toBe(true);
      expect(named).not.toContain(world.paths['001-bot-alpha']);
    }
  });

  it('names nothing when a record names another run or its file name is no run id', () => {
    for (const file of ['run-other.json', 'bad..name.json']) {
      const world = makeWorld();
      const records = identityStatePaths(world.stateRoot, IDENTITY).records;
      writeFileSync(join(records, file), readFileSync(join(records, 'run-alpha.json'), 'utf8'));
      const { named, result } = captureReap(world);
      expect(result.attempted).toBe(true);
      expect(named).toEqual([]);
      expect(listKeptTrees({ checkoutRoot: world.repo, stateRoot: world.stateRoot, identity: IDENTITY, env: world.env })).toBeNull();
    }
  });

  it('passes over a stray file in the leases folder and stops at a lease that does not read', () => {
    const world = makeWorld();
    const leases = identityStatePaths(world.stateRoot, IDENTITY).leases;
    writeFileSync(join(leases, 'alpha.lock.tmp.123.456'), '{"owner_pid":');
    expect(captureReap(world).named).toContain(world.paths['001-bot-alpha']);
    rmSync(join(identityStatePaths(world.stateRoot, IDENTITY).base, CLEANUP_STAMP_FILE));
    writeFileSync(join(leases, 'alpha.lock'), '{"owner_pid":');
    const { named, result } = captureReap(world);
    expect(result.attempted).toBe(true);
    expect(named).toEqual([]);
  });

  it('cleans up for each repository of one state root on the same day', () => {
    const world = makeWorld();
    expect(cleanFinishedCopies({ ...cleanupInput(world), identity: 'acme/other' }).attempted).toBe(true);
    expect(captureReap(world).named).toContain(world.paths['001-bot-alpha']);
  });

  it('judges another copy on the next run when the first one uses up the time', () => {
    const world = makeWorld();
    putAgedCopy(world.repo, world.base, world.stateRoot, world.env, 'zeta', '006-bot-zeta');
    const script = join(tempDir('disk-reaper-'), 'reaper.sh');
    const seen = `${script}.seen`;
    writeFileSync(script, `printf '%s\\n' "$2" >> '${seen}'\nexec sleep 30\n`);
    // One millisecond apart, so the live lease still holds its copy in the second
    // run. With the lease gone the two runs would pick from different sets.
    const start = Date.now();
    for (const later of [0, 1]) {
      cleanFinishedCopies(cleanupInput(world, { reaperScript: script, reapTimeoutMs: 1_000, now: new Date(start + later), freeBytesAt: () => 0 }));
    }
    const judged = readFileSync(seen, 'utf8').trim().split('\n');
    expect(judged).toHaveLength(2);
    expect(new Set(judged).size).toBe(2);
  });

  it('still skips a record that names no copy at all', () => {
    const world = makeWorld();
    const record = keptRecord({ botId: 'alpha', runId: 'run-nowt', path: world.paths['001-bot-alpha'] as string, branch: 'worktrees/001-bot-alpha', keptReason: 'dirty' });
    record.evidence = { ...record.evidence, worktree: null, worktreePath: null, branch: null };
    const written = writeRunRecord(world.stateRoot, record);
    if (!written.ok) throw new Error(written.reason);
    const { named } = captureReap(world);
    expect(named).toContain(world.paths['001-bot-alpha']);
  });

  it('holds a copy by a live run lease side file', () => {
    const world = makeWorld();
    putSideLease(world, {
      file: 'side1.lock.run.json',
      botId: 'alpha',
      runId: 'run-alpha',
      nonce: 'nonce-side',
      path: world.paths['001-bot-alpha'] as string,
      branch: 'worktrees/001-bot-alpha',
    });
    const { named } = captureReap(world);
    expect(named).not.toContain(world.paths['001-bot-alpha']);
  });

  it('offers a finished copy to the reaper when the only live lease is the starting run itself', () => {
    const world = makeWorld();
    putSideLease(world, {
      file: 'self1.lock.run.json',
      botId: 'alpha',
      runId: 'run-self',
      nonce: 'nonce-self',
      path: world.paths['001-bot-alpha'] as string,
      branch: 'worktrees/001-bot-alpha',
    });
    putBotLock(world, { file: 'self1.lock', botId: 'alpha', nonce: 'nonce-self' });
    const { named } = captureReap(world, { currentRunId: 'run-self', currentLeaseNonce: 'nonce-self' });
    expect(named).toContain(world.paths['001-bot-alpha']);
  });

  it('still holds copies for another live run of the same bot', () => {
    const world = makeWorld();
    putSideLease(world, {
      file: 'self1.lock.run.json',
      botId: 'alpha',
      runId: 'run-self',
      nonce: 'nonce-self',
      path: world.paths['001-bot-alpha'] as string,
      branch: 'worktrees/001-bot-alpha',
    });
    putBotLock(world, { file: 'self1.lock', botId: 'alpha', nonce: 'nonce-self' });
    putSideLease(world, {
      file: 'other1.lock.run.json',
      botId: 'alpha',
      runId: 'run-other',
      nonce: 'nonce-other',
      path: world.paths['001-bot-alpha'] as string,
      branch: 'worktrees/001-bot-alpha',
    });
    putBotLock(world, { file: 'other1.lock', botId: 'alpha', nonce: 'nonce-other' });
    const { named } = captureReap(world, { currentRunId: 'run-self', currentLeaseNonce: 'nonce-self' });
    expect(named).not.toContain(world.paths['001-bot-alpha']);
  });

  it('holds the copy this run resumes', () => {
    const world = makeWorld();
    putSideLease(world, {
      file: 'self1.lock.run.json',
      botId: 'alpha',
      runId: 'run-self',
      nonce: 'nonce-self',
      path: world.paths['001-bot-alpha'] as string,
      branch: 'worktrees/001-bot-alpha',
    });
    putBotLock(world, { file: 'self1.lock', botId: 'alpha', nonce: 'nonce-self' });
    const { named } = captureReap(world, { currentRunId: 'run-self', currentLeaseNonce: 'nonce-self', resumedRunId: 'run-alpha' });
    expect(named).not.toContain(world.paths['001-bot-alpha']);
  });

  it('bounds a slow reaper and goes on after the free space check', () => {
    const world = makeWorld();
    const script = join(world.repo, 'slow-reaper.sh');
    const marker = join(world.repo, 'slow-done.txt');
    writeFileSync(script, `#!/bin/sh\nsleep 5\nprintf done > ${marker}\n`);
    const started = Date.now();
    const prepared = prepareWorktreeDisk(cleanupInput(world, { reapTimeoutMs: 100, reaperScript: script }));
    expect(Date.now() - started).toBeLessThan(3_000);
    expect(prepared.attempted).toBe(true);
    expect(prepared.paths).toContain(world.paths['001-bot-alpha']);
    expect(prepared.low).toBe(false);
    expect(existsSync(marker)).toBe(false);
    expect(existsSync(world.paths['001-bot-alpha'])).toBe(true);
  });
});

describe('the free space check', () => {
  it('reads unreadable free space as no refusal', () => {
    expect(diskSpaceLow({ places: ['/one', '/two'], minFreeGb: 5, freeBytesAt: () => null })).toBe(false);
    const world = makeWorld();
    writeFileSync(join(identityStatePaths(world.stateRoot, IDENTITY).base, CLEANUP_STAMP_FILE), new Date().toISOString());
    const prepared = prepareWorktreeDisk(cleanupInput(world, { freeBytesAt: () => null }));
    expect(prepared.low).toBe(false);
  });

  it('refuses before a copy is made when the disk is below the floor', async () => {
    const base = tempDir('bots-wt-base-');
    const world = botWorld({ SPECKIT_WORKTREE_BASE: base });
    const outcome = await runBot(world.input('worktree-posture', { senders: {}, freeBytesAt: () => 1 }));
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'disk-low' });
    expect(readdirSync(base)).toEqual([]);
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.exit).toMatchObject({ reason: 'disk-low', class: 'environment' });
    expect(read.value.record.evidence.worktreePath).toBeNull();
  });

  it('lets a run remove the finished copy of its own bot before it starts', async () => {
    const base = tempDir('bots-wt-base-');
    const world = botWorld({ SPECKIT_WORKTREE_BASE: base });
    // The reaper keeps every copy when it cannot list the processes, and macOS holds lsof here.
    world.env.PATH = `${world.env.PATH}:/usr/sbin`;
    const old = putAgedCopy(world.checkoutRoot, base, world.stateRoot, { ...process.env, GIT_CONFIG_NOSYSTEM: '1' }, 'manual-ok', '001-bot-manual-ok');
    const outcome = await runBot(world.input('manual-ok', { senders: {}, freeBytesAt: () => 100 * GB }));
    expect(outcome.kind).toBe('completed');
    expect(existsSync(old)).toBe(false);
  });

  it('refuses a shared run on a low disk and frees its lease', async () => {
    const world = botWorld();
    const outcome = await runBot(world.input('manual-ok', { senders: {}, freeBytesAt: () => 1 }));
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'disk-low' });
    const again = await runBot(world.input('manual-ok', { senders: {}, freeBytesAt: () => 1 }));
    expect(again).toMatchObject({ kind: 'refused', cause: 'disk-low' });
  });

  it('defaults the floor to 5 GB and refuses a bad floor', () => {
    expect(defaultRepoConfig().minFreeDiskGb).toBe(5);
    expect(parseRepoConfig({ minFreeDiskGb: 9 })).toMatchObject({ ok: true, value: { minFreeDiskGb: 9 } });
    expect(parseRepoConfig({ minFreeDiskGb: 0 })).toMatchObject({ ok: false, reason: 'minFreeDiskGb-invalid' });
    expect(parseRepoConfig({ minFreeDiskGb: '5' })).toMatchObject({ ok: false, reason: 'minFreeDiskGb-invalid' });
  });
});

describe('the list of kept copies', () => {
  it('shows each copy with its size and the reason it stays, and deletes nothing', () => {
    const world = makeWorld();
    const alphaPath = world.paths['001-bot-alpha'] as string;
    writeFileSync(join(alphaPath, 'notes.txt'), 'x'.repeat(64));
    const trees = listKeptTrees({
      checkoutRoot: world.repo,
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      env: world.env,
    });
    expect(trees).not.toBeNull();
    const rows = trees ?? [];
    const alpha = rows.find((tree) => tree.branch === 'worktrees/001-bot-alpha');
    expect(alpha).toBeDefined();
    expect(alpha?.sizeBytes).toBeGreaterThan(64);
    expect(alpha?.reason).toContain('dirty');
    const gamma = rows.find((tree) => tree.branch === 'worktrees/003-bot-gamma');
    expect(gamma?.reason).toContain('run-gamma');
    expect(readFileSync(join(alphaPath, 'notes.txt'), 'utf8')).toHaveLength(64);
  });

  it('answers null instead of an empty list when the copies cannot be read', () => {
    const world = makeWorld();
    expect(listKeptTrees({
      checkoutRoot: tempDir('disk-not-a-repo-'),
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      env: world.env,
    })).toBeNull();
    const records = identityStatePaths(world.stateRoot, IDENTITY).records;
    writeFileSync(join(records, 'run-alpha.json'), 'not json\n');
    expect(listKeptTrees({
      checkoutRoot: world.repo,
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      env: world.env,
    })).toBeNull();
    mkdirSync(join(world.repo, 'bots'), { recursive: true });
    writeFileSync(join(world.repo, 'bots', 'config.json'), `${JSON.stringify({ identity: IDENTITY, stateRoot: world.stateRoot })}\n`);
    const env: NodeJS.ProcessEnv = { ...world.env };
    delete env.SKILLED_BOT_RUN_ID;
    delete env.AI_SESSION_CHILD;
    const refused = spawnSync(process.execPath, [BOTS_CLI, 'host', 'trees', '--repo', world.repo, '--skilled-tree', world.repo], { cwd: world.repo, env, encoding: 'utf8', timeout: 60_000 });
    expect(refused.status).toBe(4);
    expect(refused.stderr).toContain('host-trees-unreadable');
  });

  it('prints the same list through bots host trees and removes nothing', () => {
    const world = makeWorld();
    mkdirSync(join(world.repo, 'bots'), { recursive: true });
    writeFileSync(join(world.repo, 'bots', 'config.json'), `${JSON.stringify({ identity: IDENTITY, stateRoot: world.stateRoot })}\n`);
    const env: NodeJS.ProcessEnv = { ...world.env };
    delete env.SKILLED_BOT_RUN_ID;
    delete env.AI_SESSION_CHILD;
    const base = [BOTS_CLI, 'host', 'trees', '--repo', world.repo, '--skilled-tree', world.repo];
    const plain = spawnSync(process.execPath, base, { cwd: world.repo, env, encoding: 'utf8', timeout: 60_000 });
    expect(plain.status).toBe(0);
    expect(plain.stdout).toContain('worktrees/001-bot-alpha');
    expect(plain.stdout).toContain('dirty');
    const json = spawnSync(process.execPath, [...base, '--json'], { cwd: world.repo, env, encoding: 'utf8', timeout: 60_000 });
    expect(json.status).toBe(0);
    const parsed = JSON.parse(json.stdout) as { trees: Array<{ branch: string; sizeBytes: number; reason: string }> };
    const alpha = parsed.trees.find((tree) => tree.branch === 'worktrees/001-bot-alpha');
    expect(alpha?.sizeBytes).toBeGreaterThan(0);
    expect(alpha?.reason).toContain('dirty');
    expect(existsSync(world.paths['001-bot-alpha'])).toBe(true);
  });
});
