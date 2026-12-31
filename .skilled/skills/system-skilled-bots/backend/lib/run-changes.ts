// ───────────────────────────────────────────────────────────────────
// MODULE: Run Changes
// ───────────────────────────────────────────────────────────────────
//
// What a run changed in the tree it left, measured for the person who is asked
// to say yes to it. The files on disk are compared with the commit the run
// started from, and never with the bot's words or its commits.
//
// The bot can write everything in that tree, so git never runs inside it. Git
// reads the commit and the ignore rules in the main checkout, and this module
// reads the tree. What cannot be read is said and never left out: a file keeps
// its name when its lines cannot be shown, and a measurement that did not
// finish says so and never looks like a small change.
//
// A tree can hold far more files than can be read in the time there is. The
// system stamps each file with the moment it was last written, renamed or
// given other rights, and no program can set that stamp back. So a file whose
// stamp is older than the run's start is the one the checkout put there.

import { isUtf8 } from 'node:buffer';
import { createHash } from 'node:crypto';
import { closeSync, constants, fstatSync, lstatSync, openSync, readdirSync, readlinkSync, readSync, realpathSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { isInBotsFolder } from './bots-folder.cjs';
import { readRunRecord } from './run-record.js';
import { checkoutEnv, diffTexts, gitWithin, isBinary, leftOutMarks, MAX_FILE_BYTES, NO_LINK, readPlainFile } from './run-steps-diff.js';

import type { Stats } from 'node:fs';

import type { RunRecord } from './run-record.js';
import type { Git, Side } from './run-steps-diff.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** What happened to a file. `mode` is a file of the commit that became executable, `link` one that is a link now. */
export type ChangeStatus = 'new' | 'changed' | 'deleted' | 'mode' | 'link';

/** One file of the change. */
export interface ChangedFile {
  /** From the root of the tree, cleaned of secrets. */
  path: string;
  status: ChangeStatus;
  /** Where a link points, as it is written in the link. */
  linkTo?: string;
  /** Whether it stands above the others whatever its size, because it can run later without a question. */
  top: boolean;
  /** Null for a file that is binary or could not be compared. The second kind also carries `cut`. */
  added: number | null;
  removed: number | null;
  /** The hunks, without the lines that name the file. */
  patch?: string;
  /** The patch that is not here because of a limit. Zero lines with `added` null means that nobody counted them. */
  cut?: { at: 0; lines: number; chars: number };
}

/** The files of one top folder, counted. A path ends with a slash, and `./` stands for files in no folder. */
export interface ChangedFolder {
  path: string;
  new: number;
  changed: number;
  deleted: number;
}

/** The measured change of a run. */
export interface RunChange {
  /** `too-large` is a change of more than 200 files that could not even be counted in time. */
  state: 'read' | 'too-large' | 'failed' | 'not-measured';
  /** The top group first, then the largest change. Above 200 files the top group alone. */
  files: ChangedFile[];
  /** Holds something above 200 files only. */
  folders: ChangedFolder[];
  /** The sum, or null when a file has no number or the files were counted by folder. */
  added: number | null;
  removed: number | null;
}

/** Everything one measurement needs. */
export interface MeasureChangeInput {
  /** The main checkout, the only repository git is asked. */
  checkoutRoot: string;
  treePath: string;
  baseCommit: string;
  /** The links and folders the runtime itself made in the tree, as absolute paths. */
  links?: readonly string[];
  createdDirs?: readonly string[];
  /**
   * A moment, in milliseconds since 1970, after the tree was made and before
   * the bot could write in it. Without one every file is read, which is as
   * right but takes far longer.
   */
  startedAt?: number | null;
  env: NodeJS.ProcessEnv;
  /** Removes stored secrets from a text. */
  clean?: (text: string) => string;
  /** The most time the whole measurement may take, 30 seconds unless a caller says less. */
  timeoutMs?: number;
}

/** A path from the root of the tree, one character for each byte. Read as UTF-8, two broken names could become one. */
type Key = string;

interface BaseEntry {
  mode: string;
  oid: string;
}

interface Change {
  key: Key;
  kind: 'new' | 'changed' | 'deleted';
  /** The file in the commit, absent for a new one and for a submodule. */
  base?: BaseEntry;
  /** What stands there now, absent for a deleted one. */
  stat?: Stats;
}

/** Everything the commit puts into one folder. */
interface BaseFolder {
  files: Map<Key, BaseEntry>;
  folders: Set<Key>;
  isSubmodule: boolean;
}

type Lines = Pick<ChangedFile, 'added' | 'removed' | 'patch' | 'cut'>;

const MAX_NAMES = 200;
const MAX_PATCH_BYTES = 65_536;
const MAX_ALL_PATCHES_BYTES = 1_048_576;
/** A checkout with 160,000 files on a busy machine took up to 25 seconds. */
const MEASURE_MS = 30_000;

/** Enough for the list of a commit with a million files. */
const MAX_LIST_BYTES = 268_435_456;

/** How much text one comparison takes, so that running out of time costs the lines of some files and not of all. */
const GROUP_BYTES = 8_388_608;

const LINK_MODE = '120000';
const SUBMODULE_MODE = '160000';
const EXECUTABLE_MODE = '100755';
const ANY_EXECUTE_BIT = 0o111;

const NO_LINES: Lines = { added: 0, removed: 0 };
const BINARY: Lines = { added: null, removed: null };
const NOT_COMPARED: Lines = { added: null, removed: null, cut: { at: 0, lines: 0, chars: 0 } };

/** The place of each reason in the top group. A smaller number stands higher and is the last to lose its own row. */
const TOP = { workflow: 1, hook: 2, bot: 3, scripts: 4, executable: 5, link: 6 } as const;

/** Paths git or a hook manager starts programs from, a `.git` folder of the bot's own among them. */
const HOOK_PATH = /(?:^|\/)\.git(?:\/|$)|^\.(?:husky|githooks)\/|^(?:\.?lefthook\.ya?ml|\.pre-commit-config\.ya?ml)$/;

const none = (state: RunChange['state']): RunChange => ({ state, files: [], folders: [], added: null, removed: null });

// ───────────────────────────────────────────────────────────────────
// 2. PATHS
// ───────────────────────────────────────────────────────────────────

const toKey = (path: string | Buffer): Key => Buffer.from(path as string).toString('latin1');

const toBytes = (key: Key): Buffer => Buffer.from(key, 'latin1');

const toText = (key: Key): string => toBytes(key).toString('utf8');

const inside = (folder: Key, name: Key): Key => (folder === '' ? name : `${folder}/${name}`);

const parentOf = (key: Key): Key => key.slice(0, Math.max(key.lastIndexOf('/'), 0));

/** The place of a path in the tree. A name that is no text needs its own bytes there. */
function placeOf(root: Key, key: Key): Buffer {
  return toBytes(key === '' ? root : `${root}/${key}`);
}

// ───────────────────────────────────────────────────────────────────
// 3. THE COMMIT
// ───────────────────────────────────────────────────────────────────

/** Ask git in the main checkout. */
function askCheckout(git: Git, input: MeasureChangeInput, args: string[], extra: { input?: Buffer; okCodes?: number[]; maxBuffer?: number } = {}): { code: number; stdout: Buffer } | null {
  return git(args, { cwd: input.checkoutRoot, env: checkoutEnv(input), maxBuffer: MAX_LIST_BYTES, ...extra });
}

/** The commit's files by folder, or null when git gave no answer. */
function readBaseFolders(git: Git, input: MeasureChangeInput): Map<Key, BaseFolder> | null {
  const listed = askCheckout(git, input, ['ls-tree', '-r', '-z', '--full-tree', input.baseCommit]);
  if (listed === null) return null;
  const folders = new Map<Key, BaseFolder>();
  const folderAt = (key: Key): BaseFolder => {
    let folder = folders.get(key);
    if (folder === undefined) {
      folder = { files: new Map(), folders: new Set(), isSubmodule: false };
      folders.set(key, folder);
      if (key !== '') folderAt(parentOf(key)).folders.add(key);
    }
    return folder;
  };
  folderAt('');
  for (const line of listed.stdout.toString('latin1').split('\0')) {
    if (line === '') continue;
    const tab = line.indexOf('\t');
    const [mode = '', , oid = ''] = line.slice(0, tab).split(' ');
    const key = line.slice(tab + 1);
    // A submodule is an empty folder in a fresh tree, so whatever a bot puts there is new.
    if (mode === SUBMODULE_MODE) folderAt(key).isSubmodule = true;
    else folderAt(parentOf(key)).files.set(key, { mode, oid });
  }
  // A file the bot puts beside the runtime's own links is seen only when these folders are looked at too.
  for (const folder of input.createdDirs ?? []) folderAt(toKey(relative(input.treePath, folder)));
  return folders;
}

/** The paths the main checkout ignores, or null when git gave no answer. */
function ignoredOf(git: Git, input: MeasureChangeInput, keys: readonly Key[]): Set<Key> | null {
  if (keys.length === 0) return new Set();
  // The dot keeps git from reading a name that starts with a colon as a search pattern.
  const asked = askCheckout(git, input, ['check-ignore', '-z', '--stdin', '--no-index'], {
    input: toBytes(keys.map((key) => `./${key}\0`).join('')),
    okCodes: [0, 1],
  });
  if (asked === null) return null;
  return new Set(asked.stdout.toString('latin1').split('\0').map((path) => path.slice(2)));
}

/** The folder the checkout takes its git hooks from, as a path in the tree, when it is set to one of its own. */
function hooksFolder(git: Git, input: MeasureChangeInput): string | null {
  const set = askCheckout(git, input, ['config', '--type=path', '--get', 'core.hooksPath'], { okCodes: [0, 1] });
  const path = set?.stdout.toString('utf8').replace(/\n$/, '') ?? '';
  if (path === '') return null;
  const folder = relative(input.checkoutRoot, join(path.startsWith(sep) ? '' : input.checkoutRoot, path));
  return folder === '' || folder.startsWith('..') ? null : `${folder.toLowerCase()}/`;
}

// ───────────────────────────────────────────────────────────────────
// 4. THE TREE
// ───────────────────────────────────────────────────────────────────

/** Whether a link is still the one the runtime made: into the checkout, or the same text as the checkout's own link there. */
function isOwnLink(input: MeasureChangeInput, root: Key, key: Key): boolean {
  try {
    const target = readlinkSync(placeOf(root, key), 'latin1');
    const original = toKey(join(input.checkoutRoot, toText(key)));
    if (target === original) return true;
    return target === readlinkSync(toBytes(original), 'latin1');
  } catch {
    // It is no link any more, or the checkout has none there to compare with.
    return false;
  }
}

/** Whether a file still holds what the commit does. A file that cannot be read counts as changed. */
function holdsBase(place: Buffer, base: BaseEntry, stat: Stats, isLate: () => boolean): boolean {
  const hash = createHash(base.oid.length === 64 ? 'sha256' : 'sha1');
  if (stat.isSymbolicLink()) {
    const target = readlinkSync(place, 'buffer');
    return base.mode === LINK_MODE && hash.update(`blob ${target.length}\0`).update(target).digest('hex') === base.oid;
  }
  if (!stat.isFile() || base.mode === LINK_MODE) return false;
  if ((base.mode === EXECUTABLE_MODE) !== ((stat.mode & ANY_EXECUTE_BIT) !== 0)) return false;
  let fd: number;
  try {
    // Without O_NONBLOCK a named pipe put here just now would hold the measurement up for ever.
    fd = openSync(place, constants.O_RDONLY | NO_LINK | constants.O_NONBLOCK);
  } catch {
    return false;
  }
  try {
    hash.update(`blob ${fstatSync(fd).size}\0`);
    const piece = Buffer.allocUnsafe(MAX_FILE_BYTES);
    for (let read = readSync(fd, piece); read > 0; read = readSync(fd, piece)) {
      hash.update(piece.subarray(0, read));
      if (isLate()) return false;
    }
    return hash.digest('hex') === base.oid;
  } finally {
    closeSync(fd);
  }
}

/**
 * Find every file that differs from the commit.
 *
 * @param found - Takes the changes one by one, so a caller knows how many there were when the time ran out.
 * @returns Whether the whole tree was looked at.
 */
function findChanges(git: Git, input: MeasureChangeInput, root: Key, found: Change[], isLate: () => boolean): boolean {
  const folders = readBaseFolders(git, input);
  if (folders === null) return false;
  // A lean copy marks the files it left out and writes none of them. An absent marked file is
  // unchanged, so the marks are read before anything absent can be called deleted. When they
  // cannot be read the measurement says so instead of naming a mass deletion.
  const leftOut = leftOutMarks(git, input.checkoutRoot, toText(root), input.env, MAX_LIST_BYTES);
  if (leftOut === null) return false;
  const startedAt = input.startedAt ?? null;
  // A disk that counts whole seconds stamps a file up to a second too early.
  const isTouched = (stat: Stats): boolean =>
    startedAt === null || stat.ctimeMs + (Number.isInteger(stat.ctimeMs / 1000) ? 1000 : 0) >= startedAt;
  const look = (key: Key): Stats | undefined => lstatSync(placeOf(root, key), { throwIfNoEntry: false });
  const list = (key: Key): Array<{ key: Key; isFolder: boolean }> =>
    readdirSync(placeOf(root, key), { withFileTypes: true, encoding: 'buffer' }).map((entry) => ({
      key: inside(key, toKey(entry.name)),
      isFolder: entry.isDirectory(),
    }));
  const ownLinks = new Set((input.links ?? []).map((link) => toKey(relative(input.treePath, link))));
  let unknown: Array<{ key: Key; isFolder: boolean }> = [];

  const drop = (key: Key): void => {
    const folder = folders.get(key) as BaseFolder;
    if (folder.isSubmodule && !leftOut.has(key)) found.push({ key, kind: 'deleted' });
    for (const [file, base] of folder.files) {
      if (!leftOut.has(file)) found.push({ key: file, kind: 'deleted', base });
    }
    folder.folders.forEach(drop);
  };

  /** `isMoved` says that this folder or one above it may be another one under the same name, whose files keep their old stamps. */
  const visit = (key: Key, isMoved: boolean, isParentTouched: boolean): boolean => {
    const folder = folders.get(key) as BaseFolder;
    const stat = look(key);
    if (stat === undefined || !stat.isDirectory()) {
      if (stat !== undefined) unknown.push({ key, isFolder: false });
      drop(key);
      return true;
    }
    const isFolderTouched = isTouched(stat);
    // A rename stamps the folder and the one it stands in, but nothing inside it.
    const isSuspect = isMoved || (isFolderTouched && isParentTouched);
    let names: Set<Key> | null = null;
    if (isSuspect || isFolderTouched) {
      const entries = list(key);
      names = new Set(entries.map((entry) => entry.key));
      for (const entry of entries) {
        // The file that ties a tree to its repository is git's own. A folder in its place is not.
        const isTie = entry.key === '.git' && !entry.isFolder;
        if (!folder.files.has(entry.key) && !folder.folders.has(entry.key) && !isTie) unknown.push(entry);
      }
    }
    // Where the disk takes capitals for small letters, a file under another spelling answers to this one too.
    const isGone = (child: Key): boolean => names !== null && !names.has(child);
    for (const [file, base] of folder.files) {
      if (isLate()) return false;
      const standing = isGone(file) ? undefined : look(file);
      if (standing === undefined && leftOut.has(file)) continue;
      if (standing === undefined || standing.isDirectory()) {
        found.push({ key: file, kind: 'deleted', base });
        if (standing !== undefined) unknown.push({ key: file, isFolder: true });
      } else if ((isSuspect || isTouched(standing)) && !holdsBase(placeOf(root, file), base, standing, isLate)) {
        found.push({ key: file, kind: 'changed', base, stat: standing });
      }
    }
    for (const child of folder.folders) {
      if (isGone(child)) drop(child);
      else if (!visit(child, isSuspect, isFolderTouched)) return false;
    }
    return !isLate();
  };
  if (!visit('', false, false)) return false;

  // One level at a time, so git is asked once for a level and an ignored folder is never opened.
  while (unknown.length > 0) {
    const asked = unknown.filter(({ key }) => !(ownLinks.has(key) && isOwnLink(input, root, key)));
    const ignored = ignoredOf(git, input, asked.map(({ key }) => key));
    if (ignored === null) return false;
    unknown = [];
    for (const entry of asked) {
      if (isLate()) return false;
      if (ignored.has(entry.key)) continue;
      if (entry.isFolder) {
        for (const child of list(entry.key)) unknown.push(child);
        continue;
      }
      const stat = look(entry.key);
      if (stat !== undefined) found.push({ key: entry.key, kind: 'new', stat });
    }
  }
  return true;
}

// ───────────────────────────────────────────────────────────────────
// 5. THE LINES
// ───────────────────────────────────────────────────────────────────

/** Read blobs of the main checkout. One over 1 MB or missing there has no entry. */
function readBlobs(git: Git, input: MeasureChangeInput, oids: readonly string[]): Map<string, Buffer> | null {
  const blobs = new Map<string, Buffer>();
  if (oids.length === 0) return blobs;
  const sized = askCheckout(git, input, ['cat-file', '--batch-check'], { input: Buffer.from(`${oids.join('\n')}\n`) });
  if (sized === null) return null;
  const small = sized.stdout.toString('latin1').split('\n').flatMap((line) => {
    const [oid = '', type, size] = line.split(' ');
    return type === 'blob' && Number(size) <= MAX_FILE_BYTES ? [oid] : [];
  });
  if (small.length === 0) return blobs;
  const read = askCheckout(git, input, ['cat-file', '--batch'], { input: Buffer.from(`${small.join('\n')}\n`) });
  if (read === null) return null;
  for (let at = 0; at < read.stdout.length; ) {
    const end = read.stdout.indexOf('\n', at);
    const [oid = '', , size] = read.stdout.toString('latin1', at, end).split(' ');
    const length = Number(size);
    // A blob that went missing since it was sized has no length, and what follows it cannot be told apart.
    if (end === -1 || !Number.isInteger(length)) return null;
    blobs.set(oid, read.stdout.subarray(end + 1, end + 1 + length));
    at = end + 1 + length + 1;
  }
  return blobs;
}

/** The file as it stands now, or null when it is too large or may not be read. */
function readNow(realTree: string, change: Change): Side | null {
  if (change.kind === 'deleted') return 'missing';
  if (!isUtf8(toBytes(change.key))) return null;
  const now = readPlainFile(join(realTree, toText(change.key)));
  return now === 'missing' ? null : now;
}

/** Count the lines of a patch by their sign, and all its rows but the hunk headers. */
function countLines(patch: string): { added: number; removed: number; rows: number } {
  const counts = { added: 0, removed: 0, rows: 0 };
  for (const line of patch.split('\n')) {
    if (line === '' || line.startsWith('@@') || line.startsWith('\\')) continue;
    counts.rows += 1;
    if (line.startsWith('+')) counts.added += 1;
    else if (line.startsWith('-')) counts.removed += 1;
  }
  return counts;
}

/** Split changes so that no part holds much more text than one comparison takes. */
function inGroups(changes: readonly Change[]): Change[][] {
  const groups: Change[][] = [];
  let room = 0;
  for (const change of changes) {
    // The size in the commit is not known yet. A file grows and shrinks by less than its limit.
    const bytes = Math.min(change.stat?.size ?? 0, MAX_FILE_BYTES) + (change.base === undefined ? 0 : MAX_FILE_BYTES / 8);
    if (groups.length === 0 || bytes > room) {
      groups.push([]);
      room = GROUP_BYTES;
    }
    groups.at(-1)?.push(change);
    room -= bytes;
  }
  return groups;
}

/** Compare one group of files with the commit. A file that is missing from the answer could not be compared. */
function compareGroup(git: Git, input: MeasureChangeInput, realTree: string, group: readonly Change[]): Map<Change, Lines> {
  const lines = new Map<Change, Lines>();
  const blobs = readBlobs(git, input, [...new Set(group.flatMap((change) => (change.base === undefined ? [] : [change.base.oid])))]);
  if (blobs === null) return lines;
  const pairs: Array<{ change: Change; old: Side; new: Side }> = [];
  for (const change of group) {
    const now = readNow(realTree, change);
    const old = change.base === undefined ? 'missing' : blobs.get(change.base.oid);
    if (now === null || old === undefined) continue;
    if (isBinary(old) || isBinary(now)) lines.set(change, BINARY);
    else pairs.push({ change, old, new: now });
  }
  if (pairs.length === 0) return lines;
  const clean = input.clean ?? ((text: string): string => text);
  const hunks = diffTexts(git, input.env, pairs, clean);
  if (hunks === null) return lines;
  for (const [index, { change }] of pairs.entries()) {
    const text = hunks.get(index);
    if (text === undefined) {
      lines.set(change, NO_LINES);
      continue;
    }
    // A sign before each line can hide a value of several lines from the first cleaning's view, so it is cleaned again.
    const patch = clean(text);
    const { added, removed, rows } = countLines(patch);
    const isTooLong = Buffer.byteLength(patch) > MAX_PATCH_BYTES;
    lines.set(change, { added, removed, ...(isTooLong ? { cut: { at: 0, lines: rows, chars: patch.length } } : { patch }) });
  }
  return lines;
}

/** Compare files until the time runs out. */
function compareFiles(git: Git, input: MeasureChangeInput, realTree: string, changes: readonly Change[]): Map<Change, Lines> {
  const lines = new Map<Change, Lines>();
  const texts = changes.filter((change) => {
    // A link is never followed, and what is no file at all has no lines either.
    if (change.stat?.isSymbolicLink() === true) lines.set(change, NO_LINES);
    else if (change.stat !== undefined && !change.stat.isFile()) lines.set(change, BINARY);
    return !lines.has(change);
  });
  for (const group of inGroups(texts)) {
    try {
      for (const [change, found] of compareGroup(git, input, realTree, group)) lines.set(change, found);
    } catch {
      // The files of this group keep their names and are marked as not compared.
    }
  }
  return lines;
}

// ───────────────────────────────────────────────────────────────────
// 6. THE ORDER
// ───────────────────────────────────────────────────────────────────

const isPackageFile = (key: Key): boolean => /(?:^|\/)package\.json$/i.test(key);

/** The scripts of a package file in a form that can be compared, or null when they cannot be read. */
function scriptsOf(side: Side): string | null {
  if (side === 'missing') return '{}';
  try {
    const { scripts = {} } = JSON.parse(side.toString('utf8')) as { scripts?: unknown };
    return JSON.stringify(scripts);
  } catch {
    return null;
  }
}

/** The package files whose scripts changed. One that cannot be read counts, since nobody can say that it did not. */
function withChangedScripts(git: Git, input: MeasureChangeInput, realTree: string, changes: readonly Change[]): Set<Change> {
  const packages = changes.filter((change) => change.kind !== 'deleted' && isPackageFile(change.key));
  const known = packages.slice(0, MAX_NAMES);
  const blobs = readBlobs(git, input, known.flatMap((change) => (change.base === undefined ? [] : [change.base.oid])));
  return new Set(packages.filter((change, index) => {
    const old = change.base === undefined ? 'missing' : blobs?.get(change.base.oid);
    const now = index < known.length ? readNow(realTree, change) : null;
    if (old === undefined || now === null) return true;
    const scripts = scriptsOf(now);
    return scripts === null || scripts !== scriptsOf(old);
  }));
}

/** The place of a file in the top group, or null when it stands among the others. */
function topRank(change: Change, hooks: string | null, isWithScripts: boolean): number | null {
  // A disk may take capitals for small letters, and git and GitHub then find the file under either.
  const path = toText(change.key).toLowerCase();
  if (path.startsWith('.github/workflows/')) return TOP.workflow;
  if (HOOK_PATH.test(path) || (hooks !== null && path.startsWith(hooks))) return TOP.hook;
  if (isInBotsFolder(path)) return TOP.bot;
  if (isWithScripts) return TOP.scripts;
  if (statusOf(change) === 'mode' || (change.kind === 'new' && isExecutable(change))) return TOP.executable;
  return statusOf(change) === 'link' ? TOP.link : null;
}

function isExecutable(change: Change): boolean {
  return change.stat?.isFile() === true && (change.stat.mode & ANY_EXECUTE_BIT) !== 0;
}

function statusOf(change: Change): ChangeStatus {
  if (change.stat?.isSymbolicLink() === true) return 'link';
  if (change.kind === 'changed' && isExecutable(change) && change.base?.mode !== EXECUTABLE_MODE) return 'mode';
  return change.kind;
}

/** Count changes by their top folder, the fullest one first. */
function countFolders(changes: readonly Change[], clean: (text: string) => string): ChangedFolder[] {
  const folders = new Map<Key, ChangedFolder>();
  for (const { key, kind } of changes) {
    const top = key.includes('/') ? key.slice(0, key.indexOf('/') + 1) : './';
    const folder = folders.get(top) ?? { path: clean(toText(top)), new: 0, changed: 0, deleted: 0 };
    folder[kind] += 1;
    folders.set(top, folder);
  }
  const size = (folder: ChangedFolder): number => folder.new + folder.changed + folder.deleted;
  return [...folders.values()].sort((a, b) => size(b) - size(a) || (a.path < b.path ? -1 : 1));
}

// ───────────────────────────────────────────────────────────────────
// 7. THE CHANGE
// ───────────────────────────────────────────────────────────────────

/**
 * Measure what differs between a run's tree and the commit it started from.
 *
 * A file the checkout ignores is left out, but one the commit holds is not,
 * even when an ignore rule names it. A run's own commits hide nothing.
 *
 * @param input - The tree, its commit and the time there is.
 * @returns The change. It never throws: a tree that is gone or cannot be read is `failed`.
 */
export function measureChange(input: MeasureChangeInput): RunChange {
  const found: Change[] = [];
  try {
    const timeoutMs = input.timeoutMs ?? MEASURE_MS;
    const git = gitWithin(timeoutMs);
    const deadline = performance.now() + timeoutMs;
    const isLate = (): boolean => performance.now() >= deadline;
    const realTree = realpathSync.native(input.treePath);
    const root = toKey(realTree);
    if (!findChanges(git, input, root, found, isLate)) return none(found.length > MAX_NAMES ? 'too-large' : 'failed');

    const clean = input.clean ?? ((text: string): string => text);
    const hooks = found.length === 0 ? null : hooksFolder(git, input);
    const scripts = withChangedScripts(git, input, realTree, found);
    const ranks = new Map(found.map((change) => [change, topRank(change, hooks, scripts.has(change)) ?? Infinity]));
    const rank = (change: Change): number => ranks.get(change) as number;
    const byRank = [...found].sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b)));
    const isCounted = found.length > MAX_NAMES;
    // A bot could fill the top group too. What has no row left there is counted with the rest and not lost.
    const named = isCounted ? byRank.filter((change) => rank(change) !== Infinity).slice(0, MAX_NAMES) : byRank;

    const lines = compareFiles(git, input, realTree, named);
    // A file without a number may be the largest of all.
    const size = (change: Change): number => {
      const { added, removed } = lines.get(change) ?? NOT_COMPARED;
      return added === null || removed === null ? Infinity : added + removed;
    };
    named.sort((a, b) => {
      if (rank(a) !== rank(b)) return rank(a) - rank(b);
      return size(a) === size(b) ? (a.key < b.key ? -1 : 1) : size(b) - size(a);
    });

    let room = MAX_ALL_PATCHES_BYTES;
    const files = named.map((change): ChangedFile => {
      const { patch, ...rest } = lines.get(change) ?? NOT_COMPARED;
      const status = statusOf(change);
      const file: ChangedFile = {
        path: clean(toText(change.key)),
        status,
        ...(status === 'link' ? { linkTo: clean(readlinkSync(placeOf(root, change.key), 'utf8')) } : {}),
        top: rank(change) !== Infinity,
        ...rest,
      };
      if (patch === undefined) return file;
      const bytes = Buffer.byteLength(patch);
      if (bytes > room) return { ...file, cut: { at: 0, lines: countLines(patch).rows, chars: patch.length } };
      room -= bytes;
      return { ...file, patch };
    });
    const sum = (side: 'added' | 'removed'): number | null =>
      isCounted ? null : files.reduce<number | null>((total, file) => (total === null || file[side] === null ? null : total + file[side]), 0);
    const isNamed = new Set(named);
    return {
      state: 'read',
      files,
      folders: isCounted ? countFolders(found.filter((change) => !isNamed.has(change)), clean) : [],
      added: sum('added'),
      removed: sum('removed'),
    };
  } catch {
    // Whatever went wrong, the person who is asked must read that the change is not known.
    return none(found.length > MAX_NAMES ? 'too-large' : 'failed');
  }
}

/**
 * When the first bot got this run's tree. A run that goes on after an answer
 * works in the tree of the run that asked, whose changes are part of the
 * question too, so the start of the run that made the tree is the one that counts.
 *
 * @returns The moment, or null when the records do not say it.
 */
function treeStartedAt(stateRoot: string, record: RunRecord): number | null {
  const seen = new Set<string>();
  for (let current = record; !seen.has(current.identity.runId); ) {
    seen.add(current.identity.runId);
    // A run that takes a tree over has no setup time of its own.
    if ((current.evidence.worktree?.setupMs ?? 0) > 0) {
      const startedAt = Date.parse(current.dispatch.dispatchedAt);
      return Number.isNaN(startedAt) ? null : startedAt;
    }
    const before = current.request.resumedItemId ?? null;
    const read = before === null ? null : readRunRecord(stateRoot, record.identity.repository, before);
    if (read === null || !read.ok || read.value.record.evidence.worktreePath !== record.evidence.worktreePath) return null;
    current = read.value.record;
  }
  return null;
}

/**
 * The change of a recorded run, for its question and for the check of an answer.
 *
 * @param stateRoot - Where the records of the runs before this one stand.
 * @param options - `clean` removes stored secrets and is not left out for a text a person or a chat gets.
 * @returns The change, `not-measured` for a run that worked in the checkout and
 *   could write there, or null for one that could not write. A tree that was
 *   removed held no change, since a changed one is kept.
 */
export function runChange(
  stateRoot: string,
  record: RunRecord,
  options: Pick<MeasureChangeInput, 'env' | 'clean' | 'timeoutMs'>,
): RunChange | null {
  const tree = record.evidence.worktree ?? null;
  if (tree === null) return record.posture.sandbox === 'read-only' ? null : none('not-measured');
  if (tree.disposition === 'removed') return { ...none('read'), added: 0, removed: 0 };
  if (record.evidence.worktreePath === null || tree.baseCommit === null) return none('failed');
  return measureChange({
    ...options,
    checkoutRoot: record.identity.repositoryPath,
    treePath: record.evidence.worktreePath,
    baseCommit: tree.baseCommit,
    links: tree.links,
    createdDirs: tree.createdDirs,
    startedAt: treeStartedAt(stateRoot, record),
  });
}
