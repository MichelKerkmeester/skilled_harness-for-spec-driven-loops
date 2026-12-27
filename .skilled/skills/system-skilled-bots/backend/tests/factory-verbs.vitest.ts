// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Verb Tests
// ───────────────────────────────────────────────────────────────────
//
// What a person's verbs do and refuse. Most cases start the factory program
// itself. A case that needs a fake GitHub or a list of ancestors starts the
// feeder driver, and one that needs a typed word calls the function.

import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join, relative, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { captureCommit, captureUnavailable } from '../factory/capture.js';
import { acquireFactoryLock } from '../factory/factory-state.js';
import { approveBot, measureParity, openApp, pauseAfter, readStatus, runLoop } from '../factory/person-verbs.js';
import { readApproval } from '../lib/approval.js';
import { PAYLOAD_CONTRACT } from '../lib/contract.js';
import { LABEL_PREFIX } from '../lib/label.js';
import { needsYouExpiry, readNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { queueFolders, reasonFile } from '../lib/request-queue.js';
import { identityStatePaths, writeStateFile } from '../lib/state-root.js';
import { cleanupTemp, REAL_CHECKOUT, tempDir } from './support.js';
import { commitToBase, makeFactoryWorld, stubRuns, WORLD_APP, WORLD_IDENTITY, WORLD_TRACKERS, worldGit, worldSecrets, worldVault, writeFiles, writeItem } from './support/factory-support.js';
import { startFakeGithub } from './support/fake-github.js';

import type { AddressInfo } from 'node:net';

import type { CaptureInput } from '../factory/capture.js';
import type { Heartbeat } from '../factory/feeder.js';
import type { MeasureParityInput, ParityPage } from '../factory/person-verbs.js';
import type { Result } from '../lib/repo-config.js';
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
    // A program that waits for good would otherwise hold the whole test run.
    timeout: 60_000, killSignal: 'SIGKILL',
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

/** An item that waits for the answer to a batch of its parked run. */
function parkBatchItem(world: FactoryWorld): void {
  const now = new Date();
  const written = writeNeedsYouItem(world.loaded.paths.botsState, {
    id: 'run-q', runId: 'run-q', botId: BOT, identity: world.loaded.identity,
    question: 'Which channel should hold the notes?', options: ['email', 'chat'],
    questions: [
      {
        id: 'q1', text: 'Which channel should hold the notes?', required: true, asks: 'answer',
        options: [{ label: 'email', description: null }, { label: 'chat', description: null }],
      },
      { id: 'q2', text: 'Where should the notes live?', required: true, asks: 'answer', options: null },
    ],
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

    for (const args of [['answer'], ['answer', 'github-12'], ['approve'], ['approve', BOT, '--profile'], ['status', '--profile'], ['cycle', 'now'], ['run', 'now'], ['status', 'now'], ['ui', 'now'],
      ['parity'], ['parity', '--branch', 'main'], ['parity', 'Checkout'], ['parity', link('1-0')], ['parity', 'components'], ['parity', 'Checkout', 'Cart', '--branch', 'main'], ['status', '--branch', 'main']]) {
      const run = program(world, args);
      expect(run).toMatchObject({ code: 2, out: '' });
      expect(run.err).toContain('answer <item> <text>');
      expect(run.err).toContain('parity <task id>');
    }
  });

  it.each([
    ['SKILLED_BOT_RUN_ID', 'run-1'],
    ['AI_SESSION_CHILD', '1'],
  ])('refuse as inside-bot-run with %s and write nothing', (name, value) => {
    const world = botWorld();
    parkItem(world);
    const before = stateFiles(world);

    for (const args of [['approve', BOT], ['approve', '--profile'], ['cycle'], ['run'], ['answer', 'github-12', 'approve'], ['ui'], ['parity', 'Checkout', '--branch', 'main'], ['parity', '86abc']]) {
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

describe('check', () => {
  it('refuses a design token that lies in a file, and takes one in the keychain or none yet', () => {
    const world = makeFactoryWorld({ design: { tokenSecret: 'figma-token', fileKeys: ['AbC123'], preview: 'npm start' } });
    const { paths, identity } = world.loaded;
    const index = join(identityStatePaths(paths.botsState, identity).secrets, 'index.json');
    const rows = JSON.parse(readFileSync(index, 'utf8')) as { entries: Record<string, object> };
    const store = (backend: string): void => {
      writeStateFile(index, { ...rows, entries: { ...rows.entries, 'figma-token': { ...rows.entries[WORLD_APP.keySecret], backend } } });
    };

    expect(program(world, ['check'])).toMatchObject({ code: 0, err: '' });
    store('keychain');
    expect(program(world, ['check'])).toMatchObject({ code: 0, err: '' });
    store('file');
    expect(program(world, ['check'])).toEqual({ code: 4, out: '', err: 'secret-in-file: figma-token\n' });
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

  it('answers a batch with --answers and stores the whole set', () => {
    const world = botWorld();
    parkBatchItem(world);
    const answers = [
      { questionId: 'q1', text: 'email', selected: ['email'], note: null },
      { questionId: 'q2', text: 'in the notes folder', selected: [], note: 'check it first' },
    ];

    const run = program(world, ['answer', 'github-12', '--answers', JSON.stringify(answers)]);

    expect(run).toMatchObject({ code: 0, err: '' });
    const { paths, identity } = world.loaded;
    const stored = readNeedsYouItem(paths.botsState, identity, 'run-q');
    if (!stored.ok) throw new Error(stored.reason);
    expect(stored.value.answer).toMatchObject({ text: 'q1: email\nq2: in the notes folder', scope: 'once', surface: 'terminal' });
    expect(stored.value.answer?.answers).toEqual(answers);
    expect(run.out).toBe(`answered: ${stored.value.resumeRequestId}\n`);
    expect(readdirSync(queueFolders(paths.botsState, identity).inbox)).toContain(`${stored.value.resumeRequestId}.json`);
  });

  it('refuses one text for a batch and writes nothing', () => {
    const world = botWorld();
    parkBatchItem(world);
    const before = stateFiles(world);

    expect(program(world, ['answer', 'github-12', 'email'])).toMatchObject({ code: 4, out: '', err: expect.stringContaining('batch-needs-answers') });
    expect(stateFiles(world)).toEqual(before);
  });

  it('refuses a list for a single question and writes nothing', () => {
    const world = botWorld();
    parkItem(world);
    const before = stateFiles(world);
    const answers = JSON.stringify([{ questionId: 'q1', text: 'approve', selected: ['approve'], note: null }]);

    expect(program(world, ['answer', 'github-12', '--answers', answers])).toMatchObject({ code: 4, out: '', err: expect.stringContaining('answers-need-batch') });
    expect(stateFiles(world)).toEqual(before);
  });

  it('refuses a sub-answer that starts with no option of its question', () => {
    const world = botWorld();
    parkBatchItem(world);
    const before = stateFiles(world);
    const answers = [
      { questionId: 'q1', text: 'phone them instead', selected: [], note: null },
      { questionId: 'q2', text: 'in the notes folder', selected: [], note: null },
    ];

    const run = program(world, ['answer', 'github-12', '--answers', JSON.stringify(answers)]);

    expect(run).toMatchObject({ code: 4, out: '', err: expect.stringContaining('answer-word-unknown: q1: start with one of: email, chat') });
    expect(stateFiles(world)).toEqual(before);
  });

  it('refuses a text beside --answers and a value that is no JSON array', () => {
    const world = botWorld();
    parkBatchItem(world);
    const before = stateFiles(world);

    expect(program(world, ['answer', 'github-12', 'email', '--answers', '[]'])).toMatchObject({ code: 2, out: '' });
    expect(program(world, ['answer', 'github-12', '--answers', 'not json'])).toMatchObject({ code: 2, out: '' });
    expect(program(world, ['answer', 'github-12', '--answers', '{}'])).toMatchObject({ code: 2, out: '' });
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
      ok: true, value: { heartbeat: null, stale: 'no cycle has run yet', standards: null, unknownRequests: ['rq-late.json'] },
    });
  });

  describe('of the rule files', () => {
    const HUB = '.skilled/skills/sk-code';
    const finding = { title: 'Tabs\u001b[2K are used', ruleFile: `${HUB}/ts/rules.md`, ruleText: 'Use spaces.', evidence: [{ path: 'src/a.ts', line: 1, shows: 'A tab' }], why: 'It breaks.' };
    const entry = {
      at: '2026-12-22', commit: null, ruleBlob: null, word: 'done', looked: 40, governed: 1987, offset: 40,
      pending: [{ ...finding, verdict: 'code-drift', fixed: false }, { ...finding, verdict: 'unclear', title: 'Two readings' }],
    };

    /** A world whose standards bot has two rule files in the registry, one default row and one that holds in Skilled alone. */
    function rulesWorld(bot: Record<string, unknown> = {}, profile: Record<string, unknown> = {}): FactoryWorld {
      const world = makeFactoryWorld({ bots: { 'factory-standards': { rule: 'standards', ...bot } }, ...profile });
      writeFiles(world.loaded.profile.clone, {
        [`${HUB}/mode-registry.json`]: JSON.stringify({ modes: [
          { workflowMode: 'ts', packetKind: 'surface', packet: 'ts', quality: { checklists: [{ file: 'ts/rules.md' }, { file: 'ts/rules.md' }, { file: 'ts/more.md' }] } },
          { workflowMode: 'review', packetKind: 'workflow', packet: 'review' },
        ] }),
        [`${HUB}/sk-code-quality/assets/quality-defaults.json`]: JSON.stringify({ checklists: [
          { file: 'hub:sk-code/shared/floor.md' }, { file: 'hub:spec-kit/spec.md', hubRepo: true },
        ] }),
      });
      beat(world, 1);
      return world;
    }
    const record = ({ loaded }: FactoryWorld, value: unknown): void => { writeStateFile(loaded.paths.standards, value as object); };

    it('prints the last check, the result, the share and what is held back, and names a file that was never checked', () => {
      const world = rulesWorld();
      record(world, { version: 1, rules: { [`${HUB}/ts/rules.md`]: entry, [`${HUB}/ts/gone.md`]: { ...entry, pending: [] } } });
      const before = stateFiles(world);

      const run = program(world, ['status']);

      expect(run).toMatchObject({ code: 0, err: '' });
      expect(run.out).toContain([
        'rule files: 4',
        `  ${HUB}/ts/rules.md: checked 2026-12-22, result done, looked at 40 of 1987 governed files`,
        '    not fixed: Tabs\\u001b[2K are used',
        '    held back: unclear: Two readings',
        `  ${HUB}/ts/more.md: never checked`,
        `  ${HUB}/shared/floor.md: never checked`,
        `  ${HUB}/ts/gone.md: checked 2026-12-22, result done, looked at 40 of 1987 governed files`,
        '',
      ].join('\n'));
      expect(stateFiles(world)).toEqual(before);
    });

    it('adds the rules of the Skilled repository where rule changes are on', () => {
      const run = program(rulesWorld({ ruleChanges: true }, { allowedPaths: ['src/', `${HUB}/`] }), ['status']);
      expect(run.out).toContain('rule files: 5\n');
      expect(run.out).toContain(`  ${HUB}/review/SKILL.md: never checked\n`);
      expect(run.out).toContain('  .skilled/skills/spec-kit/spec.md: never checked\n');
    });

    it('leaves those rules out of a repository that only links the Skilled tree', () => {
      const world = rulesWorld({ ruleChanges: true }, { allowedPaths: ['src/', `${HUB}/`] });
      const tree = join(world.loaded.profile.clone, '.skilled');
      const other = join(tempDir('factory-skilled-'), '.skilled');
      renameSync(tree, other);
      symlinkSync(other, tree);
      const run = program(world, ['status']);
      expect(run.out).toContain('rule files: 3\n');
      expect(run.out).not.toContain('review/SKILL.md');
    });

    it('does not wait at a pipe that a bot left in the place of a file', () => {
      const world = rulesWorld();
      const registry = join(world.loaded.profile.clone, HUB, 'mode-registry.json');
      rmSync(registry);
      expect(spawnSync('mkfifo', [registry]).status).toBe(0);
      const run = program(world, ['status']);
      expect(run).toMatchObject({ code: 0, err: '' });
      expect(run.out).toContain('rule files: registry-unreadable');
    });

    it('says what it cannot read and still prints the rest', () => {
      const world = rulesWorld();
      record(world, { version: 1, rules: { [`${HUB}/ts/rules.md`]: { ...entry, at: 'soon' } } });
      const damaged = program(world, ['status']);
      expect(damaged).toMatchObject({ code: 0, err: '' });
      expect(damaged.out).toContain(`rule files: standards-invalid: ${HUB}/ts/rules.md.at\n`);

      record(world, { version: 1, rules: { [`${HUB}/ts/rules.md`]: entry } });
      writeFiles(world.loaded.profile.clone, { [`${HUB}/mode-registry.json`]: '{"modes": [null, {"quality": 1}, {"quality": {"checklists": [{}]}}]}' });
      const unread = program(world, ['status']);
      expect(unread.out).toContain('rule files: registry-unreadable');
      expect(unread.out).toContain(`  ${HUB}/ts/rules.md: checked 2026-12-22`);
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
  it('ui refuses as clone-job-installed with a hub job on the clone and starts no app', () => {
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

// ───────────────────────────────────────────────────────────────────
// 8. PARITY
// ───────────────────────────────────────────────────────────────────

const FIGMA_TOKEN = 'figd-only-a-fake-takes-this';
const BUTTON_FILE = 'src/ui/Button.tsx';
const VARIANT = 'State=Default';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const DESIGN = { tokenSecret: 'figma-token', fileKeys: ['APP'], preview: 'node server.mjs {port}', stories: 'node server.mjs {port}' };

const solid = (r: number, g: number, b: number): unknown[] => [{ type: 'SOLID', color: { r, g, b, a: 1 } }];

/** A button of 88 by 40 with a text in it, as Figma tells a component and an instance of it. */
function drawnButton(id: string, type: string, x: number, label: string, more: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id, name: type === 'INSTANCE' ? 'Pay button' : VARIANT, type, fills: solid(0, 0, 1), cornerRadius: 8,
    absoluteBoundingBox: { x, y: 16, width: 88, height: 40 }, ...more,
    children: [{
      id: type === 'INSTANCE' ? `I${id};5:22` : '5:22', name: 'Label', type: 'TEXT', characters: label, fills: solid(1, 1, 1),
      absoluteBoundingBox: { x: x + 16, y: 24, width: 56, height: 24 },
      style: { fontFamily: 'Helvetica', fontWeight: 400, fontSize: 16, lineHeightPx: 24, textAutoResize: 'WIDTH_AND_HEIGHT' },
    }],
  };
}

const drawnPage = (at: number, name: string): Record<string, unknown> => ({
  document: {
    id: `1:${at}`, name, type: 'FRAME', fills: solid(1, 1, 1), absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 300 },
    children: [drawnButton(`2:${at}`, 'INSTANCE', 16, 'Pay now', { componentId: '5:21' })],
  },
  components: { '5:21': { key: 'v1', name: VARIANT, componentSetId: '5:20' } }, componentSets: { '5:20': { key: 'set-button', name: 'Button' } },
});

const NODES: Record<string, unknown> = {
  '1:0': drawnPage(0, 'Checkout'),
  '1:1': drawnPage(1, 'Cart'),
  '5:20': {
    document: { id: '5:20', name: 'Button', type: 'COMPONENT_SET', children: [drawnButton('5:21', 'COMPONENT', 0, 'Button'), drawnButton('5:31', 'COMPONENT', 200, 'Off', { name: 'State=Off' })] },
    components: { '5:21': { key: 'v1', name: VARIANT, componentSetId: '5:20' } }, componentSets: { '5:20': { key: 'set-button', name: 'Button' } },
  },
};

const link = (node: string): string => `https://www.figma.com/design/APP/App?node-id=${node}`;
const mapOf = (entries: Record<string, unknown> = {}): string => JSON.stringify({
  version: 1,
  entries: {
    Checkout: { design: link('1-0'), at: 'app:/Checkout', parts: { 'Pay button': '[data-spot=pay]' } },
    Cart: { design: link('1-1'), at: 'app:/Cart', parts: { 'Pay button': '[data-spot=pay]' } },
    Button: { design: link('5-20'), root: '[data-part=button]', code: BUTTON_FILE, states: { [VARIANT]: { at: 'stories:button--primary' } } },
    ...entries,
  },
});

/** Serves the pages of the map. Cart holds a copy of the button, and Checkout has corners of 4 px on it. */
const PREVIEW = `
import http from 'node:http';
http.createServer((req, res) => {
  const name = req.url.slice(1), isStory = req.url.startsWith('/iframe.html');
  const mark = isStory ? 'data-part="button"' : 'data-spot="pay"' + (name === 'Cart' ? '' : ' data-part="button"');
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end('<!doctype html><body style="margin:0;background:#fff"><div ' + mark + ' style="position:absolute;left:16px;top:16px;width:88px;height:40px;background:#00f;border-radius:'
    + (name === 'Checkout' ? 4 : 8) + 'px"><span style="position:absolute;left:16px;top:8px;font:16px/24px Helvetica;color:#fff;white-space:nowrap">' + (isStory ? 'Button' : 'Pay now') + '</span></div></body>');
}).listen(Number(process.argv[2]), 'localhost');
`;

interface ParityWorld {
  world: FactoryWorld;
  github: FakeGithub;
  /** The paths Figma was asked for, without the pictures. */
  figmaCalls: string[];
  figmaApiBase: string;
  captures: CaptureInput[];
  /** Radius of the button by address, 8 when absent, or null for a page that cannot be pictured. */
  radius: Record<string, number | null>;
}

const servers: Array<() => void> = [];

/** A repository with a design map on its base branch, a fake Figma and a capture that reads no page. */
async function parityWorld(files: Record<string, string> = {}): Promise<ParityWorld> {
  const world = makeFactoryWorld({ design: DESIGN });
  commitToBase(world, { 'bots/design-map.json': mapOf(), [BUTTON_FILE]: 'export const Button = 1;\n', 'server.mjs': PREVIEW, ...files });
  const github = await startFakeGithub({ appId: WORLD_APP.appId, installationId: WORLD_APP.installationId, publicKey: world.publicKey });
  fakes.push(github);
  const on: ParityWorld = { world, github, figmaCalls: [], figmaApiBase: '', captures: [], radius: { '/Checkout': 4 } };
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', on.figmaApiBase);
    if (!url.pathname.startsWith('/v1/')) return response.writeHead(200, { 'content-type': 'image/png' }).end(PNG);
    on.figmaCalls.push(url.pathname);
    const ids = url.searchParams.get('ids')?.split(',') ?? [];
    const answer = url.pathname.startsWith('/v1/images/')
      ? { err: null, images: Object.fromEntries(ids.map((id) => [id, `${on.figmaApiBase}/picture`])) }
      : { version: '7', lastModified: '2026-12-21T09:00:00Z', nodes: Object.fromEntries(ids.map((id) => [id, NODES[id] ?? null])) };
    return response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(answer));
  });
  await new Promise<void>((settle) => { server.listen(0, '127.0.0.1', settle); });
  servers.push(() => { server.closeAllConnections(); server.close(); });
  on.figmaApiBase = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return on;
}

/** Push a branch with these files from another checkout, as a person would. */
function pushBranch({ world }: ParityWorld, branch: string, files: Record<string, string>): void {
  const folder = tempDir('factory-person-');
  worldGit(world, folder, 'clone', '-q', world.remote, '.');
  worldGit(world, folder, 'checkout', '-q', '-b', branch);
  writeFiles(folder, files);
  worldGit(world, folder, 'add', '-A');
  worldGit(world, folder, 'commit', '-q', '-m', 'feat: a branch');
  worldGit(world, folder, 'push', '-q', 'origin', branch);
}

/** Answers each shot as the preview above would look. */
function stubCapture(on: ParityWorld): typeof captureCommit {
  return async (input) => {
    on.captures.push(input);
    mkdirSync(input.folder, { recursive: true });
    const picture = join(input.folder, 'one.png');
    writeFileSync(picture, PNG);
    return {
      ok: true,
      value: {
        shots: input.shots.map(({ id, at }) => {
          const radius = on.radius[at.address];
          if (radius === null) return { id, result: { ok: false, reason: 'capture-invalid', detail: 'the page did not settle' } };
          const box = { background: [0, 0, 255, 255] as const, border: { widths: [0, 0, 0, 0] as const, color: [0, 0, 0, 255] as const }, shadows: [], opacity: 1 };
          const corner = radius ?? 8;
          const page = {
            rootId: 'body', scrollWidth: 400,
            matches: { '[data-spot=pay]': ['pay'], '[data-part=button]': at.address === '/Cart' ? [] : ['pay'] },
            elements: [
              { id: 'body', kind: 'box' as const, parent: null, box: { x: 0, y: 0, width: 400, height: 300 }, text: null, values: { ...box, background: [255, 255, 255, 255] as const, radius: [0, 0, 0, 0] as const } },
              { id: 'pay', kind: 'box' as const, parent: 'body', box: { x: 16, y: 16, width: 88, height: 40 }, text: null, values: { ...box, radius: [corner, corner, corner, corner] as const } },
              {
                id: 'label', kind: 'text' as const, parent: 'pay', box: { x: 32, y: 24, width: 56, height: 24 }, text: at.preview === 'stories' ? 'Button' : 'Pay now',
                values: { fontFamily: 'Helvetica', fontWeight: 400, fontSize: 16, lineHeight: 24, letterSpacing: 0, color: [255, 255, 255, 255] as const, opacity: 1 },
              },
            ],
          };
          return { id, result: { ok: true, value: { picture, valuesFile: picture, page: page as never, blocked: [] } } };
        }),
      },
    };
  };
}

function measure(on: ParityWorld, target: string, more: Partial<MeasureParityInput> = {}): Promise<Result<ParityPage>> {
  const { world, github, figmaApiBase } = on;
  const vault = worldVault(world);
  return measureParity({
    checkout: world.loaded.profile.clone, env: world.env, target, branch: 'main', fetchUrl: world.remote, githubApiBase: github.apiBase, figmaApiBase,
    vault: {
      ...vault,
      read: (root, identity, name, options) => (name === DESIGN.tokenSecret ? { ok: true, value: FIGMA_TOKEN } : vault.read(root, identity, name, options)),
      known: () => ({ ok: true, value: new Map([['vault:figma-token', FIGMA_TOKEN]]) }),
    },
    capture: stubCapture(on),
    ...more,
  });
}

async function pageOf(measured: Promise<Result<ParityPage>>): Promise<string> {
  const result = await measured;
  if (!result.ok) throw new Error(`${result.reason}: ${result.detail ?? ''}`);
  return readFileSync(result.value.page, 'utf8');
}

const addresses = (on: ParityWorld): string[] => (on.captures[0]?.shots ?? []).map(({ at, width }) => `${at.address} ${width}`);

describe('parity', () => {
  afterEach(() => { for (const close of servers.splice(0)) close(); });

  it('writes a local page for an entry and for its link, and nothing else', async () => {
    const on = await parityWorld();
    const { world } = on;
    const rest = (): Record<string, string> => Object.fromEntries(Object.entries(stateFiles(world)).filter(([path]) => !/^(?:evidence|lock)\//.test(path)));
    const refs = (): string => worldGit(world, world.remote, 'for-each-ref');
    const before = { files: rest(), refs: refs(), status: worldGit(world, world.loaded.profile.clone, 'status', '--porcelain') };

    const result = await measure(on, 'Checkout');

    expect(result).toMatchObject({ ok: true, value: { page: expect.stringContaining(`${world.loaded.paths.evidence}/`) } });
    const page = await pageOf(Promise.resolve(result));
    expect(page).toContain('Design parity: Checkout');
    expect(page).toContain('1 of 3 mapped entries checked');
    expect(page).toContain('Button is right on its own');
    expect(page).toContain('No change made');
    expect(page).toContain('visible focus');
    expect(page).not.toContain(FIGMA_TOKEN);
    // The page, and the component alone at the width of the page, because only that settles the cause.
    expect(addresses(on)).toEqual(['/Checkout 400', 'button--primary 400']);
    expect({ files: rest(), refs: refs(), status: worldGit(world, world.loaded.profile.clone, 'status', '--porcelain') }).toEqual(before);
    expect(on.github.requests.every(({ path }) => path.endsWith('/access_tokens'))).toBe(true);
    expect(on.figmaCalls).toHaveLength(2);

    expect(await pageOf(measure(on, link('1-0')))).toContain('Button is right on its own');
  });

  it('checks every entry that shows a component the branch changes, and names the changes first', async () => {
    const on = await parityWorld();
    pushBranch(on, 'feature/pay', {
      [BUTTON_FILE]: 'export const Button = 2;\n', 'src/ui/Chip.tsx': 'export const Chip = 1;\n', 'src/Pay.tsx': '<a data-part="button">Pay</a>\n',
      'bots/design-map.json': mapOf({ Cart: { design: link('1-1'), at: 'app:/Cart?fixture=design', parts: { 'Pay button': '[data-spot=pay]' } } }),
    });

    const page = await pageOf(measure(on, 'Checkout', { branch: 'feature/pay' }));

    expect(page).toContain('this branch changes Button, shown on 2 mapped entries');
    expect(page).toContain('3 of 3 mapped entries checked');
    expect(page).toContain('src/ui/Chip.tsx');
    expect(page).toContain('src/Pay.tsx writes the attribute that Button is found by');
    expect(page).toContain('Cart: at was app:/Cart and is app:/Cart?fixture=design');
    expect(page).toContain('Button (State=Off): no line in the map');
  });

  it('lists the component use on every mapped entry and says how many it covered', async () => {
    const on = await parityWorld();
    on.radius = { '/Checkout': null };

    const page = await pageOf(measure(on, 'components'));

    expect(page).toContain('2 of 3 mapped entries covered');
    expect(page).toContain('copied on Cart');
    expect(page).toContain('Checkout: capture-invalid: the page did not settle');
    expect(page).toContain('<td>component</td><td>Button</td><td>copy</td>');
    // Only findings about components stand here, and what the pages lack beside them is for a full check.
    expect(page).not.toContain('visible focus');
    expect(on.captures[0]?.shots.some(({ withReportOnly }) => withReportOnly)).toBe(false);
    expect(on.github.pulls).toEqual([]);
    expect(existsSync(on.world.loaded.paths.items)).toBe(false);
  });

  it('shows focus and overflow as the capture measured them, or that it could not', async () => {
    const on = await parityWorld();
    const inner = stubCapture(on);
    const capture: typeof captureCommit = async (input) => {
      const taken = await inner(input);
      if (!taken.ok) return taken;
      for (const { result } of taken.value.shots) {
        if (result.ok) result.value.reportOnly = { focus: { stops: [{ where: 'Terms', isPictureEqual: true, areStylesEqual: true }], leftOut: 0 }, widths: [{ width: 320, scrollWidth: 380 }, { width: 1920, scrollWidth: 1920 }] };
      }
      return taken;
    };

    const page = await pageOf(measure(on, 'Checkout', { capture }));

    // The button is measured only to tell a cause, so nothing beyond the design is asked of it.
    expect(on.captures[0]?.shots.map(({ at, withReportOnly }) => [at.address, withReportOnly])).toEqual([['/Checkout', true], ['button--primary', false]]);
    expect(page).toContain('focus on &quot;Terms&quot;: no visible focus');
    expect(page).toContain('overflow on &quot;320 px&quot;: 60 px too wide');
    expect(page).not.toContain('not checked: visible focus');
    expect(page).not.toContain('not checked: overflow');

    const unmeasured = await pageOf(measure(on, 'Checkout'));
    for (const what of ['visible focus', 'overflow at 320 px', 'overflow at 1920 px']) expect(unmeasured).toContain(`not checked: ${what} (it could not be measured)`);
  });

  it('names contrast as not checked where the page behind the backdrop or the text itself is see-through', async () => {
    const on = await parityWorld();
    const inner = stubCapture(on);
    // The body lies behind the solid button, the label is the text in it.
    const capture = (at: number): typeof captureCommit => async (input) => {
      const taken = await inner(input);
      const shot = taken.ok ? taken.value.shots[0]?.result : undefined;
      if (shot?.ok) shot.value.page.elements[at]!.values.opacity = 0.4;
      return taken;
    };

    for (const at of [0, 2]) expect(await pageOf(measure(on, 'Checkout', { capture: capture(at) }))).toContain('not checked: contrast on &quot;Pay now&quot;');
    expect(await pageOf(measure(on, 'Checkout'))).not.toContain('contrast on');
  });

  it('names in a component look why an entry could not be settled', async () => {
    const on = await parityWorld();
    on.radius = {};
    const inner = stubCapture(on);
    const capture: typeof captureCommit = async (input) => {
      const taken = await inner(input);
      if (!taken.ok) return taken;
      const page = taken.value.shots[0]?.result;
      if (page?.ok) page.value.page.elements.push({ ...page.value.page.elements[2], id: 'more', parent: 'body', text: 'Unplanned' });
      return taken;
    };
    expect(await pageOf(measure(on, 'components', { capture }))).toContain('Checkout: extra text &quot;Unplanned&quot; (visible text that the design does not have)');
  });

  it('says how to ask for an entry that is named components', async () => {
    const on = await parityWorld({ 'bots/design-map.json': mapOf({ components: { design: link('1-1'), at: 'app:/Cart' }, Cart: undefined }) });
    expect(await pageOf(measure(on, 'components'))).toContain('ask for it by its Figma link');
    const alone = await pageOf(measure(on, link('1-1')));
    expect(alone).toContain('Design parity: components<');
    expect(alone).not.toContain('ask for it by its Figma link');
  });

  it('reads the files that write the attribute of a component with one git process, and says when git cannot search', async () => {
    const on = await parityWorld();
    pushBranch(on, 'feature/many', Object.fromEntries(['One', 'Two ä', 'Three'].map((name) => [`src/${name}.tsx`, `<a data-part="button">${name}</a>\n`])));
    const seen = tempDir('factory-seen-');
    writeFiles(seen, {
      'bin/git': `#!/bin/sh\necho "$*" >> '${join(seen, 'calls')}'\ncase " $* " in *" grep "*) [ -e '${join(seen, 'broken')}' ] && exit 128;; esac\nPATH="\${PATH#*:}" exec git "$@"\n`,
    });
    chmodSync(join(seen, 'bin/git'), 0o755);
    const env = { ...on.world.env, PATH: `${join(seen, 'bin')}:${on.world.env.PATH}` };

    const page = await pageOf(measure(on, 'Checkout', { branch: 'feature/many', env }));

    for (const name of ['One', 'Two ä', 'Three']) expect(page).toContain(`src/${name}.tsx writes the attribute that Button is found by`);
    const calls = readFileSync(join(seen, 'calls'), 'utf8').split('\n');
    expect(calls.filter((call) => call.includes(' cat-file ') && !call.includes('design-map.json'))).toHaveLength(1);

    writeFileSync(join(seen, 'broken'), '');
    expect(await pageOf(measure(on, 'Checkout', { branch: 'feature/many', env }))).toContain('files that can pass as a component: git could not search the branch');
  });

  it('refuses before it asks Figma or runs the branch', async () => {
    const on = await parityWorld({ 'package-lock.json': '{}\n' });
    pushBranch(on, 'packages', { 'package-lock.json': '{ "a": 1 }\n' });

    expect(await measure(on, 'Nowhere')).toMatchObject({ ok: false, reason: 'entry-unknown', detail: expect.stringContaining('Checkout, Cart, Button') });
    expect(await measure(on, link('9-9'))).toMatchObject({ ok: false, reason: 'unmapped' });
    expect(await measure(on, 'Checkout', { branch: 'gone' })).toMatchObject({ ok: false, reason: 'branch-missing' });
    expect(await measure(on, 'Checkout', { branch: '--upload-pack=x' })).toMatchObject({ ok: false, reason: 'branch-invalid' });
    expect(await measure(on, 'Checkout', { branch: 'packages' })).toMatchObject({ ok: false, reason: 'dependencies-changed', detail: 'package-lock.json' });
    const lock = acquireFactoryLock(on.world.loaded.paths.lock);
    if (!lock.ok) throw new Error(lock.reason);
    expect(await measure(on, 'Checkout')).toMatchObject({ ok: false, reason: 'locked' });
    lock.value.release();
    expect(on).toMatchObject({ figmaCalls: [], captures: [] });
    expect(await measure(on, 'http://www.figma.com.example.invalid/design/APP/App?node-id=1-0')).toMatchObject({ ok: false, reason: 'link-invalid' });

    const capture: typeof captureCommit = async () => ({ ok: false, reason: 'preview-failed', detail: 'gone \u001b[2J' });
    // The sign that starts a terminal command comes back as visible text.
    expect(await measure(on, 'Checkout', { capture })).toEqual({ ok: false, reason: 'preview-failed', detail: 'gone \\u001b[2J' });

    for (const args of [['parity', 'Checkout', '--branch', 'main'], ['parity', '86abc']]) {
      expect(program(botWorld(), args)).toMatchObject({ code: 4, out: '', err: expect.stringContaining('design-not-set') });
    }
  });

  it('refuses beside a live run, which the lock does not show', async () => {
    const on = await parityWorld();
    const { paths, identity } = on.world.loaded;
    const { leases } = identityStatePaths(paths.botsState, identity);
    writeStateFile(join(leases, 'one.lock'), { owner_pid: process.pid });
    writeStateFile(join(leases, 'one.lock.run.json'), { ownerPid: process.pid, seed: { botId: 'by-hand', runId: 'run-9' } });

    expect(await measure(on, 'Checkout')).toEqual({ ok: false, reason: 'run-outside-feeder', detail: 'by-hand run-9' });
    expect(on.github.requests).toEqual([]);
  });

  it.skipIf(captureUnavailable() !== null)('measures the running branch with the real capture', { timeout: 180_000 }, async () => {
    const on = await parityWorld();

    const page = await pageOf(measure(on, 'components', { capture: undefined }));

    expect(page).toContain('3 of 3 mapped entries covered');
    expect(page).toContain('restyled on Checkout');
    expect(page).toContain('copied on Cart');
  });
});
