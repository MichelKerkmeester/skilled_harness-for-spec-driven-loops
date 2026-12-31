// MODULE: Watch CLI and Precheck Tests
// ───────────────────────────────────────────────────────────────────

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { commonEnv } from '../lib/dispatch.js';
import { addGitConfig } from '../lib/isolation.js';
import { runBot } from '../lib/runner.js';
import { writeStateFile } from '../lib/state-root.js';
import { initialWatchState, watchStateFile } from '../lib/watch.js';
import { BOTS_CLI, IDENTITY, botWorld, runCli, stubRunCount, writeBot } from './runner-support.js';
import { cleanupTemp, tempDir } from './support.js';

import type { WatchRule } from '../lib/watch.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

function quote(value: string): string {
  return JSON.stringify(value);
}

function writeRule(world: BotWorld, botId: string, rule: Partial<WatchRule>): void {
  const path = join(world.checkoutRoot, 'bots', botId, 'watch.json');
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify({
    id: botId,
    command: 'cat reading.txt',
    direction: 'above',
    fire_at: 10,
    clear_at: 5,
    lasting_seconds: 1,
    cooling_seconds: 1,
    record: false,
    ...rule,
  }, null, 2)}\n`);
}

function watchCommand(world: BotWorld): string {
  return [
    process.execPath,
    BOTS_CLI,
    'watch',
    'check',
    'bots/watch-bot/watch.json',
    '--repo',
    world.checkoutRoot,
    '--skilled-tree',
    world.skilledTree,
  ].map(quote).join(' ');
}

function writeWatchBot(world: BotWorld, precheck: string): void {
  writeBot(world, 'watch-bot', [
    '---',
    'id: watch-bot',
    'trigger: {kind: manual}',
    'runtime: {kind: cli-codex}',
    'isolation: shared',
    `precheck: ${JSON.stringify(precheck)}`,
    '---',
    'Report the watch firing. Change no files.',
    '',
  ].join('\n'));
}

describe('watch CLI exit codes', () => {
  it('exits 0 with the firing line, 2 on a usage error and a bot child, and 4 on a missing rule', () => {
    const world = botWorld();
    writeRule(world, 'watch-bot', {});
    writeFileSync(join(world.checkoutRoot, 'reading.txt'), '10\n');
    writeStateFile(watchStateFile(world.stateRoot, IDENTITY, 'watch-bot'), {
      ...initialWatchState('watch-bot'),
      state: 'lasting',
      since: new Date(Date.now() - 2000).toISOString(),
    });

    const firing = runCli(world, ['watch', 'check', 'bots/watch-bot/watch.json']);
    expect(firing.status).toBe(0);
    expect(firing.stdout).toBe('watch watch-bot fired: 10\n');
    expect(firing.stderr).toBe('');

    const noPath = runCli(world, ['watch', 'check']);
    expect(noPath.status).toBe(2);
    expect(noPath.stderr).toContain('watch check needs a rule file');

    const child = botWorld({ SKILLED_BOT_RUN_ID: 'direct-child', AI_SESSION_CHILD: '1' });
    const refused = runCli(child, ['watch', 'check', 'bots/watch-bot/watch.json']);
    expect(refused.status).toBe(2);
    expect(refused.stderr).toBe('bots: child-write-refused\n');
    expect(refused.stdout).toBe('');

    const missing = runCli(world, ['watch', 'check', 'missing.json']);
    expect(missing.status).toBe(4);
    expect(missing.stderr).toBe('bots: watch-rule-missing: missing.json\n');
    expect(missing.stdout).toBe('');
    expect(existsSync(watchStateFile(world.stateRoot, IDENTITY, 'missing'))).toBe(false);
  });
});

describe('watch runner precheck', () => {
  it('gives the precheck exactly the two resolved state pins, refuses while quiet and dispatches on a firing check', async () => {
    const shellRoot = tempDir('bots-shell-root-');
    const pinnedRoot = tempDir('bots-pinned-root-');
    const world = botWorld({
      SKILLED_BOTS_STATE_ROOT: shellRoot,
      SKILLED_BOTS_IDENTITY: 'shell/wrong',
      WATCH_TEST_SECRET: 'watch-env-secret-64ab',
    });
    const resolveEnv = { ...world.env, SKILLED_BOTS_STATE_ROOT: pinnedRoot, SKILLED_BOTS_IDENTITY: IDENTITY };
    writeRule(world, 'watch-bot', {});
    writeFileSync(join(world.checkoutRoot, 'reading.txt'), '1\n');

    const probe = join(world.checkoutRoot, 'watch-env-probe.cjs');
    const probeOutput = join(world.home, 'precheck-env.json');
    writeFileSync(probe, "require('node:fs').writeFileSync(process.argv[2], JSON.stringify(process.env));\n");
    const probeCommand = `${quote(process.execPath)} ${quote(probe)} ${quote(probeOutput)}`;
    writeWatchBot(world, `${probeCommand} && ${watchCommand(world)}`);

    const baselineEnv = commonEnv(world.env);
    addGitConfig(baselineEnv, 'core.sparseCheckout', 'true');
    const baselineOutput = join(world.home, 'baseline-env.json');
    const baselineRun = spawnSync('/bin/sh', ['-c', `${quote(process.execPath)} ${quote(probe)} ${quote(baselineOutput)}`], {
      cwd: world.checkoutRoot,
      env: baselineEnv,
      encoding: 'utf8',
    });
    expect(baselineRun.status).toBe(0);

    const quiet = await runBot(world.input('watch-bot', { resolveEnv }));
    expect(quiet).toMatchObject({ kind: 'refused', cause: 'precheck-silent' });
    expect(stubRunCount(world)).toBe(0);

    const actual = JSON.parse(readFileSync(probeOutput, 'utf8')) as Record<string, string>;
    const baseline = JSON.parse(readFileSync(baselineOutput, 'utf8')) as Record<string, string>;
    const changed = Object.keys(actual).filter((key) => actual[key] !== baseline[key]).sort();
    expect(changed).toEqual(['SKILLED_BOTS_IDENTITY', 'SKILLED_BOTS_STATE_ROOT']);
    expect(actual).toEqual({ ...baseline, SKILLED_BOTS_STATE_ROOT: pinnedRoot, SKILLED_BOTS_IDENTITY: IDENTITY });
    expect(actual.WATCH_TEST_SECRET).toBeUndefined();

    const path = watchStateFile(pinnedRoot, IDENTITY, 'watch-bot');
    expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject({ state: 'armed', lastReading: 1 });
    expect(existsSync(watchStateFile(shellRoot, IDENTITY, 'watch-bot'))).toBe(false);

    writeStateFile(path, {
      ...initialWatchState('watch-bot'),
      state: 'lasting',
      since: new Date(Date.now() - 2000).toISOString(),
      lastReading: 1,
    });
    writeFileSync(join(world.checkoutRoot, 'reading.txt'), '10\n');

    const firing = await runBot(world.input('watch-bot', { resolveEnv }));
    expect(firing).toMatchObject({ kind: 'completed' });
    expect(stubRunCount(world)).toBe(1);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject({ state: 'fired', lastReading: 10 });
  }, 60_000);
});
