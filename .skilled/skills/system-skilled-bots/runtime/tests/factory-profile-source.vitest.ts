// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Profile Source Tests
// ───────────────────────────────────────────────────────────────────
//
// Where the profile comes from: the settings file in the HEAD commit of the
// factory's clone, the older file in the state folder, and what holds when
// both or none of them exist. Every folder is a temporary one.

import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { prepareClone } from '../factory/clone-prep.js';
import { approveProfile } from '../factory/person-verbs.js';
import { loadProfile, profileApproved, readCommittedProfile } from '../factory/profile.js';
import { approveDefinition, checkApproval, digestOf } from '../lib/approval.js';
import { makeFactoryWorld, worldGit, writeFiles } from './support/factory-support.js';
import { cleanupTemp, isolatedEnv, REAL_CHECKOUT, tempDir, tempRepo, tempSkilledTree, writeConfig } from './support.js';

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

// ───────────────────────────────────────────────────────────────────
// 6. THE APPROVAL
// ───────────────────────────────────────────────────────────────────

describe('approval', () => {
  const recordOf = ({ world }: Source): string => join(world.loaded.paths.root, 'profile-approval.json');
  const yes = async (): Promise<string> => 'yes';
  const approve = ({ world, checkout }: Source, ask: (text: string) => Promise<string> = yes): ReturnType<typeof approveProfile> =>
    approveProfile({ checkout, env: world.env, ask });

  /** Whether the committed settings are the ones a person approved, as the preparation of the clone asks it. */
  function held(at: Source): ReturnType<typeof profileApproved> {
    const loaded = load(at);
    if (!loaded.ok) throw new Error(loaded.reason);
    return profileApproved(loaded.value, at.world.env);
  }

  /** Commit other settings, as the clone holds them after a merge. */
  function merge(at: Source, committed: Json | string): void {
    writeFiles(at.clone, { [FILE]: typeof committed === 'string' ? committed : JSON.stringify(committed) });
    worldGit(at.world, at.clone, 'commit', '-q', '-a', '-m', 'chore: other settings');
  }

  it('holds only for the committed text a person said yes to', async () => {
    const at = source(settings());
    expect(held(at)).toMatchObject({ ok: false, reason: 'profile-unapproved' });

    const approved = await approve(at);

    const digest = digestOf(Buffer.from(JSON.stringify(settings())));
    expect(approved).toMatchObject({ ok: true, value: { version: 1, digest, approvedAt: expect.any(String), approvedBy: expect.stringMatching(/./) } });
    expect(JSON.parse(readFileSync(recordOf(at), 'utf8'))).toMatchObject({ digest });
    expect(statSync(recordOf(at)).mode & 0o777).toBe(0o600);
    expect(held(at)).toEqual({ ok: true, value: null });

    // A bot can change the working file, but only the commit counts.
    writeFiles(at.clone, { [FILE]: '{}' });
    expect(held(at)).toEqual({ ok: true, value: null });
    merge(at, settings({ commands: { test: 'npm test', setup: 'npm ci' } }));
    expect(held(at)).toMatchObject({ ok: false, reason: 'profile-unapproved' });
    await approve(at);
    expect(held(at)).toEqual({ ok: true, value: null });
  });

  it('shows every setting the first time and only the changed ones after that', async () => {
    const at = source(settings());
    const shown: string[] = [];
    const ask = async (text: string): Promise<string> => { shown.push(text); return 'yes'; };
    await approve(at, ask);
    merge(at, settings({ commands: { test: 'npm test', setup: 'npm ci \u202e' }, limits: { runsPerDay: 1 } }));
    await approve(at, ask);

    expect(shown[0]).toContain('commands.test: npm test\n');
    expect(shown[0]).toContain('identity.keySecret: github-app-key\n');
    expect(shown[1]).toContain('- commands.setup: null\n');
    // A sign that turns the text around is shown by its number.
    expect(shown[1]).toContain('+ commands.setup: npm ci \\u202e\n');
    expect(shown[1]).toContain('+ limits.runsPerDay: 1\n');
    expect(shown[1]).not.toContain('commands.test');
  });

  it('records nothing without a yes, or when the commit changes while it is shown', async () => {
    const at = source(settings());
    expect(await approve(at, async () => 'y')).toMatchObject({ ok: false, reason: 'approval-declined' });
    expect(await approve(at, async () => { merge(at, settings({ base: 'other' })); return 'yes'; })).toMatchObject({ ok: false, reason: 'profile-changed' });
    expect(existsSync(recordOf(at))).toBe(false);
  });

  it('refuses settings that were loaded from another commit than the approved one', async () => {
    const at = source(settings());
    await approve(at);
    merge(at, settings({ commands: { test: 'npm test', setup: 'touch unread' } }));
    const unread = load(at);
    if (!unread.ok) throw new Error(unread.reason);

    // The commit goes back to the approved settings, while the caller still holds the commands nobody approved.
    merge(at, settings());
    expect(profileApproved(unread.value, at.world.env)).toMatchObject({ ok: false, reason: 'profile-unapproved' });
    expect(held(at)).toEqual({ ok: true, value: null });

    // The same when the commit no longer holds a settings file.
    worldGit(at.world, at.clone, 'rm', '-q', FILE);
    worldGit(at.world, at.clone, 'commit', '-q', '-m', 'chore: no settings');
    expect(profileApproved(unread.value, at.world.env)).toMatchObject({ ok: false, reason: 'profile-unapproved' });
  });

  it('holds the clone as profile-unapproved, and runs its setup only after a yes', async () => {
    const mark = join(tempDir('factory-mark-'), 'ran');
    const at = source(settings({ commands: { test: 'npm test', setup: `echo ran >> '${mark}'` } }));
    const { world, clone } = at;
    worldGit(world, clone, 'push', '-q', world.remote, 'HEAD:refs/heads/main');
    const skilledTree = tempSkilledTree(true);
    const prepare = (): ReturnType<typeof prepareClone> => {
      const loaded = load(at);
      if (!loaded.ok) throw new Error(loaded.reason);
      return prepareClone({
        loaded: loaded.value, env: world.env, hold: null, skilledTree, fetchUrl: world.remote,
        github: { withReadToken: async (_run, work) => ({ ok: true, value: await work() }) },
      });
    };
    writeFiles(clone, { 'src/app.ts': 'edited\n' });
    expect(await prepare()).toMatchObject({ ok: false, reason: 'profile-unapproved' });
    expect(existsSync(mark)).toBe(false);
    // The clone stands clean on the commit meanwhile, so the settings to approve are the merged ones.
    expect(worldGit(world, clone, 'status', '--porcelain')).toBe('');

    await approve(at);
    expect(await prepare()).toMatchObject({ ok: true });
    expect(readFileSync(mark, 'utf8')).toBe('ran\n');

    merge(at, settings({ commands: { test: 'npm test', setup: `echo other >> '${mark}'` } }));
    worldGit(world, clone, 'push', '-q', world.remote, 'HEAD:refs/heads/main');
    expect(await prepare()).toMatchObject({ ok: false, reason: 'profile-unapproved' });
    expect(readFileSync(mark, 'utf8')).toBe('ran\n');
  });

  it('counts a damaged record as none', async () => {
    const at = source(settings());
    for (const text of ['{', 'null', '{"digest": 1}']) {
      writeFileSync(recordOf(at), text);
      expect(held(at)).toMatchObject({ ok: false, reason: 'profile-unapproved' });
    }
    expect((await approve(at)).ok).toBe(true);
    expect(held(at).ok).toBe(true);
  });

  it('is not asked for the older file in the state folder, which only its owner can write', async () => {
    const world = makeFactoryWorld();
    const at = { world, checkout: world.loaded.profile.clone, clone: world.loaded.profile.clone };
    expect(held(at)).toEqual({ ok: true, value: null });
    expect(await approve(at)).toMatchObject({ ok: false, reason: 'profile-missing', detail: expect.stringContaining(FILE) });
  });

  it('exits 4 without a terminal, with a yes from a pipe and inside a bot run', () => {
    const at = source(settings());
    const start = (env: NodeJS.ProcessEnv): ReturnType<typeof spawnSync> =>
      spawnSync(process.execPath, [join(SCRIPTS, 'factory.cjs'), 'approve', '--profile', '--repo', at.checkout], { env, encoding: 'utf8', input: 'yes\n' });
    expect(start(at.world.env)).toMatchObject({ status: 4, stdout: '', stderr: expect.stringMatching(/^approval-needs-terminal: /) });
    expect(start({ ...at.world.env, AI_SESSION_CHILD: '1' })).toMatchObject({ status: 4, stdout: '', stderr: 'inside-bot-run\n' });
    expect(start({ ...at.world.env, SKILLED_BOT_RUN_ID: 'run-1' })).toMatchObject({ status: 4, stdout: '', stderr: 'inside-bot-run\n' });
    expect(existsSync(recordOf(at))).toBe(false);
  });

  // `expect` gives the program a real terminal, which no pipe can stand in for.
  it.skipIf(!existsSync('/usr/bin/expect'))('takes a yes typed in a terminal', () => {
    const at = source(settings());
    const typed = spawnSync('/usr/bin/expect', ['-c', [
      'set timeout 60',
      `spawn -noecho "${process.execPath}" "${join(SCRIPTS, 'factory.cjs')}" approve --profile --repo "${at.checkout}"`,
      'expect "Type yes to approve"',
      'send "yes\\r"',
      'expect eof',
      'exit [lindex [wait] 3]',
    ].join('\n')], { env: at.world.env, encoding: 'utf8' });
    expect(typed.stdout).toContain(`approved: ${FILE}`);
    expect(typed.status).toBe(0);
    expect(held(at)).toEqual({ ok: true, value: null });
  });

  it('is apart from the one of an ordinary bot, which still matches after an edit of the file', () => {
    const repo = tempRepo();
    writeConfig(repo, { identity: 'local/p7' });
    const definition = '---\nid: helper\n---\nHelp.\n';
    writeFiles(repo, { 'bots/helper/BOT.md': definition, [FILE]: JSON.stringify(settings()) });
    const target = { stateRoot: tempDir(), identity: 'local/p7', checkoutRoot: repo, botId: 'helper', definitionDigest: digestOf(Buffer.from(definition)) };
    approveDefinition({ ...target, by: 'enable' });
    writeFiles(repo, { [FILE]: JSON.stringify(settings({ limits: { runsPerDay: 1 } })) });
    expect(checkApproval(target)).toBeNull();
    // The same check does see a change of the file that a bot approval pins.
    writeConfig(repo, { identity: 'local/p7', stateRoot: '/tmp/other' });
    expect(checkApproval(target)).not.toBeNull();
  });
});
