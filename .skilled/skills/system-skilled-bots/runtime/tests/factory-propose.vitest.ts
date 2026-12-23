// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Proposal Tests
// ───────────────────────────────────────────────────────────────────
//
// One temporary repository per kind of manifest, the values that come from
// git and bots/config.json and the way an old profile becomes the proposal.
// Every proposal goes through the real profile parser once the fields that
// only a person knows are filled in.

import { cpSync, mkdirSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { parseProfile } from '../factory/profile.js';
import { proposeProfile } from '../factory/propose.js';
import { cleanupTemp, isolatedEnv, REAL_CHECKOUT, tempDir, tempRepo, writeConfig } from './support.js';
import { worldGit, writeFiles } from './support/factory-support.js';

import type { FactoryProfile } from '../factory/profile.js';
import type { ManifestCommands, ProfileProposal } from '../factory/propose.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const ORIGIN = 'https://github.com/Acme/Widgets.git';
const CLONE = '/state/clone';
const BRANCH_RULES = join('.skilled', 'skills', 'sk-git', 'assets', 'worktree-checklist.md');

/** What only a person knows, and setup asks for. */
const ASKED = {
  trackers: [],
  allowedPaths: ['src/'],
  bots: {},
  identity: { appId: 4242, installationId: 77, keySecret: 'github-app-key' },
};

type Files = Readonly<Record<string, string>>;

interface World {
  repo: string;
  env: NodeJS.ProcessEnv;
  /** The state folder of the repository's factory. */
  folder: string;
}

afterEach(cleanupTemp);

function world(files: Files = {}, origin: string | undefined = ORIGIN): World {
  const stateHome = tempDir();
  const repo = tempRepo(origin);
  const env = isolatedEnv(stateHome);
  worldGit({ env }, repo, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/trunk');
  writeFiles(repo, files);
  return { repo, env, folder: join(stateHome, 'system-skilled-bots', 'factory', 'acme', 'widgets') };
}

function propose({ repo, env }: World): ProfileProposal {
  const proposal = proposeProfile(repo, env);
  if (!proposal.ok) throw new Error(`${proposal.reason} ${proposal.detail ?? ''}`);
  return proposal.value;
}

/** The profile a proposal becomes, with the fields it could not know filled in and its own ones kept. */
function parsed(proposal: ProfileProposal): FactoryProfile {
  const profile = parseProfile({ ...ASKED, ...proposal.profile }, CLONE);
  if (!profile.ok) throw new Error(`${profile.reason} ${profile.detail ?? ''}`);
  return profile.value;
}

function scripts(names: Files, more: Record<string, unknown> = {}): string {
  return JSON.stringify({ scripts: names, ...more });
}

// ───────────────────────────────────────────────────────────────────
// 2. MANIFESTS
// ───────────────────────────────────────────────────────────────────

const NPM = 'npm ci --ignore-scripts';
const PNPM = 'pnpm install --frozen-lockfile --ignore-scripts';
const PYTEST = 'python3 -m pytest';
const UNITTEST = 'python3 -m unittest';

/** Name, files, the commands and whether a person has to say how the dependencies are installed. */
const ROWS: ReadonlyArray<[string, Files, ManifestCommands, boolean]> = [
  ['npm', { 'package.json': scripts({ test: 'vitest' }), 'package-lock.json': '{}' }, { setup: NPM, test: 'npm test' }, false],
  [
    'npm with lint and build',
    { 'package.json': scripts({ test: 'vitest', lint: 'eslint .', build: 'tsc' }), 'package-lock.json': '{}' },
    { setup: NPM, test: 'npm test', lint: 'npm run lint', build: 'npm run build' },
    false,
  ],
  [
    'pnpm',
    { 'package.json': scripts({ test: 'vitest', lint: 'eslint .', build: 'tsc' }), 'pnpm-lock.yaml': '' },
    { setup: PNPM, test: 'pnpm test', lint: 'pnpm run lint', build: 'pnpm run build' },
    false,
  ],
  ['package.json without a lock file or a dependency', { 'package.json': scripts({ test: 'node --test' }) }, { test: 'npm test' }, false],
  ['package.json without a lock file', { 'package.json': scripts({ test: 'vitest' }, { devDependencies: { vitest: '4' } }) }, { test: 'npm test' }, true],
  ['a script with shell characters', { 'package.json': scripts({ test: 'a && rm -rf "$HOME"; `b`' }), 'package-lock.json': '{}' }, { setup: NPM, test: 'npm test' }, false],
  ['pyproject.toml', { 'pyproject.toml': '[project]\nname = "widgets"\ndependencies = [\n  # "none",\n]\n' }, { test: UNITTEST }, false],
  ['pyproject.toml with a dependency', { 'pyproject.toml': '[project]\ndependencies = [\n  "requests[socks]>=2",\n]\n' }, { test: UNITTEST }, true],
  ['pyproject.toml with an extra', { 'pyproject.toml': '[project]\nname = "w"\n[project.optional-dependencies]\ntest = ["pytest>=8"]\n' }, { test: PYTEST }, true],
  ['pyproject.toml with a dependency group', { 'pyproject.toml': '[dependency-groups]\ndev = [\n  "ruff",\n]\n' }, { test: UNITTEST }, true],
  ['pyproject.toml that configures pytest', { 'pyproject.toml': '[build-system]\nrequires = ["hatchling"]\n[tool.pytest.ini_options]\naddopts = "-q"\n' }, { test: PYTEST }, false],
  ['Poetry', { 'pyproject.toml': '[tool.poetry.dependencies]\npython = "^3.12"\n[tool.poetry.group.dev.dependencies]\npytest = "^8"\n' }, { test: PYTEST }, true],
  ['Poetry with only Python itself', { 'pyproject.toml': '[tool.poetry.dependencies]\npython = "^3.12"\n' }, { test: UNITTEST }, false],
  ['setup.py', { 'setup.py': 'from setuptools import setup\nsetup(name="widgets", install_requires = [])\n' }, { test: UNITTEST }, false],
  ['setup.py with a dependency', { 'setup.py': 'setup(install_requires=["requests"])\n' }, { test: UNITTEST }, true],
  ['requirements.txt', { 'requirements.txt': '# tools\npytest==8.3\n' }, { test: PYTEST }, true],
  ['an empty requirements.txt', { 'requirements.txt': '# pytest is not used\n\n' }, { test: UNITTEST }, false],
  ['go.mod', { 'go.mod': 'module acme/widgets\n' }, { test: 'go test ./...', lint: 'go vet ./...', build: 'go build ./...' }, false],
  ['Cargo.toml', { 'Cargo.toml': '[package]\n' }, { test: 'cargo test', lint: 'cargo clippy', build: 'cargo build' }, false],
  ['Makefile', { Makefile: '.PHONY: test\nCC := cc\nbuild:\n\tcc a.c\ntest: build\n\t./a.out\n' }, { test: 'make test' }, false],
  ['a Makefile with two targets in one rule', { Makefile: 'lint test:\n\ttrue\n' }, { test: 'make test' }, false],
];

describe('one repository per manifest', () => {
  it.each(ROWS)('%s', (_name, files, commands, setupUnknown) => {
    const proposal = propose(world(files));

    expect(proposal.profile.commands).toEqual(commands);
    expect(proposal.matches).toEqual([{ manifest: Object.keys(files)[0], commands, setupUnknown }]);
    expect(parsed(proposal).commands).toEqual({ setup: null, lint: null, build: null, ...commands });
  });
});

describe('several manifests and none', () => {
  it('lists every match and suggests the first in the fixed order', () => {
    const proposal = propose(world({
      Makefile: 'test:\n\ttrue\n',
      'Cargo.toml': '',
      'go.mod': '',
      'setup.py': '',
      'pyproject.toml': '',
      'package.json': scripts({ test: 'vitest' }),
      'package-lock.json': '{}',
    }));

    expect(proposal.matches.map((match) => match.manifest)).toEqual(['package.json', 'pyproject.toml', 'go.mod', 'Cargo.toml', 'Makefile']);
    expect(proposal.profile.commands).toEqual({ setup: NPM, test: 'npm test' });
  });

  it.each<[string, Files]>([
    ['no manifest', { 'README.md': '# Widgets\n' }],
    ['a package.json without a test script', { 'package.json': scripts({ build: 'tsc' }) }],
    ['a package.json that does not parse', { 'package.json': '{' }],
    ['a Makefile that only names test', { Makefile: '.PHONY: test\ntest := 1\ntests:\n\ttrue\nbuild: test\n' }],
  ])('guesses no command for %s', (_name, files) => {
    const proposal = propose(world(files));

    expect(proposal.matches).toEqual([]);
    expect(proposal.profile).not.toHaveProperty('commands');
  });

  it('refuses a manifest that cannot be read', () => {
    const made = world();
    mkdirSync(join(made.repo, 'package.json'));

    expect(proposeProfile(made.repo, made.env)).toEqual({ ok: false, reason: 'manifest-unreadable', detail: 'package.json' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. VALUES FROM GIT AND THE BOTS CONFIG
// ───────────────────────────────────────────────────────────────────

describe('the repository', () => {
  it.each([
    'https://github.com/Acme/Widgets.git',
    'https://someone:planted-value@github.com/Acme/Widgets',
    'git@github.com:Acme/Widgets.git',
    'ssh://git@github.com/Acme/Widgets.git/',
  ])('comes from the origin remote %s', (origin) => {
    const made = world({}, origin);
    made.env.GITHUB_REPOSITORY = 'other/repository';
    made.env.GIT_DIR = '/nowhere';
    const { profile } = propose(made);

    expect(profile.repository).toEqual({ host: 'github.com', owner: 'Acme', name: 'Widgets' });
    expect(profile.base).toBe('trunk');
    expect(JSON.stringify(profile)).not.toContain('planted-value');
  });

  it.each([undefined, 'https://gitlab.com/acme/widgets.git', 'https://github.com.example.org/acme/widgets', '/work/acme/widgets', 'https://github.com/acme/..'])(
    'refuses the origin remote %s',
    (origin) => {
      const made = world();
      worldGit(made, made.repo, 'remote', 'remove', 'origin');
      if (origin !== undefined) worldGit(made, made.repo, 'remote', 'add', 'origin', origin);

      expect(proposeProfile(made.repo, made.env)).toMatchObject({ ok: false, reason: 'factory-remote-missing' });
    },
  );

  it('leaves the base out when the default branch of the remote is not known', () => {
    const made = world();
    worldGit(made, made.repo, 'symbolic-ref', '--delete', 'refs/remotes/origin/HEAD');

    expect(propose(made).profile).not.toHaveProperty('base');
  });
});

describe('the branch rules', () => {
  it('keep the default template where they allow it', () => {
    const proposal = propose(world());

    expect(proposal.profile).not.toHaveProperty('branchTemplate');
    expect(parsed({ ...proposal, profile: { ...proposal.profile, commands: { test: 'x' } } }).branchTemplate).toBe('factory/{item}-{attempt}');
  });

  it('turn it into a numbered worktree name where they refuse it', () => {
    const made = world({ 'go.mod': '' });
    cpSync(join(REAL_CHECKOUT, BRANCH_RULES), join(made.repo, BRANCH_RULES), { recursive: true });

    expect(parsed(propose(made)).branchTemplate).toBe('worktrees/{number}-bot-{item}');
  });
});

describe('the limits and the App', () => {
  it('are the defaults, and the App is left out, without a bots config', () => {
    const { profile } = propose(world());
    const defaults = parseProfile({ ...ASKED, version: 1, repository: profile.repository, base: 'main', commands: { test: 'x' } }, CLONE);

    expect(defaults.ok && defaults.value.limits).toEqual(profile.limits);
    expect(Object.keys(profile).sort()).toEqual(['base', 'limits', 'repository', 'version']);
  });

  it('take the days of a question and the App from the bots config', () => {
    const made = world({ 'go.mod': '' });
    writeConfig(made.repo, { needsYou: { expiryDays: 3 }, github: { appId: 'Iv1.abc', installationId: 9 } });
    const profile = parsed(propose(made));

    expect(profile.limits.questionDays).toBe(3);
    expect(profile.identity).toEqual({ appId: 'Iv1.abc', installationId: 9, keySecret: 'github-app-key' });
  });

  it('refuse a bots config that is wrong', () => {
    const made = world();
    writeConfig(made.repo, { factory: {} });

    expect(proposeProfile(made.repo, made.env)).toMatchObject({ ok: false, reason: 'unknown-key', detail: 'factory' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. AN OLD PROFILE
// ───────────────────────────────────────────────────────────────────

describe('a profile in the state folder', () => {
  const OLD = {
    ...ASKED,
    version: 1,
    repository: { host: 'github.com', owner: 'acme', name: 'widgets' },
    base: 'main',
    commands: { test: 'make check' },
    limits: { runsPerDay: 2 },
  };

  function withOld(profile: Record<string, unknown>): World {
    const made = world({ 'go.mod': '' });
    writeFiles(made.folder, { 'profile.json': JSON.stringify(profile) });
    return made;
  }

  it('is the proposal as it was written, with nothing filled in', () => {
    const proposal = propose(withOld(OLD));

    expect(proposal).toEqual({ profile: OLD, matches: [], oldClone: null, rootCode: [] });
    expect(parsed(proposal).commands.setup).toBeNull();
  });

  it('loses its clone, and another folder than the default is named', () => {
    expect(propose(withOld({ ...OLD, clone: '/work/clone' }))).toEqual({ profile: OLD, matches: [], oldClone: '/work/clone', rootCode: [] });

    const made = withOld(OLD);
    writeFiles(made.folder, { 'profile.json': JSON.stringify({ ...OLD, clone: join(made.folder, 'clone') }) });
    expect(propose(made)).toEqual({ profile: OLD, matches: [], oldClone: null, rootCode: [] });
  });

  it('is refused by the name of its wrong field', () => {
    const made = withOld({ ...OLD, limits: { runsPerDay: 0 } });

    expect(proposeProfile(made.repo, made.env)).toEqual({ ok: false, reason: 'field-invalid', detail: 'limits.runsPerDay' });
  });
});

describe('the allowed paths', () => {
  /** A world whose files are tracked, because only what git tracks is looked at. */
  function tracked(files: Files): World {
    const made = world(files);
    worldGit(made, made.repo, 'add', '-A');
    return made;
  }

  it('are the source, test and documentation folders of the root', () => {
    const made = tracked({
      'package.json': scripts({ test: 'node --test' }),
      'src/index.ts': '',
      'tests/index.js': '',
      'docs/guide.md': '',
      'assets/logo.svg': '',
      'specs/factory/001-tickets/spec.md': '',
      '.github/README.md': '',
      '.skilled/tool.js': '',
      'bots/notes.md': '',
    });
    writeFiles(made.repo, { 'untracked/index.js': '' });
    const proposal = propose(made);

    expect(proposal.profile.allowedPaths).toEqual(['docs/', 'src/', 'tests/']);
    expect(proposal.rootCode).toEqual([]);
    expect(parsed(proposal).allowedPaths).toEqual(['docs/', 'src/', 'tests/']);
  });

  it('take a source folder of any name in the language of the suggested manifest', () => {
    const made = tracked({ 'pyproject.toml': '[project]\n', 'widgets/__init__.py': '', 'web/app.js': '' });

    expect(propose(made).profile.allowedPaths).toEqual(['widgets/']);
  });

  it('take a source folder of any known language without a manifest that names one', () => {
    const made = tracked({ Makefile: 'test:\n\ttrue\n', 'lib/a.c': '', 'cmd/main.go': '', 'data/a.csv': '' });

    expect(propose(made).profile.allowedPaths).toEqual(['cmd/', 'lib/']);
  });

  it('follow the manifest a person chose, and so do the commands', () => {
    const made = tracked({ 'package.json': scripts({ test: 'vitest' }), 'pyproject.toml': '[project]\n', 'widgets/a.py': '', 'web/app.js': '' });
    const chosen = proposeProfile(made.repo, made.env, 'pyproject.toml');

    expect(propose(made).profile).toMatchObject({ allowedPaths: ['web/'], commands: { test: 'npm test' } });
    expect(chosen).toMatchObject({ ok: true, value: { profile: { allowedPaths: ['widgets/'], commands: { test: UNITTEST } } } });
  });

  it('hold no link and no name the profile refuses, and keep a space', () => {
    const made = tracked({
      'package.json': scripts({ test: 'node --test' }),
      ' lead/a.js': '',
      'my app/a.js': '',
      'a..b/a.js': '',
      '..up/a.js': '',
      'wild*/a.js': '',
      'line\nbreak/a.js': '',
      'esc\u001b[2K.js': '',
    });
    symlinkSync('my app', join(made.repo, 'linked'));
    worldGit(made, made.repo, 'add', '-A');
    const proposal = propose(made);

    expect(proposal.profile.allowedPaths).toEqual([' lead/', 'a..b/', 'my app/']);
    expect(proposal.rootCode).toEqual([]);
    expect(parsed(proposal).allowedPaths).toEqual([' lead/', 'a..b/', 'my app/']);
  });

  it('name the code in the root and propose no entry for it', () => {
    const made = tracked({ 'go.mod': 'module acme/widgets\n', 'main.go': '', 'main_test.go': '', 'README.md': '' });
    const proposal = propose(made);

    expect(proposal.profile).not.toHaveProperty('allowedPaths');
    expect(proposal.rootCode).toEqual(['main.go', 'main_test.go']);
  });

  it('are left out when the only code lies under .skilled/', () => {
    const made = tracked({ '.skilled/tool.js': '', '.skilled/README.md': '' });
    const proposal = propose(made);

    expect(proposal.profile).not.toHaveProperty('allowedPaths');
    expect(proposal.rootCode).toEqual([]);
  });
});

it('writes nothing', () => {
  const made = world({ 'go.mod': '' });
  rmSync(made.folder, { recursive: true, force: true });
  const before = readdirSync(made.repo);
  propose(made);

  expect(readdirSync(made.repo)).toEqual(before);
  expect(readdirSync(made.env.XDG_STATE_HOME ?? '')).toEqual([]);
});
