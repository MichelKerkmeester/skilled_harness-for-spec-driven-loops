// ───────────────────────────────────────────────────────────────────
// MODULE: Own Run Sandbox Tests
// ───────────────────────────────────────────────────────────────────
//
// One bot run inside a fresh sandbox on the local fake provider: the repo
// is cloned there, the executor commits there, the commit reaches the pull
// request step and the sandbox is destroyed on every path. Isolation is
// checked against the files and environment the sandbox held, and the
// bound is checked with a fake clock. Nothing here touches a real vendor,
// account, network service or keychain.

import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

import { parseExecutorConfig } from '../engine/executor-config.js';
import { dispatchHeadless, FINAL_ANSWER_FILE, runAnswerText } from '../lib/dispatch.js';
import { EGRESS_UNAVAILABLE } from '../lib/egress.js';
import { startGateway } from '../lib/gateway.js';
import { readRepoConfig } from '../lib/repo-config.js';
import { routeOutcome } from '../lib/request-drain.js';
import { runBot } from '../lib/runner.js';
import { readRunRecord } from '../lib/run-record.js';
import { createE2BProvider } from '../lib/sandbox-e2b.js';
import { createFakeSandboxProvider, SANDBOX_VIRTUAL_ROOT } from '../lib/sandbox-fake.js';
import { runSandboxedDispatch, SANDBOX_LEAKED, SANDBOX_UNAVAILABLE } from '../lib/sandbox.js';
import { setSecret } from '../lib/secrets.js';
import { stressIt } from './stress-support.js';
import { cleanupTemp, isolatedEnv, tempDir, writeConfig } from './support.js';
import { generateTestKeyPair, startFakeGithub } from './support/fake-github.js';
import { botWorld, commitAll, filesUnder, IDENTITY, STUB_DIR, writeBot } from './runner-support.js';

import type { SandboxConfig } from '../lib/repo-config.js';
import type { SandboxDispatchInput, SandboxExecOptions, SandboxProvider } from '../lib/sandbox.js';
import type { BotWorld } from './runner-support.js';
import type { FakeGithub } from './support/fake-github.js';

afterEach(() => {
  vi.useRealTimers();
  cleanupTemp();
});

const APP_ID = 4242;
const INSTALLATION_ID = 77;
const KEYS = generateTestKeyPair();
const ORIGIN = `https://github.com/${IDENTITY}.git`;
const FILE_VAULT = { platform: 'linux' as const };
const fakeApis: FakeGithub[] = [];

afterEach(async () => {
  for (const api of fakeApis.splice(0)) await api.close();
});

function git(cwd: string, args: string[]): string {
  return execFileSync('git', ['-C', cwd, '-c', 'user.email=bots-test@example.invalid', '-c', 'user.name=bots test', ...args], {
    env: isolatedEnv(),
    encoding: 'utf8',
  }).trim();
}

function bareRemote(): string {
  const remote = tempDir('sandbox-remote-');
  git(remote, ['init', '-q', '--bare']);
  return remote;
}

function remoteHeads(remote: string): Record<string, string> {
  const listed = git(remote, ['for-each-ref', '--format=%(refname:short) %(objectname)', 'refs/heads']);
  return Object.fromEntries(listed.split('\n').filter((line) => line !== '').map((line) => line.split(' ') as [string, string]));
}

function storeGithubKey(stateRoot: string): void {
  const value = Buffer.from(KEYS.privateKey).toString('base64');
  const stored = setSecret({ stateRoot, identity: IDENTITY, name: 'github-app-key', value, store: 'file', setBy: null, env: {}, ...FILE_VAULT });
  if (!stored.ok) throw new Error(`${stored.reason}: ${stored.detail ?? ''}`);
}

async function sandboxWorld(options: { config?: Record<string, unknown>; withGithub?: boolean; extraEnv?: NodeJS.ProcessEnv } = {}): Promise<{
  world: BotWorld;
  fakeRoot: string;
  api: FakeGithub | null;
}> {
  const fakeRoot = tempDir('sandbox-fake-root-');
  const world = botWorld({
    SPECKIT_WORKTREE_BASE: tempDir('sandbox-wt-base-'),
    SKILLED_BOTS_FAKE_SANDBOX_ROOT: fakeRoot,
    ...(options.extraEnv ?? {}),
  });
  let api: FakeGithub | null = null;
  const config: Record<string, unknown> = { identity: IDENTITY, ...(options.config ?? {}) };
  if (options.withGithub !== false) {
    api = await startFakeGithub({ appId: APP_ID, installationId: INSTALLATION_ID, publicKey: KEYS.publicKey, account: 'acme' });
    fakeApis.push(api);
    config.github = { appId: APP_ID, installationId: INSTALLATION_ID, keySecret: 'github-app-key', apiBase: api.apiBase };
    storeGithubKey(world.stateRoot);
  }
  writeConfig(world.checkoutRoot, config);
  git(world.checkoutRoot, ['remote', 'add', 'origin', ORIGIN]);
  commitAll(world.checkoutRoot);
  return { world, fakeRoot, api };
}

function sandboxBot(id: string, body: string): string {
  return [
    '---',
    `id: ${id}`,
    'trigger: {kind: manual}',
    'runtime: {kind: cli-codex}',
    'isolation: worktree',
    'deliver: pull-request',
    'base: main',
    'budget: {maxDurationMinutes: 1, timeoutSeconds: 60}',
    '---',
    'Fix the notes.',
    body,
  ].join('\n');
}

function recordOf(world: BotWorld, runId: string) {
  const read = readRunRecord(world.stateRoot, IDENTITY, runId);
  if (!read.ok) throw new Error(read.reason);
  return read.value.record;
}

const EXECUTOR = parseExecutorConfig({ kind: 'cli-codex', sandboxMode: 'read-only', timeoutSeconds: 60 });

interface ProviderHooks {
  createError?: boolean;
  uploadError?: boolean;
  execError?: boolean;
  hungCodex?: boolean;
  destroyFailures?: number;
  onCodexExec?: (options: SandboxExecOptions | undefined) => void;
}

function recordingProvider(
  root: string,
  hooks: ProviderHooks = {},
): {
  provider: SandboxProvider;
  calls: { create: number; upload: number; exec: string[]; download: number; destroy: string[] };
  inner: ReturnType<typeof createFakeSandboxProvider>;
} {
  const inner = createFakeSandboxProvider({ root });
  const calls = { create: 0, upload: 0, exec: [] as string[], download: 0, destroy: [] as string[] };
  const provider: SandboxProvider = {
    name: 'fake',
    create: async (request) => {
      calls.create += 1;
      if (hooks.createError === true) throw new Error('provider unreachable');
      return inner.create(request);
    },
    upload: async (id, path, data) => {
      calls.upload += 1;
      if (hooks.uploadError === true) throw new Error('upload failed');
      return inner.upload(id, path, data);
    },
    exec: async (id, command, args, options) => {
      calls.exec.push(command);
      if (command === 'codex') {
        hooks.onCodexExec?.(options);
        if (hooks.execError === true) throw new Error('exec failed');
        if (hooks.hungCodex === true) {
          return await new Promise((resolve) => {
            const finish = (): void => {
              resolve({ exitCode: null, stdout: '', stderr: '', aborted: true });
            };
            if (options?.signal?.aborted === true) {
              finish();
              return;
            }
            options?.signal?.addEventListener('abort', finish, { once: true });
          });
        }
      }
      return inner.exec(id, command, args, options);
    },
    download: async (id, path) => {
      calls.download += 1;
      return inner.download(id, path);
    },
    destroy: async (id) => {
      calls.destroy.push(id);
      if (hooks.destroyFailures !== undefined && calls.destroy.length <= hooks.destroyFailures) {
        throw new Error('destroy refused');
      }
      return inner.destroy(id);
    },
  };
  return { provider, calls, inner };
}

async function directDispatch(
  world: BotWorld,
  options: {
    provider?: SandboxProvider;
    prompt?: string;
    runId?: string;
    boundSeconds?: number;
    boundIsBudget?: boolean;
    executor?: ReturnType<typeof parseExecutorConfig>;
    abortSignal?: AbortSignal;
    receiptDir?: string;
    stateLogPath?: string;
    parentEnv?: NodeJS.ProcessEnv;
    config?: SandboxConfig;
    gateway?: import('../lib/gateway.js').GatewayRoute;
    lockedStart?: boolean;
    liveSteps?: SandboxDispatchInput['liveSteps'];
  } = {},
) {
  const read = readRepoConfig(world.checkoutRoot);
  if (!read.ok) throw new Error(read.reason);
  const sandbox = options.config ?? read.value.sandbox;
  if (sandbox === undefined) throw new Error('no sandbox config');
  return runSandboxedDispatch({
    config: sandbox,
    repoConfig: read.value,
    stateRoot: world.stateRoot,
    identity: IDENTITY,
    executor: options.executor ?? EXECUTOR,
    prompt: options.prompt ?? 'Write down the note.\n',
    runId: options.runId ?? 'run-sandbox-direct',
    cwd: world.checkoutRoot,
    parentEnv: options.parentEnv ?? world.env,
    boundSeconds: options.boundSeconds ?? 30,
    ...(options.boundIsBudget !== undefined ? { boundIsBudget: options.boundIsBudget } : {}),
    ...(options.provider !== undefined ? { provider: options.provider } : {}),
    ...(options.abortSignal !== undefined ? { abortSignal: options.abortSignal } : {}),
    ...(options.receiptDir !== undefined ? { receiptDir: options.receiptDir } : {}),
    ...(options.stateLogPath !== undefined ? { stateLogPath: options.stateLogPath } : {}),
    ...(options.gateway !== undefined ? { gateway: options.gateway } : {}),
    ...(options.lockedStart !== undefined ? { lockedStart: options.lockedStart } : {}),
    ...(options.liveSteps !== undefined ? { liveSteps: options.liveSteps } : {}),
  });
}

describe('the fake sandbox provider', () => {
  it('creates a fresh directory, uploads, runs, downloads and destroys it', async () => {
    const root = tempDir('sandbox-fake-unit-');
    const provider = createFakeSandboxProvider({ root });
    const created = await provider.create({ runId: 'run-fake-1', timeoutMs: 10_000 });
    expect(created.id).toMatch(/^fake-/);
    const dir = provider.dirOf(created.id);
    expect(dir).not.toBeNull();
    expect(existsSync(dir as string)).toBe(true);

    await provider.upload(created.id, '/tmp/skilled-bot/work/hello.txt', 'hello sandbox');
    expect(Buffer.from(await provider.download(created.id, '/tmp/skilled-bot/work/hello.txt')).toString('utf8')).toBe('hello sandbox');

    const ran = await provider.exec(created.id, process.execPath, ['-e', 'process.stdout.write(process.cwd())'], {
      cwd: '/tmp/skilled-bot/work',
      env: { PATH: dirname(process.execPath) },
    });
    expect(ran.exitCode).toBe(0);
    expect(ran.stdout.endsWith('/work')).toBe(true);

    await provider.destroy(created.id);
    expect(existsSync(dir as string)).toBe(false);
    expect(provider.dirOf(created.id)).toBeNull();
    expect(readdirSync(root)).toEqual([]);
  });

  it('refuses a path that escapes the sandbox root', async () => {
    const root = tempDir('sandbox-fake-escape-');
    const provider = createFakeSandboxProvider({ root });
    const created = await provider.create({ runId: 'run-fake-2', timeoutMs: 10_000 });
    await expect(provider.upload(created.id, '/tmp/skilled-bot/../outside.txt', 'no')).rejects.toThrow(/outside/);
    await provider.destroy(created.id);
  });
});

describe('the sandboxed dispatch path through the runner', () => {
  it('clones, commits in the sandbox, pushes the commit through the pull request step and destroys the sandbox', async () => {
    const remote = bareRemote();
    const { world, fakeRoot, api } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } } });
    writeBot(world, 'fixer', sandboxBot('fixer', 'STUB:commit=fix.txt\n'));
    const outcome = await runBot(world.input('fixer', { senders: {}, pushUrl: remote }));
    expect(outcome.kind).toBe('completed');
    const runId = outcome.runId as string;
    const rec = recordOf(world, runId);
    expect(rec.evidence.pullRequest).toMatchObject({ state: 'opened', reason: null, base: 'main', pushed: true, number: 1 });
    const branch = rec.evidence.branch as string;
    expect(remoteHeads(remote)[branch]).toBe(git(world.checkoutRoot, ['rev-parse', `refs/heads/${branch}`]));
    expect(git(remote, ['show', `${branch}:fix.txt`])).toBe(`work of ${runId}`);
    expect(api?.pulls).toHaveLength(1);
    expect(api?.pulls[0]).toMatchObject({ head: branch, base: 'main' });
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('leaves nothing behind when the executor makes no commits', async () => {
    const remote = bareRemote();
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } } });
    writeBot(world, 'idle', sandboxBot('idle', ''));
    const outcome = await runBot(world.input('idle', { senders: {}, pushUrl: remote }));
    expect(outcome.kind).toBe('completed');
    const rec = recordOf(world, outcome.runId as string);
    expect(rec.evidence.pullRequest).toMatchObject({ state: 'none', reason: 'no-commits', pushed: false });
    expect(remoteHeads(remote)).toEqual({});
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('runs an ordinary bot locally with no sandbox created when sandbox.provider is absent', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: {}, withGithub: false });
    // Point the fake provider root beneath a regular file: any sandbox create attempt fails there.
    const blocker = join(fakeRoot, 'not-a-directory');
    writeFileSync(blocker, 'local\n');
    world.env.SKILLED_BOTS_FAKE_SANDBOX_ROOT = join(blocker, 'sandbox-root');
    const outcome = await runBot(world.input('manual-ok'));
    expect(outcome.kind).toBe('completed');
    expect(readFileSync(blocker, 'utf8')).toBe('local\n');
    expect(existsSync(join(blocker, 'sandbox-root'))).toBe(false);
  });

  it('dispatches every supported executor kind inside the sandbox', async () => {
    const piDir = tempDir('sandbox-pi-stub-');
    const piPath = join(piDir, 'pi');
    writeFileSync(piPath, '#!/bin/sh\nif [ "$1" = "--version" ]; then printf "pi 0.0.0\\n"; exit 0; fi\nexit 0\n');
    chmodSync(piPath, 0o755);
    const cases: Array<{ name: string; config: Parameters<typeof parseExecutorConfig>[0]; extraEnv?: NodeJS.ProcessEnv }> = [
      { name: 'codex', config: { kind: 'cli-codex', sandboxMode: 'read-only', timeoutSeconds: 60 } },
      { name: 'claude', config: { kind: 'cli-claude-code', sandboxMode: 'workspace-write', timeoutSeconds: 60 } },
      { name: 'opencode', config: { kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', sandboxMode: 'read-only', timeoutSeconds: 60 } },
      {
        name: 'pi',
        config: { kind: 'cli-pi', model: 'opencode-go/deepseek-v4.1-flash', sandboxMode: 'read-only', timeoutSeconds: 60 },
        extraEnv: { PATH: [piDir, STUB_DIR, dirname(process.execPath), '/usr/bin', '/bin'].join(':') },
      },
      { name: 'vibe', config: { kind: 'cli-mistral-vibe', model: 'deepseek-flash', sandboxMode: 'read-only', timeoutSeconds: 60 } },
    ];
    for (const entry of cases) {
      const { world, fakeRoot } = await sandboxWorld({
        config: { sandbox: { provider: 'fake' } },
        withGithub: false,
        ...(entry.extraEnv !== undefined ? { extraEnv: entry.extraEnv } : {}),
      });
      const { provider, calls } = recordingProvider(fakeRoot);
      const outcome = await directDispatch(world, {
        provider,
        executor: parseExecutorConfig(entry.config),
        runId: `run-kind-${entry.name}`,
      });
      expect(outcome.clean, `${entry.name}: ${JSON.stringify(outcome)}`).toBe(true);
      expect(calls.create, entry.name).toBe(1);
      expect(calls.destroy, entry.name).toHaveLength(1);
      expect(readdirSync(fakeRoot), entry.name).toEqual([]);
    }
  });

  it('points the hooks of a Vibe run at the clone inside the sandbox', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const { provider } = recordingProvider(fakeRoot);
    const uploads = new Map<string, string>();
    const outcome = await directDispatch(world, {
      provider: {
        ...provider,
        upload: async (id, path, data) => {
          uploads.set(path, Buffer.from(data).toString('utf8'));
          await provider.upload(id, path, data);
        },
      },
      executor: parseExecutorConfig({ kind: 'cli-mistral-vibe', model: 'deepseek-flash', sandboxMode: 'read-only', timeoutSeconds: 60 }),
      runId: 'run-vibe-hooks',
    });
    expect(outcome.clean, JSON.stringify(outcome)).toBe(true);
    const hooks = [...uploads].find(([path]) => path.endsWith('/lineage/vibe-home/hooks.toml'))?.[1] ?? '';
    const scripts = [...hooks.matchAll(/^command = "node \\"([^"\\]+)\\"/gm)].map((found) => found[1] as string);
    expect(scripts.length).toBeGreaterThan(0);
    expect(scripts.filter((path) => !path.startsWith(`${SANDBOX_VIRTUAL_ROOT}/work/repo/`))).toEqual([]);
  });

  it('refuses a Vibe run that only has a sign-in of this host, because the file never leaves it', async () => {
    const bin = tempDir('sandbox-vibe-bin-');
    writeFileSync(join(bin, 'security'), '#!/bin/sh\nexit 44\n', { mode: 0o755 });
    const { world, fakeRoot } = await sandboxWorld({
      config: { sandbox: { provider: 'fake' } },
      withGithub: false,
      extraEnv: { PATH: [bin, STUB_DIR, dirname(process.execPath), '/usr/bin', '/bin'].join(':') },
    });
    const home = join(world.env.HOME as string, '.vibe');
    mkdirSync(home, { recursive: true });
    writeFileSync(join(home, 'oidc_tokens.json'), 'stand-in-token');
    writeFileSync(join(home, 'auth_mechanism.json'), '{"mechanism":"oidc"}');
    // The sandbox gets a home path of its own, so the refusal alone would not show that the
    // builder was told to leave the sign-in of this host out.
    const build = vi.spyOn(createRequire(import.meta.url)('../engine/fanout-run.cjs') as { buildLineageCommand: (...args: unknown[]) => unknown }, 'buildLineageCommand');
    const outcome = await directDispatch(world, {
      executor: parseExecutorConfig({ kind: 'cli-mistral-vibe', model: 'deepseek-flash', sandboxMode: 'read-only', timeoutSeconds: 60 }),
      runId: 'run-kind-vibe-file',
    });
    const options = build.mock.calls.map((call) => call[4]);
    build.mockRestore();
    expect(options).toEqual([expect.objectContaining({ hostSignIn: false })]);
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: false, reason: 'executor-unavailable' });
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('writes the executor stdout log, calls onSpawn and onActivity, and reports the start once before any activity for a sandboxed run', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const outDir = tempDir('sandbox-stdout-log-');
    const stdoutLogPath = join(outDir, 'nested', 'stdout.log');
    let spawns = 0;
    let pid = 0;
    let activities = 0;
    let committed = 0;
    let activityAtCommit: boolean | null = null;
    const outcome = await dispatchHeadless({
      executor: EXECUTOR,
      prompt: 'Work.\nSTUB:say=sandbox-hello\nSTUB:stderr=sandbox-note\n',
      cwd: world.checkoutRoot,
      runId: 'run-sandbox-stdout',
      parentEnv: world.env,
      boundSeconds: 10,
      boundIsBudget: false,
      stateLogPath: join(outDir, 'state.jsonl'),
      receiptDir: join(outDir, 'receipts'),
      stdoutLogPath,
      onSpawn: (spawnedPid) => {
        spawns += 1;
        pid = spawnedPid;
      },
      onActivity: () => {
        activities += 1;
      },
      // The start report spends a one-shot approval, so it fires once and before the command does anything.
      onCommitted: () => {
        committed += 1;
        activityAtCommit = activities > 0;
      },
    });
    expect(outcome.clean).toBe(true);
    expect(spawns).toBe(1);
    expect(pid).toBeGreaterThan(0);
    expect(activities).toBeGreaterThan(0);
    expect(committed).toBe(1);
    expect(activityAtCommit).toBe(false);
    const log = readFileSync(stdoutLogPath, 'utf8');
    expect(log).toContain('sandbox-hello');
    expect(log).toContain('stub done');
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('refuses a sandboxed run when egress enforcement is on, before the start report', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const scratch = tempDir('sandbox-egress-');
    // A run refused before any sandbox command is sent never reaches the start report, so it does not spend its start.
    let committed = 0;
    const base = {
      executor: EXECUTOR,
      prompt: 'Work.\n',
      cwd: world.checkoutRoot,
      parentEnv: world.env,
      boundSeconds: 10,
      boundIsBudget: false,
      stateLogPath: join(scratch, 'state.jsonl'),
      receiptDir: join(scratch, 'receipts'),
      stdoutLogPath: join(scratch, 'stdout.log'),
      onCommitted: () => {
        committed += 1;
      },
    };
    const noProxy = await dispatchHeadless({ ...base, runId: 'run-egress', egress: { enforce: true } });
    expect(noProxy).toMatchObject({ clean: false, reason: EGRESS_UNAVAILABLE, dispatched: false });
    const withProxy = await dispatchHeadless({
      ...base,
      runId: 'run-egress-proxy',
      egress: { enforce: true, proxyUrl: 'http://127.0.0.1:47811' },
    });
    expect(withProxy).toMatchObject({ clean: false, reason: EGRESS_UNAVAILABLE, dispatched: false });
    expect(committed).toBe(0);
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  stressIt('finishes a whole sandboxed dispatch on the fake provider in under 3 s', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const started = Date.now();
    const outcome = await directDispatch(world);
    expect(outcome.clean).toBe(true);
    expect(Date.now() - started).toBeLessThan(3000);
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('brings sandbox commits back only as a fast-forward and leaves a host that moved untouched', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const outDir = tempDir('sandbox-fast-forward-');
    let hostMovedHead: string | null = null;
    const outcome = await dispatchHeadless({
      executor: EXECUTOR,
      prompt: 'Work.\nSTUB:commit=fix.txt\n',
      cwd: world.checkoutRoot,
      runId: 'run-sandbox-fast-forward',
      parentEnv: world.env,
      boundSeconds: 10,
      boundIsBudget: false,
      stateLogPath: join(outDir, 'state.jsonl'),
      receiptDir: join(outDir, 'receipts'),
      stdoutLogPath: join(outDir, 'stdout.log'),
      // The host commit lands after the run captured its starting commit and before the sandbox command runs, so the sandbox history can no longer fast-forward the host.
      onCommitted: () => {
        execFileSync('git', ['-C', world.checkoutRoot, 'commit', '--allow-empty', '-q', '-m', 'host moved'], {
          env: {
            ...isolatedEnv(),
            GIT_AUTHOR_NAME: 'bots test',
            GIT_AUTHOR_EMAIL: 'bots-test@example.invalid',
            GIT_COMMITTER_NAME: 'bots test',
            GIT_COMMITTER_EMAIL: 'bots-test@example.invalid',
          },
        });
        hostMovedHead = git(world.checkoutRoot, ['rev-parse', 'HEAD']);
      },
    });
    expect(outcome.clean).toBe(false);
    expect(outcome.detail).toContain('sandbox commit apply refused');
    expect(hostMovedHead).not.toBeNull();
    expect(git(world.checkoutRoot, ['rev-parse', 'HEAD'])).toBe(hostMovedHead);
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('refuses to apply when the host switched to another branch at the same commit while the sandbox ran', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const outDir = tempDir('sandbox-branch-switch-');
    const startHead = git(world.checkoutRoot, ['rev-parse', 'HEAD']);
    const startBranch = git(world.checkoutRoot, ['rev-parse', '--abbrev-ref', 'HEAD']);
    const switchedBranch = 'other-branch';
    let switched = false;
    const outcome = await dispatchHeadless({
      executor: EXECUTOR,
      prompt: 'Work.\nSTUB:commit=fix.txt\n',
      cwd: world.checkoutRoot,
      runId: 'run-sandbox-branch-switch',
      parentEnv: world.env,
      boundSeconds: 10,
      boundIsBudget: false,
      stateLogPath: join(outDir, 'state.jsonl'),
      receiptDir: join(outDir, 'receipts'),
      stdoutLogPath: join(outDir, 'stdout.log'),
      // The host switches to a new branch at the same starting commit after the run captured its branch and before the sandbox command runs.
      onCommitted: () => {
        git(world.checkoutRoot, ['switch', '-q', '-c', switchedBranch]);
        switched = true;
      },
    });
    expect(switched).toBe(true);
    expect(outcome.clean).toBe(false);
    expect(outcome.detail).toContain('sandbox commit apply refused');
    expect(outcome.detail).toContain(switchedBranch);
    expect(git(world.checkoutRoot, ['rev-parse', `refs/heads/${startBranch}`])).toBe(startHead);
    expect(git(world.checkoutRoot, ['rev-parse', `refs/heads/${switchedBranch}`])).toBe(startHead);
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('fast-forwards the host branch when the sandbox commits on the branch the run started from', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const outDir = tempDir('sandbox-fast-forward-ok-');
    const startHead = git(world.checkoutRoot, ['rev-parse', 'HEAD']);
    const startBranch = git(world.checkoutRoot, ['rev-parse', '--abbrev-ref', 'HEAD']);
    const outcome = await dispatchHeadless({
      executor: EXECUTOR,
      prompt: 'Work.\nSTUB:commit=fix.txt\n',
      cwd: world.checkoutRoot,
      runId: 'run-sandbox-fast-forward-ok',
      parentEnv: world.env,
      boundSeconds: 10,
      boundIsBudget: false,
      stateLogPath: join(outDir, 'state.jsonl'),
      receiptDir: join(outDir, 'receipts'),
      stdoutLogPath: join(outDir, 'stdout.log'),
    });
    expect(outcome.clean).toBe(true);
    const appliedHead = git(world.checkoutRoot, ['rev-parse', 'HEAD']);
    expect(appliedHead).not.toBe(startHead);
    expect(git(world.checkoutRoot, ['rev-parse', '--abbrev-ref', 'HEAD'])).toBe(startBranch);
    expect(git(world.checkoutRoot, ['merge-base', '--is-ancestor', startHead, appliedHead])).toBe('');
    expect(git(world.checkoutRoot, ['show', 'HEAD:fix.txt'])).toBe('work of run-sandbox-fast-forward-ok');
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('takes the sandbox choice from the approved config and refuses an unreadable one in the run tree', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: {}, withGithub: false });
    const outDir = tempDir('sandbox-approved-config-');
    const read = readRepoConfig(world.checkoutRoot);
    if (!read.ok) throw new Error(read.reason);
    let committed = 0;
    let liveSandboxes = -1;
    const outcome = await dispatchHeadless({
      executor: EXECUTOR,
      prompt: 'Work.\nSTUB:say=sandbox-hello\n',
      cwd: world.checkoutRoot,
      runId: 'run-sandbox-approved-config',
      parentEnv: world.env,
      boundSeconds: 10,
      boundIsBudget: false,
      stateLogPath: join(outDir, 'state.jsonl'),
      receiptDir: join(outDir, 'receipts'),
      stdoutLogPath: join(outDir, 'stdout.log'),
      repoConfig: { ...read.value, sandbox: { provider: 'fake' as const } },
      onCommitted: () => {
        committed += 1;
        liveSandboxes = readdirSync(fakeRoot).length;
      },
    });
    // The fake provider held exactly one live sandbox when the executor started, and none after, so the approved config sent this run into a sandbox rather than to the host.
    expect(outcome.clean).toBe(true);
    expect(committed).toBe(1);
    expect(liveSandboxes).toBe(1);
    expect(readdirSync(fakeRoot)).toEqual([]);

    writeFileSync(join(world.checkoutRoot, 'bots', 'config.json'), '{ invalid json\n');
    let spawns = 0;
    const refused = await dispatchHeadless({
      executor: EXECUTOR,
      prompt: 'Work.\n',
      cwd: world.checkoutRoot,
      runId: 'run-sandbox-unreadable-config',
      parentEnv: world.env,
      boundSeconds: 10,
      boundIsBudget: false,
      stateLogPath: join(outDir, 'state.jsonl'),
      receiptDir: join(outDir, 'receipts'),
      stdoutLogPath: join(outDir, 'stdout.log'),
      onSpawn: () => {
        spawns += 1;
      },
    });
    expect(refused.dispatched).toBe(false);
    expect(refused.clean).toBe(false);
    expect(spawns).toBe(0);
    expect(refused.reason).toBe('config-invalid');
  });
});

describe('the start a sandboxed bot gets', () => {
  /** A PATH whose stand-in CLI writes the arguments it got to a file, once per real start, and answers as events when it is asked for them. */
  function argvStub(cli: 'codex' | 'claude'): { path: string; args: () => string[] } {
    const dir = tempDir('sandbox-argv-stub-');
    const file = join(dir, 'argv.txt');
    writeFileSync(join(dir, cli), `#!/bin/sh\nif [ "$1" = "--version" ]; then echo 0.0.0; exit 0; fi\nprintf '%s\\n' "$@" > '${file}'\ncase " $* " in\n  *' --json '*) echo '{"type":"item.completed","item":{"id":"item_0","type":"agent_message","text":"done"}}'; echo '{"type":"turn.completed","usage":{"input_tokens":1,"output_tokens":1}}' ;;\n  *) echo done ;;\nesac\n`);
    chmodSync(join(dir, cli), 0o755);
    return {
      path: [dir, STUB_DIR, dirname(process.execPath), '/usr/bin', '/bin'].join(':'),
      args: () => readFileSync(file, 'utf8').split('\n').slice(0, -1),
    };
  }

  const LOCKED_CODEX = [
    '-c', 'web_search="disabled"',
    '--ignore-rules', '--ignore-user-config',
    '-c', 'features.apps=false', '-c', 'features.plugins=false', '-c', 'features.memories=false',
  ];
  const codex = (added: string[], sandbox: string) => ['-c', 'approval_policy=never', ...added, '--sandbox', sandbox, '-'];
  const LOCKED_CLAUDE = ['--strict-mcp-config', '--restricted', '--tools', 'Read,Grep,Glob'];

  /** The arguments one direct sandboxed dispatch gave its CLI. */
  async function sandboxedArgs(cli: 'codex' | 'claude', extra: { env?: NodeJS.ProcessEnv; lockedStart?: boolean } = {}): Promise<string[]> {
    const stub = argvStub(cli);
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false, extraEnv: { PATH: stub.path, ...extra.env } });
    const { provider } = recordingProvider(fakeRoot);
    const outcome = await directDispatch(world, {
      provider,
      executor: parseExecutorConfig({ kind: cli === 'codex' ? 'cli-codex' : 'cli-claude-code', sandboxMode: 'read-only', timeoutSeconds: 60 }),
      ...(extra.lockedStart !== undefined ? { lockedStart: extra.lockedStart } : {}),
    });
    expect(outcome.dispatched, JSON.stringify(outcome)).toBe(true);
    return stub.args();
  }

  it('starts codex locked inside the sandbox', async () => {
    const args = await sandboxedArgs('codex');
    expect(args.slice(args.indexOf('approval_policy=never') - 1)).toEqual(codex(LOCKED_CODEX, 'read-only'));
  });

  it('starts read-only claude locked inside the sandbox, with no read folder, because the host folder is not there', async () => {
    const args = await sandboxedArgs('claude', { env: { SKILLED_BOTS_READ_DIR: tempDir('sandbox-job-') } });
    expect(args.slice(args.indexOf('AskUserQuestion') + 1)).toEqual(LOCKED_CLAUDE);
  });

  it('gives an opted-out bot its old start inside the sandbox, except that codex still ignores the operator rules', async () => {
    const codexArgs = await sandboxedArgs('codex', { lockedStart: false });
    expect(codexArgs.slice(codexArgs.indexOf('approval_policy=never') - 1)).toEqual(codex(['--ignore-rules'], 'read-only'));
    const claudeArgs = await sandboxedArgs('claude', { lockedStart: false });
    expect(claudeArgs.slice(claudeArgs.indexOf('AskUserQuestion') + 1)).toEqual([]);
  });

  it('carries the opt-out of a bot through the runner into the sandbox, beside the flags that record its steps', async () => {
    const stub = argvStub('codex');
    const { world } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false, extraEnv: { PATH: stub.path } });
    writeBot(world, 'open-start', '---\nid: open-start\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\nlocked_start: false\n---\nAnswer.\n');
    commitAll(world.checkoutRoot);
    const outcome = await runBot(world.input('open-start'));
    expect(outcome.kind, JSON.stringify(outcome)).toBe('completed');
    const args = stub.args();
    const start = codex(['--ignore-rules'], 'workspace-write').slice(0, -1);
    const steps = ['--json', '-o', expect.stringMatching(/\/final-answer\.txt$/), '-c', 'model_reasoning_summary=auto'];
    expect(args.slice(args.indexOf('approval_policy=never') - 1)).toEqual([...start, ...steps, '-']);
  }, 120_000);
});

describe('the sandbox isolation boundary', () => {
  it('lists no state root path, vault file or real key in the sandbox files or environment', async () => {
    const { world, fakeRoot, api } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } } });
    const sentinelText = 'vault sentinel marker 9f3a';
    const stored = setSecret({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      name: 'sandbox-sentinel',
      value: sentinelText,
      store: 'file',
      setBy: null,
      env: {},
      ...FILE_VAULT,
    });
    expect(stored.ok).toBe(true);

    const inner = createFakeSandboxProvider({ root: fakeRoot });
    let execEnv: Record<string, string> = {};
    let filesAtDestroy: string[] = [];
    let contentsAtDestroy = '';
    const provider: SandboxProvider = {
      name: 'fake',
      create: (request) => inner.create(request),
      upload: (id, path, data) => inner.upload(id, path, data),
      exec: async (id, command, args, options) => {
        if (command === 'codex') execEnv = { ...(options?.env ?? {}) };
        return inner.exec(id, command, args, options);
      },
      download: (id, path) => inner.download(id, path),
      destroy: async (id) => {
        const dir = inner.dirOf(id);
        if (dir !== null) {
          filesAtDestroy = filesUnder(dir);
          contentsAtDestroy = filesAtDestroy
            .map((file) => {
              try {
                return readFileSync(file, 'utf8');
              } catch {
                return '';
              }
            })
            .join('\n');
        }
        return inner.destroy(id);
      },
    };
    const hostMarkers: Record<string, string> = {
      OPENAI_API_KEY: 'host openai key marker 71c4',
      ANTHROPIC_API_KEY: 'host anthropic key marker 6d2a',
      CLAUDE_CODE_OAUTH_TOKEN: 'host claude login marker 93f1',
      APP_PRIVATE_KEY: 'host app private key marker 2b8e',
      SKILLED_BOT_SECRET_DEMO: 'host vault secret marker 5a0c',
    };
    const parentEnv: NodeJS.ProcessEnv = {
      ...world.env,
      ...hostMarkers,
      HOME: world.home,
      XDG_STATE_HOME: world.stateHome,
    };
    const outcome = await directDispatch(world, {
      provider,
      prompt: 'Write down the note.\nSTUB:commit=probe.txt\n',
      runId: 'run-isolation',
      parentEnv,
    });
    expect(outcome.clean).toBe(true);

    expect(execEnv.SKILLED_BOT_GIT_TOKEN).toBe(api?.tokens[0]?.token);
    expect(execEnv.HOME).not.toBe(world.home);
    expect(JSON.stringify(execEnv)).not.toContain(world.stateRoot);
    expect(JSON.stringify(execEnv)).not.toContain(sentinelText);
    for (const [key, value] of Object.entries(hostMarkers)) {
      expect(execEnv[key], key).toBeUndefined();
      expect(JSON.stringify(execEnv), key).not.toContain(value);
      expect(contentsAtDestroy, key).not.toContain(value);
    }
    expect(contentsAtDestroy).not.toContain(world.stateRoot);
    expect(contentsAtDestroy).not.toContain(sentinelText);
    expect(contentsAtDestroy).not.toContain(KEYS.privateKey.split('\n')[1] as string);
    expect(filesAtDestroy.some((file) => file.includes('git-credential-skilled-bot'))).toBe(true);
    expect(filesAtDestroy.every((file) => !file.startsWith(world.stateRoot))).toBe(true);
    expect(filesAtDestroy.every((file) => !file.includes(`${join('secrets', 'index.json')}`))).toBe(true);
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('injects only the gateway run token as the model credential', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const gateway = await startGateway({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      keys: { openai: 'gateway upstream key marker 3e7c' },
      port: 0,
    });
    if (!gateway.ok) throw new Error(gateway.reason);
    try {
      let execEnv: Record<string, string> = {};
      const { provider } = recordingProvider(fakeRoot, {
        onCodexExec: (options) => {
          execEnv = { ...(options?.env ?? {}) };
        },
      });
      const hostMark = 'host openai marker ignored 7f1a';
      const outcome = await directDispatch(world, {
        provider,
        runId: 'run-gateway',
        gateway: {
          stateRoot: world.stateRoot,
          identity: IDENTITY,
          requestId: null,
          resumedRunId: null,
          maxCostUsd: null,
          model: 'gpt-6-luna',
        },
        parentEnv: { ...world.env, OPENAI_API_KEY: hostMark },
      });
      expect(outcome.clean).toBe(true);
      expect(execEnv.OPENAI_BASE_URL).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/r\/run-gateway\/openai\/v1$/);
      expect(execEnv.OPENAI_API_KEY).toBeTruthy();
      expect(execEnv.OPENAI_API_KEY).not.toBe(hostMark);
      expect(execEnv.ANTHROPIC_API_KEY).toBeUndefined();
      expect(readdirSync(fakeRoot)).toEqual([]);
    } finally {
      await gateway.value.close();
    }
  });
});

describe('destroying the sandbox on every path', () => {
  it('refuses with sandbox-unavailable and starts nothing when the provider API is down', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const { provider, calls } = recordingProvider(fakeRoot, { createError: true });
    const outcome = await directDispatch(world, { provider });
    expect(outcome).toMatchObject({ clean: false, reason: SANDBOX_UNAVAILABLE, dispatched: false });
    expect(calls.create).toBe(1);
    expect(calls.destroy).toEqual([]);
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('reports executor-unavailable or executor-command-invalid before creating a sandbox', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const { provider, calls } = recordingProvider(fakeRoot);
    const missing = await directDispatch(world, {
      provider,
      parentEnv: { ...world.env, PATH: ['/usr/bin', '/bin'].join(':') },
    });
    expect(missing).toMatchObject({ clean: false, reason: 'executor-unavailable', dispatched: false });
    expect(calls.create).toBe(0);

    const read = readRepoConfig(world.checkoutRoot);
    if (!read.ok) throw new Error(read.reason);
    const invalid = await runSandboxedDispatch({
      config: { provider: 'fake' },
      repoConfig: read.value,
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      provider,
      executor: { ...EXECUTOR, kind: 'native' },
      prompt: 'Work.\n',
      runId: 'run-native',
      cwd: world.checkoutRoot,
      parentEnv: world.env,
      boundSeconds: 30,
    });
    expect(invalid).toMatchObject({ clean: false, reason: 'executor-command-invalid', dispatched: false });
    expect(calls.create).toBe(0);
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('refuses the run with the provider error when create fails at the disk limit', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const { provider, calls } = recordingProvider(fakeRoot);
    provider.create = async () => {
      throw new Error('no space left on device');
    };
    const outcome = await directDispatch(world, { provider });
    expect(outcome).toMatchObject({
      clean: false,
      reason: SANDBOX_UNAVAILABLE,
      dispatched: false,
      detail: expect.stringContaining('no space left on device'),
    });
    expect(calls.destroy).toEqual([]);
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('destroys the sandbox when the executor exits non-zero', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const { provider, calls } = recordingProvider(fakeRoot);
    const outcome = await directDispatch(world, { provider, prompt: 'Work.\nSTUB:exit=7\n' });
    expect(outcome).toMatchObject({ clean: false, reason: 'crash' });
    expect(calls.destroy).toHaveLength(1);
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('destroys the sandbox when the provider throws during upload or exec', async () => {
    for (const hook of [{ uploadError: true }, { execError: true }] as ProviderHooks[]) {
      const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
      const { provider, calls } = recordingProvider(fakeRoot, hook);
      const outcome = await directDispatch(world, { provider });
      expect(outcome.clean).toBe(false);
      expect(outcome.reason).toBe('error');
      expect(calls.destroy).toHaveLength(1);
      expect(readdirSync(fakeRoot)).toEqual([]);
    }
  });

  it('destroys the sandbox when the run is stopped through its abort signal', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const controller = new AbortController();
    const { provider, calls } = recordingProvider(fakeRoot, {
      hungCodex: true,
      onCodexExec: () => controller.abort(),
    });
    const outcome = await directDispatch(world, { provider, abortSignal: controller.signal });
    expect(outcome).toMatchObject({ clean: false, reason: 'stopped-by-operator' });
    expect(calls.destroy).toHaveLength(1);
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('destroys the sandbox at the bound and ends timeout on a fake clock', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const { provider, calls } = recordingProvider(fakeRoot, { hungCodex: true });
    vi.useFakeTimers();
    const pending = directDispatch(world, { provider, boundSeconds: 2 });
    await vi.advanceTimersByTimeAsync(2_000);
    const outcome = await pending;
    expect(outcome).toMatchObject({ clean: false, reason: 'timeout' });
    expect(calls.destroy).toHaveLength(1);
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('retries destroy and keeps the run clean when a later try succeeds', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const { provider, calls } = recordingProvider(fakeRoot, { destroyFailures: 2 });
    const outcome = await directDispatch(world, { provider });
    expect(outcome.clean).toBe(true);
    expect(calls.destroy).toHaveLength(3);
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('records sandbox-leaked with the sandbox id after three failed destroy tries', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const { provider, calls } = recordingProvider(fakeRoot, { destroyFailures: 3 });
    const receiptDir = tempDir('sandbox-leak-receipts-');
    const stateLogPath = join(tempDir('sandbox-leak-log-'), 'state.jsonl');
    const outcome = await directDispatch(world, { provider, prompt: 'Work.\n', receiptDir, stateLogPath });
    expect(outcome.clean).toBe(true);
    expect(calls.destroy).toHaveLength(3);
    const id = calls.destroy[0] as string;
    const leak = JSON.parse(readFileSync(join(receiptDir, 'sandbox-leaked.json'), 'utf8')) as Record<string, unknown>;
    expect(leak).toMatchObject({ event: SANDBOX_LEAKED, sandboxId: id, provider: 'fake', attempts: 3 });
    expect(readFileSync(stateLogPath, 'utf8')).toContain('sandbox-leaked');
    expect(readFileSync(stateLogPath, 'utf8')).toContain(id);
  });
});

describe('sandbox bounds and real adapter aborts', () => {
  it('classifies an E2B adapter bound abort as timeout', async () => {
    const { world } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const stateRoot = tempDir('sandbox-e2b-abort-state-');
    const stored = setSecret({ stateRoot, identity: IDENTITY, name: 'e2b-api-key', value: 'e2b test key', store: 'file', setBy: null, env: {}, platform: 'linux' });
    expect(stored.ok).toBe(true);
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as { cmd?: string }) : null;
      const json = (value: unknown, status = 200): Response =>
        new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
      if (init?.method === 'DELETE') return new Response(null, { status: 204 });
      if (init?.method === 'POST' && url.endsWith('/sandboxes')) return json({ sandboxID: 'sbx-abort' }, 201);
      if (init?.method === 'POST' && url.includes('/files')) return new Response(null, { status: 204 });
      if (init?.method === 'POST' && url.includes('/commands')) {
        if (body?.cmd === 'codex') {
          return await new Promise<Response>((_, reject) => {
            const fail = (): void => reject(Object.assign(new Error('This operation was aborted'), { name: 'AbortError' }));
            if (init?.signal?.aborted === true) fail();
            else init?.signal?.addEventListener('abort', fail, { once: true });
          });
        }
        return json({ exitCode: 0, stdout: '', stderr: '' });
      }
      return json({ contentBase64: '' });
    };
    const provider = createE2BProvider({
      stateRoot,
      identity: IDENTITY,
      config: { provider: 'e2b', apiBase: 'http://127.0.0.1:1' },
      fetchImpl,
    });
    const outcome = await directDispatch(world, { provider, runId: 'run-e2b-abort', boundSeconds: 0.25 });
    expect(outcome).toMatchObject({ clean: false, reason: 'timeout', class: 'environment' });
  });

  it('reports timeout rather than sandbox-unavailable when the bound ends create', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const { provider } = recordingProvider(fakeRoot);
    provider.create = (request) =>
      new Promise((_, reject) => {
        const fail = (): void => reject(Object.assign(new Error('This operation was aborted'), { name: 'AbortError' }));
        if (request.signal?.aborted === true) fail();
        else request.signal?.addEventListener('abort', fail, { once: true });
      });
    vi.useFakeTimers();
    const pending = directDispatch(world, { provider, boundSeconds: 2, runId: 'run-create-abort' });
    await vi.advanceTimersByTimeAsync(2_000);
    const outcome = await pending;
    expect(outcome).toMatchObject({ clean: false, reason: 'timeout', class: 'environment', dispatched: false });
  });

  it('records a budget-bound sandbox timeout as maxDurationReached and quarantines it even with retry_timeout', async () => {
    vi.useFakeTimers();
    const cases: Array<{ boundIsBudget: boolean; reason: string; failureClass: string; route: unknown }> = [
      {
        boundIsBudget: true,
        reason: 'maxDurationReached',
        failureClass: 'budget',
        route: { kind: 'quarantine', reason: 'maxDurationReached', detail: null },
      },
      { boundIsBudget: false, reason: 'timeout', failureClass: 'environment', route: { kind: 'retry' } },
    ];
    for (const entry of cases) {
      const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
      const { provider, calls } = recordingProvider(fakeRoot, { hungCodex: true });
      const pending = directDispatch(world, {
        provider,
        boundSeconds: 2,
        boundIsBudget: entry.boundIsBudget,
        runId: entry.boundIsBudget ? 'run-budget' : 'run-timeout',
      });
      await vi.advanceTimersByTimeAsync(2_000);
      const outcome = await pending;
      expect(outcome).toMatchObject({ clean: false, reason: entry.reason, class: entry.failureClass });
      expect(calls.destroy).toHaveLength(1);
      const routed = routeOutcome(
        {
          kind: 'failed',
          reason: outcome.reason as string,
          class: outcome.class,
          runId: 'run-1',
          recordPath: null,
          recursionGuard: false,
        },
        { retryTimeout: true },
      );
      expect(routed).toEqual(entry.route);
    }
  });
});

describe('live steps', () => {
  it('copies the answer file back and hands out both run tokens before the executor starts', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } } });
    const gateway = await startGateway({ stateRoot: world.stateRoot, identity: IDENTITY, keys: { openai: 'gateway upstream key marker 5d20' }, port: 0 });
    if (!gateway.ok) throw new Error(gateway.reason);
    try {
      const finalAnswerPath = join(tempDir('sandbox-answer-'), FINAL_ANSWER_FILE);
      const secrets: string[] = [];
      let secretsAtExec: string[] = [];
      let execEnv: Record<string, string> = {};
      const { provider } = recordingProvider(fakeRoot, {
        onCodexExec: (options) => {
          secretsAtExec = [...secrets];
          execEnv = { ...(options?.env ?? {}) };
        },
      });
      const outcome = await directDispatch(world, {
        provider,
        prompt: 'Work.\nSTUB:say=from the sandbox\n',
        gateway: { stateRoot: world.stateRoot, identity: IDENTITY, requestId: null, resumedRunId: null, maxCostUsd: null, model: 'gpt-6-luna' },
        liveSteps: { finalAnswerPath, onRunSecret: (_name, value) => secrets.push(value) },
      });
      expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: true, outputFormat: 'codex-json' });
      expect(readFileSync(finalAnswerPath, 'utf8')).toBe('from the sandbox\nstub done\n');
      expect(secretsAtExec).toEqual([execEnv.OPENAI_API_KEY, execEnv.SKILLED_BOT_GIT_TOKEN]);
      expect(secretsAtExec.every((value) => typeof value === 'string' && value !== '')).toBe(true);
    } finally {
      await gateway.value.close();
    }
  });

  it('still gives the last message when the answer file cannot be downloaded', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const { provider, calls } = recordingProvider(fakeRoot);
    const finalAnswerPath = join(tempDir('sandbox-answer-'), FINAL_ANSWER_FILE);
    const outcome = await directDispatch(world, {
      provider: {
        ...provider,
        download: async () => {
          calls.download += 1;
          throw new Error('download refused');
        },
      },
      prompt: 'Work.\nSTUB:say=from the stream\n',
      liveSteps: { finalAnswerPath },
    });
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: true, outputFormat: 'codex-json' });
    expect(calls.download).toBe(1);
    expect(existsSync(finalAnswerPath)).toBe(false);
    expect(runAnswerText('cli-codex', outcome.outputFormat, outcome.stdout, finalAnswerPath)).toBe('from the stream\nstub done\n');
    expect(readdirSync(fakeRoot)).toEqual([]);
  });
});
