// ───────────────────────────────────────────────────────────────────
// MODULE: Test Support
// ───────────────────────────────────────────────────────────────────
//
// Every test works in temp folders outside the checkout: a temp state root,
// temp repositories and a temp Skilled tree. Git runs with a temp HOME and
// no system config, so a developer's own git settings or a CI's
// GITHUB_REPOSITORY never change what a test resolves.

import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { afterAll } from 'vitest';

const made: string[] = [];

/** A fresh temp folder, removed by cleanupTemp. */
export function tempDir(prefix = 'bots-test-'): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  made.push(dir);
  return dir;
}

/** Remove every temp folder this file made. */
export function cleanupTemp(): void {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
}

/**
 * The marker every bots child a test spawns carries, so the child refuses the
 * real Messages database and osascript as the test runner itself does. A test
 * that builds a child's environment by hand spreads this into it.
 */
export const TEST_MARKER_ENV: Readonly<Record<string, string>> = Object.freeze({ SKILLED_BOTS_TEST: '1' });

/** An environment that hides the caller's git config and repository variables. */
export function isolatedEnv(stateHome?: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    HOME: tempDir('bots-home-'),
    GIT_CONFIG_NOSYSTEM: '1',
    ...TEST_MARKER_ENV,
  };
  if (stateHome !== undefined) env.XDG_STATE_HOME = stateHome;
  return env;
}

function git(cwd: string, args: string[]): void {
  execFileSync('git', ['-C', cwd, ...args], { env: isolatedEnv(), stdio: 'ignore' });
}

// A git init per call costs a git process and the result never differs, so each
// repository copies one template built once per test file, outside cleanupTemp.
let emptyRepoTemplate: string | null = null;

function emptyRepo(): string {
  if (emptyRepoTemplate !== null) return emptyRepoTemplate;
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'bots-repo-template-')));
  git(dir, ['init', '-q']);
  emptyRepoTemplate = dir;
  return emptyRepoTemplate;
}

afterAll(() => {
  if (emptyRepoTemplate === null) return;
  rmSync(emptyRepoTemplate, { recursive: true, force: true });
  emptyRepoTemplate = null;
});

/** A temp git repository, with an origin remote when one is given. */
export function tempRepo(origin?: string): string {
  const dir = tempDir('bots-repo-');
  cpSync(emptyRepo(), dir, { recursive: true });
  if (origin !== undefined) git(dir, ['remote', 'add', 'origin', origin]);
  return dir;
}

/** Write bots/config.json into a checkout. */
export function writeConfig(checkoutRoot: string, config: unknown): void {
  mkdirSync(join(checkoutRoot, 'bots'), { recursive: true });
  writeFileSync(join(checkoutRoot, 'bots', 'config.json'), JSON.stringify(config));
}

/**
 * A temp Skilled tree: a git repository holding `.skilled/skills/.state/`,
 * whose .gitignore carries the repository's own ignore line, or none.
 */
export function tempSkilledTree(ignored: boolean): string {
  const tree = tempRepo();
  mkdirSync(join(tree, '.skilled', 'skills', '.state'), { recursive: true });
  if (ignored) writeFileSync(join(tree, '.gitignore'), '.skilled/skills/.state/*/*\n');
  return tree;
}

/** Run git in a folder and return what it printed without the line end. */
export function worldGit(world: { env: NodeJS.ProcessEnv }, cwd: string, ...args: string[]): string {
  const run = spawnSync('git', ['-C', cwd, ...args], { env: world.env, encoding: 'utf8' });
  if (run.status !== 0) throw new Error(`git ${args.join(' ')}: ${run.stderr}`);
  return run.stdout.trimEnd();
}

/** Write files under a folder, making the folders on the way. */
export function writeFiles(folder: string, files: Readonly<Record<string, string>>): void {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), text);
  }
}

/** The checkout this suite runs from, which no test may write into. */
export const REAL_CHECKOUT = resolve(import.meta.dirname, '..', '..', '..', '..', '..');

/**
 * False only in the public copy, which holds the bots without the rest of Skilled. A case that needs a part
 * from outside the bots skips on this alone, so a part that is renamed inside Skilled fails its case.
 */
export const HAS_SKILLED = existsSync(join(REAL_CHECKOUT, '.skilled', 'skills', 'system-spec-kit', 'SKILL.md'));
