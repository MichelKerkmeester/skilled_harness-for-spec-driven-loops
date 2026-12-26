// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Setup Tests
// ───────────────────────────────────────────────────────────────────
//
// The steps that fit a factory to a repository, from a checkout without a
// settings file to an installed job, and one ticket that then becomes a pull
// request. The terminal, the vault, the token and the scheduler are fakes,
// GitHub is a bare repository in a temporary folder with a loopback server for
// its API and every yes comes from the fake terminal. No case loads a job or
// starts a real coding CLI.

import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFileSync, copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { acquireFactoryLock, factoryPaths } from '../factory/factory-state.js';
import { loadProfile, parseProfile } from '../factory/profile.js';
import { FACTORY_SCOPE, factorySetupExit, factorySetupSteps } from '../factory/setup.js';
import { digestOf } from '../lib/approval.js';
import { parsePrivateKey } from '../lib/github-app.js';
import { disableSchedule, FACTORY_ID, readInstallRecord } from '../lib/installer.js';
import { queueFolders } from '../lib/request-queue.js';
import { checkSteps, runSteps } from '../lib/setup-steps.js';
import { plutil } from './host-support.js';
import { filesUnder } from './runner-support.js';
import { cleanupTemp, isolatedEnv, REAL_CHECKOUT, tempDir, tempRepo, tempSkilledTree, writeConfig } from './support.js';
import { stubRuns, worldGit, writeFiles } from './support/factory-support.js';
import { generateTestKeyPair, startFakeGithub } from './support/fake-github.js';

import type { FactoryPaths } from '../factory/factory-state.js';
import type { FactorySetupOptions, SetupVault } from '../factory/setup.js';
import type { InstallerSeams } from '../lib/installer.js';
import type { SecretBackend, SecretListing } from '../lib/secrets.js';
import type { RunOutcome } from '../lib/setup-steps.js';
import type { FakeGithub, TestKeyPair } from './support/fake-github.js';

const fakes: FakeGithub[] = [];

afterEach(async () => {
  for (const fake of fakes.splice(0)) await fake.close();
  cleanupTemp();
});

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const IDENTITY = 'acme/widgets';
const SETTINGS = 'bots/factory.json';
const TRACK = 'specs/factory/001-tickets';
const RUNTIME = resolve(import.meta.dirname, '..');
const RECIPES = resolve(RUNTIME, '..', 'assets', 'recipes');
const BOTS = ['factory-fix', 'factory-review', 'factory-ticket', 'factory-upkeep'];
const TIME = '2026-12-22T10:00:00.000Z';
const TIMEOUT = 120_000;

const FILES = {
  'package.json': JSON.stringify({ scripts: { test: 'node --test' } }),
  '.github/workflows/ci.yml': 'on: push\n',
  'src/app.js': 'exports.app = 1;\n',
  'tests/app.test.js': 'require("../src/app.js");\n',
};

/** What a person types for a tracker on GitHub and an App. */
const REPLIES: Readonly<Record<string, string>> = { 'Allowed authors': 'maintainer', 'App id': '4242', 'Installation id': '77' };

/** The yes to every approval. Without it a setup stops at the first one. */
const APPROVE = { 'Type yes to approve': 'yes' };
const STUBS = resolve(import.meta.dirname, 'fixtures', 'stub-executor');
const DRIVER = resolve(import.meta.dirname, 'support', 'factory-feeder-driver.cjs');
const PROGRAM = resolve(RUNTIME, '..', 'scripts', 'factory.cjs');
const JOB_LABEL = 'com.skilled.bots.acme_2fwidgets.factory';

let keys: TestKeyPair | undefined;

/** A throwaway App key in the form the setup line takes, so no value stands in this file. */
function appKey(): string {
  keys ??= generateTestKeyPair();
  return keys.privateKey
    .split('\n').filter((line) => !line.startsWith('-----')).join('');
}

interface World {
  options: FactorySetupOptions;
  repo: string;
  remote: string;
  env: NodeJS.ProcessEnv;
  paths: FactoryPaths;
  /** The answer to each question that starts with the key. Others get an empty line. */
  replies: Record<string, string>;
  /** What the person types at a yes, for every later one too. */
  yes: boolean;
  secrets: Record<string, string>;
  rows: Map<string, SecretBackend>;
  stores: unknown[];
  lines: string[];
  questions: string[];
  /** The labels the stand-in scheduler runs, and the ones it holds. */
  jobs: { loaded: Set<string>; disabled: Set<string> };
}

/** A scheduler in memory with a folder of its own, so no case can reach the one of this host. */
function fakeScheduler({ loaded, disabled }: World['jobs']): Partial<InstallerSeams> {
  return {
    agentsDir: tempDir('factory-agents-'),
    accountHome: tempDir('factory-account-'),
    domain: 'gui/501',
    plutil,
    launchctl: ([verb, target = '', path = '']) => {
      const label = target.split('/').slice(2).join('/');
      const name = path.split('/').at(-1)?.replace(/\.plist$/, '') ?? '';
      const answer = (isOk: boolean, stdout = '') => ({ status: isOk ? 0 : 5, stdout, stderr: '' });
      if (verb === 'print-disabled') return answer(true, `disabled services = {\n${[...disabled].map((held) => `\t"${held}" => disabled\n`).join('')}}\n`);
      if (verb === 'print') return answer(loaded.has(label));
      if (verb === 'bootout') return answer(loaded.delete(label));
      if (verb === 'enable') disabled.delete(label);
      if (verb === 'disable') disabled.add(label);
      if (verb === 'bootstrap' && !disabled.has(name)) loaded.add(name);
      return answer(verb !== 'bootstrap' || loaded.has(name));
    },
  };
}

function world(files: Readonly<Record<string, string>> = FILES, origin: string | undefined = `https://github.com/${IDENTITY}.git`): World {
  const stateHome = tempDir('factory-state-');
  const env = {
    ...isolatedEnv(stateHome),
    GIT_AUTHOR_NAME: 'Test Person', GIT_AUTHOR_EMAIL: 'person@example.invalid',
    GIT_COMMITTER_NAME: 'Test Person', GIT_COMMITTER_EMAIL: 'person@example.invalid',
  };
  const repo = tempRepo(origin);
  worldGit({ env }, repo, 'symbolic-ref', 'HEAD', 'refs/heads/main');
  worldGit({ env }, repo, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main');
  const remote = tempDir('factory-remote-');
  worldGit({ env }, remote, 'init', '-q', '--bare', '-b', 'main');
  const made: World = {
    repo, remote, env, replies: { ...REPLIES }, yes: true, rows: new Map(), stores: [], lines: [], questions: [],
    jobs: { loaded: new Set(), disabled: new Set() },
    secrets: { 'github-app-key': appKey() },
    paths: factoryPaths(join(stateHome, 'system-skilled-bots', 'factory', ...IDENTITY.split('/'))),
    options: {} as FactorySetupOptions,
  };
  const vault: SetupVault = {
    list: () => ({ ok: true, value: [...made.rows].map(([name, backend]): SecretListing => ({ name, backend, createdAt: TIME, updatedAt: TIME, setBy: null })) }),
    read: (_stateRoot, _identity, name) => ({ ok: true, value: made.secrets[name] }),
    set: ({ name, store }) => {
      made.stores.push({ name, store });
      made.rows.set(name, 'keychain');
      return { ok: true, value: { backend: 'keychain', warning: null } };
    },
  };
  made.options = {
    checkoutRoot: repo, skilledTree: REAL_CHECKOUT, env, actor: 'tester', vault, fetchUrl: remote, installer: fakeScheduler(made.jobs),
    github: { withReadToken: async (_place, work) => ({ ok: true, value: await work() }) },
    io: {
      out: (line) => { made.lines.push(line); },
      confirm: async (commands) => {
        made.questions.push(`yes: ${commands.join(', ')}`);
        return made.yes;
      },
      ask: async (question) => {
        made.questions.push(question);
        return Object.entries(made.replies).find(([start]) => question.startsWith(start))?.[1] ?? '';
      },
      promptSecret: async (name) => {
        made.questions.push(`secret: ${name}`);
        return made.secrets[name] ?? null;
      },
    },
  };
  writeFiles(repo, files);
  merge(made);
  return made;
}

/** Commit the checkout, or only some paths of it, and merge that to the base branch as a person would. */
function merge(at: World, ...paths: string[]): string {
  worldGit(at, at.repo, 'add', '-A', ...paths);
  worldGit(at, at.repo, 'commit', '-q', '-m', 'chore: more');
  worldGit(at, at.repo, 'push', '-q', at.remote, 'main');
  const head = worldGit(at, at.repo, 'rev-parse', 'HEAD');
  worldGit(at, at.repo, 'update-ref', 'refs/remotes/origin/main', head);
  return head;
}

/** Run the setup once, and forget what the terminal showed before. */
async function setup(at: World, fields: Partial<FactorySetupOptions> = {}): Promise<RunOutcome & { exit: number }> {
  at.lines.length = 0;
  at.questions.length = 0;
  const outcome = await runSteps({
    stateRoot: join(at.env.XDG_STATE_HOME as string, 'system-skilled-bots'), identity: IDENTITY, scope: FACTORY_SCOPE,
    steps: factorySetupSteps({ ...at.options, ...fields }), now: () => new Date(TIME),
  });
  return { ...outcome, exit: factorySetupExit(outcome) };
}

/** A world whose settings and bots are written and merged. The secrets are stored too. */
async function merged(fields: Record<string, unknown> = {}): Promise<World & { head: string }> {
  const at = world();
  expect(await setup(at)).toMatchObject({ kind: 'waiting', step: 'merge' });
  writeFiles(at.repo, { [SETTINGS]: `${JSON.stringify({ ...settingsOf(at), ...fields }, null, 2)}\n` });
  return Object.assign(at, { head: merge(at) });
}

const settingsOf = (at: World): Record<string, unknown> => JSON.parse(readFileSync(join(at.repo, SETTINGS), 'utf8')) as Record<string, unknown>;
const botFolders = (at: World): string[] => readdirSync(join(at.repo, 'bots')).filter((name) => name !== 'factory.json' && name !== 'config.json').sort();
const statusOf = (at: World): string => worldGit(at, at.repo, 'status', '--porcelain', '--untracked-files=all');
const cloneHead = (at: World): string => worldGit(at, at.paths.clone, 'rev-parse', 'HEAD');

/**
 * A runtime tree with the programs of this checkout and only the skills the bots read. A run writes
 * nothing here, and the installer refuses a linked worktree, which this checkout can be.
 */
function runtimeTree(): string {
  const tree = tempSkilledTree(true);
  const skills = join(REAL_CHECKOUT, '.skilled', 'skills');
  for (const skill of ['system-spec-kit', 'sk-code']) {
    mkdirSync(join(tree, '.skilled', 'skills', skill));
    copyFileSync(join(skills, skill, 'SKILL.md'), join(tree, '.skilled', 'skills', skill, 'SKILL.md'));
  }
  symlinkSync(join(skills, 'system-skilled-bots'), join(tree, '.skilled', 'skills', 'system-skilled-bots'));
  symlinkSync(join(REAL_CHECKOUT, '.skilled', 'bin'), join(tree, '.skilled', 'bin'));
  return tree;
}

/** Link the checkout to a runtime tree of its own, as a host does. Git lists the link nowhere. */
function linkCheckout(at: World): void {
  at.options.skilledTree = runtimeTree();
  appendFileSync(join(at.repo, '.git', 'info', 'exclude'), '\n/.skilled\n');
  symlinkSync(join(at.options.skilledTree, '.skilled'), join(at.repo, '.skilled'));
}

/** Put the stand-ins for the coding CLIs first, with only node and the system folders behind them. */
function useStubs(at: World): void {
  at.env.PATH = [STUBS, dirname(process.execPath), '/usr/bin', '/bin'].join(':');
}

/** A merged world whose person says yes to every approval and whose checkout can hold a job. */
async function ready(): Promise<World & { head: string }> {
  const at = await merged();
  linkCheckout(at);
  useStubs(at);
  at.replies = { ...at.replies, ...APPROVE };
  return at;
}

const jobRecord = (at: World) => readInstallRecord(join(at.env.XDG_STATE_HOME as string, 'system-skilled-bots'), IDENTITY, FACTORY_ID);

/** A private copy of a shipped recipe, with its text changed. */
function privateRecipe(change: (text: string) => string, name = 'factory-upkeep'): string {
  const folder = join(tempDir('factory-recipe-'), name);
  cpSync(join(RECIPES, name), folder, { recursive: true });
  writeFileSync(join(folder, 'bot.txt'), change(readFileSync(join(folder, 'bot.txt'), 'utf8')));
  return folder;
}

// ───────────────────────────────────────────────────────────────────
// 2. PROFILE
// ───────────────────────────────────────────────────────────────────

describe('profile step', () => {
  it('writes the confirmed settings and the four bots, then waits for the merge', async () => {
    const at = world();
    writeConfig(at.repo, { needsYou: { expiryDays: 4 } });
    expect(await setup(at)).toEqual({ kind: 'waiting', step: 'merge', detail: expect.stringMatching(/^factory-not-on-base/), exit: 5 });

    const text = readFileSync(join(at.repo, SETTINGS), 'utf8');
    expect(at.lines.join('\n')).toContain(text.trimEnd());
    expect(at.lines.join('\n')).toMatch(/opens? a local port/);
    expect(at.lines.join('\n')).toMatch(/commits are unsigned/);
    expect(settingsOf(at)).toMatchObject({
      base: 'main', commands: { test: 'npm test' }, allowedPaths: ['src/', 'tests/'], limits: { questionDays: 4 },
      identity: { appId: 4242, installationId: 77, keySecret: 'github-app-key' },
      trackers: [{ kind: 'github', scope: 'acme/widgets', allowedAuthors: ['maintainer'] }],
    });
    expect(parseProfile(settingsOf(at), at.paths.clone)).toMatchObject({ ok: true });
    expect(text).not.toContain('null');
    expect(text).not.toContain('"clone"');
    expect(botFolders(at)).toEqual(BOTS);
    expect(existsSync(join(at.repo, TRACK, 'spec.md'))).toBe(true);
    expect(at.lines.join('\n')).toContain(`git add bots/ ${TRACK}/`);
  }, TIMEOUT);

  it('changes nothing after a declined yes', async () => {
    const at = world();
    at.yes = false;
    expect(await setup(at)).toEqual({ kind: 'waiting', step: 'profile', detail: 'setup-waiting', exit: 5 });
    expect(statusOf(at)).toBe('');
  });

  it('writes the list of paths as the person changed it', async () => {
    const at = world();
    at.replies['Allowed paths'] = 'src/, lib/ ,README.md';
    await setup(at);
    expect(settingsOf(at).allowedPaths).toEqual(['src/', 'lib/', 'README.md']);
  }, TIMEOUT);

  it('writes no file while the list of paths is empty', async () => {
    const at = world({ 'package.json': FILES['package.json'], '.github/workflows/ci.yml': 'on: push\n', 'app.js': '1;\n' });
    expect(await setup(at)).toMatchObject({ kind: 'waiting', step: 'profile', detail: expect.stringMatching(/^allowed-paths-missing/) });
    expect(at.lines.join('\n')).toContain('app.js');
    expect(statusOf(at)).toBe('');
  });

  it('asks which manifest counts and takes the commands and folders of that one', async () => {
    const at = world({ ...FILES, 'go.mod': 'module acme/widgets\n', 'cmd/main.go': 'package main\n' });
    at.replies.Manifest = 'go.mod';
    await setup(at);
    expect(settingsOf(at)).toMatchObject({ commands: { test: 'go test ./...' }, allowedPaths: ['cmd/', 'tests/'] });
  }, TIMEOUT);

  it('asks for the list, the states and the token name of a ClickUp tracker', async () => {
    const at = world();
    at.replies = { ...at.replies, Tracker: 'clickup', 'ClickUp list': '901', 'ClickUp status that starts': 'ready', 'ClickUp user ids': '1001, 1002' };
    at.secrets['clickup-token'] = randomUUID();
    await setup(at);
    expect(settingsOf(at).trackers).toEqual([expect.objectContaining({
      kind: 'clickup', scope: '901', triggerState: 'ready', allowedAuthors: ['1001', '1002'], tokenSecret: 'clickup-token',
    })]);
    expect(at.stores).toEqual([{ name: 'github-app-key', store: 'keychain' }, { name: 'clickup-token', store: 'keychain' }]);
  }, TIMEOUT);

  it.each<[string, Record<string, string>, string | undefined]>([
    ['factory-remote-missing', FILES, 'https://gitlab.com/acme/widgets.git'],
    ['ci-missing', { 'package.json': FILES['package.json'], 'src/app.js': '1;\n' }, undefined],
    ['test-command-missing', { '.github/workflows/ci.yml': 'on: push\n', 'src/app.js': '1;\n' }, undefined],
  ])('stops as %s with exit 4', async (word, files, origin) => {
    const at = world(files, origin);
    expect(await setup(at)).toEqual({ kind: 'failed', step: 'profile', detail: expect.stringMatching(new RegExp(`^${word}`)), exit: 4 });
    expect(statusOf(at)).toBe('');
  });

  it.each([
    ['{"version": ', 'profile-unreadable'],
    ['[]', 'profile-unreadable'],
    ['{"clone": "/work"}', 'unknown-key: clone'],
    ['{"version": 2}', 'field-invalid: version'],
  ])('leaves a settings file that reads %j alone and stops', async (text, detail) => {
    const at = world();
    writeFiles(at.repo, { [SETTINGS]: text });
    expect(await setup(at)).toEqual({ kind: 'failed', step: 'profile', detail: expect.stringContaining(detail), exit: 4 });
    expect(readFileSync(join(at.repo, SETTINGS), 'utf8')).toBe(text);
    expect(at.questions).toEqual([]);
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. BOTS
// ───────────────────────────────────────────────────────────────────

describe('bots step', () => {
  it('replaces no bot file that exists', async () => {
    const at = world();
    const own = readFileSync(join(RECIPES, 'factory-ticket', 'bot.txt'), 'utf8').replaceAll('{{bot_id}}', 'factory-ticket');
    writeFiles(at.repo, { 'bots/factory-ticket/BOT.md': own });
    await setup(at);
    expect(readFileSync(join(at.repo, 'bots/factory-ticket/BOT.md'), 'utf8')).toBe(own);
    expect(botFolders(at)).toEqual(BOTS);
  }, TIMEOUT);

  it('adds a fifth bot from a shipped recipe with its entry, and then asks nothing about it', async () => {
    const at = await merged();
    at.replies = { Chores: 'stale-docs, dead-code' };
    expect(await setup(at, { botId: 'licence-check' })).toMatchObject({ kind: 'waiting', step: 'merge' });
    expect(settingsOf(at).bots).toMatchObject({ 'licence-check': { rule: 'upkeep', chores: ['stale-docs', 'dead-code'] } });
    expect(readFileSync(join(at.repo, 'bots/licence-check/BOT.md'), 'utf8')).toContain(at.paths.currentJob);
    expect(await setup(at, { botId: 'licence-check' })).toMatchObject({ kind: 'waiting', step: 'merge' });
    expect(at.questions).toEqual([]);
  }, TIMEOUT);

  it('adds the entry of a bot whose file an earlier run already wrote', async () => {
    const at = await merged();
    at.replies = { Chores: 'stale-docs' };
    const before = readFileSync(join(at.repo, SETTINGS), 'utf8');
    await setup(at, { botId: 'licence-check' });
    writeFileSync(join(at.repo, SETTINGS), before);
    await setup(at, { botId: 'licence-check' });
    expect(at.questions.some((question) => question.startsWith('Recipe'))).toBe(false);
    expect(settingsOf(at).bots).toHaveProperty('licence-check');
  }, TIMEOUT);

  it.each<[string, Record<string, string>]>([
    ['factory-rule-taken', { Recipe: 'factory-ticket' }],
    ['factory-rule-taken', { Rule: 'review' }],
    ['factory-rule-taken', { Rule: 'fix' }],
    ['chore-unknown', { Chores: 'licence-headers' }],
    ['recipe-path-invalid', { Recipe: '/somewhere/../factory-upkeep' }],
    ['recipe-unknown', { Recipe: '../factory-upkeep' }],
  ])('refuses a fifth bot as %s for %j', async (word, replies) => {
    const at = await merged();
    at.replies = { Chores: 'stale-docs', ...replies };
    expect(await setup(at, { botId: 'licence-check' })).toEqual({ kind: 'failed', step: 'bots', detail: expect.stringMatching(new RegExp(`^${word}`)), exit: 4 });
    expect(statusOf(at)).toBe('');
  }, TIMEOUT);

  it('takes another chore with a private recipe, and refuses a recipe folder that is a link', async () => {
    const at = await merged();
    const folder = privateRecipe((text) => text.replace('- dead-code:', '- licence-headers: add the missing ones.\n- dead-code:'));
    const link = join(tempDir('factory-link-'), 'factory-upkeep');
    symlinkSync(folder, link);
    at.replies = { Chores: 'licence-headers', Recipe: link };
    expect(await setup(at, { botId: 'licence-check' })).toMatchObject({ detail: expect.stringMatching(/^recipe-path-invalid/), exit: 4 });
    at.replies.Recipe = folder;
    expect(await setup(at, { botId: 'licence-check' })).toMatchObject({ step: 'merge' });
    expect(readFileSync(join(at.repo, 'bots/licence-check/BOT.md'), 'utf8')).toContain('licence-headers');
  }, TIMEOUT);

  it('keeps no bot file that the definition checker refuses', async () => {
    const at = world();
    const checker = (_root: string, _env: NodeJS.ProcessEnv, botId?: string): { exitCode: number; lines: string[] } =>
      (botId === 'factory-review' ? { exitCode: 1, lines: ['FAIL: factory-review: made up'] } : { exitCode: 0, lines: [] });
    expect(await setup(at, { checker })).toMatchObject({ kind: 'failed', step: 'bots', detail: expect.stringMatching(/^checker-failed: .*made up/), exit: 4 });
    expect(botFolders(at)).not.toContain('factory-review');
  });
});

describe('locked start', () => {
  const RUNTIME_LINE = 'runtime: {kind: cli-codex}';
  const SANDBOX_LINE = 'sandbox: workspace-write';
  const withKey = (line: string) => (text: string): string => text.replace('memory: false', `memory: false\n${line}`);

  it.each<[string, (text: string) => string]>([
    ['runtime', (text) => text.replace(RUNTIME_LINE, 'runtime: {kind: cli-opencode}')],
    ['sandbox', (text) => text.replace(RUNTIME_LINE, 'runtime: {kind: cli-claude-code}')],
    ['sandbox', (text) => text.replace(SANDBOX_LINE, 'sandbox: danger-full-access')],
    ['sandbox', (text) => text.replace(`${SANDBOX_LINE}\n`, '')],
    ['delegate', withKey('delegate: codex-cloud')],
    ['apps', withKey('apps: [code_mode]')],
    ['secrets', withKey('secrets: some-key')],
    ['browser', withKey('browser: true\negress: {allow: [example.com]}')],
    ['egress', withKey('egress: {allow: [example.com]}')],
    ['precheck', withKey('precheck: "true"')],
    ['postcheck', withKey('postcheck: "true"')],
    ['deliver', (text) => withKey('deliver: pull-request\nbase: main')(text).replace('isolation: shared', 'isolation: worktree')],
    ['locked_start: false', withKey('locked_start: false')],
  ])('refuses a private recipe for its %s', async (key, change) => {
    const at = world();
    writeFiles(at.repo, {
      [SETTINGS]: JSON.stringify({
        version: 1, repository: { host: 'github.com', owner: 'acme', name: 'widgets' }, base: 'main', commands: { test: 'npm test' },
        trackers: [], allowedPaths: ['src/'], bots: {}, identity: { appId: 1, installationId: 2, keySecret: 'github-app-key' },
      }),
    });
    at.replies = { Recipe: privateRecipe(change), Chores: 'stale-docs' };
    expect(await setup(at, { botId: 'licence-check' })).toEqual({
      kind: 'failed', step: 'bots', detail: expect.stringMatching(new RegExp(`^launch-unlocked: .*${key}`)), exit: 4,
    });
    expect(botFolders(at)).toEqual([]);
    expect(at.questions.some((question) => question.startsWith('yes'))).toBe(false);
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. SECRETS AND MERGE
// ───────────────────────────────────────────────────────────────────

describe('secrets step', () => {
  it('stores each secret in the keychain and writes no value to a file', async () => {
    const at = world();
    await setup(at);
    expect(at.stores).toEqual([{ name: 'github-app-key', store: 'keychain' }]);
    expect(parsePrivateKey(appKey())).toMatchObject({ ok: true });
    const written = [...filesUnder(at.repo), ...filesUnder(at.env.XDG_STATE_HOME as string)].map((file) => readFileSync(file, 'utf8'));
    expect([...written, ...at.lines].some((text) => text.includes(appKey()))).toBe(false);
  }, TIMEOUT);

  it('waits for an empty answer and refuses a key that does not read', async () => {
    const at = world();
    const { secrets } = at;
    at.secrets = {};
    expect(await setup(at)).toMatchObject({ kind: 'waiting', step: 'secrets', detail: 'secret-missing: github-app-key' });
    // The first line of the downloaded file is all that a paste of the whole file gives.
    at.secrets = { 'github-app-key': '-----BEGIN RSA PRIVATE KEY-----' };
    expect(await setup(at)).toMatchObject({ kind: 'failed', step: 'secrets', detail: expect.stringMatching(/^github-app-key-missing/), exit: 4 });
    expect(at.stores).toEqual([]);
    at.secrets = secrets;
    expect(await setup(at)).toMatchObject({ step: 'merge' });
  }, TIMEOUT);

  it('stops at a value that lies in a file', async () => {
    const at = world();
    at.rows.set('github-app-key', 'file');
    expect(await setup(at)).toEqual({ kind: 'failed', step: 'secrets', detail: 'secret-in-file: github-app-key', exit: 4 });
    expect(at.lines.join('\n')).toContain('secret forget github-app-key');
    expect(at.stores).toEqual([]);
  }, TIMEOUT);
});

describe('merge step', () => {
  it('waits while only bots/ is merged, then finds the rest by its own fetch', async () => {
    const at = world();
    await setup(at);
    merge(at, 'bots');
    expect(await setup(at)).toEqual({ kind: 'waiting', step: 'merge', detail: `factory-not-on-base: ${TRACK}/spec.md`, exit: 5 });

    // Merged on GitHub, so this checkout has not seen it.
    const seen = worldGit(at, at.repo, 'rev-parse', 'refs/remotes/origin/main');
    merge(at);
    worldGit(at, at.repo, 'update-ref', 'refs/remotes/origin/main', seen);
    expect(await setup(at)).toMatchObject({ kind: 'waiting', step: 'approve', exit: 5 });
    expect(at.questions).toEqual([`Type yes to approve ${SETTINGS}: `]);
  }, TIMEOUT);

  it('waits when the merged settings are not the ones of the checkout', async () => {
    const at = await merged();
    writeFiles(at.repo, { [SETTINGS]: JSON.stringify({ ...settingsOf(at), pollSeconds: 60 }) });
    expect(await setup(at)).toMatchObject({ kind: 'waiting', step: 'merge', detail: `factory-not-on-base: ${SETTINGS}` });
    expect(at.lines.join('\n')).toMatch(/commit the new files[^]*git push/);
  }, TIMEOUT);

  it('asks for a pull when the checkout is only behind the base branch', async () => {
    const at = await merged();
    writeFiles(at.repo, { [SETTINGS]: `${JSON.stringify({ ...settingsOf(at), pollSeconds: 60 }, null, 2)}\n` });
    merge(at);
    worldGit(at, at.repo, 'reset', '-q', '--hard', at.head);

    expect(await setup(at)).toEqual({ kind: 'waiting', step: 'merge', detail: `factory-not-on-base: ${SETTINGS}`, exit: 5 });
    expect(at.lines).toContain('  git pull --ff-only origin main');
    expect(at.lines.join('\n')).not.toMatch(/git (add|commit|push)/);

    // A change of the person's own still has to be merged, whatever the base branch holds.
    writeFiles(at.repo, { [SETTINGS]: JSON.stringify({ ...settingsOf(at), pollSeconds: 90 }) });
    expect(await setup(at)).toMatchObject({ kind: 'waiting', step: 'merge' });
    expect(at.lines).toContain('  git push');
    expect(at.lines.join('\n')).not.toContain('git pull');
  }, TIMEOUT);
});

// ───────────────────────────────────────────────────────────────────
// 5. CLONE AND OLD PROFILE
// ───────────────────────────────────────────────────────────────────

/** A setup in a process of its own, whose git kills it right after the clone command ended. */
function killedSetup(at: World): NodeJS.Signals | null {
  const folder = tempDir('factory-kill-');
  const real = spawnSync('/usr/bin/which', ['git'], { env: at.env, encoding: 'utf8' }).stdout.trim();
  writeFileSync(join(folder, 'git'), [
    '#!/bin/sh',
    `for word in "$@"; do if [ "$word" = clone ]; then "${real}" "$@"; kill -9 "$PPID"; exit 1; fi; done`,
    `exec "${real}" "$@"`, '',
  ].join('\n'), { mode: 0o755 });
  const driver = join(folder, 'driver.cjs');
  writeFileSync(driver, `
    process.env.TSX_DISABLE_CACHE = '1';
    const runtime = ${JSON.stringify(RUNTIME)};
    require(require.resolve('tsx/esm/api', { paths: [runtime] })).register({ tsconfig: runtime + '/tsconfig.json' });
    const never = async () => { throw new Error('asked'); };
    const row = { name: 'github-app-key', backend: 'keychain' };
    import('file://' + runtime + '/factory/setup.ts').then(async ({ factorySetupSteps }) => {
      const steps = factorySetupSteps({
        ...JSON.parse(process.argv[2]), actor: null,
        vault: { list: () => ({ ok: true, value: [row] }) },
        github: { withReadToken: async (place, work) => ({ ok: true, value: await work() }) },
        io: { out() {}, confirm: never, ask: never, promptSecret: never },
      });
      console.log(await steps.find(({ id }) => id === 'clone').apply());
    });
  `);
  const env = { ...at.env, PATH: `${folder}:${at.env.PATH}` };
  const input = JSON.stringify({ checkoutRoot: at.repo, skilledTree: at.options.skilledTree, env, fetchUrl: at.remote });
  return spawnSync(process.execPath, [driver, input], { env, encoding: 'utf8', timeout: 60_000 }).signal;
}

describe('clone step', () => {
  it('leaves no clone after a kill, and a rerun finishes it', async () => {
    const at = await merged();
    symlinkSync(join(REAL_CHECKOUT, '.skilled'), join(at.repo, '.skilled'));
    expect(killedSetup(at)).toBe('SIGKILL');
    expect(existsSync(at.paths.clone)).toBe(false);
    expect(readdirSync(at.paths.root).some((name) => name.startsWith('clone.partial-'))).toBe(true);

    expect(await setup(at)).toMatchObject({ kind: 'waiting', step: 'approve', exit: 5 });
    expect(readdirSync(at.paths.root).filter((name) => name.startsWith('clone'))).toEqual(['clone']);
    expect(cloneHead(at)).toBe(at.head);
    expect(worldGit(at, at.paths.clone, 'remote', 'get-url', 'origin')).toBe(`https://github.com/${IDENTITY}.git`);
    expect(lstatSync(join(at.paths.clone, '.skilled')).isSymbolicLink()).toBe(true);
    expect(worldGit(at, at.paths.clone, 'status', '--porcelain')).toBe('');
  }, TIMEOUT);

  it('asks nothing and changes no file in a run after the last one', async () => {
    const at = await ready();
    expect(await setup(at)).toEqual({ kind: 'done', exit: 0 });
    const state = (): string[] => [...filesUnder(at.repo), ...filesUnder(at.paths.root)].filter((file) => !file.includes('/.git/') && !file.endsWith('/.skilled')).map((file) => `${file}\n${readFileSync(file, 'utf8')}`);
    const before = state();
    expect(await setup(at)).toMatchObject({ kind: 'done' });
    expect(state()).toEqual(before);
    expect(at.questions).toEqual([]);
  }, TIMEOUT);

  it('moves an older clone to the merged commit without running the setup command', async () => {
    const mark = join(tempDir('factory-mark-'), 'ran');
    const at = await merged({ commands: { test: 'npm test', setup: `touch '${mark}'` } });
    await setup(at);
    expect(cloneHead(at)).toBe(at.head);
    writeFiles(at.repo, { [SETTINGS]: `${JSON.stringify({ ...settingsOf(at), pollSeconds: 60 }, null, 2)}\n` });
    const head = merge(at);
    expect(await setup(at)).toMatchObject({ step: 'approve' });
    expect(cloneHead(at)).toBe(head);
    expect(existsSync(mark)).toBe(false);
  }, TIMEOUT);

  it('leaves the clone alone while work is open or another process holds the lock', async () => {
    const at = await merged();
    await setup(at);
    const before = cloneHead(at);
    writeFiles(at.repo, { 'src/new.js': '1;\n' });
    merge(at);
    const { inbox } = queueFolders(at.paths.botsState, IDENTITY);
    writeFiles(inbox, { 'one.json': '{}' });
    expect(await setup(at)).toEqual({ kind: 'waiting', step: 'clone', detail: 'clone-held: request-pending one.json', exit: 5 });

    renameSync(join(inbox, 'one.json'), join(at.paths.root, 'one.json'));
    const lock = acquireFactoryLock(at.paths.lock);
    if (!lock.ok) throw new Error(lock.reason);
    expect(await setup(at)).toMatchObject({ kind: 'waiting', step: 'clone', detail: expect.stringMatching(/^locked/) });
    lock.value.release();
    expect(cloneHead(at)).toBe(before);
  }, TIMEOUT);

  it('refuses a folder in the place of the clone and leaves it alone', async () => {
    const at = await merged();
    writeFiles(at.paths.clone, { 'notes.txt': 'mine\n' });
    writeFiles(at.paths.root, { 'git-baseline.json': '{}' });
    expect(await setup(at)).toEqual({ kind: 'failed', step: 'clone', detail: expect.stringMatching(/^clone-path-taken/), exit: 4 });
    expect(readdirSync(at.paths.clone)).toEqual(['notes.txt']);
    expect(existsSync(at.paths.gitBaseline)).toBe(true);
    expect(readdirSync(at.paths.root).filter((name) => name.startsWith('clone'))).toEqual(['clone']);
  }, TIMEOUT);

  it('writes nothing through a git folder that leads to another repository', async () => {
    const at = await merged();
    await setup(at);
    // The move to a newer commit takes the baseline that names the real git folder.
    writeFiles(at.repo, { 'src/new.js': '1;\n' });
    merge(at);
    expect(await setup(at)).toMatchObject({ step: 'approve' });

    const other = tempRepo();
    rmSync(join(at.paths.clone, '.git'), { recursive: true });
    symlinkSync(join(other, '.git'), join(at.paths.clone, '.git'));
    symlinkSync(join(REAL_CHECKOUT, '.skilled'), join(at.repo, '.skilled'));
    const before = filesUnder(join(other, '.git')).map((file) => `${file}\n${readFileSync(file, 'utf8')}`);
    expect(await setup(at)).toMatchObject({ kind: 'failed', step: 'clone', detail: expect.stringMatching(/^git-pointer/), exit: 4 });
    expect(filesUnder(join(other, '.git')).map((file) => `${file}\n${readFileSync(file, 'utf8')}`)).toEqual(before);
  }, TIMEOUT);

  it('ends as clone-failed with exit 1 when the repository does not answer', async () => {
    const at = await merged();
    rmSync(at.remote, { recursive: true });
    expect(await setup(at)).toMatchObject({ kind: 'failed', step: 'clone', detail: expect.stringMatching(/^clone-failed/), exit: 1 });
    expect(readdirSync(at.paths.root).filter((name) => name.startsWith('clone'))).toEqual([]);
  }, TIMEOUT);
});

describe('old profile', () => {
  /** An old profile with a limit and a clone folder of its own. */
  function writeOld(at: World, fields: Record<string, unknown> = {}): void {
    mkdirSync(dirname(at.paths.profile), { recursive: true, mode: 0o700 });
    writeFileSync(at.paths.profile, JSON.stringify({
      version: 1, repository: { host: 'github.com', owner: 'acme', name: 'widgets' }, base: 'main', commands: { test: 'npm test' },
      trackers: [], allowedPaths: ['src/'], bots: { 'factory-ticket': { rule: 'ticket' } }, limits: { runsPerDay: 5 },
      identity: { appId: 4242, installationId: 77, keySecret: 'github-app-key' }, ...fields,
    }), { mode: 0o600 });
  }

  it('is the proposal, so nothing is typed again but the paths', async () => {
    const at = world();
    writeOld(at, { clone: '/work/elsewhere' });
    expect(await setup(at)).toMatchObject({ step: 'merge' });
    expect(at.questions.filter((question) => !/^(yes|secret):/.test(question))).toEqual([expect.stringMatching(/^Allowed paths/)]);
    expect(at.lines.join('\n')).toContain(at.paths.clone);
    expect(settingsOf(at)).toMatchObject({ limits: { runsPerDay: 5 }, bots: { 'factory-ticket': { rule: 'ticket' } } });
    expect(settingsOf(at)).not.toHaveProperty('clone');
  }, TIMEOUT);

  it('is put away after a yes that shows the differences', async () => {
    const at = await merged();
    writeOld(at);
    at.yes = false;
    expect(await setup(at)).toEqual({ kind: 'waiting', step: 'old-profile', detail: 'setup-waiting', exit: 5 });
    expect(at.lines.join('\n')).toMatch(/limits\.runsPerDay: 5[\s\S]*limits\.runsPerDay: 6/);
    expect(existsSync(at.paths.profile)).toBe(true);
    at.yes = true;
    expect(await setup(at)).toMatchObject({ step: 'approve' });
    expect([existsSync(at.paths.profile), existsSync(`${at.paths.profile}.bak`)]).toEqual([false, true]);
  }, TIMEOUT);
});

// ───────────────────────────────────────────────────────────────────
// 6. APPROVE AND JOB
// ───────────────────────────────────────────────────────────────────

const approvals = (at: World): string[] => at.questions.filter((question) => question.startsWith('Type yes')).map((question) => question.replace(/^Type yes to approve (.*): $/, '$1'));

describe('approve step', () => {
  it('asks for the settings and then for each bot, and a stop between two of them asks none again', async () => {
    const at = await ready();
    at.replies = { 'Type yes to approve factory-review': 'no', ...at.replies };
    expect(await setup(at)).toEqual({ kind: 'waiting', step: 'approve', detail: 'setup-waiting', exit: 5 });
    expect(approvals(at)).toEqual([SETTINGS, 'factory-ticket', 'factory-review']);
    expect(at.lines).toContain('commands.test: npm test');
    expect(at.lines.join('\n')).toContain('You turn one ticket into one change');
    expect(jobRecord(at)).toBeNull();

    delete at.replies['Type yes to approve factory-review'];
    expect(await setup(at)).toMatchObject({ kind: 'done' });
    expect(approvals(at)).toEqual(['factory-review', 'factory-fix', 'factory-upkeep']);
  }, TIMEOUT);

  it('asks again only for what an edit touched', async () => {
    const at = await ready();
    await setup(at);
    const path = join(at.repo, 'bots/factory-upkeep/BOT.md');
    writeFileSync(path, `${readFileSync(path, 'utf8')}\nLeave the changelog alone.\n`);
    merge(at);
    expect(await setup(at)).toMatchObject({ kind: 'done' });
    expect(at.questions).toEqual(['Type yes to approve factory-upkeep: ']);

    writeFiles(at.repo, { [SETTINGS]: `${JSON.stringify({ ...settingsOf(at), pollSeconds: 60 }, null, 2)}\n` });
    merge(at);
    expect(await setup(at)).toMatchObject({ kind: 'done' });
    expect(at.questions).toEqual([`Type yes to approve ${SETTINGS}: `]);
    expect(at.lines).toContain('+ pollSeconds: 60');
  }, TIMEOUT);
});

describe('job step', () => {
  it('installs and starts the job on the checkout after one yes, and starts a stopped one again', async () => {
    const at = await ready();
    at.yes = false;
    expect(await setup(at)).toEqual({ kind: 'waiting', step: 'job', detail: 'setup-waiting', exit: 5 });
    expect([jobRecord(at), [...at.jobs.loaded]]).toEqual([null, []]);

    at.yes = true;
    expect(await setup(at)).toMatchObject({ kind: 'done' });
    expect(at.questions).toEqual([expect.stringMatching(/^yes: .*schedule install factory, .*enable factory$/)]);
    expect(jobRecord(at)).toMatchObject({ agent: 'factory', checkoutRoot: at.repo, hold: null });
    expect([...at.jobs.loaded]).toEqual([JOB_LABEL]);
    const agents = filesUnder(at.options.installer?.agentsDir ?? '');
    expect(agents).toHaveLength(1);
    const written = [...agents, ...filesUnder(at.repo), ...filesUnder(at.env.XDG_STATE_HOME as string)].filter((file) => !lstatSync(file).isSymbolicLink());
    expect(written.filter((file) => readFileSync(file, 'utf8').includes(appKey()))).toEqual([]);
    expect(at.lines.join('\n')).not.toContain(appKey());

    // As `bots disable` leaves it, where a new install is refused.
    const stopped = disableSchedule({ checkoutRoot: at.repo, botId: FACTORY_ID, env: at.env, seams: at.options.installer });
    expect(stopped).toMatchObject({ ok: true });
    expect([...at.jobs.loaded]).toEqual([]);
    expect(await setup(at)).toMatchObject({ kind: 'done' });
    expect(at.questions).toEqual([expect.stringMatching(/^yes: node \S+ enable factory$/)]);
    expect([...at.jobs.loaded]).toEqual([JOB_LABEL]);
  }, TIMEOUT);

  it('installs the job again when its file is gone, whether it was held or not', async () => {
    const at = await ready();
    expect(await setup(at)).toMatchObject({ kind: 'done' });
    const file = join(at.options.installer?.agentsDir ?? '', `${JOB_LABEL}.plist`);
    for (const isHeld of [false, true]) {
      if (isHeld) expect(disableSchedule({ checkoutRoot: at.repo, botId: FACTORY_ID, env: at.env, seams: at.options.installer })).toMatchObject({ ok: true });
      rmSync(file);
      at.jobs.loaded.clear();

      expect(await setup(at), String(isHeld)).toMatchObject({ kind: 'done' });
      expect(at.questions).toEqual([expect.stringMatching(/^yes: .*enable factory, .*schedule install factory$/)]);
      expect([existsSync(file), [...at.jobs.loaded], jobRecord(at)?.hold]).toEqual([true, [JOB_LABEL], null]);
      expect(await setup(at)).toMatchObject({ kind: 'done' });
      expect(at.questions).toEqual([]);
    }
  }, TIMEOUT);

  it('replaces a job that still runs without its file, and starts it later when the scheduler refused it', async () => {
    const at = await ready();
    expect(await setup(at)).toMatchObject({ kind: 'done' });
    const seams = at.options.installer ?? {};
    const file = join(seams.agentsDir ?? '', `${JOB_LABEL}.plist`);
    rmSync(file);
    // The scheduler can refuse a load while the job it just stopped is still ending.
    const refusing: typeof seams = {
      ...seams,
      launchctl: (args) => (args[0] === 'bootstrap' ? { status: 5, stdout: '', stderr: 'Input/output error' } : seams.launchctl?.(args) ?? { status: 1, stdout: '', stderr: '' }),
    };
    expect(await setup(at, { installer: refusing })).toMatchObject({ kind: 'failed', step: 'job', detail: expect.stringMatching(/^install-step-failed: bootstrap/), exit: 1 });
    expect([existsSync(file), [...at.jobs.loaded]]).toEqual([true, []]);

    expect(await setup(at)).toMatchObject({ kind: 'done' });
    expect(at.questions).toEqual([expect.stringMatching(/^yes: node \S+ enable factory$/)]);
    expect([...at.jobs.loaded]).toEqual([JOB_LABEL]);
    expect(await setup(at)).toMatchObject({ kind: 'done' });
    expect(at.questions).toEqual([]);

    rmSync(file);
    expect(await setup(at)).toMatchObject({ kind: 'done' });
    expect([existsSync(file), [...at.jobs.loaded], jobRecord(at)?.hold]).toEqual([true, [JOB_LABEL], null]);
  }, TIMEOUT);

  it('names a program the job could not find, with exit 4 and no job', async () => {
    const at = await ready();
    at.env.PATH = '/usr/bin:/bin';
    expect(await setup(at)).toEqual({ kind: 'failed', step: 'job', detail: expect.stringMatching(/^factory-tool-unresolved: codex/), exit: 4 });
    expect(jobRecord(at)).toBeNull();
  }, TIMEOUT);
});

/**
 * Every file a setup leaves in the checkout and in the state folder. Folders, commits and times differ between
 * two worlds, so names take their place. The digest of a bot is named only when it fits the file on disk.
 */
function endState(at: World): Record<string, string> {
  const stateHome = at.env.XDG_STATE_HOME as string;
  const digests = botFolders(at).map((bot): [string, string] => [digestOf(readFileSync(join(at.repo, 'bots', bot, 'BOT.md'))), `<digest of ${bot}>`]);
  const names: Array<[string, string]> = [
    ...digests, [at.repo, '<repo>'], [stateHome, '<state>'], [at.options.skilledTree, '<tree>'], [at.options.installer?.agentsDir ?? '', '<agents>'], [cloneHead(at), '<head>'],
  ];
  const plain = (text: string): string => names.reduce((left, [value, name]) => left.replaceAll(value, name), text)
    .replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<time>')
    // The lock counts its uses, and a step that was done before the run has no words of its own.
    .replace(/\/lock\/\d+\.json$/, '/lock/<count>.json')
    .replace(/"detail": (?:null|"[^"]*")/g, '"detail": <words>');
  return Object.fromEntries([...filesUnder(at.repo), ...filesUnder(stateHome)]
    .filter((file) => !file.includes('/.git/') && !file.endsWith('/.skilled'))
    .map((file) => [plain(file), plain(readFileSync(file, 'utf8'))]));
}

describe('resume', () => {
  it('goes on after a stop in each step without repeating one, and ends asking nothing', async () => {
    const at = world();
    linkCheckout(at);
    useStubs(at);
    const { secrets } = at;
    const stops: string[] = [];
    const stop = async (): Promise<void> => {
      const outcome = await setup(at);
      stops.push(outcome.kind === 'done' ? 'done' : outcome.step);
    };

    at.yes = false;
    await stop();
    // The second yes is the one for the bots.
    const answers = [true, false];
    const confirm = at.options.io.confirm;
    at.options.io.confirm = async (commands) => {
      at.yes = answers.shift() ?? true;
      return confirm(commands);
    };
    await stop();
    expect([existsSync(join(at.repo, SETTINGS)), botFolders(at)]).toEqual([true, []]);
    at.secrets = {};
    await stop();
    expect(botFolders(at)).toEqual(BOTS);
    at.secrets = secrets;
    await stop();
    merge(at);
    // An old profile that says something else, and a lock that keeps the clone away.
    mkdirSync(at.paths.root, { recursive: true, mode: 0o700 });
    writeFileSync(at.paths.profile, JSON.stringify({ ...settingsOf(at), pollSeconds: 60 }), { mode: 0o600 });
    const lock = acquireFactoryLock(at.paths.lock);
    if (!lock.ok) throw new Error(lock.reason);
    await stop();
    lock.value.release();
    answers.push(false);
    await stop();
    await stop();
    at.replies = APPROVE;
    answers.push(false);
    await stop();
    expect(at.stores).toHaveLength(1);
    await stop();
    expect(at.questions).toEqual([expect.stringMatching(/^yes: .*install factory/)]);
    await stop();
    expect(at.questions).toEqual([]);
    expect(stops).toEqual(['profile', 'bots', 'secrets', 'merge', 'clone', 'old-profile', 'approve', 'job', 'done', 'done']);
  }, TIMEOUT);

  it('ends in the state of one full run after a stop in each step and a kill during the clone', async () => {
    const full = await ready();
    expect(await setup(full)).toEqual({ kind: 'done', exit: 0 });

    const at = world();
    linkCheckout(at);
    useStubs(at);
    const { secrets } = at;
    at.yes = false;
    expect(await setup(at)).toMatchObject({ step: 'profile' });
    at.yes = true;
    at.secrets = {};
    expect(await setup(at)).toMatchObject({ step: 'secrets' });
    at.secrets = secrets;
    expect(await setup(at)).toMatchObject({ step: 'merge' });
    Object.assign(at, { head: merge(at) });
    expect(killedSetup(at)).toBe('SIGKILL');
    expect(await setup(at)).toMatchObject({ step: 'approve' });
    at.replies = APPROVE;
    at.yes = false;
    expect(await setup(at)).toMatchObject({ step: 'job' });
    at.yes = true;
    expect(await setup(at)).toEqual({ kind: 'done', exit: 0 });

    expect(endState(at)).toEqual(endState(full));
    expect(cloneHead(at)).toBe(worldGit(at, at.repo, 'rev-parse', 'HEAD'));
    expect([[...at.rows], [...at.jobs.loaded], [...at.jobs.disabled]]).toEqual([[...full.rows], [...full.jobs.loaded], [...full.jobs.disabled]]);
  }, TIMEOUT);
});

// ───────────────────────────────────────────────────────────────────
// 7. SECOND REPOSITORY
// ───────────────────────────────────────────────────────────────────

/** One cycle in a process of its own, because the feeder, the bot and the publisher are processes and the fakes live here. */
function cycle(at: World, github: FakeGithub): Promise<unknown> {
  const loaded = loadProfile(at.repo, at.env);
  if (!loaded.ok) throw new Error(loaded.reason);
  const plan = {
    module: 'factory/feeder.ts', call: 'runCycle', secrets: at.secrets, world: { env: at.env, loaded: loaded.value, remote: at.remote, skilledTree: at.options.skilledTree },
    // The job names the person's checkout, so the cycle gets that one too.
    input: { checkout: at.repo, githubApiBase: github.apiBase }, publish: { apiBase: github.apiBase },
  };
  return new Promise((settle, reject) => {
    const child = spawn(process.execPath, [DRIVER, JSON.stringify(plan)], { env: { PATH: process.env.PATH, HOME: at.env.HOME }, stdio: ['ignore', 'pipe', 'inherit'] });
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => { output += chunk.toString(); });
    child.on('error', reject);
    child.on('close', () => settle(output === '' ? null : JSON.parse(output)));
  });
}

describe('second repository', () => {
  it('takes a Python repository from setup to one pull request with the shipped recipes', async () => {
    const at = world({
      'pyproject.toml': '[project]\nname = "widgets"\nversion = "1.0.0"\n',
      'AGENTS.md': '# Rules\n',
      '.github/workflows/ci.yml': 'on: push\n',
      'widgets/app.py': 'APP = 1\n',
      'tests/test_app.py': 'import unittest\n',
    });
    linkCheckout(at);
    useStubs(at);
    at.env.TMPDIR = tempDir('factory-tmp-');
    at.replies = { ...at.replies, ...APPROVE };

    expect(await setup(at)).toMatchObject({ kind: 'waiting', step: 'merge' });
    expect(settingsOf(at)).toMatchObject({ commands: { test: 'python3 -m unittest' }, allowedPaths: ['tests/', 'widgets/'] });
    const head = merge(at);
    expect(await setup(at)).toEqual({ kind: 'done', exit: 0 });
    expect([...at.jobs.loaded]).toEqual([JOB_LABEL]);
    for (const bot of BOTS) {
      const body = (text: string): string => text.split('\n---\n').slice(1).join('\n---\n').trim();
      const recipe = readFileSync(join(RECIPES, bot, 'bot.txt'), 'utf8').replaceAll('{{job_file}}', at.paths.currentJob);
      expect(body(readFileSync(join(at.paths.clone, 'bots', bot, 'BOT.md'), 'utf8'))).toBe(body(recipe));
    }

    const github = await startFakeGithub({ appId: 4242, installationId: 77, publicKey: keys?.publicKey ?? '' });
    fakes.push(github);
    github.permissions.set('maintainer', 'write');
    github.checkRuns.push({ repository: IDENTITY, commit: head, name: 'ci', status: 'completed', conclusion: 'success' });
    const packet = `${TRACK}/001-github-12`;
    github.issues.push({ repository: IDENTITY, number: 12, title: 'Add a feature', author: 'maintainer', labels: ['factory'], body: [
      'STUB:write=widgets/new.py|ADDED = 1',
      `STUB:write=${packet}/spec.md|| **Status** | Complete |`,
      `STUB:write=${packet}/plan.md|Change one file.`,
      'STUB:decide=Plan 001 is ready. Do you approve it?',
      'STUB:option=approve',
      'STUB:option=reject',
      'STUB:last=FACTORY-RESULT: done: feature added',
    ].join('\n') });
    github.labelEvents.push({ repository: IDENTITY, issue: 12, event: 'labeled', label: 'factory', actor: 'maintainer', at: TIME });

    expect(await cycle(at, github)).toEqual({ ok: true, value: { word: 'question', detail: 'github-12' } });
    const answered = spawnSync(process.execPath, [PROGRAM, 'answer', 'github-12', 'approve', '--repo', at.repo], { env: at.env, encoding: 'utf8' });
    expect(answered).toMatchObject({ status: 0, stderr: '' });
    expect(await cycle(at, github)).toEqual({ ok: true, value: { word: 'published', detail: 'github-12' } });

    expect(github.pulls).toHaveLength(1);
    const branch = github.pulls[0]?.head ?? '';
    expect(worldGit(at, at.remote, 'show', `${branch}:widgets/new.py`)).toBe('ADDED = 1');
    expect(worldGit(at, at.remote, 'diff', '--name-only', 'main', branch).split('\n')).toEqual([`${packet}/plan.md`, `${packet}/spec.md`, 'widgets/new.py']);
    expect(stubRuns(at)).toHaveLength(2);
  }, TIMEOUT);
});

describe('check', () => {
  it('reports every step, asks nothing and writes nothing', async () => {
    const at = world();
    const rows = await checkSteps({ stateRoot: tempDir(), identity: IDENTITY, scope: FACTORY_SCOPE, steps: factorySetupSteps(at.options) });
    if (!rows.ok) throw new Error(rows.reason);
    expect(rows.value.map(({ id, state }) => `${id} ${state}`)).toEqual(
      ['profile', 'bots', 'secrets', 'merge', 'clone', 'old-profile', 'approve', 'job'].map((id) => `${id} missing`),
    );
    expect([at.questions, statusOf(at)]).toEqual([[], '']);
  });
});
