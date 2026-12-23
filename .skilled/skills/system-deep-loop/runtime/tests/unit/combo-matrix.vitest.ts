// ───────────────────────────────────────────────────────────────────
// MODULE: Fanout Combo Matrix Tests
// ───────────────────────────────────────────────────────────────────

import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
  EXECUTOR_KINDS,
  PI_SUPPORTED_MODELS,
  VIBE_SUPPORTED_MODELS,
  type ExecutorKind,
} from '../../lib/deep-loop/executor-config';
import { runtimeRoot } from '../helpers/spawn-cjs';

const requireCjs = createRequire(import.meta.url);
const fanoutRunScript = resolve(runtimeRoot, 'scripts', 'fanout-run.cjs');
const { buildLineageCommand } = requireCjs(fanoutRunScript) as {
  buildLineageCommand: (
    lineage: { kind: ExecutorKind; model?: string },
    prompt: string,
    resolvedSandbox: SandboxMode,
    resolvedPermission: PermissionMode,
    options: {
      env?: NodeJS.ProcessEnv;
      loopType: 'research' | 'review';
      specFolder: string;
      lineageDir: string;
    },
  ) => {
    command: string;
    args: string[];
    input?: string;
    effectiveConfig: { kind: string };
  };
};

type SandboxMode = 'read-only' | 'workspace-write' | 'danger-full-access';
type PermissionMode = 'plan' | 'acceptEdits' | 'bypassPermissions';

const SANDBOX_MODES: readonly SandboxMode[] = [
  'read-only',
  'workspace-write',
  'danger-full-access',
];
const PERMISSION_BY_SANDBOX: Record<SandboxMode, PermissionMode> = {
  'read-only': 'plan',
  'workspace-write': 'acceptEdits',
  'danger-full-access': 'bypassPermissions',
};
const MATRIX_PROMPT = 'matrix prompt';
// Stands in for `opencode debug agents`: the inline rules laid over a catch-all allow, top
// level first and the build agent's own rules last, the order OpenCode applies them in.
function resolveOpencodeAgentsFromInline({ env }: { env: Record<string, string | undefined> }): unknown {
  const inline = JSON.parse(env.OPENCODE_CONFIG_CONTENT ?? '{}') as {
    permission?: Record<string, string>;
    agent?: { build?: { permission?: Record<string, string> } };
  };
  const rules = (map: Record<string, string> = {}) => Object.entries(map).map(([action, effect]) => ({ action, resource: '*', effect }));
  return [{
    id: 'build',
    permissions: [{ action: '*', resource: '*', effect: 'allow' }, ...rules(inline.permission), ...rules(inline.agent?.build?.permission)],
  }];
}

const MATRIX_OPTIONS = {
  loopType: 'review' as const,
  specFolder: 'specs/combo-matrix',
  lineageDir: '/tmp/combo-matrix',
  resolveOpencodeAgents: resolveOpencodeAgentsFromInline,
};

const MODELS_BY_KIND: Record<ExecutorKind, readonly (string | undefined)[]> = {
  native: [undefined],
  'cli-codex': ['o4-mini', 'gpt-5.6-codex'],
  'cli-claude-code': ['claude-opus-4-8', 'claude-sonnet-4-6'],
  'cli-opencode': ['anthropic/claude-opus-4-8', 'opencode-go/deepseek-v4.1-flash'],
  'cli-pi': PI_SUPPORTED_MODELS,
  'cli-mistral-vibe': VIBE_SUPPORTED_MODELS,
};

const COMMAND_BY_KIND: Record<ExecutorKind, string> = {
  native: 'opencode',
  'cli-codex': 'codex',
  'cli-claude-code': 'claude',
  'cli-opencode': 'opencode',
  'cli-pi': 'pi',
  'cli-mistral-vibe': 'vibe',
};

const CREDENTIALS_GATED_KINDS = new Set<ExecutorKind>(EXECUTOR_KINDS);
const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function writeStubBinary(binDir: string, name: string): string {
  const stubPath = join(binDir, name);
  const script = name === 'opencode'
    ? '#!/bin/sh\nif [ "$1" = "--version" ]; then echo 2.3.2; exit 0; fi\nexit 0\n'
    : name === 'vibe'
        ? '#!/bin/sh\nif [ "$1" = "--version" ]; then echo 3.2.4; exit 0; fi\nexit 0\n'
        : '#!/bin/sh\nexit 0\n';
  writeFileSync(stubPath, script, { mode: 0o755 });
  return stubPath;
}

function installStubExecutors(names: readonly string[]): { env: NodeJS.ProcessEnv; restore: () => void } {
  const binDir = makeTempDir('combo-matrix-bin-');
  // The `security` stub answers the Vibe keychain check, so a host with no sign-in builds too.
  for (const name of [...names, 'security']) writeStubBinary(binDir, name);

  const previousPath = process.env.PATH;
  process.env.PATH = `${binDir}${delimiter}${previousPath ?? ''}`;
  return {
    env: { ...process.env },
    restore: () => {
      if (previousPath === undefined) delete process.env.PATH;
      else process.env.PATH = previousPath;
    },
  };
}

function expectedRepresentativeArgs(kind: ExecutorKind, model: string | undefined, sandbox: SandboxMode): string[] {
  switch (kind) {
    case 'native':
      throw new Error('a native lineage builds no fan-out command');
    case 'cli-codex':
      return ['exec', '--model', model ?? '', '-c', 'model_reasoning_effort=medium', '-c', 'approval_policy=never', '--sandbox', 'read-only', '-'];
    case 'cli-claude-code':
      return [
        '-p', MATRIX_PROMPT, '--model', model ?? '', '--permission-mode', 'plan',
        '--output-format', 'stream-json', '--verbose',
        // A lineage that stops to ask waits on an answer nobody is there to give, so the
        // builder denies the question tool by name on every sandbox and permission mode.
        '--disallowedTools', 'AskUserQuestion',
        // A read-only run gets no shell, connector or settings file of the operator's.
        '--strict-mcp-config', '--restricted', '--tools', 'Read,Grep,Glob',
      ];
    case 'cli-opencode':
      return ['run', '--standalone', '-m', model ?? '', '--format', 'json', '--auto', '--agent', 'build', MATRIX_PROMPT];
    case 'cli-pi':
      return ['-p', '--offline', '--model', 'opencode-go/deepseek-v4.1-flash', '--tools', 'read,grep,find,ls', '--no-extensions', '--no-skills', '--no-prompt-templates', '--thinking', 'max', MATRIX_PROMPT];
    case 'cli-mistral-vibe':
      return [
        '--prompt-file', join(realpathSync(MATRIX_OPTIONS.lineageDir), 'vibe-prompt.txt'),
        '--output-dir', join(realpathSync(MATRIX_OPTIONS.lineageDir), 'vibe-output'),
        '--trust', '--model', model ?? '', '--auto-approve',
        '--enabled-tools', 'read_file',
      ];
  }
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('fanout-run.cjs — complete executor/model/sandbox construction matrix', () => {
  it('constructs every matrix combination, proves exact representative argv, and logs live skips', () => {
    const installed = installStubExecutors([...Object.values(COMMAND_BY_KIND), 'security']);
    const exercisedKinds = new Set<ExecutorKind>();
    const exercisedModelsByKind: Partial<Record<ExecutorKind, Set<string>>> = {};
    let constructedCombinations = 0;
    let rejectedCombinations = 0;
    let liveDispatchSkips = 0;

    try {
      for (const kind of EXECUTOR_KINDS) {
        for (const model of MODELS_BY_KIND[kind]) {
          for (const sandbox of SANDBOX_MODES) {
            const lineage = model === undefined ? { kind } : { kind, model };
            const modelLabel = model ?? '(none)';

            // A native lineage has no fan-out adapter: OpenCode 2 run cannot start the
            // registered command that adapter needed, so every sandbox mode is refused.
            if (kind === 'native') {
              expect(() => buildLineageCommand(
                lineage,
                MATRIX_PROMPT,
                sandbox,
                PERMISSION_BY_SANDBOX[sandbox],
                { env: installed.env, ...MATRIX_OPTIONS },
              )).toThrow(/native fan-out lineages are not supported/);
              rejectedCombinations += 1;
              exercisedKinds.add(kind);
              console.log(`[combo-matrix] rejected kind=${kind} model=${modelLabel} sandbox=${sandbox} reason=native-lineage-refused`);
              continue;
            }

            const command = buildLineageCommand(
              lineage,
              MATRIX_PROMPT,
              sandbox,
              PERMISSION_BY_SANDBOX[sandbox],
              { env: installed.env, ...MATRIX_OPTIONS },
            );

            expect(command.command).toEqual(expect.any(String));
            expect(command.command.length).toBeGreaterThan(0);
            expect(command.args).toEqual(expect.any(Array));
            expect(command.args.length).toBeGreaterThan(0);
            expect(command.effectiveConfig.kind).toBe(kind);

            constructedCombinations += 1;
            exercisedKinds.add(kind);
            if (model !== undefined) {
              const exercisedModels = exercisedModelsByKind[kind] ?? new Set<string>();
              exercisedModels.add(model);
              exercisedModelsByKind[kind] = exercisedModels;
            }

            console.log(`[combo-matrix] constructed kind=${kind} model=${modelLabel} sandbox=${sandbox}`);
            if (CREDENTIALS_GATED_KINDS.has(kind)) {
              liveDispatchSkips += 1;
              console.log(`[combo-matrix] skipped live credentialed dispatch kind=${kind} model=${modelLabel} sandbox=${sandbox} reason=construction coverage only; credentials are intentionally not used`);
            }

            if (model === MODELS_BY_KIND[kind][0] && sandbox === SANDBOX_MODES[0]) {
              expect(command.command).toBe(COMMAND_BY_KIND[kind]);
              expect(command.args).toEqual(expectedRepresentativeArgs(kind, model, sandbox));
            }
          }
        }
      }

      const expectedCombinationCount = EXECUTOR_KINDS.reduce(
        (total, kind) => total + MODELS_BY_KIND[kind].length * SANDBOX_MODES.length,
        0,
      );
      expect(constructedCombinations + rejectedCombinations).toBe(expectedCombinationCount);
      // Only a native lineage is rejected, for every sandbox mode.
      expect(rejectedCombinations).toBe(MODELS_BY_KIND.native.length * SANDBOX_MODES.length);
      expect(new Set(exercisedKinds)).toEqual(new Set(EXECUTOR_KINDS));
      expect([...exercisedModelsByKind['cli-pi'] ?? []].sort()).toEqual([...PI_SUPPORTED_MODELS].sort());
      expect(liveDispatchSkips).toBe(constructedCombinations);

      console.log(`[combo-matrix] SUMMARY constructed=${constructedCombinations} rejected=${rejectedCombinations} liveCredentialedDispatch=SKIPPED outOfScope=true skipped=${liveDispatchSkips} credentialGatedKinds=${[...CREDENTIALS_GATED_KINDS].join(',')}`);
    } finally {
      installed.restore();
    }
  });

  it('fails closed for an out-of-roster pi model', () => {
    const installed = installStubExecutors(['pi']);
    try {
      for (const kind of ['cli-pi'] as const) {
        expect(() => buildLineageCommand(
          { kind, model: 'not-a-real-model' },
          MATRIX_PROMPT,
          'workspace-write',
          'acceptEdits',
          { env: installed.env, ...MATRIX_OPTIONS },
        )).toThrow(/not in the enforced allowlist/);
      }
    } finally {
      installed.restore();
    }
  });
});
