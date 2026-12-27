// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Publisher
// ───────────────────────────────────────────────────────────────────
//
// Runs one publish job to its end: the checks, the commit, the push, the pull
// request or the comment, and the result. A process can die between any two
// of these, so the name of a step is written to the job before the step
// begins. The next start repeats the last written step and goes on, and each
// step first looks whether it is already done, so nothing is sent twice.
//
// A decision about the job ends it, because every later start would come to
// the same one and a job without a result holds the whole clone. A failure of
// the host, the network or GitHub leaves the job open for the next start.

import { spawnSync } from 'node:child_process';
import { lstatSync, realpathSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

import { BRANCH_NAME_PATTERN } from '../lib/definition.js';
import { collectAllKnownSecrets, findSecretLiteral } from '../lib/dispatch.js';
import { sweepRunTokens } from '../lib/github-app.js';
import { NAMING_SCRIPT, reopenBotWorktree } from '../lib/isolation.js';
import { asksSeveral, picksOption, readNeedsYouItem } from '../lib/needs-you.js';
import { gitPins, protectedBranches, transportArgs } from '../lib/pull-request.js';
import { readRunRecord } from '../lib/run-record.js';
import { listSecrets, resolveSecret } from '../lib/secrets.js';
import { isSafeSegment, writeStateFile } from '../lib/state-root.js';
import { buildTree, checkCloneState, commitTree, gitEnv, jobRef, PARITY_REFS, pushCommit, readCommit } from './commit-build.js';
import { DESIGN_MAP_FILE, parseDesignMap } from './design-map.js';
import { checkDiff } from './diff-guard.js';
import { acquireFactoryLock, itemFile, jobFile, readFactoryJson } from './factory-state.js';
import { createGithubClient } from './github-client.js';
import { buildComment, buildCommitMessage, buildPullRequestText, commentMarker } from './outgoing-text.js';
import { loadProfile, refuseFileSecrets } from './profile.js';
import { parsePublishJob, parseWorkItem } from './records.js';

import type { SpawnSyncReturns } from 'node:child_process';

import type { KnownSecrets } from '../lib/dispatch.js';
import type { Result } from '../lib/repo-config.js';
import type { RunRecord } from '../lib/run-record.js';
import type { GitBaseline, WorkPlace } from './commit-build.js';
import type { DesignMap } from './design-map.js';
import type { ParityGuard } from './diff-guard.js';
import type { GithubClient, PullRequest } from './github-client.js';
import type { PacketText } from './outgoing-text.js';
import type { BotProfile, LoadedProfile } from './profile.js';
import type { PublishJob, PublishResult, PublishStep, WorkItem } from './records.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** Before a step is after its name was written. After it is before the next name is written. */
export type PublishPoint = `${'before' | 'after'}:${PublishStep}`;

/** Every read of the vault goes through here, because a test may not reach the login keychain. */
export interface PublishVault {
  list: typeof listSecrets;
  read: typeof resolveSecret;
  known: typeof collectAllKnownSecrets;
}

/** One publish. The fields after `env` are for tests, and the factory program sets none of them. */
export interface PublishInput {
  /** Any checkout of the repository. */
  checkout: string;
  jobId: string;
  env: NodeJS.ProcessEnv;
  vault?: PublishVault;
  apiBase?: string;
  pushUrl?: string;
  treeTimeoutMs?: number;
  onPoint?: (point: PublishPoint) => void;
}

/** The results that end a job well. */
export type PublishSuccess = Extract<PublishResult, 'published' | 'commented' | 'nothing-to-publish'>;

/** Another name for `PublishJob`, kept for the callers that still import it. */
export type ParityPublishJob = PublishJob;

/** One job at work, with all that its steps read. */
interface Publish {
  loaded: LoadedProfile;
  place: WorkPlace;
  job: PublishJob;
  item: WorkItem;
  bot: BotProfile;
  /** Null for a job that a person made by hand. */
  record: RunRecord | null;
  known: KnownSecrets;
  github: GithubClient;
  pushUrl: string | undefined;
  onPoint: (point: PublishPoint) => void;
}

/** What the checks on a work folder settled. */
interface CheckedTree {
  tree: string;
  message: string;
}

const HOST_VAULT: PublishVault = { list: listSecrets, read: resolveSecret, known: collectAllKnownSecrets };

/** The reasons that say nothing about the job, so the next start tries again. */
const RETRYABLE = new Set([
  'baseline-missing', 'naming-failed', 'push-failed', 'github-auth', 'github-permission-missing', 'github-unavailable',
  'secret-store-unreadable', 'tree-build-timeout',
]);

/** The results that carry no rule. Every other reason that ends a job is written as `refused:<reason>`. */
const PLAIN_ENDS = new Set(['head-moved', 'not-approved']);

const SUCCESSES: ReadonlySet<string> = new Set<PublishSuccess>(['published', 'commented', 'nothing-to-publish']);

const STEP_ORDER: readonly PublishStep[] = ['checked', 'committed', 'pushed', 'opened', 'linked', 'finished'];

/** The naming script waits up to half a minute for its own lock. */
const NAMING_TIMEOUT_MS = 60_000;
const GIT_TIMEOUT_MS = 30_000;
/** A branch that moved far on takes minutes to fetch. */
const FETCH_TIMEOUT_MS = 300_000;

const SKILLED_FOLDER = '.skilled/';
const SKILLS_FOLDER = `${SKILLED_FOLDER}skills/`;
const RULES_FOLDER = `${SKILLS_FOLDER}sk-code/`;
/** The checklist rows that hold on every surface. Each names its file as `hub:<skill>/<path>`. */
const DEFAULT_ROWS_FILE = `${RULES_FOLDER}sk-code-quality/assets/quality-defaults.json`;
const DEFAULT_ROW_PREFIX = 'hub:';

// Unwinds the steps to `publishJob`, which decides from the reason whether the job ends.
class PublishStop extends Error {
  constructor(readonly reason: string, readonly detail?: string) {
    super(`${reason}: ${detail ?? ''}`);
    this.name = 'PublishStop';
  }
}

// ───────────────────────────────────────────────────────────────────
// 2. RECORDS AND STEPS
// ───────────────────────────────────────────────────────────────────

function take<T>(result: Result<T>): T {
  if (!result.ok) throw new PublishStop(result.reason, result.detail);
  return result.value;
}

function saveJob(run: Publish, fields: Partial<PublishJob>): void {
  Object.assign(run.job, fields);
  writeStateFile(jobFile(run.loaded.paths, run.job.id), run.job);
}

function saveItem(run: Publish, fields: Pick<WorkItem, 'branch' | 'headCommit' | 'pullRequest'>): void {
  Object.assign(run.item, fields);
  writeStateFile(itemFile(run.loaded.paths, run.item.id), run.item);
}

function begin(run: Publish, step: PublishStep, fields: Partial<PublishJob> = {}): void {
  saveJob(run, { ...fields, step });
  run.onPoint(`before:${step}`);
}

/** Whether an earlier start got beyond a step. */
function isPast(job: PublishJob, step: PublishStep): boolean {
  return job.step !== null && STEP_ORDER.indexOf(job.step) > STEP_ORDER.indexOf(step);
}

/** Run git in the work folder. A run that was cut off throws, because it says nothing about the job. */
function git(run: Publish, args: readonly string[], pins = gitPins(), timeout = GIT_TIMEOUT_MS): SpawnSyncReturns<string> {
  const { place } = run;
  const ended = spawnSync('git', ['-C', place.workFolder, ...pins, ...args], { env: gitEnv(place), encoding: 'utf8', timeout });
  if (ended.error === undefined) return ended;
  const isTimeout = (ended.error as NodeJS.ErrnoException).code === 'ETIMEDOUT';
  throw new PublishStop(isTimeout ? 'tree-build-timeout' : 'tree-build-failed', ended.error.message);
}

const lastLine = (text: string): string | undefined => text.trim().split('\n').at(-1);

/** The text of one file of a commit, or null when the commit has no such file. */
function fileAt(run: Publish, commit: string, path: string): string | null {
  const read = (args: string[]): string => {
    const { status, stdout, stderr } = git(run, args);
    if (status !== 0) throw new PublishStop('tree-build-failed', lastLine(stderr));
    return stdout;
  };
  // Asked first, so that an object git cannot read does not pass for a file that is not there.
  if (read(['ls-tree', '-z', '--full-tree', commit, '--', path]) === '') return null;
  return read(['cat-file', 'blob', `${commit}:${path}`]);
}

// ───────────────────────────────────────────────────────────────────
// 3. CHECKS
// ───────────────────────────────────────────────────────────────────

/** The run record of the job, which says how the run really started. The definition may have changed since. */
function lockedRecord(loaded: LoadedProfile, job: PublishJob): RunRecord | null {
  const { runId, botId } = job;
  if (runId === null) return null;
  const read = readRunRecord(loaded.paths.botsState, loaded.identity, runId);
  if (!read.ok) throw new PublishStop('launch-unlocked', `the record of run ${runId}: ${read.reason}`);
  // The stops are looked up by the job's bot, so another name in the job would drop the ones of the bot that ran.
  if (read.value.record.identity.botId !== botId) throw new PublishStop('job-invalid', 'botId');
  if (read.value.record.posture.lockedStart === false) throw new PublishStop('launch-unlocked', `run ${runId} opted out of the locked start`);
  return read.value.record;
}

/**
 * The text of the question that a person approved, or null. An answer that a
 * standing grant gave is no person's, and neither is one without a name. The
 * question of another bot approves nothing here.
 */
function approvedQuestion(run: Publish): string | null {
  const { loaded, job } = run;
  if (job.questionId === null) return null;
  const read = readNeedsYouItem(loaded.paths.botsState, loaded.identity, job.questionId);
  const answer = read.ok ? read.value.answer : null;
  if (!read.ok || answer === null || read.value.botId !== job.botId) return null;
  // A batch answer joins every sub-answer behind question ids, so no part of it may count as the approval of a plan.
  if (asksSeveral(read.value)) return null;
  const isByPerson = typeof answer.by === 'string' && answer.grantId === undefined;
  return isByPerson && answer.scope !== 'deny' && picksOption('approve', answer.text) ? read.value.question : null;
}

/** The files that the default rows of the checklist registry name, as the job's base commit holds them. */
function defaultRuleFiles(run: Publish): string[] {
  // Never from the bot's tree, or a bot could take a file off the list and edit it in one change.
  const text = fileAt(run, run.job.baseCommit, DEFAULT_ROWS_FILE);
  if (text === null) return [];
  try {
    const { checklists } = JSON.parse(text) as { checklists: Array<{ file: string }> };
    return checklists.map(({ file }) => {
      if (!file.startsWith(DEFAULT_ROW_PREFIX)) throw new TypeError(file);
      return `${SKILLS_FOLDER}${file.slice(DEFAULT_ROW_PREFIX.length)}`;
    });
  } catch {
    throw new PublishStop('tree-build-failed', `${DEFAULT_ROWS_FILE} names no rule files`);
  }
}

/** The rule files this bot may not change, or undefined when a person approves each of its plans or no rule is developed here. */
function ruleFilesOf(run: Publish): string[] | undefined {
  const { bot, loaded } = run;
  const isRulesOpen = Object.values(loaded.profile.bots).some(({ ruleChanges }) => ruleChanges === true);
  if (bot.rule === 'standards') return [isRulesOpen ? RULES_FOLDER : SKILLED_FOLDER, ...defaultRuleFiles(run)];
  return isRulesOpen && !bot.stops.includes('plan') ? [RULES_FOLDER, ...defaultRuleFiles(run)] : undefined;
}

/**
 * What a design comparison is measured by, for the guard on a repair.
 *
 * @param map - The design map at the commit the check started from.
 * @param oneOffFiles - The files that a finding about a copied component names.
 * @param branchFiles - The files the checked branch changed. A caller that does not hold the list refuses before it builds the guard.
 */
export function parityGuardOf(map: DesignMap, oneOffFiles: readonly string[], branchFiles: readonly string[]): ParityGuard {
  const selectors = map.entries.flatMap(({ root, parts }) => [...(root === null ? [] : [root]), ...parts.map(({ selector }) => selector)]);
  // A quoted value can hold a bracket of its own.
  const attributes = selectors.flatMap((selector) =>
    [...selector.replace(/"[^"]*"|'[^']*'/g, '""').matchAll(/\[\s*([^\s\]=~|^$*]+)/g)].map(([, name = '']) => name));
  const addresses = map.entries.flatMap(({ states }) => states.map(({ at }) => at)).filter(({ preview }) => preview === 'app');
  // The base only makes the path a full address. Nothing is asked there.
  const switches = addresses.flatMap(({ address }) =>
    [...new URL(address, 'http://localhost').searchParams].map(([name, value]) => `${name}=${value}`));
  return { attributes: [...new Set(attributes)], fixtureSwitches: [...new Set(switches)], oneOffFiles, branchFiles };
}

function parityOf(run: Publish): ParityGuard | undefined {
  const { job } = run;
  if (run.bot.rule !== 'parity' && typeof job.sourceCommit !== 'string') return undefined;
  const text = fileAt(run, job.baseCommit, DESIGN_MAP_FILE);
  if (text === null) throw new PublishStop('design-map-unreadable', `${DESIGN_MAP_FILE} is not in ${job.baseCommit}`);
  // A job stored before the branch list existed holds no list, so it stops here for a person to decide.
  if (job.branchFiles === undefined) throw new PublishStop('not-changed-by-branch', 'the files of the checked branch are not known');
  return parityGuardOf(take(parseDesignMap(text)), job.oneOffFiles ?? [], job.branchFiles);
}

/** Run the guard on a tree or commit and return the number of changed files. */
function guard(run: Publish, parent: string, tree: string): number {
  const { place, item, bot, known, loaded } = run;
  const stopsAtProtected = bot.stops.includes('protected-path');
  const question = approvedQuestion(run);
  if (bot.stops.includes('plan') && question === null) throw new PublishStop('not-approved', 'no person approved the plan');
  const checked = checkDiff({
    repository: place.workFolder,
    env: gitEnv(place),
    parent,
    tree,
    profile: loaded.profile,
    packetPath: item.packetPath,
    approvedQuestion: stopsAtProtected ? question : null,
    known,
    ruleFiles: ruleFilesOf(run),
    parity: parityOf(run),
  });
  if (!checked.ok && checked.reason === 'protected-path' && stopsAtProtected && question === null) {
    throw new PublishStop('not-approved', checked.detail);
  }
  return take(checked).fileCount;
}

/** The two packet files whose digest the pull request text compares, or null when the tree lacks one. */
function readPacket(run: Publish, tree: string): PacketText | null {
  const { place, item } = run;
  if (item.packetPath === null) return null;
  const read = (name: string): string | null => {
    const shown = spawnSync('git', ['-C', place.workFolder, ...gitPins(), 'cat-file', 'blob', `${tree}:${item.packetPath}/${name}`], {
      env: gitEnv(place), encoding: 'utf8', timeout: GIT_TIMEOUT_MS,
    });
    return shown.status === 0 ? shown.stdout : null;
  };
  const [spec, plan] = [read('spec.md'), read('plan.md')];
  return spec === null || plan === null ? null : { spec, plan };
}

function pullRequestText(run: Publish, tree: string): { title: string; body: string } {
  return take(buildPullRequestText({ job: run.job, item: run.item, packet: readPacket(run, tree) }, run.known));
}

/** The comment of the job, or null when an update has nothing to say. */
function commentText(run: Publish): string | null {
  const { job, known } = run;
  if (job.text.trim() === '') return null;
  return take(buildComment({ job }, known));
}

/** Whether a link the runner made still stands there, in a folder that is no link itself. */
function isLinkInPlace(workFolder: string, link: string): boolean {
  const folder = dirname(link);
  try {
    return lstatSync(link).isSymbolicLink() && realpathSync(folder) === join(realpathSync(workFolder), relative(workFolder, folder));
  } catch {
    return false;
  }
}

/** Hold the tree of a run against its record. The clone state was checked before, so git may be asked. */
function checkBotTree(run: Publish): void {
  const { loaded, place, record } = run;
  const worktree = record?.evidence.worktree ?? null;
  if (record === null || worktree === null) return;
  if (worktree.workCommit !== undefined) {
    const tree = { path: place.workFolder, branch: record.evidence.branch ?? '' };
    const listed = reopenBotWorktree(loaded.profile.clone, tree, gitEnv(place));
    if (!listed.ok) throw new PublishStop('git-pointer', listed.detail);
  }
  // The build leaves a link out by its name, so what a bot put in its place would be lost without a word.
  const replaced = worktree.links.find((link) => !isLinkInPlace(place.workFolder, link));
  if (replaced !== undefined) throw new PublishStop('link-replaced', relative(place.workFolder, replaced));
}

/** The commit the clone was recorded at, where it still has to stand while a commit made elsewhere is published. */
function baselineHead(run: Publish): string {
  const path = run.loaded.paths.gitBaseline;
  const read = readFactoryJson(path);
  const head = read.ok ? (read.value as Partial<GitBaseline> | null)?.head : undefined;
  if (typeof head !== 'string') throw new PublishStop('baseline-missing', path);
  return head;
}

/** Check a commit that is already built and return the number of files it changes. */
function checkSource(run: Publish, source: string): number {
  // Only a repair round makes these refs, so no other commit of the clone can be sent through a job.
  const held = git(run, ['for-each-ref', '--format=%(refname)', `--points-at=${source}`, PARITY_REFS]);
  if (held.status !== 0 || held.stdout === '') throw new PublishStop('job-invalid', 'sourceCommit');
  const fileCount = guard(run, run.job.baseCommit, source);
  pullRequestText(run, source);
  return fileCount;
}

/** Check everything that needs no network, or return null when the work folder holds no change. */
function checkWork(run: Publish, parent: string): CheckedTree | null {
  const { place, job, item, record, known } = run;
  checkBotTree(run);
  const built = take(buildTree(place, parent, record?.evidence.worktree ?? undefined));
  if (built.isEmpty) return null;
  const fileCount = guard(run, parent, built.tree);
  const message = take(buildCommitMessage({ job, item, fileCount }, known));
  // Scanned before the commit, so that a stored value in a text is found while nothing has left yet.
  if (job.mode === 'open') pullRequestText(run, built.tree);
  else commentText(run);
  return { tree: built.tree, message };
}

/** The pull request a job works on, when it is still open at a head that the job knows. */
async function openPullRequest(run: Publish, heads: ReadonlyArray<string | null>): Promise<PullRequest> {
  const { github, job } = run;
  // The parser refuses a job of these modes without a number.
  const pull = take(await github.pull(job.pullRequest as number));
  if (pull === null || pull.state === 'closed') throw new PublishStop('pull-request-closed', `pull request ${String(job.pullRequest)} is not open`);
  if (!heads.includes(pull.headSha)) throw new PublishStop('head-moved', `pull request ${pull.number} is at ${pull.headSha}`);
  return pull;
}

// ───────────────────────────────────────────────────────────────────
// 4. BRANCH
// ───────────────────────────────────────────────────────────────────

/** Refuse a branch that the profile's template could not give, or that is one of the repository's own. */
function checkBranch(run: Publish, branch: string): void {
  const { loaded, place, item, job } = run;
  const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // The item of an update stands for the pull request. Its branch is named after the ticket or chore that opened it.
  const forms: Record<string, string> = job.mode === 'open'
    ? { '{item}': escaped(item.id), '{attempt}': String(item.attempt), '{number}': '\\d{3,}' }
    : { '{item}': '[A-Za-z0-9._-]+', '{attempt}': '\\d+', '{number}': '\\d{3,}' };
  const pattern = loaded.profile.branchTemplate.split(/(\{\w+\})/).map((part) => forms[part] ?? escaped(part)).join('');
  const isOwn = BRANCH_NAME_PATTERN.test(branch) && new RegExp(`^${pattern}$`).test(branch)
    && !protectedBranches(place.workFolder, loaded.profile.base, gitEnv(place)).includes(branch)
    && branch !== job.baseBranch;
  if (!isOwn) throw new PublishStop('branch', branch);
}

function allocateNumber(run: Publish): string {
  const named = spawnSync('bash', [NAMING_SCRIPT, 'allocate', 'worktrees'], {
    cwd: run.loaded.profile.clone, env: gitEnv(run.place), encoding: 'utf8', timeout: NAMING_TIMEOUT_MS,
  });
  const number = named.status === 0 ? named.stdout.trim() : '';
  if (!/^\d{3,}$/.test(number)) throw new PublishStop('naming-failed', named.stderr.trim().split('\n').at(-1));
  return number;
}

/** The branch of an `open` job. It goes into the item before it is used, so a restart takes the same one. */
function claimBranch(run: Publish): string {
  const { loaded, item } = run;
  const { branchTemplate } = loaded.profile;
  const branch = item.branch ?? branchTemplate
    .replaceAll('{item}', item.id)
    .replaceAll('{attempt}', String(item.attempt))
    .replaceAll('{number}', () => allocateNumber(run));
  checkBranch(run, branch);
  if (item.branch === null) saveItem(run, { branch, headCommit: null, pullRequest: null });
  return branch;
}

// ───────────────────────────────────────────────────────────────────
// 5. MODES
// ───────────────────────────────────────────────────────────────────

async function push(run: Publish, input: { branch: string; commit: string; expectedHead: string | null }): Promise<void> {
  const { loaded, place, job, github, pushUrl, onPoint } = run;
  // Both points lie inside, so that a process killed there leaves its token behind as a real one would.
  take(take(await github.withPushToken({ stateRoot: loaded.paths.botsState, runId: job.id }, () => {
    onPoint('before:pushed');
    const pushed = pushCommit(place, { jobId: job.id, ...input, ...(pushUrl === undefined ? {} : { pushUrl }) });
    if (pushed.ok) onPoint('after:pushed');
    return pushed;
  })));
}

/**
 * Refuse a job whose start commit is no longer part of the branch it goes to.
 *
 * @returns A line that names both commits when the branch moved on, else null.
 */
async function checkBaseBranch(run: Publish): Promise<string | null> {
  const { loaded, job, github, pushUrl } = run;
  const branch = job.baseBranch ?? loaded.profile.base;
  const ref = `refs/heads/${branch}`;
  const url = pushUrl ?? `https://github.com/${loaded.identity}.git`;
  const ask = (args: string[]): string => {
    const asked = git(run, args, [...gitPins(pushUrl !== undefined), ...transportArgs(job.id)], FETCH_TIMEOUT_MS);
    if (asked.status !== 0) throw new PublishStop('push-failed', lastLine(asked.stderr));
    return asked.stdout;
  };
  const head = take(await github.withReadToken({ stateRoot: loaded.paths.botsState, runId: job.id }, () => {
    // Git also lists a longer name that ends the same way.
    const [found] = ask(['ls-remote', url, ref]).split('\n').map((line) => line.split('\t')).find(([, name]) => name === ref) ?? [];
    // By its id and into no ref, so the branches the clone knows stay as they were.
    if (found !== undefined && found !== job.baseCommit) {
      ask(['fetch', '--quiet', '--no-tags', '--no-write-fetch-head', '--no-recurse-submodules', '--no-auto-maintenance', url, found]);
    }
    return found;
  }));
  if (head === undefined) throw new PublishStop('head-moved', `${branch} is gone`);
  if (head === job.baseCommit) return null;
  const { status, stderr } = git(run, ['merge-base', '--is-ancestor', job.baseCommit, head]);
  if (status === 1) throw new PublishStop('head-moved', `${branch} is at ${head}, which does not hold ${job.baseCommit}`);
  if (status !== 0) throw new PublishStop('tree-build-failed', lastLine(stderr));
  return `checked at ${job.baseCommit}, branch is now at ${head}`;
}

/** The number of the branch's pull request, which is opened when there is none. */
async function pullRequestOf(run: Publish, branch: string, commit: string): Promise<number> {
  const { github, loaded, job } = run;
  const own = take(await github.pullsOfBranch(branch)).filter((pull) => pull.headRepository?.toLowerCase() === loaded.identity);
  const open = own.find((pull) => pull.state === 'open');
  if (open !== undefined) return open.number;
  if (own.length > 0) throw new PublishStop('pull-request-closed', `pull request ${own[0].number} of ${branch}`);
  const created = await github.createPull({ head: branch, base: job.baseBranch ?? loaded.profile.base, ...pullRequestText(run, commit) });
  return take(created).number;
}

async function postComment(run: Publish, comment: string): Promise<void> {
  const { github, job } = run;
  const issue = job.pullRequest as number;
  if (take(await github.findOwnComment(issue, commentMarker(job.id))) === null) take(await github.createComment(issue, comment));
}

/** The modes `open` and `update`: one commit on a new branch, or on the head of a pull request. */
async function publishChange(run: Publish): Promise<PublishSuccess> {
  const { place, job, item, loaded, onPoint } = run;
  const isOpen = job.mode === 'open';
  // The parser refuses an update without the head it was made for.
  const parent = isOpen ? job.baseCommit : job.expectedHead as string;
  const source = job.sourceCommit ?? null;
  const isResumed = isPast(job, 'checked');
  if (!isResumed) begin(run, 'checked');

  // The runtime takes a tree away at the end of a run only when its bot left it as it was.
  if (source === null && !isResumed && run.record?.evidence.worktree?.disposition === 'removed') return 'nothing-to-publish';
  take(checkCloneState(place, source === null ? parent : baselineHead(run)));
  if (source !== null && !isResumed && checkSource(run, source) === 0) return 'nothing-to-publish';
  const held = source ?? (isResumed ? readCommit(place, jobRef(job.id)) : null);
  const work = held === null ? checkWork(run, parent) : null;
  if (held === null && work === null) return 'nothing-to-publish';

  let branch: string | null = null;
  if (!isOpen && !isPast(job, 'pushed')) {
    const pull = await openPullRequest(run, [parent, held]);
    if (pull.headRepository?.toLowerCase() !== loaded.identity) throw new PublishStop('pull-request-foreign', pull.headRepository ?? undefined);
    checkBranch(run, pull.headRef);
    branch = pull.headRef;
  }
  if (!isResumed) {
    onPoint('after:checked');
    // What an earlier attempt left here would otherwise read as the branch of this one.
    if (isOpen) saveItem(run, { branch: null, headCommit: null, pullRequest: null });
  }

  if (work !== null) begin(run, 'committed');
  branch ??= isOpen ? claimBranch(run) : item.branch;
  if (branch === null) {
    // Pushed by an earlier start, so the pull request may be closed or have moved since and still names its branch.
    const pull = take(await run.github.pull(job.pullRequest as number));
    if (pull === null) throw new PublishStop('pull-request-closed', `pull request ${String(job.pullRequest)} does not exist`);
    branch = pull.headRef;
  }
  const commit = held ?? take(commitTree(place, { ...work as CheckedTree, parent, ref: jobRef(job.id) }));
  if (work !== null) onPoint('after:committed');

  let movedLine: string | null = null;
  if (!isPast(job, 'pushed')) {
    saveJob(run, { step: 'pushed' });
    // The commit may be from an earlier start, and what is checked has to be what is sent.
    guard(run, parent, commit);
    if (source !== null) movedLine = await checkBaseBranch(run);
    await push(run, { branch, commit, expectedHead: isOpen ? null : parent });
  }

  let { pullRequest } = job;
  if (isOpen && isPast(job, 'opened') && item.headCommit === commit && item.pullRequest !== null) {
    // Linked by an earlier start, so a person may have merged or closed it since.
    pullRequest = item.pullRequest;
  } else if (isOpen) {
    // Saved together with the step, so a restart neither loses the line nor writes it twice.
    // It stands first, because a long text is cut at its end.
    if (!isPast(job, 'opened')) begin(run, 'opened', movedLine === null ? {} : { text: `${movedLine}\n\n${job.text}` });
    pullRequest = await pullRequestOf(run, branch, commit);
    onPoint('after:opened');
  }

  begin(run, 'linked');
  saveItem(run, { branch, headCommit: commit, pullRequest });
  const comment = isOpen ? null : commentText(run);
  if (comment !== null) await postComment(run, comment);
  onPoint('after:linked');
  return 'published';
}

/** The mode `comment`: one comment, and neither a commit nor a push. */
async function publishComment(run: Publish): Promise<PublishSuccess> {
  const { github, job, onPoint } = run;
  // The parser refuses a comment job without text.
  const comment = commentText(run) as string;
  // A comment that is out stays out, whatever happened to the pull request since.
  const isPosted = isPast(job, 'checked')
    && take(await github.findOwnComment(job.pullRequest as number, commentMarker(job.id))) !== null;
  if (isPosted) return 'commented';
  begin(run, 'checked');
  await openPullRequest(run, [job.expectedHead]);
  onPoint('after:checked');
  begin(run, 'linked');
  await postComment(run, comment);
  onPoint('after:linked');
  return 'commented';
}

// ───────────────────────────────────────────────────────────────────
// 6. THE JOB
// ───────────────────────────────────────────────────────────────────

/** Read all that the steps need. The run comes first, before the vault and the clone. */
function prepare(input: PublishInput, loaded: LoadedProfile, job: PublishJob): Publish {
  const { profile, paths, identity } = loaded;
  const vault = input.vault ?? HOST_VAULT;
  const stored = readFactoryJson(itemFile(paths, job.itemId));
  if (!stored.ok) throw new PublishStop(stored.reason === 'missing' ? 'item-missing' : 'item-invalid', stored.detail);
  const item = take(parseWorkItem(stored.value));
  // The item is saved under its own id, so another one here would write over the record of another item.
  if (item.id !== job.itemId) throw new PublishStop('item-invalid', 'id');
  const record = lockedRecord(loaded, job);
  // Without its entry nothing says where this bot has to stop for a person.
  if (!Object.hasOwn(profile.bots, job.botId)) throw new PublishStop('job-invalid', 'botId');
  const hasSource = typeof job.sourceCommit === 'string';
  // It goes to a branch of its own, and never onto the pull request of a person.
  if (hasSource && job.mode !== 'open') throw new PublishStop('job-invalid', 'sourceCommit');

  const known = take(vault.known(input.env, profile.clone, paths.botsState, identity));
  const key = vault.read(paths.botsState, identity, profile.identity.keySecret, { env: input.env });
  if (!key.ok) throw new PublishStop(RETRYABLE.has(key.reason) ? key.reason : 'github-auth', key.detail ?? key.reason);
  const { appId, installationId } = profile.identity;
  return {
    loaded, job, item, record, known,
    place: { loaded, workFolder: hasSource ? profile.clone : job.workFolder, env: input.env, treeTimeoutMs: input.treeTimeoutMs },
    bot: profile.bots[job.botId],
    github: createGithubClient({ appId, installationId, repository: identity, privateKey: key.value, apiBase: input.apiBase }),
    pushUrl: input.pushUrl,
    onPoint: input.onPoint ?? (() => {}),
  };
}

/** A detail that can go to a terminal or a log. It may hold a path, and a bot chooses the names of its files. */
function printable(detail: string, known: KnownSecrets): string {
  return findSecretLiteral(detail, known) === null ? detail.replace(/[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]+/gu, ' ') : 'left out, because it holds a secret';
}

function isSuccess(result: string): result is PublishSuccess {
  return SUCCESSES.has(result);
}

function answerOf(result: PublishResult, detail?: string): Result<PublishSuccess> {
  if (isSuccess(result)) return { ok: true, value: result };
  return detail === undefined ? { ok: false, reason: result } : { ok: false, reason: result, detail };
}

async function runJob(input: PublishInput, loaded: LoadedProfile): Promise<Result<PublishSuccess>> {
  const path = jobFile(loaded.paths, input.jobId);
  const read = readFactoryJson(path);
  if (!read.ok) return { ok: false, reason: `job-${read.reason}`, detail: path };
  // Not taken from the parsed job, because a job that does not parse has to end too.
  const raw = read.value;
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ok: false, reason: 'job-unreadable', detail: path };
  const end = (record: object, result: PublishResult, detail?: string): Result<PublishSuccess> => {
    writeStateFile(path, { ...record, step: 'finished', result, detail });
    input.onPoint?.('after:finished');
    return answerOf(result, detail);
  };

  const parsed = parsePublishJob(raw);
  if (!parsed.ok) return end(raw, 'refused:job-invalid', parsed.detail);
  const job = parsed.value;
  // A disk that ignores case opens the job under another name too, and that name may not end it.
  if (job.id !== input.jobId && job.id.toLowerCase() === input.jobId.toLowerCase()) return { ok: false, reason: 'job-missing', detail: path };
  if (job.id !== input.jobId) return end(raw, 'refused:job-invalid', 'id');
  if (job.result !== null) return answerOf(job.result, job.detail);

  let known: KnownSecrets = new Map();
  try {
    const run = prepare(input, loaded, job);
    known = run.known;
    return end(job, await (job.mode === 'comment' ? publishComment(run) : publishChange(run)));
  } catch (error: unknown) {
    if (!(error instanceof PublishStop)) throw error;
    const { reason } = error;
    const detail = error.detail === undefined ? undefined : printable(error.detail, known);
    if (RETRYABLE.has(reason)) return detail === undefined ? { ok: false, reason } : { ok: false, reason, detail };
    return end(job, (PLAIN_ENDS.has(reason) ? reason : `refused:${reason}`) as PublishResult, detail);
  }
}

/**
 * Run one publish job to its end. Safe to repeat: a finished job answers with
 * its stored result and detail and calls nothing.
 *
 * @returns The result of a job that ended well. Else the stored result of a
 *   job that was refused, a profile refusal or `locked`, or the reason the job
 *   stays open: `job-missing`, `job-unreadable`, `baseline-missing`,
 *   `tree-build-timeout`, `naming-failed`, `push-failed`, a `github-` word or
 *   `secret-store-unreadable`.
 */
export async function publishJob(input: PublishInput): Promise<Result<PublishSuccess>> {
  if (!isSafeSegment(input.jobId)) return { ok: false, reason: 'job-missing', detail: 'the job id is no safe name' };
  const loaded = loadProfile(input.checkout, input.env);
  if (!loaded.ok) return loaded;
  const secrets = refuseFileSecrets(loaded.value, input.vault?.list);
  if (!secrets.ok) return secrets;
  const lock = acquireFactoryLock(loaded.value.paths.lock);
  if (!lock.ok) return lock;
  try {
    // A publish that was killed around its push leaves a token that a sandboxed bot could read.
    sweepRunTokens(loaded.value.paths.botsState, loaded.value.identity);
    return await runJob(input, loaded.value);
  } finally {
    lock.value.release();
  }
}
