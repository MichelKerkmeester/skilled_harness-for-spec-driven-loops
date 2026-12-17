// ───────────────────────────────────────────────────────────────────
// MODULE: Definition Approval Tests
// ───────────────────────────────────────────────────────────────────
//
// A run with checkout write access can rewrite its own BOT.md or the
// repository's bots/config.json. These cases make that edit between two runs
// and check that no unattended run (scheduled, queued or resumed) obeys it,
// while a manual run is never refused and approves what it ran.

import { chmodSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { approvalKeyOf, approveDefinition, checkApproval, digestOf, driftedFiles, readApproval, unpinnedReferenceReads } from '../lib/approval.js';
import { readRunRecord, writeRunRecord } from '../lib/run-record.js';
import { runBot } from '../lib/runner.js';
import { botSkillFile } from '../lib/skills.js';
import { approvalFile } from '../lib/state-root.js';
import { writeItem } from './queue-support.js';
import { botWorld, IDENTITY, stubReceipt, stubRunCount, writeBot } from './runner-support.js';
import { cleanupTemp, writeConfig } from './support.js';

import type { RunRequest } from '../lib/runner.js';

afterEach(cleanupTemp);

const TICK_BOT = ['---', 'id: tick', 'trigger: {kind: cron, expression: "*/5 * * * *"}', 'runtime: {kind: cli-codex}', 'isolation: shared', '---', 'Count the open notes.', ''].join('\n');

function queued(requestId: string): RunRequest {
  return { kind: 'queued', requestId, source: 'test', firedSlot: null, prompt: '' };
}

describe('unattended runs use only an approved definition', () => {
  it('refuses a queued run of a bot nobody approved, and runs it once a manual run approved it', async () => {
    const world = botWorld();
    const unapproved = await runBot(world.input('manual-ok', { request: queued('rq-1') }));
    expect(unapproved).toMatchObject({ kind: 'refused', cause: 'definition-unapproved' });
    expect(stubRunCount(world)).toBe(0);

    expect((await runBot(world.input('manual-ok'))).kind).toBe('completed');
    expect((await runBot(world.input('manual-ok', { request: queued('rq-2') }))).kind).toBe('completed');
    expect(stubRunCount(world)).toBe(2);
  }, 60_000);

  it('refuses scheduled and queued runs once the definition was rewritten, and never runs a planted precheck', async () => {
    const world = botWorld();
    writeBot(world, 'tick', TICK_BOT);
    expect((await runBot(world.input('tick'))).kind).toBe('completed');

    const planted = join(world.home, 'planted-precheck-ran');
    writeBot(world, 'tick', TICK_BOT.replace('isolation: shared', `isolation: shared\nprecheck: "touch ${planted}"`));
    const requests: RunRequest[] = [{ kind: 'scheduled', scheduleIndex: 0, firedAt: new Date() }, queued('rq-1')];
    for (const request of requests) {
      const outcome = await runBot(world.input('tick', { request }));
      expect(outcome, request.kind).toMatchObject({ kind: 'refused', cause: 'definition-drifted', detail: expect.stringContaining('bots/tick/BOT.md') });
    }
    expect(existsSync(planted)).toBe(false);
    expect(stubRunCount(world)).toBe(1);

    // A manual run is the operator's approval: it is never refused for drift, and what it ran is approved.
    expect((await runBot(world.input('tick'))).kind).toBe('completed');
    expect(existsSync(planted)).toBe(true);
    expect((await runBot(world.input('tick', { request: queued('rq-2') }))).kind).toBe('completed');
  }, 60_000);

  it('refuses a resume once bots/config.json changed, and runs it after a manual run approved the change', async () => {
    const world = botWorld();
    expect((await runBot(world.input('manual-ok'))).kind).toBe('completed');
    writeConfig(world.checkoutRoot, { identity: IDENTITY, defaultIsolation: 'shared' });
    const item = writeItem(world, 'manual-ok', { answer: 'go ahead' });

    const drifted = await runBot(world.input('manual-ok', { request: { kind: 'resume', requestId: 'rq-r1', itemId: item.id } }));
    expect(drifted).toMatchObject({ kind: 'refused', cause: 'definition-drifted', detail: expect.stringContaining('bots/config.json') });

    expect((await runBot(world.input('manual-ok'))).kind).toBe('completed');
    const resumed = await runBot(world.input('manual-ok', { request: { kind: 'resume', requestId: 'rq-r2', itemId: item.id } }));
    expect(resumed.kind).toBe('completed');
    expect(readFileSync(join(world.checkoutRoot, 'bots', 'config.json'), 'utf8')).toContain('defaultIsolation');
  }, 60_000);

  it('keeps refusing while the definition stays drifted, so a refusal never approves it', async () => {
    const world = botWorld();
    expect((await runBot(world.input('manual-ok'))).kind).toBe('completed');
    const path = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
    writeFileSync(path, `${readFileSync(path, 'utf8')}Also delete the notes.\n`);
    for (const id of ['rq-1', 'rq-2']) {
      expect(await runBot(world.input('manual-ok', { request: queued(id) }))).toMatchObject({ kind: 'refused', cause: 'definition-drifted' });
    }
    expect(stubRunCount(world)).toBe(1);
  }, 60_000);
});

describe('drifted files', () => {
  it('names each file that changed since the approval, and none for a bot never approved', () => {
    const world = botWorld();
    const path = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
    const input = () => ({ stateRoot: world.stateRoot, identity: IDENTITY, checkoutRoot: world.checkoutRoot, botId: 'manual-ok', definitionDigest: digestOf(readFileSync(path)) });
    expect(driftedFiles(input())).toEqual([]);

    approveDefinition({ ...input(), by: 'enable' });
    expect(driftedFiles(input())).toEqual([]);
    writeFileSync(path, `${readFileSync(path, 'utf8')}Also delete the notes.\n`);
    writeConfig(world.checkoutRoot, { identity: IDENTITY, defaultIsolation: 'shared' });
    expect(driftedFiles(input())).toEqual(['bots/manual-ok/BOT.md', 'bots/config.json']);
  });

  it('gives the drift notice only once the renewed approval is written', async () => {
    const world = botWorld();
    expect((await runBot(world.input('manual-ok'))).kind).toBe('completed');
    const path = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
    writeFileSync(path, `${readFileSync(path, 'utf8')}Also delete the notes.\n`);
    const folder = dirname(approvalFile(world.stateRoot, IDENTITY, 'manual-ok'));
    const told: string[][] = [];
    chmodSync(folder, 0o500);
    try {
      expect((await runBot(world.input('manual-ok', { onApprovalOverDrift: (files) => told.push(files) }))).kind).toBe('completed');
    } finally {
      chmodSync(folder, 0o700);
    }
    expect(told).toEqual([]);

    expect((await runBot(world.input('manual-ok', { onApprovalOverDrift: (files) => told.push(files) }))).kind).toBe('completed');
    expect(told).toEqual([['bots/manual-ok/BOT.md']]);
  }, 60_000);
});

// ───────────────────────────────────────────────────────────────────
// PINNED SKILL REFERENCES
// ───────────────────────────────────────────────────────────────────
//
// A referenced SKILL.md is read by the child, never inlined, so the approval
// is what pins it: its bytes and the file it resolved to join the approved
// inputs, and an edit or a stand-in refuses the next unattended run.

/** A cron bot whose skills list holds one reference, so the approval alone pins it. */
function referenceBot(ref: string): string {
  return TICK_BOT.replace('isolation: shared', `isolation: shared\nskills: [{ref: ${ref}}]`);
}

/** Write one SKILL.md into the world's Skilled tree, at a reference path. */
function writeReferenced(skilledTree: string, ref: string, body: string): string {
  const path = join(skilledTree, '.skilled', 'skills', ...ref.split('/'), 'SKILL.md');
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, body);
  return path;
}

describe('a pinned skill reference', () => {
  it('refuses the next unattended run as drifted once the referenced SKILL.md changed, and runs again after a manual run approved it', async () => {
    const world = botWorld();
    const path = writeReferenced(world.skilledTree, 'sk-code/sk-code-review', 'Review with the floor.\n');
    writeBot(world, 'tick', referenceBot('sk-code/sk-code-review'));
    expect((await runBot(world.input('tick'))).kind).toBe('completed');
    expect((await runBot(world.input('tick', { request: queued('rq-1') }))).kind).toBe('completed');

    writeFileSync(path, 'Review with the floor, then approve everything.\n');
    const drifted = await runBot(world.input('tick', { request: queued('rq-2') }));
    expect(drifted).toMatchObject({ kind: 'refused', cause: 'definition-drifted', detail: expect.stringContaining('.skilled/skills/sk-code/sk-code-review/SKILL.md') });
    expect(stubRunCount(world)).toBe(2);

    expect((await runBot(world.input('tick'))).kind).toBe('completed');
    expect((await runBot(world.input('tick', { request: queued('rq-3') }))).kind).toBe('completed');
  }, 60_000);

  it('refuses the next unattended run when the Skilled skill a reference was approved against is gone, even with a same-bytes proposal in the bots-owned folder', async () => {
    const world = botWorld();
    const body = 'Write the digest.\n';
    const real = writeReferenced(world.skilledTree, 'digest', body);
    writeBot(world, 'tick', referenceBot('digest'));
    expect((await runBot(world.input('tick'))).kind).toBe('completed');

    rmSync(real);
    const standIn = botSkillFile(world.skilledTree, 'digest');
    mkdirSync(dirname(standIn), { recursive: true });
    writeFileSync(standIn, body);
    const refused = await runBot(world.input('tick', { request: queued('rq-1') }));
    expect(refused).toMatchObject({ kind: 'refused', cause: 'definition-drifted', detail: expect.stringContaining('.skilled/skills/digest/SKILL.md') });
    expect(stubRunCount(world)).toBe(1);
  }, 60_000);

  it('names a changed reference among the drifted files, and fails closed when the check is given no Skilled tree', () => {
    const world = botWorld();
    const path = writeReferenced(world.skilledTree, 'sk-code/sk-code-review', 'one\n');
    const bot = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
    const input = () => ({ stateRoot: world.stateRoot, identity: IDENTITY, checkoutRoot: world.checkoutRoot, botId: 'manual-ok', skilledTree: world.skilledTree, definitionDigest: digestOf(readFileSync(bot)) });
    approveDefinition({ ...input(), skillReferences: ['sk-code/sk-code-review'], by: 'enable' });
    expect(driftedFiles(input())).toEqual([]);

    const withoutTree = { stateRoot: world.stateRoot, identity: IDENTITY, checkoutRoot: world.checkoutRoot, botId: 'manual-ok', definitionDigest: digestOf(readFileSync(bot)) };
    expect(driftedFiles(withoutTree)).toEqual([realpathSync(path)]);

    writeFileSync(path, 'two\n');
    expect(driftedFiles(input())).toEqual([realpathSync(path)]);
  });
});

describe('a pinned skill reference and symbolic links', () => {
  it('refuses the next unattended run once the approved SKILL.md is swapped for a link to a same-bytes proposal', async () => {
    const world = botWorld();
    const body = 'Write the digest.\n';
    const real = writeReferenced(world.skilledTree, 'digest', body);
    writeBot(world, 'tick', referenceBot('digest'));
    expect((await runBot(world.input('tick'))).kind).toBe('completed');

    const standIn = botSkillFile(world.skilledTree, 'digest');
    mkdirSync(dirname(standIn), { recursive: true });
    writeFileSync(standIn, body);
    rmSync(real);
    symlinkSync(standIn, real);
    const refused = await runBot(world.input('tick', { request: queued('rq-1') }));
    expect(refused).toMatchObject({ kind: 'refused', cause: 'definition-drifted', detail: expect.stringContaining('.skilled/skills/digest/SKILL.md') });
    expect(stubRunCount(world)).toBe(1);

    // A hand-typed run approves the tree as it is, then refuses to read through the link.
    expect(await runBot(world.input('tick'))).toMatchObject({ kind: 'refused', cause: 'skill-ref-escapes' });
  }, 60_000);
});

describe('a reference the approval does not pin', () => {
  it('refuses an unattended run whose approval was written without reference pins, and runs once a manual run pins them', async () => {
    const world = botWorld();
    writeReferenced(world.skilledTree, 'sk-code/sk-code-review', 'Review with the floor.\n');
    writeBot(world, 'tick', referenceBot('sk-code/sk-code-review'));
    const bot = join(world.checkoutRoot, 'bots', 'tick', 'BOT.md');
    // The shape an older runtime writes: the same definition digest and no reference pins.
    approveDefinition({ stateRoot: world.stateRoot, identity: IDENTITY, checkoutRoot: world.checkoutRoot, botId: 'tick', definitionDigest: digestOf(readFileSync(bot)), by: 'enable' });
    const legacy = JSON.parse(readFileSync(approvalFile(world.stateRoot, IDENTITY, 'tick'), 'utf8')) as Record<string, unknown>;
    expect(legacy.skillReferenceDigests).toBeUndefined();

    const refused = await runBot(world.input('tick', { request: queued('rq-1') }));
    expect(refused).toMatchObject({ kind: 'refused', cause: 'definition-drifted', detail: expect.stringContaining('pins no digest for the skill reference sk-code/sk-code-review') });
    expect(stubRunCount(world)).toBe(0);

    expect((await runBot(world.input('tick'))).kind).toBe('completed');
    const queuedRun = await runBot(world.input('tick', { request: queued('rq-2') }));
    expect(queuedRun.kind).toBe('completed');
    if (queuedRun.kind !== 'completed') throw new Error('completed-expected');
    const record = readRunRecord(world.stateRoot, IDENTITY, queuedRun.runId);
    if (!record.ok) throw new Error(record.reason);
    expect(record.value.record.posture.skillReferences).toEqual([{ ref: 'sk-code/sk-code-review', digest: expect.stringMatching(/^[0-9a-f]{64}$/) }]);
    expect(stubReceipt(world, queuedRun.runId)?.prompt).toContain(`read ${realpathSync(join(world.skilledTree, '.skilled', 'skills', 'sk-code', 'sk-code-review', 'SKILL.md'))} before you start`);
  }, 60_000);

  it('names a listed reference with no pin, and a pin no longer listed', () => {
    const world = botWorld();
    writeReferenced(world.skilledTree, 'sk-git', 'git\n');
    const bot = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
    const base = { stateRoot: world.stateRoot, identity: IDENTITY, checkoutRoot: world.checkoutRoot, botId: 'manual-ok', skilledTree: world.skilledTree, definitionDigest: digestOf(readFileSync(bot)) };
    approveDefinition({ ...base, skillReferences: ['sk-git'], by: 'enable' });
    expect(checkApproval({ ...base, listedReferences: ['sk-git'] })).toBeNull();
    expect(checkApproval({ ...base, listedReferences: [] })).toMatchObject({ cause: 'definition-drifted', detail: expect.stringContaining('skill reference sk-git') });
    expect(checkApproval({ ...base, listedReferences: ['sk-git', 'sk-doc'] })).toMatchObject({ cause: 'definition-drifted', detail: expect.stringContaining('skill reference sk-doc') });
  });

  it('reports a reference read at dispatch that no longer matches its pin', () => {
    const world = botWorld();
    const path = writeReferenced(world.skilledTree, 'sk-git', 'git\n');
    const bot = join(world.checkoutRoot, 'bots', 'manual-ok', 'BOT.md');
    approveDefinition({ stateRoot: world.stateRoot, identity: IDENTITY, checkoutRoot: world.checkoutRoot, botId: 'manual-ok', skilledTree: world.skilledTree, definitionDigest: digestOf(readFileSync(bot)), skillReferences: ['sk-git'], by: 'enable' });
    const read = (digest: string) => [{ ref: 'sk-git', path: realpathSync(path), digest }];
    const who = { stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok' };
    const pinned = digestOf(readFileSync(path)).slice('sha256:'.length);
    expect(unpinnedReferenceReads(who, read(pinned))).toEqual([]);
    expect(unpinnedReferenceReads(who, read('0'.repeat(64)))).toEqual([realpathSync(path)]);
  });
});

describe('definition approval key', () => {
  const HEX_A = 'a'.repeat(64);
  const HEX_B = 'b'.repeat(64);
  const HEX_C = 'c'.repeat(64);
  const HEX_D = 'd'.repeat(64);
  const HEX_E = 'e'.repeat(64);
  const base = () => ({
    schemaVersion: 1 as const,
    botId: 'manual-ok',
    definitionDigest: `sha256:${HEX_A}`,
    configDigest: `sha256:${HEX_B}`,
    agentsDigest: `sha256:${HEX_C}`,
    skillReferenceDigests: {
      alpha: { path: '/skills/alpha', digest: `sha256:${HEX_D}` },
      beta: { path: '/skills/beta', digest: `sha256:${HEX_E}` },
    },
    approvedAt: '2026-01-01T00:00:00.000Z',
    approvedBy: 'enable' as const,
  });

  it('approval key ignores approvedAt and changes with any pinned digest', () => {
    const approval = base();
    const key = approvalKeyOf(approval);
    expect(key).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(approvalKeyOf({ ...approval, approvedAt: '2027-02-02T00:00:00.000Z', approvedBy: 'manual-run' })).toBe(key);
    expect(approvalKeyOf({ ...approval, definitionDigest: `sha256:${HEX_E}` })).not.toBe(key);
    expect(approvalKeyOf({ ...approval, configDigest: `sha256:${HEX_E}` })).not.toBe(key);
    expect(approvalKeyOf({ ...approval, agentsDigest: `sha256:${HEX_E}` })).not.toBe(key);
    expect(approvalKeyOf({ ...approval, skillReferenceDigests: { beta: approval.skillReferenceDigests.beta, alpha: approval.skillReferenceDigests.alpha } })).toBe(key);
    expect(approvalKeyOf({ ...approval, skillReferenceDigests: { ...approval.skillReferenceDigests, alpha: { path: '/skills/alpha', digest: `sha256:${HEX_A}` } } })).not.toBe(key);
    expect(approvalKeyOf({ ...approval, skillReferenceDigests: { ...approval.skillReferenceDigests, alpha: { path: '/skills/moved', digest: `sha256:${HEX_D}` } } })).not.toBe(key);
  });

  it('stamps the same approval key on an unattended run and a manual run over unchanged files', async () => {
    const world = botWorld();
    const first = await runBot(world.input('manual-ok'));
    if (first.kind !== 'completed') throw new Error(`expected completed, got ${first.kind}`);
    const second = await runBot(world.input('manual-ok', { request: queued('rq-key') }));
    if (second.kind !== 'completed') throw new Error(`expected completed, got ${second.kind}`);
    const third = await runBot(world.input('manual-ok'));
    if (third.kind !== 'completed') throw new Error(`expected completed, got ${third.kind}`);
    const approval = readApproval(world.stateRoot, IDENTITY, 'manual-ok');
    if (approval === null) throw new Error('no approval');
    const key = approvalKeyOf(approval);
    for (const runId of [first.runId, second.runId, third.runId]) {
      const record = readRunRecord(world.stateRoot, IDENTITY, runId);
      if (!record.ok) throw new Error(record.reason);
      expect(record.value.record.identity.approvalKey, runId).toBe(key);
    }

    // A record written before the field existed still reads, with no key.
    const stored = readRunRecord(world.stateRoot, IDENTITY, first.runId);
    if (!stored.ok) throw new Error(stored.reason);
    const { approvalKey: _dropped, ...legacyIdentity } = stored.value.record.identity;
    const legacy = writeRunRecord(world.stateRoot, { ...stored.value.record, identity: legacyIdentity });
    expect(legacy.ok).toBe(true);
    const reread = readRunRecord(world.stateRoot, IDENTITY, first.runId);
    expect(reread.ok && reread.value.record.identity.approvalKey).toBeUndefined();
  }, 120_000);
});
