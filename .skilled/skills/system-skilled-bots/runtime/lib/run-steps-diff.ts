// ───────────────────────────────────────────────────────────────────
// MODULE: Run Steps Diff
// ───────────────────────────────────────────────────────────────────
//
// Codex names the files it changed and not what it changed in them. For a run
// with a tree of its own this module fills that in: it compares a file on disk
// with the commit the run started from. That is every change so far and not
// one step's part, so each diff says so in its first line.
//
// Everything in the tree is the bot's to write, and git takes programs to run
// from a repository's config and attributes. So git never runs inside the
// tree. The old text is read as a blob from the main checkout, which runs no
// filter, and two plain copies are compared in a temp folder where git is told
// there is no repository. The main checkout's own config is not trusted either: a bot
// can reach it through its tree, so no command here is one that starts a
// program from it.
//
// The text that comes back holds what the file holds. A caller that writes it
// anywhere passes `clean` and removes secrets from the result as well.

import { spawnSync } from 'node:child_process';
import { closeSync, constants, fstatSync, lstatSync, mkdtempSync, openSync, readlinkSync, readSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { devNull, tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** One changed file of a run that has a tree of its own. */
export interface FileDiffInput {
  /** The main checkout, the only repository git is asked. */
  checkoutRoot: string;
  treePath: string;
  baseCommit: string;
  /** The changed file, absolute or from the tree's root. */
  path: string;
  /** `add`, `update` or `delete`. Only a deleted file may be missing on disk. */
  change: string;
  env: NodeJS.ProcessEnv;
  /** The most time all git calls for this file may take together. */
  timeoutMs: number;
  /**
   * Removes secrets from a file's whole text before the comparison. A comparison
   * shows single lines, and a short line of a stored value is not known alone.
   */
  clean?: (text: string) => string;
}

/** Runs git and returns what it printed, or null when it failed or took too long. */
type Git = (args: string[], options: { cwd: string; env: NodeJS.ProcessEnv; maxBuffer: number; okCodes?: number[] }) => { code: number; stdout: Buffer } | null;

const LABEL = '# all changes so far';

/** A file larger than this keeps its path only. */
const MAX_FILE_BYTES = 1_048_576;

/** Two files at the limit, with a sign before each line of one character, still fit. */
const MAX_DIFF_BYTES = 8 * MAX_FILE_BYTES;

/** Variables that would point a git child at another repository than the checkout. */
const GIT_REDIRECT_KEYS = ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_OBJECT_DIRECTORY', 'GIT_NAMESPACE'];

/** Refuses a link. The macOS flag does so anywhere in the path, but Node does not name it and it cannot stand beside the other one. */
const NO_LINK = process.platform === 'darwin' ? 0x2000_0000 : constants.O_NOFOLLOW;

/** The modes of a plain file in a commit. A link or a submodule has another one. */
const FILE_MODES = new Set(['100644', '100755']);

// ───────────────────────────────────────────────────────────────────
// 2. THE FILE ON DISK
// ───────────────────────────────────────────────────────────────────

function isMissing(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | null)?.code;
  return code === 'ENOENT' || code === 'ENOTDIR';
}

/**
 * The file's real place, with every link in the folders above it followed. A
 * deleted file may have lost those folders too, so the nearest one left counts.
 *
 * @returns The path, or null when it is not inside the tree.
 */
function placeInTree(realTree: string, path: string): string | null {
  let folder = dirname(resolve(realTree, path));
  let rest = basename(resolve(realTree, path));
  for (;;) {
    try {
      // The native form also gives each folder the name it has on disk, which the ignore rules are written for.
      const place = join(realpathSync.native(folder), rest);
      return place.startsWith(`${realTree}${sep}`) ? place : null;
    } catch (error: unknown) {
      if (!isMissing(error)) throw error;
      rest = join(basename(folder), rest);
      folder = dirname(folder);
    }
  }
}

/** The file's bytes, `missing` when there is none, or null when it may not be shown. */
function readPlainFile(place: string): Buffer | 'missing' | null {
  let fd: number;
  try {
    // Without O_NONBLOCK a named pipe would hold the recorder up for ever.
    fd = openSync(place, constants.O_RDONLY | NO_LINK | constants.O_NONBLOCK);
  } catch (error: unknown) {
    return isMissing(error) ? 'missing' : null;
  }
  try {
    const opened = fstatSync(fd);
    if (!opened.isFile() || opened.size > MAX_FILE_BYTES) return null;
    // The bot is still at work and can put a link in place of a folder just before the open, which
    // O_NOFOLLOW does not see, and take it away again before the look below. Linux names what was opened.
    if (process.platform === 'linux' && readlinkSync(`/proc/self/fd/${fd}`) !== place) return null;
    // What was opened must stand at this place, under this very name. In other capitals it would pass
    // the ignore rules and look new, since git knows the file by the name on disk.
    const standing = lstatSync(place);
    if (realpathSync.native(place) !== place || standing.dev !== opened.dev || standing.ino !== opened.ino) return null;
    // One byte more than allowed shows a file that grew after its size was read.
    const bytes = Buffer.alloc(MAX_FILE_BYTES + 1);
    let length = 0;
    for (let read = -1; read !== 0 && length < bytes.length; length += read) read = readSync(fd, bytes, length, bytes.length - length, null);
    return length > MAX_FILE_BYTES ? null : bytes.subarray(0, length);
  } finally {
    closeSync(fd);
  }
}

// ───────────────────────────────────────────────────────────────────
// 3. GIT
// ───────────────────────────────────────────────────────────────────

function gitWithin(timeoutMs: number): Git {
  const deadline = performance.now() + timeoutMs;
  return (args, { cwd, env, maxBuffer, okCodes = [0] }) => {
    const timeout = Math.floor(deadline - performance.now());
    // Zero would mean no limit at all.
    if (timeout <= 0) return null;
    const run = spawnSync('git', ['-c', 'core.fsmonitor=false', ...args], {
      cwd,
      env,
      maxBuffer,
      timeout,
      killSignal: 'SIGKILL',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    if (run.error !== undefined || run.status === null || !okCodes.includes(run.status)) return null;
    return { code: run.status, stdout: run.stdout };
  };
}

/**
 * The environment for the main checkout. A blob missing there must not be
 * fetched, because the config names the program for that. The config can also
 * name another folder to take the ignore rules from, and a ref can put another
 * text in a blob's place.
 */
function checkoutEnv(input: FileDiffInput): NodeJS.ProcessEnv {
  const out = { ...input.env };
  for (const key of GIT_REDIRECT_KEYS) delete out[key];
  return { ...out, GIT_WORK_TREE: input.checkoutRoot, GIT_NO_REPLACE_OBJECTS: '1', GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '' };
}

/** The file as the base commit holds it, `missing` when it does not, or null when it may not be shown or cannot be read. */
function readBase(git: Git, input: FileDiffInput, name: string): Buffer | 'missing' | null {
  const at = { cwd: input.checkoutRoot, env: checkoutEnv(input), maxBuffer: MAX_FILE_BYTES };
  // Reading the blob by name fails alike for a file the base does not hold and for a broken read.
  // Taking the second for the first would show a whole file as new.
  const listed = git(['--literal-pathspecs', 'ls-tree', '-z', '--full-tree', input.baseCommit, '--', name], at);
  if (listed === null) return null;
  if (listed.stdout.length === 0) return 'missing';
  const [mode = '', , id = ''] = listed.stdout.toString('utf8').split(/[ \t]/, 3);
  return FILE_MODES.has(mode) ? git(['cat-file', 'blob', id], at)?.stdout ?? null : null;
}

/** A side with its secrets removed. One that held none keeps its bytes, so the comparison stays exact. */
function cleaned(side: Buffer | 'missing', clean: FileDiffInput['clean']): Buffer | 'missing' {
  // A binary file gives no comparison, so nothing of it is shown.
  if (side === 'missing' || clean === undefined || side.includes(0)) return side;
  const text = side.toString('utf8');
  const safe = clean(text);
  return safe === text ? side : Buffer.from(safe);
}

/** Compare two texts in a folder of their own, under names that say nothing. */
function diffCopies(git: Git, env: NodeJS.ProcessEnv, sides: { old: Buffer | 'missing'; new: Buffer | 'missing' }): string | null {
  const folder = mkdtempSync(join(realpathSync(tmpdir()), 'bots-diff-'));
  try {
    const names = (['old', 'new'] as const).map((side) => {
      const content = sides[side];
      if (content === 'missing') return devNull;
      // A bot may write in the temp folder too. A link it puts here first must not be written through.
      writeFileSync(join(folder, side), content, { mode: 0o600, flag: 'wx' });
      return side;
    });
    const compared = git(['diff', '--no-index', '--no-ext-diff', '--no-textconv', '--', ...names], {
      cwd: folder,
      // No home folder, so no config or attributes of the operator either, which could change the text's
      // form. A repository that is none keeps git from looking for one, in this folder or above it.
      env: { PATH: env.PATH, GIT_CONFIG_NOSYSTEM: '1', GIT_ATTR_NOSYSTEM: '1', GIT_DIR: devNull },
      maxBuffer: MAX_DIFF_BYTES,
      okCodes: [0, 1],
    });
    const text = compared?.stdout.toString('utf8') ?? '';
    const start = text.search(/^@@ /m);
    if (start === -1) return null;
    // Behind the second @@ git repeats an earlier line and cuts it short. Half a secret would be found by no search.
    return text.slice(start).replace(/(^|\n)(@@ [^@\n]* @@)[^\n]*/g, '$1$2');
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

// ───────────────────────────────────────────────────────────────────
// 4. THE DIFF
// ───────────────────────────────────────────────────────────────────

/**
 * Show how one file of a run differs from the commit the run started from.
 *
 * @param input - The run's tree and base commit, the file and the time there is.
 * @returns The label line and the hunks, not yet cleaned, or null when there is
 *   nothing to show: the text is the same, or the file is outside the tree, a
 *   link, ignored by the main checkout, binary, over 1 MB or cannot be compared
 *   in time.
 */
export function fileDiff(input: FileDiffInput): string | null {
  try {
    const git = gitWithin(input.timeoutMs);
    const realTree = realpathSync.native(input.treePath);
    const place = placeInTree(realTree, input.path);
    if (place === null) return null;
    // The real place is asked about, so a link to an ignored folder does not get round the rules.
    const name = relative(realTree, place);
    // The dot keeps git from reading a name that starts with a colon as a search pattern.
    const ignored = git(['check-ignore', '-q', '--no-index', '--', `./${name}`], {
      cwd: input.checkoutRoot,
      env: checkoutEnv(input),
      maxBuffer: MAX_FILE_BYTES,
      okCodes: [0, 1],
    });
    if (ignored?.code !== 1) return null;

    const onDisk = readPlainFile(place);
    if (onDisk === null || (onDisk === 'missing' && input.change !== 'delete')) return null;
    const base = readBase(git, input, name);
    if (base === null || (base === 'missing' && onDisk === 'missing')) return null;
    const hunks = diffCopies(git, input.env, { old: cleaned(base, input.clean), new: cleaned(onDisk, input.clean) });
    return hunks === null ? null : `${LABEL}\n${hunks}`;
  } catch {
    // A step without its diff still names its file, so no failure here is worth more than that.
    return null;
  }
}
