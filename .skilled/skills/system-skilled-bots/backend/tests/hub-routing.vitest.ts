// ───────────────────────────────────────────────────────────────────
// MODULE: Hub Routing Tests
// ───────────────────────────────────────────────────────────────────
//
// The run mode's keyword is a prefix of the status mode's plural phrase, so a
// substring match once sent "bots runs" to the run mode. These cases score
// both phrases through the hub's compiled router and its built snapshot.
//
// The status mode is read-only, so every command its allowlist names must be
// a read: these cases hold the list to the pure reads and run each one on a
// world with a run in it, checking that nothing on disk changed.

import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { runBot } from '../lib/runner.js';
import { BOTS_CLI, botWorld, filesUnder, runCli } from './runner-support.js';
import { cleanupTemp, HAS_SKILLED } from './support.js';

afterEach(cleanupTemp);

const require = createRequire(import.meta.url);
const HUB = '../../../../bin/lib/compiled-routing/009-parent-hub-rollout/011-system-skilled-bots';

// A tree without the compiled routing harness still loads this file, so only the routing cases stand down there.
const HAS_HUB = existsSync(resolve(import.meta.dirname, HUB));
const { loadSnapshot, evaluateRoute } = HAS_HUB
  ? { loadSnapshot: require(`${HUB}/harness/build-artifacts.cjs`).loadSnapshot, evaluateRoute: require(`${HUB}/lib/router.cjs`).evaluateRoute }
  : { loadSnapshot: () => { throw new Error('no compiled routing harness'); }, evaluateRoute: () => { throw new Error('no compiled routing harness'); } };

function packetsFor(prompt: string): string[] {
  const decision = evaluateRoute(loadSnapshot().snapshot, { prompt }).decision;
  const targets: Array<{ destinationId: { packetId: string } }> = decision.route?.targets ?? [];
  return targets.map((target) => target.destinationId.packetId);
}

function packetFor(prompt: string): string | undefined {
  return packetsFor(prompt)[0];
}

describe.skipIf(!HAS_SKILLED)('bots hub routing (needs the compiled routing harness)', () => {
  it('sends the plural bots runs to the status mode', () => {
    expect(packetFor('bots runs')).toBe('skilled-bot-status');
  });

  it('sends bots run with a bot name to the run mode', () => {
    expect(packetFor('bots run my-bot')).toBe('skilled-bot-execution');
  });

  it.each([
    ['stop the bot', 'skilled-bot-execution'],
    ['stop my bot', 'skilled-bot-execution'],
    ['stop the nightly-digest bot', 'skilled-bot-execution'],
    ['set up a bot', 'skilled-bot-creation'],
    ['set up a nightly digest bot that posts to telegram', 'skilled-bot-creation'],
    ['why did my bot fail last night', 'skilled-bot-status'],
    ['my bot failed', 'skilled-bot-status'],
    ['the triage bot did not run', 'skilled-bot-status'],
  ])('sends the plain request "%s" to %s alone', (prompt, packet) => {
    expect(packetsFor(prompt)).toEqual([packet]);
  });

  // The new words share a verb or an outcome with these requests, so each one must keep the
  // mode it had, and a request that names no bot must keep none.
  it.each([
    ['pause the bot', ['skilled-bot-scheduling']],
    ['run the bot that failed', ['skilled-bot-execution']],
    ['stop the bot run', ['skilled-bot-execution']],
    ['stop the bot schedule', ['skilled-bot-scheduling']],
    ['stop the robot vacuum script', []],
    ['the robot did not run its cleaning cycle', []],
    ['the chatbot did not run on mobile', []],
    ['the request failed', []],
  ])('keeps the route of "%s"', (prompt, packets) => {
    expect(packetsFor(prompt)).toEqual(packets);
  });
});

/** The status mode's declared Bash allowlist, read from the hub's registry. */
function statusAllowlist(): string[] {
  const registry = JSON.parse(readFileSync(resolve(import.meta.dirname, '..', '..', 'mode-registry.json'), 'utf8')) as {
    modes: Array<{ workflowMode: string; toolSurface: { mutatesWorkspace: boolean; bashAllowlist: string[] } }>;
  };
  const mode = registry.modes.find((entry) => entry.workflowMode === 'skilled-bot-status');
  if (mode === undefined) throw new Error('no status mode');
  expect(mode.toolSurface.mutatesWorkspace).toBe(false);
  return mode.toolSurface.bashAllowlist;
}

/** Every file under the given roots with its size and modification time, so a write shows. */
function diskState(roots: string[]): string[] {
  return roots.flatMap((root) => filesUnder(root).map((file) => `${file} ${statSync(file).size} ${statSync(file).mtimeMs}`)).sort();
}

describe('the status mode allowlist', () => {
  const PREFIX = 'node .skilled/bin/bots.cjs ';
  const ADDED = ['runs', 'grants list', 'channel list', 'remember --list', 'workflow check', 'help'];

  it('holds the pure reads, and names only verbs and options the CLI knows', () => {
    const allowlist = statusAllowlist();
    for (const read of ADDED) expect(allowlist, read).toContain(`${PREFIX}${read}`);
    const { parseArgs } = createRequire(import.meta.url)(BOTS_CLI) as { parseArgs: (argv: string[]) => { error?: string } };
    for (const entry of allowlist) {
      expect(entry.startsWith(PREFIX), entry).toBe(true);
      const argv = entry.slice(PREFIX.length).split(' ');
      // help is a word the CLI answers before its verb table, so it never reaches the parser. An
      // entry is a prefix that a call completes with its id, so only a misspelling counts here.
      if (argv[0] !== 'help') expect(parseArgs(argv).error ?? '', entry).not.toMatch(/^unknown /);
    }
  });

  it('runs every added read on a world with a run in it and writes nothing', async () => {
    const world = botWorld();
    const outcome = await runBot(world.input('manual-ok', { buildCommand: () => ({ command: process.execPath, args: ['-e', "process.stdout.write('done')"] }) }));
    if (outcome.runId === null) throw new Error('no run id');
    const roots = [world.stateRoot, world.stateHome, world.home, world.checkoutRoot];
    const reads = [['runs'], ['runs', 'show', outcome.runId], ['grants', 'list'], ['channel', 'list'], ['remember', '--list'], ['workflow', 'check'], ['help', 'runs']];
    for (const argv of reads) {
      for (const json of [false, true]) {
        const full = argv[0] === 'help' || !json ? argv : [...argv, '--json'];
        // Each read runs on disk that has settled, so a write it makes is the only change.
        const before = diskState(roots);
        const run = runCli(world, full);
        expect(run.status, `${full.join(' ')}: ${run.stderr}`).toBe(0);
        if (json && argv[0] !== 'help') JSON.parse(run.stdout);
        expect(diskState(roots), full.join(' ')).toEqual(before);
      }
    }
  }, 120_000);
});
