// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Profile
// ───────────────────────────────────────────────────────────────────
//
// The settings of one repository's factory, and the only way to them. A bot
// can edit every file of a checkout, so nothing here is read from its files:
// the origin remote names the repository, the repository names the state
// folder, and the profile comes from the HEAD commit of the clone in there or
// from an older file beside it. The keys are closed, because a misspelled
// limit that was quietly ignored would let a bot do more than was meant.

import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { isAbsolute, join, relative, sep } from 'node:path';

import { digestOf } from '../lib/approval.js';
import { BOT_ID_PATTERN, BRANCH_NAME_PATTERN, SPECS_DIR } from '../lib/definition.js';
import { gitPins } from '../lib/pull-request.js';
import { repositoryIdentity } from '../lib/repo-config.js';
import { isSecretName, listSecrets } from '../lib/secrets.js';
import { PINNED_STATE_ROOT_ENV, userStateRoot } from '../lib/state-root.js';
import { checkCloneState, gitEnv } from './commit-build.js';
import { factoryPaths, readFactoryJson } from './factory-state.js';

import type { Result } from '../lib/repo-config.js';
import type { FactoryPaths } from './factory-state.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

const requireCjs = createRequire(import.meta.url);

// The bot body names a file of the state folder by its absolute path, so the path has to pass the
// rule a recipe value passes.
const { VALUE_PATTERN } = requireCjs('../../scripts/recipe-instantiate.cjs') as { VALUE_PATTERN: RegExp };

/** The ticket trackers a factory can read. */
export const TRACKER_KINDS = ['clickup', 'github'] as const;

/** The states of a ticket that a tracker state is named for. */
export const TICKET_STATES = ['queued', 'working', 'waiting', 'review', 'failed', 'done'] as const;

/** The rules a bot can work under. */
export const BOT_RULES = ['ticket', 'review', 'upkeep', 'fix', 'parity', 'standards'] as const;

/** The points where a bot has to wait for a person. */
export const BOT_STOPS = ['plan', 'protected-path'] as const;

const DEFAULT_LIMITS = Object.freeze({
  openPullRequests: 3,
  fixAttempts: 2,
  runsPerDay: 6,
  questionDays: 7,
  runSeconds: 3600,
  maxDiffLines: 1500,
  maxDiffFiles: 40,
});

/** Filled in only for a profile with a `design` block, so every other profile stays as it was. */
const DEFAULT_PARITY_LIMITS = Object.freeze({ parityRounds: 3, parityEntries: 20 });

const DEFAULT_BRANCH_TEMPLATE = 'factory/{item}-{attempt}';
const DEFAULT_SPEC_TRACK = `${SPECS_DIR}/factory/001-tickets`;
const DEFAULT_POLL_SECONDS = 120;

/** Where the settings lie in the repository. */
const COMMITTED_PROFILE = 'bots/factory.json';
const GIT_TIMEOUT_MS = 120_000;

/** The folder an approved rule change edits. */
const RULES_FOLDER = '.skilled/skills/sk-code/';

/** The credential helper answers this host only, so a push to another one could not log in. */
const REPOSITORY_HOST = 'github.com';

/** Group and other write bits. */
const FOREIGN_WRITE_BITS = 0o022;

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const FIGMA_FILE_KEY = /^[A-Za-z0-9]+$/;
const REPOSITORY_SEGMENT = /^(?!\.{1,2}$)[A-Za-z0-9._-]+$/;

/** One ticket tracker. */
export interface TrackerProfile {
  kind: (typeof TRACKER_KINDS)[number];
  scope: string;
  triggerState: string;
  states: Record<(typeof TICKET_STATES)[number], string>;
  allowedAuthors: string[];
  /** The name of the stored token. Null only for GitHub issues, which the App's own token can read. */
  tokenSecret: string | null;
  /** The tag and the status that start a design check. Only on a ClickUp tracker. */
  parity?: { tag: string; state: string };
}

/** What a design check reads. Both commands may hold `{port}`. */
export interface DesignProfile {
  tokenSecret: string;
  fileKeys: string[];
  preview: string;
  stories: string | null;
}

/** One bot of the factory. */
export interface BotProfile {
  rule: (typeof BOT_RULES)[number];
  stops: Array<(typeof BOT_STOPS)[number]>;
  chores: string[];
  /** Whether the coding rules are developed in this repository. Only on the bot under the rule `standards`. */
  ruleChanges?: boolean;
}

/** The settings of one repository's factory, with every default filled in. */
export interface FactoryProfile {
  version: 1;
  repository: { host: string; owner: string; name: string };
  base: string;
  /** The folder the factory works in, an absolute path. */
  clone: string;
  branchTemplate: string;
  commands: { setup: string | null; test: string; lint: string | null; build: string | null };
  trackers: TrackerProfile[];
  specTrack: string;
  /** Added to the built-in list of the guard, and never in its place. */
  protectedPaths: string[];
  allowedPaths: string[];
  limits: Record<keyof typeof DEFAULT_LIMITS, number> & Partial<Record<keyof typeof DEFAULT_PARITY_LIMITS, number>>;
  pollSeconds: number;
  bots: Record<string, BotProfile>;
  identity: { appId: number | string; installationId: number; keySecret: string };
  /** Without it no design is checked. */
  design?: DesignProfile;
}

/** A profile together with what the way to it settled. */
export interface LoadedProfile {
  profile: FactoryProfile;
  paths: FactoryPaths;
  /** `owner/name` of the repository, the key of the vault and the run records under `paths.botsState`. */
  identity: string;
}

type Fields = Record<string, unknown>;
type Check<T> = (value: unknown) => value is T;

// Unwinds the nested parse to `parseProfile`, which turns it into a refusal.
class FieldRefusal extends Error {
  constructor(readonly reason: string, readonly field: string) {
    super(`${reason}: ${field}`);
    this.name = 'FieldRefusal';
  }
}

/** What `profile-approval.json` holds. */
export interface ProfileApproval {
  version: 1;
  /** SHA-256 of the settings file as committed. */
  digest: string;
  approvedAt: string;
  approvedBy: string;
  /** The approved file itself, so the next approval can show what changed. */
  text: string;
}

// ───────────────────────────────────────────────────────────────────
// 2. VALUE CHECKS
// ───────────────────────────────────────────────────────────────────

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '' && !CONTROL_CHARACTERS.test(value);
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;
const isFlag = (value: unknown): value is boolean => typeof value === 'boolean';
const isList = (value: unknown): value is unknown[] => Array.isArray(value);
const isStoredName = (value: unknown): value is string => typeof value === 'string' && isSecretName(value);
const isRepositorySegment = (value: unknown): value is string => typeof value === 'string' && REPOSITORY_SEGMENT.test(value);
const isBranchName = (value: unknown): value is string => typeof value === 'string' && BRANCH_NAME_PATTERN.test(value);
const isAbsolutePath = (value: unknown): value is string => isText(value) && isAbsolute(value);
const isAppId = (value: unknown): value is number | string => isCount(value) || isText(value);
const isSlug = (value: unknown): value is string => typeof value === 'string' && BOT_ID_PATTERN.test(value);
const isFigmaFileKey = (value: unknown): value is string => typeof value === 'string' && FIGMA_FILE_KEY.test(value);

function isOneOf<T extends string>(values: readonly T[]): Check<T> {
  return (value): value is T => values.some((known) => known === value);
}

function isListOf<T>(check: Check<T>): Check<T[]> {
  return (value): value is T[] => Array.isArray(value) && value.every(check);
}

function isFilledListOf<T>(check: Check<T>): Check<T[]> {
  return (value): value is T[] => isListOf(check)(value) && value.length > 0;
}

/** A folder that ends in `/`, a file name for any depth or a path from the root. There are no wildcards. */
export const isPathEntry = (value: unknown): value is string => {
  if (!isText(value) || /[*?\\]/.test(value)) return false;
  const segments = value.replace(/\/$/, '').split('/');
  return segments.every((segment) => segment !== '' && segment !== '.' && segment !== '..');
};

/** The guard lets a bot change all of the spec track, so it may not name a folder outside the specs. */
const isSpecTrack = (value: unknown): value is string => isPathEntry(value) && value.startsWith(`${SPECS_DIR}/`) && !value.endsWith('/');

/** Without a token that changes with each attempt, a second attempt would meet the first one's branch. */
const isBranchTemplate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !value.includes('{item}') || !/\{(?:attempt|number)\}/.test(value)) return false;
  // A token that is not known keeps its braces, and no branch name holds one.
  return isBranchName(value.replace(/\{(?:item|attempt|number)\}/g, '1'));
};

// ───────────────────────────────────────────────────────────────────
// 3. PARSER
// ───────────────────────────────────────────────────────────────────

/** Read an object whose keys are all known. */
function fieldsOf(value: unknown, at: string, keys: readonly string[]): Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new FieldRefusal('field-invalid', at);
  const unknown = Object.keys(value).find((key) => !keys.includes(key));
  if (unknown !== undefined) throw new FieldRefusal('unknown-key', dotted(at, unknown));
  return value as Fields;
}

function dotted(at: string, key: string): string {
  return at === '' ? key : `${at}.${key}`;
}

/** The dotted name of one entry of a list or an object. */
function entryName(block: object, at: string, key: string): string {
  return Array.isArray(block) ? `${at}[${key}]` : dotted(at, key);
}

/** Read one field. Without a fallback the field is required. */
function read<T>(fields: Fields, at: string, key: string, check: Check<T>, fallback?: T): T {
  if (!Object.hasOwn(fields, key)) {
    if (fallback === undefined) throw new FieldRefusal('field-missing', dotted(at, key));
    return fallback;
  }
  const value = fields[key];
  if (!check(value)) throw new FieldRefusal('field-invalid', dotted(at, key));
  return value;
}

/** Read a field that holds an object, whose own keys the caller checks. */
function readBlock(fields: Fields, at: string, key: string, keys: readonly string[]): Fields {
  if (!Object.hasOwn(fields, key)) throw new FieldRefusal('field-missing', dotted(at, key));
  return fieldsOf(fields[key], dotted(at, key), keys);
}

function parseTracker(value: unknown, at: string): TrackerProfile {
  const fields = fieldsOf(value, at, ['kind', 'scope', 'triggerState', 'states', 'allowedAuthors', 'tokenSecret', 'parity']);
  const kind = read(fields, at, 'kind', isOneOf(TRACKER_KINDS));
  const triggerState = read(fields, at, 'triggerState', isText);
  const states = readBlock(fields, at, 'states', TICKET_STATES);
  const statesAt = dotted(at, 'states');
  return {
    kind,
    scope: read(fields, at, 'scope', isText),
    triggerState,
    states: {
      queued: read(states, statesAt, 'queued', isText, triggerState),
      working: read(states, statesAt, 'working', isText),
      waiting: read(states, statesAt, 'waiting', isText),
      review: read(states, statesAt, 'review', isText),
      failed: read(states, statesAt, 'failed', isText),
      done: read(states, statesAt, 'done', isText),
    },
    allowedAuthors: read(fields, at, 'allowedAuthors', isListOf(isText)),
    tokenSecret: kind === 'github' && !Object.hasOwn(fields, 'tokenSecret') ? null : read(fields, at, 'tokenSecret', isStoredName),
    ...(Object.hasOwn(fields, 'parity') ? { parity: parseTrackerParity(fields, at, kind) } : {}),
  };
}

function parseTrackerParity(fields: Fields, at: string, kind: TrackerProfile['kind']): { tag: string; state: string } {
  const parityAt = dotted(at, 'parity');
  // Only a ClickUp task can start a design check, so elsewhere the block would do nothing without a word.
  if (kind !== 'clickup') throw new FieldRefusal('field-invalid', parityAt);
  const parity = readBlock(fields, at, 'parity', ['tag', 'state']);
  return { tag: read(parity, parityAt, 'tag', isText), state: read(parity, parityAt, 'state', isText) };
}

function parseDesign(fields: Fields): DesignProfile {
  const design = readBlock(fields, '', 'design', ['tokenSecret', 'fileKeys', 'preview', 'stories']);
  return {
    tokenSecret: read(design, 'design', 'tokenSecret', isStoredName),
    fileKeys: read(design, 'design', 'fileKeys', isFilledListOf(isFigmaFileKey)),
    preview: read(design, 'design', 'preview', isText),
    stories: Object.hasOwn(design, 'stories') ? read(design, 'design', 'stories', isText) : null,
  };
}

function parseBots(fields: Fields): Record<string, BotProfile> {
  const value = Object.hasOwn(fields, 'bots') ? fields.bots : undefined;
  if (value === undefined) throw new FieldRefusal('field-missing', 'bots');
  const ids = typeof value === 'object' && value !== null ? Object.keys(value) : [];
  const entries = fieldsOf(value, 'bots', ids);
  const bots: Record<string, BotProfile> = {};
  for (const id of ids) {
    const at = dotted('bots', id);
    if (!BOT_ID_PATTERN.test(id)) throw new FieldRefusal('field-invalid', at);
    const isStandards = (entries[id] as Partial<BotProfile> | null)?.rule === 'standards';
    const bot = fieldsOf(entries[id], at, ['rule', 'stops', 'chores', ...(isStandards ? ['ruleChanges'] : [])]);
    const rule = read(bot, at, 'rule', isOneOf(BOT_RULES));
    // Two bots under one of the other rules would both answer for the same ticket or pull request.
    if (rule !== 'upkeep' && Object.values(bots).some((other) => other.rule === rule)) throw new FieldRefusal('field-invalid', `${at}.rule`);
    bots[id] = {
      rule,
      stops: read(bot, at, 'stops', isListOf(isOneOf(BOT_STOPS)), []),
      chores: read(bot, at, 'chores', isListOf(isSlug), []),
      ...(isStandards ? { ruleChanges: read(bot, at, 'ruleChanges', isFlag, false) } : {}),
    };
    if (!isStandards) continue;
    // This bot stops nowhere and has no chores, so a value would be ignored without a word.
    const ignored = (['stops', 'chores'] as const).find((key) => bots[id][key].length > 0);
    if (ignored !== undefined) throw new FieldRefusal('field-invalid', dotted(at, ignored));
  }
  return bots;
}

function parseLimits(fields: Fields): FactoryProfile['limits'] {
  const limits: FactoryProfile['limits'] = { ...DEFAULT_LIMITS, ...(Object.hasOwn(fields, 'design') ? DEFAULT_PARITY_LIMITS : {}) };
  if (!Object.hasOwn(fields, 'limits')) return limits;
  const names = Object.keys({ ...DEFAULT_LIMITS, ...DEFAULT_PARITY_LIMITS }) as Array<keyof FactoryProfile['limits']>;
  const given = readBlock(fields, '', 'limits', names);
  for (const name of names) {
    if (Object.hasOwn(given, name)) limits[name] = read(given, 'limits', name, isCount);
  }
  return limits;
}

function parseCommands(fields: Fields): FactoryProfile['commands'] {
  const given = readBlock(fields, '', 'commands', ['setup', 'test', 'lint', 'build']);
  const optional = (key: string): string | null => (Object.hasOwn(given, key) ? read(given, 'commands', key, isText) : null);
  return { setup: optional('setup'), test: read(given, 'commands', 'test', isText), lint: optional('lint'), build: optional('build') };
}

function parseFields(value: unknown, defaultClone: string): FactoryProfile {
  const fields = fieldsOf(value, '', [
    'version', 'repository', 'base', 'clone', 'branchTemplate', 'commands', 'trackers', 'specTrack',
    'protectedPaths', 'allowedPaths', 'limits', 'pollSeconds', 'bots', 'identity', 'design',
  ]);
  const version = read(fields, '', 'version', (given): given is 1 => given === 1);
  const repository = readBlock(fields, '', 'repository', ['host', 'owner', 'name']);
  const identity = readBlock(fields, '', 'identity', ['appId', 'installationId', 'keySecret']);
  const profile: FactoryProfile = {
    version,
    repository: {
      host: read(repository, 'repository', 'host', isOneOf([REPOSITORY_HOST])),
      owner: read(repository, 'repository', 'owner', isRepositorySegment),
      name: read(repository, 'repository', 'name', isRepositorySegment),
    },
    base: read(fields, '', 'base', isBranchName),
    clone: read(fields, '', 'clone', isAbsolutePath, defaultClone),
    branchTemplate: read(fields, '', 'branchTemplate', isBranchTemplate, DEFAULT_BRANCH_TEMPLATE),
    commands: parseCommands(fields),
    trackers: read(fields, '', 'trackers', isList).map((tracker, index) => parseTracker(tracker, `trackers[${index}]`)),
    specTrack: read(fields, '', 'specTrack', isSpecTrack, DEFAULT_SPEC_TRACK),
    protectedPaths: read(fields, '', 'protectedPaths', isListOf(isPathEntry), []),
    // An empty list would refuse every code change, so it can only be a mistake.
    allowedPaths: read(fields, '', 'allowedPaths', isFilledListOf(isPathEntry)),
    limits: parseLimits(fields),
    pollSeconds: read(fields, '', 'pollSeconds', isCount, DEFAULT_POLL_SECONDS),
    bots: parseBots(fields),
    identity: {
      appId: read(identity, 'identity', 'appId', isAppId),
      installationId: read(identity, 'identity', 'installationId', isCount),
      keySecret: read(identity, 'identity', 'keySecret', isStoredName),
    },
    ...(Object.hasOwn(fields, 'design') ? { design: parseDesign(fields) } : {}),
  };
  // A work item stores only the kind of its tracker, so two of one kind could not be told apart.
  const kinds = profile.trackers.map(({ kind }) => kind);
  const repeated = kinds.findIndex((kind, index) => kinds.indexOf(kind) < index);
  if (repeated >= 0) throw new FieldRefusal('field-invalid', `trackers[${repeated}].kind`);
  // The publisher would refuse every approved rule change, so the profile is refused before one is made.
  const isRulesOpen = profile.allowedPaths.some((entry) => entry.endsWith('/') && RULES_FOLDER.startsWith(entry));
  if (!isRulesOpen && Object.values(profile.bots).some((bot) => bot.ruleChanges)) throw new FieldRefusal('field-invalid', 'allowedPaths');
  return profile;
}

/**
 * Check a parsed profile file and fill in its defaults.
 *
 * @param value - The parsed JSON object.
 * @param defaultClone - Where the clone lies when the profile does not say.
 * @returns The profile, or `unknown-key`, `field-missing` or `field-invalid`
 *   with the dotted name of the first field that is wrong.
 */
export function parseProfile(value: unknown, defaultClone: string): Result<FactoryProfile> {
  try {
    return { ok: true, value: parseFields(value, defaultClone) };
  } catch (error: unknown) {
    if (error instanceof FieldRefusal) return { ok: false, reason: error.reason, detail: error.field };
    throw error;
  }
}

// ───────────────────────────────────────────────────────────────────
// 4. FROM A CHECKOUT TO ITS PROFILE
// ───────────────────────────────────────────────────────────────────

/** `owner/name` of the origin remote, whatever repository the environment names. */
function originIdentity(checkout: string, env: NodeJS.ProcessEnv): string | null {
  // The first name would answer for the remote. Git's own variables, some of them set inside a hook, can point git at
  // another repository or rewrite the address of this one.
  const gitEnv = Object.fromEntries(Object.entries(env).filter(([key]) => key !== 'GITHUB_REPOSITORY' && !key.startsWith('GIT_')));
  const { identity } = repositoryIdentity.currentRepository({ root: checkout, env: gitEnv });
  // The shared reader accepts dots alone, and they would lead out of the state folder.
  return identity !== null && identity.split('/').every(isRepositorySegment) ? identity.toLowerCase() : null;
}

/** Whether a folder is the other one or lies above it. */
function holds(folder: string, other: string): boolean {
  const way = relative(folder, other);
  return way !== '..' && !way.startsWith(`..${sep}`);
}

/** Why the profile file may not be read, or null. */
function profileFileProblem(paths: FactoryPaths): { ok: false; reason: string; detail: string } | null {
  let modes: number;
  try {
    const file = lstatSync(paths.profile, { throwIfNoEntry: false });
    if (file === undefined) return { ok: false, reason: 'profile-missing', detail: paths.profile };
    // A link could lead into a checkout, where a bot can edit the file.
    if (!file.isFile()) return { ok: false, reason: 'profile-unreadable', detail: `${paths.profile} is not a plain file` };
    modes = file.mode | statSync(paths.root).mode;
  } catch {
    return { ok: false, reason: 'profile-unreadable', detail: paths.profile };
  }
  // The commands in the profile run as code, so nobody but its owner may write the file or put another one in its place.
  return (modes & FOREIGN_WRITE_BITS) === 0 ? null : { ok: false, reason: 'profile-mode-unsafe', detail: paths.profile };
}

/**
 * Read the settings file from the HEAD commit of the factory's clone. A bot can change the working
 * files and the index, but not the commit.
 *
 * @returns The text as committed, or null when there is no clone or no such file in it. Else
 *   `git-pointer` or `baseline-missing` when a baseline exists and the clone does not lead to the
 *   recorded git folder, or `profile-unreadable`.
 */
export function readCommittedProfile(paths: FactoryPaths, identity: string, env: NodeJS.ProcessEnv = process.env): Result<string | null> {
  const { clone } = paths;
  if (!existsSync(clone)) return { ok: true, value: null };
  // Git needs only these three, and the rest of the profile is what is being looked for.
  const loaded = { profile: { clone }, paths, identity } as LoadedProfile;
  if (existsSync(paths.gitBaseline)) {
    // No commit is expected here. The config and HEAD belong to a job, and the pins hold against the config.
    const state = checkCloneState({ loaded, workFolder: clone, env }, '');
    if (!state.ok && (state.reason === 'git-pointer' || state.reason === 'baseline-missing')) return state;
  } else if (!existsSync(join(clone, '.git'))) {
    // Git would go up and answer for a repository above the state folder.
    return { ok: true, value: null };
  }

  const git = (...args: string[]): string | null => {
    const run = spawnSync('git', ['-C', clone, ...gitPins(), ...args], { env: gitEnv({ loaded, env }), encoding: 'utf8', timeout: GIT_TIMEOUT_MS });
    return run.status === 0 ? run.stdout : null;
  };
  // The listing tells an absent file from a commit that cannot be read, and a file from a link.
  const entry = git('ls-tree', '-z', '--full-tree', 'HEAD', '--', COMMITTED_PROFILE);
  if (entry === '') return { ok: true, value: null };
  const blob = /^100(?:644|755) blob ([0-9a-f]+)\t/.exec(entry ?? '')?.[1];
  // By its id, because `git show` runs a conversion program that the config of the clone names.
  const text = blob === undefined ? null : git('cat-file', 'blob', blob);
  return text === null ? { ok: false, reason: 'profile-unreadable', detail: `${COMMITTED_PROFILE} in the HEAD commit of ${clone}` } : { ok: true, value: text };
}

function isJsonObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The profile in the HEAD commit of the clone, or null when there is none. */
function committedProfile(paths: FactoryPaths, identity: string, env: NodeJS.ProcessEnv): Result<FactoryProfile | null> {
  const text = readCommittedProfile(paths, identity, env);
  if (!text.ok) return text;
  if (text.value === null) return { ok: true, value: null };
  // Another user who can write the state folder could put a clone of their own in there.
  if ((statSync(paths.root).mode & FOREIGN_WRITE_BITS) !== 0) return { ok: false, reason: 'profile-mode-unsafe', detail: paths.root };
  let value: unknown;
  try {
    value = JSON.parse(text.value);
  } catch {
    value = null;
  }
  if (!isJsonObject(value)) return { ok: false, reason: 'profile-unreadable', detail: `${COMMITTED_PROFILE} in the HEAD commit of ${paths.clone}` };
  // A path of one host has no place in a file that every host reads.
  if (Object.hasOwn(value, 'clone')) return { ok: false, reason: 'unknown-key', detail: 'clone' };
  return parseProfile(value, paths.clone);
}

/** The profile in the state folder. */
function storedProfile(paths: FactoryPaths): Result<FactoryProfile> {
  const problem = profileFileProblem(paths);
  if (problem !== null) return problem;
  const raw = readFactoryJson(paths.profile);
  if (!raw.ok || !isJsonObject(raw.value)) return { ok: false, reason: 'profile-unreadable', detail: paths.profile };
  return parseProfile(raw.value, paths.clone);
}

/** The dotted name of the first value that is not the same in both, or null. */
function firstDifference(one: unknown, other: unknown, at = ''): string | null {
  if (typeof one !== 'object' || one === null || typeof other !== 'object' || other === null) return one === other ? null : at;
  const [left, right] = [one as Fields, other as Fields];
  for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
    const name = entryName(one, at, key);
    if (!Object.hasOwn(left, key) || !Object.hasOwn(right, key)) return name;
    const difference = firstDifference(left[key], right[key], name);
    if (difference !== null) return difference;
  }
  return null;
}

/** The one profile that holds: the committed one, or the stored one until there is a committed one. */
function settledProfile(paths: FactoryPaths, identity: string, env: NodeJS.ProcessEnv): Result<FactoryProfile> {
  const committed = committedProfile(paths, identity, env);
  if (!committed.ok) return committed;
  const stored = storedProfile(paths);
  if (committed.value === null) return stored;
  if (!stored.ok) return stored.reason === 'profile-missing' ? { ok: true, value: committed.value } : stored;
  // Which of two different limits the person meant cannot be known.
  const difference = firstDifference(committed.value, { ...stored.value, clone: committed.value.clone });
  return difference === null ? { ok: true, value: committed.value } : { ok: false, reason: 'profile-conflict', detail: difference };
}

/**
 * Find and read the profile of the repository a checkout belongs to.
 *
 * @param checkout - Any checkout of the repository, not only the factory's clone.
 * @param env - The environment, which decides the user's state root and nothing else.
 * @returns The profile with its paths and identity, or a refusal by name. A settings file in the
 *   clone's HEAD commit and another one in the state folder have to say the same, else it is
 *   `profile-conflict` with the first field that differs.
 */
export function loadProfile(checkout: string, env: NodeJS.ProcessEnv = process.env): Result<LoadedProfile> {
  const identity = originIdentity(checkout, env);
  if (identity === null) return { ok: false, reason: 'repository-unknown', detail: `${checkout} has no origin remote that names an owner and a name` };

  const root = join(userStateRoot({ stateRoot: null }, { ...env, [PINNED_STATE_ROOT_ENV]: undefined }), 'factory', identity);
  if (!VALUE_PATTERN.test(root)) return { ok: false, reason: 'state-path-unsafe', detail: root };
  const paths = factoryPaths(root);

  const profile = settledProfile(paths, identity, env);
  if (!profile.ok) return profile;
  const named = `${profile.value.repository.owner}/${profile.value.repository.name}`;
  if (named.toLowerCase() !== identity) return { ok: false, reason: 'repository-mismatch', detail: `the profile names ${named} and the origin remote ${identity}` };
  // A bot can edit every file of the clone, so the profile and the other records may not lie in it.
  if (holds(profile.value.clone, root)) return { ok: false, reason: 'field-invalid', detail: 'clone' };
  return { ok: true, value: { profile: profile.value, paths, identity } };
}

// ───────────────────────────────────────────────────────────────────
// 5. SECRETS
// ───────────────────────────────────────────────────────────────────

/**
 * Refuse a profile that names a secret whose value lies in a file, where a
 * sandboxed bot can read it. Reads the vault's index and never a value. A
 * name with no row passes, because the profile is checked before the secrets
 * are stored.
 *
 * @param loaded - The profile and its bots state root.
 * @param list - Lists the rows of the vault, so a caller with a vault of its own passes that one.
 * @returns Null, `secret-in-file` with the name, or why the index cannot be read.
 */
export function refuseFileSecrets(loaded: LoadedProfile, list: typeof listSecrets = listSecrets): Result<null> {
  const rows = list(loaded.paths.botsState, loaded.identity);
  if (!rows.ok) return rows;
  const { identity, trackers, design } = loaded.profile;
  const names = [identity.keySecret, design?.tokenSecret, ...trackers.map((tracker) => tracker.tokenSecret)];
  const inFile = rows.value.find((row) => row.backend === 'file' && names.includes(row.name));
  return inFile === undefined ? { ok: true, value: null } : { ok: false, reason: 'secret-in-file', detail: inFile.name };
}

// ───────────────────────────────────────────────────────────────────
// 6. CHECK
// ───────────────────────────────────────────────────────────────────

/** Everything the `check` verb asks: the profile is found, correct and names no secret in a file. */
export function checkProfile(checkout: string, env: NodeJS.ProcessEnv = process.env): Result<LoadedProfile> {
  const loaded = loadProfile(checkout, env);
  if (!loaded.ok) return loaded;
  const secrets = refuseFileSecrets(loaded.value);
  return secrets.ok ? loaded : secrets;
}

/** One `<dotted name>: <value>` line for each value of a profile. */
export function profileLines(value: unknown, at = ''): string[] {
  const isBlock = typeof value === 'object' && value !== null;
  const isLeaf = !isBlock || Object.keys(value).length === 0 || (Array.isArray(value) && typeof value[0] !== 'object');
  if (isLeaf) return [`${at}: ${typeof value === 'string' ? value : JSON.stringify(value)}`];
  return Object.entries(value).flatMap(([key, entry]) => profileLines(entry, entryName(value, at, key)));
}

// ───────────────────────────────────────────────────────────────────
// 7. APPROVAL
// ───────────────────────────────────────────────────────────────────

/** Where the last approval of the settings is recorded. */
export const profileApprovalFile = (paths: FactoryPaths): string => join(paths.root, 'profile-approval.json');

/** The last approval of the settings, or null. A damaged record approves nothing. */
export function readProfileApproval(paths: FactoryPaths): ProfileApproval | null {
  const read = readFactoryJson(profileApprovalFile(paths));
  const approval = (read.ok ? read.value : null) as Partial<ProfileApproval> | null;
  if (approval?.version !== 1 || typeof approval.approvedAt !== 'string' || typeof approval.text !== 'string') return null;
  return approval.digest === digestOf(Buffer.from(approval.text)) ? (approval as ProfileApproval) : null;
}

/** The settings of a text line by line with every default filled in, or null when it is no profile. */
export function settingLines(text: string, clone: string): string[] | null {
  try {
    const parsed = parseProfile(JSON.parse(text), clone);
    return parsed.ok ? profileLines(parsed.value) : null;
  } catch {
    return null;
  }
}

/**
 * Ask whether a person approved the settings file as the clone's HEAD commit
 * holds it. Its commands run as code, so none may start before that. The
 * profile in the state folder needs no approval, because only its owner can
 * write it.
 *
 * @param loaded - The profile whose commands are about to run. It has to be
 *   the one that holds now, because the clone can have moved since it was read.
 * @returns Null, `profile-unapproved` with what to do, or why the commit
 *   cannot be read.
 */
export function profileApproved({ profile, paths, identity }: LoadedProfile, env: NodeJS.ProcessEnv = process.env): Result<null> {
  const text = readCommittedProfile(paths, identity, env);
  if (!text.ok) return text;
  if (text.value !== null && readProfileApproval(paths)?.digest !== digestOf(Buffer.from(text.value))) {
    return { ok: false, reason: 'profile-unapproved', detail: `read and approve ${COMMITTED_PROFILE} with factory.cjs approve --profile` };
  }
  const stored = readFactoryJson(paths.profile);
  const current = settingLines(text.value ?? (stored.ok ? JSON.stringify(stored.value) : ''), paths.clone);
  // A commit that went back to approved settings says nothing about the ones the caller read before that.
  if (current?.join('\n') === profileLines(profile).join('\n')) return { ok: true, value: null };
  return { ok: false, reason: 'profile-unapproved', detail: 'the settings changed after they were read, so the next cycle has to read them again' };
}
