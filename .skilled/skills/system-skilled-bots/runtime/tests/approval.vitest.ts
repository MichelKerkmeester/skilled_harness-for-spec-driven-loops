// ───────────────────────────────────────────────────────────────────
// MODULE: Definition Approval Tests
// ───────────────────────────────────────────────────────────────────
//
// A run with checkout write access can rewrite its own BOT.md or the
// repository's bots/config.json. These cases make that edit between two runs
// and check that no unattended run (scheduled, queued or resumed) obeys it,
// while a manual run is never refused and approves what it ran.

import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { approveDefinition, digestOf, driftedFiles } from '../lib/approval.js';
import { runBot } from '../lib/runner.js';
import { botSkillFile } from '../lib/skills.js';
import { approvalFile } from '../lib/state-root.js';
import { writeItem } from './queue-support.js';
import { botWorld, IDENTITY, stubRunCount, writeBot } from './runner-support.js';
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

  it('refuses the next unattended run when a bot-written proposal stands in for the Skilled skill a reference was approved against, even with the same bytes', async () => {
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
    expect(refused).toMatchObject({ kind: 'refused', cause: 'definition-drifted', detail: expect.stringContaining('.skilled/bot-skills/digest/SKILL.md') });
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
    expect(driftedFiles(withoutTree)).toEqual(['.skilled/skills/sk-code/sk-code-review/SKILL.md']);

    writeFileSync(path, 'two\n');
    expect(driftedFiles(input())).toEqual(['.skilled/skills/sk-code/sk-code-review/SKILL.md']);
  });
});
