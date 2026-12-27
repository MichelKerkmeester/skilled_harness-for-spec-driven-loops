// ───────────────────────────────────────────────────────────────────
// MODULE: Factory State
// ───────────────────────────────────────────────────────────────────
//
// The state folder of one repository's factory: its paths, how a record is
// read and the lock that lets one process work on the repository at a time.
// Records are written with `writeStateFile` of the bots runtime, which
// replaces a file whole, so a kill leaves the old record or the new one.
//
// The lock is one file that names its holders. The feeder starts the
// publisher as its child while it holds the lock, so the child joins it, and
// the lock stays held until the publisher ends even when the feeder dies.

import { randomBytes } from 'node:crypto';
import { linkSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { ownerAlive, processAlive, processStartToken } from '../../../system-deep-loop/runtime/lib/deep-loop/loop-lock.js';
import { isSafeSegment, STATE_DIR_MODE, STATE_FILE_MODE } from '../lib/state-root.js';

import type { Result } from '../lib/repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The paths under one factory's state folder. */
export interface FactoryPaths {
  root: string;
  profile: string;
  /** Where the factory clone lies unless the profile names another place. */
  clone: string;
  /** The bots state root of this factory, apart from the one the person's own bots use. */
  botsState: string;
  lock: string;
  heartbeat: string;
  items: string;
  days: string;
  jobs: string;
  reviews: string;
  /** Where the trees of bot runs are made, beside the clone because a tree may not lie inside it. */
  trees: string;
  /** The pictures and values of each design check. */
  evidence: string;
  /** Installed packages of a merge base, one folder per lockfile. */
  packages: string;
  /** The last check of each rule file. */
  standards: string;
  /** The folder a bot may read. */
  job: string;
  currentJob: string;
  jobInput: string;
  gitBaseline: string;
}

/** A held lock. */
export interface FactoryLock {
  /** Take this process out of the holders. A second call does nothing. */
  release: () => void;
}

interface LockHolder {
  pid: number;
  /** When the process started, so another process under a reused pid is not taken for the holder. */
  startToken: string | null;
}

interface LockState {
  /** The number in the file name, 0 when there is no file yet. */
  generation: number;
  holders: LockHolder[];
}

const FULL_COMMIT = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const LOCK_FILE = /^(\d+)\.json$/;
const LOCK_TEMP = /^(\d+)\.[0-9a-f]+\.tmp$/;

// ───────────────────────────────────────────────────────────────────
// 2. PATHS AND RECORDS
// ───────────────────────────────────────────────────────────────────

/**
 * Name every path under one factory's state folder. Creates nothing.
 *
 * @param root - The state folder, `<user state root>/factory/<owner>/<name>`.
 */
export function factoryPaths(root: string): FactoryPaths {
  const job = join(root, 'job');
  return {
    root,
    profile: join(root, 'profile.json'),
    clone: join(root, 'clone'),
    botsState: join(root, 'bots-state'),
    lock: join(root, 'lock'),
    heartbeat: join(root, 'heartbeat.json'),
    items: join(root, 'items'),
    days: join(root, 'days'),
    jobs: join(root, 'jobs'),
    reviews: join(root, 'reviews'),
    trees: join(root, 'trees'),
    evidence: join(root, 'evidence'),
    packages: join(root, 'packages'),
    standards: join(root, 'standards.json'),
    job,
    currentJob: join(job, 'current.json'),
    jobInput: join(job, 'input'),
    gitBaseline: join(root, 'git-baseline.json'),
  };
}

/** The file of one work item. Throws `item-id-invalid` on an unsafe id. */
export function itemFile(paths: FactoryPaths, itemId: string): string {
  if (!isSafeSegment(itemId)) throw new Error('item-id-invalid');
  return join(paths.items, `${itemId}.json`);
}

/** The file of one publish job. Throws `job-id-invalid` on an unsafe id. */
export function jobFile(paths: FactoryPaths, jobId: string): string {
  if (!isSafeSegment(jobId)) throw new Error('job-id-invalid');
  return join(paths.jobs, `${jobId}.json`);
}

/** The review record of one head of one item. Throws `item-id-invalid` or `head-invalid`. */
export function reviewFile(paths: FactoryPaths, itemId: string, head: string): string {
  if (!isSafeSegment(itemId)) throw new Error('item-id-invalid');
  if (!FULL_COMMIT.test(head)) throw new Error('head-invalid');
  return join(paths.reviews, `${itemId}-${head}.json`);
}

/**
 * Read one JSON file.
 *
 * @returns The parsed value, or `missing` or `unreadable` with the path, so a
 *   caller can treat a record that was never written apart from a damaged one.
 */
export function readFactoryJson(path: string): Result<unknown> {
  try {
    return { ok: true, value: JSON.parse(readFileSync(path, 'utf8')) as unknown };
  } catch (error: unknown) {
    return { ok: false, reason: errorCode(error) === 'ENOENT' ? 'missing' : 'unreadable', detail: path };
  }
}

function errorCode(error: unknown): string | null {
  return error instanceof Error && 'code' in error ? String(error.code) : null;
}

// ───────────────────────────────────────────────────────────────────
// 3. LOCK
// ───────────────────────────────────────────────────────────────────

/**
 * Take the lock of one repository, or join it as the child of its holder.
 *
 * @param folder - The lock folder, made when it is absent.
 * @returns The held lock, or `locked` naming the living holders or the lock
 *   file that cannot be read.
 */
export function acquireFactoryLock(folder: string): Result<FactoryLock> {
  mkdirSync(folder, { recursive: true, mode: STATE_DIR_MODE });
  const self: LockHolder = { pid: process.pid, startToken: processStartToken(process.pid) };
  for (let isFirstTry = true; ; isFirstTry = false) {
    const state = readLock(folder);
    if (!state.ok) return state;
    const held: FactoryLock = { release: () => releaseLock(folder, self) };
    // The try before did succeed when the parent let go right after it and wrote a newer list that names this process.
    if (!isFirstTry && state.value.holders.some((holder) => isSameHolder(holder, self))) return { ok: true, value: held };
    const living = state.value.holders.filter((holder) => ownerAlive(holder.pid, holder.startToken));
    // The parent has to be the only one, because a child of it that already joined does the same work.
    const isJoin = living.length === 1 && living[0].pid === process.ppid;
    if (living.length > 0 && !isJoin) {
      return { ok: false, reason: 'locked', detail: `held by pid ${living.map((holder) => holder.pid).join(', ')}` };
    }
    if (replaceLock(folder, state.value.generation, [...living, self])) {
      return { ok: true, value: held };
    }
  }
}

function isSameHolder(one: LockHolder, other: LockHolder): boolean {
  return one.pid === other.pid && one.startToken === other.startToken;
}

function releaseLock(folder: string, self: LockHolder): void {
  for (;;) {
    const state = readLock(folder);
    if (!state.ok) return;
    const others = state.value.holders.filter((holder) => !isSameHolder(holder, self));
    if (others.length === state.value.holders.length) return;
    if (replaceLock(folder, state.value.generation, others)) return;
  }
}

/** The highest generation in the folder, or 0 when it holds none. */
function newestGeneration(folder: string): number {
  return readdirSync(folder).reduce((newest, name) => Math.max(newest, Number(LOCK_FILE.exec(name)?.[1] ?? 0)), 0);
}

function readLock(folder: string): Result<LockState> {
  for (;;) {
    const generation = newestGeneration(folder);
    if (generation === 0) return { ok: true, value: { generation, holders: [] } };
    const path = join(folder, `${generation}.json`);
    const read = readFactoryJson(path);
    // A newer file replaced this one between the listing and the read.
    if (!read.ok && read.reason === 'missing') continue;
    const holders = read.ok ? holdersOf(read.value) : null;
    if (holders === null) return { ok: false, reason: 'locked', detail: `the lock file cannot be read: ${path}` };
    return { ok: true, value: { generation, holders } };
  }
}

function holdersOf(value: unknown): LockHolder[] | null {
  const holders = (value as { holders?: unknown } | null)?.holders;
  if (!Array.isArray(holders)) return null;
  const isHolder = (entry: unknown): entry is LockHolder => {
    const { pid, startToken } = (entry ?? {}) as Partial<LockHolder>;
    return Number.isInteger(pid) && (startToken === null || typeof startToken === 'string');
  };
  return holders.every(isHolder) ? holders : null;
}

/**
 * Put a new holder list in the place of the one that was read.
 *
 * Each list gets the next number as its file name, and a hard link fails when
 * that name exists, so of two processes that read the same list one wins. The
 * newest file is never removed, only replaced by a higher number. A process so
 * slow that its number was used and cleaned up again therefore still sees a
 * higher one after its link, and knows that it lost.
 *
 * @returns False when another process changed the lock first.
 */
function replaceLock(folder: string, generation: number, holders: LockHolder[]): boolean {
  const next = generation + 1;
  const path = join(folder, `${next}.json`);
  const temp = join(folder, `${process.pid}.${randomBytes(6).toString('hex')}.tmp`);
  try {
    // Flushed first, because a lock file that is empty after a power loss would stay closed until a person removes it.
    writeFileSync(temp, `${JSON.stringify({ holders }, null, 2)}\n`, { mode: STATE_FILE_MODE, flush: true });
    linkSync(temp, path);
  } catch (error: unknown) {
    if (errorCode(error) === 'EEXIST') return false;
    throw error;
  } finally {
    rmSync(temp, { force: true });
  }
  if (newestGeneration(folder) > next) {
    rmSync(path, { force: true });
    return false;
  }
  sweepLockFolder(folder, next);
  return true;
}

/** Remove the lists before the given one and the temporary files of processes that died while writing. */
function sweepLockFolder(folder: string, generation: number): void {
  for (const name of readdirSync(folder)) {
    const older = LOCK_FILE.exec(name);
    const temp = LOCK_TEMP.exec(name);
    const isLeftover = older !== null ? Number(older[1]) < generation : temp !== null && !processAlive(Number(temp[1]));
    if (isLeftover) rmSync(join(folder, name), { force: true });
  }
}
