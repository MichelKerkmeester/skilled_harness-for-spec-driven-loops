// ───────────────────────────────────────────────────────────────────
// MODULE: Dispatch Iteration CLI Tests
// ───────────────────────────────────────────────────────────────────
//
// The workflow branches hand every executor kind to one script, so the
// refusals that used to live in separate inline bodies must survive the
// move. These cases pin the dispatch-free exits that a wrong branch or a
// permissive parser would otherwise turn into a real dispatch.

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { HOST_SESSION_EXECUTOR_ENV, detectFromAncestry } from '../../lib/deep-loop/executor-audit.js';
import { EXECUTOR_KINDS as CONFIGURED_EXECUTOR_KINDS } from '../../lib/deep-loop/executor-config.js';

const here = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(here, '..', '..', '..', '..', '..', '..');
const SCRIPT = resolve(here, '..', '..', 'scripts', 'dispatch-iteration.cjs');
const requireCjs = createRequire(import.meta.url);
const dispatcher = requireCjs(SCRIPT) as {
  buildClaudeDispatch: (context: Record<string, unknown>) => {
    args: string[];
    echoStdout?: boolean;
    executor: { model: string | null; sandboxMode: string | null };
  };
  buildContext: (values: Record<string, string>) => Record<string, unknown>;
  singleIterationLineage: (context: Record<string, unknown>) => { lineage: Record<string, unknown> };
};
const {
  CLAUDE_DEFAULT_MODEL,
  CODEX_DEFAULT_MODEL,
} = requireCjs(
  resolve(here, '..', '..', 'scripts', 'fanout-run.cjs'),
) as Record<string, string>;
// These kinds have no default model, so a dispatch of one has to name it.
const NAMED_MODELS: Record<string, string> = {
  'cli-opencode': 'opencode-go/deepseek-v4.1-flash',
  'cli-pi': 'opencode-go/deepseek-v4.1-flash',
};

const EXECUTOR_KINDS = [
  'native',
  'cli-codex',
  'cli-claude-code',
  'cli-opencode',
  'cli-pi',
  'cli-mistral-vibe',
];

function runScript(args: string[]): { status: number | null; stderr: string; stdout: string } {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    timeout: 60_000,
  });
  return {
    status: result.status,
    stderr: result.stderr ?? '',
    stdout: result.stdout ?? '',
  };
}

describe('dispatch-iteration CLI refusals', () => {
  it('exits 64 and names every supported executor kind for an unknown executor', () => {
    const result = runScript(['--executor', 'unknown']);

    expect(result.status).toBe(64);
    expect(result.stderr).toContain("unknown executor kind 'unknown'");
    for (const kind of EXECUTOR_KINDS) {
      expect(result.stderr).toContain(kind);
    }
  });

  const dispatchFlags = [
    '--executor', 'cli-mistral-vibe', '--loop-type', 'research', '--repo-root', '.',
    '--prompt-file', 'prompt.md', '--state-log', 'state.jsonl', '--packet-dir', 'packet',
    '--artifact-dir', 'packet', '--iteration', '1', '--generation', '1', '--session-id', 's',
    '--model', 'null', '--reasoning-effort', 'null', '--service-tier', 'null',
    '--sandbox-mode', 'null', '--timeout-seconds', '60',
  ];

  it('rejects --spec-folder for an executor other than cli-mistral-vibe', () => {
    const flags = [...dispatchFlags];
    flags[1] = 'cli-pi';
    const result = runScript([...flags, '--spec-folder', 'specs/x']);

    expect(result.status).toBe(64);
    expect(result.stderr).toContain("flag '--spec-folder' is only valid with --executor cli-mistral-vibe");
  });

  it('exits 64 for native because native dispatch belongs to the orchestrator', () => {
    const result = runScript(['--executor', 'native']);

    expect(result.status).toBe(64);
    expect(result.stderr).toContain('has no native path');
  });

  it('exits 64 when a real executor kind is missing its required flags', () => {
    const result = runScript(['--executor', 'cli-pi', '--loop-type', 'research']);

    expect(result.status).toBe(64);
    expect(result.stderr).toContain('Usage: dispatch-iteration.cjs');
    expect(result.stderr).toContain("missing required flag '--repo-root'");
  });

  // A grant is the whole credential set a dispatch keeps, so a value that names no key must
  // stop the run rather than dispatch under one of the two readings the operator did not pick.
  it('refuses an empty --env-grant as a usage error', () => {
    const flags = [...dispatchFlags];
    flags[1] = 'cli-pi';
    const result = runScript([...flags, '--env-grant', '']);

    expect(result.status).toBe(64);
    expect(result.stderr).toContain("flag '--env-grant' must name at least one credential key");
  });
});

// ───────────────────────────────────────────────────────────────────
// MODULE: Dispatch Iteration --claude-config-dir Contract
// ───────────────────────────────────────────────────────────────────
//
// A dispatched Claude reads its credentials and settings from the config
// directory, so the flag decides which account an iteration runs under. The
// contract differs by loop type: review requires it, research accepts it and
// falls back to the inherited environment when it is empty. These cases assert
// what the child actually saw, through a recorder shim on PATH, rather than
// what the script intended to pass.

describe('dispatch-iteration --claude-config-dir', () => {
  const tempDirs: string[] = [];

  // The recursion guard refuses a nested Claude dispatch, so these cases can
  // only run outside a Claude Code process tree.
  const underClaudeAncestry = detectFromAncestry('cli-claude-code');

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  type Fixture = {
    root: string;
    repo: string;
    recordPath: string;
    configuredDir: string;
    inheritedDir: string;
  };

  // The shim records the config dir the child inherited, so a case can tell an
  // explicit flag from the value the parent environment already carried. The
  // packet sits inside its own git worktree because the dispatcher refuses an
  // artifact folder it cannot contain within one.
  function createFixture(): Fixture {
    const root = mkdtempSync(join(tmpdir(), 'dispatch-cfg-'));
    tempDirs.push(root);
    const recordPath = join(root, 'record.json');
    const binDir = join(root, 'bin');
    mkdirSync(binDir);
    const repo = join(root, 'repo');
    mkdirSync(join(repo, '.skilled', 'agents'), { recursive: true });
    mkdirSync(join(repo, 'packet'));
    writeFileSync(join(repo, '.skilled', 'agents', 'deep-research.md'), 'persona\n', 'utf8');
    writeFileSync(join(repo, '.skilled', 'agents', 'deep-review.md'), 'persona\n', 'utf8');
    spawnSync('git', ['init', '-q', repo], { encoding: 'utf8' });
    writeFileSync(join(root, 'prompt.md'), 'fixture prompt\n', 'utf8');
    writeFileSync(join(root, 'state.jsonl'), '', 'utf8');
    const configuredDir = join(root, '.claude-configured');
    const inheritedDir = join(root, '.claude-inherited');
    mkdirSync(configuredDir);
    mkdirSync(inheritedDir);
    const shimPath = join(binDir, 'claude');
    writeFileSync(
      shimPath,
      '#!/usr/bin/env node\n'
        + "const fs = require('node:fs');\n"
        + `fs.writeFileSync(${JSON.stringify(recordPath)}, `
        + 'JSON.stringify({ claudeConfigDir: process.env.CLAUDE_CONFIG_DIR ?? null }));\n'
        + "process.stdout.write('done\\n');\n"
        + 'process.exit(0);\n',
      'utf8',
    );
    chmodSync(shimPath, 0o755);
    return { root, repo, recordPath, configuredDir, inheritedDir };
  }

  function baseFlags(
    fixture: Fixture,
    loopType: 'research' | 'review',
    promptFile?: string,
  ): string[] {
    return [
      '--executor', 'cli-claude-code',
      '--loop-type', loopType,
      '--repo-root', fixture.repo,
      '--prompt-file', promptFile ?? join(fixture.root, 'prompt.md'),
      '--state-log', join(fixture.root, 'state.jsonl'),
      '--packet-dir', join(fixture.repo, 'packet'),
      '--artifact-dir', join(fixture.repo, 'packet'),
      '--iteration', '1',
      '--generation', '1',
      '--session-id', 's',
      '--model', 'sonnet',
      '--reasoning-effort', 'null',
      '--service-tier', 'null',
      '--sandbox-mode', 'null',
      '--timeout-seconds', '60',
    ];
  }

  function runDispatch(
    fixture: Fixture,
    args: string[],
  ): { status: number | null; stderr: string; stdout: string } {
    const result = spawnSync(process.execPath, [SCRIPT, ...args], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      timeout: 60_000,
      env: {
        PATH: `${join(fixture.root, 'bin')}:${process.env.PATH}`,
        HOME: fixture.root,
        TMPDIR: process.env.TMPDIR,
        CLAUDE_CONFIG_DIR: fixture.inheritedDir,
      },
    });
    return {
      status: result.status,
      stderr: result.stderr ?? '',
      stdout: result.stdout ?? '',
    };
  }

  // Both sides are resolved because the temp root is a symlinked path on macOS.
  function recordedConfigDir(recordPath: string): string | null {
    const record = JSON.parse(readFileSync(recordPath, 'utf8')) as {
      claudeConfigDir: string | null;
    };
    return record.claudeConfigDir === null ? null : realpathSync(record.claudeConfigDir);
  }

  it('requires --claude-config-dir for a cli-claude-code review dispatch', () => {
    const fixture = createFixture();
    const result = runDispatch(fixture, baseFlags(fixture, 'review'));

    expect(result.status).toBe(64);
    expect(result.stderr).toContain("missing required flag '--claude-config-dir'");
  });

  it.skipIf(underClaudeAncestry)('accepts --claude-config-dir on a cli-claude-code research dispatch and runs Claude under it', () => {
    const fixture = createFixture();
    const result = runDispatch(fixture, [
      ...baseFlags(fixture, 'research'),
      '--claude-config-dir', fixture.configuredDir,
    ]);

    expect(result.status).not.toBe(64);
    expect(result.stderr).not.toContain('only valid with');
    expect(recordedConfigDir(fixture.recordPath)).toBe(realpathSync(fixture.configuredDir));
  });

  it.skipIf(underClaudeAncestry)('treats an empty --claude-config-dir on research as absent', () => {
    const fixture = createFixture();
    const result = runDispatch(fixture, [
      ...baseFlags(fixture, 'research'),
      '--claude-config-dir', '',
    ]);

    expect(result.status).not.toBe(64);
    expect(recordedConfigDir(fixture.recordPath)).toBe(realpathSync(fixture.inheritedDir));
  });

  it('fails a research dispatch with a config dir outside the allowed roots before reading the prompt', () => {
    const fixture = createFixture();
    const result = runDispatch(fixture, [
      ...baseFlags(fixture, 'research', join(fixture.root, 'no-such-prompt.md')),
      '--claude-config-dir', join(fixture.root, 'does-not-exist'),
    ]);

    expect(result.status).not.toBe(0);
    expect(result.status).not.toBeNull();
    expect(result.stderr).toContain('configDir');
    expect(result.stderr).not.toContain('ENOENT');
    expect(existsSync(fixture.recordPath)).toBe(false);
  });

  it('still rejects --claude-config-dir for a non-claude executor on research', () => {
    const fixture = createFixture();
    const flags = baseFlags(fixture, 'research');
    flags[1] = 'cli-codex';
    const result = runDispatch(fixture, [
      ...flags,
      '--claude-config-dir', fixture.configuredDir,
    ]);

    expect(result.status).toBe(64);
    expect(result.stderr).toContain('only valid with --executor cli-claude-code');
  });
});

// ───────────────────────────────────────────────────────────────────
// MODULE: Dispatch Iteration Claude Dispatch
// ───────────────────────────────────────────────────────────────────
//
// The review leaf records its own state through node every iteration, which
// acceptEdits cannot run in -p mode, so --sandbox-mode must reach the Claude
// permission mode on review exactly as it does on research. Built in-process
// because a spawned Claude dispatch is refused under a Claude process tree; a
// shim on PATH satisfies the builder's binary check.

describe('dispatch-iteration Claude dispatch', () => {
  let root = '';
  let savedPath: string | undefined;

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), 'dispatch-claude-'));
    mkdirSync(join(root, 'bin'));
    writeFileSync(join(root, 'bin', 'claude'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
    writeFileSync(join(root, 'prompt.md'), 'fixture prompt\n', 'utf8');
    savedPath = process.env.PATH;
    process.env.PATH = `${join(root, 'bin')}:${savedPath}`;
  });

  afterAll(() => {
    process.env.PATH = savedPath;
    rmSync(root, { recursive: true, force: true });
  });

  function claudeDispatch(
    loopType: 'research' | 'review',
    overrides: Record<string, string> = {},
  ): ReturnType<typeof dispatcher.buildClaudeDispatch> {
    const context = dispatcher.buildContext({
      executor: 'cli-claude-code',
      loopType,
      repoRoot: REPO_ROOT,
      promptFile: join(root, 'prompt.md'),
      stateLog: join(root, 'state.jsonl'),
      packetDir: join(root, 'packet'),
      artifactDir: join(root, 'artifact'),
      model: 'sonnet',
      reasoningEffort: 'null',
      serviceTier: 'null',
      sandboxMode: 'null',
      iteration: '3',
      generation: '1',
      sessionId: 's',
      timeoutSeconds: '60',
      ...overrides,
    });
    return dispatcher.buildClaudeDispatch(context);
  }

  function flagAfter(args: string[], flag: string): string {
    return args[args.indexOf(flag) + 1];
  }

  for (const loopType of ['research', 'review'] as const) {
    it(`keeps acceptEdits as the ${loopType} default when no sandbox mode is set`, () => {
      const dispatch = claudeDispatch(loopType);
      expect(flagAfter(dispatch.args, '--permission-mode')).toBe('acceptEdits');
      expect(dispatch.executor.sandboxMode).toBe('workspace-write');
    });

    it(`maps danger-full-access to bypassPermissions on ${loopType}`, () => {
      const dispatch = claudeDispatch(loopType, { sandboxMode: 'danger-full-access' });
      expect(flagAfter(dispatch.args, '--permission-mode')).toBe('bypassPermissions');
      expect(dispatch.executor.sandboxMode).toBe('danger-full-access');
    });

    it(`maps read-only to plan on ${loopType}`, () => {
      expect(flagAfter(claudeDispatch(loopType, { sandboxMode: 'read-only' }).args, '--permission-mode'))
        .toBe('plan');
    });
  }

  it('resolves an unset model to the default instead of the literal string null', () => {
    const dispatch = claudeDispatch('review', { model: 'null' });
    expect(flagAfter(dispatch.args, '--model')).toBe(CLAUDE_DEFAULT_MODEL);
    expect(dispatch.executor.model).toBe(CLAUDE_DEFAULT_MODEL);
  });

  it('logs stream-json and keeps the event stream off the terminal', () => {
    const dispatch = claudeDispatch('research');
    expect(flagAfter(dispatch.args, '--output-format')).toBe('stream-json');
    expect(dispatch.echoStdout).toBe(false);
  });

  it('denies the question tool, so an iteration never stops to ask for an answer', () => {
    const dispatch = claudeDispatch('research');
    const denyIndex = dispatch.args.indexOf('--disallowedTools');
    expect(denyIndex).toBeGreaterThanOrEqual(0);
    expect(dispatch.args[denyIndex + 1]).toBe('AskUserQuestion');
  });
});

// ───────────────────────────────────────────────────────────────────
// MODULE: Dispatch Iteration Sandbox Mode Per Executor Kind
// ───────────────────────────────────────────────────────────────────
//
// A requested read-only dispatch must reach the child as read-only, never be
// widened to a write-capable mode, while an unset mode keeps the write-capable
// default the iteration needs to record its own files. Each case asserts the
// argv a recorder shim on PATH actually received, inside a throwaway git
// repository so the write-containment pass never scans a real checkout.

describe('dispatch-iteration sandbox mode per executor kind', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  type SandboxFixture = { root: string; repo: string; recordPath: string };

  // The shim answers the version probes the builders run, then records the argv of
  // the real dispatch and exits without producing an iteration.
  function createSandboxFixture(command: string, version: string): SandboxFixture {
    const root = mkdtempSync(join(tmpdir(), 'dispatch-sandbox-'));
    tempDirs.push(root);
    const repo = join(root, 'repo');
    const binDir = join(root, 'bin');
    mkdirSync(binDir);
    mkdirSync(join(repo, '.skilled', 'agents'), { recursive: true });
    mkdirSync(join(repo, 'packet'));
    writeFileSync(join(repo, '.skilled', 'agents', 'deep-research.md'), 'persona\n', 'utf8');
    writeFileSync(join(root, 'prompt.md'), 'fixture prompt\n', 'utf8');
    writeFileSync(join(root, 'state.jsonl'), '', 'utf8');
    spawnSync('git', ['init', '-q', repo], { encoding: 'utf8' });
    const recordPath = join(root, 'record.json');
    const shimPath = join(binDir, command);
    writeFileSync(
      shimPath,
      '#!/usr/bin/env node\n'
        + "const fs = require('node:fs');\n"
        + 'const argv = process.argv.slice(2);\n'
        + "if (argv[0] === '--version') {\n"
        + `  process.stdout.write(${JSON.stringify(version)} + '\\n');\n`
        + '  process.exit(0);\n'
        + '}\n'
        // The OpenCode builder resolves a read-only run's agent before dispatch. The shim answers
        // with the inline rules over a catch-all allow, top level first and the build agent's
        // own rules last, the order OpenCode applies them in, and records nothing.
        + "if (argv[0] === 'debug' && argv[1] === 'agents') {\n"
        + "  const inline = JSON.parse(process.env.OPENCODE_CONFIG_CONTENT || '{}');\n"
        + "  const rules = (map) => Object.entries(map || {}).map(([action, effect]) => ({ action, resource: '*', effect }));\n"
        + "  const build = (inline.agent && inline.agent.build) || {};\n"
        + "  process.stdout.write(JSON.stringify([{ id: 'build', permissions: [{ action: '*', resource: '*', effect: 'allow' }, ...rules(inline.permission), ...rules(build.permission)] }]));\n"
        + '  process.exit(0);\n'
        + '}\n'
        + `fs.writeFileSync(${JSON.stringify(recordPath)}, JSON.stringify(argv));\n`
        + `fs.writeFileSync(${JSON.stringify(childEnvironmentPath(recordPath))}, `
        + 'JSON.stringify({ opencodeConfigContent: process.env.OPENCODE_CONFIG_CONTENT ?? null }));\n'
        + 'process.exit(0);\n',
      'utf8',
    );
    chmodSync(shimPath, 0o755);
    return { root, repo, recordPath };
  }

  // Beside the argv record, the shim keeps the one environment value a builder may inject.
  function childEnvironmentPath(recordPath: string): string {
    return recordPath.replace(/\.json$/, '-child-environment.json');
  }

  function dispatchArgv(
    executor: string,
    command: string,
    version: string,
    sandboxMode: string,
    extraFlags: string[] = [],
    artifactDir?: string,
    extraEnv: Record<string, string> = {},
  ): { status: number | null; stderr: string; argv: string[] | null; fixture: SandboxFixture } {
    const fixture = createSandboxFixture(command, version);
    const result = spawnSync(process.execPath, [
      SCRIPT,
      '--executor', executor,
      '--loop-type', 'research',
      '--repo-root', fixture.repo,
      '--prompt-file', join(fixture.root, 'prompt.md'),
      '--state-log', join(fixture.root, 'state.jsonl'),
      '--packet-dir', join(fixture.repo, 'packet'),
      '--artifact-dir', artifactDir ?? join(fixture.repo, 'packet'),
      '--iteration', '1',
      '--generation', '1',
      '--session-id', 's',
      ...(extraFlags.includes('--model') ? [] : ['--model', NAMED_MODELS[executor] ?? 'null']),
      '--reasoning-effort', 'null',
      '--service-tier', 'null',
      '--sandbox-mode', sandboxMode,
      '--timeout-seconds', '60',
      ...extraFlags,
    ], {
      cwd: fixture.repo,
      encoding: 'utf8',
      timeout: 60_000,
      env: {
        PATH: `${join(fixture.root, 'bin')}:${process.env.PATH}`,
        HOME: fixture.root,
        TMPDIR: process.env.TMPDIR,
        ...extraEnv,
      },
    });
    const argv = existsSync(fixture.recordPath)
      ? JSON.parse(readFileSync(fixture.recordPath, 'utf8')) as string[]
      : null;
    return { status: result.status, stderr: result.stderr ?? '', argv, fixture };
  }

  function flagValue(argv: string[] | null, flag: string): string | undefined {
    expect(argv).not.toBeNull();
    const list = argv as string[];
    const index = list.indexOf(flag);
    return index === -1 ? undefined : list[index + 1];
  }

  // The executor record the signed intent receipt carries, the same one the state rows carry.
  function recordedExecutor(run: { fixture: SandboxFixture }): Record<string, unknown> {
    return (JSON.parse(readFileSync(
      join(run.fixture.repo, 'packet', 'dispatch-receipts', 'dispatch-research-i1-g1.intent.json'),
      'utf8',
    )) as { facts: { executor: Record<string, unknown> } }).facts.executor;
  }

  describe.skipIf(detectFromAncestry('cli-codex'))('cli-codex', () => {
    // codex confines workspace-write itself, so the record keeps the requested mode as is.
    it('records a confined workspace-write as requested, with preventive enforcement', () => {
      const run = dispatchArgv('cli-codex', 'codex', 'codex 0.0.0', 'workspace-write');
      expect(flagValue(run.argv, '--sandbox')).toBe('workspace-write');
      const executor = recordedExecutor(run);
      expect(executor).toMatchObject({ sandboxMode: 'workspace-write', sandboxEnforcement: 'preventive' });
      expect(executor).not.toHaveProperty('sandboxNarrowedFrom');
      expect(executor).not.toHaveProperty('sandboxWidenedFrom');
    });

    it('hands a requested read-only sandbox to codex', () => {
      const run = dispatchArgv('cli-codex', 'codex', 'codex 0.0.0', 'read-only');
      expect(flagValue(run.argv, '--sandbox')).toBe('read-only');
    });

    it('keeps workspace-write when no sandbox mode is set', () => {
      const run = dispatchArgv('cli-codex', 'codex', 'codex 0.0.0', 'null');
      expect(flagValue(run.argv, '--sandbox')).toBe('workspace-write');
    });

    it('gives codex the default model when none is set', () => {
      const run = dispatchArgv('cli-codex', 'codex', 'codex 0.0.0', 'null');
      expect(flagValue(run.argv, '--model')).toBe(CODEX_DEFAULT_MODEL);
    });

    // The shared builder refuses an absent binary, as it does for every other kind, before
    // any receipt or state row is written. That is an operator setup error, so it exits as a
    // usage error with the message alone rather than a crash with a stack.
    it('refuses a missing codex binary as a usage error', () => {
      const fixture = createSandboxFixture('not-codex', 'codex 0.0.0');
      const result = spawnSync(process.execPath, [
        SCRIPT,
        '--executor', 'cli-codex',
        '--loop-type', 'research',
        '--repo-root', fixture.repo,
        '--prompt-file', join(fixture.root, 'prompt.md'),
        '--state-log', join(fixture.root, 'state.jsonl'),
        '--packet-dir', join(fixture.repo, 'packet'),
        '--artifact-dir', join(fixture.repo, 'packet'),
        '--iteration', '1',
        '--generation', '1',
        '--session-id', 's',
        '--model', 'null',
        '--reasoning-effort', 'null',
        '--service-tier', 'null',
        '--sandbox-mode', 'null',
        '--timeout-seconds', '60',
      ], {
        cwd: fixture.repo,
        encoding: 'utf8',
        timeout: 60_000,
        env: { PATH: '/usr/bin:/bin', HOME: fixture.root, TMPDIR: process.env.TMPDIR },
      });
      expect(result.status).toBe(64);
      expect(result.stderr).toContain('cli-codex executor unavailable: command -v codex failed');
      expect(result.stderr).not.toMatch(/^\s+at /m);
      expect(existsSync(join(fixture.repo, 'packet', 'dispatch-receipts'))).toBe(false);
      expect(readFileSync(join(fixture.root, 'state.jsonl'), 'utf8')).toBe('');
    });
  });

  // OpenCode has no OS sandbox, so workspace-write reaches it only as an inline config that
  // denies external_directory to its file tools. The deny exists only in the child's
  // environment, so these cases read what the shim saw, not what the builder returned.
  describe.skipIf(detectFromAncestry('cli-opencode'))('cli-opencode', () => {
    const OPENCODE_VERSION = '2.3.2';

    function childConfigContent(recordPath: string): string | null {
      return (JSON.parse(readFileSync(childEnvironmentPath(recordPath), 'utf8')) as {
        opencodeConfigContent: string | null;
      }).opencodeConfigContent;
    }

    function receiptSandboxMode(packetDir: string, dispatchId: string): unknown {
      const receipt = JSON.parse(readFileSync(
        join(packetDir, 'dispatch-receipts', `dispatch-${dispatchId}.intent.json`),
        'utf8',
      )) as { facts: { executor: { sandboxMode: unknown } } };
      return receipt.facts.executor.sandboxMode;
    }

    for (const sandboxMode of ['null', 'workspace-write']) {
      it(`hands the child an external_directory deny under workspace-write (sandbox mode ${sandboxMode})`, () => {
        const run = dispatchArgv('cli-opencode', 'opencode', OPENCODE_VERSION, sandboxMode);
        expect(run.argv).toContain('--auto');
        expect(JSON.parse(childConfigContent(run.fixture.recordPath) as string)).toEqual({
          permission: { external_directory: 'deny', question: 'deny' },
        });
        expect(receiptSandboxMode(join(run.fixture.repo, 'packet'), 'research-i1-g1')).toBe('workspace-write');
      });
    }

    // Passes before and after the deny was wired through: it guards against the deny
    // leaking into the one mode that asks for no path restriction.
    it('injects no inline config for an explicit danger-full-access', () => {
      const run = dispatchArgv('cli-opencode', 'opencode', OPENCODE_VERSION, 'danger-full-access');
      expect(run.argv).toContain('--auto');
      expect(childConfigContent(run.fixture.recordPath)).toBeNull();
      expect(receiptSandboxMode(join(run.fixture.repo, 'packet'), 'research-i1-g1')).toBe('danger-full-access');
    });

    it('hands the child the read-only allowlist for a read-only dispatch', () => {
      const run = dispatchArgv('cli-opencode', 'opencode', OPENCODE_VERSION, 'read-only');
      expect(run.argv).toContain('--auto');
      expect(flagValue(run.argv, '--agent')).toBe('build');
      const allowlist = { '*': 'deny', read: 'allow', grep: 'allow', glob: 'allow', list: 'allow', external_directory: 'deny' };
      expect(JSON.parse(childConfigContent(run.fixture.recordPath) as string)).toEqual({
        permission: allowlist,
        agent: { build: { permission: allowlist } },
      });
      expect(receiptSandboxMode(join(run.fixture.repo, 'packet'), 'research-i1-g1')).toBe('read-only');
    });

    it('refuses before the child runs when the read-only denies cannot merge into an inherited config', () => {
      const run = dispatchArgv('cli-opencode', 'opencode', OPENCODE_VERSION, 'read-only', [], undefined, {
        OPENCODE_CONFIG_CONTENT: '{not json',
      });
      expect(run.status).not.toBe(0);
      // A builder input error that is not a missing binary is not rerouted to the usage exit.
      expect(run.status).not.toBe(64);
      expect(run.stderr).toContain('cannot merge into OPENCODE_CONFIG_CONTENT');
      expect(run.argv).toBeNull();
    });

    // The post-dispatch check rejects an artifact dir outside the worktree, so a child
    // spawned first would have run with writes nothing could ever check. The shim's
    // argv record is written only by the dispatch itself, never by the version probe.
    it('refuses an artifact dir outside the git worktree before the child runs', () => {
      const externalArtifact = mkdtempSync(join(tmpdir(), 'dispatch-external-artifact-'));
      tempDirs.push(externalArtifact);
      const run = dispatchArgv('cli-opencode', 'opencode', OPENCODE_VERSION, 'workspace-write', [], externalArtifact);
      expect(run.status).toBe(64);
      expect(run.stderr).toContain('is outside the git worktree — containment cannot be enforced');
      expect(run.stderr).not.toMatch(/^\s+at /m);
      expect(run.argv).toBeNull();
    });

    // The review branch dispatches only from a linked worktree whose primary checkout on
    // main is clean, with a prompt that carries the write-containment sections.
    it('hands the review child the same deny when no sandbox mode is set', () => {
      const fixture = createSandboxFixture('opencode', OPENCODE_VERSION);
      const root = realpathSync(fixture.root);
      const primary = join(root, 'primary');
      const worktree = join(root, 'worktree');
      const git = (cwd: string, args: string[]) => {
        const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
        expect(result.status, result.stderr).toBe(0);
      };
      mkdirSync(join(primary, '.skilled', 'agents'), { recursive: true });
      writeFileSync(join(primary, '.skilled', 'agents', 'deep-review.md'), 'persona\n', 'utf8');
      git(root, ['init', '-q', '-b', 'main', primary]);
      git(primary, ['add', '.']);
      git(primary, ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '-m', 'init']);
      git(primary, ['worktree', 'add', '-q', '-b', 'review', worktree]);
      const packetDir = join(worktree, 'packet');
      mkdirSync(packetDir);
      writeFileSync(
        join(root, 'review-prompt.md'),
        'BANNED OPERATIONS\nnone\nALLOWED WRITE PATHS\npacket\n',
        'utf8',
      );
      const result = spawnSync(process.execPath, [
        SCRIPT,
        '--executor', 'cli-opencode',
        '--loop-type', 'review',
        '--repo-root', worktree,
        '--prompt-file', join(root, 'review-prompt.md'),
        '--state-log', join(root, 'state.jsonl'),
        '--packet-dir', packetDir,
        '--artifact-dir', packetDir,
        '--iteration', '1',
        '--generation', '1',
        '--session-id', 's',
        '--model', NAMED_MODELS['cli-opencode'],
        '--reasoning-effort', 'null',
        '--service-tier', 'null',
        '--sandbox-mode', 'null',
        '--timeout-seconds', '60',
      ], {
        cwd: worktree,
        encoding: 'utf8',
        timeout: 60_000,
        env: {
          PATH: `${join(root, 'bin')}:${process.env.PATH}`,
          HOME: root,
          TMPDIR: process.env.TMPDIR,
        },
      });
      expect(existsSync(fixture.recordPath), result.stderr).toBe(true);
      expect(JSON.parse(childConfigContent(fixture.recordPath) as string)).toEqual({
        permission: { external_directory: 'deny', question: 'deny' },
      });
      expect(receiptSandboxMode(packetDir, 'review-i1-g1')).toBe('workspace-write');
    });
  });

  // The audit names the model the command runs, so an unset model must be recorded as the
  // default the builder put on the command line, never as the null that was asked for. The
  // host-session opt-in relaxes only the ancestry layer, so the kind this session runs under
  // dispatches too instead of stopping at the recursion guard before its argv exists.
  describe('audit model per executor kind', () => {
    const flagModel = (flag: string) => (argv: string[]): string | null => {
      const index = argv.indexOf(flag);
      return index === -1 ? null : argv[index + 1];
    };
    const DISPATCHABLE: Record<string, {
      command: string;
      version: string;
      flags?: string[];
      expectedModel: string;
      argvModel: (argv: string[]) => string | null;
    }> = {
      'cli-codex': { command: 'codex', version: 'codex 0.0.0', expectedModel: CODEX_DEFAULT_MODEL, argvModel: flagModel('--model') },
      'cli-claude-code': { command: 'claude', version: '0.0.0', expectedModel: CLAUDE_DEFAULT_MODEL, argvModel: flagModel('--model') },
      'cli-opencode': {
        command: 'opencode',
        version: '2.3.2',
        expectedModel: NAMED_MODELS['cli-opencode'],
        // -m carries the model with the effort the route pins after a '#'.
        argvModel: (argv) => flagModel('-m')(argv)?.split('#')[0] ?? null,
      },
      'cli-pi': {
        command: 'pi',
        version: '0.0.0',
        expectedModel: NAMED_MODELS['cli-pi'],
        // The id is a provider-qualified literal that is also its own --model selector.
        argvModel: flagModel('--model'),
      },
    };

    // Vibe has no default model to compare against, so its model cell lives in the single
    // Vibe block, which names a roster alias.
    const MODEL_KINDS = CONFIGURED_EXECUTOR_KINDS.filter((kind) => kind !== 'cli-mistral-vibe');

    it.each([...MODEL_KINDS])('records the model the %s command runs', (kind) => {
      const spec = DISPATCHABLE[kind];
      if (!spec) {
        // No single-iteration dispatch path: refused before any audit row exists.
        const run = dispatchArgv(kind, 'unused', '0.0.0', 'null');
        expect(run.status).toBe(64);
        expect(existsSync(join(run.fixture.repo, 'packet', 'dispatch-receipts'))).toBe(false);
        return;
      }
      const run = dispatchArgv(kind, spec.command, spec.version, 'null', spec.flags ?? [], undefined, {
        [HOST_SESSION_EXECUTOR_ENV]: '1',
      });
      expect(run.argv, run.stderr).not.toBeNull();
      const argvModel = spec.argvModel(run.argv as string[]);
      expect(argvModel).toBe(spec.expectedModel);
      expect(recordedExecutor(run).model).toBe(argvModel);
      const receiptDir = join(run.fixture.repo, 'packet', 'dispatch-receipts');
      const receiptModels = readdirSync(receiptDir)
        .filter((name) => name.endsWith('.json'))
        .map((name) => JSON.parse(readFileSync(join(receiptDir, name), 'utf8')) as {
          facts?: { executor?: { model: unknown } };
        })
        .filter((receipt) => receipt.facts?.executor)
        .map((receipt) => receipt.facts?.executor?.model);
      expect(receiptModels.length).toBeGreaterThan(1);
      expect(new Set(receiptModels)).toEqual(new Set([argvModel]));
      // A clean exit writes no failure row, so only the rows that do carry an executor are read.
      const rows = readFileSync(join(run.fixture.root, 'state.jsonl'), 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line) as { executor?: { model: unknown } })
        .filter((row) => row.executor);
      for (const row of rows) expect(row.executor?.model).toBe(argvModel);
    });

    it.each([
      ['cli-opencode', 'opencode', '2.3.2'],
      ['cli-pi', 'pi', '0.0.0'],
    ])('refuses a %s dispatch that names no model before the child runs', (kind, command, version) => {
      const run = dispatchArgv(kind, command, version, 'null', ['--model', 'null'], undefined, {
        [HOST_SESSION_EXECUTOR_ENV]: '1',
      });
      expect(run.status).toBe(64);
      expect(run.stderr).toContain(`${kind} needs a model`);
      expect(run.stderr).not.toMatch(/^\s+at /m);
      expect(run.argv).toBeNull();
    });
  });

  // The grant only exists if the audited call received it, so these cases read the signed
  // intent receipt: it names the keys the child was handed and keeps no value behind them.
  describe('env grant', () => {
    function intentReceiptPath(run: { fixture: SandboxFixture }): string {
      return join(
        run.fixture.repo,
        'packet',
        'dispatch-receipts',
        'dispatch-research-i1-g1.intent.json',
      );
    }

    function grantedKeys(run: { fixture: SandboxFixture }): string[] {
      return (JSON.parse(readFileSync(intentReceiptPath(run), 'utf8')) as {
        facts: { envGrant: { keys: string[] } };
      }).facts.envGrant.keys;
    }

    // Two admitted credentials are planted, so a dispatch that ignored the list would record
    // both names and the refusal to narrow could not pass unnoticed.
    function dispatchWithGrant(...keys: string[]): ReturnType<typeof dispatchArgv> {
      return dispatchArgv(
        'cli-claude-code',
        'claude',
        '0.0.0',
        'null',
        ['--env-grant', keys.join(',')],
        undefined,
        {
          [HOST_SESSION_EXECUTOR_ENV]: '1',
          CLAUDE_CODE_OAUTH_TOKEN: 'planted-oauth-token',
          ANTHROPIC_API_KEY: 'planted-api-key',
        },
      );
    }

    it('grants every key the comma-separated list names', () => {
      const run = dispatchWithGrant('CLAUDE_CODE_OAUTH_TOKEN', 'ANTHROPIC_API_KEY');

      expect(run.status, run.stderr).toBe(0);
      expect(grantedKeys(run)).toEqual(['ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN']);
      // A grant is recorded by name, so neither value behind it reaches the stored bytes.
      const receipt = readFileSync(intentReceiptPath(run), 'utf8');
      expect(receipt).not.toContain('planted-oauth-token');
      expect(receipt).not.toContain('planted-api-key');
    });

    it('drops the credential the granted list leaves out', () => {
      const run = dispatchWithGrant('CLAUDE_CODE_OAUTH_TOKEN');

      expect(run.status, run.stderr).toBe(0);
      expect(grantedKeys(run)).toEqual(['CLAUDE_CODE_OAUTH_TOKEN']);
    });
  });
});

// ───────────────────────────────────────────────────────────────────
// MODULE: Dispatch Iteration Stdout Log
// ───────────────────────────────────────────────────────────────────
//
// A single-executor child's stdout goes to a log beside the iteration, masked like a
// fan-out lineage log, so a long stream neither crashes the dispatch nor leaks the
// account ids and the author email a provider echoes into it.

describe.skipIf(detectFromAncestry('cli-codex'))('dispatch-iteration stdout log', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  function dispatchCodex(childBody: string): { root: string; packet: string; stderr: string; status: number | null } {
    const root = mkdtempSync(join(tmpdir(), 'dispatch-stdout-log-'));
    tempDirs.push(root);
    const repo = join(root, 'repo');
    const binDir = join(root, 'bin');
    const packet = join(repo, 'packet');
    mkdirSync(binDir);
    mkdirSync(join(repo, '.skilled', 'agents'), { recursive: true });
    mkdirSync(packet);
    writeFileSync(join(repo, '.skilled', 'agents', 'deep-research.md'), 'persona\n', 'utf8');
    writeFileSync(join(root, 'prompt.md'), 'fixture prompt\n', 'utf8');
    writeFileSync(join(root, 'state.jsonl'), '', 'utf8');
    spawnSync('git', ['init', '-q', repo], { encoding: 'utf8' });
    const shimPath = join(binDir, 'codex');
    writeFileSync(
      shimPath,
      '#!/usr/bin/env node\n'
        + "const fs = require('node:fs');\n"
        + "if (process.argv[2] === '--version') { process.stdout.write('codex 0.0.0\\n'); process.exit(0); }\n"
        + childBody
        + 'process.exit(0);\n',
      'utf8',
    );
    chmodSync(shimPath, 0o755);
    const result = spawnSync(process.execPath, [
      SCRIPT,
      '--executor', 'cli-codex',
      '--loop-type', 'research',
      '--repo-root', repo,
      '--prompt-file', join(root, 'prompt.md'),
      '--state-log', join(root, 'state.jsonl'),
      '--packet-dir', packet,
      '--artifact-dir', packet,
      '--iteration', '2',
      '--generation', '1',
      '--session-id', 's',
      '--model', 'null',
      '--reasoning-effort', 'null',
      '--service-tier', 'null',
      '--sandbox-mode', 'null',
      '--timeout-seconds', '60',
    ], {
      cwd: repo,
      encoding: 'utf8',
      timeout: 60_000,
      maxBuffer: 64 * 1024 * 1024,
      env: {
        PATH: `${binDir}:${process.env.PATH}`,
        HOME: root,
        TMPDIR: process.env.TMPDIR,
      },
    });
    return { root, packet, stderr: result.stderr ?? '', status: result.status };
  }

  it('writes a stream past the old 10 MB cap to a masked log beside the iteration', () => {
    const filler = JSON.stringify({ type: 'message', text: 'a line of model prose '.repeat(45) }) + '\n';
    const run = dispatchCodex(
      `const line = ${JSON.stringify(filler)};\n`
        + 'for (let written = 0; written < 12 * 1024 * 1024; written += line.length) fs.writeSync(1, line);\n'
        + `fs.writeSync(1, ${JSON.stringify(JSON.stringify({ type: 'init', session_id: 'abc-123', note: 'author@example.com' }) + '\n')});\n`,
    );

    const logPath = join(run.packet, 'iterations', 'iteration-002.out');
    expect(run.status, run.stderr).toBe(0);
    expect(readFileSync(join(run.root, 'state.jsonl'), 'utf8')).not.toContain('dispatch_failure');
    const log = readFileSync(logPath, 'utf8');
    expect(log.length).toBeGreaterThan(12 * 1024 * 1024);
    expect(log).toContain('"session_id":"<redacted>"');
    expect(log).toContain('<email>');
    expect(log).not.toContain('author@example.com');
  });

  it('logs a silent child as an empty file, not a missing one', () => {
    const run = dispatchCodex('');

    expect(run.status, run.stderr).toBe(0);
    expect(statSync(join(run.packet, 'iterations', 'iteration-002.out')).size).toBe(0);
  });
});

// ───────────────────────────────────────────────────────────────────
// MODULE: Dispatch Iteration Single Vibe
// ───────────────────────────────────────────────────────────────────
//
// A single Vibe iteration runs through the fan-out builder from the artifact folder. Its
// export record, not its exit code, decides success, and its home never outlives the run.

describe.skipIf(detectFromAncestry('cli-mistral-vibe'))('dispatch-iteration single cli-mistral-vibe', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  type VibeRun = {
    root: string;
    packet: string;
    status: number | null;
    stderr: string;
    seen: {
      argv: string[];
      cwd: string;
      prompt: string;
      homeHadHooks: boolean;
      homeHadTokenFiles: boolean;
      env: Record<string, string | null>;
    } | null;
  };

  // The shim answers the version probe, records what the real run saw and writes the
  // export record with the outcome the test asks for. The fixture repository carries no
  // .vibe folder, so the home must come from the runtime's own checkout.
  function dispatchVibe(outcome: string, flags: string[] = ['--spec-folder', 'packet']): VibeRun {
    const root = mkdtempSync(join(tmpdir(), 'dispatch-vibe-'));
    tempDirs.push(root);
    const repo = join(root, 'repo');
    const binDir = join(root, 'bin');
    const packet = join(repo, 'packet');
    mkdirSync(binDir);
    mkdirSync(join(repo, '.skilled', 'agents'), { recursive: true });
    mkdirSync(packet);
    writeFileSync(join(binDir, 'security'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
    writeFileSync(join(repo, '.skilled', 'agents', 'deep-research.md'), 'persona\n', 'utf8');
    writeFileSync(join(root, 'prompt.md'), 'fixture prompt\n', 'utf8');
    writeFileSync(join(root, 'state.jsonl'), '', 'utf8');
    spawnSync('git', ['init', '-q', repo], { encoding: 'utf8' });
    const seenPath = join(root, 'seen.json');
    const shimPath = join(binDir, 'vibe');
    writeFileSync(
      shimPath,
      '#!/usr/bin/env node\n'
        + "const fs = require('node:fs');\n"
        + "const path = require('node:path');\n"
        + 'const argv = process.argv.slice(2);\n'
        + "if (argv[0] === '--version') { process.stdout.write('vibe 3.2.4\\n'); process.exit(0); }\n"
        + "const flag = (name) => argv[argv.indexOf(name) + 1];\n"
        + "const env = {};\n"
        + "for (const key of ['VIBE_HOME', 'VIBE_SPEC_FOLDER', 'AI_SESSION_CHILD', 'SYSTEM_SPEC_GATE_DISABLED', 'SPECKIT_DIST_AUTO_REBUILD', 'VIBE_TOKEN_STORE', 'VIBE_TEST_DISABLE_KEYRING', 'VIBE_CLI_OIDC_ENABLED', 'MISTRAL_API_KEY']) env[key] = process.env[key] ?? null;\n"
        + `fs.writeFileSync(${JSON.stringify(seenPath)}, JSON.stringify({ argv, cwd: process.cwd(), env,\n`
        + "  prompt: fs.readFileSync(flag('--prompt-file'), 'utf8'),\n"
        + "  homeHadHooks: fs.existsSync(path.join(process.env.VIBE_HOME || '', 'hooks.toml')),\n"
        + "  homeHadTokenFiles: fs.existsSync(path.join(process.env.VIBE_HOME || '', 'oidc_tokens.json')) || fs.existsSync(path.join(process.env.VIBE_HOME || '', 'auth_mechanism.json')) }));\n"
        // Vibe unpacks plugin packages into its home as read-only folders.
        + "const pkg = path.join(process.env.VIBE_HOME, 'logs', 'session', 'plugins', 'packages', 'd3');\n"
        + "fs.mkdirSync(path.join(pkg, 'skills'), { recursive: true });\n"
        + "fs.writeFileSync(path.join(pkg, 'skills', 'SKILL.md'), 'x');\n"
        + "fs.chmodSync(path.join(pkg, 'skills'), 0o500);\n"
        + "fs.chmodSync(pkg, 0o500);\n"
        // A run on a sign-in kept in a file has its settings in this folder.
        + "fs.mkdirSync('.vibe', { recursive: true });\n"
        + "fs.writeFileSync(path.join('.vibe', 'config.toml'), 'x');\n"
        // The compaction hook keeps its watermark under the session's working folder.
        + "fs.mkdirSync(path.join('.skilled', 'skills', '.state', 'vibe-compaction'), { recursive: true });\n"
        + "fs.writeFileSync(path.join('.skilled', 'skills', '.state', 'vibe-compaction', 'a.size'), '1');\n"
        + "fs.mkdirSync(flag('--output-dir'), { recursive: true });\n"
        + `fs.writeFileSync(path.join(flag('--output-dir'), 'export.json'), JSON.stringify(${outcome}));\n`
        + 'process.exit(0);\n',
      'utf8',
    );
    chmodSync(shimPath, 0o755);
    const result = spawnSync(process.execPath, [
      SCRIPT,
      '--executor', 'cli-mistral-vibe',
      '--loop-type', 'research',
      '--repo-root', repo,
      '--prompt-file', join(root, 'prompt.md'),
      '--state-log', join(root, 'state.jsonl'),
      '--packet-dir', packet,
      '--artifact-dir', packet,
      '--iteration', '4',
      '--generation', '1',
      '--session-id', 's',
      '--model', 'deepseek-flash',
      '--reasoning-effort', 'null',
      '--service-tier', 'null',
      '--sandbox-mode', 'null',
      '--timeout-seconds', '60',
      ...flags,
    ], {
      cwd: repo,
      encoding: 'utf8',
      timeout: 60_000,
      env: {
        PATH: `${binDir}:${process.env.PATH}`,
        HOME: root,
        TMPDIR: process.env.TMPDIR,
        VIBE_TOKEN_STORE: 'file',
        VIBE_TEST_DISABLE_KEYRING: '1',
        VIBE_CLI_OIDC_ENABLED: '1',
        MISTRAL_API_KEY: 'planted-key',
      },
    });
    return {
      root,
      packet,
      status: result.status,
      stderr: result.stderr ?? '',
      seen: existsSync(seenPath) ? JSON.parse(readFileSync(seenPath, 'utf8')) : null,
    };
  }

  function leftoverRunEntries(packet: string): string[] {
    return ['vibe-home', '.vibe', 'vibe-output', 'vibe-prompt.txt', '.skilled'].filter((entry) => existsSync(join(packet, entry)));
  }

  it('runs a finished iteration from the artifact folder with a rendered home, then removes it', () => {
    const run = dispatchVibe("{ exit_code: 0, outcome: 'finished' }");

    expect(run.status, run.stderr).toBe(0);
    expect(run.seen).not.toBeNull();
    const seen = run.seen!;
    expect(seen.cwd).toBe(realpathSync(run.packet));
    expect(seen.argv[seen.argv.indexOf('--model') + 1]).toBe('deepseek-flash');
    expect(seen.homeHadHooks).toBe(true);
    expect(seen.homeHadTokenFiles).toBe(false);
    expect(seen.prompt.startsWith(`REPOSITORY ROOT: ${join(run.root, 'repo')}.`)).toBe(true);
    expect(seen.prompt).toContain('GATE 3 IS PRE-RESOLVED');
    expect(seen.env).toMatchObject({
      VIBE_SPEC_FOLDER: run.packet,
      AI_SESSION_CHILD: '1',
      SYSTEM_SPEC_GATE_DISABLED: '1',
      SPECKIT_DIST_AUTO_REBUILD: '0',
      VIBE_TOKEN_STORE: null,
      VIBE_TEST_DISABLE_KEYRING: null,
      VIBE_CLI_OIDC_ENABLED: null,
      MISTRAL_API_KEY: null,
    });
    expect(seen.env.VIBE_HOME).toBe(join(realpathSync(run.packet), 'vibe-home'));
    expect(existsSync(join(run.root, '.vibe', 'oidc_tokens.json'))).toBe(false);
    expect(existsSync(join(run.root, '.vibe', 'auth_mechanism.json'))).toBe(false);
    expect(readFileSync(join(run.root, 'state.jsonl'), 'utf8')).not.toContain('dispatch_failure');
    expect(leftoverRunEntries(run.packet)).toEqual([]);
  });

  it('records a clean exit whose export is not finished as a dispatch failure', () => {
    const run = dispatchVibe("{ exit_code: 1, outcome: 'interrupted' }");

    expect(run.status, run.stderr).toBe(0);
    const state = readFileSync(join(run.root, 'state.jsonl'), 'utf8');
    expect(state).toContain('dispatch_failure');
    expect(state).toContain('outcome interrupted');
    expect(leftoverRunEntries(run.packet)).toEqual([]);
  });

  it('requires --spec-folder before any child starts', () => {
    const run = dispatchVibe("{ exit_code: 0, outcome: 'finished' }", []);

    expect(run.status).toBe(64);
    expect(run.stderr).toContain("missing required flag '--spec-folder'");
    expect(run.seen).toBeNull();
  });
});

// ───────────────────────────────────────────────────────────────────
// MODULE: Dispatch Iteration Vibe Widening Refusal
// ───────────────────────────────────────────────────────────────────
//
// The Vibe builder writes the home and the prompt into the run folder before it returns, and a
// refusal keeps no dispatch finally to remove them, so the veto has to precede the build. No
// child is spawned either way, so this case runs under any host executor.

describe('dispatch-iteration cli-mistral-vibe widening refusal', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses before the builder runs, so the packet keeps no home and no prompt', () => {
    const root = mkdtempSync(join(tmpdir(), 'dispatch-vibe-widening-'));
    tempDirs.push(root);
    const repo = join(root, 'repo');
    const binDir = join(root, 'bin');
    const packet = join(repo, 'packet');
    const probeMarker = join(root, 'version-probe-ran.txt');
    mkdirSync(binDir);
    mkdirSync(join(repo, '.skilled', 'agents'), { recursive: true });
    mkdirSync(packet);
    writeFileSync(join(repo, '.skilled', 'agents', 'deep-research.md'), 'persona\n', 'utf8');
    writeFileSync(join(root, 'prompt.md'), 'fixture prompt\n', 'utf8');
    writeFileSync(join(root, 'state.jsonl'), '', 'utf8');
    spawnSync('git', ['init', '-q', repo], { encoding: 'utf8' });
    const shimPath = join(binDir, 'vibe');
    writeFileSync(
      shimPath,
      '#!/usr/bin/env node\n'
        + "const fs = require('node:fs');\n"
        // The version probe is the builder's first act, so its marker is the record that the
        // builder ran at all.
        + `fs.writeFileSync(${JSON.stringify(probeMarker)}, 'x');\n`
        + "process.stdout.write('vibe 3.2.4\\n');\n"
        + 'process.exit(0);\n',
      'utf8',
    );
    chmodSync(shimPath, 0o755);

    const result = spawnSync(process.execPath, [
      SCRIPT,
      '--executor', 'cli-mistral-vibe',
      '--loop-type', 'research',
      '--repo-root', repo,
      '--prompt-file', join(root, 'prompt.md'),
      '--state-log', join(root, 'state.jsonl'),
      '--packet-dir', packet,
      '--artifact-dir', packet,
      '--iteration', '4',
      '--generation', '1',
      '--session-id', 's',
      '--model', 'deepseek-flash',
      '--reasoning-effort', 'null',
      '--service-tier', 'null',
      '--sandbox-mode', 'null',
      '--timeout-seconds', '60',
      '--spec-folder', 'packet',
      '--sandbox-widening', 'refuse',
    ], {
      cwd: repo,
      encoding: 'utf8',
      timeout: 60_000,
      env: {
        PATH: `${binDir}:${process.env.PATH}`,
        HOME: root,
        TMPDIR: process.env.TMPDIR,
      },
    });

    expect(result.status, result.stderr ?? '').toBe(64);
    expect(result.stderr).toContain('cli-mistral-vibe');
    expect(result.stderr).toContain('workspace-write');
    expect(existsSync(probeMarker)).toBe(false);
    expect(readdirSync(packet)).toEqual([]);
  });
});

// ───────────────────────────────────────────────────────────────────
// MODULE: Dispatch Iteration Retry Ceilings
// ───────────────────────────────────────────────────────────────────
//
// A research iteration that keeps failing must stop consuming dispatches. Both ceilings
// are counted from the receipts already on disk, so a refusal has to show up as an
// unchanged receipt directory rather than as a missing record, and review keeps its own
// redispatch rule. The focus the ceilings count is never read from the state log: the
// fixture writes the focus file the workflow writes, and the receipt keeps its digest.

describe.skipIf(detectFromAncestry('cli-pi'))('dispatch-iteration retry ceilings', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  type CeilingFixture = { root: string; packet: string; receipts: string };

  // The shim answers the version probe and exits cleanly, so every spawn writes a real
  // INTENT/COMPLETION pair through the audited dispatch path.
  function createCeilingFixture(): CeilingFixture {
    const root = mkdtempSync(join(tmpdir(), 'dispatch-retry-ceiling-'));
    tempDirs.push(root);
    const repo = join(root, 'repo');
    const binDir = join(root, 'bin');
    const packet = join(repo, 'packet');
    mkdirSync(binDir);
    mkdirSync(join(repo, '.skilled', 'agents'), { recursive: true });
    mkdirSync(packet);
    for (const agent of ['deep-research', 'deep-review']) {
      writeFileSync(join(repo, '.skilled', 'agents', `${agent}.md`), 'persona\n', 'utf8');
    }
    writeFileSync(join(root, 'prompt.md'), 'fixture prompt\n', 'utf8');
    writeFileSync(join(root, 'state.jsonl'), '', 'utf8');
    spawnSync('git', ['init', '-q', repo], { encoding: 'utf8' });
    const shimPath = join(binDir, 'pi');
    writeFileSync(
      shimPath,
      '#!/usr/bin/env node\n'
        + "if (process.argv[2] === '--version') { process.stdout.write('pi 0.0.0\\n'); process.exit(0); }\n"
        + 'process.exit(0);\n',
      'utf8',
    );
    chmodSync(shimPath, 0o755);
    return { root, packet, receipts: join(packet, 'dispatch-receipts') };
  }

  type DispatchOptions = {
    iteration: number;
    loopType?: 'research' | 'review';
    focus?: string;
    flags?: string[];
  };

  function dispatch(
    fixture: CeilingFixture,
    { iteration, loopType = 'research', focus, flags = [] }: DispatchOptions,
  ): { status: number | null; stderr: string } {
    const args = [
      '--executor', 'cli-pi',
      '--loop-type', loopType,
      '--repo-root', join(fixture.root, 'repo'),
      '--prompt-file', join(fixture.root, 'prompt.md'),
      '--state-log', join(fixture.root, 'state.jsonl'),
      '--packet-dir', fixture.packet,
      '--artifact-dir', fixture.packet,
      '--iteration', String(iteration),
      '--generation', '1',
      '--session-id', 's',
      '--model', NAMED_MODELS['cli-pi'],
      '--reasoning-effort', 'null',
      '--service-tier', 'null',
      '--sandbox-mode', 'null',
      '--timeout-seconds', '60',
    ];
    if (focus !== undefined) {
      const focusPath = join(fixture.root, 'dispatch-focus.txt');
      writeFileSync(focusPath, focus, 'utf8');
      args.push('--focus-file', focusPath);
    }
    args.push(...flags);
    const result = spawnSync(process.execPath, [SCRIPT, ...args], {
      cwd: join(fixture.root, 'repo'),
      encoding: 'utf8',
      timeout: 60_000,
      env: {
        PATH: `${join(fixture.root, 'bin')}:${process.env.PATH}`,
        HOME: fixture.root,
        TMPDIR: process.env.TMPDIR,
      },
    });
    return { status: result.status, stderr: result.stderr ?? '' };
  }

  function intentFacts(fixture: CeilingFixture, name: string): Record<string, unknown> {
    return (JSON.parse(readFileSync(join(fixture.receipts, name), 'utf8')) as {
      facts: Record<string, unknown>;
    }).facts;
  }

  function focusDigestOf(text: string): string {
    return createHash('sha256').update(text.trim(), 'utf8').digest('hex');
  }

  function receiptNames(fixture: CeilingFixture): string[] {
    return readdirSync(fixture.receipts).sort();
  }

  it('refuses the third dispatch of one research iteration and writes no receipt', () => {
    const fixture = createCeilingFixture();
    // The workflow writes the focus verbatim, so the digest is taken over the trimmed text.
    const focus = '\n  the admit path  \n';
    expect(dispatch(fixture, { iteration: 1, focus }).status).toBe(0);
    expect(dispatch(fixture, { iteration: 1, focus }).status).toBe(0);
    expect(intentFacts(fixture, 'dispatch-research-i1-g1.intent.json')).toMatchObject({
      attempt: 2,
      retryOf: 'dispatch-research-i1-g1.attempt-1.intent.json',
      focusDigest: focusDigestOf('the admit path'),
    });
    const before = receiptNames(fixture);

    const refused = dispatch(fixture, { iteration: 1, focus });

    expect(refused.status).toBe(75);
    expect(refused.stderr).toContain('retry_limit_exceeded');
    expect(refused.stderr).toContain('--max-dispatch-attempts');
    expect(receiptNames(fixture)).toEqual(before);
  });

  it('refuses a retry whose focus text already spent its retries in another iteration', () => {
    const fixture = createCeilingFixture();
    const focus = 'the receipt ceiling';
    const flags = ['--max-dispatch-attempts', '3', '--max-retries-per-focus', '1'];
    expect(dispatch(fixture, { iteration: 1, focus, flags }).status).toBe(0);
    // The first iteration's retry spends the only retry this focus text has.
    expect(dispatch(fixture, { iteration: 1, focus, flags }).status).toBe(0);
    // A second iteration's first dispatch is not a retry, so the focus ceiling leaves it be.
    expect(dispatch(fixture, { iteration: 2, focus, flags }).status).toBe(0);
    const before = receiptNames(fixture);

    const refused = dispatch(fixture, { iteration: 2, focus, flags });

    expect(refused.status).toBe(75);
    expect(refused.stderr).toContain('retry_limit_exceeded');
    expect(refused.stderr).toContain('--max-retries-per-focus');
    expect(receiptNames(fixture)).toEqual(before);
  });

  it('does not refuse a retry whose focus text is new', () => {
    const fixture = createCeilingFixture();
    const flags = ['--max-dispatch-attempts', '3', '--max-retries-per-focus', '1'];
    expect(dispatch(fixture, { iteration: 1, focus: 'first focus', flags }).status).toBe(0);
    expect(dispatch(fixture, { iteration: 1, focus: 'second focus', flags }).status).toBe(0);
    expect(dispatch(fixture, { iteration: 1, focus: 'third focus', flags }).status).toBe(0);

    expect(intentFacts(fixture, 'dispatch-research-i1-g1.intent.json')).toMatchObject({
      attempt: 3,
      focusDigest: focusDigestOf('third focus'),
    });
    expect(readdirSync(fixture.receipts)).toHaveLength(2 * 3);
  });

  it('never refuses a review dispatch, whose redispatch rule is its own', () => {
    const fixture = createCeilingFixture();
    for (const attempt of [1, 2, 3]) {
      const run = dispatch(fixture, { loopType: 'review', iteration: 1, focus: 'the review scope' });
      expect(run.status, `${attempt}: ${run.stderr}`).toBe(0);
    }

    const facts = intentFacts(fixture, 'dispatch-review-i1-g1.intent.json');
    expect(facts.attempt).toBe(3);
    expect(facts).not.toHaveProperty('focusDigest');
  });

  // An older packet's config carries neither key, so the workflow renders the literal "null",
  // and a shell may hand over an empty value for the same missing key. Both have to read as
  // unbound and keep the default, or such a packet cannot dispatch at all.
  it('reads an absent, empty or rendered-null ceiling value as the documented default', () => {
    const base = {
      executor: 'cli-pi',
      loopType: 'research',
      repoRoot: '.',
      promptFile: 'prompt.md',
      stateLog: 'state.jsonl',
      packetDir: 'packet',
      artifactDir: 'packet',
      iteration: '1',
      generation: '1',
      sessionId: 's',
      model: 'null',
      reasoningEffort: 'null',
      serviceTier: 'null',
      sandboxMode: 'null',
      timeoutSeconds: '60',
    };

    for (const ceiling of [undefined, '', 'null']) {
      const bound: Record<string, string> =
        ceiling === undefined ? {} : { maxDispatchAttempts: ceiling, maxRetriesPerFocus: ceiling };
      const context = dispatcher.buildContext({ ...base, ...bound });

      expect(
        [context.maxDispatchAttempts, context.maxRetriesPerFocus],
        `ceiling rendered as ${JSON.stringify(ceiling)}`,
      ).toEqual([2, 2]);
    }
  });

  it('dispatches and still enforces the default ceiling when the values render as null', () => {
    const fixture = createCeilingFixture();
    const focus = 'the rendered ceiling';
    const flags = ['--max-dispatch-attempts', 'null', '--max-retries-per-focus', ''];
    expect(dispatch(fixture, { iteration: 1, focus, flags }).status).toBe(0);
    expect(dispatch(fixture, { iteration: 1, focus, flags }).status).toBe(0);
    const before = receiptNames(fixture);

    const refused = dispatch(fixture, { iteration: 1, focus, flags });

    expect(refused.status).toBe(75);
    expect(refused.stderr).toContain('already used 2 of 2 dispatch attempts');
    expect(receiptNames(fixture)).toEqual(before);
  });
});

// ───────────────────────────────────────────────────────────────────
// MODULE: Dispatch Iteration Sandbox Widening
// ───────────────────────────────────────────────────────────────────
//
// pi runs a write request through its full-access command, so a refused
// widening has to stop the iteration before the audit path writes anything: a receipt for
// a run that never happened would read as a real attempt. The guard decides from the built
// command, so it can only fire once the builder has resolved the mode it passes.

describe.skipIf(detectFromAncestry('cli-pi'))('dispatch-iteration sandbox widening', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  type WideningFixture = { root: string; packet: string; receipts: string };

  // The shim answers the version probe and exits cleanly, so a dispatch that is not refused
  // writes the real INTENT/COMPLETION pair the receipt assertions read.
  function createWideningFixture(): WideningFixture {
    const root = mkdtempSync(join(tmpdir(), 'dispatch-widening-'));
    tempDirs.push(root);
    const repo = join(root, 'repo');
    const binDir = join(root, 'bin');
    const packet = join(repo, 'packet');
    mkdirSync(binDir);
    mkdirSync(join(repo, '.skilled', 'agents'), { recursive: true });
    mkdirSync(packet);
    writeFileSync(join(repo, '.skilled', 'agents', 'deep-research.md'), 'persona\n', 'utf8');
    writeFileSync(join(root, 'prompt.md'), 'fixture prompt\n', 'utf8');
    writeFileSync(join(root, 'state.jsonl'), '', 'utf8');
    spawnSync('git', ['init', '-q', repo], { encoding: 'utf8' });
    const shimPath = join(binDir, 'pi');
    writeFileSync(
      shimPath,
      '#!/usr/bin/env node\n'
        + "if (process.argv[2] === '--version') { process.stdout.write('pi 0.0.0\\n'); process.exit(0); }\n"
        + 'process.exit(0);\n',
      'utf8',
    );
    chmodSync(shimPath, 0o755);
    return { root, packet, receipts: join(packet, 'dispatch-receipts') };
  }

  type DispatchOptions = { sandboxMode?: string; flags?: string[] };

  function dispatch(
    fixture: WideningFixture,
    { sandboxMode = 'workspace-write', flags = [] }: DispatchOptions = {},
  ): { status: number | null; stderr: string } {
    const args = [
      '--executor', 'cli-pi',
      '--loop-type', 'research',
      '--repo-root', join(fixture.root, 'repo'),
      '--prompt-file', join(fixture.root, 'prompt.md'),
      '--state-log', join(fixture.root, 'state.jsonl'),
      '--packet-dir', fixture.packet,
      '--artifact-dir', fixture.packet,
      '--iteration', '1',
      '--generation', '1',
      '--session-id', 's',
      '--model', NAMED_MODELS['cli-pi'],
      '--reasoning-effort', 'null',
      '--service-tier', 'null',
      '--sandbox-mode', sandboxMode,
      '--timeout-seconds', '60',
      ...flags,
    ];
    const result = spawnSync(process.execPath, [SCRIPT, ...args], {
      cwd: join(fixture.root, 'repo'),
      encoding: 'utf8',
      timeout: 60_000,
      env: {
        PATH: `${join(fixture.root, 'bin')}:${process.env.PATH}`,
        HOME: fixture.root,
        TMPDIR: process.env.TMPDIR,
      },
    });
    return { status: result.status, stderr: result.stderr ?? '' };
  }

  // A refused dispatch leaves no receipt directory at all, so the absence of the folder is
  // the assertion that nothing reached the audit path.
  function receiptNames(fixture: WideningFixture): string[] {
    return existsSync(fixture.receipts) ? readdirSync(fixture.receipts).sort() : [];
  }

  it('refuses a pi workspace-write dispatch under refuse and writes no receipt', () => {
    const fixture = createWideningFixture();

    const refused = dispatch(fixture, { flags: ['--sandbox-widening', 'refuse'] });

    expect(refused.status).toBe(64);
    expect(refused.stderr).toContain('cli-pi');
    expect(refused.stderr).toContain('workspace-write');
    expect(existsSync(fixture.receipts)).toBe(false);
  });

  it('runs the same pi workspace-write dispatch without the flag as today', () => {
    const fixture = createWideningFixture();

    const run = dispatch(fixture);

    expect(run.status, run.stderr).toBe(0);
    expect(receiptNames(fixture)).toEqual([
      'dispatch-research-i1-g1.completion.json',
      'dispatch-research-i1-g1.intent.json',
    ]);
  });

  it('runs the same pi workspace-write dispatch when the flag names allow', () => {
    const fixture = createWideningFixture();

    const run = dispatch(fixture, { flags: ['--sandbox-widening', 'allow'] });

    expect(run.status, run.stderr).toBe(0);
    expect(receiptNames(fixture)).toHaveLength(2);
  });

  it('runs a pi read-only dispatch under refuse, where no widening is reported', () => {
    const fixture = createWideningFixture();

    const run = dispatch(fixture, { sandboxMode: 'read-only', flags: ['--sandbox-widening', 'refuse'] });

    expect(run.status, run.stderr).toBe(0);
    expect(receiptNames(fixture)).toHaveLength(2);
  });

  it('refuses an empty or unknown --sandbox-widening value as a usage error', () => {
    const fixture = createWideningFixture();

    for (const value of ['', 'sometimes']) {
      const refused = dispatch(fixture, { flags: ['--sandbox-widening', value] });

      expect(refused.status, value).toBe(64);
      expect(refused.stderr).toContain("flag '--sandbox-widening' must be allow or refuse");
      expect(existsSync(fixture.receipts)).toBe(false);
    }
  });
});

// ───────────────────────────────────────────────────────────────────
// MODULE: Dispatch Iteration Narrative Redaction
// ───────────────────────────────────────────────────────────────────
//
// A leaf writes its own iteration narrative, so a credential it echoed is only reachable
// after the child settles. The pass masks the credential tier alone: a narrative that lost
// the URLs it cites would lose the evidence its claims rest on, and the count it reports is
// the only record that the stored bytes differ from what the leaf wrote.

describe.skipIf(detectFromAncestry('cli-pi'))('dispatch-iteration narrative redaction', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  const PLANTED_TOKEN = 'ghp_0123456789abcdefghij';
  const CITED_URL = 'https://example.test/report?revision=7';

  it('masks a planted github token in the narrative the child wrote and keeps the URL it cites', () => {
    const root = mkdtempSync(join(tmpdir(), 'dispatch-narrative-redaction-'));
    tempDirs.push(root);
    const repo = join(root, 'repo');
    const binDir = join(root, 'bin');
    const packet = join(repo, 'packet');
    const narrative = join(packet, 'iterations', 'iteration-001.md');
    mkdirSync(binDir);
    mkdirSync(join(repo, '.skilled', 'agents'), { recursive: true });
    mkdirSync(packet);
    writeFileSync(join(repo, '.skilled', 'agents', 'deep-research.md'), 'persona\n', 'utf8');
    writeFileSync(join(root, 'prompt.md'), 'fixture prompt\n', 'utf8');
    writeFileSync(join(root, 'state.jsonl'), '', 'utf8');
    spawnSync('git', ['init', '-q', repo], { encoding: 'utf8' });
    const childNarrative = `# Iteration 001\n\nThe child quoted ${PLANTED_TOKEN} and cited ${CITED_URL}.\n`;
    const shimPath = join(binDir, 'pi');
    writeFileSync(
      shimPath,
      '#!/usr/bin/env node\n'
        + "const fs = require('node:fs');\n"
        + "const path = require('node:path');\n"
        + "if (process.argv[2] === '--version') { process.stdout.write('pi 0.0.0\\n'); process.exit(0); }\n"
        + `const narrative = ${JSON.stringify(narrative)};\n`
        + 'fs.mkdirSync(path.dirname(narrative), { recursive: true });\n'
        + `fs.writeFileSync(narrative, ${JSON.stringify(childNarrative)}, 'utf8');\n`
        + 'process.exit(0);\n',
      'utf8',
    );
    chmodSync(shimPath, 0o755);

    const result = spawnSync(process.execPath, [
      SCRIPT,
      '--executor', 'cli-pi',
      '--loop-type', 'research',
      '--repo-root', repo,
      '--prompt-file', join(root, 'prompt.md'),
      '--state-log', join(root, 'state.jsonl'),
      '--packet-dir', packet,
      '--artifact-dir', packet,
      '--iteration', '1',
      '--generation', '1',
      '--session-id', 's',
      '--model', NAMED_MODELS['cli-pi'],
      '--reasoning-effort', 'null',
      '--service-tier', 'null',
      '--sandbox-mode', 'null',
      '--timeout-seconds', '60',
    ], {
      cwd: repo,
      encoding: 'utf8',
      timeout: 60_000,
      env: {
        PATH: `${binDir}:${process.env.PATH}`,
        HOME: root,
        TMPDIR: process.env.TMPDIR,
      },
    });

    expect(result.status, result.stderr ?? '').toBe(0);
    const stored = readFileSync(narrative, 'utf8');
    expect(stored).toContain('[redacted:github-token]');
    expect(stored).not.toContain(PLANTED_TOKEN);
    expect(stored).toContain(CITED_URL);
    expect(result.stdout).toContain('"narrativeRedactions":1');
  });

  // The mask runs in the dispatch finally, once the child has already settled, so its own
  // failure must not become the dispatch result: the child's exit status and the containment
  // report both have to survive a narrative the runner cannot rewrite.
  it.skipIf(process.getuid?.() === 0)('keeps the child result and still reports containment when the narrative cannot be rewritten', () => {
    const root = mkdtempSync(join(tmpdir(), 'dispatch-narrative-locked-'));
    tempDirs.push(root);
    const repo = join(root, 'repo');
    const binDir = join(root, 'bin');
    const packet = join(repo, 'packet');
    const narrative = join(packet, 'iterations', 'iteration-001.md');
    mkdirSync(binDir);
    mkdirSync(join(repo, '.skilled', 'agents'), { recursive: true });
    mkdirSync(join(packet, 'iterations'), { recursive: true });
    writeFileSync(join(repo, '.skilled', 'agents', 'deep-research.md'), 'persona\n', 'utf8');
    writeFileSync(join(root, 'prompt.md'), 'fixture prompt\n', 'utf8');
    writeFileSync(join(root, 'state.jsonl'), '', 'utf8');
    writeFileSync(narrative, `# Iteration 001\n\nThe child quoted ${PLANTED_TOKEN}.\n`, 'utf8');
    chmodSync(narrative, 0o444);
    spawnSync('git', ['init', '-q', repo], { encoding: 'utf8' });
    const shimPath = join(binDir, 'pi');
    writeFileSync(
      shimPath,
      '#!/usr/bin/env node\n'
        + "const fs = require('node:fs');\n"
        + "const path = require('node:path');\n"
        + "if (process.argv[2] === '--version') { process.stdout.write('pi 0.0.0\\n'); process.exit(0); }\n"
        // A write outside the artifact folder is what the containment report exists to name.
        + `fs.writeFileSync(path.join(${JSON.stringify(repo)}, 'leaked.txt'), 'x');\n`
        + 'process.exit(0);\n',
      'utf8',
    );
    chmodSync(shimPath, 0o755);

    const result = spawnSync(process.execPath, [
      SCRIPT,
      '--executor', 'cli-pi',
      '--loop-type', 'research',
      '--repo-root', repo,
      '--prompt-file', join(root, 'prompt.md'),
      '--state-log', join(root, 'state.jsonl'),
      '--packet-dir', packet,
      '--artifact-dir', packet,
      '--iteration', '1',
      '--generation', '1',
      '--session-id', 's',
      '--model', NAMED_MODELS['cli-pi'],
      '--reasoning-effort', 'null',
      '--service-tier', 'null',
      '--sandbox-mode', 'null',
      '--timeout-seconds', '60',
    ], {
      cwd: repo,
      encoding: 'utf8',
      timeout: 60_000,
      env: {
        PATH: `${binDir}:${process.env.PATH}`,
        HOME: root,
        TMPDIR: process.env.TMPDIR,
      },
    });

    expect(result.status, result.stderr ?? '').toBe(0);
    expect(result.stderr).toContain('narrative-mask advisory');
    expect(result.stderr).toContain(narrative);
    expect(result.stdout).not.toContain('narrativeRedactions');
    expect(readFileSync(narrative, 'utf8')).toContain(PLANTED_TOKEN);
    // Containment reports after the mask, so a row naming the stray path proves the report
    // still ran once the rewrite failed.
    const state = readFileSync(join(root, 'state.jsonl'), 'utf8');
    expect(state).toContain('containment_violation');
    expect(state).toContain('leaked.txt');
  });
});

// ───────────────────────────────────────────────────────────────────
// MODULE: Dispatch Iteration Context Budget
// ───────────────────────────────────────────────────────────────────
//
// The workflow renders the executor config's context budget into one JSON
// flag, and the script threads it into the shared command builder, so every
// CLI kind's single-iteration command carries the budget on the surface its
// kind exposes. These cases pin the flag contract, the argv, env and config
// file each kind's dispatch emits with a budget set, and a null budget
// leaving the argv byte-identical to a dispatch that never carried the flag.

describe('dispatch-iteration context budget flag', () => {
  function baseValues(overrides: Record<string, string> = {}): Record<string, string> {
    return {
      executor: 'cli-codex',
      loopType: 'research',
      repoRoot: REPO_ROOT,
      promptFile: join(REPO_ROOT, 'prompt.md'),
      stateLog: join(REPO_ROOT, 'state.jsonl'),
      packetDir: join(REPO_ROOT, 'packet'),
      artifactDir: join(REPO_ROOT, 'artifact'),
      iteration: '1',
      generation: '1',
      sessionId: 's',
      model: 'null',
      reasoningEffort: 'null',
      serviceTier: 'null',
      sandboxMode: 'null',
      timeoutSeconds: '60',
      ...overrides,
    };
  }

  it('reads no budget when the flag is absent, empty or the literal null', () => {
    const cases: Record<string, string>[] = [{}, { contextBudget: '' }, { contextBudget: 'null' }];
    for (const overrides of cases) {
      const context = dispatcher.buildContext(baseValues(overrides));
      expect(context.contextBudget).toBeNull();
    }
  });

  it('parses a JSON budget object into the dispatch context', () => {
    const context = dispatcher.buildContext(baseValues({
      contextBudget: '{"compactAtTokens":100000,"toolOutputBytes":8000,"skipProjectContext":true}',
    }));
    expect(context.contextBudget).toEqual({
      compactAtTokens: 100000,
      toolOutputBytes: 8000,
      skipProjectContext: true,
    });
  });

  it('refuses a malformed or non-object value instead of reading it as no budget', () => {
    for (const value of ['{not json', '[1,2]', '"text"', '42', 'true']) {
      expect(() => dispatcher.buildContext(baseValues({ contextBudget: value })), value)
        .toThrow(/--context-budget/);
    }
  });

  it('refuses a control whose type is wrong rather than silently dropping it', () => {
    for (const value of [
      '{"compactAtTokens":"abc"}',
      '{"compactAtTokens":0}',
      '{"toolOutputBytes":-1}',
      '{"skipProjectContext":"yes"}',
    ]) {
      expect(() => dispatcher.buildContext(baseValues({ contextBudget: value })), value)
        .toThrow(/--context-budget/);
    }
  });

  it('exits 64 on a malformed budget before any child starts', () => {
    const result = runScript([
      '--executor', 'cli-codex',
      '--loop-type', 'research',
      '--repo-root', REPO_ROOT,
      '--prompt-file', join(REPO_ROOT, 'prompt.md'),
      '--state-log', join(REPO_ROOT, 'state.jsonl'),
      '--packet-dir', join(REPO_ROOT, 'packet'),
      '--artifact-dir', join(REPO_ROOT, 'artifact'),
      '--iteration', '1',
      '--generation', '1',
      '--session-id', 's',
      '--model', 'null',
      '--reasoning-effort', 'null',
      '--service-tier', 'null',
      '--sandbox-mode', 'null',
      '--timeout-seconds', '60',
      '--context-budget', '{bad',
    ]);
    expect(result.status).toBe(64);
    expect(result.stderr).toContain("flag '--context-budget' must be a JSON object");
  });

  it.each(CONFIGURED_EXECUTOR_KINDS.filter((kind) => kind !== 'native'))(
    '%s: the lineage the shared builder receives carries the budget',
    (kind) => {
      const budget = { compactAtTokens: 100000, toolOutputBytes: 8000, skipProjectContext: true };
      const withBudget = dispatcher.buildContext(baseValues({
        executor: kind,
        contextBudget: JSON.stringify(budget),
      }));
      expect(dispatcher.singleIterationLineage(withBudget).lineage.contextBudget).toEqual(budget);
      const withoutBudget = dispatcher.buildContext(baseValues({ executor: kind }));
      expect(dispatcher.singleIterationLineage(withoutBudget).lineage.contextBudget).toBeNull();
    },
  );
});

describe('dispatch-iteration context budget golden argv', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  const BUDGET = { compactAtTokens: 100000, toolOutputBytes: 8000, skipProjectContext: true };
  const BUDGET_JSON = JSON.stringify(BUDGET);

  type BudgetRun = {
    status: number | null;
    stderr: string;
    argv: string[] | null;
    env: Record<string, string | null> | null;
    root: string;
    repo: string;
    packet: string;
  };

  // The shim answers the version probe and the OpenCode agent probe, then records the
  // argv and the named env keys of the real dispatch and exits without producing an
  // iteration, so the test reads what the child actually received.
  function createBudgetFixture(command: string, version: string, envKeys: string[]) {
    const root = mkdtempSync(join(tmpdir(), 'dispatch-budget-'));
    tempDirs.push(root);
    const repo = join(root, 'repo');
    const binDir = join(root, 'bin');
    const packet = join(repo, 'packet');
    mkdirSync(binDir);
    mkdirSync(join(repo, '.skilled', 'agents'), { recursive: true });
    mkdirSync(packet);
    writeFileSync(join(repo, '.skilled', 'agents', 'deep-research.md'), 'persona\n', 'utf8');
    writeFileSync(join(root, 'prompt.md'), 'fixture prompt\n', 'utf8');
    writeFileSync(join(root, 'state.jsonl'), '', 'utf8');
    spawnSync('git', ['init', '-q', repo], { encoding: 'utf8' });
    const recordPath = join(root, 'record.json');
    const shimPath = join(binDir, command);
    writeFileSync(
      shimPath,
      '#!/usr/bin/env node\n'
        + "const fs = require('node:fs');\n"
        + 'const argv = process.argv.slice(2);\n'
        + "if (argv[0] === '--version') {\n"
        + `  process.stdout.write(${JSON.stringify(version)} + '\\n');\n`
        + '  process.exit(0);\n'
        + '}\n'
        + "if (argv[0] === 'debug' && argv[1] === 'agents') {\n"
        + "  const inline = JSON.parse(process.env.OPENCODE_CONFIG_CONTENT || '{}');\n"
        + '  const rules = (map) => Object.entries(map || {}).map(([action, effect]) => ({ action, resource: \'*\', effect }));\n'
        + '  const build = (inline.agent && inline.agent.build) || {};\n'
        + '  process.stdout.write(JSON.stringify([{ id: \'build\', permissions: [{ action: \'*\', resource: \'*\', effect: \'allow\' }, ...rules(inline.permission), ...rules(build.permission)] }]));\n'
        + '  process.exit(0);\n'
        + '}\n'
        + 'const env = {};\n'
        + `for (const key of ${JSON.stringify(envKeys)}) env[key] = process.env[key] ?? null;\n`
        + `fs.writeFileSync(${JSON.stringify(recordPath)}, JSON.stringify({ argv, env }));\n`
        + 'process.exit(0);\n',
      'utf8',
    );
    chmodSync(shimPath, 0o755);
    return { root, repo, packet, recordPath };
  }

  function dispatchBudget(
    executor: string,
    command: string,
    version: string,
    envKeys: string[],
    budgetFlag: string | null,
    extraFlags: string[] = [],
    extraEnv: Record<string, string> = {},
  ): BudgetRun {
    const fixture = createBudgetFixture(command, version, envKeys);
    const args = [
      SCRIPT,
      '--executor', executor,
      '--loop-type', 'research',
      '--repo-root', fixture.repo,
      '--prompt-file', join(fixture.root, 'prompt.md'),
      '--state-log', join(fixture.root, 'state.jsonl'),
      '--packet-dir', fixture.packet,
      '--artifact-dir', fixture.packet,
      '--iteration', '1',
      '--generation', '1',
      '--session-id', 's',
      '--model', NAMED_MODELS[executor] ?? 'null',
      '--reasoning-effort', 'null',
      '--service-tier', 'null',
      '--sandbox-mode', 'null',
      '--timeout-seconds', '60',
      ...extraFlags,
    ];
    if (budgetFlag !== null) args.push('--context-budget', budgetFlag);
    const result = spawnSync(process.execPath, args, {
      cwd: fixture.repo,
      encoding: 'utf8',
      timeout: 60_000,
      env: {
        PATH: `${join(fixture.root, 'bin')}:${process.env.PATH}`,
        HOME: fixture.root,
        TMPDIR: process.env.TMPDIR,
        ...extraEnv,
      },
    });
    const record = existsSync(fixture.recordPath)
      ? JSON.parse(readFileSync(fixture.recordPath, 'utf8')) as { argv: string[]; env: Record<string, string | null> }
      : null;
    return {
      status: result.status,
      stderr: result.stderr ?? '',
      argv: record?.argv ?? null,
      env: record?.env ?? null,
      root: fixture.root,
      repo: fixture.repo,
      packet: fixture.packet,
    };
  }

  // The prompt embeds the fixture's own paths, so two runs from different fixtures
  // differ only there. Normalizing the root out compares what the budget changed.
  function normalizeArgv(argv: string[] | null, root: string): string[] | null {
    return argv === null ? null : argv.map((entry) => entry.split(root).join('<root>'));
  }

  describe.skipIf(detectFromAncestry('cli-codex'))('cli-codex', () => {
    it('splices the budget flags before the trailing stdin marker', () => {
      const run = dispatchBudget('cli-codex', 'codex', 'codex 0.0.0', [], BUDGET_JSON);
      expect(run.status, run.stderr).toBe(0);
      expect(run.argv).toEqual([
        'exec',
        '--model', CODEX_DEFAULT_MODEL,
        '-c', 'model_reasoning_effort=medium',
        '-c', 'approval_policy=never',
        '--sandbox', 'workspace-write',
        '-c', 'model_auto_compact_token_limit=100000',
        '-c', 'tool_output_token_limit=2000',
        '-c', 'project_doc_max_bytes=0',
        '-',
      ]);
      // The byte cap converts to codex's token cap, so every control maps.
      expect(run.stderr).not.toContain('not supported');
    });
  });

  describe.skipIf(detectFromAncestry('cli-pi'))('cli-pi', () => {
    it('splices the budget flag before the trailing prompt argument', () => {
      const run = dispatchBudget('cli-pi', 'pi', 'pi 0.0.0', [], BUDGET_JSON);
      expect(run.status, run.stderr).toBe(0);
      expect(run.argv).not.toBeNull();
      const argv = run.argv as string[];
      expect(argv.slice(0, 4)).toEqual(['-p', '--offline', '--model', NAMED_MODELS['cli-pi']]);
      // The prompt is the last argument, and the budget flag lands immediately before it.
      expect(argv[argv.length - 2]).toBe('--no-context-files');
      expect(argv[argv.length - 1]).toContain('fixture prompt');
      expect(run.stderr).toContain('compactAtTokens not supported');
      expect(run.stderr).toContain('toolOutputBytes not supported');
    });
  });

  describe.skipIf(detectFromAncestry('cli-claude-code'))('cli-claude-code', () => {
    const ENV_KEYS = [
      'CLAUDE_CODE_AUTO_COMPACT_WINDOW',
      'CLAUDE_AUTOCOMPACT_PCT_OVERRIDE',
      'CLAUDE_CODE_DISABLE_CLAUDE_MDS',
      'BASH_MAX_OUTPUT_LENGTH',
    ];

    it('appends the output cap setting and delivers the rest through the child env', () => {
      const plain = dispatchBudget('cli-claude-code', 'claude', '0.0.0', ENV_KEYS, null);
      const budgeted = dispatchBudget('cli-claude-code', 'claude', '0.0.0', ENV_KEYS, BUDGET_JSON);
      expect(budgeted.status, budgeted.stderr).toBe(0);
      expect(normalizeArgv(budgeted.argv, budgeted.root)).toEqual([
        ...(normalizeArgv(plain.argv, plain.root) as string[]),
        '--settings', '{"bashOutputMaxChars":8000}',
      ]);
      // BASH_MAX_OUTPUT_LENGTH only sizes the read-back window, so the budget never sets it.
      expect(budgeted.env).toEqual({
        CLAUDE_CODE_AUTO_COMPACT_WINDOW: '100000',
        CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: null,
        CLAUDE_CODE_DISABLE_CLAUDE_MDS: '1',
        BASH_MAX_OUTPUT_LENGTH: null,
      });
      expect(plain.env).toEqual({
        CLAUDE_CODE_AUTO_COMPACT_WINDOW: null,
        CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: null,
        CLAUDE_CODE_DISABLE_CLAUDE_MDS: null,
        BASH_MAX_OUTPUT_LENGTH: null,
      });
    });
  });

  describe.skipIf(detectFromAncestry('cli-opencode'))('cli-opencode', () => {
    it('keeps the argv unchanged and delivers the budget through the child env', () => {
      const keys = [
        'OPENCODE_DISABLE_PROJECT_CONFIG',
        'OPENCODE_DISABLE_CLAUDE_CODE_PROMPT',
        'OPENCODE_CONFIG_DIR',
        'OPENCODE_CONFIG_CONTENT',
      ];
      const plain = dispatchBudget('cli-opencode', 'opencode', '2.3.2', keys, null);
      const budgeted = dispatchBudget('cli-opencode', 'opencode', '2.3.2', keys, BUDGET_JSON);
      expect(budgeted.status, budgeted.stderr).toBe(0);
      expect(normalizeArgv(budgeted.argv, budgeted.root)).toEqual(normalizeArgv(plain.argv, plain.root));
      expect(budgeted.env?.OPENCODE_DISABLE_PROJECT_CONFIG).toBe('1');
      expect(plain.env?.OPENCODE_DISABLE_PROJECT_CONFIG).toBeNull();
      expect(budgeted.env?.OPENCODE_DISABLE_CLAUDE_CODE_PROMPT).toBe('1');
      expect(plain.env?.OPENCODE_DISABLE_CLAUDE_CODE_PROMPT).toBeNull();
      // The skip restores the plugins through a per-run config folder the dispatch env admits,
      // and the dispatch removes that folder when it exits.
      const configDir = budgeted.env?.OPENCODE_CONFIG_DIR ?? '';
      expect(basename(configDir)).toMatch(/^skilled-opencode-config-/);
      expect(plain.env?.OPENCODE_CONFIG_DIR).toBeNull();
      expect(existsSync(configDir)).toBe(false);
      // The output cap merges into the inline config beside the sandbox rules it carries.
      const plainInline = JSON.parse(plain.env?.OPENCODE_CONFIG_CONTENT ?? '{}') as Record<string, unknown>;
      const budgetInline = JSON.parse(budgeted.env?.OPENCODE_CONFIG_CONTENT ?? '{}') as Record<string, unknown>;
      expect(budgetInline).toEqual({ ...plainInline, tool_output: { max_bytes: 8000 } });
      expect(budgeted.stderr).toContain('compactAtTokens not supported');
      expect(budgeted.stderr).not.toContain('toolOutputBytes not supported');
    });
  });

  // The recursion guard refuses a nested vibe dispatch from inside a vibe session, so
  // this case names the host session on purpose, the same relaxation the model cases use,
  // and runs on every host instead of skipping under a vibe ancestry.
  describe('cli-mistral-vibe', () => {
    // The Vibe budget rides the home config file the builder writes, so the shim reads
    // it during the run, before the dispatch finally removes the home.
    function dispatchVibeBudget(budgetFlag: string | null): BudgetRun & { configToml: string | null } {
      const root = mkdtempSync(join(tmpdir(), 'dispatch-budget-vibe-'));
      tempDirs.push(root);
      const repo = join(root, 'repo');
      const binDir = join(root, 'bin');
      const packet = join(repo, 'packet');
      mkdirSync(binDir);
      mkdirSync(join(repo, '.skilled', 'agents'), { recursive: true });
      mkdirSync(packet);
      writeFileSync(join(binDir, 'security'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
      writeFileSync(join(repo, '.skilled', 'agents', 'deep-research.md'), 'persona\n', 'utf8');
      writeFileSync(join(root, 'prompt.md'), 'fixture prompt\n', 'utf8');
      writeFileSync(join(root, 'state.jsonl'), '', 'utf8');
      spawnSync('git', ['init', '-q', repo], { encoding: 'utf8' });
      const recordPath = join(root, 'record.json');
      const shimPath = join(binDir, 'vibe');
      writeFileSync(
        shimPath,
        '#!/usr/bin/env node\n'
          + "const fs = require('node:fs');\n"
          + "const path = require('node:path');\n"
          + 'const argv = process.argv.slice(2);\n'
          + "if (argv[0] === '--version') { process.stdout.write('vibe 3.2.4\\n'); process.exit(0); }\n"
          + "const flag = (name) => argv[argv.indexOf(name) + 1];\n"
          + 'const configPath = path.join(process.env.VIBE_HOME || \'\', \'config.toml\');\n'
          + `fs.writeFileSync(${JSON.stringify(recordPath)}, JSON.stringify({ argv, configToml: fs.existsSync(configPath) ? fs.readFileSync(configPath, 'utf8') : null }));\n`
          + "fs.mkdirSync(flag('--output-dir'), { recursive: true });\n"
          + "fs.writeFileSync(path.join(flag('--output-dir'), 'export.json'), JSON.stringify({ exit_code: 0, outcome: 'finished' }));\n"
          + 'process.exit(0);\n',
        'utf8',
      );
      chmodSync(shimPath, 0o755);
      const args = [
        SCRIPT,
        '--executor', 'cli-mistral-vibe',
        '--loop-type', 'research',
        '--repo-root', repo,
        '--prompt-file', join(root, 'prompt.md'),
        '--state-log', join(root, 'state.jsonl'),
        '--packet-dir', packet,
        '--artifact-dir', packet,
        '--iteration', '1',
        '--generation', '1',
        '--session-id', 's',
        '--model', 'deepseek-flash',
        '--reasoning-effort', 'null',
        '--service-tier', 'null',
        '--sandbox-mode', 'null',
        '--timeout-seconds', '60',
        '--spec-folder', 'packet',
      ];
      if (budgetFlag !== null) args.push('--context-budget', budgetFlag);
      const result = spawnSync(process.execPath, args, {
        cwd: repo,
        encoding: 'utf8',
        timeout: 60_000,
        env: {
          PATH: `${binDir}:${process.env.PATH}`,
          HOME: root,
          TMPDIR: process.env.TMPDIR,
          VIBE_TOKEN_STORE: 'file',
          VIBE_TEST_DISABLE_KEYRING: '1',
          VIBE_CLI_OIDC_ENABLED: '1',
          [HOST_SESSION_EXECUTOR_ENV]: '1',
        },
      });
      const record = existsSync(recordPath)
        ? JSON.parse(readFileSync(recordPath, 'utf8')) as { argv: string[]; configToml: string | null }
        : null;
      return {
        status: result.status,
        stderr: result.stderr ?? '',
        argv: record?.argv ?? null,
        env: null,
        root,
        repo,
        packet,
        configToml: record?.configToml ?? null,
      };
    }

    it('keeps the argv unchanged and writes the budget into the home config file', () => {
      const plain = dispatchVibeBudget(null);
      const budgeted = dispatchVibeBudget(BUDGET_JSON);
      expect(budgeted.status, budgeted.stderr).toBe(0);
      expect(normalizeArgv(budgeted.argv, budgeted.root)).toEqual(normalizeArgv(plain.argv, plain.root));
      expect(budgeted.configToml).toContain('auto_compact_threshold = 100000');
      expect(budgeted.configToml).toContain('[tools.bash]');
      expect(budgeted.configToml).toContain('max_output_bytes = 8000');
      expect(budgeted.configToml).toContain('include_project_context = false');
      expect(plain.configToml).not.toContain('auto_compact_threshold');
      expect(plain.configToml).not.toContain('include_project_context');
      expect(budgeted.stderr).not.toContain('not supported');
    });
  });

  // The preamble tells every child it is a non-interactive worker, so the marker has
  // to reach the child even when the dispatcher never inherited it.
  describe('child session marker', () => {
    const KINDS: [string, string, string][] = [
      ['cli-claude-code', 'claude', '0.0.0'],
      ['cli-opencode', 'opencode', '2.3.2'],
      ['cli-pi', 'pi', 'pi 0.0.0'],
      ['cli-codex', 'codex', 'codex 0.0.0'],
    ];

    it.each(KINDS)('%s: the child records AI_SESSION_CHILD as 1 without inheriting it', (executor, command, version) => {
      const run = dispatchBudget(executor, command, version, ['AI_SESSION_CHILD'], null, [], {
        [HOST_SESSION_EXECUTOR_ENV]: '1',
      });

      expect(run.status, run.stderr).toBe(0);
      expect(run.env?.AI_SESSION_CHILD).toBe('1');
    });
  });

  describe('null budget', () => {
    const KINDS: [Parameters<typeof detectFromAncestry>[0], string, string, string[]][] = [
      ['cli-codex', 'codex', 'codex 0.0.0', []],
      ['cli-pi', 'pi', 'pi 0.0.0', []],
      ['cli-claude-code', 'claude', '0.0.0', ['CLAUDE_CODE_AUTO_COMPACT_WINDOW']],
      ['cli-opencode', 'opencode', '2.3.2', ['OPENCODE_DISABLE_PROJECT_CONFIG']],
    ];

    // A kind that runs this test session is refused by the recursion guard, so it is skipped like the per-kind blocks above.
    it.each(KINDS.filter(([executor]) => !detectFromAncestry(executor)))('%s: a null or empty budget leaves the argv byte-identical to no flag', (executor, command, version, envKeys) => {
      const plain = dispatchBudget(executor, command, version, envKeys, null);
      const nullFlag = dispatchBudget(executor, command, version, envKeys, 'null');
      const emptyObject = dispatchBudget(executor, command, version, envKeys, '{}');
      expect(plain.status, plain.stderr).toBe(0);
      expect(nullFlag.status, nullFlag.stderr).toBe(0);
      expect(emptyObject.status, emptyObject.stderr).toBe(0);
      expect(normalizeArgv(nullFlag.argv, nullFlag.root)).toEqual(normalizeArgv(plain.argv, plain.root));
      expect(normalizeArgv(emptyObject.argv, emptyObject.root)).toEqual(normalizeArgv(plain.argv, plain.root));
      expect(nullFlag.env).toEqual(plain.env);
      expect(emptyObject.env).toEqual(plain.env);
    });
  });
});
