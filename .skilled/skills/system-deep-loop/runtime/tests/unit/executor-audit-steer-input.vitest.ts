// ───────────────────────────────────────────────────────────────────
// MODULE: Executor Audit Kept-Open Input Tests
// ───────────────────────────────────────────────────────────────────
//
// A caller that must add lines to a working child opts into keeping its stdin
// open. The first input still lands at spawn, later writes go through the
// writer handed over at spawn, and a write after the child ended answers
// false. Without the opt-in the stdin end at spawn is unchanged.

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
  const dir = mkdtempSync(join(tmpdir(), 'executor-steer-input-'));
  dirs.push(dir);
  return dir;
}

function codexExecutor(): ExecutorConfig {
  return { kind: 'cli-codex', model: 'gpt-5.5', reasoningEffort: 'high', serviceTier: null, sandboxMode: null, timeoutSeconds: 900 } as ExecutorConfig;
}

/** A child that answers with every stdin line it read, once its input ends. */
const ECHO_SCRIPT = [
  "let text = '';",
  "process.stdin.setEncoding('utf8');",
  "process.stdin.on('data', (chunk) => { text += chunk; });",
  "process.stdin.on('end', () => { process.stdout.write('got:' + text.split('\\n').filter(Boolean).join(',')); });",
].join('\n');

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

describe('the async audited runner with kept-open input', () => {
  it('holds stdin open for a later write when the flag is set', async () => {
    const dir = temp();
    const stdoutLogPath = join(dir, 'stdout.log');
    const writes: boolean[] = [];
    let readyCalls = 0;
    await runAuditedExecutorCommandAsync({
      ...base(dir, ECHO_SCRIPT),
      input: 'first\n',
      stdoutLogPath,
      echoStdout: false,
      keepInputOpen: true,
      onInputReady: (io) => {
        readyCalls += 1;
        setTimeout(() => {
          writes.push(io.write('second\n'));
          io.close();
        }, 50);
      },
    });
    expect(readyCalls).toBe(1);
    expect(writes).toEqual([true]);
    expect(readFileSync(stdoutLogPath, 'utf8')).toBe('got:first,second');
  });

  it('ends stdin at spawn and never offers the writer by default', async () => {
    const dir = temp();
    const stdoutLogPath = join(dir, 'stdout.log');
    let readyCalls = 0;
    await runAuditedExecutorCommandAsync({
      ...base(dir, ECHO_SCRIPT),
      input: 'first\n',
      stdoutLogPath,
      echoStdout: false,
      onInputReady: () => {
        readyCalls += 1;
      },
    });
    expect(readyCalls).toBe(0);
    expect(readFileSync(stdoutLogPath, 'utf8')).toBe('got:first');
  });

  it('ends stdin when the flag is set without a writer callback', async () => {
    const dir = temp();
    const stdoutLogPath = join(dir, 'stdout.log');
    await runAuditedExecutorCommandAsync({
      ...base(dir, ECHO_SCRIPT),
      input: 'first\n',
      stdoutLogPath,
      echoStdout: false,
      keepInputOpen: true,
    });
    expect(readFileSync(stdoutLogPath, 'utf8')).toBe('got:first');
  });

  it('ends stdin when the writer callback throws', async () => {
    const dir = temp();
    const stdoutLogPath = join(dir, 'stdout.log');
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    await runAuditedExecutorCommandAsync({
      ...base(dir, ECHO_SCRIPT),
      input: 'first\n',
      stdoutLogPath,
      echoStdout: false,
      keepInputOpen: true,
      onInputReady: () => {
        throw new Error('no writer kept');
      },
    });
    expect(readFileSync(stdoutLogPath, 'utf8')).toBe('got:first');
  });

  it('answers false for a write after the child has ended', async () => {
    const dir = temp();
    const writes: boolean[] = [];
    await runAuditedExecutorCommandAsync({
      ...base(dir, 'process.exit(0)'),
      input: 'first\n',
      stdoutLogPath: join(dir, 'stdout.log'),
      echoStdout: false,
      keepInputOpen: true,
      onInputReady: (io) => {
        setTimeout(() => {
          writes.push(io.write('late\n'));
          io.close();
        }, 300);
      },
    });
    const until = Date.now() + 10_000;
    while (writes.length === 0 && Date.now() < until) await new Promise((resolve) => setTimeout(resolve, 50));
    expect(writes).toEqual([false]);
  });
});
