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
//
// It also brings in the head of a pull request or a named branch, installs the
// packages a check of it runs with and removes the trees that no run needs any more.

import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, realpathSync, renameSync, rmSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

import { isInBotsFolder } from '../lib/bots-folder.cjs';
import { INSTRUCTION_FILES, releaseBotWorktree } from '../lib/isolation.js';
import { gitPins, transportArgs } from '../lib/pull-request.js';
import { liveRunFiles } from '../lib/run-control.js';
import { listRunHistory } from '../lib/run-history.js';
import { AWAITING_DECISION, readRunRecord, writeRunRecord } from '../lib/run-record.js';
import { STATE_DIR_MODE, writeGenerationStamp, writeStateFile } from '../lib/state-root.js';
import { buildTree, checkCloneState, commitTree, gitEnv, readCommit, takeGitBaseline } from './commit-build.js';
import { itemFile, readFactoryJson } from './factory-state.js';
import { profileApproved } from './profile.js';
import { parseBotJob, parseWorkItem } from './records.js';

import type { Result } from '../lib/repo-config.js';
import type { RunRecord, WorktreeEvidence } from '../lib/run-record.js';
import type { WorkPlace } from './commit-build.js';
import type { BranchFile } from './design-map.js';
import type { GithubClient } from './github-client.js';
import type { LoadedProfile } from './profile.js';
import type { BotJob, PublishJob, WorkItem } from './records.js';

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

type FetchInput = Pick<PrepareInput, 'loaded' | 'env' | 'github' | 'fetchUrl'>;

/** Which pull request to fetch. */
export interface PullRequestHeadInput extends FetchInput {
  number: number;
  /** The head the factory knows. Left out where any head will do. */
  headCommit?: string;
}

/** The pull request whose branch a design check looks at. */
export interface BranchInput extends FetchInput, Pick<PrepareInput, 'setupTimeoutMs'> {
  number: number;
}

/** A branch that a person looks at, which may have no pull request. */
export interface NamedBranchInput extends FetchInput {
  branch: string;
}

/** What a fetched branch changed since it left the base branch. */
export interface BranchState {
  commit: string;
  /** Where the branch left the base branch. */
  mergeBase: string;
  changes: BranchFile[];
}

/** A branch that may be built and pictured. */
export interface PreparedBranch {
  /** The head of the pull request, where the check starts. */
  commit: string;
  /** Where the branch left the base branch. */
  mergeBase: string;
  /** The folder whose `node_modules` the commit runs with, or null when it needs none. */
  packages: string | null;
}

/** What decides whether a kept tree can go. */
export interface ReleaseInput extends Omit<WorkPlace, 'workFolder'> {
  items: readonly WorkItem[];
  jobs: readonly PublishJob[];
  /** The numbers of the open pull requests, or null when they could not be read. */
  openPullRequests: readonly number[] | null;
}

type TreeRecord = RunRecord & { evidence: { worktreePath: string; branch: string; worktree: WorktreeEvidence & { baseCommit: string } } };

interface ProgramEnd {
  /** Null when a signal ended the program or it did not start. */
  status: number | null;
  isTimeout: boolean;
  stdout: string;
  stderr: string;
}

type CloneFailure = Extract<Result<never>, { ok: false }>;

const FETCH_RUN_ID = 'clone-fetch';
/** Keeps the commit of a named branch from being collected while it is pictured. */
const LOOK_REF = 'refs/factory/look';
const SKILLED_LINK = '.skilled';
/** What a reset takes out of the git folder: a killed git's lock, and what could steer the git commands of the setup. */
const GIT_FOLDER_LEFTOVERS = ['index', 'index.lock', 'hooks', 'modules'];
const SUBMODULE_MODE = '160000 ';
/** The files that fix which packages an install brings, by their name in any folder. */
const LOCKFILES = [
  'package-lock.json', 'npm-shrinkwrap.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock', 'bun.lockb',
  'poetry.lock', 'uv.lock', 'pipfile.lock', 'cargo.lock', 'go.sum', 'gemfile.lock', 'composer.lock',
];
/** The rules whose bots work in a tree at a pull request. The trees of a design check belong to its own rule. */
const TREE_RULES: readonly string[] = ['fix', 'review'];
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

function git(place: WorkPlace, args: readonly string[]): Promise<ProgramEnd> {
  return runProgram('git', [...gitPins(), ...args], { cwd: place.workFolder, env: gitEnv(place), timeoutMs: GIT_TIMEOUT_MS });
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

/** Refuse a clone that is missing or whose git folder or config a bot may have changed, else name its git folder. */
function checkClone(place: WorkPlace): Result<string> {
  if (!existsSync(join(place.workFolder, '.git'))) return refuse('clone-missing', place.workFolder);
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

const baseRef = (place: WorkPlace): string => `refs/remotes/origin/${place.loaded.profile.base}`;
const baseSpec = (place: WorkPlace): string => `+refs/heads/${place.loaded.profile.base}:${baseRef(place)}`;

/** Fetch from GitHub into refs of the clone, with the read token. */
async function fetchRefs(place: WorkPlace, input: FetchInput, refspecs: readonly string[]): Promise<Result<null>> {
  const { paths, identity } = input.loaded;
  const { fetchUrl } = input;
  const url = fetchUrl ?? `https://github.com/${identity}.git`;
  const args = [
    ...gitPins(fetchUrl !== undefined), ...transportArgs(FETCH_RUN_ID),
    // Git would otherwise tidy up in the background, beside the reset and the run.
    '-c', 'gc.autoDetach=false', '-c', 'maintenance.autoDetach=false',
    'fetch', '--quiet', '--no-tags', '--no-write-fetch-head', '--no-recurse-submodules', url, ...refspecs,
  ];
  // In English, because the message is what tells a missing branch from a failed fetch.
  const env = { ...gitEnv(place), LC_ALL: 'C' };
  const fetched = await input.github.withReadToken({ stateRoot: paths.botsState, runId: FETCH_RUN_ID }, () =>
    runProgram('git', args, { cwd: place.workFolder, env, timeoutMs: GIT_TIMEOUT_MS }));
  if (!fetched.ok) return refuse('fetch-failed', `${fetched.reason}: ${fetched.detail ?? ''}`);
  return fetched.value.status === 0 ? { ok: true, value: null } : refuse('fetch-failed', lastWords(fetched.value));
}

function fetchedCommit(place: WorkPlace, wanted: string): Result<string> {
  const commit = readCommit(place, wanted);
  return commit === null ? refuse('fetch-failed', `the clone does not hold ${wanted}`) : { ok: true, value: commit };
}

async function fetchBase(place: WorkPlace, input: PrepareInput): Promise<Result<string>> {
  const fetched = await fetchRefs(place, input, [baseSpec(place)]);
  return fetched.ok ? fetchedCommit(place, input.commit ?? baseRef(place)) : fetched;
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
 * Give the owner every right on the folders below one, because neither git nor Node removes a file from a
 * read-only one. It follows no link. Where it fails, the removal after it says why.
 */
async function unlockFolders(place: WorkPlace, top: string): Promise<void> {
  const args = ['-P', top, '-type', 'd', '!', '-perm', '-700', '-exec', 'chmod', 'u+rwx', '{}', ';'];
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

/** Run the setup command in a folder that holds a merged commit. It runs on the host, so a person has to have approved it. */
async function runSetup(input: Pick<PrepareInput, 'loaded' | 'env' | 'setupTimeoutMs'>, folder: string): Promise<Result<null>> {
  const { loaded, env: hostEnv, setupTimeoutMs: timeoutMs = SETUP_TIMEOUT_MS } = input;
  const { setup } = loaded.profile.commands;
  if (setup === null) return { ok: true, value: null };
  const approved = profileApproved(loaded, hostEnv);
  if (!approved.ok) return approved;
  const env = Object.fromEntries(SETUP_VARIABLES.flatMap((name) => (hostEnv[name] === undefined ? [] : [[name, hostEnv[name]]])));
  const end = await runProgram('/bin/sh', ['-c', setup], { cwd: folder, env, timeoutMs });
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
 *   `baseline-failed` and `config-unreadable`. Also `profile-unapproved`, or why the approval
 *   cannot be judged, when the profile has a setup command, which then did not run.
 */
export async function prepareClone(input: PrepareInput): Promise<Result<PreparedClone>> {
  const { loaded, env } = input;
  const { profile, paths, identity } = loaded;
  const place: WorkPlace = { loaded, env, workFolder: profile.clone };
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
  await unlockFolders(place, profile.clone);
  const work = keepWork(place, link.value);
  const reset = await resetTo(place, checked.value, target.value, link.value);
  if (!reset.ok) return reset;
  const built = await runSetup(input, profile.clone);
  // Also after a failed setup. An install may add a git config key before it fails, and against an
  // older baseline that key would stop every later cycle as if a bot had added it.
  const baseline = takeGitBaseline({ loaded, env });
  if (!built.ok) return built;
  if (!baseline.ok) return baseline;
  const clean = await checkClean(place, target.value, link.value);
  return clean.ok ? { ok: true, value: { commit: target.value, ...work } } : clean;
}

// ───────────────────────────────────────────────────────────────────
// 5. PULL REQUEST HEAD
// ───────────────────────────────────────────────────────────────────

const cloneOf = ({ loaded, env }: Omit<WorkPlace, 'workFolder'>): WorkPlace => ({ loaded, env, workFolder: loaded.profile.clone });
// A ref keeps the commit from being collected while a tree or a question needs it.
const pullRef = (number: number): string => `refs/factory/pull/${number}`;

/**
 * Fetch the head of a pull request to a private ref of the clone. The files of
 * the clone stay as they are.
 *
 * @returns The head, or `person-pushed` when it is not `headCommit`. Otherwise
 *   `clone-missing`, `git-pointer`, `git-config`, `baseline-missing` or `fetch-failed`.
 */
export async function fetchPullRequestHead(input: PullRequestHeadInput): Promise<Result<string>> {
  const { number, headCommit } = input;
  const place = cloneOf(input);
  const checked = checkClone(place);
  if (!checked.ok) return checked;
  const fetched = await fetchRefs(place, input, [`+refs/pull/${number}/head:${pullRef(number)}`]);
  if (!fetched.ok) return fetched;
  const head = fetchedCommit(place, pullRef(number));
  if (!head.ok || headCommit === undefined || head.value === headCommit) return head;
  return refuse('person-pushed', `the head is ${head.value} and not ${headCommit}`);
}

/** Delete the private ref of a pull request that closed. A ref that is gone already is no fault. */
export function dropPullRequestHead(input: Omit<WorkPlace, 'workFolder'>, number: number): Result<null> {
  const place = cloneOf(input);
  const checked = checkClone(place);
  if (!checked.ok) return checked;
  return askGit(place, ['update-ref', '-d', pullRef(number)]) === null ? refuse('ref-delete-failed', pullRef(number)) : { ok: true, value: null };
}

// ───────────────────────────────────────────────────────────────────
// 6. TREES
// ───────────────────────────────────────────────────────────────────

function hasTree(record: RunRecord): record is TreeRecord {
  const { worktree, worktreePath, branch } = record.evidence;
  // A tree with another disposition is gone, or a run still works in it.
  return worktree?.disposition === 'kept' && worktree.baseCommit !== null && worktreePath !== null && branch !== null;
}

/** The kept trees of the bots on pull requests, by path. A parked run and its resume name the same one. */
function keptTrees({ loaded }: ReleaseInput): Map<string, TreeRecord[]> {
  const { paths, profile, identity } = loaded;
  const bots = new Set(Object.entries(profile.bots).filter(([, { rule }]) => TREE_RULES.includes(rule)).map(([botId]) => botId));
  const trees = new Map<string, TreeRecord[]>();
  for (const entry of listRunHistory(paths.botsState).entries) {
    if (entry.identity !== identity || !bots.has(entry.botId)) continue;
    const read = readRunRecord(paths.botsState, identity, entry.runId);
    if (!read.ok || !hasTree(read.value.record)) continue;
    const { worktreePath } = read.value.record.evidence;
    trees.set(worktreePath, [...(trees.get(worktreePath) ?? []), read.value.record]);
  }
  return trees;
}

/** Whether nobody needs a tree any more. One whose item is unknown stays, because a person may still want to look at it. */
function isDone({ items, jobs, openPullRequests }: ReleaseInput, path: string, records: readonly TreeRecord[]): boolean {
  const runs = new Set(records.map(({ identity }) => identity.runId));
  // By the run too: a clone that was made anew counts its trees from one again, so an old job can name this folder.
  const own = jobs.filter(({ workFolder, runId }) => workFolder === path && runId !== null && runs.has(runId));
  if (own.some(({ result }) => result === 'published' || result === 'nothing-to-publish')) return true;
  const item = items.find(({ id, runId }) => (runId !== null && runs.has(runId))
    || own.some(({ itemId }) => itemId === id)
    // The key of the request starts with the item, also when a later attempt took the place of this run.
    || records.some(({ request }) => request.eventKey?.startsWith(`${id}:`)));
  if (item?.state === 'done') return true;
  if (item?.state !== 'failed') return false;
  // The question ended and no run went on in the tree, so it holds no result to look at.
  if (records.every(({ evidence }) => evidence.worktree.keptReason === AWAITING_DECISION)) return true;
  return openPullRequests !== null && item.pullRequest !== null && !openPullRequests.includes(item.pullRequest);
}

/**
 * Remove the trees of the fix and review bots that are done with: published or
 * empty, parked for a question that ended without a resume, or of a pull
 * request that is closed. The caller holds the lock and has stored the results
 * of the jobs. The run record is marked last, so a release that was killed is
 * finished by the next call.
 *
 * @returns One line for each tree that should be gone and is still there, or
 *   `run-outside-feeder` or a refusal of the clone, after which nothing was removed.
 */
export function releaseTrees(input: ReleaseInput): Result<string[]> {
  const { loaded: { paths, profile, identity } } = input;
  const place = cloneOf(input);
  // A run started by hand can work in a tree that looks finished.
  const live = liveRunFiles(paths.botsState, identity);
  if (live.length > 0) return refuse('run-outside-feeder', live.map(({ botId, runId }) => `${botId} ${runId}`).join(', '));
  const due = [...keptTrees(input)].filter(([path, records]) => isDone(input, path, records));
  if (due.length === 0) return { ok: true, value: [] };
  const checked = checkClone(place);
  if (!checked.ok) return checked;

  const problems: string[] = [];
  for (const [path, records] of due) {
    const { branch, worktree: { baseCommit, workCommit } } = records[0].evidence;
    const links = [...new Set(records.flatMap(({ evidence }) => evidence.worktree.links))];
    const freed = releaseBotWorktree(profile.clone, {
      path, branch, baseCommit, links, createdDirs: [], ...(workCommit === undefined ? {} : { workCommit }),
    }, gitEnv(place));
    if (freed.disposition !== 'removed') {
      problems.push(`${path}: ${freed.keptReason ?? 'kept'}: ${freed.detail ?? ''}`);
      continue;
    }
    for (const record of records) {
      const worktree: WorktreeEvidence = { ...record.evidence.worktree, disposition: 'removed', keptReason: null, detail: freed.detail };
      const written = writeRunRecord(paths.botsState, { ...record, evidence: { ...record.evidence, worktree } });
      if (!written.ok) problems.push(`${path}: ${written.reason}: ${written.detail ?? ''}`);
    }
    writeGenerationStamp(paths.botsState, identity);
  }
  return { ok: true, value: problems };
}

// ───────────────────────────────────────────────────────────────────
// 7. BRANCH OF A DESIGN CHECK
// ───────────────────────────────────────────────────────────────────

const isLockfile = (path: string): boolean => LOCKFILES.includes(basename(path).toLowerCase());

/** Whether a coding CLI would load the path by itself. The run would be refused later, after all the pictures. */
function isInstructionFile(path: string): boolean {
  // Upper case first, because some letters meet only there on a disk that ignores case.
  const folded = path.normalize('NFC').toUpperCase().toLowerCase();
  if (!isInBotsFolder(path) && INSTRUCTION_FILES.anyFolder.some((name) => basename(folded) === name.toLowerCase())) return true;
  return INSTRUCTION_FILES.fromRoot.some((entry) => folded === entry || (entry.endsWith('/') && folded.startsWith(entry))
    // A link in the place of a parent folder replaces all that lies under it.
    || entry.startsWith(`${folded}/`));
}

/** Write the files of a commit into a folder, through an index of its own. The clone keeps its files. */
async function exportCommit(place: WorkPlace, commit: string, folder: string): Promise<Result<null>> {
  const index = `${folder}.index`;
  const env = { ...gitEnv(place), GIT_INDEX_FILE: index };
  rmSync(index, { force: true });
  try {
    for (const args of [['read-tree', `${commit}^{tree}`], ['checkout-index', '--all', '--quiet', `--prefix=${folder}/`]]) {
      const run = await runProgram('git', [...gitPins(), ...args], { cwd: place.workFolder, env, timeoutMs: GIT_TIMEOUT_MS });
      if (run.status !== 0) return refuse('export-failed', lastWords(run));
    }
    return { ok: true, value: null };
  } finally {
    rmSync(index, { force: true });
  }
}

/**
 * Install the packages of a merged commit once, apart from the clone, whose own
 * packages belong to a newer base and can be written by a bot.
 *
 * @returns The folder that holds `node_modules`, or null when the commit needs none.
 *   Otherwise `diff-read-failed`, `export-failed`, `setup-failed`, `setup-timeout`,
 *   `profile-unapproved` or why the approval cannot be judged.
 */
export async function installPackages(input: Pick<BranchInput, 'loaded' | 'env' | 'setupTimeoutMs'>, commit: string): Promise<Result<string | null>> {
  const { loaded, env } = input;
  const { paths, profile: { commands: { setup } } } = loaded;
  if (setup === null) return { ok: true, value: null };
  const place = cloneOf(input);
  const listed = askGit(place, ['ls-tree', '-r', '-z', '--full-tree', commit]);
  if (listed === null) return refuse('diff-read-failed', commit);
  const locks = listed.split('\0').filter((line) => isLockfile(line.slice(line.indexOf('\t') + 1)));
  // Without a lockfile nothing says that two commits need the same packages. Another setup command can install others.
  const key = createHash('sha256').update(JSON.stringify([setup, locks.length === 0 ? commit : locks])).digest('hex');
  const folder = join(paths.packages, key);
  if (!existsSync(folder)) {
    // Asked before the export too, so a refusal leaves no files behind.
    const approved = profileApproved(loaded, env);
    if (!approved.ok) return approved;
    const partial = `${folder}.partial`;
    if (existsSync(partial)) await unlockFolders(place, partial);
    rmSync(partial, { recursive: true, force: true });
    mkdirSync(partial, { recursive: true, mode: STATE_DIR_MODE });
    const exported = await exportCommit(place, commit, partial);
    if (!exported.ok) return exported;
    const built = await runSetup(input, partial);
    if (!built.ok) return built;
    // The full name appears only after a whole install, so a killed one is never used.
    renameSync(partial, folder);
  }
  return { ok: true, value: existsSync(join(folder, 'node_modules')) ? folder : null };
}

/**
 * Fetch a branch beside its base and list what it changed, before anything of
 * it runs. Only what the branch itself changed since it left the base branch
 * counts. The files of the clone stay as they are.
 *
 * @returns The commit and its changes. Endings, with the path: `dependencies-changed`, and
 *   for a pull request `branch-instructions`, because a bot starts on that one. A branch that
 *   is not there is `branch-missing` by its name and `fetch-failed` by its number. Host failures:
 *   `clone-missing`, `git-pointer`, `git-config`, `baseline-missing`, `fetch-failed`,
 *   `merge-base-missing` and `diff-read-failed`.
 */
export async function readBranch(input: BranchInput | NamedBranchInput): Promise<Result<BranchState>> {
  const place = cloneOf(input);
  const checked = checkClone(place);
  if (!checked.ok) return checked;
  const { identity, profile: { base } } = input.loaded;
  const named = 'branch' in input ? input.branch : null;
  const [source, ref] = 'branch' in input ? [`refs/heads/${input.branch}`, LOOK_REF] : [`refs/pull/${input.number}/head`, pullRef(input.number)];
  // The base too, or a change that the branch took over from a newer base would count as its own.
  const fetched = await fetchRefs(place, input, [baseSpec(place), `+${source}:${ref}`]);
  if (!fetched.ok) {
    const isMissing = named !== null && fetched.detail?.includes(`couldn't find remote ref ${source}`);
    return isMissing ? refuse('branch-missing', `${identity} has no branch ${named}`) : fetched;
  }
  const head = fetchedCommit(place, ref);
  if (!head.ok) return head;
  const commit = head.value;
  const mergeBase = askGit(place, ['merge-base', baseRef(place), commit])?.trim();
  if (mergeBase === undefined) return refuse('merge-base-missing', `${commit} shares no commit with ${base}`);
  const diff = askGit(place, ['diff', '--name-status', '-z', '--no-renames', mergeBase, commit]);
  if (diff === null) return refuse('diff-read-failed', commit);

  const fields = diff.split('\0');
  const changes: BranchFile[] = [];
  for (let at = 0; at + 1 < fields.length; at += 2) changes.push({ status: fields[at], path: fields[at + 1] });
  const instruction = named === null ? changes.find(({ path }) => isInstructionFile(path)) : undefined;
  if (instruction !== undefined) return refuse('branch-instructions', instruction.path);
  const lockfile = changes.find(({ path }) => isLockfile(path));
  if (lockfile !== undefined) return refuse('dependencies-changed', lockfile.path);
  return { ok: true, value: { commit, mergeBase, changes } };
}

/**
 * Fetch the branch of a design check and settle whether its code can be
 * pictured. The clone stands on the base branch.
 *
 * @returns The commit and its packages, or a refusal of `readBranch` or `installPackages`.
 */
export async function prepareBranch(input: BranchInput): Promise<Result<PreparedBranch>> {
  const read = await readBranch(input);
  if (!read.ok) return read;
  const { commit, mergeBase } = read.value;
  const packages = await installPackages(input, mergeBase);
  return packages.ok ? { ok: true, value: { commit, mergeBase, packages: packages.value } } : packages;
}

// ───────────────────────────────────────────────────────────────────
// 8. PARKED DIGEST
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
