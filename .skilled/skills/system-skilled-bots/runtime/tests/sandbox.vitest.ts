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

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { execFileSync } from 'node:child_process';

import { parseExecutorConfig } from '../../../system-deep-loop/runtime/lib/deep-loop/executor-config.js';
import { startGateway } from '../lib/gateway.js';
import { readRepoConfig } from '../lib/repo-config.js';
import { runBot } from '../lib/runner.js';
import { readRunRecord } from '../lib/run-record.js';
import { createFakeSandboxProvider } from '../lib/sandbox-fake.js';
import { runSandboxedDispatch, SANDBOX_LEAKED, SANDBOX_UNAVAILABLE } from '../lib/sandbox.js';
import { setSecret } from '../lib/secrets.js';
import { cleanupTemp, isolatedEnv, tempDir, writeConfig } from './support.js';
import { generateTestKeyPair, startFakeGithub } from './support/fake-github.js';
import { botWorld, commitAll, filesUnder, IDENTITY, writeBot } from './runner-support.js';

import type { SandboxConfig } from '../lib/repo-config.js';
import type { SandboxExecOptions, SandboxProvider } from '../lib/sandbox.js';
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
    abortSignal?: AbortSignal;
    receiptDir?: string;
    stateLogPath?: string;
    parentEnv?: NodeJS.ProcessEnv;
    config?: SandboxConfig;
    gateway?: import('../lib/gateway.js').GatewayRoute;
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
    executor: EXECUTOR,
    prompt: options.prompt ?? 'Write down the note.\n',
    runId: options.runId ?? 'run-sandbox-direct',
    cwd: world.checkoutRoot,
    parentEnv: options.parentEnv ?? world.env,
    boundSeconds: options.boundSeconds ?? 30,
    ...(options.provider !== undefined ? { provider: options.provider } : {}),
    ...(options.abortSignal !== undefined ? { abortSignal: options.abortSignal } : {}),
    ...(options.receiptDir !== undefined ? { receiptDir: options.receiptDir } : {}),
    ...(options.stateLogPath !== undefined ? { stateLogPath: options.stateLogPath } : {}),
    ...(options.gateway !== undefined ? { gateway: options.gateway } : {}),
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
    const outcome = await runBot(world.input('manual-ok'));
    expect(outcome.kind).toBe('completed');
    expect(readdirSync(fakeRoot)).toEqual([]);
  });

  it('adds under 3 s over a host run on the fake provider', async () => {
    const { world, fakeRoot } = await sandboxWorld({ config: { sandbox: { provider: 'fake' } }, withGithub: false });
    const started = Date.now();
    const outcome = await directDispatch(world);
    expect(outcome.clean).toBe(true);
    expect(Date.now() - started).toBeLessThan(3000);
    expect(readdirSync(fakeRoot)).toEqual([]);
  });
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
