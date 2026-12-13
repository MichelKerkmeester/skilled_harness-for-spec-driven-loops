// ───────────────────────────────────────────────────────────────────
// MODULE: Run Reproduction Tests
// ───────────────────────────────────────────────────────────────────
//
// Proves a reproduction is only ever evidence: the command runs in a copy of the
// review target under the artifact directory, even when that directory sits
// inside the target, a matching exit is reproduced and a different one is not
// reproduced, a command that never exits is not run, a working directory outside
// the scratch root is refused, and no run changes the live tree it copied from.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = resolve(import.meta.dirname, '..', '..', 'scripts', 'run-reproduction.cjs');

type ReproductionStatus = 'reproduced' | 'not-reproduced' | 'not-run';

type ReproductionPayload = {
  status: string;
  findingId: string;
  reproductionStatus: ReproductionStatus;
  reproductionObservedExit: number | null;
  reproductionTail: string;
  reason?: string;
};

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop() as string, { recursive: true, force: true });
  }
});

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'dlr-run-reproduction-'));
  tempDirs.push(dir);
  return dir;
}

// The live tree is a small stand-in for the review target, with one sentinel the
// tests can hash to prove no reproduction wrote through to it.
function makeFixture(): { target: string; artifactDir: string; sentinel: string } {
  const root = tempDir();
  const target = join(root, 'live-tree');
  mkdirSync(target, { recursive: true });
  writeFileSync(join(target, 'sentinel.txt'), 'live tree\n', 'utf8');
  writeFileSync(join(target, 'package.json'), '{"name":"repro-target"}\n', 'utf8');
  return { target, artifactDir: join(root, 'artifacts'), sentinel: join(target, 'sentinel.txt') };
}

function hashFile(filePath: string): string {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function runRunner(args: string[]): { status: number | null; payload: ReproductionPayload } {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: resolve(import.meta.dirname, '..', '..'),
    encoding: 'utf8',
  });
  return { status: result.status, payload: JSON.parse(result.stdout ?? '') as ReproductionPayload };
}

function runArgs(
  fixture: ReturnType<typeof makeFixture>,
  overrides: { command: string; expectedExit: string; timeoutMs?: string; cwd?: string },
): string[] {
  const args = [
    '--artifact-dir', fixture.artifactDir,
    '--finding-id', 'f1',
    '--target', fixture.target,
    '--command', overrides.command,
    '--expected-exit', overrides.expectedExit,
  ];
  if (overrides.timeoutMs !== undefined) args.push('--timeout-ms', overrides.timeoutMs);
  if (overrides.cwd !== undefined) args.push('--cwd', overrides.cwd);
  return args;
}

describe('run-reproduction', () => {
  it('records a claim as reproduced when the observed exit equals the expected one', () => {
    const fixture = makeFixture();

    const run = runRunner(runArgs(fixture, { command: 'node -e "process.exit(1)"', expectedExit: '1' }));

    expect(run.status).toBe(0);
    expect(run.payload).toMatchObject({
      status: 'ok',
      findingId: 'f1',
      reproductionStatus: 'reproduced',
      reproductionObservedExit: 1,
    });
    expect(existsSync(join(fixture.artifactDir, 'repro', 'f1', 'sentinel.txt'))).toBe(true);
  });

  it('runs a reproduction when the artifact directory sits inside the target', () => {
    const fixture = makeFixture();
    const artifactDir = join(fixture.target, 'artifacts');

    const run = runRunner(runArgs({ ...fixture, artifactDir }, {
      command: 'printf ran > marker.txt; exit 1',
      expectedExit: '1',
    }));

    expect(run.status).toBe(0);
    expect(run.payload).toMatchObject({
      reproductionStatus: 'reproduced',
      reproductionObservedExit: 1,
    });
    expect(readFileSync(join(artifactDir, 'repro', 'f1', 'marker.txt'), 'utf8')).toBe('ran');
    expect(existsSync(join(artifactDir, 'repro', 'f1', 'sentinel.txt'))).toBe(true);
    expect(existsSync(join(artifactDir, 'repro', 'f1', 'artifacts'))).toBe(false);
    expect(existsSync(join(fixture.target, 'marker.txt'))).toBe(false);
  });

  it('records a claim as not reproduced when the observed exit differs', () => {
    const fixture = makeFixture();

    const run = runRunner(runArgs(fixture, { command: 'node -e "process.exit(0)"', expectedExit: '1' }));

    expect(run.status).toBe(0);
    expect(run.payload).toMatchObject({
      reproductionStatus: 'not-reproduced',
      reproductionObservedExit: 0,
    });
  });

  it('records a command that outlives the timeout as not run', () => {
    const fixture = makeFixture();

    const run = runRunner(runArgs(fixture, {
      command: 'while true; do :; done',
      expectedExit: '0',
      timeoutMs: '100',
    }));

    expect(run.status).toBe(0);
    expect(run.payload).toMatchObject({
      reproductionStatus: 'not-run',
      reproductionObservedExit: null,
      reason: 'reproduction-timeout',
    });
  });

  it('refuses a working directory outside the scratch root without copying or running', () => {
    const fixture = makeFixture();

    const run = runRunner(runArgs(fixture, {
      command: 'node -e "process.exit(0)"',
      expectedExit: '0',
      cwd: fixture.target,
    }));

    expect(run.status).toBe(0);
    expect(run.payload).toMatchObject({
      reproductionStatus: 'not-run',
      reproductionObservedExit: null,
      reason: 'working-directory-outside-scratch-root',
    });
    expect(existsSync(join(fixture.artifactDir, 'repro', 'f1'))).toBe(false);
  });

  it('leaves a sentinel in the live tree unchanged and writes only inside the scratch copy', () => {
    const fixture = makeFixture();
    const before = hashFile(fixture.sentinel);

    const run = runRunner(runArgs(fixture, {
      command: 'printf changed > sentinel.txt',
      expectedExit: '1',
    }));

    expect(run.payload).toMatchObject({
      reproductionStatus: 'not-reproduced',
      reproductionObservedExit: 0,
    });
    expect(hashFile(fixture.sentinel)).toBe(before);
    expect(readFileSync(join(fixture.artifactDir, 'repro', 'f1', 'sentinel.txt'), 'utf8')).toBe('changed');
  });
});
