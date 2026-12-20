// ───────────────────────────────────────────────────────────────────
// MODULE: Usage Per Step Unit Tests
// ───────────────────────────────────────────────────────────────────

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '../../scripts/usage-per-step.cjs');
const tempDirs: string[] = [];

// A small export plus the session journal next to it, shaped like the Vibe
// output the script reads: usage totals and a step count in export.json, and
// per-step contextUsage records in session/journal.
function setup(options: { journal?: boolean; brokenExport?: boolean } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'usage-per-step-'));
  tempDirs.push(root);
  const out = join(root, 'out');
  mkdirSync(out, { recursive: true });
  if (options.brokenExport) {
    writeFileSync(join(out, 'export.json'), 'not json');
  } else {
    writeFileSync(join(out, 'export.json'), JSON.stringify({
      outcome: 'finished',
      session_id: 'session-1',
      steps: 4,
      usage: { input_tokens: 4000, output_tokens: 100, cached_input_tokens: 3000, total_tokens: 4100 },
    }));
  }
  if (options.journal) {
    const journal = join(out, 'session', 'journal');
    mkdirSync(journal, { recursive: true });
    const line = (inputTokens: number) => JSON.stringify({
      payload: { delta: [{ op: 'set_envelope', state: { session: { contextUsage: { inputTokens, cachedInputTokens: inputTokens - 10, outputTokens: 5, totalTokens: inputTokens + 5 } } } }] },
    });
    writeFileSync(join(journal, '0000000000000001.jsonl'), `${line(800)}\n${line(1200)}\nnot json\n`);
  }
  const run = (args: string[]) => spawnSync('node', [SCRIPT, ...args], { encoding: 'utf8' });
  return { root, out, run };
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('usage-per-step', () => {
  it('prints steps, totals and the average context per step from an export', () => {
    const { out, run } = setup();
    const result = run([`alpha=${out}`]);
    expect(result.status).toBe(0);
    const reports = JSON.parse(result.stdout);
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({
      executor: 'alpha',
      steps: 4,
      totalInputTokens: 4000,
      cachedInputTokens: 3000,
      outputTokens: 100,
      averageContextPerStepTokens: 1000,
      unknown: [],
    });
    expect(reports[0].journal.present).toBe(false);
  });

  it('cross-checks the export against the session journal next to it', () => {
    const { out, run } = setup({ journal: true });
    const result = run([out]);
    expect(result.status).toBe(0);
    const [report] = JSON.parse(result.stdout);
    expect(report.journal).toEqual({ present: true, samples: 2, averageInputTokensPerStep: 1000 });
  });

  it('reports UNKNOWN for an executor whose usage output it cannot read', () => {
    const { root, run } = setup({ brokenExport: true });
    const result = run([`broken=${join(root, 'out')}`, `absent=${join(root, 'nope')}`]);
    expect(result.status).toBe(0);
    const reports = JSON.parse(result.stdout);
    expect(reports).toHaveLength(2);
    for (const report of reports) {
      expect(report.steps).toBe('UNKNOWN');
      expect(report.totalInputTokens).toBe('UNKNOWN');
      expect(report.averageContextPerStepTokens).toBe('UNKNOWN');
      expect(report.unknown).toContain('totalInputTokens');
    }
  });

  it('exits 2 with usage when no input is named', () => {
    const { run } = setup();
    const result = run([]);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('usage:');
  });
});
