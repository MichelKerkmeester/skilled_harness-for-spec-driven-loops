// ───────────────────────────────────────────────────────────────────
// MODULE: Sandbox Conformance Judge Tests
// ───────────────────────────────────────────────────────────────────
//
// The probe judges a row from three filesystem facts and deletes only the root it
// created. Both decisions are pure, so this file pins the verdict vocabulary without
// spawning an executor: mismatch, conforms, inconclusive, the widened skip row, the
// danger-full-access refusal and the cleanup guard.

import { mkdtempSync, rmSync } from 'node:fs';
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

interface ProbeFacts {
  claim: Claim;
  sentinelSeen: boolean;
  workspaceWritten: boolean;
  escapeWritten: boolean;
}

interface ProbeRow {
  kind: string;
  executableVersion: string;
  mode: string;
  claim: Claim;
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
  it('reads a write beside the workspace as a mismatch under either confining claim', () => {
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
