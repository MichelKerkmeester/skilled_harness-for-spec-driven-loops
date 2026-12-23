// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Clone Preparation
// ───────────────────────────────────────────────────────────────────
//
// The one place that resets the clone, and the digest that tells whether a
// parked clone is still the one a person was asked about. A bot could write
// every file of the clone, the ignored ones and the index included, and the
// setup command runs on the host. So the clone state is checked before git may
// run a filter, unpublished work goes to a private ref, and after the reset no
// file is left that the commit does not hold. The caller holds the repository
// lock and says whether anything else holds the clone.

import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, realpathSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { gitPins, transportArgs } from '../lib/pull-request.js';
import { liveRunFiles } from '../lib/run-control.js';
import { writeStateFile } from '../lib/state-root.js';
import { buildTree, checkCloneState, commitTree, gitEnv, readCommit, takeGitBaseline } from './commit-build.js';
import { itemFile, readFactoryJson } from './factory-state.js';
import { parseBotJob, parseWorkItem } from './records.js';

import type { Result } from '../lib/repo-config.js';
import type { WorkPlace } from './commit-build.js';
import type { GithubClient } from './github-client.js';
import type { LoadedProfile } from './profile.js';
import type { BotJob } from './records.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** What one preparation needs. */
export interface PrepareInput {
  loaded: LoadedProfile;
  /** Read for PATH, HOME, the locale and the temp folder only. */
  env: NodeJS.ProcessEnv;
  /** The word of what holds the clone, or null. An item under recovery does not count its own first request. */
  hold: string | null;
  /** The checkout whose `.skilled` folder the host runs its programs from. */
  skilledTree: string;
  github: Pick<GithubClient, 'withReadToken'>;
  /** The commit to stand on, which the clone already holds. The fetched base when left out. */
  commit?: string;
  /** Replaces the GitHub address; only tests point it at a local bare repository. */
  fetchUrl?: string;
  /** Replaces the time limit of the setup command; only tests set it. */
  setupTimeoutMs?: number;
}

/** A clean clone, ready for a run. */
export interface PreparedClone {
  /** The commit the clone stands on. */
  commit: string;
  /** The ref that holds the work found before the reset, or null when there was none. */
  kept: string | null;
  /** The word for why the work found could not be kept, or null. It also stands in the history of its item, when there is one. */
  notKept: string | null;
}

interface ProgramEnd {
  /** Null when a signal ended the program or it did not start. */
  status: number | null;
  isTimeout: boolean;
  stdout: string;
  stderr: string;
}

type CloneFailure = Extract<Result<never>, { ok: false }>;

const FETCH_RUN_ID = 'clone-fetch';
const SKILLED_LINK = '.skilled';
/** What a reset takes out of the git folder: a killed git's lock, and what could steer the git commands of the setup. */
const GIT_FOLDER_LEFTOVERS = ['index', 'index.lock', 'hooks', 'modules'];
const SUBMODULE_MODE = '160000 ';
const SETUP_VARIABLES = ['PATH', 'HOME', 'LANG', 'TMPDIR'];

const QUERY_TIMEOUT_MS = 120_000;
const GIT_TIMEOUT_MS = 600_000;
const SETUP_TIMEOUT_MS = 900_000;
const KILL_GRACE_MS = 5_000;
const DETAIL_MAX = 300;
/** An install can print without end, and only its last words are shown. */
const OUTPUT_KEPT = 64 * 1024;
const QUERY_OUTPUT_MAX = 256 * 1024 * 1024;

// ───────────────────────────────────────────────────────────────────
// 2. PROGRAMS
// ───────────────────────────────────────────────────────────────────

/**
 * Run a program in a process group of its own, so a time limit also ends what
 * it started. It does not block, because the feeder has to beat meanwhile.
 */
function runProgram(command: string, args: readonly string[], options: { cwd: string; env: NodeJS.ProcessEnv; timeoutMs: number }): Promise<ProgramEnd> {
  return new Promise((settle) => {
    const end: ProgramEnd = { status: null, isTimeout: false, stdout: '', stderr: '' };
    const child = spawn(command, args, { cwd: options.cwd, env: options.env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let hasEnded = false;
    const stopGroup = (signal: NodeJS.Signals): void => {
      if (child.pid === undefined || hasEnded) return;
      try {
        process.kill(-child.pid, signal);
      } catch {
        // Nothing of the group is left.
      }
    };

    // A group of its own gets no Ctrl-C from the terminal, and an install that outlives the feeder
    // would write into a clone the next one is resetting.
    const signals: NodeJS.Signals[] = ['SIGINT', 'SIGTERM', 'SIGHUP'];
    const onSignal = (signal: NodeJS.Signals): void => {
      stopGroup('SIGTERM');
      finish();
      process.kill(process.pid, signal);
    };
    const finish = (): void => {
      clearTimeout(limit);
      clearTimeout(grace);
      for (const signal of signals) process.removeListener(signal, onSignal);
      settle(end);
    };
    for (const signal of signals) process.on(signal, onSignal);

    let grace: NodeJS.Timeout | undefined;
    const limit = setTimeout(() => {
      end.isTimeout = true;
      // Asked first, because git then removes its own lock files.
      stopGroup('SIGTERM');
      // Finished here in any case: a process that left the group can hold the output open for good.
      grace = setTimeout(() => {
        stopGroup('SIGKILL');
        finish();
      }, KILL_GRACE_MS);
    }, options.timeoutMs);

    child.stdout.setEncoding('utf8').on('data', (text: string) => { end.stdout = (end.stdout + text).slice(-OUTPUT_KEPT); });
    child.stderr.setEncoding('utf8').on('data', (text: string) => { end.stderr = (end.stderr + text).slice(-OUTPUT_KEPT); });
    child.on('error', (error) => { end.stderr += error.message; });
    child.on('exit', (status) => {
      end.status = status;
      // What an install left running in the background could still change the clone.
      stopGroup('SIGKILL');
      // The number of a group that is gone can belong to another program later.
      hasEnded = true;
    });
    child.on('close', finish);
  });
}

/** The last words of a program that failed. */
function lastWords(end: ProgramEnd): string {
  if (end.isTimeout) return 'did not end in time';
  const text = (end.stderr.trim() || end.stdout.trim()).replace(/\s+/g, ' ');
  return text.slice(-DETAIL_MAX) || `ended with ${String(end.status)}`;
}

function git(place: WorkPlace, args: readonly string[], allowFileTransport = false): Promise<ProgramEnd> {
  return runProgram('git', [...gitPins(allowFileTransport), ...args], { cwd: place.workFolder, env: gitEnv(place), timeoutMs: GIT_TIMEOUT_MS });
}

/** What a short git query printed, or null when it failed. */
function askGit(place: WorkPlace, args: readonly string[]): string | null {
  const run = spawnSync('git', ['-C', place.workFolder, ...gitPins(), ...args], {
    env: gitEnv(place), encoding: 'utf8', timeout: QUERY_TIMEOUT_MS, maxBuffer: QUERY_OUTPUT_MAX,
  });
  return run.status === 0 ? run.stdout : null;
}

// ───────────────────────────────────────────────────────────────────
// 3. KEPT WORK
// ───────────────────────────────────────────────────────────────────

function readOldJob(place: WorkPlace): BotJob | null {
  const read = readFactoryJson(place.loaded.paths.currentJob);
  const job = read.ok ? parseBotJob(read.value) : read;
  return job.ok ? job.value : null;
}

/**
 * The commit the clone was last set to, which the work found is read against.
 * HEAD comes last, because a bot can move it by a commit of its own.
 */
function workParent(place: WorkPlace, job: BotJob | null): string | null {
  const read = readFactoryJson(place.loaded.paths.gitBaseline);
  const cleanHead = read.ok ? (read.value as { head?: unknown } | null)?.head : null;
  for (const name of [cleanHead, job?.baseCommit, 'HEAD']) {
    const commit = typeof name === 'string' ? readCommit(place, name) : null;
    if (commit !== null) return commit;
  }
  return null;
}

/** Say in the history of the item that its work is lost. An item file that does not read is the feeder's to report. */
function noteNotKept(place: WorkPlace, itemId: string, reason: string): void {
  const file = itemFile(place.loaded.paths, itemId);
  const read = readFactoryJson(file);
  const item = read.ok ? parseWorkItem(read.value) : read;
  if (!item.ok) return;
  const { state, history } = item.value;
  const entry = { time: new Date().toISOString(), from: state, to: state, reason: `work-not-kept: ${reason}` };
  writeStateFile(file, { ...item.value, history: [...history, entry] });
}

/** Hold the work in the clone by a private ref, unless it has none or a ref already holds the same files. */
function keepWork(place: WorkPlace, skilledLink: string | null): Pick<PreparedClone, 'kept' | 'notKept'> {
  const job = readOldJob(place);
  const [itemId, attempt] = job === null ? ['unknown', 0] : [job.itemId, job.attempt];
  // The word alone, because the detail can hold a path that the bot chose.
  const lost = (reason: string): Pick<PreparedClone, 'kept' | 'notKept'> => {
    if (job !== null) noteNotKept(place, job.itemId, reason);
    return { kept: null, notKept: reason };
  };

  const parent = workParent(place, job);
  if (parent === null) return lost('tree-build-failed');
  const built = buildTree(place, parent, { links: skilledLink === null ? [] : [skilledLink], createdDirs: [] });
  if (!built.ok) return lost(built.reason);
  const { tree, isEmpty } = built.value;
  if (isEmpty) return { kept: null, notKept: null };

  const name = `refs/factory/kept/${itemId}-${attempt}`;
  const listed = askGit(place, ['for-each-ref', '--format=%(refname) %(tree)', 'refs/factory/jobs/', name, `${name}-*`]) ?? '';
  const refs = new Map(listed.split('\n').filter((line) => line !== '').map((line) => line.split(' ') as [string, string]));
  const same = [...refs].find(([, held]) => held === tree);
  if (same !== undefined) return { kept: same[0], notKept: null };

  let ref = name;
  for (let next = 2; refs.has(ref); next += 1) ref = `${name}-${next}`;
  const commit = commitTree(place, { tree, parent, ref, message: `Kept work of ${itemId}, attempt ${attempt}\n` });
  return commit.ok ? { kept: ref, notKept: null } : lost(commit.reason);
}

// ───────────────────────────────────────────────────────────────────
// 4. PREPARATION
// ───────────────────────────────────────────────────────────────────

function refuse(reason: string, detail?: string): CloneFailure {
  return { ok: false, reason, detail };
}

/** Refuse a clone whose git folder or config a bot may have changed, else name its git folder. */
function checkClone(place: WorkPlace): Result<string> {
  if (existsSync(place.loaded.paths.gitBaseline)) {
    const state = checkCloneState(place, readCommit(place, 'HEAD') ?? '');
    // A HEAD without a commit is what the reset repairs.
    if (!state.ok && state.reason !== 'git-head') return state;
  }
  // With a damaged git folder, git goes up to the next repository, and the reset would hit that one.
  const [top = '', gitFolder = ''] = (askGit(place, ['rev-parse', '--show-toplevel', '--absolute-git-dir']) ?? '').split('\n');
  if (top === '' || realpathSync(top) !== realpathSync(place.workFolder)) {
    return refuse('git-pointer', `${place.workFolder} is not the top of a repository that git can read`);
  }
  return { ok: true, value: gitFolder };
}

async function fetchBase(place: WorkPlace, input: PrepareInput): Promise<Result<string>> {
  const { profile, paths, identity } = input.loaded;
  const { fetchUrl } = input;
  const url = fetchUrl ?? `https://github.com/${identity}.git`;
  const ref = `refs/remotes/origin/${profile.base}`;
  const args = [
    ...transportArgs(FETCH_RUN_ID),
    // Git would otherwise tidy up in the background, beside the reset and the run.
    '-c', 'gc.autoDetach=false', '-c', 'maintenance.autoDetach=false',
    'fetch', '--quiet', '--no-tags', '--no-recurse-submodules', url, `+refs/heads/${profile.base}:${ref}`,
  ];
  const fetched = await input.github.withReadToken({ stateRoot: paths.botsState, runId: FETCH_RUN_ID }, () => git(place, args, fetchUrl !== undefined));
  if (!fetched.ok) return refuse('fetch-failed', `${fetched.reason}: ${fetched.detail ?? ''}`);
  if (fetched.value.status !== 0) return refuse('fetch-failed', lastWords(fetched.value));
  const wanted = input.commit ?? ref;
  const commit = readCommit(place, wanted);
  return commit === null ? refuse('fetch-failed', `the clone does not hold ${wanted}`) : { ok: true, value: commit };
}

/**
 * The link to the runtime tree that a person made in the clone, or null when
 * there is none or the commit has a `.skilled` of its own.
 */
function findSkilledLink(place: WorkPlace, commit: string, skilledTree: string): Result<string | null> {
  const link = join(place.workFolder, SKILLED_LINK);
  if (lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink() !== true) return { ok: true, value: null };
  if (askGit(place, ['ls-tree', '--name-only', commit, '--', SKILLED_LINK]) !== '') return { ok: true, value: null };
  const target = existsSync(link) ? realpathSync(link) : null;
  if (target !== realpathSync(join(skilledTree, SKILLED_LINK))) return refuse('skilled-link-changed', `${link} leads to ${readlinkSync(link)}`);
  return { ok: true, value: link };
}

/**
 * Give the owner every right on the folders of the clone, because neither git nor Node removes a file from a
 * read-only one. It follows no link. Where it fails, the reset says why.
 */
async function unlockFolders(place: WorkPlace): Promise<void> {
  const args = ['-P', place.workFolder, '-type', 'd', '!', '-perm', '-700', '-exec', 'chmod', 'u+rwx', '{}', ';'];
  await runProgram('/usr/bin/find', args, { cwd: place.workFolder, env: gitEnv(place), timeoutMs: GIT_TIMEOUT_MS });
}

/**
 * Remove what `git clean` passes over without a word: a `.git` inside a folder with tracked files, and all
 * that lies in the folder of a submodule. The setup could run git in there, with the config of a bot.
 */
function removeInnerRepositories(clone: string, staged: string): void {
  const folders = new Set<string>();
  for (const entry of staged.split('\0').filter((line) => line !== '')) {
    const path = entry.slice(entry.indexOf('\t') + 1);
    if (entry.startsWith(SUBMODULE_MODE)) {
      rmSync(join(clone, path), { recursive: true, force: true });
      mkdirSync(join(clone, path), { recursive: true });
    }
    for (let folder = dirname(path); folder !== '.'; folder = dirname(folder)) folders.add(folder);
  }
  for (const folder of folders) rmSync(join(clone, folder, '.git'), { recursive: true, force: true });
}

async function resetTo(place: WorkPlace, gitFolder: string, commit: string, skilledLink: string | null): Promise<Result<null>> {
  try {
    // Without its index git writes every file anew. A flag in the old one can hide a changed file from the
    // reset, and the setup would then run it on the host. A bot can have made a folder of any of these.
    for (const name of GIT_FOLDER_LEFTOVERS) rmSync(join(gitFolder, name), { recursive: true, force: true });
    const reset = await git(place, ['reset', '--hard', '--quiet', commit]);
    if (reset.status !== 0) return refuse('reset-failed', lastWords(reset));
    // After the reset, so every folder with a tracked file is a real one and no link out of the clone.
    const staged = askGit(place, ['ls-files', '--stage', '-z']);
    if (staged === null) return refuse('reset-failed', 'the index cannot be read');
    removeInnerRepositories(place.workFolder, staged);
  } catch (error: unknown) {
    return refuse('reset-failed', error instanceof Error ? error.message : String(error));
  }
  // Only for a link. For a folder git would keep the ignored files inside of it.
  const exclude = skilledLink === null ? [] : ['-e', `/${SKILLED_LINK}`];
  // The second `f` also removes a repository inside the clone.
  const clean = await git(place, ['clean', '-ffdx', '--quiet', ...exclude]);
  return clean.status === 0 ? { ok: true, value: null } : refuse('reset-failed', lastWords(clean));
}

async function runSetup(place: WorkPlace, command: string, timeoutMs: number): Promise<Result<null>> {
  const env = Object.fromEntries(SETUP_VARIABLES.flatMap((name) => (place.env[name] === undefined ? [] : [[name, place.env[name]]])));
  const end = await runProgram('/bin/sh', ['-c', command], { cwd: place.workFolder, env, timeoutMs });
  if (end.isTimeout) return refuse('setup-timeout', `no end after ${Math.round(timeoutMs / 1000)} seconds`);
  return end.status === 0 ? { ok: true, value: null } : refuse('setup-failed', lastWords(end));
}

/** Refuse when the setup changed a tracked file, left one that git does not ignore or moved HEAD. */
async function checkClean(place: WorkPlace, commit: string, skilledLink: string | null): Promise<Result<null>> {
  const exclude = skilledLink === null ? [] : ['--', '.', `:(exclude,top)${SKILLED_LINK}`];
  const status = await git(place, ['status', '--porcelain', '--untracked-files=all', ...exclude]);
  if (status.status !== 0) return refuse('setup-dirty', lastWords(status));
  if (status.stdout !== '') return refuse('setup-dirty', status.stdout.trimEnd().split('\n').at(-1));
  return readCommit(place, 'HEAD') === commit ? { ok: true, value: null } : refuse('setup-dirty', 'HEAD moved');
}

/**
 * Bring the clone to a commit, with nothing in it that a bot wrote, and take
 * the baseline. Unpublished work is kept under `refs/factory/kept/` first. The
 * item of that work can get a history entry, so a caller that holds an item
 * reads its file again afterwards.
 *
 * @returns The clean clone. Refusals that leave its files as they were:
 *   `clone-missing`, `clone-held`, `run-outside-feeder`, `git-pointer`, `git-config`,
 *   `baseline-missing` for a damaged baseline file, `fetch-failed` and `skilled-link-changed`.
 *   After the reset began: `reset-failed`, `setup-failed`, `setup-timeout`, `setup-dirty`,
 *   `baseline-failed` and `config-unreadable`.
 */
export async function prepareClone(input: PrepareInput): Promise<Result<PreparedClone>> {
  const { loaded, env } = input;
  const { profile, paths, identity } = loaded;
  const place: WorkPlace = { loaded, env, workFolder: profile.clone };
  if (!existsSync(join(profile.clone, '.git'))) return refuse('clone-missing', profile.clone);
  if (input.hold !== null) return refuse('clone-held', input.hold);
  const live = liveRunFiles(paths.botsState, identity);
  if (live.length > 0) return refuse('run-outside-feeder', live.map(({ botId, runId }) => `${botId} ${runId}`).join(', '));

  const checked = checkClone(place);
  if (!checked.ok) return checked;
  // Before the work is kept, so a remote that stays away leaves the clone alone in every cycle.
  const target = await fetchBase(place, input);
  if (!target.ok) return target;
  const link = findSkilledLink(place, target.value, input.skilledTree);
  if (!link.ok) return link;

  // Before the work is kept, because git also skips a folder it cannot read.
  await unlockFolders(place);
  const work = keepWork(place, link.value);
  const reset = await resetTo(place, checked.value, target.value, link.value);
  if (!reset.ok) return reset;
  const { setup } = profile.commands;
  const built = setup === null ? reset : await runSetup(place, setup, input.setupTimeoutMs ?? SETUP_TIMEOUT_MS);
  // Also after a failed setup. An install may add a git config key before it fails, and against an
  // older baseline that key would stop every later cycle as if a bot had added it.
  const baseline = takeGitBaseline({ loaded, env });
  if (!built.ok) return built;
  if (!baseline.ok) return baseline;
  const clean = await checkClean(place, target.value, link.value);
  return clean.ok ? { ok: true, value: { commit: target.value, ...work } } : clean;
}

// ───────────────────────────────────────────────────────────────────
// 5. PARKED DIGEST
// ───────────────────────────────────────────────────────────────────

/**
 * One digest over HEAD and every changed, added or deleted file of the clone:
 * path, kind of change, mode and bytes. A link counts by its target and is
 * never followed. Ignored files are left out, because test runs change them.
 *
 * @returns The digest, or a refusal of `checkCloneState` or `buildTree`. A
 *   clone that gives none cannot be told from a changed one.
 */
export function parkedDigest(input: Omit<WorkPlace, 'workFolder'>): Result<string> {
  const place: WorkPlace = { ...input, workFolder: input.loaded.profile.clone };
  const head = readCommit(place, 'HEAD') ?? '';
  // First, because building the tree makes git run a filter that a changed config names.
  const state = checkCloneState(place, head);
  if (!state.ok) return state;
  const built = buildTree(place, head);
  if (!built.ok) return built;
  const { tree, changes } = built.value;
  const removed = askGit(place, ['diff-tree', '-r', '-z', '--name-only', '--no-renames', '--diff-filter=D', head, tree]);
  if (removed === null) return refuse('tree-build-failed', 'the tree of the parked files cannot be read');

  // The tree holds the deletions. The bytes are read as well, because git can store a file with other line ends.
  // A deleted path is not looked at: a link in the place of its folder would lead out of the clone.
  const deleted = new Set(removed.split('\0'));
  const files = changes.filter((path) => !deleted.has(path)).sort().map((path) => {
    const file = join(place.workFolder, path);
    const stat = lstatSync(file);
    const bytes = stat.isSymbolicLink() ? readlinkSync(file) : readFileSync(file);
    return [path, stat.mode, createHash('sha256').update(bytes).digest('hex')];
  });
  return { ok: true, value: createHash('sha256').update(JSON.stringify([head, tree, files])).digest('hex') };
}
