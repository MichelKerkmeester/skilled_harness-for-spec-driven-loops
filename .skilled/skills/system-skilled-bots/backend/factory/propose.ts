// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Proposal
// ───────────────────────────────────────────────────────────────────
//
// What a repository already says about itself, as the start of its factory
// profile. It reads the manifests in the root, the origin remote, the branch
// rules, bots/config.json and the names of the tracked files, and writes
// nothing. A field it cannot know is left out, so a person is asked for it and
// never confirms a guess. A command is built from the names in a manifest and
// never copied from its text, because it will run on the host.

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { BRANCH_NAME_PATTERN, SPECS_DIR } from '../lib/definition.js';
import { readRepoConfig } from '../lib/repo-config.js';
import { isProtectedPath, isTestPath } from './diff-guard.js';
import { readFactoryJson } from './factory-state.js';
import { isPathEntry, loadProfile } from './profile.js';

import type { RepoConfig, Result } from '../lib/repo-config.js';
import type { FactoryProfile } from './profile.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The commands one manifest stands for. A command it does not name has no key. */
export interface ManifestCommands {
  setup?: string;
  test: string;
  lint?: string;
  build?: string;
}

/** One manifest that names a way to run the tests. */
export interface ManifestMatch {
  manifest: string;
  commands: ManifestCommands;
  /** The manifest lists dependencies and does not say how they are installed, so a person has to. */
  setupUnknown: boolean;
}

/** The start of a profile, still without the fields only a person knows. */
export interface ProfileProposal {
  /** The JSON to complete, show and write. It never holds `clone`, which has no place in a committed file. */
  profile: Record<string, unknown>;
  /** Every manifest that fits, the suggested one first. Empty when the values come from an old profile. */
  matches: ManifestMatch[];
  /** The clone folder an old profile named when it is not the default one, which the factory moves to. */
  oldClone: string | null;
  /** Source and test files in the root, which no proposed folder holds, so a person can add them. */
  rootCode: string[];
}

type RootFiles = Record<(typeof ROOT_FILES)[number], string | null>;

const PYTHON_FILES = ['pyproject.toml', 'setup.py', 'requirements.txt'] as const;
const ROOT_FILES = [
  'package.json', 'package-lock.json', 'npm-shrinkwrap.json', 'pnpm-lock.yaml', ...PYTHON_FILES, 'go.mod', 'Cargo.toml', 'Makefile',
] as const;

// Written out in the proposal so that a person sees what can be changed. The days of a question
// are not here, because they have to be the ones of the bots config.
const PROPOSED_LIMITS: Readonly<Omit<FactoryProfile['limits'], 'questionDays'>> = Object.freeze({
  openPullRequests: 3,
  fixAttempts: 2,
  runsPerDay: 6,
  runSeconds: 3600,
  maxDiffLines: 1500,
  maxDiffFiles: 40,
});

const BRANCH_VALIDATOR = resolve(import.meta.dirname, '..', '..', '..', 'sk-git', 'scripts', 'validate-message.mjs');
/** A branch the default template would make. */
const SAMPLE_BRANCH = 'factory/github-1-1';
const NUMBERED_TEMPLATE = 'worktrees/{number}-bot-{item}';
const VALIDATOR_REFUSED = 1;

/** The host is part of the pattern, because the factory can only log in to this one. */
const GITHUB_REMOTE = /^(?:https:\/\/(?:[^@/]+@)?|git@|ssh:\/\/git@)github\.com[/:]([A-Za-z0-9._-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/i;

const MAKE_TEST_TARGET = /^(?:[^\s:#=][^\n:#=]*[ \t])?test(?:[ \t][^\n:#=]*)?:(?![:=]*=)/m;
const TOML_HEADER = /^\s*\[{1,2}([^[\]"']+)\]{1,2}\s*$/;
const COMMENT = /^((?:[^"'#]|"[^"]*"|'[^']*')*)#.*$/;

const SCRIPT_SOURCE = /\.(?:[cm]?[jt]s|[jt]sx|vue|svelte)$/i;
const PYTHON_SOURCE = /\.py$/i;
const SOURCE_BY_MANIFEST: Readonly<Record<string, RegExp>> = Object.freeze({
  'package.json': SCRIPT_SOURCE,
  ...Object.fromEntries(PYTHON_FILES.map((name) => [name, PYTHON_SOURCE])),
  'go.mod': /\.go$/i,
  'Cargo.toml': /\.rs$/i,
});
/** For a Makefile or no manifest, which name no language. */
const ANY_SOURCE = /\.(?:[cm]?[jt]s|[jt]sx|vue|svelte|py|go|rs|c|h|cc|cpp|hpp|sh|java|kt|rb|php|swift)$/i;
const DOCUMENT = /\.(?:md|markdown|mdx)$/i;

const PROCESS_TIMEOUT_MS = 30_000;
/** The list of tracked names of a large repository is far above Node's default of one megabyte. */
const MAX_GIT_OUTPUT_BYTES = 256 * 1024 * 1024;

// ───────────────────────────────────────────────────────────────────
// 2. MANIFESTS
// ───────────────────────────────────────────────────────────────────

function readRootFiles(checkout: string): Result<RootFiles> {
  const files = {} as RootFiles;
  for (const name of ROOT_FILES) {
    try {
      files[name] = readFileSync(join(checkout, name), 'utf8');
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') return { ok: false, reason: 'manifest-unreadable', detail: name };
      files[name] = null;
    }
  }
  return { ok: true, value: files };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function packageMatch(files: RootFiles): ManifestMatch | null {
  let manifest: unknown;
  try {
    manifest = JSON.parse(files['package.json'] ?? 'null');
  } catch {
    // A file that does not parse names no script, and npm would refuse it too.
    return null;
  }
  if (!isObject(manifest) || !isObject(manifest.scripts)) return null;
  const { scripts } = manifest;
  const has = (name: string): boolean => typeof scripts[name] === 'string' && scripts[name].trim() !== '';
  if (!has('test')) return null;

  const usesPnpm = files['pnpm-lock.yaml'] !== null;
  const program = usesPnpm ? 'pnpm' : 'npm';
  const commands: ManifestCommands = { test: `${program} test` };
  if (usesPnpm) commands.setup = 'pnpm install --frozen-lockfile --ignore-scripts';
  // Without its lock file `npm ci` always fails.
  else if (files['package-lock.json'] !== null || files['npm-shrinkwrap.json'] !== null) commands.setup = 'npm ci --ignore-scripts';
  if (has('lint')) commands.lint = `${program} run lint`;
  if (has('build')) commands.build = `${program} run build`;

  const listsDependency = ['dependencies', 'devDependencies'].some((key) => Object.keys(manifest[key] ?? {}).length > 0);
  return { manifest: 'package.json', commands, setupUnknown: commands.setup === undefined && listsDependency };
}

function withoutComments(text: string): string {
  return text.split('\n').map((line) => line.replace(COMMENT, '$1')).join('\n');
}

/** Whether a pyproject.toml lists a package the project needs, in the standard tables or in Poetry's. */
function pyprojectListsDependency(text: string): boolean {
  const tables = new Map<string, string>();
  let table = '';
  for (const line of text.split('\n')) {
    const header = TOML_HEADER.exec(line);
    if (header !== null) table = header[1].trim();
    else tables.set(table, `${tables.get(table) ?? ''}${line}\n`);
  }
  return [...tables].some(([name, body]) => {
    if (name === 'project') return /^\s*dependencies\s*=\s*\[[^\]]*["']/m.test(body);
    if (name === 'project.optional-dependencies' || name === 'dependency-groups') return /["']/.test(body);
    // Poetry lists the version of Python itself beside the packages.
    return /^tool\.poetry\.(?:.+\.)?(?:dev-)?dependencies$/.test(name) && /^\s*(?!python\s*=)[^\s=]+\s*=/m.test(body);
  });
}

function pythonMatch(files: RootFiles): ManifestMatch | null {
  const manifest = PYTHON_FILES.find((name) => files[name] !== null);
  if (manifest === undefined) return null;
  const [pyproject, setup, requirements] = PYTHON_FILES.map((name) => withoutComments(files[name] ?? ''));
  const setupUnknown = pyprojectListsDependency(pyproject)
    || /\b(?:install_requires|extras_require|tests_require)\s*=(?!\s*(?:\[\s*\]|\{\s*\}|None\b))/.test(setup)
    || requirements.trim() !== '';
  const usesPytest = [pyproject, setup, requirements].some((text) => /\bpytest\b/.test(text));
  return { manifest, commands: { test: usesPytest ? 'python3 -m pytest' : 'python3 -m unittest' }, setupUnknown };
}

/** Every manifest that fits. The order decides which one is suggested. */
function manifestMatches(files: RootFiles): ManifestMatch[] {
  const fixed = (manifest: 'go.mod' | 'Cargo.toml', commands: ManifestCommands): ManifestMatch | null =>
    files[manifest] === null ? null : { manifest, commands, setupUnknown: false };
  return [
    packageMatch(files),
    pythonMatch(files),
    fixed('go.mod', { test: 'go test ./...', lint: 'go vet ./...', build: 'go build ./...' }),
    fixed('Cargo.toml', { test: 'cargo test', lint: 'cargo clippy', build: 'cargo build' }),
    MAKE_TEST_TARGET.test(files.Makefile ?? '') ? { manifest: 'Makefile', commands: { test: 'make test' }, setupUnknown: false } : null,
  ].filter((match) => match !== null);
}

// ───────────────────────────────────────────────────────────────────
// 3. GIT
// ───────────────────────────────────────────────────────────────────

/** What git prints for a read in the checkout, or null when it has no answer. */
function gitAnswer(checkout: string, env: NodeJS.ProcessEnv, args: readonly string[]): string | null {
  const run = spawnSync('git', ['-C', checkout, '-c', 'core.fsmonitor=false', ...args], {
    env, encoding: 'utf8', timeout: PROCESS_TIMEOUT_MS, maxBuffer: MAX_GIT_OUTPUT_BYTES,
  });
  // Only the end, because the first name of a list can start with a space.
  return run.status === 0 ? run.stdout.trimEnd() : null;
}

/** The repository on GitHub. The address itself is never passed on, because it can hold a password. */
function githubRepository(checkout: string, env: NodeJS.ProcessEnv): FactoryProfile['repository'] | null {
  const remote = GITHUB_REMOTE.exec(gitAnswer(checkout, env, ['remote', 'get-url', 'origin']) ?? '');
  return remote === null ? null : { host: 'github.com', owner: remote[1], name: remote[2] };
}

function defaultBranch(checkout: string, env: NodeJS.ProcessEnv): string | null {
  const head = gitAnswer(checkout, env, ['symbolic-ref', '--quiet', 'refs/remotes/origin/HEAD']);
  const branch = head?.replace(/^refs\/remotes\/origin\//, '') ?? '';
  return BRANCH_NAME_PATTERN.test(branch) ? branch : null;
}

function refusesDefaultBranches(checkout: string, env: NodeJS.ProcessEnv): boolean {
  const args = [BRANCH_VALIDATOR, '--branch', SAMPLE_BRANCH, '--repo', checkout];
  return spawnSync(process.execPath, args, { env, stdio: 'ignore', timeout: PROCESS_TIMEOUT_MS }).status === VALIDATOR_REFUSED;
}

// ───────────────────────────────────────────────────────────────────
// 4. PATHS
// ───────────────────────────────────────────────────────────────────

/**
 * The root folders that hold source, tests or documents, and the code that lies
 * in the root itself. Folders that start with a dot, protected ones and the one
 * of the specs are never proposed. A name the profile refuses as an entry is
 * left out, because it would make the whole profile invalid.
 */
function proposedPaths(tracked: readonly string[], source: RegExp): { folders: string[]; rootCode: string[] } {
  const folders = new Set<string>();
  const rootCode: string[] = [];
  for (const path of tracked) {
    const [first, ...rest] = path.split('/');
    if (!isPathEntry(first)) continue;
    const isCode = source.test(path) || isTestPath(path);
    if (rest.length === 0) {
      if (isCode && !isProtectedPath(path, [])) rootCode.push(path);
    } else if (!first.startsWith('.') && first !== SPECS_DIR && !isProtectedPath(first, []) && (isCode || DOCUMENT.test(path))) {
      folders.add(`${first}/`);
    }
  }
  return { folders: [...folders].sort(), rootCode: rootCode.sort() };
}

// ───────────────────────────────────────────────────────────────────
// 5. PROPOSAL
// ───────────────────────────────────────────────────────────────────

/** The values of the profile in the state folder, or null when there is none. */
function oldProfile(checkout: string, env: NodeJS.ProcessEnv): Result<ProfileProposal | null> {
  const loaded = loadProfile(checkout, env);
  if (!loaded.ok) {
    if (loaded.reason === 'profile-missing') return { ok: true, value: null };
    // An owner or a name made of dots alone passes the address and still names no repository.
    return loaded.reason === 'repository-unknown' ? { ...loaded, reason: 'factory-remote-missing' } : loaded;
  }
  const { paths, profile } = loaded.value;
  // The file and not the parsed profile, whose null for a missing command the parser itself refuses.
  const raw = readFactoryJson(paths.profile);
  if (!raw.ok) return raw;
  const { clone: _clone, ...fields } = raw.value as Record<string, unknown>;
  return { ok: true, value: { profile: fields, matches: [], oldClone: profile.clone === paths.clone ? null : profile.clone, rootCode: [] } };
}

function appIdentity(config: RepoConfig): FactoryProfile['identity'] | null {
  if (config.github === undefined) return null;
  const { appId, installationId, keySecret } = config.github;
  return { appId, installationId, keySecret };
}

/**
 * Propose the profile of a repository that has no committed settings file yet.
 *
 * An old profile in the state folder is the proposal when there is one, so
 * nothing is typed twice. The caller asks for every required field that is
 * missing, and only it knows whether a settings file is there already.
 *
 * @param checkout - The root of the person's checkout.
 * @param env - The environment, which decides the user's state root and git configuration.
 * @param chosen - The manifest a person picked out of `matches`. Its commands and the folders of its
 *   language are proposed. Without it, or when it is not among them, the first match counts.
 * @returns The proposal, `factory-remote-missing`, `manifest-unreadable` or
 *   the refusal of an old profile or a bots config that is wrong.
 */
export function proposeProfile(checkout: string, env: NodeJS.ProcessEnv = process.env, chosen?: string): Result<ProfileProposal> {
  // Git's own variables, some of them set inside a hook, can point git at another repository.
  const gitEnv = Object.fromEntries(Object.entries(env).filter(([key]) => !key.startsWith('GIT_')));
  const repository = githubRepository(checkout, gitEnv);
  if (repository === null) return { ok: false, reason: 'factory-remote-missing', detail: `${checkout} has no origin remote on github.com` };

  const old = oldProfile(checkout, env);
  if (!old.ok) return old;
  if (old.value !== null) return { ok: true, value: old.value };

  const config = readRepoConfig(checkout);
  if (!config.ok) return config;
  const files = readRootFiles(checkout);
  if (!files.ok) return files;

  const matches = manifestMatches(files.value);
  const match = matches.find(({ manifest }) => manifest === chosen) ?? matches.at(0);
  const base = defaultBranch(checkout, gitEnv);
  const identity = appIdentity(config.value);
  const tracked = (gitAnswer(checkout, gitEnv, ['ls-files', '-z']) ?? '').split('\0').filter(Boolean);
  const source = SOURCE_BY_MANIFEST[match?.manifest ?? ''] ?? ANY_SOURCE;
  const { folders, rootCode } = proposedPaths(tracked, source);
  const profile: Record<string, unknown> = {
    version: 1,
    repository,
    ...(base === null ? {} : { base }),
    ...(refusesDefaultBranches(checkout, gitEnv) ? { branchTemplate: NUMBERED_TEMPLATE } : {}),
    ...(match === undefined ? {} : { commands: match.commands }),
    ...(folders.length === 0 ? {} : { allowedPaths: folders }),
    limits: { ...PROPOSED_LIMITS, questionDays: config.value.needsYou.expiryDays },
    ...(identity === null ? {} : { identity }),
  };
  return { ok: true, value: { profile, matches, oldClone: null, rootCode } };
}
