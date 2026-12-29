// ───────────────────────────────────────────────────────────────────
// MODULE: Host Backup and Restore
// ───────────────────────────────────────────────────────────────────
//
// A backup is a tar stream piped straight into age. The plaintext stream
// exists only between the two processes, so no readable copy of the state
// ever lands on a disk. The server holds only the public key and cannot
// open a backup it made.
//
// A restore treats the copy as old. It decrypts into a staging folder
// beside the state root, checks every archive path before writing a byte,
// then applies the restore rules and renames the folder into place in one
// step. A state root that is a mount point cannot be renamed, as in the Docker
// image, so there the copy unpacks inside it and its parts move in one by one,
// the standby role first. Waiting requests move to quarantine. Waiting messages become dead
// letters. Standing permissions and leases do not come back. The restored
// host is standby whatever role the backup held. Becoming active again is
// the host role verb and its typed yes, not a part of this module.
//
// A nightly backup stands a running host down, packs it and stands it up
// again in one call. The mark in host-hold.ts holds the jobs of the host for
// that time and brings the role back when this process dies.

import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createReadStream } from 'node:fs';
import {
  accessSync,
  chmodSync,
  closeSync,
  constants,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  readSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  statfsSync,
  writeFileSync,
} from 'node:fs';
import { hostname, tmpdir, uptime } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';

import { ownerAlive, processAlive } from '../engine/loop-lock.js';
import { BACKUP_SPOOL_PREFIX, endHostHold, lowerForHostHold, startHostHold } from './host-hold.js';
import { checkServe } from './serve.js';
import { serveStateFile } from './serve-seams.js';
import { backupExcludedRelativePath, isRestoreStagingName, readHostResult, STATE_DIR_MODE, STATE_FILE_MODE, writeStateFile } from './state-root.js';

import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import type { HostHold } from './host-hold.js';
import type { Result } from './repo-config.js';
import type { HostRole } from './state-root.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The backup archive format this build reads. A higher version refuses. */
export const BACKUP_VERSION = 1;

/** The manifest entry at the root of every backup archive. */
export const BACKUP_MANIFEST_NAME = '.bots-backup-manifest.json';

/** Shared entries of a state root that are never an identity folder. */
const SHARED_ENTRIES = new Set(['index', 'authority', 'memory']);

/** The start of the folder name, inside staging, that takes what stood in the state root before. */
const OLD_PARTS_PREFIX = '.old-';

/** The error kind a waiting message carries after a restore. */
const RESTORE_WAITING_KIND = 'restore-waiting';

/** The quarantine reason a waiting request carries after a restore. */
const RESTORE_WAITING_REASON = 'restored-waiting';

/** An age public key recipient as the age tool writes it. */
const PUBLIC_KEY_PATTERN = /^age1[0-9a-z]{10,}$/;

/** The refusal of a nightly backup whose host stayed busy, which the caller answers with a later try. */
export const BACKUP_BUSY = 'backup-busy';

/** The exit code of that refusal. No other outcome of the command line has it. */
export const BACKUP_BUSY_EXIT = 7;

/** How long a nightly backup waits for the serve process to hold its jobs. It looks once a second. */
const HOLD_WAIT_MS = 30_000;

/** How long a job may take from its start until it has read the role. A role lowered sooner would cost that job its fire. */
const JOB_START_MS = 15_000;

/** How long a nightly backup waits for a busy run. */
const BUSY_WAIT_MS = 600_000;

/** The longest packing. A tar or age that hangs must not keep the host on standby. */
const PACK_LIMIT_MS = 900_000;

/** How long the reader of a stream may take nothing. The other end of a dropped connection never says that it is gone. */
const STREAM_STALL_MS = 120_000;

/** How much of a finished backup is read and sent at once. */
const STREAM_CHUNK_BYTES = 65_536;

/** What a backup writes out. */
export interface BackupCreated {
  file: string;
  /** The encrypted size in bytes. */
  bytes: number;
  /** How many regular files were packed. */
  files: number;
}

/** What a restore reports, by name and never by value. */
export interface RestoreReport {
  /** The archive format that was restored. */
  version: number;
  /** The role the backup held, or unknown when it held none. */
  sourceRole: string;
  /** The role the restored host holds. Always standby. */
  role: 'standby';
  /** The waiting requests set aside in quarantine, by request id. */
  waitingRequests: string[];
  /** The waiting messages made dead letters, by idempotency key. */
  waitingMessages: string[];
  /** How many standing permission and bypass files were dropped. */
  droppedStandingPermissions: number;
  /** Keychain-backed secret names that must be set again. */
  resetSecrets: string[];
  /** Executor kinds that must be logged in again on this host. */
  executorLogins: string[];
  /** Schedule and job ids that must be installed again on this host. */
  schedules: string[];
  /** The roster of each identity that came back. */
  rosters: Array<{ identity: string; owner: string | null; members: string[] }>;
}

/** The input of a backup. */
export interface CreateBackupInput {
  stateRoot: string;
  /** The encrypted file to write. Its parent folder must already exist. */
  file: string;
  /** The age public key recipient. Required. */
  publicKey?: string;
  /** The age program to run. Defaults to `age` on PATH. */
  ageCommand?: string;
  /** The free bytes to plan against. Tests pass a small value. */
  freeSpaceBytes?: number;
  /** The clock the manifest timestamps. */
  now?: Date;
  /** Ends the two tools, and with them the backup. */
  signal?: AbortSignal;
}

/** The moments of a nightly backup, in order. A test stops the process at each one. */
export type NightlyStep = 'marked' | 'held' | 'lowered' | 'quiet' | 'packed' | 'given-back';

/** The input of a backup that stands the host down and up again. */
export interface NightlyBackupInput extends Omit<CreateBackupInput, 'file' | 'signal'> {
  /** The encrypted file to write, or null to send it to `stream`. */
  file: string | null;
  /** Where the encrypted bytes go when no file is named. */
  stream?: NodeJS.WritableStream;
  /** The folder the serve process keeps its state in. */
  configHome: string;
  busyWaitMs?: number;
  holdWaitMs?: number;
  jobStartMs?: number;
  pollMs?: number;
  streamStallMs?: number;
  onStep?: (step: NightlyStep) => void | Promise<void>;
}

/** What a nightly backup reports. */
export interface NightlyBackupCreated {
  /** The written file, or null for a stream. */
  file: string | null;
  bytes: number;
  files: number;
  /** The SHA-256 of the encrypted bytes. */
  sha256: string;
  /** The role the host holds after the backup. */
  role: HostRole | 'unknown';
}

/** The input of a restore. */
export interface RestoreBackupInput {
  stateRoot: string;
  /** The encrypted backup file to read. */
  file: string;
  /** The operator-named private key file. Its content is never read here. */
  privateKeyFile?: string;
  /** The age program to run. Defaults to `age` on PATH. */
  ageCommand?: string;
  /** The free bytes to plan against. Tests pass a small value. */
  freeSpaceBytes?: number;
  /** The clock quarantine reasons and dead letters are stamped with. */
  now?: Date;
}

/** The manifest a backup packs beside the state files. */
interface BackupManifest {
  version: number;
  createdAt: string;
  sourceRole: string;
  totalBytes: number;
  fileCount: number;
}

// ───────────────────────────────────────────────────────────────────
// 2. SMALL HELPERS
// ───────────────────────────────────────────────────────────────────

/** The first non-empty line of a tool error, for a refusal detail. */
function firstLine(text: string): string | null {
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed !== '') return trimmed;
  }
  return null;
}

/** The free bytes on the filesystem that holds a folder, or null when unreadable. */
export function freeBytesAt(folder: string): number | null {
  try {
    const stats = statfsSync(folder) as unknown as { bavail: number | bigint; bsize: number | bigint };
    return Number(stats.bavail) * Number(stats.bsize);
  } catch {
    return null;
  }
}

/** The identity folder names under a state root, shared entries aside. */
function identityDirNames(stateRoot: string): string[] {
  try {
    return readdirSync(stateRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !SHARED_ENTRIES.has(entry.name))
      .map((entry) => entry.name)
      .sort();
  } catch {
    return [];
  }
}

/** Every packed path of a state root, or the first path a backup refuses. */
function walkBackupTree(stateRoot: string): { dirs: string[]; files: string[]; totalBytes: number; refused: string | null } {
  const dirs: string[] = [];
  const files: string[] = [];
  let totalBytes = 0;
  let refused: string | null = null;
  const visit = (relativeDir: string): void => {
    if (refused !== null) return;
    const absolute = relativeDir === '' ? stateRoot : join(stateRoot, relativeDir);
    let names: string[];
    try {
      names = readdirSync(absolute).sort();
    } catch {
      refused = relativeDir === '' ? '.' : relativeDir;
      return;
    }
    for (const name of names) {
      const rel = relativeDir === '' ? name : `${relativeDir}/${name}`;
      if (backupExcludedRelativePath(rel)) continue;
      let info;
      try {
        info = lstatSync(join(stateRoot, rel));
      } catch {
        refused = rel;
        return;
      }
      if (info.isSymbolicLink() || !info.isDirectory() && !info.isFile()) {
        refused = rel;
        return;
      }
      if (info.isDirectory()) {
        dirs.push(rel);
        visit(rel);
        if (refused !== null) return;
      } else {
        files.push(rel);
        totalBytes += info.size;
      }
    }
  };
  visit('');
  dirs.sort();
  files.sort();
  return { dirs, files, totalBytes, refused };
}

/** The detail of a held run lease, or null when no lease is live. */
function heldLeaseDetail(stateRoot: string): string | null {
  for (const dir of identityDirNames(stateRoot)) {
    const leases = join(stateRoot, dir, 'leases');
    let names: string[];
    try {
      names = readdirSync(leases).sort();
    } catch {
      continue;
    }
    for (const name of names) {
      if (!name.endsWith('.lock')) continue;
      const path = join(leases, name);
      let parsed: unknown;
      try {
        parsed = JSON.parse(readFileSync(path, 'utf8'));
      } catch {
        return 'a run lease file cannot be read; stop the run that holds a lease, then run the backup again';
      }
      const record = (typeof parsed === 'object' && parsed !== null ? parsed : {}) as Record<string, unknown>;
      const pid = [record.owner_pid, record.pid, record.ownerPid].find((value) => typeof value === 'number');
      if (typeof pid !== 'number' || !Number.isInteger(pid) || pid <= 0) {
        return 'a run lease file holds no pid; stop the run that holds a lease, then run the backup again';
      }
      const token = [record.owner_start_token, record.ownerStartToken].find((value) => typeof value === 'string') as string | undefined;
      if (!ownerAlive(pid, token ?? null)) continue;
      let botId: string | null = null;
      try {
        const side = JSON.parse(readFileSync(`${path}.run.json`, 'utf8')) as { seed?: { botId?: unknown } };
        if (typeof side.seed?.botId === 'string' && side.seed.botId !== '') botId = side.seed.botId;
      } catch {
        botId = null;
      }
      const stop = botId === null ? 'bots stop <bot-id>' : `bots stop ${botId}`;
      return `a run holds a lease under pid ${pid}; stop it with ${stop}, then run the backup again`;
    }
  }
  return null;
}

/** The detail of a running channel listener, or null when none runs. */
function runningListenerDetail(stateRoot: string): string | null {
  const bootedAt = Date.now() - uptime() * 1000;
  for (const dir of identityDirNames(stateRoot)) {
    const channels = join(stateRoot, dir, 'channels');
    let names: string[];
    try {
      names = readdirSync(channels).sort();
    } catch {
      continue;
    }
    for (const name of names) {
      const found = /^listen-([^/]+)\.lease$/.exec(name);
      if (found === null) continue;
      let lease: { pid?: unknown; startedAt?: unknown };
      try {
        lease = JSON.parse(readFileSync(join(channels, name), 'utf8')) as { pid?: unknown; startedAt?: unknown };
      } catch {
        continue;
      }
      const pid = lease.pid;
      const started = typeof lease.startedAt === 'string' ? Date.parse(lease.startedAt) : Number.NaN;
      if (typeof pid !== 'number' || !Number.isInteger(pid) || pid <= 0) continue;
      if (Number.isNaN(started) || started < bootedAt - 1000) continue;
      if (!processAlive(pid)) continue;
      const channel = found[1] as string;
      return `a listener for ${channel} is running under pid ${pid}; stop it with bots schedule uninstall listen:${channel}, then run the backup again`;
    }
  }
  return null;
}

/** The outcome of one tool process. */
interface ToolRun {
  code: number | null;
  spawnError: string | null;
  stderr: string;
}

/** Watch one spawned tool and collect its stderr, capped. */
function watchTool(child: ChildProcessWithoutNullStreams): Promise<ToolRun> {
  let stderr = '';
  let spawnError: string | null = null;
  let settled = false;
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk: string) => {
    if (stderr.length < 8192) stderr += chunk;
  });
  child.stdin.on('error', () => undefined);
  return new Promise<ToolRun>((done) => {
    const finish = (code: number | null) => {
      if (settled) return;
      settled = true;
      done({ code, spawnError, stderr });
    };
    child.on('error', (error: NodeJS.ErrnoException) => {
      spawnError = error.code ?? 'spawn-failed';
      finish(null);
    });
    child.on('close', (code) => finish(code));
  });
}

/** Spawn one tool with piped streams. */
function spawnTool(command: string, args: string[], signal?: AbortSignal): ChildProcessWithoutNullStreams {
  return spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'], ...(signal !== undefined ? { signal, killSignal: 'SIGKILL' as const } : {}) }) as ChildProcessWithoutNullStreams;
}

/** The age-missing refusal both verbs share. */
function ageMissing(): { ok: false; reason: string; detail: string } {
  return {
    ok: false,
    reason: 'backup-age-missing',
    detail: 'install age first (on Debian or Ubuntu run apt install age, on macOS run brew install age), then run this again',
  };
}

// ───────────────────────────────────────────────────────────────────
// 3. BACKUP
// ───────────────────────────────────────────────────────────────────

/** The trimmed public key, or the refusal of a missing or malformed one. */
function checkPublicKey(key: string | undefined): Result<string> {
  const publicKey = key?.trim() ?? '';
  if (publicKey === '') {
    return { ok: false, reason: 'backup-public-key-missing', detail: 'pass --recipient <age-public-key> naming the age public key this backup is for' };
  }
  if (!PUBLIC_KEY_PATTERN.test(publicKey)) {
    return { ok: false, reason: 'backup-public-key-invalid', detail: 'pass an age public key that starts with age1, such as the public key line age-keygen prints' };
  }
  return { ok: true, value: publicKey };
}

/**
 * Pack the state root and encrypt it to one file for an age public key.
 *
 * The tar stream pipes into age, so no readable copy is written. The output
 * lands in a temp sibling and renames into place only on success. A refusal
 * writes nothing.
 *
 * @returns The written file. Refusals include `backup-public-key-missing`,
 *   `backup-public-key-invalid`, `backup-host-active`, `backup-lease-held`,
 *   `backup-listener-running`, `backup-free-space`, `backup-link-refused`,
 *   `backup-age-missing` and `backup-failed`.
 */
export async function createBackup(input: CreateBackupInput): Promise<Result<BackupCreated>> {
  const checkedKey = checkPublicKey(input.publicKey);
  if (!checkedKey.ok) return checkedKey;
  const publicKey = checkedKey.value;
  const stateRoot = resolve(input.stateRoot);
  let rootInfo;
  try {
    rootInfo = statSync(stateRoot);
  } catch {
    return { ok: false, reason: 'backup-state-root-missing', detail: `no state root at ${stateRoot}` };
  }
  if (!rootInfo.isDirectory()) {
    return { ok: false, reason: 'backup-state-root-missing', detail: `${stateRoot} is not a folder` };
  }
  const host = readHostResult(stateRoot);
  if (!host.ok) {
    return { ok: false, reason: host.reason, detail: host.detail ?? 'the host file cannot be read' };
  }
  if (host.value.role === 'active') {
    return { ok: false, reason: 'backup-host-active', detail: 'this host is active; stand it down with bots host role standby, then run the backup again' };
  }
  const leaseDetail = heldLeaseDetail(stateRoot);
  if (leaseDetail !== null) return { ok: false, reason: 'backup-lease-held', detail: leaseDetail };
  const listenerDetail = runningListenerDetail(stateRoot);
  if (listenerDetail !== null) return { ok: false, reason: 'backup-listener-running', detail: listenerDetail };

  const walked = walkBackupTree(stateRoot);
  if (walked.refused !== null) {
    return { ok: false, reason: 'backup-link-refused', detail: `${walked.refused} is a link or a special file; backups pack regular files and folders only` };
  }

  const file = resolve(input.file);
  const parent = dirname(file);
  let parentInfo;
  try {
    parentInfo = statSync(parent);
  } catch {
    return { ok: false, reason: 'backup-output-unwritable', detail: `the folder ${parent} does not exist; pick a backup file in a folder that exists` };
  }
  if (!parentInfo.isDirectory()) {
    return { ok: false, reason: 'backup-output-unwritable', detail: `${parent} is not a folder` };
  }
  if (existsSync(file) && statSync(file).isDirectory()) {
    return { ok: false, reason: 'backup-output-unwritable', detail: `${file} is a folder; pick a file path for the backup` };
  }
  const relToRoot = file.startsWith(`${stateRoot}/`) ? file.slice(stateRoot.length + 1) : null;
  if (relToRoot !== null) {
    return { ok: false, reason: 'backup-output-inside-state', detail: 'pick a backup file outside the state root, so the backup does not pack itself' };
  }
  const free = input.freeSpaceBytes ?? freeBytesAt(parent);
  if (free !== null && walked.totalBytes > free) {
    return { ok: false, reason: 'backup-free-space', detail: `the state root holds about ${walked.totalBytes} bytes and only ${free} bytes are free at ${parent}; free space and run the backup again` };
  }

  const now = input.now ?? new Date();
  const manifest: BackupManifest = {
    version: BACKUP_VERSION,
    createdAt: now.toISOString(),
    sourceRole: host.value.role,
    totalBytes: walked.totalBytes,
    fileCount: walked.files.length,
  };
  const manifestDir = mkdtempSync(join(tmpdir(), 'bots-backup-manifest-'));
  const tempOut = join(parent, `.${basename(file)}.tmp-${randomBytes(6).toString('hex')}`);
  try {
    // The manifest holds counts only. It names no file and holds no value.
    writeFileSync(join(manifestDir, BACKUP_MANIFEST_NAME), `${JSON.stringify(manifest, null, 2)}\n`, { mode: STATE_FILE_MODE });
    // Folders go in only when no packed file sits under them. Passing a
    // folder with files under it would make tar pack the folder twice.
    const emptyDirs = walked.dirs.filter(
      (dir) => !walked.files.some((file) => file.startsWith(`${dir}/`)) && !walked.dirs.some((other) => other !== dir && other.startsWith(`${dir}/`)),
    );
    const entries = [...emptyDirs, ...walked.files].sort();
    const tar = spawnTool('tar', ['-cf', '-', '-C', stateRoot, ...entries, '-C', manifestDir, BACKUP_MANIFEST_NAME], input.signal);
    const age = spawnTool(input.ageCommand ?? 'age', ['-r', publicKey, '-o', tempOut], input.signal);
    tar.stdin.end();
    tar.stdout.pipe(age.stdin);
    const [tarRun, ageRun] = await Promise.all([watchTool(tar), watchTool(age)]);
    if (input.signal?.aborted === true) {
      return { ok: false, reason: 'backup-failed', detail: 'the packing took too long and was stopped' };
    }
    if (ageRun.spawnError === 'ENOENT') return ageMissing();
    if (tarRun.spawnError === 'ENOENT') {
      return { ok: false, reason: 'backup-failed', detail: 'tar is not on PATH; install tar and run the backup again' };
    }
    if (ageRun.code !== 0) {
      return { ok: false, reason: 'backup-failed', detail: firstLine(ageRun.stderr) ?? 'age could not encrypt the backup' };
    }
    if (tarRun.code !== 0) {
      return { ok: false, reason: 'backup-failed', detail: firstLine(tarRun.stderr) ?? 'tar could not pack the state root' };
    }
    const bytes = statSync(tempOut).size;
    renameSync(tempOut, file);
    return { ok: true, value: { file, bytes, files: walked.files.length } };
  } catch (error: unknown) {
    return { ok: false, reason: 'backup-failed', detail: error instanceof Error ? error.message : String(error) };
  } finally {
    rmSync(manifestDir, { recursive: true, force: true });
    rmSync(tempOut, { force: true });
  }
}

// ───────────────────────────────────────────────────────────────────
// 4. NIGHTLY BACKUP
// ───────────────────────────────────────────────────────────────────

function wait(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms));
}

/** What the serve process says about one mark: null until it holds its jobs for it, then the jobs still at work. */
function serveHoldState(configHome: string, holdId: string): { waitsFor: string[]; newestStartMs: number } | null {
  try {
    const state = JSON.parse(readFileSync(serveStateFile(configHome), 'utf8')) as {
      hold?: { id?: unknown; waitsFor?: unknown };
      jobs?: Record<string, { lastStartAt?: unknown }>;
    };
    if (state.hold?.id !== holdId || !Array.isArray(state.hold.waitsFor)) return null;
    const waitsFor = state.hold.waitsFor.filter((label): label is string => typeof label === 'string');
    const starts = waitsFor.map((label) => Date.parse(String(state.jobs?.[label]?.lastStartAt))).filter((at) => !Number.isNaN(at));
    return { waitsFor, newestStartMs: Math.max(0, ...starts) };
  } catch {
    return null;
  }
}

/** Whether a serve process lives here. A stale state of a living one still counts, because it can start a job any moment. */
function serveLives(configHome: string): boolean {
  return !checkServe({ configHome }).failures.some((failure) => failure.kind === 'process');
}

/** What every packed file looks like now, so a write during the packing shows. */
function treeStamp(stateRoot: string): string {
  const { dirs, files, refused } = walkBackupTree(stateRoot);
  const hash = createHash('sha256').update(JSON.stringify([dirs, refused]));
  for (const file of files) {
    let stamp = 'gone';
    try {
      const info = lstatSync(join(stateRoot, file), { bigint: true });
      stamp = `${info.ino} ${info.size} ${info.mtimeNs}`;
    } catch {
      // A file that went away between the walk and this look is a change too.
    }
    hash.update(`${file}\0${stamp}\0`);
  }
  return hash.digest('hex');
}

/**
 * Hold the jobs, lower the role and wait until nothing writes bot data any more.
 *
 * The jobs are held before the role goes down. A job on a standby host records a refusal and its
 * fire is lost, while a job that is held stays due and runs after the backup. A queued request that
 * a drain has not claimed yet stays in its inbox in the same way.
 */
async function quietHost(input: NightlyBackupInput, stateRoot: string, hold: HostHold): Promise<Result<null>> {
  const pollMs = input.pollMs ?? 1_000;
  const jobStartMs = input.jobStartMs ?? JOB_START_MS;
  const { configHome } = input;
  const holdUntil = Date.now() + (input.holdWaitMs ?? HOLD_WAIT_MS);
  while (serveLives(configHome) && serveHoldState(configHome, hold.id) === null) {
    if (Date.now() >= holdUntil) {
      return { ok: false, reason: 'backup-jobs-not-held', detail: 'bots host serve does not hold its jobs for this backup; restart it so it runs the current code and check that both use one state root' };
    }
    await wait(pollMs);
  }
  while (Date.now() - (serveHoldState(configHome, hold.id)?.newestStartMs ?? 0) < jobStartMs) await wait(pollMs);
  await input.onStep?.('held');
  const lowered = lowerForHostHold(stateRoot, hold);
  if (!lowered.ok) return lowered;
  await input.onStep?.('lowered');

  const busyUntil = Date.now() + (input.busyWaitMs ?? BUSY_WAIT_MS);
  for (;;) {
    if (!existsSync(hold.file)) return { ok: false, reason: 'backup-role-changed', detail: 'somebody set the role of this host while the backup waited, so it stopped and left that role alone' };
    const jobs = serveLives(configHome) ? serveHoldState(configHome, hold.id)?.waitsFor ?? ['a job of bots host serve'] : [];
    const busy = heldLeaseDetail(stateRoot) ?? runningListenerDetail(stateRoot) ?? (jobs.length > 0 ? `${jobs.join(', ')} still runs` : null);
    if (busy === null) return { ok: true, value: null };
    if (Date.now() >= busyUntil) return { ok: false, reason: BACKUP_BUSY, detail: `the host stayed busy, so nothing was packed; try again in an hour. Last seen: ${busy}` };
    await wait(pollMs);
  }
}

/**
 * Read one open file to its end, send it to a stream when there is one and return its SHA-256.
 * It fails when the stream takes nothing for the given time or goes away.
 */
async function passFile(fd: number, stream: NodeJS.WritableStream | null, stallMs: number): Promise<string> {
  const hash = createHash('sha256');
  let broken: Error | null = null;
  const onError = (error: Error): void => {
    broken = error;
  };
  stream?.on('error', onError);
  try {
    for (let at = 0; ; ) {
      // The stream keeps a chunk until it is sent, so each one needs a buffer of its own.
      const chunk = Buffer.allocUnsafe(STREAM_CHUNK_BYTES);
      const read = readSync(fd, chunk, 0, chunk.length, at);
      if (read === 0) break;
      at += read;
      hash.update(chunk.subarray(0, read));
      if (stream === null) continue;
      if (broken !== null) throw broken;
      if (!stream.write(chunk.subarray(0, read))) await once(stream, 'drain', { signal: AbortSignal.timeout(stallMs) });
    }
    // The caller ends the process after this, so the last bytes have to be out first.
    if (stream !== null) {
      await new Promise<void>((done, fail) => {
        const timer = setTimeout(() => fail(new Error('the last bytes were not taken')), stallMs);
        stream.write('', (error) => {
          clearTimeout(timer);
          if (error) fail(error);
          else done();
        });
      });
    }
    return hash.digest('hex');
  } finally {
    stream?.off('error', onError);
  }
}

/**
 * Back up a running host: hold its jobs, lower its role, wait for a busy run, pack and give the role back.
 *
 * A stream is encrypted into the temp folder first and leaves only after the role is back. The bots
 * then stand still for the packing alone and never for a slow connection. The file has no name any
 * more by that time, so nothing is left of it however this process ends.
 *
 * @returns What was written. Refusals are those of {@link createBackup} and `backup-already-running`,
 *   `backup-jobs-not-held`, `backup-busy`, `backup-role-changed`, `backup-state-changed` and `backup-stream-broken`.
 */
export async function createNightlyBackup(input: NightlyBackupInput): Promise<Result<NightlyBackupCreated>> {
  const checkedKey = checkPublicKey(input.publicKey);
  if (!checkedKey.ok) return checkedKey;
  const stateRoot = resolve(input.stateRoot);
  if (!existsSync(stateRoot)) return { ok: false, reason: 'backup-state-root-missing', detail: `no state root at ${stateRoot}` };
  const spool = input.file === null ? mkdtempSync(join(tmpdir(), BACKUP_SPOOL_PREFIX)) : null;
  const file = input.file ?? join(spool as string, 'backup.age');
  let fd: number | null = null;
  let hold: HostHold | null = null;
  try {
    const started = startHostHold(stateRoot, spool);
    if (!started.ok) return started;
    hold = started.value;
    await input.onStep?.('marked');
    const quiet = await quietHost(input, stateRoot, hold);
    if (!quiet.ok) return quiet;
    await input.onStep?.('quiet');

    const before = treeStamp(stateRoot);
    const made = await createBackup({
      stateRoot,
      file,
      publicKey: checkedKey.value,
      signal: AbortSignal.timeout(PACK_LIMIT_MS),
      ...(input.ageCommand !== undefined ? { ageCommand: input.ageCommand } : {}),
      ...(input.freeSpaceBytes !== undefined ? { freeSpaceBytes: input.freeSpaceBytes } : {}),
      ...(input.now !== undefined ? { now: input.now } : {}),
    });
    if (!made.ok) return made;
    // A person can still answer a question or start a run by hand, and half of that may be in the file.
    if (treeStamp(stateRoot) !== before) {
      rmSync(file, { force: true });
      return { ok: false, reason: 'backup-state-changed', detail: 'bot data changed while it was packed, so this backup was dropped; run it again' };
    }
    await input.onStep?.('packed');
    fd = openSync(file, 'r');
    // Ending the mark removes the folder of a stream, and the open file outlives its name.
    const role = endHostHold(stateRoot, hold);
    hold = null;
    await input.onStep?.('given-back');
    let sha256: string;
    try {
      sha256 = await passFile(fd, spool === null ? null : input.stream ?? null, input.streamStallMs ?? STREAM_STALL_MS);
    } catch (error: unknown) {
      return { ok: false, reason: 'backup-stream-broken', detail: `the backup could not be passed on (${error instanceof Error ? error.message : String(error)})` };
    }
    return { ok: true, value: { file: input.file, bytes: made.value.bytes, files: made.value.files, sha256, role } };
  } catch (error: unknown) {
    return { ok: false, reason: 'backup-failed', detail: error instanceof Error ? error.message : String(error) };
  } finally {
    if (hold !== null) endHostHold(stateRoot, hold);
    if (fd !== null) closeSync(fd);
    if (spool !== null) rmSync(spool, { recursive: true, force: true });
  }
}

// ───────────────────────────────────────────────────────────────────
// 5. RESTORE PASSES OVER THE ENCRYPTED STREAM
// ───────────────────────────────────────────────────────────────────

/** One decrypt pass into a tar process, with the tar stdout collected. */
async function decryptToTar(
  file: string,
  privateKeyFile: string,
  ageCommand: string,
  tarArgs: string[],
): Promise<{ age: ToolRun; tar: ToolRun; stdout: Buffer }> {
  const age = spawnTool(ageCommand, ['-d', '-i', privateKeyFile]);
  const tar = spawnTool('tar', tarArgs);
  const chunks: Buffer[] = [];
  tar.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
  const source = createReadStream(file);
  source.on('error', () => {
    try {
      age.stdin.destroy();
    } catch {
      // The watchers below report the failure.
    }
  });
  source.pipe(age.stdin);
  age.stdout.pipe(tar.stdin);
  const [ageRun, tarRun] = await Promise.all([watchTool(age), watchTool(tar)]);
  return { age: ageRun, tar: tarRun, stdout: Buffer.concat(chunks) };
}

/** The refusal a failed decrypt pass earns. */
function decryptRefusal(age: ToolRun): { ok: false; reason: string; detail: string } | null {
  if (age.spawnError === 'ENOENT') return ageMissing();
  if (age.code !== 0) {
    return { ok: false, reason: 'backup-decrypt-failed', detail: firstLine(age.stderr) ?? 'age could not decrypt this backup with the named key' };
  }
  return null;
}

/** Read the manifest member of an archive into memory. Null when it is not there. */
async function readManifest(file: string, privateKeyFile: string, ageCommand: string): Promise<Buffer | null> {
  for (const member of [BACKUP_MANIFEST_NAME, `./${BACKUP_MANIFEST_NAME}`]) {
    const pass = await decryptToTar(file, privateKeyFile, ageCommand, ['-xOf', '-', member]);
    if (pass.age.code === 0 && pass.tar.code === 0 && pass.stdout.length > 0) return pass.stdout;
  }
  return null;
}

/** The first bot-data path under a target, or null when the target holds none. `ignore` names one entry the caller put there itself. */
function firstBotDataPath(target: string, ignore: string | null = null): string | null {
  let info;
  try {
    info = lstatSync(target);
  } catch {
    return null;
  }
  if (!info.isDirectory()) return '(the state root path is not a folder)';
  const found: string[] = [];
  const visit = (relativeDir: string): void => {
    const absolute = relativeDir === '' ? target : join(target, relativeDir);
    let entries;
    try {
      entries = readdirSync(absolute, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      return;
    }
    for (const entry of entries) {
      const rel = relativeDir === '' ? entry.name : `${relativeDir}/${entry.name}`;
      // The status index rebuilds from run records. The registered roots file names old checkout paths. Neither counts as bot data.
      if (relativeDir === '' && (entry.name === 'index' || entry.name === 'registered-roots' || entry.name === ignore)) continue;
      if (entry.isDirectory()) {
        visit(rel);
        continue;
      }
      if (rel === 'index' || rel === 'registered-roots') continue;
      if (rel === 'host.json') continue;
      const parts = rel.split('/');
      if (parts.length === 2 && (parts[1] === 'setup.json' || parts[1] === 'setup.lock')) continue;
      found.push(rel);
    }
  };
  visit('');
  return found.length === 0 ? null : (found[0] as string);
}

/**
 * The folders a Linux mount table names as mount points.
 *
 * @param mountinfo - The text of `/proc/self/mountinfo`, which writes a space, a tab, a line end and a backslash in a path as an octal escape.
 */
export function mountPointsOf(mountinfo: string): Set<string> {
  const points = mountinfo.split('\n').map((line) => line.split(' ')[4]).filter((point): point is string => point !== undefined);
  return new Set(points.map((point) => point.replace(/\\([0-7]{3})/g, (_, octal: string) => String.fromCharCode(Number.parseInt(octal, 8)))));
}

/** Whether a folder is a mount point of this host. False where no mount table can be read. */
function isMountPoint(folder: string): boolean {
  try {
    return mountPointsOf(readFileSync('/proc/self/mountinfo', 'utf8')).has(realpathSync(folder));
  } catch {
    return false;
  }
}

/** Whether a state root has to stay where it is: a mount point, or a folder whose parent this user cannot change. */
function cannotRename(target: string, parent: string): boolean {
  if (!existsSync(target)) return false;
  // A folder of the same disk that is mounted onto itself shows the device of its parent, so the mount table is read too.
  if (statSync(target).dev !== statSync(parent).dev || isMountPoint(target)) return true;
  try {
    accessSync(parent, constants.W_OK);
    return false;
  } catch {
    return true;
  }
}

/** The start of the staging folder name of one state root. */
function stagingPrefix(target: string): string {
  return `.${basename(target)}.restore-`;
}

/** The start of the name an old state root gets beside the new one while a restore swaps the two. */
function trashPrefix(target: string): string {
  return `.${basename(target)}.old-`;
}

/** The first folder inside a folder whose name passes a test, or null. A folder that cannot be read holds none. */
function findFolder(folder: string, test: (name: string) => boolean): string | null {
  try {
    return readdirSync(folder, { withFileTypes: true }).find((entry) => entry.isDirectory() && test(entry.name))?.name ?? null;
  } catch {
    return null;
  }
}

/**
 * What to do about a folder a stopped restore left in this state root or beside it, or null when there is none.
 *
 * @param own - The staging folder name of the restore that asks, which is no leftover.
 */
function stoppedRestoreDetail(target: string, own: string | null = null): string | null {
  const isStaging = (name: string): boolean => name !== own && name.startsWith(stagingPrefix(target)) && isRestoreStagingName(name);
  const parent = dirname(target);
  const trash = findFolder(parent, (name) => name.startsWith(trashPrefix(target)) && /^[0-9a-f]{12}$/.test(name.slice(trashPrefix(target).length)));
  if (trash !== null) {
    return `${join(parent, trash)} is left of a restore that was stopped and holds the state root that stood here before. When no restore runs now, save what you still need from it, remove that folder and run the restore again`;
  }
  const beside = findFolder(parent, isStaging);
  if (beside !== null) {
    return `${join(parent, beside)} is left of a restore that was stopped and holds a readable copy of the backup. When no restore runs now, remove that folder and run the restore again`;
  }
  const left = findFolder(target, isStaging);
  if (left === null) return null;
  const folder = join(target, left);
  let old: string | undefined;
  try {
    old = readdirSync(folder).find((name) => name.startsWith(OLD_PARTS_PREFIX));
  } catch {
    // A folder that cannot be read is named like one that never moved anything.
  }
  return old === undefined
    ? `${folder} is left of a restore that was stopped before it changed anything here. When no restore runs now, remove that folder and run the restore again`
    : `${folder} is left of a restore that was stopped halfway. What stood here before lies in ${join(folder, old)} and may partly stand in ${target} itself. When no restore runs now, save what you still need from both, empty ${target} and run the restore again`;
}

/** A move that failed and could not be taken back whole, so its staging folder still holds old files. */
class MoveNotUndoneError extends Error {}

/**
 * Move a checked staging tree that lies inside the target into the target, part by part. The host file
 * goes first, so a stop halfway leaves a standby host. A failure puts everything back and throws.
 *
 * @throws MoveNotUndoneError when a part could not be put back. The host then stays on standby, and the
 *   caller must keep the staging folder.
 */
function moveIntoPlace(staging: string, target: string): void {
  const hostFile = join(target, 'host.json');
  const oldHost = existsSync(hostFile) ? readFileSync(hostFile) : null;
  const incoming = readdirSync(staging).filter((name) => name !== 'host.json');
  const aside = mkdtempSync(join(staging, OLD_PARTS_PREFIX));
  if (oldHost !== null) writeFileSync(join(aside, 'host.json'), oldHost, { mode: STATE_FILE_MODE });
  const undo: Array<() => void> = [];
  const move = (from: string, to: string): void => {
    renameSync(from, to);
    undo.push(() => renameSync(to, from));
  };
  try {
    renameSync(join(staging, 'host.json'), hostFile);
    for (const name of readdirSync(target)) {
      // The filesystem of a volume owns lost+found, and nobody but root can move it.
      if (name === basename(staging) || name === 'host.json' || name === 'lost+found') continue;
      move(join(target, name), join(aside, name));
    }
    // A run that started before the restore can write until its folder moved, and that file is not in the copy.
    const late = firstBotDataPath(aside);
    if (late !== null) throw new Error(`${late} was written while the restore ran, so stop the bot runs of this host`);
    for (const name of incoming) {
      if (existsSync(join(target, name)) && !lstatSync(join(target, name)).isDirectory()) {
        throw new Error(`${name} was written while the restore ran, so stop the bot runs of this host`);
      }
      move(join(staging, name), join(target, name));
    }
  } catch (error: unknown) {
    let isUndone = true;
    const attempt = (step: () => void): void => {
      try {
        step();
      } catch {
        isUndone = false;
      }
    };
    for (const step of undo.reverse()) attempt(step);
    // The old role comes back only with all old files, so a half restored host starts no scheduled work.
    if (isUndone) attempt(() => (oldHost === null ? rmSync(hostFile, { force: true }) : writeFileSync(hostFile, oldHost, { mode: STATE_FILE_MODE })));
    if (isUndone) throw error;
    throw new MoveNotUndoneError(error instanceof Error ? error.message : String(error));
  }
}

/** Remove every entry of a folder and leave the folder standing empty. */
function clearFolder(folder: string): void {
  mkdirSync(folder, { recursive: true, mode: STATE_DIR_MODE });
  for (const name of readdirSync(folder)) {
    rmSync(join(folder, name), { recursive: true, force: true });
  }
}

/** Remove everything a backup never packs, so a crafted archive cannot bring it back either. */
function dropExcluded(staging: string, relativePath: string): void {
  for (const entry of readdirSync(join(staging, relativePath), { withFileTypes: true })) {
    const path = `${relativePath}/${entry.name}`;
    if (backupExcludedRelativePath(path)) rmSync(join(staging, path), { recursive: true, force: true });
    else if (entry.isDirectory()) dropExcluded(staging, path);
  }
}

/** One identity folder after the restore rules, or a thrown failure. */
interface IdentityOutcome {
  waitingRequests: string[];
  waitingMessages: string[];
  droppedStandingPermissions: number;
}

/** Apply the restore rules to one extracted identity folder. */
function transformIdentity(staging: string, dirName: string, now: Date): IdentityOutcome {
  const base = join(staging, dirName);
  clearFolder(join(base, 'leases'));
  let droppedStandingPermissions = 0;
  const grants = join(base, 'grants');
  mkdirSync(grants, { recursive: true, mode: STATE_DIR_MODE });
  for (const name of readdirSync(grants)) {
    const path = join(grants, name);
    if (lstatSync(path).isFile()) droppedStandingPermissions += 1;
    rmSync(path, { recursive: true, force: true });
  }
  rmSync(join(base, 'grants.lock'), { force: true });

  const requestsRoot = join(base, 'requests');
  for (const folder of ['inbox', 'tmp', 'claimed', 'done', 'quarantine', 'seen']) {
    mkdirSync(join(requestsRoot, folder), { recursive: true, mode: STATE_DIR_MODE });
  }
  const waitingRequests: string[] = [];
  for (const folder of ['inbox', 'claimed']) {
    const sourceDir = join(requestsRoot, folder);
    for (const name of readdirSync(sourceDir).sort()) {
      const path = join(sourceDir, name);
      if (!lstatSync(path).isFile()) continue;
      if (folder === 'claimed' && name.endsWith('.owner.json')) {
        rmSync(path, { force: true });
        continue;
      }
      if (!name.endsWith('.json')) {
        rmSync(path, { force: true });
        continue;
      }
      const requestId = name.slice(0, -'.json'.length);
      const reason = {
        name,
        requestId,
        reason: RESTORE_WAITING_REASON,
        detail: 'A host restore set this waiting request aside so it cannot run by itself. Review it and move it back to inbox when it should run.',
        quarantinedAt: now.toISOString(),
      };
      writeFileSync(join(requestsRoot, 'quarantine', `${name}.reason.json`), `${JSON.stringify(reason, null, 2)}\n`, { mode: STATE_FILE_MODE });
      renameSync(path, join(requestsRoot, 'quarantine', name));
      waitingRequests.push(requestId);
    }
  }
  clearFolder(join(requestsRoot, 'tmp'));

  const waitingMessages: string[] = [];
  const queue = join(base, 'channels', 'queue');
  if (existsSync(queue)) {
    for (const name of readdirSync(queue).sort()) {
      const path = join(queue, name);
      if (name.includes('.claim')) {
        rmSync(path, { force: true });
        continue;
      }
      if (!name.endsWith('.json') || !lstatSync(path).isFile()) continue;
      let entry: Record<string, unknown>;
      try {
        entry = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
      } catch {
        continue;
      }
      if (entry.state !== 'queued' && entry.state !== 'sending') continue;
      const attempts = typeof entry.attempts === 'number' ? entry.attempts : 0;
      const parts = Array.isArray(entry.parts) ? (entry.parts as Array<Record<string, unknown>>) : [];
      const partLanded = parts.some((part) => part.state === 'delivered' || part.state === 'unknown');
      const mayHaveLanded = entry.state === 'sending' || attempts > 0 || partLanded;
      entry.state = mayHaveLanded ? 'unknown' : 'failed';
      entry.nextAttemptAt = null;
      entry.updatedAt = now.toISOString();
      entry.error = {
        kind: RESTORE_WAITING_KIND,
        message: 'Set aside by a host restore so this message cannot send by itself. Review it in the dead letter list.',
        unsupported: false,
        retryable: false,
        sentBeforeError: mayHaveLanded,
      };
      if (mayHaveLanded) entry.mayHaveLanded = true;
      else delete entry.mayHaveLanded;
      if (Array.isArray(entry.parts)) {
        entry.parts = (entry.parts as Array<Record<string, unknown>>).map((part) =>
          part.state === 'sending' ? { ...part, state: 'unknown' } : part,
        );
      }
      writeFileSync(path, `${JSON.stringify(entry, null, 2)}\n`, { mode: STATE_FILE_MODE });
      waitingMessages.push(typeof entry.idempotencyKey === 'string' ? entry.idempotencyKey : name.slice(0, -'.json'.length));
    }
  }
  dropExcluded(staging, dirName);
  // The sweep takes these two folders with their contents. The runtime expects them to be there.
  clearFolder(join(base, 'leases'));
  clearFolder(join(requestsRoot, 'tmp'));
  waitingRequests.sort();
  waitingMessages.sort();
  return { waitingRequests, waitingMessages, droppedStandingPermissions };
}

/** The keychain-backed secret names of one staging tree, by name only. */
function collectResetSecrets(staging: string): string[] {
  const names = new Set<string>();
  const readIndex = (path: string): void => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(path, 'utf8'));
    } catch {
      return;
    }
    if (typeof parsed !== 'object' || parsed === null) return;
    const entries = (parsed as { entries?: unknown }).entries;
    if (typeof entries !== 'object' || entries === null) return;
    for (const [name, raw] of Object.entries(entries as Record<string, unknown>)) {
      if (typeof raw === 'object' && raw !== null && (raw as { backend?: unknown }).backend === 'keychain') names.add(name);
    }
  };
  for (const dir of identityDirNames(staging)) {
    readIndex(join(staging, dir, 'secrets', 'index.json'));
    const owners = join(staging, dir, 'secrets', 'owners');
    try {
      for (const owner of readdirSync(owners)) readIndex(join(owners, owner, 'index.json'));
    } catch {
      // No owner vaults on this identity.
    }
  }
  return [...names].sort();
}

/** The schedule ids and executor kinds one staging tree names. */
function collectInstallInfo(staging: string): { schedules: string[]; executorLogins: string[] } {
  const schedules = new Set<string>();
  const logins = new Set<string>();
  const addPin = (pin: unknown): void => {
    if (typeof pin === 'object' && pin !== null && typeof (pin as { kind?: unknown }).kind === 'string') {
      logins.add((pin as { kind: string }).kind);
    }
  };
  for (const dir of identityDirNames(staging)) {
    const installs = join(staging, dir, 'installs');
    let names: string[];
    try {
      names = readdirSync(installs).sort();
    } catch {
      continue;
    }
    for (const name of names) {
      if (!name.endsWith('.json')) continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(readFileSync(join(installs, name), 'utf8'));
      } catch {
        continue;
      }
      if (typeof parsed !== 'object' || parsed === null) continue;
      const record = parsed as { botId?: unknown; executor?: unknown; executors?: unknown };
      if (typeof record.botId === 'string' && record.botId !== '') schedules.add(record.botId);
      addPin(record.executor);
      if (Array.isArray(record.executors)) for (const pin of record.executors) addPin(pin);
    }
  }
  return { schedules: [...schedules].sort(), executorLogins: [...logins].sort() };
}

/** The roster of each identity in one staging tree. */
function collectRosters(staging: string): RestoreReport['rosters'] {
  const rosters: RestoreReport['rosters'] = [];
  for (const dir of identityDirNames(staging)) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(join(staging, dir, 'operators.json'), 'utf8'));
    } catch {
      continue;
    }
    if (typeof parsed !== 'object' || parsed === null) continue;
    const record = parsed as { owner?: unknown; members?: unknown };
    let identity = dir;
    try {
      identity = decodeURIComponent(dir);
    } catch {
      identity = dir;
    }
    rosters.push({
      identity,
      owner: typeof record.owner === 'string' ? record.owner : null,
      members: Array.isArray(record.members) ? record.members.filter((name): name is string => typeof name === 'string') : [],
    });
  }
  return rosters;
}

/** Enforce owner-only modes on every folder and file of a staging tree. */
function enforceModes(root: string): void {
  const visit = (folder: string): void => {
    chmodSync(folder, STATE_DIR_MODE);
    for (const name of readdirSync(folder)) {
      const path = join(folder, name);
      const info = lstatSync(path);
      if (info.isDirectory()) visit(path);
      else if (info.isFile()) chmodSync(path, STATE_FILE_MODE);
    }
  };
  visit(root);
}

// ───────────────────────────────────────────────────────────────────
// 6. RESTORE
// ───────────────────────────────────────────────────────────────────

/**
 * Unpack a backup into an empty state root and leave the host on standby.
 *
 * Validation runs on the encrypted stream before any byte is extracted. The
 * extracted tree waits in a staging folder beside the target until every
 * rule has been applied, or inside the target when that folder cannot be
 * renamed. Only then does it move into place. A refusal at
 * any earlier step changes nothing on this host. A failed move is taken back,
 * and when that fails too the detail names the folder with the old files.
 *
 * @returns The restore report. Refusals include `backup-private-key-missing`,
 *   `backup-private-key-unreadable`, `backup-decrypt-failed`,
 *   `backup-version-newer`, `backup-archive-outside-path`,
 *   `backup-archive-link`, `backup-archive-invalid`, `backup-manifest-invalid`,
 *   `restore-state-invalid`, `restore-state-not-empty`, `restore-free-space`,
 *   `restore-failed` and `backup-age-missing`.
 */
export async function restoreBackup(input: RestoreBackupInput): Promise<Result<RestoreReport>> {
  const privateKeyFile = input.privateKeyFile?.trim() ?? '';
  if (privateKeyFile === '') {
    return { ok: false, reason: 'backup-private-key-missing', detail: 'pass --private-key <key-file> naming the age private key file for this backup' };
  }
  const file = resolve(input.file);
  const keyPath = resolve(privateKeyFile);
  try {
    if (!statSync(keyPath).isFile()) throw new Error('not a file');
  } catch {
    return { ok: false, reason: 'backup-private-key-unreadable', detail: `cannot read a private key file at ${keyPath}; pass --private-key naming the key file age-keygen wrote` };
  }
  try {
    if (!statSync(file).isFile()) throw new Error('not a file');
  } catch {
    return { ok: false, reason: 'backup-file-missing', detail: `no backup file at ${file}` };
  }
  const target = resolve(input.stateRoot);
  if (target === dirname(target)) {
    return { ok: false, reason: 'restore-state-invalid', detail: 'the state root cannot be the filesystem root' };
  }
  let linkedTo: string | null = null;
  try {
    if (lstatSync(target).isSymbolicLink()) linkedTo = resolve(dirname(target), readlinkSync(target));
  } catch {
    // A state root that is not there yet is no link.
  }
  if (linkedTo !== null) {
    return { ok: false, reason: 'restore-state-invalid', detail: `the state root ${target} is a link to ${linkedTo}; set SKILLED_BOTS_STATE_ROOT to that folder and run the restore again` };
  }
  const stopped = stoppedRestoreDetail(target);
  if (stopped !== null) return { ok: false, reason: 'restore-state-not-empty', detail: stopped };
  const held = firstBotDataPath(target);
  if (held !== null) {
    return { ok: false, reason: 'restore-state-not-empty', detail: `${target} already holds bot data at ${held}; restore into an empty state root, or remove that data first` };
  }
  const ageCommand = input.ageCommand ?? 'age';

  const listed = await decryptToTar(file, keyPath, ageCommand, ['-tf', '-']);
  const decryptFailure = decryptRefusal(listed.age);
  if (decryptFailure !== null) return decryptFailure;
  if (listed.tar.spawnError === 'ENOENT') {
    return { ok: false, reason: 'backup-archive-invalid', detail: 'tar is not on PATH; install tar and run the restore again' };
  }
  if (listed.tar.code !== 0) {
    return { ok: false, reason: 'backup-archive-invalid', detail: firstLine(listed.tar.stderr) ?? 'tar could not read this backup' };
  }
  const names = listed.stdout.toString('utf8').split('\n').filter((line) => line !== '');

  const verbose = await decryptToTar(file, keyPath, ageCommand, ['-tvf', '-']);
  const verboseFailure = decryptRefusal(verbose.age);
  if (verboseFailure !== null) return verboseFailure;
  if (verbose.tar.code !== 0) {
    return { ok: false, reason: 'backup-archive-invalid', detail: firstLine(verbose.tar.stderr) ?? 'tar could not read this backup' };
  }
  const typeLines = verbose.stdout.toString('utf8').split('\n').filter((line) => line !== '');
  if (typeLines.length !== names.length) {
    return { ok: false, reason: 'backup-archive-invalid', detail: 'the backup listing changed between passes; run the restore again' };
  }
  for (const [index, rawName] of names.entries()) {
    const name = rawName.startsWith('./') ? rawName.slice(2) : rawName;
    const typeChar = (typeLines[index] as string).charAt(0);
    if (typeChar === 'l' || typeChar === 'h') {
      return { ok: false, reason: 'backup-archive-link', detail: `the backup holds a link at ${name}; a restore refuses links` };
    }
    if (typeChar !== '-' && typeChar !== 'd') {
      return { ok: false, reason: 'backup-archive-invalid', detail: `the backup entry ${name} is not a regular file or folder` };
    }
    if (name === '' || name === '.') continue;
    const parts = name.split('/');
    if (name.startsWith('/') || /^[A-Za-z]:/.test(name) || parts.includes('..')) {
      return { ok: false, reason: 'backup-archive-outside-path', detail: `the backup holds a path outside the state root at ${rawName}; a restore refuses it before writing` };
    }
  }

  const manifestBytes = await readManifest(file, keyPath, ageCommand);
  if (manifestBytes === null) {
    return { ok: false, reason: 'backup-manifest-invalid', detail: 'this file holds no backup manifest; pass the file a host backup wrote' };
  }
  let manifest: BackupManifest;
  try {
    const parsed = JSON.parse(manifestBytes.toString('utf8')) as Partial<BackupManifest>;
    if (typeof parsed.version !== 'number' || !Number.isInteger(parsed.version) || parsed.version < 1) throw new Error('bad version');
    manifest = {
      version: parsed.version,
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : '',
      sourceRole: typeof parsed.sourceRole === 'string' ? parsed.sourceRole : 'unknown',
      totalBytes: typeof parsed.totalBytes === 'number' && Number.isFinite(parsed.totalBytes) ? parsed.totalBytes : 0,
      fileCount: typeof parsed.fileCount === 'number' ? parsed.fileCount : 0,
    };
  } catch {
    return { ok: false, reason: 'backup-manifest-invalid', detail: 'the backup manifest does not parse; pass the file a host backup wrote' };
  }
  if (manifest.version > BACKUP_VERSION) {
    return {
      ok: false,
      reason: 'backup-version-newer',
      detail: `this backup is format ${manifest.version} and this bots reads format ${BACKUP_VERSION}; update bots, then run the restore again`,
    };
  }

  const parent = dirname(target);
  const now = input.now ?? new Date();
  let staging: string;
  let inside: boolean;
  try {
    mkdirSync(parent, { recursive: true, mode: STATE_DIR_MODE });
    // A crafted manifest can claim a tiny size. The encrypted file size is the floor the guard trusts.
    const needed = Math.max(manifest.totalBytes, statSync(file).size);
    inside = cannotRename(target, parent);
    const place = inside ? target : parent;
    const free = input.freeSpaceBytes ?? freeBytesAt(place);
    if (free !== null && needed > free) {
      return { ok: false, reason: 'restore-free-space', detail: `the backup needs about ${needed} bytes and only ${free} bytes are free at ${place}; free space and run the restore again` };
    }
    staging = mkdtempSync(join(place, stagingPrefix(target)));
  } catch {
    return { ok: false, reason: 'backup-archive-invalid', detail: 'the restore staging folder cannot be made beside the state root or in it; free space or fix the rights of these folders, then run the restore again' };
  }
  let swapped = false;
  let isStagingKept = false;
  try {
    // Two restores into one target each make their folder first and look second, so at least one sees the other.
    const other = stoppedRestoreDetail(target, basename(staging));
    if (other !== null) return { ok: false, reason: 'restore-state-not-empty', detail: other };
    const extracted = await decryptToTar(file, keyPath, ageCommand, ['-xpf', '-', '-C', staging]);
    const extractFailure = decryptRefusal(extracted.age);
    if (extractFailure !== null) return extractFailure;
    if (extracted.tar.code !== 0) {
      return { ok: false, reason: 'backup-archive-invalid', detail: firstLine(extracted.tar.stderr) ?? 'tar could not unpack this backup' };
    }
    rmSync(join(staging, BACKUP_MANIFEST_NAME), { force: true });
    for (const name of readdirSync(staging)) {
      if (backupExcludedRelativePath(name)) rmSync(join(staging, name), { recursive: true, force: true });
    }

    let sourceRole = 'unknown';
    let hostName = hostname();
    try {
      const parsed = JSON.parse(readFileSync(join(staging, 'host.json'), 'utf8')) as { name?: unknown; role?: unknown };
      if (parsed.role === 'active' || parsed.role === 'standby') sourceRole = parsed.role;
      if (typeof parsed.name === 'string' && parsed.name.trim() !== '') hostName = parsed.name.trim();
    } catch {
      sourceRole = 'unknown';
    }

    const waitingRequests: string[] = [];
    const waitingMessages: string[] = [];
    let droppedStandingPermissions = 0;
    for (const dir of identityDirNames(staging)) {
      const outcome = transformIdentity(staging, dir, now);
      waitingRequests.push(...outcome.waitingRequests);
      waitingMessages.push(...outcome.waitingMessages);
      droppedStandingPermissions += outcome.droppedStandingPermissions;
    }
    waitingRequests.sort();
    waitingMessages.sort();
    const resetSecrets = collectResetSecrets(staging);
    const installs = collectInstallInfo(staging);
    const rosters = collectRosters(staging);

    writeStateFile(join(staging, 'host.json'), { name: hostName, role: 'standby' });
    enforceModes(staging);

    const trash = join(parent, `${trashPrefix(target)}${randomBytes(6).toString('hex')}`);
    // Writes can land in the target while the decrypt passes run. Check again right before the swap so that data is never renamed away in silence.
    const heldAgain = firstBotDataPath(target, inside ? basename(staging) : null);
    if (heldAgain !== null) {
      return { ok: false, reason: 'restore-state-not-empty', detail: `${target} already holds bot data at ${heldAgain}; restore into an empty state root, or remove that data first` };
    }
    let movedAside = false;
    try {
      if (inside) {
        moveIntoPlace(staging, target);
        try {
          chmodSync(target, STATE_DIR_MODE);
        } catch {
          // The root of a mounted volume can belong to another user. Every folder in it is owner-only already.
        }
      } else {
        if (existsSync(target)) {
          renameSync(target, trash);
          movedAside = true;
        }
        renameSync(staging, target);
      }
      swapped = true;
    } catch (error: unknown) {
      if (error instanceof MoveNotUndoneError) {
        isStagingKept = true;
        return { ok: false, reason: 'restore-failed', detail: `${error.message}. Not every old file could be put back, so this host is on standby. ${stoppedRestoreDetail(target) ?? `The old files lie in ${staging}`}` };
      }
      if (movedAside) {
        try {
          if (!existsSync(target)) renameSync(trash, target);
        } catch {
          // The detail below names the folder that still holds the old root.
        }
      }
      const kept = movedAside && existsSync(trash) ? `. The state root that stood here before lies in ${trash}` : '';
      return { ok: false, reason: 'restore-failed', detail: `${error instanceof Error ? error.message : String(error)}${kept}; fix that and run the restore again` };
    }
    if (movedAside) {
      try {
        rmSync(trash, { recursive: true, force: true });
      } catch {
        // The swap already landed. A leftover trash folder must not turn a finished restore into a refusal.
      }
    }

    return {
      ok: true,
      value: {
        version: manifest.version,
        sourceRole,
        role: 'standby',
        waitingRequests,
        waitingMessages,
        droppedStandingPermissions,
        resetSecrets,
        executorLogins: installs.executorLogins,
        schedules: installs.schedules,
        rosters,
      },
    };
  } catch (error: unknown) {
    if (swapped) {
      return { ok: false, reason: 'restore-failed', detail: error instanceof Error ? error.message : String(error) };
    }
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, reason: 'backup-archive-invalid', detail: `the backup archive shape cannot be restored (${firstLine(message) ?? 'unknown error'}); pass the file a host backup wrote` };
  } finally {
    // Inside the target the staging folder outlives the move and holds what stood there before.
    if (!isStagingKept && (!swapped || inside)) {
      try {
        rmSync(staging, { recursive: true, force: true });
      } catch {
        // A leftover folder must not turn a finished restore into a refusal.
      }
    }
  }
}
