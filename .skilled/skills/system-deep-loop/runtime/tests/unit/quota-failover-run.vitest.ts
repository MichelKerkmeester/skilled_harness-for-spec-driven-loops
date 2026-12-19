// ───────────────────────────────────────────────────────────────────
// MODULE: Quota Failover Run Unit Tests
// ───────────────────────────────────────────────────────────────────

import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '../../scripts/quota-failover-run.cjs');
const MODEL = 'opencode-go/deepseek-v4.1-flash';
const tempDirs: string[] = [];

// A fake CLI that answers from the account its env points at: the folder named `spent`
// prints the provider's limit text, any other answers ok. It also fails loudly when a
// provider key or a missing --standalone could carry the call to another account.
const FAKE_CLI = `#!/bin/sh
account="$(basename "\${XDG_DATA_HOME:-\${PI_CODING_AGENT_DIR%/pi-agent}}")"
echo "$account $*" >> "$FAKE_CALLS"
if [ -n "$OPENCODE_API_KEY" ]; then echo "provider key leaked" >&2; exit 3; fi
case "$(basename "$0")" in opencode) case " $* " in *" --standalone "*) ;; *) echo "no standalone" >&2; exit 4;; esac;; esac
if [ "$account" = "spent" ]; then echo "$FAKE_LIMIT_TEXT" >&2; exit "\${FAKE_LIMIT_EXIT:-1}"; fi
if [ "$account" = "broken" ]; then echo "Error: Model unavailable" >&2; exit 1; fi
echo "ok from $account"
`;

function setup(accounts: string[], options: { pi?: boolean } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'quota-failover-'));
  tempDirs.push(root);
  const bin = join(root, 'bin');
  mkdirSync(bin);
  for (const name of ['opencode', 'pi']) {
    writeFileSync(join(bin, name), FAKE_CLI);
    chmodSync(join(bin, name), 0o755);
  }
  const pools = accounts.map((account, index) => {
    const dataHome = join(root, account);
    mkdirSync(join(dataHome, 'opencode'), { recursive: true });
    writeFileSync(join(dataHome, 'opencode', 'auth.json'), '{}');
    if (options.pi) {
      mkdirSync(join(dataHome, 'pi-agent'), { recursive: true });
      writeFileSync(join(dataHome, 'pi-agent', 'auth.json'), '{}');
    }
    return { id: `${account}-flash`, model: MODEL, dataHome, ...(index === 0 && accounts[1] ? { fallback: `${accounts[1]}-flash` } : {}) };
  });
  const poolsFile = join(root, 'quota-pools.json');
  writeFileSync(poolsFile, JSON.stringify({ quotaPools: pools }));
  const piSource = join(root, 'pi-source');
  mkdirSync(piSource);
  const env = {
    PATH: `${bin}:${process.env.PATH}`,
    HOME: root,
    OPENCODE_API_KEY: 'sk-first-account',
    DEEP_LOOP_QUOTA_POOLS_FILE: poolsFile,
    DEEP_LOOP_QUOTA_STATE_FILE: join(root, 'exhausted.json'),
    PI_CODING_AGENT_DIR: piSource,
    FAKE_CALLS: join(root, 'calls.log'),
    FAKE_LIMIT_TEXT: 'Error: OpenCode Go monthly usage limit reached.',
  };
  const run = (args: string[], extraEnv: Record<string, string> = {}) => spawnSync('node', [SCRIPT, ...args], {
    env: { ...env, ...extraEnv }, input: '', encoding: 'utf8',
  });
  const calls = () => readFileSync(env.FAKE_CALLS, 'utf8').trim().split('\n');
  return { root, env, run, calls };
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

// Each case spawns node, which loads the TypeScript router, once or twice; under a full
// parallel suite that can pass the default five seconds.
describe('quota-failover-run', { timeout: 30_000 }, () => {
  it('moves an opencode call to the next account on the usage limit and skips the spent one next time', () => {
    const { root, run, calls } = setup(['spent', 'fresh']);

    const first = run(['opencode', 'run', '-m', `${MODEL}#max`, 'say ok']);
    expect(first.status).toBe(0);
    expect(first.stdout).toBe('ok from fresh\n');
    expect(first.stderr).toMatch(/spent-flash hit its usage limit; skipped until .*; retrying on fresh-flash/);
    expect(JSON.parse(readFileSync(join(root, 'exhausted.json'), 'utf8')).accounts)
      .toHaveProperty([`data-home:${join(root, 'spent')}`]);

    const second = run(['opencode', 'run', '-m', `${MODEL}#max`, 'say ok']);
    expect(second.status).toBe(0);
    expect(calls().map((line) => line.split(' ')[0])).toEqual(['spent', 'fresh', 'fresh']);
  });

  it('does not retry a failure that is not a usage limit', () => {
    const { run, calls } = setup(['broken', 'fresh']);

    const result = run(['opencode', 'run', '-m', MODEL, 'say ok']);
    expect(result.status).toBe(1);
    expect(calls()).toHaveLength(1);
  });

  it('exits non-zero and says so when every account is spent', () => {
    const { run } = setup(['spent']);

    const result = run(['opencode', 'run', '-m', MODEL, 'say ok']);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/no account with quota left for opencode-go\/deepseek-v4\.1-flash/);
  });

  it('runs a model no pool declares unchanged, key included', () => {
    const { run } = setup(['fresh']);

    const result = run(['opencode', 'run', '-m', 'openai/gpt-5.5', 'say ok']);
    expect(result.status).toBe(3);
    expect(result.stderr).toMatch(/provider key leaked/);
  });

  it('moves a pi call through the account pi agent folders and reads the reset pi prints', () => {
    const { root, run, calls } = setup(['spent', 'fresh'], { pi: true });

    const result = run(['pi', '-p', 'say ok', '--model', MODEL], {
      OPENCODE_API_KEY: '',
      FAKE_LIMIT_TEXT: '429: {"type":"GoUsageLimitError","message":"OpenCode Go usage limit reached (monthly, resets in 16d 16h)."}',
    });
    expect(result.status).toBe(0);
    expect(result.stdout).toBe('ok from fresh\n');
    expect(calls().map((line) => line.split(' ')[0])).toEqual(['spent', 'fresh']);
    const until = JSON.parse(readFileSync(join(root, 'exhausted.json'), 'utf8')).accounts[`data-home:${join(root, 'spent')}`].until;
    expect(until - Date.now()).toBeGreaterThan(16 * 24 * 60 * 60 * 1000);
  });

  it('reads a pi usage limit even when pi exits 0', () => {
    const { run, calls } = setup(['spent', 'fresh'], { pi: true });

    const result = run(['pi', '-p', 'say ok', '--model', MODEL], { OPENCODE_API_KEY: '', FAKE_LIMIT_EXIT: '0' });
    expect(result.status).toBe(0);
    expect(calls().map((line) => line.split(' ')[0])).toEqual(['spent', 'fresh']);
  });
});

// A fake vibe that reads the sign-in seeded into its fresh home, checks the file-store
// env, writes an export record like Vibe's, and on success refreshes its sign-in the way
// a real refresh does, with a later expiry.
const FAKE_VIBE = `#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const args = process.argv.slice(2);
const outDir = args[args.indexOf('--output-dir') + 1];
const home = process.env.VIBE_HOME;
const tokenPath = path.join(home, 'oidc_tokens.json');
if (!fs.existsSync(tokenPath)) { process.stderr.write('missing seeded token\\n'); process.exit(7); }
if (!fs.existsSync(path.join(home, 'auth_mechanism.json'))) { process.stderr.write('missing seeded auth\\n'); process.exit(8); }
const outer = JSON.parse(fs.readFileSync(tokenPath, 'utf8'));
const inner = JSON.parse(outer.entries['cli-oidc:v1:tokens']);
fs.appendFileSync(process.env.FAKE_CALLS, inner.subject + '\\n');
fs.mkdirSync(outDir, { recursive: true });
const write = (record) => fs.writeFileSync(path.join(outDir, 'export.json'), JSON.stringify(record));
if (process.env.MISTRAL_API_KEY) { process.stderr.write('shell key leaked\\n'); process.exit(5); }
if (process.env.VIBE_TOKEN_STORE !== 'file'
  || process.env.VIBE_TEST_DISABLE_KEYRING !== '1'
  || process.env.VIBE_CLI_OIDC_ENABLED !== '1') {
  process.stderr.write('file-store env missing\\n'); process.exit(6);
}
if (inner.subject === 'spent' || process.env.FAKE_VIBE_USAGE_LIMIT === '1') {
  write({ exit_code: 2, outcome: 'infrastructure_failure', error: {
    code: process.env.FAKE_VIBE_CODE || 'usage_limit',
    message: process.env.FAKE_VIBE_MESSAGE || 'no credit left',
  } });
  process.exit(2);
}
if (process.env.FAKE_VIBE_NON_LIMIT === '1') {
  write({ exit_code: 2, outcome: 'infrastructure_failure', error: {
    code: 'backend_error',
    message: 'API error occurred: Status 500.',
  } });
  process.exit(2);
}
if (process.env.FAKE_VIBE_UNFINISHED === '1') {
  write({ exit_code: 0, outcome: 'interrupted' });
  process.stdout.write('ok from ' + inner.subject + '\\n');
  process.exit(0);
}
if (process.env.FAKE_VIBE_NO_EXPORT === '1') {
  process.stdout.write('ok from ' + inner.subject + '\\n');
  process.exit(0);
}
inner.expires_at += 3600;
outer.entries['cli-oidc:v1:tokens'] = JSON.stringify(inner);
fs.writeFileSync(tokenPath, JSON.stringify(outer));
write({ exit_code: 0, outcome: 'finished' });
process.stdout.write('ok from ' + inner.subject + '\\n');
`;

function tokenFile(subject: string, expiresAt: number) {
  return JSON.stringify({ version: 1, entries: { 'cli-oidc:v1:tokens': JSON.stringify({ subject, expires_at: expiresAt }) } });
}

function setupVibeNative(options: { subject?: string; signedIn?: boolean; expiresAt?: number } = {}) {
  const { subject = 'fresh', signedIn = true, expiresAt = 1000 } = options;
  const root = mkdtempSync(join(tmpdir(), 'quota-failover-vibe-'));
  tempDirs.push(root);
  const bin = join(root, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'vibe'), FAKE_VIBE);
  chmodSync(join(bin, 'vibe'), 0o755);
  const nativeHome = join(root, '.vibe');
  mkdirSync(nativeHome, { recursive: true });
  if (signedIn) {
    writeFileSync(join(nativeHome, 'oidc_tokens.json'), tokenFile(subject, expiresAt));
    writeFileSync(join(nativeHome, 'auth_mechanism.json'), '{"mechanism":"oidc","ignore_shell_api_key":true}');
  }
  const runHome = join(root, 'run-home');
  mkdirSync(runHome);
  writeFileSync(join(runHome, 'config.toml'), 'active_model = "deepseek-flash"\n');
  const env = {
    PATH: `${bin}:${process.env.PATH}`,
    HOME: root,
    MISTRAL_API_KEY: 'sk-shell-key',
    VIBE_HOME: runHome,
    DEEP_LOOP_QUOTA_POOLS_FILE: '',
    DEEP_LOOP_QUOTA_STATE_FILE: join(root, 'exhausted.json'),
    FAKE_CALLS: join(root, 'calls.log'),
  };
  const run = (extraEnv: Record<string, string> = {}) => spawnSync(
    'node',
    [SCRIPT, 'vibe', '-p', 'say ok', '--model', 'deepseek-flash', '--output-dir', join(root, 'out')],
    { env: { ...env, ...extraEnv }, input: '', encoding: 'utf8' },
  );
  const calls = () => existsSync(env.FAKE_CALLS)
    ? readFileSync(env.FAKE_CALLS, 'utf8').trim().split('\n')
    : [];
  return { root, nativeHome, runHome, run, calls };
}

describe('quota-failover-run vibe native sign-in', { timeout: 30_000 }, () => {
  it('seeds the run home from the native home, runs in file-store mode and copies a refreshed token back', () => {
    const { nativeHome, runHome, run, calls } = setupVibeNative({ subject: 'fresh', expiresAt: 1000 });

    const result = run();
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toBe('ok from fresh\n');
    expect(calls()).toEqual(['fresh']);
    // The run's refresh reached the native home, and the run home kept its own config.
    const stored = JSON.parse(JSON.parse(readFileSync(join(nativeHome, 'oidc_tokens.json'), 'utf8')).entries['cli-oidc:v1:tokens']);
    expect(stored.expires_at).toBe(4600);
    expect(readFileSync(join(runHome, 'config.toml'), 'utf8')).toMatch(/deepseek-flash/);
  });

  it('seeds from VIBE_NATIVE_HOME when the test override names another home', () => {
    const { nativeHome, run, calls } = setupVibeNative({ subject: 'default', expiresAt: 1000 });
    const overrideHome = join(makeTempDir('quota-failover-vibe-override-'), 'native');
    mkdirSync(overrideHome, { recursive: true });
    writeFileSync(join(overrideHome, 'oidc_tokens.json'), tokenFile('override', 1000));
    writeFileSync(join(overrideHome, 'auth_mechanism.json'), '{"mechanism":"oidc","ignore_shell_api_key":true}');

    const result = run({ VIBE_NATIVE_HOME: overrideHome });

    expect(result.status, result.stderr).toBe(0);
    expect(calls()).toEqual(['override']);
    const overrideStored = JSON.parse(JSON.parse(readFileSync(join(overrideHome, 'oidc_tokens.json'), 'utf8')).entries['cli-oidc:v1:tokens']);
    expect(overrideStored.expires_at).toBe(4600);
    const defaultStored = JSON.parse(JSON.parse(readFileSync(join(nativeHome, 'oidc_tokens.json'), 'utf8')).entries['cli-oidc:v1:tokens']);
    expect(defaultStored.expires_at).toBe(1000);
  });

  it('ends the run on a Vibe usage limit with a clear message and no rotation', () => {
    const { root, nativeHome, run, calls } = setupVibeNative({ subject: 'spent', expiresAt: 1000 });

    const result = run();

    expect(result.status).toBe(2);
    expect(result.stdout).toBe('');
    expect(calls()).toEqual(['spent']);
    expect(result.stderr).toMatch(/usage limit/i);
    expect(result.stderr).toMatch(/without account rotation/i);
    expect(result.stderr).not.toMatch(/retrying on|pool/i);
    expect(existsSync(join(root, 'exhausted.json'))).toBe(false);
    const stored = JSON.parse(JSON.parse(readFileSync(join(nativeHome, 'oidc_tokens.json'), 'utf8')).entries['cli-oidc:v1:tokens']);
    expect(stored.expires_at).toBe(1000);
  });

  it('reads a spent budget from the 402 body Vibe reports as a backend error and ends the run', () => {
    const { run, calls } = setupVibeNative({ subject: 'spent', expiresAt: 1000 });

    // The message shape a spent Mistral budget produced in a real run.
    const result = run({
      FAKE_VIBE_CODE: 'backend_error',
      FAKE_VIBE_MESSAGE: 'API error occurred: Status 402. Body: {"object":"error","message":"Plan exhausted.","type":"billing_plan_exhausted","code":"2303","raw_status_code":402}',
    });
    expect(result.status).toBe(2);
    expect(calls()).toEqual(['spent']);
    expect(result.stderr).toMatch(/usage limit/i);
  });

  it('does not treat a non-limit Vibe failure as a usage limit', () => {
    const { run, calls } = setupVibeNative({ subject: 'fresh' });

    const result = run({ FAKE_VIBE_NON_LIMIT: '1' });
    expect(result.status).toBe(2);
    expect(calls()).toEqual(['fresh']);
    expect(result.stderr).not.toMatch(/usage limit/i);
  });

  it('exits non-zero when vibe exits 0 with an unfinished export', () => {
    const { run, calls } = setupVibeNative({ subject: 'fresh' });

    const result = run({ FAKE_VIBE_UNFINISHED: '1' });
    expect(result.status).toBe(1);
    expect(calls()).toEqual(['fresh']);
  });

  it('exits non-zero when vibe exits 0 without an export file', () => {
    const { run, calls } = setupVibeNative({ subject: 'fresh' });

    const result = run({ FAKE_VIBE_NO_EXPORT: '1' });
    expect(result.status).toBe(1);
    expect(calls()).toEqual(['fresh']);
  });

  it('fails with the sign-in command when the native home holds no sign-in', () => {
    const { run, calls } = setupVibeNative({ signedIn: false });

    const result = run();
    expect(result.status).toBe(2);
    expect(result.stderr).toMatch(/sign in with: VIBE_TOKEN_STORE=file vibe --setup/);
    expect(calls()).toEqual([]);
  });

  it('refuses a vibe call without its own disposable VIBE_HOME', () => {
    const { nativeHome, run, calls } = setupVibeNative({ subject: 'fresh' });

    expect(run({ VIBE_HOME: '' }).status).toBe(2);
    const onNativeHome = run({ VIBE_HOME: nativeHome });
    expect(onNativeHome.status).toBe(2);
    expect(onNativeHome.stderr).toMatch(/disposable VIBE_HOME/);
    expect(calls()).toEqual([]);
  });

  it('keeps the run status when the refreshed sign-in cannot copy back to the native home', () => {
    const { nativeHome, run } = setupVibeNative({ subject: 'fresh' });
    chmodSync(nativeHome, 0o555);

    try {
      const result = run();
      expect(result.status).toBe(0);
      expect(result.stdout).toBe('ok from fresh\n');
      expect(result.stderr).toMatch(/not copied back to the native home/);
    } finally {
      chmodSync(nativeHome, 0o755);
    }
  });
});

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}
