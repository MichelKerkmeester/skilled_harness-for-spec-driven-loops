// ───────────────────────────────────────────────────────────────────
// MODULE: Run Cost Budget Tests
// ───────────────────────────────────────────────────────────────────

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

import { openRunBudget } from '../../lib/deep-loop/run-cost-budget.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURE HELPERS
// ───────────────────────────────────────────────────────────────────

const temporaryRoots: string[] = [];

const here = dirname(fileURLToPath(import.meta.url));
const CLI_PATH = resolve(here, '..', '..', 'scripts', 'cost-budget.cjs');

interface CliResult {
  status: number | null;
  stdout: string;
  stderr: string;
}

function runCli(...args: string[]): CliResult {
  const result = spawnSync(process.execPath, [CLI_PATH, ...args], { encoding: 'utf8' });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

function cliOutput(result: CliResult): Record<string, unknown> {
  // A CLI that died before printing has to name stderr, or the case reads as a
  // bare parse error with no cause.
  try {
    return JSON.parse(result.stdout) as Record<string, unknown>;
  } catch {
    throw new Error(`the CLI printed no JSON: ${result.stdout} ${result.stderr}`);
  }
}

function temporaryRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'run-cost-budget-'));
  temporaryRoots.push(root);
  return root;
}

function writeAttemptLog(artifactDir: string, iteration: number, costUsd: number): string {
  const logDir = join(artifactDir, 'iterations');
  mkdirSync(logDir, { recursive: true });
  const logPath = join(logDir, `iteration-${String(iteration).padStart(3, '0')}.out`);
  writeFileSync(
    logPath,
    `${JSON.stringify({ type: 'step_finish', part: { cost: costUsd } })}\n`,
    'utf8',
  );
  return logPath;
}

function writeRotatedAttemptLog(artifactDir: string, iteration: number, costUsd: number): string {
  const logDir = join(artifactDir, 'iterations');
  mkdirSync(logDir, { recursive: true });
  const logPath = join(logDir, `iteration-${String(iteration).padStart(3, '0')}.1.out`);
  writeFileSync(
    logPath,
    `${JSON.stringify({ type: 'step_finish', part: { cost: costUsd } })}\n`,
    'utf8',
  );
  return logPath;
}

function writeAttemptLogText(artifactDir: string, logName: string, text: string): string {
  const logDir = join(artifactDir, 'iterations');
  mkdirSync(logDir, { recursive: true });
  const logPath = join(logDir, logName);
  writeFileSync(logPath, text, 'utf8');
  return logPath;
}

afterEach(() => {
  while (temporaryRoots.length > 0) {
    const root = temporaryRoots.pop();
    if (root) rmSync(root, { recursive: true, force: true });
  }
});

// ───────────────────────────────────────────────────────────────────
// 2. ADMISSION AND SETTLEMENT
// ───────────────────────────────────────────────────────────────────

describe('run cost budget', () => {
  it('admits an iteration while the cap has remaining cost', async () => {
    const budget = await openRunBudget(temporaryRoot(), 1);

    const first = await budget.admitIteration(1);
    expect(first.allowed).toBe(true);
    expect(first.reason).toBe('granted');
    expect(first.reservationId).toBe('admit-g1-i1');

    const settled = await budget.settleIteration(1, 0.4);
    expect(settled.status).toBe('settled');
    expect(settled.remainingCostUsd).toBeCloseTo(0.6, 6);

    const second = await budget.admitIteration(2);
    expect(second.allowed).toBe(true);
    expect(second.remainingCostUsd).toBeCloseTo(0.6, 6);
  });

  it('refuses the next admit when an iteration settles above the cap', async () => {
    const budget = await openRunBudget(temporaryRoot(), 1);
    await budget.admitIteration(1);

    const settled = await budget.settleIteration(1, 1.2);
    expect(settled.status).toBe('anomaly');
    expect(settled.budgetReason).toBe('actual_exceeds_reservation');

    const second = await budget.admitIteration(2);
    expect(second.allowed).toBe(false);
    expect(second.reason).toBe('maxCostReached');
    expect(second.costUnknown).toBe(false);
  });

  it('settles a null cost as unknown and blocks the next admit', async () => {
    const budget = await openRunBudget(temporaryRoot(), 1);
    await budget.admitIteration(1);

    const settled = await budget.settleIteration(1, null);
    expect(settled.status).toBe('unknown_usage');
    expect(settled.budgetReason).toBe('unknown_usage');
    expect(settled.costUsd).toBeNull();

    const second = await budget.admitIteration(2);
    expect(second.allowed).toBe(false);
    expect(second.reason).toBe('costUnknown');
    expect(second.costUnknown).toBe(true);
  });

  it('settles an exact zero cost as unknown and blocks the next admit', async () => {
    const budget = await openRunBudget(temporaryRoot(), 1);
    await budget.admitIteration(1);

    const settled = await budget.settleIteration(1, 0);
    expect(settled.status).toBe('unknown_usage');
    expect(settled.budgetReason).toBe('unknown_usage');
    expect(settled.costUsd).toBeNull();

    const second = await budget.admitIteration(2);
    expect(second.allowed).toBe(false);
    expect(second.reason).toBe('costUnknown');
    expect(second.costUnknown).toBe(true);
  });

  it('refuses the next admit when a settle lands exactly on the cap', async () => {
    const budget = await openRunBudget(temporaryRoot(), 1);
    await budget.admitIteration(1);

    const settled = await budget.settleIteration(1, 1);
    expect(settled.status).toBe('settled');
    expect(settled.remainingCostUsd).toBe(0);

    const second = await budget.admitIteration(2);
    expect(second.allowed).toBe(false);
    expect(second.reason).toBe('maxCostReached');
    expect(second.costUnknown).toBe(false);
  });

  it('refuses a cap change after the ledger opened', async () => {
    const artifactDir = temporaryRoot();
    const budget = await openRunBudget(artifactDir, 1);
    await budget.admitIteration(1);

    await expect(openRunBudget(artifactDir, 2)).rejects.toThrow(/restart the run/);
  });

  // ─────────────────────────────────────────────────────────────────
  // 3. REOPENED RUNS
  // ─────────────────────────────────────────────────────────────────

  it('settles a stale reservation from the live and rotated logs on reopen', async () => {
    const artifactDir = temporaryRoot();
    const first = await openRunBudget(artifactDir, 1);
    expect((await first.admitIteration(1)).allowed).toBe(true);
    writeAttemptLog(artifactDir, 1, 0.2);
    writeRotatedAttemptLog(artifactDir, 1, 0.1);

    const reopened = await openRunBudget(artifactDir, 1);
    const second = await reopened.admitIteration(2);

    expect(second.allowed).toBe(true);
    expect(second.remainingCostUsd).toBeCloseTo(0.7, 6);
  });

  it('denies a reopened run with costUnknown when the stale log shows no cost', async () => {
    const artifactDir = temporaryRoot();
    const first = await openRunBudget(artifactDir, 1);
    expect((await first.admitIteration(1)).allowed).toBe(true);

    const reopened = await openRunBudget(artifactDir, 1);
    const second = await reopened.admitIteration(2);

    expect(second.allowed).toBe(false);
    expect(second.reason).toBe('costUnknown');
    expect(second.costUnknown).toBe(true);
  });

  it('replays a reopened admit of the same iteration without a second reservation', async () => {
    const artifactDir = temporaryRoot();
    const first = await openRunBudget(artifactDir, 1);
    const admitted = await first.admitIteration(1);
    expect(admitted.allowed).toBe(true);

    const reopened = await openRunBudget(artifactDir, 1);
    const replayed = await reopened.admitIteration(1);

    expect(replayed.allowed).toBe(true);
    expect(replayed.isIdempotent).toBe(true);
    expect(replayed.reservationId).toBe(admitted.reservationId);
  });

  // ─────────────────────────────────────────────────────────────────
  // 4. PERFORMANCE
  // ─────────────────────────────────────────────────────────────────

  it('finishes every admit and settle of a 50-iteration run under two seconds', async () => {
    const budget = await openRunBudget(temporaryRoot(), 10);
    const loopStarted = performance.now();

    for (let iteration = 1; iteration <= 50; iteration += 1) {
      const admitStarted = performance.now();
      const admitted = await budget.admitIteration(iteration);
      const admitElapsed = performance.now() - admitStarted;

      const settleStarted = performance.now();
      const settled = await budget.settleIteration(iteration, 0.01);
      const settleElapsed = performance.now() - settleStarted;

      expect(admitted.allowed).toBe(true);
      expect(settled.status).toBe('settled');
      expect(admitElapsed).toBeLessThan(2000);
      expect(settleElapsed).toBeLessThan(2000);
    }

    // A run's every call re-verifies the whole cost ledger before it answers, so
    // a call costs about 12 ms on an empty ledger and about 690 ms once fifty
    // iterations have settled: this loop measures 28 s. The bound below is set
    // near three times that, so it catches a run that doubles or worse without
    // failing on a busy host. A bound in single-digit seconds needs admit and
    // settle to stop re-verifying history, which is the ledger's own work.
    const loopElapsed = performance.now() - loopStarted;
    expect(loopElapsed).toBeLessThan(90_000);
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. CLI
// ───────────────────────────────────────────────────────────────────

describe('cost budget CLI', () => {
  it('settles the live and the rotated attempt of one iteration', () => {
    const artifactDir = temporaryRoot();
    writeRotatedAttemptLog(artifactDir, 1, 0.2);
    writeAttemptLog(artifactDir, 1, 0.4);

    const admitted = runCli(
      'admit',
      '--artifact-dir', artifactDir,
      '--max-cost-usd', '1',
      '--iteration', '1',
    );
    expect(admitted.status).toBe(0);
    expect(cliOutput(admitted).allowed).toBe(true);

    const settled = runCli(
      'settle',
      '--artifact-dir', artifactDir,
      '--max-cost-usd', '1',
      '--iteration', '1',
    );
    expect(settled.status).toBe(0);
    const output = cliOutput(settled);
    // 0.6 is the second attempt's 0.4 on top of the first attempt's 0.2, so an
    // earlier attempt rotated out of the live log is still counted.
    expect(output.costUsd).toBeCloseTo(0.6, 6);
    expect(output.remainingCostUsd).toBeCloseTo(0.4, 6);
    expect(output.costUnknown).toBe(false);
  }, 60_000);

  it('settles the cumulative result total of a claude stream log', () => {
    const artifactDir = temporaryRoot();
    writeAttemptLogText(
      artifactDir,
      'iteration-001.out',
      `${JSON.stringify({ type: 'result', total_cost_usd: 0.35 })}\n`,
    );

    const admitted = runCli(
      'admit',
      '--artifact-dir', artifactDir,
      '--max-cost-usd', '1',
      '--iteration', '1',
    );
    expect(admitted.status).toBe(0);

    const settled = runCli(
      'settle',
      '--artifact-dir', artifactDir,
      '--max-cost-usd', '1',
      '--iteration', '1',
    );
    expect(settled.status).toBe(0);
    const output = cliOutput(settled);
    // A claude stream reports one running total, so the last result event is the
    // attempt's whole spend and is never added on top of it.
    expect(output.costUsd).toBeCloseTo(0.35, 6);
    expect(output.costUnknown).toBe(false);
  }, 60_000);

  it('settles a log with no cost record as unknown', () => {
    const artifactDir = temporaryRoot();
    writeAttemptLogText(artifactDir, 'iteration-001.out', `${JSON.stringify({ type: 'step_start' })}\n`);

    const admitted = runCli(
      'admit',
      '--artifact-dir', artifactDir,
      '--max-cost-usd', '1',
      '--iteration', '1',
    );
    expect(admitted.status).toBe(0);

    const settled = runCli(
      'settle',
      '--artifact-dir', artifactDir,
      '--max-cost-usd', '1',
      '--iteration', '1',
    );
    expect(settled.status).toBe(0);
    const output = cliOutput(settled);
    expect(output.status).toBe('unknown_usage');
    expect(output.costUsd).toBeNull();
    expect(output.costUnknown).toBe(true);
  }, 60_000);

  it('refuses an unknown flag and a non-numeric cap with exit two', () => {
    const artifactDir = temporaryRoot();

    const unknownFlag = runCli(
      'admit',
      '--artifact-dir', artifactDir,
      '--max-cost-usd', '1',
      '--iteration', '1',
      '--bogus', '1',
    );
    expect(unknownFlag.status).toBe(2);
    expect(unknownFlag.stdout).toBe('');

    const nonNumericCap = runCli(
      'admit',
      '--artifact-dir', artifactDir,
      '--max-cost-usd', 'lots',
      '--iteration', '1',
    );
    expect(nonNumericCap.status).toBe(2);
    expect(nonNumericCap.stderr).toContain('--max-cost-usd');
  }, 60_000);
});
