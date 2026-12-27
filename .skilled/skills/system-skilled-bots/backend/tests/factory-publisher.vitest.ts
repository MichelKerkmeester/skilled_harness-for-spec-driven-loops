// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Publisher Tests
// ───────────────────────────────────────────────────────────────────
//
// One publish job in the mode open from its first check to its result, the
// refusals of its tree and the exit codes of the program, against a bare
// repository and a fake GitHub on the loopback address. No test reaches the
// login keychain or the real GitHub. The other publisher cases live in the
// files named factory-publisher-*.vitest.ts, so Vitest can run them side by
// side; the shared helpers are in support/factory-publisher-support.ts.

import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { jobRef, readCommit } from '../factory/commit-build.js';
import { jobFile } from '../factory/factory-state.js';
import { planDigest } from '../factory/records.js';
import { runTokenFile } from '../lib/github-app.js';
import { identityStatePaths, writeStateFile } from '../lib/state-root.js';
import { placeOf, WORLD_APP, WORLD_IDENTITY, worldGit, writeFiles, writeItem, writeJob } from './support/factory-support.js';
import {
  addToBase, BRANCH, breakAt, closeFakeGithubs, fakeGithub, openWorld, PLANTED, publish, remoteRefs, storedItem, storedJob, tokenFiles, writes,
} from './support/factory-publisher-support.js';
import { cleanupTemp } from './support.js';

import type { PublishJob } from '../factory/records.js';
import type { FactoryWorld } from './support/factory-support.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const PROGRAM = resolve(import.meta.dirname, '..', '..', 'scripts', 'factory.cjs');
const PACKET = 'specs/factory/001-tickets/001-feature';

afterEach(async () => {
  await closeFakeGithubs();
  cleanupTemp();
});

// ───────────────────────────────────────────────────────────────────
// 2. A NEW PULL REQUEST
// ───────────────────────────────────────────────────────────────────

describe('open', () => {
  it('publishes a clean diff as one commit on one new branch with one pull request, once', async () => {
    const world = openWorld();
    const { clone } = world.loaded.profile;
    const github = await fakeGithub(world);
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });

    const commit = worldGit(world, world.remote, 'rev-parse', BRANCH);
    expect(remoteRefs(world).split('\n')).toEqual([`refs/heads/${BRANCH} ${commit}`, `refs/heads/main ${world.base}`]);
    expect(worldGit(world, world.remote, 'rev-list', '--parents', '-n', '1', commit)).toBe(`${commit} ${world.base}`);
    expect(worldGit(world, world.remote, 'diff-tree', '-r', '--name-only', world.base, commit)).toBe('src/feature.ts');
    expect(worldGit(world, world.remote, 'show', '-s', '--format=%an <%ae>%n%B', commit)).toContain('chore(factory): apply github-12 attempt 1');
    expect(github.pulls).toMatchObject([{ head: BRANCH, base: 'main', title: 'Add a feature' }]);
    expect(storedJob(world)).toMatchObject({ step: 'finished', result: 'published' });
    expect(storedItem(world)).toMatchObject({ state: 'working', branch: BRANCH, headCommit: commit, pullRequest: 1 });
    expect(worldGit(world, clone, 'rev-parse', 'HEAD')).toBe(world.base);

    const sent = github.requests.length;
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
    expect(github.requests).toHaveLength(sent);
  });

  it('leaves no token in the job, the item or the answer, and none in a file', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    const answer = await publish(world, github);
    expect(github.tokens.length).toBeGreaterThan(0);
    const kept = JSON.stringify([answer, storedJob(world), storedItem(world), worldGit(world, world.loaded.profile.clone, 'config', '--list')]);
    for (const { token } of github.tokens) expect(kept).not.toContain(token);
    expect(tokenFiles(world)).toEqual([]);
  });

  it('clears the token that a dead publish of another job left behind, also when it pushes nothing itself', async () => {
    const world = openWorld({ files: {} });
    const { paths, identity } = world.loaded;
    writeStateFile(runTokenFile(paths.botsState, identity, 'run-0'), {
      schemaVersion: 1, runId: 'run-0', repository: identity, host: 'github.com', token: 'ghs_fakeleftover',
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(), pid: spawnSync('true').pid, pidStart: null,
    });
    expect(tokenFiles(world)).toEqual(['run-0.json']);
    expect(await publish(world, await fakeGithub(world))).toEqual({ ok: true, value: 'nothing-to-publish' });
    expect(tokenFiles(world)).toEqual([]);
  });

  it('ends with nothing-to-publish when nothing changed, and sends nothing', async () => {
    const world = openWorld({ files: {} });
    const github = await fakeGithub(world);
    const before = remoteRefs(world);
    expect(await publish(world, github)).toEqual({ ok: true, value: 'nothing-to-publish' });
    expect(storedJob(world).result).toBe('nothing-to-publish');
    expect(github.requests).toEqual([]);
    expect(remoteRefs(world)).toBe(before);
    expect(readCommit(placeOf(world), jobRef('run-1'))).toBeNull();
  });

  it('takes a number from the naming script, and keeps the branch when it starts again', async () => {
    const world = openWorld({ profile: { branchTemplate: 'worktrees/{number}-bot-{item}' } });
    const github = await fakeGithub(world, { failOnce: { status: 500, method: 'POST', path: /\/pulls$/ } });
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'github-unavailable' });
    expect(storedJob(world)).toMatchObject({ step: 'opened', result: null });
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
    expect(github.pulls).toMatchObject([{ head: 'worktrees/001-bot-github-12' }]);
    expect(remoteRefs(world).split('\n')).toHaveLength(2);
  });

  it('gives a second attempt a branch of its own', async () => {
    const world = openWorld({
      profile: { branchTemplate: 'worktrees/{number}-bot-{item}' },
      item: { attempt: 2, branch: 'worktrees/001-bot-github-12', headCommit: 'a'.repeat(40), pullRequest: 9 },
    });
    worldGit(world, world.loaded.profile.clone, 'update-ref', 'refs/remotes/origin/worktrees/001-bot-github-12', world.base);
    const github = await fakeGithub(world);
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
    expect(storedItem(world)).toMatchObject({ branch: 'worktrees/002-bot-github-12', pullRequest: 1 });
  });

  it.each<[string, Parameters<typeof openWorld>[0]]>([
    ['a stored name outside the template', { item: { branch: 'feature/x' }, job: { step: 'committed' } }],
    ['the branch of another attempt', { item: { branch: 'factory/github-12-7' }, job: { step: 'committed' } }],
    ['the base', { profile: { base: BRANCH } }],
    ['a name that git does not take', { profile: { branchTemplate: 'factory/{attempt}-{item}' }, item: { id: 'github-12.lock' }, job: { itemId: 'github-12.lock' } }],
  ])('refuses the branch when it is %s', async (_, input) => {
    const world = openWorld(input);
    const github = await fakeGithub(world);
    const before = remoteRefs(world);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:branch' });
    expect(remoteRefs(world)).toBe(before);
    expect(readCommit(placeOf(world), jobRef('run-1'))).toBeNull();
    expect(writes(github)).toEqual([]);
  });

  it('opens no second pull request when a person closed the first one', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    await breakAt(world, github, 'after:opened');
    github.pulls[0].state = 'closed';
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:pull-request-closed' });
    expect(storedJob(world).result).toBe('refused:pull-request-closed');
    expect(github.pulls).toHaveLength(1);
  });

  it('takes a linked pull request for done, also when a person merged it before the restart', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    await breakAt(world, github, 'after:linked');
    github.pulls[0].state = 'closed';
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
    expect(storedItem(world).pullRequest).toBe(1);
    expect(github.pulls).toHaveLength(1);
  });

  it('does not take the pull request of another repository for its own', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    github.pulls.push({ repository: WORLD_IDENTITY, head: BRANCH, base: 'main', title: 'Not ours', number: 1, headRepository: 'acme/other' });
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
    expect(storedItem(world).pullRequest).toBe(2);
  });

  it('leaves a remote branch of that name as it is', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    worldGit(world, world.loaded.profile.clone, 'push', '-q', world.remote, `${world.base}:refs/heads/${BRANCH}`);
    const before = remoteRefs(world);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'head-moved' });
    expect(storedJob(world).result).toBe('head-moved');
    expect(remoteRefs(world)).toBe(before);
    expect(writes(github)).toEqual([]);
  });

  it('refuses an App key in a file before any request and leaves the job for later', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    const index = join(identityStatePaths(world.loaded.paths.botsState, world.loaded.identity).secrets, 'index.json');
    writeFileSync(index, readFileSync(index, 'utf8').replace('"keychain"', '"file"'));
    expect(await publish(world, github)).toEqual({ ok: false, reason: 'secret-in-file', detail: WORLD_APP.keySecret });
    expect(github.requests).toEqual([]);
    expect(storedJob(world)).toMatchObject({ step: null, result: null });
  });

  it('says in the pull request that the plan changed after it was approved', async () => {
    const spec = '| **Status** | Complete |\n';
    const files = { [`${PACKET}/spec.md`]: spec, [`${PACKET}/plan.md`]: 'New plan.\n' };
    for (const [approved, isChanged] of [['New plan.\n', false], ['Old plan.\n', true]] as const) {
      const world = openWorld({ files, item: { packetPath: PACKET, planDigest: planDigest(spec, approved) } });
      const github = await fakeGithub(world);
      expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
      const { body } = writes(github)[0].body as { body: string };
      expect(body.includes('The plan changed after it was approved.')).toBe(isChanged);
    }
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. REFUSALS OF THE TREE
// ───────────────────────────────────────────────────────────────────

describe('refused tree', () => {
  const lines = (count: number): string => 'x\n'.repeat(count);
  const cases: Array<[word: string, arrange: (world: FactoryWorld, clone: string) => void]> = [
    ['diff-size', (_, clone) => writeFiles(clone, { 'src/long.ts': lines(1501) })],
    ['file-size', (_, clone) => writeFiles(clone, { 'src/big.ts': 'x'.repeat(1024 * 1024 + 1) })],
    ['submodule', (world, clone) => {
      mkdirSync(join(clone, 'src', 'nested'));
      worldGit(world, join(clone, 'src', 'nested'), 'init', '-q');
      writeFiles(join(clone, 'src', 'nested'), { 'a.ts': 'a\n' });
    }],
    ['symlink', (_, clone) => symlinkSync('../../x', join(clone, 'src', 'link'))],
    ['secret-file', (_, clone) => writeFiles(clone, { 'src/.env': 'A=b\n' })],
    ['protected-path', (_, clone) => writeFiles(clone, { '.github/workflows/x.yml': 'on: push\n' })],
    ['path-not-allowed', (_, clone) => writeFiles(clone, { 'docs/x.md': 'x\n' })],
    ['test-deleted', (world, clone) => {
      addToBase(world, { 'src/a.test.ts': 'test\n' });
      rmSync(join(clone, 'src', 'a.test.ts'));
    }],
    ['test-skipped', (_, clone) => writeFiles(clone, { 'src/a.test.ts': "it.skip('a', () => {});\n" })],
    ['secret', (_, clone) => writeFiles(clone, { 'src/a.ts': `const a = '${PLANTED}';\n` })],
    ['packet-unfinished', (world, clone) => {
      writeItem(world, { packetPath: PACKET });
      writeFiles(clone, { [`${PACKET}/spec.md`]: '| **Status** | Draft |\n' });
    }],
    ['git-head', (world, clone) => worldGit(world, clone, 'commit', '-q', '--allow-empty', '-m', 'chore: bot')],
    ['git-config', (world, clone) => worldGit(world, clone, 'config', 'core.sshCommand', 'touch x')],
    ['git-filter', (_, clone) => writeFiles(clone, { 'src/.gitattributes': '*.ts filter=x\n', 'src/a.ts': 'a\n' })],
    ['tree-build-failed', (world, clone) => {
      // A folder's tree, because without the root tree the profile read refuses before the build starts.
      const tree = worldGit(world, clone, 'rev-parse', `${world.base}:src`);
      rmSync(join(clone, '.git', 'objects', tree.slice(0, 2), tree.slice(2)));
    }],
  ];

  it.each(cases)('ends as %s with no commit, no push and no write to GitHub', async (word, arrange) => {
    const world = openWorld({ files: {} });
    arrange(world, world.loaded.profile.clone);
    const github = await fakeGithub(world);
    const before = remoteRefs(world);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: `refused:${word}` });
    expect(storedJob(world).result).toBe(`refused:${word}`);
    expect(remoteRefs(world)).toBe(before);
    expect(readCommit(placeOf(world), jobRef('run-1'))).toBeNull();
    expect(writes(github)).toEqual([]);
  });

  it.each<[string, Parameters<typeof openWorld>[0]]>([
    ['the job text', { job: { text: `The key is ${PLANTED}.` } }],
    ['the job text in base64', { job: { text: `See ${Buffer.from(PLANTED).toString('base64')}` } }],
    ['the ticket title', { item: { title: `Use ${PLANTED}` } }],
    ['a file name', { files: { [`src/${PLANTED}.ts`]: 'a\n' } }],
  ])('sends no request that holds a stored value from %s', async (_, input) => {
    const world = openWorld(input);
    const github = await fakeGithub(world);
    const answer = await publish(world, github);
    expect(answer).toMatchObject({ ok: false, reason: 'refused:secret', detail: 'vault:planted' });
    expect(github.requests).toEqual([]);
    expect(remoteRefs(world).split('\n')).toHaveLength(1);
  });

  it.each([
    ['a stored value', `src/${PLANTED}.ts`, 'left out, because it holds a secret'],
    ['a line break', 'src/a\nrefused.ts', 'src/a refused.ts'],
    ['signs that end a line or turn the text', 'src/a\u2028\u202erefused.ts', 'src/a refused.ts'],
  ])('answers without %s that a bot put in a file name', async (_, path, detail) => {
    const world = openWorld({ files: { 'src/.gitattributes': '*.ts filter=x\n', [path]: 'a\n' } });
    const github = await fakeGithub(world);
    const answer = await publish(world, github);
    expect(answer).toEqual({ ok: false, reason: 'refused:git-filter', detail });
    // Whoever reads the job later learns the file too, and gets the cleaned text.
    expect(storedJob(world).detail).toBe(detail);
    expect(await publish(world, github)).toEqual(answer);
  });

  it('checks the stored commit again before it pushes', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    await breakAt(world, github, 'after:committed');
    writeStateFile(world.loaded.paths.profile, { ...(JSON.parse(readFileSync(world.loaded.paths.profile, 'utf8')) as object), allowedPaths: ['lib/'] });
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:path-not-allowed' });
    expect(remoteRefs(world).split('\n')).toHaveLength(1);
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. PROGRAM
// ───────────────────────────────────────────────────────────────────

describe('program', () => {
  function program(world: FactoryWorld, ...args: string[]): { code: number | null; out: string; err: string } {
    const run = spawnSync(process.execPath, [PROGRAM, ...args], { cwd: world.loaded.profile.clone, env: world.env, encoding: 'utf8' });
    return { code: run.status, out: run.stdout, err: run.stderr };
  }

  // Each of these answers comes before the vault is read, which the program could only do for real.
  it('maps each answer to its exit code', () => {
    const world = openWorld();
    const stored = (result: PublishJob['result']): void => void writeJob(world, { step: 'finished', result });
    for (const result of ['published', 'commented', 'nothing-to-publish'] as const) {
      stored(result);
      expect(program(world, 'publish', 'run-1')).toEqual({ code: 0, out: `${result}\n`, err: '' });
    }
    for (const result of ['refused:secret', 'head-moved', 'not-approved'] as const) {
      stored(result);
      expect(program(world, 'publish', 'run-1')).toEqual({ code: 4, out: '', err: `${result}\n` });
    }
    expect(JSON.parse(program(world, 'publish', 'run-1', '--json').out)).toEqual({ ok: false, reason: 'not-approved' });
    stored('published');
    expect(JSON.parse(program(world, 'publish', 'run-1', '--json').out)).toEqual({ ok: true, result: 'published' });

    const missing = program(world, 'publish', 'run-2');
    expect(missing).toMatchObject({ code: 1, out: '' });
    expect(missing.err).toMatch(/^job-missing: /);
    writeFileSync(jobFile(world.loaded.paths, 'run-1'), 'x');
    expect(program(world, 'publish', 'run-1')).toMatchObject({ code: 1, out: '' });
    expect(program(world, 'publish')).toMatchObject({ code: 2, out: '' });
    expect(program(world, 'publish', 'run-1', 'run-2')).toMatchObject({ code: 2, out: '' });
  });

  // The program reads the vault before it builds a tree, so a module hook gives this answer in the publisher's place.
  it('exits 1 for a tree build that ran out of time', () => {
    const asModule = (code: string): string => `data:text/javascript,${encodeURIComponent(code)}`;
    const answer = asModule("export const publishJob = async () => ({ ok: false, reason: 'tree-build-timeout' });");
    const hook = asModule(`import { registerHooks } from 'node:module';
      registerHooks({ resolve: (name, context, next) => name.endsWith('/factory/publisher.ts')
        ? { url: ${JSON.stringify(answer)}, shortCircuit: true } : next(name, context) });`);
    const world = openWorld();
    const hooked = { ...world, env: { ...world.env, NODE_OPTIONS: `--import ${hook}` } };
    expect(program(hooked, 'publish', 'run-1')).toEqual({ code: 1, out: '', err: 'tree-build-timeout\n' });
  });
});
