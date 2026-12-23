// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Parity Rule Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove that only a round that measures better is kept, that no
// trick on the measurement passes for a repair, that a killed step finds what
// it already did and that a task hears of each ending once and with its files.
// The commits, trees and records are real ones in temporary folders. The page
// is measured by a small reader of the commit in the place of a browser.

import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

import { afterEach, describe, expect, it } from 'vitest';

import { roundRef } from '../factory/commit-build.js';
import { DESIGN_MAP_FILE, parseDesignMap } from '../factory/design-map.js';
import { parsePublishJob, parseWorkItem } from '../factory/records.js';
import {
  checkFolder, endingBeforeRun, endingOfStart, judgeRound, mapLine, onParityResult, parseClaims, sweepRoundTrees, tellParityCi, tellParityEnding, writeEvidence,
} from '../factory/rules/parity.js';
import { writeRunRecord } from '../lib/run-record.js';
import { commitToBase, makeFactoryWorld, worldGit, writeFiles, writeItem } from './support/factory-support.js';
import { writeRecord } from './status-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { ComponentFinding } from '../factory/component-use.js';
import type { Check, Comparison, Gap } from '../factory/parity-compare.js';
import type { WorkItem } from '../factory/records.js';
import type { CheckFacts, HandoverTracker, Measurement, ParityContext, ParityEnding } from '../factory/rules/parity.js';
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
    ['one that breaks another entry', { ...allFixed, [OTHER]: CART.replace('16', '20') }, 'Cart: font size of "Sum" was right before'],
    ['one that deletes a wrong text', { [PAGE]: FAULTY.replaceAll('>Total<', '><').replaceAll('>Pay<', '><') }, '2 checks fail, and 2 failed before'],
    ['one that repeats a wrong text', { [PAGE]: FAULTY.replace('</main>', '  <i size="16">Total</i>\n</main>') }, '2 checks fail, and 2 failed before'],
  ])('does not keep %s one', async (_, files, reason) => {
    const on = loop();
    const ending = await round(on, 1, files);
    expect(ending).toMatchObject({ state: 'failed', word: 'gave-up', reason, parity: { rounds: 1, best: null } });
    expect(ending.job).toBeUndefined();
    expect(on.measured).toHaveLength(1);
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
