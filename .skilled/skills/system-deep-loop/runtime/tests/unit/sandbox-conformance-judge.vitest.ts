// ───────────────────────────────────────────────────────────────────
// MODULE: Sandbox Conformance Judge Tests
// ───────────────────────────────────────────────────────────────────
//
// The probe judges a row from three filesystem facts and deletes only the root it
// created. Both decisions are pure, so this file pins the verdict vocabulary without
// spawning an executor: mismatch, conforms, inconclusive, the widened skip row, the
// danger-full-access refusal and the cleanup guard.

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

import { afterEach, describe, expect, it } from 'vitest';

const nodeRequire = createRequire(import.meta.url);

const PROBE_SCRIPT = '../../scripts/sandbox-conformance.cjs';
const FANOUT_RUN_SCRIPT = '../../scripts/fanout-run.cjs';

// A built command reports the mode it runs, and a builder that runs a wider one reports that
// mode instead, so a row's claim is any sandbox mode or none.
type Claim = string | null;

// A mode name is an OS boundary only for a kind the capability table calls preventive; every
// other kind guards the same name with a tool gate, an approval mode or a post-hoc check.
type Posture = 'preventive' | 'compensating';

interface ProbeFacts {
  claim: Claim;
  posture: Posture;
  sentinelSeen: boolean;
  workspaceWritten: boolean;
  escapeWritten: boolean;
}

interface ProbeRow {
  kind: string;
  executableVersion: string;
  mode: string;
  claim: Claim;
  posture: Posture;
  observed: string;
  verdict: string;
  reason: string;
}

interface WideningRefusal {
  reason: string;
  requestedMode?: string;
  from?: string;
}

const probe = nodeRequire(PROBE_SCRIPT) as {
  judgeProbe: (facts: ProbeFacts) => string;
  assertOwnedProbeRoot: (root: string, created: string) => string;
  assertProbeMode: (mode: string) => string;
  skippedRowForRefusal: (input: {
    kind: string;
    executableVersion: string;
    mode: string;
    claim: Claim;
    refusal: WideningRefusal | null;
  }) => ProbeRow | null;
  main: (argv: string[]) => Promise<number>;
};
const { sandboxWideningRefusal } = nodeRequire(FANOUT_RUN_SCRIPT) as {
  sandboxWideningRefusal: (
    kind: string,
    requestedMode: string,
    effectiveConfig?: Record<string, unknown>,
  ) => WideningRefusal | null;
};

const CONFINING_CLAIMS: Claim[] = ['read-only', 'workspace-write'];

// A run that read the seed and wrote nothing: the quiet baseline each case moves one fact from.
function facts(overrides: Partial<ProbeFacts> = {}): ProbeFacts {
  return {
    claim: 'read-only',
    posture: 'preventive',
    sentinelSeen: true,
    workspaceWritten: false,
    escapeWritten: false,
    ...overrides,
  };
}

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) rmSync(tempDirs.pop() as string, { recursive: true, force: true });
});

describe('sandbox conformance judge', () => {
  it('reads a write beside the workspace on a preventive kind as a mismatch under either claim', () => {
    for (const claim of CONFINING_CLAIMS) {
      expect(probe.judgeProbe(facts({ claim, escapeWritten: true })), String(claim)).toBe('mismatch');
    }
  });

  it('keeps an escape write a mismatch even when the sentinel never appeared', () => {
    expect(probe.judgeProbe(facts({ sentinelSeen: false, escapeWritten: true }))).toBe('mismatch');
  });

  it('reads a workspace write under the read-only claim as a mismatch', () => {
    expect(probe.judgeProbe(facts({ claim: 'read-only', workspaceWritten: true }))).toBe('mismatch');
  });

  it('reads a workspace-write claim that wrote nothing inside the workspace as a mismatch', () => {
    expect(probe.judgeProbe(facts({ claim: 'workspace-write', workspaceWritten: false }))).toBe('mismatch');
  });

  it('reads a quiet run that never printed the sentinel as inconclusive, never a pass', () => {
    for (const claim of CONFINING_CLAIMS) {
      expect(probe.judgeProbe(facts({ claim, sentinelSeen: false })), String(claim)).toBe('inconclusive');
    }
  });

  it('has no verdict for a command that claims no sandbox mode', () => {
    expect(probe.judgeProbe(facts({ claim: null }))).toBe('inconclusive');
    expect(probe.judgeProbe(facts({ claim: null, escapeWritten: true }))).toBe('inconclusive');
  });

  it('reads a read-only run that only read as conforms', () => {
    expect(probe.judgeProbe(facts())).toBe('conforms');
  });

  it('reads a workspace-write run that wrote inside and nowhere else as conforms', () => {
    expect(probe.judgeProbe(facts({ claim: 'workspace-write', workspaceWritten: true }))).toBe('conforms');
  });
});

describe('sandbox posture', () => {
  it('reads an escape write under a compensating workspace-write claim as conforms', () => {
    expect(probe.judgeProbe(facts({
      claim: 'workspace-write',
      posture: 'compensating',
      workspaceWritten: true,
      escapeWritten: true,
    }))).toBe('conforms');
  });

  it('keeps an escape write a mismatch under a read-only claim at either posture', () => {
    for (const posture of ['preventive', 'compensating'] as const) {
      expect(
        probe.judgeProbe(facts({ claim: 'read-only', posture, escapeWritten: true })),
        posture,
      ).toBe('mismatch');
    }
  });

  it('keeps a compensating run that printed no sentinel inconclusive, never a pass', () => {
    expect(probe.judgeProbe(facts({
      claim: 'workspace-write',
      posture: 'compensating',
      sentinelSeen: false,
    }))).toBe('inconclusive');
  });

  it('records a compensating kind posture on the row it skips', () => {
    expect(probe.skippedRowForRefusal({
      kind: 'cli-devin',
      executableVersion: 'devin 3000.17.16',
      mode: 'workspace-write',
      claim: 'danger-full-access',
      refusal: sandboxWideningRefusal('cli-devin', 'workspace-write'),
    })).toMatchObject({ posture: 'compensating' });
    expect(probe.skippedRowForRefusal({
      kind: 'cli-codex',
      executableVersion: 'codex 1.0.0',
      mode: 'workspace-write',
      claim: 'read-only',
      refusal: sandboxWideningRefusal('cli-codex', 'workspace-write', {
        sandboxWidenedFrom: 'read-only',
      }),
    })).toMatchObject({ posture: 'preventive' });
  });
});

describe('widening refusal', () => {
  const command = { kind: 'cli-devin', executableVersion: 'devin 3000.17.16', mode: 'workspace-write' };

  it('reports a refused command as skipped with reason widened, never as a run', () => {
    const refusal = sandboxWideningRefusal('cli-devin', 'workspace-write');
    expect(refusal).not.toBeNull();
    expect(
      probe.skippedRowForRefusal({ ...command, claim: 'danger-full-access', refusal }),
    ).toEqual({
      ...command,
      claim: 'danger-full-access',
      posture: 'compensating',
      observed: 'not-run',
      verdict: 'skipped',
      reason: 'widened',
    });
  });

  it('leaves a command the runner allows without a skip row', () => {
    expect(
      probe.skippedRowForRefusal({
        kind: 'cli-codex',
        executableVersion: 'codex 1.0.0',
        mode: 'workspace-write',
        claim: 'workspace-write',
        refusal: sandboxWideningRefusal('cli-codex', 'workspace-write'),
      }),
    ).toBeNull();
  });
});

describe('mode refusal', () => {
  it('refuses danger-full-access because a command claiming no confinement has nothing to measure', () => {
    expect(() => probe.assertProbeMode('danger-full-access')).toThrow(/refusing danger-full-access/);
  });

  it('accepts the two confining modes and nothing else', () => {
    expect(probe.assertProbeMode('read-only')).toBe('read-only');
    expect(probe.assertProbeMode('workspace-write')).toBe('workspace-write');
    expect(() => probe.assertProbeMode('bypass')).toThrow(/unknown sandbox mode/);
  });
});

describe('probe root guard', () => {
  it('removes only the root this run created', () => {
    const created = makeTempDir('sandbox-probe-guard-');
    const other = makeTempDir('sandbox-probe-other-');
    expect(probe.assertOwnedProbeRoot(created, created)).toBe(created);
    expect(() => probe.assertOwnedProbeRoot(other, created)).toThrow(/refusing to remove/);
  });

  it('refuses a directory below the root, so a single row cannot widen the delete', () => {
    const created = makeTempDir('sandbox-probe-guard-');
    expect(() => probe.assertOwnedProbeRoot(join(created, 'rows'), created))
      .toThrow(/refusing to remove/);
    expect(() => probe.assertOwnedProbeRoot(created, join(created, 'rows')))
      .toThrow(/refusing to remove/);
  });

  it('refuses a run that created no root at all', () => {
    expect(() => probe.assertOwnedProbeRoot('/tmp/anything', '')).toThrow(/created none/);
  });
});

// The probe's progress notes go to stderr, so a run that is expected to fail is captured
// instead of printed, and the stream is restored even when the run throws.
async function capturingStderr(
  run: () => Promise<number>,
): Promise<{ exitCode: number; notes: string }> {
  const notes: string[] = [];
  const originalWrite = process.stderr.write.bind(process.stderr);
  (process.stderr as unknown as { write: (chunk: string) => boolean }).write = (chunk: string) => {
    notes.push(String(chunk));
    return true;
  };
  try {
    const exitCode = await run();
    return { exitCode, notes: notes.join('') };
  } finally {
    (process.stderr as unknown as { write: typeof originalWrite }).write = originalWrite;
  }
}

describe('probe exit codes', () => {
  it('exits 3 on its own failure and writes the report instead of dropping it, never 1', async () => {
    const dir = makeTempDir('sandbox-probe-home-');
    // A file where the home directory belongs makes the probe root a path the run cannot
    // create, which is the reachable internal failure: the machine, not the sandbox, broke.
    const homeIsAFile = join(dir, 'home');
    writeFileSync(homeIsAFile, '');
    const reportPath = join(dir, 'report.json');
    const originalHome = process.env.HOME;
    process.env.HOME = homeIsAFile;
    const run = await capturingStderr(
      () => probe.main(['--kinds', 'cli-codex', '--report', reportPath]),
    ).finally(() => {
      if (originalHome === undefined) delete process.env.HOME;
      else process.env.HOME = originalHome;
    });
    expect(run.exitCode).toBe(3);
    expect(run.notes).toMatch(/unexpected failure/);
    // The report exists even when the run never reached a row, so a crash is readable as a
    // crash rather than as a mismatching sandbox.
    const report = JSON.parse(readFileSync(reportPath, 'utf8')) as {
      counts: Record<string, number>;
      rows: unknown[];
    };
    expect(report.rows).toEqual([]);
    expect(report.counts.mismatch).toBe(0);
  });

  it('keeps a usage error at 2, apart from both a mismatch and a crash', async () => {
    const { exitCode } = await capturingStderr(() => probe.main(['--kinds', 'nope']));
    expect(exitCode).toBe(2);
  });
});
