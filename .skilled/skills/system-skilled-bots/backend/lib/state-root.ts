// ───────────────────────────────────────────────────────────────────
// MODULE: State Layout (user-level state root and in-tree run root)
// ───────────────────────────────────────────────────────────────────
//
// Bots keep state in exactly two places. Everything a run must not be able
// to write (requests, leases, switches, needs-you items, run records,
// install records, the index and the registered roots) lives under a
// user-level state root outside every checkout: a switch the run can write
// is no switch. Dispatch receipts live there too, one folder per run,
// because a receipt records the command line, and for a kind that takes its
// prompt on argv that is the whole prompt. Only run evidence a child may
// read without harm (ledgers, logs, transcripts) lives in the Skilled tree,
// under its gitignored .state folder, so it sits next to the code that
// produced it without ever reaching git status.
// Every caller takes its paths from here, so no caller joins a state path
// by hand.

import { createHash, randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { appendFileSync, chmodSync, closeSync, constants, existsSync, fstatSync, ftruncateSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, realpathSync, renameSync, rmSync, unlinkSync, writeFileSync, writeSync } from 'node:fs';
import { homedir, hostname } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';

import { writeStateAtomic } from '../engine/atomic-state.js';
import { ALL_ACTION_KINDS, ALWAYS_ASKED_KINDS, PLACE_KINDS } from './action-kind.js';
import { identityKey } from './identity.js';

import type { ActionKind } from './action-kind.js';
import type { RepoConfig, Result } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The folder name used under both roots. */
export const TOOL_FOLDER = 'system-skilled-bots';

/** Where run folders live, relative to the Skilled tree. */
export const RUN_ROOT_RELATIVE = join('.skilled', 'skills', '.state', TOOL_FOLDER);

/**
 * The state root an installed job carries in its own environment. It outranks
 * the checkout's `bots/config.json`, which a run with checkout write access
 * could edit to point every switch, hold and lease lookup somewhere empty.
 */
export const PINNED_STATE_ROOT_ENV = 'SKILLED_BOTS_STATE_ROOT';

/** Owner-only, the same rule the env-secret guard applies to its state. */
export const STATE_DIR_MODE = 0o700;

/** Owner-only, the mode every channel and roster file is written with. */
export const STATE_FILE_MODE = 0o600;

const GIT_TIMEOUT_MS = 10_000;

/** Request queue folders; only inbox/ is watched. */
export const REQUEST_FOLDERS = ['inbox', 'tmp', 'claimed', 'done', 'quarantine', 'seen'] as const;

/** One request queue folder name. */
export type RequestFolder = (typeof REQUEST_FOLDERS)[number];

/** The user-level folders of one repository identity. */
export interface IdentityStatePaths {
  base: string;
  requests: { root: string } & Record<RequestFolder, string>;
  leases: string;
  switches: string;
  needsYou: string;
  records: string;
  installs: string;
  /** Dispatch receipts, one folder per run. */
  receipts: string;
  /** Per-bot routine state files, made by their writer on first write. */
  routines: string;
  /** One state file per watch rule, made owner-only by its writer on first write. */
  watches: string;
  /** Per-bot spend-window state files, made owner-only by their writer on first write and never by a read. */
  spendWindows: string;
  /** Per-bot memory files, made owner-only by the first append and never by a read. */
  memory: string;
  /** One ticket state file per bot, made owner-only by its writer on first write and never by a read. */
  tickets: string;
  /** The vault's index, lock and value files, owner-only so no other OS user reads a stored value. */
  secrets: string;
  /** Skill drafts awaiting review, one folder per run id, made owner-only by their writer and never by a read. */
  proposals: string;
  /** One append-only conversation file per conversation, owner-only because each holds a person's words. */
  conversations: string;
}

/** Entries shared across identities, beside the identity folders. */
export interface SharedStatePaths {
  index: string;
  registeredRoots: string;
  /** The durable authority record the append gateway admits bot result events by. */
  authority: string;
}

/** The registered-roots file: every checkout path seen for each identity, and the identities retired from status. */
interface RegisteredRootsFile {
  roots: Record<string, string[]>;
  retired?: Record<string, RetiredIdentity>;
}

/** An identity `bots status --unregister` retired. Its rows are hidden; nothing of it is deleted. */
export interface RetiredIdentity {
  identity: string;
  retiredAt: string;
}

const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

// ───────────────────────────────────────────────────────────────────
// 2. USER-LEVEL STATE ROOT
// ───────────────────────────────────────────────────────────────────

/**
 * Resolve the user-level state root.
 *
 * @param config - The repository config; its `stateRoot` replaces the default.
 * @param env - The environment read for the pinned root, XDG_STATE_HOME and HOME.
 * @returns The root an installed job pinned, else the config's override, else
 *   `${XDG_STATE_HOME:-$HOME/.local/state}/system-skilled-bots`.
 */
export function userStateRoot(config: Pick<RepoConfig, 'stateRoot'>, env: NodeJS.ProcessEnv = process.env): string {
  const pinned = env[PINNED_STATE_ROOT_ENV]?.trim();
  if (pinned && isAbsolute(pinned)) return resolve(pinned);
  if (config.stateRoot !== null) return resolve(config.stateRoot);
  const xdg = env.XDG_STATE_HOME?.trim();
  const base = xdg ? xdg : join(env.HOME?.trim() || homedir(), '.local', 'state');
  return resolve(base, TOOL_FOLDER);
}

/**
 * Name every user-level folder of one identity. Creates nothing.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 */
export function identityStatePaths(stateRoot: string, identity: string): IdentityStatePaths {
  const base = join(stateRoot, identityKey(identity));
  const requestsRoot = join(base, 'requests');
  const requests = { root: requestsRoot } as IdentityStatePaths['requests'];
  for (const folder of REQUEST_FOLDERS) requests[folder] = join(requestsRoot, folder);
  return {
    base,
    requests,
    leases: join(base, 'leases'),
    switches: join(base, 'switches'),
    needsYou: join(base, 'needs-you'),
    records: join(base, 'records'),
    installs: join(base, 'installs'),
    receipts: join(base, 'receipts'),
    routines: join(base, 'routines'),
    watches: join(base, 'watches'),
    spendWindows: join(base, 'spend-windows'),
    memory: join(base, 'memory'),
    tickets: join(base, 'tickets'),
    secrets: join(base, 'secrets'),
    proposals: join(base, 'proposals'),
    conversations: join(base, 'conversations'),
  };
}

/** The roles a host may hold: only an active host fires schedules and drains. */
export const HOST_ROLES = ['active', 'standby'] as const;

/** One of the roles a host may hold. */
export type HostRole = (typeof HOST_ROLES)[number];

/** How a host holds run leases: its local pid lease by default, or the shared state service. */
export const HOST_STATE_MODES = ['local', 'shared'] as const;

/** One of the two state modes a host file may declare. */
export type HostStateMode = (typeof HOST_STATE_MODES)[number];

/** The optional state section of the host file; absent or `local` keeps the pid lease. */
export interface HostStateConfig {
  mode: HostStateMode;
  /** The shared state service base URL; required in shared mode. */
  url?: string;
  /** This host's bearer token for the shared state service; required in shared mode. */
  token?: string;
}

/** What the host file holds: the machine's name, role and optional state mode. */
export interface HostRecord {
  name: string;
  role: HostRole;
  state?: HostStateConfig;
}

/** Check the optional state section of a host file; a malformed section is host-file-invalid. */
function readHostState(value: unknown): Result<HostStateConfig | undefined> {
  if (value === undefined) return { ok: true, value: undefined };
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { ok: false, reason: 'host-file-invalid', detail: 'host.json state must be an object' };
  }
  const record = value as { mode?: unknown; url?: unknown; token?: unknown };
  if (record.mode !== 'local' && record.mode !== 'shared') {
    return { ok: false, reason: 'host-file-invalid', detail: 'host.json state.mode must be local or shared' };
  }
  if (record.mode === 'local') return { ok: true, value: { mode: 'local' } };
  if (typeof record.url !== 'string' || record.url.trim() === '') {
    return { ok: false, reason: 'host-file-invalid', detail: 'host.json state.url is required in shared mode' };
  }
  if (typeof record.token !== 'string' || record.token.trim() === '') {
    return { ok: false, reason: 'host-file-invalid', detail: 'host.json state.token is required in shared mode' };
  }
  return { ok: true, value: { mode: 'shared', url: record.url.trim(), token: record.token.trim() } };
}

/**
 * The host file under the state root, shared by every identity on this machine.
 * It never lives in a checkout, because a directory a run can write could
 * change which host may fire a schedule.
 */
export function hostFile(stateRoot: string): string {
  return join(stateRoot, 'host.json');
}

/** Resolve symlinks on the existing parts of a path, so a link cannot hide where a write lands. */
export function canonicalPath(path: string): string {
  const absolute = resolve(path);
  const tail: string[] = [];
  let current = absolute;
  for (;;) {
    try {
      const real = realpathSync(current);
      return tail.length === 0 ? real : join(real, ...tail.reverse());
    } catch {
      const parent = dirname(current);
      if (parent === current) return absolute;
      tail.push(basename(current));
      current = parent;
    }
  }
}

/** Whether a path is a folder or lies inside it, links resolved on both sides. */
function isInside(path: string, folder: string): boolean {
  const rel = relative(canonicalPath(folder), canonicalPath(path));
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

/** Whether the host file a state root names resolves inside a checkout. */
export function hostFileInsideCheckout(stateRoot: string, checkoutRoot: string): boolean {
  return isInside(hostFile(stateRoot), checkoutRoot);
}

/**
 * Whether a state root lies where a confined run may write: in the checkout or in the temp folder. A bot could write
 * itself a grant there, so no grant is given or read from such a root.
 */
export function stateRootWritableByRun(stateRoot: string, checkoutRoot: string, tempFolder: string): boolean {
  return isInside(stateRoot, checkoutRoot) || isInside(stateRoot, tempFolder);
}

/**
 * Read this host's name and role. A missing file counts as an active host with
 * its own hostname, so every host behaves as it did before a role was recorded.
 * A file that does not parse, is not an object or names an unknown role is a
 * named refusal rather than a silent fallback to active.
 */
export function readHostResult(stateRoot: string): Result<HostRecord> {
  const fallback: HostRecord = { name: hostname(), role: 'active' };
  let text: string;
  try {
    text = readFileSync(hostFile(stateRoot), 'utf8');
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return { ok: true, value: fallback };
    return { ok: false, reason: 'host-file-invalid', detail: 'host.json cannot be read' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'host-file-invalid', detail: 'host.json is not valid JSON' };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, reason: 'host-file-invalid', detail: 'host.json is not an object' };
  }
  const record = parsed as { name?: unknown; role?: unknown; state?: unknown };
  if (record.role !== 'active' && record.role !== 'standby') {
    return { ok: false, reason: 'host-file-invalid', detail: 'host.json role must be active or standby' };
  }
  const name = typeof record.name === 'string' && record.name.trim() !== '' ? record.name.trim() : fallback.name;
  const state = readHostState(record.state);
  if (!state.ok) return state;
  return { ok: true, value: { name, role: record.role, ...(state.value !== undefined ? { state: state.value } : {}) } };
}

/**
 * Read this host's name and role for callers that already know the file is
 * valid. A missing file is active; invalid content throws `host-file-invalid`.
 */
export function readHost(stateRoot: string): HostRecord {
  const result = readHostResult(stateRoot);
  if (!result.ok) throw new Error(result.reason);
  return result.value;
}

/**
 * Write the host file atomically at mode 0600 under the state root.
 *
 * @throws Error when the role is neither active nor standby, or when a
 *   checkout is given and the host file resolves inside it.
 */
export function writeHost(stateRoot: string, host: HostRecord, checkoutRoot?: string): HostRecord {
  if (!(HOST_ROLES as readonly string[]).includes(host.role)) throw new Error('host-role-invalid');
  if (checkoutRoot !== undefined && hostFileInsideCheckout(stateRoot, checkoutRoot)) throw new Error('host-file-in-checkout');
  const name = typeof host.name === 'string' && host.name.trim() !== '' ? host.name.trim() : hostname();
  const state = readHostState(host.state);
  if (!state.ok) throw new Error('host-state-invalid');
  const record: HostRecord = { name, role: host.role, ...(state.value !== undefined ? { state: state.value } : {}) };
  writeStateFile(hostFile(stateRoot), record);
  return record;
}

/** The file name of a mark that a running backup leaves in the state root. The `.lock` end keeps it out of every backup. */
export const HOST_HOLD_NAME_PATTERN = /^host-backup\.([0-9a-f]{12})\.lock$/;

/** The standby host file a backup keeps beside its mark until it lowers the role with it. The `.lock` end keeps it out of every backup too. */
export function hostHoldLowerFile(markFile: string): string {
  return markFile.replace(/\.lock$/, '.lower.lock');
}

/** Remove the marks of running backups, so none of them changes the role that is set after this. */
function dropHostHolds(stateRoot: string): void {
  let names: string[];
  try {
    names = readdirSync(stateRoot);
  } catch {
    return;
  }
  for (const name of names) {
    if (!HOST_HOLD_NAME_PATTERN.test(name)) continue;
    // The file that lowers the role goes first. While the mark still stands, a death in between leaves the backup able to end itself.
    rmSync(hostHoldLowerFile(join(stateRoot, name)), { force: true });
    rmSync(join(stateRoot, name), { force: true });
  }
}

/**
 * Set this host's role and keep the name and state mode the host file already carries. An invalid file is rewritten, except a malformed state section, which would silently drop shared mode.
 * A role set here outranks a running backup, so its mark goes first and the backup finds nothing to give back.
 */
export function setHostRole(stateRoot: string, role: HostRole, checkoutRoot?: string): HostRecord {
  if (!(HOST_ROLES as readonly string[]).includes(role)) throw new Error('host-role-invalid');
  if (checkoutRoot !== undefined && hostFileInsideCheckout(stateRoot, checkoutRoot)) throw new Error('host-file-in-checkout');
  const current = readHostResult(stateRoot);
  if (!current.ok && current.detail !== undefined && current.detail.startsWith('host.json state')) {
    throw new Error(`host-state-invalid: ${current.detail}`);
  }
  const state = current.ok ? current.value.state : undefined;
  dropHostHolds(stateRoot);
  return writeHost(
    stateRoot,
    { name: current.ok ? current.value.name : hostname(), role, ...(state !== undefined ? { state } : {}) },
    checkoutRoot,
  );
}

/** Name the entries shared by every identity. Creates nothing. */
export function sharedStatePaths(stateRoot: string): SharedStatePaths {
  return {
    index: join(stateRoot, 'index'),
    registeredRoots: join(stateRoot, 'registered-roots'),
    authority: join(stateRoot, 'authority'),
  };
}

/**
 * Whether a name is the staging folder of a restore, which ends in the six letters and digits `mkdtemp` adds.
 * An identity folder always holds the `%2F` of its owner and repository, so it can never read as one.
 */
export function isRestoreStagingName(name: string): boolean {
  return /^\..+\.restore-[A-Za-z0-9]{6}$/.test(name) && !/%2f/i.test(name);
}

/**
 * Whether one state-root-relative path stays out of a host backup.
 *
 * The status index is a database a live program writes, so it stays out and a
 * restore builds it again from run records. Lease and lock and claim files
 * name a process on this host, so they stay out with the gateway endpoint and
 * the per-run token files. The registered-roots file names checkout paths on
 * this host. Partial request writes in tmp stay out because no reader trusts
 * them. A gateway session id resumes a socket on the old host. Listener
 * health readings and cached signing keys and drain backoff timing name the
 * old host too. Those files stay out for the same reason. Everything else is
 * packed, and the restore applies its rules to the waiting work and the
 * standing permissions it finds.
 *
 * @param relativePath - The path relative to the state root, with forward slashes.
 * @returns True when a backup never packs the path.
 */
export function backupExcludedRelativePath(relativePath: string): boolean {
  const parts = relativePath.split('/').filter((part) => part !== '' && part !== '.');
  if (parts.length === 0) return true;
  const base = parts[parts.length - 1] as string;
  if (parts[0] === 'index') return true;
  if (relativePath === 'registered-roots') return true;
  // A mounted disk keeps lost+found at its root, and a stopped restore leaves its staging folder there.
  if (parts[0] === 'lost+found' || isRestoreStagingName(parts[0] as string)) return true;
  if (base.endsWith('.lock') || base.endsWith('.tmp') || base.endsWith('.claim') || base.includes('.claim.stale-')) return true;
  if (parts.length >= 2) {
    const second = parts[1] as string;
    if (second === 'leases' || second === 'git-tokens') return true;
    if (second === 'requests' && parts[2] === 'tmp') return true;
    if (second === 'requests' && parts[2] === 'claimed' && base.endsWith('.owner.json')) return true;
    if (second === 'gateway' && (parts[2] === 'tokens' || relativePath.endsWith('/gateway/endpoint.json'))) return true;
    if (second === 'channels' && parts.length === 3 && /^listen-[^/]+\.(lease|health\.json)$/.test(base)) return true;
    if (second === 'channels' && parts.length === 3 && (base === 'discord-session.json' || base === 'discord-health.json' || base === 'teams-keys.json')) return true;
    if (parts.length === 2 && base === 'drain-backoff.json') return true;
  }
  return false;
}

/** The memory file every bot of every identity reads, beside the identity folders. Creates nothing. */
export function sharedMemoryFile(stateRoot: string): string {
  return join(stateRoot, 'memory', 'shared.md');
}

/**
 * Create every user-level folder of one identity, owner-only.
 *
 * @returns The same paths identityStatePaths names.
 */
export function ensureIdentityState(stateRoot: string, identity: string): IdentityStatePaths {
  const paths = identityStatePaths(stateRoot, identity);
  mkdirSync(stateRoot, { recursive: true, mode: STATE_DIR_MODE });
  mkdirSync(sharedStatePaths(stateRoot).index, { recursive: true, mode: STATE_DIR_MODE });
  const folders = [
    ...REQUEST_FOLDERS.map((folder) => paths.requests[folder]),
    paths.leases,
    paths.switches,
    paths.needsYou,
    paths.records,
    paths.installs,
    paths.receipts,
    paths.secrets,
    paths.conversations,
  ];
  for (const folder of folders) mkdirSync(folder, { recursive: true, mode: STATE_DIR_MODE });
  return paths;
}

/**
 * Create a memory folder owner-only, with the state root above it. A memory file is made by
 * its first append, never by a read, so only the writer calls this.
 */
export function ensureMemoryFolder(folder: string): void {
  mkdirSync(folder, { recursive: true, mode: STATE_DIR_MODE });
}

/**
 * The folder that holds one identity's channel config, links, approval index,
 * send queue and seen records. Creates nothing.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 */
export function channelFolder(stateRoot: string, identity: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'channels');
}

/**
 * The roster of who may answer from a chat. It sits beside the identity
 * folders and outside the channel folder, because the roster gates every
 * answer surface. Creates nothing.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 */
export function operatorsFile(stateRoot: string, identity: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'operators.json');
}

/**
 * The setup record of one identity: what setup did per scope, holding secret
 * names and never a value. Creates nothing.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 */
export function setupFile(stateRoot: string, identity: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'setup.json');
}

/**
 * The lock a setup record write holds, beside the record. Creates nothing.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 */
export function setupLockFile(stateRoot: string, identity: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'setup.lock');
}

/**
 * Create the channel folder with its queue and seen folders owner-only.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @returns The channel folder path.
 */
export function ensureChannelState(stateRoot: string, identity: string): string {
  const channels = channelFolder(stateRoot, identity);
  mkdirSync(stateRoot, { recursive: true, mode: STATE_DIR_MODE });
  mkdirSync(channels, { recursive: true, mode: STATE_DIR_MODE });
  mkdirSync(join(channels, 'queue'), { recursive: true, mode: STATE_DIR_MODE });
  mkdirSync(join(channels, 'seen'), { recursive: true, mode: STATE_DIR_MODE });
  return channels;
}

/**
 * Write one JSON state file by temp file and rename, owner-only. The mode is
 * set on the temp file before the rename, so the file is never visible with a
 * wider mode, and it is set on every write because a file that already exists
 * keeps its old mode across a plain write.
 *
 * @param path - The state file to write.
 * @param data - The value serialized as JSON.
 */
export function writeStateFile(path: string, data: unknown): void {
  mkdirSync(dirname(path), { recursive: true, mode: STATE_DIR_MODE });
  const temp = `${path}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
  try {
    writeFileSync(temp, `${JSON.stringify(data, null, 2)}\n`, { mode: STATE_FILE_MODE });
    chmodSync(temp, STATE_FILE_MODE);
    renameSync(temp, path);
  } catch (error) {
    rmSync(temp, { force: true });
    throw error;
  }
}

/** Reject an id that could escape its folder or hide as a dot file. */
export function isSafeSegment(value: string): boolean {
  return SAFE_SEGMENT.test(value) && !value.includes('..');
}

function segmentOrThrow(kind: string, value: string): string {
  if (!isSafeSegment(value)) throw new Error(`${kind}-invalid`);
  return value;
}

/** The record file of one run. Throws `run-id-invalid` on an unsafe id. */
export function recordFile(stateRoot: string, identity: string, runId: string): string {
  return join(identityStatePaths(stateRoot, identity).records, `${segmentOrThrow('run-id', runId)}.json`);
}

/** The needs-you item file. Throws `item-id-invalid` on an unsafe id. */
export function needsYouFile(stateRoot: string, identity: string, itemId: string): string {
  return join(identityStatePaths(stateRoot, identity).needsYou, `${segmentOrThrow('item-id', itemId)}.json`);
}

/**
 * The dispatch receipt folder of one run, under the user-level state root and
 * never in the run folder. Creates nothing. Throws `run-id-invalid` on an unsafe id.
 */
export function receiptFolder(stateRoot: string, identity: string, runId: string): string {
  return join(identityStatePaths(stateRoot, identity).receipts, segmentOrThrow('run-id', runId));
}

/**
 * The folder of delivery claim files of one identity. A send is claimed by
 * creating its file exclusively, so two passes over one run can never both
 * send. Kept apart from the identity folders ensureIdentityState makes, so
 * only an identity that has delivered anything grows one. Creates nothing.
 */
export function deliveryClaimFolder(stateRoot: string, identity: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'deliveries');
}

/** The folder that keeps completed-run notices until their quiet window ends. Creates nothing. */
export function deliveryHoldFolder(stateRoot: string, identity: string): string {
  return join(deliveryClaimFolder(stateRoot, identity), 'held');
}

/** The recent-notice file of one bot. Throws `bot-id-invalid` on an unsafe id. Creates nothing. */
export function deliveryRecentFile(stateRoot: string, identity: string, botId: string): string {
  return join(deliveryClaimFolder(stateRoot, identity), 'recent', `${segmentOrThrow('bot-id', botId)}.json`);
}

/**
 * The hashes of the definition and the repository config an operator last
 * approved for one bot's unattended runs. Throws `bot-id-invalid` on an unsafe id.
 */
export function approvalFile(stateRoot: string, identity: string, botId: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'approvals', `${segmentOrThrow('bot-id', botId)}.json`);
}

/**
 * The sha256 digest an operator approved for one workflow file, beside the
 * definition approvals. The drain follows a workflow's chain only while the
 * file still hashes to it. Throws `workflow-id-invalid` on an unsafe id.
 */
export function workflowApprovalFile(stateRoot: string, identity: string, workflowId: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'approvals', 'workflows', `${segmentOrThrow('workflow-id', workflowId)}.json`);
}

/**
 * Read the sha256 digest an operator approved for one workflow file.
 *
 * @returns The digest, `sha256:` and 64 hex characters, or null when none was
 *   approved or the file is unsafe, unreadable, damaged or about another workflow,
 *   so a doubtful approval approves nothing.
 */
export function readWorkflowApproval(stateRoot: string, identity: string, workflowId: string): string | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(workflowApprovalFile(stateRoot, identity, workflowId), 'utf8'));
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
  const record = parsed as Record<string, unknown>;
  if (record.schemaVersion !== 1 || record.workflowId !== workflowId) return null;
  const digest = record.digest;
  return typeof digest === 'string' && /^sha256:[0-9a-f]{64}$/.test(digest) ? digest : null;
}

/** The longest standing grant, in hours. Every grant ends within this many hours of when it was given. */
export const GRANT_MAX_HOURS = 24;

/** The longest bypass, in hours. It answers every question a yes can settle, so it ends sooner than a grant for one action. */
export const BYPASS_MAX_HOURS = 1;

/** How often one grant may answer. Every answer starts one more run, so a bot that asks in a loop meets a person again. */
export const GRANT_MAX_USES = 20;

/** The three things a grant target may name: a person, a chat channel or a domain. */
export const GRANT_TARGET_TYPES = ['recipient', 'channel', 'domain'] as const;

/** The kind of place a grant target names. */
export type GrantTargetType = (typeof GRANT_TARGET_TYPES)[number];

/** The one place a narrowed grant approves actions toward, lower-cased. */
export interface GrantTarget {
  type: GrantTargetType;
  value: string;
}

/** What every grant is bound to, so it serves only the bot, the folder and the question it was given for. */
export interface GrantBinding {
  /** The key of the approval in force when it was given, so a changed bot asks again. */
  approvalKey: string;
  /** The real path of the checkout it was given in, so a second checkout of the same repository asks. */
  checkout: string;
  /** The question whose answer gave it. */
  itemId: string;
}

/** What a grant answers for: the one action that was shown, or every message to the one place that was named. */
export type GrantCovers = { covers: 'action'; actionDigest: string; action: string; target?: never } | { covers: 'place'; target: GrantTarget; actionDigest?: never; action?: never };

/**
 * One standing grant: one bot, one action kind and what was on the card, approved until it ends. A grant to send,
 * share or post covers one place and every other kind covers one exact action. A file of the first schema version
 * names no bot approval and no checkout and a file without `covers` does not say what was shown, so both grant
 * nothing.
 */
export type StandingGrant = GrantBinding & GrantCovers & {
  schemaVersion: 2;
  grantId: string;
  botId: string;
  kind: ActionKind;
  grantedBy: string;
  grantedAt: string;
  expiresAt: string;
};

/** The folder that holds one identity's standing grants. */
export function grantsFolder(stateRoot: string, identity: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'grants');
}

/** The SHA-256 of the UTF-8 bytes of an action, as 64 hex characters. */
export function actionDigestOf(action: string): string {
  return createHash('sha256').update(action, 'utf8').digest('hex');
}

/** How many characters of the digest an id carries. The file holds the whole digest, so a short match grants nothing. */
const GRANT_ID_DIGEST_CHARS = 12;

/** The last part of a grant id, taken from what the grant covers. */
function grantIdDigest(covered: GrantCovers): string {
  const digest = covered.covers === 'action' ? covered.actionDigest : actionDigestOf(formatGrantTarget(covered.target));
  return digest.slice(0, GRANT_ID_DIGEST_CHARS);
}

/**
 * The id of the grant a bot holds for one action or one place, so a second command does not replace the first and
 * the same one given again does. Throws `bot-id-invalid` on an unsafe id.
 */
export function grantIdFor(botId: string, kind: ActionKind, covered: GrantCovers): string {
  return `${segmentOrThrow('bot-id', botId)}.${kind}.${grantIdDigest(covered)}`;
}

/** The file of one standing grant. Throws `grant-id-invalid` on an unsafe id. */
export function grantFile(stateRoot: string, identity: string, grantId: string): string {
  return join(grantsFolder(stateRoot, identity), `${segmentOrThrow('grant-id', grantId)}.json`);
}

/**
 * Write a standing grant for one bot and one action or place. Every grant ends, so
 * the hours must be a whole number from 1 to `GRANT_MAX_HOURS`.
 *
 * @param input.target - The place a grant to send, share or post is held to.
 * @param input.action - The action text a grant of every other kind covers, as the card showed it.
 *
 * @returns The grant written. `grant-expiry-required` when the hours are
 *   missing, below 1 or not a whole number, `grant-expiry-over-cap` when they
 *   pass `GRANT_MAX_HOURS`, `grant-kind-too-wide` for the kind `other`,
 *   `grant-kind-always-asks` for a kind no grant covers,
 *   `grant-target-required` when a kind that needs a place names none,
 *   `grant-target-invalid` when a grant for an action names one,
 *   `grant-question-unclear` when any other kind shows no action,
 *   `bot-id-invalid` on an unsafe bot id, `grant-unwritten` when the file
 *   could not be written and `grants-busy` when another grant change holds
 *   the lock past the wait. A refusal writes nothing.
 */
export function writeStandingGrant(
  stateRoot: string,
  identity: string,
  input: GrantBinding & { botId: string; kind: ActionKind; grantedBy: string; hours: number | null | undefined; target?: GrantTarget | null; action?: string | null; now?: Date },
): Result<StandingGrant> {
  const hours = input.hours;
  const refusedHours = grantHoursRefusal(hours);
  if (refusedHours !== null) return refusedHours;
  // The fallback kind covers every question the word lists cannot place, so a grant on it would approve them all.
  if (input.kind === 'other') return { ok: false, reason: 'grant-kind-too-wide', detail: 'other' };
  if (ALWAYS_ASKED_KINDS.includes(input.kind)) return { ok: false, reason: 'grant-kind-always-asks', detail: input.kind };
  if (!isSafeSegment(input.botId)) return { ok: false, reason: 'bot-id-invalid', detail: input.botId };
  const target = input.target ?? null;
  if (target !== null && !isGrantTarget(target)) return { ok: false, reason: 'grant-target-invalid', detail: JSON.stringify(target) };
  const action = input.action ?? null;
  let covered: GrantCovers;
  if (PLACE_KINDS.includes(input.kind)) {
    if (target === null) return { ok: false, reason: 'grant-target-required', detail: input.kind };
    covered = { covers: 'place', target };
  } else {
    if (target !== null) return { ok: false, reason: 'grant-target-invalid', detail: `a grant for ${input.kind} covers one action and no place` };
    if (action === null) return { ok: false, reason: 'grant-question-unclear', detail: 'not-shown' };
    covered = { covers: 'action', actionDigest: actionDigestOf(action), action };
  }
  const now = input.now ?? new Date();
  const grant: StandingGrant = {
    schemaVersion: 2,
    grantId: grantIdFor(input.botId, input.kind, covered),
    botId: input.botId,
    kind: input.kind,
    grantedBy: input.grantedBy,
    grantedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + (hours as number) * 3_600_000).toISOString(),
    ...covered,
    approvalKey: input.approvalKey,
    checkout: input.checkout,
    itemId: input.itemId,
  };
  return withGrantsLock(stateRoot, identity, 'grant-unwritten', () => writeGrantLocked(stateRoot, identity, grant, now));
}

/** The read of the grant it replaces, the write and the history line, all under the grants lock. */
function writeGrantLocked(stateRoot: string, identity: string, grant: StandingGrant, now: Date): Result<StandingGrant> {
  // A live grant of the same id is about to be overwritten, and the history says so.
  const replaced = readGrant(stateRoot, identity, grant.grantId, now)?.live === true;
  try {
    writeStateFile(grantFile(stateRoot, identity, grant.grantId), grant);
  } catch (error) {
    return { ok: false, reason: 'grant-unwritten', detail: error instanceof Error ? error.message : String(error) };
  }
  appendGrantHistory(stateRoot, identity, {
    schemaVersion: 1,
    at: grant.grantedAt,
    event: replaced ? 'replace' : 'issue',
    grantId: grant.grantId,
    botId: grant.botId,
    kind: grant.kind,
    target: grant.target ?? null,
    by: grant.grantedBy,
    expiresAt: grant.expiresAt,
    itemId: grant.itemId,
    covers: grant.covers,
    ...(grant.covers === 'action' ? { actionDigest: grant.actionDigest, action: grant.action } : {}),
  });
  return { ok: true, value: grant };
}

/**
 * Read the first live grant one bot holds for one action kind. A bot can hold one for each action and each place, so
 * the search for the one that fits a question lists them all. This reads the files alone: whether the grant still fits
 * the bot, the checkout and the question is `standing-permission.ts`'s to say.
 *
 * @returns The grant, or null when there is none or it has ended, for a kind no grant covers, and when the file is
 *   unreadable, damaged, about another bot or kind, given after now or not ending within `GRANT_MAX_HOURS` of when it
 *   was given, so a doubtful grant grants nothing and the bot asks.
 */
export function readLiveGrant(stateRoot: string, identity: string, botId: string, kind: ActionKind, now: Date = new Date()): StandingGrant | null {
  const live = listLiveGrants(stateRoot, identity, now);
  if (!live.ok) return null;
  return live.value.find((grant): grant is StandingGrant => grant.botId === botId && grant.kind === kind) ?? null;
}

/** One stored grant and whether its time is still running. */
export interface StoredGrant {
  grant: AnyGrant;
  live: boolean;
}

/** Read one grant file this store would write, live or ended, or null when it holds none. */
export function readGrant(stateRoot: string, identity: string, grantId: string, now: Date = new Date()): StoredGrant | null {
  const parts = grantIdParts(grantId);
  if (parts === null) return null;
  const { botId, kind } = parts;
  if (kind !== BYPASS_KIND && ALWAYS_ASKED_KINDS.includes(kind)) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(grantFile(stateRoot, identity, grantId), 'utf8'));
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
  const record = parsed as Record<string, unknown>;
  if (record.schemaVersion !== 2 || record.grantId !== grantId || record.botId !== botId || record.kind !== kind) return null;
  for (const key of ['approvalKey', 'checkout', 'itemId'] as const) {
    if (typeof record[key] !== 'string' || record[key] === '') return null;
  }
  if (kind === BYPASS_KIND) {
    // A bypass is never narrowed, so a record that names what it covers was not written by this store.
    if (['target', 'covers', 'actionDigest', 'action'].some((key) => record[key] !== undefined)) return null;
  } else {
    const covered = grantCovers(record, kind);
    // The id carries the digest, so a file copied to another name or edited inside grants nothing.
    if (covered === null || grantIdDigest(covered) !== parts.digest) return null;
  }
  const window = grantWindow(record, now, kind === BYPASS_KIND ? BYPASS_MAX_HOURS : GRANT_MAX_HOURS);
  return window === 'invalid' ? null : { grant: record as unknown as AnyGrant, live: window === 'live' };
}

/** What a stored grant covers, or null when it does not say so in the one way its kind allows. */
function grantCovers(record: Record<string, unknown>, kind: ActionKind): GrantCovers | null {
  const { covers, target, action, actionDigest } = record;
  if (PLACE_KINDS.includes(kind)) {
    return covers === 'place' && isGrantTarget(target) && action === undefined && actionDigest === undefined ? { covers, target } : null;
  }
  if (covers !== 'action' || target !== undefined || typeof action !== 'string' || typeof actionDigest !== 'string') return null;
  return actionDigestOf(action) === actionDigest ? { covers, actionDigest, action } : null;
}

/**
 * The refusal a grant's hours earn, or null when they are a whole number from 1 to `maxHours`, so a grant for one
 * action ends within a day and one for a whole bot within `BYPASS_MAX_HOURS`.
 */
function grantHoursRefusal(hours: number | null | undefined, maxHours: number = GRANT_MAX_HOURS): { ok: false; reason: string; detail?: string } | null {
  if (hours === null || hours === undefined || !Number.isInteger(hours) || hours < 1) {
    return { ok: false, reason: 'grant-expiry-required' };
  }
  if (hours > maxHours) return { ok: false, reason: 'grant-expiry-over-cap', detail: String(hours) };
  return null;
}

/**
 * Whether a grant record names who gave it and holds a window that is open now: given no later than now, ending
 * after it was given and within `maxHours` of it, and not yet ended. Any doubt reads as invalid.
 */
function grantWindow(record: Record<string, unknown>, now: Date, maxHours: number): 'live' | 'ended' | 'invalid' {
  const grantedBy = record.grantedBy;
  const grantedAt = record.grantedAt;
  const expiresAt = record.expiresAt;
  if (typeof grantedBy !== 'string' || grantedBy.length === 0) return 'invalid';
  if (typeof grantedAt !== 'string' || typeof expiresAt !== 'string') return 'invalid';
  const granted = Date.parse(grantedAt);
  const expires = Date.parse(expiresAt);
  if (!Number.isFinite(granted) || !Number.isFinite(expires)) return 'invalid';
  // A grant given after now was dated by a clock that ran ahead, so it could outlive its longest time.
  if (expires <= granted || granted > now.getTime()) return 'invalid';
  if (expires - granted > maxHours * 3_600_000) return 'invalid';
  return now.getTime() < expires ? 'live' : 'ended';
}

/** The word a bypass grant stands under in place of an action kind, in its id, its file and the history. */
export const BYPASS_KIND = 'bypass' as const;

/**
 * One bypass grant: every question one bot asks is approved until it ends, except a payment and a question about one
 * of the four ungated kinds, which still ask each time. A bot holds at most one.
 */
export interface BypassGrant extends GrantBinding {
  schemaVersion: 2;
  grantId: string;
  botId: string;
  kind: typeof BYPASS_KIND;
  grantedBy: string;
  grantedAt: string;
  expiresAt: string;
  /** A bypass covers the whole bot and is never narrowed to one action or place. */
  covers?: never;
  actionDigest?: never;
  action?: never;
  target?: never;
}

/** Either grant a bot may hold: one for one action kind, or the bypass for the whole bot. */
export type AnyGrant = StandingGrant | BypassGrant;

/** The id of the one bypass a bot holds, so a new bypass replaces the old one. Throws `bot-id-invalid` on an unsafe id. */
export function bypassGrantId(botId: string): string {
  return `${segmentOrThrow('bot-id', botId)}.${BYPASS_KIND}`;
}

/**
 * Write the bypass for one bot, replacing a live one. It ends within `BYPASS_MAX_HOURS`.
 *
 * @returns The bypass written. `grant-expiry-required` or `grant-expiry-over-cap` on hours outside the window,
 *   `bot-id-invalid` on an unsafe bot id, `grant-unwritten` when the file could not be written and `grants-busy`
 *   when another grant change holds the lock past the wait. A refusal writes nothing.
 */
export function writeBypassGrant(
  stateRoot: string,
  identity: string,
  input: GrantBinding & { botId: string; grantedBy: string; hours: number | null | undefined; now?: Date },
): Result<BypassGrant> {
  const refusedHours = grantHoursRefusal(input.hours, BYPASS_MAX_HOURS);
  if (refusedHours !== null) return refusedHours;
  if (!isSafeSegment(input.botId)) return { ok: false, reason: 'bot-id-invalid', detail: input.botId };
  const now = input.now ?? new Date();
  const grant: BypassGrant = {
    schemaVersion: 2,
    grantId: bypassGrantId(input.botId),
    botId: input.botId,
    kind: BYPASS_KIND,
    grantedBy: input.grantedBy,
    grantedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + (input.hours as number) * 3_600_000).toISOString(),
    approvalKey: input.approvalKey,
    checkout: input.checkout,
    itemId: input.itemId,
  };
  return withGrantsLock(stateRoot, identity, 'grant-unwritten', () => {
    const replaced = readLiveBypass(stateRoot, identity, grant.botId, now) !== null;
    try {
      writeStateFile(grantFile(stateRoot, identity, grant.grantId), grant);
    } catch (error) {
      return { ok: false, reason: 'grant-unwritten', detail: error instanceof Error ? error.message : String(error) };
    }
    appendGrantHistory(stateRoot, identity, {
      schemaVersion: 1,
      at: grant.grantedAt,
      event: replaced ? 'replace' : 'issue',
      grantId: grant.grantId,
      botId: grant.botId,
      kind: BYPASS_KIND,
      target: null,
      by: grant.grantedBy,
      expiresAt: grant.expiresAt,
      itemId: grant.itemId,
    });
    return { ok: true, value: grant };
  });
}

/**
 * Read the live bypass one bot holds.
 *
 * @returns The bypass, or null when there is none or it has ended, and when the file is unreadable, damaged, about
 *   another bot, carries a target, was given after now or does not end within `BYPASS_MAX_HOURS` of when it was
 *   given, so a doubtful bypass grants nothing and the bot asks.
 */
export function readLiveBypass(stateRoot: string, identity: string, botId: string, now: Date = new Date()): BypassGrant | null {
  if (!isSafeSegment(botId)) return null;
  const read = readGrant(stateRoot, identity, bypassGrantId(botId), now);
  return read !== null && read.live ? (read.grant as BypassGrant) : null;
}

/** The bot a grant id names and the action kind, or the bypass word, it was given for. */
export interface GrantIdParts {
  botId: string;
  kind: ActionKind | typeof BYPASS_KIND;
  /** The start of the digest of what the grant covers. Null on a bypass and on an id of the first version. */
  digest: string | null;
}

/** The last part of an id that names what its grant covers. */
const GRANT_ID_DIGEST = new RegExp(`\\.([0-9a-f]{${GRANT_ID_DIGEST_CHARS}})$`);

/**
 * The bot, the action kind or the bypass word and the digest a grant id names, or null when no version of this store
 * would write the id. An id of the first version has no digest. It still reads, so an old file can be revoked and an
 * old run can name its grant.
 */
export function grantIdParts(grantId: string): GrantIdParts | null {
  if (!isSafeSegment(grantId)) return null;
  const digest = GRANT_ID_DIGEST.exec(grantId)?.[1] ?? null;
  const name = digest === null ? grantId : grantId.slice(0, -(digest.length + 1));
  const dot = name.lastIndexOf('.');
  if (dot < 1) return null;
  const botId = name.slice(0, dot);
  const kind = name.slice(dot + 1);
  if (!isSafeSegment(botId)) return null;
  if (kind === BYPASS_KIND) return digest === null ? { botId, kind, digest } : null;
  if (!(ALL_ACTION_KINDS as readonly string[]).includes(kind)) return null;
  return { botId, kind: kind as ActionKind, digest };
}

/**
 * List every live grant one identity holds, kind grants and bypasses, oldest
 * grant id first.
 *
 * @returns The live grants, none when the folder is missing, or
 *   `grants-unreadable` when the folder exists but cannot be listed.
 */
export function listLiveGrants(stateRoot: string, identity: string, now: Date = new Date()): Result<AnyGrant[]> {
  const stored = listStoredGrants(stateRoot, identity, now);
  if (!stored.ok) return stored;
  return { ok: true, value: stored.value.filter(({ live }) => live).map(({ grant }) => grant) };
}

/** List every grant file that reads, live and ended, the way `listLiveGrants` lists the live ones. */
export function listStoredGrants(stateRoot: string, identity: string, now: Date = new Date()): Result<StoredGrant[]> {
  const ids = grantFileIds(stateRoot, identity);
  if (!ids.ok) return ids;
  return { ok: true, value: ids.value.map((grantId) => readGrant(stateRoot, identity, grantId, now)).filter((stored) => stored !== null) };
}

/** The ids of the grant files in the folder, whether they read or not, in the order of their names. */
function grantFileIds(stateRoot: string, identity: string): Result<string[]> {
  try {
    const names = readdirSync(grantsFolder(stateRoot, identity)).filter((name) => name.endsWith('.json'));
    return { ok: true, value: names.sort().map((name) => name.slice(0, -'.json'.length)).filter((grantId) => grantIdParts(grantId) !== null) };
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return { ok: true, value: [] };
    return { ok: false, reason: 'grants-unreadable', detail: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Revoke one standing grant by its id, so the bot asks again from its next
 * question. A grant that has already ended is removed the same way.
 *
 * @returns The revoked grant id. `grant-id-invalid` when the id is not one a
 *   grant is written under, `grant-unknown` when no grant has that id,
 *   `grant-unrevoked` when the file could not be removed and `grants-busy`
 *   when another grant change holds the lock past the wait.
 */
export function revokeStandingGrant(
  stateRoot: string,
  identity: string,
  grantId: string,
  options: { by?: string | null; now?: Date } = {},
): Result<string> {
  const parts = grantIdParts(grantId);
  if (parts === null) return { ok: false, reason: 'grant-id-invalid', detail: grantId };
  // The target read, the removal and the history line share the lock a grant write takes, so the trail names what was removed.
  return withGrantsLock(stateRoot, identity, 'grant-unrevoked', () => revokeGrantLocked(stateRoot, identity, grantId, parts, options));
}

/** Everything a revoke does after the id is checked, under the grants lock. */
function revokeGrantLocked(
  stateRoot: string,
  identity: string,
  grantId: string,
  parts: GrantIdParts,
  options: { by?: string | null; now?: Date },
): Result<string> {
  // The target is read before the file goes, so the revoke line names what was revoked.
  const target = grantFileTarget(stateRoot, identity, grantId);
  try {
    unlinkSync(grantFile(stateRoot, identity, grantId));
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return { ok: false, reason: 'grant-unknown', detail: grantId };
    return { ok: false, reason: 'grant-unrevoked', detail: error instanceof Error ? error.message : String(error) };
  }
  appendGrantHistory(stateRoot, identity, {
    schemaVersion: 1,
    at: (options.now ?? new Date()).toISOString(),
    event: 'revoke',
    grantId,
    botId: parts.botId,
    kind: parts.kind,
    target,
    by: options.by ?? null,
    expiresAt: null,
  });
  return { ok: true, value: grantId };
}

/**
 * End every grant one bot holds, live or not, so a bot the operator switched off starts with none when it is switched
 * on again.
 *
 * @returns The ids removed, or the first refusal: `grants-unreadable` when the folder cannot be listed, or a revoke's.
 */
export function revokeBotGrants(stateRoot: string, identity: string, botId: string, options: { by?: string | null; now?: Date } = {}): Result<string[]> {
  const ids = grantFileIds(stateRoot, identity);
  if (!ids.ok) return ids;
  const removed: string[] = [];
  for (const grantId of ids.value) {
    if (grantIdParts(grantId)?.botId !== botId) continue;
    const revoked = revokeStandingGrant(stateRoot, identity, grantId, options);
    if (revoked.ok) removed.push(grantId);
    // One that went in between is ended, which is all this asks.
    else if (revoked.reason !== 'grant-unknown') return revoked;
  }
  return { ok: true, value: removed };
}

/** Whether a grant's file is still there. An ended one stays on disk, so only a revoke makes this false. */
export function grantFileExists(stateRoot: string, identity: string, grantId: string): boolean {
  return existsSync(grantFile(stateRoot, identity, grantId));
}

/**
 * Write down that a live grant is about to answer one question. The line lands before the answer does, so the count
 * can run ahead of the answers and never behind them.
 *
 * @returns How often the grant has answered now, or the refusal that sends the question to the operator:
 *   `grant-unknown` when it was revoked, replaced or ended since it was read, `grant-used-up`, `grants-unreadable`,
 *   `grant-unwritten` or `grants-busy`.
 */
export function recordGrantUse(stateRoot: string, identity: string, grant: AnyGrant, use: { itemId: string; now?: Date }): Result<number> {
  const now = use.now ?? new Date();
  return withGrantsLock(stateRoot, identity, 'grant-unwritten', () => {
    const stored = readGrant(stateRoot, identity, grant.grantId, now);
    if (stored === null || !stored.live || stored.grant.grantedAt !== grant.grantedAt) return { ok: false, reason: 'grant-unknown', detail: grant.grantId };
    const history = readGrantHistory(stateRoot, identity);
    if (!history.ok) return history;
    const uses = grantUses(history.value, grant).length;
    if (uses >= GRANT_MAX_USES) return { ok: false, reason: 'grant-used-up', detail: grant.grantId };
    try {
      writeHistoryLine(stateRoot, identity, {
        schemaVersion: 1,
        at: now.toISOString(),
        event: 'use',
        grantId: grant.grantId,
        botId: grant.botId,
        kind: grant.kind,
        target: grant.target ?? null,
        by: null,
        expiresAt: null,
        itemId: use.itemId,
      });
    } catch (error: unknown) {
      return { ok: false, reason: 'grant-unwritten', detail: error instanceof Error ? error.message : String(error) };
    }
    return { ok: true, value: uses + 1 };
  });
}

/** The use lines of one grant since it was given, oldest first. A grant given again under the same id starts at none. */
export function grantUses(history: readonly GrantHistoryLine[], grant: Pick<AnyGrant, 'grantId' | 'grantedAt'>): GrantHistoryLine[] {
  return history.filter((line) => line.event === 'use' && line.grantId === grant.grantId && Date.parse(line.at) >= Date.parse(grant.grantedAt));
}

/** A grant write or revoke holds the lock for milliseconds, so a lock older than this has no live owner. */
const GRANTS_LOCK_STALE_MS = 60_000;

/** How long a grant change waits for another to finish before it is refused. */
const GRANTS_LOCK_WAIT_MS = 10_000;

/** The lock every grant write and revoke takes, beside the grants folder. */
function grantsLockFile(stateRoot: string, identity: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'grants.lock');
}

/**
 * Run one grant change while holding the grants lock, so the read of the grant
 * it replaces or removes, the file change and the history line are one step
 * against any other grant change. A lock whose owner is gone or that is older
 * than GRANTS_LOCK_STALE_MS is taken over; a live one is waited on, and past
 * GRANTS_LOCK_WAIT_MS the change is refused `grants-busy` and changes nothing.
 */
function withGrantsLock<T>(
  stateRoot: string,
  identity: string,
  failureReason: 'grant-unwritten' | 'grant-unrevoked',
  fn: () => Result<T>,
): Result<T> {
  const path = grantsLockFile(stateRoot, identity);
  const nonce = randomBytes(8).toString('hex');
  const deadline = Date.now() + GRANTS_LOCK_WAIT_MS;
  const detail = (error: unknown): string => (error instanceof Error ? error.message : String(error));
  try {
    mkdirSync(dirname(path), { recursive: true, mode: STATE_DIR_MODE });
  } catch (error: unknown) {
    return { ok: false, reason: failureReason, detail: detail(error) };
  }
  for (;;) {
    let fd: number | null = null;
    try {
      fd = openSync(path, 'wx', STATE_FILE_MODE);
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException | null)?.code !== 'EEXIST') {
        return { ok: false, reason: failureReason, detail: detail(error) };
      }
    }
    if (fd !== null) {
      try {
        try {
          writeSync(fd, JSON.stringify({ pid: process.pid, nonce, createdAt: new Date().toISOString() }));
        } finally {
          closeSync(fd);
        }
      } catch (error: unknown) {
        // A lock whose own record never landed is removed, so it does not read as a live holder.
        try {
          rmSync(path, { force: true });
        } catch {
          // The failure already being reported is the one the caller can act on.
        }
        return { ok: false, reason: failureReason, detail: detail(error) };
      }
      try {
        return fn();
      } finally {
        try {
          if ((JSON.parse(readFileSync(path, 'utf8')) as { nonce?: unknown }).nonce === nonce) unlinkSync(path);
        } catch {
          // A lock already taken over or removed is not this holder's to remove.
        }
      }
    }
    let stale = false;
    try {
      const held = JSON.parse(readFileSync(path, 'utf8')) as { pid?: unknown; createdAt?: unknown };
      const born = typeof held.createdAt === 'string' ? Date.parse(held.createdAt) : Number.NaN;
      stale = typeof held.pid !== 'number' || !processAlive(held.pid) || !Number.isFinite(born) || Date.now() - born > GRANTS_LOCK_STALE_MS;
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') continue;
      // A lock that does not parse was torn by a writer that stopped, and only its age can say it is stale.
      try {
        stale = Date.now() - lstatSync(path).mtimeMs > GRANTS_LOCK_STALE_MS;
      } catch {
        continue;
      }
    }
    if (stale) {
      rmSync(path, { force: true });
      continue;
    }
    if (Date.now() >= deadline) return { ok: false, reason: 'grants-busy', detail: `another grant change holds ${path}` };
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
  }
}

/** Whether a process is still running; the probe sends no signal, and one this user may not signal still exists. */
function processAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid < 1) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error: unknown) {
    return (error as NodeJS.ErrnoException | null)?.code === 'EPERM';
  }
}

/** The target a grant file names, or null when it names none or cannot be read, so a revoke line never waits on a damaged file. */
function grantFileTarget(stateRoot: string, identity: string, grantId: string): GrantTarget | null {
  try {
    const parsed: unknown = JSON.parse(readFileSync(grantFile(stateRoot, identity, grantId), 'utf8'));
    const target = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>).target : undefined;
    return isGrantTarget(target) ? target : null;
  } catch {
    return null;
  }
}

// The target a narrowed grant names, read from the operator's flag and checked
// against the places a parked question names.

/** An email address, the whole of a recipient target or one found in a question. */
const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi;

/** A chat handle: an `@` that no word, dot or address precedes. */
const HANDLE_PATTERN = /(?<![\w.@])@([a-z0-9_][a-z0-9_.-]*)/gi;

/** A chat channel: a `#` that no word, entity or second `#` precedes. */
const CHANNEL_PATTERN = /(?<![\w&#])#([a-z0-9][a-z0-9_-]*)/gi;

/** A URL with a scheme, whose host a domain target is checked against. */
const URL_PATTERN = /\bhttps?:\/\/[^\s<>"']+/gi;

/** A host name of at least two labels, each a letter or digit run with inner hyphens, ending in a letter label. */
const HOST_PATTERN = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;

/** Whether a whole string matches a global pattern, so the shared patterns serve both a target and a scan. */
function wholeMatch(pattern: RegExp, text: string): RegExpExecArray | null {
  const anchored = new RegExp(`^(?:${pattern.source})$`, 'i');
  return anchored.exec(text);
}

/** Whether a value is a target this runtime writes: a known type and a value in that type's lower-cased grammar. */
export function isGrantTarget(value: unknown): value is GrantTarget {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const { type, value: text } = value as Record<string, unknown>;
  if (typeof text !== 'string' || text !== text.toLowerCase()) return false;
  if (type === 'recipient') return wholeMatch(EMAIL_PATTERN, text) !== null || wholeMatch(HANDLE_PATTERN, text) !== null;
  if (type === 'channel') return wholeMatch(CHANNEL_PATTERN, text) !== null;
  if (type === 'domain') return HOST_PATTERN.test(text);
  return false;
}

/**
 * Read a grant target as the operator writes it: `recipient:<email or @handle>`,
 * `channel:#<name>` or `domain:<host>`. A channel may leave out its `#`, and
 * every value is lower-cased.
 *
 * @returns The target, or `grant-target-invalid` naming the text.
 */
export function parseGrantTarget(text: string): Result<GrantTarget> {
  const colon = text.indexOf(':');
  const type = colon === -1 ? '' : text.slice(0, colon).trim().toLowerCase();
  let value = colon === -1 ? '' : text.slice(colon + 1).trim().toLowerCase();
  if (type === 'channel' && value !== '' && !value.startsWith('#')) value = `#${value}`;
  const target = { type, value };
  if (!isGrantTarget(target)) {
    return { ok: false, reason: 'grant-target-invalid', detail: `${text} (expected recipient:<email or @handle>, channel:#<name> or domain:<host>)` };
  }
  return { ok: true, value: target };
}

/** Whether two targets name the same place. */
export function isSameTarget(left: GrantTarget, right: GrantTarget): boolean {
  return left.type === right.type && left.value === right.value;
}

/** The target as the operator writes it, so a list line and a history line read the same as the flag. */
export function formatGrantTarget(target: GrantTarget): string {
  return `${target.type}:${target.value}`;
}

/** One place a question names: a person with the domain of their address, a channel, or the host of a URL. */
type Destination = { type: 'recipient'; value: string; domain: string | null } | { type: 'channel'; value: string } | { type: 'domain'; value: string };

/** What a parked question names: the places the reader read, and whether anything else in it looks like a place. */
interface QuestionPlaces {
  places: Destination[];
  /** True when the text left after the read places still holds something place-like, so no target can be said to cover it. */
  unreadable: boolean;
}

/** Stands in for a place the reader took out, so the text around it can still be checked. A private-use character no question holds. */
const PLACE_MARK = '\uE000';

/** An `@` or `#` in any width or form, left after every readable handle, channel and address was taken out. */
const STRAY_SIGIL = /[@#＠＃﹫﹟]/u;

/** A phone number: a `+` before a digit, a run of ten or more digits, or a grouped 3-3-4 number. */
const PHONE = /\+\s?\d|\d{10,}|\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/;

/** One character a host label holds. */
const LABEL_CHAR = /[\p{L}\p{N}-]/u;

/** One character a host's last label holds. */
const LETTER_CHAR = /\p{L}/u;

/**
 * Whether a host with no scheme is written here: a dot with a label before it
 * and a label of two or more letters after it, in any script. Read a dot at a
 * time rather than with one pattern, so the cost grows with the text and not
 * with what a pattern backtracks over.
 */
function writesBareHost(text: string): boolean {
  for (let dot = text.indexOf('.'); dot !== -1; dot = text.indexOf('.', dot + 1)) {
    let end = dot + 1;
    while (end < text.length && LETTER_CHAR.test(text[end] as string)) end += 1;
    // A last label of one letter is the end of a sentence or a version, not a top-level domain.
    if (end - dot - 1 < 2) continue;
    // The label before the dot has to be there, so `.md` on its own and a spaced ellipsis read as no host.
    if (dot === 0 || !LABEL_CHAR.test(text[dot - 1] as string)) continue;
    return true;
  }
  return false;
}

/** The letters a chat platform starts an id with. */
const CHAT_ID_STARTS = 'UWCGDT';

/**
 * Whether a chat platform id is written here, such as a Slack user or channel
 * id: eight or more capitals and digits, starting with a letter these
 * platforms use and holding a digit. Read a run at a time for the same reason.
 */
function writesChatId(text: string): boolean {
  for (const run of text.split(/[^A-Z0-9]+/u)) {
    if (run.length < 9 || !CHAT_ID_STARTS.includes(run[0] as string)) continue;
    if (!/[0-9]/.test(run)) continue;
    return true;
  }
  return false;
}

/** A word that joins a list, so a place listed beside something the reader did not read is a list with an unread member. */
const LIST_WORD = String.raw`(?:,|;|&|\+|\/|\band\b|\bor\b|\bplus\b|\balso\b|\bcc\b|\bbcc\b|\bas well as\b)`;

/** A read place listed with something that is not a read place, on either side. */
const LISTED_BESIDE = new RegExp(String.raw`${PLACE_MARK}\s*(?:${LIST_WORD}\s*)+(?!${PLACE_MARK})[\p{L}\p{N}]|[\p{L}\p{N}][^\S\n]*(?:${LIST_WORD}\s*)+${PLACE_MARK}`, 'iu');

/** A read place glued to a letter, digit or underscore, which means the reader read only part of a longer token. */
const CUT_PLACE = new RegExp(String.raw`${PLACE_MARK}[\p{L}\p{N}_]|[\p{L}\p{N}_]${PLACE_MARK}`, 'u');

/** The host a URL names, read the way the WHATWG URL parser reads it, or null when it does not parse. */
function urlHost(url: string): string | null {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/\.+$/, '');
    return host === '' ? null : host;
  } catch {
    return null;
  }
}

/**
 * Every place a parked question names, and whether it names anything else
 * that looks like a place. URLs are read first with the WHATWG URL parser, so
 * a backslash or an `@` in one reads as Node reads it and a path or fragment
 * never reads as a handle or a channel. Then addresses, handles and channels.
 * Each read place is replaced by a mark, and what is left is searched for
 * anything place-like the reader did not read: a stray `@` or `#` in any width,
 * another URL scheme, a phone number, a bare host in any script, a chat platform
 * id, a read place glued to more letters, and a read place listed beside
 * something that is not one.
 */
function questionPlaces(question: string): QuestionPlaces {
  const places: Destination[] = [];
  let unreadable = false;
  let rest = question.replace(URL_PATTERN, (url) => {
    const host = urlHost(url);
    if (host === null) unreadable = true;
    else places.push({ type: 'domain', value: host });
    return PLACE_MARK;
  });
  rest = rest.replace(EMAIL_PATTERN, (address) => {
    const value = address.toLowerCase().replace(/\.+$/, '');
    places.push({ type: 'recipient', value, domain: value.slice(value.indexOf('@') + 1) });
    return PLACE_MARK;
  });
  rest = rest.replace(HANDLE_PATTERN, (_whole, name: string) => {
    places.push({ type: 'recipient', value: `@${name.toLowerCase().replace(/[.-]+$/, '')}`, domain: null });
    return PLACE_MARK;
  });
  rest = rest.replace(CHANNEL_PATTERN, (_whole, name: string) => {
    places.push({ type: 'channel', value: `#${name.toLowerCase()}` });
    return PLACE_MARK;
  });
  const leftover =
    STRAY_SIGIL.test(rest) ||
    // Every URL the reader reads is taken out, so a scheme left here is one it does not read.
    rest.includes('://') ||
    PHONE.test(rest) ||
    writesBareHost(rest) ||
    writesChatId(rest) ||
    CUT_PLACE.test(rest) ||
    LISTED_BESIDE.test(rest);
  return { places, unreadable: unreadable || leftover };
}

/**
 * Whether a text names a place to send to: an address, a handle, a channel, a URL, a phone number or a chat id.
 * A bare host does not count, because `notes.md` reads as one too.
 */
export function namesPlace(text: string): boolean {
  return text.includes('://') || STRAY_SIGIL.test(text) || PHONE.test(text) || writesChatId(text);
}

/** Whether a host is the target domain or a subdomain of it. */
function onDomain(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

/**
 * The one place a question and its details name together, as the target a grant for it takes.
 *
 * @param details - The names and texts of the fields beside the question. At least one of them must name the place
 *   too, because the question alone is only the bot's word for where the message goes.
 * @returns The place, or null when either names none, when they name several or when one cannot be read.
 */
export function questionTarget(question: string, details: readonly string[]): GrantTarget | null {
  const asked = questionPlaces(question);
  const shown = details.map(questionPlaces);
  const [first] = asked.places;
  const inDetails = shown.flatMap(({ places }) => places);
  if (first === undefined || inDetails.length === 0) return null;
  if (asked.unreadable || shown.some(({ unreadable }) => unreadable)) return null;
  if ([...asked.places, ...inDetails].some((place) => place.type !== first.type || place.value !== first.value)) return null;
  const target = { type: first.type, value: first.value };
  return isGrantTarget(target) ? target : null;
}

/**
 * Whether a standing grant may answer a parked question. A grant with no target
 * covers every place. A targeted grant answers only a question that names
 * at least one place and whose every named place the target covers: a recipient
 * the same address or handle, a channel the same channel, a domain an address or
 * URL on that host or below it. A question that names no place it can read,
 * or anything place-like the reader cannot read beside the places it did, asks,
 * so the check fails closed.
 *
 * @returns True when the grant may answer the question.
 */
export function grantCoversQuestion(grant: Pick<StandingGrant, 'target'>, question: string): boolean {
  const target = grant.target;
  if (target === undefined) return true;
  const { places, unreadable } = questionPlaces(question);
  if (unreadable || places.length === 0) return false;
  return places.every((place) => {
    if (target.type === 'recipient') return place.type === 'recipient' && place.value === target.value;
    if (target.type === 'channel') return place.type === 'channel' && place.value === target.value;
    if (place.type === 'channel') return false;
    if (place.type === 'domain') return onDomain(place.value, target.value);
    return place.domain !== null && onDomain(place.domain, target.value);
  });
}

// The append-only record of every grant issue, replacement and revoke.

/** What happened to a grant: given, given again over a live one, ended by an operator, or used to answer a question. */
export type GrantHistoryEvent = 'issue' | 'replace' | 'revoke' | 'use';

/** One line of the grant history. It names ids, bots, kinds, targets, actions, actors and times. An action with a hidden stretch gets no grant, so no secret stands here. */
export interface GrantHistoryLine {
  schemaVersion: 1;
  at: string;
  event: GrantHistoryEvent;
  grantId: string;
  botId: string;
  kind: ActionKind | typeof BYPASS_KIND;
  target: GrantTarget | null;
  by: string | null;
  /** When the grant ends, on an issue or a replace, and null on a revoke or a use. */
  expiresAt: string | null;
  /** The question that gave the grant, on an issue or a replace, or the one it answered, on a use. An item id is its run's id. */
  itemId?: string;
  /** What the grant covers, on an issue or a replace, so an ended one can still be shown. Absent for a bypass and on older lines. */
  covers?: 'action' | 'place';
  actionDigest?: string;
  action?: string;
}

/** The append-only history of one identity's grants, beside the grants folder so a revoke never removes it. */
export function grantHistoryFile(stateRoot: string, identity: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'grants-history.jsonl');
}

/**
 * Append one line to the grant history. A failed append never undoes or blocks
 * the grant change it records, so it is told on one stderr line and dropped.
 */
function appendGrantHistory(stateRoot: string, identity: string, line: GrantHistoryLine): void {
  try {
    writeHistoryLine(stateRoot, identity, line);
  } catch (error: unknown) {
    process.stderr.write(`bots: grant history not written for ${line.event} of ${line.grantId}: ${error instanceof Error ? error.message : String(error)}\n`);
  }
}

/** Append one line, and throw when it cannot be written. */
function writeHistoryLine(stateRoot: string, identity: string, line: GrantHistoryLine): void {
  const path = grantHistoryFile(stateRoot, identity);
  mkdirSync(dirname(path), { recursive: true, mode: STATE_DIR_MODE });
  // A last line a stopped write left without its newline is ended first, so the torn line never swallows this one.
  appendFileSync(path, `${endsTorn(path) ? '\n' : ''}${JSON.stringify(line)}\n`, { mode: STATE_FILE_MODE });
}

/** Whether a file is there and does not end with a newline, so the next append must start a line of its own. */
function endsTorn(path: string): boolean {
  let fd: number;
  try {
    fd = openSync(path, 'r');
  } catch {
    return false;
  }
  try {
    const size = fstatSync(fd).size;
    if (size === 0) return false;
    const last = Buffer.alloc(1);
    readSync(fd, last, 0, 1, size - 1);
    return last[0] !== 0x0a;
  } finally {
    closeSync(fd);
  }
}

/** Whether a parsed line is one the history writes, so a torn or foreign line is skipped. */
function isHistoryLine(value: unknown): value is GrantHistoryLine {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const line = value as Record<string, unknown>;
  return (
    line.schemaVersion === 1 &&
    typeof line.at === 'string' &&
    (line.event === 'issue' || line.event === 'replace' || line.event === 'revoke' || line.event === 'use') &&
    typeof line.grantId === 'string' &&
    typeof line.botId === 'string' &&
    (line.kind === BYPASS_KIND || (ALL_ACTION_KINDS as readonly unknown[]).includes(line.kind)) &&
    (line.target === null || isGrantTarget(line.target)) &&
    (line.by === null || typeof line.by === 'string') &&
    (line.expiresAt === null || typeof line.expiresAt === 'string') &&
    (line.itemId === undefined || typeof line.itemId === 'string') &&
    (line.covers === undefined || line.covers === 'action' || line.covers === 'place') &&
    (line.actionDigest === undefined || typeof line.actionDigest === 'string') &&
    (line.action === undefined || typeof line.action === 'string')
  );
}

/**
 * Read the grant history, oldest line first.
 *
 * @returns Every line that reads, none when there is no history yet, or
 *   `grants-unreadable` when the file exists but cannot be read. A torn line,
 *   such as the last one of a write that stopped, is skipped.
 */
export function readGrantHistory(stateRoot: string, identity: string): Result<GrantHistoryLine[]> {
  let text: string;
  try {
    text = readFileSync(grantHistoryFile(stateRoot, identity), 'utf8');
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return { ok: true, value: [] };
    return { ok: false, reason: 'grants-unreadable', detail: error instanceof Error ? error.message : String(error) };
  }
  const lines: GrantHistoryLine[] = [];
  for (const raw of text.split('\n')) {
    if (raw.trim() === '') continue;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isHistoryLine(parsed)) lines.push(parsed);
    } catch {
      // A torn line is skipped, so one stopped write never hides the rest.
    }
  }
  return { ok: true, value: lines };
}

/** The install record of one bot. Throws `bot-id-invalid` on an unsafe id. */
export function installFile(stateRoot: string, identity: string, botId: string): string {
  return join(identityStatePaths(stateRoot, identity).installs, `${segmentOrThrow('bot-id', botId)}.json`);
}

/**
 * The last-fire snapshot of one schedule of one bot. A fire writes it before
 * dispatch and the next fire reads it, so slot accounting never scans the
 * record folder. Creates nothing. Throws `bot-id-invalid` on an unsafe id.
 */
export function slotSnapshotFile(stateRoot: string, identity: string, botId: string, scheduleIndex: number): string {
  if (!Number.isSafeInteger(scheduleIndex) || scheduleIndex < 0) throw new Error('schedule-index-invalid');
  return join(identityStatePaths(stateRoot, identity).base, 'slots', `${segmentOrThrow('bot-id', botId)}.${scheduleIndex}.json`);
}

/** The line a run prints to hand its next fire a cursor: this tag, then the value. */
export const CURSOR_TAG = '[CURSOR]';

/** The longest cursor value kept. A longer value is not a cursor, so it stores nothing. */
export const CURSOR_VALUE_MAX = 1024;

/** A control character, which no cursor value may hold. */
const CURSOR_CONTROL = /[\u0000-\u001f\u007f]/;

/**
 * The cursor file of one bot. Creates nothing.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param botId - The bot whose cursor it holds.
 * @returns The cursor file path. Throws `bot-id-invalid` on an unsafe id.
 */
export function cursorFile(stateRoot: string, identity: string, botId: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'cursors', `${segmentOrThrow('bot-id', botId)}.json`);
}

/** True only for a string of 1 to `CURSOR_VALUE_MAX` characters with no control character. */
function isCursorValue(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 1 && value.length <= CURSOR_VALUE_MAX && !CURSOR_CONTROL.test(value);
}

/**
 * The value of the last `[CURSOR] <value>` line in a run's answer. Only the last
 * tagged line counts, so an empty, over-long or control-holding value there
 * stores nothing rather than an earlier one.
 *
 * @param text - The answer text a run printed.
 * @returns The cursor value, or null when no tagged line carries a usable one.
 */
export function lastCursorLine(text: string): string | null {
  const lines = text.split(/\r?\n/);
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const match = /^\[CURSOR\](?:[ \t]+(.*))?$/.exec(lines[index].trim());
    if (match === null) continue;
    const value = (match[1] ?? '').trim();
    return isCursorValue(value) ? value : null;
  }
  return null;
}

/**
 * The cursor a bot's last completed run stored. A missing file is no cursor,
 * and any other file that does not read as a version 1 cursor is refused
 * rather than read as none, so a newer or damaged file is never overwritten
 * by an older runtime.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param botId - The bot whose cursor is read.
 * @returns The stored cursor, null when no file exists, or `cursor-unreadable` with a fixed phrase.
 */
export function readBotCursor(stateRoot: string, identity: string, botId: string): Result<string | null> {
  let text: string;
  try {
    text = readFileSync(cursorFile(stateRoot, identity, botId), 'utf8');
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    if (code === 'ENOENT') return { ok: true, value: null };
    return { ok: false, reason: 'cursor-unreadable', detail: code ?? 'unknown error' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'cursor-unreadable', detail: 'not json' };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, reason: 'cursor-unreadable', detail: 'not an object' };
  }
  const record = parsed as Record<string, unknown>;
  if (record.schemaVersion !== 1) {
    return { ok: false, reason: 'cursor-unreadable', detail: `schemaVersion ${String(record.schemaVersion)}` };
  }
  const cursor = record.cursor;
  if (!isCursorValue(cursor)) return { ok: false, reason: 'cursor-unreadable', detail: 'no cursor value' };
  return { ok: true, value: cursor };
}

/**
 * Store the cursor a completed run printed, by temp file and rename, owner only.
 *
 * @param stateRoot - The resolved user-level state root.
 * @param identity - An `owner/name` identity.
 * @param botId - The bot whose cursor is stored.
 * @param value - The cursor value the run printed.
 * @param runId - The run that printed it.
 * @param now - The store time. Throws `cursor-invalid` when the value is not a cursor.
 */
export function writeBotCursor(
  stateRoot: string,
  identity: string,
  botId: string,
  value: string,
  runId: string,
  now: Date = new Date(),
): void {
  if (!isCursorValue(value)) throw new Error('cursor-invalid');
  writeStateFile(cursorFile(stateRoot, identity, botId), { schemaVersion: 1, cursor: value, runId, storedAt: now.toISOString() });
}

/**
 * The back-off file of the scheduled queue drain. It sits beside the request
 * folders, never inside the watched one, so writing it never wakes the drain.
 * Creates nothing.
 */
export function drainBackoffFile(stateRoot: string, identity: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'drain-backoff.json');
}

/** The folder that holds every job log of one identity, the one the status retention pass caps. Creates nothing. */
export function agentLogFolder(stateRoot: string, identity: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'agent-logs');
}

/**
 * Where the scheduler writes a job's own stdout and stderr, so a job that dies
 * before the runner writes a record still leaves a trace. Creates nothing.
 * Throws `label-invalid` on an unsafe label.
 */
export function agentLogFile(stateRoot: string, identity: string, label: string): string {
  return join(agentLogFolder(stateRoot, identity), `${segmentOrThrow('label', label)}.log`);
}

/**
 * The size a job log is cut back to. A day of a listener's normal lines fits
 * many times over, while a listener retrying a dead credential every two
 * seconds no longer fills the disk.
 */
export const AGENT_LOG_CAP_BYTES = 1024 * 1024;

/** The job logs of one identity that are plain files over the cap. A link is never followed or trimmed. */
export function agentLogsOverCap(stateRoot: string, identity: string, capBytes: number): string[] {
  const folder = agentLogFolder(stateRoot, identity);
  let names: string[];
  try {
    names = readdirSync(folder, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith('.log'))
      .map((entry) => entry.name);
  } catch {
    return [];
  }
  const over: string[] = [];
  for (const name of names.sort()) {
    const path = join(folder, name);
    try {
      const stat = lstatSync(path);
      if (stat.isFile() && !stat.isSymbolicLink() && stat.size > capBytes) over.push(path);
    } catch {
      // A log removed between the listing and the check has nothing left to trim.
    }
  }
  return over;
}

/** How old a trim lock must be before a later trim takes it over: far longer than any trim runs. */
export const AGENT_LOG_TRIM_LOCK_STALE_MS = 60_000;

/** A trim lock this process holds: its path and the token written into it. */
interface TrimLock {
  path: string;
  token: string;
}

/**
 * Take the trim lock of one log: a file beside it created exclusively and
 * holding a token unique to this trim, so two processes never hold it at
 * once. A lock older than the stale age was left by a trim that died. It is
 * taken over by reading its token, renaming it aside and reading the moved
 * file's token again. Tokens tell locks apart where an inode number cannot,
 * because a file system may give a freed inode number to the next file. When
 * the moved file carries another token, another trim had replaced the dead
 * lock in between: the moved lock is dropped rather than put back, because a
 * put-back could land after its owner released and leave it behind. That
 * owner reads its token before it truncates and gives the log up when the
 * token is gone, so neither trim cuts the log and the next sweep does.
 *
 * @returns The lock to release when the trim ends, or null while another trim holds it.
 */
function takeTrimLock(path: string, hooks: TrimHooks = {}): TrimLock | null {
  const lock = `${path}.trim.lock`;
  const token = `${process.pid}.${randomBytes(8).toString('hex')}`;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const fd = openSync(lock, constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY | constants.O_NOFOLLOW, STATE_FILE_MODE);
      try {
        writeSync(fd, token);
      } finally {
        closeSync(fd);
      }
      return { path: lock, token };
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException | null)?.code !== 'EEXIST') throw error;
    }
    let judgedToken: string;
    try {
      if (Date.now() - lstatSync(lock).mtimeMs < AGENT_LOG_TRIM_LOCK_STALE_MS) return null;
      judgedToken = readFileSync(lock, 'utf8');
    } catch {
      // The holder released it between the calls, so the next attempt takes it.
      continue;
    }
    hooks.afterStaleJudged?.();
    const aside = `${lock}.${token}.stale`;
    try {
      renameSync(lock, aside);
    } catch {
      // Another trim moved it first, so the next attempt decides again.
      continue;
    }
    let movedToken: string | null;
    try {
      movedToken = readFileSync(aside, 'utf8');
    } catch {
      movedToken = null;
    }
    rmSync(aside, { force: true });
    if (movedToken !== judgedToken) return null;
  }
  return null;
}

/** Whether the lock file still carries this trim's token. */
function holdsTrimLock(lock: TrimLock): boolean {
  try {
    return readFileSync(lock.path, 'utf8') === lock.token;
  } catch {
    return false;
  }
}

/** Release a trim lock, only while the file still carries this trim's token. */
function releaseTrimLock(lock: TrimLock): void {
  if (holdsTrimLock(lock)) rmSync(lock.path, { force: true });
}


/** A test's window into one trim, so an overlapping trim can be placed exactly where a race would put it. */
export interface TrimHooks {
  /** Runs once the trim knows the log's size and before it reads the tail. */
  afterSizeRead?: () => void;
  /** Runs once the trim has judged the lock stale and before it takes the lock over. */
  afterStaleJudged?: () => void;
}

/**
 * Cut one job log down to its newest bytes, whole lines only, in place.
 *
 * Only the tail is read, so a log of any size costs one cap of memory. The
 * file is truncated and rewritten rather than replaced, because launchd and
 * systemd hold it open for append: a new file would leave the job writing to
 * the old one. Trimming a file in use can lose lines in two windows: a line
 * the job appends between the read and the truncate, and one it appends
 * between the truncate and the rewrite, which the rewrite at offset 0 then
 * covers. Both are a few microseconds wide, and the lines in them are lost
 * whole, never torn. The cut bytes are dropped, never copied anywhere.
 *
 * @returns True when the file was trimmed, false when it was at or under the cap or not a plain file.
 */
export function trimAgentLog(path: string, capBytes: number = AGENT_LOG_CAP_BYTES, hooks: TrimHooks = {}): boolean {
  let stat;
  try {
    stat = lstatSync(path);
  } catch {
    return false;
  }
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size <= capBytes) return false;
  // Every listener of an identity and the rebuild trim the same logs. Two trims that overlap would
  // each read the other's half-done file, so one trim at a time holds the log, and a log another
  // trim holds is left to it.
  const lock = takeTrimLock(path, hooks);
  if (lock === null) return false;
  try {
    const fd = openSync(path, constants.O_RDWR | constants.O_NOFOLLOW);
    try {
      // The size is read again under the lock, because a trim that just finished has already cut it.
      const size = fstatSync(fd).size;
      if (size <= capBytes) return false;
      hooks.afterSizeRead?.();
      const start = size - capBytes;
      const tail = Buffer.alloc(capBytes);
      const read = readSync(fd, tail, 0, capBytes, start);
      // The byte before the tail tells whether the tail starts a line or ends one cut in half.
      const before = Buffer.alloc(1);
      readSync(fd, before, 0, 1, start - 1);
      let kept = tail.subarray(0, read);
      if (before[0] !== 0x0a) {
        const newline = kept.indexOf(0x0a);
        kept = newline < 0 ? kept.subarray(kept.length) : kept.subarray(newline + 1);
      }
      // A takeover that moved this trim's lock aside leaves its token gone, so the trim gives the log up before it cuts anything.
      if (!holdsTrimLock(lock)) return false;
      ftruncateSync(fd, 0);
      if (kept.length > 0) {
        const written = writeSync(fd, kept, 0, kept.length, 0);
        if (written !== kept.length) throw new Error(`job log rewrite stopped at ${written} of ${kept.length} bytes: ${path}`);
      }
    } finally {
      closeSync(fd);
    }
  } finally {
    releaseTrimLock(lock);
  }
  return true;
}

/**
 * Trim every job log of one identity that is over the cap.
 *
 * @returns The paths trimmed. A log that cannot be opened now is skipped and tried again by the next pass.
 */
export function trimAgentLogs(stateRoot: string, identity: string, capBytes: number = AGENT_LOG_CAP_BYTES): string[] {
  const trimmed: string[] = [];
  for (const path of agentLogsOverCap(stateRoot, identity, capBytes)) {
    try {
      if (trimAgentLog(path, capBytes)) trimmed.push(path);
    } catch {
      // The next pass tries this log again; one log that fails never stops the others.
    }
  }
  return trimmed;
}

/**
 * The status index file, inside the shared index folder. The folder is made
 * with every identity's state; the file is derived and may be deleted and
 * rebuilt at any time. Creates nothing.
 */
export function statusIndexFile(stateRoot: string): string {
  return join(sharedStatePaths(stateRoot).index, 'status.sqlite');
}

/** The generation stamp a status reader compares to know its index is stale. */
export function generationStampFile(stateRoot: string, identity: string): string {
  return join(identityStatePaths(stateRoot, identity).base, 'generation.json');
}

/**
 * Advance the generation stamp by temp file and rename. Every writer that
 * changes a record or an item calls this, so a status index keyed on the
 * stamp never misses a change. It lives here, beside the paths, so the
 * runner and the modules the runner imports share one function.
 *
 * @returns The new generation number.
 */
export function writeGenerationStamp(stateRoot: string, identity: string, now: Date = new Date()): number {
  ensureIdentityState(stateRoot, identity);
  const path = generationStampFile(stateRoot, identity);
  let previous = 0;
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8')) as { generation?: unknown };
    if (typeof parsed.generation === 'number' && Number.isSafeInteger(parsed.generation)) previous = parsed.generation;
  } catch {
    previous = 0;
  }
  const generation = previous + 1;
  writeStateAtomic(path, { generation, writtenAt: now.toISOString() });
  return generation;
}

// ───────────────────────────────────────────────────────────────────
// 3. REGISTERED ROOTS
// ───────────────────────────────────────────────────────────────────

/**
 * Read the registered-roots file, keyed by identity key. A missing file is an empty map; any other
 * read or parse failure throws, so a damaged file is never read as empty.
 */
export function readRegisteredRoots(stateRoot: string): Record<string, string[]> {
  return readRootsFile(stateRoot).roots;
}

function readRootsFile(stateRoot: string): Required<RegisteredRootsFile> {
  const path = sharedStatePaths(stateRoot).registeredRoots;
  if (!existsSync(path)) return { roots: {}, retired: {} };
  const parsed = JSON.parse(readFileSync(path, 'utf8')) as RegisteredRootsFile;
  return { roots: parsed.roots ?? {}, retired: parsed.retired ?? {} };
}

/**
 * The retired identities, keyed by identity key. They live in the
 * registered-roots file, beside the roots they retire, so a deleted and
 * rebuilt status index still hides them. Throws on a damaged file, like
 * readRegisteredRoots.
 */
export function readRetiredIdentities(stateRoot: string): Record<string, RetiredIdentity> {
  return readRootsFile(stateRoot).retired;
}

/**
 * Retire an identity from status by temp file and rename of the
 * registered-roots file. Nothing else is written or deleted. Retiring an
 * identity already retired keeps its first time, so the file is unchanged.
 *
 * @returns Whether the registered-roots file existed before this call.
 */
export function retireIdentityRoots(stateRoot: string, identity: string, now: Date = new Date()): { fileExisted: boolean } {
  const path = sharedStatePaths(stateRoot).registeredRoots;
  const fileExisted = existsSync(path);
  const file = readRootsFile(stateRoot);
  const key = identityKey(identity);
  if (file.retired[key] === undefined) {
    mkdirSync(stateRoot, { recursive: true, mode: STATE_DIR_MODE });
    file.retired[key] = { identity, retiredAt: now.toISOString() };
    writeStateAtomic(path, file satisfies RegisteredRootsFile);
  }
  return { fileExisted };
}

/**
 * Record a checkout path under its identity. Two clones of one repository
 * share one identity folder on purpose, and this list is where both show.
 *
 * @returns Every checkout path registered for the identity.
 */
export function registerRoot(stateRoot: string, identity: string, checkoutRoot: string): string[] {
  mkdirSync(stateRoot, { recursive: true, mode: STATE_DIR_MODE });
  const file = readRootsFile(stateRoot);
  const roots = file.roots;
  const real = realpathSync(checkoutRoot);
  const key = identityKey(identity);
  const list = roots[key] ?? [];
  if (!list.includes(real)) {
    roots[key] = [...list, real];
    // The retired list shares the file, so it is written back unchanged.
    const next: RegisteredRootsFile = Object.keys(file.retired).length > 0 ? { roots, retired: file.retired } : { roots };
    writeStateAtomic(sharedStatePaths(stateRoot).registeredRoots, next);
  }
  return roots[key] ?? list;
}

// ───────────────────────────────────────────────────────────────────
// 4. IN-TREE RUN ROOT
// ───────────────────────────────────────────────────────────────────

/**
 * The run root inside a Skilled tree. The state-root override never moves it.
 *
 * @param skilledTree - The folder that holds `.skilled`, as the registered checkout resolves it.
 */
export function runRoot(skilledTree: string): string {
  return join(resolve(skilledTree), RUN_ROOT_RELATIVE);
}

/** The run folder path of one run. Creates nothing and checks nothing. */
export function runFolderPath(skilledTree: string, identity: string, runId: string): string {
  return join(runRoot(skilledTree), identityKey(identity), 'runs', segmentOrThrow('run-id', runId));
}

function git(cwd: string, args: string[]): { status: number | null; stdout: string } {
  const run = spawnSync('git', ['-C', cwd, '-c', 'core.fsmonitor=false', ...args], {
    encoding: 'utf8',
    timeout: GIT_TIMEOUT_MS,
  });
  return { status: run.status, stdout: typeof run.stdout === 'string' ? run.stdout : '' };
}

function isLinkedWorktree(tree: string): boolean {
  const run = git(tree, ['rev-parse', '--absolute-git-dir', '--git-common-dir']);
  if (run.status !== 0) return false;
  const [gitDir, commonDir] = run.stdout.trim().split('\n');
  if (!gitDir || !commonDir) return false;
  return realpathSync(gitDir) !== realpathSync(resolve(tree, commonDir));
}

/**
 * Follow a symlinked `.skilled` to the checkout that really holds it. Git
 * will not answer for a path below a symlink, and the run folders of every
 * consumer that links one Skilled checkout belong in that checkout.
 */
function realSkilledTree(skilledTree: string): string {
  const marker = join(skilledTree, '.skilled');
  return existsSync(marker) ? dirname(realpathSync(marker)) : realpathSync(skilledTree);
}

/** The inputs one run folder resolution needs. */
export interface RunFolderInput {
  /** The Skilled tree of the registered checkout, never the run's worktree. */
  skilledTree: string;
  identity: string;
  runId: string;
}

/**
 * Resolve and create the run folder of one run, owner-only.
 *
 * It refuses with `skilled-tree-is-worktree` when handed a linked worktree,
 * because worktree cleanup would delete the evidence. It asks git whether
 * the path is ignored and refuses with `run-folder-not-ignored` when it is
 * not, so a vendored tree that lacks the ignore line never puts run files
 * in its git status.
 *
 * @returns The absolute run folder path, or a refusal with a named reason.
 */
export function resolveRunFolder(input: RunFolderInput): Result<string> {
  const checked = checkRunFolder(input);
  if (!checked.ok) return checked;
  mkdirSync(checked.value, { recursive: true, mode: STATE_DIR_MODE });
  return checked;
}

/**
 * Apply every rule resolveRunFolder applies and write nothing. An installer
 * asks this before it schedules a bot, because a scheduled run whose run
 * folder would be refused fails unattended, and the installer may not write
 * inside a Skilled tree.
 *
 * @returns The run folder path a run would get, or the same refusal resolveRunFolder gives.
 */
export function checkRunFolder(input: RunFolderInput): Result<string> {
  if (!isSafeSegment(input.runId)) return { ok: false, reason: 'run-id-invalid' };
  if (!existsSync(input.skilledTree)) return { ok: false, reason: 'skilled-tree-missing' };
  const tree = realSkilledTree(input.skilledTree);
  if (isLinkedWorktree(tree)) return { ok: false, reason: 'skilled-tree-is-worktree' };

  const folder = runFolderPath(tree, input.identity, input.runId);
  const relative = folder.slice(tree.length + 1);
  const ignored = git(tree, ['check-ignore', '-q', '--', relative]);
  if (ignored.status !== 0) {
    return {
      ok: false,
      reason: 'run-folder-not-ignored',
      detail: ignored.status === 1 ? 'git does not ignore the path' : 'git could not answer for the path',
    };
  }
  return { ok: true, value: folder };
}
