// ───────────────────────────────────────────────────────────────────
// MODULE: Acceptance Stub Tests
// ───────────────────────────────────────────────────────────────────
//
// An acceptance stub is the one place an author states what a run of their
// bot should produce. These cases hold the parser to every shape it refuses
// and the judge to every verdict it can reach, against a stub written into a
// temp checkout so no real bot is read.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { ACCEPTANCE_FILE, ACCEPTANCE_PROMPT_MAX_BYTES, acceptanceFile, judgeAcceptance, readAcceptance } from '../lib/acceptance.js';
import { EXIT_CODES, runBot } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { approveBots, botWorld, IDENTITY, runCli, stubReceipt, stubRunCount, writeBot } from './runner-support.js';
import { cleanupTemp, isolatedEnv, tempDir } from './support.js';

afterEach(() => cleanupTemp());

const CHECKER = resolve(import.meta.dirname, '..', '..', 'scripts', 'bot-check.cjs');

/** A bot folder holding the stub text, as an author would leave it. */
function botWith(stub: string): string {
  const folder = join(tempDir(), 'bots', 'demo-bot');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, ACCEPTANCE_FILE), stub);
  return folder;
}

/** The refusal one read reports, or a failure naming the read that passed instead. */
function refused(folder: string): { reason: string; detail: string } {
  const read = readAcceptance(folder);
  if (read.ok) throw new Error('the read accepted the stub');
  return { reason: read.reason, detail: read.detail ?? '' };
}

describe('readAcceptance', () => {
  it('reads the shortest useful stub and defaults every optional part', () => {
    const folder = botWith(JSON.stringify({ expect: { outcome: 'completed' } }));
    const read = readAcceptance(folder);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.value.prompt).toBeNull();
    expect(read.value.expect.outcome).toBe('completed');
    expect(read.value.expect.answerContains).toEqual([]);
    expect(acceptanceFile(folder)).toBe(join(folder, ACCEPTANCE_FILE));
  });

  it('reads a stub that names a prompt and the lines the answer must hold', () => {
    const read = readAcceptance(botWith(JSON.stringify({
      prompt: 'Review the last commit.',
      expect: { outcome: 'completed', answerContains: ['[NEEDS-DECISION]', 'merge'] },
    })));
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.value.prompt).toBe('Review the last commit.');
    expect(read.value.expect.outcome).toBe('completed');
    expect(read.value.expect.answerContains).toEqual(['[NEEDS-DECISION]', 'merge']);
  });

  it('refuses answerContains on an outcome that carries no answer to hold', () => {
    // Only a completed run hands the judge an answer, so a stub pinning text on
    // a parked or refused run could never pass. It is refused here, where the
    // author sees the shape that is wrong, instead of failing the run later
    // with a cause that reads as the bot's fault.
    for (const outcome of ['awaiting-decision', 'refused']) {
      expect(refused(botWith(JSON.stringify({ expect: { outcome, answerContains: ['[NEEDS-DECISION]'] } })))).toEqual({
        reason: 'acceptance-invalid',
        detail: 'expect.answerContains needs expect.outcome completed',
      });
    }
    // An empty list pins nothing, so it stays legal on every outcome.
    expect(readAcceptance(botWith(JSON.stringify({ expect: { outcome: 'refused', answerContains: [] } }))).ok).toBe(true);
  });

  it('refuses a bot that carries no stub, naming the file it looked for', () => {
    const folder = join(tempDir(), 'bots', 'demo-bot');
    mkdirSync(folder, { recursive: true });
    const read = readAcceptance(folder);
    expect(read.ok).toBe(false);
    if (read.ok) return;
    expect(read.reason).toBe('acceptance-missing');
    expect(read.detail).toBe(join(folder, ACCEPTANCE_FILE));
  });

  it('refuses a stub that does not read as JSON', () => {
    expect(refused(botWith('{ not json'))).toEqual({ reason: 'acceptance-invalid', detail: 'not JSON' });
  });

  it('refuses an empty stub as having no expectation', () => {
    expect(refused(botWith('{}'))).toEqual({ reason: 'acceptance-invalid', detail: 'expect is required' });
  });

  it('refuses an unknown key, so a mistyped expectation cannot read as absent', () => {
    expect(refused(botWith(JSON.stringify({ expect: { outcome: 'completed' }, expects: {} })))).toEqual({
      reason: 'acceptance-invalid',
      detail: 'unknown key: expects',
    });
  });

  it('refuses an outcome no run can end on', () => {
    expect(refused(botWith(JSON.stringify({ expect: { outcome: 'succeeded' } })))).toEqual({
      reason: 'acceptance-invalid',
      detail: 'expect.outcome must be completed, awaiting-decision or refused',
    });
  });

  it('refuses a prompt past the byte ceiling before anything is dispatched', () => {
    const long = 'x'.repeat(ACCEPTANCE_PROMPT_MAX_BYTES + 1);
    expect(refused(botWith(JSON.stringify({ prompt: long, expect: { outcome: 'completed' } })))).toEqual({
      reason: 'acceptance-invalid',
      detail: 'prompt over 4096 bytes',
    });
  });

  it('refuses an answer list that is not a list of strings', () => {
    expect(refused(botWith(JSON.stringify({ expect: { outcome: 'completed', answerContains: [1] } })))).toEqual({
      reason: 'acceptance-invalid',
      detail: 'expect.answerContains must be a list of strings',
    });
  });
});

describe('judgeAcceptance', () => {
  const passing = { prompt: null, expect: { outcome: 'completed' as const, answerContains: ['stub done'] } };

  it('passes a run whose kind and answer match the stub', () => {
    expect(judgeAcceptance(passing, { kind: 'completed', answer: 'worked\nstub done\n' })).toEqual({ ok: true });
  });

  it('fails a run that ended on another kind, naming both kinds', () => {
    expect(judgeAcceptance(passing, { kind: 'awaiting-decision', answer: null })).toEqual({
      ok: false,
      cause: 'expected completed, got awaiting-decision',
    });
  });

  it('fails a run whose answer lacks one expected line, naming that line', () => {
    expect(judgeAcceptance(passing, { kind: 'completed', answer: 'worked\n' })).toEqual({
      ok: false,
      cause: 'expected the answer to hold "stub done"',
    });
  });

  it('passes a run with no answer only when the stub expects none', () => {
    const noAnswer = { prompt: null, expect: { outcome: 'refused' as const, answerContains: [] } };
    expect(judgeAcceptance(noAnswer, { kind: 'refused', answer: null })).toEqual({ ok: true });
    expect(judgeAcceptance(noAnswer, { kind: 'completed', answer: null })).toEqual({
      ok: false,
      cause: 'expected refused, got completed',
    });
  });
});

describe('a manual run that carries a request prompt', () => {
  it('hands the stub prompt to the child beside the bot body, as a queued request does', async () => {
    const world = botWorld();
    const outcome = await runBot(world.input('manual-ok', {
      request: { kind: 'manual', prompt: 'ACCEPTANCE-PROMPT-4f1c: review the last commit.' },
      senders: {},
    }));

    expect(outcome.kind).toBe('completed');
    const receipt = stubReceipt(world, outcome.runId as string);
    expect(receipt?.prompt).toContain('ACCEPTANCE-PROMPT-4f1c: review the last commit.');
    // The body is still the run's work: the prompt is carried beside it, never instead of it.
    expect(receipt?.prompt).toContain('FIXTURE-PROMPT-TEXT-7f3a');
  }, 120_000);

  it('refuses a manual prompt that holds a stored secret literal, before any child starts', async () => {
    const world = botWorld();
    const stored = setSecret({
      stateRoot: world.stateRoot,
      identity: IDENTITY,
      name: 'github-token',
      value: 'stored-secret-value-9a2b',
      store: 'file',
      setBy: 'test',
    });
    expect(stored.ok).toBe(true);

    const outcome = await runBot(world.input('manual-ok', {
      request: { kind: 'manual', prompt: 'use stored-secret-value-9a2b here' },
      senders: {},
    }));
    expect(outcome.kind).toBe('refused');
    if (outcome.kind !== 'refused') return;
    expect(outcome.cause).toBe('body-secret');
    expect(outcome.detail).toContain('request prompt');
  }, 120_000);
});

/** A world whose manual-ok bot carries the stub text verbatim, whether or not it is JSON. */
function rawStubWorld(text: string, extraEnv: NodeJS.ProcessEnv = {}): ReturnType<typeof botWorld> {
  const world = botWorld(extraEnv);
  writeFileSync(join(world.checkoutRoot, 'bots', 'manual-ok', ACCEPTANCE_FILE), text);
  return world;
}

/** A world whose manual-ok bot carries the stub text, as an author would leave it. */
function stubWorld(stub: unknown, extraEnv: NodeJS.ProcessEnv = {}): ReturnType<typeof botWorld> {
  return rawStubWorld(JSON.stringify(stub), extraEnv);
}

// The basis is read from this machine's environment, so the line is matched for
// its shape: the kind the bot runs on and one of the three bases a run can bill as.
const COST_LINE = /^COST: manual-ok runs once on cli-codex; the run bills as (subscription|metered|unknown)$/m;

describe('bots run --acceptance', () => {
  it('preview: names the cost and stops before any executor starts', () => {
    const world = stubWorld({ expect: { outcome: 'completed', answerContains: ['stub done'] } });
    const run = runCli(world, ['run', 'manual-ok', '--acceptance']);

    expect(run.status).toBe(EXIT_CODES.usage);
    expect(run.stdout).toMatch(COST_LINE);
    expect(run.stderr).toContain('REFUSED: acceptance-needs-yes');
    // The one claim that makes the preview safe: nothing was started.
    expect(stubRunCount(world)).toBe(0);
  }, 120_000);

  it('preview: a gateway bot names metered billing through the gateway and its maxCostUsd cap', () => {
    const world = botWorld();
    writeBot(world, 'gwbot', [
      '---',
      'id: gwbot',
      'trigger: {kind: manual}',
      'runtime: {kind: cli-codex, model: gpt-6-sol}',
      'isolation: shared',
      'metered: true',
      'gateway: true',
      'budget: {maxCostUsd: 0.01}',
      '---',
      'Answer the question.',
      '',
    ].join('\n'));
    writeFileSync(join(world.checkoutRoot, 'bots', 'gwbot', ACCEPTANCE_FILE), JSON.stringify({ expect: { outcome: 'completed' } }));
    approveBots(world);
    const run = runCli(world, ['run', 'gwbot', '--acceptance']);

    expect(run.status).toBe(EXIT_CODES.usage);
    expect(run.stdout).toContain('the run bills as metered through the gateway');
    expect(run.stdout).toContain('maxCostUsd 0.01');
    expect(run.stderr).toContain('REFUSED: acceptance-needs-yes');
    expect(stubRunCount(world)).toBe(0);
  }, 120_000);

  it('pass verdict: runs the bot once and prints ACCEPTANCE: PASS', () => {
    const world = stubWorld({ prompt: 'Review the last commit.', expect: { outcome: 'completed', answerContains: ['stub done'] } });
    const run = runCli(world, ['run', 'manual-ok', '--acceptance', '--yes']);

    expect(run.status).toBe(EXIT_CODES.completed);
    expect(run.stdout).toMatch(COST_LINE);
    expect(run.stdout).toContain('ACCEPTANCE: PASS manual-ok');
    expect(stubRunCount(world)).toBe(1);
  }, 120_000);

  it('fail verdict: prints the kinds it expected and saw, and exits 1', () => {
    const world = stubWorld({ prompt: 'STUB:decide=Ship it?', expect: { outcome: 'completed' } });
    const run = runCli(world, ['run', 'manual-ok', '--acceptance', '--yes']);

    expect(run.status).toBe(EXIT_CODES.runFailure);
    expect(run.stdout).toContain('ACCEPTANCE: FAIL manual-ok: expected completed, got awaiting-decision');
    expect(stubRunCount(world)).toBe(1);
  }, 120_000);

  it('refuses a missing stub, an invalid stub and an option only a hand-typed run takes', () => {
    const missing = runCli(botWorld(), ['run', 'manual-ok', '--acceptance', '--yes']);
    expect(missing.status).toBe(EXIT_CODES.usage);
    expect(missing.stderr).toContain('REFUSED: acceptance-missing: ');
    expect(missing.stdout).toBe('');

    const invalidWorld = stubWorld({ expect: { outcome: 'completed' }, expects: {} });
    const invalid = runCli(invalidWorld, ['run', 'manual-ok', '--acceptance', '--yes']);
    expect(invalid.status).toBe(EXIT_CODES.usage);
    expect(invalid.stderr).toContain('REFUSED: acceptance-invalid: unknown key: expects');
    expect(invalid.stdout).toBe('');
    // A refused stub starts nothing, so the refusal costs nothing.
    expect(stubRunCount(invalidWorld)).toBe(0);

    const world = stubWorld({ expect: { outcome: 'completed' } });
    const bareYes = runCli(world, ['run', 'manual-ok', '--yes']);
    expect(bareYes.status).toBe(EXIT_CODES.usage);
    expect(bareYes.stderr).toContain('--yes confirms an acceptance run');

    // A call that asked for a document reads its usage refusal there, as every
    // other verb answers one, so the option this verb refuses is named in it.
    const withJson = runCli(world, ['run', 'manual-ok', '--acceptance', '--json']);
    expect(withJson.status).toBe(EXIT_CODES.usage);
    const refusal = JSON.parse(withJson.stdout.trim()) as { ok?: boolean; refusal?: string; detail?: string };
    expect(refusal.ok).toBe(false);
    expect(refusal.refusal).toBe('usage');
    expect(refusal.detail).toContain('prints one verdict line and takes no');

    // A fire carries the job's own marker, which is the one path that could
    // otherwise have reached a stub from a schedule. It refuses before any run.
    const fired = stubWorld({ expect: { outcome: 'completed' } }, { SKILLED_BOTS_SCHEDULED_FIRE: '1' });
    const fromFire = runCli(fired, ['run', 'manual-ok', '--acceptance', '--schedule-index', '0']);
    expect(fromFire.status).toBe(EXIT_CODES.usage);
    expect(fromFire.stderr).toContain('a scheduled fire never runs a stub');
    expect(stubRunCount(fired)).toBe(0);
  }, 120_000);

  it('refuses every malformed stub before the cost line, starting nothing', () => {
    // The read is one code path, so the shapes are listed here rather than
    // proven one at a time through a run that could bill.
    const stubs: ReadonlyArray<readonly [string, string, string]> = [
      ['a stub that is not JSON', '{ not json', 'not JSON'],
      ['an outcome no run ends on', JSON.stringify({ expect: { outcome: 'succeeded' } }), 'expect.outcome must be completed, awaiting-decision or refused'],
      ['an answer list on a run with no answer', JSON.stringify({ expect: { outcome: 'awaiting-decision', answerContains: ['[NEEDS-DECISION]'] } }), 'expect.answerContains needs expect.outcome completed'],
      ['a prompt past the byte ceiling', JSON.stringify({ prompt: 'x'.repeat(ACCEPTANCE_PROMPT_MAX_BYTES + 1), expect: { outcome: 'completed' } }), 'prompt over 4096 bytes'],
    ];

    for (const [label, text, detail] of stubs) {
      const world = rawStubWorld(text);
      const run = runCli(world, ['run', 'manual-ok', '--acceptance', '--yes']);
      expect(run.status, label).toBe(EXIT_CODES.usage);
      // A refusal names the cause before the cost line, so nothing was priced
      // and nothing could have been dispatched.
      expect(run.stderr, label).toContain(`REFUSED: acceptance-invalid: ${detail}`);
      expect(run.stdout, label).toBe('');
      expect(stubRunCount(world), label).toBe(0);
    }
  }, 120_000);
});

/** The prompt of every stub receipt in a world, so a case can say which runs the stub saw. */
function receiptPrompts(world: ReturnType<typeof botWorld>): string[] {
  const dir = join(world.home, 'stub-receipts');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => (JSON.parse(readFileSync(join(dir, name), 'utf8')) as { prompt: string }).prompt);
}

/** The marker only the stub's own prompt carries, so a receipt says whether a stub run used it. */
const MARKER = 'STUB:marker=acceptance-only';

describe('an acceptance stub is never run automatically', () => {
  it('never automatic: a scheduled run, a drained request and a checker pass leave the marker alone', () => {
    // The fire marker is what an installed job carries, and the only thing that lets a run name a
    // schedule index. Everything else here is an operator's own path to a bot.
    const world = botWorld({ SKILLED_BOTS_SCHEDULED_FIRE: '1' });
    const cron = ['---', 'id: cron-bot', 'trigger: {kind: cron, expression: "0 9 * * *"}', 'runtime: {kind: cli-codex}', 'isolation: shared', '---', 'Write the morning digest.', ''].join('\n');
    const queued = ['---', 'id: queue-bot', 'trigger: {kind: queue, name: check}', 'runtime: {kind: cli-codex}', 'isolation: shared', '---', 'Handle the one event you were given.', ''].join('\n');
    writeBot(world, 'cron-bot', cron);
    writeBot(world, 'queue-bot', queued);
    for (const id of ['cron-bot', 'queue-bot']) {
      writeFileSync(join(world.checkoutRoot, 'bots', id, ACCEPTANCE_FILE), JSON.stringify({ prompt: MARKER, expect: { outcome: 'completed' } }));
    }
    approveBots(world);

    const fired = runCli(world, ['run', 'cron-bot', '--schedule-index', '0']);
    expect(fired.status, fired.stderr).toBe(EXIT_CODES.completed);

    const enqueued = runCli(world, ['enqueue', 'queue-bot', '--source', 'manual', '--key', 'one']);
    expect(enqueued.status, enqueued.stderr).toBe(EXIT_CODES.completed);
    const drained = runCli(world, ['drain']);
    expect(drained.status, drained.stderr).toBe(EXIT_CODES.completed);

    // The check is scoped to the two bots this case made: the fixture bots the
    // world ships carry their own defects, which are not this case's subject.
    for (const id of ['cron-bot', 'queue-bot']) {
      const checked = spawnSync(process.execPath, [CHECKER, world.checkoutRoot, '--bot', id], { encoding: 'utf8', env: isolatedEnv() });
      expect(checked.status, checked.stdout).toBe(0);
      expect(checked.stdout).toContain(`PASS: acceptance: bots/${id}/acceptance.json`);
    }

    // The stub ran for both unattended runs, so an absent marker is a fact about
    // the prompt each run was given, not about a run that never happened.
    expect(stubRunCount(world)).toBe(2);
    expect(receiptPrompts(world).filter((prompt) => prompt.includes(MARKER))).toEqual([]);

    // Only the run an operator asked to be held to the stub carries it.
    const accepted = runCli(world, ['run', 'queue-bot', '--acceptance', '--yes']);
    expect(accepted.status, accepted.stderr).toBe(EXIT_CODES.completed);
    expect(accepted.stdout).toContain('ACCEPTANCE: PASS queue-bot');
    expect(receiptPrompts(world).filter((prompt) => prompt.includes(MARKER))).toHaveLength(1);
    expect(stubRunCount(world)).toBe(3);
  }, 120_000);
});
