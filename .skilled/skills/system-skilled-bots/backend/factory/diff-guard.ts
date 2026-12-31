// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Diff Guard
// ───────────────────────────────────────────────────────────────────
//
// The rules on the exact tree that will be pushed. A bot can edit every file
// of its work folder, the index and the attributes, so nothing is read from
// there: the tree and its parent are compared as objects, by id. The first
// rule that hits names the refusal. File content is read last, once the file
// count and the file sizes are known to be small.

import { spawnSync } from 'node:child_process';
import { posix } from 'node:path';

import { findSecretLiteral } from '../lib/dispatch.js';
import { gitPins } from '../lib/pull-request.js';

import type { KnownSecrets } from '../lib/dispatch.js';
import type { Result } from '../lib/repo-config.js';
import type { FactoryProfile } from './profile.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** What a design comparison is measured by, so that a repair changes the product and not the measurement. */
export interface ParityGuard {
  /** The names of the attributes the design map selects by, such as `data-part`. */
  attributes: readonly string[];
  /** The query parameters that switch a preview to fixture data, each as `name=value`. */
  fixtureSwitches: readonly string[];
  /** The files that a finding about a copied component names. Only there may a measuring attribute change. */
  oneOffFiles: readonly string[];
  /**
   * The files the checked branch changed. A repair may edit only these, plus files it creates itself.
   * Absent means the branch files are not known, so the guard refuses instead of skipping this rule.
   */
  branchFiles?: readonly string[] | undefined;
}

/** What the guard judges a tree by. */
export interface DiffGuardInput {
  /** Any folder of the repository that holds the objects. Its files are not read. */
  repository: string;
  /** The environment for git, as `gitEnv` of the commit build makes it: no system or global config. */
  env: NodeJS.ProcessEnv;
  /** The commit or tree the change starts from. When `tree` is a commit, the full id of its only parent. */
  parent: string;
  /** The commit or tree that would be pushed. */
  tree: string;
  profile: Pick<FactoryProfile, 'protectedPaths' | 'allowedPaths' | 'specTrack'> & {
    limits: Pick<FactoryProfile['limits'], 'maxDiffFiles' | 'maxDiffLines'>;
  };
  /** The packet of the job's item, or null for an item without one. */
  packetPath: string | null;
  /** The text of a question a person approved, for a bot that stops at protected paths. Else null. */
  approvedQuestion: string | null;
  known: KnownSecrets;
  /** The rule files this bot may not change: a folder with a `/` at its end or a file, by its path from the root. */
  ruleFiles?: readonly string[] | undefined;
  /** Set for a repair of a design comparison only. */
  parity?: ParityGuard | undefined;
}

interface Change {
  path: string;
  status: string;
  modes: [before: string, after: string];
  after: string;
}

interface Patch {
  changedLines: number;
  /** The added lines of each change, in the order of the changes. */
  added: string[];
  /**
   * The lines of each change with the sign git gives them, in the same order.
   * For a repair of a design comparison the unchanged lines are among them.
   */
  lines: string[][];
}

/** Folders and files by their path from the root. */
export const PROTECTED_FROM_ROOT = [
  '.github/', 'bots/', '.skilled/.bots/', '.agents/', '.claude/', '.codex/', '.opencode/', '.pi/', '.vibe/', 'opencode.json',
  '.skilled/bin/', '.skilled/hooks/', '.skilled/scripts/git-hooks/', '.githooks/', '.husky/', '.mcp.json',
];

/** File names that count in every folder. */
export const PROTECTED_NAMES = ['AGENTS.md', 'AGENTS.override.md', 'CLAUDE.md', 'CLAUDE.local.md', '.gitattributes', '.gitmodules'];

/** The push token has no right to write these, so an approval could only end in a failed push. */
const WORKFLOWS = '.github/workflows/';

const MAX_BLOB_BYTES = 1024 * 1024;
/** Above what a diff within the limits can hold, and below the longest string Node can make. */
const MAX_GIT_OUTPUT_BYTES = 256 * 1024 * 1024;
const GIT_TIMEOUT_MS = 60_000;
/** More lines than any file here has, so that a patch shows the whole file. */
const WHOLE_FILE_LINES = 10_000_000;

const GITLINK = '160000';
const SYMLINK = '120000';
const NO_FILE = '000000';

// Without regard to case, because a disk that ignores it takes one name for the other.
const SECRET_FILE = /^(?:\.env.*|.*\.(?:pem|key|p12|pfx)|id_rsa.*|id_ed25519.*|\.npmrc|\.netrc)$/is;
const TEST_PATH = /(?:^|\/)(?:(?:test|tests|__tests__)\/.*|[^/]*\.(?:test|spec|vitest)\.[^/]*|[^/]*_test\.[^/]*|test_[^/]*\.py|[^/]*\.bats)$/s;
// The two bare names need a boundary, or every `exit(` would count as a skipped test.
const SKIP_MARKER = /\.(?:skip|only|todo)\(|(?<![\w$])(?:xit|xdescribe)\(|pytest\.mark\.skip|pytest\.skip\(|unittest\.skip|t\.Skip\(|#\[ignore|@Disabled|@Ignore/;
// The first such row is the packet's own status, the one the plan digest leaves out.
const STATUS_ROW = /^\| \*\*Status\*\* \|[^\n]*/m;
const COMPLETE_ROW = /\| *Complete *\|\s*$/;
const TEMPLATE_VALUE = 'YOUR_VALUE_HERE';

/** Without it, an `ignore` line in the config or in a `.gitmodules` of the work folder takes a moved submodule out of the diff. */
const SHOW_SUBMODULES = '--ignore-submodules=none';

// Unwinds the nested reads to `checkDiff`, which turns it into a refusal.
class ObjectsUnreadable extends Error {
  constructor(message: string, readonly reason = 'tree-build-failed') {
    super(message);
  }
}

// ───────────────────────────────────────────────────────────────────
// 2. READING THE TREES
// ───────────────────────────────────────────────────────────────────

function runGit(input: DiffGuardInput, args: string[], stdin = ''): { status: number | null; stdout: string } {
  // A replace ref would show the guard another object than the one the push sends.
  const env = { ...input.env, GIT_NO_REPLACE_OBJECTS: '1' };
  const result = spawnSync('git', ['-C', input.repository, ...gitPins(), ...args], {
    env, input: stdin, encoding: 'utf8', timeout: GIT_TIMEOUT_MS, maxBuffer: MAX_GIT_OUTPUT_BYTES,
  });
  // A name of its own, because a slow computer says nothing about the tree and a later try can go well.
  if ((result.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT') {
    throw new ObjectsUnreadable(`git ${args[0]} did not end in time`, 'tree-build-timeout');
  }
  if (result.error !== undefined) throw new ObjectsUnreadable(`git ${args[0]}`);
  return result;
}

function readGit(input: DiffGuardInput, args: string[], stdin = ''): string {
  const { status, stdout } = runGit(input, args, stdin);
  if (status !== 0) throw new ObjectsUnreadable(`git ${args[0]}`);
  return stdout;
}

/** The parents of the commit to judge, or null when it is a tree. */
function parentsOf(input: DiffGuardInput): string[] | null {
  const commit = runGit(input, ['cat-file', 'commit', input.tree]);
  if (commit.status !== 0) return null;
  const [header = ''] = commit.stdout.split('\n\n');
  return header.split('\n').filter((line) => line.startsWith('parent ')).map((line) => line.slice('parent '.length));
}

function readChanges(input: DiffGuardInput): Change[] {
  const listed = readGit(input, ['diff-tree', '-r', '-z', '--raw', '--no-abbrev', '--no-renames', SHOW_SUBMODULES, input.parent, input.tree]);
  const fields = listed.split('\0');
  const changes: Change[] = [];
  for (let at = 0; at + 1 < fields.length; at += 2) {
    const [before = '', after = '', , id = '', status = ''] = (fields[at] ?? '').slice(1).split(' ');
    changes.push({ path: fields[at + 1] ?? '', status, modes: [before, after], after: id });
  }
  return changes;
}

/** The changes whose new file is over the size limit. */
function oversized(input: DiffGuardInput, changes: readonly Change[]): Change | undefined {
  const files = changes.filter(({ modes }) => modes[1] !== NO_FILE && modes[1] !== GITLINK);
  if (files.length === 0) return undefined;
  const sizes = readGit(input, ['cat-file', '--batch-check=%(objectsize)'], files.map(({ after }) => `${after}\n`).join('')).split('\n');
  return files.find((_, index) => {
    const size = Number(sizes[index]);
    if (!Number.isInteger(size)) throw new ObjectsUnreadable('git cat-file');
    return size > MAX_BLOB_BYTES;
  });
}

/**
 * Read the changed lines of every change and count them. Each line of a
 * hunk starts with a sign or a space, so a header at the start of a line is
 * always git's own and never a file's content. Paths are not read from the
 * headers: the diffs come in the order of the changes.
 */
function readPatch(input: DiffGuardInput, changes: readonly Change[]): Patch {
  // An attribute can change its element while its own line stays, which the changed lines alone do not show.
  const context = input.parity === undefined ? 0 : WHOLE_FILE_LINES;
  const text = readGit(input, [
    'diff-tree', '-r', '-p', `--unified=${context}`, '--no-renames', '--no-color', '--text', '--no-textconv', '--no-ext-diff',
    '--submodule=short', SHOW_SUBMODULES, input.parent, input.tree,
  ]);
  const diffs = `\n${text}`.split('\ndiff --git ').slice(1);
  let changedLines = 0;
  let next = 0;
  const lines = changes.map(({ status }) => {
    const signed: string[] = [];
    // A file that turns into a link or back is a deletion and an addition, in two diffs.
    for (const diff of diffs.slice(next, next += status === 'T' ? 2 : 1)) {
      const start = diff.indexOf('\n@@ ');
      if (start === -1) continue;
      for (const line of diff.slice(start + 1).split('\n')) {
        if (line.startsWith('+') || line.startsWith('-')) changedLines += 1;
        // Neither the head of a hunk nor git's note on a missing line end is a line of the file.
        if (!line.startsWith('@@ ') && !line.startsWith('\\')) signed.push(line);
      }
    }
    return signed;
  });
  // Any other count would pair lines with the wrong path.
  if (next !== diffs.length) throw new ObjectsUnreadable('git diff-tree');
  const added = lines.map((signed) => signed.filter((line) => line.startsWith('+')).map((line) => line.slice(1)).join('\n'));
  return { changedLines, added, lines };
}

// ───────────────────────────────────────────────────────────────────
// 3. RULES
// ───────────────────────────────────────────────────────────────────

/** Whether an entry of the profile covers a path: a folder, a file name for any depth or a path from the root. */
function covers(entry: string, path: string): boolean {
  if (entry.endsWith('/')) return path.startsWith(entry);
  return path === entry || (!entry.includes('/') && posix.basename(path) === entry);
}

// Upper case first, because some letters meet only there on a disk that ignores case.
function fold(path: string): string {
  return path.normalize('NFC').toUpperCase().toLowerCase();
}

/** Whether a folded path is an entry from the root, lies in it or is a folder above it, which a link could replace. */
function touches(folded: string, entry: string): boolean {
  return folded === entry || (entry.endsWith('/') && folded.startsWith(entry)) || entry.startsWith(`${folded}/`);
}

/** Whether a path is a test by its name or its folder, as the rules on deleted and skipped tests see it. */
export function isTestPath(path: string): boolean {
  return TEST_PATH.test(path);
}

/**
 * The whole protected list in one, for a bot that has to know it before it
 * starts. `isProtectedPath` stays the judge.
 *
 * @param entries - The profile's `protectedPaths`.
 */
export function protectedPathsOf(entries: readonly string[]): string[] {
  return [...new Set([...PROTECTED_FROM_ROOT, ...PROTECTED_NAMES, ...entries])];
}

/**
 * Whether a path is on the built-in list or the profile's, without regard to
 * case. A path that a protected one lies under counts too, because a link in
 * the place of the folder would replace all of it.
 *
 * @param path - A path from the root of the repository.
 * @param entries - The profile's `protectedPaths`.
 */
export function isProtectedPath(path: string, entries: readonly string[]): boolean {
  const folded = fold(path);
  const holds = (entry: string): boolean => fold(entry).startsWith(`${folded}/`);
  return PROTECTED_FROM_ROOT.some((entry) => touches(folded, entry))
    || PROTECTED_NAMES.some((name) => covers(fold(name), folded))
    || entries.some((entry) => covers(fold(entry), folded) || holds(entry));
}

/**
 * The paths a question can name: what stands in backticks, taken whole, and
 * each word outside of them with and without the punctuation around it.
 */
function namesIn(question: string): Set<string> {
  const names = new Set<string>();
  const rest = question.replace(/`([^`]+)`/g, (_, quoted: string) => {
    names.add(quoted);
    return ' ';
  });
  for (const word of rest.split(/\s+/)) {
    names.add(word);
    names.add(word.replace(/^["'([<]+/, '').replace(/["')\]>.,;:!?]+$/, ''));
  }
  return names;
}

/** Whether a link can lead out of the tree. A `..` behind a folder counts, because that folder can be a link itself. */
function leavesTree(path: string, target: string): boolean {
  const steps = target.split('/').filter((step) => step !== '' && step !== '.');
  const firstName = steps.findIndex((step) => step !== '..');
  const ups = firstName === -1 ? steps.length : firstName;
  const depth = path.split('/').length - 1;
  return target.startsWith('/') || ups > depth || steps.slice(ups).some((step) => step === '..' || step.toLowerCase() === '.git');
}

/**
 * Each use of an attribute in one version of a file, with its value and the
 * tag it stands in. The place of that tag is counted in unchanged lines, so
 * it is the same in both versions unless the tag itself is another one.
 */
function attributeUses(lines: readonly string[], sign: '+' | '-', attributes: readonly string[]): string {
  const texts: string[] = [];
  const places: string[] = [];
  let unchanged = 0;
  for (const line of lines) {
    const isChanged = line.startsWith('+') || line.startsWith('-');
    if (isChanged && !line.startsWith(sign)) continue;
    if (!isChanged) unchanged += 1;
    texts.push(line.slice(1));
    places.push(isChanged ? `after ${unchanged}` : `${unchanged}`);
  }

  const names = attributes.map((name) => name.replace(/[^\w-]/g, '\\$&')).join('|');
  // A name right behind a `[` only selects by the attribute, in a style rule or a query.
  const tagOrUse = new RegExp(
    `<([a-z][\\w.:-]*)|(?<![\\w$[-])(?:${names})(?![\\w-])(?:['"\`]?\\s*[=:]\\s*(?:"[^"]*"|'[^']*'|\`[^\`]*\`|\\{[^}]*\\}|[^\\s>,}]+))?`,
    'gi',
  );
  const uses: string[][] = [];
  let tag = { name: '', place: '', count: 0 };
  let [at, start] = [0, 0];
  for (const match of texts.join('\n').matchAll(tagOrUse)) {
    const [text, name] = match;
    while (start + (texts[at] ?? '').length < match.index) {
      start += (texts[at] ?? '').length + 1;
      at += 1;
    }
    const place = places[at] ?? '';
    if (name === undefined) uses.push([tag.place, `${tag.count}`, tag.name, text.replace(/\s+/g, ' ')]);
    else tag = { name, place, count: tag.place === place ? tag.count + 1 : 1 };
  }
  return JSON.stringify(uses);
}

/** Whether a file gains, loses or moves a measuring attribute. A new value on the rest of its line does not count. */
function changesAttribute(lines: readonly string[], attributes: readonly string[]): boolean {
  return attributes.length > 0 && attributeUses(lines, '-', attributes) !== attributeUses(lines, '+', attributes);
}

/** Whether a file has more lines than before that ask for fixture data: name and value on one line, or the name in quotes or behind a dot. */
function addsSwitch(lines: readonly string[], switches: readonly string[]): boolean {
  return switches.some((entry) => {
    const [name = '', value = ''] = entry.split('=').map((part) => part.replace(/[^\w-]/g, '\\$&'));
    const word = (text: string): string => `(?<![\\w$])${text}(?![\\w$])`;
    const use = new RegExp(`^(?=.*${word(name)})(?=.*${word(value)})|(['"\`])${name}\\1|[\\w$)\\]?]\\.${name}(?![\\w$])`, 's');
    const count = (sign: '+' | '-'): number => lines.filter((line) => line.startsWith(sign) && use.test(line.slice(1))).length;
    return count('+') > count('-');
  });
}

function isPacketFinished(input: DiffGuardInput, packetPath: string): boolean {
  const spec = runGit(input, ['cat-file', 'blob', `${input.tree}:${packetPath}/spec.md`]);
  if (spec.status !== 0 || !COMPLETE_ROW.test(STATUS_ROW.exec(spec.stdout)?.[0] ?? '')) return false;
  // Git ends with 1 when no file holds the text, and with more when it could not look.
  const found = runGit(input, ['grep', '-q', '-a', '-F', '-e', TEMPLATE_VALUE, input.tree, '--', `:(top,literal)${packetPath}`]);
  if (found.status !== 0 && found.status !== 1) throw new ObjectsUnreadable('git grep');
  return found.status === 1;
}

// ───────────────────────────────────────────────────────────────────
// 4. THE GUARD
// ───────────────────────────────────────────────────────────────────

function judge(input: DiffGuardInput): Result<{ fileCount: number }> {
  const { profile, known } = input;
  const refuse = (reason: string, detail: string): Result<never> => ({ ok: false, reason, detail });
  // Quoted, so a line break in a name stays in it. A name that holds a secret is not shown.
  const refusePath = (reason: string, { path }: Change): Result<never> =>
    refuse(reason, findSecretLiteral(path, known) === null ? JSON.stringify(path) : 'a path that holds a secret');

  // Two trees do not show a commit between them, and a push would send it unseen.
  const parents = parentsOf(input);
  if (parents !== null && parents.join() !== input.parent) return refuse('tree-build-failed', 'the commit does not stand on the parent alone');

  const changes = readChanges(input);
  if (changes.length > profile.limits.maxDiffFiles) return refuse('diff-size', `${changes.length} files`);
  const big = oversized(input, changes);
  if (big !== undefined) return refusePath('file-size', big);
  const patch = readPatch(input, changes);
  if (patch.changedLines > profile.limits.maxDiffLines) return refuse('diff-size', `${patch.changedLines} lines`);

  const submodule = changes.find(({ modes }) => modes.includes(GITLINK));
  if (submodule !== undefined) return refusePath('submodule', submodule);

  const link = changes.find(({ path, modes, after }) => modes[1] === SYMLINK && leavesTree(path, readGit(input, ['cat-file', 'blob', after])));
  if (link !== undefined) return refusePath('symlink', link);

  const secretFile = changes.find(({ path }) => SECRET_FILE.test(posix.basename(path)));
  if (secretFile !== undefined) return refusePath('secret-file', secretFile);

  // Before the protected paths, so the refusal names the rule files and no approved question opens one.
  const ruleFiles = (input.ruleFiles ?? []).map(fold);
  const ruleFile = changes.find(({ path }) => ruleFiles.some((entry) => touches(fold(path), entry)));
  if (ruleFile !== undefined) return refusePath('rule-file-edit', ruleFile);

  const named = input.approvedQuestion === null ? new Set<string>() : namesIn(input.approvedQuestion);
  const isProtected = ({ path }: Change): boolean => isProtectedPath(path, profile.protectedPaths);
  const isApproved = ({ path }: Change): boolean => named.has(path) && !fold(path).startsWith(WORKFLOWS);
  const protectedChange = changes.find((change) => isProtected(change) && !isApproved(change));
  if (protectedChange !== undefined) return refusePath('protected-path', protectedChange);

  // Every protected path that is left was approved by name, which stands in for its entry.
  const outside = changes.find((change) =>
    !isProtected(change)
    && !change.path.startsWith(`${profile.specTrack}/`)
    && !profile.allowedPaths.some((entry) => covers(entry, change.path)));
  if (outside !== undefined) return refusePath('path-not-allowed', outside);

  const { parity } = input;
  if (parity !== undefined) {
    // A file the branch did not change may hold an older copy, so a repair stops there and a person decides.
    // A file the repair creates itself holds no older copy, so it counts as its own.
    // Without the list the guard cannot tell the two apart, so it refuses and says so.
    if (parity.branchFiles === undefined) return refuse('not-changed-by-branch', 'the files of the checked branch are not known');
    const branchFiles = new Set(parity.branchFiles);
    const outside = changes.find(({ path, status }) => status !== 'A' && !branchFiles.has(path));
    if (outside !== undefined) return refusePath('not-changed-by-branch', outside);
    const attribute = changes.find(({ path }, index) =>
      !parity.oneOffFiles.includes(path) && changesAttribute(patch.lines[index] ?? [], parity.attributes));
    if (attribute !== undefined) return refusePath('measuring-attribute', attribute);
    const fixture = changes.find((_, index) => addsSwitch(patch.lines[index] ?? [], parity.fixtureSwitches));
    if (fixture !== undefined) return refusePath('fixture-switch', fixture);
  }

  const deletedTest = changes.find(({ path, status }) => status === 'D' && isTestPath(path));
  if (deletedTest !== undefined) return refusePath('test-deleted', deletedTest);

  const skippedTest = changes.find(({ path }, index) => isTestPath(path) && SKIP_MARKER.test(patch.added[index] ?? ''));
  if (skippedTest !== undefined) return refusePath('test-skipped', skippedTest);

  for (const text of [...changes.map(({ path }) => path), ...patch.added]) {
    // A text with two bytes for each letter holds a zero byte beside each plain one.
    const match = findSecretLiteral(text.replaceAll('\0', ''), known);
    if (match !== null) return refuse('secret', match.name);
  }

  if (input.packetPath !== null && !isPacketFinished(input, input.packetPath)) return refuse('packet-unfinished', input.packetPath);
  return { ok: true, value: { fileCount: changes.length } };
}

/**
 * Check a tree against its parent.
 *
 * @param input - The two trees, the profile and what a person approved.
 * @returns The number of changed files, or the word of the first rule that
 *   hits. `tree-build-failed` says that git could not read the trees and
 *   `tree-build-timeout` that it took too long, which a later try may not meet.
 */
export function checkDiff(input: DiffGuardInput): Result<{ fileCount: number }> {
  try {
    return judge(input);
  } catch (error: unknown) {
    if (error instanceof ObjectsUnreadable) return { ok: false, reason: error.reason, detail: error.message };
    throw error;
  }
}
