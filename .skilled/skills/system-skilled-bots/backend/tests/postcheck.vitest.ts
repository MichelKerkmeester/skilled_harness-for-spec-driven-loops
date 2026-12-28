// ───────────────────────────────────────────────────────────────────
// MODULE: Postcheck Tests
// ───────────────────────────────────────────────────────────────────
//
// A run that says it succeeded is checked by the bot's own postcheck
// command, which runs in the run's working folder once the child is done. A
// non-zero exit turns the run into a failure with its own reason, which the
// failure streak counts, and the drain never dispatches the request again,
// because the run's work is already on disk.

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { parseDefinition } from '../lib/definition.js';
import { enqueueFromCheckout, readQuarantineReasons } from '../lib/request-queue.js';
import { failureStreak } from '../lib/routine-state.js';
import { POSTCHECK_FAILED, runBot, specValidatorPath } from '../lib/runner.js';
import { readRunRecord } from '../lib/run-record.js';
import { drain, queueOf } from './queue-support.js';
import { botWorld, commitAll, IDENTITY, writeBot } from './runner-support.js';
import { cleanupTemp } from './support.js';

import type { CommandBuilder } from '../lib/dispatch.js';
import type { RunOutcome } from '../lib/runner.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

const answers: CommandBuilder = () => ({ command: process.execPath, args: ['-e', "process.stdout.write('All done.')"] });

function postcheckBot(id: string, postcheck: string): string {
  return ['---', `id: ${id}`, 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', `postcheck: ${JSON.stringify(postcheck)}`, '---', 'Tidy the notes folder.', ''].join('\n');
}

describe('a postcheck beside the precheck', () => {
  it('parses the postcheck key and refuses an empty one', () => {
    const parsed = parseDefinition(postcheckBot('pc', 'test -f done.txt'));
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(parsed.value.postcheck).toBe('test -f done.txt');
    expect(parseDefinition(postcheckBot('pc', ' ')).ok).toBe(false);
  });

  it('fails a run that claimed success when its postcheck exits non-zero, and counts it in the streak', async () => {
    const world = botWorld();
    writeBot(world, 'pc-bad', postcheckBot('pc-bad', 'echo nope >&2; exit 3'));
    const outcome = await runBot(world.input('pc-bad', { buildCommand: answers }));
    expect(outcome).toMatchObject({ kind: 'failed', reason: POSTCHECK_FAILED, class: 'author' });
    if (outcome.runId === null) throw new Error('no run id');
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.exit).toMatchObject({ reason: POSTCHECK_FAILED, class: 'author' });
    expect(read.value.record.exit.detail).toMatch(/3/);
    expect(failureStreak(world.stateRoot, IDENTITY, 'pc-bad')).toBe(1);
  });

  it('keeps a run completed when its postcheck exits 0, run in the working folder', async () => {
    const world = botWorld();
    writeBot(world, 'pc-good', postcheckBot('pc-good', 'test -d bots'));
    const outcome = await runBot(world.input('pc-good', { buildCommand: answers }));
    expect(outcome).toMatchObject({ kind: 'completed', answer: 'All done.' });
  });

  it('runs no postcheck after a failed run', async () => {
    const world = botWorld();
    writeBot(world, 'pc-skip', postcheckBot('pc-skip', 'exit 9'));
    const crashing: CommandBuilder = () => ({ command: process.execPath, args: ['-e', 'process.exit(1)'] });
    const outcome = await runBot(world.input('pc-skip', { buildCommand: crashing }));
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'crash' });
  });

  it('quarantines the request of a run that failed its postcheck at once', async () => {
    const world = botWorld();
    const sent = enqueueFromCheckout(world.checkoutRoot, { workflowId: 'manual-ok', source: 'webhook', eventId: 'evt-pc' }, world.env);
    if (!sent.ok) throw new Error(sent.reason);
    const failed = async (): Promise<RunOutcome> => ({ kind: 'failed', reason: POSTCHECK_FAILED, class: 'author', runId: 'run-pc', recordPath: null, recursionGuard: false });
    const report = await drain(world, { runBot: failed });
    if (!report.ok) throw new Error(report.reason);
    expect(readQuarantineReasons(queueOf(world))).toMatchObject([{ requestId: sent.value.requestId, reason: POSTCHECK_FAILED }]);
  });
});

describe('the spec validate postcheck', () => {
  const FOLDER = 'specs/demo/001-tidy';

  function specBot(id: string, extra: string[] = ['spec_validate: true']): string {
    return ['---', `id: ${id}`, 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'isolation: shared', `spec_folder: ${FOLDER}`, ...extra, '---', 'Tidy the notes folder.', ''].join('\n');
  }

  // A stand-in validator that prints the RESULT lines a real one would, exits as given, and leaves a mark that it ran.
  function stubValidator(world: BotWorld, result: 'PASSED' | 'FAILED' | readonly string[], exitCode = 0): string {
    const path = specValidatorPath(world.skilledTree);
    const mark = join(world.home, 'validate-ran');
    const lines = (typeof result === 'string' ? [result] : result).map((one) => `echo 'RESULT: ${one}'`).join('\n');
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `#!/usr/bin/env bash\nprintf '%s\\n' "$1 $2" > ${JSON.stringify(mark)}\necho 'Summary: Errors: 0'\n${lines}\nexit ${exitCode}\n`);
    return mark;
  }

  function specWorld(): BotWorld {
    const world = botWorld();
    mkdirSync(join(world.checkoutRoot, FOLDER), { recursive: true });
    writeFileSync(join(world.checkoutRoot, FOLDER, 'spec.md'), '# Spec\n');
    commitAll(world.checkoutRoot);
    return world;
  }

  // The child writes one spec document into the bound folder, the way a bot that edits the packet does.
  const writesSpec: CommandBuilder = () => ({
    command: process.execPath,
    args: ['-e', `require('node:fs').writeFileSync(${JSON.stringify(`${FOLDER}/notes.md`)}, 'new notes'); process.stdout.write('All done.')`],
  });

  it('parses spec_validate and refuses it without a spec folder', () => {
    const parsed = parseDefinition(specBot('sv'));
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(parsed.value.specValidate).toBe(true);
    const bare = parseDefinition(['---', 'id: sv', 'trigger: {kind: manual}', 'runtime: {kind: cli-codex}', 'spec_validate: true', '---', 'Body.', ''].join('\n'));
    expect(bare).toMatchObject({ ok: false, reason: 'spec_validate-needs-spec_folder' });
  });

  it('fails a run that changed the bound folder when validate prints no RESULT: PASSED', async () => {
    const world = specWorld();
    const mark = stubValidator(world, 'FAILED');
    writeBot(world, 'sv-bad', specBot('sv-bad'));
    const outcome = await runBot(world.input('sv-bad', { buildCommand: writesSpec }));
    expect(outcome).toMatchObject({ kind: 'failed', reason: POSTCHECK_FAILED, class: 'author' });
    if (outcome.runId === null) throw new Error('no run id');
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.exit.detail).toContain(`spec validate: ${FOLDER} did not print RESULT: PASSED`);
    expect(existsSync(mark)).toBe(true);
  });

  // A phase parent's validate prints one RESULT line per folder and no overall line, and exits with the worst child's code.
  it('fails a run whose validate printed a passed and a failed RESULT line and exited non-zero', async () => {
    const world = specWorld();
    stubValidator(world, ['PASSED', 'FAILED'], 2);
    writeBot(world, 'sv-mixed', specBot('sv-mixed'));
    expect(await runBot(world.input('sv-mixed', { buildCommand: writesSpec }))).toMatchObject({ kind: 'failed', reason: POSTCHECK_FAILED, class: 'author' });
  });

  it('fails a run whose validate printed only passed RESULT lines but exited non-zero', async () => {
    const world = specWorld();
    stubValidator(world, ['PASSED', 'PASSED'], 1);
    writeBot(world, 'sv-exit', specBot('sv-exit'));
    expect(await runBot(world.input('sv-exit', { buildCommand: writesSpec }))).toMatchObject({ kind: 'failed', reason: POSTCHECK_FAILED, class: 'author' });
  });

  it('fails a run whose validate exited 0 with a failed RESULT line beside a passed one', async () => {
    const world = specWorld();
    stubValidator(world, ['PASSED', 'FAILED'], 0);
    writeBot(world, 'sv-lines', specBot('sv-lines'));
    expect(await runBot(world.input('sv-lines', { buildCommand: writesSpec }))).toMatchObject({ kind: 'failed', reason: POSTCHECK_FAILED, class: 'author' });
  });

  it('keeps a run completed when validate prints RESULT: PASSED for the folder it changed', async () => {
    const world = specWorld();
    const mark = stubValidator(world, 'PASSED');
    writeBot(world, 'sv-good', specBot('sv-good'));
    const outcome = await runBot(world.input('sv-good', { buildCommand: writesSpec }));
    expect(outcome).toMatchObject({ kind: 'completed', answer: 'All done.' });
    expect(existsSync(mark)).toBe(true);
  });

  it('refuses spec_validate before dispatch when the validator is missing, and starts no executor', async () => {
    const world = specWorld();
    writeBot(world, 'sv-missing', specBot('sv-missing'));
    let started = false;
    const noting: CommandBuilder = () => {
      started = true;
      return { command: process.execPath, args: ['-e', "process.stdout.write('All done.')"] };
    };
    const outcome = await runBot(world.input('sv-missing', { buildCommand: noting }));
    const validator = specValidatorPath(world.skilledTree);
    expect(outcome).toMatchObject({
      kind: 'refused',
      cause: 'spec-kit-missing',
      detail: `${validator} is missing. Install Skilled for spec checks or take spec_validate out of BOT.md`,
    });
    expect(started).toBe(false);
    if (outcome.runId === null) throw new Error('no run id');
    const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.record.exit).toMatchObject({ reason: 'spec-kit-missing', class: 'environment' });
    expect(read.value.record.exit.refusal?.cause).toBe('spec-kit-missing');
  });

  it('starts a spec_validate run when the validator is there, and checks the folder it changed', async () => {
    const world = specWorld();
    const mark = stubValidator(world, 'PASSED');
    writeBot(world, 'sv-present', specBot('sv-present'));
    let started = false;
    const noting: CommandBuilder = (input) => {
      started = true;
      return writesSpec(input);
    };
    const outcome = await runBot(world.input('sv-present', { buildCommand: noting }));
    expect(outcome).toMatchObject({ kind: 'completed', answer: 'All done.' });
    expect(started).toBe(true);
    expect(existsSync(mark)).toBe(true);
  });

  it('runs no validate after a run that left the bound folder alone, or for a bot that did not opt in', async () => {
    const world = specWorld();
    const mark = stubValidator(world, 'FAILED');
    writeBot(world, 'sv-idle', specBot('sv-idle'));
    expect(await runBot(world.input('sv-idle', { buildCommand: answers }))).toMatchObject({ kind: 'completed' });
    writeBot(world, 'sv-off', specBot('sv-off', []));
    expect(await runBot(world.input('sv-off', { buildCommand: writesSpec }))).toMatchObject({ kind: 'completed' });
    expect(existsSync(mark)).toBe(false);
  });
});
