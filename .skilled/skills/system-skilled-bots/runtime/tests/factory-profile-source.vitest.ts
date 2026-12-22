// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Profile Source Tests
// ───────────────────────────────────────────────────────────────────
//
// Where the profile comes from: the settings file in the HEAD commit of the
// factory's clone, the older file in the state folder, and what holds when
// both or none of them exist. Every folder is a temporary one.

import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { loadProfile, readCommittedProfile } from '../factory/profile.js';
import { makeFactoryWorld, worldGit, writeFiles } from './support/factory-support.js';
import { cleanupTemp, isolatedEnv, REAL_CHECKOUT, tempDir, tempRepo, writeConfig } from './support.js';

import type { FactoryWorld } from './support/factory-support.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const SCRIPTS = resolve(REAL_CHECKOUT, '.skilled', 'skills', 'system-skilled-bots', 'scripts');
const FILE = 'bots/factory.json';

type Json = Record<string, unknown>;

afterEach(cleanupTemp);

/** The settings every world starts with, as a person would commit them. */
function settings(fields: Json = {}): Json {
  return {
    version: 1,
    repository: { host: 'github.com', owner: 'acme', name: 'widgets' },
    base: 'main',
    commands: { test: 'npm test' },
    trackers: [],
    allowedPaths: ['src/'],
    bots: { 'factory-fix': { rule: 'fix' }, 'factory-ticket': { rule: 'ticket' } },
    identity: { appId: 4242, installationId: 77, keySecret: 'github-app-key' },
    ...fields,
  };
}

interface Source {
  world: FactoryWorld;
  /** A person's checkout, apart from the factory's clone. */
  checkout: string;
  clone: string;
}

/**
 * A world whose clone has the settings file in its HEAD commit.
 *
 * @param committed - The file, as JSON or as text.
 * @param old - Whether the profile of the state folder stays. It equals `settings()`.
 */
function source(committed: Json | string, old: 'with-old' | 'without-old' = 'without-old'): Source {
  const world = makeFactoryWorld();
  const { clone } = world.loaded.profile;
  writeFiles(clone, { [FILE]: typeof committed === 'string' ? committed : JSON.stringify(committed) });
  worldGit(world, clone, 'add', '-A');
  worldGit(world, clone, 'commit', '-q', '-m', 'chore: settings');
  if (old === 'without-old') rmSync(world.loaded.paths.profile);
  return { world, checkout: tempRepo('https://github.com/acme/widgets.git'), clone };
}

const load = ({ world, checkout }: Source): ReturnType<typeof loadProfile> => loadProfile(checkout, world.env);

function run(script: string, args: string[], env: NodeJS.ProcessEnv): { code: number | null; out: string; err: string } {
  const child = spawnSync(process.execPath, [join(SCRIPTS, script), ...args], { env, encoding: 'utf8', timeout: 60_000 });
  return { code: child.status, out: child.stdout, err: child.stderr };
}

// ───────────────────────────────────────────────────────────────────
// 2. THE COMMITTED FILE
// ───────────────────────────────────────────────────────────────────

describe('committed file', () => {
  it('is read from the HEAD commit and not from the working files', () => {
    const at = source(settings({ base: 'merged' }));
    writeFiles(at.clone, { [FILE]: JSON.stringify(settings({ base: 'edited' })) });
    worldGit(at.world, at.clone, 'add', '-A');
    const shown = run('factory.cjs', ['check', '--repo', at.checkout], at.world.env);
    expect(shown).toMatchObject({ code: 0, err: '' });
    expect(shown.out).toContain('base: merged\n');
    expect(shown.out).toContain(`clone: ${at.clone}\n`);
  });

  it.each<[Json, string, string]>([
    [{ limits: { runsPerDay: 0 } }, 'field-invalid', 'limits.runsPerDay'],
    [{ limits: { runs: 1 } }, 'unknown-key', 'limits.runs'],
    // An absolute path belongs to one host and not to a repository.
    [{ clone: '/work/clone' }, 'unknown-key', 'clone'],
  ])('refuses %j as %s: %s', (fields, reason, detail) => {
    const at = source(settings(fields));
    expect(run('factory.cjs', ['check', '--repo', at.checkout], at.world.env)).toEqual({ code: 4, out: '', err: `${reason}: ${detail}\n` });
  });

  it('refuses the settings of another repository', () => {
    const at = source(settings({ repository: { host: 'github.com', owner: 'acme', name: 'gadgets' } }));
    expect(load(at)).toMatchObject({ ok: false, reason: 'repository-mismatch' });
  });

  it.each([['{"version": '], ['[]'], ['null']])('refuses %j as unreadable', (text) => {
    expect(load(source(text))).toMatchObject({ ok: false, reason: 'profile-unreadable', detail: expect.stringContaining(FILE) });
  });

  it('refuses a link in the place of the file', () => {
    const at = source(settings());
    rmSync(join(at.clone, FILE));
    symlinkSync('../README.md', join(at.clone, FILE));
    worldGit(at.world, at.clone, 'add', '-A');
    worldGit(at.world, at.clone, 'commit', '-q', '-m', 'chore: link');
    expect(load(at)).toMatchObject({ ok: false, reason: 'profile-unreadable' });
  });

  it('is refused when other users can write the state folder, and so replace the clone', () => {
    const at = source(settings());
    const { root } = at.world.loaded.paths;
    chmodSync(root, 0o777);
    expect(load(at)).toEqual({ ok: false, reason: 'profile-mode-unsafe', detail: root });
  });

  it('is not looked for above a clone folder that holds no repository', () => {
    const at = source(settings(), 'with-old');
    const { root, gitBaseline } = at.world.loaded.paths;
    rmSync(gitBaseline);
    // The folder above answers for the file when git is asked from inside the clone.
    renameSync(join(at.clone, '.git'), join(root, '.git'));
    writeFileSync(at.world.loaded.paths.profile, JSON.stringify(settings({ base: 'older' })), { mode: 0o600 });
    expect(load(at)).toMatchObject({ ok: true, value: { profile: { base: 'older' } } });
  });

  it('does not fall back to the state folder when git cannot read the commit', () => {
    const at = source(settings(), 'with-old');
    writeFileSync(join(at.clone, '.git', 'HEAD'), 'ref: refs/heads/none\n');
    expect(load(at)).toMatchObject({ ok: false, reason: 'profile-unreadable' });
  });

  it('hands out the text as committed, and null when there is none', () => {
    const text = `${JSON.stringify(settings(), null, 2)}\n`;
    const { world, clone } = source(text);
    const { paths, identity } = world.loaded;
    expect(readCommittedProfile(paths, identity, world.env)).toEqual({ ok: true, value: text });
    worldGit(world, clone, 'reset', '-q', '--hard', world.base);
    expect(readCommittedProfile(paths, identity, world.env)).toEqual({ ok: true, value: null });
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. THE GIT POINTER
// ───────────────────────────────────────────────────────────────────

describe('git pointer', () => {
  /** Lead the clone to a git folder whose HEAD commit holds other settings. */
  function redirect(at: Source): void {
    const planted = source(settings({ base: 'planted' }));
    renameSync(join(at.clone, '.git'), join(tempDir(), 'git'));
    writeFileSync(join(at.clone, '.git'), `gitdir: ${join(planted.clone, '.git')}\n`);
  }

  it('is refused before git reads the file when it leads elsewhere', () => {
    const at = source(settings());
    redirect(at);
    // Git would start this program for the listing if it were asked to read the clone at all.
    const bin = tempDir();
    const mark = join(bin, 'asked');
    const git = spawnSync('/usr/bin/which', ['git'], { encoding: 'utf8', env: process.env }).stdout.trim();
    writeFileSync(join(bin, 'git'), `#!/bin/sh\ncase "$*" in *ls-tree*|*show*) : > '${mark}';; esac\nexec '${git}' "$@"\n`);
    chmodSync(join(bin, 'git'), 0o755);
    const env = { ...at.world.env, PATH: `${bin}:${at.world.env.PATH ?? process.env.PATH ?? ''}` };
    expect(loadProfile(at.checkout, env)).toMatchObject({ ok: false, reason: 'git-pointer' });
    expect(existsSync(mark)).toBe(false);
    expect(run('factory.cjs', ['check', '--repo', at.checkout], at.world.env)).toMatchObject({ code: 4, out: '', err: expect.stringMatching(/^git-pointer: /) });
  });

  it('cannot be checked against a damaged baseline, so nothing is read', () => {
    const at = source(settings());
    writeFileSync(at.world.loaded.paths.gitBaseline, '{');
    expect(load(at)).toMatchObject({ ok: false, reason: 'baseline-missing' });
  });

  it('is not asked for before there is a baseline', () => {
    const at = source(settings());
    rmSync(at.world.loaded.paths.gitBaseline);
    expect(load(at).ok).toBe(true);
  });

  it('does not refuse a clone that moved to a newer commit', () => {
    // The world took its baseline before the settings were committed.
    expect(load(source(settings())).ok).toBe(true);
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. TWO SOURCES
// ───────────────────────────────────────────────────────────────────

describe('two sources', () => {
  it('uses the committed file when both say the same, apart from the clone and the defaults', () => {
    const at = source(settings({ limits: { openPullRequests: 3 }, pollSeconds: 120 }), 'with-old');
    const { paths } = at.world.loaded;
    writeFileSync(paths.profile, JSON.stringify(settings({ clone: join(tempDir(), 'old-clone') })), { mode: 0o600 });
    expect(load(at)).toMatchObject({ ok: true, value: { profile: { clone: at.clone, pollSeconds: 120 } } });
  });

  it.each<[Json, string]>([
    [{ limits: { runsPerDay: 1 } }, 'limits.runsPerDay'],
    [{ commands: { test: 'npm test', setup: 'npm ci' } }, 'commands.setup'],
    [{ allowedPaths: ['src/', 'docs/'] }, 'allowedPaths[1]'],
    [{ bots: { 'factory-ticket': { rule: 'ticket' } } }, 'bots.factory-fix'],
    [{ design: { tokenSecret: 'figma-token', fileKeys: ['AbC123'], preview: 'npm start' } }, 'limits.parityRounds'],
  ])('refuses %j against the older file and names %s', (fields, detail) => {
    const at = source(settings(fields), 'with-old');
    expect(load(at)).toEqual({ ok: false, reason: 'profile-conflict', detail });
  });

  it('refuses an older file that cannot be compared', () => {
    const at = source(settings(), 'with-old');
    writeFileSync(at.world.loaded.paths.profile, '{', { mode: 0o600 });
    expect(load(at)).toEqual({ ok: false, reason: 'profile-unreadable', detail: at.world.loaded.paths.profile });
  });

  it('uses the older file until the settings are in the HEAD commit', () => {
    const world = makeFactoryWorld({ base: 'older' });
    const { clone } = world.loaded.profile;
    writeFiles(clone, { [FILE]: JSON.stringify(settings()) });
    worldGit(world, clone, 'add', '-A');
    expect(loadProfile(clone, world.env)).toMatchObject({ ok: true, value: { profile: { base: 'older' } } });
  });

  it('refuses when there is neither', () => {
    const world = makeFactoryWorld();
    rmSync(world.loaded.paths.profile);
    expect(loadProfile(world.loaded.profile.clone, world.env)).toEqual({ ok: false, reason: 'profile-missing', detail: world.loaded.paths.profile });
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. THE BOTS RUNTIME
// ───────────────────────────────────────────────────────────────────

describe('bots runtime', () => {
  it('gives the same check with the settings file, with a wrong one and without one', () => {
    const repo = tempRepo();
    writeConfig(repo, { identity: 'local/p7' });
    const check = (): ReturnType<typeof run> => run('bot-check.cjs', [repo], isolatedEnv(tempDir()));
    const without = check();
    expect(without.out).toContain('PASS: identity: local/p7 (from config)');
    mkdirSync(join(repo, 'bots'), { recursive: true });
    for (const text of [JSON.stringify(settings()), '[]']) {
      writeFileSync(join(repo, FILE), text);
      expect(check()).toEqual(without);
    }
  });
});
