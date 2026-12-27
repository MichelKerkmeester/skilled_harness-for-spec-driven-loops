// ───────────────────────────────────────────────────────────────────
// MODULE: Screen Payload Contract Tests
// ───────────────────────────────────────────────────────────────────
//
// CI kept four of the screen's sample payloads equal to their source, and the
// chat transcript, the conversation list and the inbox with grants had no
// check at all, so a runtime change to one of them passed both suites and
// broke the screen. This suite prints those three payloads from a real CLI in
// a throwaway world and holds them to two things. First, a frozen shape per
// payload contract: any change to a payload's keys or value types fails here
// until the shape file is updated, and a removed or retyped field also needs
// PAYLOAD_CONTRACT raised. Second, the crate's own samples: every key a sample
// holds must still be printed with a type the runtime gives it, so the screen
// never reads a field the runtime dropped, and every key the runtime prints
// that a sample lacks is named in the shape file until the crate catches up.

import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

import { PAYLOAD_CONTRACT } from '../lib/contract.js';
import { writeNeedsYouItem } from '../lib/needs-you.js';
import { writeItem } from './queue-support.js';
import { approveBots, botWorld, BOTS_CLI, commitAll, writeBot } from './runner-support.js';

import type { BotWorld } from './runner-support.js';

const SHAPES_FILE = resolve(import.meta.dirname, 'fixtures', 'payload-shapes.json');
const CRATE_SAMPLES = resolve(import.meta.dirname, '..', '..', 'app', 'tests', 'fixtures', 'payloads');

type PayloadName = 'chat-transcript' | 'chat-list' | 'inbox';
type Shape = Record<string, string[]>;

interface ShapeFile {
  contract: number;
  payloads: Record<PayloadName, Shape>;
  /** Per crate sample, the keys the runtime prints that the sample does not hold yet. */
  fixtureLag: Record<string, string[]>;
}

/** The crate samples each payload is checked against, by file name. */
function sampleKind(file: string): PayloadName | null {
  if (file === 'chat-list.json') return 'chat-list';
  if (file === 'inbox.grant.json') return 'inbox';
  if (file.startsWith('chat-')) return 'chat-transcript';
  return null;
}

/**
 * Every key path of a value with the types seen there, `[]` standing for any array item. The
 * empty arrays are kept apart, since a sample with no items says nothing about the item shape.
 */
function shapeOf(values: unknown[]): { shape: Shape; emptyArrays: string[] } {
  const seen = new Map<string, Set<string>>();
  const emptyArrays: string[] = [];
  const walk = (value: unknown, path: string): void => {
    const type = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
    if (!seen.has(path)) seen.set(path, new Set());
    seen.get(path)?.add(type);
    if (Array.isArray(value)) {
      if (value.length === 0) emptyArrays.push(`${path}[]`);
      for (const item of value) walk(item, `${path}[]`);
    } else if (type === 'object') {
      for (const [key, item] of Object.entries(value as Record<string, unknown>)) walk(item, `${path}.${key}`);
    }
  };
  for (const value of values) walk(value, '$');
  const shape: Shape = {};
  for (const path of [...seen.keys()].sort()) shape[path] = [...(seen.get(path) as Set<string>)].sort();
  return { shape, emptyArrays };
}

function cli(world: BotWorld, args: string[]): string {
  const run = spawnSync(process.execPath, [BOTS_CLI, ...args, '--repo', world.checkoutRoot, '--skilled-tree', world.skilledTree], {
    cwd: world.checkoutRoot, env: world.env, encoding: 'utf8', timeout: 90_000,
  });
  return run.stdout;
}

let live: Record<PayloadName, Shape>;
let contractWorld: BotWorld;

beforeAll(() => {
  const world = botWorld();
  writeBot(world, 'park-bot', '---\nid: park-bot\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\n---\nEdit and ask.\nSTUB:park-edit=parked.txt\n');
  writeBot(world, 'pick-bot', '---\nid: pick-bot\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\n---\nAsk which.\nSTUB:decide=Which channel?\nSTUB:option=email\nSTUB:option=chat\n');
  // An approval with a shown command, so the inbox sample carries a grant, a command and an offer.
  writeBot(world, 'ask-bot', '---\nid: ask-bot\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\n---\nAsk first.\nSTUB:decide=Delete the old drafts?\nSTUB:args={"command":"rm -r drafts"}\n');
  commitAll(world.checkoutRoot);
  approveBots(world);
  cli(world, ['chat', 'manual-ok', '--message', 'hello']);
  cli(world, ['chat', 'park-bot', '--message', 'start']);
  cli(world, ['run', 'pick-bot']);
  cli(world, ['run', 'ask-bot']);
  contractWorld = world;
  // One open batch item and one answered batch item, written straight to the state root.
  const questions = [
    { id: 'q1', text: 'Which channel should hold the notes?', required: true, asks: 'answer' as const, options: [{ label: 'email', description: 'One message a day, easy to search later.' }, { label: 'chat', description: null }] },
    { id: 'q2', text: 'When should the notes go out?', required: true, asks: 'answer' as const, options: null },
  ];
  const openBatch = writeItem(world, 'pick-bot', { question: questions[0]?.text });
  const openWritten = writeNeedsYouItem(world.stateRoot, { ...openBatch, options: ['email', 'chat'], questions });
  if (!openWritten.ok) throw new Error(openWritten.reason);
  const answeredBatch = writeItem(world, 'ask-bot', { question: questions[0]?.text });
  const answers = [
    { questionId: 'q1', text: 'email', selected: ['email'], note: null },
    { questionId: 'q2', text: 'Tuesday', selected: [], note: 'weekly' },
  ];
  const answeredWritten = writeNeedsYouItem(world.stateRoot, {
    ...answeredBatch,
    options: ['email', 'chat'],
    questions,
    answer: { text: 'q1: email\nq2: Tuesday', answers, answeredAt: answeredBatch.createdAt, by: 'ada', scope: 'once' },
    resumeRequestId: 'req-batch-1',
  });
  if (!answeredWritten.ok) throw new Error(answeredWritten.reason);
  live = {
    'chat-transcript': shapeOf([JSON.parse(cli(world, ['chat', 'manual-ok', '--transcript', '--json'])), JSON.parse(cli(world, ['chat', 'park-bot', '--transcript', '--json']))]).shape,
    'chat-list': shapeOf([JSON.parse(cli(world, ['chat', 'manual-ok', '--list', '--json']))]).shape,
    inbox: shapeOf([JSON.parse(cli(world, ['inbox', '--json']))]).shape,
  };
}, 180_000);

describe('the screen payload contract', () => {
  it('keeps every payload on its frozen shape while PAYLOAD_CONTRACT stays the same', () => {
    const frozen = JSON.parse(readFileSync(SHAPES_FILE, 'utf8')) as ShapeFile;
    if (process.env.UPDATE_PAYLOAD_SHAPES === '1') {
      writeFileSync(SHAPES_FILE, `${JSON.stringify({ ...frozen, contract: PAYLOAD_CONTRACT, payloads: live }, null, 2)}\n`);
      return;
    }
    // A failure here means a payload changed. Update the crate sample and rerun with
    // UPDATE_PAYLOAD_SHAPES=1; raise PAYLOAD_CONTRACT first when a field was removed or retyped.
    expect({ contract: PAYLOAD_CONTRACT, payloads: live }).toEqual({ contract: frozen.contract, payloads: frozen.payloads });
  });

  it('prints every key a crate sample holds, with a type the sample allows', () => {
    const broken: string[] = [];
    for (const file of readdirSync(CRATE_SAMPLES).sort()) {
      const kind = sampleKind(file);
      if (kind === null) continue;
      const sample = shapeOf([JSON.parse(readFileSync(join(CRATE_SAMPLES, file), 'utf8'))]).shape;
      for (const [path, types] of Object.entries(sample)) {
        const printed = live[kind][path];
        if (printed === undefined) {
          broken.push(`${file}: ${path} is no longer printed`);
          continue;
        }
        const lost = types.filter((type) => type !== 'null' && !printed.includes(type) && !printed.includes('null'));
        if (lost.length > 0) broken.push(`${file}: ${path} is ${printed.join('|')}, the sample holds ${types.join('|')}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it('names every key the runtime prints that a crate sample still lacks, and nothing else', () => {
    const frozen = JSON.parse(readFileSync(SHAPES_FILE, 'utf8')) as ShapeFile;
    const lag: Record<string, string[]> = {};
    for (const file of readdirSync(CRATE_SAMPLES).sort()) {
      const kind = sampleKind(file);
      if (kind === null) continue;
      const { shape, emptyArrays } = shapeOf([JSON.parse(readFileSync(join(CRATE_SAMPLES, file), 'utf8'))]);
      const missing = Object.keys(live[kind]).filter((path) => shape[path] === undefined && !emptyArrays.some((empty) => path.startsWith(empty)));
      if (missing.length > 0) lag[file] = missing;
    }
    expect(lag).toEqual(frozen.fixtureLag);
  });

  it('prints the answers of an answered batch row inside its answer', () => {
    const items = (JSON.parse(cli(contractWorld, ['inbox', '--json', '--all'])) as {
      items: Array<{ state: string; questions?: Array<{ id: string; facts: { yesNo: boolean } }>; answer: { answers?: unknown } | null }>;
    }).items;
    const answered = items.find((row) => row.state === 'answered' && row.questions !== undefined);
    expect(answered?.questions?.map((question) => question.id)).toEqual(['q1', 'q2']);
    expect(answered?.answer?.answers).toEqual([
      { questionId: 'q1', text: 'email', selected: ['email'], note: null },
      { questionId: 'q2', text: 'Tuesday', selected: [], note: 'weekly' },
    ]);
    const single = items.find((row) => row.questions === undefined);
    expect(single).toBeDefined();
    expect(single).not.toHaveProperty('questions');
  });
});
