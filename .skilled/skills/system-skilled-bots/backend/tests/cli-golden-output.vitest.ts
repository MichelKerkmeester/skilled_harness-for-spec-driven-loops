// ───────────────────────────────────────────────────────────────────
// MODULE: CLI Golden Output Tests
// ───────────────────────────────────────────────────────────────────
//
// The operator's rule is that an old verb keeps its own output: scripts, jobs
// and habits read it. These cases run the plain form of the main verbs and
// their common refusals, in order, on one throwaway world, and compare each
// call's stdout, stderr and exit with the committed golden file. Only temp
// paths, the OS user, ids, hashes, timestamps, dates, durations, git's default
// branch name and a memory file's byte count (it holds the user's name) are
// normalised, so any other change to what an existing verb prints fails here.
//
// A change that is meant to alter an output regenerates the file on purpose:
// BOTS_GOLDEN_UPDATE=1 npx vitest run --no-coverage tests/cli-golden-output.vitest.ts

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { userInfo } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { writeItem } from './queue-support.js';
import { BOTS_CLI, botWorld, commitAll, writeBot } from './runner-support.js';
import { cleanupTemp, HAS_SKILLED, tempDir, writeConfig } from './support.js';

import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

const GOLDEN = join(import.meta.dirname, 'fixtures', 'golden', 'cli-plain-output.txt');
const UPDATE = process.env.BOTS_GOLDEN_UPDATE === '1';
// Each call's block starts with this line, so the file splits back into one block per call.
const HEAD = '$ bots ';

const WEEKDAY_BOT = ['---', 'id: weekday', 'routine:', '  what: the weekday standup', '  starts:', '    - {kind: cron, expression: "0 9 * * 1-5"}', '  does: act', 'runtime: {kind: cli-codex}', 'isolation: shared', '---', 'Post the standup note.', ''].join('\n');

/**
 * The calls, in order, on one world. `repo: false` runs a call as a person types it, with no
 * repository flags. ITEM and CHOICE_ITEM stand for a needs-you item written just before the call.
 * No call names --json: the machine forms have their own contract tests.
 */
const STEPS: Array<{ args: string[]; repo?: false }> = [
  { args: ['help'], repo: false },
  { args: ['--help'], repo: false },
  { args: ['help', 'all'], repo: false },
  { args: ['help', 'run'], repo: false },
  { args: [], repo: false },
  { args: ['bogus'], repo: false },
  { args: ['inbox', '--bogus'], repo: false },
  { args: ['run'], repo: false },
  { args: ['run', 'a', 'b'], repo: false },
  { args: ['list'] },
  { args: ['status'] },
  { args: ['inbox'] },
  { args: ['activity'] },
  { args: ['routines'] },
  { args: ['runs'] },
  { args: ['grants', 'list'] },
  { args: ['channel', 'list'] },
  { args: ['remember', '--list'] },
  { args: ['workflow', 'check'] },
  { args: ['schedule', 'preview', 'weekday'] },
  { args: ['schedule', 'preview', 'manual-ok'] },
  { args: ['schedule', 'preview', 'nosuch'] },
  { args: ['schedule', 'preview', 'drain'] },
  { args: ['run', 'manual-ok'] },
  { args: ['run', 'crash'] },
  { args: ['run', 'nosuch'] },
  { args: ['run', 'needs-decision'] },
  { args: ['inbox'] },
  { args: ['inbox', '--all'] },
  { args: ['list'] },
  { args: ['show', 'manual-ok'] },
  { args: ['show', 'needs-decision'] },
  { args: ['status'] },
  { args: ['activity'] },
  { args: ['runs'] },
  { args: ['enqueue', 'manual-ok', '--source', 'manual', '--key', 'k1'] },
  { args: ['enqueue', 'manual-ok', '--source', 'manual', '--key', 'k1'] },
  { args: ['enqueue', 'manual-ok', '--source', 'manual'] },
  { args: ['enqueue', 'nosuch', '--source', 'manual', '--key', 'k2'] },
  { args: ['enqueue', '--git-commit', 'abc1234'] },
  { args: ['answer', 'item-none', 'yes'] },
  { args: ['answer', 'ITEM', 'merge'] },
  { args: ['answer', 'CHOICE_ITEM', 'yes', '--scope', 'always', '--expires', '2'] },
  { args: ['grants', 'list'] },
  { args: ['grants', 'list', '--history'] },
  { args: ['grants', 'revoke', 'nope'] },
  { args: ['stop', 'manual-ok'] },
  { args: ['stop', 'nosuch'] },
  { args: ['disable', 'manual-ok'] },
  { args: ['enable', 'manual-ok'] },
  { args: ['pause', 'manual-ok'] },
  { args: ['resume', 'manual-ok'] },
  { args: ['remember', 'the sky is blue'] },
  { args: ['remember', '--list'] },
  { args: ['chat', 'manual-ok', '--list'] },
  { args: ['drain'] },
  { args: ['list'] },
  { args: ['routines'] },
];

/** A world with a cron bot and the git-hook trigger on, and a pinned state root and zone. */
function goldenWorld(): BotWorld {
  const world = botWorld({ SKILLED_BOTS_STATE_ROOT: tempDir('bots-golden-state-'), TZ: 'UTC' });
  writeBot(world, 'weekday', WEEKDAY_BOT);
  writeConfig(world.checkoutRoot, { identity: 'acme/tool', gitHookTrigger: true });
  commitAll(world.checkoutRoot);
  return world;
}

/** The text with everything that differs between two runs of the same calls replaced by a name. */
function normalise(world: BotWorld, text: string): string {
  let out = text;
  const roots: Array<[string, string]> = [
    ['STATE', world.env.SKILLED_BOTS_STATE_ROOT as string],
    ['CHECKOUT', world.checkoutRoot],
    ['TREE', world.skilledTree],
    ['HOME', world.home],
    ['XDG', world.stateHome],
    ['TMP', world.env.TMPDIR as string],
  ];
  for (const [name, root] of roots) out = out.split(root).join(`<${name}>`);
  const user = userInfo().username;
  return out
    .replace(new RegExp(`(?<![A-Za-z0-9_.-])${user.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9_.-])`, 'g'), '<USER>')
    .replace(/\d{8}T\d{6}Z-[0-9a-f]{8}/g, '<RUN>')
    .replace(/rq-[0-9a-f]{32}/g, '<RQ>')
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?/g, '<TS>')
    .replace(/\d{4}-\d{2}-\d{2}( (Mon|Tue|Wed|Thu|Fri|Sat|Sun))?/g, '<DATE>')
    .replace(/\b[0-9a-f]{7,64}\b/g, '<HEX>')
    .replace(/\b\d+(\.\d+)?\s?(ms|s|m|h|d)\b/g, '<DUR>')
    .replace(/\b\d+(\.\d+)?\s(seconds?|minutes?|hours?|days?)\b/g, '<DUR>')
    .replace(/\bbranch (master|main)\b/g, 'branch <DEFAULT>')
    .replace(/\b\d+ of (\d+) bytes\b/g, '<N> of $1 bytes');
}

/** Run every step on one world and return one block per call. */
function runSteps(): string[] {
  const world = goldenWorld();
  const blocks: string[] = [];
  const items: Record<string, string> = {};
  for (const step of STEPS) {
    if (step.args.includes('ITEM')) items.ITEM = writeItem(world, 'manual-ok').id;
    if (step.args.includes('CHOICE_ITEM')) items.CHOICE_ITEM = writeItem(world, 'manual-ok').id;
    const args = step.args.map((word) => items[word] ?? word);
    const full = step.repo === false ? args : [...args, '--repo', world.checkoutRoot, '--skilled-tree', world.skilledTree];
    const run = spawnSync(process.execPath, [BOTS_CLI, ...full], { cwd: world.checkoutRoot, env: world.env, encoding: 'utf8', timeout: 60_000, input: '' });
    blocks.push(`${HEAD}${step.args.join(' ')}\n--- stdout\n${normalise(world, run.stdout)}--- stderr\n${normalise(world, run.stderr)}--- exit ${run.status}\n`);
  }
  return blocks;
}

describe('the plain output of the main verbs', () => {
  it.skipIf(!HAS_SKILLED)('matches the committed golden file, call by call (needs the backend factory folder)', () => {
    const blocks = runSteps();
    if (UPDATE) {
      mkdirSync(dirname(GOLDEN), { recursive: true });
      writeFileSync(GOLDEN, blocks.join('\n'));
    }
    expect(existsSync(GOLDEN), 'no golden file: run once with BOTS_GOLDEN_UPDATE=1').toBe(true);
    const golden = readFileSync(GOLDEN, 'utf8').split(`\n${HEAD}`).map((block, index) => (index === 0 ? block : `${HEAD}${block}`));
    expect(golden).toHaveLength(blocks.length);
    blocks.forEach((block, index) => {
      expect(block, block.split('\n')[0]).toBe(golden[index]);
    });
  // Every call loads the whole engine again, which takes about four minutes in all on a small server.
  }, 600_000);
});
