// ───────────────────────────────────────────────────────────────────
// MODULE: Seatbelt Confinement
// ───────────────────────────────────────────────────────────────────
//
// A gate-only executor kind confines nothing at the OS level: once its tool
// gate approves a call, the child may write anywhere the user may. macOS can
// put a kernel boundary around that child, so this module builds the profile,
// wraps a built command in it and names the one failure a wrapper cannot
// survive, which is a child that applies a seatbelt of its own.
//
// The profile allows every read, denies every write, then allows each run root
// and the device files a shell writes to. Seatbelt takes the last matching
// rule, so the protected denies come last and win inside an allowed root.

import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

import type { Dirent, Stats } from 'node:fs';

import type { ExecutorKind } from '../../../system-deep-loop/runtime/lib/deep-loop/executor-config.js';
import type { Result } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The launcher macOS ships for a seatbelt profile; no other platform has one. */
export const SANDBOX_EXEC = '/usr/bin/sandbox-exec';

/** A root a run may write in does not exist, so no profile can name it. */
export const SEATBELT_ROOT_MISSING = 'seatbelt-root-missing';

/** A confined run was asked for, and this host cannot put the wrapper around it. */
export const SEATBELT_UNAVAILABLE = 'seatbelt-unavailable';

/** The child applied a seatbelt of its own, which the kernel refuses inside the wrapper. */
export const SEATBELT_NESTED = 'seatbelt-nested';

/** A profile input: the folders a run may write in, and the paths denied after every allow. */
export interface SeatbeltProfileInput {
  /** Folders the child may write inside. A root that does not resolve refuses the profile. */
  roots: ReadonlyArray<string | null | undefined>;
  /** Files and folders denied after every allow, such as a git hook folder or a git config. */
  protectedPaths?: ReadonlyArray<string | null | undefined>;
}

/** A command a builder produced, in the shape the audited runner spawns. */
export interface ConfinedCommand {
  command: string;
  args: string[];
  input?: string;
  cwd?: string;
  env?: Record<string, string>;
}

// ───────────────────────────────────────────────────────────────────
// 2. POLICY
// ───────────────────────────────────────────────────────────────────

/**
 * The gate-only kinds a write run may be wrapped for. Every other kind either
 * applies an OS sandbox of its own, so a second seatbelt inside the first
 * cannot start, or accepts no write mode at all.
 */
export const SEATBELT_WRAPPABLE_KINDS: readonly ExecutorKind[] = Object.freeze([
  'cli-claude-code',
  'cli-opencode',
  'cli-devin',
  'cli-pi',
]);

/**
 * Folders one kind needs writable at start-up beyond the run's own roots.
 *
 * The table starts empty on purpose: a home path joins it only from a probe
 * that showed the kind refuses to start without it, and then at the narrowest
 * folder that satisfied it, never the home folder itself.
 */
export const SEATBELT_KIND_WRITABLE_PATHS: Readonly<Partial<Record<ExecutorKind, readonly string[]>>> = Object.freeze({});

/** Whether a kind is one the wrapper may hold at all. */
export function kindMayBeConfined(kind: string): boolean {
  return (SEATBELT_WRAPPABLE_KINDS as readonly string[]).includes(kind);
}

/** The extra folders one kind needs writable, empty when the probe table names none. */
export function kindWritablePaths(kind: string): readonly string[] {
  return SEATBELT_KIND_WRITABLE_PATHS[kind as ExecutorKind] ?? [];
}

// ───────────────────────────────────────────────────────────────────
// 3. PROFILE
// ───────────────────────────────────────────────────────────────────

/** A path as a seatbelt string literal: a backslash and a quote escaped, nothing else interpreted. */
function quoted(path: string): string {
  return `"${path.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/**
 * A path with its longest existing prefix resolved, so a deny names the real
 * path even when the file it protects does not exist yet.
 */
function resolveLenient(path: string): string {
  const tail: string[] = [];
  let current = resolve(path);
  for (;;) {
    try {
      return join(realpathSync(current), ...[...tail].reverse());
    } catch {
      const parent = dirname(current);
      if (parent === current) return resolve(path);
      tail.push(basename(current));
      current = parent;
    }
  }
}

/** The roots in input order, resolved once each, refusing the first that does not exist. */
function resolveRoots(roots: ReadonlyArray<string | null | undefined>): Result<string[]> {
  const resolved: string[] = [];
  for (const root of roots) {
    if (root === null || root === undefined || root === '') continue;
    let real: string;
    try {
      real = realpathSync(root);
    } catch {
      return { ok: false, reason: SEATBELT_ROOT_MISSING, detail: root };
    }
    if (!resolved.includes(real)) resolved.push(real);
  }
  return { ok: true, value: resolved };
}

/**
 * Build the write-confining profile a run is wrapped in.
 *
 * Every root is resolved first, because a root named through the `/tmp`
 * symlink denies writes inside itself once seatbelt has the kernel's own path.
 *
 * @param input - The folders a run may write in and the paths denied in every one of them.
 * @returns The profile text, or `seatbelt-root-missing` naming the root that did not resolve.
 */
export function buildSeatbeltProfile(input: SeatbeltProfileInput): Result<string> {
  const roots = resolveRoots(input.roots);
  if (!roots.ok) return roots;

  const protectedPaths: string[] = [];
  for (const path of input.protectedPaths ?? []) {
    if (path === null || path === undefined || path === '') continue;
    const resolved = resolveLenient(path);
    if (!protectedPaths.includes(resolved)) protectedPaths.push(resolved);
  }

  const lines = ['(version 1)(allow default)(deny file-write*)'];
  for (const root of roots.value) lines.push(`(allow file-write* (subpath ${quoted(root)}))`);
  // A shell and a CLI still write to these, and denying them breaks both.
  lines.push('(allow file-write* (literal "/dev/null") (literal "/dev/tty") (regex #"^/dev/fd/"))');
  for (const path of protectedPaths) lines.push(`(deny file-write* (subpath ${quoted(path)}) (literal ${quoted(path)}))`);
  return { ok: true, value: lines.join('\n') };
}

// ───────────────────────────────────────────────────────────────────
// 4. WRAPPER
// ───────────────────────────────────────────────────────────────────

/**
 * Put a built command under the profile.
 *
 * `sandbox-exec` execs its target rather than forking it, so the pid the
 * audited runner spawns is the executor's own and a timeout or group kill
 * reaches it. Everything the builder set beyond the command line is carried
 * through unchanged.
 *
 * @param built - The command a builder produced.
 * @param profile - The profile text from `buildSeatbeltProfile`.
 * @param sandboxExecPath - The launcher, injectable so a test can name a path that is absent.
 * @returns The same command with `sandbox-exec` in front of it.
 */
export function wrapCommand(
  built: ConfinedCommand,
  profile: string,
  sandboxExecPath: string = SANDBOX_EXEC,
): ConfinedCommand {
  return {
    ...built,
    command: sandboxExecPath,
    args: ['-p', profile, built.command, ...built.args],
  };
}

// ───────────────────────────────────────────────────────────────────
// 5. NESTING
// ───────────────────────────────────────────────────────────────────

/**
 * The kernel's refusal when a profile is applied inside a confining one: the
 * executor CLI's own sandbox could not start under the wrapper.
 */
const NESTED_SANDBOX_MARKER = 'sandbox_apply: Operation not permitted';

/**
 * Whether a child's stderr is a nested-sandbox refusal rather than a fault of
 * its own, so the run ends under a reason that names the wrapper instead of a
 * generic exit.
 *
 * @param stderr - The child's captured stderr.
 * @returns True when the child tried to apply a seatbelt of its own.
 */
export function isNestedSandboxFailure(stderr: string): boolean {
  return stderr.includes(NESTED_SANDBOX_MARKER);
}

// ───────────────────────────────────────────────────────────────────
// 6. GIT
// ───────────────────────────────────────────────────────────────────

/** The folders a checkout's git work needs writable, and the files it must never write. */
export interface GitConfinement {
  /** The git folders a commit writes in: the checkout's own, or a linked worktree's two. */
  roots: string[];
  /** The hook folder and the config a child must never plant, denied after every allow. */
  protectedPaths: string[];
}

/**
 * The paths inside one git folder a child must never write: the hook folder it
 * would run its next command through, and the settings files that outlive the
 * run. A repository that enables per-worktree config keeps one in its own
 * folder, so that file is denied beside the shared one.
 */
function gitProtectedPaths(gitDir: string): string[] {
  return [join(gitDir, 'hooks'), join(gitDir, 'config'), join(gitDir, 'config.worktree')];
}

/**
 * The paths a linked worktree's child must never write in the shared git
 * folder, which it otherwise needs whole: the primary checkout's `HEAD`,
 * `index`, `HEAD.lock`, `ORIG_HEAD` and `info` folder, each worktree's `gitdir`
 * pointer, which is how a folder finds its own admin folder, and the `HEAD`
 * and `index` of every worktree other than the run's own.
 *
 * A commit writes objects, refs and logs in the shared folder and the run's
 * own admin folder, and none of these, so they stay denied while the folder
 * that holds them stays writable for a run that makes a worktree of its own.
 */
function sharedCheckoutProtectedPaths(common: string, ownGitDir: string): string[] {
  const paths = [
    join(common, 'HEAD'),
    join(common, 'index'),
    join(common, 'HEAD.lock'),
    join(common, 'ORIG_HEAD'),
    join(common, 'info'),
  ];
  let entries: Dirent[];
  try {
    entries = readdirSync(join(common, 'worktrees'), { withFileTypes: true });
  } catch {
    // No worktree admin folder means no pointer to protect.
    return paths;
  }
  const own = resolve(ownGitDir);
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const adminDir = join(common, 'worktrees', entry.name);
    paths.push(join(adminDir, 'gitdir'));
    if (resolve(adminDir) === own) continue;
    paths.push(join(adminDir, 'HEAD'), join(adminDir, 'index'));
  }
  return paths;
}

/**
 * The git folders one checkout's child needs, and the files it must never touch.
 *
 * A shared checkout keeps its git folder inside the working folder. A linked
 * worktree names its own git folder in a file, and that folder points at the
 * shared one where objects, refs and logs are written.
 *
 * @param checkout - The folder the child runs in.
 * @returns The git roots and protected paths; both empty when the folder holds no git checkout, or one this process cannot read.
 */
export function gitConfinement(checkout: string): GitConfinement {
  const dotGit = join(checkout, '.git');
  let stat: Stats | undefined;
  try {
    stat = statSync(dotGit, { throwIfNoEntry: false });
  } catch {
    // An unreadable checkout names no git folder, and a throw here would end the dispatch.
    return { roots: [], protectedPaths: [] };
  }
  if (stat === undefined) return { roots: [], protectedPaths: [] };
  if (stat.isDirectory()) {
    return { roots: [dotGit], protectedPaths: gitProtectedPaths(dotGit) };
  }

  let pointer: string;
  try {
    pointer = readFileSync(dotGit, 'utf8');
  } catch {
    return { roots: [], protectedPaths: [] };
  }
  const target = /^gitdir:\s*(.+)$/m.exec(pointer);
  if (target === null) return { roots: [], protectedPaths: [] };
  const gitDir = resolve(checkout, target[1] as string);
  let common = gitDir;
  try {
    if (existsSync(join(gitDir, 'commondir'))) common = resolve(gitDir, readFileSync(join(gitDir, 'commondir'), 'utf8').trim());
  } catch {
    // A shared folder this process cannot name is one no profile can protect.
    return { roots: [], protectedPaths: [] };
  }
  if (common === gitDir) return { roots: [gitDir], protectedPaths: gitProtectedPaths(gitDir) };
  return {
    roots: [gitDir, common],
    protectedPaths: [...gitProtectedPaths(common), ...gitProtectedPaths(gitDir), ...sharedCheckoutProtectedPaths(common, gitDir)],
  };
}
