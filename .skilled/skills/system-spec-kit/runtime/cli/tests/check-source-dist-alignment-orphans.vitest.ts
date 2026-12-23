// ───────────────────────────────────────────────────────────────────
// MODULE: Check Source/Dist Alignment Orphan Detection Tests
// ───────────────────────────────────────────────────────────────────
// Tests that the broadened alignment checker scans the full set
// of runtime-critical dist subtrees and flags any *.js file whose matching
// .ts source no longer exists. Builds a synthetic dist + source layout under
// os.tmpdir(), invokes the real checker on it via a subprocess `node` call,
// and asserts orphan detection works for `dist/tests/**` (the subtree that
// previously slipped past the narrow scope).

import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { freshnessFailure } from '../evals/check-source-dist-alignment.js';

const SKILL_ROOT = path.resolve(__dirname, '..', '..', '..');
const REPO_ROOT = path.resolve(SKILL_ROOT, '..', '..', '..');
const CHECKER_PATH = path.resolve(
  SKILL_ROOT,
  'runtime',
  'cli',
  'evals',
  'check-source-dist-alignment.ts',
);
const ESM_ENTRY_PATH = path.join(SKILL_ROOT, 'runtime', 'cli', 'lib', 'esm-entry.ts');
const TSX_LOADER = path.join(SKILL_ROOT, 'node_modules', 'tsx', 'dist', 'loader.mjs');

// The checker finds its package root from its own location, so a copy placed in
// the synthetic root scans that root instead of this repository. The freshness
// helper is replaced with one that reports fresh, because build state is not
// what these files exercise.
function installChecker(workRoot: string): string {
  const cliRoot = path.join(workRoot, 'runtime', 'cli');
  const checker = path.join(cliRoot, 'evals', path.basename(CHECKER_PATH));
  fs.mkdirSync(path.dirname(checker), { recursive: true });
  fs.mkdirSync(path.join(cliRoot, 'lib'), { recursive: true });
  fs.writeFileSync(path.join(cliRoot, 'package.json'), '{"type":"module"}\n', 'utf8');
  fs.copyFileSync(CHECKER_PATH, checker);
  fs.copyFileSync(ESM_ENTRY_PATH, path.join(cliRoot, 'lib', 'esm-entry.ts'));
  fs.writeFileSync(
    path.join(cliRoot, 'lib', 'dist-freshness.cjs'),
    "process.stdout.write(JSON.stringify({ status: 'fresh', stale: false }));\n",
    'utf8',
  );
  fs.symlinkSync(path.join(SKILL_ROOT, 'node_modules'), path.join(workRoot, 'node_modules'), 'dir');
  return checker;
}

function runChecker(checker: string): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, ['--import', TSX_LOADER, checker], { encoding: 'utf8' });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

function makeAlignedFile(distRoot: string, sourceRoot: string, relPath: string, content: string): void {
  const distAbs = path.join(distRoot, relPath);
  const sourceAbs = path.join(sourceRoot, relPath.replace(/\.js$/, '.ts'));
  fs.mkdirSync(path.dirname(distAbs), { recursive: true });
  fs.mkdirSync(path.dirname(sourceAbs), { recursive: true });
  fs.writeFileSync(distAbs, content, 'utf8');
  fs.writeFileSync(sourceAbs, '// ts placeholder\n', 'utf8');
}

describe('check-source-dist-alignment orphan detection (F-020-D5-02)', () => {
  let workRoot: string;

  beforeEach(() => {
    workRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dist-alignment-test-'));
    // The checker walks parents until one holds `shared`, `runtime` and `runtime/cli`.
    fs.mkdirSync(path.join(workRoot, 'shared'), { recursive: true });
    fs.mkdirSync(path.join(workRoot, 'runtime', 'cli'), { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(workRoot, { recursive: true, force: true });
  });

  it('passes when every dist *.js has a matching source .ts and fails on an orphan', () => {
    const checker = installChecker(workRoot);
    const distLib = path.join(workRoot, 'runtime', 'dist', 'lib');
    const sourceLib = path.join(workRoot, 'runtime', 'lib');
    makeAlignedFile(distLib, sourceLib, 'foo.js', '// aligned\n');
    makeAlignedFile(distLib, sourceLib, 'nested/bar.js', '// aligned\n');

    const aligned = runChecker(checker);
    expect(aligned.status, aligned.stderr).toBe(0);
    expect(aligned.stdout).toContain('dist JS files scanned: 2');
    expect(aligned.stdout).toContain('Source/dist alignment check passed');

    const orphan = path.join(workRoot, 'runtime', 'dist', 'tests', 'gone.js');
    fs.mkdirSync(path.dirname(orphan), { recursive: true });
    fs.writeFileSync(orphan, '// orphan\n', 'utf8');

    const orphaned = runChecker(checker);
    expect(orphaned.status).toBe(1);
    expect(orphaned.stderr).toContain('1 orphaned dist file(s)');
    expect(orphaned.stderr).toContain('dist/tests/gone.js');
  });

  it('detects an orphan in dist/tests/** (the subtree previously skipped before F-020-D5-02)', () => {
    // The actual repository should pass — this test asserts the SCOPE of the
    // checker now includes dist/tests by reading the script source and
    // confirming the DIST_TARGETS list contains the tests subtree.
    const checkerSource = fs.readFileSync(CHECKER_PATH, 'utf8');
    expect(checkerSource).toContain("'runtime', 'dist', 'tests'");
    expect(checkerSource).toContain('runtime/tests');
    expect(checkerSource).toMatch(/label:\s*'runtime\/tests'/);
  });

  it('expands DIST_TARGETS beyond the original two roots (lib + scripts)', () => {
    const checkerSource = fs.readFileSync(CHECKER_PATH, 'utf8');
    const expectedSubtrees = [
      'runtime/cli',
      'runtime/lib',
      'system-skilled-advisor/runtime',
      'runtime/handlers',
      'runtime/formatters',
      'runtime/tools',
      'runtime/code_graph',
      'runtime/hooks',
      'runtime/matrix-runners',
      'runtime/schemas',
      'runtime/stress-test',
      'runtime/tests',
      'runtime/core',
    ];
    for (const subtree of expectedSubtrees) {
      expect(checkerSource, `DIST_TARGETS missing label: ${subtree}`).toContain(`label: '${subtree}'`);
    }
  });

  it('skips optional/empty dist roots silently rather than failing the build', () => {
    const checkerSource = fs.readFileSync(CHECKER_PATH, 'utf8');
    // The previous implementation called process.exit(2) on missing dist roots.
    // The broadened checker MUST `continue` instead so optional subtrees are
    // not load-bearing.
    expect(checkerSource).toMatch(/skip optional\/empty dist roots silently/);
    expect(checkerSource).toMatch(/continue;\s*\n\s*}\s*\n\s*const distFiles = findJsFiles/);
  });

  it('honors the time-bounded allowlist for known stragglers from F-020-D5-03', () => {
    const checkerSource = fs.readFileSync(CHECKER_PATH, 'utf8');
    // The three known orphans flagged by the broadened scan are time-boxed:
    // corpus.js, measurement-fixtures.js, metrics.js — siblings of the
    // Harness.js file deleted.
    expect(checkerSource).toContain('dist/tests/search-quality/corpus.js');
    expect(checkerSource).toContain('dist/tests/search-quality/measurement-fixtures.js');
    expect(checkerSource).toContain('dist/tests/search-quality/metrics.js');
    expect(checkerSource).toContain('Pending removal in a dist-cleanup follow-on');
  });

  it('confirms the orphan harness.js has been deleted from dist/tests/search-quality (F-020-D5-03)', () => {
    const harnessPath = path.resolve(
      REPO_ROOT,
      '.skilled/skills/system-spec-kit/runtime/dist/tests/search-quality/harness.js',
    );
    expect(fs.existsSync(harnessPath)).toBe(false);
  });
});

describe('check-source-dist-alignment freshness results', () => {
  const check = {
    packageId: 'system-spec-kit/runtime/cli',
    entry: 'default',
    buildCommand: 'cd .skilled/skills/system-spec-kit/runtime/cli && npm run build',
  };

  it('fails when dist-freshness reports a stale build', () => {
    const failure = freshnessFailure(check, {
      status: 69,
      stdout: JSON.stringify({ status: 'stale', stale: true }),
      stderr: '',
    });

    expect(failure).toContain('Stale dist for system-spec-kit/runtime/cli entry default');
    expect(failure).toContain(check.buildCommand);
  });

  it('skips an unprovisioned dist-freshness result', () => {
    const failure = freshnessFailure(check, {
      status: 0,
      stdout: JSON.stringify({ status: 'unprovisioned', stale: false }),
      stderr: '',
    });

    expect(failure).toBeNull();
  });

  it('fails when the freshness check cannot run', () => {
    const failure = freshnessFailure(check, {
      status: null,
      stdout: '',
      stderr: '',
      error: new Error('listen EPERM'),
    });

    expect(failure).toContain('Freshness check could not run');
    expect(failure).toContain(check.packageId);
    expect(failure).toContain(check.entry);
    expect(failure).toContain(check.buildCommand);
  });
});
