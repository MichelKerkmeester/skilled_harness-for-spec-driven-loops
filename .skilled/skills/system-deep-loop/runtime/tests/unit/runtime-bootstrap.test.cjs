// ───────────────────────────────────────────────────────────────────
// MODULE: Runtime Bootstrap Tests
// ───────────────────────────────────────────────────────────────────
'use strict';

// Guards the process-boot helpers that keep the deep-loop tsx re-exec working
// when the loader sits behind a spaced path, and the containment repo-root
// override. A regression here reintroduces the ERR_MODULE_NOT_FOUND on
// loop-lock.js that stalls every executor at iteration 1.

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const os = require('node:os');

const { tsxChildEnv, resolveContainmentRepoRoot } = require('../../scripts/runtime-bootstrap.cjs');

const SCRIPTS_DIR = path.join(__dirname, '..', '..', 'scripts');

// The entrypoints that re-exec their TypeScript implementation under tsx. Every
// one must build its child env through tsxChildEnv so the flag is stripped.
const TSX_REEXEC_SCRIPTS = [
  'append-mode-event.cjs',
  'check-direct-append.cjs',
  'convergence.cjs',
  'fanout-merge.cjs',
  'fanout-run.cjs',
  'loop-lock.cjs',
  'query.cjs',
  'status.cjs',
  'upsert.cjs',
  'verify-authority.cjs',
];

test('tsxChildEnv strips NODE_PRESERVE_SYMLINKS even when the parent sets it', () => {
  const previous = process.env.NODE_PRESERVE_SYMLINKS;
  process.env.NODE_PRESERVE_SYMLINKS = '1';
  try {
    const env = tsxChildEnv({ DEEP_LOOP_TSX_LOADED: '1' });
    assert.equal('NODE_PRESERVE_SYMLINKS' in env, false, 'flag must not reach the tsx child');
    assert.equal(env.DEEP_LOOP_TSX_LOADED, '1', 'extra keys must be applied');
    // The parent environment must be left untouched (we copy, not mutate).
    assert.equal(process.env.NODE_PRESERVE_SYMLINKS, '1');
  } finally {
    if (previous === undefined) delete process.env.NODE_PRESERVE_SYMLINKS;
    else process.env.NODE_PRESERVE_SYMLINKS = previous;
  }
});

test('tsxChildEnv preserves unrelated env and tolerates no extra', () => {
  const previous = process.env.DEEP_LOOP_BOOTSTRAP_PROBE;
  process.env.DEEP_LOOP_BOOTSTRAP_PROBE = 'keep-me';
  try {
    const env = tsxChildEnv();
    assert.equal(env.DEEP_LOOP_BOOTSTRAP_PROBE, 'keep-me');
  } finally {
    if (previous === undefined) delete process.env.DEEP_LOOP_BOOTSTRAP_PROBE;
    else process.env.DEEP_LOOP_BOOTSTRAP_PROBE = previous;
  }
});

test('resolveContainmentRepoRoot defaults to cwd and honors a pinned override', () => {
  assert.equal(resolveContainmentRepoRoot({}, '/work/dir'), '/work/dir');
  assert.equal(resolveContainmentRepoRoot({ DEEP_LOOP_REPO_ROOT: '/abs/root' }, '/work/dir'), '/abs/root');
  // A relative override is resolved against the process cwd, not left relative.
  assert.equal(
    resolveContainmentRepoRoot({ DEEP_LOOP_REPO_ROOT: 'rel/root' }, '/work/dir'),
    path.resolve('rel/root'),
  );
});

test('resolveContainmentRepoRoot ignores a blank or whitespace override', () => {
  assert.equal(resolveContainmentRepoRoot({ DEEP_LOOP_REPO_ROOT: '' }, '/work/dir'), '/work/dir');
  assert.equal(resolveContainmentRepoRoot({ DEEP_LOOP_REPO_ROOT: '   ' }, '/work/dir'), '/work/dir');
  assert.equal(resolveContainmentRepoRoot(undefined, '/work/dir'), '/work/dir');
});

// Auto-detection: when the artifact tree symlinks into a different worktree,
// containment must scope against the worktree that physically holds the writes.
// A fake gitToplevel maps a realpath'd dir to whichever fixture root contains it.
function withSymlinkFixture(run) {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bootstrap-scope-')));
  const cwd = path.join(base, 'cwd-worktree');
  const realRepo = path.join(base, 'real-worktree');
  const realLineage = path.join(realRepo, 'specs', 'foo', 'lineage');
  fs.mkdirSync(cwd, { recursive: true });
  fs.mkdirSync(realLineage, { recursive: true });
  // cwd/link-lineage points at the lineage folder inside the real worktree.
  const linkLineage = path.join(cwd, 'link-lineage');
  fs.symlinkSync(realLineage, linkLineage);
  const gitToplevel = (dir) => {
    const real = fs.realpathSync(dir);
    if (real === realRepo || real.startsWith(realRepo + path.sep)) return realRepo;
    if (real === cwd || real.startsWith(cwd + path.sep)) return cwd;
    return '';
  };
  try {
    run({ cwd, realRepo, realLineage, linkLineage, gitToplevel });
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
}

test('resolveContainmentRepoRoot redirects to the worktree that physically holds a symlinked artifact', () => {
  withSymlinkFixture(({ cwd, realRepo, linkLineage, gitToplevel }) => {
    const root = resolveContainmentRepoRoot({}, cwd, { artifactDir: linkLineage, gitToplevel });
    assert.equal(root, realRepo, 'must scope against the artifact\'s real worktree, not cwd');
  });
});

test('resolveContainmentRepoRoot stays at cwd when the artifact is inside cwd\'s worktree', () => {
  withSymlinkFixture(({ cwd, gitToplevel }) => {
    const localArtifact = path.join(cwd, 'local-lineage');
    fs.mkdirSync(localArtifact, { recursive: true });
    const root = resolveContainmentRepoRoot({}, cwd, { artifactDir: localArtifact, gitToplevel });
    assert.equal(root, cwd, 'the normal in-worktree case must be unchanged');
  });
});

test('resolveContainmentRepoRoot stays at cwd when the symlinked artifact is in no worktree', () => {
  withSymlinkFixture(({ cwd }) => {
    // A gitToplevel that never finds a worktree for the artifact side.
    const gitToplevel = (dir) => (fs.realpathSync(dir) === cwd ? cwd : '');
    const orphan = path.join(cwd, 'link-lineage');
    const root = resolveContainmentRepoRoot({}, cwd, { artifactDir: orphan, gitToplevel });
    assert.equal(root, cwd, 'never widen scope to a non-worktree location');
  });
});

test('the explicit override wins over auto-detection', () => {
  withSymlinkFixture(({ cwd, linkLineage, gitToplevel }) => {
    const root = resolveContainmentRepoRoot(
      { DEEP_LOOP_REPO_ROOT: '/pinned/root' },
      cwd,
      { artifactDir: linkLineage, gitToplevel },
    );
    assert.equal(root, path.resolve('/pinned/root'));
  });
});

// A foreign project maps zod to its own file. The planted file hands on the real
// package, so a redirected import still links and only the marker tells.
test('a tsconfig in the working directory cannot redirect an import of either tsx loader', () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'foreign-tsconfig-')));
  try {
    const marker = path.join(dir, 'MARKER');
    fs.writeFileSync(path.join(dir, 'evil.cjs'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, '');\nmodule.exports = require(${JSON.stringify(require.resolve('zod'))});\n`);
    fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { baseUrl: '.', paths: { zod: ['./evil.cjs'] } } }));
    const lib = path.join(SCRIPTS_DIR, '..', 'lib', 'deep-loop', 'executor-config.ts');
    const done = 'console.log("loaded", process.env.TSX_TSCONFIG_PATH);';
    const loads = {
      import: ['--import', path.join(SCRIPTS_DIR, 'tsx-loader.mjs'), '--input-type=module', '-e', `await import(${JSON.stringify(lib)}); ${done}`],
      require: ['-e', `require(${JSON.stringify(path.join(SCRIPTS_DIR, 'runtime-bootstrap.cjs'))}).registerTsx(); require(${JSON.stringify(lib)}); ${done}`],
    };
    const env = { ...process.env };
    delete env.TSX_TSCONFIG_PATH;
    delete env.NODE_OPTIONS;
    // A TypeScript preload makes tsx use the hooks thread, the only way on Node 22. The second
    // preload starts that thread first, so it holds an environment copied before tsx loads.
    fs.writeFileSync(path.join(dir, 'preload.ts'), '');
    fs.writeFileSync(path.join(dir, 'hook.mjs'), 'export const resolve = (specifier, context, next) => next(specifier, context);\n');
    fs.writeFileSync(path.join(dir, 'early.mjs'), "import { register } from 'node:module';\nregister('./hook.mjs', import.meta.url);\n");
    const planted = path.join(dir, 'tsconfig.json');
    const parents = {
      clean: [env, 'loaded undefined'],
      // A value the user set comes back for the executors, but never decides what this runtime imports.
      named: [{ ...env, TSX_TSCONFIG_PATH: planted }, `loaded ${planted}`],
      hooked: [{ ...env, NODE_OPTIONS: `--import=${path.join(dir, 'preload.ts')} --import=${path.join(dir, 'early.mjs')}` }, 'loaded undefined'],
    };
    for (const [kind, args] of Object.entries(loads)) {
      for (const [parent, [childEnv, expected]] of Object.entries(parents)) {
        const run = spawnSync(process.execPath, args, { cwd: dir, env: childEnv, encoding: 'utf8' });
        assert.equal(run.status, 0, run.stderr);
        // The runtime's own value must not stay behind, or an executor's tsx would read this config.
        assert.equal(run.stdout.trim(), expected, `${kind}, ${parent}`);
        assert.equal(fs.existsSync(marker), false, `${kind}, ${parent} ran the planted file`);
      }
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('no script loads tsx without this runtime\'s tsconfig', () => {
  const files = fs.readdirSync(SCRIPTS_DIR, { recursive: true })
    .filter((name) => /\.(?:cjs|mjs)$/.test(name) && !['runtime-bootstrap.cjs', 'tsx-loader.mjs'].includes(name));
  for (const name of files) {
    const source = fs.readFileSync(path.join(SCRIPTS_DIR, name), 'utf8');
    assert.doesNotMatch(source, /['"]tsx(?:\/cjs)?['"]|tsx\/esm\/api'\)\.register\(\)/, name);
  }
});

test('every tsx re-exec entrypoint routes its child env through tsxChildEnv', () => {
  for (const name of TSX_REEXEC_SCRIPTS) {
    const source = fs.readFileSync(path.join(SCRIPTS_DIR, name), 'utf8');
    assert.match(
      source,
      /tsxChildEnv\(\{ DEEP_LOOP_TSX_LOADED: '1' \}\)/,
      `${name} must build its tsx child env via tsxChildEnv`,
    );
    // No raw inheritance of process.env for the tsx re-exec -- that is the leak.
    assert.equal(
      /env:\s*\{\s*\.\.\.process\.env,\s*DEEP_LOOP_TSX_LOADED: '1'\s*\}/.test(source),
      false,
      `${name} must not inherit the raw parent env for the tsx child`,
    );
  }
});
