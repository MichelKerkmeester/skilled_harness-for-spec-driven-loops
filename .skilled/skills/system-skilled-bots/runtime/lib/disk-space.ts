// ───────────────────────────────────────────────────────────────────
// MODULE: Disk Space
// ───────────────────────────────────────────────────────────────────
//
// The free space read before a run makes a copy, the daily clean-up of
// finished copies and the list of copies that stay. A copy is named for the
// reaper only when a terminal run record calls it kept and nothing holds it:
// no open or answered needs-you item and no live lease. Anything that cannot
// be read names no copy at all, and a failed clean-up never fails the run
// that triggered it. Unreadable free space refuses nothing.

import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, linkSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ownerAlive, processStartToken } from '../../../system-deep-loop/runtime/lib/deep-loop/loop-lock.js';
import { freeBytesAt as statfsFreeBytes } from './host-backup.js';
import { gitEnv, resolveWorktreeBase } from './isolation.js';
import { listNeedsYouItems, needsYouState } from './needs-you.js';
import { readRunRecord } from './run-record.js';
import { identityStatePaths, isSafeSegment } from './state-root.js';

import type { RepoConfig } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** Reads the free bytes of the filesystem holding one folder, or null when unreadable. Tests replace it. */
export type FreeBytesReader = (folder: string) => number | null;

/** What the clean-up and the list need from the run about to start. */
export interface DiskSpaceInput {
  checkoutRoot: string;
  skilledTree: string;
  stateRoot: string;
  identity: string;
  config: Pick<RepoConfig, 'minFreeDiskGb'>;
  env?: NodeJS.ProcessEnv;
  /** Replaces the statfs free space read. Only tests set it. */
  freeBytesAt?: FreeBytesReader;
  /** The clock the stamp and the lease ages are judged against. Tests pin it. */
  now?: Date;
  /** Replaces the reaper call. Only tests set it. */
  reap?: (paths: readonly string[]) => void;
  /** The run about to start, whose own lease alone is left out of the holds. */
  currentRunId?: string;
  /** The nonce of the lease that run just took, paired with its run id above. */
  currentLeaseNonce?: string | null;
  /** The parked run this run resumes, whose copy stays held. */
  resumedRunId?: string | null;
  /** How long the reaper call may run before it is stopped. Only tests shorten it. */
  reapTimeoutMs?: number;
  /** Replaces the reaper script path. Only tests set it. */
  reaperScript?: string;
}

/** What one clean-up attempted. */
export interface CleanupResult {
  /** Whether the clean-up ran at all, as opposed to being held by the stamp or by the cleanup lock. */
  attempted: boolean;
  /** The copies it handed to the reaper by name. */
  paths: string[];
}

/** The outcome of preparing the disk for a run that wants a copy. */
export interface DiskCheckResult extends CleanupResult {
  /** Whether a readable free space sits below the floor. */
  low: boolean;
  /** Which place is low and by how much, or null when no place is. */
  detail: string | null;
}

/** One copy that stays, with its size and the reason it stays. */
export interface KeptTree {
  path: string;
  branch: string | null;
  botId: string | null;
  /** Bytes under the copy, or null when the folder cannot be sized. */
  sizeBytes: number | null;
  reason: string;
}

/** The stamp in the repository's state folder that holds its clean-up to once a day. */
export const CLEANUP_STAMP_FILE = 'worktree-cleanup-stamp';

/** The short-lived lock that lets one run at a time clean up. */
export const CLEANUP_LOCK_FILE = 'worktree-cleanup.lock';

/**
 * How long the reaper call may run. A synchronous spawn blocks every timer in
 * this process, so the bound stays well below the shared lease term and the
 * local lease TTL even though the heartbeat is already running by then.
 */
const REAPER_TIMEOUT_MS = 20_000;
/** How long git may take to list the worktrees, bounded for the same reason. */
const LIST_TIMEOUT_MS = 20_000;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const GB = 1024 ** 3;
/** The branch shape of a copy a bot made: a numbered lane for one bot. */
const BOT_BRANCH = /^worktrees\/\d{3,}-bot-[a-z0-9-]+$/;
const REAPER_SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'bin', 'worktree-reaper.sh');

// ───────────────────────────────────────────────────────────────────
// 2. FREE SPACE
// ───────────────────────────────────────────────────────────────────

function readFree(folder: string, seam: FreeBytesReader | undefined): number | null {
  if (seam !== undefined) {
    try {
      const value = seam(folder);
      return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
    } catch {
      return null;
    }
  }
  // A base that does not exist yet sits on the same filesystem as its nearest
  // existing ancestor, so the ancestor answers for the place.
  let dir = folder;
  while (!existsSync(dir)) {
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
  return statfsFreeBytes(dir);
}

/** The places whose free space guards a new copy: the state root and the worktree base. */
function guardedPlaces(input: DiskSpaceInput): string[] {
  const places = [input.stateRoot];
  const base = resolveWorktreeBase({ checkoutRoot: input.checkoutRoot, skilledTree: input.skilledTree, env: input.env ?? process.env });
  if (base.ok) places.push(base.value.base);
  return places;
}

/**
 * Whether any readable guarded place sits below the floor.
 *
 * @param input - The places and the floor in GB. An unreadable place never refuses.
 * @returns True only when a measured free space is below the floor.
 */
export function diskSpaceLow(input: { places: readonly string[]; minFreeGb: number; freeBytesAt?: FreeBytesReader }): boolean {
  const floor = input.minFreeGb * GB;
  return input.places.some((place) => {
    const free = readFree(place, input.freeBytesAt);
    return free !== null && free < floor;
  });
}

function lowDetail(place: string, free: number, minFreeGb: number): string {
  const shown = Math.round((free / GB) * 10) / 10;
  return `${place} has ${shown} GB free, below the ${minFreeGb} GB floor`;
}

// ───────────────────────────────────────────────────────────────────
// 3. WHAT THE STATE SAYS ABOUT EACH COPY
// ───────────────────────────────────────────────────────────────────

function canonical(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}

interface ListedWorktree {
  path: string;
  branch: string | null;
}

/** Every registered worktree of the checkout, or null when git does not answer. */
function listWorktrees(checkoutRoot: string, env: NodeJS.ProcessEnv): ListedWorktree[] | null {
  let run: { status: number | null; stdout: unknown };
  try {
    run = spawnSync('git', ['-C', checkoutRoot, 'worktree', 'list', '--porcelain'], { env: gitEnv(env), encoding: 'utf8', timeout: LIST_TIMEOUT_MS, killSignal: 'SIGKILL' });
  } catch {
    return null;
  }
  if (run.status !== 0 || typeof run.stdout !== 'string') return null;
  const listed: ListedWorktree[] = [];
  for (const block of run.stdout.split('\n\n')) {
    let path: string | null = null;
    let branch: string | null = null;
    for (const line of block.split('\n')) {
      if (line.startsWith('worktree ')) path = line.slice('worktree '.length);
      else if (line.startsWith('branch refs/heads/')) branch = line.slice('branch refs/heads/'.length);
    }
    if (path !== null && path !== '') listed.push({ path, branch });
  }
  return listed;
}

interface RecordRef {
  runId: string;
  botId: string;
  /** Null when the record names the copy and never says what became of it. Such a record holds the copy and never makes it eligible. */
  disposition: string | null;
  keptReason: string | null;
}

function recordKey(path: string, branch: string): string {
  return `${canonical(path)}|${branch}`;
}

/**
 * The records that name each branch and copy, newest last.
 *
 * @returns The map, or null when the records folder cannot be listed, when a
 *   record cannot be read, or when a record names a copy only in part. A
 *   record that names no copy at all is the one skip that stays, because such
 *   a record can never point at work a hold might protect.
 */
function recordsByCopy(stateRoot: string, identity: string): Map<string, RecordRef[]> | null {
  const folder = identityStatePaths(stateRoot, identity).records;
  let names: string[];
  try {
    names = readdirSync(folder).sort();
  } catch (error: unknown) {
    return (error as NodeJS.ErrnoException | null)?.code === 'ENOENT' ? new Map() : null;
  }
  const byCopy = new Map<string, RecordRef[]>();
  for (const name of names) {
    if (!name.endsWith('.json')) continue;
    const runId = name.slice(0, -'.json'.length);
    // The read below throws on a name that is no run id, and such a file may
    // still stand for a record.
    if (!isSafeSegment(runId)) return null;
    const read = readRunRecord(stateRoot, identity, runId);
    if (!read.ok) return null;
    const { record } = read.value;
    if (record.identity.runId !== runId) return null;
    const worktree = record.evidence.worktree ?? null;
    const branch = record.evidence.branch;
    const path = record.evidence.worktreePath ?? null;
    if (worktree === null && path === null) continue;
    const botId = record.identity.botId;
    if (typeof branch !== 'string' || branch === '' || typeof path !== 'string' || path === '' || typeof botId !== 'string' || botId === '') return null;
    const key = recordKey(path, branch);
    byCopy.set(key, [...(byCopy.get(key) ?? []), { runId, botId, disposition: worktree?.disposition ?? null, keptReason: worktree?.keptReason ?? null }]);
  }
  return byCopy;
}

/**
 * The runs a needs-you item still holds, by run id.
 *
 * @returns The map, or null when the items cannot be listed or one does not
 *   read, because an unseen item may hold any copy.
 */
function heldRuns(stateRoot: string, identity: string, now: Date): Map<string, 'open' | 'answered'> | null {
  const { items, unreadable, listError } = listNeedsYouItems(stateRoot, identity, now);
  if (listError !== null || unreadable.length > 0) return null;
  const held = new Map<string, 'open' | 'answered'>();
  for (const { item } of items) {
    // The derived state without the withdrawn overlay: a question withdrawal
    // cannot answer still parks work in its copy, so the copy stays.
    const state = needsYouState(item, now);
    if (state === 'open' || state === 'answered') held.set(item.runId, state);
  }
  return held;
}

interface LiveLeases {
  botIds: Set<string>;
  runIds: Set<string>;
  copies: Set<string>;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringField(row: Record<string, unknown>, ...names: string[]): string | null {
  for (const name of names) {
    const value = row[name];
    if (typeof value === 'string' && value !== '') return value;
  }
  return null;
}

function intField(row: Record<string, unknown>, ...names: string[]): number | null {
  for (const name of names) {
    const value = row[name];
    if (typeof value === 'number' && Number.isInteger(value)) return value;
  }
  return null;
}

/** The nonce a lease file carries, or null when it carries none that reads. */
function nonceField(row: Record<string, unknown>): string | null {
  const value = row.acquireNonce ?? row.acquire_nonce;
  if (typeof value === 'string' && value !== '') return value;
  return typeof value === 'number' && Number.isInteger(value) ? String(value) : null;
}

/**
 * The bots and runs a live lease names.
 *
 * The lease of the run about to start is left out when it is named, because
 * that run holds no finished copy yet and its bot name alone would hold every
 * copy of a bot that runs alone on a server. One lease is left out only when
 * its run id and its nonce are the starting run's own. Another live run of
 * the same bot still names the bot here and holds its copies.
 *
 * @returns The live names, or null when a lease file cannot be read, because
 *   an unread lease may hold any copy.
 */
function liveLeases(stateRoot: string, identity: string, now: Date, self?: { runId?: string; nonce?: string | null }): LiveLeases | null {
  const folder = identityStatePaths(stateRoot, identity).leases;
  let names: string[];
  try {
    names = readdirSync(folder);
  } catch (error: unknown) {
    return (error as NodeJS.ErrnoException | null)?.code === 'ENOENT' ? { botIds: new Set(), runIds: new Set(), copies: new Set() } : null;
  }
  const entries: Array<{ name: string; parsed: Record<string, unknown> }> = [];
  for (const name of names) {
    // A write that was killed leaves a temp file here, which names no lease and
    // would otherwise stop every later clean-up.
    if (!name.endsWith('.lock') && !name.endsWith('.lock.run.json')) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(join(folder, name), 'utf8')) as unknown;
    } catch {
      return null;
    }
    if (!isPlainObject(parsed)) return null;
    entries.push({ name, parsed });
  }
  const leaseBase = (name: string): string => {
    let base = name;
    if (base.endsWith('.run.json')) base = base.slice(0, -'.run.json'.length);
    if (base.endsWith('.lock')) base = base.slice(0, -'.lock'.length);
    return base;
  };
  const selfNonce = self?.nonce !== undefined && self.nonce !== null && self.nonce !== '' ? self.nonce : null;
  const selfBases = new Set<string>();
  if (self?.runId !== undefined && self.runId !== '' && selfNonce !== null) {
    for (const { name, parsed } of entries) {
      if (!name.endsWith('.run.json')) continue;
      const seed = isPlainObject(parsed.seed) ? parsed.seed : null;
      if (seed !== null && stringField(seed, 'runId') === self.runId && nonceField(parsed) === selfNonce) {
        selfBases.add(leaseBase(name));
      }
    }
  }
  const live: LiveLeases = { botIds: new Set(), runIds: new Set(), copies: new Set() };
  for (const { name, parsed } of entries) {
    if (name.endsWith('.run.json')) {
      if (selfBases.has(leaseBase(name))) continue;
      const ownerPid = intField(parsed, 'ownerPid');
      const seed = isPlainObject(parsed.seed) ? parsed.seed : null;
      if (ownerPid === null || ownerPid <= 0 || seed === null) return null;
      const botId = stringField(seed, 'botId');
      const runId = stringField(seed, 'runId');
      if (botId === null && runId === null) return null;
      if (!ownerAlive(ownerPid)) continue;
      if (botId !== null) live.botIds.add(botId);
      if (runId !== null) live.runIds.add(runId);
      const evidence = isPlainObject(seed.evidence) ? seed.evidence : null;
      const branch = evidence === null ? null : stringField(evidence, 'branch');
      const path = evidence === null ? null : stringField(evidence, 'worktreePath');
      if (branch !== null && path !== null) live.copies.add(recordKey(path, branch));
      continue;
    }
    if (selfBases.has(leaseBase(name))) continue;
    if (selfNonce !== null && nonceField(parsed) === selfNonce) continue;
    const packetId = stringField(parsed, 'packet_id', 'packetId');
    const ownerPid = intField(parsed, 'owner_pid', 'ownerPid');
    const heartbeat = stringField(parsed, 'last_heartbeat_iso', 'lastHeartbeatIso');
    const ttlMs = intField(parsed, 'ttl_ms', 'ttlMs');
    if (packetId === null || ownerPid === null || ownerPid <= 0 || heartbeat === null || ttlMs === null || ttlMs < 0) return null;
    const heartbeatMs = Date.parse(heartbeat);
    if (Number.isNaN(heartbeatMs)) return null;
    const ownerKind = stringField(parsed, 'owner_kind', 'ownerKind');
    const token = stringField(parsed, 'owner_start_token', 'ownerStartToken');
    // A stale lease is one whose heartbeat expired or whose owner is gone, the
    // same rule the lock itself reclaims by. Anything else still holds its bot.
    const stale = now.getTime() - heartbeatMs > ttlMs * 2 || (ownerKind !== 'transient' && !ownerAlive(ownerPid, token));
    if (stale) continue;
    const botId = packetId.split('|')[2];
    if (botId !== undefined && botId !== '') live.botIds.add(botId);
  }
  return live;
}

function leaseHolds(live: LiveLeases, key: string, ref: RecordRef): boolean {
  return live.botIds.has(ref.botId) || live.runIds.has(ref.runId) || live.copies.has(key);
}

// ───────────────────────────────────────────────────────────────────
// 4. THE DAILY CLEAN-UP
// ───────────────────────────────────────────────────────────────────

function stampPath(folder: string): string {
  return join(folder, CLEANUP_STAMP_FILE);
}

/** Whether the stamp is younger than a day, or null when it cannot be read. */
function stampFresh(path: string, now: Date): boolean | null {
  try {
    return now.getTime() - statSync(path).mtimeMs < DAY_MS;
  } catch (error: unknown) {
    return (error as NodeJS.ErrnoException | null)?.code === 'ENOENT' ? false : null;
  }
}

interface CleanupLockOwner {
  pid: number;
  nonce: string;
  token: string | null;
  startedAt: string;
}

interface CleanupLock {
  path: string;
  nonce: string;
}

let ownStartTokenRead: string | null | undefined;

function ownStartToken(): string | null {
  if (ownStartTokenRead === undefined) ownStartTokenRead = processStartToken(process.pid);
  return ownStartTokenRead;
}

/** The owner a cleanup lock file names, or null when it names none that reads. */
function readCleanupLockOwner(path: string): CleanupLockOwner | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8')) as unknown;
  } catch {
    return null;
  }
  if (!isPlainObject(parsed)) return null;
  const pid = intField(parsed, 'pid');
  const nonce = stringField(parsed, 'nonce');
  if (pid === null || pid <= 0 || nonce === null) return null;
  const token = parsed.token;
  return {
    pid,
    nonce,
    token: typeof token === 'string' && token !== '' ? token : null,
    startedAt: stringField(parsed, 'startedAt') ?? '',
  };
}

function sameCleanupLockOwner(a: CleanupLockOwner | null, b: CleanupLockOwner): boolean {
  return a !== null && a.pid === b.pid && a.nonce === b.nonce && a.token === b.token;
}

/**
 * Publish one complete lock record with an atomic create.
 *
 * The record is written to a private temp file first and hard-linked into
 * place, so the lock path only ever shows absent or complete and a link that
 * fails with EEXIST means another run already holds it.
 */
function publishCleanupLock(path: string, owner: CleanupLockOwner): boolean {
  const temp = `${path}.tmp-${process.pid}-${randomBytes(6).toString('hex')}`;
  let published = false;
  try {
    writeFileSync(temp, `${JSON.stringify(owner)}\n`, { flag: 'wx' });
    linkSync(temp, path);
    published = true;
  } catch {
    published = false;
  } finally {
    try {
      rmSync(temp, { force: true });
    } catch {
      // A temp file left behind names no lock and holds no copy.
    }
  }
  return published;
}

/**
 * Take the short-lived cleanup lock, or stand down when another run holds it.
 *
 * A lock whose owner is dead is taken over without a race. The rename aside
 * succeeds for only the first reclaimer. That reclaimer keeps the lock
 * only when the record it moved is still the dead owner it read. A record
 * published after that read is linked back into place instead of deleted.
 */
function acquireCleanupLock(folder: string, now: Date): CleanupLock | null {
  const path = join(folder, CLEANUP_LOCK_FILE);
  const owner: CleanupLockOwner = {
    pid: process.pid,
    nonce: randomBytes(8).toString('hex'),
    token: ownStartToken(),
    startedAt: now.toISOString(),
  };
  if (publishCleanupLock(path, owner)) return { path, nonce: owner.nonce };
  const observed = readCleanupLockOwner(path);
  if (observed === null || ownerAlive(observed.pid, observed.token)) return null;
  const claim = `${path}.claim-${process.pid}-${randomBytes(6).toString('hex')}`;
  try {
    renameSync(path, claim);
  } catch {
    return null;
  }
  try {
    if (!sameCleanupLockOwner(readCleanupLockOwner(claim), observed)) {
      try {
        linkSync(claim, path);
      } catch {
        // A newer lock now stands at the path and keeps its place.
      }
      return null;
    }
  } finally {
    try {
      rmSync(claim, { force: true });
    } catch {
      // A claim file left behind names no lock once the path is taken again.
    }
  }
  return publishCleanupLock(path, owner) ? { path, nonce: owner.nonce } : null;
}

/** Whether the lock still names this run. Another run's takeover can have replaced it. */
function holdsCleanupLock(lock: CleanupLock): boolean {
  const owner = readCleanupLockOwner(lock.path);
  return owner !== null && owner.pid === process.pid && owner.nonce === lock.nonce;
}

/** Give the cleanup lock back, only when it is still this run's own. */
function releaseCleanupLock(lock: CleanupLock): void {
  const claim = `${lock.path}.release-${process.pid}-${randomBytes(6).toString('hex')}`;
  try {
    renameSync(lock.path, claim);
  } catch {
    return;
  }
  try {
    const owner = readCleanupLockOwner(claim);
    if (owner === null || owner.pid !== process.pid || owner.nonce !== lock.nonce) {
      try {
        linkSync(claim, lock.path);
      } catch {
        // A newer lock now stands at the path and keeps its place.
      }
      return;
    }
  } finally {
    try {
      rmSync(claim, { force: true });
    } catch {
      // A claim file left behind names no lock once the path is gone.
    }
  }
}

/**
 * Hand the named copies to the reaper one by one, which judges each by its own rules.
 *
 * The whole pass is bounded because a synchronous spawn blocks the lease timers
 * of this process while it runs. At the bound only the script is stopped. A git
 * command it already started may finish, since a removal cut in half would leave
 * a broken copy behind. The first copy follows from the milliseconds of the clock, so
 * copies that always stay cannot keep the later ones from being judged, not even
 * for a bot that starts at the same hour every day.
 */
function reapByName(checkoutRoot: string, env: NodeJS.ProcessEnv, paths: readonly string[], script: string, timeoutMs: number, now: Date): void {
  const first = now.getTime() % paths.length;
  const deadline = Date.now() + timeoutMs;
  for (const path of [...paths.slice(first), ...paths.slice(0, first)]) {
    const left = deadline - Date.now();
    if (left <= 0) return;
    spawnSync('bash', [script, '--only', path], { cwd: checkoutRoot, env: gitEnv(env), encoding: 'utf8', timeout: left, killSignal: 'SIGKILL' });
  }
}

/**
 * Name the finished copies for the reaper, at most once a day unless the disk is low.
 *
 * @returns Whether the clean-up ran and the copies it named. A clean-up that
 *   cannot read its inputs names nothing, and a failed reaper call is swallowed.
 */
export function cleanFinishedCopies(input: DiskSpaceInput): CleanupResult {
  const now = input.now ?? new Date();
  const env = input.env ?? process.env;
  const skipped: CleanupResult = { attempted: false, paths: [] };
  const ran: CleanupResult = { attempted: true, paths: [] };
  // Several repositories can share one state root, so each keeps its stamp and
  // lock in its own folder. A shared stamp would let the first run of the day
  // use up the clean-up of every other repository.
  const folder = identityStatePaths(input.stateRoot, input.identity).base;
  try {
    mkdirSync(folder, { recursive: true });
  } catch {
    return skipped;
  }
  // One short-lived lock guards the clean-up on both of its paths, the daily
  // stamp and the low disk alike. The run that does not get it cleans up
  // nothing and reads no free space here, so its one free space read in the
  // caller stays the read that decides the run.
  const lock = acquireCleanupLock(folder, now);
  if (lock === null) return skipped;
  try {
    try {
      // The stamp is read again under the lock and written under it, so a
      // stamp taken by the run ahead of this one is honoured here.
      const stamp = stampPath(folder);
      const fresh = stampFresh(stamp, now);
      if (fresh === null) return skipped;
      const low = diskSpaceLow({ places: guardedPlaces(input), minFreeGb: input.config.minFreeDiskGb, freeBytesAt: input.freeBytesAt });
      if (fresh && !low) return skipped;
      try {
        writeFileSync(stamp, `${now.toISOString()}\n`);
      } catch {
        // The stamp only throttles the clean-up, so a failed write lets the
        // next run judge the disk again instead of failing this one.
      }
      const listed = listWorktrees(input.checkoutRoot, env);
      if (listed === null) return ran;
      // The first entry is the primary checkout, which no pass ever judges.
      const copies = listed.slice(1).flatMap(({ path, branch }) => (branch !== null && BOT_BRANCH.test(branch) ? [{ path, branch }] : []));
      // Reading the records grows with the whole run history, so a repository
      // without a bot copy never pays for it.
      if (copies.length === 0) return ran;
      const records = recordsByCopy(input.stateRoot, input.identity);
      const held = heldRuns(input.stateRoot, input.identity, now);
      const leases = liveLeases(input.stateRoot, input.identity, now, {
        runId: input.currentRunId,
        nonce: input.currentLeaseNonce ?? null,
      });
      if (records === null || held === null || leases === null) return ran;
      const paths: string[] = [];
      for (const worktree of copies) {
        const key = recordKey(worktree.path, worktree.branch);
        const refs = records.get(key) ?? [];
        if (!refs.some((ref) => ref.disposition === 'kept')) continue;
        const resumedRunId = input.resumedRunId ?? null;
        if (resumedRunId !== null && resumedRunId !== '' && refs.some((ref) => ref.runId === resumedRunId)) continue;
        if (refs.some((ref) => held.has(ref.runId))) continue;
        if (refs.some((ref) => leaseHolds(leases, key, ref))) continue;
        paths.push(worktree.path);
      }
      if (paths.length === 0 || !holdsCleanupLock(lock)) return ran;
      try {
        if (input.reap !== undefined) input.reap(paths);
        else {
          const timeoutMs = input.reapTimeoutMs !== undefined && Number.isFinite(input.reapTimeoutMs) && input.reapTimeoutMs > 0 ? input.reapTimeoutMs : REAPER_TIMEOUT_MS;
          reapByName(input.checkoutRoot, env, paths, input.reaperScript ?? REAPER_SCRIPT, timeoutMs, now);
        }
      } catch {
        // A failed clean-up never fails the run that triggered it.
      }
      return { attempted: true, paths };
    } catch {
      return ran;
    }
  } finally {
    releaseCleanupLock(lock);
  }
}

/**
 * Clean up finished copies, then read the free space again for the run.
 *
 * @returns Whether a readable place sits below the floor, with the place named.
 */
export function prepareWorktreeDisk(input: DiskSpaceInput): DiskCheckResult {
  const cleaned = cleanFinishedCopies(input);
  const floor = input.config.minFreeDiskGb * GB;
  for (const place of guardedPlaces(input)) {
    const free = readFree(place, input.freeBytesAt);
    if (free !== null && free < floor) {
      return { ...cleaned, low: true, detail: lowDetail(place, free, input.config.minFreeDiskGb) };
    }
  }
  return { ...cleaned, low: false, detail: null };
}

// ───────────────────────────────────────────────────────────────────
// 5. THE LIST OF KEPT COPIES
// ───────────────────────────────────────────────────────────────────

function treeSize(path: string): number | null {
  let info;
  try {
    info = lstatSync(path);
  } catch {
    return null;
  }
  if (!info.isDirectory()) return info.size;
  let total = 0;
  let names: string[];
  try {
    names = readdirSync(path);
  } catch {
    return null;
  }
  for (const name of names) {
    const size = treeSize(join(path, name));
    // A sum without this part would read as the true size.
    if (size === null) return null;
    total += size;
  }
  return total;
}

/**
 * Every copy outside the primary checkout, with the reason each one stays.
 *
 * @returns The rows sorted by path, or null when the registry or the state
 *   behind a reason cannot be read. Unknown is never reported as none.
 *   Reading only, so nothing is ever removed.
 */
export function listKeptTrees(input: { checkoutRoot: string; stateRoot: string; identity: string; env?: NodeJS.ProcessEnv; now?: Date }): KeptTree[] | null {
  const now = input.now ?? new Date();
  const listed = listWorktrees(input.checkoutRoot, input.env ?? process.env);
  if (listed === null) return null;
  const records = recordsByCopy(input.stateRoot, input.identity);
  const held = heldRuns(input.stateRoot, input.identity, now);
  const leases = liveLeases(input.stateRoot, input.identity, now);
  if (records === null || held === null || leases === null) return null;
  const rows: KeptTree[] = [];
  for (const worktree of listed.slice(1)) {
    const key = worktree.branch === null ? '' : recordKey(worktree.path, worktree.branch);
    const refs = records.get(key) ?? [];
    const kept = refs.filter((ref) => ref.disposition === 'kept').at(-1);
    const latest = refs.at(-1);
    const ref = kept ?? latest;
    let reason: string;
    if (kept !== undefined) {
      const openRef = refs.find((candidate) => held.get(candidate.runId) === 'open');
      const answeredRef = refs.find((candidate) => held.get(candidate.runId) === 'answered');
      if (openRef !== undefined) reason = `open needs-you item ${openRef.runId}`;
      else if (answeredRef !== undefined) reason = `answered needs-you item ${answeredRef.runId} waits for its resume`;
      else if (refs.some((candidate) => leaseHolds(leases, key, candidate))) reason = 'live lease';
      else reason = kept.keptReason ?? `kept by run ${kept.runId}`;
    } else if (latest !== undefined) {
      reason = latest.disposition === null ? `run ${latest.runId} never recorded what became of it` : `run ${latest.runId} recorded it ${latest.disposition}`;
    } else {
      reason = 'no bot run record names it';
    }
    rows.push({
      path: worktree.path,
      branch: worktree.branch,
      botId: ref?.botId ?? null,
      sizeBytes: treeSize(worktree.path),
      reason,
    });
  }
  rows.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return rows;
}
