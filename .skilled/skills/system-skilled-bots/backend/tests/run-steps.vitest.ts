// ───────────────────────────────────────────────────────────────────
// MODULE: Run Steps Tests
// ───────────────────────────────────────────────────────────────────
//
// The Claude Code and OpenCode streams come from the installed CLIs talking
// to a fake model server, and the Codex stream follows its published event
// shapes. The Vibe and Pi entries follow the types of the installed packages.
// Every secret below is invented.

import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { collectKnownSecrets, runAnswerText, sessionIdFor } from '../lib/dispatch.js';
import { readNeedsYouItem, writeNeedsYouItem } from '../lib/needs-you.js';
import { readRunRecord, STALLED, validateRunRecord } from '../lib/run-record.js';
import { closingRecords, createStepStream, STEP_CAPS, STEP_KINDS, withLiveStepArgs } from '../lib/run-steps.js';
import { findPiSessionFile } from '../lib/run-steps-recorder.js';
import { readRunAnswer, runBot } from '../lib/runner.js';
import { botWorld, commitAll, IDENTITY, stubReceipt, writeBot } from './runner-support.js';
import { cleanupTemp, tempDir, writeConfig } from './support.js';

import type { CommandBuilder } from '../lib/dispatch.js';
import type { RunRecord } from '../lib/run-record.js';
import type { RunOutcome } from '../lib/runner.js';
import type { StepRecord, StepStream } from '../lib/run-steps.js';
import type { BotWorld } from './runner-support.js';

const FIXTURES = resolve(import.meta.dirname, 'fixtures', 'run-steps');
const AT = '2026-12-22T10:00:00.000Z';
const SECRET = 'plainFakeValue1234';
const KNOWN = new Map([['DEMO_ENV', SECRET]]);
const RUN = { runId: 'run-1', model: 'demo-model' };

function stream(kind = 'cli-codex', known: ReadonlyMap<string, string> = KNOWN): StepStream {
  return createStepStream({ kind, known, now: () => AT });
}

function fixtureLines(...names: string[]): string[] {
  return names.flatMap((name) => readFileSync(resolve(FIXTURES, name), 'utf8').split('\n'));
}

/** A finished Codex command, with any field replaced. */
function command(output: unknown, fields: Record<string, unknown> = {}): string {
  return JSON.stringify({
    type: 'item.completed',
    item: { id: 'item_1', type: 'command_execution', command: 'demo', aggregated_output: output, exit_code: 0, status: 'completed', ...fields },
  });
}

/** What the steps file holds after a Codex command printed `output`. */
function kept(output: string, known: ReadonlyMap<string, string> = KNOWN): string {
  return JSON.stringify(stream('cli-codex', known).line(command(output)));
}

/** The records of one type, each id merged as a reader of the file merges them. */
function merged(records: StepRecord[], type: string): StepRecord[] {
  const byId = new Map<unknown, StepRecord>();
  for (const record of records) {
    if (record.type === type) byId.set(record.id, { ...byId.get(record.id), ...record });
  }
  return [...byId.values()];
}

function byName(records: StepRecord[], name: string): StepRecord[] {
  return merged(records, 'tool').filter((record) => record.name === name);
}

/** One finished history entry as Vibe prints it. */
function vibeEntry(type: string, fields: Record<string, unknown>): string {
  return JSON.stringify({ type, sessionId: 's', turnId: 't', createdAt: 1, updatedAt: 2, generationStatus: 'completed', ...fields });
}

function vibeEffect(id: string, detail: Record<string, unknown>, state: Record<string, unknown>): string {
  return vibeEntry('effect', { id, title: detail.toolName, detail, state, toolCallId: `call-${id}` });
}

/** The state of a Vibe effect that came to its end. */
function done(output: unknown, isSuccess = true): Record<string, unknown> {
  return { status: 'completed', output, outputText: '', durationMs: 0, display: { success: isSuccess, message: 'demo' } };
}

/** One finished message as `pi --mode json` prints it. */
function piMessage(message: Record<string, unknown>): string {
  return JSON.stringify({ type: 'message_end', message });
}

function vibeBot(body: string, extra = ''): string {
  return `---\nid: viber\ntrigger: {kind: manual}\nruntime: {kind: cli-mistral-vibe, model: deepseek-flash}\nisolation: shared\nsandbox: read-only\n${extra}---\n${body}\n`;
}

function recordOf(world: BotWorld, outcome: RunOutcome): RunRecord {
  const read = readRunRecord(world.stateRoot, IDENTITY, outcome.runId as string);
  if (!read.ok) throw new Error(read.reason);
  return read.value.record;
}

afterEach(cleanupTemp);

describe('run steps', () => {
  it('reads the Codex sample', () => {
    const steps = stream();
    const records = [...steps.first(RUN, 'Say hello.'), ...fixtureLines('sample-codex-json.jsonl').flatMap((line) => steps.line(line))];

    expect(records.map((record) => record.seq)).toEqual(records.map((_, index) => index + 1));
    expect(records[0]).toEqual({
      v: 1, seq: 1, at: AT, type: 'run', runId: 'run-1', runtime: 'cli-codex', source: STEP_KINDS['cli-codex']?.source, model: 'demo-model',
      shares: { thinking: 'summary', toolStart: true, diff: 'paths', cost: 'none' },
    });
    expect(records[1]).toMatchObject({ type: 'task', text: 'Say hello.' });
    const shell = records.filter((record) => record.type === 'tool' && record.kind === 'command');
    expect(shell).toMatchObject([
      { id: 'item_3', state: 'running', title: "/bin/zsh -lc 'cat hello.txt'" },
      { id: 'item_3', state: 'ok', exit: 0, output: 'hello\n' },
    ]);
    expect(merged(records, 'plan')).toMatchObject([
      { items: [{ text: 'Read the sample file', state: 'done' }, { text: 'Add a greeting', state: 'done' }] },
    ]);
    expect(byName(records, 'file change')).toMatchObject([{ kind: 'edit', state: 'ok', files: [{ path: '/tmp/demo/hello.txt', change: 'update' }] }]);
    expect(byName(records, 'demo.lookup')).toMatchObject([{ kind: 'mcp', title: '{"key":"alpha"}', state: 'ok', output: 'found' }]);
    expect(merged(records, 'say').at(-1)).toMatchObject({ text: 'Done: added a greeting.', final: true });
    expect(records.at(-1)).toMatchObject({ type: 'usage', scope: 'run', in: 1200, out: 150, thinkingTokens: 40 });
    expect(records.at(-1)).not.toHaveProperty('costUsd');
    expect(steps.unread()).toBe(0);
  });

  it('reads the Claude Code samples', () => {
    const steps = stream('cli-claude-code');
    const records = fixtureLines('sample-claude.jsonl', 'sample-claude-result.jsonl').flatMap((line) => steps.line(line));

    const thinking = merged(records, 'thinking');
    expect(thinking.find((record) => record.form === 'summary')?.text).toContain('Invented progress update');
    expect(thinking.find((record) => record.form === 'withheld')).not.toHaveProperty('text');
    const shells = byName(records, 'Bash');
    expect(shells).toContainEqual(expect.objectContaining({ kind: 'command', title: 'echo boom; false', state: 'failed', exit: 1 }));
    // The message holds a preview only, so the fuller output beside it is the one to keep.
    const long = shells.find((record) => record.title === 'seq 1 12000');
    expect(long).toMatchObject({ state: 'ok', cut: { byCli: true } });
    expect(String(long?.output).startsWith('1\n2\n3\n')).toBe(true);
    expect(byName(records, 'Edit')).toMatchObject([
      { state: 'ok', files: [{ path: '/work/demo/notes.txt', change: 'update', patch: '@@ -1,3 +1,3 @@\n alpha\n-beta\n+BETA\n gamma' }] },
    ]);
    const writes = byName(records, 'Write');
    expect(writes[0]).toMatchObject({ files: [{ path: '/work/demo/notes.txt', change: 'add', patch: '@@ -0,0 +1,3 @@\n+alpha\n+beta\n+gamma' }] });
    expect(writes[1]).toMatchObject({ id: 'toolu_fake_2_2', state: 'denied', why: 'This command requires approval' });
    expect(byName(records, 'Read')).toMatchObject([{ kind: 'read', output: '(image, not shown)' }]);
    expect(merged(records, 'usage')).toMatchObject([{ scope: 'run', in: 500, out: 210, costUsd: 0.0031 }]);
    expect(steps.unread()).toBe(0);

    // The permission event comes before the refused call's own result, which must not turn it into a plain failure.
    const refused = stream('cli-claude-code');
    refused.line(JSON.stringify({ type: 'system', subtype: 'permission_denied', tool_use_id: 'T9', message: 'no' }));
    const result = { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'T9', is_error: true, content: 'no' }] } };
    expect(refused.line(JSON.stringify(result))).toMatchObject([{ id: 'T9', state: 'denied' }]);

    // The sample stops inside a call, as a killed run does.
    const text = `${records.map((record) => JSON.stringify(record)).join('\n')}\n`;
    const closing = closingRecords(text, 'failed', 'stopped-by-operator', AT);
    expect(closing).toMatchObject([
      { seq: records.length + 1, type: 'tool', id: 'toolu_demo_unfinished', state: 'ended' },
      { seq: records.length + 2, type: 'end', outcome: 'failed', reason: 'stopped-by-operator' },
    ]);
    expect(closing).toHaveLength(2);
    expect(closingRecords(text + closing.map((record) => JSON.stringify(record)).join('\n'), 'failed', null, AT)).toEqual([]);
  });

  it('says how long a thought took where the runtime does, also for a withheld one', () => {
    const claude = stream('cli-claude-code');
    const assistant = (block: Record<string, unknown>, uuid: string): string =>
      JSON.stringify({ type: 'assistant', uuid, thinking_duration_ms: 1500, message: { id: 'm1', content: [block] } });
    expect(claude.line(assistant({ type: 'thinking', thinking: 'Look first.' }, 'u1'))[0]).toMatchObject({ form: 'summary', ms: 1500 });
    expect(claude.line(assistant({ type: 'thinking', thinking: '' }, 'u2'))[0]).toMatchObject({ form: 'withheld', ms: 1500 });
    const opencode = stream('cli-opencode');
    const reasoning = (id: string, time: unknown): string => JSON.stringify({ type: 'reasoning', part: { id, text: 'Look first.', time } });
    expect(opencode.line(reasoning('p1', { start: 1000, end: 3400 }))[0]).toMatchObject({ ms: 2400 });
    expect(opencode.line(reasoning('p2', { start: 1000 }))[0]).not.toHaveProperty('ms');
    const codex = stream().line(JSON.stringify({ type: 'item.completed', item: { id: 'r1', type: 'reasoning', text: 'Look first.' } }));
    expect(codex[0]).not.toHaveProperty('ms');
  });

  it('reads the OpenCode sample', () => {
    const steps = stream('cli-opencode');
    const records = fixtureLines('sample-opencode.jsonl').flatMap((line) => steps.line(line));

    const tools = records.filter((record) => record.type === 'tool');
    expect(new Set(tools.map((record) => record.id)).size).toBe(tools.length);
    expect(tools.every((record) => record.state === 'ok' || record.state === 'failed')).toBe(true);
    expect(tools).toContainEqual(expect.objectContaining({ id: 'call_fake_0_1', kind: 'command', title: 'echo boom; exit 3', state: 'failed', exit: 3, ms: 975 }));
    expect(tools.find((record) => record.title === 'seq 1 12000')).toMatchObject({ cut: { byCli: true } });
    const edits = byName(records, 'edit');
    expect(edits[0]).toMatchObject({ kind: 'edit', files: [{ path: 'notes.txt', change: 'update', patch: expect.stringContaining('-beta\n+BETA') }] });
    expect(edits[1]).toMatchObject({ state: 'failed', output: expect.stringContaining('Could not find oldString') });
    expect(merged(records, 'thinking')[0]).toMatchObject({ form: 'text', text: 'Invented reasoning: I should edit the file.' });
    expect(merged(records, 'plan')).toMatchObject([{ items: [{ text: 'Sample step', state: 'now' }] }]);
    const usage = records.filter((record) => record.type === 'usage');
    expect(usage).toHaveLength(5);
    expect(new Set(usage.map((record) => record.id)).size).toBe(5);
    expect(usage[0]).toMatchObject({ scope: 'step', in: 100, out: 35, thinkingTokens: 7, costUsd: 0.000184 });
    expect(steps.unread()).toBe(0);
  });

  it('vibe reader: thinking, words, commands, edits and the plan', () => {
    const steps = stream('cli-mistral-vibe');
    const records = [
      vibeEntry('message', { id: 'msg-u', role: 'user', content: [{ type: 'text', text: 'Rename the greeting.' }] }),
      vibeEntry('reasoning', { id: 'r1', text: 'Look first.', summary: [] }),
      vibeEntry('reasoning', { id: 'r2', text: '', summary: ['Looked at', 'the file'] }),
      vibeEntry('reasoning', { id: 'r3', text: '', summary: [] }),
      vibeEffect('e1', { kind: 'shell', toolName: 'bash', input: { command: 'cat demo.log' } }, done({ stdout: 'one\ntwo\n', stderr: '', output: 'one\ntwo\n', truncated: true })),
      vibeEffect('e2', { kind: 'file_edit', toolName: 'edit', input: { filePath: '/demo/greet.js', oldString: 'say("hello");\n', newString: 'say("hi");\nbye();\n', replaceAll: false } }, done({ file: '/demo/greet.js', previousContent: 'WHOLE-OLD-FILE' })),
      vibeEffect('e3', { kind: 'file_edit', toolName: 'edit', input: { filePath: '/demo/a.js', changes: [{ oldString: 'a', newString: 'b' }, { oldString: 'c', newString: '' }] } }, done({ file: '/demo/a.js' })),
      vibeEffect('e4', { kind: 'file_write', toolName: 'write_file', input: { filePath: '/demo/new.txt', content: 'NEW-FILE-TEXT' } }, done({ filePath: '/demo/new.txt', content: 'NEW-FILE-TEXT', fileExisted: true, previousContent: 'WHOLE-OLD-FILE' })),
      vibeEffect('e5', { kind: 'file_search', toolName: 'grep', input: { pattern: 'hello', path: '.' } }, done({ matches: 'greet.js:2:hello', matchCount: 1 })),
      vibeEffect('e6', { kind: 'todo', toolName: 'todo', input: { action: 'write' } }, done({ todos: [{ id: '1', content: 'Rename', status: 'completed' }, { id: '2', content: 'Check', status: 'in_progress' }, { id: '3', content: 'Tell', status: 'pending' }] })),
      vibeEntry('message', { id: 'a0', role: 'assistant', content: [] }),
      vibeEntry('checkpoint', { id: 'c1', kind: 'compaction' }),
      vibeEntry('notice', { id: 'n1', level: 'info', message: 'A note' }),
      vibeEntry('callback', { id: 'k1' }),
      vibeEntry('agent_result', { id: 'g1', outcome: 'completed', output: 'Done' }),
      vibeEntry('message', { id: 'a1', role: 'assistant', content: [{ type: 'text', text: 'Renamed.' }, { type: 'text', text: 'Checked.' }] }),
    ].flatMap((line) => steps.line(line));

    expect(records).toMatchObject([
      { type: 'thinking', id: 'r1', form: 'text', text: 'Look first.' },
      { type: 'thinking', id: 'r2', form: 'summary', text: 'Looked at\nthe file' },
      { type: 'thinking', id: 'r3', form: 'withheld' },
      { type: 'tool', id: 'e1', kind: 'command', name: 'bash', title: 'cat demo.log', state: 'ok', output: 'one\ntwo\n', cut: { byCli: true } },
      { type: 'tool', id: 'e2', kind: 'edit', title: '/demo/greet.js', state: 'ok', files: [{ path: '/demo/greet.js', change: 'update', patch: '@@\n-say("hello");\n+say("hi");\n+bye();' }] },
      { type: 'tool', id: 'e3', files: [{ path: '/demo/a.js', patch: '@@\n-a\n+b\n@@\n-c' }] },
      { type: 'tool', id: 'e4', kind: 'edit', files: [{ path: '/demo/new.txt', change: 'update' }] },
      { type: 'tool', id: 'e5', kind: 'search', title: 'hello', output: 'greet.js:2:hello' },
      { type: 'plan', items: [{ text: 'Rename', state: 'done' }, { text: 'Check', state: 'now' }, { text: 'Tell', state: 'open' }] },
      { type: 'say', id: 'a1', text: 'Renamed.\n\nChecked.' },
    ]);
    expect(records[2]).not.toHaveProperty('text');
    // Vibe prints no exit code, and a time of zero is one it did not measure.
    expect(records[3]).not.toHaveProperty('exit');
    expect(records[3]).not.toHaveProperty('ms');
    expect(JSON.stringify(records)).not.toMatch(/WHOLE-OLD-FILE|NEW-FILE-TEXT/);
    expect(steps.unread()).toBe(0);
    expect(steps.line(vibeEntry('brand_new', { id: 'x' }))).toEqual([]);
    expect(steps.unread()).toBe(1);
  });

  it('vibe reader: an entry that was thrown away gives no step', () => {
    const steps = stream('cli-mistral-vibe');
    const discarded = { outcome: { type: 'discarded' } };
    const records = [
      vibeEntry('message', { id: 'a1', role: 'assistant', content: [{ type: 'text', text: 'Gone.' }], ...discarded }),
      vibeEntry('reasoning', { id: 'r1', text: 'Gone too.', summary: [], ...discarded }),
      vibeEntry('message', { id: 'a2', role: 'assistant', content: [{ type: 'text', text: 'Kept.' }], outcome: { type: 'completed' } }),
    ].flatMap((line) => steps.line(line));
    expect(records).toMatchObject([{ type: 'say', id: 'a2', text: 'Kept.' }]);
    expect(steps.unread()).toBe(0);
  });

  it('vibe reader: a subagent or a skill is named by the summary Vibe shows for it', () => {
    const steps = stream('cli-mistral-vibe');
    const display = { summary: 'Asked the reviewer' };
    const records = [
      vibeEffect('e1', { kind: 'subagent', toolName: 'task', input: { task: 'Review', agent: 'reviewer' }, display }, done({ response: 'Fine.' })),
      vibeEffect('e2', { kind: 'skill', toolName: 'skill', input: { name: 'demo' }, display: { summary: 'Loaded demo' } }, done({ content: 'Text' })),
      vibeEffect('e3', { kind: 'subagent', toolName: 'task', input: { task: 'Review' }, display: { summary: '' } }, done({ response: 'Fine.' })),
      // Every other call keeps the command, path or query it ran.
      vibeEffect('e4', { kind: 'shell', toolName: 'bash', input: { command: 'ls' }, display }, done({ output: 'a' })),
    ].flatMap((line) => steps.line(line));
    expect(records.map((record) => record.title)).toEqual(['Asked the reviewer', 'Loaded demo', '{"task":"Review"}', 'ls']);
  });

  it('vibe reader: a step that did not work says so', () => {
    const steps = stream('cli-mistral-vibe');
    const shell = { kind: 'shell', toolName: 'bash', input: { command: 'npm run check-demo' } };
    const edit = { kind: 'file_edit', toolName: 'edit', input: { filePath: '/demo/a.js', oldString: 'a', newString: 'b' } };
    const failure = (message: string, code: string | null = null): Record<string, unknown> => ({ status: 'failed', error: { message, code }, output: null, outputText: '', durationMs: 40, display: { success: false } });
    const records = [
      // Vibe calls a command that failed completed. Only its display tells.
      vibeEffect('e1', shell, { ...done({ stdout: '1 problem\n', stderr: '', output: '', truncated: false }, false), outputText: '1 problem\n' }),
      vibeEffect('e2', edit, { ...failure('oldString was not found'), output: { previousContent: 'WHOLE-OLD-FILE' } }),
      vibeEffect('e3', shell, failure('Tool execution denied by approval callback', 'tool_denied')),
      vibeEffect('e4', shell, { status: 'skipped', reason: 'a hook said no', display: { success: false } }),
      vibeEffect('e5', shell, { status: 'blocked', callbackId: 'cb-1', outputText: '' }),
      vibeEffect('e6', shell, { status: 'cancelled', reason: 'by user', outputText: 'half' }),
      vibeEffect('e7', shell, { status: 'brand-new' }),
      vibeEffect('e8', { kind: 'todo', toolName: 'todo', input: { action: 'write', todos: null } }, failure('bad list')),
      vibeEffect('e9', { kind: 'tool', toolName: 'edit', input: null, display: { summary: 'edit: greet.js' } }, done({ content: [{ type: 'text', text: 'not placed' }], previousContent: 'WHOLE-OLD-FILE' })),
    ].flatMap((line) => steps.line(line));

    expect(records).toMatchObject([
      { id: 'e1', state: 'failed', output: '1 problem\n' },
      { id: 'e2', state: 'failed', output: 'oldString was not found', ms: 40 },
      { id: 'e3', state: 'denied', why: 'Tool execution denied by approval callback' },
      { id: 'e4', state: 'denied', why: 'a hook said no' },
      { id: 'e5', state: 'denied' },
      { id: 'e6', state: 'ended', why: 'by user' },
      { id: 'e7', state: 'ended', why: 'the runtime gave no result' },
      // A list that was refused does not take the place of the one that stands.
      { id: 'e8', type: 'tool', state: 'failed', output: 'bad list' },
      { id: 'e9', title: 'edit: greet.js', state: 'ok', output: 'not placed' },
    ]);
    expect(records[1]).not.toHaveProperty('files');
    expect(JSON.stringify(records)).not.toContain('WHOLE-OLD-FILE');
  });

  it('pi reader: thinking, words, calls, results and cost', () => {
    const steps = stream('cli-pi');
    const usage = { input: 900, output: 60, cacheRead: 0, cacheWrite: 0, reasoning: 20, totalTokens: 960, cost: { total: 0.0021 } };
    const records = [
      JSON.stringify({ type: 'session', version: 3, id: 'uuid', cwd: '/demo' }),
      JSON.stringify({ type: 'agent_start' }),
      piMessage({ role: 'system', content: '', sections: { preamble: 'You are an agent' } }),
      piMessage({ role: 'user', content: 'Rename the greeting.' }),
      piMessage({
        role: 'assistant',
        content: [
          { type: 'thinking', thinking: 'Look first.' },
          { type: 'thinking', thinking: '[Reasoning redacted]', redacted: true },
          { type: 'text', text: 'I will look.' },
          { type: 'text', text: '' },
          { type: 'toolCall', id: 'call_1', name: 'bash', arguments: { command: 'cat greet.js' } },
          { type: 'toolCall', id: 'call_2', name: 'edit', arguments: { path: 'greet.js', edits: [{ oldText: 'hello', newText: 'hi' }] } },
          { type: 'toolCall', id: 'call_3', name: 'find', arguments: { pattern: '*.png', path: 'img' } },
        ],
        usage,
        stopReason: 'toolUse',
      }),
      piMessage({ role: 'toolResult', toolCallId: 'call_1', toolName: 'bash', content: [{ type: 'text', text: 'no such file\n\nCommand exited with code 1' }], details: { truncation: { truncated: true } }, isError: true }),
      piMessage({ role: 'toolResult', toolCallId: 'call_2', toolName: 'edit', content: [{ type: 'text', text: 'Replaced 1 block' }], details: { diff: 'x', patch: '@@ -1 +1 @@\n-hello\n+hi\n' }, isError: false }),
      piMessage({ role: 'toolResult', toolCallId: 'call_3', toolName: 'find', content: [{ type: 'text', text: 'img/a.png ' }, { type: 'image', data: 'QUJD', mimeType: 'image/png' }], isError: false }),
      piMessage({ role: 'assistant', content: [{ type: 'text', text: 'Renamed.' }], usage: { ...usage, cost: { total: 0 } }, stopReason: 'stop' }),
      JSON.stringify({ type: 'compaction_end', reason: 'threshold' }),
      piMessage({ role: 'bashExecution', command: 'ls', output: '' }),
    ].flatMap((line) => steps.line(line));

    expect(records).toMatchObject([
      { type: 'thinking', id: 'm1:0', form: 'text', text: 'Look first.' },
      { type: 'thinking', id: 'm1:1', form: 'withheld' },
      { type: 'say', id: 'm1:2', text: 'I will look.' },
      { type: 'tool', id: 'call_1', kind: 'command', name: 'bash', title: 'cat greet.js', state: 'running' },
      { type: 'tool', id: 'call_2', kind: 'edit', title: 'greet.js', state: 'running' },
      { type: 'tool', id: 'call_3', kind: 'search', title: '*.png', state: 'running' },
      { type: 'usage', id: 'm1', scope: 'step', in: 900, out: 60, thinkingTokens: 20, costUsd: 0.0021 },
      { type: 'tool', id: 'call_1', state: 'failed', output: 'no such file\n\nCommand exited with code 1', cut: { byCli: true } },
      { type: 'tool', id: 'call_2', state: 'ok', files: [{ path: 'greet.js', change: 'update', patch: '@@ -1 +1 @@\n-hello\n+hi\n' }] },
      { type: 'tool', id: 'call_3', state: 'ok', output: 'img/a.png (image, not shown)' },
      { type: 'say', id: 'm2:0', text: 'Renamed.' },
      { type: 'usage', id: 'm2', scope: 'step' },
    ]);
    expect(records[1]).not.toHaveProperty('text');
    expect(records[7]).not.toHaveProperty('exit');
    // Pi counts a model without a price as free, and beside used tokens that is not a cost.
    expect(records[11]).not.toHaveProperty('costUsd');
    expect(steps.unread()).toBe(0);
    expect(steps.line(piMessage({ role: 'brand-new' }))).toEqual([]);
    expect(steps.unread()).toBe(1);
  });

  it('pi reader: a call without a result does not stay open', () => {
    const steps = stream('cli-pi');
    const call = (id: string): Record<string, unknown> => ({ type: 'toolCall', id, name: 'read', arguments: { path: `${id}.txt` } });
    const records = [
      piMessage({ role: 'assistant', content: [call('cut')], stopReason: 'error', errorMessage: 'the provider is overloaded' }),
      piMessage({ role: 'assistant', content: [], stopReason: 'aborted' }),
      piMessage({ role: 'assistant', content: [], stopReason: 'length' }),
      piMessage({ role: 'assistant', content: [call('open')], stopReason: 'toolUse' }),
    ].flatMap((line) => steps.line(line)).filter((record) => record.type !== 'usage');
    expect(records).toMatchObject([
      // Pi never makes the calls of an answer that broke off, so no result will close them.
      { type: 'tool', id: 'cut', state: 'ended', why: 'the answer broke off before this call was made' },
      { type: 'note', level: 'error', text: 'the provider is overloaded' },
      { type: 'note', level: 'warn', text: 'The answer was stopped' },
      { type: 'note', level: 'warn', text: 'The answer reached its length limit' },
      { type: 'tool', id: 'open', state: 'running' },
    ]);
    const text = records.map((record) => JSON.stringify(record)).join('\n');
    expect(closingRecords(text, 'completed', null, AT)).toMatchObject([{ id: 'open', state: 'ended' }, { type: 'end' }]);
  });

  it('an unknown event is counted', () => {
    const steps = stream();
    expect(steps.line('{"type":"brand.new"}')).toEqual([]);
    expect(steps.unread()).toBe(1);
    // A broken line and shapes no reader expects are skipped, and the next step still comes.
    for (const raw of ['{"type":"item.comp', 'null', '[]', '7', '{"type":"item.completed"}', '{"type":"item.started","item":{"type":"command_execution"}}']) {
      expect(steps.line(raw)).toEqual([]);
    }
    expect(steps.unread()).toBe(7);
    expect(steps.line('')).toEqual([]);
    expect(steps.unread()).toBe(7);
    // A value nested too deep to print costs its own step and leaves no hole in the numbers.
    const deep = `${'['.repeat(20_000)}${']'.repeat(20_000)}`;
    expect(steps.line(`{"type":"item.started","item":{"id":"d","type":"mcp_tool_call","server":"s","tool":"t","arguments":${deep}}}`)).toEqual([]);
    expect(steps.unread()).toBe(8);
    // An id that cannot become text is no id, and it takes no number either.
    expect(steps.line('{"type":"item.started","item":{"id":{"toString":1,"valueOf":1},"type":"command_execution"}}')).toEqual([]);
    expect(steps.unread()).toBe(9);
    expect(steps.line(command({ odd: 'shape' }))).toMatchObject([{ seq: 1, output: '{"odd":"shape"}' }]);
    // A word every object carries by itself is no kind of change.
    for (const kind of ['__proto__', 'constructor']) {
      const change = { type: 'item.completed', item: { id: 'f', type: 'file_change', status: 'completed', changes: [{ path: 'a', kind }] } };
      expect(steps.line(JSON.stringify(change))).toMatchObject([{ files: [{ path: 'a', change: 'update' }] }]);
    }
  });

  it('removes a secret in every field', () => {
    const inField = (kind: string, event: unknown): StepRecord[] => stream(kind).line(JSON.stringify(event));
    const records = [
      ...stream().first({ runId: `run-${SECRET}`, model: SECRET }, `use ${SECRET}`),
      ...stream().line(command(SECRET, { id: SECRET, command: `echo ${SECRET}`, exit_code: SECRET })),
      ...inField('cli-codex', { type: 'item.completed', item: { id: 'f', type: 'file_change', status: 'completed', changes: [{ path: `/x/${SECRET}`, kind: SECRET }] } }),
      ...inField('cli-codex', { type: 'item.completed', item: { id: 'm', type: 'mcp_tool_call', server: SECRET, tool: SECRET, arguments: { [SECRET]: SECRET } } }),
      // Inside an argument the colour code would be written out as text, where no later step could remove it.
      ...inField('cli-codex', { type: 'item.completed', item: { id: 'n', type: 'mcp_tool_call', server: 's', tool: 't', arguments: { key: 'plainFake\u001b[31mValue1234' } } }),
      ...inField('cli-codex', { type: 'item.updated', item: { id: 'p', type: 'todo_list', items: [{ text: SECRET, completed: false }] } }),
      ...inField('cli-codex', { type: 'turn.completed', usage: { input_tokens: SECRET, output_tokens: 1 } }),
      ...inField('cli-claude-code', { type: 'system', subtype: 'permission_denied', tool_use_id: 'T', message: SECRET }),
      ...inField('cli-opencode', { type: 'tool_use', part: { id: '1', tool: SECRET, state: { status: 'completed', input: {}, output: '', metadata: { exit: SECRET } } } }),
      ...stream().gap(SECRET),
    ];
    expect(records).toHaveLength(11);
    const text = JSON.stringify(records);
    expect(text).not.toMatch(/plainFake|Value1234/);
    expect(records[2]).toMatchObject({ id: '[redacted: DEMO_ENV]', title: 'echo [redacted: DEMO_ENV]', output: '[redacted: DEMO_ENV]' });
    expect(records[2]).not.toHaveProperty('exit');
    expect(kept(SECRET, new Map([['vault:demo-token', SECRET]]))).toContain('[redacted: demo-token]');

    // The name of an argument is text of the child too, at any depth.
    const named = { type: 'item.completed', item: { id: 'k', type: 'mcp_tool_call', server: 's', tool: 't', arguments: { list: [{ 'plainFake\u001b[31mValue1234': 1 }] } } };
    expect(JSON.stringify(inField('cli-codex', named))).toContain('[redacted: DEMO_ENV]');
    // A value of digits alone also fits a field that must hold a number.
    const digits = new Map([['DEMO_PIN', '87654321']]);
    const [counted] = stream('cli-codex', digits).line(command('x', { exit_code: 87654321 }));
    expect(counted).not.toHaveProperty('exit');
    const result = { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'T', content: 'Exit code 87654321' }] } };
    expect(JSON.stringify(stream('cli-claude-code', digits).line(JSON.stringify(result)))).not.toContain('87654321');
  });

  it('removes a secret with a colour code or an invisible character inside', () => {
    const inside = ['\u001b[31m', '\u001b]0;title\u0007', '\u200b', '\u00ad', '\ufe0f', '\u034f', '\u115f', '\u3164', '\u180b', '\u{e0100}', '\u0000', '\b', '\u2065', '\u0301', '\r'];
    for (const code of inside) {
      const text = kept(`a plainFake${code}Value1234 b`);
      expect(text, JSON.stringify(code)).toContain('a [redacted: DEMO_ENV] b');
    }
    // An escape character that starts no code would take the next letter of the value with it.
    for (const code of ['\u001b', '\u001b[']) expect(kept(`a plainFake${code}Value1234 b`), JSON.stringify(code)).toContain('[redacted: DEMO_ENV]');
    expect(kept('a cafe\u0301\rFakeValue b', new Map([['ACCENT', 'cafe\u0301FakeValue']]))).toContain('a [redacted: ACCENT] b');
    // An accent in a text that hides nothing stays.
    expect(kept('cafe\u0301')).toContain('cafe\u0301');
    // An escape code right before a value eats its first letter, so the value must go before the codes do.
    expect(kept(`a \u001b${SECRET} b`)).not.toMatch(/lainFake|Value1234/);
    // What is left is plain text, and an escape code without an end hides its own line only.
    const [record] = stream().line(command('\u001b[2J10%\r 50%\r100%\r\n\ttab\nlost \u001b]0;x\nnext'));
    expect(record?.output).toBe('100%\n    tab\nlost \nnext');
  });

  it('removes a secret at the cut point', () => {
    const parts = Array.from({ length: SECRET.length - 7 }, (_, index) => SECRET.slice(index, index + 8));
    for (let shift = -40; shift < 40; shift += 1) {
      const text = kept('x'.repeat(STEP_CAPS.output / 2 + shift) + SECRET + 'y'.repeat(STEP_CAPS.output));
      expect(parts.filter((part) => text.includes(part)), `shift ${shift}`).toEqual([]);
    }
  });

  it('removes a value of several lines', () => {
    const lines = ['fakeLineOneAAAAAAAAAAAAAAAA', 'fakeLineTwoBBBBBBBBBBBBBBBB', 'fakeLineThreeCCCCCCCCCCCCCC'];
    const known = new Map([['vault:multi', lines.join('\n')]]);
    const printed = [
      lines.join('\n'),
      lines.join('\r\n'),
      lines.map((line, index) => `   ${index + 1}\t${line}`).join('\n'),
      lines.map((line) => `+${line}`).join('\n'),
      lines[1] as string,
    ];
    for (const output of printed) {
      const text = kept(output, known);
      expect(text).not.toMatch(/LineOne|LineTwo|LineThree/);
      expect(text).toContain('[redacted: multi]');
    }

    // A line too short to be looked for alone still goes when the whole value stands there.
    const mixed = ['userFake=a', 'passFake=b1', 'fakeLongLineDDDDDDDDDDDD', '  endFake=c'];
    const wrapped = Buffer.from('fakeWrappedValue'.repeat(6)).toString('base64').match(/.{1,76}/g) as string[];
    const values: Array<[string, string[]]> = [[mixed.join('\n'), mixed], ['fakeWrappedValue'.repeat(6), wrapped]];
    const starts: Array<(index: number) => string> = [(index) => `   ${index + 1}\t`, (index) => `${index + 1}→`, () => '+', () => '-', () => '\u001b[32m+', () => '    '];
    for (const [value, rows] of values) {
      for (const start of starts) {
        const text = kept(rows.map((row, index) => start(index) + row).join('\n'), new Map([['MIXED', value]]));
        expect(text, start(0)).toContain('[redacted: MIXED]');
        for (const row of rows) expect(text, start(0)).not.toContain(row.trim());
      }
    }
    const created = {
      type: 'user',
      message: { content: [{ type: 'tool_result', tool_use_id: 'T', content: 'ok' }] },
      tool_use_result: { type: 'create', filePath: '/x', content: mixed.join('\n') },
    };
    const patch = JSON.stringify(stream('cli-claude-code', new Map([['MIXED', mixed.join('\n')]])).line(JSON.stringify(created)));
    expect(patch).not.toMatch(/userFake|passFake|endFake/);
    // A value found as it stands leaves the line starts of the rest alone.
    expect(kept(`  12\tcode\n${lines.join('\n')}\n+more`, known)).toContain('  12    code\\n[redacted: multi]\\n+more');

    // Numbered lines inside JSON inside JSON.
    const quoted = '{\n  "alphaFake": "oneOneOneOne",\n  "betaFake": "twoTwoTwoTwo"\n}';
    const numbered = quoted.split('\n').map((line, index) => `${index + 1}\t${line}`).join('\n');
    const twice = JSON.stringify(JSON.stringify({ log: numbered }));
    expect(kept(twice, new Map([['QUOTED', quoted]]))).not.toMatch(/oneOne|twoTwo/);
  });

  it('removes each line of a dotenv key of several lines', () => {
    const lines = ['fakeKeyLineOneAAAA', 'fakeKeyLineTwoBBBB', 'fakeKeyLineTriCCCC'];
    for (const text of [`DEPLOY_KEY="${lines.join('\\n')}"\n`, `DEPLOY_KEY="${lines.join('\n')}"\n`]) {
      const checkout = tempDir();
      writeFileSync(join(checkout, '.env'), text);
      const known = collectKnownSecrets({}, checkout);
      for (const line of lines) expect(kept(`a ${line} b`, known), text).toContain('a [redacted: .env:DEPLOY_KEY (line breaks)] b');
    }
  });

  // No line of this value is long enough to be looked for alone.
  const shortLines = ['userFake: a', 'passFake=b1', '', '  42-endFake'];
  const shortKnown = new Map([['SHORT', shortLines.join('\n')]]);

  it.each<[string, (line: string, index: number) => string]>([
    ['a file name and a line number', (line, index) => `src/2026-12-22-my notes.txt:${index + 9}:${line}`],
    ['a file name, a line and a column', (line, index) => `notes.txt:${index + 9}:5:${line}`],
    ['the file name and number of a line beside a match', (line, index) => `src/2026-12-22-notes.txt${index === 1 ? `:${index + 9}:` : `-${index + 9}-`}${line}`],
    ['the name and number of a file without an ending', (line, index) => `conf/demo-${index + 9}-${line}`],
    ['a file name', (line) => `src/2026-12-22-notes.txt:${line}`],
    ['a quote mark', (line) => `> ${line}`],
    ['a quote mark in a quote', (line) => `>> ${line}`],
  ])('removes a value of short lines behind %s', (_name, start) => {
    const text = kept(`before\n${shortLines.map(start).join('\n')}\nafter`, shortKnown);
    expect(text).toContain('before\\n[redacted: SHORT]\\nafter');
    expect(text).not.toMatch(/userFake|passFake|endFake/);
  });

  it('removes a value of short lines behind several kinds of line starts in one text', () => {
    const starts: Array<(line: string, index: number) => string> = [(line, index) => `${index + 1}\t${line}`, (line) => `> ${line}`, (line) => `notes.txt:${line}`];
    const text = kept(starts.map((start) => shortLines.map(start).join('\n')).join('\n+then: 1\n'), shortKnown);
    // What stands around a value keeps its own line starts.
    expect(text).toContain('"[redacted: SHORT]\\n+then: 1\\n[redacted: SHORT]\\n+then: 1\\n[redacted: SHORT]"');
  });

  it('leaves ordinary text with a file name or a quote mark before each line as it is', () => {
    const output = 'src/app.ts:12:const a = 1;\nsrc/app.ts-13-const b = 2;\nnotes.txt:port: 1\n> quoted\n>> twice\nnote: done';
    expect(stream('cli-codex', shortKnown).line(command(output))).toMatchObject([{ output }]);
  });

  it('writes no half of a surrogate pair', () => {
    const half = '\ud83d';
    const [record] = stream().line(command(`a ${half} b \ude00 \ud83d\ude00`, { command: `echo ${half}`, id: `i${half}` }));
    expect(record).toMatchObject({ id: 'i\ufffd', title: 'echo \ufffd', output: 'a \ufffd b \ufffd \ud83d\ude00' });
    const nested = { type: 'item.completed', item: { id: 'm', type: 'mcp_tool_call', server: 's', tool: 't', arguments: { [half]: half } } };
    expect(stream().line(JSON.stringify(nested))).toMatchObject([{ title: '{"\ufffd":"\ufffd"}' }]);
  });

  it('removes encoded forms and key shapes', () => {
    const value = 'fake/Example+Value"77\\demo-key';
    const known = new Map([['DEMO', value], ['DATABASE_URL', 'postgres://app:s3cret%2FPart99@db/x']]);
    const base64 = Buffer.from(value).toString('base64');
    const percent = encodeURIComponent(value).replace(/%[0-9A-F]{2}/g, (code) => code.toLowerCase());
    const forms = [base64, `${base64.slice(0, 20)}\n${base64.slice(20)}`, JSON.stringify({ k: value }), JSON.stringify(JSON.stringify({ k: value })), percent];
    for (const form of forms) {
      const text = kept(form, known);
      expect(text, form).toContain('[redacted: DEMO]');
      expect(text, form).not.toMatch(/Example/);
      expect(text, form).not.toContain(base64.slice(0, 20));
    }
    for (const password of ['s3cret%2FPart99', 's3cret/Part99']) {
      expect(kept(`password: ${password}`, known)).toContain('password: [redacted: DATABASE_URL]');
    }
    // An at sign inside a password is not allowed there, but clients take it.
    expect(kept('password: pa@ssFake99', new Map([['URL', 'postgres://app:pa@ssFake99@db/x?to=a@b']]))).toContain('password: [redacted: URL]');

    // The shapes are put together here, so a scan of this repository for keys finds none in this file.
    const begin = (name: string): string => `-----BEGIN ${name}-----`;
    const block = `${begin('PGP PRIVATE KEY BLOCK')}\nfakeBody\n-----END PGP PRIVATE KEY BLOCK-----`;
    const shapes = [
      `${block}`,
      `${begin('PRIVATE KEY')}\nfakeBody with no end`,
      `Authorization: Bearer ${'fakeBody'.repeat(3)}`,
      `eyJ${'a'.repeat(20)}.${'fakeBody'.repeat(3)}.${'c'.repeat(20)}`,
      ...['ghp_', 'github_pat_', 'glpat-', 'sk-ant-', 'sk-proj-', 'sk-', 'xoxb-', 'AIza'].map((prefix) => prefix + 'fakeBody'.repeat(5)),
      `AKIA${'FAKEBODY'.repeat(2)}`,
    ];
    for (const shape of shapes) {
      const text = kept(`before ${shape}`, new Map());
      expect(text, shape).toContain('[redacted: key-like text]');
      expect(text, shape).not.toMatch(/fakeBody/i);
    }
    expect(kept(`${block} after`, new Map())).toContain('[redacted: key-like text] after');
  });

  it('a secret added later is removed', () => {
    const steps = stream('cli-codex', new Map());
    expect(JSON.stringify(steps.line(command(SECRET)))).toContain(SECRET);
    steps.addSecret('RUN_TOKEN', SECRET);
    expect(steps.line(command(SECRET))).toMatchObject([{ output: '[redacted: RUN_TOKEN]' }]);
  });

  it('notes a known secret too short to hide once per run, and none for one long enough', () => {
    const short = 'tiny7xy';
    const steps = stream('cli-codex', new Map([['vault:short-token', short], ['DEMO_ENV', SECRET]]));
    const records = [...steps.first(RUN, 'Say hello.'), ...steps.line(command('echo hi'))];
    const notes = records.filter((record) => record.type === 'note');
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ level: 'warn', text: 'The secret short-token has fewer than 8 characters, so it is not hidden here' });
    expect(JSON.stringify(records)).not.toContain(short);
    const longEnough = stream('cli-codex', new Map([['DEMO_ENV', 'exactly8']]));
    expect(longEnough.first(RUN, 'Say hello.').filter((record) => record.type === 'note')).toEqual([]);
  });

  it('cuts by size', () => {
    const rows = Array.from({ length: 5000 }, (_, index) => `row ${index}`);
    const output = rows.join('\n');
    const [record] = stream().line(command(output, { command: 'c'.repeat(300) }));
    expect(record?.title).toHaveLength(STEP_CAPS.title);
    const kept16 = String(record?.output);
    expect(kept16.length).toBeLessThanOrEqual(STEP_CAPS.output);
    expect(kept16.startsWith('row 0\n')).toBe(true);
    expect(kept16.endsWith('\nrow 4999')).toBe(true);
    const cut = record?.cut as { at: number; lines: number; chars: number };
    // What stands there and what went make up the whole output.
    expect(cut.lines + kept16.split('\n').length).toBe(rows.length);
    expect(cut.chars + kept16.length - 1).toBe(output.length);
    expect(kept16.split('\n')[cut.at]).not.toBe(`row ${cut.at}`);
    // Without a line break near the cut both ends still stay, and no character is cut in two.
    expect(JSON.stringify(stream().line(command('😀'.repeat(20_000))))).not.toMatch(/\\ud/);

    const steps = stream();
    const start = (id: string): StepRecord[] => steps.line(JSON.stringify({ type: 'item.started', item: { id, type: 'command_execution', command: 'demo' } }));
    start('open');
    const all: StepRecord[] = [];
    let bytes = 0;
    let small = 0;
    for (let turn = 0; turn < 20_000 && all.at(-1)?.type !== 'gap'; turn += 1) {
      for (const next of steps.line(command('z'.repeat(bytes < STEP_CAPS.smallFrom ? 20_000 : 600)))) {
        all.push(next);
        if (next.type !== 'tool') continue;
        if (bytes >= STEP_CAPS.smallFrom + 2000) {
          expect(String(next.output).length).toBeLessThanOrEqual(STEP_CAPS.smallBody);
          small += 1;
        } else if (bytes < STEP_CAPS.smallFrom - 2000) {
          expect(String(next.output).length).toBeGreaterThan(STEP_CAPS.smallBody);
        }
        bytes += JSON.stringify(next).length + 1;
      }
    }
    expect(small).toBeGreaterThan(0);
    expect(all.at(-1)).toMatchObject({ type: 'gap', why: 'file-full' });
    expect(bytes).toBeLessThanOrEqual(STEP_CAPS.file);
    // After that only the steps still open are closed.
    expect(start('late')).toEqual([]);
    expect(steps.line(command('late output', { id: 'late' }))).toEqual([]);
    const [closed] = steps.line(command('late output', { id: 'open' }));
    expect(closed).toEqual({ v: 1, seq: (all.at(-1)?.seq ?? 0) + 1, at: AT, type: 'tool', id: 'open', state: 'ok', exit: 0 });
  });

  it('a line that is too long', () => {
    const steps = stream('cli-claude-code', new Map());
    const use = (id: string, parent: string | null): string =>
      JSON.stringify({ type: 'assistant', uuid: id, parent_tool_use_id: parent, message: { id: 'm', content: [{ type: 'tool_use', id, name: 'Read', input: { file_path: 'shot.png' } }] } });
    steps.line(use('T1', null));
    steps.line(use('T2', 'T1'));
    // The line also names the call it runs under, which goes on working.
    const head = '{"type":"user","message":{"content":[{"type":"tool_result","tool_use_id":"T2","content":[{"type":"image"';
    expect(steps.tooLong(head, 'AAAA"}}]}]},"parent_tool_use_id":"T1"}')).toMatchObject([{ seq: 3, type: 'tool', id: 'T2', state: 'ended', why: 'result too large to show' }]);
    expect(steps.tooLong('{"type":"user"', 'AAAA')).toMatchObject([{ seq: 4, type: 'gap', why: 'line-too-long' }]);
    expect(steps.tooLong('', '"tool_result_meta":[{"id":"T1"}]}')).toMatchObject([{ id: 'T1', state: 'ended' }]);
    expect(stream().line(command('z'.repeat(STEP_CAPS.line)))).toMatchObject([{ type: 'gap', why: 'line-too-long' }]);
  });

  it('cleaning cost grows in line with the text', () => {
    const slow: Record<string, (size: number) => string> = {
      'carriage returns': (size) => `${'\r'.repeat(size)}x`,
      'spaces and breaks': (size) => ' \n'.repeat(size / 2),
      'token letters': (size) => 'eyJ'.repeat(size / 3),
      'key heads': (size) => `-----BEGIN ${'PRIVATE KEY'}-----`.repeat(size / 27),
      'key ends': (size) => '-----END '.repeat(size / 9),
      'open escape codes': (size) => '\u001b]'.repeat(size / 2),
      'escape numbers': (size) => `\u001b[${'0;'.repeat(size / 2)}`,
      'combining marks': (size) => '\u0301\u0323'.repeat(size / 2),
      'line numbers': (size) => '1 \n'.repeat(size / 3),
      'quote marks': (size) => '> '.repeat(size / 2),
      'file name ends': (size) => '.a-1'.repeat(size / 4),
      'spaces before a digit': (size) => `${' '.repeat(size / 2)}${'1'.repeat(size / 2)}`,
      'half values': (size) => 'plainFake'.repeat(size / 9),
    };
    const cost = (text: string): number => {
      const steps = stream();
      const begin = performance.now();
      steps.line(text);
      return performance.now() - begin;
    };
    for (const [name, build] of Object.entries(slow)) {
      const [small, large] = [command(build(20_000)), command(build(160_000))];
      const limit = 40 * Math.max(Math.min(...Array.from({ length: 5 }, () => cost(small))), 1);
      // A busy machine slows single runs, so one run under the limit is enough. Work that grows faster than the text never gets there.
      let best = Infinity;
      for (let turn = 0; turn < 40 && best > limit; turn += 1) best = Math.min(best, cost(large));
      expect(best, name).toBeLessThanOrEqual(limit);
    }
  });
});

describe('a Vibe run that shows its steps', () => {
  it('vibe arguments ask for a stream only when the steps are on', async () => {
    const built = { command: 'vibe', args: ['--prompt-file', 'p', '--output-dir', 'o', '--auto-approve'] };
    expect(withLiveStepArgs('cli-mistral-vibe', built, '/answer')).toEqual({ built: { ...built, args: [...built.args, '--output', 'streaming'] }, outputFormat: 'vibe-stream' });
    // A line that already names its output keeps it, and a line of another shape is left alone.
    for (const args of [[...built.args, '--output', 'json'], ['-c', 'exit']]) {
      expect(withLiveStepArgs('cli-mistral-vibe', { command: 'vibe', args }, '/answer')).toEqual({ built: { command: 'vibe', args } });
    }

    const world = botWorld();
    /** The arguments without the paths that differ between any two runs. */
    const argsOf = (outcome: RunOutcome): string[] =>
      (stubReceipt(world, outcome.runId as string) as unknown as { argv: string[] }).argv.map((arg) => (arg.startsWith('/') ? 'PATH' : arg));
    writeBot(world, 'viber', vibeBot('Review the notes.'));
    const on = await runBot(world.input('viber'));
    expect(on).toMatchObject({ kind: 'completed', answer: 'Read the notes.' });
    expect(argsOf(on).slice(-2)).toEqual(['--output', 'streaming']);
    writeConfig(world.checkoutRoot, { identity: IDENTITY, live_steps: false });
    const off = await runBot(world.input('viber'));
    expect(off).toMatchObject({ kind: 'completed', answer: 'Read the notes.\n' });
    expect(argsOf(off)).toEqual(argsOf(on).slice(0, -2));
    expect(recordOf(world, off)).not.toHaveProperty('outputFormat');
  });

  it('vibe answer comes from the last message that was kept', async () => {
    const say = (id: string, texts: string[], outcome: string | null = 'committed'): string =>
      vibeEntry('message', { id, role: 'assistant', content: texts.map((text) => ({ type: 'text', text })), outcome: outcome === null ? null : { type: outcome } });
    const answer = (...lines: string[]): string | null => runAnswerText('cli-mistral-vibe', 'vibe-stream', lines.join('\n'), '/no/such/file');
    const user = vibeEntry('message', { id: 'u', role: 'user', content: [{ type: 'text', text: 'Do it.' }] });
    expect(answer(user, say('a', ['First.']), say('b', ['Done.', 'Really.'], null))).toBe('Done.\n\nReally.');
    // A draft Vibe threw away and a message without a word are no answer, as in Vibe's own text output.
    expect(answer(say('a', ['Kept.']), say('b', ['Thrown away.'], 'discarded'), say('c', []), say('d', [' ']), 'null', 'A warning.')).toBe('Kept.');
    // An entry that cannot be read may have held the real answer and a question in it, so the words before it are not taken for one.
    expect(answer(say('a', ['I will look.']), say('b', ['[NEEDS-DECISION] Delete them?']).slice(0, -9))).toBeNull();
    expect(answer(say('a', ['I will look.']), vibeEntry('message', { id: 'b', role: 'assistant', content: 'Of another shape.' }))).toBeNull();
    expect(answer('{"type":"mess', say('a', ['Done.']))).toBe('Done.');
    expect(answer(user, vibeEffect('e', { kind: 'shell' }, done({ output: '[NEEDS-DECISION] no' })))).toBeNull();
    expect(answer('Plain text.')).toBeNull();

    const world = botWorld();
    writeBot(world, 'viber', vibeBot('Review the notes.\nSTUB:decide=Delete the stale notes?\nSTUB:option=delete'));
    const parked = await runBot(world.input('viber'));
    expect(parked.kind).toBe('awaiting-decision');
    const item = readNeedsYouItem(world.stateRoot, IDENTITY, parked.runId as string);
    if (!item.ok) throw new Error(item.reason);
    expect(item.value).toMatchObject({ question: 'Delete the stale notes?', options: ['delete'] });
    const record = recordOf(world, parked);
    expect(record.outputFormat).toBe('vibe-stream');
    // No tool result was read for a hidden instruction, and any other reason would block a standing grant.
    expect(record.contentScan).toEqual({ status: 'unavailable', reason: 'no-tool-results-in-stream' });

    // Without the words of the bot nobody knows whether it asked something, so the run does not count as done.
    writeBot(world, 'silent', vibeBot('Review the notes.\nSTUB:no-answer').replace('id: viber', 'id: silent'));
    const silent = await runBot(world.input('silent'));
    expect(silent).toMatchObject({ kind: 'failed', reason: 'answer-unreadable', class: 'environment' });

    // A run recorded before the stream holds its answer as plain text.
    const { outputFormat, ...old } = record;
    expect(outputFormat).toBe('vibe-stream');
    expect(validateRunRecord(old).ok).toBe(true);
    const log = `An answer in plain text.\n${say('a', ['Not this.'])}\n`;
    writeFileSync(join(old.evidence.runFolder, 'stdout.log'), log);
    expect(readRunAnswer(world.stateRoot, old, world.env)).toBe(log);
    expect(readRunAnswer(world.stateRoot, record, world.env)).toBe('Not this.');
  });

  it('vibe export that names an unfinished run still fails it', async () => {
    const world = botWorld();
    writeBot(world, 'viber', vibeBot('Review the notes.\nSTUB:export-exit=3'));
    const outcome = await runBot(world.input('viber'));
    expect(outcome).toMatchObject({ kind: 'failed', reason: 'vibe-run-unfinished', class: 'environment' });
    expect(recordOf(world, outcome).outputFormat).toBe('vibe-stream');
  });

  it('vibe secret with a quote inside is in neither the log nor the steps', async () => {
    const value = 'plainFake"Value1234';
    const world = botWorld({ PLANTED_TOKEN: value });
    const file = join(world.home, 'printed.txt');
    writeFileSync(file, `token ${value} end\n`);
    writeBot(world, 'viber', vibeBot(`Review the notes.\nSTUB:cat=${file}`));
    const outcome = await runBot(world.input('viber'));
    expect(outcome.kind).toBe('completed');
    const { runFolder } = recordOf(world, outcome).evidence;
    for (const name of ['stdout.log', 'events.jsonl']) {
      const text = readFileSync(join(runFolder, name), 'utf8');
      expect(text, name).toContain('token [redacted: PLANTED_TOKEN] end');
      expect(text, name).not.toMatch(/plainFake|Value1234/);
    }
  });
});

/** The folder Pi keeps the sessions of one working folder in. */
function piFolder(home: string, cwd: string): string {
  return join(home, '.pi', 'agent', 'sessions', `--${cwd.replace(/^\//, '').replaceAll('/', '-')}--`);
}

/**
 * A child that takes Pi's place. It keeps a session file as Pi does, and it prints events when it is asked for them and
 * its last answer when it is not. It is started as a program of its own, because node would read `-p` as its own flag.
 */
function piScript(script: string): string {
  const file = join(tempDir(), 'child.cjs');
  writeFileSync(file, `#!${process.execPath}
    const fs = require('node:fs');
    const isJson = process.argv.includes('--mode');
    const id = process.argv[process.argv.indexOf('--session-id') + 1];
    const folder = process.env.HOME + '/.pi/agent/sessions/--' + process.cwd().slice(1).replaceAll('/', '-') + '--';
    const session = folder + '/2026-12-22T10-00-00-000Z_' + id + '.jsonl';
    const append = (entry) => { fs.mkdirSync(folder, { recursive: true }); fs.appendFileSync(session, JSON.stringify(entry) + '\\n'); };
    const print = (event) => { if (isJson) process.stdout.write(JSON.stringify(event) + '\\n'); };
    let last = '';
    const say = (text, fields) => {
      const message = { role: 'assistant', content: [{ type: 'text', text }], stopReason: 'stop', ...fields };
      last = text;
      append({ type: 'message', id: text, message });
      print({ type: 'message_end', message });
    };
    const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
    print({ type: 'session', version: 3, id, cwd: process.cwd() });
    (async () => { ${script} })().then(() => { if (!isJson) process.stdout.write(last); });
  `, { mode: 0o755 });
  return file;
}

function piChild(script: string): CommandBuilder {
  const command = piScript(script);
  return () => ({ command, args: ['-p', 'PROMPT'] });
}

function piBot(extra = ''): string {
  return `---\nid: piper\ntrigger: {kind: manual}\nruntime: {kind: cli-pi, model: opencode-go/deepseek-v4.1-flash}\nisolation: shared\nsandbox: read-only\n${extra}---\nTidy the notes.\n`;
}

function stepsOf(world: BotWorld, outcome: RunOutcome): StepRecord[] {
  return readFileSync(join(recordOf(world, outcome).evidence.runFolder, 'events.jsonl'), 'utf8').trimEnd().split('\n').map((line) => JSON.parse(line) as StepRecord);
}

/** Park a Pi run on a question and answer it, so that the next run reopens its session. */
async function parkedPi(world: BotWorld, buildCommand: CommandBuilder): Promise<{ kind: 'resume'; requestId: string; itemId: string }> {
  const parked = await runBot(world.input('piper', { buildCommand }));
  if (parked.kind !== 'awaiting-decision') throw new Error(`expected a parked run, got ${JSON.stringify(parked)}`);
  const item = readNeedsYouItem(world.stateRoot, IDENTITY, parked.itemId);
  if (!item.ok) throw new Error(item.reason);
  const answeredAt = new Date().toISOString();
  const grants = item.value.grants ?? null;
  writeNeedsYouItem(world.stateRoot, {
    ...item.value,
    answer: { text: 'keep them', answeredAt, by: 'ada', scope: 'once' },
    grants: grants === null ? null : { ...grants, scope: 'once', grantedBy: 'ada', grantedAt: answeredAt },
  });
  return { kind: 'resume', requestId: 'rq-resume-pi', itemId: parked.itemId };
}

describe('a Pi run that shows its steps', () => {
  it('pi lookup finds the file by its id and takes no link', () => {
    const home = tempDir();
    const cwd = tempDir();
    const id = sessionIdFor('run-1');
    expect(findPiSessionFile(home, cwd, id)).toBeNull();
    const folder = piFolder(home, cwd);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, `2026_${sessionIdFor('run-2')}.jsonl`), '');
    expect(findPiSessionFile(home, cwd, id)).toBeNull();
    const target = join(home, 'target.jsonl');
    writeFileSync(target, '');
    symlinkSync(target, join(folder, `2025_${id}.jsonl`));
    expect(findPiSessionFile(home, cwd, id)).toBeNull();
    writeFileSync(join(folder, `2026_${id}.jsonl`), '');
    expect(findPiSessionFile(home, cwd, id)).toBe(join(folder, `2026_${id}.jsonl`));
    // Pi names the folder by its real place, whatever link led there.
    const link = join(home, 'link');
    symlinkSync(cwd, link);
    expect(findPiSessionFile(home, link, id)).toBe(join(folder, `2026_${id}.jsonl`));
    expect(findPiSessionFile(home, join(cwd, 'gone'), id)).toBeNull();
  });

  it('pi steps come from what it prints, and its last message is the answer', async () => {
    const world = botWorld();
    writeBot(world, 'piper', piBot());
    const outcome = await runBot(world.input('piper', { buildCommand: piChild("say('Looking.'); await sleep(300); say('Done.');") }));
    expect(outcome).toMatchObject({ kind: 'completed', answer: 'Done.' });
    expect(recordOf(world, outcome).outputFormat).toBe('pi-json');
    const steps = stepsOf(world, outcome);
    expect(steps.map((step) => step.type)).toEqual(['run', 'task', 'say', 'usage', 'say', 'usage', 'end']);
    expect(steps.filter((step) => step.type === 'say').map((step) => step.text)).toEqual(['Looking.', 'Done.']);
  });

  it('pi session that is reopened gives only what this run added', async () => {
    const world = botWorld();
    writeBot(world, 'piper', piBot());
    const request = await parkedPi(world, piChild("say('Old words.'); say('[NEEDS-DECISION] Delete them?');"));
    const resumed = await runBot(world.input('piper', { request, buildCommand: piChild("say('New words.');") }));
    expect(resumed).toMatchObject({ kind: 'completed', answer: 'New words.' });
    expect(stepsOf(world, resumed).filter((step) => step.type === 'say').map((step) => step.text)).toEqual(['New words.']);
  });

  it('pi answer that failed fails the run although Pi exits with 0', async () => {
    const world = botWorld();
    writeBot(world, 'piper', piBot());
    const crashed = await runBot(world.input('piper', { buildCommand: piChild("say('Looking.'); say('', { stopReason: 'error', errorMessage: 'the model returned nonsense' });") }));
    expect(crashed).toMatchObject({ kind: 'failed' });
    expect(crashed).not.toMatchObject({ reason: 'provider-unavailable' });
    const refused = await runBot(world.input('piper', { buildCommand: piChild("say('', { stopReason: 'error', errorMessage: '429 Too Many Requests: rate limit reached' });") }));
    expect(refused).toMatchObject({ kind: 'failed', reason: 'provider-unavailable' });
  });
});

describe('the stall bound of Pi and Vibe', () => {
  // A minute lasts three seconds here, which is far more than a busy computer needs between two writes.
  const limits = { minuteMs: 3000, controlPollMs: 50 };
  const STALL = 'budget: {maxDurationMinutes: 20}\nstall_minutes: 1\n';

  it.each([
    ['prints its steps', ''],
    ['keeps its steps in its session file', 'live_steps: false\n'],
  ])('stall: a Pi run that %s lives while they grow and ends once they stop', async (_name, off) => {
    const world = botWorld();
    writeBot(world, 'piper', piBot(STALL + off));
    const growing = await runBot(world.input('piper', { ...limits, buildCommand: piChild("for (let n = 0; n < 24; n += 1) { say('step ' + n); await sleep(300); }") }));
    expect(growing, JSON.stringify(growing)).toMatchObject({ kind: 'completed', answer: 'step 23' });
    const silent = await runBot(world.input('piper', { ...limits, buildCommand: piChild("say('one'); await sleep(60000);") }));
    expect(silent).toMatchObject({ kind: 'failed', reason: STALLED });
  });

  it('stall: a Pi run that shows no steps and has no session file of its own is never ended', async () => {
    const world = botWorld();
    writeBot(world, 'piper', piBot(`${STALL}live_steps: false\n`));
    const missing = await runBot(world.input('piper', { ...limits, buildCommand: piChild("await sleep(7000); last = 'Printed.';") }));
    expect(missing, JSON.stringify(missing)).toMatchObject({ kind: 'completed', answer: 'Printed.' });
    // The file of the earlier run is there, but nothing says that this child writes to it.
    const request = await parkedPi(world, piChild("say('[NEEDS-DECISION] Delete them?');"));
    const untouched = await runBot(world.input('piper', { ...limits, request, buildCommand: piChild("await sleep(7000); last = 'Printed.';") }));
    expect(untouched, JSON.stringify(untouched)).toMatchObject({ kind: 'completed', answer: 'Printed.' });
    // A file taken away again says nothing about the child either.
    const removed = await runBot(world.input('piper', { ...limits, buildCommand: piChild("say('one'); await sleep(500); fs.rmSync(session); await sleep(7000); last = 'Printed.';") }));
    expect(removed, JSON.stringify(removed)).toMatchObject({ kind: 'completed', answer: 'Printed.' });
  });

  it('pi answer that failed fails a sandboxed run too', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('sandbox-wt-base-'), SKILLED_BOTS_FAKE_SANDBOX_ROOT: tempDir('sandbox-fake-root-') });
    const bin = tempDir();
    const printed = piMessage({ role: 'assistant', content: [], stopReason: 'error', errorMessage: 'the model returned nonsense' });
    writeFileSync(join(bin, 'pi'), `#!/bin/sh\necho '${printed}'\n`, { mode: 0o755 });
    world.env.PATH = `${bin}:${world.env.PATH}`;
    writeConfig(world.checkoutRoot, { identity: IDENTITY, sandbox: { provider: 'fake' } });
    writeBot(world, 'piper', piBot().replace('isolation: shared', 'isolation: worktree'));
    commitAll(world.checkoutRoot);
    expect(await runBot(world.input('piper'))).toMatchObject({ kind: 'failed', reason: 'crash' });
  });

  it('stall: a Vibe run is judged only while it streams', async () => {
    const world = botWorld();
    writeBot(world, 'viber', vibeBot('Review the notes.', STALL));
    const quiet = piChild('await sleep(7000);');
    expect(await runBot(world.input('viber', { ...limits, buildCommand: quiet }))).toMatchObject({ kind: 'failed', reason: STALLED });
    writeConfig(world.checkoutRoot, { identity: IDENTITY, live_steps: false });
    expect(await runBot(world.input('viber', { ...limits, buildCommand: quiet }))).not.toMatchObject({ reason: STALLED });
  });

  it('stall: a Pi run in a sandbox is not judged and shows its steps at its end', async () => {
    const world = botWorld({ SPECKIT_WORKTREE_BASE: tempDir('sandbox-wt-base-'), SKILLED_BOTS_FAKE_SANDBOX_ROOT: tempDir('sandbox-fake-root-') });
    const bin = tempDir();
    const printed = piMessage({ role: 'assistant', content: [{ type: 'text', text: 'Printed.' }], stopReason: 'stop' });
    writeFileSync(join(bin, 'pi'), `#!/bin/sh\nsleep 7\necho '${printed}'\n`, { mode: 0o755 });
    world.env.PATH = `${bin}:${world.env.PATH}`;
    writeConfig(world.checkoutRoot, { identity: IDENTITY, sandbox: { provider: 'fake' } });
    writeBot(world, 'piper', piBot(STALL).replace('isolation: shared', 'isolation: worktree'));
    commitAll(world.checkoutRoot);
    const outcome = await runBot(world.input('piper', limits));
    expect(outcome, JSON.stringify(outcome)).toMatchObject({ kind: 'completed', answer: 'Printed.' });
    expect(existsSync(join(world.home, '.pi'))).toBe(false);
    expect(recordOf(world, outcome).outputFormat).toBe('pi-json');
    expect(stepsOf(world, outcome).map((step) => step.type)).toEqual(['run', 'task', 'say', 'usage', 'end']);
  });
});
