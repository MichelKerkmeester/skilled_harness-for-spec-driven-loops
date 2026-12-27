// ───────────────────────────────────────────────────────────────────
// MODULE: Executor Audit Async Parity Tests
// ───────────────────────────────────────────────────────────────────
//
// The asynchronous runner owns its child's process group and leaves the
// event loop free, so a caller that needs a heartbeat during a dispatch uses
// it. It must then give that caller everything the blocking runner gives:
// stdout in a file, the stdout and stderr sinks, the caller's environment
// keys behind the same gate, the completion check and the unavailable marker.

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { CLI_DISPATCH_STACK_ENV, runAuditedExecutorCommandAsync } from '../../lib/deep-loop/executor-audit.js';

import type { ExecutorConfig } from '../../lib/deep-loop/executor-config.js';

const dirs: string[] = [];

afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function temp(): string {
  const dir = mkdtempSync(join(tmpdir(), 'executor-async-parity-'));
  dirs.push(dir);
  return dir;
}

function codexExecutor(): ExecutorConfig {
  return { kind: 'cli-codex', model: 'gpt-5.5', reasoningEffort: 'high', serviceTier: null, sandboxMode: null, timeoutSeconds: 900 } as ExecutorConfig;
}

function base(dir: string, script: string) {
  writeFileSync(join(dir, 'state.jsonl'), '{"type":"event","event":"start"}\n', { flag: 'a' });
  return {
    command: process.execPath,
    args: ['-e', script],
    cwd: dir,
    timeoutSeconds: 20,
    stateLogPath: join(dir, 'state.jsonl'),
    executor: codexExecutor(),
    iteration: 1,
    guardContext: { env: { PATH: process.env.PATH, [CLI_DISPATCH_STACK_ENV]: '' }, ancestryCmdlines: [], statePaths: [] },
  };
}

function lastRow(dir: string): Record<string, unknown> | null {
  let text = '';
  try {
    text = readFileSync(join(dir, 'state.jsonl'), 'utf8');
  } catch {
    return null;
  }
  const lines = text.trimEnd().split('\n').filter(Boolean);
  return lines.length === 0 ? null : (JSON.parse(lines.at(-1) as string) as Record<string, unknown>);
}

describe('async audited runner parity', () => {
  it('writes stdout to the named file and hands both streams to the sinks, echoing neither', async () => {
    const dir = temp();
    const stdoutLogPath = join(dir, 'out', 'stdout.log');
    const seen: { stdout: string[]; stderr: string[] } = { stdout: [], stderr: [] };
    const written = vi.spyOn(process.stderr, 'write');
    await runAuditedExecutorCommandAsync({
      ...base(dir, "process.stdout.write('hello out\\n'); process.stderr.write('hello err\\n')"),
      stdoutLogPath,
      echoStdout: false,
      onStdout: (text) => seen.stdout.push(text),
      onStderr: (text) => seen.stderr.push(text),
    });
    expect(readFileSync(stdoutLogPath, 'utf8')).toBe('hello out\n');
    expect(seen).toEqual({ stdout: ['hello out\n'], stderr: ['hello err\n'] });
    expect(written.mock.calls.map((call) => String(call[0])).join('')).not.toContain('hello err');
  });

  it('passes the caller environment keys to the child and refuses a key outside the gate', async () => {
    const dir = temp();
    const stdoutLogPath = join(dir, 'stdout.log');
    await runAuditedExecutorCommandAsync({
      ...base(dir, 'process.stdout.write(String(process.env.UTCP_CONFIG_FILE))'),
      stdoutLogPath,
      echoStdout: false,
      dispatchEnv: { UTCP_CONFIG_FILE: '/run/utcp.json' },
      dispatchEnvKeys: ['UTCP_CONFIG_FILE'],
    });
    expect(readFileSync(stdoutLogPath, 'utf8')).toBe('/run/utcp.json');
    await expect(
      runAuditedExecutorCommandAsync({ ...base(dir, ''), dispatchEnv: { PATH: '/tmp' }, dispatchEnvKeys: ['UTCP_CONFIG_FILE'] }),
    ).rejects.toThrow('dispatchEnv key PATH is not allowed for cli-codex');
  });

  it('passes a caller git config that says exactly core.sparseCheckout=true and nothing else', async () => {
    const dir = temp();
    const stdoutLogPath = join(dir, 'stdout.log');
    const script = "process.stdout.write([process.env.GIT_CONFIG_COUNT, process.env.GIT_CONFIG_KEY_0, process.env.GIT_CONFIG_VALUE_0].join('|'))";
    await runAuditedExecutorCommandAsync({
      ...base(dir, script),
      stdoutLogPath,
      echoStdout: false,
      dispatchEnv: { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.sparseCheckout', GIT_CONFIG_VALUE_0: 'true' },
      dispatchEnvKeys: ['GIT_CONFIG_COUNT', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0'],
    });
    expect(readFileSync(stdoutLogPath, 'utf8')).toBe('1|core.sparseCheckout|true');
  });

  it('refuses every other caller git config, parameters included', async () => {
    const dir = temp();
    const refused: Array<{ env: Record<string, string>; keys: string[] }> = [
      // Parameters carry any setting, and some settings name a program to run.
      { env: { GIT_CONFIG_PARAMETERS: "'core.hooksPath=/tmp/hook'" }, keys: ['GIT_CONFIG_PARAMETERS'] },
      { env: { GIT_CONFIG_GLOBAL: '/tmp/config' }, keys: ['GIT_CONFIG_GLOBAL'] },
      { env: { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.hooksPath', GIT_CONFIG_VALUE_0: '/tmp/hook' }, keys: ['GIT_CONFIG_COUNT', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0'] },
      { env: { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.sparseCheckout', GIT_CONFIG_VALUE_0: 'false' }, keys: ['GIT_CONFIG_COUNT', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0'] },
      {
        env: { GIT_CONFIG_COUNT: '2', GIT_CONFIG_KEY_0: 'core.sparseCheckout', GIT_CONFIG_VALUE_0: 'true', GIT_CONFIG_KEY_1: 'user.name', GIT_CONFIG_VALUE_1: 'x' },
        keys: ['GIT_CONFIG_COUNT', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0', 'GIT_CONFIG_KEY_1', 'GIT_CONFIG_VALUE_1'],
      },
      { env: { GIT_CONFIG_COUNT: '1' }, keys: ['GIT_CONFIG_COUNT'] },
      { env: { GIT_CONFIG_COUNT: '01', GIT_CONFIG_KEY_0: 'core.sparseCheckout', GIT_CONFIG_VALUE_0: 'true' }, keys: ['GIT_CONFIG_COUNT', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0'] },
    ];
    for (const { env, keys } of refused) {
      await expect(
        runAuditedExecutorCommandAsync({ ...base(dir, ''), echoStdout: false, dispatchEnv: env, dispatchEnvKeys: keys }),
      ).rejects.toThrow(/GIT_CONFIG|git config|caller-named/);
    }
  });

  it('leaves git config carried from elsewhere to the kind filter and the passthrough, untouched', async () => {
    const dir = temp();
    const sparse = {
      dispatchEnv: { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.sparseCheckout', GIT_CONFIG_VALUE_0: 'true' },
      dispatchEnvKeys: ['GIT_CONFIG_COUNT', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0'],
    };
    const script = "process.stdout.write([process.env.GIT_CONFIG_COUNT, process.env.GIT_CONFIG_KEY_0, process.env.GIT_CONFIG_KEY_1].join('|'))";
    // A CLI kind drops inherited git config at its filter, as before, and the caller sparse setting still lands.
    const cliDir = join(dir, 'cli');
    mkdirSync(cliDir, { recursive: true });
    const cliOut = join(cliDir, 'stdout.log');
    await runAuditedExecutorCommandAsync({
      ...base(cliDir, script),
      stdoutLogPath: cliOut,
      echoStdout: false,
      ...sparse,
      guardContext: {
        env: {
          PATH: process.env.PATH,
          GIT_CONFIG_COUNT: '1',
          GIT_CONFIG_KEY_0: 'user.name',
          GIT_CONFIG_VALUE_0: 'Inherited',
        },
        ancestryCmdlines: [],
        statePaths: [],
      },
    });
    expect(readFileSync(cliOut, 'utf8')).toBe('1|core.sparseCheckout|');
    // The native kind passes the parent environment through, so an inherited entry beyond the
    // caller count still stands in the child's environment, neither stripped nor named by the caller.
    const nativeDir = join(dir, 'native');
    mkdirSync(nativeDir, { recursive: true });
    const nativeOut = join(nativeDir, 'stdout.log');
    await runAuditedExecutorCommandAsync({
      command: process.execPath,
      args: ['-e', script],
      cwd: nativeDir,
      timeoutSeconds: 20,
      stateLogPath: join(nativeDir, 'state.jsonl'),
      executor: { kind: 'native', model: null, reasoningEffort: null, serviceTier: null, sandboxMode: null, timeoutSeconds: 20 } as ExecutorConfig,
      iteration: 1,
      stdoutLogPath: nativeOut,
      echoStdout: false,
      ...sparse,
      guardContext: {
        env: {
          PATH: process.env.PATH,
          GIT_CONFIG_COUNT: '2',
          GIT_CONFIG_KEY_0: 'user.name',
          GIT_CONFIG_VALUE_0: 'Inherited',
          GIT_CONFIG_KEY_1: 'core.hooksPath',
          GIT_CONFIG_VALUE_1: '/tmp/hook',
        },
        ancestryCmdlines: [],
        statePaths: [],
      },
    });
    expect(readFileSync(nativeOut, 'utf8')).toBe('1|core.sparseCheckout|core.hooksPath');
  });

  it('records a clean exit the completion check rejects as a crash', async () => {
    const dir = temp();
    await runAuditedExecutorCommandAsync({
      ...base(dir, "process.stdout.write('plugin failed to load')"),
      echoStdout: false,
      completionCheck: (_exit, stdout) => (stdout.includes('plugin failed') ? 'plugin did not load' : null),
    });
    expect(lastRow(dir)).toMatchObject({ event: 'dispatch_failure', reason: 'crash', detail: 'plugin did not load' });
  });

  it('marks provider quota output as executor unavailable', { timeout: 30_000 }, async () => {
    const dir = temp();
    await runAuditedExecutorCommandAsync({
      ...base(dir, "process.stderr.write('resource_exhausted'); process.exit(1)"),
      echoStdout: false,
      onStderr: () => {},
    });
    expect(lastRow(dir)).toMatchObject({ event: 'dispatch_failure', executorUnavailable: true, matchedMarker: 'resource_exhausted' });
  });

  it('still kills a grandchild that ignores SIGTERM when the leader itself died on SIGTERM', { timeout: 30_000 }, async () => {
    const dir = temp();
    const pids = join(dir, 'pids.json');
    const script = [
      "const { spawn } = require('node:child_process');",
      "const { writeFileSync } = require('node:fs');",
      "const grandchild = spawn(process.execPath, ['-e', \"process.on('SIGTERM', () => {}); setInterval(() => {}, 1000);\"], { stdio: 'ignore' });",
      `writeFileSync(${JSON.stringify(pids)}, JSON.stringify({ grandchild: grandchild.pid }));`,
      'setInterval(() => {}, 1000);',
    ].join('\n');
    await runAuditedExecutorCommandAsync({ ...base(dir, script), timeoutSeconds: 1, timeoutGraceMs: 300, echoStdout: false, onStderr: () => {} });
    const { grandchild } = JSON.parse(readFileSync(pids, 'utf8')) as { grandchild: number };
    let alive = true;
    for (let attempt = 0; attempt < 40 && alive; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      try {
        process.kill(grandchild, 0);
      } catch {
        alive = false;
      }
    }
    if (alive) process.kill(grandchild, 'SIGKILL');
    expect(alive).toBe(false);
  });
});
