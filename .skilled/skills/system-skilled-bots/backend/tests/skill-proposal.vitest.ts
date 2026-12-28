// ───────────────────────────────────────────────────────────────────
// MODULE: Skill Proposal Tests
// ───────────────────────────────────────────────────────────────────
//
// A finished run becomes a draft skill and one review item, and the answer
// to that item is pinned to the revision of the target the proposal read.
// Every test works in temp folders: a temp state root, a temp Skilled tree
// and a temp checkout, so no test reads a real key, a real vault or the
// checkout it runs from.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { readNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { writeRunRecord } from '../lib/run-record.js';
import {
  buildDraft,
  checkProposalDraft,
  claimProposalAnswer,
  installProposalDraft,
  PROPOSAL_PLACEHOLDER,
  proposalFile,
  proposalFolder,
  readRunSteps,
  settleProposalAnswer,
  writeProposal,
  readProposalDraft,
} from '../lib/skill-proposal.js';
import { loadSkills, SKILL_MAX_BYTES } from '../lib/skills.js';
import { needsYouFile } from '../lib/state-root.js';
import { cleanupTemp, HAS_SKILLED, REAL_CHECKOUT, tempDir, tempSkilledTree } from './support.js';

import type { NeedsYouItem } from '../lib/needs-you.js';
import type { RunRecord } from '../lib/run-record.js';
import type { WriteProposalInput } from '../lib/skill-proposal.js';

afterEach(cleanupTemp);

// Built at run time so no token-shaped literal sits in the repository.
const FAKE_GITHUB_TOKEN = ['ghp', '_', 'A'.repeat(36)].join('');

const IDENTITY = 'acme/tool';
const BOT_ID = 'hello';
const RUN_ID = '20261125T210204Z-0b6e5f72';
const EXPIRY_DAYS = 7;

// ───────────────────────────────────────────────────────────────────
// 1. SETUP
// ───────────────────────────────────────────────────────────────────

/** The temp folders one test works in, and the environment its proposal reads. */
interface World {
  stateRoot: string;
  skilledTree: string;
  checkoutRoot: string;
  runFolder: string;
  env: NodeJS.ProcessEnv;
}

/** A record with every field group filled, for one completed run of the hello bot. */
function fullRecord(runFolder: string, exitReason = 'completed'): RunRecord {
  return {
    schemaVersion: 1,
    identity: {
      repository: IDENTITY,
      repositoryPath: '/work/acme/tool',
      botId: BOT_ID,
      runId: RUN_ID,
      definitionDigest: 'sha256:abc123',
    },
    request: { requestId: 'req-1', leaseNonce: 'nonce-1', resultEventId: 'evt-1', firedSlot: '2026-11-25T21:02:04Z' },
    dispatch: {
      source: 'launchd',
      scheduledAt: '2026-11-25T21:02:04Z',
      dispatchedAt: '2026-11-25T21:02:08Z',
      latenessSeconds: 4,
      latenessClass: 'on-time',
      skippedSlots: { count: 0, slots: [] },
    },
    budget: {
      declared: { maxIterations: 6, maxDurationMinutes: 120, timeoutSeconds: 900 },
      measured: { iterations: 3, elapsedMinutes: 12.5, costUsd: null, costSource: null },
    },
    posture: { isolation: 'worktree', sandbox: 'workspace-write', executorKind: 'cli-opencode', model: 'deepseek-v4-flash', apps: [] },
    exit: { reason: exitReason, class: null, needsYouItemId: null },
    evidence: {
      runFolder,
      ledgerDir: `${runFolder}/ledger`,
      receiptDir: `${runFolder}/receipts`,
      observabilityStream: `${runFolder}/events.jsonl`,
      worktreePath: '/work/acme/tool-wt/r1',
      branch: 'bots/r1',
    },
    delivery: [{ channel: 'desktop', target: 'local', state: 'attempted', evidence: null }],
  };
}

/**
 * A temp world with one run record written. The environment carries PATH and a
 * temp HOME only, so no real key and no real vault is read.
 */
function setup(exitReason = 'completed'): World {
  const stateRoot = tempDir();
  const skilledTree = tempSkilledTree(true);
  const checkoutRoot = tempDir();
  const runFolder = tempDir('bots-run-');
  const written = writeRunRecord(stateRoot, fullRecord(runFolder, exitReason));
  if (!written.ok) throw new Error(written.reason);
  return {
    stateRoot,
    skilledTree,
    checkoutRoot,
    runFolder,
    env: { PATH: process.env.PATH, HOME: tempDir('bots-home-') },
  };
}

/** The input one propose call takes, with the world's folders and no name unless a test gives one. */
function proposalInput(world: World, overrides: Partial<WriteProposalInput> = {}): WriteProposalInput {
  return {
    stateRoot: world.stateRoot,
    identity: IDENTITY,
    checkoutRoot: world.checkoutRoot,
    skilledTree: world.skilledTree,
    runId: RUN_ID,
    expiryDays: EXPIRY_DAYS,
    env: world.env,
    ...overrides,
  };
}

/** Where a confirmed proposal of one name installs: the bots-owned folder, never the skills tree. */
function botSkillTarget(tree: string, name: string): string {
  return join(tree, '.skilled', 'bot-skills', name, 'SKILL.md');
}

/** Write one target skill into the bots-owned folder of a temp Skilled tree, making its folder first, and return its path. */
function writeTarget(tree: string, name: string, body: string): string {
  const path = botSkillTarget(tree, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, body);
  return path;
}

/** The draft one run produces, written out so a test can compare bytes. */
function draftOf(world: World, name: string, exitReason = 'completed'): string {
  return buildDraft({ name, runId: RUN_ID, botId: BOT_ID, exitReason });
}

/** Rewrite the draft's placeholder description, the edit an operator makes before a confirm can install it. */
function rewriteDescription(draftPath: string): void {
  const text = readFileSync(draftPath, 'utf8');
  writeFileSync(draftPath, text.replace(/^description: .*$/m, 'description: "Writes the weekly report the way the hello bot did."'));
}

/** The review item of the run, read back, or a thrown reason when it does not read. */
function itemOf(world: World): NeedsYouItem {
  const read = readNeedsYouItem(world.stateRoot, IDENTITY, RUN_ID);
  if (!read.ok) throw new Error(read.reason);
  return read.value;
}

// ───────────────────────────────────────────────────────────────────
// 2. WRITE
// ───────────────────────────────────────────────────────────────────

describe('writeProposal', () => {
  it('writes the draft then the proposal then the item', () => {
    const world = setup();
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);

    expect(existsSync(written.value.draftPath)).toBe(true);
    expect(existsSync(written.value.proposalPath)).toBe(true);
    expect(existsSync(needsYouFile(world.stateRoot, IDENTITY, RUN_ID))).toBe(true);

    const proposal = JSON.parse(readFileSync(written.value.proposalPath, 'utf8')) as Record<string, unknown>;
    expect(proposal).toEqual({
      schemaVersion: 1,
      targetPath: '.skilled/bot-skills/report/SKILL.md',
      revisionRead: null,
      runId: RUN_ID,
      botId: BOT_ID,
      createdAt: expect.any(String),
    });
    expect(new Date(proposal.createdAt as string).toISOString()).toBe(proposal.createdAt);

    const item = itemOf(world);
    expect(item.botId).toBe('skill-proposals');
    expect(item.kind).toBe('skill-proposal');
    expect(item.question).toBe('Propose skill report?');
    expect(item.options).toEqual(['confirm', 'reject']);
    expect(item.evidence).toEqual([written.value.draftPath, written.value.proposalPath, world.runFolder]);
    expect(item.answer).toBeNull();
    expect(item.resumeRequestId).toBeNull();
    expect(item.proposalType).toBeNull();
    expect(item.proposalFact).toBeNull();
    expect(item.proposalBotId).toBeNull();
    expect(item.grants).toEqual({
      kind: 'other',
      action: 'Propose skill report?',
      rung: 'bot',
      scope: null,
      grantedBy: null,
      grantedAt: null,
    });

    expect(statSync(written.value.draftPath).mode & 0o777).toBe(0o600);
    expect(statSync(written.value.proposalPath).mode & 0o777).toBe(0o600);

    // A target that already exists pins the digest of its bytes.
    const second = setup();
    const target = writeTarget(second.skilledTree, 'report', '---\nname: report\n---\n');
    const pinned = writeProposal(proposalInput(second, { name: 'report' }));
    if (!pinned.ok) throw new Error(pinned.reason);
    expect(pinned.value.revisionRead).toBe(createHash('sha256').update(readFileSync(target)).digest('hex'));
    expect(pinned.value.revisionRead).toMatch(/^[0-9a-f]{64}$/);
  });

  it('defaults the name to the bot id', () => {
    const world = setup();
    const written = writeProposal(proposalInput(world));
    if (!written.ok) throw new Error(written.reason);

    expect(written.value.name).toBe(BOT_ID);
    expect(written.value.targetPath).toBe('.skilled/bot-skills/hello/SKILL.md');
    const proposal = JSON.parse(readFileSync(written.value.proposalPath, 'utf8')) as Record<string, unknown>;
    expect(proposal.botId).toBe(BOT_ID);
    expect(readFileSync(written.value.draftPath, 'utf8').split('\n')).toContain('name: hello');
  });

  it('refuses a secret in the exit reason', () => {
    const world = setup(`exited with ${FAKE_GITHUB_TOKEN}`);
    const refused = writeProposal(proposalInput(world, { name: 'report' }));

    expect(refused).toMatchObject({ ok: false, reason: 'proposal-secret' });
    if (refused.ok) throw new Error('expected a refusal');
    expect(refused.detail).toBeDefined();
    expect(refused.detail).not.toContain(FAKE_GITHUB_TOKEN);
    expect(existsSync(proposalFolder(world.stateRoot, IDENTITY, RUN_ID))).toBe(false);
    expect(existsSync(needsYouFile(world.stateRoot, IDENTITY, RUN_ID))).toBe(false);
  });

  it('refuses a hidden direction character', () => {
    const exitReason = 'done \u202E reversed';
    const world = setup(exitReason);
    const refused = writeProposal(proposalInput(world, { name: 'report' }));

    const line = draftOf(world, 'report', exitReason)
      .split('\n')
      .findIndex((entry) => entry.startsWith('- The run this skill came from exited')) + 1;
    expect(refused).toEqual({ ok: false, reason: 'proposal-hidden-character', detail: `U+202E at line ${line}` });
    expect(existsSync(proposalFile(world.stateRoot, IDENTITY, RUN_ID, 'draft'))).toBe(false);
    expect(existsSync(proposalFile(world.stateRoot, IDENTITY, RUN_ID, 'proposal'))).toBe(false);
    expect(existsSync(needsYouFile(world.stateRoot, IDENTITY, RUN_ID))).toBe(false);

    // A variation selector is ordinary emoji, so it is not a hidden character.
    const emoji = setup('done \u2705\uFE0F');
    const accepted = writeProposal(proposalInput(emoji, { name: 'report' }));
    if (!accepted.ok) throw new Error(accepted.reason);
    expect(existsSync(accepted.value.draftPath)).toBe(true);
    expect(existsSync(accepted.value.proposalPath)).toBe(true);
  });

  it.skipIf(!HAS_SKILLED)('passes the validator (needs the sk-doc validator)', () => {
    const world = setup();
    const folder = join(tempDir(), 'report');
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'SKILL.md'), draftOf(world, 'report'));

    const run = spawnSync(
      'python3',
      [join(REAL_CHECKOUT, '.skilled', 'skills', 'sk-doc', 'scripts', 'validate_skill_package.py'), folder],
      { encoding: 'utf8' },
    );
    expect(run.status).toBe(0);
    expect(run.stdout).toContain('PASS');
  });

  it('repairs an interrupted proposal', () => {
    const world = setup();
    const first = writeProposal(proposalInput(world, { name: 'report' }));
    if (!first.ok) throw new Error(first.reason);

    const itemPath = needsYouFile(world.stateRoot, IDENTITY, RUN_ID);
    rmSync(itemPath);
    writeFileSync(first.value.draftPath, 'stale');

    const repaired = writeProposal(proposalInput(world, { name: 'report' }));
    if (!repaired.ok) throw new Error(repaired.reason);
    expect(readFileSync(repaired.value.draftPath, 'utf8')).toBe(draftOf(world, 'report'));
    expect(existsSync(itemPath)).toBe(true);

    const draftBytes = readFileSync(repaired.value.draftPath);
    const proposalBytes = readFileSync(repaired.value.proposalPath);
    expect(writeProposal(proposalInput(world, { name: 'report' }))).toEqual({
      ok: false,
      reason: 'review-already-exists',
      detail: RUN_ID,
    });
    expect(readFileSync(repaired.value.draftPath).equals(draftBytes)).toBe(true);
    expect(readFileSync(repaired.value.proposalPath).equals(proposalBytes)).toBe(true);
  });

  it('refuses an item of another kind', () => {
    const world = setup();
    const decision: NeedsYouItem = {
      id: RUN_ID,
      runId: RUN_ID,
      botId: BOT_ID,
      identity: IDENTITY,
      question: 'Ship the release?',
      options: ['confirm', 'reject'],
      createdAt: '2026-11-25T21:02:04.000Z',
      expiresAt: '2026-12-02T21:02:04.000Z',
      evidence: [],
      prompt: 'Ship the release?',
      specFolder: null,
      answer: null,
      resumeRequestId: null,
      kind: 'decision',
      proposalType: null,
      proposalFact: null,
      proposalBotId: null,
      grants: null,
    };
    const written = writeNeedsYouItem(world.stateRoot, decision);
    if (!written.ok) throw new Error(written.reason);
    const before = readFileSync(written.value);

    expect(writeProposal(proposalInput(world, { name: 'report' }))).toEqual({
      ok: false,
      reason: 'review-already-exists',
      detail: `${RUN_ID} (decision)`,
    });
    expect(existsSync(proposalFolder(world.stateRoot, IDENTITY, RUN_ID))).toBe(false);
    expect(readFileSync(written.value).equals(before)).toBe(true);
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. THE PIN
// ───────────────────────────────────────────────────────────────────

describe('the pin', () => {
  it('refuses a stale target', () => {
    const world = setup();
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);
    writeTarget(world.skilledTree, 'report', '---\nname: report\n---\n');

    expect(
      claimProposalAnswer({ stateRoot: world.stateRoot, identity: IDENTITY, skilledTree: world.skilledTree, item: itemOf(world) }),
    ).toEqual({ ok: false, reason: 'proposal-stale', detail: 'report' });

    // A target that existed when the proposal was written refuses once one byte changes.
    const second = setup();
    const target = writeTarget(second.skilledTree, 'report', '---\nname: report\n---\n');
    const pinned = writeProposal(proposalInput(second, { name: 'report' }));
    if (!pinned.ok) throw new Error(pinned.reason);
    expect(pinned.value.revisionRead).not.toBeNull();
    writeFileSync(target, '---\nname: report\n---\nX');

    expect(
      claimProposalAnswer({ stateRoot: second.stateRoot, identity: IDENTITY, skilledTree: second.skilledTree, item: itemOf(second) }),
    ).toEqual({ ok: false, reason: 'proposal-stale', detail: 'report' });
  });

  it('accepts an unchanged target', () => {
    const world = setup();
    writeTarget(world.skilledTree, 'report', '---\nname: report\n---\n');
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);

    const item = itemOf(world);
    expect(
      claimProposalAnswer({ stateRoot: world.stateRoot, identity: IDENTITY, skilledTree: world.skilledTree, item }),
    ).toEqual({ ok: true, value: 'claimed' });
    expect(
      claimProposalAnswer({
        stateRoot: world.stateRoot,
        identity: IDENTITY,
        skilledTree: world.skilledTree,
        item: { ...item, kind: 'decision' },
      }),
    ).toEqual({ ok: true, value: 'not-a-proposal' });

    const answeredAt = '2026-11-26T09:00:00.000Z';
    const answered: NeedsYouItem = { ...item, answer: { text: 'confirm', answeredAt, by: 'ada', scope: 'once' } };
    expect(settleProposalAnswer({ stateRoot: world.stateRoot, identity: IDENTITY, item: answered, decision: 'confirm' })).toEqual({
      ok: true,
      value: 'recorded',
    });

    const answerPath = proposalFile(world.stateRoot, IDENTITY, RUN_ID, 'answer');
    expect(JSON.parse(readFileSync(answerPath, 'utf8'))).toEqual({
      schemaVersion: 1,
      decision: 'confirm',
      text: 'confirm',
      by: 'ada',
      scope: 'once',
      answeredAt,
      revisionRead: written.value.revisionRead,
    });

    const bytes = readFileSync(answerPath);
    expect(settleProposalAnswer({ stateRoot: world.stateRoot, identity: IDENTITY, item: answered, decision: 'confirm' })).toEqual({
      ok: true,
      value: 'recorded',
    });
    expect(readFileSync(answerPath).equals(bytes)).toBe(true);
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. INSTALL
// ───────────────────────────────────────────────────────────────────

describe('IO-29 an approved proposal lands as a skill', () => {
  it('seeds the draft with the run steps and installs it where the loader reads it', () => {
    const world = setup();
    writeFileSync(
      join(world.runFolder, 'events.jsonl'),
      [
        '{"event":"started","status":"running"}',
        '{"event":"dispatching","status":"running"}',
        '{"event":"terminal","status":"completed"}',
        'not json',
      ].join('\n'),
    );
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);

    const lines = readFileSync(written.value.draftPath, 'utf8').split('\n');
    expect(lines).toContain('1. started (running)');
    expect(lines).toContain('2. dispatching (running)');
    expect(lines).toContain('3. terminal (completed)');
    expect(lines.join('\n')).not.toContain("Follow the steps the run's ledger records");
    rewriteDescription(written.value.draftPath);
    const draft = readFileSync(written.value.draftPath);

    const item: NeedsYouItem = {
      ...itemOf(world),
      answer: { text: 'confirm', answeredAt: '2026-11-26T09:00:00.000Z', by: 'ada', scope: 'once' },
    };
    const target = botSkillTarget(world.skilledTree, 'report');
    const installed = installProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known: new Map<string, string>(), skilledTree: world.skilledTree, item });
    if (!installed.ok) throw new Error(installed.reason);
    expect(installed.value).toEqual({ status: 'installed', name: 'report', path: target, bytes: draft.length });
    expect(readFileSync(target).equals(draft)).toBe(true);

    const loaded = loadSkills({ skilledTree: world.skilledTree, names: ['report'], pins: null });
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.value).toHaveLength(1);
    expect(loaded.value[0].bytes).toBe(draft.length);
    expect(loaded.value[0].bytes).toBeLessThanOrEqual(SKILL_MAX_BYTES);

    const again = installProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known: new Map<string, string>(), skilledTree: world.skilledTree, item });
    if (!again.ok) throw new Error(again.reason);
    expect(again.value?.status).toBe('unchanged');
    expect(readFileSync(target).equals(draft)).toBe(true);
  });

  it('says so when the run recorded no steps', () => {
    const world = setup();
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);

    expect(readFileSync(written.value.draftPath, 'utf8')).toContain('The run recorded no steps.');
    expect(readRunSteps(null)).toEqual([]);
  });

  it('collapses the whitespace in a step and skips a blank step', () => {
    const world = setup();
    writeFileSync(
      join(world.runFolder, 'events.jsonl'),
      [
        '{"event":"started\\n## RULES","status":"running"}',
        '{"event":"   "}',
        '{"event":"terminal","status":"completed"}',
      ].join('\n'),
    );

    expect(readRunSteps(join(world.runFolder, 'events.jsonl'))).toEqual(['started ## RULES (running)', 'terminal (completed)']);

    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);
    const lines = readFileSync(written.value.draftPath, 'utf8').split('\n');
    expect(lines).toContain('1. started ## RULES (running)');
    expect(lines).toContain('2. terminal (completed)');
    expect(lines.filter((line) => line === '## RULES')).toHaveLength(1);
  });

  it('installs nothing for an unanswered item or another kind', () => {
    const world = setup();
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);
    rewriteDescription(written.value.draftPath);
    const item = itemOf(world);

    expect(installProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known: new Map<string, string>(), skilledTree: world.skilledTree, item })).toEqual({
      ok: false,
      reason: 'item-unanswered',
      detail: RUN_ID,
    });
    expect(existsSync(dirname(botSkillTarget(world.skilledTree, 'report')))).toBe(false);

    const answered: NeedsYouItem = {
      ...item,
      kind: 'decision',
      answer: { text: 'confirm', answeredAt: '2026-11-26T09:00:00.000Z', by: 'ada', scope: 'once' },
    };
    expect(installProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known: new Map<string, string>(), skilledTree: world.skilledTree, item: answered })).toEqual({
      ok: true,
      value: null,
    });
  });

  it('refuses a control character in a recorded step', () => {
    const world = setup();
    writeFileSync(join(world.runFolder, 'events.jsonl'), '{"event":"started\\u001b[31m","status":"running"}');

    const refused = writeProposal(proposalInput(world, { name: 'report' }));
    expect(refused).toMatchObject({ ok: false, reason: 'proposal-hidden-character' });
    if (refused.ok) throw new Error('expected a refusal');
    expect(refused.detail).toMatch(/^U\+001B at line \d+$/);
    expect(existsSync(proposalFile(world.stateRoot, IDENTITY, RUN_ID, 'draft'))).toBe(false);
  });
});

describe('IO-29 budget refuses an over-budget draft by name', () => {
  it('refuses a draft over 16 KiB and writes nothing', () => {
    const world = setup();
    const rows: string[] = [];
    for (let index = 0; index < 700; index += 1) rows.push(`{"event":"step-${index}","status":"running"}`);
    writeFileSync(join(world.runFolder, 'events.jsonl'), rows.join('\n'));
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);

    const bytes = readFileSync(written.value.draftPath).length;
    expect(bytes).toBeGreaterThan(16384);
    const refusal = { ok: false, reason: 'skill-too-large', detail: `report is ${bytes} bytes, over 16384` };
    const item = itemOf(world);
    expect(checkProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known: new Map<string, string>(), skilledTree: world.skilledTree, item })).toEqual(refusal);

    const answered: NeedsYouItem = {
      ...item,
      answer: { text: 'confirm', answeredAt: '2026-11-26T09:00:00.000Z', by: 'ada', scope: 'once' },
    };
    expect(installProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known: new Map<string, string>(), skilledTree: world.skilledTree, item: answered })).toEqual(refusal);
    expect(existsSync(dirname(botSkillTarget(world.skilledTree, 'report')))).toBe(false);
  });

  it('accepts a draft within the budget', () => {
    const world = setup();
    writeFileSync(
      join(world.runFolder, 'events.jsonl'),
      [
        '{"event":"started","status":"running"}',
        '{"event":"dispatching","status":"running"}',
        '{"event":"terminal","status":"completed"}',
      ].join('\n'),
    );
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);
    rewriteDescription(written.value.draftPath);

    expect(checkProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known: new Map<string, string>(), skilledTree: world.skilledTree, item: itemOf(world) })).toEqual({ ok: true, value: 'fits' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. HYGIENE
// ───────────────────────────────────────────────────────────────────

/** The answer a confirm stores, so an install test can hand the installer an answered item. */
const CONFIRMED = { text: 'confirm', answeredAt: '2026-11-26T09:00:00.000Z', by: 'ada', scope: 'once' } as const;

describe('the placeholder description', () => {
  it('refuses confirm by name while the placeholder remains, and installs nothing', () => {
    const world = setup();
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);
    expect(readFileSync(written.value.draftPath, 'utf8')).toContain(PROPOSAL_PLACEHOLDER);

    const refusal = { ok: false, reason: 'proposal-placeholder', detail: 'report' };
    const item = itemOf(world);
    const known = new Map<string, string>();
    expect(checkProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known, skilledTree: world.skilledTree, item })).toEqual(refusal);
    expect(installProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known, skilledTree: world.skilledTree, item: { ...item, answer: CONFIRMED } })).toEqual(refusal);
    expect(existsSync(join(world.skilledTree, '.skilled', 'bot-skills'))).toBe(false);
    expect(existsSync(join(world.skilledTree, '.skilled', 'skills', 'report'))).toBe(false);
  });

  it('finds the placeholder behind a byte order mark, blank lines, CRLF line ends or a dropped opener', () => {
    const known = new Map<string, string>();
    const refusal = { ok: false, reason: 'proposal-placeholder', detail: 'report' };
    // A byte order mark is a character a terminal does not show, so that check refuses it first.
    const edits: Array<[string, (text: string) => string, object]> = [
      ['leading blank lines', (text) => `\n\n${text}`, refusal],
      ['byte order mark', (text) => `\uFEFF${text}`, { ok: false, reason: 'proposal-hidden-character', detail: 'U+FEFF at line 1' }],
      ['CRLF line ends', (text) => text.replace(/\n/g, '\r\n'), refusal],
      ['no frontmatter opener', (text) => text.replace(/^---\n/, ''), refusal],
    ];
    for (const [label, edit, expected] of edits) {
      const world = setup();
      const written = writeProposal(proposalInput(world, { name: 'report' }));
      if (!written.ok) throw new Error(written.reason);
      writeFileSync(written.value.draftPath, edit(readFileSync(written.value.draftPath, 'utf8')));
      expect(checkProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known, skilledTree: world.skilledTree, item: itemOf(world) }), label).toEqual(expected);
    }
  });

  it('accepts a rewritten description even when the sentence is quoted in the body', () => {
    const world = setup();
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);
    rewriteDescription(written.value.draftPath);
    writeFileSync(written.value.draftPath, `${readFileSync(written.value.draftPath, 'utf8')}\nThe first draft said: ${PROPOSAL_PLACEHOLDER}\n`);

    expect(checkProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known: new Map<string, string>(), skilledTree: world.skilledTree, item: itemOf(world) })).toEqual({ ok: true, value: 'fits' });
  });
});

describe('the run reference', () => {
  it('names bots runs show for the run and holds no absolute path', () => {
    const world = setup();
    writeFileSync(join(world.runFolder, 'events.jsonl'), '{"event":"started","status":"running"}');
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);

    const withSteps = readFileSync(written.value.draftPath, 'utf8');
    const withoutSteps = buildDraft({ name: 'report', runId: RUN_ID, botId: BOT_ID, exitReason: 'completed' });
    expect(withSteps).toContain('1. started (running)');
    expect(withoutSteps).toContain('The run recorded no steps.');
    for (const draft of [withSteps, withoutSteps]) {
      expect(draft).toContain(`The operator can find run ${RUN_ID} in \`bots show ${BOT_ID}\`.`);
      expect(draft).toContain(`- Run: ${RUN_ID}, listed by \`bots show ${BOT_ID}\``);
      expect(draft).not.toContain('bots runs show');
      expect(draft).not.toContain(world.runFolder);
      expect(draft).not.toMatch(/(^|[\s`(:])\/[^\s/]/m);
    }
  });
});

describe('a draft from before the run reference', () => {
  it('refuses a confirm while the draft still names the run folder, the run reference that replaced it being absent', () => {
    const world = setup();
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);
    rewriteDescription(written.value.draftPath);
    const known = new Map<string, string>();
    const check = () => checkProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known, skilledTree: world.skilledTree, item: itemOf(world) });
    expect(check()).toEqual({ ok: true, value: 'fits' });

    // The draft an older version wrote named the run's absolute folder.
    writeFileSync(written.value.draftPath, `${readFileSync(written.value.draftPath, 'utf8')}\n- Run folder: ${world.runFolder}\n`);
    expect(check()).toEqual({ ok: false, reason: 'proposal-run-folder', detail: 'report' });
    expect(installProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known, skilledTree: world.skilledTree, item: { ...itemOf(world), answer: CONFIRMED } })).toEqual({
      ok: false,
      reason: 'proposal-run-folder',
      detail: 'report',
    });
    expect(existsSync(join(world.skilledTree, '.skilled', 'bot-skills'))).toBe(false);
  });
});

describe('the install location', () => {
  it('reads a repeated confirm of a skill installed in the skills tree before installs moved as unchanged', () => {
    const world = setup();
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);
    // Installs once landed in the skills tree, with the draft as it was.
    const record = JSON.parse(readFileSync(written.value.proposalPath, 'utf8')) as Record<string, unknown>;
    writeFileSync(written.value.proposalPath, JSON.stringify({ ...record, targetPath: '.skilled/skills/report/SKILL.md' }));
    const legacy = join(world.skilledTree, '.skilled', 'skills', 'report', 'SKILL.md');
    mkdirSync(dirname(legacy), { recursive: true });
    writeFileSync(legacy, readFileSync(written.value.draftPath));

    const item: NeedsYouItem = { ...itemOf(world), answer: CONFIRMED };
    const again = installProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known: new Map<string, string>(), skilledTree: world.skilledTree, item });
    expect(again).toMatchObject({ ok: true, value: { status: 'unchanged', name: 'report', path: legacy } });
    expect(existsSync(join(world.skilledTree, '.skilled', 'bot-skills'))).toBe(false);

    // A body there that differs is another skill, so the name stays refused.
    writeFileSync(legacy, '---\nname: report\n---\n');
    rewriteDescription(written.value.draftPath);
    expect(installProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known: new Map<string, string>(), skilledTree: world.skilledTree, item })).toEqual({
      ok: false,
      reason: 'skill-exists',
      detail: 'report',
    });
  });

  it('installs a confirmed proposal in the bots-owned folder, where the loader reads it and the skills tree never holds it', () => {
    const world = setup();
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);
    rewriteDescription(written.value.draftPath);
    const draft = readFileSync(written.value.draftPath);

    const target = botSkillTarget(world.skilledTree, 'report');
    const item: NeedsYouItem = { ...itemOf(world), answer: CONFIRMED };
    const installed = installProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known: new Map<string, string>(), skilledTree: world.skilledTree, item });
    expect(installed).toEqual({ ok: true, value: { status: 'installed', name: 'report', path: target, bytes: draft.length } });
    expect(readFileSync(target).equals(draft)).toBe(true);
    expect(existsSync(join(world.skilledTree, '.skilled', 'skills', 'report'))).toBe(false);

    const loaded = loadSkills({ skilledTree: world.skilledTree, names: ['report'], pins: null });
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.value[0].folder).toBe(dirname(target));
    expect(loaded.value[0].body).toBe(draft.toString('utf8'));
  });

  it('refuses a name a Skilled skill holds, because the loader would read that skill instead', () => {
    const world = setup();
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);
    rewriteDescription(written.value.draftPath);
    const skilled = join(world.skilledTree, '.skilled', 'skills', 'report', 'SKILL.md');
    mkdirSync(dirname(skilled), { recursive: true });
    writeFileSync(skilled, '---\nname: report\n---\n');

    const known = new Map<string, string>();
    const refusal = { ok: false, reason: 'skill-exists', detail: 'report' };
    expect(checkProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known, skilledTree: world.skilledTree, item: itemOf(world) })).toEqual(refusal);
    expect(installProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known, skilledTree: world.skilledTree, item: { ...itemOf(world), answer: CONFIRMED } })).toEqual(refusal);
    expect(existsSync(join(world.skilledTree, '.skilled', 'bot-skills'))).toBe(false);
  });

  it('installs a proposal recorded against the skills tree in the bots-owned folder', () => {
    const world = setup();
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);
    rewriteDescription(written.value.draftPath);
    // A proposal written before the bots-owned folder existed recorded the skills tree as its target.
    const record = JSON.parse(readFileSync(written.value.proposalPath, 'utf8')) as Record<string, unknown>;
    writeFileSync(written.value.proposalPath, JSON.stringify({ ...record, targetPath: '.skilled/skills/report/SKILL.md' }));

    const item: NeedsYouItem = { ...itemOf(world), answer: CONFIRMED };
    const installed = installProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, known: new Map<string, string>(), skilledTree: world.skilledTree, item });
    expect(installed).toMatchObject({ ok: true, value: { status: 'installed', path: botSkillTarget(world.skilledTree, 'report') } });
    expect(existsSync(join(world.skilledTree, '.skilled', 'skills', 'report'))).toBe(false);
  });
});

describe('the draft as the review card reads it', () => {
  const answered = (world: World): NeedsYouItem => ({ ...itemOf(world), answer: CONFIRMED });

  function proposed(): { world: World; draftPath: string } {
    const world = setup();
    const written = writeProposal(proposalInput(world, { name: 'report' }));
    if (!written.ok) throw new Error(written.reason);
    return { world, draftPath: written.value.draftPath };
  }

  function view(world: World, known = new Map<string, string>()) {
    const read = readProposalDraft({ stateRoot: world.stateRoot, identity: IDENTITY, runId: RUN_ID, known });
    if (!read.ok) throw new Error(read.reason);
    return read.value;
  }

  const inputOf = (world: World) => ({
    stateRoot: world.stateRoot,
    identity: IDENTITY,
    known: new Map<string, string>(),
    skilledTree: world.skilledTree,
    item: answered(world),
  });

  it('gives the file whole with the digest of its bytes and says the placeholder stands', () => {
    const { world, draftPath } = proposed();
    const bytes = readFileSync(draftPath);
    expect(view(world)).toEqual({
      bot: BOT_ID,
      name: 'report',
      path: '.skilled/bot-skills/report/SKILL.md',
      body: bytes.toString('utf8'),
      placeholder: true,
      draftPath,
      draftDigest: createHash('sha256').update(bytes).digest('hex'),
    });
    rewriteDescription(draftPath);
    expect(view(world).placeholder).toBe(false);
  });

  it('gives no text and no digest for a file it cannot show whole', () => {
    const { world, draftPath } = proposed();
    for (const bytes of [Buffer.from([0x23, 0xff, 0xfe]), Buffer.alloc(SKILL_MAX_BYTES + 1, 'a')]) {
      writeFileSync(draftPath, bytes);
      expect(view(world)).toMatchObject({ body: null, draftDigest: null });
    }
    rmSync(draftPath);
    expect(view(world)).toMatchObject({ body: null, draftDigest: null, draftPath });
  });

  it('never gives a stored secret', () => {
    const { world, draftPath } = proposed();
    const stored = 'stored-value-91ab-not-a-prefix';
    writeFileSync(draftPath, `key ${stored}\n`);
    expect(view(world, new Map([['API_KEY', stored]])).body).toBe('key [redacted: API_KEY]\n');
    // A key known only by its prefix has no value to replace, so the whole text is held back.
    writeFileSync(draftPath, `key ${FAKE_GITHUB_TOKEN}\n`);
    expect(view(world)).toMatchObject({ body: null, draftDigest: null });
  });

  it('refuses proposal-changed when the bytes differ from the ones shown, and installs nothing', () => {
    const { world, draftPath } = proposed();
    rewriteDescription(draftPath);
    const shown = view(world).draftDigest;
    expect(checkProposalDraft({ ...inputOf(world), shown })).toEqual({ ok: true, value: 'fits' });

    writeFileSync(draftPath, `${readFileSync(draftPath, 'utf8')}\nOne more line.\n`);
    const changed = { ok: false, reason: 'proposal-changed', detail: 'report' };
    expect(checkProposalDraft({ ...inputOf(world), shown })).toEqual(changed);
    expect(installProposalDraft({ ...inputOf(world), shown })).toEqual(changed);
    expect(existsSync(botSkillTarget(world.skilledTree, 'report'))).toBe(false);

    const installed = installProposalDraft({ ...inputOf(world), shown: view(world).draftDigest });
    expect(installed).toMatchObject({ ok: true, value: { status: 'installed' } });
  });

  it('refuses a draft that gained a tag character after it was proposed', () => {
    const { world, draftPath } = proposed();
    rewriteDescription(draftPath);
    writeFileSync(draftPath, `${readFileSync(draftPath, 'utf8')}ok\u{E0041}\n`);
    expect(checkProposalDraft(inputOf(world))).toMatchObject({ ok: false, reason: 'proposal-hidden-character' });
  });
});
