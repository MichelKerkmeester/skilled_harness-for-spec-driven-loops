// ───────────────────────────────────────────────────────────────────
// MODULE: Context budget tests
// ───────────────────────────────────────────────────────────────────
// Golden coverage for the context budget translation: the lib's per-kind
// mapping, the argv each fan-out adapter emits with a budget set, the
// invocation fingerprint staying identical with and without one, and the
// quota failover path carrying the budget and the handoff file.

import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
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
  buildOpencodePluginConfigDir,
  formatNotSupportedWarnings,
  mergeConfigContent,
  parseBudgetText,
  resolveDefaultBudget,
} = requireCjs(join(scriptsDir, 'lib', 'context-budget.cjs')) as {
  applyContextBudget: (kind: string, budget: unknown) => {
    kind: string;
    args: string[];
    env: Record<string, string>;
    configToml: { topLevel: string[]; sections: { name: string; lines: string[] }[] };
    configJson: Record<string, unknown>;
    applied: { control: string; surface: string; detail: string }[];
    notSupported: { control: string; reason: string }[];
    keepProjectPlugins?: boolean;
  };
  applyConfigToml: (configPath: string, configToml: unknown) => void;
  buildOpencodePluginConfigDir: (input: {
    projectRoot: string;
    env?: Record<string, string | undefined>;
    os?: { tmpdir: () => string; homedir: () => string };
  }) => string;
  formatNotSupportedWarnings: (translation: unknown) => string[];
  mergeConfigContent: (base: string | undefined, configJson: Record<string, unknown>) => string | undefined;
  parseBudgetText: (raw: string | undefined, label: string) => Record<string, unknown> | null | undefined;
  resolveDefaultBudget: (input: {
    env?: Record<string, string | undefined>;
    fileConfig?: Record<string, string>;
    templateBudget?: Record<string, unknown> | null;
  }) => { budget: Record<string, unknown> | null; source: string };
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
  for (const name of ['codex', 'claude', 'opencode', 'pi', 'security', 'vibe']) {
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

const STUB_OPENCODE_CONFIG_DIR = '/stub/opencode-config';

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
    buildOpencodePluginConfigDir: () => STUB_OPENCODE_CONFIG_DIR,
  };
  const permission = 'acceptEdits';
  const plain = buildLineageCommand(lineage(null), PROMPT, 'workspace-write', permission, options);
  const budgeted = buildLineageCommand(lineage(BUDGET), PROMPT, 'workspace-write', permission, options);
  return { plain, budgeted, lineageDir, repoRoot };
}

describe('context-budget lib mapping', () => {
  it('maps each control to the surface its kind exposes, and reports the rest', () => {
    const codex = applyContextBudget('cli-codex', BUDGET);
    expect(codex.args).toEqual([
      '-c', 'model_auto_compact_token_limit=100000',
      '-c', 'tool_output_token_limit=2000',
      '-c', 'project_doc_max_bytes=0',
    ]);
    expect(codex.env).toEqual({});
    expect(codex.notSupported).toEqual([]);

    const claude = applyContextBudget('cli-claude-code', BUDGET);
    expect(claude.args).toEqual(['--settings', '{"bashOutputMaxChars":8000}']);
    expect(claude.env).toEqual({
      CLAUDE_CODE_AUTO_COMPACT_WINDOW: '100000',
      CLAUDE_CODE_DISABLE_CLAUDE_MDS: '1',
    });
    expect(claude.notSupported).toEqual([]);

    const opencode = applyContextBudget('cli-opencode', BUDGET);
    expect(opencode.args).toEqual([]);
    expect(opencode.env).toEqual({
      OPENCODE_DISABLE_PROJECT_CONFIG: '1',
      OPENCODE_DISABLE_CLAUDE_CODE_PROMPT: '1',
    });
    expect(opencode.keepProjectPlugins).toBe(true);
    expect(opencode.configJson).toEqual({ tool_output: { max_bytes: 8000 } });
    expect(opencode.notSupported.map((entry) => entry.control)).toEqual(['compactAtTokens']);

    const pi = applyContextBudget('cli-pi', BUDGET);
    expect(pi.args).toEqual(['--no-context-files']);
    expect(pi.env).toEqual({});
    expect(pi.notSupported.map((entry) => entry.control)).toEqual(['compactAtTokens', 'toolOutputBytes']);

    const vibe = applyContextBudget('cli-mistral-vibe', BUDGET);
    expect(vibe.args).toEqual([]);
    expect(vibe.env).toEqual({});
    expect(vibe.configToml.topLevel).toEqual(['auto_compact_threshold = 100000', 'include_project_context = false']);
    expect(vibe.configToml.sections).toEqual([{ name: 'tools.bash', lines: ['max_output_bytes = 8000'] }]);
    expect(vibe.notSupported).toEqual([]);
  });

  it('rounds a codex byte cap up to whole tokens at four bytes per token', () => {
    const codex = applyContextBudget('cli-codex', { toolOutputBytes: 8001 });
    expect(codex.args).toEqual(['-c', 'tool_output_token_limit=2001']);
  });

  it('sets the claude window floor and a percentage of it for a threshold below the floor', () => {
    const claude = applyContextBudget('cli-claude-code', { compactAtTokens: 60000 });
    expect(claude.env).toEqual({
      CLAUDE_CODE_AUTO_COMPACT_WINDOW: '100000',
      CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: '60',
    });
    expect(claude.applied[0].detail).toContain('window floor');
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
    const translation = applyContextBudget('cli-pi', BUDGET);
    const warnings = formatNotSupportedWarnings(translation);
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toContain('[context-budget] cli-pi: compactAtTokens not supported:');
  });
});

describe('context-budget inline config surface', () => {
  it('merges budget keys into the inherited inline config without dropping its keys', () => {
    const merged = mergeConfigContent(
      JSON.stringify({ permission: { edit: 'deny' }, tool_output: { max_lines: 100 } }),
      { tool_output: { max_bytes: 8000 } },
    );
    expect(JSON.parse(merged as string)).toEqual({
      permission: { edit: 'deny' },
      tool_output: { max_lines: 100, max_bytes: 8000 },
    });
  });

  it('starts from an empty object without an inherited config, and leaves the base alone with no keys', () => {
    expect(JSON.parse(mergeConfigContent(undefined, { tool_output: { max_bytes: 1 } }) as string))
      .toEqual({ tool_output: { max_bytes: 1 } });
    expect(mergeConfigContent('{"a":1}', {})).toBe('{"a":1}');
  });

  it('refuses an inherited inline config that is not a JSON object', () => {
    expect(() => mergeConfigContent('not json', { tool_output: { max_bytes: 1 } })).toThrow(/not valid JSON/);
    expect(() => mergeConfigContent('[1]', { tool_output: { max_bytes: 1 } })).toThrow(/not a JSON object/);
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

  it('keeps the file trailing newline when it appends to the last section and adds a new one', () => {
    const dir = makeTempDir('ctx-budget-toml-');
    const configPath = join(dir, 'config.toml');
    writeFileSync(configPath, 'top = 1\n\n[tools.bash]\nexisting = 2\n');
    applyConfigToml(configPath, {
      topLevel: [],
      sections: [{ name: 'tools.bash', lines: ['max_output_bytes = 8000'] }, { name: 'new.section', lines: ['k = 1'] }],
    });
    const text = readFileSync(configPath, 'utf8');
    expect(text).toBe('top = 1\n\n[tools.bash]\nexisting = 2\nmax_output_bytes = 8000\n\n[new.section]\nk = 1\n');
  });
});

describe('context-budget opencode plugin config folder', () => {
  it('links the global config and gathers the global and every project plugin into one folder', () => {
    const root = makeTempDir('ctx-budget-oc-');
    const globalDir = join(root, 'xdg', 'opencode');
    mkdirSync(join(globalDir, 'plugins'), { recursive: true });
    mkdirSync(join(globalDir, 'plugin'), { recursive: true });
    mkdirSync(join(globalDir, 'node_modules'), { recursive: true });
    writeFileSync(join(globalDir, 'opencode.jsonc'), '{}');
    writeFileSync(join(globalDir, 'plugins', 'guard.js'), '');
    writeFileSync(join(globalDir, 'plugin', 'older.ts'), '');
    const repo = join(root, 'repo');
    mkdirSync(join(repo, '.git'), { recursive: true });
    mkdirSync(join(repo, '.opencode', 'plugins'), { recursive: true });
    writeFileSync(join(repo, '.opencode', 'plugins', 'guard.js'), '');
    writeFileSync(join(repo, '.opencode', 'plugins', 'spec-gate.mjs'), '');
    writeFileSync(join(repo, '.opencode', 'plugins', 'README.md'), '');
    const cwd = join(repo, 'sub', 'dir');
    mkdirSync(join(cwd, '.opencode', 'plugin'), { recursive: true });
    writeFileSync(join(cwd, '.opencode', 'plugin', 'local.ts'), '');
    const tmp = join(root, 'tmp');
    mkdirSync(tmp);

    const dir = buildOpencodePluginConfigDir({
      projectRoot: cwd,
      env: { XDG_CONFIG_HOME: join(root, 'xdg') },
      os: { tmpdir: () => tmp, homedir: () => join(root, 'home') },
    });

    expect(dirname(dir)).toBe(tmp);
    expect(basename(dir)).toMatch(/^skilled-opencode-config-/);
    // Every global entry but the plugin folders is a link to the global one.
    expect(readdirSync(dir).sort()).toEqual(['node_modules', 'opencode.jsonc', 'plugins']);
    expect(readlinkSync(join(dir, 'opencode.jsonc'))).toBe(join(globalDir, 'opencode.jsonc'));
    expect(lstatSync(join(dir, 'plugins')).isSymbolicLink()).toBe(false);
    // The plugins folder is real and holds the global, repo and nested project plugins,
    // with a shared file name kept apart rather than dropped.
    const plugins = join(dir, 'plugins');
    expect(readdirSync(plugins).sort()).toEqual(['guard-2.js', 'guard.js', 'local.ts', 'older.ts', 'spec-gate.mjs']);
    expect(readlinkSync(join(plugins, 'guard.js'))).toBe(join(globalDir, 'plugins', 'guard.js'));
    expect(readlinkSync(join(plugins, 'guard-2.js'))).toBe(join(repo, '.opencode', 'plugins', 'guard.js'));
    expect(readlinkSync(join(plugins, 'local.ts'))).toBe(join(cwd, '.opencode', 'plugin', 'local.ts'));
  });

  it('builds a folder holding only the project plugins when no global config exists', () => {
    const root = makeTempDir('ctx-budget-oc-');
    const repo = join(root, 'repo');
    mkdirSync(join(repo, '.git'), { recursive: true });
    mkdirSync(join(repo, '.opencode', 'plugins'), { recursive: true });
    writeFileSync(join(repo, '.opencode', 'plugins', 'spec-gate.js'), '');
    const tmp = join(root, 'tmp');
    mkdirSync(tmp);

    const dir = buildOpencodePluginConfigDir({
      projectRoot: repo,
      env: { HOME: join(root, 'home') },
      os: { tmpdir: () => tmp, homedir: () => join(root, 'home') },
    });

    expect(readdirSync(dir)).toEqual(['plugins']);
    expect(readdirSync(join(dir, 'plugins'))).toEqual(['spec-gate.js']);
  });

  it('links each plugin once when the global config folder is the project .opencode folder', () => {
    const root = makeTempDir('ctx-budget-oc-');
    const repo = join(root, 'repo');
    mkdirSync(join(repo, '.git'), { recursive: true });
    mkdirSync(join(repo, '.opencode', 'plugins'), { recursive: true });
    writeFileSync(join(repo, '.opencode', 'opencode.json'), '{}');
    writeFileSync(join(repo, '.opencode', 'plugins', 'guard.js'), '');
    writeFileSync(join(repo, '.opencode', 'plugins', 'spec-gate.mjs'), '');
    const tmp = join(root, 'tmp');
    mkdirSync(tmp);

    const dir = buildOpencodePluginConfigDir({
      projectRoot: repo,
      env: { OPENCODE_CONFIG_DIR: join(repo, '.opencode') },
      os: { tmpdir: () => tmp, homedir: () => join(root, 'home') },
    });

    expect(readdirSync(join(dir, 'plugins')).sort()).toEqual(['guard.js', 'spec-gate.mjs']);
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

      const translation = applyContextBudget(kind, BUDGET);
      const surfaces: readonly string[] = record.contextBudgetSurfaces;
      expect(surfaces.length).toBeGreaterThan(0);
      // A kind without a flag surface leaves the argv exactly as it was.
      if (!surfaces.includes('flag')) expect(budgeted.args).toEqual(plain.args);
      for (const surface of surfaces) {
        switch (surface) {
          case 'flag': {
            const budgetArgs = translation.args;
            expect(budgetArgs.length).toBeGreaterThan(0);
            for (const arg of budgetArgs) expect(budgeted.args).toContain(arg);
            // Flag entries land before the trailing prompt or stdin marker, or at the
            // end of an argv that carries its prompt earlier.
            const lastBudgetIndex = budgeted.args.lastIndexOf(budgetArgs[budgetArgs.length - 1]);
            const last = budgeted.args[budgeted.args.length - 1];
            if (last === PROMPT || last === '-') expect(lastBudgetIndex).toBe(budgeted.args.length - 2);
            else expect(lastBudgetIndex).toBe(budgeted.args.length - 1);
            break;
          }
          case 'env': {
            expect(Object.keys(translation.env).length).toBeGreaterThan(0);
            for (const [key, value] of Object.entries(translation.env)) {
              expect(budgeted.env?.[key]).toBe(value);
            }
            break;
          }
          case 'inline-config': {
            const inline = JSON.parse(budgeted.env?.OPENCODE_CONFIG_CONTENT ?? '{}') as Record<string, unknown>;
            for (const [key, value] of Object.entries(translation.configJson)) {
              expect(inline[key]).toEqual(value);
            }
            break;
          }
          case 'config-file': {
            const configPath = join(lineageDir, 'vibe-home', 'config.toml');
            const text = readFileSync(configPath, 'utf8');
            expect(text).toContain('auto_compact_threshold = 100000');
            expect(text).toContain('include_project_context = false');
            expect(text).toContain('[tools.bash]');
            expect(text).toContain('max_output_bytes = 8000');
            // Top-level keys stay above the first section header.
            expect(text.indexOf('include_project_context')).toBeLessThan(text.indexOf('['));
            break;
          }
          default:
            throw new Error(`${kind} has a command but no budget surface`);
        }
      }
    },
  );

  it('reports the not-supported controls in the effective config', () => {
    const { budgeted } = buildPair('cli-opencode');
    const report = budgeted.effectiveConfig.contextBudget as {
      applied: { control: string }[];
      notSupported: { control: string }[];
    };
    expect(report.applied.map((entry) => entry.control)).toEqual(['toolOutputBytes', 'skipProjectContext']);
    expect(report.notSupported.map((entry) => entry.control)).toEqual(['compactAtTokens']);
  });

  it('points an opencode skip at the per-run plugin config folder, and a plain run at none', () => {
    const { plain, budgeted } = buildPair('cli-opencode');
    expect(budgeted.env?.OPENCODE_CONFIG_DIR).toBe(STUB_OPENCODE_CONFIG_DIR);
    expect(plain.env?.OPENCODE_CONFIG_DIR).toBeUndefined();
    expect(applyContextBudget('cli-opencode', { toolOutputBytes: 8000 }).keepProjectPlugins).toBeUndefined();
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
  echo "disable_claude_prompt=\${OPENCODE_DISABLE_CLAUDE_CODE_PROMPT:-}"
  echo "config_dir=\${OPENCODE_CONFIG_DIR:-}"
  echo "config_content=\${OPENCODE_CONFIG_CONTENT:-}"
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
      TMPDIR: root,
      OPENCODE_API_KEY: 'sk-first-account',
      DEEP_LOOP_QUOTA_POOLS_FILE: poolsFile,
      DEEP_LOOP_QUOTA_STATE_FILE: join(root, 'exhausted.json'),
      PI_CODING_AGENT_DIR: piSource,
      FAKE_CALLS: join(root, 'calls.log'),
      FAKE_LIMIT_TEXT: 'Error: OpenCode Go monthly usage limit reached.',
      // Points the hook config reader at a file of the test's own, so a value the
      // operator saved in the real hook-flags.env never reaches these runs.
      HOOK_FLAGS_CONFIG: join(root, 'hook-flags.env'),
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
    expect(calls()).toContain('disable_claude_prompt=1');
    // Every attempt of the call shares the one plugin folder built for it.
    const dirs = [...new Set(calls().split('\n').filter((line) => line.startsWith('config_dir=')).map((line) => line.slice('config_dir='.length)))];
    expect(dirs).toHaveLength(1);
    expect(basename(dirs[0])).toMatch(/^skilled-opencode-config-/);
    // The folder outlives every attempt but not the runner.
    expect(existsSync(dirs[0])).toBe(false);
  });

  it('merges the output cap into the inline config an opencode attempt inherits', () => {
    const { run, calls } = setupFailover();
    const result = run(
      ['opencode', 'run', '-m', MODEL, 'say ok'],
      {
        OPENCODE_CONFIG_CONTENT: JSON.stringify({ permission: { edit: 'deny' } }),
        DEEP_LOOP_CONTEXT_BUDGET: JSON.stringify({ toolOutputBytes: 8000 }),
      },
    );
    expect(result.status).toBe(0);
    const contentLine = calls().split('\n').find((line) => line.startsWith('config_content=')) ?? '';
    expect(JSON.parse(contentLine.slice('config_content='.length))).toEqual({
      permission: { edit: 'deny' },
      tool_output: { max_bytes: 8000 },
    });
  });

  it('carries the budget into a call with no pool for its model, on a private server', () => {
    const { run, calls } = setupFailover();
    const result = run(
      ['opencode', 'run', '-m', 'other/model', 'say ok'],
      { DEEP_LOOP_CONTEXT_BUDGET: JSON.stringify({ skipProjectContext: true }) },
    );
    expect(result.status).toBe(0);
    expect(calls()).toContain('disable_project_config=1');
    const argvLine = calls().split('\n').find((line) => line.startsWith('argv=')) ?? '';
    expect(argvLine.startsWith('argv=--standalone run')).toBe(true);
  });

  it('reads the budget from hook-flags.env when the environment has none', () => {
    const { root, run, calls } = setupFailover();
    writeFileSync(join(root, 'hook-flags.env'), `DEEP_LOOP_CONTEXT_BUDGET='${JSON.stringify({ skipProjectContext: true })}'\n`);
    const result = run(['opencode', 'run', '-m', MODEL, 'say ok']);
    expect(result.status).toBe(0);
    expect(calls()).toContain('disable_project_config=1');
  });

  it('lets an environment value of off override a budget saved in hook-flags.env', () => {
    const { root, run, calls } = setupFailover();
    writeFileSync(join(root, 'hook-flags.env'), `DEEP_LOOP_CONTEXT_BUDGET='${JSON.stringify({ skipProjectContext: true })}'\n`);
    const result = run(['opencode', 'run', '-m', MODEL, 'say ok'], { DEEP_LOOP_CONTEXT_BUDGET: 'off' });
    expect(result.status).toBe(0);
    expect(calls()).not.toContain('disable_project_config=1');
  });

  it('keeps the exit code of a CLI that ends without reading its stdin', () => {
    const { root, run, calls } = setupFailover();
    // The real failure is a race between the write and the end of the CLI, so the
    // preload raises the same stream error on every run.
    const preload = join(root, 'epipe.cjs');
    writeFileSync(preload, `
      const childProcess = require('node:child_process');
      const spawn = childProcess.spawn;
      childProcess.spawn = (...args) => {
        const child = spawn(...args);
        child.stdin.end = () => child.stdin.destroy(new Error('write EPIPE'));
        return child;
      };
    `);
    const result = run(['opencode', 'run', '-m', 'other/model', 'say ok'], { NODE_OPTIONS: `--require ${preload}` });
    expect(result.stderr).not.toContain('EPIPE');
    expect(result.status).toBe(0);
    expect(calls()).toContain('argv=run -m other/model say ok');
  });

  it('runs a call with no pool and no budget exactly as given', () => {
    const { run, calls } = setupFailover();
    const result = run(['opencode', 'run', '-m', 'other/model', 'say ok']);
    expect(result.status).toBe(0);
    expect(calls()).toContain('argv=run -m other/model say ok');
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
    // Each call names its own handoff file, so calls sharing a state folder never
    // read one another's state.
    const handoffDir = join(root, 'quota-handoffs');
    const written = readdirSync(handoffDir).filter((name) => /^handoff-\d+-\d+\.md$/.test(name));
    expect(written).toHaveLength(1);
    const handoffPath = join(handoffDir, written[0]);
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
    // A file where the handoff folder belongs makes the write fail while the state
    // file beside it stays writable.
    writeFileSync(join(root, 'quota-handoffs'), '');
    const result = run(['opencode', 'run', '-m', MODEL, 'say ok']);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain('no handoff could be written');
    const retryArgv = calls().split('\n').filter((line) => line.startsWith('argv='));
    expect(retryArgv).toHaveLength(2);
    expect(retryArgv[1]).not.toContain('Read ');
    expect(retryArgv[1]).toContain('say ok');
  });
});

describe('context-budget repo default', () => {
  const TEMPLATE_BUDGET = { compactAtTokens: 160000, toolOutputBytes: 16000, skipProjectContext: null };
  const ENV_KEY = 'DEEP_LOOP_CONTEXT_BUDGET';

  it('takes the environment over hook-flags.env', () => {
    const result = resolveDefaultBudget({
      env: { [ENV_KEY]: JSON.stringify({ toolOutputBytes: 4000 }) },
      fileConfig: { [ENV_KEY]: JSON.stringify({ toolOutputBytes: 8000 }) },
      templateBudget: TEMPLATE_BUDGET,
    });
    expect(result).toEqual({ budget: { toolOutputBytes: 4000 }, source: 'environment' });
  });

  it('takes hook-flags.env over the template', () => {
    const result = resolveDefaultBudget({
      env: {},
      fileConfig: { [ENV_KEY]: JSON.stringify({ toolOutputBytes: 8000 }) },
      templateBudget: TEMPLATE_BUDGET,
    });
    expect(result).toEqual({ budget: { toolOutputBytes: 8000 }, source: 'hook-flags.env' });
  });

  it('falls back to the template when neither source sets a value', () => {
    const result = resolveDefaultBudget({ env: { [ENV_KEY]: '  ' }, fileConfig: {}, templateBudget: TEMPLATE_BUDGET });
    expect(result).toEqual({ budget: TEMPLATE_BUDGET, source: 'template' });
  });

  it('reads off as no budget and stops there', () => {
    const result = resolveDefaultBudget({
      env: { [ENV_KEY]: 'off' },
      fileConfig: { [ENV_KEY]: JSON.stringify({ toolOutputBytes: 8000 }) },
      templateBudget: TEMPLATE_BUDGET,
    });
    expect(result).toEqual({ budget: null, source: 'environment' });
  });

  it('refuses a malformed value, naming the variable and its source', () => {
    expect(() => resolveDefaultBudget({ env: {}, fileConfig: { [ENV_KEY]: '{"toolOutputBytes":-1}' } }))
      .toThrow(/DEEP_LOOP_CONTEXT_BUDGET in hook-flags.env control 'toolOutputBytes'/);
    expect(() => parseBudgetText('[1]', ENV_KEY)).toThrow(/must be a JSON object or off/);
  });

  it('prints the resolved budget and names its source from the command line', () => {
    const root = makeTempDir('ctx-budget-default-');
    const template = join(root, 'config.json');
    writeFileSync(template, JSON.stringify({ executor: { contextBudget: TEMPLATE_BUDGET } }));
    const flags = join(root, 'hook-flags.env');
    writeFileSync(flags, `${ENV_KEY}='{"skipProjectContext":true}' # saved by doctor:env\n`);
    const cli = join(scriptsDir, 'lib', 'context-budget.cjs');
    const baseEnv = { PATH: process.env.PATH ?? '', HOOK_FLAGS_CONFIG: flags };

    const fromFile = spawnSync('node', [cli, 'resolve-default', '--template', template], { env: baseEnv, encoding: 'utf8' });
    expect(fromFile.status).toBe(0);
    expect(JSON.parse(fromFile.stdout)).toEqual({ skipProjectContext: true });
    expect(fromFile.stderr).toContain('default from hook-flags.env');

    const malformed = spawnSync('node', [cli, 'resolve-default', '--template', template], {
      env: { ...baseEnv, [ENV_KEY]: '{bad' },
      encoding: 'utf8',
    });
    expect(malformed.status).toBe(2);
    expect(malformed.stderr).toContain('DEEP_LOOP_CONTEXT_BUDGET in the environment');

    const usage = spawnSync('node', [cli, 'resolve-default'], { env: baseEnv, encoding: 'utf8' });
    expect(usage.status).toBe(2);
  });
});
