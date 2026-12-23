// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Test World
// ───────────────────────────────────────────────────────────────────
//
// One temporary repository as the factory meets it: the clone with a clean
// baseline, a bare repository in the place of GitHub, the state folder with
// its profile, the App key's vault row and the records a publish reads. The
// world is plain data, so a test can hand it to another process as JSON.
// Options add what a feeder needs: approved stub bots, a tracker and a runtime
// tree apart from the clone.

import { spawnSync } from 'node:child_process';
import { createPrivateKey } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { takeGitBaseline } from '../../factory/commit-build.js';
import { itemFile, jobFile } from '../../factory/factory-state.js';
import { loadProfile } from '../../factory/profile.js';
import { parsePublishJob, parseWorkItem } from '../../factory/records.js';
import { approveDefinition, digestOf } from '../../lib/approval.js';
import { writeRunRecord } from '../../lib/run-record.js';
import { runBot } from '../../lib/runner.js';
import { listSecrets } from '../../lib/secrets.js';
import { identityStatePaths, writeStateFile } from '../../lib/state-root.js';
import { writeRecord } from '../status-support.js';
import { isolatedEnv, tempDir, tempSkilledTree } from '../support.js';
import { generateTestKeyPair } from './fake-github.js';

import type { WorkPlace } from '../../factory/commit-build.js';
import type { LoadedProfile, TrackerProfile } from '../../factory/profile.js';
import type { PublishVault } from '../../factory/publisher.js';
import type { PublishJob, WorkItem } from '../../factory/records.js';
import type { Result } from '../../lib/repo-config.js';
import type { resolveSecret } from '../../lib/secrets.js';
import type { TestKeyPair } from './fake-github.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The repository every world stands for, and the App of its profile. */
export const WORLD_IDENTITY = 'acme/widgets';
export const WORLD_APP = Object.freeze({ appId: 4242, installationId: 77, keySecret: 'github-app-key' });

/** One temporary repository with its factory state. */
export interface FactoryWorld {
  env: NodeJS.ProcessEnv;
  loaded: LoadedProfile;
  /** The bare repository to pass as push URL, holding `main` at `base`. */
  remote: string;
  /** The commit the clone stands on. */
  base: string;
  /** The public half in PEM, for the fake GitHub. */
  publicKey: string;
  /** The App key as the vault holds it: base64 of PKCS#8 DER. */
  storedKey: string;
  /** The runtime tree for a drain, outside the clone. Only with `bots` or `runtimeTree`. */
  skilledTree?: string;
}

/** What a world holds beyond the smallest one. */
export interface WorldOptions {
  /**
   * Commit and approve a stub ticket bot on Codex and a read-only stub review bot on Claude
   * Code, name both in the profile and put the stubs first on PATH.
   */
  bots?: boolean;
  /** Put this tracker in the profile, with a vault row for its token. */
  tracker?: TrackerProfile['kind'];
  /** Make a runtime tree. `bots` makes one in any case, because a run needs it. */
  runtimeTree?: boolean;
}

/** The kept tree of a run on a pull request. */
export interface PullRequestTree {
  folder: string;
  branch: string;
  /** The pull request head, which the tree stands on and the remote branch points at. */
  head: string;
  runId: string;
  /** The link the runner made, absolute as the run record names it. */
  link: string;
}

const FILES: Readonly<Record<string, string>> = {
  '.gitignore': 'node_modules/\nbuild/\n',
  'AGENTS.md': '# Rules\n',
  'README.md': '# Widgets\n',
  'src/app.ts': 'export const app = 1;\n',
  'src/old.ts': 'export const old = 1;\n',
};

/** The token of the ClickUp tracker of a world, which only a fake accepts. */
export const WORLD_CLICKUP_TOKEN = 'world-clickup-token';
const CLICKUP_TOKEN_NAME = 'clickup-token';

const ROW_TIME = '2026-12-22T10:00:00.000Z';
const KEYCHAIN_ROW = Object.freeze({ backend: 'keychain', createdAt: ROW_TIME, updatedAt: ROW_TIME, setBy: 'test' } as const);

const STATES = { queued: 'queued', working: 'working', waiting: 'waiting', review: 'review', failed: 'failed', done: 'done' };

/** The tracker entry of each kind. The authors named here are the only ones allowed to start. */
export const WORLD_TRACKERS: Readonly<Record<TrackerProfile['kind'], Readonly<TrackerProfile>>> = Object.freeze({
  clickup: { kind: 'clickup', scope: '901', triggerState: 'ready', states: STATES, allowedAuthors: ['1001'], tokenSecret: CLICKUP_TOKEN_NAME },
  github: { kind: 'github', scope: WORLD_IDENTITY, triggerState: 'ready', states: STATES, allowedAuthors: ['maintainer'], tokenSecret: null },
});

const BOT_PROFILES = { 'factory-ticket': { rule: 'ticket', stops: ['plan'] }, 'factory-review': { rule: 'review' } };

/** The committed bots folder of a world with bots. Its definitions carry only what a locked start allows. */
const BOT_FILES: Readonly<Record<string, string>> = {
  'bots/config.json': '{}\n',
  'bots/factory-ticket/BOT.md': `---
id: factory-ticket
trigger: {kind: queue, name: factory}
runtime: {kind: cli-codex}
sandbox: workspace-write
isolation: shared
delivery: local-only
budget: {timeoutSeconds: 3600}
memory: false
---
Turn the ticket into one change.
`,
  'bots/factory-review/BOT.md': `---
id: factory-review
trigger: {kind: queue, name: factory}
runtime: {kind: cli-claude-code}
sandbox: read-only
isolation: shared
delivery: local-only
budget: {timeoutSeconds: 1800}
memory: false
---
Review the change and change nothing.
`,
};

const STUB_DIR = resolve(import.meta.dirname, '..', 'fixtures', 'stub-executor');

// Making an RSA key takes longer than the rest of a world, and no test changes it.
let keys: TestKeyPair | null = null;

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

/** Run git as a person would in the world, and return what it printed without the line end. */
export function worldGit(world: Pick<FactoryWorld, 'env'>, cwd: string, ...args: string[]): string {
  const run = spawnSync('git', ['-C', cwd, ...args], { env: world.env, encoding: 'utf8' });
  if (run.status !== 0) throw new Error(`git ${args.join(' ')}: ${run.stderr}`);
  return run.stdout.trimEnd();
}

/** Write files under a folder, making the folders on the way. */
export function writeFiles(folder: string, files: Readonly<Record<string, string>>): void {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), text);
  }
}

/** The place a job works in: the clone, or another folder of the same repository. */
export function placeOf(world: FactoryWorld, workFolder: string = world.loaded.profile.clone): WorkPlace {
  return { loaded: world.loaded, workFolder, env: world.env };
}

function valueOf<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(`${result.reason} ${result.detail ?? ''}`);
  return result.value;
}

// ───────────────────────────────────────────────────────────────────
// 3. WORLD
// ───────────────────────────────────────────────────────────────────

/**
 * Make a world: state folder, profile, vault row, clone, remote and baseline.
 *
 * @param profile - Profile fields that replace the smallest accepted ones.
 * @param options - What the world holds beyond the smallest one.
 */
export function makeFactoryWorld(profile: Record<string, unknown> = {}, options: WorldOptions = {}): FactoryWorld {
  const stateHome = tempDir('factory-state-');
  const env: NodeJS.ProcessEnv = {
    ...isolatedEnv(stateHome),
    GIT_AUTHOR_NAME: 'Test Person',
    GIT_AUTHOR_EMAIL: 'person@example.invalid',
    GIT_COMMITTER_NAME: 'Test Person',
    GIT_COMMITTER_EMAIL: 'person@example.invalid',
  };
  if (options.bots) {
    // The stubs come first and only node and system folders follow, so neither bot can start a
    // real coding CLI, even one that is installed beside node.
    env.PATH = [STUB_DIR, dirname(process.execPath), '/usr/bin', '/bin'].join(':');
    env.TMPDIR = tempDir('factory-tmp-');
  }
  const root = join(stateHome, 'system-skilled-bots', 'factory', ...WORLD_IDENTITY.split('/'));
  const [owner, name] = WORLD_IDENTITY.split('/');
  writeStateFile(join(root, 'profile.json'), {
    version: 1,
    repository: { host: 'github.com', owner, name },
    base: 'main',
    commands: { test: 'npm test' },
    trackers: options.tracker === undefined ? [] : [WORLD_TRACKERS[options.tracker]],
    allowedPaths: ['src/'],
    bots: options.bots ? BOT_PROFILES : { 'factory-ticket': { rule: 'ticket' }, 'factory-fix': { rule: 'fix' } },
    identity: WORLD_APP,
    ...profile,
  });

  const clone = join(root, 'clone');
  mkdirSync(clone);
  const git = (...args: string[]): string => worldGit({ env }, clone, ...args);
  git('init', '-q', '-b', 'main');
  writeFiles(clone, options.bots ? { ...FILES, ...BOT_FILES } : FILES);
  git('add', '-A');
  git('commit', '-q', '-m', 'chore: start');
  const base = git('rev-parse', 'HEAD');
  const remote = tempDir('factory-remote-');
  worldGit({ env }, remote, 'init', '-q', '--bare', '-b', 'main');
  git('push', '-q', remote, 'main');
  // The origin is the real address, because the config check accepts no other. What a clone
  // would have fetched from it is written by hand.
  git('remote', 'add', 'origin', `https://github.com/${WORLD_IDENTITY}.git`);
  git('update-ref', 'refs/remotes/origin/main', base);
  git('symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main');

  const loaded = valueOf(loadProfile(clone, env));
  // A run reads every secret the index names before it starts, and no test reaches a keychain.
  // So a world whose bots run has no rows on disk, and its vault seam lists them instead.
  if (!options.bots) {
    const names = [WORLD_APP.keySecret, ...(options.tracker === 'clickup' ? [CLICKUP_TOKEN_NAME] : [])];
    writeStateFile(join(identityStatePaths(loaded.paths.botsState, loaded.identity).secrets, 'index.json'), {
      schemaVersion: 1,
      entries: Object.fromEntries(names.map((secret) => [secret, KEYCHAIN_ROW])),
    });
  }
  valueOf(takeGitBaseline({ loaded, env }));

  keys ??= generateTestKeyPair();
  const storedKey = createPrivateKey(keys.privateKey).export({ type: 'pkcs8', format: 'der' }).toString('base64');
  const world: FactoryWorld = { env, loaded, remote, base, publicKey: keys.publicKey, storedKey };
  if (options.bots || options.runtimeTree) world.skilledTree = tempSkilledTree(true);
  if (options.bots) approveWorldBots(world);
  return world;
}

/**
 * Approve every bot definition in the clone as it stands, the way `factory.cjs approve` does.
 * A test that changed a definition or `bots/config.json` calls it again.
 */
export function approveWorldBots(world: FactoryWorld): void {
  const { paths, profile, identity } = world.loaded;
  for (const entry of readdirSync(join(profile.clone, 'bots'), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const definition = readFileSync(join(profile.clone, 'bots', entry.name, 'BOT.md'));
    approveDefinition({
      stateRoot: paths.botsState, identity, checkoutRoot: profile.clone, botId: entry.name,
      definitionDigest: digestOf(definition), by: 'enable',
    });
  }
}

/**
 * Commit files in the clone as the base branch now holds them: pushed to the remote, seen as
 * `origin/main` and taken into a new baseline. The answer is the new commit.
 */
export function commitToBase(world: FactoryWorld, files: Readonly<Record<string, string>>): string {
  const { clone } = world.loaded.profile;
  writeFiles(clone, files);
  worldGit(world, clone, 'add', '-A');
  worldGit(world, clone, 'commit', '-q', '-m', 'chore: more');
  worldGit(world, clone, 'push', '-q', world.remote, 'HEAD:refs/heads/main');
  const head = worldGit(world, clone, 'rev-parse', 'HEAD');
  worldGit(world, clone, 'update-ref', 'refs/remotes/origin/main', head);
  valueOf(takeGitBaseline({ loaded: world.loaded, env: world.env }));
  return head;
}

/** Move the base branch of the remote, as a merge by someone else would. The clone does not see it. */
export function moveRemoteBase(world: FactoryWorld, files: Readonly<Record<string, string>>): string {
  const folder = tempDir('factory-mover-');
  worldGit(world, folder, 'clone', '-q', world.remote, '.');
  writeFiles(folder, files);
  worldGit(world, folder, 'add', '-A');
  worldGit(world, folder, 'commit', '-q', '-m', 'chore: upstream');
  worldGit(world, folder, 'push', '-q', 'origin', 'HEAD:refs/heads/main');
  return worldGit(world, folder, 'rev-parse', 'HEAD');
}

/** Reads the App key in the place of the login keychain, which no test may reach. */
export function secretReader(world: Pick<FactoryWorld, 'storedKey'>): typeof resolveSecret {
  return (_stateRoot, _identity, name) => (name === WORLD_APP.keySecret
    ? { ok: true, value: world.storedKey }
    : { ok: false, reason: 'secret-unknown', detail: name });
}

/** The vault's values by name, as plain data a driver process can take. */
export function worldSecrets(world: Pick<FactoryWorld, 'storedKey'>): Record<string, string> {
  return { [WORLD_APP.keySecret]: world.storedKey, [CLICKUP_TOKEN_NAME]: WORLD_CLICKUP_TOKEN };
}

/** The vault of a world, which reads no keychain. It lists the index, or its own names when the index has no row. */
export function worldVault(world: Pick<FactoryWorld, 'storedKey'>): PublishVault {
  const secrets = new Map(Object.entries(worldSecrets(world)));
  return {
    list: (stateRoot, identity, owner) => {
      const rows = listSecrets(stateRoot, identity, owner);
      if (!rows.ok || rows.value.length > 0) return rows;
      return { ok: true, value: [...secrets.keys()].map((name) => ({ name, ...KEYCHAIN_ROW })) };
    },
    read: (_stateRoot, _identity, name) => {
      const value = secrets.get(name);
      return value === undefined ? { ok: false, reason: 'secret-unknown', detail: name } : { ok: true, value };
    },
    known: () => ({ ok: true, value: new Map([...secrets].map(([name, value]) => [`vault:${name}`, value])) }),
  };
}

// ───────────────────────────────────────────────────────────────────
// 4. RUNS AND RECORDS
// ───────────────────────────────────────────────────────────────────

/**
 * The bot runner for a drain inside a test. The guard reads of the host are pinned empty,
 * because a suite may itself run under a coding CLI and every run would then be refused.
 */
export const worldRunBot: typeof runBot = (input) => runBot({ ...input, guard: { ancestryCmdlines: [], statePaths: [] } });

/** What each stub recorded, one entry per run, in no particular order. */
export function stubRuns(world: Pick<FactoryWorld, 'env'>): Array<{ argv: string[]; cwd: string; prompt: string; env: Record<string, string> }> {
  const folder = join(world.env.HOME as string, 'stub-receipts');
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((name) => name.endsWith('.json'))
    .map((name) => JSON.parse(readFileSync(join(folder, name), 'utf8')) as ReturnType<typeof stubRuns>[number]);
}

/** Write the record of a run in the clone. */
export function writeSharedRun(world: FactoryWorld, runId: string, botId = 'factory-ticket'): void {
  const { paths, profile, identity } = world.loaded;
  writeRecord(paths.botsState, { identity, botId, runId, dispatchedAt: '2026-12-22T10:00:00.000Z', repositoryPath: profile.clone });
}

/**
 * Open a pull request branch on the remote with one commit past the base, and
 * the detached tree a run on it leaves, with one `node_modules` link that its
 * run record names.
 */
export function addPullRequestTree(world: FactoryWorld, runId = 'run-fix-1', branch = 'factory/github-12-1'): PullRequestTree {
  const { paths, profile, identity } = world.loaded;
  const folder = join(paths.root, 'trees', runId);
  worldGit(world, profile.clone, 'worktree', 'add', '-q', '--detach', folder, world.base);
  writeFiles(folder, { 'src/feature.ts': 'export const feature = 1;\n' });
  worldGit(world, folder, 'add', '-A');
  worldGit(world, folder, 'commit', '-q', '-m', 'feat: first');
  const head = worldGit(world, folder, 'rev-parse', 'HEAD');
  worldGit(world, folder, 'push', '-q', world.remote, `HEAD:refs/heads/${branch}`);

  const link = join(folder, 'node_modules');
  symlinkSync(tempDir('factory-packages-'), link);
  const record = writeRecord(paths.botsState, {
    identity, botId: 'factory-fix', runId, dispatchedAt: '2026-12-22T10:00:00.000Z', repositoryPath: profile.clone,
  });
  valueOf(writeRunRecord(paths.botsState, {
    ...record,
    posture: { ...record.posture, isolation: 'worktree', sandbox: 'workspace-write' },
    evidence: {
      ...record.evidence,
      worktreePath: folder,
      branch,
      worktree: {
        postureSource: 'definition', baseCommit: head, links: [link], createdDirs: [], setupMs: 1,
        disposition: 'kept', keptReason: 'dirty', detail: null,
      },
    },
  }));
  return { folder, branch, head, runId, link };
}

/** Write a work item that a bot has just finished working on. */
export function writeItem(world: FactoryWorld, fields: Partial<WorkItem> = {}): WorkItem {
  const item = valueOf(parseWorkItem({
    version: 1, id: 'github-12', kind: 'ticket', source: 'github', title: 'Add a feature',
    url: 'https://github.com/acme/widgets/issues/12', state: 'working', attempt: 1, packetNumber: null,
    packetPath: null, requestId: null, runId: 'run-1', questionId: null, parkedDigest: null, planDigest: null,
    claim: { botId: 'factory-ticket', workCommit: null }, pullRequest: null, branch: null, headCommit: null,
    fixAttempts: 0, lastEnding: null, history: [],
    ...fields,
  }));
  writeStateFile(itemFile(world.loaded.paths, item.id), item);
  return item;
}

/** Write a publish job for the finished run in the clone, or for the one the fields name. */
export function writeJob(world: FactoryWorld, fields: Partial<PublishJob> = {}): PublishJob {
  const job = valueOf(parsePublishJob({
    version: 1, id: 'run-1', itemId: 'github-12', botId: 'factory-ticket', runId: 'run-1', questionId: null,
    mode: 'open', workFolder: world.loaded.profile.clone, baseCommit: world.base, expectedHead: null,
    pullRequest: null, text: 'The feature is in.', step: null, result: null,
    ...fields,
  }));
  writeStateFile(jobFile(world.loaded.paths, job.id), job);
  return job;
}
