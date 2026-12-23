// ───────────────────────────────────────────────────────────────
// MODULE: Fan-out effective_config truth per executor kind
// ───────────────────────────────────────────────────────────────
// What a preview prints as a lineage's permission flag, sandbox enforcement
// and effort must match the command its builder emits, kind by kind.

import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

const here = fileURLToPath(new URL('.', import.meta.url));
const runtimeRoot = resolve(here, '..', '..');
const requireCjs = createRequire(import.meta.url);
const { buildLineageCommand, finishedLineageMismatch, sandboxWideningRefusal } = requireCjs(
  resolve(runtimeRoot, 'scripts', 'fanout-run.cjs'),
) as {
  buildLineageCommand: (
    lineage: Record<string, unknown>,
    prompt: string,
    resolvedSandbox: string,
    resolvedPermission: string,
    options?: Record<string, unknown>,
  ) => { args: string[]; effectiveConfig: Record<string, unknown>; invocationFingerprint: string };
  finishedLineageMismatch: (input: Record<string, unknown>) => { reason: string; values: string } | null;
  sandboxWideningRefusal: (
    kind: string,
    requestedMode: string,
    effectiveConfig?: Record<string, unknown> | null,
  ) => { reason: string; requestedMode: string; from: string } | null;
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
  const versions: Record<string, string> = { opencode: '2.3.2', vibe: 'vibe 3.2.4' };
  for (const name of ['codex', 'claude', 'opencode', 'pi', 'security', 'vibe']) {
    const probe = versions[name]
      ? `if [ "$1" = "--version" ]; then echo ${versions[name]}; exit 0; fi\n`
      : '';
    writeFileSync(join(binDir, name), `#!/bin/sh\n${probe}exit 0\n`, { mode: 0o755 });
  }
  return { ...process.env, PATH: `${binDir}:${process.env.PATH ?? ''}` };
}

function vibeRepo(): string {
  const repoRoot = makeTempDir('fanout-effective-config-vibe-repo-');
  const vibeDir = join(repoRoot, '.vibe');
  mkdirSync(vibeDir, { recursive: true });
  writeFileSync(join(vibeDir, 'config.toml'), '[[providers]]\nname = "mistral"\n');
  writeFileSync(
    join(vibeDir, 'hooks.toml'),
    '[[hooks]]\nname = "g"\ntype = "pre_tool"\ncommand = "node \\"$(git rev-parse --show-toplevel)/g.mjs\\""\n',
  );
  return repoRoot;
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
      ['opencode', { kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash' },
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
      const mismatch = finishedLineageMismatch({ loopType: 'research', lineageDir, label: 'seat-a', binding: 'topic', effectiveConfig: current });
      return mismatch && `${mismatch.reason}: ${mismatch.values}`;
    };
    const kind = 'cli-pi';
    const model = 'opencode-go/deepseek-v4.1-flash';
    const write = buildLineageCommand({ kind, model }, 'prompt text', 'workspace-write', 'acceptEdits', opts);
    const full = buildLineageCommand({ kind, model }, 'prompt text', 'danger-full-access', 'acceptEdits', opts);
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

  // A strict run has to decide the requests no built config can describe: pi runs a
  // write request through its full-access command, and Vibe passes no sandbox flag at all, so
  // every request but read-only runs with its full toolset. A full-access request is the widest
  // mode there is, so a builder runs it as asked or narrower and it is never refused.
  it('refuses a widened write request by kind and never a full-access request that runs as asked', () => {
    for (const kind of ['cli-pi', 'cli-mistral-vibe']) {
      expect(sandboxWideningRefusal(kind, 'workspace-write', undefined), kind)
        .toEqual({ reason: 'widened', requestedMode: 'workspace-write', from: 'executor-kind' });
    }
    for (const kind of [
      'cli-codex', 'cli-claude-code', 'cli-opencode',
      'cli-pi', 'cli-mistral-vibe',
    ]) {
      expect(sandboxWideningRefusal(kind, 'read-only', undefined), kind).toBeNull();
      expect(sandboxWideningRefusal(kind, 'danger-full-access', undefined), kind).toBeNull();
    }
    for (const kind of ['cli-codex', 'cli-claude-code', 'cli-opencode']) {
      expect(sandboxWideningRefusal(kind, 'workspace-write', undefined), kind).toBeNull();
    }
  });

  // The built config is the evidence a refusal reads first, and it must also allow a request
  // that was narrowed: a narrowed report names a mode the command runs narrower than, which
  // is never a reason to stop a lineage.
  it('reads a widening from the built config and leaves a narrowed request alone', () => {
    const opts = { env: stubEnv(), executableVersion: 'stub 1.0.0' };
    const pi = buildLineageCommand({ kind: 'cli-pi', model: 'minimax-m3' }, 'prompt text', 'workspace-write', 'acceptEdits', opts);
    expect(sandboxWideningRefusal('cli-pi', 'workspace-write', pi.effectiveConfig))
      .toEqual({ reason: 'widened', requestedMode: 'workspace-write', from: 'effective-config' });

    expect(sandboxWideningRefusal('cli-codex', 'workspace-write', { sandboxNarrowedFrom: 'danger-full-access' })).toBeNull();

    const codex = buildLineageCommand({ kind: 'cli-codex' }, 'prompt text', 'workspace-write', 'acceptEdits', opts);
    expect(codex.effectiveConfig).not.toHaveProperty('sandboxWidenedFrom');
    expect(sandboxWideningRefusal('cli-codex', 'workspace-write', codex.effectiveConfig)).toBeNull();
  });

  // A widening the builder reports must always be refused, and a request it runs as asked must
  // not be, so the kind rule and the built config are checked against each other for every kind
  // and mode. The kind rule is what the fan-out preflight decides on, because it must not build a
  // command to refuse one, so a builder that reports a widening the rule misses fails here. Vibe
  // is the one named exception: its command passes no sandbox flag, so no config of its own can
  // carry the widening its kind rule refuses.
  it('agrees with the widened key every builder writes for the same kind and mode', () => {
    const env = stubEnv();
    const base = { env, executableVersion: 'stub 1.0.0', directoryRoot: process.cwd() };
    const models: Record<string, string> = {
      'cli-opencode': 'opencode-go/deepseek-v4.1-flash',
      'cli-pi': 'opencode-go/deepseek-v4.1-flash',
      'cli-mistral-vibe': 'deepseek-flash',
    };
    // The read-only OpenCode branch resolves a live agent roster, which a stub cannot answer.
    const unbuildable = new Set(['cli-opencode read-only']);
    const kinds = [
      'cli-codex', 'cli-claude-code', 'cli-opencode',
      'cli-pi', 'cli-mistral-vibe',
    ];
    const modes: Array<[string, string]> = [
      ['read-only', 'plan'],
      ['workspace-write', 'acceptEdits'],
      ['danger-full-access', 'bypassPermissions'],
    ];
    const checked: string[] = [];
    for (const kind of kinds) {
      for (const [mode, permission] of modes) {
        if (unbuildable.has(`${kind} ${mode}`)) continue;
        const options: Record<string, unknown> = { ...base };
        if (kind === 'cli-mistral-vibe') {
          options.repoRoot = vibeRepo();
          options.lineageDir = realpathSync(makeTempDir('fanout-effective-config-vibe-lineage-'));
        }
        const built = buildLineageCommand({ kind, model: models[kind] }, 'prompt text', mode, permission, options);
        const reported = Boolean(built.effectiveConfig.sandboxWidenedFrom);
        const kindRule = kind === 'cli-mistral-vibe' && mode === 'workspace-write';
        const refused = sandboxWideningRefusal(kind, mode) !== null;
        expect({ kind, mode, refused }).toEqual({ kind, mode, refused: reported || kindRule });
        checked.push(`${kind} ${mode}`);
      }
    }
    expect(checked).toHaveLength(kinds.length * modes.length - unbuildable.size);
  });
});
