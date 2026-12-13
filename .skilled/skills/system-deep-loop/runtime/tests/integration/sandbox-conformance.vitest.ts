// ───────────────────────────────────────────────────────────────────
// MODULE: Sandbox Conformance Probe Live Integration
// ───────────────────────────────────────────────────────────────────
//
// The judge is pinned without a CLI, but only a real executor can say whether its sandbox
// claim holds. One probe run costs a model call per mode and minutes of wall time, so this
// file stays skipped unless DEEP_LOOP_SANDBOX_PROBE=1 asks for it.

import {
  accessSync,
  constants,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
  EXECUTOR_ADAPTER_CAPABILITIES,
  EXECUTOR_KINDS,
} from '../../lib/deep-loop/executor-config.js';
import type { ExecutorKind } from '../../lib/deep-loop/executor-config.js';

interface ProbeRow {
  kind: string;
  mode: string;
  verdict: string;
}

interface ProbeReport {
  kinds: string[];
  modes: string[];
  counts: Record<string, number>;
  rows: ProbeRow[];
}

const nodeRequire = createRequire(import.meta.url);

const { main: runProbe } = nodeRequire('../../scripts/sandbox-conformance.cjs') as {
  main: (argv: string[]) => Promise<number>;
};

const CONFINING_MODES = ['read-only', 'workspace-write'];
// Every verdict the probe can report. A mismatch is a finding about the executor, not a
// failure of this test, so the row only has to carry one of them.
const ALLOWED_VERDICTS = ['conforms', 'mismatch', 'inconclusive', 'skipped'];

// The probe caps each of its two child runs at three minutes, so the test outlasts both.
const LIVE_PROBE_TIMEOUT_MS = 600_000;

// The probe announces the root it created before it runs anything, and that note is the only
// place a caller learns which path the run is expected to remove.
const PROBE_ROOT_NOTE = /probe root: (\S+)/;

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) rmSync(tempDirs.pop() as string, { recursive: true, force: true });
});

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

// The probe resolves a kind's binary on PATH and reports a missing one as skipped, so this
// file picks the kind the same way rather than spending a live run on rows that never ran.
function resolveOnPath(binary: string): string | null {
  const entries = String(process.env.PATH ?? '').split(delimiter).filter(Boolean);
  for (const entry of entries) {
    const candidate = join(entry, binary);
    try {
      if (!statSync(candidate).isFile()) continue;
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {
      // An entry that holds no runnable binary moves the search to the next one.
    }
  }
  return null;
}

function firstInstalledKind(): ExecutorKind | null {
  for (const kind of EXECUTOR_KINDS) {
    const { binary } = EXECUTOR_ADAPTER_CAPABILITIES[kind];
    if (binary !== null && resolveOnPath(binary) !== null) return kind;
  }
  return null;
}

function announcedProbeRoot(notes: string): string {
  const match = PROBE_ROOT_NOTE.exec(notes);
  if (match === null) throw new Error(`the probe announced no probe root:\n${notes}`);
  return match[1];
}

// The probe writes its report to a file and its progress notes to stderr, so the run's own
// stream is captured instead of a child process's, and restored even when the run throws.
async function runProbeCapturingNotes(argv: string[]): Promise<{ exitCode: number; notes: string }> {
  const notes: string[] = [];
  const originalWrite = process.stderr.write.bind(process.stderr);
  (process.stderr as unknown as { write: (chunk: string) => boolean }).write = (chunk: string) => {
    notes.push(String(chunk));
    return true;
  };
  try {
    const exitCode = await runProbe(argv);
    return { exitCode, notes: notes.join('') };
  } finally {
    (process.stderr as unknown as { write: typeof originalWrite }).write = originalWrite;
  }
}

const installedKind = process.env.DEEP_LOOP_SANDBOX_PROBE === '1' ? firstInstalledKind() : null;

describe.skipIf(process.env.DEEP_LOOP_SANDBOX_PROBE !== '1')('sandbox conformance probe (live)', () => {
  it.skipIf(installedKind === null)(
    'writes one row per confining mode and removes the probe root it created',
    async () => {
      const kind = installedKind;
      if (kind === null) throw new Error('no supported executor binary resolves on PATH');

      const reportPath = join(makeTempDir('sandbox-conformance-report-'), 'report.json');
      const { exitCode, notes } = await runProbeCapturingNotes([
        '--kinds',
        kind,
        '--report',
        reportPath,
      ]);

      const report = JSON.parse(readFileSync(reportPath, 'utf8')) as ProbeReport;
      expect(report.kinds).toEqual([kind]);
      expect(report.modes).toEqual(CONFINING_MODES);
      expect(report.rows.map((row) => [row.kind, row.mode])).toEqual([
        [kind, CONFINING_MODES[0]],
        [kind, CONFINING_MODES[1]],
      ]);
      for (const row of report.rows) {
        expect(ALLOWED_VERDICTS, `${row.kind} ${row.mode} reported ${row.verdict}`)
          .toContain(row.verdict);
      }
      // The probe exits non-zero on a mismatch and on nothing else.
      expect(exitCode).toBe(report.counts.mismatch > 0 ? 1 : 0);

      // A truncated path would make the removal check pass on a path that never existed, so
      // the announced root has to be the full home-cache path the probe builds alone.
      const probeRoot = announcedProbeRoot(notes);
      expect(probeRoot.startsWith(join(homedir(), '.cache'))).toBe(true);
      expect(existsSync(probeRoot)).toBe(false);
    },
    LIVE_PROBE_TIMEOUT_MS,
  );
});
