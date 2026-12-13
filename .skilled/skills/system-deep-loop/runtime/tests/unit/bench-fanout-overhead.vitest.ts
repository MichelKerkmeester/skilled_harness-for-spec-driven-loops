// ───────────────────────────────────────────────────────────────────
// MODULE: Fan-Out Overhead Benchmark Tests
// ───────────────────────────────────────────────────────────────────

import { spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { createHermeticEnv, runtimeRoot, type HermeticEnv } from '../helpers/spawn-cjs';

const benchScript = resolve(runtimeRoot, 'scripts', 'bench-fanout-overhead.cjs');

type CostField = {
  value: number | null;
  label: string;
};

type RunSample = {
  run: number;
  wall_ms: number;
  lineage_duration_ms: number | null;
  containment_git_contention_count: number;
  provider_cost_usd: CostField;
};

type ValuesSummary = {
  median: number | null;
  min: number | null;
  max: number | null;
  spread: number | null;
};

type WidthReport = {
  width: number;
  baseline: boolean;
  runs: RunSample[];
  wall_ms: ValuesSummary;
  lineage_duration_ms: ValuesSummary;
  overhead_ratio: number | null;
  containment_git_contention_count: number;
  provider_cost_usd: CostField;
};

type Report = {
  schemaVersion: number;
  evidenceClass: string;
  generatedAt: string;
  gitCommit: string | null;
  stubLatencyMs: number;
  runsPerWidth: number;
  widths: WidthReport[];
};

const hermeticEnvs: HermeticEnv[] = [];

function makeHermeticEnv(): HermeticEnv {
  const env = createHermeticEnv('bench-fanout-overhead');
  hermeticEnvs.push(env);
  return env;
}

function runBench(env: HermeticEnv, args: string[]): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [benchScript, ...args], {
    cwd: env.tmpDir,
    env: env.env,
    encoding: 'utf8',
    timeout: 120_000,
  });
}

// The script creates its temp root under os.tmpdir(), which the hermetic env points at
// env.tmpDir, so any root left behind shows up there.
function benchTempRoots(env: HermeticEnv): string[] {
  return readdirSync(env.tmpDir).filter((entry) => entry.startsWith('bench-fanout-overhead-'));
}

afterAll(() => {
  while (hermeticEnvs.length > 0) hermeticEnvs.pop()?.cleanup();
});

describe('bench-fanout-overhead.cjs', () => {
  it('runs the width 1 baseline then two stub lineages and writes the report', () => {
    const env = makeHermeticEnv();
    const outPath = join(env.tmpDir, 'overhead-report.json');

    const result = runBench(env, [
      '--widths', '2',
      '--runs', '1',
      '--stub-latency-ms', '60',
      '--out', outPath,
    ]);

    expect(result.status, result.stderr).toBe(0);
    const report = JSON.parse(readFileSync(outPath, 'utf8')) as Report;
    expect(report.evidenceClass).toBe('fake-executor');
    expect(report.runsPerWidth).toBe(1);
    expect(report.stubLatencyMs).toBe(60);
    expect(report.gitCommit).toMatch(/^[0-9a-f]{40}$/);
    expect(report.widths.map((width) => width.width)).toEqual([1, 2]);

    const baseline = report.widths[0];
    const twoLineages = report.widths[1];
    expect(baseline.baseline).toBe(true);
    expect(baseline.runs).toHaveLength(1);
    expect(twoLineages.runs).toHaveLength(1);
    expect(twoLineages.runs[0].lineage_duration_ms).toBeGreaterThanOrEqual(60);
    expect(Number.isFinite(twoLineages.overhead_ratio)).toBe(true);
    expect(Number.isInteger(twoLineages.containment_git_contention_count)).toBe(true);
    expect(twoLineages.provider_cost_usd).toEqual({ value: null, label: 'unknown' });
    expect(twoLineages.runs[0].provider_cost_usd).toEqual({ value: null, label: 'unknown' });
    expect(benchTempRoots(env)).toEqual([]);
  });

  it('refuses width 9 with the fan-out schema error', () => {
    const env = makeHermeticEnv();
    const outPath = join(env.tmpDir, 'refused-width.json');

    const result = runBench(env, ['--widths', '9', '--out', outPath]);

    expect(result.status).toBe(2);
    expect(result.stderr).toContain('concurrency: Too big: expected number to be <=8');
    expect(existsSync(outPath)).toBe(false);
  });

  it('refuses a run whose PATH does not lead with the stub directory', () => {
    const env = makeHermeticEnv();
    const firstOnPath = join(env.tmpDir, 'first-on-path');
    mkdirSync(firstOnPath, { recursive: true });
    const outPath = join(env.tmpDir, 'refused-path.json');

    const result = runBench(env, [
      '--widths', '2',
      '--runs', '1',
      '--stub-latency-ms', '40',
      '--extra-path-first', firstOnPath,
      '--out', outPath,
    ]);

    expect(result.status).toBe(2);
    expect(result.stderr).toContain('first PATH entry');
    expect(result.stderr).toContain('stub executor directory');
    expect(existsSync(outPath)).toBe(false);
    expect(benchTempRoots(env)).toEqual([]);
  });

  it('keeps the temp root and the report written into it when --keep-temp is passed', () => {
    const env = makeHermeticEnv();

    const result = runBench(env, [
      '--widths', '1',
      '--runs', '1',
      '--stub-latency-ms', '20',
      '--keep-temp',
    ]);

    expect(result.status, result.stderr).toBe(0);
    const roots = benchTempRoots(env);
    expect(roots).toHaveLength(1);
    expect(existsSync(join(env.tmpDir, roots[0], 'stub-bin'))).toBe(true);
    const reportPath = join(env.tmpDir, roots[0], 'fanout-overhead-report.json');
    const report = JSON.parse(readFileSync(reportPath, 'utf8')) as Report;
    expect(report.evidenceClass).toBe('fake-executor');
    expect(report.widths.map((width) => width.width)).toEqual([1]);
  });
});
