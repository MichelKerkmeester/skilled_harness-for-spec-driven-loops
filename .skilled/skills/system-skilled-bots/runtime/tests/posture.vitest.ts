// ───────────────────────────────────────────────────────────────────
// MODULE: Posture Matrix Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove the posture matrix: which sandbox and isolation class each
// executor kind honors, and which postures it refuses.

import { describe, expect, it } from 'vitest';

import { EXECUTOR_KINDS } from '../../../system-deep-loop/runtime/lib/deep-loop/executor-config.js';
import { DEFAULT_BUDGET, parseDefinition } from '../lib/definition.js';
import { validatePosture } from '../lib/posture.js';
import { defaultRepoConfig } from '../lib/repo-config.js';

import type { BotDefinition } from '../lib/definition.js';

function definition(kind: string, sandbox: string | null, isolation: 'shared' | 'worktree' | null = 'shared') {
  return {
    posture: { isolation, sandbox, secrets: null, apps: null },
    // These two kinds have no default model, so a bot of either has to name one.
    runtime: { kind, ...(kind === 'cli-opencode' || kind === 'cli-pi' ? { model: 'opencode-go/deepseek-v4.1-flash' } : {}) },
    budget: { ...DEFAULT_BUDGET },
  } satisfies Pick<BotDefinition, 'posture' | 'runtime' | 'budget'>;
}

function verdict(kind: string, sandbox: string | null): string {
  const result = validatePosture(definition(kind, sandbox), defaultRepoConfig());
  return result.ok ? 'honored' : result.reason;
}

describe('posture matrix', () => {
  // One row per executor kind: what a read-only and a write-capable posture get.
  const expected: Record<string, { readOnly: string; write: string }> = {
    native: { readOnly: 'executor-kind-native', write: 'executor-kind-native' },
    'cli-codex': { readOnly: 'honored', write: 'honored' },
    'cli-claude-code': { readOnly: 'honored', write: 'posture-unhonorable' },
    'cli-opencode': { readOnly: 'honored', write: 'posture-unhonorable' },
    'cli-pi': { readOnly: 'honored', write: 'posture-unhonorable' },
    'cli-mistral-vibe': { readOnly: 'honored', write: 'posture-unhonorable' },
  };

  it('has a row for every executor kind', () => {
    expect(Object.keys(expected).sort()).toEqual([...EXECUTOR_KINDS].sort());
  });

  for (const kind of EXECUTOR_KINDS) {
    it(`${kind}: read-only ${expected[kind]?.readOnly}, workspace-write ${expected[kind]?.write}`, () => {
      expect(verdict(kind, 'read-only')).toBe(expected[kind]?.readOnly);
      expect(verdict(kind, 'workspace-write')).toBe(expected[kind]?.write);
    });
  }

  it('admits OpenCode and Mistral Vibe for read-only only, as tool gates', () => {
    for (const kind of ['cli-opencode', 'cli-mistral-vibe']) {
      expect(validatePosture(definition(kind, 'read-only'), defaultRepoConfig())).toMatchObject({
        ok: true,
        value: { posture: { sandbox: 'read-only', executorKind: kind } },
      });
      expect(verdict(kind, 'danger-full-access')).toBe('posture-unhonorable');
      // An undeclared sandbox resolves to workspace-write, which neither kind can honor.
      expect(verdict(kind, null)).toBe('posture-unhonorable');
    }
  });

  it('refuses an OpenCode or Pi bot that names no model', () => {
    for (const kind of ['cli-opencode', 'cli-pi']) {
      const refused = validatePosture({ ...definition(kind, 'read-only'), runtime: { kind } }, defaultRepoConfig());
      expect(refused).toMatchObject({ ok: false, reason: 'executor-config-invalid' });
      if (!refused.ok) expect(refused.detail).toContain(`${kind} needs a model`);
    }
  });

  it('caps a declared danger-full-access without full access', () => {
    // cli-codex carries an OS-level sandbox, so it is the kind that can honor the class at all.
    const capped = validatePosture(definition('cli-codex', 'danger-full-access'), defaultRepoConfig());
    expect(capped).toMatchObject({
      ok: true,
      value: { posture: { sandbox: 'workspace-write' }, executor: { sandboxMode: 'workspace-write' } },
    });
    const granted = validatePosture(definition('cli-codex', 'danger-full-access'), defaultRepoConfig(), { fullAccess: true });
    expect(granted).toMatchObject({
      ok: true,
      value: { posture: { sandbox: 'danger-full-access' }, executor: { sandboxMode: 'danger-full-access' } },
    });
    // A class the definition may ask for on its own reads the same either way.
    for (const sandbox of ['read-only', 'workspace-write']) {
      expect(validatePosture(definition('cli-codex', sandbox), defaultRepoConfig())).toMatchObject({ ok: true, value: { posture: { sandbox } } });
      expect(validatePosture(definition('cli-codex', sandbox), defaultRepoConfig(), { fullAccess: true })).toMatchObject({ ok: true, value: { posture: { sandbox } } });
    }
  });

  it('honors worktree isolation and refuses undeclared isolation before any kind is weighed', () => {
    expect(validatePosture(definition('cli-codex', null, 'worktree'), defaultRepoConfig())).toMatchObject({
      ok: true,
      value: { posture: { isolation: 'worktree' } },
    });
    expect(validatePosture(definition('cli-codex', null, null), defaultRepoConfig())).toMatchObject({
      ok: false,
      reason: 'isolation-undeclared',
    });
  });

  it('states the honored posture and names the kinds that could honor a refused one', () => {
    const honored = validatePosture(definition('cli-codex', null), defaultRepoConfig());
    expect(honored).toMatchObject({ ok: true, value: { posture: { isolation: 'shared', sandbox: 'workspace-write', executorKind: 'cli-codex' } } });
    const refused = validatePosture(definition('cli-claude-code', 'workspace-write'), defaultRepoConfig());
    expect(refused).toMatchObject({ ok: false, reason: 'posture-unhonorable' });
    if (!refused.ok) expect(refused.detail).toContain('cli-codex');
  });

  it('states the opt-out of the locked start only for a bot that opted out', () => {
    for (const kind of ['cli-codex', 'cli-claude-code']) {
      const optedOut = validatePosture({ ...definition(kind, 'read-only'), lockedStart: false }, defaultRepoConfig());
      expect(optedOut, kind).toMatchObject({ ok: true, value: { posture: { lockedStart: false } } });
      const locked = validatePosture({ ...definition(kind, 'read-only'), lockedStart: true }, defaultRepoConfig());
      expect(locked.ok && 'lockedStart' in locked.value.posture, kind).toBe(false);
    }
  });

  it('refuses a kind the repository config does not allow', () => {
    const config = { ...defaultRepoConfig(), allowedExecutorKinds: ['cli-opencode'] };
    expect(validatePosture(definition('cli-codex', null), config)).toMatchObject({ ok: false, reason: 'executor-kind-not-allowed' });
  });

  // Only an executor flag handed to a deep-loop command counts, so a body that
  // names another CLI for any other reason is left alone.
  it('refuses a deep-loop executor flag that names another kind, and only that', () => {
    const withBody = (body: string) => ({ ...definition('cli-codex', null), body });
    expect(validatePosture(withBody('Follow .skilled/commands/deep/review.md with --executor=cli-claude-code.'), defaultRepoConfig()))
      .toMatchObject({ ok: false, reason: 'executor-runtime-mismatch' });
    expect(validatePosture(withBody('Run /deep:research with --executor=cli-codex.'), defaultRepoConfig()).ok).toBe(true);
    expect(validatePosture(withBody('Compare runs where --executor=cli-claude-code was used.'), defaultRepoConfig()).ok).toBe(true);
  });
});

// ───────────────────────────────────────────────────────────────────
// THE SEATBELT KEY
// ───────────────────────────────────────────────────────────────────

describe('seatbelt key', () => {
  const REQUIRED = { ...defaultRepoConfig(), seatbelt: 'required' as const };
  const OFF = { ...defaultRepoConfig(), seatbelt: 'off' as const };

  it('seatbelt off: the key absent or off leaves every kind and sandbox class exactly as it was', () => {
    for (const config of [defaultRepoConfig(), OFF]) {
      for (const kind of EXECUTOR_KINDS) {
        for (const sandbox of ['read-only', 'workspace-write', 'danger-full-access']) {
          const before = validatePosture(definition(kind, sandbox), defaultRepoConfig(), { fullAccess: true });
          const after = validatePosture(definition(kind, sandbox), config, { fullAccess: true }, 'darwin');
          const label = `${kind} ${sandbox}`;
          expect(after.ok, label).toBe(before.ok);
          if (after.ok) expect(after.value.posture.confinement, label).toBeUndefined();
        }
      }
    }
  });

  it('seatbelt required: each gate-only kind writes on darwin under confinement, and no other kind is confined', () => {
    for (const kind of ['cli-claude-code', 'cli-opencode', 'cli-pi']) {
      expect(validatePosture(definition(kind, 'workspace-write'), REQUIRED, { fullAccess: false }, 'darwin')).toMatchObject({
        ok: true,
        value: { posture: { sandbox: 'workspace-write', executorKind: kind, confinement: 'seatbelt' } },
      });
      // A read-only run already passes on its tool gate, so it gets no wrapper.
      const readOnly = validatePosture(definition(kind, 'read-only'), REQUIRED, { fullAccess: false }, 'darwin');
      expect(readOnly.ok && readOnly.value.posture.confinement, kind).toBeUndefined();
    }

    // A kind that applies its own OS sandbox is never wrapped, and Vibe has no write mode at all.
    for (const kind of ['cli-codex']) {
      const result = validatePosture(definition(kind, 'workspace-write'), REQUIRED, { fullAccess: false }, 'darwin');
      expect(result.ok, kind).toBe(true);
      expect(result.ok && result.value.posture.confinement, kind).toBeUndefined();
    }
    expect(validatePosture(definition('cli-mistral-vibe', 'workspace-write'), REQUIRED, { fullAccess: false }, 'darwin'))
      .toMatchObject({ ok: false, reason: 'posture-unhonorable' });
  });

  it('seatbelt required: a gate-only write is refused seatbelt-unavailable off macOS, never run unconfined', () => {
    const refused = validatePosture(definition('cli-claude-code', 'workspace-write'), REQUIRED, { fullAccess: false }, 'linux');
    expect(refused).toMatchObject({ ok: false, reason: 'seatbelt-unavailable' });
    if (!refused.ok) expect(refused.detail).toContain('cli-claude-code');

    // Read-only still needs no wrapper, and a preventive kind still honors its own sandbox.
    expect(validatePosture(definition('cli-claude-code', 'read-only'), REQUIRED, { fullAccess: false }, 'linux').ok).toBe(true);
    expect(validatePosture(definition('cli-codex', 'workspace-write'), REQUIRED, { fullAccess: false }, 'linux').ok).toBe(true);

    // A declaration of full access is still capped, and then confined like any other write.
    expect(validatePosture(definition('cli-claude-code', 'danger-full-access'), REQUIRED, { fullAccess: false }, 'darwin')).toMatchObject({
      ok: true,
      value: { posture: { sandbox: 'workspace-write', confinement: 'seatbelt' } },
    });
  });
});

describe('delegated runtime kind', () => {
  it('refuses a declared runtime kind that is not native or the delegate base kind', () => {
    const refused = validatePosture({ ...definition('cli-codex', 'read-only'), delegate: 'claude-cloud' }, defaultRepoConfig());
    expect(refused).toMatchObject({ ok: false, reason: 'delegate-runtime-mismatch' });
    if (!refused.ok) expect(refused.detail).toContain('cli-claude-code');
  });

  it('uses the delegate base kind for a matching, native or missing runtime block', () => {
    for (const kind of ['cli-claude-code', 'native']) {
      expect(validatePosture({ ...definition(kind, 'read-only'), delegate: 'claude-cloud' }, defaultRepoConfig())).toMatchObject({
        ok: true,
        value: { posture: { executorKind: 'cli-claude-code' } },
      });
    }

    const parsed = parseDefinition([
      '---',
      'id: b',
      'trigger: {kind: manual}',
      'delegate: claude-cloud',
      'sandbox: read-only',
      'isolation: shared',
      '---',
      'body',
      '',
    ].join('\n'));
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(parsed.value.runtime).toEqual({ kind: 'cli-claude-code', delegate: 'claude-cloud' });
    expect(validatePosture(parsed.value, defaultRepoConfig())).toMatchObject({
      ok: true,
      value: { posture: { executorKind: 'cli-claude-code', sandbox: 'read-only' }, executor: { kind: 'cli-claude-code' } },
    });
  });
});
