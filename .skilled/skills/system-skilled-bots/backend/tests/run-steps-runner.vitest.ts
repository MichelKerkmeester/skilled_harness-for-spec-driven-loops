// ───────────────────────────────────────────────────────────────────
// MODULE: Run Steps Runner Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove what recording the steps of a run may and may not do to
// it: the steps stand in the run folder, the answer, the question, the cost
// and the stop of the run stay what they were, and no step leaves the machine.
// The child is the stub codex or a script that prints Codex events.

import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { startGateway } from '../lib/gateway.js';
import { buildResumedPrompt, readNeedsYouItem } from '../lib/needs-you.js';
import { requestStop } from '../lib/run-control.js';
import { readRunRecord, validateRunRecord } from '../lib/run-record.js';
import { readRunAnswer, runBot } from '../lib/runner.js';
import { setSecret } from '../lib/secrets.js';
import { ensureIdentityState, recordFile } from '../lib/state-root.js';
import { approveBots, botWorld, commitAll, filesUnder, IDENTITY, startCli, stubReceipt, waitFor, writeBot } from './runner-support.js';
import { stressIt } from './stress-support.js';
import { cleanupTemp, tempDir, writeConfig } from './support.js';

import type { DeliveryMessage } from '../lib/delivery.js';
import type { CommandBuilder } from '../lib/dispatch.js';
import type { RunRecord } from '../lib/run-record.js';
import type { RunOutcome } from '../lib/runner.js';
import type { StepRecord } from '../lib/run-steps.js';
import type { BotWorld } from './runner-support.js';

// The recorder's thread can be made to break at once, which no log a child writes should ever do.
const control = vi.hoisted(() => ({ breaksWorker: false }));

vi.mock('node:worker_threads', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:worker_threads')>();
  return {
    ...actual,
    Worker: class extends actual.Worker {
      constructor(file: string | URL, options: import('node:worker_threads').WorkerOptions) {
        if (control.breaksWorker) super('throw new Error("broken")', { ...options, eval: true });
        else super(file, options);
      }
    },
  };
});

afterEach(() => {
  control.breaksWorker = false;
  cleanupTemp();
});

function recordOf(world: BotWorld, outcome: RunOutcome): RunRecord {
  const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
  if (!read.ok) throw new Error(read.reason);
  return read.value.record;
}

/** The steps of a run. The count is checked on the way, because every record must continue it whoever wrote it. */
function steps(folder: string): StepRecord[] {
  const records = readFileSync(join(folder, 'events.jsonl'), 'utf8').trimEnd().split('\n').map((line) => JSON.parse(line) as StepRecord);
  expect(records.map((record) => record.seq)).toEqual(records.map((_, index) => index + 1));
  return records;
}

function stepsOf(world: BotWorld, outcome: RunOutcome): StepRecord[] {
  return steps(recordOf(world, outcome).evidence.runFolder);
}

/** A child that takes Codex's place and runs one script. The last argument is the one Codex reads its prompt by. */
function codexChild(script: string): CommandBuilder {
  const file = join(tempDir(), 'child.cjs');
  writeFileSync(file, `const say = (event) => process.stdout.write(JSON.stringify(event) + '\\n');\n${script}`);
  return () => ({ command: process.execPath, args: [file, '-'] });
}

/** The model of each kind that has no default, as it follows the kind in a `runtime` line. */
const MODEL_FIELD: Record<string, string> = {
  'cli-mistral-vibe': ', model: deepseek-flash',
  'cli-opencode': ', model: opencode-go/deepseek-v4.1-flash',
  'cli-pi': ', model: opencode-go/deepseek-v4.1-flash',
};

function codexBot(id: string, extra = ''): string {
  return `---\nid: ${id}\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\n${extra}---\nReport on the notes folder.\n`;
}

const command = (output: string): string => `say(${JSON.stringify({ type: 'item.completed', item: { id: 'item_1', type: 'command_execution', command: 'cat notes.txt', aggregated_output: output, exit_code: 0, status: 'completed' } })});`;
const message = (text: string): string => `say(${JSON.stringify({ type: 'item.completed', item: { id: 'item_2', type: 'agent_message', text } })});`;
/** The last message of a turn that came to its end, which is what makes it the answer. */
const answer = (text: string): string => `${message(text)}say({ type: 'turn.completed', usage: {} });`;

/**
 * A child whose log keeps the recorder busy for much longer than a run waits for it. Every small value of an object
 * is cleaned by itself, so one such line takes about a second. The log stays small, because a run also reads all of it.
 * The child then works on until it is ended, unless `then` says what it does instead.
 */
function slowChild(then = 'setTimeout(() => {}, 60000);'): CommandBuilder {
  return codexChild(`
      const input = Object.fromEntries(Array.from({ length: 60000 }, (_, index) => ['k' + index, 'v']));
      const slow = { type: 'item.completed', item: { id: 'item_1', type: 'mcp_tool_call', server: 's', tool: 't', arguments: input, status: 'completed' } };
      for (let count = 0; count < 12; count += 1) say(slow);
      require('node:fs').writeFileSync(process.env.HOME + '/printed', '');
      ${then}`);
}

/** Stop a run whose recorder is far behind, and tell how long the whole run took to end. */
async function stopSlowRun(world: BotWorld): Promise<{ outcome: RunOutcome; ms: number }> {
  rmSync(join(world.home, 'printed'), { force: true });
  const running = runBot(world.input('manual-ok', { buildCommand: slowChild(), controlPollMs: 50 }));
  await waitFor(() => existsSync(join(world.home, 'printed')));
  const asked = Date.now();
  expect(requestStop({ stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok', by: 'ada' }).ok).toBe(true);
  return { outcome: await running, ms: Date.now() - asked };
}

/** When the child of a run was gone, by the receipt its dispatch wrote. */
function childEnd(world: BotWorld, runId: string): number {
  const receipt = filesUnder(world.stateRoot).find((path) => path.includes(runId) && path.endsWith('.completion.json'));
  return Date.parse((JSON.parse(readFileSync(receipt as string, 'utf8')) as { issuedAt: string }).issuedAt);
}

/** How long after a moment a run gave up on its recorder. Not a number when it never did. */
function recorderWait(recorded: StepRecord[], from: number): number {
  return Date.parse(recorded.find((step) => step.why === 'recorder-behind')?.at ?? '') - from;
}

/** Start a run in a process of its own, which can be signalled. The child takes Codex's place by name. */
function startSignalled(world: BotWorld, child: CommandBuilder): { cli: ReturnType<typeof startCli>; exited: Promise<unknown> } {
  const bin = tempDir();
  const { command: node, args } = child({} as never);
  writeFileSync(join(bin, 'codex'), `#!/bin/sh\nexec '${node}' '${args[0]}' "$@"\n`, { mode: 0o755 });
  world.env.PATH = `${bin}:${world.env.PATH}`;
  const cli = startCli(world, ['run', 'manual-ok']);
  return { cli, exited: new Promise((done) => cli.once('exit', (_code, signal) => done(signal))) };
}

describe('recording the steps of a run', () => {
  it('records the steps of a Codex run from its first record to its end', async () => {
    const world = botWorld();
    const outcome = await runBot(world.input('manual-ok'));
    expect(outcome).toMatchObject({ kind: 'completed', answer: 'stub done\n' });
    const recorded = stepsOf(world, outcome);
    expect(recorded[0]).toMatchObject({ v: 1, type: 'run', runId: outcome.runId, runtime: 'cli-codex' });
    expect(recorded[1]).toMatchObject({ type: 'task', text: expect.stringContaining('Tidy the notes folder.') });
    expect(recorded.find((step) => step.type === 'say')?.text).toBe('stub done\n');
    expect(recorded.at(-1)).toMatchObject({ type: 'end', outcome: 'completed' });
    const record = recordOf(world, outcome);
    expect(record.outputFormat).toBe('codex-json');
    expect(record.contentScan).toMatchObject({ status: 'scanned', results: 0 });
    expect(readRunAnswer(world.stateRoot, record, world.env)).toBe('stub done\n');
  });

  it('shows the changes of a run with a tree of its own', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir() });
    writeBot(world, 'changer', codexBot('changer').replace('isolation: shared', 'isolation: worktree'));
    commitAll(world.checkoutRoot);
    const edit = { type: 'item.completed', item: { id: 'item_1', type: 'file_change', status: 'completed', changes: [{ path: 'made.txt', kind: 'add' }] } };
    const outcome = await runBot(world.input('changer', { buildCommand: codexChild(`require('node:fs').writeFileSync('made.txt', 'hello\\n'); say(${JSON.stringify(edit)}); ${answer('done')}`) }));
    expect(outcome.kind).toBe('completed');
    const files = stepsOf(world, outcome).find((step) => step.type === 'tool')?.files;
    expect(files).toEqual([{ path: 'made.txt', change: 'add', patch: expect.stringMatching(/^# all changes so far\n@@ -0,0 \+1 @@\n\+hello/) }]);
  });

  it('still parks a run whose answer asks a question', async () => {
    const world = botWorld();
    const outcome = await runBot(world.input('needs-decision'));
    expect(outcome.kind).toBe('awaiting-decision');
    const item = readNeedsYouItem(world.stateRoot, IDENTITY, outcome.runId as string);
    if (!item.ok) throw new Error(item.reason);
    expect(item.value).toMatchObject({ question: expect.stringContaining('Merge the fix branch or open a PR?'), options: ['merge', 'open a PR'] });
    expect(stepsOf(world, outcome).at(-1)).toMatchObject({ type: 'end', outcome: 'awaiting-decision' });
  });

  it('ends the file last when the end-of-run scan has put a cleaned copy in its place', async () => {
    const world = botWorld();
    ensureIdentityState(world.stateRoot, IDENTITY);
    // The recorder never cleans the fixed words of its own records, so only the scan finds this value there.
    const value = 'codex exec --json';
    const stored = setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'demo', value, store: 'file', setBy: 'ada' });
    if (!stored.ok) throw new Error(stored.reason);
    const inode = join(tempDir(), 'inode');
    const child = codexChild(`
      const path = require('node:path');
      const folder = path.dirname(process.argv[process.argv.indexOf('-o') + 1]);
      require('node:fs').writeFileSync(${JSON.stringify(inode)}, String(require('node:fs').statSync(path.join(folder, 'events.jsonl')).ino));
      ${command(`ran ${value}`)}${answer('done')}`);
    const outcome = await runBot(world.input('manual-ok', { buildCommand: child }));
    expect(outcome.kind).toBe('completed');
    const { runFolder } = recordOf(world, outcome).evidence;
    const replaced = statSync(join(runFolder, 'events.jsonl'));
    expect(String(replaced.ino)).not.toBe(readFileSync(inode, 'utf8'));
    expect(replaced.mode & 0o777).toBe(0o600);
    const recorded = steps(runFolder);
    expect(recorded[0]?.source).toBe('[redacted: demo]');
    expect(recorded.find((step) => step.type === 'tool')?.output).toBe('ran [redacted: demo]');
    expect(recorded.at(-1)).toMatchObject({ type: 'end', outcome: 'completed' });
  });

  it('fails a run whose answer nobody can read, by name', async () => {
    const world = botWorld();
    const outcome = await runBot(world.input('manual-ok', { buildCommand: codexChild(command('one\ntwo')) }));
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'answer-unreadable' });
    expect(recordOf(world, outcome).exit).toMatchObject({ reason: 'answer-unreadable', refusal: null });
    expect(stepsOf(world, outcome).at(-1)).toMatchObject({ type: 'end', outcome: 'failed', reason: 'answer-unreadable' });
  });

  it('keeps the record another closer wrote while it was still closing', async () => {
    const world = botWorld();
    let standing = '';
    const outcome = await runBot(world.input('manual-ok', {
      // A signalled run is closed from outside when its own flow takes too long, and the flow may still go on after that.
      beforeResultEvent: async () => {
        const [file] = filesUnder(world.skilledTree).filter((path) => path.endsWith('/events.jsonl'));
        standing = recordFile(world.stateRoot, IDENTITY, basename(dirname(file as string)));
        mkdirSync(dirname(standing), { recursive: true });
        writeFileSync(standing, '{"closedBy":"the signal handler"}');
      },
    }));
    expect(outcome.recordPath).toBe(standing);
    expect(readFileSync(standing, 'utf8')).toBe('{"closedBy":"the signal handler"}');
  });

  it('takes no message of a turn that was cut off for a question', async () => {
    const world = botWorld();
    const crashed = codexChild(`${message('[NEEDS-DECISION] Keep the file?')} process.exitCode = 1;`);
    const outcome = await runBot(world.input('manual-ok', { buildCommand: crashed }));
    expect(outcome.kind).toBe('failed');
    expect(stepsOf(world, outcome).at(-1)).toMatchObject({ type: 'end', outcome: 'failed' });
  });

  it('starts the child as it always did when the repository or the bot switches steps off', async () => {
    const world = botWorld();
    writeBot(world, 'switched', codexBot('switched'));
    const args = (outcome: RunOutcome): string[] => (stubReceipt(world, outcome.runId as string) as unknown as { argv: string[] }).argv;
    const on = await runBot(world.input('switched'));
    const answerPath = join(recordOf(world, on).evidence.runFolder, 'final-answer.txt');
    const withSteps = args(on);
    const added = withSteps.indexOf('--json');
    expect(withSteps.slice(added)).toEqual(['--json', '-o', answerPath, '-c', 'model_reasoning_summary=auto', '-']);

    for (const where of ['repository', 'bot']) {
      writeConfig(world.checkoutRoot, { identity: IDENTITY, ...(where === 'repository' && { live_steps: false }) });
      writeBot(world, 'switched', codexBot('switched', where === 'bot' ? 'live_steps: false\n' : ''));
      const off = await runBot(world.input('switched'));
      expect(off).toMatchObject({ kind: 'completed', answer: 'stub done\n' });
      expect(args(off)).toEqual([...withSteps.slice(0, added), '-']);
      const record = recordOf(world, off);
      expect(existsSync(join(record.evidence.runFolder, 'events.jsonl'))).toBe(false);
      expect(record).not.toHaveProperty('outputFormat');
    }
  });

  it('ends on a stop in time while its recorder cleans a slow text', async () => {
    const world = botWorld();
    let recorded: StepRecord[] = [];
    let waited = Number.POSITIVE_INFINITY;
    // Only the wait for the recorder is measured, because the rest of a stop takes as long as the computer is busy.
    // A thread that got no core for a moment is late once, a recorder without its limit is late every time.
    for (let count = 0; count < 3 && waited >= 1500; count += 1) {
      const { outcome } = await stopSlowRun(world);
      expect(outcome).toMatchObject({ kind: 'failed', reason: 'stopped-by-operator' });
      recorded = stepsOf(world, outcome);
      waited = recorderWait(recorded, childEnd(world, outcome.runId as string));
    }
    expect(waited).toBeLessThan(1500);
    expect(recorded.at(-2)).toMatchObject({ type: 'gap', why: 'recorder-behind' });
    expect(recorded.at(-1)).toMatchObject({ type: 'end', outcome: 'failed', reason: 'stopped-by-operator' });
  });

  stressIt('ends on a stop about as fast with its steps as without them', async () => {
    const plain = botWorld();
    writeConfig(plain.checkoutRoot, { identity: IDENTITY, live_steps: false });
    const slow = await stopSlowRun(botWorld());
    const usual = await stopSlowRun(plain);
    expect(slow.ms).toBeLessThan(usual.ms + 2000);
  });

  it('keeps the tokens made for one run out of its steps', async () => {
    const world = botWorld();
    writeConfig(world.checkoutRoot, { identity: IDENTITY, egress: { enforce: true, allow: ['127.0.0.1'] } });
    writeBot(world, 'routed', codexBot('routed', 'metered: true\ngateway: true\n').replace('{kind: cli-codex}', '{kind: cli-codex, model: gpt-6-sol}'));
    approveBots(world);
    const gateway = await startGateway({ stateRoot: world.stateRoot, identity: IDENTITY, keys: { openai: 'invented-upstream-key-0001' }, port: 0 });
    if (!gateway.ok) throw new Error(gateway.reason);
    try {
      const child = codexChild(`
        const printed = [process.env.OPENAI_API_KEY, new URL(process.env.HTTPS_PROXY).password].join(' ');
        say({ type: 'item.completed', item: { id: 'item_1', type: 'command_execution', command: 'env', aggregated_output: printed, exit_code: 0, status: 'completed' } });
        ${answer('done')}`);
      const outcome = await runBot(world.input('routed', { buildCommand: child }));
      expect(outcome.kind).toBe('completed');
      expect(stepsOf(world, outcome).find((step) => step.type === 'tool')?.output).toBe('[redacted: gateway-run-token] [redacted: egress-run-token]');
    } finally {
      await gateway.value.close();
    }
  });

  it('does not take one harmless warning, repeated, for a run that is stuck', async () => {
    const world = botWorld();
    writeBot(world, 'warned', codexBot('warned', 'sandbox: read-only\nstuck_repeats: 3\n'));
    // The child works on after its warnings, so the runner reads them while it could still end the run.
    const child = codexChild(`
      for (const id of ['item_1', 'item_2', 'item_3']) say({ type: 'item.completed', item: { id, type: 'error', message: 'the model list could not be refreshed' } });
      setTimeout(() => { ${answer('done')} }, 1000);`);
    expect(await runBot(world.input('warned', { buildCommand: child, controlPollMs: 50 }))).toMatchObject({ kind: 'completed', answer: 'done' });
  });

  it('counts no piece of an answer against the output ceiling and keeps none in the saved log', async () => {
    const world = botWorld();
    const bot = (extra: string): string => codexBot('pieces', `sandbox: read-only\nmax_output_mib: 1\n${extra}`).replace('cli-codex', 'cli-claude-code');
    const recordedPiece = join(tempDir(), 'recorded-piece');
    // The child works on after its pieces until the test has seen one recorded, however long that takes here.
    const child = codexChild(`
      const block = { type: 'text', text: 'The notes are tidy.' };
      say({ type: 'stream_event', event: { type: 'message_start', message: { id: 'msg_1' } } });
      say({ type: 'stream_event', event: { type: 'content_block_start', index: 0, content_block: { type: 'text' } } });
      say({ type: 'stream_event', event: { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'The notes ' } } });
      for (let count = 0; count < 300; count += 1) say({ type: 'stream_event', event: { type: 'ping', filler: 'x'.repeat(5000) } });
      const waiting = setInterval(() => {
        if (!require('node:fs').existsSync(${JSON.stringify(recordedPiece)})) return;
        clearInterval(waiting);
        say({ type: 'assistant', session_id: 's1', uuid: 'u1', message: { id: 'msg_1', content: [block] } });
        say({ type: 'result', session_id: 's1', subtype: 'success', is_error: false, result: 'The notes are tidy.' });
      }, 50);`);
    writeBot(world, 'pieces', bot(''));
    const running = runBot(world.input('pieces', { buildCommand: child, controlPollMs: 50 }));
    await waitFor(() => filesUnder(world.skilledTree).some((path) => path.endsWith('/events.jsonl') && readFileSync(path, 'utf8').includes('"add":')), 60_000);
    // Longer than many looks at the log, so a piece that counts would have ended the run by now.
    await new Promise((done) => setTimeout(done, 1000));
    writeFileSync(recordedPiece, '');
    const outcome = await running;
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'completed', answer: 'The notes are tidy.' });
    const record = recordOf(world, outcome);
    const log = readFileSync(join(record.evidence.runFolder, 'stdout.log'), 'utf8');
    expect(log).not.toContain('stream_event');
    expect(log.trimEnd().split('\n')).toHaveLength(2);
    expect(readRunAnswer(world.stateRoot, record, world.env)).toBe('The notes are tidy.');
    expect(stepsOf(world, outcome).filter((step) => step.type === 'say')).toMatchObject([{ id: 'msg_1:0', add: 'The notes' }, { id: 'msg_1:0', text: 'The notes are tidy.' }]);

    // Nobody asked for pieces here, so whatever the child prints counts, and the run ends while the child still waits.
    rmSync(recordedPiece);
    writeBot(world, 'pieces', bot('live_steps: false\n'));
    expect(await runBot(world.input('pieces', { buildCommand: child, controlPollMs: 50 }))).toMatchObject({ kind: 'failed', reason: 'output-capped' });
  });

  it.each<[string, string, string[], string[], string[]?]>([
    ['cli-claude-code', 'claude', ['-p', '--output-format', 'stream-json', '--verbose'], ['--settings', '{"showThinkingSummaries":true}', '--include-partial-messages']],
    // A read-only Pi run stays open for messages, so its prompt goes in as a command and not as an argument.
    ['cli-pi', 'pi', ['-p', 'PROMPT'], ['--mode', 'rpc'], []],
    ['cli-mistral-vibe', 'vibe', ['--prompt-file', 'prompt.md'], ['--output', 'streaming']],
    ['cli-opencode', 'opencode', ['run', '--format', 'json', 'PROMPT'], ['--thinking']],
  ])('starts %s with its own arguments alone when the steps are off', async (kind: string, name: string, own: string[], more: string[], kept: string[] = own) => {
    const world = botWorld();
    const seen = join(tempDir(), 'args.json');
    const command = join(tempDir(), name);
    writeFileSync(command, `#!${process.execPath}\nrequire('node:fs').writeFileSync(${JSON.stringify(seen)}, JSON.stringify(process.argv.slice(2)));\n`, { mode: 0o755 });
    /** The arguments the child got, without the session its kind may be given. */
    const argsWith = async (extra: string): Promise<string[]> => {
      writeBot(world, 'plain', codexBot('plain', `sandbox: read-only\n${extra}`).replace('cli-codex', `${kind}${MODEL_FIELD[kind] ?? ''}`));
      await runBot(world.input('plain', { buildCommand: () => ({ command, args: [...own] }) }));
      const args = JSON.parse(readFileSync(seen, 'utf8')) as string[];
      const session = args.indexOf('--session-id');
      return session === -1 ? args : args.filter((_, index) => index !== session && index !== session + 1);
    };
    expect(await argsWith('live_steps: false\n')).toEqual(own);
    const shown = await argsWith('');
    expect(shown.filter((arg) => more.includes(arg))).toEqual(more);
    expect(shown.filter((arg) => !more.includes(arg))).toEqual(kept);
  });

  it('sends no step to a channel and puts none in the next prompt', async () => {
    const world = botWorld();
    const mark = 'ONLY-IN-A-TOOL-RESULT-7f3a';
    writeBot(world, 'told', codexBot('told', 'delivery: {targets: [desktop:team]}\n'));
    const messages: DeliveryMessage[] = [];
    const senders = {
      desktop: (message: DeliveryMessage) => {
        messages.push(message);
        return { outcome: 'attempted' as const, evidence: null };
      },
    };
    const outcome = await runBot(world.input('told', { senders, buildCommand: codexChild(command(mark) + answer('[NEEDS-DECISION] Keep the file?')) }));
    expect(outcome.kind).toBe('awaiting-decision');
    expect(JSON.stringify(stepsOf(world, outcome))).toContain(mark);
    expect(messages).toHaveLength(1);
    expect(JSON.stringify(messages)).toContain('Keep the file?');
    expect(JSON.stringify(messages)).not.toContain(mark);
    const item = readNeedsYouItem(world.stateRoot, IDENTITY, outcome.runId as string);
    if (!item.ok) throw new Error(item.reason);
    const next = buildResumedPrompt({ ...item.value, answer: { text: 'yes', by: 'ada', answeredAt: new Date().toISOString() } });
    if (!next.ok) throw new Error(next.reason);
    expect(next.value).toContain('Keep the file?');
    expect(next.value).not.toContain(mark);
  });

  it('leaves the same run record when its recorder breaks', async () => {
    const world = botWorld();
    const plain = await runBot(world.input('manual-ok'));
    control.breaksWorker = true;
    const broken = await runBot(world.input('manual-ok'));
    expect(stepsOf(world, broken).map((step) => step.why ?? step.type)).toEqual(['run', 'task', 'recorder-stopped', 'end']);
    /** The record without what differs between any two runs: ids, times and the lease's own nonce. */
    const same = (outcome: RunOutcome): unknown => {
      const text = JSON.stringify(recordOf(world, outcome)).replaceAll(outcome.runId as string, 'RUN');
      return JSON.parse(text.replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, 'TIME'), (key, value: unknown) => (['elapsedMinutes', 'leaseNonce', 'harnessSession'].includes(key) ? null : value));
    };
    expect(same(broken)).toEqual(same(plain));
    expect(broken).toMatchObject({ kind: 'completed', answer: 'stub done\n' });
  });

  it('counts the cost Codex reports and still names a provider outage', async () => {
    const world = botWorld();
    writeBot(world, 'priced', codexBot('priced').replace('{kind: cli-codex}', '{kind: cli-codex, model: gpt-6-luna}'));
    const priced = await runBot(world.input('priced'));
    const { measured } = recordOf(world, priced).budget;
    expect(measured.costUsd).toBeGreaterThan(0);
    expect(measured).toMatchObject({ pricingModel: 'gpt-6-luna' });

    const outage = codexChild("say({ type: 'turn.failed', error: { message: '429 Too Many Requests: rate limit reached' } }); process.exitCode = 1;");
    const refused = await runBot(world.input('priced', { buildCommand: outage }));
    expect(refused).toMatchObject({ kind: 'failed', reason: 'provider-unavailable' });
    expect(stepsOf(world, refused).at(-1)).toMatchObject({ type: 'end', reason: 'provider-unavailable' });

    // Without the bot's own word for it, a paid key refuses the run after its steps file was made.
    world.env.OPENAI_API_KEY = 'sk-fake-steps-0001';
    const unpaid = await runBot(world.input('priced'));
    expect(unpaid).toMatchObject({ kind: 'refused', cause: 'metered-key-in-run' });
    expect(stepsOf(world, unpaid).at(-1)).toMatchObject({ type: 'end', outcome: 'refused', reason: 'metered-key-in-run' });
  });

  it('reads the answer of a Codex run recorded before its output was JSON', async () => {
    const world = botWorld();
    const outcome = await runBot(world.input('manual-ok'));
    const { outputFormat, ...old } = recordOf(world, outcome);
    expect(outputFormat).toBe('codex-json');
    expect(validateRunRecord(old).ok).toBe(true);
    const log = 'An answer in plain text.\n{"type":"item.completed"}\n';
    writeFileSync(join(old.evidence.runFolder, 'stdout.log'), log);
    expect(readRunAnswer(world.stateRoot, old, world.env)).toBe(log);
  });

  // Both cases take the best of three tries, for the reason the slow text case above gives.
  it('closes a signalled run itself while its recorder is still behind', async () => {
    let waited = Number.POSITIVE_INFINITY;
    for (let count = 0; count < 3 && !(waited < 1500); count += 1) {
      const world = botWorld();
      const { cli, exited } = startSignalled(world, slowChild());
      await waitFor(() => existsSync(join(world.home, 'printed')));
      cli.kill('SIGTERM');
      expect(await exited).toBe('SIGTERM');

      const [file] = filesUnder(world.skilledTree).filter((path) => path.endsWith('/events.jsonl'));
      const folder = dirname(file as string);
      const recorded = steps(folder);
      expect(recorded.at(-1)).toMatchObject({ type: 'end', outcome: 'failed', reason: 'runner-killed' });
      // The handler closes a run by itself two seconds after its child is gone, so the recorder must be done well before that.
      waited = recorderWait(recorded, childEnd(world, basename(folder)));
    }
    expect(waited).toBeLessThan(1500);
  });

  it('keeps the outcome of a finished child when a signal comes while its recorder still reads', async () => {
    let waited = Number.POSITIVE_INFINITY;
    for (let count = 0; count < 3 && !(waited < 1500); count += 1) {
      const world = botWorld();
      const { cli, exited } = startSignalled(world, slowChild(answer('done')));
      // The child is gone by then, so only the recorder keeps the run from closing.
      await waitFor(() => filesUnder(world.stateRoot).some((path) => path.endsWith('.completion.json')));
      const signalled = Date.now();
      cli.kill('SIGTERM');
      expect(await exited).toBe('SIGTERM');

      const [file] = filesUnder(world.skilledTree).filter((path) => path.endsWith('/events.jsonl'));
      const folder = dirname(file as string);
      const recorded = steps(folder);
      expect(recorded.at(-1)).toMatchObject({ type: 'end', outcome: 'completed' });
      const read = readRunRecord(world.stateRoot, IDENTITY, basename(folder));
      if (!read.ok) throw new Error(read.reason);
      expect(read.value.record.exit.reason).toBe('converged');
      // A process that was told to end does not wait the full time for its steps.
      waited = recorderWait(recorded, signalled);
    }
    expect(waited).toBeLessThan(1500);
  });
});
