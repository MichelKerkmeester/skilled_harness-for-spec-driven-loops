// ───────────────────────────────────────────────────────────────────
// MODULE: Context budget tests
// ───────────────────────────────────────────────────────────────────
// Golden coverage for the context budget translation: the lib's per-kind
// mapping, the argv each fan-out adapter emits with a budget set, the
// invocation fingerprint staying identical with and without one, and the
// quota failover path carrying the budget and the handoff file.

import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

import { EXECUTOR_ADAPTER_CAPABILITIES, EXECUTOR_KINDS } from '../../lib/deep-loop/executor-config.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const scriptsDir = resolve(here, '..', '..', 'scripts');
const requireCjs = createRequire(import.meta.url);
const {
  applyContextBudget,
  applyConfigToml,
  formatNotSupportedWarnings,
} = requireCjs(join(scriptsDir, 'lib', 'context-budget.cjs')) as {
  applyContextBudget: (kind: string, budget: unknown) => {
    kind: string;
    args: string[];
    env: Record<string, string>;
    configToml: { topLevel: string[]; sections: { name: string; lines: string[] }[] };
    applied: { control: string; surface: string; detail: string }[];
    notSupported: { control: string; reason: string }[];
  };
  applyConfigToml: (configPath: string, configToml: unknown) => void;
  formatNotSupportedWarnings: (translation: unknown) => string[];
};
const { buildLineageCommand } = requireCjs(join(scriptsDir, 'fanout-run.cjs')) as {
  buildLineageCommand: (
    lineage: Record<string, unknown>,
    prompt: string,
    resolvedSandbox: string,
    resolvedPermission: string,
    options?: Record<string, unknown>,
  ) => {
    command: string;
    args: string[];
    input?: string;
    env?: Record<string, string>;
    effectiveConfig: Record<string, unknown>;
    invocationFingerprint: string;
  };
};
const FAILOVER_SCRIPT = join(scriptsDir, 'quota-failover-run.cjs');

const PROMPT = 'budget-probe prompt';
const BUDGET = { compactAtTokens: 100000, toolOutputBytes: 8000, skipProjectContext: true };
const MODEL = 'opencode-go/deepseek-v4.1-flash';

const tempDirs: string[] = [];
afterEach(() => {
  while (tempDirs.length > 0) rmSync(tempDirs.pop() as string, { recursive: true, force: true });
});

function makeTempDir(prefix: string): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  tempDirs.push(dir);
  return dir;
}

function stubEnv(): NodeJS.ProcessEnv {
  const binDir = makeTempDir('ctx-budget-bin-');
  const versions: Record<string, string> = { opencode: '2.3.2', vibe: 'vibe 3.2.4' };
  for (const name of ['codex', 'claude', 'opencode', 'pi', 'vibe']) {
    const probe = versions[name]
      ? `if [ "$1" = "--version" ]; then echo '${versions[name]}'; exit 0; fi\n`
      : '';
    writeFileSync(join(binDir, name), `#!/bin/sh\n${probe}exit 0\n`, { mode: 0o755 });
  }
  const env: NodeJS.ProcessEnv = { ...process.env, PATH: `${binDir}:${process.env.PATH ?? ''}` };
  delete env.OPENCODE_BIN;
  return env;
}

function stubRepo(): string {
  const repoRoot = makeTempDir('ctx-budget-repo-');
  mkdirSync(join(repoRoot, '.vibe'), { recursive: true });
  writeFileSync(join(repoRoot, '.vibe', 'config.toml'), '[[providers]]\nname = "mistral"\n');
  writeFileSync(join(repoRoot, '.vibe', 'hooks.toml'), '');
  return repoRoot;
}

const PROBE_MODEL: Record<string, string | null> = {
  'cli-codex': 'gpt-6-luna',
  'cli-claude-code': 'claude-opus-4-8',
  'cli-opencode': 'openai/gpt-6-luna',
  'cli-pi': 'gpt-6-luna',
  'cli-mistral-vibe': 'deepseek-flash',
};

function resolveOpencodeAgentsFromInline({ env }: { env: Record<string, string | undefined> }): unknown {
  const inline = JSON.parse(env.OPENCODE_CONFIG_CONTENT ?? '{}') as {
    permission?: Record<string, string>;
  };
  const rules = (map: Record<string, string> = {}) =>
    Object.entries(map).map(([action, effect]) => ({ action, resource: '*', effect }));
  return [{
    id: 'build',
    permissions: [{ action: '*', resource: '*', effect: 'allow' }, ...rules(inline.permission)],
  }];
}

// Build one kind's command with and without the budget, into the same lineage
// directory so the two fingerprints are comparable.
function buildPair(kind: string) {
  const env = stubEnv();
  const repoRoot = stubRepo();
  const lineageDir = makeTempDir('ctx-budget-lineage-');
  const lineage = (budget: unknown) => ({
    kind,
    model: PROBE_MODEL[kind],
    reasoningEffort: null,
    sandboxMode: 'workspace-write',
    ...(budget ? { contextBudget: budget } : {}),
  });
  const options = {
    env,
    executableVersion: 'stub 1.0.0',
    directoryRoot: repoRoot,
    repoRoot,
    lineageDir,
    resolveOpencodeAgents: resolveOpencodeAgentsFromInline,
  };
  const permission = 'acceptEdits';
  const plain = buildLineageCommand(lineage(null), PROMPT, 'workspace-write', permission, options);
  const budgeted = buildLineageCommand(lineage(BUDGET), PROMPT, 'workspace-write', permission, options);
  return { plain, budgeted, lineageDir, repoRoot };
}

describe('context-budget lib mapping', () => {
  it('maps each control to the surface its kind exposes, and reports the rest', () => {
    const codex = applyContextBudget('cli-codex', BUDGET);
    expect(codex.args).toEqual(['-c', 'model_auto_compact_token_limit=100000', '-c', 'project_doc_max_bytes=0']);
    expect(codex.env).toEqual({});
    expect(codex.notSupported.map((entry) => entry.control)).toEqual(['toolOutputBytes']);

    const claude = applyContextBudget('cli-claude-code', BUDGET);
    expect(claude.args).toEqual([]);
    expect(claude.env).toEqual({
      CLAUDE_CODE_AUTO_COMPACT_WINDOW: '100000',
      BASH_MAX_OUTPUT_LENGTH: '8000',
      CLAUDE_CODE_DISABLE_CLAUDE_MDS: '1',
    });
    expect(claude.notSupported).toEqual([]);

    const opencode = applyContextBudget('cli-opencode', BUDGET);
    expect(opencode.args).toEqual([]);
    expect(opencode.env).toEqual({ OPENCODE_DISABLE_PROJECT_CONFIG: '1' });
    expect(opencode.notSupported.map((entry) => entry.control)).toEqual(['compactAtTokens', 'toolOutputBytes']);

    const pi = applyContextBudget('cli-pi', BUDGET);
    expect(pi.args).toEqual(['--no-context-files']);
    expect(pi.env).toEqual({});
    expect(pi.notSupported.map((entry) => entry.control)).toEqual(['compactAtTokens', 'toolOutputBytes']);

    const vibe = applyContextBudget('cli-mistral-vibe', BUDGET);
    expect(vibe.args).toEqual([]);
    expect(vibe.env).toEqual({});
    expect(vibe.configToml.topLevel).toEqual(['auto_compact_threshold = 100000']);
    expect(vibe.configToml.sections).toEqual([{ name: 'tools.bash', lines: ['max_output_bytes = 8000'] }]);
    expect(vibe.notSupported.map((entry) => entry.control)).toEqual(['skipProjectContext']);
  });

  it('reports every set control as not supported for a kind with no subprocess', () => {
    const native = applyContextBudget('native', BUDGET);
    expect(native.args).toEqual([]);
    expect(native.env).toEqual({});
    expect(native.notSupported.map((entry) => entry.control)).toEqual(
      ['compactAtTokens', 'toolOutputBytes', 'skipProjectContext'],
    );
    expect(native.notSupported[0].reason).toContain('parent session');
  });

  it('does nothing for a null budget or a budget with no control set', () => {
    for (const budget of [null, {}, { compactAtTokens: null, toolOutputBytes: null, skipProjectContext: false }]) {
      const translation = applyContextBudget('cli-codex', budget);
      expect(translation.args).toEqual([]);
      expect(translation.env).toEqual({});
      expect(translation.applied).toEqual([]);
      expect(translation.notSupported).toEqual([]);
    }
  });

  it('never enables pi compaction on a budget, because no threshold control is known', () => {
    const pi = applyContextBudget('cli-pi', { compactAtTokens: 50000 });
    expect(pi.args).toEqual([]);
    expect(pi.notSupported).toHaveLength(1);
    expect(pi.notSupported[0].reason).toContain('compaction stays off');
  });

  it('formats one warning line per not-supported control', () => {
    const translation = applyContextBudget('cli-opencode', BUDGET);
    const warnings = formatNotSupportedWarnings(translation);
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toContain('[context-budget] cli-opencode: compactAtTokens not supported:');
  });
});

describe('context-budget config file surface', () => {
  it('inserts a top-level key before the first section header', () => {
    const dir = makeTempDir('ctx-budget-toml-');
    const configPath = join(dir, 'config.toml');
    writeFileSync(configPath, 'top = 1\n\n[tools.bash]\nexisting = 2\n');
    applyConfigToml(configPath, { topLevel: ['auto_compact_threshold = 100000'], sections: [] });
    const text = readFileSync(configPath, 'utf8');
    expect(text.indexOf('auto_compact_threshold = 100000')).toBeLessThan(text.indexOf('[tools.bash]'));
    expect(text).toContain('top = 1');
  });

  it('replaces an existing key instead of duplicating it', () => {
    const dir = makeTempDir('ctx-budget-toml-');
    const configPath = join(dir, 'config.toml');
    writeFileSync(configPath, 'auto_compact_threshold = 5\n\n[other]\nx = 1\n');
    applyConfigToml(configPath, { topLevel: ['auto_compact_threshold = 100000'], sections: [] });
    const text = readFileSync(configPath, 'utf8');
    expect(text.match(/auto_compact_threshold/g)).toHaveLength(1);
    expect(text).toContain('auto_compact_threshold = 100000');
  });

  it('adds a missing section at the end and fills an existing one in place', () => {
    const dir = makeTempDir('ctx-budget-toml-');
    const configPath = join(dir, 'config.toml');
    writeFileSync(configPath, '[tools.bash]\nmax_output_bytes = 16\n\n[other]\nx = 1\n');
    applyConfigToml(configPath, {
      topLevel: [],
      sections: [{ name: 'tools.bash', lines: ['max_output_bytes = 8000'] }, { name: 'new.section', lines: ['k = 1'] }],
    });
    const text = readFileSync(configPath, 'utf8');
    expect(text.match(/max_output_bytes/g)).toHaveLength(1);
    expect(text).toContain('max_output_bytes = 8000');
    expect(text.indexOf('max_output_bytes = 8000')).toBeLessThan(text.indexOf('[other]'));
    expect(text).toContain('[new.section]\nk = 1');
  });
});

describe('context-budget adapter wiring', () => {
  it.each(EXECUTOR_KINDS.filter((kind) => kind !== 'native'))(
    '%s: the budget rides its recorded surface and the fingerprint is unchanged',
    (kind) => {
      const record = EXECUTOR_ADAPTER_CAPABILITIES[kind as keyof typeof EXECUTOR_ADAPTER_CAPABILITIES];
      const { plain, budgeted, lineageDir } = buildPair(kind);

      expect(budgeted.invocationFingerprint).toBe(plain.invocationFingerprint);
      expect(budgeted.effectiveConfig.contextBudget).toBeDefined();

      switch (record.contextBudgetSurface) {
        case 'flag': {
          const budgetArgs = applyContextBudget(kind, BUDGET).args;
          expect(budgetArgs.length).toBeGreaterThan(0);
          for (const arg of budgetArgs) expect(budgeted.args).toContain(arg);
          // Flag entries land before the trailing prompt or stdin marker.
          const promptIndex = budgeted.args.indexOf(PROMPT);
          const lastBudgetIndex = budgeted.args.lastIndexOf(budgetArgs[budgetArgs.length - 1]);
          if (promptIndex !== -1) expect(lastBudgetIndex).toBeLessThan(promptIndex);
          else expect(budgeted.args[budgeted.args.length - 1]).toBe('-');
          break;
        }
        case 'env': {
          const budgetEnv = applyContextBudget(kind, BUDGET).env;
          for (const [key, value] of Object.entries(budgetEnv)) {
            expect(budgeted.env?.[key]).toBe(value);
          }
          expect(budgeted.args).toEqual(plain.args);
          break;
        }
        case 'config-file': {
          const configPath = join(lineageDir, 'vibe-home', 'config.toml');
          const text = readFileSync(configPath, 'utf8');
          expect(text).toContain('auto_compact_threshold = 100000');
          expect(text).toContain('[tools.bash]');
          expect(text).toContain('max_output_bytes = 8000');
          expect(budgeted.args).toEqual(plain.args);
          break;
        }
        default:
          throw new Error(`${kind} has a command but no budget surface`);
      }
    },
  );

  it('reports the not-supported controls in the effective config', () => {
    const { budgeted } = buildPair('cli-opencode');
    const report = budgeted.effectiveConfig.contextBudget as {
      applied: { control: string }[];
      notSupported: { control: string }[];
    };
    expect(report.applied.map((entry) => entry.control)).toEqual(['skipProjectContext']);
    expect(report.notSupported.map((entry) => entry.control)).toEqual(['compactAtTokens', 'toolOutputBytes']);
  });

  it('keeps the effective config shape exact when no budget is set', () => {
    const { plain } = buildPair('cli-codex');
    expect(plain.effectiveConfig).not.toHaveProperty('contextBudget');
  });

  it('refuses a native lineage command, which takes no budget flags', () => {
    const env = stubEnv();
    expect(() => buildLineageCommand(
      { kind: 'native', contextBudget: BUDGET },
      PROMPT,
      'workspace-write',
      'acceptEdits',
      { env },
    )).toThrow(/native fan-out lineages are not supported/);
  });
});

describe('context-budget quota failover', () => {
  // A fake CLI that records the account, the argv and the budget env it saw.
  const FAKE_CLI = `#!/bin/sh
account="$(basename "\${XDG_DATA_HOME:-\${PI_CODING_AGENT_DIR%/pi-agent}}")"
{
  echo "account=$account"
  echo "argv=$*"
  echo "disable_project_config=\${OPENCODE_DISABLE_PROJECT_CONFIG:-}"
} >> "$FAKE_CALLS"
if [ "$account" = "spent" ]; then echo "$FAKE_LIMIT_TEXT" >&2; exit 1; fi
echo "ok from $account"
`;

  function setupFailover() {
    const root = makeTempDir('ctx-budget-failover-');
    const bin = join(root, 'bin');
    mkdirSync(bin);
    for (const name of ['opencode', 'pi']) {
      writeFileSync(join(bin, name), FAKE_CLI);
      chmodSync(join(bin, name), 0o755);
    }
    const pools = ['spent', 'fresh'].map((account) => {
      const dataHome = join(root, account);
      mkdirSync(join(dataHome, 'opencode'), { recursive: true });
      writeFileSync(join(dataHome, 'opencode', 'auth.json'), '{}');
      mkdirSync(join(dataHome, 'pi-agent'), { recursive: true });
      writeFileSync(join(dataHome, 'pi-agent', 'auth.json'), '{}');
      return { id: `${account}-flash`, model: MODEL, dataHome };
    });
    const poolsFile = join(root, 'quota-pools.json');
    writeFileSync(poolsFile, JSON.stringify({ quotaPools: pools }));
    const piSource = join(root, 'pi-source');
    mkdirSync(piSource);
    const env = {
      PATH: `${bin}:${process.env.PATH}`,
      HOME: root,
      OPENCODE_API_KEY: 'sk-first-account',
      DEEP_LOOP_QUOTA_POOLS_FILE: poolsFile,
      DEEP_LOOP_QUOTA_STATE_FILE: join(root, 'exhausted.json'),
      PI_CODING_AGENT_DIR: piSource,
      FAKE_CALLS: join(root, 'calls.log'),
      FAKE_LIMIT_TEXT: 'Error: OpenCode Go monthly usage limit reached.',
    };
    const run = (args: string[], extraEnv: Record<string, string> = {}) => spawnSync(
      'node',
      [FAILOVER_SCRIPT, ...args],
      { env: { ...env, ...extraEnv }, input: '', encoding: 'utf8' },
    );
    const calls = () => readFileSync(env.FAKE_CALLS, 'utf8');
    return { root, env, run, calls };
  }

  it('carries the budget env into an opencode attempt', () => {
    const { run, calls } = setupFailover();
    const result = run(
      ['opencode', 'run', '-m', MODEL, 'say ok'],
      { DEEP_LOOP_CONTEXT_BUDGET: JSON.stringify({ skipProjectContext: true }) },
    );
    expect(result.status).toBe(0);
    expect(calls()).toContain('disable_project_config=1');
  });

  it('carries the budget argv into a pi attempt, before the prompt', () => {
    const { run, calls } = setupFailover();
    const result = run(
      ['pi', '-p', 'say ok', '--model', MODEL],
      {
        OPENCODE_API_KEY: '',
        DEEP_LOOP_CONTEXT_BUDGET: JSON.stringify({ skipProjectContext: true }),
      },
    );
    expect(result.status).toBe(0);
    const argvLine = calls().split('\n').find((line) => line.startsWith('argv=')) ?? '';
    expect(argvLine).toContain('--no-context-files');
    expect(argvLine.indexOf('--no-context-files')).toBeLessThan(argvLine.indexOf('say ok'));
  });

  it('writes handoff.md from the failed attempt and starts the next attempt by reading it', () => {
    const { root, run, calls } = setupFailover();
    const result = run(['opencode', 'run', '-m', MODEL, 'say ok']);
    expect(result.status).toBe(0);
    const handoffPath = join(root, 'handoff.md');
    expect(existsSync(handoffPath)).toBe(true);
    const handoff = readFileSync(handoffPath, 'utf8');
    expect(handoff).toContain('# Quota failover handoff');
    expect(handoff).toContain('- pool: spent-flash');
    const retryArgv = calls().split('\n').filter((line) => line.startsWith('argv='));
    expect(retryArgv).toHaveLength(2);
    expect(retryArgv[1]).toContain(`Read ${handoffPath} first:`);
    expect(retryArgv[1]).toContain('say ok');
  });

  it('reruns the bare prompt when no handoff can be written', () => {
    const { root, run, calls } = setupFailover();
    // A directory at the handoff path makes the write fail while the state file
    // beside it stays writable.
    mkdirSync(join(root, 'handoff.md'));
    const result = run(['opencode', 'run', '-m', MODEL, 'say ok']);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain('no handoff could be written');
    const retryArgv = calls().split('\n').filter((line) => line.startsWith('argv='));
    expect(retryArgv).toHaveLength(2);
    expect(retryArgv[1]).not.toContain('Read ');
    expect(retryArgv[1]).toContain('say ok');
  });
});
