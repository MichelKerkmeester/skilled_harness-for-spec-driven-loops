// ───────────────────────────────────────────────────────────────────
// MODULE: Executor Config Unit Tests
// ───────────────────────────────────────────────────────────────────

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, it, expect, vi } from 'vitest';

import {
  EXECUTOR_KINDS,
  EXECUTOR_KIND_FLAG_SUPPORT,
  EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY,
  EXECUTOR_WEB_SEARCH_CAPABILITY_MATRIX,
  ExecutorConfigError,
  WEB_SEARCH_POLICIES,
  assertExecutorWebSearchCapability,
  parseExecutorConfig,
  parseSelfCheckConfig,
  resolveExecutorConfig,
  parseFanoutConfig,
  expandLineages,
  preflightFanoutCapabilities,
  PI_SUPPORTED_MODELS,
  isPiModelAllowed,
  VIBE_SUPPORTED_MODELS,
  isVibeSupportedModel,
  isFlashMaxDefaultModel,
  resolveReasoningEffortForModel,
  assertExecutorMcpServerCapability,
} from '../../lib/deep-loop/executor-config';

const here = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(here, '..', '..', '..', '..', '..', '..');

describe('executor-config', () => {
  it('defines the six supported executor kinds', () => {
    expect(EXECUTOR_KINDS).toHaveLength(6);
    expect([...EXECUTOR_KINDS]).toEqual([
      'native',
      'cli-codex',
      'cli-claude-code',
      'cli-opencode',
      'cli-pi',
      'cli-mistral-vibe',
    ]);
    expect(parseExecutorConfig({}).kind).toBe('native');
  });

  it('allows only confirmed-safe cli-pi fields', () => {
    expect(EXECUTOR_KIND_FLAG_SUPPORT['cli-pi']).toEqual(['model', 'reasoningEffort', 'sandboxMode', 'timeoutSeconds', 'liveTools']);
    expect(parseExecutorConfig({
      kind: 'cli-pi',
      model: 'candidate-model',
      reasoningEffort: 'xhigh',
      timeoutSeconds: 120,
      liveTools: { webSearch: 'inherit' },
    })).toMatchObject({ kind: 'cli-pi', model: 'candidate-model', reasoningEffort: 'xhigh', timeoutSeconds: 120 });
    expect(parseExecutorConfig({ kind: 'cli-pi', model: 'candidate-model', sandboxMode: 'read-only' }).sandboxMode).toBe('read-only');
    expect(() => parseExecutorConfig({ kind: 'cli-pi', serviceTier: 'priority' })).toThrow(/not supported by executor kind 'cli-pi'/);
  });

  it('allows only the confirmed cli-mistral-vibe fields', () => {
    expect(EXECUTOR_KIND_FLAG_SUPPORT['cli-mistral-vibe']).toEqual(['model', 'sandboxMode', 'timeoutSeconds', 'liveTools']);
    expect(parseExecutorConfig({
      kind: 'cli-mistral-vibe',
      model: 'deepseek-flash',
      timeoutSeconds: 120,
    })).toMatchObject({
      kind: 'cli-mistral-vibe',
      model: 'deepseek-flash',
      timeoutSeconds: 120,
    });
  });

  it('rejects reasoningEffort and every write-capable sandboxMode for cli-mistral-vibe', () => {
    // Vibe 3.2.1 has `--thinking`, but dispatches omit it and the closed-roster rule
    // refuses any level except max, so parseExecutorConfig rejects reasoningEffort. It
    // has no OS sandbox flag. Read-only narrows its tools, so that one sandbox value is carried.
    expect(() => parseExecutorConfig({ kind: 'cli-mistral-vibe', model: 'deepseek-flash', reasoningEffort: 'high' }))
      .toThrowError(/reasoningEffort.*not supported by executor kind 'cli-mistral-vibe'/);
    expect(parseExecutorConfig({ kind: 'cli-mistral-vibe', model: 'deepseek-flash', sandboxMode: 'read-only' }).sandboxMode)
      .toBe('read-only');
    for (const sandboxMode of ['workspace-write', 'danger-full-access']) {
      expect(() => parseExecutorConfig({ kind: 'cli-mistral-vibe', model: 'deepseek-flash', sandboxMode }))
        .toThrowError(/cli-mistral-vibe accepts sandboxMode 'read-only' only/);
    }
  });

  it('rejects an off-roster model for cli-mistral-vibe', () => {
    expect(() => parseExecutorConfig({ kind: 'cli-mistral-vibe', model: 'mistral-medium-3.5' }))
      .toThrowError(/cli-mistral-vibe model 'mistral-medium-3\.5' is not in the enforced allowlist: deepseek-flash, mistral-5-flash$/);
    const retiredAlias = ['deepseek-flash', '1214'].join('-');
    expect(() => parseExecutorConfig({ kind: 'cli-mistral-vibe', model: retiredAlias }))
      .toThrowError(/not in the enforced allowlist: deepseek-flash, mistral-5-flash$/);
    expect(parseExecutorConfig({ kind: 'cli-mistral-vibe', model: 'mistral-5-flash' }).model).toBe('mistral-5-flash');
    expect(parseExecutorConfig({ kind: 'cli-mistral-vibe', model: null }).model).toBeNull();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns all defaults for a native executor config', () => {
    expect(parseExecutorConfig({ kind: 'native' })).toEqual({
      kind: 'native',
      model: null,
      configDir: null,
      reasoningEffort: null,
      serviceTier: null,
      sandboxMode: null,
      timeoutSeconds: 900,
      governor: null,
      contextBudget: null,
      agentPersona: null,
      liveTools: { webSearch: 'inherit', mcpServers: [] },
    });
  });

  it('defaults governor to null and accepts a governor string on any kind', () => {
    expect(parseExecutorConfig({ kind: 'native' }).governor).toBeNull();
    expect(parseExecutorConfig({ kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', governor: 'be terse; act not narrate' }))
      .toMatchObject({ kind: 'cli-opencode', governor: 'be terse; act not narrate' });
  });

  it('rejects a non-string or empty governor', () => {
    expect(() => parseExecutorConfig({ kind: 'native', governor: 123 as unknown as string })).toThrow(ExecutorConfigError);
    expect(() => parseExecutorConfig({ kind: 'native', governor: '' })).toThrow(ExecutorConfigError);
  });

  it('defaults contextBudget to null and accepts a budget on any kind', () => {
    expect(parseExecutorConfig({ kind: 'native' }).contextBudget).toBeNull();
    for (const kind of ['native', 'cli-codex', 'cli-claude-code', 'cli-opencode', 'cli-pi', 'cli-mistral-vibe'] as const) {
      const parsed = parseExecutorConfig({
        kind,
        ...(kind === 'native' ? {} : { model: 'deepseek-flash' }),
        contextBudget: { compactAtTokens: 100000, toolOutputBytes: 8000, skipProjectContext: true },
      });
      expect(parsed.contextBudget).toEqual({ compactAtTokens: 100000, toolOutputBytes: 8000, skipProjectContext: true });
    }
  });

  it('rejects a contextBudget control with a wrong type or value', () => {
    expect(() => parseExecutorConfig({ kind: 'cli-codex', contextBudget: { compactAtTokens: -5 } })).toThrow(ExecutorConfigError);
    expect(() => parseExecutorConfig({ kind: 'cli-codex', contextBudget: { toolOutputBytes: 'many' } })).toThrow(ExecutorConfigError);
    expect(() => parseExecutorConfig({ kind: 'cli-codex', contextBudget: { skipProjectContext: 'yes' } })).toThrow(ExecutorConfigError);
    expect(() => parseExecutorConfig({ kind: 'cli-codex', contextBudget: 'strict' })).toThrow(ExecutorConfigError);
  });

  it('accepts a partial contextBudget, defaulting the controls it omits', () => {
    expect(parseExecutorConfig({ kind: 'cli-pi', model: 'candidate-model', contextBudget: { skipProjectContext: true } }).contextBudget)
      .toEqual({ compactAtTokens: null, toolOutputBytes: null, skipProjectContext: true });
  });

  it('defaults to native when given an empty object', () => {
    expect(parseExecutorConfig({})).toMatchObject({
      kind: 'native',
      timeoutSeconds: 900,
    });
  });

  it('rejects the retired executor kind', () => {
    const retiredKind = ['cli', 'gemini'].join('-');
    expect(() => parseExecutorConfig({ kind: retiredKind, model: 'gpt-5.4' })).toThrow(ExecutorConfigError);
  });

  it('accepts deprecated executor type as an alias for kind and logs a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(parseExecutorConfig({ type: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash' })).toMatchObject({
      kind: 'cli-opencode',
      model: 'opencode-go/deepseek-v4.1-flash',
    });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Deprecated executor field 'type'"));
  });

  it('rejects conflicting deprecated type and canonical kind values', () => {
    expect(() => parseExecutorConfig({ type: 'native', kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash' })).toThrow(
      ExecutorConfigError,
    );
  });

  it('accepts cli-codex with its supported execution flags', () => {
    expect(parseExecutorConfig({
      kind: 'cli-codex',
      model: 'gpt-5.6-codex',
      reasoningEffort: 'xhigh',
      serviceTier: 'fast',
      sandboxMode: 'workspace-write',
    })).toMatchObject({
      kind: 'cli-codex',
      model: 'gpt-5.6-codex',
      reasoningEffort: 'xhigh',
      serviceTier: 'fast',
      sandboxMode: 'workspace-write',
    });
  });

  it('accepts ultra as the highest reasoning effort tier (codex gpt-6-sol ceiling)', () => {
    expect(parseExecutorConfig({
      kind: 'cli-codex',
      model: 'gpt-6-sol',
      reasoningEffort: 'ultra',
    })).toMatchObject({
      kind: 'cli-codex',
      model: 'gpt-6-sol',
      reasoningEffort: 'ultra',
    });
  });

  it('rejects a codex effort above the selected model ceiling', () => {
    expect(() => parseExecutorConfig({ kind: 'cli-codex', model: 'gpt-6-luna', reasoningEffort: 'ultra' }))
      .toThrow(/above the 'max' ceiling of cli-codex model 'gpt-6-luna'/);
    expect(() => parseExecutorConfig({ kind: 'cli-codex', reasoningEffort: 'ultra' }))
      .toThrow(/ceiling of cli-codex model 'gpt-6-luna'/);
    expect(parseExecutorConfig({ kind: 'cli-codex', model: 'gpt-6-luna', reasoningEffort: 'max' }).reasoningEffort)
      .toBe('max');
  });

  it('rejects configDir for cli-codex', () => {
    expect(() => parseExecutorConfig({ kind: 'cli-codex', configDir: '~/.codex' })).toThrowError(
      /configDir.*not supported by executor kind 'cli-codex'/,
    );
  });


  it('accepts a cli-claude-code executor with a model', () => {
    expect(parseExecutorConfig({ kind: 'cli-claude-code', model: 'claude-opus-4-6' })).toMatchObject({
      kind: 'cli-claude-code',
      model: 'claude-opus-4-6',
    });
  });

  it('accepts cli-claude-code reasoningEffort because the kind supports it', () => {
    expect(
      parseExecutorConfig({ kind: 'cli-claude-code', model: 'claude-opus-4-6', reasoningEffort: 'high' }),
    ).toMatchObject({
      kind: 'cli-claude-code',
      model: 'claude-opus-4-6',
      reasoningEffort: 'high',
    });
  });

  it('accepts cli-claude-code configDir when it is a non-empty string path', () => {
    expect(
      parseExecutorConfig({ kind: 'cli-claude-code', model: 'claude-fable-5', configDir: '~/.claude-account2' }),
    ).toMatchObject({
      kind: 'cli-claude-code',
      model: 'claude-fable-5',
      configDir: '~/.claude-account2',
    });
  });

  it('rejects blank configDir values', () => {
    expect(() => parseExecutorConfig({ kind: 'cli-claude-code', model: 'claude-fable-5', configDir: '   ' })).toThrow(
      ExecutorConfigError,
    );
  });

  it('rejects configDir for non-Claude executor kinds', () => {
    expect(() => parseExecutorConfig({ kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', configDir: '~/.claude-account2' })).toThrowError(
      /configDir.*not supported by executor kind 'cli-opencode'/,
    );
  });

  it('rejects unknown executor kinds', () => {
    expect(() => parseExecutorConfig({ kind: 'mystery-cli', model: 'x' })).toThrow(ExecutorConfigError);
  });

  it('rejects unknown reasoning effort values', () => {
    expect(() => parseExecutorConfig({ kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', reasoningEffort: 'super' })).toThrow(
      ExecutorConfigError,
    );
  });

  it('rejects unknown service tier values', () => {
    expect(() => parseExecutorConfig({ kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', serviceTier: 'slow' })).toThrow(
      ExecutorConfigError,
    );
  });

  it('rejects non-positive timeout values', () => {
    expect(() => parseExecutorConfig({ kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', timeoutSeconds: 0 })).toThrow(
      ExecutorConfigError,
    );
  });

  it('defaults timeoutSeconds to 900 when not specified', () => {
    expect(parseExecutorConfig({ kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash' }).timeoutSeconds).toBe(900);
  });

  it('rejects serviceTier for cli-claude-code because the kind does not support it', () => {
    expect(() =>
      parseExecutorConfig({ kind: 'cli-claude-code', model: 'claude-opus-4-6', serviceTier: 'fast' }),
    ).toThrowError(/serviceTier.*not supported by executor kind 'cli-claude-code'/);
  });

  it('rejects model for native because the kind does not support it', () => {
    expect(() => parseExecutorConfig({ kind: 'native', model: 'foo' })).toThrowError(
      /model.*not supported by executor kind 'native'/,
    );
  });

  it('parses a configured selfCheck verifier executor', () => {
    expect(parseSelfCheckConfig({
      verifierExecutor: { kind: 'cli-codex', model: 'gpt-6-sol' },
    })).toMatchObject({
      kind: 'cli-codex',
      model: 'gpt-6-sol',
    });
  });

  it('returns null when the selfCheck block or its verifierExecutor is absent', () => {
    // A run without a second executor is a supported configuration, not a malformed one.
    expect(parseSelfCheckConfig(undefined)).toBeNull();
    expect(parseSelfCheckConfig({})).toBeNull();
  });

  it('rejects a malformed verifier block where the executor config is loaded', () => {
    // A verifier the executor rules reject cannot dispatch the self-check, so the load
    // path must fail the run before it starts rather than at the first adjudication.
    expect(() => resolveExecutorConfig({
      file: { kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash' },
      selfCheck: { verifierExecutor: { kind: 'cli-codex', reasoningEffort: 'ultra' } },
    })).toThrow(/above the 'max' ceiling of cli-codex model 'gpt-6-luna'/);
  });

  it('keeps the resolved executor when the verifier block is valid or absent', () => {
    expect(resolveExecutorConfig({
      file: { kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash' },
      selfCheck: { verifierExecutor: { kind: 'cli-codex', model: 'gpt-6-sol' } },
    })).toMatchObject({ kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash' });
    expect(resolveExecutorConfig({
      file: { kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash' },
    }).kind).toBe('cli-opencode');
  });

  // ─────────────────────────────────────────────────────────────────────────
  // cli-opencode (executor config)
  // ─────────────────────────────────────────────────────────────────────────

  it('accepts a cli-opencode executor with a model and reasoningEffort variant', () => {
    expect(
      parseExecutorConfig({ kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', reasoningEffort: 'high' }),
    ).toMatchObject({
      kind: 'cli-opencode',
      model: 'opencode-go/deepseek-v4.1-flash',
      reasoningEffort: 'high',
    });
  });

  it('accepts sandboxMode for cli-opencode so a detached lineage can declare its write boundary', () => {
    expect(
      parseExecutorConfig({ kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', sandboxMode: 'workspace-write' }),
    ).toMatchObject({
      kind: 'cli-opencode',
      model: 'opencode-go/deepseek-v4.1-flash',
      sandboxMode: 'workspace-write',
    });
  });

  it('rejects serviceTier for cli-opencode (no opencode equivalent)', () => {
    expect(() =>
      parseExecutorConfig({ kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', serviceTier: 'fast' }),
    ).toThrowError(/serviceTier.*not supported by executor kind 'cli-opencode'/);
  });

  it('accepts any model id for cli-opencode (no whitelist enforcement)', () => {
    expect(parseExecutorConfig({ kind: 'cli-opencode', model: 'some-provider/unlisted-model' })).toMatchObject({
      kind: 'cli-opencode',
      model: 'some-provider/unlisted-model',
    });
  });

  it('lets CLI values override file values during resolution', () => {
    expect(resolveExecutorConfig({ cli: { kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash' }, file: { kind: 'native' } })).toMatchObject({
      kind: 'cli-opencode',
      model: 'opencode-go/deepseek-v4.1-flash',
    });
  });

  it('uses file values when CLI values are absent', () => {
    expect(resolveExecutorConfig({ cli: {}, file: { kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash' } })).toMatchObject({
      kind: 'cli-opencode',
      model: 'opencode-go/deepseek-v4.1-flash',
    });
  });

  it('rejects resolving a CLI model onto the default native kind because native supports no model flag', () => {
    expect(() => resolveExecutorConfig({ cli: { model: 'x' } })).toThrowError(
      /model.*not supported by executor kind 'native'/,
    );
  });

  it('rejects a retired executor config during resolution', () => {
    const retiredKind = ['cli', 'gemini'].join('-');
    expect(() => resolveExecutorConfig({ cli: { kind: retiredKind as never } })).toThrow(ExecutorConfigError);
  });
});

describe('executor MCP server list', () => {
  it('rejects a name that cannot be a toolset name', () => {
    expect(() => parseExecutorConfig({
      kind: 'cli-pi',
      liveTools: { mcpServers: ['code mode'] },
    })).toThrow(ExecutorConfigError);
  });

  it('refuses a non-empty list for every executor kind', () => {
    for (const kind of EXECUTOR_KINDS) {
      const config = parseExecutorConfig({ kind, ...(kind === 'native' ? {} : { model: 'deepseek-flash' }), liveTools: { mcpServers: ['code_mode'] } });
      expect(() => assertExecutorMcpServerCapability(config, ['lineages', 0]))
        .toThrow(/liveTools.mcpServers is not supported by executor kind/);
    }
  });
});

describe('executor web-search policy', () => {
  it('normalizes omission to inherit and accepts every typed policy value', () => {
    expect(parseExecutorConfig({ kind: 'native' }).liveTools).toEqual({ webSearch: 'inherit', mcpServers: [] });
    for (const webSearch of WEB_SEARCH_POLICIES) {
      expect(parseExecutorConfig({
        kind: 'cli-codex',
        model: 'gpt-5.6-codex',
        liveTools: { webSearch },
      }).liveTools.webSearch).toBe(webSearch);
    }
  });

  it('rejects an unknown policy without weakening existing field-support checks', () => {
    expect(() => parseExecutorConfig({
      kind: 'cli-codex',
      model: 'gpt-5.6-codex',
      liveTools: { webSearch: 'training-data' },
    })).toThrow(ExecutorConfigError);
    expect(() => parseExecutorConfig({ kind: 'native', model: 'still-unsupported' })).toThrowError(
      /model.*not supported by executor kind 'native'/,
    );
  });

  it('rejects an agent persona for every supported executor kind', () => {
    for (const kind of EXECUTOR_KINDS) {
      expect(() => parseExecutorConfig({ kind, agentPersona: 'markdown' }))
        .toThrowError(new RegExp(`agentPersona.*not supported by executor kind '${kind}'`));
    }
  });

  it('declares every executor-kind by policy cell explicitly', () => {
    expect(Object.keys(EXECUTOR_WEB_SEARCH_CAPABILITY_MATRIX)).toEqual([...EXECUTOR_KINDS]);
    for (const kind of EXECUTOR_KINDS) {
      expect(Object.keys(EXECUTOR_WEB_SEARCH_CAPABILITY_MATRIX[kind])).toEqual([...WEB_SEARCH_POLICIES]);
    }
    expect(EXECUTOR_WEB_SEARCH_CAPABILITY_MATRIX).toEqual({
      native: { inherit: true, disabled: false, cached: false, live: false },
      'cli-codex': { inherit: true, disabled: true, cached: false, live: true },
      'cli-claude-code': { inherit: true, disabled: false, cached: false, live: false },
      'cli-opencode': { inherit: true, disabled: false, cached: false, live: true },
      'cli-pi': { inherit: true, disabled: false, cached: false, live: false },
      'cli-mistral-vibe': { inherit: true, disabled: false, cached: false, live: false },
    });
  });

  // Regression guard: sandboxMode being in EXECUTOR_KIND_FLAG_SUPPORT only means the
  // field is accepted -- it must not be read as a preventive OS-level sandbox
  // guarantee. This capability matrix makes that distinction explicit and
  // machine-checkable instead of leaving it implicit in scattered prose comments.
  it('declares which executor kinds provide a real preventive OS-level sandbox', () => {
    expect(Object.keys(EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY)).toEqual([...EXECUTOR_KINDS]);
    expect(EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY).toEqual({
      native: false,
      'cli-codex': true,
      'cli-claude-code': false,
      'cli-opencode': false,
      'cli-pi': false,
      'cli-mistral-vibe': false,
    });
    // Claude Code's --permission-mode is an approval mode, the class the matrix excludes.
    expect(['cli-claude-code', 'cli-pi', 'cli-opencode'].every(
      (kind) => EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY[kind as keyof typeof EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY] === false,
    )).toBe(true);
    // Every kind that accepts sandboxMode as a supported field but has no preventive
    // OS-level enforcement must be declared false, not simply absent from the matrix.
    for (const kind of EXECUTOR_KINDS) {
      if (EXECUTOR_KIND_FLAG_SUPPORT[kind].includes('sandboxMode')) {
        expect(typeof EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY[kind]).toBe('boolean');
      }
    }
  });

  it('keeps cached typed but rejects it through capability preflight', () => {
    const config = parseExecutorConfig({
      kind: 'cli-codex',
      model: 'gpt-5.6-codex',
      liveTools: { webSearch: 'cached' },
    });
    expect(config.liveTools.webSearch).toBe('cached');
    expect(() => assertExecutorWebSearchCapability(config)).toThrowError(
      /policy 'cached'.*not supported by executor kind 'cli-codex'/,
    );
  });

  it('preflights the complete matrix after lineage expansion', () => {
    for (const kind of EXECUTOR_KINDS) {
      for (const webSearch of WEB_SEARCH_POLICIES) {
        // A kind that enforces a model allowlist needs an on-roster id here; the matrix
        // under test is the web-search policy, not the model roster.
        const model = kind === 'native'
          ? null
          : kind === 'cli-mistral-vibe'
            ? VIBE_SUPPORTED_MODELS[0]
            : `${kind}-model`;
        const config = parseFanoutConfig({
          executors: [{ kind, model, label: `${kind.replaceAll('cli-', '')}-${webSearch}`, liveTools: { webSearch } }],
        });
        const lineages = expandLineages(config);
        if (EXECUTOR_WEB_SEARCH_CAPABILITY_MATRIX[kind][webSearch]) {
          expect(() => preflightFanoutCapabilities(lineages)).not.toThrow();
        } else {
          expect(() => preflightFanoutCapabilities(lineages)).toThrow(ExecutorConfigError);
        }
      }
    }
  });
});

describe('parseFanoutConfig', () => {
  const ROOT_BUDGET = { compactAtTokens: 160000, toolOutputBytes: 16000, skipProjectContext: null };

  it('gives every lineage without its own budget the root context budget', () => {
    const config = parseFanoutConfig({
      contextBudget: ROOT_BUDGET,
      executors: [
        { kind: 'cli-codex', model: 'gpt-6-luna', label: 'inherits' },
        { kind: 'cli-codex', model: 'gpt-6-luna', label: 'own', contextBudget: { toolOutputBytes: 4000 } },
        { kind: 'cli-codex', model: 'gpt-6-luna', label: 'opted-out', contextBudget: null },
      ],
    });
    const byLabel = Object.fromEntries(expandLineages(config).map((lineage) => [lineage.label, lineage.contextBudget]));
    expect(byLabel.inherits).toEqual(ROOT_BUDGET);
    expect(byLabel.own).toEqual({ compactAtTokens: null, toolOutputBytes: 4000, skipProjectContext: null });
    expect(byLabel['opted-out']).toBeNull();
  });

  it('gives every manifest model without its own budget the root context budget', () => {
    const config = parseFanoutConfig({
      contextBudget: ROOT_BUDGET,
      models: [{ id: 'luna', kind: 'cli-codex', model: 'gpt-6-luna' }],
      branches: [{ id: 'b1' }, { id: 'b2' }],
      replicas: 1,
    });
    const lineages = expandLineages(config);
    expect(lineages).toHaveLength(2);
    expect(lineages.every((lineage) => JSON.stringify(lineage.contextBudget) === JSON.stringify(ROOT_BUDGET))).toBe(true);
  });

  it('leaves every lineage budget as named when the root carries none', () => {
    const config = parseFanoutConfig({ executors: [{ kind: 'cli-codex', model: 'gpt-6-luna', label: 'plain' }] });
    expect(expandLineages(config)[0].contextBudget).toBeNull();
  });

  it('accepts a multi-executor fan-out config with defaults', () => {
    const config = parseFanoutConfig({
      executors: [
        { kind: 'native', label: 'opus' },
        { kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', label: 'glm' },
      ],
    });
    expect(config.executors).toHaveLength(2);
    expect(config.concurrency).toBe(2);
    expect(config.maxRetries).toBe(5);
    // Stall detection defaults ON so a stalled lineage fails loud instead of hanging.
    expect(config.lagCeilingMs).toBe(300000);
    expect(config.progressHeartbeatSeconds).toBe(60);
    expect(config.assignment_model).toBe('flat_pool');
    expect(config.executors[0].count).toBe(1);
    expect(config.executors[0].iterations).toBeNull();
    expect(config.executors[0].assignment_model).toBe('flat_pool');
    expect(config.executors[0].depends_on).toEqual([]);
    expect(config.executors[0].touches).toEqual([]);
  });

  it('defaults containment to preserve and rejects an unknown mode', () => {
    // Preserve is the default because attribution on a shared checkout is a guess, and a
    // restore acts on that guess destructively; an unrecognized mode must be rejected
    // rather than coerced into one of the two remedies.
    expect(parseFanoutConfig({ executors: [{ kind: 'native', label: 'opus' }] }).containment.mode).toBe('preserve');
    expect(parseFanoutConfig({
      containment: { mode: 'restore' },
      executors: [{ kind: 'native', label: 'opus' }],
    }).containment.mode).toBe('restore');
    expect(() => parseFanoutConfig({
      containment: { mode: 'revert' },
      executors: [{ kind: 'native', label: 'opus' }],
    })).toThrow(ExecutorConfigError);
  });


  it('defaults the cumulative churn threshold and rejects values that are not non-negative integers', () => {
    // The cumulative arm catches a writer that spreads its paths one heartbeat apart, which no
    // per-window count can see; the default sits above the trickle a working tree produces on
    // its own, and zero is the explicit opt-out of that arm.
    expect(parseFanoutConfig({ executors: [{ kind: 'native', label: 'opus' }] }).containment.churnCumulativeThreshold)
      .toBe(12);
    expect(parseFanoutConfig({
      containment: { churnCumulativeThreshold: 0 },
      executors: [{ kind: 'native', label: 'opus' }],
    }).containment.churnCumulativeThreshold).toBe(0);
    expect(parseFanoutConfig({
      containment: { churnCumulativeThreshold: 40 },
      executors: [{ kind: 'native', label: 'opus' }],
    }).containment.churnCumulativeThreshold).toBe(40);
    expect(() => parseFanoutConfig({
      containment: { churnCumulativeThreshold: -1 },
      executors: [{ kind: 'native', label: 'opus' }],
    })).toThrow(ExecutorConfigError);
    expect(() => parseFanoutConfig({
      containment: { churnCumulativeThreshold: 2.5 },
      executors: [{ kind: 'native', label: 'opus' }],
    })).toThrow(ExecutorConfigError);
  });

  it('rejects an unknown containment key by name instead of silently dropping it', () => {
    // The containment block once carried `worktrees`. Object parsing strips unknown keys,
    // so a config still carrying it would parse into a run with no trace of the guard the
    // caller believed they set; the key must fail by name so the stale setting is visible.
    expect(() => parseFanoutConfig({
      containment: { worktrees: true },
      executors: [{ kind: 'native', label: 'opus' }],
    })).toThrowError(/worktrees/);
    expect(() => parseFanoutConfig({
      containment: { worktrees: true },
      models: [{ id: 'native', kind: 'native' }],
      branches: [{ id: 'b1' }],
      replicas: 1,
    })).toThrowError(/worktrees/);
  });

  it('accepts cli-codex as a fan-out lineage', () => {
    const config = parseFanoutConfig({
      executors: [{ kind: 'cli-codex', model: 'gpt-5.6-codex', label: 'codex' }],
    });
    expect(config.executors[0]).toMatchObject({ kind: 'cli-codex', model: 'gpt-5.6-codex' });
  });

  it('accepts per-lineage cli-claude-code configDir in fan-out config', () => {
    const config = parseFanoutConfig({
      executors: [
        { kind: 'cli-claude-code', model: 'claude-fable-5', configDir: '~/.claude-account2', label: 'fable' },
      ],
    });
    expect(config.executors[0].configDir).toBe('~/.claude-account2');
  });

  it('accepts reserved wave assignment metadata without changing defaults', () => {
    const config = parseFanoutConfig({
      executors: [
        {
          kind: 'native',
          label: 'planner',
          depends_on: ['prep'],
          touches: ['.skilled/skills/system-deep-loop/runtime/scripts/**'],
        },
      ],
    });
    expect(config.assignment_model).toBe('flat_pool');
    expect(config.executors[0]).toMatchObject({
      assignment_model: 'flat_pool',
      depends_on: ['prep'],
      touches: ['.skilled/skills/system-deep-loop/runtime/scripts/**'],
    });
  });

  it('accepts wave as a guarded schema value for fan-out and lineages', () => {
    const config = parseFanoutConfig({
      assignment_model: 'wave',
      executors: [{ kind: 'native', label: 'planner', assignment_model: 'wave' }],
    });
    expect(config.assignment_model).toBe('wave');
    expect(config.executors[0].assignment_model).toBe('wave');
  });

  it('honors explicit concurrency, max retries, lag ceiling, heartbeat, count, and per-lineage iterations', () => {
    const config = parseFanoutConfig({
      concurrency: 3,
      maxRetries: 1,
      lagCeilingMs: 50,
      progressHeartbeatSeconds: 0.25,
      executors: [{ kind: 'native', label: 'opus', count: 5, iterations: 5 }],
    });
    expect(config.concurrency).toBe(3);
    expect(config.maxRetries).toBe(1);
    expect(config.lagCeilingMs).toBe(50);
    expect(config.progressHeartbeatSeconds).toBe(0.25);
    expect(config.executors[0].count).toBe(5);
    expect(config.executors[0].iterations).toBe(5);
  });

  it('rejects a negative fan-out retry budget', () => {
    expect(() => parseFanoutConfig({ maxRetries: -1, executors: [{ kind: 'native', label: 'opus' }] })).toThrow(
      ExecutorConfigError,
    );
  });

  it('rejects a stop policy smuggled into the fan-out config instead of the CLI flag', () => {
    // Silently dropping this one is worse than most config mistakes: the caller
    // believes they pinned forced depth, the run stops on convergence instead,
    // and the resulting lineage looks legitimately converged in the artifacts.
    expect(() => parseFanoutConfig({
      stopPolicy: 'max-iterations',
      executors: [{ kind: 'native', label: 'opus' }],
    })).toThrow(ExecutorConfigError);
    expect(() => parseFanoutConfig({
      stopPolicy: 'max-iterations',
      models: [{ id: 'native', kind: 'native' }],
      branches: [{ id: 'branch' }],
      replicas: 1,
    })).toThrow(ExecutorConfigError);
  });

  it('rejects negative fan-out observability thresholds', () => {
    expect(() => parseFanoutConfig({ lagCeilingMs: -1, executors: [{ kind: 'native', label: 'opus' }] })).toThrow(
      ExecutorConfigError,
    );
    expect(() => parseFanoutConfig({ progressHeartbeatSeconds: -0.1, executors: [{ kind: 'native', label: 'opus' }] })).toThrow(
      ExecutorConfigError,
    );
  });

  it('reuses per-executor kind validation for retired kinds', () => {
    const retiredKind = ['cli', 'gemini'].join('-');
    expect(() => parseFanoutConfig({ executors: [{ kind: retiredKind, label: 'gpt' }] })).toThrow(ExecutorConfigError);
  });

  it('reuses per-executor flag-support validation (cli-opencode rejects serviceTier)', () => {
    expect(() =>
      parseFanoutConfig({ executors: [{ kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', serviceTier: 'fast', label: 'opencode' }] }),
    ).toThrow(ExecutorConfigError);
  });

  it('rejects an empty executors array', () => {
    expect(() => parseFanoutConfig({ executors: [] })).toThrow(ExecutorConfigError);
  });

  it('rejects a label that is not dir-safe', () => {
    expect(() => parseFanoutConfig({ executors: [{ kind: 'native', label: 'Bad Label' }] })).toThrow(ExecutorConfigError);
  });

  it('rejects duplicate lineage labels', () => {
    expect(() =>
      parseFanoutConfig({ executors: [{ kind: 'native', label: 'a' }, { kind: 'native', label: 'a' }] }),
    ).toThrow(ExecutorConfigError);
  });
});

describe('fan-out schema hard ceilings', () => {
  function manyNativeExecutors(count: number) {
    return Array.from({ length: count }, (_, index) => ({ kind: 'native' as const, label: `seat-${index}` }));
  }

  it('rejects concurrency above the hard max of 8', () => {
    expect(() =>
      parseFanoutConfig({ concurrency: 9, executors: [{ kind: 'native', label: 'opus' }] }),
    ).toThrow(ExecutorConfigError);
  });

  it('accepts concurrency at the hard max of 8', () => {
    expect(
      parseFanoutConfig({ concurrency: 8, executors: [{ kind: 'native', label: 'opus' }] }).concurrency,
    ).toBe(8);
  });

  it('rejects concurrency 0, 9, "3" and 2.5 with two lineages, naming the field', () => {
    // A width the pool can never run must fail the run as bad input; substituting a serial
    // width would start work nobody asked for and hide the caller's mistake.
    const executors = [
      { kind: 'native' as const, label: 'opus' },
      { kind: 'native' as const, label: 'sonnet' },
    ];
    for (const concurrency of [0, 9, '3', 2.5]) {
      expect(() => parseFanoutConfig({ concurrency, executors })).toThrow(ExecutorConfigError);
      expect(() => parseFanoutConfig({ concurrency, executors })).toThrowError(/concurrency/);
    }
  });

  it('accepts concurrency 3 with two lineages', () => {
    expect(parseFanoutConfig({
      concurrency: 3,
      executors: [
        { kind: 'native', label: 'opus' },
        { kind: 'native', label: 'sonnet' },
      ],
    }).concurrency).toBe(3);
  });

  it('rejects maxRetries above the hard max of 5', () => {
    expect(() =>
      parseFanoutConfig({ maxRetries: 6, executors: [{ kind: 'native', label: 'opus' }] }),
    ).toThrow(ExecutorConfigError);
  });

  it('accepts maxRetries at the hard max of 5', () => {
    expect(
      parseFanoutConfig({ maxRetries: 5, executors: [{ kind: 'native', label: 'opus' }] }).maxRetries,
    ).toBe(5);
  });

  it('rejects a per-lineage count above the hard max of 16', () => {
    expect(() =>
      parseFanoutConfig({ executors: [{ kind: 'native', label: 'opus', count: 17 }] }),
    ).toThrow(ExecutorConfigError);
  });

  it('accepts a per-lineage count at the hard max of 16', () => {
    expect(
      parseFanoutConfig({ executors: [{ kind: 'native', label: 'opus', count: 16 }] }).executors[0].count,
    ).toBe(16);
  });

  it('rejects more than 16 executors in a single fan-out block', () => {
    expect(() => parseFanoutConfig({ executors: manyNativeExecutors(17) })).toThrow(ExecutorConfigError);
  });

  it('accepts exactly 16 executors in a single fan-out block', () => {
    expect(parseFanoutConfig({ executors: manyNativeExecutors(16) }).executors).toHaveLength(16);
  });

  it('rejects a lag ceiling above the hard max of 5 minutes', () => {
    expect(() =>
      parseFanoutConfig({ lagCeilingMs: 300_001, executors: [{ kind: 'native', label: 'opus' }] }),
    ).toThrow(ExecutorConfigError);
  });

  it('accepts a lag ceiling at the hard max of 5 minutes', () => {
    expect(
      parseFanoutConfig({ lagCeilingMs: 300_000, executors: [{ kind: 'native', label: 'opus' }] }).lagCeilingMs,
    ).toBe(300_000);
  });

  it('rejects a zero lag ceiling because stall/lag detection is non-disableable in autonomous mode', () => {
    expect(() =>
      parseFanoutConfig({ lagCeilingMs: 0, executors: [{ kind: 'native', label: 'opus' }] }),
    ).toThrow(ExecutorConfigError);
  });

  it('rejects timeoutSeconds above the hard max of 3600 on a single executor', () => {
    expect(() =>
      parseExecutorConfig({ kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', timeoutSeconds: 3601 }),
    ).toThrow(ExecutorConfigError);
  });

  it('accepts timeoutSeconds at the hard max of 3600 on a single executor', () => {
    expect(
      parseExecutorConfig({ kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', timeoutSeconds: 3600 }).timeoutSeconds,
    ).toBe(3600);
  });

  it('rejects timeoutSeconds above the hard max of 3600 on a fan-out lineage', () => {
    expect(() =>
      parseFanoutConfig({
        executors: [{ kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', label: 'opus', timeoutSeconds: 3601 }],
      }),
    ).toThrow(ExecutorConfigError);
  });

  it('accepts a fan-out config that sits exactly at every new ceiling at once', () => {
    const config = parseFanoutConfig({
      concurrency: 8,
      maxRetries: 5,
      lagCeilingMs: 300_000,
      executors: [
        {
          kind: 'cli-opencode',
          model: 'opencode-go/deepseek-v4.1-flash',
          label: 'opus',
          count: 16,
          timeoutSeconds: 3600,
        },
      ],
    });
    expect(config).toMatchObject({
      concurrency: 8,
      maxRetries: 5,
      lagCeilingMs: 300_000,
    });
    expect(config.executors[0]).toMatchObject({ count: 16, timeoutSeconds: 3600 });
  });
});

describe('expandLineages', () => {
  it('keeps the base label when count is 1', () => {
    const config = parseFanoutConfig({ executors: [{ kind: 'native', label: 'opus', count: 1 }] });
    expect(expandLineages(config).map((l) => l.label)).toEqual(['opus']);
  });

  it('expands count>1 into numbered single-replica lineages', () => {
    const config = parseFanoutConfig({
      executors: [
        { kind: 'cli-opencode', model: 'minimax-coding-plan/MiniMax-M2.7-highspeed', label: 'minimax', count: 3 },
        { kind: 'native', label: 'opus', count: 2 },
      ],
    });
    const lineages = expandLineages(config);
    expect(lineages.map((l) => l.label)).toEqual(['minimax-1', 'minimax-2', 'minimax-3', 'opus-1', 'opus-2']);
    expect(lineages.every((l) => l.count === 1)).toBe(true);
  });

  it('expands models by branches by replicas in stable model-first order', () => {
    const manifest = {
      models: [
        { id: 'sol', kind: 'cli-codex' as const, model: 'gpt-6-sol', liveTools: { webSearch: 'live' as const } },
        { id: 'glm', kind: 'cli-opencode' as const, model: 'zai-coding-plan/glm-5.2', liveTools: { webSearch: 'live' as const } },
      ],
      branches: [{ id: 'discover' }, { id: 'challenge' }, { id: 'synthesize' }],
      replicas: 2,
    };
    const first = expandLineages(parseFanoutConfig(manifest));
    const second = expandLineages(parseFanoutConfig(manifest));

    expect(first).toHaveLength(12);
    expect(first.map((lineage) => lineage.label)).toEqual([
      'discover-sol-r1', 'discover-sol-r2',
      'challenge-sol-r1', 'challenge-sol-r2',
      'synthesize-sol-r1', 'synthesize-sol-r2',
      'discover-glm-r1', 'discover-glm-r2',
      'challenge-glm-r1', 'challenge-glm-r2',
      'synthesize-glm-r1', 'synthesize-glm-r2',
    ]);
    expect(second).toEqual(first);
    expect(new Set(first.map((lineage) => lineage.label)).size).toBe(12);
    expect(first.every((lineage) => lineage.count === 1)).toBe(true);
  });

  it('keeps the legacy executors and count expansion byte-stable apart from the normalized policy default', () => {
    const config = parseFanoutConfig({
      executors: [
        { kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', label: 'glm', count: 2 },
        { kind: 'native', label: 'native', count: 1 },
      ],
    });
    const lineages = expandLineages(config);
    expect(lineages.map(({ label, kind, model, count }) => ({ label, kind, model, count }))).toEqual([
      { label: 'glm-1', kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', count: 1 },
      { label: 'glm-2', kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash', count: 1 },
      { label: 'native', kind: 'native', model: null, count: 1 },
    ]);
    expect(lineages.every((lineage) => lineage.liveTools.webSearch === 'inherit')).toBe(true);
  });

  it('rejects mixed forms, duplicate or invalid ids, compiled collisions, and oversized products', () => {
    expect(() => parseFanoutConfig({
      executors: [{ kind: 'native', label: 'legacy' }],
      models: [{ id: 'native', kind: 'native' }],
      branches: [{ id: 'branch' }],
      replicas: 1,
    })).toThrow(ExecutorConfigError);
    expect(() => parseFanoutConfig({
      models: [{ id: 'same', kind: 'native' }, { id: 'same', kind: 'native' }],
      branches: [{ id: 'branch' }],
      replicas: 1,
    })).toThrowError(/duplicate model id 'same'/);
    expect(() => parseFanoutConfig({
      models: [{ id: 'model', kind: 'native' }],
      branches: [{ id: 'Bad Branch' }],
      replicas: 1,
    })).toThrow(ExecutorConfigError);
    expect(() => parseFanoutConfig({
      models: [{ id: 'c', kind: 'native' }, { id: 'b-c', kind: 'native' }],
      branches: [{ id: 'a-b' }, { id: 'a' }],
      replicas: 1,
    })).toThrowError(/compiled lineage label 'a-b-c-r1' collides/);
    expect(() => parseFanoutConfig({
      models: Array.from({ length: 16 }, (_, index) => ({ id: `model-${index}`, kind: 'native' })),
      branches: Array.from({ length: 16 }, (_, index) => ({ id: `branch-${index}` })),
      replicas: 2,
    })).toThrowError(/expands to 512 lineages; maximum is 256/);
  });
});

describe('fan-out priority and preempt controls', () => {
  it('accepts a lineage priority 0, 9 or null and defaults an unset one to null', () => {
    for (const priority of [0, 9, null]) {
      expect(parseFanoutConfig({
        executors: [{ kind: 'native', label: 'opus', priority }],
      }).executors[0].priority).toBe(priority);
    }
    expect(parseFanoutConfig({ executors: [{ kind: 'native', label: 'opus' }] }).executors[0].priority).toBeNull();
  });

  it('rejects priority 10, -1, 1.5 and "1" with an error naming priority', () => {
    // A rank outside the band is a caller's arithmetic error, and a coerced rank would run
    // the pool in an order nobody asked for; the path in the message names the field.
    for (const priority of [10, -1, 1.5, '1']) {
      const parse = () => parseFanoutConfig({ executors: [{ kind: 'native', label: 'opus', priority }] });
      expect(parse).toThrow(ExecutorConfigError);
      expect(parse).toThrowError(/priority/);
    }
  });

  it('defaults the aging window to ten minutes and refuses a non-positive one', () => {
    // Aging bounds a starvation, so a window of zero or less would let one lineage hold the
    // front forever; the default keeps a rank-9 wait under ninety minutes.
    expect(parseFanoutConfig({
      executors: [{ kind: 'native', label: 'opus' }],
    }).priorityAgeUpMs).toBe(600000);
    expect(parseFanoutConfig({
      priorityAgeUpMs: 60_000,
      executors: [{ kind: 'native', label: 'opus' }],
    }).priorityAgeUpMs).toBe(60_000);
    for (const priorityAgeUpMs of [0, -1, 1.5]) {
      const parse = () => parseFanoutConfig({
        priorityAgeUpMs,
        executors: [{ kind: 'native', label: 'opus' }],
      });
      expect(parse).toThrow(ExecutorConfigError);
      expect(parse).toThrowError(/priorityAgeUpMs/);
    }
  });

  it('defaults the preempt grace to thirty minutes and refuses a non-positive one', () => {
    expect(parseFanoutConfig({
      executors: [{ kind: 'native', label: 'opus' }],
    }).preemptGraceMs).toBe(1800000);
    expect(parseFanoutConfig({
      preemptGraceMs: 90_000,
      executors: [{ kind: 'native', label: 'opus' }],
    }).preemptGraceMs).toBe(90_000);
    for (const preemptGraceMs of [0, -1]) {
      expect(() => parseFanoutConfig({
        preemptGraceMs,
        executors: [{ kind: 'native', label: 'opus' }],
      })).toThrow(ExecutorConfigError);
    }
  });

  it('carries a manifest branch priority to its compiled lineages and replicas', () => {
    const config = parseFanoutConfig({
      models: [{ id: 'glm', kind: 'cli-opencode', model: 'opencode-go/deepseek-v4.1-flash' }],
      branches: [{ id: 'urgent', priority: 1 }, { id: 'later' }],
      replicas: 2,
    });
    expect(config.executors.map(({ label, priority }) => ({ label, priority }))).toEqual([
      { label: 'urgent-glm-r1', priority: 1 },
      { label: 'urgent-glm-r2', priority: 1 },
      { label: 'later-glm-r1', priority: null },
      { label: 'later-glm-r2', priority: null },
    ]);
    expect(expandLineages(config).map((lineage) => lineage.priority)).toEqual([1, 1, null, null]);
  });

  it('lets every replica of a legacy lineage inherit its priority', () => {
    const config = parseFanoutConfig({
      executors: [{ kind: 'native', label: 'opus', count: 3, priority: 3 }],
    });
    expect(expandLineages(config).map(({ label, priority }) => ({ label, priority }))).toEqual([
      { label: 'opus-1', priority: 3 },
      { label: 'opus-2', priority: 3 },
      { label: 'opus-3', priority: 3 },
    ]);
  });
});

describe('PI_SUPPORTED_MODELS / isPiModelAllowed', () => {
  it('contains exactly the operator-confirmed picker ids, the OpenRouter-routed Flash variant and the two opencode-go routes', () => {
    expect([...PI_SUPPORTED_MODELS].sort()).toEqual([
      'deepseek/deepseek-v4-flash-vision-exp',
      'gpt-6-luna',
      'gpt-6-sol',
      'gpt-6.1-terra',
      'gpt-6.2-sol',
      'gpt-6.3-astra',
      'minimax-m3',
      'opencode-go/deepseek-v4.1-flash',
      'opencode-go/muse-ember-1.1',
    ]);
  });

  it.each(['cli-opencode', 'cli-pi'])('refuses a %s executor that names no model, alone and in a fan-out', (kind) => {
    const refusal = `${kind} needs a model`;
    expect(() => parseExecutorConfig({ kind })).toThrow(refusal);
    expect(() => parseExecutorConfig({ kind, model: null })).toThrow(refusal);
    expect(() => parseFanoutConfig({ executors: [{ kind, label: 'one' }] })).toThrow(`executors.0.model: ${refusal}`);
    expect(parseExecutorConfig({ kind, model: 'gpt-6-luna' }).model).toBe('gpt-6-luna');
  });

  it('rejects the undated deepseek-v4.1-flash, which pi no longer registers', () => {
    expect(isPiModelAllowed('deepseek-v4.1-flash')).toBe(false);
  });

  it('routes its opencode-go models through a provider the Pi config still declares', () => {
    const config = JSON.parse(readFileSync(resolve(REPO_ROOT, '.pi', 'models.json'), 'utf8')) as {
      providers?: Record<string, unknown>;
    };
    expect(PI_SUPPORTED_MODELS.some((model) => model.startsWith('opencode-go/'))).toBe(true);
    expect(Object.keys(config.providers ?? {})).toContain('opencode-go');
  });

  // The shipped Pi settings name no private provider, so a vendoring project runs Pi on its
  // own provider without an overlay. Every dispatch names its model, so the enabled list and
  // its order are the operator's to choose.
  it('ships no default provider and no default model', () => {
    const settings = JSON.parse(readFileSync(resolve(REPO_ROOT, '.pi', 'settings.json'), 'utf8')) as {
      defaultProvider?: string;
      defaultModel?: string;
    };
    expect(settings.defaultProvider).toBeUndefined();
    expect(settings.defaultModel).toBeUndefined();
  });

  it('lets the pi-blackhole workers fall back to the session model', () => {
    const blackhole = JSON.parse(readFileSync(resolve(REPO_ROOT, '.pi', 'pi-blackhole-config.json'), 'utf8')) as {
      model?: unknown;
      sessionFallback?: boolean;
    };
    expect(blackhole.model).toBeUndefined();
    expect(blackhole.sessionFallback).toBe(true);
  });

  it('accepts every allowlisted id', () => {
    for (const model of PI_SUPPORTED_MODELS) {
      expect(isPiModelAllowed(model)).toBe(true);
    }
  });

  it('rejects an out-of-roster id', () => {
    expect(isPiModelAllowed('gpt-3.5-turbo')).toBe(false);
  });

  it('rejects the router alias auto', () => {
    expect(isPiModelAllowed('auto')).toBe(false);
  });

  it('rejects the retired Cline and MiMo v2.6 routes', () => {
    for (const model of ['cline-pass/deepseek-v4.1-flash', 'mimo-v2.6-pro', 'mimo-v2.6-flash']) {
      expect(isPiModelAllowed(model)).toBe(false);
    }
  });
});

describe('VIBE_SUPPORTED_MODELS / isVibeSupportedModel', () => {
  it('restricts Vibe to its roster aliases', () => {
    expect([...VIBE_SUPPORTED_MODELS]).toEqual(['deepseek-flash', 'mistral-5-flash']);
    for (const model of VIBE_SUPPORTED_MODELS) expect(isVibeSupportedModel(model)).toBe(true);
  });

  it('rejects a provider model name that is not a roster alias', () => {
    expect(isVibeSupportedModel('mistral-medium-3.5')).toBe(false);
    expect(isVibeSupportedModel('deepseek-v4-1-flash-1017')).toBe(false);
    expect(isVibeSupportedModel(['deepseek-v4-1-flash', '1214'].join('-'))).toBe(false);
    expect(isVibeSupportedModel(['deepseek-flash', '1214'].join('-'))).toBe(false);
    expect(isVibeSupportedModel('mistral-5-0-flash')).toBe(false);
  });
});

describe('isFlashMaxDefaultModel / resolveReasoningEffortForModel', () => {
  it('matches DeepSeek V4 Flash bare, provider-prefixed and the OpenRouter -latest variant', () => {
    expect(isFlashMaxDefaultModel('deepseek-v4-flash')).toBe(true);
    expect(isFlashMaxDefaultModel('deepseek-v4-flash-vision-exp')).toBe(true);
    expect(isFlashMaxDefaultModel('deepseek-v4.1-flash')).toBe(true);
    expect(isFlashMaxDefaultModel('opencode-go/deepseek-v4.1-flash')).toBe(true);
    expect(isFlashMaxDefaultModel('deepseek/deepseek-v4-flash')).toBe(true);
    expect(isFlashMaxDefaultModel('deepseek/deepseek-v4-flash-latest')).toBe(true);
    expect(isFlashMaxDefaultModel('deepseek-v4.1-flash-1215')).toBe(false);
  });

  it('does not match other max variants, an off-roster OpenRouter id, the OpenRouter Luna, or other models', () => {
    expect(isFlashMaxDefaultModel('deepseek-v4-flash-max')).toBe(false);
    expect(isFlashMaxDefaultModel('deepseek/deepseek-v4-flash-max')).toBe(false);
    expect(isFlashMaxDefaultModel('minimax-m3')).toBe(false);
    expect(isFlashMaxDefaultModel('google/gemini-3.8-flash')).toBe(false);
    expect(isFlashMaxDefaultModel('openai/gpt-6-luna')).toBe(false);
  });

  it('runs a Flash model at max only when no effort is named and leaves other models unchanged', () => {
    expect(resolveReasoningEffortForModel('deepseek-v4-flash', 'high')).toBe('high');
    expect(resolveReasoningEffortForModel('deepseek-v4-flash', null)).toBe('max');
    expect(resolveReasoningEffortForModel('deepseek-v4-flash', undefined)).toBe('max');
    expect(resolveReasoningEffortForModel('deepseek/deepseek-v4-flash-latest', 'low')).toBe('low');
    expect(resolveReasoningEffortForModel('opencode-go/deepseek-v4.1-flash', 'low')).toBe('low');
    expect(resolveReasoningEffortForModel('minimax-m3', 'high')).toBe('high');
    expect(resolveReasoningEffortForModel('minimax-m3', null)).toBe(null);
  });

  it('leaves a non-Flash model at its requested effort', () => {
    expect(resolveReasoningEffortForModel('opencode-go/deepseek-v4.1-flash', undefined)).toBe('max');
    expect(resolveReasoningEffortForModel('gpt-6-sol', 'high')).toBe('high');
  });
});
