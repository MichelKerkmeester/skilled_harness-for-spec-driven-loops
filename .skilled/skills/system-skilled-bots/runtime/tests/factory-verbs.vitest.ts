// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Verb Tests
// ───────────────────────────────────────────────────────────────────
//
// What a person's verbs do and refuse. Most cases start the factory program
// itself. A case that needs a fake GitHub or a list of ancestors starts the
// feeder driver, and one that needs a typed word calls the function.

import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { acquireFactoryLock } from '../factory/factory-state.js';
import { approveBot, openApp, pauseAfter, readStatus, runLoop } from '../factory/person-verbs.js';
import { readApproval } from '../lib/approval.js';
import { PAYLOAD_CONTRACT } from '../lib/contract.js';
import { LABEL_PREFIX } from '../lib/label.js';
import { needsYouExpiry, readNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { queueFolders, reasonFile } from '../lib/request-queue.js';
import { writeStateFile } from '../lib/state-root.js';
import { cleanupTemp, REAL_CHECKOUT, tempDir } from './support.js';
import { makeFactoryWorld, stubRuns, WORLD_APP, WORLD_IDENTITY, WORLD_TRACKERS, worldSecrets, writeFiles, writeItem } from './support/factory-support.js';
import { startFakeGithub } from './support/fake-github.js';

import type { Heartbeat } from '../factory/feeder.js';
import type { FactoryWorld } from './support/factory-support.js';
import type { FakeGithub } from './support/fake-github.js';

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const PROGRAM = resolve(import.meta.dirname, '..', '..', 'scripts', 'factory.cjs');
const DRIVER = resolve(import.meta.dirname, 'support', 'factory-feeder-driver.cjs');
const BOT = 'factory-ticket';

const fakes: FakeGithub[] = [];

afterEach(async () => {
  for (const fake of fakes.splice(0)) await fake.close();
  cleanupTemp();
});

const botWorld = (): FactoryWorld => makeFactoryWorld({}, { bots: true });

function program(world: FactoryWorld, args: string[], extra: NodeJS.ProcessEnv = {}): { code: number | null; out: string; err: string } {
  const run = spawnSync(process.execPath, [PROGRAM, ...args], {
    cwd: world.loaded.profile.clone, env: { ...world.env, ...extra }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  });
  return { code: run.status, out: run.stdout, err: run.stderr };
}

/** Every file under the state folder with its text, the clone left out. */
function stateFiles({ loaded }: FactoryWorld): Record<string, string> {
  const { root } = loaded.paths;
  return Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((path) => !relative(root, path).startsWith('clone/'))
    .map((path) => [relative(root, path), readFileSync(path, 'utf8')]));
}

/** An item that waits for the answer to a question of its parked run. */
function parkItem(world: FactoryWorld): void {
  const now = new Date();
  const written = writeNeedsYouItem(world.loaded.paths.botsState, {
    id: 'run-q', runId: 'run-q', botId: BOT, identity: world.loaded.identity,
    question: 'Plan 001 is ready. Do you approve it?', options: ['approve', 'change', 'reject'],
    createdAt: now.toISOString(), expiresAt: needsYouExpiry(now, 7), evidence: [], prompt: 'Build it.', specFolder: null, answer: null, resumeRequestId: null,
  });
  if (!written.ok) throw new Error(written.reason);
  writeItem(world, { state: 'waiting', runId: 'run-q', questionId: 'run-q' });
}

function beat(world: FactoryWorld, secondsAgo: number): void {
  const heartbeat: Heartbeat = {
    version: 1, time: new Date(Date.now() - secondsAgo * 1000).toISOString(), cycle: 4, step: 'idle', skips: [{ itemId: 'github-9', reason: 'author-not-allowed' }],
  };
  writeStateFile(world.loaded.paths.heartbeat, heartbeat);
}

/** A world with one ticket in the trigger state on a fake GitHub. */
async function ticketWorld(body: string): Promise<{ world: FactoryWorld; github: FakeGithub }> {
  // The parser takes a GitHub tracker without this key and refuses the null of a parsed one.
  const { tokenSecret: _tokenSecret, ...tracker } = WORLD_TRACKERS.github;
  const world = makeFactoryWorld({ trackers: [tracker] }, { bots: true });
  const github = await startFakeGithub({ appId: WORLD_APP.appId, installationId: WORLD_APP.installationId, publicKey: world.publicKey });
  fakes.push(github);
  github.permissions.set('maintainer', 'write');
  github.checkRuns.push({ repository: WORLD_IDENTITY, commit: world.base, name: 'ci', status: 'completed', conclusion: 'success' });
  github.issues.push({ repository: WORLD_IDENTITY, number: 12, title: 'Add a feature', body, author: 'maintainer', labels: ['ready'] });
  github.labelEvents.push({ repository: WORLD_IDENTITY, issue: 12, event: 'labeled', label: 'ready', actor: 'maintainer', at: '2026-12-22T10:00:00.000Z' });
  return { world, github };
}

/** Start one function of the factory in a process of its own. The fakes live in this one, so it may not block. */
function drive(at: { world: FactoryWorld; github: FakeGithub }, module: string, call: string, input: Record<string, unknown> = {}) {
  const { world, github } = at;
  const plan = { module, call, world, secrets: worldSecrets(world), input: { githubApiBase: github.apiBase, ...input } };
  const child = spawn(process.execPath, [DRIVER, JSON.stringify(plan)], { env: { PATH: process.env.PATH, HOME: world.env.HOME }, stdio: ['ignore', 'pipe', 'inherit'] });
  let output = '';
  child.stdout.on('data', (chunk: Buffer) => { output += chunk.toString(); });
  const ended = new Promise<{ signal: string | null; output: string }>((settle) => {
    child.on('close', (_code, signal) => settle({ signal, output }));
  });
  return { child, ended };
}

async function until<T>(read: () => T | null | undefined, milliseconds: number): Promise<T> {
  for (const end = Date.now() + milliseconds; Date.now() < end;) {
    const value = read();
    if (value !== null && value !== undefined) return value;
    await new Promise((settle) => { setTimeout(settle, 100); });
  }
  throw new Error('waited too long');
}

// ───────────────────────────────────────────────────────────────────
// 2. WHO MAY CALL
// ───────────────────────────────────────────────────────────────────

describe('verbs', () => {
  it('ask for their arguments', () => {
    const world = botWorld();

    for (const args of [['answer'], ['answer', 'github-12'], ['approve'], ['cycle', 'now'], ['run', 'now'], ['status', 'now'], ['ui', 'now']]) {
      const run = program(world, args);
      expect(run).toMatchObject({ code: 2, out: '' });
      expect(run.err).toContain('answer <item> <text>');
    }
  });

  it.each([
    ['SKILLED_BOT_RUN_ID', 'run-1'],
    ['AI_SESSION_CHILD', '1'],
  ])('refuse as inside-bot-run with %s and write nothing', (name, value) => {
    const world = botWorld();
    parkItem(world);
    const before = stateFiles(world);

    for (const args of [['approve', BOT], ['cycle'], ['run'], ['answer', 'github-12', 'approve'], ['ui']]) {
      expect(program(world, args, { [name]: value })).toEqual({ code: 4, out: '', err: 'inside-bot-run\n' });
    }
    expect(stateFiles(world)).toEqual(before);
  });

  it.each([
    ['factory/feeder.ts', 'runCycle'],
    ['factory/person-verbs.ts', 'runLoop'],
  ])('refuse as inside-ai-session below a coding CLI and claim nothing (%s)', async (module, call) => {
    const at = await ticketWorld('Do the thing.');

    const { ended } = drive(at, module, call, { ancestors: ['/usr/local/bin/codex exec'] });

    expect(JSON.parse((await ended).output)).toEqual({ ok: false, reason: 'inside-ai-session' });
    expect(existsSync(at.world.loaded.paths.items)).toBe(false);
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. APPROVE
// ───────────────────────────────────────────────────────────────────

describe('approve', () => {
  const approvalOf = ({ loaded }: FactoryWorld) => readApproval(loaded.paths.botsState, loaded.identity, BOT);
  const changeBot = ({ loaded }: FactoryWorld): void => {
    const file = join(loaded.profile.clone, 'bots', BOT, 'BOT.md');
    writeFileSync(file, `${readFileSync(file, 'utf8')}Work in small steps.\n`);
  };
  const approve = (world: FactoryWorld, ask: (text: string) => Promise<string>, botId = BOT) =>
    approveBot({ checkout: world.loaded.profile.clone, env: world.env, skilledTree: world.skilledTree, botId, ask });

  it('refuses as approval-needs-terminal without one and writes nothing', () => {
    const world = botWorld();
    changeBot(world);
    const before = stateFiles(world);

    const run = program(world, ['approve', BOT]);

    expect(run).toMatchObject({ code: 4, out: '', err: expect.stringMatching(/^approval-needs-terminal: /) });
    expect(stateFiles(world)).toEqual(before);
  });

  it('shows the definition, the changed files and the question it withdraws, then records a typed yes', async () => {
    const world = botWorld();
    parkItem(world);
    changeBot(world);
    writeFiles(world.loaded.profile.clone, { [`bots/${BOT}/AGENTS.md`]: 'Hidden \u001b[2K line\u061c and \u{e0041} tag\n' });
    const before = approvalOf(world);
    let shown = '';

    const approved = await approve(world, async (text) => { shown = text; return 'yes'; });

    expect(shown).toContain('Work in small steps.');
    expect(shown).toContain(`  bots/${BOT}/BOT.md\n  bots/${BOT}/AGENTS.md\n`);
    expect(shown).toContain('run-q: Plan 001 is ready.');
    expect(shown).toContain('Hidden \\u001b[2K line\\u061c and \\ue0041 tag');
    expect(approved).toMatchObject({ ok: true, value: { botId: BOT, approvedBy: 'enable', approvedByActor: expect.any(String) } });
    expect(approvalOf(world)?.definitionDigest).not.toBe(before?.definitionDigest);
  });

  // `expect` gives the program a real terminal, which no pipe can stand in for.
  it.skipIf(!existsSync('/usr/bin/expect'))('takes a yes typed in a terminal, and Ctrl-D or Ctrl-C there records nothing', () => {
    const world = botWorld();
    changeBot(world);
    const typed = (keys: string): number | null => spawnSync('/usr/bin/expect', ['-c', [
      'set timeout 60',
      `spawn -noecho "${process.execPath}" "${PROGRAM}" approve ${BOT}`,
      'expect "Type yes to approve"',
      `send "${keys}"`,
      'expect eof',
      'exit [lindex [wait] 3]',
    ].join('\n')], { cwd: world.loaded.profile.clone, env: world.env, encoding: 'utf8' }).status;
    const before = stateFiles(world);

    expect(typed('\\004')).toBe(4);
    expect(typed('\\003')).toBe(4);
    expect(stateFiles(world)).toEqual(before);
    expect(typed('yes\\r')).toBe(0);
    expect(approvalOf(world)).toMatchObject({ botId: BOT, approvedBy: 'enable' });
    expect(stateFiles(world)).not.toEqual(before);
  });

  it('records nothing without a yes, for another bot or when a file changes while it is shown', async () => {
    const world = botWorld();
    changeBot(world);
    const before = stateFiles(world);

    expect(await approve(world, async () => 'y')).toMatchObject({ ok: false, reason: 'approval-declined' });
    expect(await approve(world, async () => 'yes', 'other')).toMatchObject({ ok: false, reason: 'bot-unknown' });
    expect(await approve(world, async () => { changeBot(world); return 'yes'; })).toMatchObject({ ok: false, reason: 'definition-changed' });
    expect(stateFiles(world)).toEqual(before);
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. ANSWER
// ───────────────────────────────────────────────────────────────────

describe('answer', () => {
  it('stores the answer by the terminal with a name and queues the resume', () => {
    const world = botWorld();
    parkItem(world);
    const { paths, identity } = world.loaded;

    const run = program(world, ['answer', 'github-12', 'approve']);

    expect(run).toMatchObject({ code: 0, err: '' });
    const stored = readNeedsYouItem(paths.botsState, identity, 'run-q');
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer).toMatchObject({ text: 'approve', by: expect.stringMatching(/./), surface: 'terminal', scope: 'once' });
    expect(stored.value.answer).not.toHaveProperty('grantId');
    expect(run.out).toBe(`answered: ${stored.value.resumeRequestId}\n`);
    expect(readdirSync(queueFolders(paths.botsState, identity).inbox)).toContain(`${stored.value.resumeRequestId}.json`);
  });

  it('refuses a wrong first word, an unknown item and an item without a question', () => {
    const world = botWorld();
    parkItem(world);
    writeItem(world, { id: 'github-13', state: 'review', claim: null });
    const before = stateFiles(world);

    expect(program(world, ['answer', 'github-12', 'approved, go on'])).toEqual({ code: 4, out: '', err: 'answer-word-unknown: start with one of: approve, change, reject\n' });
    for (const id of ['github-99', '../profile']) {
      expect(program(world, ['answer', id, 'approve'])).toEqual({ code: 4, out: '', err: `item-unknown: ${id}\n` });
    }
    expect(program(world, ['answer', 'github-13', 'approve'])).toEqual({ code: 4, out: '', err: 'no-open-question: github-13 is review\n' });
    expect(stateFiles(world)).toEqual(before);
  });
});

// ───────────────────────────────────────────────────────────────────
// 5. STATUS
// ───────────────────────────────────────────────────────────────────

describe('status', () => {
  it('prints the item and the hold and exits 1 with heartbeat-stale after three intervals', () => {
    const world = botWorld();
    parkItem(world);
    beat(world, 361);

    const run = program(world, ['status']);

    expect(run).toMatchObject({ code: 1, err: expect.stringMatching(/^heartbeat-stale: /) });
    expect(run.out).toContain('hold: question-open: run-q');
    expect(run.out).toContain('github-12 waiting, attempt 1: Add a feature | question run-q');
    expect(run.out).toContain('skipped: github-9: author-not-allowed');
    expect(JSON.parse(program(world, ['status', '--json']).out)).toMatchObject({ ok: false, reason: 'heartbeat-stale', status: { items: [{ id: 'github-12' }] } });
  });

  it('exits 0 on a fresh heartbeat, inside a bot run too, and writes nothing', () => {
    const world = botWorld();
    beat(world, 300);
    const before = stateFiles(world);

    expect(program(world, ['status'], { AI_SESSION_CHILD: '1' })).toMatchObject({ code: 0, err: '', out: expect.stringContaining('hold: none\nopen items: 0\n') });
    expect(stateFiles(world)).toEqual(before);
  });

  it('counts a factory that never ran as stale and names a request that no item knows', () => {
    const world = botWorld();
    const folders = queueFolders(world.loaded.paths.botsState, world.loaded.identity);
    mkdirSync(folders.quarantine, { recursive: true });
    writeFileSync(join(folders.quarantine, 'rq-late.json'), '{}');
    writeFileSync(reasonFile(folders, 'rq-late.json'), JSON.stringify({ reason: 'factory-unknown-request' }));

    expect(readStatus({ checkout: world.loaded.profile.clone, env: world.env })).toMatchObject({
      ok: true, value: { heartbeat: null, stale: 'no cycle has run yet', unknownRequests: ['rq-late.json'] },
    });
  });
});

// ───────────────────────────────────────────────────────────────────
// 6. RUN
// ───────────────────────────────────────────────────────────────────

describe('run', () => {
  it('waits longer after each failing cycle, up to half an hour', async () => {
    const world = botWorld();
    const { paths, profile } = world.loaded;
    // Named twice, because a lock with the parent as its only holder is joined. Each cycle now ends at once as locked.
    const holder = { pid: process.ppid, startToken: null };
    writeStateFile(join(paths.lock, '1.json'), { holders: [holder, holder] });
    const pauses: number[] = [];
    const pause = async (milliseconds: number): Promise<void> => {
      if (pauses.push(milliseconds) === 5) throw new Error('enough');
    };
    const words: string[] = [];

    await expect(runLoop({
      checkout: profile.clone, env: world.env, ancestors: [], pause, report: (end) => { words.push(end.ok ? end.value.word : end.reason); },
    })).rejects.toThrow('enough');

    expect(words).toEqual(Array.from({ length: 5 }, () => 'locked'));
    expect(pauses).toEqual([240, 480, 960, 1800, 1800].map((seconds) => seconds * 1000));
    expect(pauseAfter(0, 120)).toBe(120_000);
    expect(pauseAfter(3, 7200)).toBe(7_200_000);
  });

  it('beats while a bot works, and Ctrl-C ends the bot too', { timeout: 180_000 }, async () => {
    const at = await ticketWorld('STUB:sleep=600');
    const { world } = at;
    const heartbeat = (): Heartbeat | null => (existsSync(world.loaded.paths.heartbeat) ? JSON.parse(readFileSync(world.loaded.paths.heartbeat, 'utf8')) as Heartbeat : null);
    const { child, ended } = drive(at, 'factory/person-verbs.ts', 'runLoop');

    const receipt = await until(() => stubRuns(world)[0] as { pid?: number } | undefined, 90_000);
    const pid = receipt.pid as number;
    const first = heartbeat() as Heartbeat;
    expect(first.step).toBe('run');
    // No step changes now, so only the timer can move the time.
    await until(() => (heartbeat()?.time === first.time ? null : true), 45_000);
    expect(heartbeat()?.step).toBe('run');

    child.kill('SIGINT');

    expect((await ended).signal).toBe('SIGTERM');
    expect(() => process.kill(pid, 0)).toThrow(/ESRCH/);
    expect(stubRuns(world)).toHaveLength(1);
  });
});

// ───────────────────────────────────────────────────────────────────
// 7. UI
// ───────────────────────────────────────────────────────────────────

describe('ui', () => {
  /** Stands in for the screen: answers --version, then records its arguments and its state root. */
  function stubScreen(): string {
    const bin = join(tempDir('factory-ui-'), 'bots-ui');
    const seen = join(dirname(bin), 'seen.txt');
    writeFileSync(bin, [
      '#!/bin/sh',
      `if [ "$1" = "--version" ]; then echo "bots-ui 0.1.0 contract ${PAYLOAD_CONTRACT}"; exit 0; fi`,
      `printf '%s\\n' "$@" "$SKILLED_BOTS_STATE_ROOT" "identity:$SKILLED_BOTS_IDENTITY" > "${seen}"`,
      'exit 7',
      '',
    ].join('\n'));
    chmodSync(bin, 0o755);
    return bin;
  }
  const seenBy = (bin: string): string[] | null => {
    const file = join(dirname(bin), 'seen.txt');
    return existsSync(file) ? readFileSync(file, 'utf8').trimEnd().split('\n') : null;
  };

  it('ui opens the app on the factory paths, beside a held lock, and writes nothing', () => {
    const world = botWorld();
    const { paths, profile } = world.loaded;
    const lock = acquireFactoryLock(paths.lock);
    if (!lock.ok) throw new Error(lock.reason);
    const before = stateFiles(world);
    const bin = stubScreen();

    const run = program(world, ['ui'], { BOTS_UI_BIN: bin, SKILLED_BOTS_IDENTITY: 'other/place' });

    expect(run).toEqual({ code: 7, out: '', err: '' });
    expect(seenBy(bin)).toEqual(['--repo', profile.clone, '--skilled-tree', REAL_CHECKOUT, paths.botsState, 'identity:']);
    expect(stateFiles(world)).toEqual(before);
    expect(stubRuns(world)).toEqual([]);
    lock.value.release();
  });

  it.each([
    ['clone-missing', 'an absent clone', ({ loaded }) => renameSync(loaded.profile.clone, `${loaded.profile.clone}-gone`)],
    ['bots-state-missing', 'an absent bots state', ({ loaded }) => renameSync(loaded.paths.botsState, `${loaded.paths.botsState}-gone`)],
    ['clone-state-root-set', 'an uncommitted state root', ({ loaded }) => writeFiles(loaded.profile.clone, { 'bots/config.json': '{"stateRoot": "/tmp/other"}\n' })],
    ['clone-state-root-set', 'a config that does not read', ({ loaded }) => writeFiles(loaded.profile.clone, { 'bots/config.json': '{' })],
  ] as ReadonlyArray<readonly [reason: string, name: string, change: (world: FactoryWorld) => void]>)('ui refuses as %s with %s and starts no app', (reason, _name, change) => {
    const world = botWorld();
    // The program finds the repository by this checkout, because the clone can be the part that is gone.
    const checkout = tempDir('factory-person-');
    spawnSync('git', ['-C', checkout, 'init', '-q'], { env: world.env });
    spawnSync('git', ['-C', checkout, 'remote', 'add', 'origin', `https://github.com/${WORLD_IDENTITY}.git`], { env: world.env });
    change(world);
    const bin = stubScreen();

    const run = spawnSync(process.execPath, [PROGRAM, 'ui', '--repo', checkout], { cwd: checkout, env: { ...world.env, BOTS_UI_BIN: bin }, encoding: 'utf8' });

    expect(run.stderr).toMatch(new RegExp(`^${reason}: \\S`));
    expect(run.status).toBe(4);
    expect(seenBy(bin)).toBeNull();
  });

  // The program looks in the agents folder of the account, which no test may write, so this case names another one.
  it.skipIf(process.platform !== 'darwin')('ui refuses as clone-job-installed with a hub job on the clone and starts no app', () => {
    const world = botWorld();
    const { clone } = world.loaded.profile;
    const agentsDir = tempDir('factory-agents-');
    writeFileSync(join(agentsDir, `${LABEL_PREFIX}mine.plist`), `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict><key>ProgramArguments</key><array><string>node</string><string>--repo</string><string>${clone}</string></array></dict></plist>
`);
    const bin = stubScreen();

    expect(openApp({ checkout: clone, env: { ...world.env, BOTS_UI_BIN: bin }, skilledTree: REAL_CHECKOUT, installer: { agentsDir } }))
      .toEqual({ ok: false, reason: 'clone-job-installed', detail: `${LABEL_PREFIX}mine` });
    expect(seenBy(bin)).toBeNull();
  });

  it('ui refuses a runtime tree without the bots program', () => {
    const world = botWorld();
    const { clone } = world.loaded.profile;

    expect(openApp({ checkout: clone, env: world.env, skilledTree: world.skilledTree }))
      .toEqual({ ok: false, reason: 'runtime-tree-missing', detail: join(world.skilledTree as string, '.skilled', 'bin', 'bots.cjs') });
  });
});
