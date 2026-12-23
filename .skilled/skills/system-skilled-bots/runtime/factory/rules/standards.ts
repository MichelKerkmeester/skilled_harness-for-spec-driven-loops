// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Standards Rule
// ───────────────────────────────────────────────────────────────────
//
// Which rule file of sk-code is compared with which code today, and what the
// bot's answer is worth. Both read the commit the run started from and never
// the files a bot left behind. Which file a rule governs is decided by
// sk-code's own code, taken from the installed copy, so a repository supplies
// declarations and no program. One wrong finding refuses the whole answer,
// because the code fix rests on the same judgement.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, posix, sep } from 'node:path';

import { gitPins } from '../../lib/pull-request.js';
import { isProtectedPath } from '../diff-guard.js';
import { canQuoteRule, ruleIssueKey, ruleKeyIn } from '../outgoing-text.js';

import type { Result } from '../../lib/repo-config.js';
import type { Issue } from '../github-client.js';
import type { StandardsReport, WorkItem } from '../records.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

const VERDICTS = ['code-drift', 'rule-outdated', 'unclear'] as const;
const BASES = ['broken', 'contradiction', 'practice'] as const;
const MISSING_KINDS = ['path', 'script', 'flag'] as const;

/** One line of code that shows a finding, counted in the file as the checked commit holds it. */
export interface StandardsEvidence {
  path: string;
  line: number;
  shows: string;
}

/** One mismatch between a rule and the code. The optional fields depend on the verdict and the basis. */
export interface StandardsFinding {
  verdict: (typeof VERDICTS)[number];
  title: string;
  ruleFile: string;
  ruleText: string;
  evidence: StandardsEvidence[];
  why: string;
  /** Whether the run repaired it. Only a `code-drift` finding can be fixed. */
  fixed?: boolean;
  basis?: (typeof BASES)[number];
  proposedText?: string;
  /** What a `broken` rule names and the repository does not hold. `in` is the script of a flag. */
  missing?: { kind: (typeof MISSING_KINDS)[number]; value: string; in?: string };
  /** The rule that a `contradiction` cannot hold together with. */
  otherRule?: { file: string; text: string };
}

export interface StandardsAnswer {
  findings: StandardsFinding[];
  notJudged: string[];
}

/** The last check of one rule file. `commit` and `ruleBlob` are those of the last usable answer. */
export interface StandardsEntry {
  at: string;
  commit: string | null;
  /** SHA-256 of the rule file's text. */
  ruleBlob: string | null;
  word: string;
  /** How many governed files the present round has passed. */
  looked: number;
  governed: number;
  /** Where in the sorted governed files the next check goes on. */
  offset: number;
  pending: StandardsFinding[];
}

/** The content of `standards.json`. */
export interface StandardsState {
  version: 1;
  rules: Record<string, StandardsEntry>;
}

/** What the bot reads as `rule.json`. */
export interface StandardsInput {
  mode: string;
  ruleFile: string;
  files: string[];
  pending: StandardsFinding[];
  sinceCommit: string | null;
  today: string;
}

/** One check to start. */
export interface StandardsCheck {
  itemId: string;
  commit: string;
  ruleBlob: string;
  input: StandardsInput;
  /** Every file the rule governs, sorted. */
  governed: string[];
  /** The values of the entry once this check ends with a usable answer. */
  looked: number;
  offset: number;
}

export interface SkippedRule {
  ruleFile: string;
  reason: 'governs-nothing' | 'rule-file-missing';
}

export type StandardsChoice =
  | { kind: 'check'; check: StandardsCheck; skipped: SkippedRule[] }
  | {
    kind: 'skip';
    reason: 'pull-query-failed' | 'standards-open' | 'registry-unreadable' | 'nothing-due';
    skipped: SkippedRule[];
    detail?: string;
  };

/** Where a commit is read. `env` is the environment the factory runs its git commands with. */
export interface CommitPlace {
  repository: string;
  env: NodeJS.ProcessEnv;
  commit: string;
}

export interface StandardsChoiceInput extends CommitPlace {
  /** A folder of the factory outside the repository. Code is written there for the length of the choice. */
  scratchRoot: string;
  /** The bot's profile entry. It counts only in a repository that does not vendor Skilled. */
  ruleChanges: boolean;
  /** `yyyy-mm-dd` */
  today: string;
  items: ReadonlyArray<Pick<WorkItem, 'id' | 'state' | 'pullRequest'>>;
  /** The numbers of the open pull requests, or why they could not be read. */
  openPullRequests: Result<readonly number[]>;
  state: StandardsState;
}

/** What decides which findings become issues now. */
export interface IssueRoom extends CommitPlace {
  /** Every issue the factory's App wrote, open and closed, or why they could not be listed. */
  issues: Result<ReadonlyArray<Pick<Issue, 'body' | 'state'>>>;
  /** The profile's `protectedPaths`. */
  protectedPaths: readonly string[];
}

const SOURCE_FOLDER = '.skilled/';
const SKILLS = `${SOURCE_FOLDER}skills/`;
const HUB = `${SKILLS}sk-code/`;
const REGISTRY = `${HUB}mode-registry.json`;
/** The rows that hold on every surface. They name a file of any skill as `hub:<skill>/<path>`. */
const DEFAULTS = `${HUB}sk-code-quality/assets/quality-defaults.json`;
const DEFAULTS_MODE = 'sk-code-quality';
const SHARED = `${HUB}shared/`;
/** Where the files of the hub's own surface can lie, beside the ones a link reaches. */
const HUB_CODE = [SOURCE_FOLDER, '.opencode/plugins/'];
/** In a repository that vendors Skilled these hold its code or mirrors of it, so they are not that repository's to fix. */
const VENDORED = [SOURCE_FOLDER, '.agents/', '.claude/', '.codex/', '.opencode/', '.pi/', '.vibe/'];

const ITEM_PREFIX = 'rules-';
const REST_DAYS = 7;
const FILES_MAX = 40;
/** The other places belong to the rotation, so a busy repository cannot fill a check with changed files alone. */
const CHANGED_MAX = 20;
const PRACTICE_FILES = 5;
/** So that one check, or a month of them, does not bury the person who has to answer. */
const RUN_ISSUES_MAX = 3;
const OPEN_ISSUES_MAX = 5;

const GIT_TIMEOUT_MS = 120_000;
// The listing of a repository with very many files needs room. Node's own limit is 1 MiB.
const OUTPUT_MAX = 256 * 1024 * 1024;
const BATCH_BYTES = 64 * 1024 * 1024;
/** Larger files are not read by the checklist code either. */
const FILE_BYTES_MAX = 2 * 1024 * 1024;
const TREE_FOLDER = 'standards-tree';

const COMMIT_ID = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const TEXT_DIGEST = /^[0-9a-f]{64}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TREE_ROW = /^(\d+) \w+ ([0-9a-f]+) +(\d+|-)\t([\s\S]*)$/;

type Check = (value: unknown) => boolean;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isWord = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const isCount: Check = (value) => Number.isSafeInteger(value) && (value as number) >= 0;
const oneOf = (words: readonly unknown[]): Check => (value) => words.includes(value);
const orNull = (check: Check): Check => (value) => value === null || check(value);
const isWordList: Check = (value) => Array.isArray(value) && value.length > 0 && value.every(isWord);
const isBelow = (path: string, folders: readonly string[]): boolean => folders.some((folder) => path.startsWith(folder));

// ───────────────────────────────────────────────────────────────────
// 2. COMMIT
// ───────────────────────────────────────────────────────────────────

/** Git or the declarations could not be read. The exported functions turn it into a reason. */
class ReadFailure extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReadFailure';
  }
}

interface TreeFile {
  oid: string;
  size: number;
}

/** One commit, with the linked Skilled tree of a repository that commits none. */
interface Snapshot {
  place: CommitPlace;
  files: ReadonlyMap<string, TreeFile>;
  /** Every path of the commit, links and submodules with it. */
  names: readonly string[];
  linkedRoot: string | null;
}

function git(place: CommitPlace, args: readonly string[], input?: string): { status: number | null; stdout: Buffer; words: string } {
  const run = spawnSync('git', ['-C', place.repository, ...gitPins(), ...args], {
    env: { ...place.env, GIT_NO_REPLACE_OBJECTS: '1' }, input, timeout: GIT_TIMEOUT_MS, maxBuffer: OUTPUT_MAX,
  });
  const words = run.error?.message ?? (run.stderr.toString('utf8').trim().split('\n')[0] || `git ended with ${String(run.status ?? run.signal)}`);
  // A cut or timed out run can hold status 0 or 1, which would read as a true answer.
  return { status: run.error === undefined ? run.status : null, stdout: run.stdout, words: `git ${args[0]}: ${words}` };
}

/** Run git and refuse any exit status that is not in `accepted`. */
function gitOrFail(place: CommitPlace, args: readonly string[], input?: string, accepted: readonly number[] = [0]): Buffer {
  const run = git(place, args, input);
  if (run.status === null || !accepted.includes(run.status)) throw new ReadFailure(run.words);
  return run.stdout;
}

const splitNul = (bytes: Buffer): string[] => bytes.toString('utf8').split('\0').filter((part) => part !== '');

function linkTarget(repository: string): string | null {
  const link = join(repository, SOURCE_FOLDER.slice(0, -1));
  // A real folder that the commit does not hold was left there by a run and is not believed.
  if (lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink() !== true || !existsSync(link)) return null;
  return realpathSync(link);
}

function readSnapshot(place: CommitPlace): Snapshot {
  const files = new Map<string, TreeFile>();
  const names: string[] = [];
  for (const row of splitNul(gitOrFail(place, ['ls-tree', '-r', '-z', '-l', '--full-tree', place.commit]))) {
    const [, mode, oid, size, path] = TREE_ROW.exec(row) ?? [];
    if (mode === undefined || oid === undefined || path === undefined) throw new ReadFailure('git ls-tree: a row of unknown form');
    names.push(path);
    if (mode.startsWith('100')) files.set(path, { oid, size: Number(size) });
  }
  const isCommitted = names.some((name) => name.startsWith(SOURCE_FOLDER));
  return { place, files, names, linkedRoot: isCommitted ? null : linkTarget(place.repository) };
}

/** The text of a regular file of the commit or of the linked Skilled tree, or null. */
function readText(snapshot: Snapshot, path: string): string | null {
  const file = snapshot.files.get(path);
  if (file !== undefined) return gitOrFail(snapshot.place, ['cat-file', 'blob', file.oid]).toString('utf8');
  if (snapshot.linkedRoot === null || !path.startsWith(SOURCE_FOLDER) || posix.normalize(path) !== path) return null;
  const target = join(snapshot.linkedRoot, path.slice(SOURCE_FOLDER.length));
  // The bot can choose the path, and a stat throws on one that no file system takes.
  if (!existsSync(target) || !statSync(target).isFile()) return null;
  return realpathSync(target).startsWith(snapshot.linkedRoot + sep) ? readFileSync(target, 'utf8') : null;
}

/** Write files of the commit below a folder. Read raw, because a checkout would run the filters of the config. */
function writeCommitted(snapshot: Snapshot, paths: readonly string[], folder: string): void {
  let batch: Array<[string, TreeFile]> = [];
  let bytes = 0;
  const flush = (): void => {
    const output = gitOrFail(snapshot.place, ['cat-file', '--batch'], batch.map(([, { oid }]) => `${oid}\n`).join(''));
    let at = 0;
    for (const [path, { size }] of batch) {
      const start = output.indexOf('\n', at) + 1;
      const target = join(folder, path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, output.subarray(start, start + size));
      at = start + size + 1;
    }
    batch = [];
    bytes = 0;
  };
  for (const path of paths) {
    const file = snapshot.files.get(path);
    if (file === undefined) continue;
    batch.push([path, file]);
    bytes += file.size;
    if (bytes > BATCH_BYTES) flush();
  }
  if (batch.length > 0) flush();
}

// ───────────────────────────────────────────────────────────────────
// 3. REGISTRY
// ───────────────────────────────────────────────────────────────────

interface Row {
  file: string;
  paths?: string[];
  extensions?: string[];
  contentMarkers?: string[];
}

/** A row of the default seat. `hubRepo` limits it to the repository that Skilled is developed in. */
interface DefaultRow extends Row {
  hubRepo?: boolean;
}

/** One rule file with what the registry says about it. */
interface RuleFile {
  ruleFile: string;
  mode: string;
  /** The folder a workflow mode's own file governs, or null for a file that rows select code for. */
  packet: string | null;
  rows: SelectorRow[];
}

interface SelectorRow {
  row: Row;
  /** Whether it belongs to the surface of the hub's own code. */
  isHubSurface: boolean;
  /** Whether the path alone decides, so the file's content is not needed. */
  isByPath: boolean;
}

interface Registry {
  rules: RuleFile[];
  /** The default rows as the hub's own resolution takes them. */
  defaults: Row[];
}

const isRow = (value: unknown): value is Row =>
  isObject(value) && isWord(value.file) && value.file.endsWith('.md') && !value.file.startsWith('/')
  && posix.normalize(value.file) === value.file && !value.file.startsWith('../')
  && ['paths', 'extensions', 'contentMarkers'].every((key) => value[key] === undefined || isWordList(value[key]));

function readDeclaration(snapshot: Snapshot, path: string): unknown {
  const text = readText(snapshot, path);
  if (text === null) throw new ReadFailure(`${path} is missing`);
  try {
    return JSON.parse(text);
  } catch {
    throw new ReadFailure(`${path} is not JSON`);
  }
}

function readDefaultRows(snapshot: Snapshot, isOwnRules: boolean): Row[] {
  const declared = readDeclaration(snapshot, DEFAULTS);
  const rows = isObject(declared) ? declared.checklists : undefined;
  const isDefaultRow = (row: unknown): row is DefaultRow =>
    isObject(row) && isWord(row.file) && row.file.startsWith('hub:') && isRow({ ...row, file: row.file.slice('hub:'.length) });
  if (!Array.isArray(rows) || !rows.every(isDefaultRow)) throw new ReadFailure(`${DEFAULTS}: checklists`);
  // The limit is settled here and taken off the row, because the hub would test it
  // against the folder the commit is written to and not against the repository.
  return rows.filter(({ hubRepo }) => isOwnRules || hubRepo !== true).map(({ hubRepo: _hubRepo, ...row }) => row);
}

function readRegistry(snapshot: Snapshot, isOwnRules: boolean): Registry {
  const registry = readDeclaration(snapshot, REGISTRY);
  if (!isObject(registry) || !Array.isArray(registry.modes)) throw new ReadFailure(`${REGISTRY}: modes`);

  const rules = new Map<string, RuleFile>();
  const workflows: RuleFile[] = [];
  const addRow = (target: Map<string, RuleFile>, ruleFile: string, mode: string, row: SelectorRow): void => {
    const rule = target.get(ruleFile) ?? { ruleFile, mode, packet: null, rows: [] };
    rule.rows.push(row);
    target.set(ruleFile, rule);
  };
  for (const [index, mode] of registry.modes.entries()) {
    const place = `${REGISTRY}: modes[${index}]`;
    if (!isObject(mode) || !isWord(mode.workflowMode)) throw new ReadFailure(place);
    if (isOwnRules && mode.packetKind === 'workflow') {
      if (!isWord(mode.packet) || !/^[\w-]+$/.test(mode.packet)) throw new ReadFailure(`${place}.packet`);
      const packet = `${HUB}${mode.packet}/`;
      workflows.push({ ruleFile: `${packet}SKILL.md`, mode: mode.workflowMode, packet, rows: [] });
    }
    if (mode.quality === undefined) continue;
    const rows = isObject(mode.quality) ? mode.quality.checklists : undefined;
    if (!Array.isArray(rows) || !rows.every(isRow)) throw new ReadFailure(`${place}.quality.checklists`);
    const isHubSurface = isObject(mode.surfaceDetection) && mode.surfaceDetection.role === 'fallback';
    for (const row of rows) addRow(rules, `${HUB}${row.file}`, mode.workflowMode, { row, isHubSurface, isByPath: false });
  }

  const defaults = readDefaultRows(snapshot, isOwnRules);
  const defaultRules = new Map<string, RuleFile>();
  for (const row of defaults) {
    const ruleFile = `${SKILLS}${row.file.slice('hub:'.length)}`;
    // A file that the registry names too stays one rule file, with the rows of both.
    const isByPath = row.paths !== undefined && row.extensions === undefined && row.contentMarkers === undefined;
    addRow(rules.has(ruleFile) ? rules : defaultRules, ruleFile, DEFAULTS_MODE, { row, isHubSurface: false, isByPath });
  }
  return { rules: [...rules.values(), ...workflows, ...defaultRules.values()], defaults };
}

// ───────────────────────────────────────────────────────────────────
// 4. GOVERNED CODE
// ───────────────────────────────────────────────────────────────────

/** What sk-code records of one file. */
interface FileFacts {
  rel: string;
  /** Why the file was not read, `no comment family` when it was read and only its comments cannot be checked. */
  unchecked: string | null;
  labels: string[];
}

interface ChecklistModules {
  buildContext: (options: object, cwd: string, env: NodeJS.ProcessEnv) => { declHub: string; merged: object };
  fileFacts: (file: object, context: object) => FileFacts;
  fileLabels: (facts: FileFacts, surfaces: readonly unknown[]) => string[];
  authored: (facts: FileFacts) => boolean;
  declaredSurfaces: (hub: string) => unknown[];
  resolveChecklists: (files: readonly FileFacts[], context: object) => { checklists: Array<{ file: string; files: string[] }> };
  matchesGlob: (globs: readonly string[], path: string) => boolean;
}

const requireModule = createRequire(import.meta.url);

function loadChecklistModules(): ChecklistModules {
  const load = (name: string): object => requireModule(`../../../../sk-code/sk-code-quality/scripts/lib/${name}.cjs`) as object;
  return { ...load('gate-core'), ...load('gate-context'), ...load('gate-files'), ...load('gate-checklists') } as ChecklistModules;
}

/** Whether the repository keeps Skilled as a dependency. One whose settings cannot be read counts as such. */
function isVendoring(repository: string): boolean {
  const { isHostRepository } = requireModule('../../../../system-spec-kit/runtime/cli/retrieval/lib/host-index.mjs') as {
    isHostRepository: (root: string) => boolean;
  };
  try {
    return isHostRepository(repository);
  } catch {
    return true;
  }
}

/** Whether the coding rules are developed in this repository, so that a person can approve a change to one here. */
export function hasOwnRules(input: { repository: string; ruleChanges: boolean }): boolean {
  return input.ruleChanges && !isVendoring(input.repository);
}

/** The text files of the commit with a line that fits a pattern. Status 1 is git's word for no such file. */
function filesWithLine(snapshot: Snapshot, pattern: string): Set<string> {
  const { commit } = snapshot.place;
  const found = gitOrFail(snapshot.place, ['grep', '-I', '-l', '-z', '--full-name', '-e', pattern, commit], undefined, [0, 1]);
  return new Set(splitNul(found).map((name) => name.slice(commit.length + 1)));
}

/**
 * The files a rule could govern, by the cheap half of the test. A file whose
 * content sk-code has to see is written out first, and a repository can hold
 * far more files than any such rule reaches. A row that selects by path alone
 * can reach every file, so those files are named and not written.
 */
function candidatesOf(
  snapshot: Snapshot, rules: readonly RuleFile[], leftOut: readonly string[], modules: ChecklistModules,
): { written: string[]; named: string[] } {
  const paths = [...snapshot.files].filter(([path, { size }]) => size <= FILE_BYTES_MAX && !isBelow(path, leftOut)).map(([path]) => path);
  // A program can name its language in its first line, so its extension does not rule it out.
  const programs = filesWithLine(snapshot, '^#!');
  const written = paths.filter((path) => rules.some((rule) => {
    if (rule.packet !== null) return path.startsWith(rule.packet);
    return rule.rows.some(({ row, isHubSurface, isByPath }) =>
      !isByPath && (!isHubSurface || isBelow(path, HUB_CODE))
      && (row.paths === undefined || modules.matchesGlob(row.paths, path))
      && (row.extensions === undefined || programs.has(path)
        || row.extensions.some((extension) => extension.toLowerCase() === posix.extname(path).toLowerCase())));
  }));

  const globs = rules.flatMap(({ rows }) => rows.flatMap(({ row, isByPath }) => (isByPath ? row.paths ?? [] : [])));
  if (globs.length === 0) return { written, named: [] };
  const isWritten = new Set(written);
  // Git tells text from binary here, because sk-code cannot look into a file that is not written.
  const texts = filesWithLine(snapshot, '');
  return { written, named: paths.filter((path) => !isWritten.has(path) && texts.has(path) && modules.matchesGlob(globs, path)) };
}

/** The sorted files each rule file governs, as sk-code's own resolution lists them. */
function governedFiles(
  snapshot: Snapshot, { rules, defaults }: Registry, leftOut: readonly string[], scratchRoot: string,
): Map<string, string[]> {
  const modules = loadChecklistModules();
  const { written, named } = candidatesOf(snapshot, rules, leftOut, modules);
  const parent = join(scratchRoot, TREE_FOLDER);
  rmSync(parent, { recursive: true, force: true });
  mkdirSync(parent, { recursive: true });
  try {
    // A fresh name each time, because sk-code remembers the surfaces of a hub by its path.
    const folder = mkdtempSync(join(parent, 'tree-'));
    writeCommitted(snapshot, [REGISTRY, ...written], folder);
    const hub = snapshot.linkedRoot === null ? join(folder, HUB) : join(snapshot.linkedRoot, HUB.slice(SOURCE_FOLDER.length));
    const context = modules.buildContext(
      { scope: 'explain', timeoutSec: GIT_TIMEOUT_MS / 1000 }, snapshot.place.repository, { ...snapshot.place.env, SK_CODE_QUALITY_HUB_ROOT: hub },
    );
    const surfaces = modules.declaredSurfaces(context.declHub);
    const factsOf = (paths: readonly string[], ...unchecked: Array<string | null>): FileFacts[] => paths
      .map((rel) => modules.fileFacts({ rel, abs: join(folder, rel), changed: new Set() }, context))
      .filter((facts) => modules.authored(facts) && unchecked.includes(facts.unchecked));
    // A named file is not on the disk, and sk-code says so after its tests by path.
    const read = [...factsOf(written, null, 'no comment family'), ...factsOf(named, 'unreadable')];
    for (const facts of read) facts.labels = modules.fileLabels(facts, surfaces);
    // The installed copy and the repository's own config fill this list otherwise, and neither is asked here.
    const resolution = modules.resolveChecklists(read, { ...context, merged: { ...context.merged, checklists: defaults } });
    const listed = new Map(resolution.checklists.map(({ file, files }) => [file, files]));
    return new Map(rules.map(({ ruleFile, packet }) => {
      const files = packet === null
        ? listed.get(`hub:${ruleFile.slice(SKILLS.length)}`) ?? []
        : read.map(({ rel }) => rel).filter((rel) => rel.startsWith(packet));
      // A rule file is held against code and not against itself.
      return [ruleFile, files.filter((file) => file !== ruleFile).sort()];
    }));
  } catch (error: unknown) {
    // The hub names what it cannot read by a code, such as a config with a wrong field.
    if (error instanceof Error && 'code' in error) throw new ReadFailure(error.message);
    throw error;
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
}

// ───────────────────────────────────────────────────────────────────
// 5. CHOICE
// ───────────────────────────────────────────────────────────────────

const daysBetween = (from: string, to: string): number => (Date.parse(to) - Date.parse(from)) / 86_400_000;
const digestOf = (text: string): string => createHash('sha256').update(text).digest('hex');

/** The paths that changed since a commit, or null when that commit is gone, as after a rewritten history. */
function changedSince(place: CommitPlace, since: string): Set<string> | null {
  const run = git(place, ['diff', '--name-only', '-z', '--no-renames', '--no-ext-diff', since, place.commit, '--']);
  return run.status === 0 ? new Set(splitNul(run.stdout)) : null;
}

/** The check of one rule file, or null when nothing is left to do for it. */
function planCheck(input: StandardsChoiceInput, rule: RuleFile, ruleText: string, governed: string[]): StandardsCheck | null {
  const entry = input.state.rules[rule.ruleFile];
  const since = entry?.commit ?? null;
  const changes = since === null ? null : changedSince(input, since);
  const changed = changes === null ? [] : governed.filter((path) => changes.has(path));
  const ruleBlob = digestOf(ruleText);
  const isSameWork = entry !== undefined && changes !== null && entry.ruleBlob === ruleBlob;
  if (isSameWork && changed.length === 0 && entry.looked >= governed.length && entry.pending.length === 0) return null;

  const files = changed.slice(0, CHANGED_MAX);
  const start = entry?.offset ?? 0;
  let passed = 0;
  while (passed < governed.length && files.length < FILES_MAX) {
    const path = governed[(start + passed) % governed.length] as string;
    if (!files.includes(path)) files.push(path);
    passed += 1;
  }
  // A changed file with no place in this check is only seen by a new round. So is one
  // that a shorter or longer list moved past the offset.
  const goesOn = isSameWork && entry.governed === governed.length && changed.every((path) => files.includes(path));
  // One that was given back goes first, also on a later day, or it would wait in the queue for good.
  const waiting = input.items.find(({ id, state }) => id.startsWith(ITEM_PREFIX) && state === 'queued');
  return {
    itemId: waiting?.id ?? `${ITEM_PREFIX}${input.today}`,
    commit: input.commit,
    ruleBlob,
    input: {
      mode: rule.mode, ruleFile: rule.ruleFile, files, pending: entry?.pending ?? [],
      sinceCommit: changes === null ? null : since, today: input.today,
    },
    governed,
    looked: Math.min(governed.length, (goesOn ? entry.looked : 0) + passed),
    offset: (start + passed) % governed.length,
  };
}

function chooseFromCommit(input: StandardsChoiceInput): StandardsChoice {
  const snapshot = readSnapshot(input);
  const isOwnRules = hasOwnRules(input);
  const lastCheck = (rule: RuleFile): string => input.state.rules[rule.ruleFile]?.at ?? '';
  // The sort is stable, so files that were never checked stay in registry order.
  const registry = readRegistry(snapshot, isOwnRules);
  const due = registry.rules
    .filter((rule) => lastCheck(rule) === '' || daysBetween(lastCheck(rule), input.today) >= REST_DAYS)
    .sort((a, b) => (lastCheck(a) < lastCheck(b) ? -1 : Number(lastCheck(a) > lastCheck(b))));
  const texts = new Map(due.map(({ ruleFile }) => [ruleFile, readText(snapshot, ruleFile)]));
  const readable = due.filter(({ ruleFile }) => texts.get(ruleFile) !== null);
  const governed = readable.length === 0 ? new Map<string, string[]>()
    : governedFiles(snapshot, { ...registry, rules: readable }, isOwnRules ? [] : VENDORED, input.scratchRoot);

  const skipped = due.flatMap(({ ruleFile }): SkippedRule[] => {
    if (texts.get(ruleFile) === null) return [{ ruleFile, reason: 'rule-file-missing' }];
    return governed.get(ruleFile)?.length === 0 ? [{ ruleFile, reason: 'governs-nothing' }] : [];
  });
  for (const rule of readable) {
    const files = governed.get(rule.ruleFile) ?? [];
    const check = files.length === 0 ? null : planCheck(input, rule, texts.get(rule.ruleFile) ?? '', files);
    if (check !== null) return { kind: 'check', check, skipped };
  }
  return { kind: 'skip', reason: 'nothing-due', skipped };
}

/**
 * Choose the rule file of today and the code files to hold against it.
 *
 * @returns The check to start, or why none starts. `skipped` names the due rule
 *   files that govern no file or that the commit does not hold.
 */
export function chooseStandardsCheck(input: StandardsChoiceInput): StandardsChoice {
  const { openPullRequests } = input;
  if (!openPullRequests.ok) return { kind: 'skip', reason: 'pull-query-failed', skipped: [], detail: openPullRequests.reason };
  const checks = input.items.filter(({ id }) => id.startsWith(ITEM_PREFIX));
  if (checks.some(({ pullRequest }) => pullRequest !== null && openPullRequests.value.includes(pullRequest))) {
    return { kind: 'skip', reason: 'standards-open', skipped: [] };
  }
  // An item back in the queue never ran, so it is still to be checked. One of an earlier day can have been checked today.
  const isRecordedToday = Object.values(input.state.rules).some(({ at }) => at === input.today);
  const isMadeToday = checks.some(({ id, state }) => state !== 'queued' && (isRecordedToday || id === `${ITEM_PREFIX}${input.today}`));
  if (isMadeToday) return { kind: 'skip', reason: 'nothing-due', skipped: [] };
  try {
    return chooseFromCommit(input);
  } catch (error: unknown) {
    if (error instanceof ReadFailure) return { kind: 'skip', reason: 'registry-unreadable', skipped: [], detail: error.message };
    throw error;
  }
}

/**
 * Write the end of a check into the state.
 *
 * An answer that was not usable moves the date alone, so the file goes to the
 * back of the line and keeps all it still has to do.
 *
 * @param outcome - The ending word, whether the answer was usable and what a
 *   usable one leaves to do.
 * @returns A new state. The given one is not changed.
 */
export function recordStandardsCheck(
  state: StandardsState,
  check: StandardsCheck,
  outcome: { word: string; isUsable: boolean; pending: StandardsFinding[] },
): StandardsState {
  const { ruleFile, today } = check.input;
  const before = state.rules[ruleFile];
  const governed = check.governed.length;
  const entry: StandardsEntry = outcome.isUsable
    ? { at: today, commit: check.commit, ruleBlob: check.ruleBlob, word: outcome.word, looked: check.looked, governed, offset: check.offset, pending: outcome.pending }
    : {
      at: today, commit: before?.commit ?? null, ruleBlob: before?.ruleBlob ?? null, word: outcome.word,
      // The new number of files hides from the next choice that the list changed, so the round starts again here.
      looked: before?.governed === governed ? before.looked : 0, governed, offset: before?.offset ?? 0, pending: before?.pending ?? [],
    };
  return { version: 1, rules: { ...state.rules, [ruleFile]: entry } };
}

const ENTRY_CHECKS: Record<keyof StandardsEntry, Check> = {
  at: (value) => typeof value === 'string' && DAY.test(value) && !Number.isNaN(Date.parse(value)),
  commit: orNull((value) => typeof value === 'string' && COMMIT_ID.test(value)),
  ruleBlob: orNull((value) => typeof value === 'string' && TEXT_DIGEST.test(value)),
  word: isWord,
  looked: isCount,
  governed: isCount,
  offset: isCount,
  pending: (value) => Array.isArray(value) && value.every((finding) => findingFault(finding, '') === null),
};

/** Read the content of `standards.json`, or refuse it as `standards-invalid` with the place that is wrong. */
export function parseStandardsState(raw: unknown): Result<StandardsState> {
  const refuse = (detail: string): Result<StandardsState> => ({ ok: false, reason: 'standards-invalid', detail });
  if (!isObject(raw)) return refuse('record');
  if (raw.version !== 1) return refuse('version');
  if (!isObject(raw.rules)) return refuse('rules');
  for (const [ruleFile, entry] of Object.entries(raw.rules)) {
    if (!isObject(entry)) return refuse(ruleFile);
    for (const [key, check] of Object.entries(ENTRY_CHECKS)) {
      if (!check(entry[key])) return refuse(`${ruleFile}.${key}`);
    }
  }
  return { ok: true, value: raw as unknown as StandardsState };
}

// ───────────────────────────────────────────────────────────────────
// 6. ANSWER FORM
// ───────────────────────────────────────────────────────────────────

const FINDING_KEYS: ReadonlyArray<keyof StandardsFinding> = [
  'verdict', 'title', 'ruleFile', 'ruleText', 'evidence', 'why', 'fixed', 'basis', 'proposedText', 'missing', 'otherRule',
];

const onlyKeys = (value: Record<string, unknown>, keys: readonly string[]): boolean => Object.keys(value).every((key) => keys.includes(key));
const flat = (text: string): string => text.replace(/\s+/g, ' ').trim();

const isEvidence: Check = (value) =>
  isObject(value) && isWord(value.path) && isCount(value.line) && value.line !== 0 && isWord(value.shows) && onlyKeys(value, ['path', 'line', 'shows']);

const isMissing: Check = (value) =>
  isObject(value) && MISSING_KINDS.some((kind) => kind === value.kind) && isWord(value.value)
  && (value.in === undefined ? value.kind !== 'flag' : isWord(value.in)) && onlyKeys(value, ['kind', 'value', 'in']);

const isOtherRule: Check = (value) => isObject(value) && isWord(value.file) && isWord(value.text) && onlyKeys(value, ['file', 'text']);

/** The first field with a wrong form, or null. An unknown key is not repeated, because the bot chose its text. */
function findingFault(value: unknown, place: string): string | null {
  if (!isObject(value)) return place;
  const { verdict, basis } = value;
  const isOutdated = verdict === 'rule-outdated';
  const checks: Array<[keyof StandardsFinding, boolean]> = [
    ['verdict', oneOf(VERDICTS)(verdict)],
    ['basis', isOutdated ? oneOf(BASES)(basis) : basis === undefined],
    ['title', isWord(value.title) && !/[\r\n]/.test(value.title)],
    ['ruleFile', isWord(value.ruleFile)],
    ['ruleText', isWord(value.ruleText)],
    ['why', isWord(value.why)],
    ['fixed', verdict === 'code-drift' ? typeof value.fixed === 'boolean' : value.fixed === undefined || value.fixed === false],
    ['proposedText', value.proposedText === undefined ? !isOutdated
      : verdict !== 'code-drift' && isWord(value.proposedText) && isWord(value.ruleText) && flat(value.proposedText) !== flat(value.ruleText)],
    ['missing', basis === 'broken' ? isMissing(value.missing) : value.missing === undefined],
    ['otherRule', basis === 'contradiction' ? isOtherRule(value.otherRule) : value.otherRule === undefined],
  ];
  const wrong = checks.find(([, isRight]) => !isRight);
  if (wrong !== undefined) return `${place}.${wrong[0]}`;

  // A broken or contradicted rule is shown by what it names, so code beside it is a choice.
  const needsEvidence = basis !== 'broken' && basis !== 'contradiction';
  const evidence = value.evidence ?? (needsEvidence ? null : []);
  if (!Array.isArray(evidence) || (needsEvidence && evidence.length === 0)) return `${place}.evidence`;
  const at = evidence.findIndex((item) => !isEvidence(item));
  if (at !== -1) return `${place}.evidence[${at}]`;
  return onlyKeys(value, FINDING_KEYS) ? null : `${place}: unknown key`;
}

/** The text of the one JSON block, or null. Without a fence it runs from the first line that opens an object to the last that closes one. */
function readBlock(answer: string): string | null {
  const lines = answer.split(/\r?\n/).map((line) => line.trim());
  const fence = lines.indexOf('```json');
  if (fence !== -1) {
    const end = lines.indexOf('```', fence);
    return end === -1 || lines.lastIndexOf('```json') !== fence ? null : lines.slice(fence + 1, end).join('\n');
  }
  const start = lines.findIndex((line) => line.startsWith('{'));
  return start === -1 ? null : lines.slice(start, lines.map((line) => line.endsWith('}')).lastIndexOf(true) + 1).join('\n');
}

function parseBlock(answer: string): unknown {
  const block = readBlock(answer);
  if (block === null) return null;
  try {
    return JSON.parse(block);
  } catch {
    return null;
  }
}

// ───────────────────────────────────────────────────────────────────
// 7. FINDINGS
// ───────────────────────────────────────────────────────────────────

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Every place a text stands at, with any run of spaces and line ends taken as one. */
function placesOf(text: string, wanted: string): Array<{ start: number; end: number }> {
  // No pattern is built from the wanted text, because a long one is more than a pattern can hold.
  const starts: number[] = [];
  let squeezed = '';
  for (const { 0: part, index } of text.matchAll(/\s+|\S/g)) {
    starts.push(index);
    squeezed += part.trim() === '' ? ' ' : part;
  }
  const needle = flat(wanted);
  const places: Array<{ start: number; end: number }> = [];
  for (let at = squeezed.indexOf(needle); at !== -1; at = squeezed.indexOf(needle, at + needle.length)) {
    places.push({ start: starts[at] ?? 0, end: (starts[at + needle.length - 1] ?? 0) + 1 });
  }
  return places;
}

/** Whether a word stands in a text on its own and not as a part of a longer path or flag. */
const namesWord = (text: string, word: string): boolean => text.includes(word)
  && new RegExp(`(?<![\\w./-])${escaped(word)}(?![\\w/-]|\\.\\w)`).test(text);

/** Whether a rule stands under a heading that holds `P0`, at any level and at any of its places. */
function isUnderP0(text: string, ruleText: string): boolean {
  const headings: Array<{ start: number; level: number; isP0: boolean }> = [];
  let start = 0;
  let isInFence = false;
  for (const line of text.split('\n')) {
    if (/^\s*(?:```|~~~)/.test(line)) isInFence = !isInFence;
    const heading = isInFence ? null : /^ {0,3}(#{1,6})\s+(.*)/.exec(line);
    if (heading !== null) headings.push({ start, level: heading[1]?.length ?? 0, isP0: /\bP0\b/.test(heading[2] ?? '') });
    start += line.length + 1;
  }
  return placesOf(text, ruleText).some((place) => {
    let level = Infinity;
    // Upwards from the rule: only a heading of a higher level than the last one still holds it.
    return headings.filter((heading) => heading.start < place.end).reverse().some((heading) => {
      const holds = heading.start >= place.start || heading.level < level;
      if (heading.start < place.start) level = Math.min(level, heading.level);
      return holds && heading.isP0;
    });
  });
}

/** Whether a file may be named beside the chosen one: of the same mode or skill or shared, and linked from it. */
function isLinkedRule(ruleFile: string, ruleText: string, file: string): boolean {
  const parent = ruleFile.startsWith(HUB) ? HUB : SKILLS;
  const mode = `${parent}${ruleFile.slice(parent.length).split('/')[0] ?? ''}/`;
  if (!isBelow(file, [mode, SHARED])) return false;
  return [...ruleText.matchAll(/\]\(<?([^)\s>#]+)/g)].some(([, target]) => posix.join(posix.dirname(ruleFile), target ?? '') === file);
}

/** Whether the ignore files of the commit leave a path out. The ones on the disk can be the bot's. */
function isIgnored(snapshot: Snapshot, path: string): boolean {
  const folder = mkdtempSync(join(tmpdir(), 'standards-ignore-'));
  try {
    writeCommitted(snapshot, snapshot.names.filter((name) => posix.basename(name) === '.gitignore'), folder);
    // The second form asks for a folder, which git cannot tell from a file that is not there. Status 1 means not ignored.
    return git(snapshot.place, [`--work-tree=${folder}`, 'check-ignore', '--no-index', '--', path, `${path}/`]).status !== 1;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/**
 * Whether the repository holds a path a rule names. A rule can name it from the
 * root, from its own folder or from the folder of the tool, so an end of any
 * path counts. What cannot be told counts as held, since `broken` needs no
 * other proof.
 */
function holdsPath(snapshot: Snapshot, ruleFile: string, value: string): boolean {
  if (!/^[\w@.+-][\w@.+/-]*$/.test(value)) return true;
  // Any plain word of a rule is missing as a file, so only what looks like a path can be told.
  const extension = posix.extname(value);
  if (!value.includes('/') && (extension === '' || !snapshot.names.some((name) => posix.extname(name) === extension))) return true;
  const path = posix.normalize(value).replace(/^(?:\.\.\/)+/, '').replace(/\/$/, '');
  if (path === '.' || path === '..') return true;
  const isHeld = snapshot.names.some((name) =>
    name === path || name.endsWith(`/${path}`) || `/${name}`.includes(`/${path}/`) || path.startsWith(`${name}/`));
  if (isHeld) return true;
  const { linkedRoot } = snapshot;
  if (linkedRoot !== null) {
    if (path.startsWith(SOURCE_FOLDER)) return existsSync(join(linkedRoot, path.slice(SOURCE_FOLDER.length)));
    const folders = ['.', 'skills', HUB.slice(SOURCE_FOLDER.length), posix.dirname(ruleFile).slice(SOURCE_FOLDER.length)];
    if (folders.some((folder) => existsSync(join(linkedRoot, folder, value)))) return true;
  }
  // A build output is never in a commit and says nothing about the rule.
  return isIgnored(snapshot, path);
}

function isProvenMissing(snapshot: Snapshot, finding: StandardsFinding, fileText: string): boolean {
  const { missing, ruleFile, ruleText } = finding;
  if (missing === undefined || !namesWord(ruleText, missing.value)) return false;
  if (missing.kind !== 'flag') return !holdsPath(snapshot, ruleFile, missing.value);

  const script = missing.in ?? '';
  // Any script lacks most flags, so it has to be one the rule file speaks of.
  if (!/^--?[A-Za-z][\w-]*$/.test(missing.value) || !fileText.includes(posix.basename(script))) return false;
  const source = readText(snapshot, script) ?? readText(snapshot, `${HUB}${script}`);
  return source !== null && !namesWord(source, missing.value);
}

function hasOtherRule(snapshot: Snapshot, finding: StandardsFinding): boolean {
  const { otherRule } = finding;
  if (otherRule === undefined) return false;
  if (otherRule.file === finding.ruleFile && flat(otherRule.text) === flat(finding.ruleText)) return false;
  const text = readText(snapshot, otherRule.file);
  return text !== null && placesOf(text, otherRule.text).length > 0;
}

/** The number of lines, where a line end at the end of a file starts no new one. */
const lineCount = (text: string): number => (text === '' ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0));

/** The index of the first line of evidence that the commit does not hold, or -1. */
function wrongEvidence(snapshot: Snapshot, finding: StandardsFinding): number {
  return finding.evidence.findIndex(({ path, line }) => {
    const code = readText(snapshot, path);
    return code === null || line > lineCount(code);
  });
}

/** Hold one finding against the commit. Returns the field that is wrong, or the finding as it counts. */
function judgeFinding(
  snapshot: Snapshot,
  chosen: { ruleFile: string; text: string; governed: readonly string[] },
  finding: StandardsFinding,
): { fault: string } | { finding: StandardsFinding } {
  const isChosen = finding.ruleFile === chosen.ruleFile;
  if (!isChosen && !isLinkedRule(chosen.ruleFile, chosen.text, finding.ruleFile)) return { fault: 'ruleFile' };
  const text = isChosen ? chosen.text : readText(snapshot, finding.ruleFile);
  if (text === null) return { fault: 'ruleFile' };
  if (placesOf(text, finding.ruleText).length === 0 || !canQuoteRule(finding.ruleText)) return { fault: 'ruleText' };

  const wrong = wrongEvidence(snapshot, finding);
  if (wrong !== -1) return { fault: `evidence[${wrong}]` };

  if (finding.basis === 'broken' && !isProvenMissing(snapshot, finding, text)) return { fault: 'missing' };
  if (finding.basis === 'contradiction' && !hasOtherRule(snapshot, finding)) return { fault: 'otherRule' };
  if (finding.basis !== 'practice') return { finding };

  const files = new Set(finding.evidence.map(({ path }) => path).filter((path) => chosen.governed.includes(path)));
  if (files.size < PRACTICE_FILES) return { fault: 'evidence' };
  if (!isUnderP0(text, finding.ruleText)) return { finding };
  // Code that breaks a blocker in many places is no proof against the blocker, so a person decides.
  const { basis: _basis, ...rest } = finding;
  return { finding: { ...rest, verdict: 'unclear' } };
}

/**
 * Read the bot's answer and hold every finding against the checked commit.
 *
 * @param answer - The whole answer.
 * @param checked - The commit the run started from, the chosen rule file and the files it governs.
 * @returns The findings, where a practice against a P0 rule has become
 *   `unclear`, `finding-invalid` with the place that is wrong, or
 *   `commit-unreadable` when git failed, which says nothing about the answer.
 */
export function parseStandardsAnswer(
  answer: string,
  checked: CommitPlace & { ruleFile: string; governed: readonly string[] },
): Result<StandardsAnswer> {
  const refuse = (detail: string): Result<StandardsAnswer> => ({ ok: false, reason: 'finding-invalid', detail });
  const block = parseBlock(answer);
  if (!isObject(block)) return refuse('block');
  if (!Array.isArray(block.findings)) return refuse('findings');
  if (!Array.isArray(block.notJudged) || !block.notJudged.every(isWord)) return refuse('notJudged');
  if (!onlyKeys(block, ['findings', 'notJudged'])) return refuse('block: unknown key');
  for (const [index, finding] of block.findings.entries()) {
    const fault = findingFault(finding, `findings[${index}]`);
    if (fault !== null) return refuse(fault);
  }

  try {
    const snapshot = readSnapshot(checked);
    const text = readText(snapshot, checked.ruleFile);
    if (text === null) throw new ReadFailure(`${checked.ruleFile} is missing`);
    const verdicts = new Map<string, string>();
    const findings: StandardsFinding[] = [];
    for (const [index, raw] of (block.findings as StandardsFinding[]).entries()) {
      const judged = judgeFinding(snapshot, { ...checked, text }, { ...raw, evidence: raw.evidence ?? [] });
      if ('fault' in judged) return refuse(`findings[${index}].${judged.fault}`);
      const rule = `${raw.ruleFile}\n${flat(raw.ruleText)}`;
      if ((verdicts.get(rule) ?? raw.verdict) !== raw.verdict) return refuse(`findings[${index}].verdict`);
      verdicts.set(rule, raw.verdict);
      findings.push(judged.finding);
    }
    return { ok: true, value: { findings, notJudged: block.notJudged } };
  } catch (error: unknown) {
    if (error instanceof ReadFailure) return { ok: false, reason: 'commit-unreadable', detail: error.message };
    throw error;
  }
}

// ───────────────────────────────────────────────────────────────────
// 8. ISSUES
// ───────────────────────────────────────────────────────────────────

const keyOf = ({ ruleFile, ruleText }: StandardsFinding): string => ruleIssueKey(ruleFile, ruleText);

/** Whether a person has to settle a finding: a doubt about the rule, or drift in a path no bot may change. */
export function needsIssue(finding: StandardsFinding, protectedPaths: readonly string[]): boolean {
  if (finding.verdict !== 'code-drift') return true;
  // The diff guard keeps the rules folder shut whatever the profile protects.
  return finding.fixed !== true && finding.evidence.some(({ path }) => isProtectedPath(path, [...protectedPaths, HUB]));
}

/** The rules that have an issue already, whatever became of it, and how many more may be filed now. */
function roomIn(issues: IssueRoom['issues']): { told: Set<string>; places: number } {
  // Without the list nobody can tell what was filed, so nothing is.
  if (!issues.ok) return { told: new Set(), places: 0 };
  const marks = issues.value.flatMap(({ body, state }) => {
    const key = ruleKeyIn(body);
    return key === null ? [] : [{ key, state }];
  });
  const open = marks.filter(({ state }) => state === 'open').length;
  return { told: new Set(marks.map(({ key }) => key)), places: Math.max(0, Math.min(RUN_ISSUES_MAX, OPEN_ISSUES_MAX - open)) };
}

/** The first report on each rule that has no issue yet. */
function untold(reports: readonly StandardsReport[], told: ReadonlySet<string>): StandardsReport[] {
  const seen = new Set(told);
  return reports.filter(({ finding }) => {
    const key = keyOf(finding);
    return !seen.has(key) && seen.add(key);
  });
}

/** Whether the commit still holds the rule and every line that shows the finding. */
function stillStands(snapshot: Snapshot, finding: StandardsFinding): boolean {
  const text = readText(snapshot, finding.ruleFile);
  return text !== null && placesOf(text, finding.ruleText).length > 0 && wrongEvidence(snapshot, finding) === -1;
}

/**
 * Divide the findings of a usable answer into the issues to file now and what
 * the state keeps. A finding whose rule has an issue already is in neither.
 *
 * @param input - `findings` is what the answer holds and `earlier` what was
 *   pending when the check started. An issue that was held back then and that
 *   the answer does not name stays as long as the commit still holds it.
 * @returns `reports` for the item's ending and `pending` for
 *   `recordStandardsCheck`, or `commit-unreadable` when git failed.
 */
export function chooseReports(
  input: IssueRoom & { findings: readonly StandardsFinding[]; earlier: readonly StandardsFinding[] },
): Result<{ reports: StandardsReport[]; pending: StandardsFinding[] }> {
  const { findings, earlier, protectedPaths, commit } = input;
  const isForPerson = (finding: StandardsFinding): boolean => needsIssue(finding, protectedPaths);
  const named = new Set(findings.map(keyOf));
  const heldBack = earlier.filter((finding) => isForPerson(finding) && !named.has(keyOf(finding)));
  try {
    const snapshot = heldBack.length === 0 ? null : readSnapshot(input);
    const kept = heldBack.filter((finding) => snapshot !== null && stillStands(snapshot, finding));
    const { told, places } = roomIn(input.issues);
    const wanted = untold([...kept, ...findings.filter(isForPerson)].map((finding) => ({ finding, commit })), told);
    const drift = findings.filter((finding) => finding.verdict === 'code-drift' && finding.fixed !== true && !isForPerson(finding));
    return { ok: true, value: { reports: wanted.slice(0, places), pending: [...drift, ...wanted.slice(places).map(({ finding }) => finding)] } };
  } catch (error: unknown) {
    if (error instanceof ReadFailure) return { ok: false, reason: 'commit-unreadable', detail: error.message };
    throw error;
  }
}

/**
 * Take the held-back issues on these rules out of the state, because they are
 * filed or can never be. Drift a bot can still fix stays.
 *
 * @returns A new state. The given one is not changed.
 */
export function withoutHeldBack(state: StandardsState, keys: ReadonlySet<string>, protectedPaths: readonly string[]): StandardsState {
  const isLeft = (finding: StandardsFinding): boolean => !needsIssue(finding, protectedPaths) || !keys.has(keyOf(finding));
  const rules = Object.entries(state.rules).map(([ruleFile, entry]) => [ruleFile, { ...entry, pending: entry.pending.filter(isLeft) }]);
  return { version: 1, rules: Object.fromEntries(rules) as StandardsState['rules'] };
}

/**
 * The held-back issues to file now, the oldest check first. No model runs.
 *
 * @param input - `commit` is the newest commit of the base. A finding it no
 *   longer holds is not filed and waits for the next check of its rule file.
 * @returns `reports` to file, which stay in `state` until their issues are on
 *   the list, so a restart loses none. `commit-unreadable` when git failed.
 */
export function chooseHeldBack(input: IssueRoom & { state: StandardsState }): Result<{ reports: StandardsReport[]; state: StandardsState }> {
  const { told, places } = roomIn(input.issues);
  const state = withoutHeldBack(input.state, told, input.protectedPaths);
  if (places === 0) return { ok: true, value: { reports: [], state } };
  const waiting = Object.values(state.rules)
    .sort((a, b) => (a.at < b.at ? -1 : Number(a.at > b.at)))
    // The lines of the evidence count in the commit of the check that found them.
    .flatMap(({ commit, pending }) => (commit === null ? [] : pending
      .filter((finding) => needsIssue(finding, input.protectedPaths)).map((finding) => ({ finding, commit }))));
  if (waiting.length === 0) return { ok: true, value: { reports: [], state } };
  try {
    const snapshot = readSnapshot(input);
    const reports = untold(waiting.filter(({ finding }) => stillStands(snapshot, finding)), told).slice(0, places);
    return { ok: true, value: { reports, state } };
  } catch (error: unknown) {
    if (error instanceof ReadFailure) return { ok: false, reason: 'commit-unreadable', detail: error.message };
    throw error;
  }
}
