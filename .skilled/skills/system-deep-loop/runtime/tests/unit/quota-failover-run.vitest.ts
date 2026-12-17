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
