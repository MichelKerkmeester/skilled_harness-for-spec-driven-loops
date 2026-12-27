// ───────────────────────────────────────────────────────────────────
// MODULE: Steer Tests
// ───────────────────────────────────────────────────────────────────
//
// A message to a Pi run in flight. The dispatch cases run a stand-in Pi
// program that reads stdin commands and prints RPC lines. The runner cases
// tie the steer file beside the lease to the delivered acknowledgment and to
// the fallback request queued for the next run. No case calls a model.

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { parseExecutorConfig } from '../../../system-deep-loop/runtime/lib/deep-loop/executor-config.js';
import { acquireLoopLock } from '../../../system-deep-loop/runtime/lib/deep-loop/loop-lock.js';
import { appendMessage, conversationFile, prepareHumanMessage, readConversation, renderDispatchBlock } from '../lib/conversation.js';
import { dispatchHeadless, runAnswerText } from '../lib/dispatch.js';
import { claimRequest, enqueueRequest, finishRequest, queueFolders } from '../lib/request-queue.js';
import { buildRequest } from '../lib/request-record.js';
import { appendSteerRequest, liveRunFiles, pendingSteerCount, readSteerAcks, readSteerLinesFrom, requestStop, selectSteerRun, STEER_PENDING_CAP, steerFile } from '../lib/run-control.js';
import { runBot } from '../lib/runner.js';
import { isPiSettledLine, piPromptCommand, piSteerCommand, readPiFinal, readPiRpcEvent, withPiRpcArgs } from '../lib/run-steps.js';
import { setSecret } from '../lib/secrets.js';
import { ensureIdentityState, identityStatePaths } from '../lib/state-root.js';
import { entries, queueOf } from './queue-support.js';
import { botWorld, deadPid, IDENTITY, waitFor, writeBot } from './runner-support.js';
import { cleanupTemp, tempDir, TEST_MARKER_ENV } from './support.js';

import type { SteerHolder } from '../lib/dispatch.js';
import type { CommandBuilder } from '../lib/dispatch.js';
import type { BotWorld } from './runner-support.js';

afterEach(cleanupTemp);

/** Write a stand-in Pi program with the named behaviour. It records its argv and every stdin line in its cwd. */
function piStandin(behavior: string): string {
  const file = join(tempDir('steer-pi-'), 'pi-standin.cjs');
  const body = [
    "const fs = require('node:fs');",
    `const behavior = ${JSON.stringify(behavior)};`,
    "fs.writeFileSync('argv.json', JSON.stringify(process.argv.slice(2)));",
    "fs.writeFileSync('pid', String(process.pid));",
    "const print = (event) => process.stdout.write(JSON.stringify(event) + '\\n');",
    "const respond = (id, command) => print({ id, type: 'response', command, success: true });",
    "const userStart = (text) => print({ type: 'message_start', message: { role: 'user', content: [{ type: 'text', text }] } });",
    "const assistant = (text, fields) => { const message = { role: 'assistant', content: [{ type: 'text', text }], stopReason: 'stop', ...(fields || {}) }; print({ type: 'message_start', message }); print({ type: 'message_end', message }); };",
    "const settleWith = (text, fields) => { assistant(text, fields); print({ type: 'agent_settled' }); };",
    'let promptText = \'\';',
    'let timer = null;',
    'const onSteer = (cmd) => {',
    "  if (timer !== null && behavior !== 'settle-after-delay') { clearTimeout(timer); timer = null; }",
    "  if (behavior === 'initial-id-steer-refused') print({ id: cmd.id, type: 'response', command: cmd.type, success: false, error: 'steer refused' });",
    "  else respond(cmd.id, cmd.type);",
    "  if (behavior === 'delayed-first-user') { userStart(promptText); userStart(cmd.message); settleWith(cmd.message); }",
    "  else if (behavior === 'steer-then-error') { userStart(cmd.message); settleWith('', { stopReason: 'error', errorMessage: 'the model returned nonsense' }); }",
    "  else if (behavior === 'settle-after-delay') { /* the line is recorded and never taken in */ }",
    "  else if (behavior === 'steer-no-settle') { userStart(cmd.message); }",
    "  else if (behavior === 'initial-id-steer-refused') { timer = setTimeout(() => settleWith('kept going'), 300); }",
    '  else { userStart(cmd.message); settleWith(cmd.message); }',
    '};',
    "let buffer = '';",
    "process.stdin.setEncoding('utf8');",
    "process.stdin.on('data', (chunk) => {",
    '  buffer += chunk;',
    '  let at;',
    "  while ((at = buffer.indexOf('\\n')) >= 0) {",
    '    const line = buffer.slice(0, at); buffer = buffer.slice(at + 1);',
    '    if (!line.trim()) continue;',
    "    fs.appendFileSync('stdin.jsonl', line + '\\n');",
    '    let cmd;',
    '    try { cmd = JSON.parse(line); } catch { continue; }',
    "    if (cmd.type === 'prompt') {",
    '      promptText = cmd.message;',
    "      fs.writeFileSync('ready', '1');",
    "      if (behavior === 'refused') { print({ id: cmd.id, type: 'response', command: 'prompt', success: false, error: 'no model is set' }); continue; }",
    "      if (behavior === 'handled') { print({ id: cmd.id, type: 'response', command: 'prompt', success: true, data: { disposition: 'handled' } }); continue; }",
    "      respond(cmd.id, 'prompt');",
    "      if (behavior === 'dialog') { print({ type: 'extension_ui_request', id: 'ask-1', method: 'confirm', title: 'Go on?' }); continue; }",
    "      if (behavior === 'immediate') { userStart(promptText); settleWith('first answer'); }",
    "      else if (behavior === 'never-settle') { userStart(promptText); assistant('working'); }",
    "      else if (behavior === 'error-last') { userStart(promptText); settleWith('', { stopReason: 'error', errorMessage: 'the model returned nonsense' }); }",
    "      else if (behavior === 'settle-after-delay') { userStart(promptText); assistant('looking'); timer = setTimeout(() => settleWith('first answer'), 1200); }",
    "      else if (behavior === 'wait-then-settle') { userStart(promptText); assistant('looking'); timer = setTimeout(() => settleWith('first answer'), 1500); }",
    "      else if (behavior === 'late-equal-initial') { assistant('looking'); }",
    "      else if (behavior === 'wait-steer' || behavior === 'steer-then-error' || behavior === 'steer-no-settle' || behavior === 'initial-id-steer-refused') { userStart(promptText); assistant('looking'); }",
    '    }',
    "    else if (cmd.type === 'extension_ui_response') { userStart(promptText); settleWith(cmd.cancelled ? 'turned down' : 'taken'); }",
    "    else if (cmd.type === 'steer' || cmd.type === 'follow_up') onSteer(cmd);",
    '  }',
    '});',
    "process.stdin.on('end', () => { if (timer !== null) clearTimeout(timer); process.exit(0); });",
  ].join('\n');
  writeFileSync(file, `#!${process.execPath}\n${body}\n`, { mode: 0o755 });
  return file;
}

/** The stdin lines a stand-in recorded in a folder, parsed. */
function stdinLines(folder: string): Array<Record<string, unknown>> {
  const path = join(folder, 'stdin.jsonl');
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8').trimEnd().split('\n').filter(Boolean).map((line) => JSON.parse(line) as Record<string, unknown>);
}

describe('the Pi RPC line helpers and argument rewrite', () => {
  it('rewrites the print shape to one rpc mode pair and moves the prompt to stdin', () => {
    const built = { command: 'pi', args: ['-p', '--offline', '--model', 'sel', '--tools', 'read', '--session-id', 'sess-1', '--mode', 'json', 'Work.'], input: '' };
    const rewritten = withPiRpcArgs(built, 'Work.');
    expect(rewritten.rpc).toBe(true);
    expect(rewritten.built.args).toEqual(['--offline', '--model', 'sel', '--tools', 'read', '--session-id', 'sess-1', '--mode', 'rpc']);
    expect(JSON.parse(rewritten.built.input ?? '')).toEqual({ id: 'initial-prompt', type: 'prompt', message: 'Work.' });
  });

  it('leaves every other shape unchanged', () => {
    for (const args of [['-p', '--mode', 'text', 'Work.'], ['--model', 'sel', '--mode', 'json', 'Work.'], ['-p', '--mode', 'json', '--mode', 'text', 'Work.'], ['-p', 'Work.']]) {
      const built = { command: 'pi', args: [...args], input: '' };
      expect(withPiRpcArgs(built, 'Work.')).toEqual({ built, rpc: false });
    }
  });

  it('builds the prompt and steer commands and reads response lines and user starts', () => {
    expect(JSON.parse(piPromptCommand('hi', 'c1'))).toEqual({ id: 'c1', type: 'prompt', message: 'hi' });
    expect(JSON.parse(piSteerCommand('now', 'c2', 'steer'))).toEqual({ id: 'c2', type: 'steer', message: 'now' });
    expect(JSON.parse(piSteerCommand('later', 'c3', 'followUp'))).toEqual({ id: 'c3', type: 'follow_up', message: 'later' });
    const response = JSON.stringify({ id: 'c2', type: 'response', command: 'steer', success: true });
    expect(readPiRpcEvent(response)).toMatchObject({ type: 'response', commandId: 'c2', command: 'steer', refusal: null, isHandled: false, userText: null });
    const refused = JSON.stringify({ id: 'c1', type: 'response', command: 'prompt', success: false, error: 'no model' });
    expect(readPiRpcEvent(refused)).toMatchObject({ commandId: 'c1', command: 'prompt', refusal: 'no model' });
    const dialog = (method: string) => readPiRpcEvent(JSON.stringify({ type: 'extension_ui_request', id: 'd1', method }))?.dialogId;
    expect(dialog('confirm')).toBe('d1');
    expect(dialog('notify')).toBeNull();
    const start = JSON.stringify({ type: 'message_start', message: { role: 'user', content: [{ type: 'text', text: 'now' }] } });
    expect(readPiRpcEvent(start)).toMatchObject({ type: 'message_start', commandId: null, command: null, dialogId: null, userText: 'now' });
    expect(isPiSettledLine(JSON.stringify({ type: 'agent_settled' }))).toBe(true);
    expect(isPiSettledLine('plain text')).toBe(false);
    expect(readPiRpcEvent('plain text')).toBeNull();
  });

  it('keeps the last assistant answer when response lines and a settled line sit between answers', () => {
    const line = (event: Record<string, unknown>) => JSON.stringify(event);
    const answer = (text: string) => line({ type: 'message_end', message: { role: 'assistant', content: [{ type: 'text', text }], stopReason: 'stop' } });
    const output = [
      answer('first'),
      line({ id: 'initial-prompt', type: 'response', command: 'prompt', success: true }),
      line({ id: 'msg-1', type: 'response', command: 'steer', success: true }),
      line({ type: 'agent_settled' }),
      answer('last'),
      line({ id: 'initial-prompt', type: 'response', command: 'steer', success: false, error: 'a steer was refused' }),
      '',
    ].join('\n');
    expect(readPiFinal(output)).toEqual({ answer: 'last', failure: null });
  });
});

/** Plant live leases for one bot in a world, each owned by this test process. */
function plantLeases(world: BotWorld, botId: string, runIds: string[]): Array<{ runId: string; leasePath: string }> {
  const leases = identityStatePaths(world.stateRoot, IDENTITY).leases;
  mkdirSync(leases, { recursive: true });
  return runIds.map((runId) => {
    const leasePath = join(leases, `${botId}-${runId}.lock`);
    writeFileSync(leasePath, '{}');
    writeFileSync(`${leasePath}.run.json`, JSON.stringify({ ownerPid: process.pid, seed: { botId, runId } }));
    return { runId, leasePath };
  });
}

describe('steer selection and the steer files', () => {
  it('selects the one live run, refuses several without a name and names the missing one', () => {
    const world = botWorld();
    const base = { stateRoot: world.stateRoot, identity: IDENTITY, botId: 'manual-ok' };
    expect(selectSteerRun(base)).toMatchObject({ ok: false, reason: 'no-live-run' });
    plantLeases(world, 'manual-ok', ['run-a']);
    expect(selectSteerRun(base)).toMatchObject({ ok: true, value: { runId: 'run-a' } });
    plantLeases(world, 'manual-ok', ['run-b']);
    const many = selectSteerRun(base);
    expect(many).toMatchObject({ ok: false, reason: 'multiple-live-runs' });
    if (!many.ok) expect(many.detail).toContain('run-a');
    if (!many.ok) expect(many.detail).toContain('run-b');
    expect(selectSteerRun({ ...base, runId: 'run-b' })).toMatchObject({ ok: true, value: { runId: 'run-b' } });
    expect(selectSteerRun({ ...base, runId: 'run-z' })).toMatchObject({ ok: false, reason: 'no-live-run' });
  });

  it('appends steer lines and reads whole lines from an offset, holding a torn last line', () => {
    const world = botWorld();
    const [{ leasePath }] = plantLeases(world, 'manual-ok', ['run-a']);
    const first = appendSteerRequest(leasePath, { runId: 'run-a', messageId: 'msg-1', mode: 'steer', text: 'first steer', conversationId: 'manual-ok' });
    if (!first.ok) throw new Error(first.reason);
    const read1 = readSteerLinesFrom(leasePath, 'run-a', 0);
    expect(read1.lines.map((line) => line.request.messageId)).toEqual(['msg-1']);
    appendFileSync(steerFile(leasePath), '{"runId":"run-a","messageId":"msg-2"');
    const torn = readSteerLinesFrom(leasePath, 'run-a', read1.endOffset);
    expect(torn.lines).toEqual([]);
    expect(torn.endOffset).toBe(read1.endOffset);
    appendFileSync(steerFile(leasePath), ',"mode":"followUp","text":"second","conversationId":"manual-ok","at":"2026-12-26T00:00:00.000Z"}\n');
    const read2 = readSteerLinesFrom(leasePath, 'run-a', torn.endOffset);
    expect(read2.lines.map((line) => [line.request.messageId, line.request.mode])).toEqual([['msg-2', 'followUp']]);
    expect(readSteerLinesFrom(leasePath, 'run-b', 0).lines).toEqual([]);
  });

  it('counts pending lines against the acknowledgments and holds the cap', () => {
    const world = botWorld();
    const [{ leasePath }] = plantLeases(world, 'manual-ok', ['run-a']);
    for (let n = 0; n < STEER_PENDING_CAP; n += 1) {
      const written = appendSteerRequest(leasePath, { runId: 'run-a', messageId: `msg-${n}`, mode: 'steer', text: `text ${n}`, conversationId: 'manual-ok' });
      if (!written.ok) throw new Error(written.reason);
    }
    expect(pendingSteerCount(leasePath, 'run-a')).toBe(STEER_PENDING_CAP);
    expect(readSteerAcks(leasePath)).toEqual([]);
  });

  it('answers duplicate when a fallback already drained and finished is queued again', () => {
    const world = botWorld();
    const input = {
      kind: 'run' as const,
      workflowId: 'piper',
      source: 'chat',
      eventId: 'msg-drained',
      prompt: 'already handled',
      origin: 'conversation named-conv',
      conversationId: 'named-conv',
      target: { identity: IDENTITY, path: world.checkoutRoot },
    };
    const built = buildRequest(input);
    if (!built.ok) throw new Error(built.reason);
    expect(enqueueRequest(world.stateRoot, built.value)).toMatchObject({ ok: true, value: { status: 'enqueued' } });
    const folders = queueFolders(world.stateRoot, IDENTITY);
    const name = `${built.value.id}.json`;
    expect(claimRequest(folders, name).ok).toBe(true);
    expect(finishRequest(folders, name).ok).toBe(true);
    expect(entries(folders.inbox)).toEqual([]);
    expect(entries(folders.done)).toEqual([name]);
    const again = buildRequest(input);
    if (!again.ok) throw new Error(again.reason);
    expect(enqueueRequest(world.stateRoot, again.value)).toMatchObject({ ok: true, value: { status: 'duplicate', path: null } });
    expect(entries(folders.inbox)).toEqual([]);
    expect(entries(folders.done)).toEqual([name]);
  });
});

describe('dispatch of a steered Pi run through a stand-in', () => {
  const RUN_ID = 'steer-dispatch-run';

  /** One dispatch over a stand-in Pi, with its holder captured and its receipt readable. */
  function steerDispatch(behavior: string, extra: { args?: string[]; boundSeconds?: number } = {}) {
    const root = tempDir('steer-dispatch-');
    const cwd = join(root, 'work');
    const home = join(root, 'home');
    for (const folder of [cwd, home]) mkdirSync(folder);
    const stateLogPath = join(root, 'state.jsonl');
    writeFileSync(stateLogPath, '');
    const receiptDir = join(root, 'receipts');
    const command = piStandin(behavior);
    let holder: SteerHolder | null = null;
    let polls = 0;
    const input = {
      executor: parseExecutorConfig({ kind: 'cli-pi', model: 'm-1', sandboxMode: 'read-only', timeoutSeconds: 30 }),
      prompt: 'Do the first thing.',
      cwd,
      runId: RUN_ID,
      parentEnv: { PATH: '/usr/bin:/bin:/usr/sbin:/sbin', HOME: home, TMPDIR: root, ...TEST_MARKER_ENV },
      boundSeconds: extra.boundSeconds ?? 30,
      boundIsBudget: false,
      stateLogPath,
      receiptDir,
      stdoutLogPath: join(root, 'stdout.log'),
      guard: { ancestryCmdlines: [], statePaths: [] },
      buildCommand: (() => ({ command, args: extra.args ?? ['-p', '--offline', '--model', 'sel', '--tools', 'read', 'Do the first thing.'] })) as CommandBuilder,
      liveSteps: { finalAnswerPath: join(root, 'final-answer.txt') },
      steerReady: (next: SteerHolder) => {
        holder = next;
      },
      steerPoll: () => {
        polls += 1;
      },
    };
    return {
      root,
      cwd,
      input,
      holder: () => holder,
      polls: () => polls,
      receiptArgs: () => (JSON.parse(readFileSync(join(receiptDir, `dispatch-${RUN_ID}.intent.json`), 'utf8')) as { facts: { args: string[] } }).facts.args,
    };
  }

  it('carries one rpc mode pair in the receipt and opens stdin with the prompt command', async () => {
    const world = steerDispatch('immediate');
    const outcome = await dispatchHeadless(world.input);
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: true });
    expect(world.receiptArgs()).toEqual(['--offline', '--model', 'sel', '--tools', 'read', '--mode', 'rpc']);
    const lines = stdinLines(world.cwd);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ id: 'initial-prompt', type: 'prompt', message: 'Do the first thing.' });
    expect(runAnswerText('cli-pi', outcome.outputFormat, outcome.stdout, join(world.root, 'final-answer.txt'))).toBe('first answer');
    expect(outcome.deliveredSteers).toEqual([]);
  });

  it('delivers a steer whose user start follows its response, and ends with its answer', async () => {
    const world = steerDispatch('wait-steer');
    const running = dispatchHeadless(world.input);
    await waitFor(() => world.holder() !== null && existsSync(join(world.cwd, 'ready')));
    expect(world.holder()?.write({ messageId: 'msg-1', text: 'steer text 42', mode: 'steer' })).toBe(true);
    const outcome = await running;
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: true });
    expect(outcome.deliveredSteers).toEqual(['msg-1']);
    expect(runAnswerText('cli-pi', outcome.outputFormat, outcome.stdout, join(world.root, 'final-answer.txt'))).toBe('steer text 42');
    const lines = stdinLines(world.cwd);
    expect(lines[1]).toMatchObject({ id: 'msg-1', type: 'steer', message: 'steer text 42' });
  });

  it('sends a follow-up steer with the follow_up command', async () => {
    const world = steerDispatch('wait-steer');
    const running = dispatchHeadless(world.input);
    await waitFor(() => world.holder() !== null && existsSync(join(world.cwd, 'ready')));
    expect(world.holder()?.write({ messageId: 'msg-2', text: 'afterwards please', mode: 'followUp' })).toBe(true);
    const outcome = await running;
    expect(outcome.deliveredSteers).toEqual(['msg-2']);
    expect(stdinLines(world.cwd)[1]).toMatchObject({ id: 'msg-2', type: 'follow_up', message: 'afterwards please' });
  });

  it('does not credit a steer for the late first user start that carries the opening prompt', async () => {
    const world = steerDispatch('delayed-first-user');
    const running = dispatchHeadless(world.input);
    await waitFor(() => world.holder() !== null && existsSync(join(world.cwd, 'ready')));
    expect(world.holder()?.write({ messageId: 'msg-9', text: 'the correction', mode: 'steer' })).toBe(true);
    const outcome = await running;
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: true });
    expect(outcome.deliveredSteers).toEqual(['msg-9']);
    expect(runAnswerText('cli-pi', outcome.outputFormat, outcome.stdout, join(world.root, 'final-answer.txt'))).toBe('the correction');
  });

  it('does not credit a steer for the only late first start carrying its own text', async () => {
    const world = steerDispatch('late-equal-initial');
    const running = dispatchHeadless(world.input);
    await waitFor(() => world.holder() !== null && existsSync(join(world.cwd, 'ready')));
    expect(world.holder()?.write({ messageId: 'msg-equal', text: 'Do the first thing.', mode: 'steer' })).toBe(true);
    const outcome = await running;
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: true });
    expect(outcome.deliveredSteers).toEqual([]);
  });

  it('does not end the run for a refused steer response carrying the initial id', async () => {
    const world = steerDispatch('initial-id-steer-refused');
    const running = dispatchHeadless(world.input);
    await waitFor(() => world.holder() !== null && existsSync(join(world.cwd, 'ready')));
    expect(world.holder()?.write({ messageId: 'initial-prompt', text: 'a stray steer', mode: 'steer' })).toBe(true);
    const outcome = await running;
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: true });
    expect(runAnswerText('cli-pi', outcome.outputFormat, outcome.stdout, join(world.root, 'final-answer.txt'))).toBe('kept going');
    expect(outcome.deliveredSteers).toEqual([]);
  });

  it('records no delivery for a steer the settled run never took in', async () => {
    const world = steerDispatch('settle-after-delay');
    const running = dispatchHeadless(world.input);
    await waitFor(() => world.holder() !== null && existsSync(join(world.cwd, 'ready')));
    expect(world.holder()?.write({ messageId: 'msg-late', text: 'too late now', mode: 'steer' })).toBe(true);
    const outcome = await running;
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: true });
    expect(outcome.deliveredSteers).toEqual([]);
  });

  it('ends at once when the opening prompt starts no work, with the reason of a refusal', async () => {
    const refused = await dispatchHeadless(steerDispatch('refused').input);
    expect(refused).toMatchObject({ clean: false });
    expect(refused.elapsedMs).toBeLessThan(15_000);
    const handled = await dispatchHeadless(steerDispatch('handled').input);
    expect(handled).toMatchObject({ clean: true });
    expect(handled.elapsedMs).toBeLessThan(15_000);
  });

  it('turns down a dialog that nobody can answer', async () => {
    const world = steerDispatch('dialog');
    const outcome = await dispatchHeadless(world.input);
    expect(outcome).toMatchObject({ clean: true });
    expect(runAnswerText('cli-pi', outcome.outputFormat, outcome.stdout, join(world.root, 'final-answer.txt'))).toBe('turned down');
  });

  it('delivers a steer with wide characters once and leaves a slash command to the next run', async () => {
    const world = steerDispatch('wait-steer');
    const running = dispatchHeadless(world.input);
    await waitFor(() => world.holder() !== null && existsSync(join(world.cwd, 'ready')));
    expect(world.holder()?.write({ messageId: 'msg-slash', text: '/skill:x now', mode: 'steer' })).toBe(false);
    expect(world.holder()?.write({ messageId: 'msg-wide', text: 'größer 東京 🚀', mode: 'steer' })).toBe(true);
    expect((await running).deliveredSteers).toEqual(['msg-wide']);
    expect(stdinLines(world.cwd)).toHaveLength(2);
  });

  it('ends by the bound when the stand-in never settles, with its group gone', async () => {
    const world = steerDispatch('never-settle', { boundSeconds: 1 });
    const outcome = await dispatchHeadless(world.input);
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: false, reason: 'timeout', dispatched: true });
    const pid = Number(readFileSync(join(world.cwd, 'pid'), 'utf8'));
    expect(() => process.kill(pid, 0)).toThrow();
  });

  it('fails through the completion check when the last answer after a steer broke off', async () => {
    const world = steerDispatch('steer-then-error');
    const running = dispatchHeadless(world.input);
    await waitFor(() => world.holder() !== null && existsSync(join(world.cwd, 'ready')));
    expect(world.holder()?.write({ messageId: 'msg-err', text: 'try again', mode: 'steer' })).toBe(true);
    const outcome = await running;
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: false, reason: 'crash' });
    expect(outcome.deliveredSteers).toEqual(['msg-err']);
    expect(runAnswerText('cli-pi', outcome.outputFormat, outcome.stdout, join(world.root, 'final-answer.txt'))).toBeNull();
  });

  it('keeps the print command and refuses the holder write outside the known shape', async () => {
    const root = tempDir('steer-shape-');
    const shell = join(root, 'pi-shell.sh');
    writeFileSync(shell, '#!/bin/sh\necho done\n', { mode: 0o755 });
    const world = steerDispatch('immediate', { args: ['-p', '--mode', 'text', 'Do the first thing.'] });
    world.input.buildCommand = (() => ({ command: shell, args: ['-p', '--mode', 'text', 'Do the first thing.'] })) as CommandBuilder;
    const outcome = await dispatchHeadless(world.input);
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ clean: true, stdout: 'done\n' });
    expect(world.receiptArgs()).toEqual(['-p', '--mode', 'text', 'Do the first thing.']);
    expect(world.holder()).not.toBeNull();
    expect(world.holder()?.write({ messageId: 'msg-x', text: 'hello', mode: 'steer' })).toBe(false);
    expect(outcome.deliveredSteers).toBeUndefined();
  });
});

/** A Pi bot definition with live steps and a read-only sandbox, as a steered run needs. */
function piperBot(extra = ''): string {
  return ['---', 'id: piper', 'trigger: {kind: manual}', 'runtime: {kind: cli-pi, model: opencode-go/deepseek-v4.1-flash}', 'isolation: shared', 'sandbox: read-only', ...(extra === '' ? [] : [extra]), '---', 'Tidy the notes.', ''].join('\n');
}

/** A stand-in Pi command for a runner world, started in the world checkout. */
function piperChild(behavior: string): CommandBuilder {
  const command = piStandin(behavior);
  return () => ({ command, args: ['-p', '--offline', '--model', 'sel', 'PROMPT'] });
}

/** Append one human message to a conversation the way a verb send does, and return it. */
function appendHuman(world: BotWorld, conversationId: string, text: string, messageId: string) {
  const prepared = prepareHumanMessage({
    checkoutRoot: world.checkoutRoot,
    stateRoot: world.stateRoot,
    identity: IDENTITY,
    conversationId,
    defaultBot: 'piper',
    text,
    by: 'ada',
    known: new Map(),
    stamp: `stamp-${messageId}`,
    messageId,
  });
  if (!prepared.ok) throw new Error(prepared.reason);
  const appended = appendMessage(prepared.value.path, prepared.value.message);
  if (!appended.ok) throw new Error(appended.reason);
  return prepared.value.message;
}

/** The texts a conversation file holds. */
function conversationTexts(world: BotWorld, conversationId: string): string[] {
  const file = conversationFile(world.stateRoot, IDENTITY, conversationId);
  if (!file.ok) throw new Error(file.reason);
  return readConversation(file.value).messages.map((message) => message.text);
}

describe('a steered run at the runner level', () => {
  it('delivers the steer, acknowledges it beside the lease and queues nothing', async () => {
    const world = botWorld();
    writeBot(world, 'piper', piperBot());
    const running = runBot(world.input('piper', { buildCommand: piperChild('wait-steer'), controlPollMs: 50 }));
    await waitFor(() => existsSync(join(world.checkoutRoot, 'ready')));
    const live = liveRunFiles(world.stateRoot, IDENTITY, 'piper');
    expect(live).toHaveLength(1);
    const lease = live[0] as { leasePath: string; runId: string };
    const message = appendHuman(world, 'named-conv', 'use the blue folder', 'msg-run-1');
    const written = appendSteerRequest(lease.leasePath, { runId: lease.runId, messageId: message.id, mode: 'steer', text: message.text, conversationId: 'named-conv' });
    if (!written.ok) throw new Error(written.reason);
    const outcome = await running;
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'completed', answer: 'use the blue folder' });
    expect(conversationTexts(world, 'named-conv')).toEqual(['use the blue folder']);
    expect(conversationTexts(world, 'piper')).toEqual([]);
    expect(readSteerAcks(lease.leasePath)).toMatchObject([{ messageId: 'msg-run-1', state: 'delivered' }]);
    expect(entries(queueOf(world).inbox)).toEqual([]);
  }, 60_000);

  it('queues one chat fallback for a steer the settled run never took in', async () => {
    const world = botWorld();
    writeBot(world, 'piper', piperBot());
    const running = runBot(world.input('piper', { buildCommand: piperChild('settle-after-delay'), controlPollMs: 50 }));
    await waitFor(() => existsSync(join(world.checkoutRoot, 'ready')));
    const live = liveRunFiles(world.stateRoot, IDENTITY, 'piper');
    expect(live).toHaveLength(1);
    const lease = live[0] as { leasePath: string; runId: string };
    const message = appendHuman(world, 'named-conv', 'one more thing', 'msg-run-2');
    const written = appendSteerRequest(lease.leasePath, { runId: lease.runId, messageId: message.id, mode: 'steer', text: message.text, conversationId: 'named-conv' });
    if (!written.ok) throw new Error(written.reason);
    const outcome = await running;
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'completed', answer: 'first answer' });
    const inbox = entries(queueOf(world).inbox);
    expect(inbox).toHaveLength(1);
    const request = JSON.parse(readFileSync(join(queueOf(world).inbox, inbox[0] as string), 'utf8')) as { kind: string; source: string; idempotencyKey: string; conversationId: string; prompt: string };
    expect(request.kind).toBe('run');
    expect(request.source).toBe('chat');
    expect(request.idempotencyKey).toBe('chat:msg-run-2');
    expect(request.conversationId).toBe('named-conv');
    expect(request.prompt).toBe('one more thing');
    const file = conversationFile(world.stateRoot, IDENTITY, 'named-conv');
    if (!file.ok) throw new Error(file.reason);
    const block = renderDispatchBlock('named-conv', readConversation(file.value).messages, 'msg-run-2');
    expect(block).toContain('<human> one more thing');
    // The same fallback queued again, as a racing verb would queue it, is a duplicate.
    const again = buildRequest({
      kind: 'run',
      workflowId: 'piper',
      source: 'chat',
      eventId: 'msg-run-2',
      prompt: 'one more thing',
      origin: 'conversation named-conv',
      conversationId: 'named-conv',
      target: { identity: IDENTITY, path: world.checkoutRoot },
    });
    if (!again.ok) throw new Error(again.reason);
    expect(enqueueRequest(world.stateRoot, again.value)).toMatchObject({ ok: true, value: { status: 'duplicate' } });
    expect(entries(queueOf(world).inbox)).toHaveLength(1);
  }, 60_000);

  it('refuses a steer line holding a stored value and queues no fallback for it', async () => {
    const world = botWorld();
    ensureIdentityState(world.stateRoot, IDENTITY);
    expect(setSecret({ stateRoot: world.stateRoot, identity: IDENTITY, name: 'demo', value: 'steer-secret-value-99', store: 'file', setBy: 'ada' }).ok).toBe(true);
    writeBot(world, 'piper', piperBot());
    const running = runBot(world.input('piper', { buildCommand: piperChild('wait-then-settle'), controlPollMs: 50 }));
    await waitFor(() => existsSync(join(world.checkoutRoot, 'ready')));
    const live = liveRunFiles(world.stateRoot, IDENTITY, 'piper');
    expect(live).toHaveLength(1);
    const lease = live[0] as { leasePath: string; runId: string };
    const written = appendSteerRequest(lease.leasePath, { runId: lease.runId, messageId: 'msg-secret', mode: 'steer', text: 'here is steer-secret-value-99 ok', conversationId: 'piper' });
    if (!written.ok) throw new Error(written.reason);
    const outcome = await running;
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'completed', answer: 'first answer' });
    const acks = readSteerAcks(lease.leasePath);
    expect(acks).toMatchObject([{ messageId: 'msg-secret', state: 'refused', reason: 'body-secret' }]);
    expect(JSON.stringify(acks)).not.toContain('steer-secret-value-99');
    expect(readFileSync(join(world.checkoutRoot, 'stdin.jsonl'), 'utf8')).not.toContain('steer-secret-value-99');
    expect(entries(queueOf(world).inbox)).toEqual([]);
  }, 60_000);

  it('forwards a normal steer after a slash steer and queues only the slash message', async () => {
    const world = botWorld();
    writeBot(world, 'piper', piperBot());
    const running = runBot(world.input('piper', { buildCommand: piperChild('wait-steer'), controlPollMs: 50 }));
    await waitFor(() => existsSync(join(world.checkoutRoot, 'ready')));
    const live = liveRunFiles(world.stateRoot, IDENTITY, 'piper');
    expect(live).toHaveLength(1);
    const lease = live[0] as { leasePath: string; runId: string };
    const slash = appendSteerRequest(lease.leasePath, { runId: lease.runId, messageId: 'msg-slash-run', mode: 'steer', text: '/skill:x hi', conversationId: 'named-conv' });
    if (!slash.ok) throw new Error(slash.reason);
    const normal = appendSteerRequest(lease.leasePath, { runId: lease.runId, messageId: 'msg-normal-run', mode: 'steer', text: 'use the blue folder', conversationId: 'named-conv' });
    if (!normal.ok) throw new Error(normal.reason);
    const outcome = await running;
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'completed', answer: 'use the blue folder' });
    expect(readSteerAcks(lease.leasePath)).toMatchObject([{ messageId: 'msg-normal-run', state: 'delivered' }]);
    const inbox = entries(queueOf(world).inbox);
    expect(inbox).toHaveLength(1);
    const request = JSON.parse(readFileSync(join(queueOf(world).inbox, inbox[0] as string), 'utf8')) as { idempotencyKey: string; prompt: string };
    expect(request).toMatchObject({ idempotencyKey: 'chat:msg-slash-run', prompt: '/skill:x hi' });
    expect(readFileSync(join(world.checkoutRoot, 'stdin.jsonl'), 'utf8')).not.toContain('/skill:x hi');
  }, 60_000);

  it('queues a steer that lands during the closing work after dispatch', async () => {
    const world = botWorld();
    const postcheck = 'touch postcheck-started; for i in $(seq 1 200); do test -f postcheck-release && exit 0; sleep 0.1; done; exit 0';
    writeBot(world, 'piper', piperBot(`postcheck: ${JSON.stringify(postcheck)}`));
    const running = runBot(world.input('piper', { buildCommand: piperChild('immediate'), controlPollMs: 50 }));
    await waitFor(() => existsSync(join(world.checkoutRoot, 'postcheck-started')));
    const live = liveRunFiles(world.stateRoot, IDENTITY, 'piper');
    expect(live).toHaveLength(1);
    const lease = live[0] as { leasePath: string; runId: string };
    const late = appendSteerRequest(lease.leasePath, { runId: lease.runId, messageId: 'msg-late-close', mode: 'steer', text: 'landed while closing', conversationId: 'named-conv' });
    if (!late.ok) throw new Error(late.reason);
    writeFileSync(join(world.checkoutRoot, 'postcheck-release'), '');
    const outcome = await running;
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'completed', answer: 'first answer' });
    const inbox = entries(queueOf(world).inbox);
    expect(inbox).toHaveLength(1);
    const request = JSON.parse(readFileSync(join(queueOf(world).inbox, inbox[0] as string), 'utf8')) as { idempotencyKey: string; prompt: string };
    expect(request).toMatchObject({ idempotencyKey: 'chat:msg-late-close', prompt: 'landed while closing' });
    // The verb reread after the run ended queues the same fallback. The
    // queue answers it duplicate, so exactly one inbox entry stands.
    const again = buildRequest({
      kind: 'run',
      workflowId: 'piper',
      source: 'chat',
      eventId: 'msg-late-close',
      prompt: 'landed while closing',
      origin: 'conversation named-conv',
      conversationId: 'named-conv',
      target: { identity: IDENTITY, path: world.checkoutRoot },
    });
    if (!again.ok) throw new Error(again.reason);
    expect(enqueueRequest(world.stateRoot, again.value)).toMatchObject({ ok: true, value: { status: 'duplicate' } });
    expect(entries(queueOf(world).inbox)).toHaveLength(1);
  }, 60_000);

  it('queues a steer that lands while a run is refused before dispatch', async () => {
    const world = botWorld();
    const precheck = 'touch precheck-started; for i in $(seq 1 200); do test -f precheck-release && break; sleep 0.1; done; exit 3';
    writeBot(world, 'piper', piperBot(`precheck: ${JSON.stringify(precheck)}`));
    const running = runBot(world.input('piper', { buildCommand: piperChild('immediate'), controlPollMs: 50 }));
    await waitFor(() => existsSync(join(world.checkoutRoot, 'precheck-started')));
    const live = liveRunFiles(world.stateRoot, IDENTITY, 'piper');
    expect(live).toHaveLength(1);
    const lease = live[0] as { leasePath: string; runId: string };
    const written = appendSteerRequest(lease.leasePath, { runId: lease.runId, messageId: 'msg-refused-run', mode: 'steer', text: 'queued despite the refusal', conversationId: 'named-conv' });
    if (!written.ok) throw new Error(written.reason);
    writeFileSync(join(world.checkoutRoot, 'precheck-release'), '');
    const outcome = await running;
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'refused' });
    const inbox = entries(queueOf(world).inbox);
    expect(inbox).toHaveLength(1);
    const request = JSON.parse(readFileSync(join(queueOf(world).inbox, inbox[0] as string), 'utf8')) as { idempotencyKey: string; prompt: string };
    expect(request).toMatchObject({ idempotencyKey: 'chat:msg-refused-run', prompt: 'queued despite the refusal' });
  }, 60_000);

  it('queues the steer of a killed runner when the next run reclaims its lease', async () => {
    const world = botWorld();
    writeBot(world, 'piper', piperBot());
    const first = runBot(world.input('piper', { buildCommand: piperChild('wait-steer'), controlPollMs: 50 }));
    await waitFor(() => existsSync(join(world.checkoutRoot, 'ready')));
    const liveFirst = liveRunFiles(world.stateRoot, IDENTITY, 'piper');
    expect(liveFirst).toHaveLength(1);
    const firstLease = liveFirst[0] as { leasePath: string; runId: string; sidePath: string };
    const captured = JSON.parse(readFileSync(firstLease.sidePath, 'utf8')) as { seed: Record<string, unknown> };
    const settle = appendSteerRequest(firstLease.leasePath, { runId: firstLease.runId, messageId: 'msg-first-settle', mode: 'steer', text: 'finish the first run', conversationId: 'named-conv' });
    if (!settle.ok) throw new Error(settle.reason);
    const firstOutcome = await first;
    expect(firstOutcome, JSON.stringify(firstOutcome)).toMatchObject({ kind: 'completed', answer: 'finish the first run' });

    // Plant the run the first seed names as killed: a lease its dead owner
    // still holds and a side file naming the planted run and its steer line.
    const dead = deadPid();
    const leasePath = firstLease.leasePath;
    const plantedRunId = 'killed-run-planted';
    const seed = { ...captured.seed, runId: plantedRunId };
    const stamp = new Date().toISOString();
    const acquired = acquireLoopLock(leasePath, { ownerPid: dead, startedAtIso: stamp, ttlMs: 120_000, lastHeartbeatIso: stamp, packetId: 'planted-killed-run', runtimeKind: 'main', ownerKind: 'process', phase: 'running' });
    if (!acquired.acquired) throw new Error('the planted lease did not take');
    writeFileSync(`${leasePath}.run.json`, JSON.stringify({ ownerPid: dead, acquireNonce: null, seed }));
    const killedSteer = appendSteerRequest(leasePath, { runId: plantedRunId, messageId: 'msg-killed-run', mode: 'steer', text: 'queued after the kill', conversationId: 'named-conv' });
    if (!killedSteer.ok) throw new Error(killedSteer.reason);

    const next = await runBot(world.input('piper', { buildCommand: piperChild('immediate'), controlPollMs: 50 }));
    expect(next, JSON.stringify(next)).toMatchObject({ kind: 'completed', answer: 'first answer' });
    const inbox = entries(queueOf(world).inbox);
    expect(inbox).toHaveLength(1);
    const request = JSON.parse(readFileSync(join(queueOf(world).inbox, inbox[0] as string), 'utf8')) as { idempotencyKey: string; prompt: string };
    expect(request).toMatchObject({ idempotencyKey: 'chat:msg-killed-run', prompt: 'queued after the kill' });
  }, 60_000);

  it('forwards at most the pending cap of steers live and queues the rest', async () => {
    const world = botWorld();
    writeBot(world, 'piper', piperBot());
    const running = runBot(world.input('piper', { buildCommand: piperChild('steer-no-settle'), controlPollMs: 50 }));
    await waitFor(() => existsSync(join(world.checkoutRoot, 'ready')));
    const live = liveRunFiles(world.stateRoot, IDENTITY, 'piper');
    expect(live).toHaveLength(1);
    const lease = live[0] as { leasePath: string; runId: string };
    for (let n = 0; n < STEER_PENDING_CAP + 1; n += 1) {
      const written = appendSteerRequest(lease.leasePath, { runId: lease.runId, messageId: `msg-cap-${n}`, mode: 'steer', text: `cap text ${n}`, conversationId: 'named-conv' });
      if (!written.ok) throw new Error(written.reason);
    }
    await waitFor(() => stdinLines(world.checkoutRoot).length >= STEER_PENDING_CAP + 1);
    const stopped = requestStop({ stateRoot: world.stateRoot, identity: IDENTITY, botId: 'piper', by: 'ada' });
    expect(stopped.ok).toBe(true);
    const outcome = await running;
    expect(outcome).not.toMatchObject({ kind: 'completed' });
    const delivered = readSteerAcks(lease.leasePath).filter((ack) => ack.state === 'delivered');
    expect(delivered.map((ack) => ack.messageId)).toEqual(Array.from({ length: STEER_PENDING_CAP }, (_unused, n) => `msg-cap-${n}`));
    const inbox = entries(queueOf(world).inbox);
    expect(inbox).toHaveLength(1);
    const request = JSON.parse(readFileSync(join(queueOf(world).inbox, inbox[0] as string), 'utf8')) as { idempotencyKey: string };
    expect(request.idempotencyKey).toBe(`chat:msg-cap-${STEER_PENDING_CAP}`);
  }, 60_000);

  it('refuses a steer with a reason when its fallback request cannot be built', async () => {
    const world = botWorld();
    writeBot(world, 'piper', piperBot());
    const running = runBot(world.input('piper', { buildCommand: piperChild('settle-after-delay'), controlPollMs: 50 }));
    await waitFor(() => existsSync(join(world.checkoutRoot, 'ready')));
    const live = liveRunFiles(world.stateRoot, IDENTITY, 'piper');
    expect(live).toHaveLength(1);
    const lease = live[0] as { leasePath: string; runId: string };
    const written = appendSteerRequest(lease.leasePath, { runId: lease.runId, messageId: 'msg-bad-fallback', mode: 'steer', text: 'a fallback that cannot queue', conversationId: 'bad conv' });
    if (!written.ok) throw new Error(written.reason);
    const outcome = await running;
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'completed', answer: 'first answer' });
    expect(readSteerAcks(lease.leasePath)).toMatchObject([{ messageId: 'msg-bad-fallback', state: 'refused', reason: 'steer-fallback-failed' }]);
    expect(entries(queueOf(world).inbox)).toEqual([]);
  }, 60_000);
});
