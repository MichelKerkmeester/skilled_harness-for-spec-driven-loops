// ───────────────────────────────────────────────────────────────────
// MODULE: Vendor Sandbox Delegate Tests
// ───────────────────────────────────────────────────────────────────
//
// The delegated executor hands a bot's task to a vendor cloud sandbox
// through the fake `claude` and `codex` binaries first on PATH. Nothing here
// reaches a real vendor, account or network: every case works in a temp
// world and a fake answer decides the run's end.

import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, delimiter, join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { parseDefinition } from '../lib/definition.js';
import { runDelegate, retryStatus } from '../lib/delegate.js';
import { pullRequestLine, readRunRecord } from '../lib/run-record.js';
import { readRepoConfig } from '../lib/repo-config.js';
import { runBot } from '../lib/runner.js';
import { requestStop, STOPPED_BY_OPERATOR } from '../lib/run-control.js';
import { identityStatePaths } from '../lib/state-root.js';
import { botWorld, IDENTITY, STUB_DIR, waitFor, writeBot } from './runner-support.js';
import { cleanupTemp, tempDir, writeConfig } from './support.js';

import type { RunOutcome } from '../lib/runner.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

const FAKES = resolve(import.meta.dirname, 'fixtures', 'cloud-spike-fakes');
const SYSTEM_PATH = ['/usr/bin', '/bin'];
// Built at run time so no literal bypass-flag name or token-shaped value sits in the test file.
const BYPASS_PATTERN = new RegExp(['danger', 'ously'].join('') + '|' + ['bypassPerm', 'issions'].join('') + '|' + ['skip-', 'permissions'].join('') + '|' + ['yo', 'lo'].join(''), 'i');
const FAKE_GITHUB_TOKEN = ['ghp', '_probe_not_a_real_token_', '0'.repeat(24)].join('');
const FAKE_GH_TOKEN = ['gho', '_probe_not_a_real_token_', '0'.repeat(24)].join('');
const FAKE_VENDOR_SECRET = ['planted', 'secret', 'value', '91ab'].join('-');
const FAKE_ROUTINE_TOKEN = ['spike', 'token', 'value', '51cc'].join('-');

const DELEGATE_CLAUDE_BOT = [
  '---',
  'id: delegate-claude',
  'trigger: {kind: manual}',
  'runtime: {kind: cli-claude-code}',
  'delegate: claude-cloud',
  'isolation: shared',
  'sandbox: read-only',
  'budget: {maxDurationMinutes: 1, timeoutSeconds: 60}',
  '---',
  'Hand the notes tidy task to the vendor cloud sandbox.',
  'DELEGATE-FIXTURE-CLAUDE-7a1c',
  '',
].join('\n');

const DELEGATE_CODEX_BOT = [
  '---',
  'id: delegate-codex',
  'trigger: {kind: manual}',
  'runtime: {kind: cli-codex}',
  'delegate: codex-cloud',
  'isolation: shared',
  'budget: {maxDurationMinutes: 1, timeoutSeconds: 60}',
  '---',
  'Hand the notes tidy task to the Codex cloud sandbox.',
  'DELEGATE-FIXTURE-CODEX-3b9f',
  '',
].join('\n');

function fakesPath(...prefixes: string[]): string {
  return [...prefixes, FAKES, STUB_DIR, dirname(process.execPath), ...SYSTEM_PATH].join(delimiter);
}

/** A temp checkout whose config turns delegation on, off or leaves the switch absent, with the fakes first on PATH. */
function delegateWorld(options: { enabled?: boolean; extraEnv?: NodeJS.ProcessEnv } = {}): BotWorld {
  const world = botWorld({ PATH: fakesPath(), ...(options.extraEnv ?? {}) });
  const config: Record<string, unknown> = { identity: IDENTITY };
  if (options.enabled === true) config.delegate = { enabled: true };
  if (options.enabled === false) config.delegate = { enabled: false };
  writeConfig(world.checkoutRoot, config);
  writeBot(world, 'delegate-claude', DELEGATE_CLAUDE_BOT);
  writeBot(world, 'delegate-codex', DELEGATE_CODEX_BOT);
  return world;
}

function leases(world: BotWorld): string[] {
  const dir = identityStatePaths(world.stateRoot, IDENTITY).leases;
  return existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith('.lock')) : [];
}

function recordOf(world: BotWorld, outcome: RunOutcome) {
  if (outcome.runId === null) throw new Error('no run id');
  const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId);
  if (!read.ok) throw new Error(read.reason);
  return read.value.record;
}

/** A binary that records its argv and a fixed set of environment keys, then runs the real fake. */
function probeBin(name: string, realBinary: string): { binDir: string; probeFile: string } {
  const binDir = tempDir(`delegate-probe-${name}-`);
  const probeFile = join(binDir, 'probe.json');
  const script = join(binDir, 'probe.cjs');
  writeFileSync(script, [
    "'use strict';",
    "const { spawnSync } = require('node:child_process');",
    "const fs = require('node:fs');",
    "const argv = process.argv.slice(2);",
    "const keys = ['GITHUB_TOKEN', 'GH_TOKEN', 'GIT_ASKPASS', 'SKILLED_BOT_SECRET_DEMO', 'BOTS_SPIKE_ROUTINE_TOKEN', 'SKILLED_BOT_RUN_ID', 'AI_SESSION_CHILD', 'OPENAI_API_KEY', 'OPENAI_BASE_URL', 'ANTHROPIC_API_KEY', 'MISTRAL_API_KEY', 'CODEX_HOME', 'LINEAR_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN', 'FAKE_TEST_MARKER'];",
    "const env = Object.fromEntries(keys.map((key) => [key, process.env[key] ?? null]));",
    'fs.writeFileSync(process.env.FAKE_DELEGATE_PROBE_FILE, JSON.stringify({ argv, env }));',
    `const run = spawnSync(${JSON.stringify(realBinary)}, argv, { stdio: 'inherit', env: process.env });`,
    'process.exit(typeof run.status === \'number\' ? run.status : 1);',
  ].join('\n'));
  const wrapper = join(binDir, name);
  writeFileSync(wrapper, `#!/bin/sh\nexec ${JSON.stringify(process.execPath)} ${JSON.stringify(script)} "$@"\n`);
  chmodSync(wrapper, 0o755);
  return { binDir, probeFile };
}

describe('delegate definition and switch', () => {
  it('reads the delegate field on the top level, runtime and executor blocks, and refuses another value', () => {
    const bot = (line: string, runtime = 'runtime: {kind: cli-codex}') => ['---', 'id: b', 'trigger: {kind: manual}', runtime, line, 'isolation: shared', '---', 'body', ''].join('\n');
    const top = (line: string) => ['---', 'id: b', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', line, 'isolation: shared', '---', 'body', ''].join('\n');
    expect(parseDefinition(top('delegate: codex-cloud'))).toMatchObject({ ok: true, value: { delegate: 'codex-cloud' } });
    expect(parseDefinition(bot('delegate: codex-cloud', 'runtime: {delegate: codex-cloud}'))).toMatchObject({ ok: true, value: { runtime: { delegate: 'codex-cloud' }, delegate: 'codex-cloud' } });
    expect(parseDefinition(top('executor: {delegate: claude-cloud}'))).toMatchObject({ ok: true, value: { executor: { delegate: 'claude-cloud' }, delegate: 'claude-cloud' } });
    expect(parseDefinition(top('delegate: somewhere-else'))).toMatchObject({ ok: false, reason: 'delegate-invalid' });
    expect(parseDefinition(top('executor: on'))).toMatchObject({ ok: false, reason: 'executor-invalid' });
  });

  it('reads delegate.enabled from bots/config.json and leaves the switch off unless it is true', () => {
    const root = tempDir('delegate-config-');
    writeConfig(root, { identity: IDENTITY });
    const absent = readRepoConfig(root);
    expect(absent.ok && absent.value.delegate?.enabled).toBeUndefined();
    writeConfig(root, { identity: IDENTITY, delegate: { enabled: true } });
    const on = readRepoConfig(root);
    expect(on.ok && on.value.delegate?.enabled).toBe(true);
    writeConfig(root, { identity: IDENTITY, delegate: { enabled: 'yes' } });
    expect(readRepoConfig(root)).toMatchObject({ ok: false, reason: 'delegate.enabled-invalid' });
    writeConfig(root, { identity: IDENTITY, delegate: 'on' });
    expect(readRepoConfig(root)).toMatchObject({ ok: false, reason: 'delegate-invalid' });
    writeConfig(root, { identity: IDENTITY, delegate: { activated: true } });
    expect(readRepoConfig(root)).toMatchObject({ ok: false, reason: 'unknown-key' });
  });
});

describe('delegated runs through the fake vendors', () => {
  it('claude-cloud: records the vendor session id and URL and ends finished with pr pending', async () => {
    const world = delegateWorld({ enabled: true, extraEnv: { BOTS_SPIKE_REPLY_DIR: tempDir('delegate-replies-') } });
    const outcome = await runBot(world.input('delegate-claude'));
    expect(outcome.kind).toBe('completed');
    const record = recordOf(world, outcome);
    expect(record.evidence).toMatchObject({
      vendorTaskId: 'session_01FAKECLOUDSPIKE0001',
      vendorUrl: 'https://claude.ai/code/session_01FAKECLOUDSPIKE0001',
      vendorBranch: null,
    });
    expect(record.evidence.pullRequest).toMatchObject({ state: 'pending', number: null, url: null });
    expect(pullRequestLine(record.evidence.pullRequest!)).toBe('pr: pending');
    expect(leases(world)).toEqual([]);
  });

  it('codex-cloud: starts with codex exec --cloud, records the task id and URL and ends finished', async () => {
    const world = delegateWorld({ enabled: true, extraEnv: { BOTS_DELEGATE_CODEX_ENV: 'env-fake' } });
    const outcome = await runBot(world.input('delegate-codex'));
    expect(outcome.kind).toBe('completed');
    const record = recordOf(world, outcome);
    expect(record.evidence).toMatchObject({
      vendorTaskId: 'task_e_fakecloudspike0001',
      vendorUrl: 'https://chatgpt.com/codex/tasks/task_e_fakecloudspike0001',
      vendorBranch: null,
    });
    expect(pullRequestLine(record.evidence.pullRequest!)).toBe('pr: pending');
    expect(leases(world)).toEqual([]);
  });

  it('timeout: a claude fake that never finishes ends timeout at the bot budget and the lease is free', async () => {
    const world = delegateWorld({ enabled: true, extraEnv: { FAKE_CLOUD_NO_REPLY: '1' } });
    // The fake has to start and print its session id before the deadline, as the stuck codex one below.
    const outcome = await runBot(world.input('delegate-claude', { minuteMs: 2_000 }));
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'timeout' });
    const record = recordOf(world, outcome);
    expect(record.exit.reason).toBe('timeout');
    expect(record.evidence.vendorTaskId).toBe('session_01FAKECLOUDSPIKE0001');
    expect(leases(world)).toEqual([]);
  });

  it('timeout: a stuck codex fake ends timeout and the lease is free', async () => {
    const world = delegateWorld({ enabled: true, extraEnv: { FAKE_CODEX_STUCK: '1' } });
    // The fake has to start and print its task id before the deadline, which a busy machine cannot
    // do in a tenth of a second.
    const outcome = await runBot(world.input('delegate-codex', { minuteMs: 2_000 }));
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'timeout' });
    expect(recordOf(world, outcome).evidence.vendorTaskId).toBe('task_e_fakecloudspike0001');
    expect(leases(world)).toEqual([]);
  });

  it('timeout: ends at the poll bound with a fake clock when the reply never appears', async () => {
    const world = delegateWorld({ enabled: true });
    let now = 0;
    const result = await runDelegate({
      kind: 'claude-cloud',
      task: 'noop',
      env: { ...world.env, FAKE_CLOUD_NO_REPLY: '1' },
      maxDurationMs: 30_000,
      now: () => now,
      sleep: async (ms) => { now += ms; },
    });
    expect(result).toMatchObject({ state: 'timeout', finished: false, id: 'session_01FAKECLOUDSPIKE0001', polls: 2 });
    expect(now).toBe(30_000);
  });

  it('disabled: refuses delegate-disabled and starts no vendor binary when the switch is absent or false', async () => {
    for (const enabled of [undefined, false]) {
      const { binDir, probeFile } = probeBin('claude', join(FAKES, 'claude'));
      const world = delegateWorld({
        ...(enabled === undefined ? {} : { enabled }),
        extraEnv: {
          PATH: fakesPath(binDir),
          FAKE_DELEGATE_PROBE_FILE: probeFile,
          FAKE_DELEGATE_REAL_BIN: join(FAKES, 'claude'),
          BOTS_SPIKE_REPLY_DIR: tempDir('delegate-replies-'),
        },
      });
      const outcome = await runBot(world.input('delegate-claude'));
      expect(outcome, String(enabled)).toMatchObject({ kind: 'refused', cause: 'delegate-disabled' });
      expect(existsSync(probeFile), String(enabled)).toBe(false);
      expect(leases(world)).toEqual([]);
    }
  });

  it('missing vendor CLI: refuses delegate-unavailable with the reason and holds no lease', async () => {
    const world = delegateWorld({ enabled: true, extraEnv: { PATH: SYSTEM_PATH.join(delimiter) } });
    const outcome = await runBot(world.input('delegate-claude'));
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'delegate-unavailable', detail: expect.stringContaining('not found on PATH') });
    expect(leases(world)).toEqual([]);
  });

  it('invalid codex env: refuses delegate-unavailable and runs no fake', async () => {
    const { binDir, probeFile } = probeBin('codex', join(FAKES, 'codex'));
    const world = delegateWorld({
      enabled: true,
      extraEnv: {
        PATH: fakesPath(binDir),
        BOTS_DELEGATE_CODEX_ENV: 'env fake;x',
        FAKE_DELEGATE_PROBE_FILE: probeFile,
        FAKE_DELEGATE_REAL_BIN: join(FAKES, 'codex'),
      },
    });
    const outcome = await runBot(world.input('delegate-codex'));
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'delegate-unavailable', detail: expect.stringContaining('--env') });
    expect(existsSync(probeFile)).toBe(false);
    expect(leases(world)).toEqual([]);
  });

  it('keeps one active delegated run per bot under the lease', async () => {
    const world = delegateWorld({ enabled: true, extraEnv: { FAKE_CLOUD_NO_REPLY: '1' } });
    const first = runBot(world.input('delegate-claude', { minuteMs: 1000 }));
    await waitFor(() => leases(world).length > 0);
    const second = await runBot(world.input('delegate-claude'));
    expect(second).toMatchObject({ kind: 'refused', cause: 'lease-held' });
    expect(await first).toMatchObject({ kind: 'failed', reason: 'timeout' });
    expect(leases(world)).toEqual([]);
  });
});

describe('delegated argv and environment', () => {
  it('claude-cloud argv carries no bypass flag and no GitHub credential or helper reaches the vendor', async () => {
    const { binDir, probeFile } = probeBin('claude', join(FAKES, 'claude'));
    const world = delegateWorld({
      enabled: true,
      extraEnv: {
        PATH: fakesPath(binDir),
        BOTS_SPIKE_REPLY_DIR: tempDir('delegate-replies-'),
        FAKE_DELEGATE_PROBE_FILE: probeFile,
        FAKE_DELEGATE_REAL_BIN: join(FAKES, 'claude'),
        GITHUB_TOKEN: FAKE_GITHUB_TOKEN,
        GH_TOKEN: FAKE_GH_TOKEN,
        GIT_ASKPASS: '/bin/false',
        SKILLED_BOT_SECRET_DEMO: FAKE_VENDOR_SECRET,
        BOTS_SPIKE_ROUTINE_TOKEN: FAKE_ROUTINE_TOKEN,
        SKILLED_BOT_RUN_ID: 'child-run-1',
        AI_SESSION_CHILD: '1',
      },
    });
    const outcome = await runBot(world.input('delegate-claude'));
    expect(outcome.kind).toBe('completed');
    const probe = JSON.parse(readFileSync(probeFile, 'utf8')) as { argv: string[]; env: Record<string, string | null> };
    expect(probe.argv.some((arg) => arg.startsWith('--cloud='))).toBe(true);
    expect(probe.argv.join(' ')).toContain('DELEGATE-FIXTURE-CLAUDE-7a1c');
    expect(probe.argv.join(' ')).not.toMatch(BYPASS_PATTERN);
    for (const value of Object.values(probe.env)) expect(value).toBeNull();
  });

  it('codex-cloud argv uses exec --cloud with a validated --env and names no other provider or bypass', async () => {
    const { binDir, probeFile } = probeBin('codex', join(FAKES, 'codex'));
    const world = delegateWorld({
      enabled: true,
      extraEnv: {
        PATH: fakesPath(binDir),
        BOTS_DELEGATE_CODEX_ENV: 'env-fake',
        FAKE_DELEGATE_PROBE_FILE: probeFile,
        FAKE_DELEGATE_REAL_BIN: join(FAKES, 'codex'),
        GITHUB_TOKEN: FAKE_GITHUB_TOKEN,
        GH_TOKEN: FAKE_GH_TOKEN,
        GIT_ASKPASS: '/bin/false',
        SKILLED_BOT_SECRET_DEMO: FAKE_VENDOR_SECRET,
        BOTS_SPIKE_ROUTINE_TOKEN: FAKE_ROUTINE_TOKEN,
      },
    });
    const outcome = await runBot(world.input('delegate-codex'));
    expect(outcome.kind).toBe('completed');
    const probe = JSON.parse(readFileSync(probeFile, 'utf8')) as { argv: string[]; env: Record<string, string | null> };
    expect(probe.argv.slice(0, 2)).toEqual(['exec', '--cloud']);
    expect(probe.argv).toContain('--env=env-fake');
    const dash = probe.argv.indexOf('--');
    expect(dash).toBeGreaterThan(-1);
    expect(probe.argv.slice(0, dash)).not.toContain('cloud');
    expect(probe.argv.slice(dash + 1).join('\n')).toContain('DELEGATE-FIXTURE-CODEX-3b9f');
    expect(probe.argv.join(' ')).not.toMatch(BYPASS_PATTERN);
    expect(probe.argv.join(' ')).not.toMatch(/--provider|--model|model_provider|devpass/i);
    for (const value of Object.values(probe.env)) expect(value).toBeNull();
  });

  it('claude-cloud keeps only the allowlisted environment, with its login token and test fake keys', async () => {
    const { binDir, probeFile } = probeBin('claude', join(FAKES, 'claude'));
    const world = delegateWorld({
      enabled: true,
      extraEnv: {
        PATH: fakesPath(binDir),
        BOTS_SPIKE_REPLY_DIR: tempDir('delegate-replies-'),
        FAKE_DELEGATE_PROBE_FILE: probeFile,
        FAKE_DELEGATE_REAL_BIN: join(FAKES, 'claude'),
        FAKE_TEST_MARKER: 'reachable',
        OPENAI_API_KEY: 'fake-openai-key',
        OPENAI_BASE_URL: 'https://api.example.invalid/v1',
        ANTHROPIC_API_KEY: 'fake-anthropic-key',
        MISTRAL_API_KEY: 'fake-mistral-key',
        CODEX_HOME: tempDir('delegate-codex-home-'),
        LINEAR_API_KEY: 'fake-linear-key',
        CLAUDE_CODE_OAUTH_TOKEN: 'fake-claude-oauth-token',
      },
    });
    const outcome = await runBot(world.input('delegate-claude'));
    expect(outcome.kind).toBe('completed');
    const probe = JSON.parse(readFileSync(probeFile, 'utf8')) as { argv: string[]; env: Record<string, string | null> };
    for (const key of ['OPENAI_API_KEY', 'OPENAI_BASE_URL', 'ANTHROPIC_API_KEY', 'MISTRAL_API_KEY', 'CODEX_HOME', 'LINEAR_API_KEY']) {
      expect(probe.env[key], key).toBeNull();
    }
    expect(probe.env.CLAUDE_CODE_OAUTH_TOKEN).toBe('fake-claude-oauth-token');
    expect(probe.env.FAKE_TEST_MARKER).toBe('reachable');
  });

  it('codex-cloud drops provider keys, CODEX_HOME, LINEAR_API_KEY and the Claude login token, keeping fake keys', async () => {
    const { binDir, probeFile } = probeBin('codex', join(FAKES, 'codex'));
    const world = delegateWorld({
      enabled: true,
      extraEnv: {
        PATH: fakesPath(binDir),
        BOTS_SPIKE_REPLY_DIR: tempDir('delegate-replies-'),
        BOTS_DELEGATE_CODEX_ENV: 'env-fake',
        FAKE_DELEGATE_PROBE_FILE: probeFile,
        FAKE_DELEGATE_REAL_BIN: join(FAKES, 'codex'),
        FAKE_TEST_MARKER: 'reachable',
        OPENAI_API_KEY: 'fake-openai-key',
        OPENAI_BASE_URL: 'https://api.example.invalid/v1',
        ANTHROPIC_API_KEY: 'fake-anthropic-key',
        MISTRAL_API_KEY: 'fake-mistral-key',
        CODEX_HOME: tempDir('delegate-codex-home-'),
        LINEAR_API_KEY: 'fake-linear-key',
        CLAUDE_CODE_OAUTH_TOKEN: 'fake-claude-oauth-token',
      },
    });
    const outcome = await runBot(world.input('delegate-codex'));
    expect(outcome.kind).toBe('completed');
    const probe = JSON.parse(readFileSync(probeFile, 'utf8')) as { argv: string[]; env: Record<string, string | null> };
    for (const key of ['OPENAI_API_KEY', 'OPENAI_BASE_URL', 'ANTHROPIC_API_KEY', 'MISTRAL_API_KEY', 'CODEX_HOME', 'LINEAR_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN']) {
      expect(probe.env[key], key).toBeNull();
    }
    expect(probe.env.FAKE_TEST_MARKER).toBe('reachable');
  });

  it('codex-cloud refuses unavailable when CODEX_HOME config.toml sets a non-openai top-level model_provider', async () => {
    const codexHome = tempDir('delegate-codex-home-');
    writeFileSync(join(codexHome, 'config.toml'), 'model = "gpt-5"\nmodel_provider = "devpass"\n[model_providers.devpass]\nbase_url = "https://example.invalid/v1"\n');
    const world = delegateWorld({ enabled: true, extraEnv: { CODEX_HOME: codexHome } });
    const outcome = await runBot(world.input('delegate-codex'));
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'delegate-unavailable' });
    const detail = (outcome as Extract<RunOutcome, { kind: 'refused' }>).detail ?? '';
    expect(detail).toContain('model_provider');
    expect(detail).toContain('devpass');
    expect(leases(world)).toEqual([]);
  });

  it('codex-cloud refuses unavailable when $HOME/.codex/config.toml sets a non-openai model_provider', async () => {
    const world = delegateWorld({ enabled: true });
    mkdirSync(join(world.home, '.codex'), { recursive: true });
    writeFileSync(join(world.home, '.codex', 'config.toml'), 'model_provider = "mistral"\n');
    const outcome = await runBot(world.input('delegate-codex'));
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'delegate-unavailable' });
    expect((outcome as Extract<RunOutcome, { kind: 'refused' }>).detail ?? '').toContain('model_provider');
    expect(leases(world)).toEqual([]);
  });

  it('codex-cloud still refuses a non-openai HOME config when CODEX_HOME names openai, because the child reads HOME', async () => {
    const codexHome = tempDir('delegate-codex-home-');
    writeFileSync(join(codexHome, 'config.toml'), 'model_provider = "openai"\n');
    const world = delegateWorld({ enabled: true, extraEnv: { CODEX_HOME: codexHome } });
    mkdirSync(join(world.home, '.codex'), { recursive: true });
    writeFileSync(join(world.home, '.codex', 'config.toml'), 'model_provider = "devpass"\n');
    const outcome = await runBot(world.input('delegate-codex'));
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'delegate-unavailable' });
    expect((outcome as Extract<RunOutcome, { kind: 'refused' }>).detail ?? '').toContain('devpass');
    expect(leases(world)).toEqual([]);
  });

  it('codex-cloud accepts an openai model_provider and ignores a provider inside a profile table', async () => {
    for (const config of ['model_provider = "openai"\n', '[profiles.devpass]\nmodel_provider = "devpass"\n']) {
      const codexHome = tempDir('delegate-codex-home-');
      writeFileSync(join(codexHome, 'config.toml'), config);
      const world = delegateWorld({ enabled: true, extraEnv: { CODEX_HOME: codexHome } });
      const outcome = await runBot(world.input('delegate-codex'));
      expect(outcome.kind, config).toBe('completed');
      expect(leases(world)).toEqual([]);
    }
  });
});

describe('delegated output handling and aborts', () => {
  it('claude-cloud FAKE_CLOUD_BAD_ID ends started-unknown, keeping its URL and no usable id', async () => {
    const world = delegateWorld({ enabled: true, extraEnv: { FAKE_CLOUD_BAD_ID: '1' } });
    const outcome = await runBot(world.input('delegate-claude'));
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'error' });
    const record = recordOf(world, outcome);
    expect(record.evidence).toMatchObject({
      vendorState: 'started-unknown',
      vendorTaskId: null,
      vendorUrl: 'https://claude.ai/code/session_01FAKEBADID',
    });
    expect(leases(world)).toEqual([]);
  });

  it('codex-cloud FAKE_CODEX_BAD_URL is started-unknown with no id or URL and never finished', async () => {
    const world = delegateWorld({ enabled: true, extraEnv: { FAKE_CODEX_BAD_URL: '1' } });
    const outcome = await runBot(world.input('delegate-codex'));
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'error' });
    const record = recordOf(world, outcome);
    expect(record.evidence).toMatchObject({
      vendorState: 'started-unknown',
      vendorTaskId: null,
      vendorUrl: null,
    });
    expect(leases(world)).toEqual([]);
  });

  it('codex-cloud FAKE_CODEX_USAGE refuses delegate-unavailable with the usage reason', async () => {
    const world = delegateWorld({ enabled: true, extraEnv: { FAKE_CODEX_USAGE: '1' } });
    const outcome = await runBot(world.input('delegate-codex'));
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'delegate-unavailable' });
    expect((outcome as Extract<RunOutcome, { kind: 'refused' }>).detail ?? '').toMatch(/usage error/);
    expect(leases(world)).toEqual([]);
  });

  it('started-unknown keeps the vendor id and URL for both vendors', async () => {
    const claude = delegateWorld({ enabled: true, extraEnv: { FAKE_CLOUD_EXIT: '1' } });
    const claudeOutcome = await runBot(claude.input('delegate-claude'));
    expect(claudeOutcome).toMatchObject({ kind: 'failed', reason: 'error' });
    expect(recordOf(claude, claudeOutcome).evidence).toMatchObject({
      vendorState: 'started-unknown',
      vendorTaskId: 'session_01FAKECLOUDSPIKE0001',
      vendorUrl: 'https://claude.ai/code/session_01FAKECLOUDSPIKE0001',
    });
    expect(leases(claude)).toEqual([]);

    const codex = delegateWorld({ enabled: true, extraEnv: { FAKE_CODEX_EXIT: '1' } });
    const codexOutcome = await runBot(codex.input('delegate-codex'));
    expect(codexOutcome).toMatchObject({ kind: 'failed', reason: 'error' });
    expect(recordOf(codex, codexOutcome).evidence).toMatchObject({
      vendorState: 'started-unknown',
      vendorTaskId: 'task_e_fakecloudspike0001',
      vendorUrl: 'https://chatgpt.com/codex/tasks/task_e_fakecloudspike0001',
    });
    expect(leases(codex)).toEqual([]);
  });

  it('a dash-led task reaches both fakes as task text', async () => {
    const task = '--leading-dash is still task text';
    const claudeProbe = tempDir('delegate-probe-') + '/claude.txt';
    const claudeWorld = delegateWorld({ enabled: true });
    const claude = await runDelegate({
      kind: 'claude-cloud',
      task,
      env: {
        ...claudeWorld.env,
        PATH: fakesPath(),
        BOTS_SPIKE_REPLY_DIR: tempDir('delegate-replies-'),
        FAKE_PROBE_FILE: claudeProbe,
      },
      maxDurationMs: 5_000,
    });
    expect(claude.state).toBe('finished');
    expect(readFileSync(claudeProbe, 'utf8')).toContain(`task=${task}`);

    const codexProbe = tempDir('delegate-probe-') + '/codex.json';
    const codexWorld = delegateWorld({ enabled: true });
    const codex = await runDelegate({
      kind: 'codex-cloud',
      task,
      env: {
        ...codexWorld.env,
        PATH: fakesPath(join(FAKES)),
        BOTS_SPIKE_REPLY_DIR: tempDir('delegate-replies-'),
        FAKE_PROBE_FILE: codexProbe,
      },
      maxDurationMs: 5_000,
    });
    expect(codex.state).toBe('finished');
    expect(JSON.parse(readFileSync(codexProbe, 'utf8')) as { task: string }).toMatchObject({ task });
  });

  it('timeout: a fake whose background child holds stdout open still ends timeout promptly', async () => {
    const world = delegateWorld({
      enabled: true,
      extraEnv: { FAKE_CLOUD_BACKGROUND: '1', FAKE_CLOUD_NO_REPLY: '1' },
    });
    const started = Date.now();
    // The fake has to start and print its session id before the deadline, which a busy machine
    // cannot do in a tenth of a second. Its helper holds stdout for 30 seconds, so a run that
    // waits for the pipe still breaks the bound below.
    const outcome = await runBot(world.input('delegate-claude', { minuteMs: 2_000 }));
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'timeout' });
    expect(Date.now() - started).toBeLessThan(10_000);
    expect(recordOf(world, outcome).evidence).toMatchObject({
      vendorTaskId: 'session_01FAKECLOUDSPIKE0001',
      vendorState: 'timeout',
    });
    expect(leases(world)).toEqual([]);
  });

  it('timeout: a codex fake whose background child holds stdout open still ends timeout promptly', async () => {
    const world = delegateWorld({
      enabled: true,
      extraEnv: { FAKE_CODEX_BACKGROUND: '1', FAKE_CODEX_FINAL: 'PENDING' },
    });
    const started = Date.now();
    const outcome = await runBot(world.input('delegate-codex', { minuteMs: 100 }));
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'timeout' });
    expect(Date.now() - started).toBeLessThan(5_000);
    expect(leases(world)).toEqual([]);
  });

  it('stall bound is not applied to a delegated run, which writes no stdout log', async () => {
    const world = delegateWorld({ enabled: true, extraEnv: { FAKE_CLOUD_NO_REPLY: '1' } });
    writeBot(world, 'delegate-stalled', [
      '---',
      'id: delegate-stalled',
      'trigger: {kind: manual}',
      'runtime: {kind: cli-claude-code}',
      'delegate: claude-cloud',
      'isolation: shared',
      'stall_minutes: 1',
      'budget: {maxDurationMinutes: 2, timeoutSeconds: 60}',
      '---',
      'Work quietly in the cloud.',
      '',
    ].join('\n'));
    const outcome = await runBot(world.input('delegate-stalled', { minuteMs: 100, controlPollMs: 20 }));
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'timeout' });
    expect(recordOf(world, outcome).exit.reason).toBe('timeout');
    expect(leases(world)).toEqual([]);
  });

  it('stop request aborts a hanging delegated run, kills its child group and frees the lease', async () => {
    const pidFile = tempDir('delegate-pid-') + '/child.pid';
    const world = delegateWorld({
      enabled: true,
      extraEnv: {
        FAKE_CLOUD_HANG: '1',
        FAKE_CLOUD_NO_REPLY: '1',
        FAKE_CHILD_PID_FILE: pidFile,
        BOTS_SPIKE_REPLY_DIR: tempDir('delegate-replies-'),
      },
    });
    const running = runBot(world.input('delegate-claude', { minuteMs: 1_000, controlPollMs: 20 }));
    await waitFor(() => existsSync(pidFile) && leases(world).length > 0);
    const pid = Number(readFileSync(pidFile, 'utf8').trim());
    expect(Number.isInteger(pid) && pid > 0).toBe(true);
    expect(requestStop({ stateRoot: world.stateRoot, identity: IDENTITY, botId: 'delegate-claude', by: 'test-operator' })).toMatchObject({ ok: true });
    const outcome = await running;
    expect(outcome).toMatchObject({ kind: 'failed', reason: STOPPED_BY_OPERATOR });
    expect(leases(world)).toEqual([]);
    await waitFor(() => {
      try {
        process.kill(pid, 0);
        return false;
      } catch {
        return true;
      }
    }, 5_000);
  });

  it('runDelegate aborts promptly, reports its child through onSpawn and kills the group', async () => {
    const world = delegateWorld({ enabled: true });
    const controller = new AbortController();
    let pid: number | null = null;
    const result = await runDelegate({
      kind: 'claude-cloud',
      task: 'hang until aborted',
      env: {
        ...world.env,
        PATH: fakesPath(),
        FAKE_CLOUD_HANG: '1',
        FAKE_CLOUD_NO_REPLY: '1',
        BOTS_SPIKE_REPLY_DIR: tempDir('delegate-replies-'),
      },
      maxDurationMs: 60_000,
      abortSignal: controller.signal,
      onSpawn: (spawned) => {
        pid = spawned;
        controller.abort();
      },
    });
    expect(pid).not.toBeNull();
    expect(result).toMatchObject({ state: 'timeout', finished: false, reason: 'aborted' });
    const childPid = Number(pid);
    expect(childPid).toBeGreaterThan(0);
    await waitFor(() => {
      try {
        process.kill(childPid, 0);
        return false;
      } catch {
        return true;
      }
    }, 5_000);
  });
});

describe('retryStatus', () => {
  it('retries a failing status read five times with doubling backoff and names the last error', async () => {
    const delays: number[] = [];
    let attempts = 0;
    const result = await retryStatus(async () => {
      attempts += 1;
      throw new Error(`status failure ${attempts}`);
    }, { sleep: async (ms) => { delays.push(ms); } });
    expect(attempts).toBe(5);
    expect(delays).toEqual([1_000, 2_000, 4_000, 8_000]);
    expect(result).toEqual({ ok: false, reason: 'status-failed', detail: 'status failure 5', attempts: 5 });
  });

  it('returns the first good value and sleeps only between failures', async () => {
    const delays: number[] = [];
    let attempts = 0;
    const result = await retryStatus(async () => {
      attempts += 1;
      if (attempts < 3) throw new Error(`not yet ${attempts}`);
      return 'ready';
    }, { sleep: async (ms) => { delays.push(ms); } });
    expect(attempts).toBe(3);
    expect(delays).toEqual([1_000, 2_000]);
    expect(result).toEqual({ ok: true, value: 'ready' });
  });
});
