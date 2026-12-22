// ───────────────────────────────────────────────────────────────────
// MODULE: Iteration Step CLI Tests
// ───────────────────────────────────────────────────────────────────

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

import { RECURSION_GUARD_EXIT_CODE, USAGE_EXIT_CODE } from '../../lib/deep-loop/executor-audit.js';

const here = dirname(fileURLToPath(import.meta.url));
const SCRIPT = resolve(here, '..', '..', 'scripts', 'iteration-step.cjs');
const RUNTIME_ROOT = resolve(here, '..', '..');

const tempDirs: string[] = [];
afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function writeJson(filePath: string, value: unknown): void {
  writeFileSync(filePath, JSON.stringify(value), 'utf8');
}

// A child spawned from a CLI session inherits its host markers; an allowed case
// deletes every signal the recursion guard reads before it starts.
const GUARD_MARKER_KEYS = [
  'CLAUDECODE',
  'CLAUDE_CODE_SESSION_ID',
  'CODEX_SESSION_ID',
  'OPENCODE_SESSION_ID',
  'SPECKIT_CLI_DISPATCH_STACK',
  'SPECKIT_FANOUT_LINEAGE_ID',
  'SPECKIT_ALLOW_HOST_SESSION_EXECUTOR',
  'SPECKIT_CODEX_STATE_DIR',
  'CODEX_HOME',
  'SPECKIT_CLAUDE_CODE_STATE_DIR',
  'CLAUDE_CODE_HOME',
  'CLAUDE_HOME',
  'SPECKIT_OPENCODE_STATE_DIR',
  'OPENCODE_HOME',
  'SPECKIT_PI_STATE_DIR',
  'SPECKIT_MISTRAL_VIBE_STATE_DIR',
  'VIBE_HOME',
];

function cleanEnv(root: string, overrides: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const key of GUARD_MARKER_KEYS) delete env[key];
  env.HOME = root;
  return { ...env, ...overrides };
}

function runStep(
  args: string[],
  env: NodeJS.ProcessEnv,
): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: RUNTIME_ROOT,
    env,
    encoding: 'utf8',
    timeout: 60_000,
  });
  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
}

describe('iteration-step CLI', () => {
  it('prints the parsed executor as one JSON line when the guard allows it', () => {
    const root = tempDir('iteration-step-executor-');
    const configPath = join(root, 'config.json');
    writeJson(configPath, { executor: { kind: 'cli-codex' } });

    const result = runStep(['executor', '--config', configPath], cleanEnv(root));

    expect(result.status, result.stderr).toBe(0);
    const lines = result.stdout.trim().split('\n');
    expect(lines).toHaveLength(1);
    const parsed = JSON.parse(lines[0]) as Record<string, unknown>;
    expect(parsed.kind).toBe('cli-codex');
    expect(parsed.model).toBeNull();
  });

  it('treats an absent executor key as the native executor', () => {
    const root = tempDir('iteration-step-native-');
    const configPath = join(root, 'config.json');
    writeJson(configPath, {});

    const result = runStep(['executor', '--config', configPath], cleanEnv(root));

    expect(result.status, result.stderr).toBe(0);
    expect((JSON.parse(result.stdout) as { kind?: string }).kind).toBe('native');
  });

  it('refuses a fan-out lineage with the recursion guard exit code', () => {
    const root = tempDir('iteration-step-refused-');
    const configPath = join(root, 'config.json');
    writeJson(configPath, { executor: { kind: 'cli-codex' } });

    const result = runStep(
      ['executor', '--config', configPath],
      cleanEnv(root, { SPECKIT_FANOUT_LINEAGE_ID: 'research-lineage-1' }),
    );

    expect(result.status).toBe(RECURSION_GUARD_EXIT_CODE);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('nested cli-codex dispatch refused [recursion-guard-lineage]');
    expect(result.stderr).toContain('SPECKIT_FANOUT_LINEAGE_ID is set');
  });

  it('exits 1 naming the missing variables when a prompt variable is absent', () => {
    const root = tempDir('iteration-step-render-missing-');
    const templatePath = join(root, 'template.md');
    const variablesPath = join(root, 'variables.json');
    const outputPath = join(root, 'output.md');
    writeFileSync(templatePath, 'Topic: {topic}\nMissing: {missing_var}\n', 'utf8');
    writeJson(variablesPath, { topic: 'executor guard' });

    const result = runStep(
      [
        'render-prompt',
        '--template', templatePath,
        '--variables', variablesPath,
        '--output', outputPath,
      ],
      cleanEnv(root),
    );

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Missing prompt pack variables: missing_var');
    expect(existsSync(outputPath)).toBe(false);
  });

  it('renames a snake_case budget and cuts the rendered section', () => {
    const root = tempDir('iteration-step-render-budget-');
    const templatePath = join(root, 'template.md');
    const variablesPath = join(root, 'variables.json');
    const budgetPath = join(root, 'budget.json');
    const outputPath = join(root, 'output.md');
    const longLine = 'detail '.repeat(40).trimEnd();

    writeFileSync(
      templatePath,
      [
        '# Iteration prompt',
        '',
        '## STATE',
        '',
        '{state_summary}',
        '',
        'Topic: {topic}',
        '',
        '## TASK',
        '',
        'Work the current focus.',
        '',
      ].join('\n'),
      'utf8',
    );
    writeJson(variablesPath, {
      state_summary: [
        `${longLine} alpha`,
        `${longLine} beta`,
        'Focus Area: pinned focus line',
      ].join('\n'),
      topic: 'prompt budget',
    });
    writeJson(budgetPath, {
      section: '## STATE',
      max_section_bytes: 300,
      max_prompt_bytes: 100_000,
      must_keep: ['Focus Area:'],
      cut_order: ['state_summary'],
    });

    const result = runStep(
      [
        'render-prompt',
        '--template', templatePath,
        '--variables', variablesPath,
        '--budget', budgetPath,
        '--output', outputPath,
      ],
      cleanEnv(root),
    );

    expect(result.status, result.stderr).toBe(0);
    const rendered = readFileSync(outputPath, 'utf8');
    expect(rendered).toContain('[prompt budget] ## STATE');
    expect(rendered).toContain('cut ');
    expect(rendered).toContain('Focus Area: pinned focus line');
    expect(rendered).not.toContain(`${longLine} alpha`);
    expect(rendered).not.toContain(`${longLine} beta`);
  });

  it('writes the rendered prompt to stdout when --output is -', () => {
    const root = tempDir('iteration-step-render-stdout-');
    const templatePath = join(root, 'template.md');
    const variablesPath = join(root, 'variables.json');
    writeFileSync(templatePath, 'Topic: {topic}\n', 'utf8');
    writeJson(variablesPath, { topic: 'stdout render' });

    const result = runStep(
      [
        'render-prompt',
        '--template', templatePath,
        '--variables', variablesPath,
        '--output', '-',
      ],
      cleanEnv(root),
    );

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toBe('Topic: stdout render\n');
  });

  it('records the executor on a state log with no ledger', () => {
    const root = tempDir('iteration-step-record-');
    const configPath = join(root, 'config.json');
    writeJson(configPath, { executor: { kind: 'cli-codex' } });

    const firstLogPath = join(root, 'deep-research-state.jsonl');
    writeFileSync(
      firstLogPath,
      `${JSON.stringify({ type: 'iteration', iteration: 1, verdict: 'PASS' })}\n`,
      'utf8',
    );

    const first = runStep(
      [
        'record-executor',
        '--state-log', firstLogPath,
        '--config', configPath,
        '--session-id', 'session-1',
        '--iteration', '1',
      ],
      cleanEnv(root),
    );

    expect(first.status, first.stderr).toBe(0);
    const firstRecord = JSON.parse(readFileSync(firstLogPath, 'utf8').trim()) as {
      executor?: { kind?: string };
    };
    expect(firstRecord.executor?.kind).toBe('cli-codex');

    const lastLogPath = join(root, 'deep-research-state-last.jsonl');
    writeFileSync(
      lastLogPath,
      `${JSON.stringify({ type: 'iteration_start', iteration: 2 })}\n`,
      'utf8',
    );

    const last = runStep(
      [
        'record-executor',
        '--state-log', lastLogPath,
        '--config', configPath,
        '--session-id', 'session-1',
      ],
      cleanEnv(root),
    );

    expect(last.status, last.stderr).toBe(0);
    const lastRecord = JSON.parse(readFileSync(lastLogPath, 'utf8').trim()) as {
      executor?: { kind?: string };
    };
    expect(lastRecord.executor?.kind).toBe('cli-codex');
  });

  it('prints a usage line and exits with the usage code on an unknown flag', () => {
    const root = tempDir('iteration-step-usage-');
    const configPath = join(root, 'config.json');
    writeJson(configPath, { executor: { kind: 'cli-codex' } });

    const result = runStep(
      ['executor', '--config', configPath, '--bogus', 'x'],
      cleanEnv(root),
    );

    expect(result.status).toBe(USAGE_EXIT_CODE);
    expect(result.stderr).toContain('Usage: iteration-step.cjs');
  });
});
