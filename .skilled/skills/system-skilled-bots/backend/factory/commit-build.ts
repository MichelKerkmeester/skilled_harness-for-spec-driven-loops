// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Commit Build
// ───────────────────────────────────────────────────────────────────
//
// From the files a bot left to one pushed commit. The clone is held against a
// baseline first, because a bot that moved HEAD, the git folder or the config
// could steer everything after it. The tree is then built through an index of
// its own: the real index can hide a file behind a flag, and HEAD, the real
// index and the branches stay as they were. The commit is held by a private
// ref, where a restart finds it, and the push names it by its id, so what was
// checked is what is sent.

import { isUtf8 } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

import { checkoutConfigProblem, configBaseline, configKeyName, gitPins, transportArgs, transportEnv } from '../lib/pull-request.js';
import { STATE_DIR_MODE, writeStateFile } from '../lib/state-root.js';
import { readFactoryJson } from './factory-state.js';

import type { SpawnSyncReturns } from 'node:child_process';

import type { Result } from '../lib/repo-config.js';
import type { WorktreeEvidence } from '../lib/run-record.js';
import type { LoadedProfile } from './profile.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The repository and the folder of it one job works in. */
export interface WorkPlace {
  loaded: LoadedProfile;
  /** The clone, or a linked worktree of it. */
  workFolder: string;
  /** Read for PATH, HOME, the locale and the temp folder only. */
  env: NodeJS.ProcessEnv;
  /** Replaces the time limit of a tree build; only tests set it. */
  treeTimeoutMs?: number;
}

/** The state of the clean clone, as `git-baseline.json` holds it. */
export interface GitBaseline {
  version: 1;
  head: string;
  /** The real path of the clone's git folder. */
  gitFolder: string;
  /** One digest per config entry, never a value. */
  config: string[];
}

/** The tree of a work folder and what it changes in its parent. */
export interface BuiltTree {
  tree: string;
  /** Every changed, added or deleted path from the root, with `/` between folders. A moved file is two paths. */
  changes: string[];
  /** Whether the tree is the parent's own. */
  isEmpty: boolean;
}

/** One commit to send, and the head the remote branch must have before. */
export interface PushInput {
  /** The run id of the push token that the credential helper reads. */
  jobId: string;
  branch: string;
  commit: string;
  /** Null when the branch must not exist yet. */
  expectedHead: string | null;
  /** Replaces the GitHub address; only tests point it at a local bare repository. */
  pushUrl?: string;
}

const COMMIT_NAME = 'Skilled Factory';
const COMMIT_EMAIL = 'skilled-factory@example.invalid';

const GIT_TIMEOUT_MS = 120_000;
/** For all commands of one tree build. The refresh reads every file, which takes minutes in a large repository. */
const TREE_TIMEOUT_MS = 600_000;
const DETAIL_MAX = 300;
// Room for the listing of a repository with very many files. Node's own limit is 1 MiB.
const OUTPUT_MAX = 256 * 1024 * 1024;

// ───────────────────────────────────────────────────────────────────
// 2. GIT
// ───────────────────────────────────────────────────────────────────

interface GitOptions {
  input?: string;
  env?: NodeJS.ProcessEnv;
  timeoutMs?: number;
}

// Ends the build of a tree or commit from any depth. The exported functions turn it into a refusal.
class BuildRefusal extends Error {
  constructor(readonly reason: string, readonly detail: string) {
    super(`${reason}: ${detail}`);
    this.name = 'BuildRefusal';
  }
}

/** The environment of every git command the factory runs on a job's repository, the guard's included. */
export function gitEnv(place: Omit<WorkPlace, 'workFolder'>): NodeJS.ProcessEnv {
  const { loaded, env } = place;
  return {
    ...transportEnv(env, loaded.paths.botsState, loaded.identity),
    // A replace ref would show another object under the id that is checked and pushed.
    GIT_NO_REPLACE_OBJECTS: '1',
    // The credential helper would otherwise load compiled code from a temp folder that a bot can write.
    TSX_DISABLE_CACHE: '1',
    // Callers know a missing file by git's English words, which another language would replace.
    LC_ALL: 'C',
  };
}

function git(place: WorkPlace, args: readonly string[], options: GitOptions = {}): SpawnSyncReturns<string> {
  return spawnSync('git', ['-C', place.workFolder, ...args], {
    env: { ...gitEnv(place), ...options.env },
    input: options.input,
    encoding: 'utf8',
    timeout: options.timeoutMs ?? GIT_TIMEOUT_MS,
    maxBuffer: OUTPUT_MAX,
  });
}

/** Git's own words on a failure: why each ref was refused, then the last line of stderr that is no hint. */
function gitWords(run: SpawnSyncReturns<string> | SpawnSyncReturns<Buffer>): string {
  if (run.error !== undefined) return run.error.message;
  const asText = (value: string | Buffer): string => (Buffer.isBuffer(value) ? value.toString('utf8') : value);
  const refused = asText(run.stdout).split('\n').filter((line) => line.startsWith('!')).map((line) => line.split('\t').slice(1).join(' '));
  const last = asText(run.stderr).split('\n').map((line) => line.trim()).filter((line) => line !== '' && !line.startsWith('hint:')).slice(-1);
  return ([...refused, ...last].join('; ') || `git ended with ${String(run.status ?? run.signal)}`).slice(0, DETAIL_MAX);
}

function gitOrRefuse(place: WorkPlace, args: readonly string[], options?: GitOptions): string {
  const run = git(place, [...gitPins(), ...args], options);
  // A name of its own, because a slow computer says nothing about the job and a later try can go well.
  if ((run.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT') {
    throw new BuildRefusal('tree-build-timeout', `git ${args[0]} did not end in time`);
  }
  if (run.status !== 0) throw new BuildRefusal('tree-build-failed', gitWords(run));
  return run.stdout;
}

/** Git with its output kept as bytes, for listings whose names may be no UTF-8. */
function gitBytesOrRefuse(place: WorkPlace, args: readonly string[], options: GitOptions = {}): Buffer {
  const run = spawnSync('git', ['-C', place.workFolder, ...gitPins(), ...args], {
    env: { ...gitEnv(place), ...options.env },
    input: options.input,
    encoding: null,
    timeout: options.timeoutMs ?? GIT_TIMEOUT_MS,
    maxBuffer: OUTPUT_MAX,
  });
  if ((run.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT') {
    throw new BuildRefusal('tree-build-timeout', `git ${args[0]} did not end in time`);
  }
  if (run.status !== 0) throw new BuildRefusal('tree-build-failed', gitWords(run));
  return Buffer.isBuffer(run.stdout) ? run.stdout : Buffer.alloc(0);
}

function refusable<T>(work: () => T): Result<T> {
  try {
    return { ok: true, value: work() };
  } catch (error: unknown) {
    if (error instanceof BuildRefusal) return { ok: false, reason: error.reason, detail: error.detail };
    throw error;
  }
}

/** Read the commit a name stands for, or null when there is none. */
export function readCommit(place: WorkPlace, name: string): string | null {
  const run = git(place, [...gitPins(), 'rev-parse', '--verify', '--quiet', '--end-of-options', `${name}^{commit}`]);
  return run.status === 0 ? run.stdout.trim() : null;
}

// ───────────────────────────────────────────────────────────────────
// 3. CLONE STATE
// ───────────────────────────────────────────────────────────────────

/** The real git folder of a checkout, read without git, because git would follow a redirected pointer. */
function gitFolderOf(folder: string): string {
  const pointer = join(folder, '.git');
  if (statSync(pointer).isDirectory()) return realpathSync(pointer);
  const target = /^gitdir: (.+)\n?$/.exec(readFileSync(pointer, 'utf8'))?.[1];
  if (target === undefined) throw new Error(`${pointer} names no folder`);
  return realpathSync(resolve(folder, target));
}

/**
 * Record the state of the clean clone, after a reset and before a bot runs.
 *
 * @returns The baseline as written, or `baseline-failed` or `config-unreadable`.
 */
export function takeGitBaseline(place: Omit<WorkPlace, 'workFolder'>): Result<GitBaseline> {
  const { profile, paths } = place.loaded;
  const head = readCommit({ ...place, workFolder: profile.clone }, 'HEAD');
  if (head === null) return { ok: false, reason: 'baseline-failed', detail: `${profile.clone} has no commit that git can read` };
  const config = configBaseline(profile.clone, place.env);
  if (!config.ok) return config;
  const baseline: GitBaseline = { version: 1, head, gitFolder: gitFolderOf(profile.clone), config: config.value };
  writeStateFile(paths.gitBaseline, baseline);
  return { ok: true, value: baseline };
}

function readBaseline(path: string): GitBaseline | null {
  const read = readFactoryJson(path);
  const value = (read.ok ? read.value : null) as Partial<GitBaseline> | null;
  const isShaped = value?.version === 1 && typeof value.gitFolder === 'string'
    && Array.isArray(value.config) && value.config.every((digest) => typeof digest === 'string');
  return isShaped ? value as GitBaseline : null;
}

/** Why the work folder does not lead to the recorded git folder, or null when it does. */
function pointerProblem(clone: string, workFolder: string, recorded: string): string | null {
  try {
    if (gitFolderOf(clone) !== recorded) return `the git folder of ${clone} is not the recorded one`;
    // Only the folder of a linked worktree has this file. Here it would lead git to other refs, objects and config.
    if (existsSync(join(recorded, 'commondir'))) return `the git folder of ${clone} leads to another repository`;
    const work = realpathSync(workFolder);
    if (work === realpathSync(clone)) return null;
    if (!lstatSync(join(work, '.git')).isFile()) return `${workFolder} is no worktree of the clone`;
    const own = gitFolderOf(work);
    if (dirname(own) !== join(recorded, 'worktrees')) return `${workFolder} is no worktree of the clone`;
    const linked = (name: string): string => resolve(own, readFileSync(join(own, name), 'utf8').trimEnd());
    const back = linked('gitdir');
    if (join(realpathSync(dirname(back)), '.git') !== join(work, '.git')) return `the git folder of ${workFolder} names another tree`;
    // The refs, the objects and the config of a worktree come from the folder this file names.
    if (realpathSync(linked('commondir')) !== recorded) return `the git folder of ${workFolder} belongs to another repository`;
    return null;
  } catch (error: unknown) {
    return `the git folder of ${workFolder} cannot be read: ${error instanceof Error ? error.message : String(error)}`;
  }
}

/**
 * Hold a work folder against the baseline of the clone. The pointer is first,
 * because the two other checks ask git, and git goes where the pointer leads.
 *
 * @param expected - The commit the work folder was set to, where HEAD must still be. In a later
 *   repair round that is the last round commit and not the parent `buildTree` gets.
 * @returns Null, or `baseline-missing`, `git-pointer`, `git-config` with the key or `git-head`.
 */
export function checkCloneState(place: WorkPlace, expected: string): Result<null> {
  const { profile, paths, identity } = place.loaded;
  const baseline = readBaseline(paths.gitBaseline);
  if (baseline === null) return { ok: false, reason: 'baseline-missing', detail: paths.gitBaseline };
  const pointer = pointerProblem(profile.clone, place.workFolder, baseline.gitFolder);
  if (pointer !== null) return { ok: false, reason: 'git-pointer', detail: pointer };
  const config = checkoutConfigProblem(place.workFolder, identity, gitEnv(place), baseline.config);
  if (config !== null) return { ok: false, reason: 'git-config', detail: config.startsWith('the checkout config') ? config : configKeyName(config) };
  const head = readCommit(place, 'HEAD');
  if (head !== expected) return { ok: false, reason: 'git-head', detail: `HEAD is ${head ?? 'unreadable'} and not ${expected}` };
  return { ok: true, value: null };
}

// ───────────────────────────────────────────────────────────────────
// 4. TREE AND COMMIT
// ───────────────────────────────────────────────────────────────────

/** A path as a key with one character for each byte, so a name that is no UTF-8 keeps its bytes. */
type PathKey = string;

const bytesOf = (key: PathKey): Buffer => Buffer.from(key, 'latin1');

const textOf = (key: PathKey): string => bytesOf(key).toString('utf8');

const keysOf = (output: Buffer): PathKey[] => output.toString('latin1').split('\0').filter((path) => path !== '');

function refuseFilteredPaths(changes: readonly string[], run: (args: string[], input: string) => string): void {
  const input = changes.map((path) => `${path}\0`).join('');
  const fields = run(['check-attr', '-z', '--stdin', 'filter'], input).split('\0');
  // Three fields for each path: the path, the attribute and its value.
  for (let at = 0; at + 2 < fields.length; at += 3) {
    if (fields[at + 2] !== 'unspecified' && fields[at + 2] !== 'unset') throw new BuildRefusal('git-filter', fields[at]);
  }
}

/**
 * Build the tree of a work folder as it is on disk. The caller has checked the
 * clone state, because git runs a filter program that the config names.
 *
 * @param parent - The commit the changes are read against.
 * @param ours - What the runner made in a worktree, as its run record names it. It is no change of the bot.
 * @returns The tree, or `submodule` or `git-filter` with the path, or `tree-build-failed` with git's words,
 *   or `tree-build-timeout`, which a later try may not meet.
 */
export function buildTree(place: WorkPlace, parent: string, ours?: Pick<WorktreeEvidence, 'links' | 'createdDirs'>): Result<BuiltTree> {
  // One fixed name, so what a killed run left is cleared by the next one. The repository lock keeps two apart.
  const folder = join(place.loaded.paths.root, 'commit-index');
  const env = { GIT_INDEX_FILE: join(folder, 'index') };
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true, mode: STATE_DIR_MODE });
  try {
    return refusable(() => {
      const endsAt = Date.now() + (place.treeTimeoutMs ?? TREE_TIMEOUT_MS);
      // At least one, because Node takes zero as no limit.
      const run = (args: string[], input?: string): string =>
        gitOrRefuse(place, args, { env, input, timeoutMs: Math.max(1, endsAt - Date.now()) });
      const links = new Set(ours?.links.map((link) => relative(place.workFolder, link)));
      const folders = (ours?.createdDirs ?? []).map((made) => `${relative(place.workFolder, made)}/`);
      const isOurs = (path: string): boolean => links.has(path) || folders.some((made) => path.startsWith(made));

      run(['read-tree', parent]);
      // Without the refresh the fresh index holds no file times, and every file would read as changed.
      run(['update-index', '-q', '--refresh']);
      // The listings below ride as bytes, so a name that is no UTF-8 keeps its bytes until it is known.
      const runBytes = (args: string[]): Buffer =>
        gitBytesOrRefuse(place, args, { env, timeoutMs: Math.max(1, endsAt - Date.now()) });
      // A lean copy marks the files it left out in its own index and holds none
      // of them on disk. The fresh index does not carry those marks, so such a
      // file would read as deleted. Its mark is taken over here, and only for
      // a file that is absent: one the bot wrote stands on disk and is built
      // from there below.
      // The marks come from the work folder's own index, so this listing runs without the fresh index.
      // The sparse setting from the pins is turned off for it, because with it on this listing can
      // read a marked entry as a plain cached one.
      const ownMarks = gitBytesOrRefuse(place, ['-c', 'core.sparseCheckout=false', 'ls-files', '-v', '-z'], { timeoutMs: Math.max(1, endsAt - Date.now()) });
      const leftOut = new Set(keysOf(ownMarks).filter((entry) => entry.startsWith('S ')).map((entry) => entry.slice(2)));
      const isAbsent = (key: PathKey): boolean => {
        try {
          lstatSync(Buffer.concat([bytesOf(place.workFolder), Buffer.from('/'), bytesOf(key)]));
          return false;
        } catch {
          return true;
        }
      };
      // `dirty` counts a submodule whose commit moved and starts no git inside of one.
      const fields = keysOf(runBytes(['diff-files', '-z', '--name-status', '--no-renames', '--ignore-submodules=dirty']));
      // Two fields for each file: the status letter and the path.
      const trackedKeys = fields.flatMap((status, at) => (at % 2 === 0 ? [{ status, key: fields[at + 1] as PathKey }] : [])).filter(({ key }) => !isOurs(textOf(key)));
      // An absent left-out file leaves here, before any name is refused for being no UTF-8, so an
      // untouched file of that kind cannot refuse a whole build. Every name that stays must be
      // UTF-8, because one that is not cannot be handed back to git without losing its bytes.
      const keptKeys = trackedKeys.filter(({ status, key }) => !(status === 'D' && leftOut.has(key) && isAbsent(key)));
      const untrackedKeys = keysOf(runBytes(['ls-files', '-z', '--others', '--exclude-standard'])).filter((key) => !isOurs(textOf(key)));
      for (const key of [...keptKeys.map(({ key }) => key), ...untrackedKeys]) {
        if (!isUtf8(bytesOf(key))) throw new BuildRefusal('tree-build-failed', `a file name is no UTF-8: ${textOf(key)}`);
      }
      const tracked = keptKeys.map(({ status, key }) => ({ status, path: textOf(key) }));
      const untracked = untrackedKeys.map(textOf);
      const deleted = tracked.filter(({ status }) => status === 'D').map(({ path }) => path);
      const present = [...tracked.filter(({ status }) => status !== 'D').map(({ path }) => path), ...untracked];
      const changes = [...deleted, ...present];

      // Git lists a folder only for a repository in it. One in the place of a file is a change of type.
      const nested = untracked.find((path) => path.endsWith('/'))
        ?? tracked.find(({ status, path }) => status === 'T' && lstatSync(join(place.workFolder, path)).isDirectory())?.path;
      if (nested !== undefined) throw new BuildRefusal('submodule', nested);
      refuseFilteredPaths(changes, run);
      const update = (option: string, paths: string[]): string =>
        run(['update-index', option, '-z', '--stdin'], paths.map((path) => `${path}\0`).join(''));
      // Deletions come first, so a file can take the place of a folder in the index and the other way round.
      // They are forced, because git reads no path behind a link, and a link can stand where the folder was.
      update('--force-remove', deleted);
      update('--add', present);
      const tree = run(['write-tree']).trim();
      return { tree, changes, isEmpty: tree === run(['rev-parse', '--verify', `${parent}^{tree}`]).trim() };
    });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** The private ref that holds the commit of one publish job. */
export function jobRef(jobId: string): string {
  return `refs/factory/jobs/${jobId}`;
}

/** The folder of the refs that hold round commits. A publish job may name a commit of its own only from here. */
export const PARITY_REFS = 'refs/factory/parity/';

/**
 * The private ref that holds the commit of one repair round.
 *
 * @param check - The id of the check within its item.
 * @param round - The number of the round within its check.
 */
export function roundRef(itemId: string, check: string, round: number): string {
  return `${PARITY_REFS}${itemId}/${check}/${round}`;
}

/**
 * Commit a tree under the factory's own name and hold it by a new ref.
 *
 * @param input.ref - The full name of the ref, which must not exist yet.
 * @returns The commit id, or `tree-build-failed` with git's words, or `tree-build-timeout`.
 */
export function commitTree(place: WorkPlace, input: { tree: string; parent: string; message: string; ref: string }): Result<string> {
  const env = {
    GIT_AUTHOR_NAME: COMMIT_NAME,
    GIT_AUTHOR_EMAIL: COMMIT_EMAIL,
    GIT_COMMITTER_NAME: COMMIT_NAME,
    GIT_COMMITTER_EMAIL: COMMIT_EMAIL,
  };
  return refusable(() => {
    const commit = gitOrRefuse(place, ['commit-tree', input.tree, '-p', input.parent, '-F', '-'], { input: input.message, env }).trim();
    // The empty old value makes git refuse a ref that exists.
    gitOrRefuse(place, ['update-ref', input.ref, commit, ''], { env });
    return commit;
  });
}

// ───────────────────────────────────────────────────────────────────
// 5. PUSH
// ───────────────────────────────────────────────────────────────────

/**
 * Send one commit to its branch, when the branch still has the expected head.
 * Runs while the push token of the job lies in its file.
 *
 * @returns Null when the branch is at the commit, also when an earlier push put
 *   it there. `head-moved` when it is somewhere else, and `push-failed` with
 *   git's words when it is where it was or cannot be read.
 */
export function pushCommit(place: WorkPlace, input: PushInput): Result<null> {
  const { jobId, branch, commit, expectedHead, pushUrl } = input;
  const url = pushUrl ?? `https://github.com/${place.loaded.identity}.git`;
  const ref = `refs/heads/${branch}`;
  const config = [...gitPins(pushUrl !== undefined), ...transportArgs(jobId)];

  const remoteHead = (): Result<string | null> => {
    const run = git(place, [...config, 'ls-remote', url, ref]);
    if (run.status !== 0) return { ok: false, reason: 'push-failed', detail: gitWords(run) };
    // Git also lists a longer name that ends the same way.
    const line = run.stdout.split('\n').map((entry) => entry.split('\t')).find(([, name]) => name === ref);
    return { ok: true, value: line?.[0] ?? null };
  };
  const moved = (head: string | null): Result<null> =>
    ({ ok: false, reason: 'head-moved', detail: `${branch} is ${head === null ? 'gone' : `at ${head}`}` });

  const before = remoteHead();
  if (!before.ok) return before;
  if (before.value === commit) return { ok: true, value: null };
  if (before.value !== expectedHead) return moved(before.value);

  // No plus sign and no force option, so git refuses to overwrite a commit that arrived since.
  const push = git(place, [
    ...config, 'push', '--porcelain', '--no-recurse-submodules', '--no-follow-tags', '--no-signed', url, `${commit}:${ref}`,
  ]);
  if (push.status === 0) return { ok: true, value: null };
  const after = remoteHead();
  if (after.ok && after.value === commit) return { ok: true, value: null };
  if (after.ok && after.value !== expectedHead) return moved(after.value);
  return { ok: false, reason: 'push-failed', detail: gitWords(push) };
}
