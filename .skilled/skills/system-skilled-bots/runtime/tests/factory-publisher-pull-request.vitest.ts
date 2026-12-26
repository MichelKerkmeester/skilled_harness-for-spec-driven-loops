// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Publisher Pull Request Tests
// ───────────────────────────────────────────────────────────────────
//
// The publishes that work on a pull request or a branch a person owns: a
// commit on a pull request, a comment, and a commit that a repair round
// already built. Against a bare repository and a fake GitHub on the
// loopback address; no test reaches the keychain or GitHub.

import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { commitTree, jobRef, readCommit, roundRef } from '../factory/commit-build.js';
import { DESIGN_MAP_FILE } from '../factory/design-map.js';
import { itemFile, jobFile } from '../factory/factory-state.js';
import { commentMarker } from '../factory/outgoing-text.js';
import { publishJob } from '../factory/publisher.js';
import { writeStateFile } from '../lib/state-root.js';
import { makeFactoryWorld, placeOf, worldGit, writeFiles, writeItem, writeJob, writeSharedRun } from './support/factory-support.js';
import {
  addToBase, BRANCH, breakAt, closeFakeGithubs, commentWorld, fakeGithub, PLANTED, publish, remoteRefs, storedItem, storedJob, tokenFiles, updateWorld, writes,
} from './support/factory-publisher-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { ParityPublishJob, PublishPoint } from '../factory/publisher.js';
import type { FakeGithub } from './support/fake-github.js';
import type { UpdateWorld } from './support/factory-publisher-support.js';
import type { FactoryWorld } from './support/factory-support.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

afterEach(async () => {
  await closeFakeGithubs();
  cleanupTemp();
});

// ───────────────────────────────────────────────────────────────────
// 2. A COMMIT ON A PULL REQUEST
// ───────────────────────────────────────────────────────────────────

describe('update', () => {
  it('adds one commit on the pull request head and leaves the clone as it was', async () => {
    const { world, tree, github } = await updateWorld({ job: { text: 'Fixed it, @octocat.' } });
    const { clone } = world.loaded.profile;
    const state = (): string[] => [worldGit(world, clone, 'rev-parse', 'HEAD'), worldGit(world, clone, 'status', '--porcelain', '--branch')];
    const before = state();
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });

    const commit = worldGit(world, world.remote, 'rev-parse', tree.branch);
    expect(worldGit(world, world.remote, 'rev-list', '--parents', '-n', '1', commit)).toBe(`${commit} ${tree.head}`);
    // The link that the runner made is no change of the bot.
    expect(worldGit(world, world.remote, 'diff-tree', '-r', '--name-only', tree.head, commit)).toBe('src/feature.ts');
    expect(state()).toEqual(before);
    expect(storedItem(world, 'pr-1')).toMatchObject({ branch: tree.branch, headCommit: commit, pullRequest: 1 });
    expect(github.pulls).toHaveLength(1);
    expect(github.comments).toMatchObject([{ issue: 1, body: `>     Fixed it, @octocat.\n\n${commentMarker('run-1')}` }]);
  });

  it('finds its branch after the push when the item named none', async () => {
    const { world, tree, github } = await updateWorld();
    writeItem(world, { ...storedItem(world, 'pr-1'), branch: null });
    await breakAt(world, github, 'before:linked');
    const commit = worldGit(world, world.remote, 'rev-parse', tree.branch);
    github.pulls[0].headSha = commit;
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
    expect(storedItem(world, 'pr-1')).toMatchObject({ branch: tree.branch, headCommit: commit, pullRequest: 1 });
  });

  it('posts no comment for an empty text', async () => {
    const { world, github } = await updateWorld();
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
    expect(github.comments).toEqual([]);
  });

  it('ends with nothing-to-publish when the tree is the pull request head', async () => {
    const { world, github } = await updateWorld({ files: {}, job: { text: 'Nothing to do.' } });
    const before = remoteRefs(world);
    expect(await publish(world, github)).toEqual({ ok: true, value: 'nothing-to-publish' });
    expect(remoteRefs(world)).toBe(before);
    expect(writes(github)).toEqual([]);
  });

  it.each<[string, string, (made: UpdateWorld) => void]>([
    ['head-moved', 'a person pushed and GitHub shows it', ({ github }) => { github.pulls[0].headSha = 'b'.repeat(40); }],
    ['head-moved', 'a person pushed and GitHub does not show it yet', ({ world }) => {
      worldGit(world, world.remote, 'update-ref', `refs/heads/${BRANCH}`, world.base);
    }],
    ['refused:pull-request-foreign', 'the head is in another repository', ({ github }) => { github.pulls[0].headRepository = 'someone/widgets'; }],
    ['refused:pull-request-closed', 'the pull request is closed', ({ github }) => { github.pulls[0].state = 'closed'; }],
    ['refused:pull-request-closed', 'the pull request does not exist', ({ github }) => { github.pulls.pop(); }],
    ['refused:git-pointer', 'the tree points to another git folder', ({ tree, world }) => writeFileSync(join(tree.folder, '.git'), `gitdir: ${world.remote}\n`)],
  ])('ends as %s when %s', async (result, _, arrange) => {
    const made = await updateWorld();
    arrange(made);
    const before = remoteRefs(made.world);
    expect(await publish(made.world, made.github)).toMatchObject({ ok: false, reason: result });
    expect(storedJob(made.world).result).toBe(result);
    expect(remoteRefs(made.world)).toBe(before);
    expect(writes(made.github)).toEqual([]);
  });

  it('refuses a pull request branch that the template could not give', async () => {
    const { world, github } = await updateWorld({ branch: 'feature/x' });
    const before = remoteRefs(world);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:branch' });
    expect(remoteRefs(world)).toBe(before);
  });

  it('refuses a stored value in the comment before anything is pushed', async () => {
    const { world, github } = await updateWorld({ job: { text: PLANTED } });
    const before = remoteRefs(world);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:secret' });
    expect(remoteRefs(world)).toBe(before);
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. A COMMENT
// ───────────────────────────────────────────────────────────────────

describe('comment', () => {
  it('posts one comment after two starts, and changes no ref', async () => {
    const { world, github } = await commentWorld();
    const before = remoteRefs(world);
    await breakAt(world, github, 'after:linked');
    // The comment is out, so what a person pushed since no longer matters.
    github.pulls[0].headSha = 'b'.repeat(40);
    expect(await publish(world, github)).toEqual({ ok: true, value: 'commented' });
    const sent = github.requests.length;
    expect(await publish(world, github)).toEqual({ ok: true, value: 'commented' });
    expect(github.requests).toHaveLength(sent);
    expect(github.comments).toMatchObject([{ issue: 1, body: `Two findings.\n\n${commentMarker('run-1')}` }]);
    expect(remoteRefs(world)).toBe(before);
    expect(readCommit(placeOf(world), jobRef('run-1'))).toBeNull();
  });

  it('looks at the head again when the comment was not posted yet', async () => {
    const { world, github } = await commentWorld();
    await breakAt(world, github, 'before:linked');
    github.pulls[0].headSha = 'b'.repeat(40);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'head-moved' });
    expect(github.comments).toEqual([]);
  });

  it('does not take the marker inside the text of another job for its own', async () => {
    const { world, github } = await commentWorld({ id: 'run-0', runId: null, text: `Seen.\n\n${commentMarker('run-1')}\n\nMore.` });
    expect(await publish(world, github, { jobId: 'run-0' })).toEqual({ ok: true, value: 'commented' });
    writeJob(world, { itemId: 'pr-1', botId: 'factory-fix', mode: 'comment', expectedHead: github.pulls[0].headSha, pullRequest: 1 });
    expect(await publish(world, github)).toEqual({ ok: true, value: 'commented' });
    expect(github.comments).toHaveLength(2);
  });

  it('refuses an empty text and a missing item, and sends nothing', async () => {
    const { world, github } = await commentWorld();
    writeStateFile(jobFile(world.loaded.paths, 'run-1'), { ...storedJob(world), text: ' ' });
    expect(await publish(world, github)).toEqual({ ok: false, reason: 'refused:job-invalid', detail: 'text' });
    writeStateFile(jobFile(world.loaded.paths, 'run-1'), { ...storedJob(world), text: 'x', result: null });
    rmSync(itemFile(world.loaded.paths, 'pr-1'));
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:item-missing' });
    expect(storedJob(world).result).toBe('refused:item-missing');
    expect(github.requests).toEqual([]);
  });

  it('refuses a stored value before any request', async () => {
    const { world, github } = await commentWorld({ text: `It prints ${PLANTED}.` });
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:secret' });
    expect(github.requests).toEqual([]);
  });

  it('refuses a closed pull request', async () => {
    const { world, github } = await commentWorld();
    github.pulls[0].state = 'closed';
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:pull-request-closed' });
    expect(writes(github)).toEqual([]);
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. A COMMIT THAT IS ALREADY BUILT
// ───────────────────────────────────────────────────────────────────

describe('source commit', () => {
  const CHECKED = 'feature/checkout';
  const FIX_BRANCH = 'factory/parity-86abc-1';
  const JOB = 'parity-86abc-1';
  const PAGE = 'src/Page.tsx';
  const COPY = '<main>\n  <span data-part="total" className="a">x</span>\n</main>\n';
  const MAP = JSON.stringify({
    version: 1,
    entries: {
      Checkout: { design: 'https://www.figma.com/design/abc/x?node-id=1-2', at: 'app:/checkout?fixture=design', root: 'main', parts: { Total: '[data-part="total"]' } },
    },
  });

  interface SourceWorld {
    world: FactoryWorld;
    github: FakeGithub;
    /** The commit of the person's branch that was checked. */
    start: string;
    source: string;
  }

  /** A kept repair round on a person's branch, while the clone stands on the base. */
  async function sourceWorld(files: Record<string, string>, job: Partial<ParityPublishJob> = {}): Promise<SourceWorld> {
    const world = makeFactoryWorld({ bots: { 'factory-parity': { rule: 'parity' } } });
    const { clone } = world.loaded.profile;
    addToBase(world, { [DESIGN_MAP_FILE]: MAP });
    const folder = join(tempDir('factory-round-'), 'tree');
    worldGit(world, clone, 'worktree', 'add', '-q', '--detach', folder, 'HEAD');
    writeFiles(folder, { [PAGE]: COPY });
    worldGit(world, folder, 'add', '-A');
    worldGit(world, folder, 'commit', '-q', '-m', 'feat: checkout');
    worldGit(world, folder, 'push', '-q', world.remote, `HEAD:refs/heads/${CHECKED}`);
    const start = worldGit(world, folder, 'rev-parse', 'HEAD');
    writeFiles(folder, files);
    worldGit(world, folder, 'add', '-A');
    const built = commitTree(placeOf(world), {
      tree: worldGit(world, folder, 'write-tree'), parent: start, message: 'fix: round', ref: roundRef('parity-86abc', '1', 1),
    });
    if (!built.ok) throw new Error(built.reason);
    writeSharedRun(world, 'run-1', 'factory-parity');
    writeItem(world, { id: 'parity-86abc', kind: 'parity', source: 'clickup' });
    const fields: Partial<ParityPublishJob> = {
      id: JOB, itemId: 'parity-86abc', botId: 'factory-parity', workFolder: '/nonexistent-tree', baseCommit: start,
      baseBranch: CHECKED, sourceCommit: built.value, branchFiles: [PAGE], text: 'Two layers fixed.', ...job,
    };
    writeJob(world, fields);
    return { world, github: await fakeGithub(world), start, source: built.value };
  }

  const FIXED = { [PAGE]: COPY.replace('"a"', '"b"') };
  const send = ({ world, github }: SourceWorld): ReturnType<typeof publishJob> => publish(world, github, { jobId: JOB });
  const bodyOf = (github: FakeGithub): string => (writes(github)[0].body as { body: string }).body;

  /** What a person does to the checked branch from another computer. */
  function pushElsewhere({ world }: SourceWorld, from: string, ...force: string[]): string {
    const folder = tempDir('factory-person-');
    worldGit(world, folder, 'clone', '-q', world.remote, '.');
    worldGit(world, folder, 'checkout', '-q', '-B', 'own', from);
    worldGit(world, folder, 'commit', '-q', '--allow-empty', '-m', 'feat: more');
    worldGit(world, folder, 'push', '-q', ...force, 'origin', `HEAD:refs/heads/${CHECKED}`);
    return worldGit(world, folder, 'rev-parse', 'HEAD');
  }

  it('pushes that very commit to a new branch and asks to merge it into the checked one', async () => {
    const made = await sourceWorld(FIXED);
    const { world, github, start, source } = made;
    const { clone } = world.loaded.profile;
    const head = worldGit(world, clone, 'rev-parse', 'HEAD');
    expect(await send(made)).toEqual({ ok: true, value: 'published' });
    expect(worldGit(world, world.remote, 'rev-parse', FIX_BRANCH, CHECKED).split('\n')).toEqual([source, start]);
    expect(github.pulls).toMatchObject([{ head: FIX_BRANCH, base: CHECKED }]);
    expect(bodyOf(github)).not.toContain('branch is now at');
    expect(storedItem(world, 'parity-86abc')).toMatchObject({ branch: FIX_BRANCH, headCommit: source, pullRequest: 1 });
    expect(readCommit(placeOf(world), jobRef(JOB))).toBeNull();
    expect(worldGit(world, clone, 'rev-parse', 'HEAD')).toBe(head);
    expect(tokenFiles(world)).toEqual([]);
  });

  it('names both commits once when the checked branch moved on, also after a restart', async () => {
    const made = await sourceWorld(FIXED);
    const { world, github, start } = made;
    const now = pushElsewhere(made, `origin/${CHECKED}`);
    await breakAt(world, github, 'before:opened', { jobId: JOB });
    expect(await send(made)).toEqual({ ok: true, value: 'published' });
    expect(bodyOf(github).split(`checked at ${start}, branch is now at ${now}`)).toHaveLength(2);
    expect(bodyOf(github)).toContain('Two layers fixed.');
    expect(worldGit(world, world.remote, 'rev-parse', CHECKED)).toBe(now);
  });

  it.each<[string, (made: SourceWorld) => void]>([
    ['rewritten', (made) => void pushElsewhere(made, 'origin/main', '--force')],
    ['deleted', ({ world }) => void worldGit(world, world.remote, 'update-ref', '-d', `refs/heads/${CHECKED}`)],
  ])('ends as head-moved when the checked branch was %s', async (_, arrange) => {
    const made = await sourceWorld(FIXED);
    arrange(made);
    const before = remoteRefs(made.world);
    expect(await send(made)).toMatchObject({ ok: false, reason: 'head-moved' });
    expect(remoteRefs(made.world)).toBe(before);
    expect(writes(made.github)).toEqual([]);
  });

  it.each<PublishPoint>(['after:checked', 'before:pushed', 'after:pushed', 'after:opened', 'after:linked'])('is published once after a stop at %s', async (point) => {
    const made = await sourceWorld(FIXED);
    await breakAt(made.world, made.github, point, { jobId: JOB });
    expect(await send(made)).toEqual({ ok: true, value: 'published' });
    expect(worldGit(made.world, made.world.remote, 'rev-parse', FIX_BRANCH)).toBe(made.source);
    expect(made.github.pulls).toHaveLength(1);
  });

  it.each<[string, Record<string, string>]>([
    ['measuring-attribute', { [PAGE]: COPY.replace('<span data-part="total"', '<b data-part="total"') }],
    ['fixture-switch', { ...FIXED, 'src/data.ts': "export const isWide = location.search.includes('fixture=design');\n" }],
    ['protected-path', { ...FIXED, [DESIGN_MAP_FILE]: '{}' }],
  ])('runs the guard again and refuses a round as %s', async (word, files) => {
    const made = await sourceWorld(files);
    expect(await send(made)).toMatchObject({ ok: false, reason: `refused:${word}` });
    expect(made.github.requests).toEqual([]);
  });

  it('refuses a stored job that does not say which files the branch changed', async () => {
    const made = await sourceWorld(FIXED, { branchFiles: undefined });
    const before = remoteRefs(made.world);
    expect(await send(made)).toMatchObject({ ok: false, reason: 'refused:not-changed-by-branch', detail: 'the files of the checked branch are not known' });
    expect(remoteRefs(made.world)).toBe(before);
    expect(made.github.requests).toEqual([]);
  });

  it('lets a measuring attribute move in a file that the job lists for a copied component', async () => {
    const made = await sourceWorld({ [PAGE]: COPY.replace('<span data-part="total"', '<b data-part="total"') }, { oneOffFiles: [PAGE] });
    expect(await send(made)).toEqual({ ok: true, value: 'published' });
  });

  it.each<[string, string, (made: SourceWorld) => void]>([
    ['job-invalid', 'a commit that no round made', ({ world, start }) => {
      const other = worldGit(world, world.loaded.profile.clone, 'commit-tree', `${start}^{tree}`, '-p', start, '-m', 'x');
      writeJob(world, { ...storedJob(world, JOB), sourceCommit: other });
    }],
    ['job-invalid', 'a job that writes to a pull request', ({ world, start }) => {
      writeJob(world, { ...storedJob(world, JOB), mode: 'update', pullRequest: 1, expectedHead: start });
    }],
    ['tree-build-failed', 'a round on another start commit', ({ world }) => writeJob(world, { ...storedJob(world, JOB), baseCommit: worldGit(world, world.loaded.profile.clone, 'rev-parse', 'HEAD') })],
    ['git-head', 'a clone that left its recorded commit', ({ world }) => worldGit(world, world.loaded.profile.clone, 'commit', '-q', '--allow-empty', '-m', 'chore: bot')],
  ])('refuses as %s %s', async (word, _, arrange) => {
    const made = await sourceWorld(FIXED);
    arrange(made);
    const before = remoteRefs(made.world);
    expect(await send(made)).toMatchObject({ ok: false, reason: `refused:${word}` });
    expect(remoteRefs(made.world)).toBe(before);
    expect(made.github.requests).toEqual([]);
  });
});
