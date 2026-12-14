// ───────────────────────────────────────────────────────────────
// MODULE: Fan-out effective_config truth per executor kind
// ───────────────────────────────────────────────────────────────
// What a preview prints as a lineage's permission flag, sandbox enforcement
// and effort must match the command its builder emits, kind by kind.

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

const here = fileURLToPath(new URL('.', import.meta.url));
const runtimeRoot = resolve(here, '..', '..');
const requireCjs = createRequire(import.meta.url);
const { buildLineageCommand, finishedLineageMismatch } = requireCjs(resolve(runtimeRoot, 'scripts', 'fanout-run.cjs')) as {
  buildLineageCommand: (
    lineage: Record<string, unknown>,
    prompt: string,
    resolvedSandbox: string,
    resolvedPermission: string,
    options?: Record<string, unknown>,
  ) => { args: string[]; effectiveConfig: Record<string, unknown>; invocationFingerprint: string };
  finishedLineageMismatch: (input: Record<string, unknown>) => string | null;
};

const tempDirs: string[] = [];
afterEach(() => {
  while (tempDirs.length > 0) rmSync(tempDirs.pop() as string, { recursive: true, force: true });
});

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function stubEnv(): NodeJS.ProcessEnv {
  const binDir = makeTempDir('fanout-effective-config-bin-');
  const versions: Record<string, string> = { opencode: '2.3.2' };
  for (const name of ['codex', 'claude', 'opencode', 'pi']) {
    const probe = versions[name]
      ? `if [ "$1" = "--version" ]; then echo ${versions[name]}; exit 0; fi\n`
      : '';
    writeFileSync(join(binDir, name), `#!/bin/sh\n${probe}exit 0\n`, { mode: 0o755 });
  }
  return { ...process.env, PATH: `${binDir}:${process.env.PATH ?? ''}` };
}

function truth(built: { effectiveConfig: Record<string, unknown> }) {
  const { permissionMode, sandboxEnforcement, effortApplied } = built.effectiveConfig;
  return { permissionMode, sandboxEnforcement, effortApplied };
}

describe('fanout-run.cjs — effective_config reports what each command enforces', () => {
  it('pins the permission flag, sandbox enforcement and effort per executor kind', () => {
    const env = stubEnv();
    const opts = { env, executableVersion: 'stub 1.0.0', directoryRoot: process.cwd() };
    const cases: Array<[string, Record<string, unknown>, string, string, Record<string, unknown>, Record<string, unknown>]> = [
      ['codex confined', { kind: 'cli-codex' }, 'workspace-write', 'acceptEdits', opts,
        { permissionMode: null, sandboxEnforcement: 'preventive', effortApplied: 'flag' }],
      ['codex unconfined', { kind: 'cli-codex' }, 'danger-full-access', 'bypassPermissions', opts,
        { permissionMode: null, sandboxEnforcement: 'none', effortApplied: 'flag' }],
      ['claude default', { kind: 'cli-claude-code' }, 'workspace-write', 'acceptEdits', opts,
        { permissionMode: 'acceptEdits', sandboxEnforcement: 'compensating', effortApplied: 'none' }],
      ['claude bypass with effort', { kind: 'cli-claude-code', reasoningEffort: 'medium' },
        'danger-full-access', 'bypassPermissions', opts,
        { permissionMode: 'bypassPermissions', sandboxEnforcement: 'none', effortApplied: 'flag' }],
      ['opencode', { kind: 'cli-opencode', model: 'llmgateway/deepseek-v4.1-flash-1017' },
        'danger-full-access', 'acceptEdits', opts,
        { permissionMode: null, sandboxEnforcement: 'none', effortApplied: 'flag' }],
      ['pi read-only', { kind: 'cli-pi', reasoningEffort: 'high', model: 'minimax-m3' }, 'read-only', 'plan', opts,
        { permissionMode: null, sandboxEnforcement: 'compensating', effortApplied: 'flag' }],
      ['pi write', { kind: 'cli-pi', model: 'minimax-m3' }, 'workspace-write', 'acceptEdits', opts,
        { permissionMode: null, sandboxEnforcement: 'none', effortApplied: 'none' }],
    ];
    for (const [name, lineage, sandbox, permission, options, expected] of cases) {
      const built = buildLineageCommand(lineage, 'prompt text', sandbox, permission, options);
      expect({ name, ...truth(built) }).toEqual({ name, ...expected });
    }
  });

  // Pi runs a write lineage with the same unconfined command as full access, so the report
  // must say full access and keep the mode that was asked for.
  it('reports a pi write request as the unconfined mode it runs', () => {
    const opts = { env: stubEnv(), executableVersion: 'stub 1.0.0' };
    const lineage = { kind: 'cli-pi', model: 'minimax-m3' };
    const write = buildLineageCommand(lineage, 'prompt text', 'workspace-write', 'acceptEdits', opts);
    const full = buildLineageCommand(lineage, 'prompt text', 'danger-full-access', 'bypassPermissions', opts);
    expect(write.args).toEqual(full.args);
    expect({ kind: lineage.kind, ...write.effectiveConfig }).toMatchObject({
      kind: lineage.kind,
      sandboxMode: 'danger-full-access',
      sandboxWidenedFrom: 'workspace-write',
      sandboxEnforcement: 'none',
    });
    expect(full.effectiveConfig.sandboxMode).toBe('danger-full-access');
    expect(full.effectiveConfig).not.toHaveProperty('sandboxWidenedFrom');

    const codex = buildLineageCommand({ kind: 'cli-codex' }, 'prompt text', 'workspace-write', 'acceptEdits', opts);
    expect(codex.effectiveConfig).toMatchObject({ sandboxMode: 'workspace-write', sandboxEnforcement: 'preventive' });
    expect(codex.effectiveConfig).not.toHaveProperty('sandboxWidenedFrom');
  });

  // The widened label is a report of the same command, so it must not move a lineage's identity:
  // the fingerprint still tells the request apart, and a lineage that finished under the old
  // label resumes while a real change of requested mode is still refused.
  it('keeps a widened pi write lineage resumable under its old label and identity', () => {
    const opts = { env: stubEnv(), executableVersion: 'stub 1.0.0' };
    const resume = (prior: Record<string, unknown>, current: Record<string, unknown>) => {
      const lineageDir = makeTempDir('fanout-effective-config-resume-');
      writeFileSync(join(lineageDir, 'invocation-metadata.json'), JSON.stringify({ effectiveConfig: prior }), 'utf8');
      return finishedLineageMismatch({ loopType: 'research', lineageDir, label: 'seat-a', binding: 'topic', effectiveConfig: current });
    };
    const kind = 'cli-pi';
    const write = buildLineageCommand({ kind }, 'prompt text', 'workspace-write', 'acceptEdits', opts);
    const full = buildLineageCommand({ kind }, 'prompt text', 'danger-full-access', 'acceptEdits', opts);
    expect(write.invocationFingerprint, kind).not.toBe(full.invocationFingerprint);

    const { sandboxWidenedFrom: _widened, ...oldLabel } = write.effectiveConfig;
    expect(resume({ ...oldLabel, sandboxMode: 'workspace-write' }, write.effectiveConfig), kind).toBeNull();
    expect(resume({ ...oldLabel, sandboxMode: 'read-only' }, write.effectiveConfig), kind)
      .toMatch(/different executor[^\n]*sandboxMode "read-only" -> "workspace-write"/);
  });

  // A native lineage has no command to report: OpenCode 2 run cannot start the
  // registered command its adapter needed, so the builder refuses it.
  it('builds no command and reports no effective config for a native lineage', () => {
    const opts = { env: stubEnv(), executableVersion: 'stub 1.0.0', directoryRoot: process.cwd() };
    for (const [sandbox, permission] of [['read-only', 'plan'], ['workspace-write', 'acceptEdits']]) {
      expect(() => buildLineageCommand({ kind: 'native' }, 'prompt text', sandbox, permission, opts))
        .toThrow(/native fan-out lineages are not supported/);
    }
  });

  it('prints the permission value the command passes, never the Claude resolution for another kind', () => {
    const env = stubEnv();
    const built = buildLineageCommand(
      { kind: 'cli-claude-code' }, 'prompt text', 'workspace-write', 'acceptEdits', { env, executableVersion: 'stub 1.0.0' },
    );
    const flagIndex = built.args.indexOf('--permission-mode');
    expect(built.effectiveConfig.permissionMode).toBe(built.args[flagIndex + 1]);
  });
});
