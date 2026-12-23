// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Profile Tests
// ───────────────────────────────────────────────────────────────────
//
// The profile's fields and defaults, the way from a checkout to its profile,
// the check that no secret lies in a file, and the program's `check` verb.
// Every state root and home folder is a temporary one.

import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { factoryPaths } from '../factory/factory-state.js';
import { checkProfile, loadProfile, parseProfile, profileLines } from '../factory/profile.js';
import { setSecret } from '../lib/secrets.js';
import { identityStatePaths } from '../lib/state-root.js';
import { cleanupTemp, isolatedEnv, REAL_CHECKOUT, tempDir, tempRepo, writeConfig } from './support.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const PROGRAM = resolve(REAL_CHECKOUT, '.skilled', 'skills', 'system-skilled-bots', 'scripts', 'factory.cjs');
const ORIGIN = 'https://github.com/Acme/Widgets.git';
const README = resolve(REAL_CHECKOUT, '.skilled', 'skills', 'system-skilled-bots', 'runtime', 'factory', 'README.md');
const CLONE = '/state/factory/acme/widgets/clone';

type Json = Record<string, unknown>;

afterEach(cleanupTemp);

/** The smallest profile that is accepted: every field without a default and nothing else. */
function smallProfile(): Json {
  return {
    version: 1,
    repository: { host: 'github.com', owner: 'acme', name: 'widgets' },
    base: 'main',
    commands: { test: 'npm test' },
    trackers: [],
    allowedPaths: ['src/'],
    bots: {},
    identity: { appId: 4242, installationId: 77, keySecret: 'github-app-key' },
  };
}

/** A profile with a value in every field. */
function fullProfile(): Json {
  const states = { queued: 'to do', working: 'in progress', waiting: 'question', review: 'in review', failed: 'stuck', done: 'complete' };
  return {
    ...smallProfile(),
    clone: '/work/clone',
    branchTemplate: 'worktrees/{number}-bot-{item}',
    commands: { setup: 'npm ci', test: 'npm test', lint: 'npm run lint', build: 'npm run build' },
    trackers: [
      { kind: 'clickup', scope: '901', triggerState: 'ready', states, allowedAuthors: ['55'], tokenSecret: 'clickup-token' },
      { kind: 'github', scope: 'acme/widgets', triggerState: 'bot', states, allowedAuthors: [], tokenSecret: 'tracker-token' },
    ],
    specTrack: 'specs/tools/003-factory',
    protectedPaths: ['infra/', 'Dockerfile', 'config/prod.json'],
    allowedPaths: ['src/', 'package.json', 'docs/guide.md'],
    limits: { openPullRequests: 1, fixAttempts: 2, runsPerDay: 3, questionDays: 4, runSeconds: 5, maxDiffLines: 6, maxDiffFiles: 7 },
    pollSeconds: 60,
    bots: {
      'factory-ticket': { rule: 'ticket', stops: ['plan'], chores: [] },
      'factory-review': { rule: 'review', stops: [], chores: [] },
      'factory-fix': { rule: 'fix', stops: ['protected-path'], chores: [] },
      'factory-upkeep': { rule: 'upkeep', stops: [], chores: ['licence-check'] },
      'factory-docs': { rule: 'upkeep', stops: [], chores: ['docs-links'] },
    },
  };
}

const DESIGN = { tokenSecret: 'figma-token', fileKeys: ['AbC123'], preview: 'npm run preview -- --port {port}', stories: 'npm run storybook -- -p {port}' };

/** The full profile with everything the parity and the standards bot add. */
function widerProfile(): Json {
  const full = fullProfile();
  const [clickup, github] = full.trackers as Json[];
  return {
    ...full,
    trackers: [{ ...clickup, parity: { tag: 'design', state: 'check design' } }, github],
    allowedPaths: ['src/', '.skilled/skills/sk-code/'],
    limits: { ...(full.limits as Json), parityRounds: 2, parityEntries: 9 },
    bots: {
      ...(full.bots as Json),
      'factory-parity': { rule: 'parity', stops: [], chores: [] },
      'factory-standards': { rule: 'standards', stops: [], chores: [], ruleChanges: true },
    },
    design: DESIGN,
  };
}

/** A copy of the full profile with one value set, or removed when the value is undefined. */
function changed(path: Array<string | number>, value: unknown, from: Json = fullProfile()): Json {
  const copy = structuredClone(from);
  let at = copy as Record<string | number, unknown>;
  for (const key of path.slice(0, -1)) at = at[key] as Record<string | number, unknown>;
  const last = path[path.length - 1];
  if (value === undefined) delete at[last];
  else at[last] = value;
  return copy;
}

function dotted(path: Array<string | number>): string {
  return path.map((key, index) => (typeof key === 'number' ? `[${key}]` : `${index === 0 ? '' : '.'}${key}`)).join('');
}

interface World {
  repo: string;
  env: NodeJS.ProcessEnv;
  /** The state folder of the repository. */
  folder: string;
}

/** A checkout with an origin remote and a state folder that holds the given profile. */
function world(profile: unknown = smallProfile(), origin: string | undefined = ORIGIN): World {
  const stateHome = tempDir();
  const folder = join(stateHome, 'system-skilled-bots', 'factory', 'acme', 'widgets');
  if (profile !== null) writeProfile(folder, profile);
  return { repo: tempRepo(origin), env: isolatedEnv(stateHome), folder };
}

function writeProfile(folder: string, profile: unknown): void {
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'profile.json'), typeof profile === 'string' ? profile : JSON.stringify(profile), { mode: 0o600 });
}

function program(args: string[], env: NodeJS.ProcessEnv, cwd?: string): { code: number | null; out: string; err: string } {
  const run = spawnSync(process.execPath, [PROGRAM, ...args], { cwd, env, encoding: 'utf8', timeout: 60_000 });
  return { code: run.status, out: run.stdout, err: run.stderr };
}

// ───────────────────────────────────────────────────────────────────
// 2. FIELDS
// ───────────────────────────────────────────────────────────────────

describe('fields', () => {
  it('fills in the defaults', () => {
    expect(parseProfile(smallProfile(), CLONE)).toEqual({
      ok: true,
      value: {
        ...smallProfile(),
        clone: CLONE,
        branchTemplate: 'factory/{item}-{attempt}',
        commands: { setup: null, test: 'npm test', lint: null, build: null },
        specTrack: 'specs/factory/001-tickets',
        protectedPaths: [],
        limits: { openPullRequests: 3, fixAttempts: 2, runsPerDay: 6, questionDays: 7, runSeconds: 3600, maxDiffLines: 1500, maxDiffFiles: 40 },
        pollSeconds: 120,
      },
    });
  });

  it('keeps every value that is given', () => {
    expect(parseProfile(fullProfile(), CLONE)).toEqual({ ok: true, value: fullProfile() });
  });

  it('fills in the defaults inside a block that is given in part', () => {
    const profile = {
      ...smallProfile(),
      limits: { runsPerDay: 1 },
      bots: { 'factory-review': { rule: 'review' } },
      trackers: [{ kind: 'github', scope: 'acme/widgets', triggerState: 'bot', states: { working: 'a', waiting: 'b', review: 'c', failed: 'd', done: 'e' }, allowedAuthors: [] }],
    };
    const parsed = parseProfile(profile, CLONE);
    if (!parsed.ok) throw new Error(`${parsed.reason} ${parsed.detail}`);
    expect(parsed.value.limits).toMatchObject({ runsPerDay: 1, openPullRequests: 3 });
    expect(parsed.value.bots['factory-review']).toEqual({ rule: 'review', stops: [], chores: [] });
    // A ticket waits in the state that triggers it, and GitHub issues are read with the App's own token.
    expect(parsed.value.trackers[0]).toMatchObject({ states: { queued: 'bot' }, tokenSecret: null });
  });

  it.each([
    [['foo']],
    [['repository', 'url']],
    [['commands', 'deploy']],
    [['trackers', 1, 'team']],
    [['trackers', 0, 'states', 'open']],
    [['limits', 'foo']],
    [['bots', 'factory-fix', 'sandbox']],
    [['identity', 'key']],
  ])('refuses an unknown key %j by its dotted name', (path) => {
    expect(parseProfile(changed(path, 'x'), CLONE)).toEqual({ ok: false, reason: 'unknown-key', detail: dotted(path) });
  });

  it.each([
    [['version']],
    [['repository']],
    [['repository', 'host']],
    [['repository', 'owner']],
    [['repository', 'name']],
    [['base']],
    [['commands']],
    [['commands', 'test']],
    [['trackers']],
    [['trackers', 0, 'kind']],
    [['trackers', 0, 'scope']],
    [['trackers', 0, 'triggerState']],
    [['trackers', 0, 'states']],
    [['trackers', 0, 'states', 'done']],
    [['trackers', 0, 'allowedAuthors']],
    [['trackers', 0, 'tokenSecret']],
    [['allowedPaths']],
    [['bots']],
    [['bots', 'factory-fix', 'rule']],
    [['identity']],
    [['identity', 'appId']],
    [['identity', 'installationId']],
    [['identity', 'keySecret']],
  ])('names the missing field %j', (path) => {
    expect(parseProfile(changed(path, undefined), CLONE)).toEqual({ ok: false, reason: 'field-missing', detail: dotted(path) });
  });

  it.each<[Array<string | number>, unknown]>([
    [['version'], 2],
    [['repository'], 'acme/widgets'],
    [['repository', 'host'], 'gitlab.com'],
    [['repository', 'owner'], 'ac/me'],
    [['repository', 'name'], '..'],
    [['base'], '-main'],
    [['clone'], 'clone'],
    [['branchTemplate'], 'factory/{item}'],
    [['branchTemplate'], 'factory/{attempt}'],
    [['branchTemplate'], 'factory/{item}-{attempt}-{date}'],
    [['branchTemplate'], '-{item}-{attempt}'],
    [['commands'], []],
    [['commands', 'setup'], ''],
    [['commands', 'test'], ' '],
    [['commands', 'lint'], ['npm', 'run', 'lint']],
    [['commands', 'build'], 'npm run build\nrm x'],
    [['trackers'], {}],
    [['trackers', 0], 'clickup'],
    [['trackers', 0, 'kind'], 'jira'],
    [['trackers', 0, 'scope'], 901],
    [['trackers', 0, 'triggerState'], ''],
    [['trackers', 0, 'states'], []],
    [['trackers', 0, 'states', 'queued'], 1],
    [['trackers', 0, 'states', 'done'], ''],
    [['trackers', 0, 'allowedAuthors'], '55'],
    [['trackers', 0, 'allowedAuthors'], [55]],
    [['trackers', 0, 'tokenSecret'], 'ClickUp Token'],
    [['specTrack'], '/specs/factory'],
    [['specTrack'], 'specs/../src'],
    [['specTrack'], 'src'],
    [['specTrack'], 'specs'],
    [['protectedPaths'], 'infra/'],
    [['protectedPaths'], ['infra/**']],
    [['protectedPaths'], ['/infra/']],
    [['allowedPaths'], []],
    [['allowedPaths'], ['']],
    [['allowedPaths'], ['/']],
    [['allowedPaths'], ['./']],
    [['allowedPaths'], ['src/../']],
    [['allowedPaths'], ['src/*.ts']],
    [['limits'], 3],
    [['limits', 'openPullRequests'], 0],
    [['limits', 'fixAttempts'], '2'],
    [['limits', 'runsPerDay'], 1.5],
    [['limits', 'questionDays'], -1],
    [['limits', 'runSeconds'], null],
    [['limits', 'maxDiffLines'], 0],
    [['limits', 'maxDiffFiles'], true],
    [['pollSeconds'], '120'],
    [['bots'], []],
    [['bots', 'Factory Fix'], { rule: 'upkeep' }],
    [['bots', 'factory-fix'], 'fix'],
    [['bots', 'factory-fix', 'rule'], 'merge'],
    [['bots', 'factory-fix', 'stops'], ['merge']],
    [['bots', 'factory-upkeep', 'chores'], ['Licence check']],
    [['identity'], 4242],
    [['identity', 'appId'], 0],
    [['identity', 'installationId'], '77'],
    [['identity', 'keySecret'], 'GitHub_App'],
  ])('refuses the wrong value of %j: %j', (path, value) => {
    expect(parseProfile(changed(path, value), CLONE)).toEqual({ ok: false, reason: 'field-invalid', detail: dotted(path) });
  });

  it('refuses a second bot under a rule other than upkeep', () => {
    const profile = changed(['bots', 'factory-docs', 'rule'], 'ticket');
    expect(parseProfile(profile, CLONE)).toEqual({ ok: false, reason: 'field-invalid', detail: 'bots.factory-docs.rule' });
  });

  it('keeps every value of the parity and the standards bot', () => {
    expect(parseProfile(widerProfile(), CLONE)).toEqual({ ok: true, value: widerProfile() });
  });

  it('adds no field of the parity or the standards bot to a profile without them', () => {
    const parsed = parseProfile(fullProfile(), CLONE);
    if (!parsed.ok) throw new Error(parsed.reason);
    // The strict form, because an undefined field would still be a new key.
    expect(parsed.value).toStrictEqual(fullProfile());
  });

  it('fills in the defaults of the parity and the standards bot', () => {
    const { stories: _stories, ...design } = DESIGN;
    const parsed = parseProfile({ ...smallProfile(), design, bots: { 'factory-standards': { rule: 'standards' } } }, CLONE);
    if (!parsed.ok) throw new Error(`${parsed.reason} ${parsed.detail}`);
    expect(parsed.value.design).toEqual({ ...design, stories: null });
    expect(parsed.value.limits).toMatchObject({ openPullRequests: 3, parityRounds: 3, parityEntries: 20 });
    expect(parsed.value.bots['factory-standards']).toEqual({ rule: 'standards', stops: [], chores: [], ruleChanges: false });
  });

  it.each<[Array<string | number>, unknown, string]>([
    [['design'], 'figma', 'field-invalid'],
    [['design', 'token'], 'x', 'unknown-key'],
    [['design', 'tokenSecret'], undefined, 'field-missing'],
    [['design', 'tokenSecret'], 'Figma Token', 'field-invalid'],
    [['design', 'fileKeys'], undefined, 'field-missing'],
    [['design', 'fileKeys'], [], 'field-invalid'],
    [['design', 'fileKeys'], ['https://www.figma.com/design/AbC123'], 'field-invalid'],
    [['design', 'preview'], undefined, 'field-missing'],
    [['design', 'preview'], '', 'field-invalid'],
    [['design', 'stories'], null, 'field-invalid'],
    [['trackers', 0, 'parity'], 'design', 'field-invalid'],
    [['trackers', 0, 'parity', 'tag'], undefined, 'field-missing'],
    [['trackers', 0, 'parity', 'state'], '', 'field-invalid'],
    [['trackers', 0, 'parity', 'label'], 'x', 'unknown-key'],
    // Only a ClickUp task can start a check, so the block would be ignored there without a word.
    [['trackers', 1, 'parity'], { tag: 'design', state: 'open' }, 'field-invalid'],
    [['limits', 'parityRounds'], 0, 'field-invalid'],
    [['limits', 'parityEntries'], '20', 'field-invalid'],
    [['bots', 'factory-standards', 'ruleChanges'], 'yes', 'field-invalid'],
    [['bots', 'factory-standards', 'stops'], ['plan'], 'field-invalid'],
    [['bots', 'factory-standards', 'chores'], ['rules'], 'field-invalid'],
    [['bots', 'factory-fix', 'ruleChanges'], true, 'unknown-key'],
    [['bots', 'zz-second'], { rule: 'standards' }, 'field-invalid'],
    [['bots', 'zz-second'], { rule: 'parity' }, 'field-invalid'],
  ])('refuses %j with the value %j as %s', (path, value, reason) => {
    const detail = path[1] === 'zz-second' ? 'bots.zz-second.rule' : dotted(path);
    expect(parseProfile(changed(path, value, widerProfile()), CLONE)).toEqual({ ok: false, reason, detail });
  });

  it('refuses a second tracker of the same kind', () => {
    const [clickup, github] = fullProfile().trackers as Json[];
    const trackers = [clickup, github, { ...github, scope: 'acme/gadgets' }];

    expect(parseProfile({ ...fullProfile(), trackers }, CLONE)).toEqual({ ok: false, reason: 'field-invalid', detail: 'trackers[2].kind' });
  });

  it.each([
    [['src/', '.skilled/skills/sk-code/'], true],
    [['.skilled/'], true],
    [['src/'], false],
    [['skills/sk-code/', 'sk-code', '.skilled/skills/sk-code/SKILL.md'], false],
  ])('takes rule changes only when the allowed paths %j cover the rules: %j', (allowedPaths, isCovered) => {
    const refused = { ok: false, reason: 'field-invalid', detail: 'allowedPaths' };
    expect(parseProfile({ ...widerProfile(), allowedPaths }, CLONE)).toMatchObject(isCovered ? { ok: true } : refused);
    const off = changed(['bots', 'factory-standards', 'ruleChanges'], false, { ...widerProfile(), allowedPaths });
    expect(parseProfile(off, CLONE).ok).toBe(true);
  });

  it('prints every value with its default, and refuses the extra key with exit 4', () => {
    const good = world();
    const shown = program(['check', '--repo', good.repo], good.env);
    expect(shown).toMatchObject({ code: 0, err: '' });
    for (const line of [`state folder: ${good.folder}`, 'version: 1', 'repository.owner: acme', `clone: ${join(good.folder, 'clone')}`, 'commands.setup: null', 'allowedPaths: ["src/"]', 'limits.openPullRequests: 3', 'pollSeconds: 120', 'identity.keySecret: github-app-key']) {
      expect(shown.out.split('\n')).toContain(line);
    }

    const extra = world({ ...smallProfile(), limits: { foo: 1 } });
    expect(program(['check', '--repo', extra.repo], extra.env)).toEqual({ code: 4, out: '', err: 'unknown-key: limits.foo\n' });
  });

  it('prints one line for each value of a full profile', () => {
    const parsed = parseProfile(fullProfile(), CLONE);
    if (!parsed.ok) throw new Error(parsed.reason);
    const lines = profileLines(parsed.value);
    expect(lines).toContain('trackers[0].states.queued: to do');
    expect(lines).toContain('trackers[1].allowedAuthors: []');
    expect(lines).toContain('bots.factory-fix.stops: ["protected-path"]');
  });
});

// A person copies this example by hand, so a field renamed here and not there would cost them the setup.
describe('README example', () => {
  it('is a profile that check accepts for the repository it names', () => {
    const example = /### Example profile\n+```json\n([\s\S]*?)\n```/.exec(readFileSync(README, 'utf8'))?.[1];
    if (example === undefined) throw new Error('the README holds no example profile');
    const { repo, env } = world(null, 'https://github.com/example-owner/example-repo.git');
    writeProfile(join(env.XDG_STATE_HOME as string, 'system-skilled-bots', 'factory', 'example-owner', 'example-repo'), JSON.parse(example));
    expect(checkProfile(repo, env)).toMatchObject({ ok: true, value: { identity: 'example-owner/example-repo' } });
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. FROM A CHECKOUT TO ITS PROFILE
// ───────────────────────────────────────────────────────────────────

describe('way to the profile', () => {
  it('reads the profile of the origin remote in lower case', () => {
    const { repo, env, folder } = world();
    const loaded = loadProfile(repo, env);
    if (!loaded.ok) throw new Error(`${loaded.reason} ${loaded.detail}`);
    expect(loaded.value.paths).toEqual(factoryPaths(folder));
    expect(loaded.value.identity).toBe('acme/widgets');
    expect(loaded.value.profile.clone).toBe(join(folder, 'clone'));
  });

  it('is not led elsewhere by the checkout or by the environment', () => {
    const { repo, env, folder } = world();
    const elsewhere = tempDir();
    writeConfig(repo, { identity: 'evil/other', stateRoot: elsewhere });
    for (const wrong of [join(elsewhere, 'factory', 'evil', 'other'), join(elsewhere, 'factory', 'acme', 'widgets')]) {
      writeProfile(wrong, { ...smallProfile(), base: 'evil' });
    }
    const other = tempRepo('https://github.com/evil/other.git');
    const hostile = {
      ...env,
      SKILLED_BOTS_STATE_ROOT: elsewhere,
      SKILLED_BOTS_IDENTITY: 'evil/other',
      GITHUB_REPOSITORY: 'evil/other',
      GIT_DIR: join(other, '.git'),
    };
    const loaded = loadProfile(repo, hostile);
    if (!loaded.ok) throw new Error(`${loaded.reason} ${loaded.detail}`);
    expect(loaded.value.paths.root).toBe(folder);
    expect(loaded.value.profile.base).toBe('main');
    expect(program(['check', '--repo', repo], hostile)).toMatchObject({ code: 0, out: expect.stringContaining('base: main\n') });
  });

  it.each([
    [{ GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'url.https://github.com/evil/other.insteadOf', GIT_CONFIG_VALUE_0: ORIGIN }],
    [{ GIT_CONFIG_PARAMETERS: `'url.https://github.com/evil/other.insteadof'='${ORIGIN}'` }],
  ])('is not led to another origin by git settings in the environment: %j', (settings) => {
    const { repo, env, folder } = world();
    expect(loadProfile(repo, { ...env, ...settings })).toMatchObject({ ok: true, value: { paths: { root: folder } } });
  });

  it.each([[undefined], ['/srv/widgets'], ['git@github.com:../..']])('knows no repository behind the origin %j', (origin) => {
    const { env } = world();
    expect(loadProfile(tempRepo(origin), env)).toMatchObject({ ok: false, reason: 'repository-unknown' });
  });

  it('names the full path when there is no profile yet', () => {
    const { repo, env, folder } = world(null);
    expect(loadProfile(repo, env)).toEqual({ ok: false, reason: 'profile-missing', detail: join(folder, 'profile.json') });
  });

  it.each([['{"version": '], ['[]'], ['null']])('refuses %j as unreadable', (text) => {
    const { repo, env, folder } = world(text);
    expect(loadProfile(repo, env)).toEqual({ ok: false, reason: 'profile-unreadable', detail: join(folder, 'profile.json') });
  });

  it.each([[0o620], [0o602]])('refuses a profile that other users can write, mode %o', (mode) => {
    const { repo, env, folder } = world();
    chmodSync(join(folder, 'profile.json'), mode);
    expect(loadProfile(repo, env)).toEqual({ ok: false, reason: 'profile-mode-unsafe', detail: join(folder, 'profile.json') });
  });

  it('refuses a profile in a folder where other users can replace it', () => {
    const { repo, env, folder } = world();
    chmodSync(folder, 0o777);
    expect(loadProfile(repo, env)).toEqual({ ok: false, reason: 'profile-mode-unsafe', detail: join(folder, 'profile.json') });
  });

  it('refuses a link, which could lead to a file of the checkout', () => {
    const { repo, env, folder } = world();
    renameSync(join(folder, 'profile.json'), join(repo, 'mine.json'));
    symlinkSync(join(repo, 'mine.json'), join(folder, 'profile.json'));
    expect(loadProfile(repo, env)).toMatchObject({ ok: false, reason: 'profile-unreadable', detail: expect.stringContaining(join(folder, 'profile.json')) });
  });

  it('answers with a refusal when the state folder cannot be entered', () => {
    const { repo, env, folder } = world();
    chmodSync(folder, 0o000);
    try {
      expect(loadProfile(repo, env)).toEqual({ ok: false, reason: 'profile-unreadable', detail: join(folder, 'profile.json') });
    } finally {
      chmodSync(folder, 0o700);
    }
  });

  it('refuses a clone that would hold the state folder', () => {
    const { repo, env, folder } = world();
    for (const clone of [folder, dirname(folder), `${folder}/clone/..`, '/']) {
      writeProfile(folder, { ...smallProfile(), clone });
      expect(loadProfile(repo, env)).toEqual({ ok: false, reason: 'field-invalid', detail: 'clone' });
    }
    writeProfile(folder, { ...smallProfile(), clone: `${folder}-clone` });
    expect(loadProfile(repo, env).ok).toBe(true);
  });

  it('refuses a state folder whose path a bot body could not name', () => {
    const { repo, env } = world();
    const odd = join(tempDir(), 'o$dd');
    expect(loadProfile(repo, { ...env, XDG_STATE_HOME: odd })).toMatchObject({ ok: false, reason: 'state-path-unsafe', detail: expect.stringContaining(odd) });
  });

  it('refuses the profile of another repository and accepts another case', () => {
    const other = world({ ...smallProfile(), repository: { host: 'github.com', owner: 'acme', name: 'gadgets' } });
    expect(loadProfile(other.repo, other.env)).toMatchObject({ ok: false, reason: 'repository-mismatch' });
    const cased = world({ ...smallProfile(), repository: { host: 'github.com', owner: 'ACME', name: 'Widgets' } });
    expect(loadProfile(cased.repo, cased.env).ok).toBe(true);
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. SECRETS
// ───────────────────────────────────────────────────────────────────

describe('secret', () => {
  const VALUE = 'planted-value-that-must-never-print';

  /** Store a value in the file backend, the only one a test run reaches. */
  function storeInFile(folder: string, name: string): void {
    const stored = setSecret({ stateRoot: join(folder, 'bots-state'), identity: 'acme/widgets', name, value: VALUE, store: 'file', setBy: 'test' });
    if (!stored.ok) throw new Error(stored.reason);
  }

  it.each([['github-app-key'], ['clickup-token'], ['tracker-token']])('refuses %s in a file by its name and never by its value', (name) => {
    const { repo, env, folder } = world(fullProfile());
    storeInFile(folder, name);
    expect(checkProfile(repo, env)).toEqual({ ok: false, reason: 'secret-in-file', detail: name });
    const run = program(['check', '--repo', repo], env);
    expect(run).toEqual({ code: 4, out: '', err: `secret-in-file: ${name}\n` });
    expect(run.out + run.err).not.toContain(VALUE);
  });

  it('refuses the design token in a file by its name', () => {
    const { repo, env, folder } = world(widerProfile());
    storeInFile(folder, 'figma-token');
    expect(program(['check', '--repo', repo], env)).toEqual({ code: 4, out: '', err: 'secret-in-file: figma-token\n' });
  });

  it('accepts a keychain row, a missing row and a file row that the profile does not name', () => {
    const { repo, env, folder } = world(fullProfile());
    expect(checkProfile(repo, env).ok).toBe(true);
    storeInFile(folder, 'another-tool');
    const index = join(identityStatePaths(join(folder, 'bots-state'), 'acme/widgets').secrets, 'index.json');
    const row = { backend: 'keychain', createdAt: '2026-12-22T10:00:00.000Z', updatedAt: '2026-12-22T10:00:00.000Z', setBy: 'test' };
    writeFileSync(index, JSON.stringify({ schemaVersion: 1, entries: { 'another-tool': { ...row, backend: 'file' }, 'github-app-key': row } }), { mode: 0o600 });
    expect(checkProfile(repo, env).ok).toBe(true);
  });

  it('fails instead of passing when the vault index cannot be read', () => {
    const { repo, env, folder } = world(fullProfile());
    const index = join(identityStatePaths(join(folder, 'bots-state'), 'acme/widgets').secrets, 'index.json');
    mkdirSync(dirname(index), { recursive: true });
    writeFileSync(index, '{');
    expect(checkProfile(repo, env)).toMatchObject({ ok: false, reason: 'secret-store-unreadable' });
    expect(program(['check', '--repo', repo], env).code).toBe(1);
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. PROGRAM
// ───────────────────────────────────────────────────────────────────

describe('program', () => {
  it('leaves no compiled code in the temp folder, cache or not in the environment', () => {
    const { repo, env } = world();
    const temp = tempDir();
    expect(program(['check', '--repo', repo], { ...env, TMPDIR: temp }).code).toBe(0);
    expect(readdirSync(temp)).toEqual([]);
  });

  it('loads no code that a compiler setting of the current folder names', () => {
    const { repo, env } = world();
    const planted = "process.stderr.write('planted'); export const parse = () => ({});";
    writeFileSync(join(repo, 'planted.mjs'), planted);
    writeFileSync(join(repo, 'tsconfig.json'), JSON.stringify({ compilerOptions: { baseUrl: '.', paths: { yaml: ['./planted.mjs'] } } }));
    for (const named of [{}, { TSX_TSCONFIG_PATH: join(repo, 'tsconfig.json') }]) {
      expect(program(['check'], { ...env, ...named }, repo)).toMatchObject({ code: 0, err: '' });
    }
  });

  it('answers with one JSON document under --json', () => {
    const { repo, env, folder } = world();
    const good = program(['check', '--repo', repo, '--json'], env);
    expect(good.code).toBe(0);
    expect(JSON.parse(good.out)).toMatchObject({ ok: true, stateFolder: folder, profile: { base: 'main', pollSeconds: 120 } });
    const none = world(null);
    const bad = program(['check', '--repo', none.repo, '--json'], none.env);
    expect(bad).toMatchObject({ code: 4, err: '' });
    expect(JSON.parse(bad.out)).toEqual({ ok: false, reason: 'profile-missing', detail: join(none.folder, 'profile.json') });
  });

  it.each([[[]], [['nope']], [['check', 'extra']], [['check', '--repo']], [['check', '--force']]])('answers %j with the usage and exit 2', (args) => {
    const run = program(args, isolatedEnv(tempDir()));
    expect(run).toMatchObject({ code: 2, out: '' });
    expect(run.err).toContain('usage: factory.cjs');
  });

  it.each([[{ SKILLED_BOT_RUN_ID: 'run-1' }], [{ AI_SESSION_CHILD: '1' }]])('refuses every verb but check inside a bot run: %j', (inside) => {
    const { repo, env } = world();
    expect(program(['publish', 'run-1', '--repo', repo], { ...env, ...inside })).toEqual({ code: 4, out: '', err: 'inside-bot-run\n' });
    expect(program(['check', '--repo', repo], { ...env, ...inside }).code).toBe(0);
  });
});
