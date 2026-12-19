// ───────────────────────────────────────────────────────────────────
// MODULE: Quota Failover Run Unit Tests
// ───────────────────────────────────────────────────────────────────

import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

// A fake vibe that answers from the account whose sign-in sits in its home. It refuses a
// shell provider key or a keychain fallback, writes an export record like Vibe's, and on
// success refreshes its sign-in the way a real refresh does, with a later expiry.
const FAKE_VIBE = `#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const args = process.argv.slice(2);
const outDir = args[args.indexOf('--output-dir') + 1];
const home = process.env.VIBE_HOME;
const tokenPath = path.join(home, 'oidc_tokens.json');
const outer = JSON.parse(fs.readFileSync(tokenPath, 'utf8'));
const inner = JSON.parse(outer.entries['cli-oidc:v1:tokens']);
fs.appendFileSync(process.env.FAKE_CALLS, inner.subject + '\\n');
fs.mkdirSync(outDir, { recursive: true });
const write = (record) => fs.writeFileSync(path.join(outDir, 'export.json'), JSON.stringify(record));
if (process.env.MISTRAL_API_KEY) { process.stderr.write('shell key leaked\\n'); process.exit(5); }
if (process.env.VIBE_TOKEN_STORE !== 'file' || process.env.VIBE_TEST_DISABLE_KEYRING !== '1') {
  process.stderr.write('keychain fallback open\\n'); process.exit(6);
}
if (inner.subject === 'spent') {
  write({ exit_code: 2, outcome: 'infrastructure_failure', error: {
    code: process.env.FAKE_VIBE_CODE || 'usage_limit',
    message: process.env.FAKE_VIBE_MESSAGE || 'no credit left',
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

function setupVibe(accounts: string[]) {
  const root = mkdtempSync(join(tmpdir(), 'quota-failover-vibe-'));
  tempDirs.push(root);
  const bin = join(root, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'vibe'), FAKE_VIBE);
  chmodSync(join(bin, 'vibe'), 0o755);
  const pools = accounts.map((account, index) => {
    const vibeHome = join(root, 'pools', account);
    mkdirSync(vibeHome, { recursive: true });
    writeFileSync(join(vibeHome, 'oidc_tokens.json'), tokenFile(account, 1000));
    writeFileSync(join(vibeHome, 'auth_mechanism.json'), '{"mechanism":"oidc","ignore_shell_api_key":true}');
    return { id: `${account}-vibe`, model: 'deepseek-flash', vibeHome, ...(index === 0 && accounts[1] ? { fallback: `${accounts[1]}-vibe` } : {}) };
  });
  const poolsFile = join(root, 'quota-pools.json');
  writeFileSync(poolsFile, JSON.stringify({ quotaPools: pools }));
  const runHome = join(root, 'run-home');
  mkdirSync(runHome);
  writeFileSync(join(runHome, 'config.toml'), 'active_model = "deepseek-flash"\n');
  const env = {
    PATH: `${bin}:${process.env.PATH}`,
    HOME: root,
    MISTRAL_API_KEY: 'sk-shell-key',
    VIBE_HOME: runHome,
    DEEP_LOOP_QUOTA_POOLS_FILE: poolsFile,
    DEEP_LOOP_QUOTA_STATE_FILE: join(root, 'exhausted.json'),
    FAKE_CALLS: join(root, 'calls.log'),
  };
  const run = (extraEnv: Record<string, string> = {}) => spawnSync(
    'node',
    [SCRIPT, 'vibe', '-p', 'say ok', '--model', 'deepseek-flash', '--output-dir', join(root, 'out')],
    { env: { ...env, ...extraEnv }, input: '', encoding: 'utf8' },
  );
  const calls = () => readFileSync(env.FAKE_CALLS, 'utf8').trim().split('\n');
  return { root, runHome, run, calls };
}

describe('quota-failover-run vibe accounts', { timeout: 30_000 }, () => {
  it('moves a vibe call to the next signed-in account on a usage-limit export and keeps the refreshed sign-in', () => {
    const { root, runHome, run, calls } = setupVibe(['spent', 'fresh']);

    const result = run();
    expect(result.status).toBe(0);
    expect(result.stdout).toBe('ok from fresh\n');
    expect(calls()).toEqual(['spent', 'fresh']);
    expect(Object.keys(JSON.parse(readFileSync(join(root, 'exhausted.json'), 'utf8')).accounts))
      .toEqual([`vibe-home:${join(root, 'pools', 'spent')}`]);
    // The run's refresh reached the pool, and the run home kept its own config.
    const stored = JSON.parse(JSON.parse(readFileSync(join(root, 'pools', 'fresh', 'oidc_tokens.json'), 'utf8')).entries['cli-oidc:v1:tokens']);
    expect(stored.expires_at).toBe(4600);
    expect(readFileSync(join(runHome, 'config.toml'), 'utf8')).toMatch(/deepseek-flash/);

    // The spent account is skipped on the next call.
    expect(run().status).toBe(0);
    expect(calls()).toEqual(['spent', 'fresh', 'fresh']);
  });

  it('reads a spent budget from the 402 body Vibe reports as a backend error', () => {
    const { run, calls } = setupVibe(['spent', 'fresh']);

    // The message shape a spent Mistral budget produced in a real run.
    const result = run({
      FAKE_VIBE_CODE: 'backend_error',
      FAKE_VIBE_MESSAGE: 'API error occurred: Status 402. Body: {"object":"error","message":"Plan exhausted.","type":"billing_plan_exhausted","code":"2303","raw_status_code":402}',
    });
    expect(result.status).toBe(0);
    expect(calls()).toEqual(['spent', 'fresh']);
  });

  it('does not move a vibe call on a failure that is not a usage limit', () => {
    const { run, calls } = setupVibe(['spent', 'fresh']);

    const result = run({ FAKE_VIBE_CODE: 'backend_error', FAKE_VIBE_MESSAGE: 'API error occurred: Status 500.' });
    expect(result.status).toBe(2);
    expect(calls()).toEqual(['spent']);
  });

  it('exits non-zero when vibe exits 0 with an unfinished export', () => {
    const { run, calls } = setupVibe(['fresh']);

    const result = run({ FAKE_VIBE_UNFINISHED: '1' });
    expect(result.status).toBe(1);
    expect(calls()).toEqual(['fresh']);
  });

  it('exits non-zero when vibe exits 0 without an export file', () => {
    const { run, calls } = setupVibe(['fresh']);

    const result = run({ FAKE_VIBE_NO_EXPORT: '1' });
    expect(result.status).toBe(1);
    expect(calls()).toEqual(['fresh']);
  });

  it('refuses a pooled vibe call without its own home', () => {
    const { root, run } = setupVibe(['fresh']);

    expect(run({ VIBE_HOME: '' }).status).toBe(2);
    const onPoolHome = run({ VIBE_HOME: join(root, 'pools', 'fresh') });
    expect(onPoolHome.status).toBe(2);
    expect(onPoolHome.stderr).toMatch(/disposable VIBE_HOME/);
  });

  it('exits with the run status when the refreshed sign-in cannot copy back to its pool', () => {
    const { root, run } = setupVibe(['fresh']);
    const poolHome = join(root, 'pools', 'fresh');
    chmodSync(poolHome, 0o555);

    try {
      const result = run();
      expect(result.status).toBe(0);
      expect(result.stdout).toBe('ok from fresh\n');
      expect(result.stderr).toMatch(/not copied back/);
    } finally {
      chmodSync(poolHome, 0o755);
    }
  });
});
