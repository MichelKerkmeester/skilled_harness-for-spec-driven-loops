// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Parity Rule Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove that only a round that measures better is kept, that no
// trick on the measurement passes for a repair, that a killed step finds what
// it already did and that a task hears of each ending once and with its files.
// The commits, trees and records are real ones in temporary folders. The page
// is measured by a small reader of the commit in the place of a browser.

import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { prepareBranch } from '../factory/clone-prep.js';
import { roundRef } from '../factory/commit-build.js';
import { DESIGN_MAP_FILE, parseDesignMap } from '../factory/design-map.js';
import { checkDiff } from '../factory/diff-guard.js';
import { runCycle } from '../factory/feeder.js';
import { createGithubClient } from '../factory/github-client.js';
import { approveProfile, askParity } from '../factory/person-verbs.js';
import { parsePublishJob, parseWorkItem } from '../factory/records.js';
import {
  checkFolder, endingBeforeRun, endingOfStart, judgeRound, mapLine, onParityResult, parseClaims, proposeParity, sweepRoundTrees, tellParityCi, tellParityEnding, writeEvidence,
} from '../factory/rules/parity.js';
import { writeRunRecord } from '../lib/run-record.js';
import { identityStatePaths, writeStateFile } from '../lib/state-root.js';
import {
  approveWorldBots, commitToBase, makeFactoryWorld, moveRemoteBase, stubRuns, WORLD_APP, WORLD_CLICKUP_TOKEN, WORLD_IDENTITY, WORLD_TRACKERS, worldGit, worldRunBot,
  worldSecrets, worldVault, writeFiles, writeItem,
} from './support/factory-support.js';
import { writeRecord } from './status-support.js';
import { startFakeClickup } from './support/fake-clickup.js';
import { generateTestKeyPair, startFakeGithub } from './support/fake-github.js';
import { cleanupTemp, tempDir } from './support.js';

import type { AddressInfo } from 'node:net';
import type { BranchInput } from '../factory/clone-prep.js';
import type { ComponentFinding } from '../factory/component-use.js';
import type { Checkpoint, FeederInput } from '../factory/feeder.js';
import type { Check, Comparison, Gap } from '../factory/parity-compare.js';
import type { PublishPoint } from '../factory/publisher.js';
import type { WorkItem } from '../factory/records.js';
import type { CheckFacts, HandoverTracker, Measurement, ParityContext, ParityEnding, ParityProposal, ParityStart } from '../factory/rules/parity.js';
import type { FakeClickup } from './support/fake-clickup.js';
import type { FakeGithub, FakePull } from './support/fake-github.js';
import type { FactoryWorld } from './support/factory-support.js';

afterEach(cleanupTemp);

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const ITEM = 'parity-86abc';
const BRANCH = 'feature/checkout';
const PAGE = 'src/Checkout.tsx';
const OTHER = 'src/Cart.tsx';
const ENTRIES = { Checkout: PAGE, Cart: OTHER };
/** The size of every text in the design. */
const DESIGN_SIZE = '16';

const line = (part: string, size: string, tag = 'p'): string => `  <${tag} data-part="${part}" size="${size}">${part}</${tag}>\n`;
const pageOf = (...lines: string[]): string => `<main>\n${lines.join('')}</main>\n`;
const FAULTY = pageOf(line('Total', '12'), line('Pay', '12'), line('Title', '16'));
const CART = pageOf(line('Sum', '16'));

const MAP = JSON.stringify({
  version: 1,
  entries: {
    Checkout: {
      design: 'https://www.figma.com/design/abc/x?node-id=1-2', at: 'app:/checkout?fixture=design',
      parts: { Total: '[data-part=Total]', Pay: '[data-part=Pay]', Title: '[data-part=Title]' },
    },
    Cart: { design: 'https://www.figma.com/design/abc/x?node-id=1-3', at: 'app:/cart?fixture=design', parts: { Sum: '[data-part=Sum]' } },
  },
});

function png(shade: number): Buffer {
  const chunk = (type: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    size.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([size, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(20, 0);
  header.writeUInt32BE(20, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const lines = Buffer.concat(Array.from({ length: 20 }, () => Buffer.concat([Buffer.from([0]), Buffer.alloc(60, shade)])));
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header), chunk('IDAT', deflateSync(lines)), chunk('IEND', Buffer.alloc(0))]);
}

const comparison = (checks: Check[], gaps: Gap[] = []): Comparison => {
  const failed = checks.filter(({ status }) => status === 'fail').length;
  return { result: failed > 0 ? 'differs' : gaps.length > 0 ? 'incomplete' : 'aligned', checks, gaps, guesses: [], failed, layersMatched: checks.length, layersTotal: checks.length + gaps.length };
};

const check = (name: string, status: Check['status'], actual = '12 px'): Check => ({
  id: `${name}:size`, where: name, property: 'font size', design: '16 px', actual, status,
  designBox: { x: 2, y: 2, width: 8, height: 8 }, actualBox: { x: 2, y: 2, width: 8, height: 8 },
});

/** Reads one page as the comparison would: by the selector of each part, then by a text that occurs once. */
function readPage(text: string, parts: readonly string[]): Measurement['entries'][number]['result'] {
  const checks: Check[] = [];
  const gaps: Gap[] = [];
  for (const part of parts) {
    const count = text.split(`data-part="${part}"`).length - 1;
    if (count !== 1) return { ok: false, reason: 'selector-not-unique', detail: `[data-part=${part}] matches ${count}` };
    const shown = [...text.matchAll(new RegExp(`size="(\\d+)">${part}<`, 'g'))];
    if (shown.length === 1) checks.push(check(part, shown[0]![1] === DESIGN_SIZE ? 'pass' : 'fail', `${shown[0]![1]} px`));
    else gaps.push({ id: `text:${part}`, kind: 'text', where: part, reason: `appears ${shown.length} times` });
  }
  return { ok: true, value: comparison(checks, gaps) };
}

interface Loop {
  world: FactoryWorld;
  context: ParityContext;
  folder: string;
  start: string;
  item: WorkItem;
  /** The commits that were built and pictured. */
  measured: string[];
}

function measureCommit(world: FactoryWorld, commit: string): Measurement {
  const folder = tempDir('factory-shots-');
  const parts = Object.fromEntries(Object.entries((JSON.parse(MAP) as { entries: Record<string, { parts: object }> }).entries).map(([name, entry]) => [name, Object.keys(entry.parts)]));
  return {
    commit,
    entries: Object.entries(ENTRIES).map(([entry, path]) => {
      const text = worldGit(world, world.loaded.profile.clone, 'show', `${commit}:${path}`);
      const picture = join(folder, `${entry}.png`);
      writeFileSync(picture, png(text.length % 200));
      return { entry, state: null, result: readPage(text, parts[entry]!), picture, reportOnly: { findings: [], notChecked: [] } };
    }),
  };
}

/** A person's branch with two wrong sizes on the page of the task, measured at its head. */
function loop(options: { page?: string; oneOff?: boolean; facts?: Partial<CheckFacts> } = {}): Loop {
  const world = makeFactoryWorld({ bots: { 'factory-parity': { rule: 'parity' } }, allowedPaths: ['src/', 'bots/'] });
  const { paths, profile } = world.loaded;
  commitToBase(world, { [DESIGN_MAP_FILE]: MAP, [OTHER]: CART });
  const person = join(tempDir('factory-person-'), 'tree');
  worldGit(world, profile.clone, 'worktree', 'add', '-q', '--detach', person, 'HEAD');
  writeFiles(person, { [PAGE]: options.page ?? FAULTY });
  worldGit(world, person, 'add', '-A');
  worldGit(world, person, 'commit', '-q', '-m', 'feat: checkout');
  const start = worldGit(world, person, 'rev-parse', 'HEAD');

  const item = writeItem(world, {
    id: ITEM, kind: 'parity', source: 'clickup', title: 'Checkout', url: 'https://app.clickup.com/t/86abc', claim: { botId: 'factory-parity', workCommit: start },
    parity: { check: 1, entries: ['Checkout'], designVersions: { abc: '7' }, branch: BRANCH, startCommit: start, rounds: 0, best: null, seenAway: false, notBefore: null },
  });
  const folder = checkFolder(paths, ITEM, 1);
  const design = join(tempDir('factory-design-'), 'design.png');
  writeFileSync(design, png(250));
  const measurement = measureCommit(world, start);
  if (options.oneOff) {
    const finding: ComponentFinding = { entry: 'Checkout', state: null, checkId: 'Pay:size', cause: 'one-off', component: 'Button', code: ['src/Button.tsx'], alsoOn: [], shown: [] };
    measurement.components = { approved: ['Button'], missing: [], places: [], findings: [finding] };
  }
  writeEvidence(folder, 'facts', {
    title: 'Checkout', designVersion: '7', entriesTotal: 9, notChecked: [], mapChanges: [], accepted: [],
    branchFiles: [{ path: PAGE, status: 'A' }], designs: [{ entry: 'Checkout', state: null, picture: design, origin: { x: 0, y: 0 } }],
    ...options.facts,
  });
  writeEvidence(folder, 'measured-0', measurement);

  const measured: string[] = [];
  const git = (...args: string[]) => ({ ok: true as const, value: worldGit(world, profile.clone, ...args) });
  const context: ParityContext = {
    profile, trackers: [], items: [item], jobs: [], reviews: [], today: '2026-12-23', clock: () => new Date('2026-12-23T01:00:00Z'),
    openPullRequests: { ok: true, value: [] },
    diff: (from, to) => git('diff', '--no-renames', from, to),
    readFile: (commit, path) => git('show', `${commit}:${path}`),
    readTicket: async () => ({ ok: true, value: null }),
    place: { loaded: world.loaded, env: world.env },
    known: new Map([['vault:figma', 'figma-secret-value-1']]),
    numstat: (from, to) => git('diff', '--numstat', '-z', '--no-renames', from, to),
    measure: async (commit) => {
      measured.push(commit);
      return { ok: true, value: measureCommit(world, commit) };
    },
  };
  return { world, context, folder, start, item, measured };
}

/** The tree a bot leaves: it stands on the last kept commit and holds these files. */
function botTree({ world, start, item }: Loop, runId: string, files: Record<string, string>): string {
  const { paths, profile, identity } = world.loaded;
  const path = join(paths.trees, runId);
  const branch = `worktrees/${runId}`;
  const from = item.parity!.best?.commit ?? start;
  worldGit(world, profile.clone, 'worktree', 'add', '-q', '-b', branch, path, from);
  writeFiles(path, files);
  const record = writeRecord(paths.botsState, { identity, botId: 'factory-parity', runId, dispatchedAt: '2026-12-23T00:00:00.000Z', repositoryPath: profile.clone });
  const written = writeRunRecord(paths.botsState, {
    ...record,
    posture: { ...record.posture, isolation: 'worktree', sandbox: 'workspace-write' },
    evidence: {
      ...record.evidence, worktreePath: path, branch,
      worktree: {
        postureSource: 'definition', baseCommit: from, workCommit: from, links: [], createdDirs: [], setupMs: 1,
        disposition: 'kept', keptReason: 'dirty', detail: null,
      },
    },
  });
  if (!written.ok) throw new Error(written.reason);
  return path;
}

const answerOf = (word = 'done', claims: object[] = []): string =>
  `I changed it.\n\n\`\`\`json\n${JSON.stringify({ findings: claims, seen: ['a slow test'] })}\n\`\`\`\nFACTORY-RESULT: ${word}: as asked`;

async function judged(on: Loop, runId: string, workFolder: string, answer = answerOf()): Promise<ParityEnding> {
  const ending = await onParityResult(on.context, { item: on.item, kind: 'answer', runId, workFolder, baseCommit: on.start, answer });
  if (!ending.ok) throw new Error(`${ending.reason} ${ending.detail ?? ''}`);
  return ending.value;
}

/** One whole round, after which the item holds its block as the feeder stores it. */
async function round(on: Loop, number: number, files: Record<string, string>, answer?: string): Promise<ParityEnding> {
  const runId = `run-${number}`;
  const ending = await judged(on, runId, botTree(on, runId, files), answer);
  on.item = { ...on.item, parity: ending.parity };
  return ending;
}

const commitOf = ({ world }: Loop, ref: string): string => worldGit(world, world.loaded.profile.clone, 'rev-parse', ref);
const textAt = ({ world }: Loop, commit: string): string => worldGit(world, world.loaded.profile.clone, 'show', `${commit}:${PAGE}`);
const oneFixed = { [PAGE]: FAULTY.replace(line('Total', '12'), line('Total', '16')) };
const allFixed = { [PAGE]: FAULTY.replaceAll('"12"', '"16"') };

// ───────────────────────────────────────────────────────────────────
// 2. ROUNDS
// ───────────────────────────────────────────────────────────────────

describe('round', () => {
  it('keeps a better one, starts the next on it and publishes one commit that stands on the start commit', async () => {
    const on = loop();
    const first = await round(on, 1, oneFixed);
    expect(first).toMatchObject({ state: 'queued', word: 'round', parity: { rounds: 1, best: { round: 1, failing: 1 } } });
    expect(first.job).toBeUndefined();
    expect(parseWorkItem(on.item)).toMatchObject({ ok: true });

    const second = await round(on, 2, allFixed);
    const best = commitOf(on, roundRef(ITEM, '1', 2));
    expect(second).toMatchObject({ state: 'working', parity: { rounds: 2, best: { round: 2, commit: best, failing: 0 } } });
    expect(parsePublishJob(second.job)).toMatchObject({
      ok: true,
      value: { id: `${ITEM}-1`, botId: 'factory-parity', runId: 'run-2', mode: 'open', baseCommit: on.start, baseBranch: BRANCH, sourceCommit: best, workFolder: on.world.loaded.profile.clone },
    });
    expect(second.job?.text).toContain('2 fixed · 0 left');
    expect(commitOf(on, `${best}^@`)).toBe(on.start);
    expect(on.measured).toEqual([commitOf(on, roundRef(ITEM, '1', 1)), best]);
  });

  it.each<[string, Record<string, string>, string]>([
    ['an equal', { [PAGE]: FAULTY.replaceAll('"12"', '"13"') }, '2 checks fail, and 2 failed before'],
    ['a worse', { [PAGE]: FAULTY.replaceAll('"16"', '"17"') }, 'Checkout: font size of "Title" was right before'],
    ['a breaking', { [PAGE]: FAULTY.replaceAll('"16"', '"17"').replaceAll('"12"', '"16"') }, 'Checkout: font size of "Title" was right before'],
    ['one that deletes a wrong text', { [PAGE]: FAULTY.replaceAll('>Total<', '><').replaceAll('>Pay<', '><') }, '2 checks fail, and 2 failed before'],
    ['one that repeats a wrong text', { [PAGE]: FAULTY.replace('</main>', '  <i size="16">Total</i>\n</main>') }, '2 checks fail, and 2 failed before'],
  ])('does not keep %s one', async (_, files, reason) => {
    const on = loop();
    const ending = await round(on, 1, files);
    expect(ending).toMatchObject({ state: 'failed', word: 'gave-up', reason, parity: { rounds: 1, best: null } });
    expect(ending.job).toBeUndefined();
    expect(on.measured).toHaveLength(1);
  });

  it('does not keep a round that breaks another entry through a file the branch changed', async () => {
    const on = loop({ facts: { branchFiles: [{ path: PAGE, status: 'A' }, { path: OTHER, status: 'M' }] } });
    const ending = await round(on, 1, { ...allFixed, [OTHER]: CART.replace('16', '20') });
    expect(ending).toMatchObject({ state: 'failed', word: 'gave-up', reason: 'Cart: font size of "Sum" was right before', parity: { rounds: 1, best: null } });
    expect(ending.job).toBeUndefined();
    expect(on.measured).toHaveLength(1);
  });

  it('refuses an edit in a file the branch did not change and names it', async () => {
    const on = loop();
    const ending = await round(on, 1, { ...allFixed, [OTHER]: CART.replace('</main>', '<!-- newer -->\n</main>') });
    expect(ending).toMatchObject({ state: 'failed', word: 'gave-up', parity: { rounds: 1, best: null } });
    expect(ending.reason).toContain(`not-changed-by-branch: "${OTHER}"`);
    expect(on.measured).toEqual([]);
    expect(() => commitOf(on, roundRef(ITEM, '1', 1))).toThrow();
  });

  it('refuses a deletion in a file the branch did not change and names it', async () => {
    const on = loop();
    // The stub only speaks when the guard lets the round through, so an old guard without the branch check still ends by assertion.
    on.context.measure = async (commit) => {
      on.measured.push(commit);
      return { ok: true, value: measureCommit(on.world, on.start) };
    };
    const path = botTree(on, 'run-1', allFixed);
    rmSync(join(path, OTHER));
    const ending = await judged(on, 'run-1', path);
    expect(ending).toMatchObject({ state: 'failed', word: 'gave-up', parity: { rounds: 1, best: null } });
    expect(ending.reason).toContain(`not-changed-by-branch: "${OTHER}"`);
    expect(on.measured).toEqual([]);
    expect(() => commitOf(on, roundRef(ITEM, '1', 1))).toThrow();
  });

  it('refuses an edit in a file the branch did not change when the branch changed no file', async () => {
    const on = loop({ facts: { branchFiles: [] } });
    const ending = await round(on, 1, allFixed);
    expect(ending).toMatchObject({ state: 'failed', word: 'gave-up', parity: { rounds: 1, best: null } });
    expect(ending.reason).toContain(`not-changed-by-branch: "${PAGE}"`);
    expect(on.measured).toEqual([]);
    expect(() => commitOf(on, roundRef(ITEM, '1', 1))).toThrow();
  });

  it('refuses an edit in a file the branch did not change when the branch files are not known', async () => {
    const on = loop();
    const path = botTree(on, 'run-1', allFixed);
    worldGit(on.world, path, 'add', '-A');
    const tree = worldGit(on.world, path, 'write-tree');
    const result = checkDiff({
      repository: on.world.loaded.profile.clone,
      env: on.world.env,
      parent: on.start,
      tree,
      profile: on.world.loaded.profile,
      packetPath: null,
      approvedQuestion: null,
      known: on.context.known,
      parity: { attributes: [], fixtureSwitches: [], oneOffFiles: [] },
    });
    expect(result).toEqual({ ok: false, reason: 'not-changed-by-branch', detail: 'the files of the checked branch are not known' });
  });

  it('keeps the blob of a file outside the branch files through a kept round', async () => {
    const on = loop();
    const { clone } = on.world.loaded.profile;
    const blobBefore = worldGit(on.world, clone, 'rev-parse', `${on.start}:${OTHER}`);
    const ending = await round(on, 1, allFixed);
    expect(ending).toMatchObject({ state: 'working', parity: { best: { round: 1 } } });
    const kept = commitOf(on, roundRef(ITEM, '1', 1));
    expect(worldGit(on.world, clone, 'rev-parse', `${kept}:${OTHER}`)).toBe(blobBefore);
  });

  it('allows a repair that creates a new file of its own', async () => {
    const on = loop();
    const ending = await round(on, 1, { ...allFixed, 'src/Extra.tsx': 'export const extra = 1;\n' });
    expect(ending).toMatchObject({ state: 'working', parity: { best: { round: 1 } } });
    const kept = commitOf(on, roundRef(ITEM, '1', 1));
    expect(worldGit(on.world, on.world.loaded.profile.clone, 'show', `${kept}:src/Extra.tsx`)).toBe('export const extra = 1;');
  });

  it.each<[string, Record<string, string>, string]>([
    ['moves a measuring attribute', { [PAGE]: FAULTY.replace(line('Total', '12'), '  <p size="16"><b data-part="Total">Total</b></p>\n') }, 'measuring-attribute'],
    ['asks for the fixture', { [PAGE]: `${allFixed[PAGE]}if (location.search.includes('fixture=design')) wide();\n` }, 'fixture-switch'],
    ['edits the map', { ...allFixed, [DESIGN_MAP_FILE]: '{}' }, 'protected-path'],
  ])('never builds one that %s, and holds its work apart', async (_, files, reason) => {
    const on = loop();
    const ending = await round(on, 1, files);
    expect(ending).toMatchObject({ state: 'failed', word: 'gave-up' });
    expect(ending.reason).toContain(`${reason}: `);
    expect(on.measured).toEqual([]);
    expect(() => commitOf(on, roundRef(ITEM, '1', 1))).toThrow();
    expect(textAt(on, commitOf(on, `refs/factory/kept/${ITEM}-1-r1`))).toBe(files[PAGE] === undefined ? FAULTY.trimEnd() : files[PAGE].trimEnd());
  });

  it.each<[string, string, string, string]>([
    ['edits a rule file while rules are developed here', '{"checklists":[{"file":"hub:sk-doc/list.md"}]}', '.skilled/skills/sk-doc/list.md', 'rule-file-edit'],
    ['stands on a registry that cannot be read', '{}', 'src/Checkout.css', 'tree-build-failed'],
  ])('never builds one that %s', async (_, registry, file, reason) => {
    const on = loop();
    const { profile, readFile } = on.context;
    on.context.profile = {
      ...profile, allowedPaths: ['src/', '.skilled/skills/'],
      bots: { ...profile.bots, 'factory-standards': { ...profile.bots['factory-parity']!, rule: 'standards', ruleChanges: true } },
    };
    on.context.readFile = (commit, path) => (path.endsWith('/quality-defaults.json') ? { ok: true, value: registry } : readFile(commit, path));
    const ending = await round(on, 1, { ...allFixed, [file]: 'x\n' });
    expect(ending).toMatchObject({ state: 'failed', word: 'gave-up' });
    expect(ending.reason).toContain(`${reason}: `);
    expect(on.measured).toEqual([]);
  });

  it('keeps a replaced copy that gives the component its attribute, and not one that loses it', async () => {
    const copy = pageOf(line('Total', '16'), line('Pay', '12', 'a'), line('Title', '16'));
    const good = loop({ page: copy, oneOff: true });
    expect(await round(good, 1, { [PAGE]: copy.replace(line('Pay', '12', 'a'), line('Pay', '16', 'Button')) })).toMatchObject({
      state: 'working', job: { oneOffFiles: [PAGE] }, parity: { best: { round: 1 } },
    });
    const lost = loop({ page: copy, oneOff: true });
    expect(await round(lost, 1, { [PAGE]: copy.replace(line('Pay', '12', 'a'), '  <Button size="16">Pay</Button>\n') })).toMatchObject({
      state: 'failed', word: 'gave-up', reason: 'Checkout: selector-not-unique: [data-part=Pay] matches 0',
    });
    expect(lost.measured).toHaveLength(1);
  });

  it('publishes the third one, whatever is left', async () => {
    const names = ['A', 'B', 'C', 'D'];
    const page = (right: number): string => pageOf(...['Total', 'Pay', 'Title'].map((name) => line(name, '16')), ...names.map((name, at) => `  <i size="${at < right ? 16 : 12}">${name}</i>\n`));
    const on = loop({ page: page(0) });
    // The four texts have no selector, so they are read by their text alone.
    const read = (commit: string): Measurement => {
      const made = measureCommit(on.world, commit);
      const text = textAt(on, commit);
      const [own] = made.entries;
      const sizes = names.map((name) => new RegExp(`size="(\\d+)">${name}<`).exec(text)![1]!);
      own!.result = { ok: true, value: comparison(sizes.map((size, at) => check(names[at]!, size === '16' ? 'pass' : 'fail', `${size} px`))) };
      return made;
    };
    writeEvidence(on.folder, 'measured-0', read(on.start));
    on.context.measure = async (commit) => ({ ok: true, value: read(commit) });
    expect((await round(on, 1, { [PAGE]: page(1) })).word).toBe('round');
    expect((await round(on, 2, { [PAGE]: page(2) })).word).toBe('round');
    const third = await round(on, 3, { [PAGE]: page(3) });
    expect(third).toMatchObject({ state: 'working', parity: { rounds: 3, best: { round: 3, failing: 1 } } });
    expect(third.job?.sourceCommit).toBe(commitOf(on, roundRef(ITEM, '1', 3)));
  });

  it('ends when every remaining difference has a reason', async () => {
    const on = loop();
    const ending = await round(on, 1, oneFixed, answerOf('done', [
      { id: 'Checkout/Total:size', change: 'src/Checkout.tsx' }, { id: 'Checkout/Pay:size', leftBecause: 'older than this branch' },
    ]));
    expect(ending.state).toBe('working');
    expect(ending.job?.text).toContain('left: older than this branch');
  });

  it.each<[string, 'run-failed' | 'answer' | 'worse' | 'preview']>([
    ['dies', 'run-failed'], ['ends with another word', 'answer'], ['measures worse', 'worse'], ['breaks the preview', 'preview'],
  ])('publishes the first when the second one %s', async (_, how) => {
    const on = loop();
    await round(on, 1, oneFixed);
    const kept = commitOf(on, roundRef(ITEM, '1', 1));
    let ending: ParityEnding;
    if (how === 'run-failed') {
      const result = await onParityResult(on.context, { item: on.item, kind: 'run-failed', runId: 'run-2', reason: 'timeout' });
      if (!result.ok) throw new Error(result.reason);
      ending = result.value;
    } else {
      if (how === 'preview') on.context.measure = async () => ({ ok: false, reason: 'preview-failed', detail: 'no server' });
      ending = await round(on, 2, how === 'worse' ? { [PAGE]: FAULTY } : allFixed, how === 'answer' ? answerOf('gave-up') : undefined);
    }
    expect(ending).toMatchObject({ state: 'working', parity: { rounds: 2, best: { round: 1, commit: kept } }, job: { id: `${ITEM}-1`, runId: 'run-1', sourceCommit: kept } });
  });

  it.each(['capture-failed', 'capture-not-confined', 'setup-failed'])('is measured again without a new run after %s, a fault of the machine', async (reason) => {
    const on = loop();
    const { measure } = on.context;
    const tree = botTree(on, 'run-1', oneFixed);
    on.context.measure = async () => ({ ok: false, reason, detail: 'Chrome ended' });
    expect(await onParityResult(on.context, { item: on.item, kind: 'answer', runId: 'run-1', workFolder: tree, baseCommit: on.start, answer: answerOf() }))
      .toEqual({ ok: false, reason, detail: 'Chrome ended' });
    on.context.measure = measure;
    expect(await judged(on, 'run-1', tree)).toMatchObject({ word: 'round', parity: { rounds: 1, best: { round: 1, failing: 1 } } });
    expect(on.measured).toEqual([commitOf(on, roundRef(ITEM, '1', 1))]);
  });

  it('ends when the machine does not recover, and publishes the round before', async () => {
    const on = loop();
    await round(on, 1, oneFixed);
    const kept = commitOf(on, roundRef(ITEM, '1', 1));
    const tree = botTree(on, 'run-2', allFixed);
    let tries = 0;
    on.context.measure = async () => {
      tries += 1;
      return { ok: false, reason: 'capture-failed', detail: 'Chrome ended' };
    };
    const ask = () => onParityResult(on.context, { item: on.item, kind: 'answer', runId: 'run-2', workFolder: tree, baseCommit: on.start, answer: answerOf() });
    for (let time = 0; time < 2; time += 1) expect(await ask()).toMatchObject({ ok: false, reason: 'capture-failed' });
    const ending = await ask();
    expect(ending).toMatchObject({
      ok: true, value: { state: 'working', reason: 'capture-failed: Chrome ended', parity: { rounds: 2, best: { round: 1 } }, job: { sourceCommit: kept } },
    });
    // Decided, so it is not measured once more.
    expect(await ask()).toEqual(ending);
    expect(tries).toBe(3);
  });

  it('takes the commit that a killed try made, also when its tree is gone, and decides once', async () => {
    const on = loop();
    const { measure } = on.context;
    on.context.measure = async () => { throw new Error('killed'); };
    const tree = botTree(on, 'run-1', oneFixed);
    await expect(judged(on, 'run-1', tree)).rejects.toThrow('killed');
    const made = commitOf(on, roundRef(ITEM, '1', 1));

    rmSync(tree, { recursive: true });
    on.context.measure = measure;
    const again = await judged(on, 'run-1', tree);
    expect(again).toMatchObject({ word: 'round', parity: { rounds: 1, best: { round: 1, commit: made } } });
    // Killed once more after the item was stored: the same run is no second round.
    on.item = { ...on.item, parity: again.parity };
    expect(await judged(on, 'run-1', tree)).toEqual(again);
    expect(on.measured).toEqual([made]);
  });

  it('runs no commit under the name of the round that the guard would refuse', async () => {
    const on = loop();
    const tree = botTree(on, 'run-1', { ...allFixed, [DESIGN_MAP_FILE]: '{}' });
    // The bot can reach the refs of the clone, so a commit that is there already proves nothing.
    worldGit(on.world, tree, 'commit', '-q', '-a', '-m', 'fix: by the bot');
    worldGit(on.world, tree, 'update-ref', roundRef(ITEM, '1', 1), 'HEAD');
    const ending = await judged(on, 'run-1', tree);
    expect(ending).toMatchObject({ state: 'failed', word: 'gave-up', parity: { best: null } });
    expect(ending.reason).toContain('protected-path');
    expect(on.measured).toEqual([]);
  });

  it('leaves the round open when the clone has no baseline, and refuses a tree whose HEAD the bot moved', async () => {
    const on = loop();
    const tree = botTree(on, 'run-1', oneFixed);
    const { gitBaseline } = on.world.loaded.paths;
    const baseline = readFileSync(gitBaseline);
    rmSync(gitBaseline);
    expect(await onParityResult(on.context, { item: on.item, kind: 'answer', runId: 'run-1', workFolder: tree, baseCommit: on.start, answer: answerOf() }))
      .toMatchObject({ ok: false, reason: 'baseline-missing' });
    writeFileSync(gitBaseline, baseline);
    worldGit(on.world, tree, 'commit', '-q', '-a', '-m', 'fix: by the bot');
    const ending = await judged(on, 'run-1', tree);
    expect(ending).toMatchObject({ state: 'failed', word: 'gave-up' });
    expect(ending.reason).toContain('git-head');
  });

  it('frees the trees of the decided ones and keeps their commits', async () => {
    const on = loop();
    await round(on, 1, oneFixed);
    await round(on, 2, allFixed);
    const trees = ['run-1', 'run-2'].map((runId) => join(on.world.loaded.paths.trees, runId));
    expect(trees.every((path) => existsSync(path))).toBe(true);
    expect(await sweepRoundTrees(on.context, on.item)).toEqual({ ok: true, value: [] });
    expect(trees.some((path) => existsSync(path))).toBe(false);
    expect(await sweepRoundTrees(on.context, on.item)).toEqual({ ok: true, value: [] });
    expect(textAt(on, commitOf(on, roundRef(ITEM, '1', 2)))).toBe(allFixed[PAGE]!.trimEnd());
  });

  it('frees the tree of a run that stopped with a question, and counts that run once', async () => {
    const on = loop();
    const tree = botTree(on, 'run-1', oneFixed);
    on.item = { ...on.item, runId: 'run-1' };
    for (let time = 0; time < 2; time += 1) {
      const ending = await onParityResult(on.context, { item: on.item, kind: 'question' });
      expect(ending).toMatchObject({ ok: true, value: { state: 'failed', word: 'question', parity: { rounds: 1 } } });
      if (ending.ok) on.item = { ...on.item, parity: ending.value.parity };
    }
    expect(await sweepRoundTrees(on.context, on.item)).toEqual({ ok: true, value: [] });
    expect(existsSync(tree)).toBe(false);
  });

  it('is judged by where a component fault is counted, not by where it is only shown', () => {
    const of = (page: Check, component: Check): Measurement => ({
      commit: 'a'.repeat(40),
      entries: [['Checkout', page], ['Button', component]].map(([entry, one]) => ({
        entry: entry as string, state: null, result: { ok: true, value: comparison([one as Check]) }, picture: null, reportOnly: null,
      })),
    });
    const start = of(check('Pay', 'shown'), check('Pay', 'fail'));
    expect(judgeRound(start, null, of(check('Pay', 'pass'), check('Pay', 'pass')))).toMatchObject({ isKept: true, failing: 0 });
    // The fault only moved from the one place to the other.
    expect(judgeRound(start, null, of(check('Pay', 'fail'), check('Pay', 'pass')))).toMatchObject({ isKept: false, failing: 1 });
    expect(judgeRound(of(check('Pay', 'pass'), check('Pay', 'fail')), null, of(check('Pay', 'shown'), check('Pay', 'fail', '9 px'))).reason).toContain('was right before');
  });

  it('reads the claims of an answer and passes over what is none', () => {
    expect(parseClaims(answerOf('done', [{ id: 'a', cause: 'wrong token', change: 'x.css', more: 1 }, { cause: 'no id' }]))).toEqual([{ id: 'a', cause: 'wrong token', change: 'x.css' }]);
    expect(parseClaims('```json\n[{"id": "a", "leftBecause": "shared"}]\n```')).toEqual([{ id: 'a', leftBecause: 'shared' }]);
    for (const answer of ['', 'no block', '```json\n{broken\n```', '```json\nnull\n```']) expect(parseClaims(answer)).toEqual([]);
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. ENDINGS
// ───────────────────────────────────────────────────────────────────

interface Task extends HandoverTracker {
  comments: string[];
  files: Map<string, Uint8Array>;
}

/** A task that keeps one comment per last line and one file per name, as the tracker does. */
function task(): Task {
  const comments: string[] = [];
  const files = new Map<string, Uint8Array>();
  const last = (text: string): string => text.trimEnd().split('\n').at(-1) ?? '';
  return {
    comments, files,
    postComment: async (id, text) => {
      expect(id).toBe('86abc');
      if (!comments.some((known) => last(known) === last(text))) comments.push(text);
      return { ok: true, value: null };
    },
    attachFile: async (id, { name, bytes }) => {
      expect(id).toBe('86abc');
      if (!files.has(name)) files.set(name, bytes);
      return { ok: true, value: null };
    },
  };
}

/** Store an ending as the feeder does, then tell it twice, as after a kill. */
async function told(on: Loop, ending: { state: WorkItem['state']; word: string; reason: string }, to = task(), fields: Partial<WorkItem> = {}): Promise<Task> {
  on.item = { ...on.item, ...fields, state: ending.state, claim: null, lastEnding: { word: ending.word, reason: ending.reason, runId: null, at: '2026-12-23T01:00:00Z', tracker: 'pending' } };
  expect(parseWorkItem(on.item)).toMatchObject({ ok: true });
  for (let time = 0; time < 2; time += 1) expect(await tellParityEnding(on.context, on.item, to)).toEqual({ ok: true, value: null });
  return to;
}

const pageIn = ({ files }: Task): string => Buffer.from(files.get(`${ITEM}-1-page.html`) ?? []).toString('utf8');
const MARKER = `Factory ref: ${ITEM}/1/result`;

/** One closing comment with the marker, the page and the picture sheet. */
function expectPage(to: Task, ...parts: string[]): string {
  expect(to.comments).toHaveLength(1);
  expect(to.comments[0]!.endsWith(MARKER)).toBe(true);
  expect([...to.files.keys()]).toEqual([`${ITEM}-1-page.html`, `${ITEM}-1-1-checkout.png`]);
  const page = pageIn(to);
  for (const part of ['<figcaption>Design</figcaption>', '<figcaption>Before</figcaption>', '<h2>Not checked</h2>', ...parts]) expect(page).toContain(part);
  return page;
}

async function jobEnded(on: Loop, jobResult: 'published' | 'head-moved' | `refused:${string}`): Promise<ParityEnding> {
  const ending = await onParityResult(on.context, { item: on.item, kind: 'job', jobResult });
  if (!ending.ok) throw new Error(ending.reason);
  return ending.value;
}

describe('ending', () => {
  const facts = (more: Partial<CheckFacts> = {}): CheckFacts =>
    ({ title: '', designVersion: '', entriesTotal: 2, notChecked: [], mapChanges: [], accepted: [], branchFiles: [], designs: [], ...more });

  it('aligned: every layer paired and nothing differs sends design and before', async () => {
    const on = loop({ page: allFixed[PAGE] });
    const start = measureCommit(on.world, on.start);
    const ending = endingOfStart(facts(), start, ['Checkout']);
    expect(ending).toMatchObject({ state: 'done', word: 'aligned' });
    expectPage(await told(on, ending!), 'No change made', 'so nothing was changed');
  });

  it('incomplete: nothing measured differs and something was not judged sends the gaps first', async () => {
    const on = loop({ page: allFixed[PAGE]!.replace('</main>', '  <i size="16">Pay</i>\n</main>') });
    const start = measureCommit(on.world, on.start);
    const ending = endingOfStart(facts(), start, ['Checkout']);
    expect(ending).toMatchObject({ state: 'done', word: 'incomplete' });
    const to = await told(on, ending!);
    expectPage(to, 'text &quot;Pay&quot; (appears 2 times)');
    expect(to.comments[0]!.indexOf('Not checked: text "Pay"')).toBeLessThan(to.comments[0]!.indexOf('mapped entries checked'));
  });

  it('is never aligned while a variant or an entry was not measured, and is none while something differs', () => {
    const start: Measurement = { commit: 'a'.repeat(40), entries: [{ entry: 'Checkout', state: null, result: { ok: true, value: comparison([check('Pay', 'pass')]) }, picture: null, reportOnly: null }] };
    expect(endingOfStart(facts(), start, ['Checkout'])?.word).toBe('aligned');
    expect(endingOfStart(facts({ notChecked: ['hover (no line in the map)'] }), start, ['Checkout'])?.word).toBe('incomplete');
    for (const names of [[], ['Checkout', 'Cart']]) expect(endingOfStart(facts(), start, names)?.word).toBe('incomplete');
    start.entries[0]!.result = { ok: true, value: comparison([check('Pay', 'fail')]) };
    expect(endingOfStart(facts(), start, ['Checkout'])).toBeNull();
    start.entries[0]!.result = { ok: false, reason: 'selector-not-unique', detail: 'x' };
    expect(endingOfStart(facts(), start, ['Checkout'])).toMatchObject({ state: 'waiting', word: 'selector-not-unique' });
  });

  it('round: another round sends nothing', async () => {
    const on = loop();
    const to = await told(on, await round(on, 1, oneFixed));
    expect([to.comments, to.files.size]).toEqual([[], 0]);
  });

  it('published: nothing left sends the full page with the pull request', async () => {
    const on = loop();
    await round(on, 1, allFixed);
    const ending = await jobEnded(on, 'published');
    expect(ending).toMatchObject({ state: 'review', word: 'published' });
    const to = await told(on, ending, task(), { pullRequest: 41, branch: `factory/${ITEM}-1` });
    const page = expectPage(to, '<figcaption>After</figcaption>', '2 fixed · 0 left', `PR #41 into ${BRANCH}`, 'CI: pending');
    expect(page).toContain(commitOf(on, roundRef(ITEM, '1', 1)).slice(0, 7));
    expect(to.comments[0]).toContain('https://github.com/acme/widgets/pull/41');
  });

  it('published: a component repaired on its own entry is fixed on the page that showed it', async () => {
    const on = loop({ facts: { components: { changed: [], added: [], rootWriters: [] } } });
    // Pay on the page of the task only shows the fault that is counted on Cart.
    const measuredAs = (commit: string, isWrong: boolean): Measurement => {
      const measured = measureCommit(on.world, commit);
      const [page, cart] = measured.entries;
      const size = isWrong ? '12 px' : '16 px';
      page!.result = { ok: true, value: comparison([check('Pay', isWrong ? 'shown' : 'pass', size)]) };
      cart!.result = { ok: true, value: comparison([check('Sum', isWrong ? 'fail' : 'pass', size)]) };
      const finding: ComponentFinding = {
        entry: 'Cart', state: null, checkId: 'Sum:size', cause: 'component-wrong', component: 'Row', code: ['src/Row.tsx'], alsoOn: ['Checkout'],
        shown: [{ entry: 'Checkout', state: null, checkId: 'Pay:size' }],
      };
      return { ...measured, components: { approved: ['Row'], missing: [], places: [], findings: isWrong ? [finding] : [] } };
    };
    writeEvidence(on.folder, 'measured-0', measuredAs(on.start, true));
    on.context.measure = async (commit) => ({ ok: true, value: measuredAs(commit, false) });
    expect((await round(on, 1, allFixed)).job?.text).toContain('1 fixed · 0 left');
    const ending = await jobEnded(on, 'published');
    expect(ending).toMatchObject({ state: 'review', word: 'published' });
    expect(expectPage(await told(on, ending, task(), { pullRequest: 41 }), '1 fixed · 0 left')).not.toContain('No finding.');
  });

  it('partial: differences left sends the full page and says why the last round does not count', async () => {
    const on = loop();
    await round(on, 1, oneFixed);
    await round(on, 2, { [PAGE]: FAULTY });
    const ending = await jobEnded(on, 'published');
    expect(ending).toMatchObject({ state: 'review', word: 'partial' });
    expect(ending.reason).toContain('round 2 was not kept');
    expectPage(await told(on, ending, task(), { pullRequest: 41 }), '<figcaption>After</figcaption>', '1 fixed · 1 left');
  });

  it('gave-up: no kept round sends the full page with the diff', async () => {
    const on = loop();
    const ending = await round(on, 1, { [PAGE]: FAULTY.replaceAll('"12"', '"13"') });
    expect(ending).toMatchObject({ state: 'failed', word: 'gave-up' });
    expectPage(await told(on, ending), 'After (not published)', 'The fix, not published', 'size=&quot;13&quot;', '13 px');
  });

  it('gave-up: a round the guard refused shows its diff and why it was not pictured', async () => {
    const on = loop();
    const ending = await round(on, 1, { ...allFixed, [DESIGN_MAP_FILE]: '{}' });
    expectPage(await told(on, ending), 'After (not published)', 'protected-path', 'The fix, not published');
  });

  it.each<[string, string]>([['timeout', 'run-failed'], ['no-change', 'answer']])('%s: a run without a round sends design and before', async (word, kind) => {
    const on = loop();
    const result = kind === 'answer' ? await judged(on, 'run-1', '/none', answerOf(word))
      : await onParityResult(on.context, { item: on.item, kind: 'run-failed', runId: null, reason: word }).then((end) => (end.ok ? end.value : null));
    expect(result).toMatchObject({ state: 'failed', word, parity: { rounds: 1, best: null } });
    on.item = { ...on.item, parity: result!.parity };
    expectPage(await told(on, result!), 'No change made', word);
  });

  it.each(['refused:secret', 'head-moved'] as const)('%s: a job that did not publish sends the full page with the diff', async (jobResult) => {
    const on = loop();
    await round(on, 1, allFixed);
    const ending = await jobEnded(on, jobResult);
    expect(ending).toMatchObject({ state: 'failed', word: jobResult });
    expectPage(await told(on, ending), 'After (not published)', 'The fix, not published', 'CI: no pull request');
  });

  it.each([
    ['branch-missing', 'waiting'], ['branch-unclear', 'waiting'], ['no-design-link', 'waiting'], ['unmapped', 'waiting'], ['selector-not-unique', 'waiting'],
    ['design-missing', 'waiting'], ['dependencies-changed', 'waiting'], ['previous-fix-open', 'waiting'],
    ['fork-head', 'failed'], ['branch-instructions', 'failed'], ['preview-failed', 'failed'], ['capture-invalid', 'failed'], ['capture-not-confined', 'failed'],
  ])('%s: sends text with the next step', async (word, state) => {
    const on = loop();
    const ending = endingBeforeRun(word, 'the last line of the log @everyone');
    expect(ending).toMatchObject({ state, word });
    const to = await told(on, ending);
    expect(to.comments).toHaveLength(1);
    expect(to.files.size).toBe(0);
    const [text] = to.comments;
    expect(text).toContain(`not checked (${word})`);
    expect(text).toContain('>     the last line of the log');
    expect(text).not.toContain('ended before anything was measured');
    expect(text!.includes('`factory.cjs parity 86abc`')).toBe(state === 'waiting');
    expect(text!.endsWith(MARKER)).toBe(true);
  });

  it('capture-failed: sends text after a kill between the first measurement and its start commit', async () => {
    const on = loop();
    const fields = { parity: { ...on.item.parity!, branch: null, startCommit: null } };
    const to = await told(on, endingBeforeRun('capture-failed', ''), task(), fields);
    expect(to.comments).toHaveLength(1);
    expect(to.comments[0]).toContain('not checked (capture-failed)');
  });

  it('unmapped: adds a line that the map accepts and the design picture', async () => {
    const on = loop();
    const picture = join(on.folder, 'drawn.png');
    writeFileSync(picture, png(9));
    const design = { name: 'Pay "now"', link: 'https://www.figma.com/design/abc/x?node-id=9-1', variants: null, picture };
    writeEvidence(on.folder, 'unmapped', design);
    const to = await told(on, endingBeforeRun('unmapped', ''));
    expect([...to.files.keys()]).toEqual([`${ITEM}-1-design.png`]);
    expect(to.comments[0]).toContain('"Pay \\"now\\"": {');
    for (const variants of [null, ['State=Default', 'State=Hover']]) {
      expect(parseDesignMap(`{"version": 1, "entries": {${mapLine({ ...design, variants })}}}`)).toMatchObject({ ok: true });
    }
  });

  it('design-unavailable: waits in the queue and sends nothing', async () => {
    const on = loop();
    const ending = endingBeforeRun('design-unavailable', '429');
    expect(ending.state).toBe('queued');
    expect((await told(on, ending)).comments).toEqual([]);
  });

  it.each([['pull-request-merged', 'done', 'merged'], ['pull-request-closed', 'failed', 'pull-request-closed']] as const)('%s: ends as a ticket does and sends nothing', async (kind, state, word) => {
    const on = loop();
    const ending = await onParityResult(on.context, { item: on.item, kind });
    expect(ending).toMatchObject({ ok: true, value: { state, word, parity: { check: 1 } } });
    if (ending.ok) expect((await told(on, ending.value)).comments).toEqual([]);
  });

  it('posts no comment before every file is there, and a later try completes the set', async () => {
    const on = loop();
    const to = task();
    const { attachFile } = to;
    to.attachFile = async (id, file) => (file.name.endsWith('.png') ? { ok: false, reason: 'tracker-unavailable' } : attachFile(id, file));
    const ending = await round(on, 1, { [PAGE]: FAULTY.replaceAll('"12"', '"13"') });
    on.item = { ...on.item, state: 'failed', lastEnding: { word: ending.word, reason: ending.reason, runId: 'run-1', at: '2026-12-23T01:00:00Z', tracker: 'pending' } };
    expect(await tellParityEnding(on.context, on.item, to)).toEqual({ ok: false, reason: 'tracker-unavailable' });
    expect(to.comments).toEqual([]);
    to.attachFile = attachFile;
    expectPage(await told(on, ending, to));
  });

  it('gives a second check its own comment and files, and CI one more comment', async () => {
    const on = loop();
    const to = await told(on, endingBeforeRun('branch-missing', ''));
    await told(on, endingBeforeRun('branch-missing', ''), to, { parity: { ...on.item.parity!, check: 2 } });
    for (let time = 0; time < 2; time += 1) expect(await tellParityCi(on.context, { ...on.item, pullRequest: 41 }, to)).toMatchObject({ ok: true });
    expect(to.comments.map((text) => text.split('\n').at(-1))).toEqual([MARKER, `Factory ref: ${ITEM}/2/result`, `Factory ref: ${ITEM}/2/ci`]);
  });

  it('sends neither page nor pictures when a claim holds a stored secret', async () => {
    const on = loop();
    await round(on, 1, { [PAGE]: FAULTY.replaceAll('"12"', '"13"') }, answerOf('done', [{ id: 'Checkout/Pay:size', leftBecause: 'figma-secret-value-1' }]));
    const to = await told(on, { state: 'failed', word: 'gave-up', reason: 'figma-secret-value-1' });
    expect(to.files.size).toBe(0);
    expect(to.comments[0]).toContain('withheld');
    expect(to.comments[0]).not.toContain('figma-secret-value-1');
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. START
// ───────────────────────────────────────────────────────────────────

describe('start', () => {
  /** Ask the rule about the check of `on`, queued as the feeder stores it. */
  function proposed(on: Loop, fields: Partial<WorkItem> = {}, block: Partial<NonNullable<WorkItem['parity']>> = {}): Promise<ParityProposal[]> {
    on.item = { ...on.item, state: 'queued', claim: null, ...fields, parity: { ...on.item.parity!, ...block } };
    expect(parseWorkItem(on.item)).toMatchObject({ ok: true });
    const design = { tokenSecret: 'figma', fileKeys: ['abc'], preview: 'npm run preview', stories: null };
    on.context = { ...on.context, items: [on.item], profile: { ...on.context.profile, design } };
    return proposeParity(on.context);
  }

  async function started(on: Loop): Promise<{ start: ParityStart; list: { differences: Array<Record<string, unknown>>; branchFiles?: string[] } }> {
    const [start] = await proposed(on);
    if (start?.kind !== 'start') throw new Error(JSON.stringify(start));
    return { start, list: JSON.parse(start.inputs['differences.json'] as string) };
  }

  const pictureOf = (measured: Measurement): Buffer => readFileSync(measured.entries[0]!.picture!);

  it('gives a new check no commit, so that it is prepared before a bot runs', async () => {
    const on = loop();
    const [start, ...rest] = await proposed(on, {}, { branch: null, startCommit: null });
    expect(start).toMatchObject({ kind: 'start', itemId: ITEM, botId: 'factory-parity', inputs: {}, item: { kind: 'parity', title: 'Checkout' } });
    expect(start).not.toHaveProperty('workCommit');
    expect(rest).toEqual([]);
    // Killed after the commit was found and before it was measured.
    rmSync(join(on.folder, 'measured-0.json'));
    expect((await proposed(on, {}, { branch: BRANCH, startCommit: on.start }))[0]).not.toHaveProperty('workCommit');
  });

  it('gives a measured check its differences and pictures at the start commit', async () => {
    const on = loop();
    const { start, list } = await started(on);
    expect(start).toMatchObject({ workCommit: on.start, requestKey: `${ITEM}:${on.start}:${on.item.attempt + 1}` });
    expect(start.prompt).toContain('round 1 of 3: Checkout');
    const pictures = { design: 'design-1.png', current: 'current-1.png' };
    expect(list).toEqual({
      differences: ['Total', 'Pay'].map((place) => ({
        id: `Checkout/${place}:size`, entry: 'Checkout', state: null, place, property: 'font size', design: '16 px', current: '12 px', pictures,
      })),
    });
    expect(Object.keys(start.inputs)).toEqual(['differences.json', pictures.design, pictures.current]);
    expect(start.inputs[pictures.design]).toEqual(png(250));
    expect(start.inputs[pictures.current]).toEqual(pictureOf(measureCommit(on.world, on.start)));
  });

  it('starts the next round at the best commit with what is left there', async () => {
    const on = loop();
    await round(on, 1, oneFixed);
    const best = commitOf(on, roundRef(ITEM, '1', 1));
    const { start, list } = await started(on);
    expect(start.workCommit).toBe(best);
    expect(start.prompt).toContain('round 2 of 3');
    expect(list.differences.map(({ id }) => id)).toEqual(['Checkout/Pay:size']);
    expect(start.inputs['current-1.png']).toEqual(pictureOf(measureCommit(on.world, best)));
  });

  it('names the component of a finding and the files the branch changed', async () => {
    const { list } = await started(loop({ oneOff: true, facts: { branchFiles: [{ path: PAGE, status: 'A' }, { path: 'src/Old.tsx', status: 'D' }] } }));
    expect(list.differences.map(({ component }) => component)).toEqual([undefined, { name: 'Button', finding: 'one-off', code: ['src/Button.tsx'], alsoOn: [] }]);
    expect(list.branchFiles).toEqual([PAGE]);
  });

  it('says that a wrong value of unknown cause is left, and starts no further round for it alone', async () => {
    const on = loop();
    const unknown: ComponentFinding = { entry: 'Checkout', state: null, checkId: 'Pay:size', cause: 'unknown', component: 'Button', code: ['src/Button.tsx'], alsoOn: [], shown: [] };
    const withFinding = (commit: string): Measurement => ({ ...measureCommit(on.world, commit), components: { approved: ['Button'], missing: [], places: [], findings: [unknown] } });
    writeEvidence(on.folder, 'measured-0', withFinding(on.start));
    const { list } = await started(on);
    expect(list.differences.map(({ leftBecause }) => leftBecause)).toEqual([undefined, expect.stringContaining('Button was not measured alone')]);
    on.item = { ...on.item, state: 'working', claim: { botId: 'factory-parity', workCommit: on.start } };
    on.context.measure = async (commit) => ({ ok: true, value: withFinding(commit) });
    expect(await round(on, 1, oneFixed)).toMatchObject({ state: 'working', parity: { best: { round: 1, failing: 1 } } });
  });

  it('starts no bot when nothing that differs may be repaired', async () => {
    const on = loop();
    const findings = ['Total:size', 'Pay:size'].map((checkId): ComponentFinding => (
      { entry: 'Checkout', state: null, checkId, cause: 'unknown', component: 'Button', code: ['src/Button.tsx'], alsoOn: [], shown: [] }));
    writeEvidence(on.folder, 'measured-0', { ...measureCommit(on.world, on.start), components: { approved: ['Button'], missing: [], places: [], findings } });
    expect(await proposed(on)).toMatchObject([{ kind: 'end', itemId: ITEM, ending: { state: 'failed', word: 'no-change' } }]);
  });

  it('starts no bot for an entry whose picture the closing page would miss', async () => {
    const on = loop({ facts: { designs: [] } });
    expect(await proposed(on)).toEqual([{ kind: 'skip', itemId: ITEM, reason: 'evidence-missing' }]);
  });

  it('gives no differences of another commit, and prepares a check again only before its first round', async () => {
    const on = loop();
    writeEvidence(on.folder, 'measured-0', { ...measureCommit(on.world, on.start), commit: 'a'.repeat(40) });
    expect((await proposed(on))[0]).toMatchObject({ kind: 'start', inputs: {} });
    expect((await proposed(on))[0]).not.toHaveProperty('workCommit');
    expect(await proposed(on, {}, { rounds: 1 })).toEqual([{ kind: 'skip', itemId: ITEM, reason: 'evidence-missing' }]);
  });

  it('gives a component fault that only shows on the page by its own entry, without a design picture', async () => {
    const on = loop({ page: allFixed[PAGE] });
    const start = measureCommit(on.world, on.start);
    const [page, cart] = start.entries;
    page!.result = { ok: true, value: { ...comparison([check('Pay', 'shown')]), result: 'differs' } };
    cart!.result = { ok: true, value: comparison([check('Sum', 'fail')]) };
    const shown = [{ entry: 'Checkout', state: null, checkId: 'Pay:size' }];
    start.components = { approved: [], missing: [], places: [], findings: [{ entry: 'Cart', state: null, checkId: 'Sum:size', cause: 'component-wrong', component: 'Row', code: ['src/Row.tsx'], alsoOn: ['Checkout'], shown }] };
    writeEvidence(on.folder, 'measured-0', start);
    const { list } = await started(on);
    expect(list.differences).toMatchObject([{ id: 'Cart/Sum:size', place: 'Sum', pictures: { current: 'current-1.png' }, component: { finding: 'component-wrong', alsoOn: ['Checkout'] } }]);
  });

  it('ends a check without a run when nothing differs', async () => {
    expect(await proposed(loop({ page: allFixed[PAGE] }))).toEqual([{ kind: 'end', itemId: ITEM, ending: { state: 'done', word: 'aligned', reason: '' } }]);
  });

  it('waits for the design and for a list it could not read, and ends while an earlier fix is open', async () => {
    const on = loop();
    const pull = { number: 41 } as Extract<ParityContext['openPullRequests'], { ok: true }>['value'][number];
    expect(await proposed(on, {}, { notBefore: '2026-12-23T02:00:00Z' })).toEqual([{ kind: 'skip', itemId: ITEM, reason: 'design-unavailable' }]);
    on.context.openPullRequests = { ok: false, reason: 'github-unavailable' };
    expect(await proposed(on, { pullRequest: 41 }, { notBefore: null })).toEqual([{ kind: 'skip', itemId: ITEM, reason: 'pull-query-failed' }]);
    on.context.openPullRequests = { ok: true, value: [pull] };
    expect(await proposed(on)).toMatchObject([{ kind: 'end', ending: { state: 'waiting', word: 'previous-fix-open' } }]);
    on.context.openPullRequests = { ok: true, value: [] };
    expect(await proposed(on)).toMatchObject([{ kind: 'start', workCommit: on.start }]);
  });

  it('skips a check whose evidence is gone, and proposes nothing without a queued check or a design', async () => {
    const on = loop();
    rmSync(join(on.folder, 'facts.json'));
    expect(await proposed(on)).toEqual([{ kind: 'skip', itemId: ITEM, reason: 'evidence-missing' }]);
    expect(await proposed(on, { state: 'review' })).toEqual([]);
    expect(await proposeParity({ ...on.context, items: [{ ...on.item, state: 'queued' }], profile: { ...on.context.profile, design: undefined } })).toEqual([]);
  });
});

// ───────────────────────────────────────────────────────────────────
// 6. BRANCH OF A TASK
// ───────────────────────────────────────────────────────────────────

describe('branch', () => {
  const REPOSITORY = 'acme/widgets';
  const IDS = { taskId: '86abc', customId: 'WEB-12' };

  /** What the client answers for a task while these pull requests are open. */
  async function lookUp(...pulls: Array<Partial<FakePull>>) {
    const { publicKey, privateKey } = generateTestKeyPair();
    const github = await startFakeGithub({ appId: 1, installationId: 2, publicKey });
    try {
      github.pulls.push(...pulls.map((pull, index) => ({ repository: REPOSITORY, head: 'ann/work', base: 'main', title: 'Work', number: index + 1, ...pull })));
      return await createGithubClient({ appId: 1, installationId: 2, repository: REPOSITORY, privateKey, apiBase: github.apiBase }).pullOfTask(IDS);
    } finally {
      await github.close();
    }
  }

  it.each<[string, Partial<FakePull>]>([
    ['the task id in the branch', { head: 'CU-86abc_name' }],
    ['another letter case', { head: 'feature/cu-86ABC' }],
    ['the custom id in the title', { title: '[web-12] Checkout' }],
    ['both ids', { head: 'CU-86abc', title: 'WEB-12' }],
    ['a branch of a person that reads like one of a check', { head: 'ann/parity-86abc' }],
  ])('is found by %s', async (_label, pull) => {
    expect(await lookUp({}, { headSha: 'a'.repeat(40), ...pull })).toMatchObject({ ok: true, value: { number: 2, headSha: 'a'.repeat(40), headRef: pull.head ?? 'ann/work' } });
  });

  it('is passed over when the check itself opened it', async () => {
    const own = { head: 'factory/parity-86abc-1', title: 'fix: WEB-12', byApp: true as const };
    expect(await lookUp({ head: 'CU-86abc_name' }, own)).toMatchObject({ ok: true, value: { number: 1 } });
    expect(await lookUp(own)).toMatchObject({ ok: false, reason: 'branch-missing' });
  });

  it.each<[string, Partial<FakePull>]>([
    ['another task', { head: 'factory/parity-99zz-1', title: 'fix: align with 86abc' }],
    ['this task by its custom id', { head: 'factory/parity-WEB-12-1' }],
  ])('is passed over when a check of %s opened it', async (_label, own) => {
    expect(await lookUp({ head: 'CU-86abc_name' }, { ...own, byApp: true })).toMatchObject({ ok: true, value: { number: 1 } });
  });

  it('is found when the factory opened it for the ticket itself', async () => {
    expect(await lookUp({ head: 'factory/clickup-86abc-1', byApp: true })).toMatchObject({ ok: true, value: { number: 1 } });
  });

  it.each<[string, string, Array<Partial<FakePull>>]>([
    ['branch-missing', 'no pull request', []],
    ['branch-missing', 'longer ids and a closed one', [{ head: 'CU-86abcd' }, { title: 'WEB-123' }, { head: 'xWEB-12' }, { head: 'CU-86abc', state: 'closed' }]],
    ['branch-unclear', 'two', [{ head: 'CU-86abc' }, { title: 'WEB-12' }]],
    ['fork-head', 'a fork', [{ head: 'CU-86abc', headRepository: 'eve/widgets' }]],
  ])('ends as %s for %s', async (reason, _label, pulls) => {
    expect(await lookUp(...pulls)).toMatchObject({ ok: false, reason });
  });
});

// ───────────────────────────────────────────────────────────────────
// 7. PREPARATION OF A BRANCH
// ───────────────────────────────────────────────────────────────────

describe('prepare', () => {
  const LOCK = 'package-lock.json';

  /** A base with a lockfile, and a setup that installs what the lockfile says and counts its runs. */
  function branchWorld(setup?: string) {
    const log = join(tempDir('factory-installs-'), 'log');
    const install = `cat ${LOCK} >> '${log}' && mkdir node_modules && cp ${LOCK} node_modules/installed`;
    const world = makeFactoryWorld({ commands: { test: 'npm test', setup: setup ?? install } });
    commitToBase(world, { [LOCK]: 'one\n', [PAGE]: FAULTY });
    const { profile: { clone }, paths } = world.loaded;

    /** Push a pull request with these files changed since the base the remote has now. */
    const openPull = (files: Record<string, string>): string => {
      const folder = tempDir('factory-person-');
      worldGit(world, folder, 'clone', '-q', world.remote, '.');
      writeFiles(folder, files);
      worldGit(world, folder, 'add', '-A');
      worldGit(world, folder, 'commit', '-q', '--allow-empty', '-m', 'feat: by a person');
      worldGit(world, folder, 'push', '-q', '-f', 'origin', 'HEAD:refs/pull/3/head');
      return worldGit(world, folder, 'rev-parse', 'HEAD');
    };
    const prepare = (fields: Partial<BranchInput> = {}): ReturnType<typeof prepareBranch> => prepareBranch({
      loaded: world.loaded, env: world.env, number: 3, fetchUrl: world.remote,
      github: { withReadToken: async (_run, work) => ({ ok: true, value: await work() }) }, ...fields,
    });
    const installs = (): string => (existsSync(log) ? readFileSync(log, 'utf8') : '');
    const cached = (): string[] => (existsSync(paths.packages) ? readdirSync(paths.packages) : []);
    return { world, clone, openPull, prepare, installs, cached };
  }

  it('gives the head, where it left the base and the packages, and leaves the clone alone', async () => {
    const { world, clone, openPull, prepare } = branchWorld();
    const mergeBase = worldGit(world, clone, 'rev-parse', 'HEAD');
    const commit = openPull({ [PAGE]: CART });
    const ready = await prepare();
    expect(ready).toEqual({ ok: true, value: { commit, mergeBase, packages: expect.stringMatching(/\/packages\/[0-9a-f]{64}$/) } });
    if (!ready.ok) return;
    expect(readFileSync(join(ready.value.packages as string, 'node_modules/installed'), 'utf8')).toBe('one\n');
    expect(worldGit(world, clone, 'rev-parse', 'HEAD')).toBe(mergeBase);
    expect(worldGit(world, clone, 'status', '--porcelain', '--ignored')).toBe('');
  });

  it('installs the packages of the merge base once, also when only the base got another lockfile', async () => {
    const { world, openPull, prepare, installs, cached } = branchWorld();
    openPull({ [PAGE]: CART });
    moveRemoteBase(world, { [LOCK]: 'two\n' });
    const first = await prepare();
    expect(first).toMatchObject({ ok: true });
    expect(await prepare()).toEqual(first);
    expect(installs()).toBe('one\n');

    // A branch from the newer base needs the newer packages, and those of the older one stay.
    openPull({ [PAGE]: CART });
    expect(await prepare()).toMatchObject({ ok: true });
    expect(installs()).toBe('one\ntwo\n');
    expect(cached()).toHaveLength(2);
  });

  it.each([
    ['branch-instructions', 'AGENTS.md'],
    ['branch-instructions', 'src/claude.md'],
    ['branch-instructions', '.claude/settings.json'],
    ['dependencies-changed', LOCK],
    ['dependencies-changed', 'apps/web/pnpm-lock.yaml'],
  ])('ends as %s for a branch that changes %s, and installs nothing', async (reason, path) => {
    const { openPull, prepare, installs } = branchWorld();
    openPull({ [PAGE]: CART, [path]: 'by the branch\n' });
    expect(await prepare()).toEqual({ ok: false, reason, detail: path });
    expect(installs()).toBe('');
  });

  it('uses no packages of an install that failed', async () => {
    const mark = join(tempDir('factory-mark-'), 'network');
    const { openPull, prepare } = branchWorld(`mkdir node_modules && echo x > node_modules/x && cat '${mark}'`);
    openPull({ [PAGE]: CART });
    expect(await prepare()).toMatchObject({ ok: false, reason: 'setup-failed' });
    writeFileSync(mark, 'up\n');
    expect(await prepare()).toMatchObject({ ok: true, value: { packages: expect.not.stringContaining('partial') } });
  });

  it('gives no packages without a setup command, and ends as fetch-failed without the pull request', async () => {
    const world = makeFactoryWorld();
    worldGit(world, world.remote, 'update-ref', 'refs/pull/3/head', world.base);
    const input: BranchInput = {
      loaded: world.loaded, env: world.env, number: 3, fetchUrl: world.remote,
      github: { withReadToken: async (_run, work) => ({ ok: true, value: await work() }) },
    };
    expect(await prepareBranch(input)).toEqual({ ok: true, value: { commit: world.base, mergeBase: world.base, packages: null } });
    expect(await prepareBranch({ ...input, number: 4 })).toMatchObject({ ok: false, reason: 'fetch-failed' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 8. THE CHECK IN THE CYCLE
// ───────────────────────────────────────────────────────────────────

const NOW = new Date('2026-12-22T12:00:00.000Z');
const FEATURE = 'feature/86abc-checkout';
const TASK_LINK = 'https://www.figma.com/design/APP/App?node-id=1-0';
const FIGMA_SECRET = { 'figma-token': 'figd-only-a-fake-takes-this' };
const DRIVER = resolve(import.meta.dirname, 'support', 'factory-feeder-driver.cjs');
const RUNTIME = resolve(import.meta.dirname, '..');

const closers: Array<() => unknown> = [];

/** A frame of 400 by 300 with one button in it, whose corners are 8 px. */
const DRAWN = {
  document: {
    id: '1:0', name: 'Checkout', type: 'FRAME', fills: [{ type: 'SOLID', color: { r: 1, g: 1, b: 1, a: 1 } }], absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 300 },
    children: [{
      id: '2:0', name: 'Pay button', type: 'RECTANGLE', fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 1, a: 1 } }], cornerRadius: 8,
      absoluteBoundingBox: { x: 16, y: 16, width: 88, height: 40 },
    }],
  },
  components: {}, componentSets: {},
};

/** What Figma holds. The second frame is the first one under another id. */
const DRAWNS: Record<string, unknown> = { '1:0': DRAWN, '1:9': { ...DRAWN, document: { ...DRAWN.document, id: '1:9' } } };

/**
 * Pictures a commit without a browser: the corner of the button is the number in the page's file.
 * It is plain JavaScript in a file of its own, because the driver process takes no function.
 */
const CAPTURE = `
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runCycle as run } from ${JSON.stringify(pathToFileURL(join(RUNTIME, 'factory/feeder.ts')).href)};

const PNG = Buffer.from('${png(200).toString('base64')}', 'base64');

async function capture({ place, commit, folder, shots }) {
  mkdirSync(folder, { recursive: true });
  const picture = join(folder, 'one.png');
  writeFileSync(picture, PNG);
  const corner = Number(/\\d+/.exec(execFileSync('git', ['-C', place.workFolder, 'show', commit + ':${PAGE}'], { encoding: 'utf8' }))[0]);
  const box = { border: { widths: [0, 0, 0, 0], color: [0, 0, 0, 255] }, shadows: [], opacity: 1 };
  const page = {
    rootId: 'body', scrollWidth: 400, matches: { '[data-spot=pay]': ['pay'] },
    elements: [
      { id: 'body', kind: 'box', parent: null, box: { x: 0, y: 0, width: 400, height: 300 }, text: null, values: { ...box, background: [255, 255, 255, 255], radius: [0, 0, 0, 0] } },
      { id: 'pay', kind: 'box', parent: 'body', box: { x: 16, y: 16, width: 88, height: 40 }, text: null, values: { ...box, background: [0, 0, 255, 255], radius: [corner, corner, corner, corner] } },
    ],
  };
  return { ok: true, value: { shots: shots.map(({ id }) => ({ id, result: { ok: true, value: { picture, valuesFile: picture, page, blocked: [] } } })) } };
}

export const runCycle = (input) => run({ ...input, capture });
`;

interface CheckFactory {
  world: FactoryWorld;
  github: FakeGithub;
  clickup: FakeClickup;
  /** The nodes and images calls Figma got. */
  figmaCalls: string[];
  /** While true, Figma answers that its limit is reached, or only for the calls that begin with `path`. */
  limit: { isReached: boolean; path?: string };
  /** The address of each fake, as plain fields of a cycle. */
  bases: Pick<FeederInput, 'githubApiBase' | 'clickupApiBase' | 'figmaApiBase'>;
  /** A cycle in this process. */
  cycle(overrides?: Partial<FeederInput>): ReturnType<typeof runCycle>;
}

/** A factory with a task that asks for a design check, and a bot that repairs the corner in one run. */
async function checkFactory(profile: Record<string, unknown> = {}): Promise<CheckFactory> {
  const world = makeFactoryWorld({
    trackers: [{ ...WORLD_TRACKERS.clickup, parity: { tag: 'design', state: 'check' } }],
    bots: { 'factory-ticket': { rule: 'ticket' }, 'factory-parity': { rule: 'parity' } },
    design: { tokenSecret: 'figma-token', fileKeys: ['APP'], preview: 'node server.mjs {port}' },
    ...profile,
  }, { bots: true, tracker: 'clickup' });
  const definition = readFileSync(join(world.loaded.profile.clone, 'bots/factory-ticket/BOT.md'), 'utf8')
    .replace('id: factory-ticket', 'id: factory-parity').replace('isolation: shared', 'isolation: worktree');
  const base = commitToBase(world, {
    'bots/factory-parity/BOT.md': `${definition}STUB:write=${PAGE}|corner 8\nSTUB:last=FACTORY-RESULT: done: fixed\n`,
    [DESIGN_MAP_FILE]: JSON.stringify({ version: 1, entries: { Checkout: { design: TASK_LINK, at: 'app:/Checkout', parts: { 'Pay button': '[data-spot=pay]' } } } }),
  });
  approveWorldBots(world);

  const github = await startFakeGithub({ appId: WORLD_APP.appId, installationId: WORLD_APP.installationId, publicKey: world.publicKey });
  const clickup = await startFakeClickup({ token: WORLD_CLICKUP_TOKEN });
  github.checkRuns.push({ repository: WORLD_IDENTITY, commit: base, name: 'ci', status: 'completed', conclusion: 'success' });
  addCheckTask(clickup, '86abc');
  const figmaCalls: string[] = [];
  const limit: CheckFactory['limit'] = { isReached: false };
  let figmaApiBase = '';
  const figma = createServer((request, response) => {
    const { pathname, searchParams } = new URL(request.url ?? '/', figmaApiBase);
    if (!pathname.startsWith('/v1/')) return response.writeHead(200, { 'content-type': 'image/png' }).end(png(100));
    figmaCalls.push(pathname);
    if (limit.isReached && pathname.startsWith(limit.path ?? '/')) return response.writeHead(429, { 'retry-after': '1800' }).end('{}');
    const answer = pathname.startsWith('/v1/images/') ? { err: null, images: Object.fromEntries(Object.keys(DRAWNS).map((id) => [id, `${figmaApiBase}/picture`])) }
      : { version: '7', lastModified: '2026-12-21T09:00:00Z', nodes: Object.fromEntries((searchParams.get('ids') ?? '').split(',').map((id) => [id, DRAWNS[id] ?? null])) };
    return response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(answer));
  });
  await new Promise<void>((settle) => { figma.listen(0, '127.0.0.1', settle); });
  figmaApiBase = `http://127.0.0.1:${(figma.address() as AddressInfo).port}`;
  closers.push(() => github.close(), () => clickup.close(), () => { figma.closeAllConnections(); figma.close(); });

  const bases = { githubApiBase: github.apiBase, clickupApiBase: clickup.apiBase, figmaApiBase };
  const vault = worldVault(world);
  const input: FeederInput = {
    checkout: world.loaded.profile.clone, env: world.env, clock: () => NOW, ancestors: [], ...bases,
    vault: { ...vault, read: (root, identity, name, options) => (name === 'figma-token' ? { ok: true, value: FIGMA_SECRET[name] } : vault.read(root, identity, name, options)) },
    fetchUrl: world.remote, skilledTree: world.skilledTree, installer: { agentsDir: join(world.env.HOME as string, 'agents') }, runBot: worldRunBot,
  };
  return { world, github, clickup, figmaCalls, limit, bases, cycle: (overrides = {}) => runCycle({ ...input, ...overrides }) };
}

function addCheckTask(clickup: FakeClickup, id: string, fields: Partial<FakeClickup['tasks'][number]> = {}): void {
  clickup.addTask({ id, listId: WORLD_TRACKERS.clickup.scope, status: 'check', tags: ['design'], name: 'Checkout', markdown: `Compare with ${TASK_LINK}.`, ...fields });
}

/** Push the one commit of the branch of a person, whose page has corners of 4 px. */
function pushFeature({ world }: CheckFactory, files: Record<string, string> = {}): string {
  const { clone } = world.loaded.profile;
  const base = worldGit(world, clone, 'rev-parse', 'HEAD');
  writeFiles(clone, { [PAGE]: 'corner 4\n', ...files });
  worldGit(world, clone, 'add', '-A');
  const head = worldGit(world, clone, 'commit-tree', '-p', base, '-m', 'feat: checkout', worldGit(world, clone, 'write-tree'));
  worldGit(world, clone, 'reset', '-q', '--hard', base);
  worldGit(world, clone, 'push', '-q', world.remote, `+${head}:refs/heads/${FEATURE}`, `+${head}:refs/pull/7/head`);
  return head;
}

/** Open the pull request of that person. */
function openFeature(made: CheckFactory): string {
  const head = pushFeature(made);
  made.github.pulls.push({ repository: WORLD_IDENTITY, head: FEATURE, base: 'main', title: 'Checkout', number: 7, headSha: head });
  return head;
}

const checkItem = ({ world }: CheckFactory, id = ITEM): WorkItem => JSON.parse(readFileSync(join(world.loaded.paths.items, `${id}.json`), 'utf8')) as WorkItem;
const commentsOf = ({ clickup }: CheckFactory, taskId = '86abc'): string[] => clickup.comments.filter((entry) => entry.taskId === taskId).map(({ text }) => text);
const setTags = ({ clickup }: CheckFactory, tags: string[]): void => { clickup.tasks.find(({ id }) => id === '86abc')!.tags = tags; };
const pause = ({ world }: CheckFactory): void => {
  const { paths, identity } = world.loaded;
  writeStateFile(join(identityStatePaths(paths.botsState, identity).requests.claimed, 'rq-1.json'), {});
};

describe('arrival', () => {
  afterEach(async () => { for (const close of closers.splice(0)) await close(); });

  it('makes one check of ten polls and a push, and tells the task once', async () => {
    const made = await checkFactory();
    for (let poll = 0; poll < 10; poll += 1) {
      if (poll === 5) openFeature(made);
      expect(await made.cycle()).toMatchObject({ ok: true });
    }

    // Its first look found no pull request, and nothing but a new arrival makes it look again.
    expect(checkItem(made)).toMatchObject({ state: 'waiting', attempt: 1, claim: null, parity: { check: 1, seenAway: false }, lastEnding: { word: 'branch-missing', tracker: 'written' } });
    expect(commentsOf(made)).toEqual([
      expect.stringMatching(/^Design parity: queued\n[^]*Factory ref: parity-86abc\/1\/arrival$/), expect.stringMatching(/Factory ref: parity-86abc\/1\/result$/),
    ]);
    expect(stubRuns(made.world)).toEqual([]);
  });

  it('makes a second check of a task that left and came back while every cycle was held', async () => {
    const made = await checkFactory();
    await made.cycle();
    pause(made);

    setTags(made, []);
    await made.cycle();
    expect(checkItem(made).parity).toMatchObject({ check: 1, seenAway: true });
    setTags(made, ['design']);
    await made.cycle();
    await made.cycle();

    expect(checkItem(made)).toMatchObject({ state: 'queued', parity: { check: 2, seenAway: false } });
    expect(commentsOf(made)).toHaveLength(3);
    expect(commentsOf(made)[2]).toMatch(/^Design parity: queued: request-pending\n[^]*Factory ref: parity-86abc\/2\/arrival$/);
  });

  it('changes nothing for a list that failed', async () => {
    const made = await checkFactory();
    await made.cycle();
    const before = checkItem(made);
    // The list of the tagged tasks is the first one of a cycle.
    made.clickup.failures.push({ status: 500, path: /\/list\// });

    await made.cycle();
    await made.cycle();

    expect(checkItem(made)).toEqual(before);
    expect(commentsOf(made)).toHaveLength(2);
  });

  it('keeps the arrival when its comment fails, and tells it at the next cycle', async () => {
    const made = await checkFactory();
    pause(made);
    made.clickup.failures.push({ status: 500, method: 'POST', path: /\/comment$/ });

    await made.cycle();
    expect(checkItem(made)).toMatchObject({ state: 'queued', parity: { check: 1 } });
    expect(commentsOf(made)).toEqual([]);
    await made.cycle();
    await made.cycle();

    expect(commentsOf(made)).toHaveLength(1);
  });

  it('starts nothing for a creator who may not, and says so', async () => {
    const made = await checkFactory();
    made.clickup.tasks[0]!.creatorId = 666;

    await made.cycle();
    await made.cycle();

    expect(checkItem(made)).toMatchObject({ state: 'failed', attempt: 0, lastEnding: null });
    expect(commentsOf(made)).toEqual([expect.stringMatching(/^Design parity: not started: creator not allowed\n/)]);
  });

  it('waits at the cap of open pull requests and names it', async () => {
    const made = await checkFactory({ limits: { openPullRequests: 1 } });
    made.github.pulls.push({ repository: WORLD_IDENTITY, head: 'factory/github-3', base: 'main', title: 'Other', number: 3, byApp: true });
    writeItem(made.world, { id: 'pr-3', kind: 'pull-request', source: 'github-3', state: 'review', attempt: 0, claim: null, runId: null, pullRequest: 3, branch: 'factory/github-3', headCommit: made.world.base });

    await made.cycle();

    expect(checkItem(made)).toMatchObject({ state: 'queued', attempt: 0 });
    expect(commentsOf(made)).toEqual([expect.stringMatching(/^Design parity: queued: pull-request-cap\n/)]);
  });

  it('waits as long as Figma asks and then prepares the same check, without a word to the task', async () => {
    const made = await checkFactory();
    const head = openFeature(made);
    made.limit.isReached = true;

    await made.cycle();
    await made.cycle();

    const waiting = checkItem(made);
    expect(waiting).toMatchObject({ state: 'queued', claim: null, lastEnding: { word: 'design-unavailable' }, parity: { check: 1, startCommit: null } });
    expect(Date.parse(waiting.parity!.notBefore!)).toBeGreaterThan(NOW.getTime());
    expect(made.figmaCalls).toHaveLength(1);
    expect(commentsOf(made)).toHaveLength(1);

    made.limit.isReached = false;
    const commits: string[] = [];
    const capture: FeederInput['capture'] = async ({ commit }) => {
      commits.push(commit);
      return { ok: false, reason: 'preview-failed', detail: 'port in use' };
    };
    await made.cycle({ clock: () => new Date(Date.parse(waiting.parity!.notBefore!) + 1), capture });
    expect(commits).toEqual([head]);
    expect(checkItem(made)).toMatchObject({ state: 'failed', parity: { check: 1 }, lastEnding: { word: 'preview-failed', tracker: 'written' } });
    expect(commentsOf(made)[1]).toContain('port in use');
  });

  it.each([
    ['the map of the branch', (made: CheckFactory) => {
      const entryOf = (design: string) => ({ design, at: 'app:/Checkout' });
      pushFeature(made, { [DESIGN_MAP_FILE]: JSON.stringify({ version: 1, entries: { Checkout: entryOf(TASK_LINK), Cart: entryOf(TASK_LINK.replace('1-0', '3-0')) } }) });
    }, true],
    ['the link of the task', (made: CheckFactory) => { made.clickup.tasks[0]!.markdown = TASK_LINK.replace('1-0', '3-0'); }, false],
  ] as const)('asks Figma again when %s changed while the pictures of the design were awaited', async (_name, change, isMapped) => {
    const made = await checkFactory();
    pushFeature(made, isMapped ? {} : { [DESIGN_MAP_FILE]: JSON.stringify({ version: 1, entries: {} }) });
    made.github.pulls.push({ repository: WORLD_IDENTITY, head: FEATURE, base: 'main', title: 'Checkout', number: 7 });
    Object.assign(made.limit, { isReached: true, path: '/v1/images/' });
    await made.cycle();
    const { parity, lastEnding } = checkItem(made);
    expect(lastEnding).toMatchObject({ word: 'design-unavailable' });

    made.limit.isReached = false;
    change(made);
    await made.cycle({ clock: () => new Date(Date.parse(parity!.notBefore!) + 1) });

    // The fake has no frame 3:0. What counts is that the check ends and does not break every later cycle.
    expect(checkItem(made)).toMatchObject({ state: 'waiting', claim: null, lastEnding: { word: 'design-missing', tracker: 'written' } });
  });

  it('says what a task lacks when its link leads nowhere, and looks again after it came back', async () => {
    const made = await checkFactory();
    openFeature(made);
    made.clickup.tasks[0]!.markdown = 'Compare with https://www.figma.com/design/APP/App?node-id=9-9 first.';

    await made.cycle();

    // The fake gives no such frame, so only the reason can be told and no picture.
    expect(checkItem(made)).toMatchObject({ state: 'waiting', claim: null, lastEnding: { word: 'design-missing', tracker: 'written' } });
    made.clickup.tasks[0]!.markdown = 'No link here.';
    setTags(made, []);
    await made.cycle();
    setTags(made, ['design']);
    await made.cycle();
    expect(checkItem(made)).toMatchObject({ state: 'waiting', parity: { check: 2 }, lastEnding: { word: 'no-design-link', tracker: 'written' } });
  });

  /** Ask for a check as the verb does, against the fakes. */
  function ask({ world, bases }: CheckFactory, taskId = '86abc'): ReturnType<typeof askParity> {
    return askParity({ checkout: world.loaded.profile.clone, env: world.env, clock: () => NOW, vault: worldVault(world), clickupApiBase: bases.clickupApiBase, taskId });
  }

  it('makes one check of a task without the tag that a person asked for, and the tag still starts the next', async () => {
    const made = await checkFactory();
    setTags(made, []);
    await made.cycle();
    expect(existsSync(join(made.world.loaded.paths.items, `${ITEM}.json`))).toBe(false);

    expect(await ask(made)).toEqual({ ok: true, value: { itemId: ITEM, stale: null } });
    await ask(made);
    await made.cycle();
    await made.cycle();

    expect(checkItem(made)).toMatchObject({ state: 'waiting', attempt: 1, parity: { check: 1, seenAway: true }, lastEnding: { word: 'branch-missing' } });
    expect(commentsOf(made)).toHaveLength(2);
    setTags(made, ['design']);
    await made.cycle();
    expect(checkItem(made)).toMatchObject({ parity: { check: 2, seenAway: false } });
  });

  it('keeps what was asked for until the check before it is over, and then makes one more', async () => {
    const made = await checkFactory();
    await made.cycle();
    pause(made);
    const file = join(made.world.loaded.paths.items, `${ITEM}.json`);
    const ended = checkItem(made);
    // Between two rounds.
    writeStateFile(file, { ...ended, state: 'queued', parity: { ...ended.parity, branch: FEATURE, startCommit: made.world.base } });
    await ask(made);
    await made.cycle();
    expect(checkItem(made).parity).toMatchObject({ check: 1 });

    writeStateFile(file, ended);
    await made.cycle();
    await made.cycle();
    expect(checkItem(made)).toMatchObject({ state: 'queued', parity: { check: 2, seenAway: false } });
  });

  it('refuses to ask for a task that is not there, that may not start one or that no bot could check', async () => {
    const made = await checkFactory();
    expect(await ask(made, '99zz')).toMatchObject({ ok: false, reason: 'task-unknown' });
    made.clickup.tasks[0]!.creatorId = 666;
    expect(await ask(made)).toMatchObject({ ok: false, reason: 'author-not-allowed' });
    expect(await ask(await checkFactory({ bots: { 'factory-ticket': { rule: 'ticket' } } }))).toMatchObject({ ok: false, reason: 'parity-not-set' });
    await made.cycle();
    expect(checkItem(made)).toMatchObject({ parity: { check: 1 } });
  });

  it('sees a task leave while the host check refuses the base', async () => {
    const made = await checkFactory();
    await made.cycle();
    commitToBase(made.world, { 'bots/config.json': '{"needsYou": {"expiryDays": 3}}\n' });
    pause(made);
    setTags(made, []);

    expect(await made.cycle()).toMatchObject({ ok: false, reason: 'question-days-mismatch' });
    expect(checkItem(made).parity).toMatchObject({ seenAway: true });
  });

  it('runs no preview of settings that nobody approved, and goes on with the same check after a yes', async () => {
    const made = await checkFactory();
    const { world } = made;
    // The same settings, now committed. They have no setup command, so nothing before the preview asks for the approval.
    commitToBase(world, { 'bots/factory.json': readFileSync(world.loaded.paths.profile, 'utf8') });
    made.github.checkRuns.push({ repository: WORLD_IDENTITY, commit: worldGit(world, world.loaded.profile.clone, 'rev-parse', 'HEAD'), name: 'ci', status: 'completed', conclusion: 'success' });
    openFeature(made);
    let captures = 0;
    const capture: FeederInput['capture'] = async () => {
      captures += 1;
      return { ok: false, reason: 'preview-failed', detail: 'port in use' };
    };

    expect(await made.cycle({ capture })).toMatchObject({ ok: false, reason: 'profile-unapproved' });
    expect(await made.cycle({ capture })).toMatchObject({ ok: false, reason: 'profile-unapproved' });
    expect(captures).toBe(0);
    expect(checkItem(made)).toMatchObject({ state: 'working', attempt: 1 });

    expect(await approveProfile({ checkout: world.loaded.profile.clone, env: world.env, ask: async () => 'yes' })).toMatchObject({ ok: true });
    await made.cycle({ capture });
    expect(captures).toBe(1);
    expect(checkItem(made)).toMatchObject({ state: 'failed', attempt: 1, lastEnding: { word: 'preview-failed' } });
  });

  it('sees a task leave and come back during a run', async () => {
    const made = await checkFactory({ pollSeconds: 1 });
    await made.cycle();
    made.clickup.addTask({ id: '90xyz', listId: WORLD_TRACKERS.clickup.scope, status: 'ready', name: 'Add a feature', markdown: 'Do it.' });
    const until = (isSeen: (item: WorkItem) => boolean): Promise<unknown> => vi.waitFor(() => { if (!isSeen(checkItem(made))) throw new Error('not seen yet'); }, { timeout: 15_000, interval: 50 });

    await made.cycle({ runBot: async () => {
      setTags(made, []);
      await until(({ parity }) => parity?.seenAway === true);
      setTags(made, ['design']);
      await until(({ parity }) => parity?.check === 2);
      return { kind: 'failed', reason: 'provider-unavailable', class: 'environment', runId: 'run-away', recordPath: null, recursionGuard: false };
    } });

    expect(checkItem(made)).toMatchObject({ state: 'queued', parity: { check: 2, seenAway: false } });
  });
});

describe('restart', () => {
  afterEach(async () => { for (const close of closers.splice(0)) await close(); });

  /** One cycle in a process of its own, which ends at a checkpoint of the feeder or at a point of the publisher. */
  function drive({ world, github, bases }: CheckFactory, { killAt, publishKillAt }: { killAt?: Checkpoint; publishKillAt?: PublishPoint } = {}): Promise<{ signal: string | null; answer: unknown }> {
    const module = join(world.env.HOME as string, 'cycle.mjs');
    writeFileSync(module, CAPTURE);
    const plan = {
      module: relative(RUNTIME, module), call: 'runCycle', world, secrets: { ...worldSecrets(world), ...FIGMA_SECRET }, input: bases, now: NOW.toISOString(),
      publish: { apiBase: github.apiBase, killAt: publishKillAt }, killAt,
    };
    return new Promise((settle, reject) => {
      const child = spawn(process.execPath, [DRIVER, JSON.stringify(plan)], { env: { PATH: process.env.PATH, HOME: world.env.HOME }, stdio: ['ignore', 'pipe', 'inherit'] });
      let output = '';
      child.stdout.on('data', (chunk: Buffer) => { output += chunk.toString(); });
      child.on('error', reject);
      child.on('close', (_code, signal) => settle({ signal, answer: output === '' ? null : JSON.parse(output) }));
    });
  }

  /** What one repaired check leaves, however often its cycle died. */
  function expectOneRepair(made: CheckFactory, head: string): void {
    const { world, github, clickup, figmaCalls } = made;
    const { paths } = world.loaded;
    const item = checkItem(made);
    expect(item).toMatchObject({
      state: 'review', attempt: 1, claim: null, lastEnding: { word: 'published', tracker: 'written' }, parity: { check: 1, startCommit: head, branch: FEATURE, rounds: 1 },
    });
    expect(github.pulls.filter(({ number }) => number !== 7)).toEqual([expect.objectContaining({ base: FEATURE, number: item.pullRequest })]);
    expect(worldGit(world, world.remote, 'show', `${item.headCommit}:${PAGE}`)).toBe('corner 8');
    expect(worldGit(world, world.remote, 'rev-parse', `refs/heads/${FEATURE}`)).toBe(head);
    const marks = commentsOf(made).map((text) => text.split('\n').at(-1));
    expect(marks).toEqual([`Factory ref: ${ITEM}/1/arrival`, `Factory ref: ${ITEM}/1/result`]);
    const files = clickup.attachments.map(({ title }) => title);
    expect(files).toContain(`${ITEM}-1-page.html`);
    expect(files.some((name) => name.endsWith('.png'))).toBe(true);
    expect(new Set(files).size).toBe(files.length);
    expect(stubRuns(world)).toHaveLength(1);
    expect(figmaCalls).toHaveLength(2);
    expect(readdirSync(paths.items)).toEqual([`${ITEM}.json`]);
    expect(readdirSync(paths.trees)).toEqual([]);
  }

  // The snapshot, the pictures and the round are each met before the page goes out, so one check passes them all.
  it.each([
    ['after-arrival', 1], ['after-snapshot', 1], ['after-capture', 1], ['after-enqueue', 1], ['after-run', 1], ['after-round-commit', 1], ['after-capture', 2],
    ['after-job', 1], ['after-publish', 1], ['after-upload', 2], ['after-comment', 1],
  ] as const)('at %s, killed %i times, leaves one pull request, one closing comment and one set of files', { timeout: 120_000 }, async (killAt, times) => {
    const made = await checkFactory();
    const head = openFeature(made);

    for (let kill = 0; kill < times; kill += 1) expect(await drive(made, { killAt })).toEqual({ signal: 'SIGKILL', answer: null });
    await drive(made);
    await drive(made);

    expectOneRepair(made, head);
  });

  it('measures no round of settings that lost their approval, and gives up a round whose packages fail three times', { timeout: 120_000 }, async () => {
    const mark = join(tempDir('factory-mark-'), 'away');
    const made = await checkFactory({ commands: { test: 'npm test', setup: `test ! -e '${mark}'` } });
    const { world } = made;
    const { paths, profile } = world.loaded;
    commitToBase(world, { 'bots/factory.json': readFileSync(paths.profile, 'utf8') });
    made.github.checkRuns.push({ repository: WORLD_IDENTITY, commit: worldGit(world, profile.clone, 'rev-parse', 'HEAD'), name: 'ci', status: 'completed', conclusion: 'success' });
    const approve = () => approveProfile({ checkout: profile.clone, env: world.env, ask: async () => 'yes' });
    await approve();
    openFeature(made);
    expect(await drive(made, { killAt: 'after-round-commit' })).toEqual({ signal: 'SIGKILL', answer: null });
    let captures = 0;
    const capture: FeederInput['capture'] = async () => {
      captures += 1;
      return { ok: false, reason: 'preview-failed', detail: 'port in use' };
    };

    // The packages of the start are there, so only the preview is left to ask for the approval.
    rmSync(join(paths.root, 'profile-approval.json'));
    for (let time = 0; time < 4; time += 1) expect(await made.cycle({ capture })).toMatchObject({ ok: false, reason: 'profile-unapproved' });
    expect(captures).toBe(0);
    expect(checkItem(made)).toMatchObject({ state: 'working', attempt: 1 });

    await approve();
    writeFileSync(mark, '');
    rmSync(paths.packages, { recursive: true });
    for (let time = 0; time < 2; time += 1) expect(await made.cycle({ capture })).toMatchObject({ ok: false, reason: 'setup-failed' });
    await made.cycle({ capture });
    expect(checkItem(made)).toMatchObject({ state: 'failed', claim: null, parity: { rounds: 1, best: null }, lastEnding: { word: 'gave-up', reason: expect.stringContaining('setup-failed') } });
    expect(captures).toBe(0);
    expect(stubRuns(world)).toHaveLength(1);
  });

  it('measures the visible focus only on the entries of the task', { timeout: 120_000 }, async () => {
    const made = await checkFactory();
    const entryOf = (at: string) => ({ design: TASK_LINK, at, parts: { 'Pay button': '[data-spot=pay]' } });
    const other = { ...entryOf('app:/Cart'), design: TASK_LINK.replace('1-0', '1-9') };
    const head = pushFeature(made, { [DESIGN_MAP_FILE]: JSON.stringify({ version: 1, entries: { Checkout: entryOf('app:/Checkout'), Cart: other } }) });
    made.github.pulls.push({ repository: WORLD_IDENTITY, head: FEATURE, base: 'main', title: 'Checkout', number: 7, headSha: head });
    const asked: unknown[] = [];
    const capture: FeederInput['capture'] = async ({ shots }) => {
      asked.push(shots.map(({ at, withReportOnly }) => [at.address, withReportOnly]));
      return { ok: false, reason: 'preview-failed', detail: 'port in use' };
    };

    await made.cycle({ capture });

    expect(asked).toEqual([[['/Checkout', true], ['/Cart', false]]]);
  });

  it('tells a task once that CI failed on its repair, and follows the merge of it', { timeout: 120_000 }, async () => {
    const made = await checkFactory();
    openFeature(made);
    await drive(made);
    const { headCommit, pullRequest } = checkItem(made);
    made.github.checkRuns.push({ repository: WORLD_IDENTITY, commit: headCommit!, name: 'ci', status: 'completed', conclusion: 'failure' });

    await drive(made);
    await drive(made);
    expect(commentsOf(made)).toHaveLength(3);
    expect(commentsOf(made)[2]).toMatch(/Factory ref: parity-86abc\/1\/ci$/);

    Object.assign(made.github.pulls.find(({ number }) => number === pullRequest)!, { state: 'closed', merged: true });
    await drive(made);
    expect(checkItem(made)).toMatchObject({ state: 'done', lastEnding: { word: 'merged' } });
    expect(commentsOf(made)).toHaveLength(3);
  });

  it('after the push leaves one branch and one pull request', { timeout: 120_000 }, async () => {
    const made = await checkFactory();
    const head = openFeature(made);

    await drive(made, { publishKillAt: 'after:pushed' });
    expect(made.github.pulls).toHaveLength(1);
    await drive(made);
    await drive(made);

    expectOneRepair(made, head);
    expect(worldGit(made.world, made.world.remote, 'for-each-ref', '--format=%(refname)', 'refs/heads').split('\n')).toHaveLength(3);
  });
});
