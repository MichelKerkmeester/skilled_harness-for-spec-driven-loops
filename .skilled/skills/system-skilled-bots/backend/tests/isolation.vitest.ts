// ───────────────────────────────────────────────────────────────────
// MODULE: Worktree Isolation Tests
// ───────────────────────────────────────────────────────────────────
//
// Every tree is made by sk-git's real numbering script inside a temp
// repository, with the base under a temp state root. No test creates a tree
// in this checkout or under the operator's worktree folder: the suite
// snapshots this checkout's worktree list before and after to prove it.

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import {
  rmSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import {
  createBotWorktree,
  finishBotWorktree,
  inspectWorktree,
  INSTRUCTION_FILES,
  NAMING_SCRIPT,
  releaseBotWorktree,
  resolveSharedPaths,
  resolveWorktreeBase,
  sourceRootName,
  worktreeSlug,
} from '../lib/isolation.js';
import { approvalKeyOf, readApproval } from '../lib/approval.js';
import { checkoutLine, RUN_END_PREFIX, WORKING_PLACE_PREFIX, workingPlaceLine } from '../lib/dispatch.js';
import { leaseFile, leaseKey, runBot } from '../lib/runner.js';
import { readNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { readRunRecord, writeRunRecord } from '../lib/run-record.js';
import { identityStatePaths, recordFile } from '../lib/state-root.js';
import { cleanupTemp, isolatedEnv, REAL_CHECKOUT, tempDir, tempRepo, tempSkilledTree, writeConfig, writeFiles } from './support.js';
import { approveBots, botWorld, commitAll, IDENTITY, stubReceipt, stubRunCount, waitFor, writeBot } from './runner-support.js';

import type { BotWorktree, CreateWorktreeInput } from '../lib/isolation.js';
import type { NeedsYouItem } from '../lib/needs-you.js';
import type { RunRecord } from '../lib/run-record.js';
import type { RunRequest } from '../lib/runner.js';
import type { BotWorld } from './runner-support.js';

const FIXTURES = resolve(import.meta.dirname, 'fixtures');
const CHILD = join(FIXTURES, 'run-bot-child.ts');
const RUNTIME = resolve(import.meta.dirname, '..');
const HALF_PROVISIONED_STUB = join(FIXTURES, 'naming-stub', 'half-provisioned.sh');
const RECORD_CALLS_STUB = join(FIXTURES, 'naming-stub', 'record-calls.sh');
const REAPER = resolve(import.meta.dirname, '..', '..', '..', '..', 'bin', 'worktree-reaper.sh');

/** Point a parked record's approval key at the approval now in force, so a fixture that re-approves reaches the path under test. */
function syncParkedApproval(world: BotWorld, runId: string): void {
  const approval = readApproval(world.stateRoot, IDENTITY, 'needs-decision');
  const read = readRunRecord(world.stateRoot, IDENTITY, runId);
  if (!read.ok) throw new Error(read.reason);
  const written = writeRunRecord(world.stateRoot, {
    ...read.value.record,
    identity: { ...read.value.record.identity, approvalKey: approval === null ? null : approvalKeyOf(approval) },
  });
  if (!written.ok) throw new Error(written.reason);
}

/** The item as a real answer leaves it: the answer and its grant written together, with one scope, actor and instant. */
function answeredAs(item: NeedsYouItem, text: string, extra: Partial<NeedsYouItem> = {}): NeedsYouItem {
  const answeredAt = new Date().toISOString();
  const grants = item.grants ?? null;
  return {
    ...item,
    ...extra,
    answer: { text, answeredAt, by: 'ada', scope: 'once' },
    grants: grants === null ? null : { ...grants, scope: 'once', grantedBy: 'ada', grantedAt: answeredAt },
  };
}

let realWorktreesBefore: string[] = [];

function realWorktreeList(): string[] {
  const text = execFileSync('git', ['-C', REAL_CHECKOUT, 'worktree', 'list', '--porcelain'], { encoding: 'utf8' });
  return text.split('\n').filter((line) => line.startsWith('worktree ')).map((line) => line.slice('worktree '.length));
}
beforeAll(() => {
  realWorktreesBefore = realWorktreeList();
});
afterAll(() => {
  // Other sessions may add trees meanwhile; none added during this file may be a bot tree or a test temp path.
  const added = realWorktreeList().filter((path) => !realWorktreesBefore.includes(path));
  expect(added.filter((path) => /\/\d{3}-bot-|\/bots-[^/]*\//.test(path))).toEqual([]);
});

const orphans: number[] = [];

afterEach(() => {
  for (const pid of orphans.splice(0)) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      // Already gone.
    }
  }
  cleanupTemp();
});

function git(cwd: string, args: string[], env: NodeJS.ProcessEnv = isolatedEnv()): string {
  return execFileSync('git', ['-C', cwd, '-c', 'user.email=bots-test@example.invalid', '-c', 'user.name=bots test', ...args], {
    env,
    encoding: 'utf8',
  });
}

interface MainCheckout {
  root: string;
  skilledTree: string;
  /** The configured worktree base, a temp folder outside the checkout. */
  base: string;
  env: NodeJS.ProcessEnv;
  input(extra?: Partial<CreateWorktreeInput>): CreateWorktreeInput;
}

/**
 * A temp main checkout with one commit, an untracked `node_modules` that
 * holds three packages (the folder a careless removal would walk into) and
 * `speckit.worktreeBase` set in its own config to a temp folder outside it.
 */
function mainCheckout(): MainCheckout {
  const root = tempRepo();
  writeFileSync(join(root, 'README.md'), 'fixture\n');
  mkdirSync(join(root, 'pkgs', 'own'), { recursive: true });
  writeFileSync(join(root, 'pkgs', 'own', 'index.js'), 'module.exports = 1;\n');
  git(root, ['add', '-A']);
  git(root, ['commit', '-q', '--no-verify', '-m', 'fixture']);
  for (const name of ['alpha', 'beta', 'gamma']) {
    mkdirSync(join(root, 'node_modules', name), { recursive: true });
    writeFileSync(join(root, 'node_modules', name, 'index.js'), `// ${name}\n`);
  }
  const skilledTree = tempSkilledTree(true);
  const base = tempDir('bots-wt-base-');
  git(root, ['config', 'speckit.worktreeBase', base]);
  const env = { ...isolatedEnv(), PATH: process.env.PATH };
  return {
    root,
    skilledTree,
    base,
    env,
    input: (extra = {}) => ({
      checkoutRoot: root,
      skilledTree,
      botId: 'nightly',
      config: { worktreeSharedPaths: ['node_modules'] },
      env,
      ...extra,
    }),
  };
}

function made(main: MainCheckout, extra?: Partial<CreateWorktreeInput>) {
  const result = createBotWorktree(main.input(extra));
  if (!result.ok) throw new Error(`${result.reason}: ${result.detail ?? ''}`);
  return result.value;
}

function worktreePaths(root: string): string[] {
  return git(root, ['worktree', 'list', '--porcelain'])
    .split('\n')
    .filter((line) => line.startsWith('worktree '))
    .map((line) => line.slice('worktree '.length));
}

function linksUnder(dir: string): string[] {
  const out: string[] = [];
  const walk = (current: string, depth: number) => {
    if (depth > 4) return;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.name === '.git') continue;
      const full = join(current, entry.name);
      if (entry.isSymbolicLink()) out.push(full);
      else if (entry.isDirectory()) walk(full, depth + 1);
    }
  };
  walk(dir, 0);
  return out.sort();
}

describe('worktree placement', () => {
  it('makes a numbered tree outside the checkout, under the configured base, with every link recorded', () => {
    const main = mainCheckout();
    const tree = made(main);

    const toplevel = git(main.root, ['rev-parse', '--show-toplevel']).trim();
    expect(relative(toplevel, tree.path).startsWith('..')).toBe(true);
    expect(tree.path).toBe(join(main.base, `001-${worktreeSlug('nightly')}`));
    expect(tree.baseSource).toBe('git-config');
    expect(tree.branch).toBe(`worktrees/001-${worktreeSlug('nightly')}`);
    expect(worktreePaths(main.root)).toContain(tree.path);
    expect(tree.baseCommit).toBe(git(main.root, ['rev-parse', 'HEAD']).trim());
    // The links exist as soon as the tree is handed back, before any dispatch.
    expect(linksUnder(tree.path)).toEqual([...tree.links].sort());
    expect(tree.links).toEqual([join(tree.path, 'node_modules')]);
    expect(tree.setupMs).toBeGreaterThanOrEqual(0);
  });

  it('pins the numbering script call shape against its usage text', () => {
    const usage = readFileSync(NAMING_SCRIPT, 'utf8');
    expect(usage).toContain('create          <slug> [base] [--no-provision]');
    expect(worktreeSlug('a--b-')).toBe('bot-a-b');
  });

  it('refuses an unconfigured base and a base inside the checkout or the Skilled tree, and makes no tree', () => {
    const main = mainCheckout();
    git(main.root, ['config', '--unset', 'speckit.worktreeBase']);
    const unconfigured = resolveWorktreeBase(main.input());
    expect(unconfigured).toMatchObject({ ok: false, reason: 'worktree-base-unconfigured' });
    if (!unconfigured.ok) {
      expect(unconfigured.detail).toContain('git config speckit.worktreeBase');
      expect(unconfigured.detail).toContain('bots setup');
    }
    expect(createBotWorktree(main.input())).toMatchObject({ ok: false, reason: 'worktree-base-unconfigured', kept: null });

    const inEnv = createBotWorktree(main.input({ env: { ...main.env, SPECKIT_WORKTREE_BASE: '.worktrees' } }));
    expect(inEnv).toMatchObject({ ok: false, reason: 'worktree-base-inside-checkout', kept: null });

    git(main.root, ['config', 'speckit.worktreeBase', '.worktrees']);
    expect(createBotWorktree(main.input())).toMatchObject({ ok: false, reason: 'worktree-base-inside-checkout' });

    const inSkilled = createBotWorktree(main.input({ env: { ...main.env, SPECKIT_WORKTREE_BASE: join(main.skilledTree, 'trees') } }));
    expect(inSkilled).toMatchObject({ ok: false, reason: 'worktree-base-inside-skilled-tree' });
    expect(worktreePaths(main.root)).toEqual([main.root]);
    expect(existsSync(join(main.root, '.worktrees'))).toBe(false);
  });

  it('takes an outside base from the environment for the child call', () => {
    const main = mainCheckout();
    const outside = tempDir('bots-wt-env-base-');
    expect(resolveWorktreeBase({ ...main.input(), env: { ...main.env, SPECKIT_WORKTREE_BASE: outside } })).toEqual({
      ok: true,
      value: { base: outside, source: 'env' },
    });
    const tree = made(main, { env: { ...main.env, SPECKIT_WORKTREE_BASE: outside } });
    expect(tree.path.startsWith(`${outside}/`)).toBe(true);
  });

  it('refuses a shared-path list that leaves the checkout', () => {
    const main = mainCheckout();
    expect(resolveSharedPaths({ checkoutRoot: main.root, config: { worktreeSharedPaths: ['../x'] }, env: {} })).toMatchObject({
      ok: false,
      reason: 'worktree-shared-paths-unresolved',
    });
    expect(createBotWorktree(main.input({ config: { worktreeSharedPaths: ['/abs'] } }))).toMatchObject({
      ok: false,
      reason: 'worktree-shared-paths-unresolved',
      kept: null,
    });
    // With no override the launcher's own list is read, under the checkout's source root.
    const launcher = resolveSharedPaths({ checkoutRoot: main.root, config: {}, env: {} });
    expect(launcher).toMatchObject({ ok: true, value: { source: 'launcher' } });
    if (launcher.ok) expect(launcher.value.paths).toContain('.opencode/skills/system-spec-kit/node_modules');
  });
});

describe('source root of a checkout', () => {
  it('names the tree of the bots skill when no spec kit is there, and the spec kit first when it is', () => {
    const root = tempDir();
    expect(sourceRootName(root)).toBe('.opencode');
    writeFiles(root, { '.skilled/skills/system-skilled-bots/SKILL.md': '# Bots\n' });
    expect(sourceRootName(root)).toBe('.skilled');
    writeFiles(root, { '.opencode/skills/system-spec-kit/SKILL.md': '# Spec kit\n' });
    expect(sourceRootName(root)).toBe('.opencode');
  });
});

describe('worktree removal', () => {
  it('unlinks first, removes a clean unchanged tree and its branch, and leaves the main dependencies whole', () => {
    const main = mainCheckout();
    const before = readdirSync(join(main.root, 'node_modules')).sort();
    const tree = made(main);

    expect(finishBotWorktree(main.root, tree, main.env)).toEqual({ disposition: 'removed', keptReason: null, detail: null });
    expect(existsSync(tree.path)).toBe(false);
    expect(worktreePaths(main.root)).toEqual([main.root]);
    expect(git(main.root, ['branch', '--list', tree.branch]).trim()).toBe('');
    expect(readdirSync(join(main.root, 'node_modules')).sort()).toEqual(before);
    expect(readFileSync(join(main.root, 'node_modules', 'beta', 'index.js'), 'utf8')).toBe('// beta\n');
  });

  it('keeps a dirty, modified, unmerged or stashed tree and names why', () => {
    const cases: Array<[string, (path: string, main: MainCheckout) => void]> = [
      ['dirty', (path) => writeFileSync(join(path, 'notes.txt'), 'half done\n')],
      ['dirty', (path) => writeFileSync(join(path, 'README.md'), 'edited\n')],
      ['unmerged', (path) => {
        writeFileSync(join(path, 'done.txt'), 'done\n');
        git(path, ['add', 'done.txt']);
        git(path, ['commit', '-q', '--no-verify', '-m', 'bot work']);
      }],
      ['stashed', (path) => {
        writeFileSync(join(path, 'README.md'), 'stash me\n');
        git(path, ['stash', 'push', '-q']);
      }],
    ];
    for (const [reason, change] of cases) {
      const main = mainCheckout();
      const tree = made(main);
      change(tree.path, main);
      const result = finishBotWorktree(main.root, tree, main.env);
      expect(result, reason).toMatchObject({ disposition: 'kept', keptReason: reason });
      expect(worktreePaths(main.root)).toContain(tree.path);
      // A kept tree keeps its links, so the operator can still build in it.
      expect(lstatSync(join(tree.path, 'node_modules')).isSymbolicLink()).toBe(true);
    }
  });

  it('keeps a tree whose only change is gitignored output, and still removes a clean one under the same ignore rules', () => {
    const main = mainCheckout();
    // The link itself matches an ignore line here, so the check must still know it as its own.
    writeFileSync(join(main.root, '.gitignore'), 'out/\nnode_modules\n');
    git(main.root, ['add', '.gitignore']);
    git(main.root, ['commit', '-q', '--no-verify', '-m', 'ignore build output']);

    const clean = made(main);
    expect(finishBotWorktree(main.root, clean, main.env)).toEqual({ disposition: 'removed', keptReason: null, detail: null });

    const tree = made(main);
    mkdirSync(join(tree.path, 'out'));
    writeFileSync(join(tree.path, 'out', 'report.md'), 'the bot output\n');
    expect(finishBotWorktree(main.root, tree, main.env)).toEqual({ disposition: 'kept', keptReason: 'ignored-changes', detail: 'out' });
    expect(readFileSync(join(tree.path, 'out', 'report.md'), 'utf8')).toBe('the bot output\n');
    expect(worktreePaths(main.root)).toContain(tree.path);
    for (const link of tree.links) expect(lstatSync(link).isSymbolicLink()).toBe(true);
  });

  it('keeps a tree as dirty, links intact, when the bot writes into a folder made to hold links', () => {
    const main = mainCheckout();
    mkdirSync(join(main.root, 'node_modules', '@ws'));
    symlinkSync('../../pkgs/own', join(main.root, 'node_modules', '@ws', 'own'));
    const tree = made(main);
    // An install inside the tree drops a real package beside the recorded links.
    mkdirSync(join(tree.path, 'node_modules', 'delta'));
    writeFileSync(join(tree.path, 'node_modules', 'delta', 'index.js'), '// delta\n');

    expect(finishBotWorktree(main.root, tree, main.env)).toEqual({ disposition: 'kept', keptReason: 'dirty', detail: join('node_modules', 'delta') });
    for (const link of tree.links) expect(lstatSync(link).isSymbolicLink()).toBe(true);
    expect(worktreePaths(main.root)).toContain(tree.path);
  });

  it('keeps a half-provisioned tree when the numbering script exits 3', () => {
    const main = mainCheckout();
    const result = createBotWorktree(main.input({ namingScript: HALF_PROVISIONED_STUB }));
    expect(result).toMatchObject({ ok: false, reason: 'worktree-half-provisioned' });
    if (result.ok) return;
    expect(result.kept?.branch).toBe('worktrees/001-bot-nightly');
    expect(existsSync(result.kept?.path ?? '')).toBe(true);
  });

  it('never follows a link out of the tree: outside, dangling and planted links', () => {
    const main = mainCheckout();
    const outside = tempDir('bots-outside-');
    writeFileSync(join(outside, 'keep.txt'), 'keep\n');
    // A shared path whose source leaves the checkout is never linked.
    symlinkSync(outside, join(main.root, 'ext'));
    const tree = made(main, { config: { worktreeSharedPaths: ['node_modules', 'ext', 'absent'] } });
    expect(tree.skipped).toEqual([
      { path: 'ext', why: 'outside-checkout' },
      { path: 'absent', why: 'absent' },
    ]);

    // A planted link nobody recorded makes the tree dirty, so it is kept untouched.
    symlinkSync(outside, join(tree.path, 'planted'));
    expect(finishBotWorktree(main.root, tree, main.env)).toMatchObject({ disposition: 'kept', keptReason: 'dirty' });
    expect(readdirSync(outside)).toEqual(['keep.txt']);

    // A recorded link whose target vanished is still unlinked, and the tree goes.
    const second = mainCheckout();
    mkdirSync(join(second.root, 'cache'));
    const dangling = made(second, { config: { worktreeSharedPaths: ['node_modules', 'cache'] } });
    rmSync(join(second.root, 'cache'), { recursive: true });
    expect(finishBotWorktree(second.root, dangling, second.env)).toMatchObject({ disposition: 'removed' });
    expect(readdirSync(join(second.root, 'node_modules')).sort()).toEqual(['alpha', 'beta', 'gamma']);
  });

  it('keeps a tree whose folder of links was replaced by a link into the main checkout', () => {
    const main = mainCheckout();
    // Every entry is a link, so each recorded link still looks like one through the replaced folder.
    rmSync(join(main.root, 'node_modules'), { recursive: true });
    mkdirSync(join(main.root, 'node_modules', '@ws'), { recursive: true });
    symlinkSync('../../pkgs/own', join(main.root, 'node_modules', '@ws', 'own'));
    symlinkSync('../pkgs/own', join(main.root, 'node_modules', 'own'));
    const tree = made(main);
    rmSync(join(tree.path, 'node_modules'), { recursive: true });
    symlinkSync(join(main.root, 'node_modules'), join(tree.path, 'node_modules'));

    expect(finishBotWorktree(main.root, tree, main.env)).toMatchObject({ disposition: 'kept', keptReason: 'link-replaced' });
    expect(readdirSync(join(main.root, 'node_modules')).sort()).toEqual(['@ws', 'own']);
    expect(readdirSync(join(main.root, 'node_modules', '@ws'))).toEqual(['own']);
  });

  it('leaves every non-clean bot tree to the reaper numbered lane, which judges it as a numbered pair', () => {
    const main = mainCheckout();
    const make = (botId: string) => made(main, { botId, config: { worktreeSharedPaths: [] } });
    const trees = { clean: make('clean'), dirty: make('dirty'), unmerged: make('unmerged'), half: make('half') };
    writeFileSync(join(trees.dirty.path, 'notes.txt'), 'half done\n');
    writeFileSync(join(trees.unmerged.path, 'done.txt'), 'done\n');
    git(trees.unmerged.path, ['add', 'done.txt']);
    git(trees.unmerged.path, ['commit', '-q', '--no-verify', '-m', 'bot work']);
    // A tree whose provisioning stopped part way holds a link nobody recorded.
    symlinkSync(join(main.root, 'node_modules'), join(trees.half.path, 'node_modules'));

    const reap = spawnSync('bash', [REAPER, '--numbered', '--dry-run', '--idle-hours', '0'], {
      cwd: main.root,
      env: { ...main.env, WORKTREE_REAPER_NOW: '4102444800' },
      encoding: 'utf8',
      timeout: 60_000,
    });
    expect(reap.status, reap.stderr).toBe(0);
    const verdicts = reap.stdout.split('\n').filter((line) => line.startsWith('numbered verdict='));
    expect(verdicts, reap.stdout).toHaveLength(4);
    expect(reap.stdout).not.toContain('not a numbered branch and folder pair');
    const verdictOf = (path: string) => verdicts.find((line) => line.includes(`worktree=${path} `)) ?? '';
    for (const key of ['dirty', 'unmerged', 'half'] as const) {
      expect(verdictOf(trees[key].path), key).toMatch(/^numbered verdict=keep /);
    }
    expect(verdictOf(trees.dirty.path)).toMatch(/reason=.*(dirty|uncommitted|untracked|changes)/i);
    expect(verdictOf(trees.unmerged.path)).toMatch(/reason=.*(ancestor|merged)/i);
    // The dry run changed nothing: every tree is still registered.
    for (const tree of Object.values(trees)) expect(worktreePaths(main.root)).toContain(tree.path);
    // A clean tree at its base is the one the reaper would take, once idle.
    expect(verdictOf(trees.clean.path), reap.stdout).toMatch(/^numbered verdict=would-reap .*reason=idle/);
  });

  it('splits a dependency root with workspace self-links so they resolve inside the tree', () => {
    const main = mainCheckout();
    mkdirSync(join(main.root, 'node_modules', '@ws'));
    symlinkSync('../../pkgs/own', join(main.root, 'node_modules', '@ws', 'own'));
    const tree = made(main);

    expect(lstatSync(join(tree.path, 'node_modules')).isDirectory()).toBe(true);
    const own = realpathSync(join(tree.path, 'node_modules', '@ws', 'own'));
    expect(own).toBe(realpathSync(join(tree.path, 'pkgs', 'own')));
    expect(realpathSync(join(tree.path, 'node_modules', 'alpha'))).toBe(realpathSync(join(main.root, 'node_modules', 'alpha')));
    expect(inspectWorktree(main.root, tree, main.env)).toEqual({ keptReason: null, detail: null });

    expect(finishBotWorktree(main.root, tree, main.env)).toMatchObject({ disposition: 'removed' });
    expect(readdirSync(join(main.root, 'node_modules')).sort()).toEqual(['@ws', 'alpha', 'beta', 'gamma']);
    expect(lstatSync(join(main.root, 'node_modules', '@ws', 'own')).isSymbolicLink()).toBe(true);
  });
});

// ───────────────────────────────────────────────────────────────────
// Lean copies
// ───────────────────────────────────────────────────────────────────

/** A main checkout that also holds a left-out folder and every kind of steering file. */
function leanMain(): MainCheckout {
  const main = mainCheckout();
  const files: Record<string, string> = {
    'leftout/a.txt': 'A\n',
    'leftout/sub/b.txt': 'B\n',
    'docs/AGENTS.md': '# nested instructions\n',
    'bots/config.json': '{}\n',
    '.utcp_config.json': '{}\n',
    'specs/wip/spec.md': '# wip\n',
    'specs/other/notes.txt': 'other\n',
  };
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(main.root, name)), { recursive: true });
    writeFileSync(join(main.root, name), content);
  }
  git(main.root, ['add', '-A']);
  git(main.root, ['commit', '-q', '--no-verify', '-m', 'lean fixture']);
  return main;
}

function leanExtra(patterns: string[]): Partial<CreateWorktreeInput> {
  return {
    config: { worktreeSharedPaths: ['node_modules'], worktreeLeaveOut: patterns },
    boundSpecFolder: 'specs/wip',
  };
}

describe('lean copies', () => {
  it('left-out: leaves the named folder out and keeps every steering file', () => {
    const main = leanMain();
    const tree = made(main, leanExtra(['leftout/**']));

    expect(existsSync(join(tree.path, 'leftout'))).toBe(false);
    expect(readFileSync(join(tree.path, 'README.md'), 'utf8')).toBe('fixture\n');
    expect(existsSync(join(tree.path, 'docs', 'AGENTS.md'))).toBe(true);
    expect(existsSync(join(tree.path, 'bots', 'config.json'))).toBe(true);
    expect(existsSync(join(tree.path, '.utcp_config.json'))).toBe(true);
    expect(existsSync(join(tree.path, 'specs', 'wip', 'spec.md'))).toBe(true);
    expect(existsSync(join(tree.path, 'specs', 'other', 'notes.txt'))).toBe(true);
    expect(inspectWorktree(main.root, tree, main.env)).toEqual({ keptReason: null, detail: null });
  });

  it('left-out: a pattern that matches everything still keeps the steering files', () => {
    const main = leanMain();
    const tree = made(main, leanExtra(['**']));

    expect(existsSync(join(tree.path, 'README.md'))).toBe(false);
    expect(existsSync(join(tree.path, 'leftout'))).toBe(false);
    expect(existsSync(join(tree.path, 'specs', 'other'))).toBe(false);
    expect(existsSync(join(tree.path, 'docs', 'AGENTS.md'))).toBe(true);
    expect(existsSync(join(tree.path, 'bots', 'config.json'))).toBe(true);
    expect(existsSync(join(tree.path, '.utcp_config.json'))).toBe(true);
    expect(existsSync(join(tree.path, 'specs', 'wip', 'spec.md'))).toBe(true);
  });

  it('left-out: an instruction file that is a link still reaches its file', () => {
    const main = leanMain();
    mkdirSync(join(main.root, 'leftout', 'real'));
    writeFileSync(join(main.root, 'leftout', 'real', 'rules.md'), '# rules\n');
    writeFileSync(join(main.root, 'leftout', 'real', 'other.md'), 'other\n');
    // One link leads through a second file link and a linked folder to the file that holds the text.
    symlinkSync('leftout/hop.md', join(main.root, 'AGENTS.md'));
    symlinkSync('../way/rules.md', join(main.root, 'leftout', 'hop.md'));
    symlinkSync('leftout/real', join(main.root, 'way'));
    // A linked folder stays left out, and a circle of links ends.
    mkdirSync(join(main.root, '.claude'));
    symlinkSync('../leftout/sub', join(main.root, '.claude', 'skills'));
    symlinkSync('CLAUDE.md', join(main.root, 'docs', 'CLAUDE.md'));
    git(main.root, ['add', '-A']);
    git(main.root, ['commit', '-q', '--no-verify', '-m', 'linked rules']);

    const tree = made(main, leanExtra(['leftout', 'way']));
    expect(readFileSync(join(tree.path, 'AGENTS.md'), 'utf8')).toBe('# rules\n');
    expect(existsSync(join(tree.path, 'leftout', 'real', 'other.md'))).toBe(false);
    expect(existsSync(join(tree.path, 'leftout', 'sub'))).toBe(false);
    expect(inspectWorktree(main.root, tree, main.env)).toEqual({ keptReason: null, detail: null });
  });

  it('left-out: a step up after a linked folder climbs from the folder the link leads to', () => {
    const main = leanMain();
    mkdirSync(join(main.root, 'leftout', 'real', 'deep'), { recursive: true });
    writeFileSync(join(main.root, 'leftout', 'real', 'rules.md'), '# rules\n');
    writeFileSync(join(main.root, 'leftout', 'real', 'deep', 'other.md'), 'other\n');
    mkdirSync(join(main.root, 'way'));
    symlinkSync('../leftout/real/deep', join(main.root, 'way', 'linked'));
    symlinkSync('way/linked/../rules.md', join(main.root, 'AGENTS.md'));
    // Another case than the commit leads to the file only on a disk that ignores case.
    symlinkSync('../leftout/real/deep/OTHER2.md', join(main.root, 'docs', 'CLAUDE.md'));
    writeFileSync(join(main.root, 'leftout', 'real', 'deep', 'other2.md'), 'two\n');
    git(main.root, ['add', '-A']);
    git(main.root, ['commit', '-q', '--no-verify', '-m', 'linked rules']);

    const tree = made(main, leanExtra(['leftout']));
    // The kernel climbs out of the linked folder, so the folder stands without its files.
    expect(readFileSync(join(tree.path, 'AGENTS.md'), 'utf8')).toBe('# rules\n');
    expect(existsSync(join(tree.path, 'leftout', 'real', 'deep', 'other.md'))).toBe(false);
    expect(readFileSync(join(tree.path, 'leftout', 'real', 'deep', 'other2.md'), 'utf8')).toBe('two\n');
    expect(inspectWorktree(main.root, tree, main.env)).toEqual({ keptReason: null, detail: null });
  });

  it('left-out: with no key the copy is whole, as before', () => {
    const main = leanMain();
    const tree = made(main);
    expect(readFileSync(join(tree.path, 'leftout', 'a.txt'), 'utf8')).toBe('A\n');
    expect(readFileSync(join(tree.path, 'leftout', 'sub', 'b.txt'), 'utf8')).toBe('B\n');
  });

  it('left-out: an untouched lean copy is removed as before', () => {
    const main = leanMain();
    const tree = made(main, leanExtra(['leftout/**']));
    expect(finishBotWorktree(main.root, tree, main.env)).toEqual({ disposition: 'removed', keptReason: null, detail: null });
    expect(worktreePaths(main.root)).toEqual([main.root]);
    expect(git(main.root, ['branch', '--list', tree.branch]).trim()).toBe('');
  });

  it('left-out: a changed file in a left-out folder keeps the copy and plain git then shows it', () => {
    const main = leanMain();
    const tree = made(main, leanExtra(['leftout/**']));
    mkdirSync(join(tree.path, 'leftout', 'sub'), { recursive: true });
    writeFileSync(join(tree.path, 'leftout', 'sub', 'b.txt'), 'B changed\n');

    expect(finishBotWorktree(main.root, tree, main.env)).toMatchObject({ disposition: 'kept', keptReason: 'dirty' });
    expect(worktreePaths(main.root)).toContain(tree.path);
    // The mark is cleared before the copy is kept, so a person sees the change with plain git.
    expect(git(tree.path, ['status', '--porcelain'])).toContain(join('leftout', 'sub', 'b.txt'));
    expect(git(tree.path, ['status', '--porcelain'])).not.toContain(join('leftout', 'a.txt'));
  });

  it('left-out: a new file in a left-out folder keeps the copy', () => {
    const main = leanMain();
    const tree = made(main, leanExtra(['leftout/**']));
    mkdirSync(join(tree.path, 'leftout'), { recursive: true });
    writeFileSync(join(tree.path, 'leftout', 'new.txt'), 'new\n');

    expect(finishBotWorktree(main.root, tree, main.env)).toMatchObject({ disposition: 'kept', keptReason: 'dirty' });
    expect(worktreePaths(main.root)).toContain(tree.path);
  });

  it('left-out: a bound spec folder in a non-canonical spelling still stays', () => {
    const main = leanMain();
    const tree = made(main, {
      config: { worktreeSharedPaths: ['node_modules'], worktreeLeaveOut: ['specs/**'] },
      boundSpecFolder: 'SPECS//./WIP',
    });
    expect(existsSync(join(tree.path, 'specs', 'wip', 'spec.md'))).toBe(true);
    expect(existsSync(join(tree.path, 'specs', 'other'))).toBe(false);
  });

  it('left-out: a file whose name is no UTF-8 is left out by its raw bytes and plain git later shows its change', () => {
    const main = mainCheckout();
    // The raw name lives only in a commit, never on a disk, because several disks refuse such a
    // name and no argument can carry its bytes. Stdin carries them into the index instead.
    const rawName = Buffer.concat([Buffer.from('leftout/a'), Buffer.from([0xff]), Buffer.from('.txt')]);
    const rawAt = (root: string): Buffer =>
      Buffer.concat([Buffer.from(join(root, 'leftout', 'a')), Buffer.from([0xff]), Buffer.from('.txt')]);
    const gitBytes = (args: string[], input?: Buffer, env: NodeJS.ProcessEnv = main.env): Buffer => {
      const identity = ['-c', 'user.email=bots-test@example.invalid', '-c', 'user.name=bots test'];
      const run = spawnSync('git', ['-C', main.root, ...identity, ...args], { env, input, encoding: null });
      if (run.status !== 0) throw new Error(`git ${args.join(' ')}: ${run.stderr.toString()}`);
      return run.stdout;
    };
    const blob = gitBytes(['hash-object', '-w', '--stdin'], Buffer.from('A\n')).toString().trim();
    const indexEnv = { ...main.env, GIT_INDEX_FILE: join(tempDir('bots-raw-index-'), 'index') };
    gitBytes(['read-tree', 'HEAD'], undefined, indexEnv);
    const entry = (name: Buffer): Buffer => Buffer.concat([Buffer.from(`100644 blob ${blob}\t`), name, Buffer.from('\0')]);
    gitBytes(['update-index', '-z', '--index-info'], Buffer.concat([entry(rawName), entry(Buffer.from('leftout/b.txt'))]), indexEnv);
    const treeHash = gitBytes(['write-tree'], undefined, indexEnv).toString().trim();
    const head = gitBytes(['rev-parse', 'HEAD']).toString().trim();
    const commit = gitBytes(['commit-tree', treeHash, '-p', head, '-m', 'raw name']).toString().trim();
    gitBytes(['update-ref', 'HEAD', commit]);

    const tree = made(main, leanExtra(['leftout/**']));
    // The mark is carried by the raw bytes, so neither left-out file reaches the disk.
    expect(existsSync(join(tree.path, 'leftout'))).toBe(false);
    if (process.platform === 'darwin') return;
    // Where a disk takes such a name, saving the file and clearing its mark carry the raw bytes too.
    mkdirSync(join(tree.path, 'leftout'), { recursive: true });
    writeFileSync(rawAt(tree.path), 'changed\n');
    expect(finishBotWorktree(main.root, tree, main.env)).toMatchObject({ disposition: 'kept', keptReason: 'dirty' });
    const status = git(tree.path, ['status', '--porcelain']);
    expect(status).toContain(join('leftout', 'a'));
    expect(status).not.toContain(join('leftout', 'b.txt'));
  });

  it('left-out: a committed file in a left-out folder keeps the copy', () => {
    const main = leanMain();
    const tree = made(main, leanExtra(['leftout/**']));
    mkdirSync(join(tree.path, 'leftout'), { recursive: true });
    writeFileSync(join(tree.path, 'leftout', 'a.txt'), 'A changed\n');
    git(tree.path, ['-c', 'core.sparseCheckout=true', 'add', '-A']);
    git(tree.path, ['commit', '-q', '--no-verify', '-m', 'bot work']);

    expect(finishBotWorktree(main.root, tree, main.env)).toMatchObject({ disposition: 'kept', keptReason: 'unmerged' });
    expect(git(tree.path, ['show', 'HEAD:leftout/a.txt']).trim()).toBe('A changed');
    expect(worktreePaths(main.root)).toContain(tree.path);
  });
});

// ───────────────────────────────────────────────────────────────────
// Tree at a given commit
// ───────────────────────────────────────────────────────────────────

/** Commit file changes on top of a parent without touching the checkout. Null deletes, and `link` writes a symlink. */
function commitOn(root: string, parent: string | null, files: Record<string, string | null | { link: string }>): string {
  const env = { ...isolatedEnv(), GIT_INDEX_FILE: join(tempDir('bots-index-'), 'index') };
  if (parent !== null) git(root, ['read-tree', parent], env);
  for (const [path, content] of Object.entries(files)) {
    if (content === null) {
      git(root, ['update-index', '--force-remove', path], env);
      continue;
    }
    const source = join(tempDir('bots-blob-'), 'blob');
    writeFileSync(source, typeof content === 'string' ? content : content.link);
    const blob = git(root, ['hash-object', '-w', source], env).trim();
    // Without this a file could not take the place of a folder, or the other way round.
    git(root, ['update-index', '--add', '--replace', '--cacheinfo', `${typeof content === 'string' ? '100644' : '120000'},${blob},${path}`], env);
  }
  const tree = git(root, ['write-tree'], env).trim();
  return git(root, ['commit-tree', tree, ...(parent === null ? [] : ['-p', parent]), '-m', 'pull request work'], env).trim();
}

function headOf(folder: string): string {
  return git(folder, ['rev-parse', 'HEAD']).trim();
}

function branchTip(main: MainCheckout, tree: Pick<BotWorktree, 'branch'>): string {
  return git(main.root, ['for-each-ref', '--format=%(objectname)', `refs/heads/${tree.branch}`]).trim();
}

/** A checkout, a pull request head ahead of it and a tree at that head. */
function treeAtCommit(files: Record<string, string> = { 'src.txt': 'pull request\n' }) {
  const main = mainCheckout();
  const commit = commitOn(main.root, headOf(main.root), files);
  return { main, commit, tree: made(main, { workCommit: commit }) };
}

describe('tree at a work commit', () => {
  it('starts at the commit on a new numbered branch, with the hooks of the checkout off', () => {
    const main = mainCheckout();
    const log = join(tempDir('bots-hook-'), 'ran');
    writeFileSync(join(main.root, '.git', 'hooks', 'post-checkout'), `#!/bin/sh\necho ran >> '${log}'\n`, { mode: 0o755 });
    const commit = commitOn(main.root, headOf(main.root), { 'src.txt': 'pull request\n' });

    const tree = made(main, { workCommit: commit });
    expect(headOf(tree.path)).toBe(commit);
    expect(tree).toMatchObject({ baseCommit: commit, workCommit: commit, branch: 'worktrees/001-bot-nightly' });
    expect(readFileSync(join(tree.path, 'src.txt'), 'utf8')).toBe('pull request\n');
    expect(tree.links).toEqual([join(tree.path, 'node_modules')]);
    expect(existsSync(log)).toBe(false);

    // A tree without the key starts at HEAD as before, and there the same hook does run.
    const plain = made(main);
    expect(headOf(plain.path)).toBe(headOf(main.root));
    expect(plain).not.toHaveProperty('workCommit');
    expect(existsSync(log)).toBe(true);
  });

  it('keeps the hooks off and the repository its own whatever git settings the caller carries', () => {
    const main = mainCheckout();
    const log = join(tempDir('bots-hook-'), 'ran');
    const hooks = tempDir('bots-hooks-');
    writeFileSync(join(hooks, 'post-checkout'), `#!/bin/sh\necho ran >> '${log}'\n`, { mode: 0o755 });
    const commit = commitOn(main.root, headOf(main.root), { 'src.txt': 'pull request\n' });
    const callers: NodeJS.ProcessEnv[] = [
      { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.hooksPath', GIT_CONFIG_VALUE_0: hooks },
      // What a hook started by `git -c core.hooksPath=...` finds in its environment.
      { GIT_CONFIG_PARAMETERS: `'core.hookspath'='${hooks}'` },
    ];
    for (const caller of callers) {
      const env = { ...main.env, ...caller, GIT_DIR: join(tempRepo(), '.git') };
      const tree = made(main, { workCommit: commit, env });
      expect(headOf(tree.path)).toBe(commit);
      expect(worktreePaths(main.root)).toContain(tree.path);
      expect(finishBotWorktree(main.root, tree, env)).toEqual({ disposition: 'removed', keptReason: null, detail: null });
    }
    expect(existsSync(log)).toBe(false);
  });

  it('refuses a commit that is absent, not a full id or without shared history, and never falls back to HEAD', () => {
    const main = mainCheckout();
    const head = headOf(main.root);
    const cases: Array<[string, string]> = [
      ['work-commit-missing', '1'.repeat(40)],
      ['work-commit-missing', head.slice(0, 12)],
      ['work-commit-missing', 'HEAD'],
      ['work-commit-unrelated', commitOn(main.root, null, { 'other.txt': 'other\n' })],
    ];
    for (const [reason, workCommit] of cases) {
      expect(createBotWorktree(main.input({ workCommit })), workCommit).toEqual({ ok: false, reason, detail: workCommit, kept: null });
    }
    expect(worktreePaths(main.root)).toEqual([main.root]);
    expect(git(main.root, ['branch', '--list', 'worktrees/*'])).toBe('');
  });

  it('refuses a branch that changes a file the coding CLI loads, and leaves no tree or branch', () => {
    const main = mainCheckout();
    const base = commitOn(main.root, headOf(main.root), { 'AGENTS.md': 'rules\n', '.claude/settings.json': '{}\n', 'docs/CLAUDE.md': 'docs rules\n' });
    git(main.root, ['reset', '-q', '--hard', base]);
    const listed: Array<[string, Record<string, string | null | { link: string }>]> = [
      ...INSTRUCTION_FILES.anyFolder.flatMap((name): Array<[string, Record<string, string>]> => [[name, { [name]: 'new\n' }], [`src/deep/${name}`, { [`src/deep/${name}`]: 'new\n' }]]),
      ...INSTRUCTION_FILES.fromRoot.map((entry): [string, Record<string, string>] => {
        const path = entry.endsWith('/') ? `${entry}planted` : entry;
        return [path, { [path]: 'new\n' }];
      }),
      ['agents.MD', { 'agents.MD': 'new\n' }],
      ['.Claude/Settings.json', { '.Claude/Settings.json': 'new\n' }],
      // A rename shows as the file that is gone.
      ['AGENTS.md', { 'AGENTS.md': null, 'docs/rules.txt': 'rules\n' }],
      ['docs/CLAUDE.md', { 'docs/CLAUDE.md': null }],
      ['AGENTS.md', { 'AGENTS.md': { link: 'README.md' } }],
      // A link in the place of a folder replaces everything under it.
      ['.codex', { '.codex': { link: 'pkgs' } }],
      ['.skilled', { '.skilled': { link: 'pkgs' } }],
    ];
    for (const [path, files] of listed) {
      const workCommit = commitOn(main.root, base, files);
      expect(createBotWorktree(main.input({ workCommit })), path).toEqual({ ok: false, reason: 'work-commit-instructions', detail: path, kept: null });
    }
    expect(worktreePaths(main.root)).toEqual([main.root]);
    expect(git(main.root, ['branch', '--list', 'worktrees/*'])).toBe('');
  });

  it('refuses a branch that changes what stands behind a linked instruction file, and leaves other links alone', () => {
    const main = mainCheckout();
    const base = commitOn(main.root, headOf(main.root), {
      'docs/rules.md': 'rules\n',
      'docs/chain.md': { link: 'rules.md' },
      'AGENTS.md': { link: 'docs/chain.md' },
      'conf/claude/settings.json': '{}\n',
      '.claude': { link: 'conf/claude' },
      'conf/codex.toml': 'x = 1\n',
      '.codex/config.toml': { link: '../conf/codex.toml' },
      'skills/one/SKILL.md': 'one\n',
      '.codex/skills': { link: '../skills' },
      'bots/fixer/AGENTS.md': { link: '../../notes.md' },
      'notes.md': 'notes\n',
    });
    git(main.root, ['reset', '-q', '--hard', base]);
    for (const [link, path] of [['AGENTS.md', 'docs/rules.md'], ['.claude', 'conf/claude/settings.json'], ['.codex/config.toml', 'conf/codex.toml']] as const) {
      const workCommit = commitOn(main.root, base, { [path]: 'steered\n' });
      expect(createBotWorktree(main.input({ workCommit })), path).toEqual({ ok: false, reason: 'work-commit-instructions', detail: link, kept: null });
    }
    // A linked folder of skills is the work itself in some repositories, so an edit there is no refusal.
    const workCommit = commitOn(main.root, base, { 'skills/one/SKILL.md': 'better\n', 'notes.md': 'more\n' });
    expect(headOf(made(main, { workCommit }).path)).toBe(workCommit);
  });

  it('takes a branch that edits only bots/, look-alike names or stands behind a changed base', () => {
    const main = mainCheckout();
    const start = headOf(main.root);
    const workCommit = commitOn(main.root, start, { 'bots/fixer/AGENTS.md': 'bot\n', 'docs/AGENTS.md.txt': 'text\n', 'src/.claude/note.txt': 'text\n' });
    // The base moved on and changed its own rules, which is no change of the branch.
    git(main.root, ['reset', '-q', '--hard', commitOn(main.root, start, { 'AGENTS.md': 'newer rules\n' })]);
    expect(headOf(made(main, { workCommit }).path)).toBe(workCommit);
  });

  it('removes a clean tree with its branch, which no merged check would allow, and keeps a changed one', () => {
    const { main, commit, tree } = treeAtCommit();
    expect(finishBotWorktree(main.root, tree, main.env)).toEqual({ disposition: 'removed', keptReason: null, detail: null });
    expect(existsSync(tree.path)).toBe(false);
    expect(branchTip(main, tree)).toBe('');

    const changed = made(main, { workCommit: commit });
    writeFileSync(join(changed.path, 'src.txt'), 'fixed\n');
    expect(finishBotWorktree(main.root, changed, main.env)).toEqual({ disposition: 'kept', keptReason: 'dirty', detail: 'src.txt' });
    expect(branchTip(main, changed)).toBe(commit);
  });
});

describe('release of a bot tree', () => {
  const REMOVED = { disposition: 'removed', keptReason: null, detail: null };

  it('removes a changed tree with its branch, leaves the linked folder whole and can be repeated', () => {
    const { main, tree } = treeAtCommit();
    writeFileSync(join(tree.path, 'src.txt'), 'fixed\n');
    writeFileSync(join(tree.path, 'new.txt'), 'new\n');

    expect(releaseBotWorktree(main.root, tree, main.env)).toEqual(REMOVED);
    expect(existsSync(tree.path)).toBe(false);
    expect(worktreePaths(main.root)).toEqual([main.root]);
    expect(branchTip(main, tree)).toBe('');
    expect(readFileSync(join(main.root, 'node_modules', 'beta', 'index.js'), 'utf8')).toBe('// beta\n');
    expect(releaseBotWorktree(main.root, tree, main.env)).toEqual(REMOVED);
  });

  it('finishes a release that was killed after the folder went or halfway through it', () => {
    const gone = treeAtCommit();
    rmSync(gone.tree.path, { recursive: true });
    expect(releaseBotWorktree(gone.main.root, gone.tree, gone.main.env)).toEqual(REMOVED);
    expect(worktreePaths(gone.main.root)).toEqual([gone.main.root]);
    expect(branchTip(gone.main, gone.tree)).toBe('');

    // Git deletes in folder order, so its own pointer file can go before the rest.
    const half = treeAtCommit();
    rmSync(join(half.tree.path, '.git'));
    expect(releaseBotWorktree(half.main.root, half.tree, half.main.env)).toEqual(REMOVED);
    expect(existsSync(half.tree.path)).toBe(false);
    expect(readdirSync(join(half.main.root, 'node_modules')).sort()).toEqual(['alpha', 'beta', 'gamma']);
  });

  it('keeps a branch that moved, and a folder git lists on another branch or not at all', () => {
    const moved = treeAtCommit();
    git(moved.tree.path, ['commit', '-q', '--no-verify', '--allow-empty', '-m', 'bot commit']);
    const tip = headOf(moved.tree.path);
    const released = releaseBotWorktree(moved.main.root, moved.tree, moved.main.env);
    expect(released).toMatchObject({ disposition: 'removed', keptReason: null, detail: expect.stringMatching(/^branch kept: /) });
    expect(existsSync(moved.tree.path)).toBe(false);
    expect(branchTip(moved.main, moved.tree)).toBe(tip);

    const other = treeAtCommit();
    git(other.tree.path, ['checkout', '-q', '-b', 'someone-else']);
    expect(releaseBotWorktree(other.main.root, other.tree, other.main.env)).toMatchObject({ disposition: 'kept', keptReason: 'not-registered' });
    expect(lstatSync(join(other.tree.path, 'node_modules')).isSymbolicLink()).toBe(true);
    expect(branchTip(other.main, other.tree)).toBe(other.commit);

    const unlisted = { ...other.tree, path: tempDir('bots-unlisted-') };
    expect(releaseBotWorktree(other.main.root, unlisted, other.main.env)).toMatchObject({ disposition: 'kept', keptReason: 'not-registered' });
    expect(existsSync(unlisted.path)).toBe(true);
  });

  it('never unlinks through a link the bot put in the place of a folder', () => {
    const main = mainCheckout();
    mkdirSync(join(main.root, 'node_modules', '@ws'));
    symlinkSync('../../pkgs/own', join(main.root, 'node_modules', '@ws', 'own'));
    const tree = made(main, { workCommit: commitOn(main.root, headOf(main.root), { 'src.txt': 'pull request\n' }) });
    rmSync(join(tree.path, 'node_modules'), { recursive: true });
    symlinkSync(join(main.root, 'node_modules'), join(tree.path, 'node_modules'));

    expect(releaseBotWorktree(main.root, tree, main.env)).toEqual(REMOVED);
    expect(lstatSync(join(main.root, 'node_modules', '@ws', 'own')).isSymbolicLink()).toBe(true);
    expect(readdirSync(join(main.root, 'node_modules')).sort()).toEqual(['@ws', 'alpha', 'beta', 'gamma']);
  });
});

// ───────────────────────────────────────────────────────────────────
// Runner integration
// ───────────────────────────────────────────────────────────────────

/** Run a bot in its own node process, which is itself the lease owner, so killing it kills the owner. */
function startChild(world: BotWorld, botId: string, request?: RunRequest) {
  const input = { checkoutRoot: world.checkoutRoot, skilledTree: world.skilledTree, botId, env: world.env, ...(request !== undefined ? { request } : {}) };
  return spawn(process.execPath, ['--import', 'tsx', CHILD, JSON.stringify(input)], { cwd: RUNTIME, env: world.env, stdio: 'ignore' });
}

/** The folder the stub executor ran in for one run. */
function stubCwd(world: BotWorld, runId: string): string {
  const receipt = stubReceipt(world, runId) as unknown as { cwd?: string } | null;
  return receipt?.cwd ?? '';
}

function receiptFor(world: BotWorld, count: number): string[] {
  const dir = join(world.home, 'stub-receipts');
  return existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith('.json')).map((name) => name.replace(/\.json$/, '')).slice(0, count) : [];
}

/** The queued request of a run whose tree starts at a commit. A queued run needs approved bots. */
function requestAt(workCommit: string): RunRequest {
  return { kind: 'queued', requestId: `rq-${workCommit.slice(0, 8)}`, source: 'factory', firedSlot: null, prompt: '', workCommit };
}

/** The record of a run, read back whole. */
function recordOf(world: BotWorld, runId: string | null): RunRecord {
  const read = readRunRecord(world.stateRoot, IDENTITY, runId as string);
  if (!read.ok) throw new Error(read.reason);
  return read.value.record;
}

describe('worktree runs through the runner', () => {
  it('dispatches inside the tree, records its path and branch, then removes the unchanged tree', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    const outcome = await runBot(world.input('worktree-posture', { senders: {} }));
    expect(outcome.kind).toBe('completed');
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
    if (!read.ok) throw new Error(read.reason);
    const { evidence, posture } = read.value.record;
    expect(posture.isolation).toBe('worktree');
    expect(evidence.branch).toMatch(/^worktrees\/\d{3}-bot-worktree-posture$/);
    expect(relative(world.checkoutRoot, evidence.worktreePath as string).startsWith('..')).toBe(true);
    expect(evidence.worktree).toMatchObject({ postureSource: 'definition', disposition: 'removed', keptReason: null });
    expect(stubCwd(world, outcome.runId as string)).toBe(evidence.worktreePath);
    expect(worktreePaths(world.checkoutRoot)).toEqual([world.checkoutRoot]);
  });

  it('refuses a worktree run whose base is not configured, before dispatch and with no tree', async () => {
    const world = botWorld();
    const outcome = await runBot(world.input('worktree-posture', { senders: {} }));
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'worktree-refused', detail: expect.stringContaining('worktree-base-unconfigured') });
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
    expect(read.ok && read.value.record.exit).toMatchObject({ reason: 'worktree-refused', class: 'operator' });
    expect(stubReceipt(world, outcome.runId as string)).toBeNull();
    expect(worktreePaths(world.checkoutRoot)).toEqual([world.checkoutRoot]);
  });

  it('never calls the numbering script for a definition with no isolation answer', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    writeBot(world, 'no-answer', '---\nid: no-answer\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\n---\nDo a thing.\n');
    const log = join(world.home, 'naming-calls.log');
    const outcome = await runBot(world.input('no-answer', {
      env: { ...world.env, NAMING_STUB_LOG: log },
      namingScript: RECORD_CALLS_STUB,
      senders: {},
    }));
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'posture-refused', detail: expect.stringContaining('isolation-undeclared') });
    expect(existsSync(log)).toBe(false);
  });

  it('finishes its fresh tree when a read-only OpenCode run is refused before any child starts', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    writeBot(world, 'oc-tree', '---\nid: oc-tree\ntrigger: {kind: manual}\nruntime: {kind: cli-opencode, model: opencode-go/deepseek-v4.1-flash}\nisolation: worktree\nsandbox: read-only\n---\nReview the notes.\n');
    // The resolver stub reads this from the child's working folder, so it is committed into the tree.
    writeFileSync(join(world.checkoutRoot, '.stub-opencode-agents.json'), JSON.stringify([
      { id: 'build', permissions: [{ action: '*', resource: '*', effect: 'deny' }, { action: 'read', resource: '*', effect: 'allow' }, { action: 'shell', resource: '*', effect: 'allow' }] },
    ]));
    git(world.checkoutRoot, ['add', '-A']);
    git(world.checkoutRoot, ['commit', '-q', '--no-verify', '-m', 'open agent']);
    const outcome = await runBot(world.input('oc-tree', { senders: {} }));
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'read-only-unconfined' });
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.evidence.worktree).toMatchObject({ disposition: 'removed', keptReason: null });
    expect(worktreePaths(world.checkoutRoot)).toEqual([world.checkoutRoot]);
  });

  it('ends a half-provisioned run before dispatch, as an environment refusal that keeps the tree', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    const outcome = await runBot(world.input('worktree-posture', { namingScript: HALF_PROVISIONED_STUB, senders: {} }));
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'worktree-setup-failed' });
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.exit).toMatchObject({ reason: 'worktree-setup-failed', class: 'environment' });
    expect(read.value.record.evidence.worktree).toMatchObject({ disposition: 'kept', keptReason: 'half-provisioned' });
    expect(existsSync(read.value.record.evidence.worktreePath as string)).toBe(true);
    expect(stubReceipt(world, outcome.runId as string)).toBeNull();
  });

  it('gives two concurrent worktree runs different numbers and keeps tree paths out of both lease keys', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    writeBot(world, 'worktree-slow-b', readFileSync(join(world.checkoutRoot, 'bots', 'worktree-slow', 'BOT.md'), 'utf8').replace('id: worktree-slow', 'id: worktree-slow-b'));
    const first = startChild(world, 'worktree-slow');
    const second = startChild(world, 'worktree-slow-b');
    const exits = [first, second].map((child) => new Promise<void>((done) => child.once('exit', () => done())));
    await waitFor(() => receiptFor(world, 2).length === 2, 40_000);
    const runIds = receiptFor(world, 2);
    const cwds = runIds.map((runId) => stubCwd(world, runId));
    for (const runId of runIds) {
      const pid = stubReceipt(world, runId)?.pid;
      if (pid !== undefined) orphans.push(pid);
    }
    const numbers = cwds.map((cwd) => /\/(\d{3})-bot-/.exec(cwd)?.[1]);
    expect(new Set(numbers).size).toBe(2);
    for (const bot of ['worktree-slow', 'worktree-slow-b']) {
      const key = leaseKey(IDENTITY, bot, null);
      for (const cwd of cwds) expect(key).not.toContain(cwd);
      const lock = readFileSync(leaseFile(world.stateRoot, IDENTITY, key), 'utf8');
      for (const cwd of cwds) expect(lock).not.toContain(cwd);
    }
    writeFileSync(join(world.home, 'fast-flag'), '');
    await Promise.all(exits);
  }, 90_000);

  it('keeps the tree of a run killed mid-edit, and its record names it kept as dirty', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    const child = startChild(world, 'worktree-slow');
    orphans.push(child.pid as number);
    await waitFor(() => receiptFor(world, 1).length === 1, 40_000);
    const runId = receiptFor(world, 1)[0] as string;
    const stub = stubReceipt(world, runId);
    if (stub?.pid !== undefined) orphans.push(stub.pid);
    const tree = stubCwd(world, runId);
    // The bot is mid-edit: a half-written file sits in its tree.
    writeFileSync(join(tree, 'half-written.md'), 'draft\n');

    const exited = new Promise<void>((done) => child.once('exit', () => done()));
    child.kill('SIGKILL');
    await exited;
    expect(worktreePaths(world.checkoutRoot)).toContain(tree);
    // The killed run's executor child still works in its own group and would keep the bot busy, so it is ended first.
    if (stub?.pid !== undefined) {
      try {
        process.kill(-stub.pid, 'SIGKILL');
      } catch {
        // Already gone.
      }
      await waitFor(() => {
        try {
          process.kill(-(stub.pid as number), 0);
          return false;
        } catch {
          return true;
        }
      });
    }

    writeFileSync(join(world.home, 'fast-flag'), '');
    const next = await runBot(world.input('worktree-slow', { senders: {} }));
    expect(next.kind).toBe('completed');
    const killed = readRunRecord(world.stateRoot, IDENTITY, runId);
    if (!killed.ok) throw new Error(killed.reason);
    expect(killed.value.record.exit).toMatchObject({ reason: 'unknown', class: 'environment' });
    expect(killed.value.record.evidence.worktreePath).toBe(tree);
    expect(killed.value.record.evidence.worktree).toMatchObject({ disposition: 'kept', keptReason: 'dirty' });
    expect(existsSync(join(tree, 'half-written.md'))).toBe(true);
    expect(worktreePaths(world.checkoutRoot)).toContain(tree);
    expect(readdirSync(identityStatePaths(world.stateRoot, IDENTITY).leases)).toEqual([]);
  }, 90_000);

  it('left-out: a killed run that changed a left-out file keeps its lean tree', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    mkdirSync(join(world.checkoutRoot, 'leftout'), { recursive: true });
    writeFileSync(join(world.checkoutRoot, 'leftout', 'a.txt'), 'A\n');
    writeFileSync(join(world.checkoutRoot, 'leftout', 'b.txt'), 'B\n');
    writeConfig(world.checkoutRoot, { identity: IDENTITY, worktreeLeaveOut: ['leftout/**'] });
    commitAll(world.checkoutRoot);

    const child = startChild(world, 'worktree-slow');
    orphans.push(child.pid as number);
    await waitFor(() => receiptFor(world, 1).length === 1, 40_000);
    const runId = receiptFor(world, 1)[0] as string;
    const stub = stubReceipt(world, runId);
    if (stub?.pid !== undefined) orphans.push(stub.pid);
    const tree = stubCwd(world, runId);
    // The lean copy holds no left-out file until the bot writes one.
    expect(existsSync(join(tree, 'leftout', 'a.txt'))).toBe(false);
    mkdirSync(join(tree, 'leftout'), { recursive: true });
    writeFileSync(join(tree, 'leftout', 'a.txt'), 'bot change\n');

    const exited = new Promise<void>((done) => child.once('exit', () => done()));
    child.kill('SIGKILL');
    await exited;
    if (stub?.pid !== undefined) {
      try {
        process.kill(-stub.pid, 'SIGKILL');
      } catch {
        // Already gone.
      }
      await waitFor(() => {
        try {
          process.kill(-(stub.pid as number), 0);
          return false;
        } catch {
          return true;
        }
      });
    }

    writeFileSync(join(world.home, 'fast-flag'), '');
    const next = await runBot(world.input('worktree-slow', { senders: {} }));
    expect(next.kind).toBe('completed');
    const killed = readRunRecord(world.stateRoot, IDENTITY, runId);
    if (!killed.ok) throw new Error(killed.reason);
    expect(killed.value.record.exit).toMatchObject({ reason: 'unknown', class: 'environment' });
    expect(killed.value.record.evidence.worktreePath).toBe(tree);
    expect(killed.value.record.evidence.worktree).toMatchObject({ disposition: 'kept', keptReason: 'dirty' });
    expect(worktreePaths(world.checkoutRoot)).toContain(tree);
    // The sweep cleared the mark of the file that stands on disk, so plain git shows the change.
    expect(git(tree, ['status', '--porcelain'])).toContain(join('leftout', 'a.txt'));
    expect(git(tree, ['status', '--porcelain'])).not.toContain(join('leftout', 'b.txt'));
  }, 90_000);

  it('left-out: the child of a run sees its change to a left-out file with plain git status', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    mkdirSync(join(world.checkoutRoot, 'leftout'), { recursive: true });
    writeFileSync(join(world.checkoutRoot, 'leftout', 'a.txt'), 'A\n');
    writeConfig(world.checkoutRoot, { identity: IDENTITY, worktreeLeaveOut: ['leftout/**'] });
    commitAll(world.checkoutRoot);
    writeBot(
      world,
      'left-out-status',
      '---\nid: left-out-status\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: worktree\n---\nChange the left-out file.\nSTUB:write=leftout/a.txt|bot change\nSTUB:git-status=git-status.txt\n',
    );
    const outcome = await runBot(world.input('left-out-status', { senders: {} }));
    expect(outcome.kind, JSON.stringify(outcome)).toBe('completed');
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
    if (!read.ok) throw new Error(read.reason);
    const tree = read.value.record.evidence.worktreePath as string;
    expect(read.value.record.evidence.worktree).toMatchObject({ disposition: 'kept', keptReason: 'dirty' });
    // The stub ran plain git status in the lean copy and saw the file it had just written.
    expect(readFileSync(join(tree, 'git-status.txt'), 'utf8')).toContain(join('leftout', 'a.txt'));
    const receipt = stubReceipt(world, outcome.runId as string);
    expect(receipt?.env.GIT_CONFIG_COUNT).toBe('1');
    expect(receipt?.env.GIT_CONFIG_KEY_0).toBe('core.sparseCheckout');
    expect(receipt?.env.GIT_CONFIG_VALUE_0).toBe('true');
    expect(receipt?.env.GIT_CONFIG_PARAMETERS).toBeUndefined();
  }, 90_000);

  it('left-out: a parked run shows its change to a left-out file to plain git while it waits', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    mkdirSync(join(world.checkoutRoot, 'leftout'), { recursive: true });
    writeFileSync(join(world.checkoutRoot, 'leftout', 'a.txt'), 'A\n');
    writeFileSync(join(world.checkoutRoot, 'leftout', 'b.txt'), 'B\n');
    writeConfig(world.checkoutRoot, { identity: IDENTITY, worktreeLeaveOut: ['leftout/**'] });
    commitAll(world.checkoutRoot);
    writeBot(
      world,
      'left-out-park',
      '---\nid: left-out-park\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: worktree\n---\nChange the left-out file and ask.\nSTUB:write=leftout/a.txt|bot change\nSTUB:decide=Keep it?\n',
    );
    const parked = await runBot(world.input('left-out-park', { senders: {} }));
    expect(parked.kind, JSON.stringify(parked)).toBe('awaiting-decision');
    const read = readRunRecord(world.stateRoot, IDENTITY, parked.runId as string);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.evidence.worktree).toMatchObject({ disposition: 'kept', keptReason: 'awaiting-decision' });
    const tree = read.value.record.evidence.worktreePath as string;
    expect(existsSync(join(tree, 'leftout', 'a.txt'))).toBe(true);
    expect(readFileSync(join(tree, 'leftout', 'a.txt'), 'utf8')).toBe('bot change\n');
    expect(read.value.record.evidence.worktree?.detail).not.toContain('not cleared');
    // The mark of the present file was cleared before the kept record was written.
    expect(git(tree, ['ls-files', '-v', '--', 'leftout/a.txt'])).not.toMatch(/^S /m);
    expect(git(tree, ['status', '--porcelain'])).toContain(join('leftout', 'a.txt'));
    expect(git(tree, ['status', '--porcelain'])).not.toContain(join('leftout', 'b.txt'));
  }, 90_000);

  it('keeps the work commit in the record of a run that was killed', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    approveBots(world);
    const commit = commitOn(world.checkoutRoot, headOf(world.checkoutRoot), { 'src.txt': 'pull request\n' });
    const child = startChild(world, 'worktree-slow', requestAt(commit));
    orphans.push(child.pid as number);
    await waitFor(() => receiptFor(world, 1).length === 1, 40_000);
    const runId = receiptFor(world, 1)[0] as string;
    const stubPid = stubReceipt(world, runId)?.pid as number;
    orphans.push(stubPid);
    const tree = stubCwd(world, runId);
    expect(headOf(tree)).toBe(commit);

    const exited = new Promise<void>((done) => child.once('exit', () => done()));
    child.kill('SIGKILL');
    await exited;
    // Its executor child still works in its own group and would keep the bot busy.
    process.kill(-stubPid, 'SIGKILL');
    await waitFor(() => {
      try {
        process.kill(-stubPid, 0);
        return false;
      } catch {
        return true;
      }
    });

    writeFileSync(join(world.home, 'fast-flag'), '');
    expect((await runBot(world.input('worktree-slow', { senders: {} }))).kind).toBe('completed');
    const { evidence } = recordOf(world, runId);
    expect(evidence.worktreePath).toBe(tree);
    // The runner's own connector config is still in the tree, because a killed run never puts it back.
    expect(evidence.worktree).toMatchObject({ disposition: 'kept', keptReason: 'dirty', workCommit: commit, baseCommit: commit });
  }, 90_000);
});

describe('a run at a work commit takes nothing from the branch', () => {
  const BOT = '---\nid: fixer\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: worktree\n---\nFix the notes.\n';

  /** What the run was given and allowed, with the four values that differ from run to run replaced. */
  function givenTo(world: BotWorld, runId: string) {
    const { identity, posture, evidence } = recordOf(world, runId);
    const receipt = stubReceipt(world, runId) as unknown as { argv: string[]; prompt: string };
    const plain = (text: string) => text
      .replaceAll(evidence.worktreePath as string, '<tree>')
      .replaceAll(evidence.branch as string, '<branch>')
      .replaceAll(runId, '<run>')
      .replace(new RegExp(`${RUN_END_PREFIX}\\S+`), `${RUN_END_PREFIX}<end>`);
    return {
      definitionDigest: identity.definitionDigest,
      approvalKey: identity.approvalKey,
      posture,
      argv: receipt.argv.map(plain),
      prompt: plain(receipt.prompt),
    };
  }

  it('starts equal runs at a work commit that edits bots/, and refuses one that edits the root AGENTS.md', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    writeBot(world, 'fixer', BOT);
    writeFileSync(join(world.checkoutRoot, 'bots', 'fixer', 'AGENTS.md'), 'RULES-OF-THE-CHECKOUT\n');
    writeFileSync(join(world.checkoutRoot, 'src.txt'), 'base\n');
    commitAll(world.checkoutRoot);
    approveBots(world);
    const base = headOf(world.checkoutRoot);
    const runAt = (files: Record<string, string>) => runBot(world.input('fixer', {
      senders: {},
      request: requestAt(commitOn(world.checkoutRoot, base, { 'src.txt': 'pull request\n', ...files })),
    }));
    const completedAt = async (files: Record<string, string>) => {
      const outcome = await runAt(files);
      expect(outcome.kind, JSON.stringify(outcome)).toBe('completed');
      return givenTo(world, outcome.runId as string);
    };

    const control = await completedAt({});
    expect(control.prompt).toContain('RULES-OF-THE-CHECKOUT');
    expect(control.argv).toEqual(expect.arrayContaining(['--ignore-rules', '--ignore-user-config', 'web_search="disabled"']));
    const planted = BOT.replace('---\nFix', 'sandbox: read-only\n---\nPLANTED');
    expect(await completedAt({ 'bots/fixer/BOT.md': planted, 'bots/fixer/AGENTS.md': 'PLANTED-RULES\n' })).toEqual(control);
    expect(await completedAt({ 'bots/config.json': JSON.stringify({ identity: 'planted/repo', defaultIsolation: 'shared' }) })).toEqual(control);
    expect(await completedAt({ 'bots/config.json': JSON.stringify({ identity: IDENTITY, plantedKey: true }) })).toEqual(control);

    const started = stubRunCount(world);
    expect(await runAt({ 'AGENTS.md': 'PLANTED\n' })).toMatchObject({ kind: 'refused', cause: 'worktree-refused', detail: 'work-commit-instructions: AGENTS.md' });
    expect(stubRunCount(world)).toBe(started);
    expect(worktreePaths(world.checkoutRoot)).toEqual([world.checkoutRoot]);
    expect(git(world.checkoutRoot, ['branch', '--list', 'worktrees/*'])).toBe('');

    // The same edit in the checkout itself does change the run, so the equal results above say something.
    writeBot(world, 'fixer', planted);
    approveBots(world);
    const edited = await completedAt({});
    expect(edited.definitionDigest).not.toBe(control.definitionDigest);
    expect(edited.approvalKey).not.toBe(control.approvalKey);
    expect(edited.posture).not.toEqual(control.posture);
    expect(edited.argv).not.toEqual(control.argv);
    expect(edited.prompt).not.toBe(control.prompt);
  }, 120_000);
});

describe('a parked worktree run and its resume', () => {
  const VIBE_TREE_BOT = '---\nid: vibe-tree\ntrigger: {kind: manual}\nruntime: {kind: cli-mistral-vibe, model: deepseek-flash}\nisolation: worktree\nsandbox: read-only\n---\nReview the notes and ask before deleting any.\nSTUB:decide=Delete the stale notes?\n';
  const PARK_EDIT_BOT = '---\nid: park-edit\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: worktree\n---\nEdit the notes and ask before keeping them.\nSTUB:park-edit=parked.md\n';

  /** Park a worktree bot, answer its item, and run the resume. `request` starts the first run, and `beforeResume` sees its record. */
  async function parkAnswerResume(world: BotWorld, botId: string, request?: RunRequest, beforeResume?: (parkedRunId: string) => void) {
    const parked = await runBot(world.input(botId, { senders: {}, ...(request !== undefined ? { request } : {}) }));
    if (parked.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${parked.kind}`);
    const item = readNeedsYouItem(world.stateRoot, IDENTITY, parked.itemId);
    if (!item.ok) throw new Error(item.reason);
    writeNeedsYouItem(world.stateRoot, answeredAs(item.value, 'keep it'));
    const parkedRecord = readRunRecord(world.stateRoot, IDENTITY, parked.runId);
    if (!parkedRecord.ok) throw new Error(parkedRecord.reason);
    beforeResume?.(parked.runId);
    const resumed = await runBot(world.input(botId, { senders: {}, request: { kind: 'resume', requestId: 'rq-resume', itemId: parked.itemId } }));
    return { parked, parkedRecord: parkedRecord.value.record, resumed };
  }

  it('resumes in the parked tree, where the parked edit still is', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    writeBot(world, 'park-edit', PARK_EDIT_BOT);
    const { parked, parkedRecord, resumed } = await parkAnswerResume(world, 'park-edit');
    const tree = parkedRecord.evidence.worktreePath as string;
    expect(existsSync(join(tree, 'parked.md'))).toBe(true);

    expect(resumed.kind, JSON.stringify(resumed)).toBe('completed');
    expect(stubCwd(world, resumed.runId as string)).toBe(tree);
    expect(parkedRecord.evidence.worktree).toMatchObject({ disposition: 'kept', keptReason: 'awaiting-decision' });
    expect(readFileSync(join(tree, 'parked.md.resumed'), 'utf8')).toBe('continued\n');
    const record = readRunRecord(world.stateRoot, IDENTITY, resumed.runId as string);
    if (!record.ok) throw new Error(record.reason);
    expect(record.value.record.request.resumedItemId).toBe(parked.itemId);
    expect(record.value.record.evidence.worktreePath).toBe(tree);
    expect(record.value.record.evidence.branch).toBe(parkedRecord.evidence.branch);
    // The resume ends the tree by the normal rules: the bot's edits keep it.
    expect(record.value.record.evidence.worktree).toMatchObject({ disposition: 'kept', keptReason: 'dirty' });
    expect(worktreePaths(world.checkoutRoot)).toEqual([world.checkoutRoot, tree]);
  }, 90_000);

  it('resumes in the parked tree of a work commit, and records the same commit', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    writeBot(world, 'park-edit', PARK_EDIT_BOT);
    approveBots(world);
    const commit = commitOn(world.checkoutRoot, headOf(world.checkoutRoot), { 'src.txt': 'pull request\n' });
    const { parkedRecord, resumed } = await parkAnswerResume(world, 'park-edit', requestAt(commit));
    const tree = parkedRecord.evidence.worktreePath as string;
    expect(parkedRecord.evidence.worktree).toMatchObject({ disposition: 'kept', keptReason: 'awaiting-decision', workCommit: commit });
    expect(resumed.kind, JSON.stringify(resumed)).toBe('completed');
    expect(headOf(tree)).toBe(commit);
    expect(readFileSync(join(tree, 'parked.md.resumed'), 'utf8')).toBe('continued\n');
    const { evidence } = recordOf(world, resumed.runId);
    expect(evidence.worktreePath).toBe(tree);
    expect(evidence.worktree).toMatchObject({ disposition: 'kept', keptReason: 'dirty', workCommit: commit, baseCommit: commit });
  }, 90_000);

  it('removes the tree of a work commit with its branch when the resume changed nothing', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    writeBot(world, 'park-ask', PARK_EDIT_BOT.replace('id: park-edit', 'id: park-ask').replace('STUB:park-edit=parked.md', 'STUB:decide=Go on?\nSTUB:last=nothing to do'));
    approveBots(world);
    const commit = commitOn(world.checkoutRoot, headOf(world.checkoutRoot), { 'src.txt': 'pull request\n' });
    const { resumed } = await parkAnswerResume(world, 'park-ask', requestAt(commit));
    expect(resumed.kind, JSON.stringify(resumed)).toBe('completed');
    expect(recordOf(world, resumed.runId).evidence.worktree).toMatchObject({ disposition: 'removed', workCommit: commit });
    expect(worktreePaths(world.checkoutRoot)).toEqual([world.checkoutRoot]);
    expect(git(world.checkoutRoot, ['branch', '--list', 'worktrees/*'])).toBe('');
  }, 90_000);

  it('resumes from a record that names no work commit as it did before the field', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    writeBot(world, 'park-edit', PARK_EDIT_BOT);
    approveBots(world);
    const commit = commitOn(world.checkoutRoot, headOf(world.checkoutRoot), { 'src.txt': 'pull request\n' });
    const { parkedRecord, resumed } = await parkAnswerResume(world, 'park-edit', requestAt(commit), (runId) => {
      const file = recordFile(world.stateRoot, IDENTITY, runId);
      const stored = JSON.parse(readFileSync(file, 'utf8')) as RunRecord;
      delete stored.evidence.worktree?.workCommit;
      writeFileSync(file, JSON.stringify(stored));
    });
    expect(resumed.kind, JSON.stringify(resumed)).toBe('completed');
    const { evidence } = recordOf(world, resumed.runId);
    expect(evidence.worktreePath).toBe(parkedRecord.evidence.worktreePath);
    expect(evidence.worktree).toMatchObject({ disposition: 'kept', keptReason: 'dirty', baseCommit: commit });
    expect(evidence.worktree).not.toHaveProperty('workCommit');
  }, 90_000);

  it('refuses a resume whose parked tree is gone, and never makes a fresh one', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    writeBot(world, 'park-edit', PARK_EDIT_BOT);
    const parked = await runBot(world.input('park-edit', { senders: {} }));
    if (parked.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${parked.kind}`);
    const parkedRecord = readRunRecord(world.stateRoot, IDENTITY, parked.runId);
    if (!parkedRecord.ok) throw new Error(parkedRecord.reason);
    const tree = parkedRecord.value.record.evidence.worktreePath as string;
    git(world.checkoutRoot, ['worktree', 'remove', '--force', tree]);
    const item = readNeedsYouItem(world.stateRoot, IDENTITY, parked.itemId);
    if (!item.ok) throw new Error(item.reason);
    writeNeedsYouItem(world.stateRoot, answeredAs(item.value, 'keep it'));

    const resumed = await runBot(world.input('park-edit', { senders: {}, request: { kind: 'resume', requestId: 'rq-resume', itemId: parked.itemId } }));
    expect(resumed).toMatchObject({ kind: 'refused', cause: 'parked-worktree-missing', itemId: parked.itemId });
    expect(resumed.kind === 'refused' && resumed.detail).toContain(tree);
    const record = readRunRecord(world.stateRoot, IDENTITY, resumed.runId as string);
    expect(record.ok && record.value.record.exit).toMatchObject({ reason: 'parked-worktree-missing', class: 'operator' });
    expect(stubReceipt(world, resumed.runId as string)).toBeNull();
    expect(worktreePaths(world.checkoutRoot)).toEqual([world.checkoutRoot]);
  }, 90_000);

  it('hands a Vibe child the parked tree as its checkout, and a second question keeps that same tree', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    writeBot(world, 'vibe-tree', VIBE_TREE_BOT);
    const { parked, parkedRecord, resumed } = await parkAnswerResume(world, 'vibe-tree');
    const tree = parkedRecord.evidence.worktreePath as string;
    expect(parkedRecord.evidence.worktree).toMatchObject({ disposition: 'kept', keptReason: 'awaiting-decision' });
    const second = readRunRecord(world.stateRoot, IDENTITY, resumed.runId as string);
    if (!second.ok) throw new Error(second.reason);

    // The child starts in its lineage folder, so the prompt line is the only way it finds the tree it runs in.
    const prompt = stubReceipt(world, resumed.runId as string)?.prompt ?? '';
    expect(prompt).toContain(checkoutLine(second.value.record.evidence.worktreePath as string));
    expect(prompt.match(/The repository checkout is /g)).toHaveLength(1);

    // The resumed child asked again: the tree waits for that answer too.
    expect(resumed).toMatchObject({ kind: 'awaiting-decision' });
    expect(second.value.record.request.resumedItemId).toBe(parked.itemId);
    expect(second.value.record.evidence.worktreePath).toBe(tree);
    expect(second.value.record.evidence.worktree).toMatchObject({ disposition: 'kept', keptReason: 'awaiting-decision' });
    expect(worktreePaths(world.checkoutRoot)).toEqual([world.checkoutRoot, tree]);
  }, 90_000);

  it('refuses a Vibe resume whose parked prompt names another checkout, and leaves the parked tree kept', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    writeBot(world, 'vibe-tree', VIBE_TREE_BOT);
    const parked = await runBot(world.input('vibe-tree', { senders: {} }));
    if (parked.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${parked.kind}`);
    const parkedRecord = readRunRecord(world.stateRoot, IDENTITY, parked.runId);
    if (!parkedRecord.ok) throw new Error(parkedRecord.reason);
    const tree = parkedRecord.value.record.evidence.worktreePath as string;
    const item = readNeedsYouItem(world.stateRoot, IDENTITY, parked.itemId);
    if (!item.ok) throw new Error(item.reason);
    // A stored prompt that names some other folder must never reach the child.
    const stale = item.value.prompt.replace(checkoutLine(tree), checkoutLine(join(tempDir('bots-elsewhere-'), 'old-tree')));
    expect(stale).not.toBe(item.value.prompt);
    // The resume is built from the first prompt of the chain, which on a first question is the parked one.
    expect(item.value.basePrompt).toBe(item.value.prompt);
    const written = writeNeedsYouItem(world.stateRoot, answeredAs(item.value, 'keep them', { prompt: stale, basePrompt: stale }));
    if (!written.ok) throw new Error(written.reason);

    const resumed = await runBot(world.input('vibe-tree', { senders: {}, request: { kind: 'resume', requestId: 'rq-resume', itemId: parked.itemId } }));
    expect(resumed).toMatchObject({ kind: 'refused', cause: 'resume-item-invalid', itemId: parked.itemId });
    const record = readRunRecord(world.stateRoot, IDENTITY, resumed.runId as string);
    if (!record.ok) throw new Error(record.reason);
    expect(record.value.record.evidence.worktree ?? null).toBeNull();
    expect(stubReceipt(world, resumed.runId as string)).toBeNull();
    expect(worktreePaths(world.checkoutRoot)).toEqual([world.checkoutRoot, tree]);
  }, 90_000);

  it('refuses a resume whose bot became a worktree bot after it parked in the checkout', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    const parked = await runBot(world.input('needs-decision', { senders: {} }));
    if (parked.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${parked.kind}`);
    const definition = join(world.checkoutRoot, 'bots', 'needs-decision', 'BOT.md');
    writeFileSync(definition, readFileSync(definition, 'utf8').replace('isolation: shared', 'isolation: worktree'));
    // The operator approved the new posture, so the resume reaches the posture check rather than the drift gate.
    approveBots(world);
    syncParkedApproval(world, parked.runId);
    const item = readNeedsYouItem(world.stateRoot, IDENTITY, parked.itemId);
    if (!item.ok) throw new Error(item.reason);
    writeNeedsYouItem(world.stateRoot, answeredAs(item.value, 'merge'));

    const resumed = await runBot(world.input('needs-decision', { senders: {}, request: { kind: 'resume', requestId: 'rq-resume', itemId: parked.itemId } }));
    expect(resumed).toMatchObject({ kind: 'refused', cause: 'resume-posture-changed' });
    const record = readRunRecord(world.stateRoot, IDENTITY, resumed.runId as string);
    expect(record.ok && record.value.record.exit).toMatchObject({ reason: 'resume-posture-changed', class: 'author' });
    expect(stubReceipt(world, resumed.runId as string)).toBeNull();
    expect(worktreePaths(world.checkoutRoot)).toEqual([world.checkoutRoot]);
  }, 90_000);

  it('refuses a resume after a person gave the parked bot delivery by pull request or a cloud delegate', async () => {
    // Each case parks the bot with a question, then a person edits its definition for more power and
    // approves the edit anew, as bots enable does. With the new power fully in force, only the
    // approval the parked run ran under can still stop the resume.
    const cases: Array<[string, (world: BotWorld) => void]> = [
      ['delivery by pull request', (world) => {
        const path = join(world.checkoutRoot, 'bots', 'park-edit', 'BOT.md');
        const before = readFileSync(path, 'utf8');
        const edited = before.replace('isolation: worktree\n', 'isolation: worktree\ndeliver: pull-request\nbase: main\n');
        expect(edited).not.toBe(before);
        writeFileSync(path, edited);
      }],
      ['a cloud delegate', (world) => {
        const path = join(world.checkoutRoot, 'bots', 'park-edit', 'BOT.md');
        const before = readFileSync(path, 'utf8');
        const edited = before.replace('isolation: worktree\n', 'isolation: worktree\ndelegate: codex-cloud\n');
        expect(edited).not.toBe(before);
        writeFileSync(path, edited);
        // A delegate runs only with its switch on, so the person turns it on beside the definition.
        writeFileSync(join(world.checkoutRoot, 'bots', 'config.json'), JSON.stringify({ identity: IDENTITY, delegate: { enabled: true } }));
      }],
    ];
    for (const [name, givePower] of cases) {
      const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
      writeBot(world, 'park-edit', PARK_EDIT_BOT);
      let started = -1;
      const { parked, parkedRecord, resumed } = await parkAnswerResume(world, 'park-edit', undefined, () => {
        givePower(world);
        approveBots(world);
        started = stubRunCount(world);
      });
      const tree = parkedRecord.evidence.worktreePath as string;
      expect(resumed, name).toMatchObject({ kind: 'refused', cause: 'item-withdrawn', detail: 'approval-changed', itemId: parked.itemId });
      const refused = readRunRecord(world.stateRoot, IDENTITY, resumed.runId as string);
      expect(refused.ok && refused.value.record.exit, name).toMatchObject({ reason: 'item-withdrawn', class: null, refusal: { cause: 'item-withdrawn', detail: 'approval-changed' } });
      // No model command starts for the refused resume.
      expect(stubRunCount(world), name).toBe(started);
      expect(stubReceipt(world, resumed.runId as string), name).toBeNull();
      // The parked work stays in its tree, still waiting under the approval it ran under.
      expect(existsSync(tree), name).toBe(true);
      expect(worktreePaths(world.checkoutRoot), name).toEqual([world.checkoutRoot, tree]);
      const kept = readRunRecord(world.stateRoot, IDENTITY, parked.runId as string);
      expect(kept.ok && kept.value.record.evidence.worktree, name).toMatchObject({ disposition: 'kept', keptReason: 'awaiting-decision' });
    }
  }, 180_000);
});

// ───────────────────────────────────────────────────────────────────
// Working place
// ───────────────────────────────────────────────────────────────────

describe('working place line', () => {
  it('worktree run', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    const outcome = await runBot(world.input('worktree-posture', { senders: {} }));
    expect(outcome.kind).toBe('completed');
    const runId = outcome.runId as string;
    const record = JSON.parse(readFileSync(recordFile(world.stateRoot, IDENTITY, runId), 'utf8')) as RunRecord;
    const { evidence } = record;
    expect(typeof evidence.worktreePath).toBe('string');
    expect(evidence.branch).toMatch(/^worktrees\/\d{3}-bot-worktree-posture$/);

    // The line is built from the record's own values, so the prompt and the record cannot disagree.
    const line = workingPlaceLine({ path: evidence.worktreePath as string, branch: evidence.branch, runFolder: evidence.runFolder });
    const prompt = stubReceipt(world, runId)?.prompt ?? '';
    expect(prompt.split('\n').filter((entry) => entry.startsWith(WORKING_PLACE_PREFIX))).toEqual([line]);
    // The child started in the directory the line names.
    expect(stubCwd(world, runId)).toBe(evidence.worktreePath);
  });
});

describe('working place', () => {
  it('refusal keeps the tree', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('bots-wt-base-') });
    const outcome = await runBot(world.input('worktree-posture', { namingScript: HALF_PROVISIONED_STUB, senders: {} }));
    expect(outcome).toMatchObject({ kind: 'refused', cause: 'worktree-setup-failed' });
    const runId = outcome.runId as string;
    const record = JSON.parse(readFileSync(recordFile(world.stateRoot, IDENTITY, runId), 'utf8')) as RunRecord;
    const { evidence } = record;
    // A refusal at the isolation step still records the tree it kept and the branch it is on.
    expect(typeof evidence.worktreePath).toBe('string');
    expect(existsSync(evidence.worktreePath as string)).toBe(true);
    expect(evidence.branch).toMatch(/^worktrees\/\d{3}-bot-/);
    expect(stubReceipt(world, runId)).toBeNull();
  });
});
