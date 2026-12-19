// ───────────────────────────────────────────────────────────────────
// MODULE: Phased Folder Resolver Tests
// ───────────────────────────────────────────────────────────────────
//
// The resolver is the only thing that places a deep-loop run when the spec
// gate leaves the folder question to the command, so the cases below cover
// each folder shape an operator can name, the resume exception that keeps an
// older run reachable, the real create.sh path under --apply, and agreement
// with the spec-kit phase-parent detector the validator uses.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const requireCjs = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const SCRIPT = resolve(here, '..', '..', 'scripts', 'phased-folder.cjs');
const REPO_ROOT = resolve(here, '..', '..', '..', '..', '..', '..');
const DETECTOR = join(REPO_ROOT, '.skilled', 'skills', 'system-spec-kit', 'runtime', 'cli', 'dist', 'spec', 'is-phase-parent.js');

type Decision = {
  mode: string;
  decision: 'use' | 'create-child' | 'create-sibling' | 'create-parent' | 'refuse' | 'needs-folder';
  runFolder: string | null;
  parentFolder: string | null;
  legacy: boolean;
  reason: string;
};

type Resolver = {
  decide(options: { mode: string; candidate?: string; topic?: string; resume?: boolean; repoRoot: string }): Decision;
  followups(options: { parent: string; phases: string[]; level?: string; apply?: boolean; repoRoot: string }): {
    parentFolder: string;
    phases: { name: string; folder: string }[];
    goalPhaseAdd: string | null;
  };
  hasPhaseChildren(absDir: string, env?: NodeJS.ProcessEnv): boolean;
  runChildName(mode: string, topic?: string): string;
};

const resolver = requireCjs(SCRIPT) as Resolver;
const roots: string[] = [];

function makeRepo(): string {
  const root = mkdtempSync(join(tmpdir(), 'phased-folder-'));
  roots.push(root);
  mkdirSync(join(root, 'specs', 'track'), { recursive: true });
  return root;
}

function packet(root: string, rel: string, extra: Record<string, string> = {}): string {
  const abs = join(root, rel);
  mkdirSync(abs, { recursive: true });
  writeFileSync(join(abs, 'spec.md'), '# spec\n');
  for (const [file, body] of Object.entries(extra)) {
    mkdirSync(dirname(join(abs, file)), { recursive: true });
    writeFileSync(join(abs, file), body);
  }
  return abs;
}

function run(args: string[], cwd: string) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: 'utf8', timeout: 60_000 });
}

afterEach(() => {
  while (roots.length) rmSync(roots.pop() as string, { recursive: true, force: true });
});

// ───────────────────────────────────────────────────────────────────
// 2. DECISIONS
// ───────────────────────────────────────────────────────────────────

describe('resolve decisions', () => {
  it('makes a phase parent\'s run the next child, numbered past archived phases', () => {
    const root = makeRepo();
    packet(root, 'specs/track/010-parent');
    packet(root, 'specs/track/010-parent/001-build');
    packet(root, 'specs/track/010-parent/z_archive/004-old');
    const result = resolver.decide({ mode: 'research', candidate: 'specs/track/010-parent', topic: 'Cache misses', repoRoot: root });
    expect(result.decision).toBe('create-child');
    expect(result.runFolder).toBe('specs/track/010-parent/005-research-cache-misses');
  });

  it('puts a run named against an ordinary phase child beside it, under the same parent', () => {
    const root = makeRepo();
    packet(root, 'specs/track/010-parent');
    packet(root, 'specs/track/010-parent/001-build');
    const result = resolver.decide({ mode: 'review', candidate: 'specs/track/010-parent/001-build', topic: 'auth module', repoRoot: root });
    expect(result.decision).toBe('create-sibling');
    expect(result.runFolder).toBe('specs/track/010-parent/002-review-auth-module');
  });

  it('uses a phase child already named for this mode', () => {
    const root = makeRepo();
    packet(root, 'specs/track/010-parent');
    packet(root, 'specs/track/010-parent/002-loop-sweep');
    const result = resolver.decide({ mode: 'loop', candidate: 'specs/track/010-parent/002-loop-sweep', repoRoot: root });
    expect(result.decision).toBe('use');
    expect(result.legacy).toBe(false);
  });

  it('creates a numbered phase parent in a track root', () => {
    const root = makeRepo();
    packet(root, 'specs/track/007-other');
    const result = resolver.decide({ mode: 'research', candidate: 'specs/track', topic: 'Why are loops slow?', repoRoot: root });
    expect(result.decision).toBe('create-parent');
    expect(result.parentFolder).toBe('specs/track/008-why-are-loops-slow');
    expect(result.runFolder).toBe('specs/track/008-why-are-loops-slow/001-research-why-are-loops-slow');
  });

  it('creates a phase parent at a new path whose parent is a track', () => {
    const root = makeRepo();
    const result = resolver.decide({ mode: 'review', candidate: 'specs/track/003-new-epic', repoRoot: root });
    expect(result.decision).toBe('create-parent');
    expect(result.runFolder).toBe('specs/track/003-new-epic/001-review');
  });

  it('refuses a plain packet with no run state and names its track', () => {
    const root = makeRepo();
    packet(root, 'specs/track/004-plain');
    const result = resolver.decide({ mode: 'research', candidate: 'specs/track/004-plain', repoRoot: root });
    expect(result.decision).toBe('refuse');
    expect(result.reason).toContain('specs/track');
  });

  it('refuses a folder outside specs/ and asks for a folder when none is named', () => {
    const root = makeRepo();
    expect(resolver.decide({ mode: 'loop', candidate: '../elsewhere', repoRoot: root }).decision).toBe('refuse');
    expect(resolver.decide({ mode: 'loop', candidate: 'specs', repoRoot: root }).decision).toBe('refuse');
    expect(resolver.decide({ mode: 'loop', candidate: '', repoRoot: root }).decision).toBe('needs-folder');
  });

  it('accepts a candidate under the legacy .opencode/specs/ root and refuses docs/ outside both roots', () => {
    const root = makeRepo();
    packet(root, '.opencode/specs/track/010-parent');
    packet(root, '.opencode/specs/track/010-parent/001-build');
    const accepted = resolver.decide({ mode: 'research', candidate: '.opencode/specs/track/010-parent', topic: 'legacy root', repoRoot: root });
    expect(accepted.decision).toBe('create-child');
    expect(accepted.runFolder).toBe('.opencode/specs/track/010-parent/002-research-legacy-root');
    mkdirSync(join(root, 'docs', 'x'), { recursive: true });
    const refused = resolver.decide({ mode: 'loop', candidate: 'docs/x', repoRoot: root });
    expect(refused.decision).toBe('refuse');
    expect(refused.reason).toContain('under specs/ or .opencode/specs/');
  });

  it('keeps an older run in a plain packet resumable', () => {
    const root = makeRepo();
    packet(root, 'specs/track/004-plain', { 'research/deep-research-config.json': '{}' });
    const result = resolver.decide({ mode: 'research', candidate: 'specs/track/004-plain', repoRoot: root });
    expect(result.decision).toBe('use');
    expect(result.legacy).toBe(true);
  });

  it('resumes a phase parent\'s own run only on an explicit resume', () => {
    const root = makeRepo();
    packet(root, 'specs/track/010-parent', { 'review/deep-review-config.json': '{}' });
    packet(root, 'specs/track/010-parent/001-build');
    const fresh = resolver.decide({ mode: 'review', candidate: 'specs/track/010-parent', repoRoot: root });
    const resumed = resolver.decide({ mode: 'review', candidate: 'specs/track/010-parent', resume: true, repoRoot: root });
    expect(fresh.decision).toBe('create-child');
    expect(resumed.decision).toBe('use');
    expect(resumed.legacy).toBe(true);
  });

  it('does not double the mode word in a run child name', () => {
    expect(resolver.runChildName('research', 'Research the cache layer')).toBe('research-the-cache-layer');
    expect(resolver.runChildName('loop', '')).toBe('loop');
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. FOLLOW-UPS
// ───────────────────────────────────────────────────────────────────

describe('followups', () => {
  it('plans consecutive children and names the goal binding step', () => {
    const root = makeRepo();
    packet(root, 'specs/track/010-parent', { 'goal.md': '# goal\n' });
    packet(root, 'specs/track/010-parent/001-research-x');
    const result = resolver.followups({
      parent: 'specs/track/010-parent',
      phases: ['Implement cache::Build the cache layer', 'rollout::Roll it out'],
      repoRoot: root,
    });
    expect(result.phases.map((phase) => phase.folder)).toEqual([
      'specs/track/010-parent/002-implement-cache',
      'specs/track/010-parent/003-rollout',
    ]);
    expect(result.goalPhaseAdd).toBe('/create:goal specs/track/010-parent phase-add');
  });

  it('exits 64 and creates nothing for more than four phases or a non-parent', () => {
    const root = makeRepo();
    packet(root, 'specs/track/010-parent');
    packet(root, 'specs/track/010-parent/001-research-x');
    packet(root, 'specs/track/004-plain');
    const five = ['a::1', 'b::2', 'c::3', 'd::4', 'e::5'].flatMap((phase) => ['--phase', phase]);
    const tooMany = run(['followups', '--parent', 'specs/track/010-parent', ...five, '--apply', '--repo-root', root], root);
    const notParent = run(['followups', '--parent', 'specs/track/004-plain', '--phase', 'a::1', '--repo-root', root], root);
    expect(tooMany.status).toBe(64);
    expect(notParent.status).toBe(64);
    expect(existsSync(join(root, 'specs/track/010-parent/002-a'))).toBe(false);
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. APPLY THROUGH CREATE.SH
// ───────────────────────────────────────────────────────────────────

describe('apply', () => {
  it('creates the parent and run child it printed, then appends a follow-up', () => {
    const root = makeRepo();
    expect(spawnSync('git', ['init', '-q'], { cwd: root }).status).toBe(0);
    const resolved = run(['resolve', '--mode', 'research', '--candidate', 'specs/track', '--topic', 'cache misses',
      '--apply', '--repo-root', root], root);
    expect(resolved.status, resolved.stderr).toBe(0);
    const decision = JSON.parse(resolved.stdout) as Decision & { created: string[] };
    expect(decision.created).toEqual(['specs/track/001-cache-misses', 'specs/track/001-cache-misses/001-research-cache-misses']);
    expect(existsSync(join(root, decision.runFolder as string, 'spec.md'))).toBe(true);

    const guard = run(['resolve', '--mode', 'research', '--candidate', decision.runFolder as string, '--repo-root', root], root);
    expect(JSON.parse(guard.stdout).decision).toBe('use');

    const follow = run(['followups', '--parent', decision.parentFolder as string, '--phase', 'implement fix::Apply the fix',
      '--apply', '--repo-root', root], root);
    expect(follow.status, follow.stderr).toBe(0);
    expect(existsSync(join(root, 'specs/track/001-cache-misses/002-implement-fix/spec.md'))).toBe(true);
  }, 120_000);
});

// ───────────────────────────────────────────────────────────────────
// 5. PARITY
// ───────────────────────────────────────────────────────────────────

describe('phase-parent parity', () => {
  it.skipIf(!existsSync(DETECTOR))('agrees with the spec-kit detector on every fixture shape', async () => {
    const detector = await import(pathToFileURL(DETECTOR).href) as { isPhaseParent(dir: string): boolean };
    const root = makeRepo();
    const shapes = {
      parent: packet(root, 'specs/track/a'),
      plain: packet(root, 'specs/track/b'),
      bareNumber: packet(root, 'specs/track/c'),
      noMetadata: packet(root, 'specs/track/d'),
    };
    packet(root, 'specs/track/a/001-child');
    packet(root, 'specs/track/c/002');
    mkdirSync(join(shapes.noMetadata, '001-empty'));
    for (const dir of Object.values(shapes)) {
      expect(resolver.hasPhaseChildren(dir), dir).toBe(detector.isPhaseParent(dir));
    }
  });
});
