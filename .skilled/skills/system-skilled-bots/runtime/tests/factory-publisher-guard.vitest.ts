// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Publisher Guard Tests
// ───────────────────────────────────────────────────────────────────
//
// What keeps a publish from finishing: failures that leave the job for the
// next start, the approval a planned or protected change needs, and the rule
// files only some bots may change. Against a bare repository and a fake
// GitHub on the loopback address; no test reaches the keychain or GitHub.

import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { acquireFactoryLock, itemFile, jobFile } from '../factory/factory-state.js';
import { writeNeedsYouItem } from '../lib/needs-you.js';
import { writeStateFile } from '../lib/state-root.js';
import { makeFactoryWorld, worldGit, writeFiles, writeItem, writeJob, writeSharedRun } from './support/factory-support.js';
import {
  addToBase, closeFakeGithubs, drive, fakeGithub, openWorld, parkQuestion, publish, remoteRefs, storedItem, storedJob, vaultOf,
} from './support/factory-publisher-support.js';
import { cleanupTemp } from './support.js';

import type { PublishInput } from '../factory/publisher.js';
import type { NeedsYouAnswer } from '../lib/needs-you.js';
import type { FakeGithubOptions } from './support/fake-github.js';
import type { FactoryWorld } from './support/factory-support.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

afterEach(async () => {
  await closeFakeGithubs();
  cleanupTemp();
});

// ───────────────────────────────────────────────────────────────────
// 2. FAILURES THAT LEAVE THE JOB
// ───────────────────────────────────────────────────────────────────

describe('failure', () => {
  const failures: Array<[string, { arrange?: (world: FactoryWorld) => void; github?: Partial<FakeGithubOptions>; input?: Partial<PublishInput>; profile?: Record<string, unknown> }]> = [
    ['baseline-missing', { arrange: (world) => rmSync(world.loaded.paths.gitBaseline) }],
    ['naming-failed', {
      profile: { branchTemplate: 'worktrees/{number}-bot-{item}' },
      arrange: (world) => void mkdirSync(join(world.loaded.profile.clone, '.git', 'worktrees-number.highwater')),
    }],
    ['push-failed', { input: { pushUrl: '/nonexistent-remote' } }],
    ['github-auth', { github: { installationId: 1 } }],
    ['github-permission-missing', { github: { refusePermission: 'contents' } }],
    ['github-unavailable', { github: { failOnce: { status: 500 } } }],
  ];

  it.each(failures)('%s keeps the result open for the next start', async (reason, { arrange, github: options, input, profile }) => {
    const world = openWorld({ profile });
    arrange?.(world);
    const github = await fakeGithub(world, options);
    expect(await publish(world, github, input)).toMatchObject({ ok: false, reason });
    expect(storedJob(world).result).toBeNull();
    expect(github.pulls).toEqual([]);
  });

  it('publishes at the next start after a tree build ran out of time', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    expect(await publish(world, github, { treeTimeoutMs: 1 })).toMatchObject({ ok: false, reason: 'tree-build-timeout' });
    expect(storedJob(world)).toMatchObject({ step: 'checked', result: null });
    expect(readdirSync(world.loaded.paths.root)).not.toContain('commit-index');
    expect(github.requests).toEqual([]);
    // It also needs the lock, which the first start has to have given back.
    expect(await publish(world, github)).toEqual({ ok: true, value: 'published' });
  });

  it('says when the vault cannot be read or holds no App key', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    const vault = vaultOf(world);
    const unread = { ok: false, reason: 'secret-store-unreadable', detail: 'locked' } as const;
    expect(await publish(world, github, { vault: { ...vault, known: () => unread } })).toEqual(unread);
    expect(await publish(world, github, { vault: { ...vault, read: () => unread } })).toEqual(unread);
    const none = { ok: false, reason: 'secret-unknown', detail: 'no such name' } as const;
    expect(await publish(world, github, { vault: { ...vault, read: () => none } })).toMatchObject({ ok: false, reason: 'github-auth' });
    expect(storedJob(world).result).toBeNull();
    expect(github.requests).toEqual([]);
  });

  it('names a job that is missing or no JSON', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    expect(await publish(world, github, { jobId: 'run-2' })).toMatchObject({ ok: false, reason: 'job-missing' });
    expect(await publish(world, github, { jobId: '../run-1' })).toMatchObject({ ok: false, reason: 'job-missing' });
    writeFileSync(jobFile(world.loaded.paths, 'run-1'), '{"version":');
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'job-unreadable' });
  });

  // A disk that ignores case opens the job under this name, and on any other there is none.
  it('keeps the result of a job that is asked for in another case', async () => {
    const world = openWorld({ job: { step: 'finished', result: 'published' } });
    expect(await publish(world, await fakeGithub(world), { jobId: 'RUN-1' })).toMatchObject({ ok: false, reason: 'job-missing' });
    expect(storedJob(world).result).toBe('published');
  });

  it('ends a job that no later start could finish', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    writeStateFile(jobFile(world.loaded.paths, 'run-1'), { ...storedJob(world), baseCommit: 'main' });
    expect(await publish(world, github)).toEqual({ ok: false, reason: 'refused:job-invalid', detail: 'baseCommit' });
    expect(storedJob(world).result).toBe('refused:job-invalid');
    writeJob(world, { botId: 'factory-other' });
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:job-invalid', detail: 'botId' });
    writeStateFile(jobFile(world.loaded.paths, 'run-1'), { ...storedJob(world), id: 'run-7', result: null });
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:job-invalid', detail: 'id' });
    writeJob(world);
    writeFileSync(itemFile(world.loaded.paths, 'github-12'), '{}');
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:item-invalid' });
    expect(storedJob(world).result).toBe('refused:item-invalid');
  });

  it('writes to no other item when the stored one names another id', async () => {
    const world = openWorld();
    const other = writeItem(world, { id: 'github-13' });
    writeStateFile(itemFile(world.loaded.paths, 'github-12'), other);
    expect(await publish(world, await fakeGithub(world))).toEqual({ ok: false, reason: 'refused:item-invalid', detail: 'id' });
    expect(storedItem(world, 'github-13')).toEqual(other);
  });

  it('lets one process work at a time, and a child of the holder beside it', async () => {
    const world = openWorld();
    const github = await fakeGithub(world);
    const lock = acquireFactoryLock(world.loaded.paths.lock);
    if (!lock.ok) throw new Error(lock.reason);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'locked' });
    expect(storedJob(world).step).toBeNull();
    expect(await drive(world, github, null)).toEqual({ signal: null, out: '{"ok":true,"value":"published"}', err: '' });
    lock.value.release();
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. WHAT A PERSON APPROVED
// ───────────────────────────────────────────────────────────────────

describe('approval', () => {
  const planned = { profile: { bots: { 'factory-ticket': { rule: 'ticket', stops: ['plan'] } } }, job: { questionId: 'ask-1' } };
  const answers: Array<[string, string, Partial<NeedsYouAnswer> | null | undefined]> = [
    ['published', 'approve by a person', {}],
    ['published', 'approve with a remark', { text: 'approve: go ahead' }],
    ['not-approved', 'no question on record', undefined],
    ['not-approved', 'a question without an answer', null],
    ['not-approved', 'a change', { text: 'change: smaller steps' }],
    ['not-approved', 'a reject', { text: 'reject' }],
    ['not-approved', 'a word that only begins like it', { text: 'approved? no, wait' }],
    ['not-approved', 'approve with the scope deny', { scope: 'deny' }],
    ['not-approved', 'approve by nobody', { by: null }],
    ['not-approved', 'approve by a standing grant', { grantId: 'grant-1' }],
  ];

  it.each(answers)('ends as %s for %s', async (result, _, answer) => {
    const world = openWorld(planned);
    if (answer !== undefined) parkQuestion(world, answer);
    const github = await fakeGithub(world);
    const before = remoteRefs(world);
    await publish(world, github);
    expect(storedJob(world).result).toBe(result);
    if (result === 'published') return;
    expect(remoteRefs(world)).toBe(before);
    expect(github.requests).toEqual([]);
  });

  it('does not publish a planned change that names no question', async () => {
    const world = openWorld({ ...planned, job: { questionId: null } });
    expect(await publish(world, await fakeGithub(world))).toMatchObject({ ok: false, reason: 'not-approved' });
  });

  it('takes no approval that a person gave to another bot', async () => {
    const world = openWorld(planned);
    parkQuestion(world, {}, 'May I rename the label?', 'factory-upkeep');
    expect(await publish(world, await fakeGithub(world))).toMatchObject({ ok: false, reason: 'not-approved' });
    expect(remoteRefs(world).split('\n')).toHaveLength(1);
  });

  it('refuses a job that names another bot than its run, whose stops would then not count', async () => {
    const world = openWorld({ profile: { bots: { ...planned.profile.bots, 'factory-upkeep': { rule: 'upkeep' } } }, job: { botId: 'factory-upkeep' } });
    expect(await publish(world, await fakeGithub(world))).toEqual({ ok: false, reason: 'refused:job-invalid', detail: 'botId' });
    expect(remoteRefs(world).split('\n')).toHaveLength(1);
  });

  const guarded = { profile: { bots: { 'factory-ticket': { rule: 'ticket', stops: ['protected-path'] } } }, job: { questionId: 'ask-1' } };
  const question = 'May I change docs/AGENTS.md?';

  it.each<[string, string, Partial<NeedsYouAnswer>]>([
    ['published', 'docs/AGENTS.md', {}],
    ['refused:protected-path', 'AGENTS.md', {}],
    ['not-approved', 'docs/AGENTS.md', { text: 'reject' }],
    ['not-approved', 'docs/AGENTS.md', { text: 'approve nothing yet, wait' }],
    ['not-approved', 'docs/AGENTS.md', { text: 'approved' }],
    ['published', 'docs/AGENTS.md', { text: 'approve: keep it short' }],
  ])('ends as %s for an edit of %s after the answer %j', async (result, path, answer) => {
    const world = openWorld({ ...guarded, files: { [path]: '# New rules\n' } });
    parkQuestion(world, answer, question);
    await publish(world, await fakeGithub(world));
    expect(storedJob(world).result).toBe(result);
  });

  it('asks no approval of that bot for a change of no protected path', async () => {
    const world = openWorld({ ...guarded, job: { questionId: null } });
    expect(await publish(world, await fakeGithub(world))).toEqual({ ok: true, value: 'published' });
  });

  it('opens no protected path for a bot without the stop, whatever a question says', async () => {
    const world = openWorld({ job: { questionId: 'ask-1' }, files: { 'docs/AGENTS.md': '# New rules\n' } });
    parkQuestion(world, {}, question);
    expect(await publish(world, await fakeGithub(world))).toMatchObject({ ok: false, reason: 'refused:protected-path' });
  });

  // A batch answer joins its sub-answers behind question ids, so the approve of one part approves no plan.
  const parkBatch = (world: FactoryWorld): void => {
    const written = writeNeedsYouItem(world.loaded.paths.botsState, {
      id: 'ask-1', runId: 'ask-1', botId: 'factory-ticket', identity: world.loaded.identity,
      question: 'Plan 014 is ready. Do you approve it?', options: ['approve', 'change', 'reject'],
      questions: [
        {
          id: 'q1', text: 'Plan 014 is ready. Do you approve it?', required: true, asks: 'answer',
          options: [{ label: 'approve', description: null }, { label: 'change', description: null }, { label: 'reject', description: null }],
        },
        {
          id: 'q2', text: 'Should the work go on now?', required: true, asks: 'answer',
          options: [{ label: 'go on', description: null }, { label: 'wait', description: null }],
        },
      ],
      createdAt: '2026-12-22T10:00:00.000Z', expiresAt: '2026-12-29T10:00:00.000Z',
      evidence: [], prompt: 'The parked prompt.', specFolder: null,
      answer: {
        text: 'q1: approve\nq2: go on',
        answers: [
          { questionId: 'q1', text: 'approve', selected: ['approve'], note: null },
          { questionId: 'q2', text: 'go on', selected: ['go on'], note: null },
        ],
        answeredAt: '2026-12-22T11:00:00.000Z', by: 'ann', scope: 'once', surface: 'terminal',
      },
      resumeRequestId: null,
    });
    if (!written.ok) throw new Error(`${written.reason} ${written.detail ?? ''}`);
  };

  it('approves no plan for a batch whose first sub-answer is approve', async () => {
    const world = openWorld(planned);
    parkBatch(world);
    const github = await fakeGithub(world);
    const before = remoteRefs(world);

    await publish(world, github);

    expect(storedJob(world).result).toBe('not-approved');
    expect(remoteRefs(world)).toBe(before);
    expect(github.requests).toEqual([]);
  });

  it('opens no protected path for a batch whose first sub-answer is approve', async () => {
    const world = openWorld({ ...guarded, files: { 'docs/AGENTS.md': '# New rules\n' } });
    parkBatch(world);

    await publish(world, await fakeGithub(world));

    expect(storedJob(world).result).toBe('not-approved');
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. RULE FILES
// ───────────────────────────────────────────────────────────────────

describe('rule-file-edit', () => {
  const HUB = '.skilled/skills/sk-code/';
  const REGISTRY = `${HUB}sk-code-quality/assets/quality-defaults.json`;
  const CHECKLIST = '.skilled/skills/system-spec-kit/references/workflows/spec-folder-authoring-checklist.md';
  const ROW = { file: `hub:${CHECKLIST.slice('.skilled/skills/'.length)}`, hubRepo: true };
  const BOTS = { 'factory-ticket': { rule: 'ticket', stops: ['plan'] }, 'factory-fix': { rule: 'fix' }, 'factory-upkeep': { rule: 'upkeep' } };

  /** A finished run of a bot in a repository that holds the rules. */
  function ruleWorld(input: { botId: string; ruleChanges: boolean; files: Record<string, string>; registry?: string }): FactoryWorld {
    const bots = { ...BOTS, 'factory-standards': { rule: 'standards', ruleChanges: input.ruleChanges } };
    const world = makeFactoryWorld({ bots, allowedPaths: ['src/', '.skilled/skills/'] });
    addToBase(world, { [REGISTRY]: input.registry ?? JSON.stringify({ checklists: [ROW] }), [CHECKLIST]: '# Checklist\n', [`${HUB}SKILL.md`]: '# Rules\n' });
    writeSharedRun(world, 'run-1', input.botId);
    writeItem(world);
    writeJob(world, { botId: input.botId, baseCommit: worldGit(world, world.loaded.profile.clone, 'rev-parse', 'HEAD') });
    writeFiles(world.loaded.profile.clone, input.files);
    return world;
  }

  it.each<[string, string, boolean, Record<string, string>]>([
    ['the rule bot under .skilled/ without an entry', 'factory-standards', false, { '.skilled/notes.md': 'x\n' }],
    ['the rule bot under .skilled/bin/', 'factory-standards', false, { '.skilled/bin/x.cjs': 'x\n' }],
    ['the rule bot on a rule where rules may change', 'factory-standards', true, { [`${HUB}SKILL.md`]: 'x\n' }],
    ['the rule bot on a default row that the same tree takes out', 'factory-standards', true, { [CHECKLIST]: 'x\n', [REGISTRY]: '{"checklists":[]}' }],
    ['the upkeep bot on a rule', 'factory-upkeep', true, { [`${HUB}SKILL.md`]: 'x\n' }],
    ['the fixer on the file of a default row', 'factory-fix', true, { [CHECKLIST]: 'x\n' }],
  ])('refuses %s', async (_, botId, ruleChanges, files) => {
    const world = ruleWorld({ botId, ruleChanges, files });
    const github = await fakeGithub(world);
    expect(await publish(world, github)).toMatchObject({ ok: false, reason: 'refused:rule-file-edit' });
    expect(remoteRefs(world).split('\n')).toHaveLength(1);
    expect(github.requests).toEqual([]);
  });

  it.each<[string, string, boolean, Record<string, string>]>([
    ['an approved ticket', 'factory-ticket', true, { [`${HUB}SKILL.md`]: 'x\n', [CHECKLIST]: 'x\n' }],
    ['the fixer where no rule is developed', 'factory-fix', false, { [CHECKLIST]: 'x\n' }],
    ['a code fix of the rule bot', 'factory-standards', true, { 'src/feature.ts': 'export const feature = 1;\n' }],
  ])('publishes the tree of %s', async (_, botId, ruleChanges, files) => {
    const world = ruleWorld({ botId, ruleChanges, files });
    parkQuestion(world, {}, 'May I change the rule?', botId);
    writeJob(world, { ...storedJob(world), questionId: 'ask-1' });
    expect(await publish(world, await fakeGithub(world))).toEqual({ ok: true, value: 'published' });
  });

  it('publishes nothing when the base commit has a registry it cannot read', async () => {
    const world = ruleWorld({ botId: 'factory-standards', ruleChanges: true, files: { 'src/a.ts': 'a\n' }, registry: '{"checklists":[{"file":"x.md"}]}' });
    expect(await publish(world, await fakeGithub(world))).toMatchObject({ ok: false, reason: 'refused:tree-build-failed' });
  });
});
