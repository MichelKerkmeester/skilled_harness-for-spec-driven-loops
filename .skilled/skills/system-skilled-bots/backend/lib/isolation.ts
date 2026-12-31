// ───────────────────────────────────────────────────────────────────
// MODULE: Worktree Isolation
// ───────────────────────────────────────────────────────────────────
//
// A bot that declares `isolation: worktree` edits in a tree of its own, so
// an unattended run never writes into the operator's working tree. The tree
// comes from sk-git's numbering script, which allocates the number under a
// lock and creates the branch, because a bot must never create a branch
// with git primitives and two concurrent runs must never share a number.
// The tree is placed under the configured worktree base, the one the reaper
// also reads, outside the checkout and outside the Skilled tree, and
// gets the launcher's shared paths as links instead of a full install, so
// setup needs no network.
//
// Links are the one hazard: a removal that walks into a link reaches the
// main checkout's dependencies. So every link made is recorded, and a tree
// is removed only after each recorded link is unlinked as a link, never
// followed. A tree is removed only when it is clean, gitignored files
// included, still at its base commit and has no stash; anything else is
// kept and reported, because losing a bot's work is worse than a tree left
// on disk. A run never forces a removal: git's own refusal is a reason to
// keep the tree. Only a caller that has published or given up the work
// forces one, through the release.
//
// A tree can start at a given commit instead of HEAD. That commit is someone
// else's work, so it may not bring a file the coding CLI takes as an
// instruction, and no git hook runs while its files stand on disk.

import { spawnSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmdirSync,
  rmSync,
  symlinkSync,
  unlinkSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

import { isInBotsFolder, ROOT_BOTS_FOLDER, SKILLED_BOTS_FOLDER } from './bots-folder.cjs';
import { WORK_COMMIT_PATTERN } from './request-record.js';

import type { RepoConfig, Result } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** sk-git's numbering script: the only code that may allocate a number and create a bot's branch. */
export const NAMING_SCRIPT = resolve(import.meta.dirname, '..', '..', '..', 'sk-git', 'scripts', 'worktree-naming.sh');

/** The session launcher, whose default shared-path list a bot tree links. Read as text, never run. */
export const LAUNCHER_SCRIPT = resolve(import.meta.dirname, '..', '..', '..', '..', 'bin', 'worktree-session.sh');

/** The checker invariant a definition fails when its worktree cannot be provisioned. */
export const WORKTREE_SHARED_PATHS_INVARIANT = 'worktree-shared-paths-unresolved';

/** The environment variable the launcher reads to replace its shared-path list. */
export const SHARED_PATHS_ENV = 'SPECKIT_WORKTREE_SHARED_PATHS';

/** The environment variable the numbering script reads for the worktree base. */
export const WORKTREE_BASE_ENV = 'SPECKIT_WORKTREE_BASE';

/**
 * The files a coding CLI loads from its working folder on its own, matched
 * without regard to case. A name in `anyFolder` counts everywhere but under
 * the bots folders, which no run reads from its tree.
 */
export const INSTRUCTION_FILES = {
  anyFolder: ['AGENTS.md', 'AGENTS.override.md', 'CLAUDE.md', 'CLAUDE.local.md'],
  fromRoot: ['.mcp.json', '.agents/', '.claude/', '.codex/', '.opencode/', 'opencode.json', '.skilled/hooks/', '.skilled/bin/'],
} as const;

/** A hooks folder set relative to the checkout would resolve inside the tree and run the commit's own files. */
const NO_HOOKS = ['-c', 'core.hooksPath=/dev/null'];

const GIT_TIMEOUT_MS = 30_000;
/** The full file list of a large repository is far above the one MiB a child may print by default. */
const TREE_LIST_BYTES = 256 * 1024 * 1024;
const CREATE_TIMEOUT_MS = 120_000;
/** As many links in a row as the kernel follows. */
const MAX_LINK_HOPS = 40;

/** The exit the numbering script returns when the tree exists but provisioning failed. */
const HALF_PROVISIONED_EXIT = 3;

/** Variables that would point a git child at another repository than the checkout. */
const GIT_REDIRECT_KEYS = ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_OBJECT_DIRECTORY', 'GIT_NAMESPACE'];

/** Identifies which source supplied a shared-path list. */
export type SharedPathSource = 'config' | 'env' | 'launcher';

/** Holds the resolved shared paths and the source they came from. */
export interface SharedPaths {
  paths: string[];
  source: SharedPathSource;
}

/** Holds the absolute worktree base and the source it came from. */
export interface WorktreeBase {
  base: string;
  source: 'env' | 'git-config';
}

/** A shared path that was not linked, and why. */
export interface SkippedPath {
  path: string;
  why: 'absent' | 'outside-checkout' | 'destination-exists' | 'outside-worktree' | 'absolute-workspace-link';
}

/** A bot worktree as made: enough to dispatch into it and to undo it safely. */
export interface BotWorktree {
  path: string;
  branch: string;
  /** Where the base came from; a base from the environment is reapable only from a shell that sets it too. */
  baseSource: WorktreeBase['source'] | null;
  baseCommit: string;
  /** Set only for a tree that was made at a given commit, and then equal to `baseCommit`. */
  workCommit?: string;
  links: string[];
  createdDirs: string[];
  skipped: SkippedPath[];
  setupMs: number;
}

/** Holds the made tree, or a refusal with the tree it kept when one exists. */
export type CreateWorktreeResult =
  | { ok: true; value: BotWorktree }
  | { ok: false; reason: string; detail?: string; kept: BotWorktree | null };

/** Holds everything one worktree creation needs. */
export interface CreateWorktreeInput {
  checkoutRoot: string;
  skilledTree: string;
  botId: string;
  config: Pick<RepoConfig, 'worktreeSharedPaths' | 'worktreeLeaveOut'>;
  /** The bot's bound spec folder, checkout-relative. Its files are never left out of a lean copy. */
  boundSpecFolder?: string | null;
  env: NodeJS.ProcessEnv;
  /** The full id of the commit the tree starts at. Absent for the checkout's HEAD. */
  workCommit?: string;
  /** Replaces sk-git's numbering script; only tests point it at a stub. */
  namingScript?: string;
  /** Replaces the launcher the default shared-path list is read from. */
  launcherScript?: string;
}

/** The part of a tree that inspection and removal need. */
export type TreeHandle = Pick<BotWorktree, 'path' | 'branch' | 'baseCommit' | 'workCommit' | 'links' | 'createdDirs'>;

/** Holds the reason a tree is kept, or null when it may be removed. */
export interface WorktreeVerdict {
  /** Null for a clean tree at its base commit with no stash. */
  keptReason: string | null;
  detail: string | null;
}

/** Holds the disposition of a finished tree and the reason it was kept. */
export interface FinishResult {
  disposition: 'removed' | 'kept';
  keptReason: string | null;
  detail: string | null;
}

// ───────────────────────────────────────────────────────────────────
// 2. PATH HELPERS
// ───────────────────────────────────────────────────────────────────

function isWithin(child: string, parent: string): boolean {
  const rel = relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

function isStrictlyInside(child: string, parent: string): boolean {
  return child !== parent && isWithin(child, parent);
}

/** Canonical form of a path that may not exist yet: the nearest existing ancestor, resolved, plus the rest. */
function canonicalPath(path: string): string {
  const absolute = resolve(path);
  let existing = absolute;
  const rest: string[] = [];
  while (!existsSync(existing)) {
    const parent = dirname(existing);
    if (parent === existing) break;
    rest.unshift(basename(existing));
    existing = parent;
  }
  let real = existing;
  try {
    real = realpathSync(existing);
  } catch {
    real = existing;
  }
  return join(real, ...rest);
}

/** A copy of the environment that points git at no other repository than the folder it is given. */
export function gitEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const out: NodeJS.ProcessEnv = { ...env };
  for (const key of GIT_REDIRECT_KEYS) delete out[key];
  return out;
}

function git(
  cwd: string,
  args: string[],
  env: NodeJS.ProcessEnv,
  options: { input?: string | Buffer; maxBuffer?: number } = {},
): { status: number | null; stdout: string; stderr: string } {
  // The sparse setting makes a lean copy show a change to a left-out file.
  // It does nothing on a whole copy, so every call here carries it.
  const run = spawnSync('git', ['-C', cwd, '-c', 'core.fsmonitor=false', '-c', 'core.sparseCheckout=true', ...args], {
    encoding: 'utf8',
    env: gitEnv(env),
    timeout: GIT_TIMEOUT_MS,
    ...options,
  });
  return {
    status: run.error !== undefined ? null : run.status,
    stdout: typeof run.stdout === 'string' ? run.stdout : '',
    stderr: typeof run.stderr === 'string' ? run.stderr : '',
  };
}

/** Git as `git` above, with its output kept as bytes. A file name that is no UTF-8 survives only so. */
function gitBytes(
  cwd: string,
  args: string[],
  env: NodeJS.ProcessEnv,
  options: { input?: string | Buffer; maxBuffer?: number } = {},
): { status: number | null; stdout: Buffer; stderr: string } {
  const run = spawnSync('git', ['-C', cwd, '-c', 'core.fsmonitor=false', '-c', 'core.sparseCheckout=true', ...args], {
    encoding: null,
    env: gitEnv(env),
    timeout: GIT_TIMEOUT_MS,
    ...(options.input !== undefined ? { input: options.input } : {}),
    ...(options.maxBuffer !== undefined ? { maxBuffer: options.maxBuffer } : {}),
  });
  return {
    status: run.error !== undefined ? null : run.status,
    stdout: Buffer.isBuffer(run.stdout) ? run.stdout : Buffer.alloc(0),
    stderr: Buffer.isBuffer(run.stderr) ? run.stderr.toString('utf8') : '',
  };
}

function lastLine(text: string): string {
  const lines = text.trim().split('\n');
  return (lines[lines.length - 1] ?? '').trim();
}

// ───────────────────────────────────────────────────────────────────
// 3. SHARED PATHS
// ───────────────────────────────────────────────────────────────────

/**
 * The folder the launcher calls the checkout's source root: `.skilled` when
 * it holds the spec kit, else `.opencode`. The launcher's list is written
 * under that root, so the same choice must be made here. A tree that ships
 * the bots without the spec kit is named by the bots skill it does hold.
 */
export function sourceRootName(checkoutRoot: string): string {
  for (const skill of ['system-spec-kit', 'system-skilled-bots']) {
    for (const name of ['.skilled', '.opencode']) {
      if (existsSync(join(checkoutRoot, name, 'skills', skill, 'SKILL.md'))) return name;
    }
  }
  return '.opencode';
}

/**
 * Read the launcher's default shared-path list from its source text, with
 * `$root` replaced by the checkout's source root. The launcher is never run:
 * it starts a session when executed.
 *
 * @returns The list, or `worktree-shared-paths-unresolved` when the launcher or its list cannot be read.
 */
export function launcherSharedPaths(sourceRoot: string, launcherScript: string = LAUNCHER_SCRIPT): Result<string[]> {
  let text: string;
  try {
    text = readFileSync(launcherScript, 'utf8');
  } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException | null)?.code;
    return { ok: false, reason: WORKTREE_SHARED_PATHS_INVARIANT, detail: `launcher unreadable (${code ?? 'unknown error'})` };
  }
  const match = /default_shared_paths\(\)\s*\{[\s\S]*?cat <<PATHS\r?\n([\s\S]*?)\r?\nPATHS/.exec(text);
  if (match === null) return { ok: false, reason: WORKTREE_SHARED_PATHS_INVARIANT, detail: 'launcher holds no default_shared_paths list' };
  const paths = (match[1] ?? '')
    .split('\n')
    .map((line) => line.trim().replaceAll('$root', sourceRoot))
    .filter((line) => line !== '');
  return { ok: true, value: paths };
}

function safeRelative(entry: string): string | null {
  const trimmed = entry.trim();
  if (trimmed === '' || isAbsolute(trimmed) || trimmed.includes('$')) return null;
  const segments = trimmed.split(/[\\/]+/).filter((segment) => segment !== '' && segment !== '.');
  if (segments.length === 0 || segments.includes('..')) return null;
  return segments.join('/');
}

/**
 * Resolve the shared-path list a bot worktree links: `worktreeSharedPaths`
 * in `bots/config.json`, else `SPECKIT_WORKTREE_SHARED_PATHS`, else the
 * launcher's default. The checker calls this same function, so a definition
 * that passes the checker cannot fail here.
 *
 * Every entry must be a relative path that stays inside the checkout. The
 * launcher skips an unsafe entry; a bot refuses the whole list, because an
 * unattended run must not quietly start with less than its author declared.
 *
 * @returns The list and where it came from, or `worktree-shared-paths-unresolved`.
 */
export function resolveSharedPaths(input: {
  checkoutRoot: string;
  config: Pick<RepoConfig, 'worktreeSharedPaths'>;
  env: NodeJS.ProcessEnv;
  launcherScript?: string;
}): Result<SharedPaths> {
  let raw: string[];
  let source: SharedPathSource;
  const fromEnv = input.env[SHARED_PATHS_ENV];
  if (input.config.worktreeSharedPaths !== undefined) {
    raw = input.config.worktreeSharedPaths;
    source = 'config';
  } else if (fromEnv !== undefined && fromEnv.trim() !== '') {
    raw = fromEnv.split(/[:\n]/).filter((entry) => entry.trim() !== '');
    source = 'env';
  } else {
    const fromLauncher = launcherSharedPaths(sourceRootName(input.checkoutRoot), input.launcherScript);
    if (!fromLauncher.ok) return fromLauncher;
    raw = fromLauncher.value;
    source = 'launcher';
  }
  const paths: string[] = [];
  for (const entry of raw) {
    const safe = safeRelative(entry);
    if (safe === null) {
      return { ok: false, reason: WORKTREE_SHARED_PATHS_INVARIANT, detail: `${source} entry "${entry}" is not a relative path inside the checkout` };
    }
    if (!paths.includes(safe)) paths.push(safe);
  }
  return { ok: true, value: { paths, source } };
}

// ───────────────────────────────────────────────────────────────────
// 4. BASE
// ───────────────────────────────────────────────────────────────────

/** The main checkout behind a folder: the folder itself, or the checkout a linked worktree belongs to. */
export function mainCheckout(checkoutRoot: string, env: NodeJS.ProcessEnv): string {
  const common = git(checkoutRoot, ['rev-parse', '--path-format=absolute', '--git-common-dir'], env);
  return canonicalPath(common.status === 0 ? dirname(common.stdout.trim()) : checkoutRoot);
}

/**
 * Resolve where bot worktrees go, the way the numbering script and the
 * reaper both read it: the run's `SPECKIT_WORKTREE_BASE`, else the
 * repository's `speckit.worktreeBase` git config. `~` expands to HOME and a
 * relative value resolves against the main checkout, the parent of the
 * common git dir. The script's own last resort is a folder inside the
 * checkout, and any other default would put the tree where the reaper's
 * numbered lane cannot judge it, so an unconfigured base is refused.
 *
 * @returns The absolute base and where it came from, or a refusal:
 *   `worktree-base-unconfigured`, `worktree-base-inside-checkout` or
 *   `worktree-base-inside-skilled-tree`.
 */
export function resolveWorktreeBase(input: { checkoutRoot: string; skilledTree: string; env: NodeJS.ProcessEnv }): Result<WorktreeBase> {
  const home = input.env.HOME?.trim() || homedir();
  const checkout = canonicalPath(input.checkoutRoot);
  const mainToplevel = mainCheckout(input.checkoutRoot, input.env);

  let raw = input.env[WORKTREE_BASE_ENV]?.trim() ?? '';
  let source: WorktreeBase['source'] = 'env';
  if (raw === '') {
    const configured = git(input.checkoutRoot, ['config', '--get', 'speckit.worktreeBase'], input.env);
    raw = configured.status === 0 ? configured.stdout.trim() : '';
    source = 'git-config';
  }
  if (raw === '') {
    return {
      ok: false,
      reason: 'worktree-base-unconfigured',
      detail: 'set a base outside the checkout: git config speckit.worktreeBase <dir>, or run bots setup',
    };
  }
  if (raw === '~') raw = home;
  else if (raw.startsWith('~/')) raw = join(home, raw.slice(2));
  const base = isAbsolute(raw) ? raw : join(mainToplevel, raw);

  const canonical = canonicalPath(base);
  for (const inside of [checkout, mainToplevel]) {
    if (isWithin(canonical, inside)) {
      return { ok: false, reason: 'worktree-base-inside-checkout', detail: `${source} base ${base} is inside ${inside}` };
    }
  }
  const skilled = canonicalPath(input.skilledTree);
  if (isWithin(canonical, skilled)) {
    return { ok: false, reason: 'worktree-base-inside-skilled-tree', detail: `${source} base ${base} is inside ${input.skilledTree}` };
  }
  return { ok: true, value: { base: canonical, source } };
}

/**
 * The slug a bot's tree is named by: `bot-<id>`, with the hyphen runs the
 * bot id grammar allows but the numbering script rejects collapsed.
 */
export function worktreeSlug(botId: string): string {
  return `bot-${botId}`.replace(/-+/g, '-').replace(/-$/, '');
}

// ───────────────────────────────────────────────────────────────────
// 5. LINKS
// ───────────────────────────────────────────────────────────────────

/** Make a folder and any missing parent inside the tree, recording each one made. */
function mkdirRecorded(dir: string, treeReal: string, createdDirs: string[]): boolean {
  const missing: string[] = [];
  let cursor = dir;
  while (!existsSync(cursor)) {
    missing.unshift(cursor);
    const parent = dirname(cursor);
    if (parent === cursor) return false;
    cursor = parent;
  }
  // The deepest existing folder must be a real folder inside the tree: a link
  // made under a linked ancestor would land in whatever that ancestor names.
  if (lstatSync(cursor).isSymbolicLink() || !isWithin(realpathSync(cursor), treeReal)) return false;
  for (const folder of missing) {
    mkdirSync(folder);
    createdDirs.push(folder);
  }
  return true;
}

/**
 * Workspace packages a dependency root holds as links back into the checkout
 * it was installed from. Shared wholesale, their relative text would resolve
 * into the main checkout, and the bot would read code it never edited.
 */
function workspaceSelfLinks(rootReal: string, checkoutReal: string): string[] {
  const found: string[] = [];
  let scopes: string[];
  try {
    scopes = readdirSync(rootReal);
  } catch {
    return found;
  }
  for (const scope of scopes) {
    const scopePath = join(rootReal, scope);
    let isDir = false;
    try {
      const stat = lstatSync(scopePath);
      isDir = stat.isDirectory() && !stat.isSymbolicLink();
    } catch {
      isDir = false;
    }
    if (!isDir) continue;
    for (const name of readdirSync(scopePath)) {
      const entry = join(scopePath, name);
      if (!lstatSync(entry).isSymbolicLink()) continue;
      let resolved: string;
      try {
        resolved = realpathSync(entry);
      } catch {
        continue;
      }
      if (isStrictlyInside(resolved, checkoutReal) && !isWithin(resolved, rootReal)) found.push(entry);
    }
  }
  return found;
}

function linkRecorded(target: string, link: string, links: string[]): void {
  symlinkSync(target, link);
  links.push(link);
}

/**
 * Link one shared path into the tree the way the launcher does. A root with
 * workspace self-links becomes a real folder: third-party entries are linked
 * one by one and each self-link is recreated from its relative text, which
 * names the tree's own copy because it sits at the same relative path. A
 * root that cannot be split that way is skipped, never linked wholesale.
 */
function linkSharedPath(
  rel: string,
  checkoutRoot: string,
  checkoutReal: string,
  tree: string,
  treeReal: string,
  links: string[],
  createdDirs: string[],
): SkippedPath | null {
  const src = join(checkoutRoot, rel);
  const dst = join(tree, rel);
  if (!existsSync(src)) return { path: rel, why: 'absent' };
  const srcReal = realpathSync(src);
  if (!isStrictlyInside(srcReal, checkoutReal)) return { path: rel, why: 'outside-checkout' };
  if (existsSync(dst) || isSymlink(dst)) return { path: rel, why: 'destination-exists' };

  const selfLinks = workspaceSelfLinks(srcReal, checkoutReal);
  const texts = new Map<string, string>();
  for (const entry of selfLinks) {
    const text = readlinkSync(entry);
    if (isAbsolute(text)) return { path: rel, why: 'absolute-workspace-link' };
    texts.set(relative(srcReal, entry), text);
  }
  if (!mkdirRecorded(dirname(dst), treeReal, createdDirs)) return { path: rel, why: 'outside-worktree' };

  if (selfLinks.length === 0) {
    linkRecorded(src, dst, links);
    return null;
  }
  const scopes = new Set([...texts.keys()].map((key) => key.split(sep)[0] as string));
  mkdirSync(dst);
  createdDirs.push(dst);
  for (const name of readdirSync(srcReal)) {
    if (!scopes.has(name)) {
      linkRecorded(join(src, name), join(dst, name), links);
      continue;
    }
    mkdirSync(join(dst, name));
    createdDirs.push(join(dst, name));
    for (const nested of readdirSync(join(srcReal, name))) {
      const key = join(name, nested);
      const text = texts.get(key);
      linkRecorded(text ?? join(src, name, nested), join(dst, name, nested), links);
    }
  }
  return null;
}

function isSymlink(path: string): boolean {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
}

// ───────────────────────────────────────────────────────────────────
// 6. CREATE
// ───────────────────────────────────────────────────────────────────

// Upper case first, because some letters meet only there on a disk that ignores case.
function fold(path: string): string {
  return path.normalize('NFC').toUpperCase().toLowerCase();
}

function isInstructionFile(path: string): boolean {
  const folded = fold(path);
  if (!isInBotsFolder(path) && INSTRUCTION_FILES.anyFolder.some((name) => basename(folded) === fold(name))) return true;
  return INSTRUCTION_FILES.fromRoot.some((entry) =>
    folded === entry
    || (entry.endsWith('/') && folded.startsWith(entry))
    // A link in the place of a parent folder replaces everything under it.
    || entry.startsWith(`${folded}/`));
}

/** The bound spec folder as a checkout-relative path, or null when it names none inside the checkout. */
function boundFolderOf(checkoutRoot: string, boundSpecFolder: string | null | undefined): string | null {
  if (boundSpecFolder === undefined || boundSpecFolder === null) return null;
  const trimmed = boundSpecFolder.trim().replace(/^\.\//, '').replace(/\/+$/, '');
  if (trimmed === '') return null;
  // A spelling with doubled separators or dot segments names the same folder as the plain one.
  const normalized = (path: string): string | null => {
    const joined = path.split('/').filter((part) => part !== '' && part !== '.').join('/');
    return joined === '' ? null : joined;
  };
  if (isAbsolute(trimmed)) {
    const rel = relative(checkoutRoot, trimmed).replaceAll(sep, '/');
    return rel === '' || rel.startsWith('../') || rel === '..' ? null : normalized(rel);
  }
  return normalized(trimmed);
}

/**
 * Whether a file must stand in every copy, whatever the leave-out globs match.
 * A bot steers itself by its instruction files and reads its own config and
 * its bound spec folder, so a copy without them could not run.
 */
function neverLeftOut(path: string, bound: string | null): boolean {
  if (isInstructionFile(path)) return true;
  const folded = fold(path);
  if (folded === ROOT_BOTS_FOLDER || folded === SKILLED_BOTS_FOLDER || isInBotsFolder(folded)) return true;
  if (folded === fold('.utcp_config.json')) return true;
  const boundFolded = bound === null ? null : fold(bound);
  return boundFolded !== null && (folded === boundFolded || folded.startsWith(`${boundFolded}/`));
}

/**
 * Find the files that a link in every copy leads to. An instruction file is
 * often a link, and a copy that holds the link without its file would run the
 * bot with no instructions. A link to a folder adds nothing, because one link
 * to a large folder would otherwise undo a leave-out the operator named.
 *
 * @returns The files, and the folders a link climbs out of, which have to stand even
 *   when all their files are left out. Paths have one character for each byte. Null
 *   when git did not answer.
 */
function filesBehindKeptLinks(treePath: string, bound: string | null, env: NodeJS.ProcessEnv): { files: Set<string>; folders: Set<string> } | null {
  const listed = gitBytes(treePath, ['ls-files', '-s', '-z'], env, { maxBuffer: TREE_LIST_BYTES });
  if (listed.status !== 0) return null;
  const files = new Set<string>();
  const links = new Map<string, string>();
  for (const entry of listed.stdout.toString('latin1').split('\0')) {
    const tab = entry.indexOf('\t');
    if (tab < 0) continue;
    const path = entry.slice(tab + 1);
    files.add(path);
    if (entry.startsWith('120000 ')) links.set(path, entry.split(' ')[1] as string);
  }
  if (links.size === 0) return { files: new Set(), folders: new Set() };
  const read = gitBytes(treePath, ['cat-file', '--batch'], env, { input: `${[...links.values()].join('\n')}\n`, maxBuffer: TREE_LIST_BYTES });
  if (read.status !== 0) return null;
  const answer = read.stdout.toString('latin1');
  const targets = new Map<string, string>();
  let at = 0;
  for (const path of links.keys()) {
    const head = answer.slice(at, answer.indexOf('\n', at));
    const size = Number(head.split(' ')[2]);
    if (!Number.isInteger(size)) return null;
    const start = at + head.length + 1;
    targets.set(path, answer.slice(start, start + size));
    at = start + size + 1;
  }
  const known = new Set(files);
  for (const path of files) {
    for (let at = path.lastIndexOf('/'); at > 0 && !known.has(path.slice(0, at)); at = path.lastIndexOf('/', at - 1)) known.add(path.slice(0, at));
  }
  // A link can spell a name in another case than the commit, which a disk that ignores case follows.
  const foldPath = (path: string): string => fold(Buffer.from(path, 'latin1').toString('utf8'));
  let folded: Map<string, string> | null = null;
  const committedName = (path: string): string | undefined => {
    if (known.has(path)) return path;
    folded ??= new Map([...known].map((name) => [foldPath(name), name]));
    return folded.get(foldPath(path));
  };
  const found = new Set<string>();
  const folders = new Set<string>();
  for (const link of links.keys()) {
    if (!neverLeftOut(Buffer.from(link, 'latin1').toString('utf8'), bound)) continue;
    // One name at a time, as the kernel does: a `..` after a linked folder climbs from the folder
    // the link leads to, so joining the whole path as text would name another file. The bound ends
    // a circle of links.
    let rest = link.split('/');
    let resolved: string[] = [];
    let hops = 0;
    while (rest.length > 0) {
      const name = rest.shift() as string;
      if (name === '' || name === '.') continue;
      if (name === '..') {
        // Above the copy there is nothing to keep, and nothing climbs out of a file.
        if (resolved.length === 0 || files.has(resolved.join('/'))) {
          resolved = [];
          break;
        }
        folders.add(resolved.join('/'));
        resolved.pop();
        continue;
      }
      const here = committedName([...resolved, name].join('/'));
      if (here === undefined) {
        resolved = [];
        break;
      }
      resolved = here.split('/');
      const target = targets.get(here);
      if (target === undefined) continue;
      found.add(here);
      hops += 1;
      if (target.startsWith('/') || hops > MAX_LINK_HOPS) {
        resolved = [];
        break;
      }
      resolved.pop();
      rest = [...target.split('/'), ...rest];
    }
    const path = resolved.join('/');
    if (files.has(path)) found.add(path);
  }
  return { files: found, folders };
}

/**
 * Find an instruction file that is a link and whose target the commit changed.
 * The diff names only the target, but the CLI loads it through the link. A
 * linked folder below a listed one, such as linked skills, is left alone,
 * because in some repositories that folder is the work itself.
 *
 * @returns The link, undefined when there is none, or null when git did not answer.
 */
function changedBehindLink(checkoutRoot: string, base: string, commit: string, env: NodeJS.ProcessEnv): string | undefined | null {
  const listed = git(checkoutRoot, ['ls-tree', '-r', '-z', commit], env, { maxBuffer: TREE_LIST_BYTES });
  if (listed.status !== 0) return null;
  for (const line of listed.stdout.split('\0')) {
    if (!line.startsWith('120000 ')) continue;
    const path = line.slice(line.indexOf('\t') + 1);
    const isNamed = INSTRUCTION_FILES.anyFolder.some((name) => basename(fold(path)) === fold(name));
    if (!isInstructionFile(path) || (!isNamed && path.split('/').length > 2)) continue;
    const targets: string[] = [];
    for (const rev of [base, commit]) {
      const read = git(checkoutRoot, ['cat-file', '-z', '--follow-symlinks', '--batch-check=%(objecttype) %(objectname)'], env, { input: `${rev}:${path}\0` });
      if (read.status !== 0) return null;
      // A link that leads nowhere is answered with the name that was asked, which holds the commit.
      targets.push(read.stdout.replaceAll(rev, ''));
    }
    const isListedFolder = INSTRUCTION_FILES.fromRoot.some((entry) => entry.startsWith(`${fold(path)}/`));
    if (targets[0] !== targets[1] && (isListedFolder || !targets[1]?.startsWith('tree '))) return path;
  }
  return undefined;
}

/**
 * Check a commit before a tree is made at it. Only the changes since the
 * merge base count, so a base that moved on is no change of the commit's.
 *
 * @returns Null for a usable commit, else the refusal.
 */
function workCommitRefusal(checkoutRoot: string, commit: string, env: NodeJS.ProcessEnv): { reason: string; detail: string } | null {
  if (!WORK_COMMIT_PATTERN.test(commit) || git(checkoutRoot, ['cat-file', '-e', `${commit}^{commit}`], env).status !== 0) {
    return { reason: 'work-commit-missing', detail: commit };
  }
  const base = git(checkoutRoot, ['merge-base', 'HEAD', commit], env);
  if (base.status !== 0) return { reason: 'work-commit-unrelated', detail: commit };
  // Without rename detection a moved instruction file still shows under its old name.
  const diff = git(checkoutRoot, ['diff', '--name-only', '-z', '--no-renames', `HEAD...${commit}`], env);
  if (diff.status !== 0) return { reason: 'work-commit-instructions', detail: 'git diff did not answer' };
  const changed = diff.stdout.split('\0').find((path) => path !== '' && isInstructionFile(path));
  if (changed !== undefined) return { reason: 'work-commit-instructions', detail: changed };
  const linked = changedBehindLink(checkoutRoot, base.stdout.trim(), commit, env);
  if (linked === null) return { reason: 'work-commit-instructions', detail: 'git did not answer for the linked files' };
  return linked === undefined ? null : { reason: 'work-commit-instructions', detail: linked };
}

/** Add one setting after any the caller passes, so it wins for every git the child starts. */
export function addGitConfig(env: NodeJS.ProcessEnv, key: string, value: string): void {
  const count = Number(env.GIT_CONFIG_COUNT ?? 0) || 0;
  env[`GIT_CONFIG_KEY_${count}`] = key;
  env[`GIT_CONFIG_VALUE_${count}`] = value;
  env.GIT_CONFIG_COUNT = String(count + 1);
  // Git reads the settings of an outer `git -c` last, so one from there would win over the count.
  if (env.GIT_CONFIG_PARAMETERS) env.GIT_CONFIG_PARAMETERS += ` '${key}=${value}'`;
}

/**
 * Make a bot's worktree: check the checkout, resolve the shared paths and the
 * base, call the numbering script's `create` with `--no-provision` and the
 * base set for that one child, then link the shared paths.
 *
 * With leave-out globs the tree is made with `--no-checkout` instead. Its
 * index is filled here and the files the globs name are marked in that index
 * without ever reaching the disk.
 *
 * `create` allocates the number under the script's lock; a separate
 * allocate call would burn a number. The base commit is passed explicitly so
 * a session's live-branch setting can never change what a bot starts from.
 * With `workCommit` the tree starts at that commit, after its checks, and a
 * commit that fails one is refused: the tree never falls back to HEAD.
 *
 * @returns The tree, or a refusal. A refusal after the tree exists carries it
 *   as `kept`, so the run can record a half-provisioned tree instead of losing it.
 */
export function createBotWorktree(input: CreateWorktreeInput): CreateWorktreeResult {
  const started = Date.now();
  const refuse = (reason: string, detail?: string): CreateWorktreeResult =>
    detail === undefined ? { ok: false, reason, kept: null } : { ok: false, reason, detail, kept: null };

  const top = git(input.checkoutRoot, ['rev-parse', '--show-toplevel'], input.env);
  const checkoutReal = canonicalPath(input.checkoutRoot);
  if (top.status !== 0 || canonicalPath(top.stdout.trim()) !== checkoutReal) {
    return refuse('checkout-not-toplevel', input.checkoutRoot);
  }
  const head = git(input.checkoutRoot, ['rev-parse', '--verify', 'HEAD^{commit}'], input.env);
  if (head.status !== 0) return refuse('checkout-has-no-commit', input.checkoutRoot);
  if (input.workCommit !== undefined) {
    const refusal = workCommitRefusal(input.checkoutRoot, input.workCommit, input.env);
    if (refusal !== null) return refuse(refusal.reason, refusal.detail);
  }
  const baseCommit = input.workCommit ?? head.stdout.trim();

  const shared = resolveSharedPaths({
    checkoutRoot: input.checkoutRoot,
    config: input.config,
    env: input.env,
    ...(input.launcherScript !== undefined ? { launcherScript: input.launcherScript } : {}),
  });
  if (!shared.ok) return refuse(shared.reason, shared.detail);
  const base = resolveWorktreeBase(input);
  if (!base.ok) return refuse(base.reason, base.detail);

  const leaveOut = (input.config.worktreeLeaveOut ?? []).filter((pattern) => pattern.trim() !== '');
  const lean = leaveOut.length > 0;

  const childEnv = gitEnv(input.env);
  delete childEnv.SPECKIT_LIVE_BRANCH;
  childEnv[WORKTREE_BASE_ENV] = base.value.base;
  if (input.workCommit !== undefined) addGitConfig(childEnv, 'core.hooksPath', '/dev/null');
  const run = spawnSync('bash', [input.namingScript ?? NAMING_SCRIPT, 'create', worktreeSlug(input.botId), baseCommit, '--no-provision', ...(lean ? ['--no-checkout'] : [])], {
    cwd: input.checkoutRoot,
    env: childEnv,
    encoding: 'utf8',
    timeout: CREATE_TIMEOUT_MS,
  });
  const stdout = typeof run.stdout === 'string' ? run.stdout : '';
  const stderr = typeof run.stderr === 'string' ? run.stderr : '';
  const line = lastLine(stdout);
  const space = line.indexOf(' ');
  const branch = space > 0 ? line.slice(0, space) : '';
  const path = space > 0 ? line.slice(space + 1) : '';
  const expected = new RegExp(`^worktrees/\\d{3}-${worktreeSlug(input.botId)}$`);
  const made = expected.test(branch) && path !== '' && existsSync(path);

  const tree: BotWorktree = {
    path,
    branch,
    baseSource: base.value.source,
    baseCommit,
    ...(input.workCommit !== undefined ? { workCommit: input.workCommit } : {}),
    links: [],
    createdDirs: [],
    skipped: [],
    setupMs: 0,
  };
  const kept = (reason: string, detail: string): CreateWorktreeResult => {
    tree.setupMs = Date.now() - started;
    const failed = made ? clearSkipWorktreeForPresentFiles(path, input.env) : null;
    const shown = [detail, failed].filter((part): part is string => part !== null && part !== '').join('; ');
    return { ok: false, reason, detail: shown, kept: made ? tree : null };
  };

  if (run.error !== undefined || run.status !== 0) {
    const why = run.error !== undefined ? run.error.message : `exit ${String(run.status)}`;
    const reason = run.status === HALF_PROVISIONED_EXIT ? 'worktree-half-provisioned' : 'worktree-create-failed';
    return kept(reason, `${why}: ${lastLine(stderr) || 'no output'}`);
  }
  if (!made) return kept('worktree-create-failed', `unexpected create output: ${line || 'none'}`);
  const treeReal = realpathSync(path);
  if (!isWithin(treeReal, base.value.base) || isWithin(treeReal, checkoutReal)) {
    return kept('worktree-half-provisioned', `tree ${path} is not under base ${base.value.base}`);
  }

  if (lean) {
    const bound = boundFolderOf(input.checkoutRoot, input.boundSpecFolder);
    // The tree holds no files yet. Fill its index and mark the left-out files
    // there, so writing the rest never writes them.
    const leanFailure = (name: string, result: { stderr: string }): CreateWorktreeResult =>
      kept('worktree-half-provisioned', `lean copy failed at ${name}: ${lastLine(result.stderr) || 'git did not answer'}`);
    const read = git(path, ['read-tree', 'HEAD'], input.env);
    if (read.status !== 0) return leanFailure('read-tree', read);
    const listed = gitBytes(path, ['ls-files', '-z', '--', ...leaveOut], input.env, { maxBuffer: TREE_LIST_BYTES });
    if (listed.status !== 0) return leanFailure('ls-files', listed);
    // Names ride as raw bytes from the listing to the marking input. Reading them as text would
    // lose the bytes of a name that is no UTF-8 and leave that file standing in the copy.
    const linked = filesBehindKeptLinks(path, bound, input.env);
    if (linked === null) return kept('worktree-half-provisioned', 'lean copy failed at the linked files: git did not answer');
    const skipped = listed.stdout.toString('latin1').split('\0')
      .filter((entry) => entry !== '' && !linked.files.has(entry) && !neverLeftOut(Buffer.from(entry, 'latin1').toString('utf8'), bound))
      .map((entry) => Buffer.from(entry, 'latin1'));
    if (skipped.length > 0) {
      const marked = git(path, ['update-index', '-z', '--skip-worktree', '--stdin'], input.env, { input: Buffer.concat(skipped.map((entry) => Buffer.concat([entry, Buffer.from('\0')]))) });
      if (marked.status !== 0) return leanFailure('update-index', marked);
    }
    const written = git(path, ['checkout-index', '-a', '-u'], input.env);
    if (written.status !== 0) return leanFailure('checkout-index', written);
    try {
      for (const folder of linked.folders) mkdirSync(Buffer.concat([Buffer.from(`${path}/`), Buffer.from(folder, 'latin1')]), { recursive: true });
    } catch (error: unknown) {
      return kept('worktree-half-provisioned', `lean copy failed at the linked folders: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  try {
    for (const rel of shared.value.paths) {
      const skipped = linkSharedPath(rel, input.checkoutRoot, checkoutReal, path, treeReal, tree.links, tree.createdDirs);
      if (skipped !== null) tree.skipped.push(skipped);
    }
  } catch (error: unknown) {
    return kept('worktree-half-provisioned', `linking failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  tree.setupMs = Date.now() - started;
  return { ok: true, value: tree };
}

/** The entry `git worktree list` holds for a folder. Undefined when it lists none, null when git did not answer. */
function listedEntry(checkoutRoot: string, path: string, env: NodeJS.ProcessEnv): string[] | undefined | null {
  const listed = git(checkoutRoot, ['worktree', 'list', '--porcelain'], env);
  if (listed.status !== 0) return null;
  const want = canonicalPath(path);
  return listed.stdout.split('\n\n').map((text) => text.split('\n')).find((lines) => {
    const line = lines.find((entry) => entry.startsWith('worktree '));
    return line !== undefined && canonicalPath(line.slice('worktree '.length)) === want;
  });
}

/**
 * Take back the tree a parked run kept, for the run that resumes it. The
 * resume must continue the parked work, so it never falls back to a fresh
 * tree: a tree that is gone, or is no longer registered with git on the same
 * branch, refuses the resume.
 *
 * @returns Nothing on success, or `parked-worktree-missing` naming what is off.
 */
export function reopenBotWorktree(checkoutRoot: string, tree: Pick<TreeHandle, 'path' | 'branch'>, env: NodeJS.ProcessEnv): Result<void> {
  const missing = (detail: string): Result<void> => ({ ok: false, reason: 'parked-worktree-missing', detail });
  if (tree.path === '' || !existsSync(tree.path)) return missing(`${tree.path} no longer exists`);
  const entry = listedEntry(checkoutRoot, tree.path, env);
  if (entry === null) return missing('git worktree list did not answer');
  if (entry === undefined) return missing(`${tree.path} is no longer a worktree of ${checkoutRoot}`);
  if (!entry.includes(`branch refs/heads/${tree.branch}`)) {
    return missing(`${tree.path} is no longer on branch ${tree.branch}`);
  }
  return { ok: true, value: undefined };
}

// ───────────────────────────────────────────────────────────────────
// 7. INSPECT & REMOVE
// ───────────────────────────────────────────────────────────────────

/**
 * The branch a checkout is on, read once for a run that works in the shared
 * checkout. Null on a detached HEAD, a non-zero status, a failed spawn or
 * empty output, and never a refusal: a missing branch costs the record one
 * value and never costs a run.
 */
export function checkoutBranch(root: string, env: NodeJS.ProcessEnv): string | null {
  const read = git(root, ['rev-parse', '--abbrev-ref', 'HEAD'], env);
  if (read.status !== 0) return null;
  const name = read.stdout.trim();
  // A detached HEAD prints the literal HEAD rather than a branch name.
  return name === '' || name === 'HEAD' ? null : name;
}

/**
 * Status entries of a tree, minus the links this module made and the folders it made to hold
 * them, split into changes git tracks or would track and files that match an ignore line. The
 * ignored ones count too: `git worktree remove` deletes them with the tree, and a bot's report
 * or build output often lands in an ignored folder.
 */
function unexpectedChanges(tree: TreeHandle, env: NodeJS.ProcessEnv): { changed: string[]; ignored: string[] } | null {
  const status = git(tree.path, [...(tree.workCommit !== undefined ? NO_HOOKS : []), 'status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignored=matching'], env);
  if (status.status !== 0) return null;
  const ours = new Set(tree.links.map((link) => relative(tree.path, link)));
  const ourDirs = tree.createdDirs.map((dir) => `${relative(tree.path, dir)}/`);
  const found = { changed: [] as string[], ignored: [] as string[] };
  for (const token of status.stdout.split('\0')) {
    if (token === '') continue;
    // A rename's source path follows its entry as a bare token with no status code.
    const coded = /^.. /.test(token);
    const entry = (coded ? token.slice(3) : token).replace(/\/$/, '');
    if (ours.has(entry) || ourDirs.some((dir) => `${entry}/`.startsWith(dir))) continue;
    (coded && token.startsWith('!! ') ? found.ignored : found.changed).push(entry);
  }
  return found;
}

/**
 * Find an entry the bot put inside a folder this module made to hold links.
 * Git status cannot see it, because those folders are filtered out as ours,
 * and removal would unlink every link before failing on the folder. So a
 * folder holding anything but recorded links and recorded folders keeps the
 * tree as dirty, with its links intact.
 *
 * @returns Null when every made folder holds only what was recorded, else the verdict.
 */
function strayInCreatedDirs(tree: TreeHandle): WorktreeVerdict | null {
  const recorded = new Set([...tree.links, ...tree.createdDirs]);
  for (const dir of tree.createdDirs) {
    let names: string[];
    try {
      names = readdirSync(dir);
    } catch (error: unknown) {
      const code = (error as NodeJS.ErrnoException | null)?.code;
      if (code === 'ENOENT') continue;
      return { keptReason: 'inspect-failed', detail: `${dir} could not be listed (${code ?? 'unknown error'})` };
    }
    const stray = names.map((name) => join(dir, name)).filter((entry) => !recorded.has(entry));
    if (stray.length > 0) return { keptReason: 'dirty', detail: stray.slice(0, 5).map((entry) => relative(tree.path, entry)).join(', ') };
  }
  return null;
}

/**
 * Decide whether a tree may be removed, with the checks the reaper's numbered
 * lane applies: no change in the tree (an ignored file counts, because
 * removal deletes it), no commit beyond its base, no stash
 * made on its branch. The stash list is repository-wide, so it is read from
 * the main checkout. Any check that cannot answer keeps the tree.
 *
 * @returns A null reason for a removable tree, else the first reason to keep it.
 */
export function inspectWorktree(checkoutRoot: string, tree: TreeHandle, env: NodeJS.ProcessEnv): WorktreeVerdict {
  if (!existsSync(tree.path)) return { keptReason: 'tree-missing', detail: tree.path };
  const treeReal = canonicalPath(tree.path);
  for (const link of tree.links) {
    // Through a folder the bot replaced by a link, the unlink would reach the main checkout.
    if (!isSymlink(link) || !isWithin(canonicalPath(dirname(link)), treeReal)) return { keptReason: 'link-replaced', detail: link };
  }
  const stray = strayInCreatedDirs(tree);
  if (stray !== null) return stray;
  const changes = unexpectedChanges(tree, env);
  if (changes === null) return { keptReason: 'inspect-failed', detail: 'git status did not answer' };
  if (changes.changed.length > 0) return { keptReason: 'dirty', detail: changes.changed.slice(0, 5).join(', ') };
  if (changes.ignored.length > 0) return { keptReason: 'ignored-changes', detail: changes.ignored.slice(0, 5).join(', ') };

  const tip = git(tree.path, ['rev-parse', '--verify', 'HEAD^{commit}'], env);
  if (tip.status !== 0) return { keptReason: 'inspect-failed', detail: 'the tree has no readable HEAD' };
  if (tip.stdout.trim() !== tree.baseCommit) return { keptReason: 'unmerged', detail: `tip ${tip.stdout.trim()} differs from base ${tree.baseCommit}` };

  const stashes = git(checkoutRoot, ['stash', 'list', '--format=%gs'], env);
  if (stashes.status !== 0) return { keptReason: 'inspect-failed', detail: 'git stash list did not answer' };
  const onBranch = stashes.stdout.split('\n').some((line) => line.startsWith(`On ${tree.branch}:`) || line.startsWith(`WIP on ${tree.branch}:`));
  if (onBranch) return { keptReason: 'stashed', detail: `a stash was made on ${tree.branch}` };
  return { keptReason: null, detail: null };
}

/**
 * Remove a branch only while it still points at the commit its tree was made
 * at. The merged check of `git branch -d` cannot serve here, because a pull
 * request's head is not merged yet.
 *
 * @returns Null when the branch is gone, else what kept it.
 */
function dropBranchAt(checkoutRoot: string, branch: string, commit: string, env: NodeJS.ProcessEnv): string | null {
  const ref = `refs/heads/${branch}`;
  const deleted = git(checkoutRoot, ['update-ref', '-d', ref, commit], env);
  if (deleted.status === 0) return null;
  // A release that is repeated finds the branch already gone.
  if (git(checkoutRoot, ['show-ref', '--verify', '--quiet', ref], env).status === 1) return null;
  return `branch kept: ${lastLine(deleted.stderr) || 'git update-ref failed'}`;
}

function isPresent(path: string | Buffer): boolean {
  try {
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Clear the skip-worktree mark of left-out files that stand on disk, so plain
 * git shows a kept copy's changes to a person. A file that is absent keeps
 * its mark, because plain git would call it deleted.
 *
 * @returns Null when the clearing ran, else the words for why it did not. A
 * copy kept for another reason stays kept either way, and the caller records
 * the failure beside its reason so nobody reads the copy as fully shown.
 */
export function clearSkipWorktreeForPresentFiles(treePath: string, env: NodeJS.ProcessEnv): string | null {
  try {
    // With the sparse setting on, this listing can read a marked entry as a plain cached one.
    // The setting is turned off for the listing alone, so the marks stand as the index holds them.
    const listed = gitBytes(treePath, ['-c', 'core.sparseCheckout=false', 'ls-files', '-v', '-z'], env, { maxBuffer: TREE_LIST_BYTES });
    if (listed.status !== 0) return `left-out marks not cleared: ${lastLine(listed.stderr) || 'git ls-files failed'}`;
    const present = listed.stdout.toString('latin1').split('\0')
      .filter((entry) => entry.startsWith('S '))
      .map((entry) => Buffer.from(entry.slice(2), 'latin1'))
      .filter((path) => path.length > 0 && isPresent(Buffer.concat([Buffer.from(treePath), Buffer.from('/'), path])));
    if (present.length === 0) return null;
    const cleared = git(treePath, ['update-index', '-z', '--no-skip-worktree', '--stdin'], env, { input: Buffer.concat(present.map((entry) => Buffer.concat([entry, Buffer.from('\0')]))) });
    if (cleared.status !== 0) return `left-out marks not cleared: ${lastLine(cleared.stderr) || 'git update-index failed'}`;
    return null;
  } catch (error: unknown) {
    return `left-out marks not cleared: ${error instanceof Error ? error.message : String(error)}`;
  }
}

/**
 * End a run's tree: keep it when inspection finds a reason, else unlink every
 * recorded link, drop the folders made for them, then remove the tree and its
 * branch with git's plain commands. Links go first because a removal that
 * descends into a link reaches the main checkout's own dependency folders;
 * unlinking removes only the link itself and never what it names. A tree made
 * at a given commit loses its branch by that commit's id.
 *
 * @returns `removed`, or `kept` with the reason; a refused git step is a reason.
 */
function finishBotWorktreeInner(checkoutRoot: string, tree: TreeHandle, env: NodeJS.ProcessEnv): FinishResult {
  const verdict = inspectWorktree(checkoutRoot, tree, env);
  if (verdict.keptReason !== null) return { disposition: 'kept', keptReason: verdict.keptReason, detail: verdict.detail };

  for (const link of tree.links) {
    if (!isSymlink(link)) return { disposition: 'kept', keptReason: 'link-replaced', detail: link };
    unlinkSync(link);
  }
  for (const dir of [...tree.createdDirs].reverse()) {
    try {
      rmdirSync(dir);
    } catch (error: unknown) {
      const code = (error as NodeJS.ErrnoException | null)?.code;
      if (code === 'ENOENT') continue;
      return { disposition: 'kept', keptReason: 'remove-refused', detail: `${dir} is not empty (${code ?? 'unknown error'})` };
    }
  }

  const removed = git(checkoutRoot, [...(tree.workCommit !== undefined ? NO_HOOKS : []), 'worktree', 'remove', tree.path], env);
  if (removed.status !== 0) {
    return { disposition: 'kept', keptReason: 'remove-refused', detail: lastLine(removed.stderr) || 'git worktree remove failed' };
  }
  if (tree.workCommit !== undefined) {
    return { disposition: 'removed', keptReason: null, detail: dropBranchAt(checkoutRoot, tree.branch, tree.workCommit, env) };
  }
  const deleted = git(checkoutRoot, ['branch', '-d', tree.branch], env);
  if (deleted.status !== 0) {
    return { disposition: 'removed', keptReason: null, detail: `branch kept: ${lastLine(deleted.stderr) || 'git branch -d failed'}` };
  }
  return { disposition: 'removed', keptReason: null, detail: null };
}

/**
 * End a run's tree as the inner finish does. When the tree is kept, the
 * marks of its left-out files that stand on disk are cleared first, so a
 * person reading the kept copy with plain git sees the bot's changes.
 */
export function finishBotWorktree(checkoutRoot: string, tree: TreeHandle, env: NodeJS.ProcessEnv): FinishResult {
  const result = finishBotWorktreeInner(checkoutRoot, tree, env);
  if (result.disposition !== 'kept') return result;
  const failed = clearSkipWorktreeForPresentFiles(tree.path, env);
  if (failed === null) return result;
  const detail = [result.detail, failed].filter((part): part is string => part !== null && part !== '').join('; ');
  return { ...result, detail: detail === '' ? null : detail };
}

/** Unlink the recorded links that still stand where they were made. */
function unlinkRecorded(tree: TreeHandle): void {
  const treeReal = realpathSync(tree.path);
  for (const link of tree.links) {
    if (!isStrictlyInside(link, tree.path) || !isSymlink(link)) continue;
    // The bot may have put a link in the place of a folder, and through it this would unlink in the main checkout.
    const folder = dirname(link);
    if (realpathSync(folder) === join(treeReal, relative(tree.path, folder))) unlinkSync(link);
  }
}

/**
 * Remove a tree whose work is published or given up, changes included, with
 * its branch. No run calls this. It can be repeated, so a second call
 * finishes a first one that was killed.
 *
 * @param checkoutRoot - The checkout the tree was made from.
 * @param tree - The tree as its run recorded it.
 * @param env - The environment for the git children.
 * @returns `removed`, with a detail when the branch had moved and was kept, or
 *   `kept`: `not-registered` for a folder git does not list on the recorded
 *   branch, `inspect-failed` or `remove-refused`.
 */
export function releaseBotWorktree(checkoutRoot: string, tree: TreeHandle, env: NodeJS.ProcessEnv): FinishResult {
  const kept = (keptReason: string, detail: string): FinishResult => ({ disposition: 'kept', keptReason, detail });
  const entry = listedEntry(checkoutRoot, tree.path, env);
  if (entry === null) return kept('inspect-failed', 'git worktree list did not answer');
  const isOurs = entry === undefined ? !existsSync(tree.path) : entry.includes(`branch refs/heads/${tree.branch}`);
  if (!isOurs) return kept('not-registered', `${tree.path} is not a worktree on branch ${tree.branch}`);

  if (entry !== undefined) {
    try {
      if (existsSync(tree.path)) {
        unlinkRecorded(tree);
        // A killed removal can take git's own pointer file first, and then git refuses the rest of the folder.
        if (!existsSync(join(tree.path, '.git'))) rmSync(tree.path, { recursive: true, force: true });
      }
    } catch (error: unknown) {
      return kept('remove-refused', error instanceof Error ? error.message : String(error));
    }
    const removed = git(checkoutRoot, [...NO_HOOKS, 'worktree', 'remove', '--force', tree.path], env);
    if (removed.status !== 0) return kept('remove-refused', lastLine(removed.stderr) || 'git worktree remove failed');
  }
  return { disposition: 'removed', keptReason: null, detail: dropBranchAt(checkoutRoot, tree.branch, tree.baseCommit, env) };
}
