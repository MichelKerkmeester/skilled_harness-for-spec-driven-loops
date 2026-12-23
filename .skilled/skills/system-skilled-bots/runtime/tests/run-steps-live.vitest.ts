// ───────────────────────────────────────────────────────────────────
// MODULE: Live Run Steps Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove that a thought is written while it grows, only with its
// new letters and only as far as the hold-back rule lets it, and that the
// finished step comes under the same id. Every secret below is invented.

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { runAnswerText } from '../lib/dispatch.js';
import { createStepStream, PI_ANSWER_FAILED, readPiFinal, STEP_CAPS } from '../lib/run-steps.js';

import type { StepRecord, StepStream } from '../lib/run-steps.js';

// The rule can be made to throw, which no text is known to do.
const control = vi.hoisted(() => ({ breaksRule: false }));

vi.mock('../lib/hold-back.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/hold-back.js')>();
  return {
    ...actual,
    createHoldBack: (values: readonly string[]) => {
      const rule = actual.createHoldBack(values);
      if (!control.breaksRule) return rule;
      return () => {
        throw new Error('broken');
      };
    },
  };
});

afterEach(() => {
  control.breaksRule = false;
});

const SECRET = 'correct horse battery staple';

function stream(kind: string, known: ReadonlyMap<string, string> = new Map([['PHRASE', SECRET]])): StepStream {
  return createStepStream({ kind, known, now: () => '2026-12-22T10:00:00.000Z' });
}

const claudeEvent = (event: Record<string, unknown>, parent: string | null = null): string => JSON.stringify({ type: 'stream_event', event, parent_tool_use_id: parent });
const claudeOpen = (message: string, index: number, type: string, parent: string | null = null): string[] => [
  claudeEvent({ type: 'message_start', message: { id: message } }, parent),
  claudeEvent({ type: 'content_block_start', index, content_block: { type } }, parent),
];
const claudeThought = (index: number, thinking: string, parent: string | null = null): string =>
  claudeEvent({ type: 'content_block_delta', index, delta: { type: 'thinking_delta', thinking } }, parent);
const claudeBlock = (message: string, block: Record<string, unknown>, parent: string | null = null): string =>
  JSON.stringify({ type: 'assistant', uuid: 'u1', parent_tool_use_id: parent, message: { id: message, content: [block] } });

const piStart = JSON.stringify({ type: 'message_start', message: { role: 'assistant', content: [] } });
const piPiece = (type: string, contentIndex: number, delta: string): string => JSON.stringify({ type: 'message_update', assistantMessageEvent: { type, contentIndex, delta } });
const piEnd = (fields: Record<string, unknown>): string => JSON.stringify({ type: 'message_end', message: { role: 'assistant', stopReason: 'stop', ...fields } });

const piCall = (id: string, name = 'bash'): string => piEnd({ stopReason: 'toolUse', content: [{ type: 'toolCall', id, name, arguments: { command: 'npm test' } }] });
const piOutput = (id: string, text: string, isEnd = false, toolName = 'bash'): string =>
  JSON.stringify({ type: 'tool_execution_update', toolCallId: id, toolName, args: {}, partialResult: { content: text === '' ? [] : [{ type: 'text', text }], details: isEnd ? { truncation: { truncated: true } } : {} } });
const piResult = (id: string, text: string): string =>
  JSON.stringify({ type: 'message_end', message: { role: 'toolResult', toolCallId: id, toolName: 'bash', content: [{ type: 'text', text }], isError: false } });

const feed = (steps: StepStream, lines: string[]): StepRecord[] => lines.flatMap((line) => [...steps.line(line), ...steps.flush()]);
const added = (records: StepRecord[]): string => records.map((record) => String(record.add ?? '')).join('');

describe('a text that grows', () => {
  it('writes no more letters than a thought of 16 KB in 1,000 pieces holds', () => {
    const steps = stream('cli-pi');
    const text = 'the form reports a timeout before it changes '.repeat(400).slice(0, STEP_CAPS.text).trimEnd();
    const size = Math.ceil(text.length / 1000);
    const pieces = Array.from({ length: 1000 }, (_, index) => text.slice(index * size, (index + 1) * size)).filter((piece) => piece !== '');
    const live = feed(steps, [piStart, ...pieces.map((piece) => piPiece('thinking_delta', 0, piece))]);
    expect(live.length).toBeGreaterThan(100);
    expect(live.every((record) => record.type === 'thinking' && record.id === 'm1:0' && !('text' in record))).toBe(true);
    expect(added(live).length).toBeLessThanOrEqual(text.length);
    expect(text.startsWith(added(live))).toBe(true);
    // Only the last word waits for the end.
    expect(text.length - added(live).length).toBeLessThan(20);
    expect(live.map((record) => record.seq)).toEqual(live.map((_, index) => index + 1));

    const [finished] = steps.line(piEnd({ content: [{ type: 'thinking', thinking: text }] }));
    expect(finished).toMatchObject({ type: 'thinking', id: 'm1:0', text });
    expect(finished).not.toHaveProperty('add');
    expect(steps.isGrowing()).toBe(false);
  });

  it('gives the pieces and the finished block of Claude Code one id, for a subagent apart', () => {
    const steps = stream('cli-claude-code');
    const live = feed(steps, [
      ...claudeOpen('msg_1', 0, 'thinking'),
      claudeThought(0, 'Look at the '),
      ...claudeOpen('msg_2', 0, 'thinking', 'T1'),
      claudeThought(0, 'A helper reads ', 'T1'),
      claudeThought(0, 'notes first. '),
      claudeEvent({ type: 'content_block_delta', index: 0, delta: { type: 'signature_delta', signature: 'x' } }),
    ]);
    expect(live).toMatchObject([
      { type: 'thinking', id: 'msg_1:0', add: 'Look at the' },
      { type: 'thinking', id: 'msg_2:0', add: 'A helper reads', parent: 'T1' },
      { type: 'thinking', id: 'msg_1:0', add: ' notes first.' },
    ]);
    expect(steps.line(claudeBlock('msg_1', { type: 'thinking', thinking: 'Look at the notes first.' }))).toMatchObject([{ id: 'msg_1:0', text: 'Look at the notes first.' }]);
    expect(steps.isGrowing()).toBe(true);
    expect(steps.line(claudeBlock('msg_2', { type: 'thinking', thinking: 'A helper reads on.' }, 'T1'))).toMatchObject([{ id: 'msg_2:0', text: 'A helper reads on.' }]);
    expect(steps.isGrowing()).toBe(false);
    expect(steps.unread()).toBe(0);
  });

  it('shows nothing of a secret that comes in pieces', () => {
    const steps = stream('cli-pi');
    const live = feed(steps, [piStart, ...`I found ${SECRET} in it now. `.split(/(?<= )/).map((piece) => piPiece('text_delta', 0, piece))]);
    expect(added(live)).toBe('I found [redacted: PHRASE] in it now.');
    // Before the last word of the value came, nothing of it stood in the file.
    expect(live.map((record) => record.add)).toEqual(['I', ' found', ' [redacted: PHRASE]', ' in', ' it', ' now.']);
  });

  it('hides a secret that is only known since the text began', () => {
    const steps = stream('cli-pi', new Map());
    expect(added(feed(steps, [piStart, piPiece('text_delta', 0, 'The token is ')]))).toBe('The token is');
    steps.addSecret('run-token', 'madeForThisRun1234');
    expect(added(feed(steps, [piPiece('text_delta', 0, 'madeForThisRun1234 and '), piPiece('text_delta', 0, 'more ')]))).toBe(' [redacted: run-token] and more');
  });

  it('stops at a line that is written over, and the finished step still comes', () => {
    const steps = stream('cli-pi');
    expect(added(feed(steps, [piStart, piPiece('text_delta', 0, 'ten percent done ')]))).toBe('ten percent done');
    expect(feed(steps, [piPiece('text_delta', 0, '\rall of it is done '), piPiece('text_delta', 0, 'and more ')])).toEqual([]);
    expect(steps.isGrowing()).toBe(false);
    expect(steps.line(piEnd({ content: [{ type: 'text', text: 'ten percent done \rall of it is done and more' }] }))).toMatchObject([{ type: 'say', id: 'm1:0', text: 'all of it is done and more' }, { type: 'usage' }]);
  });

  it('writes nothing for an empty thought or for a piece without a letter', () => {
    const steps = stream('cli-pi');
    expect(feed(steps, [piStart, piPiece('thinking_delta', 0, ''), piPiece('thinking_delta', 0, '\n\n')])).toEqual([]);
    expect(steps.line(JSON.stringify({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', contentIndex: 0, delta: 7 } }))).toEqual([]);
    expect(steps.flush()).toEqual([]);
  });

  it('writes nothing when the rule fails, and the finished step still comes', () => {
    control.breaksRule = true;
    const steps = stream('cli-pi');
    expect(feed(steps, [piStart, piPiece('text_delta', 0, 'some words here '), piPiece('text_delta', 0, 'and there ')])).toEqual([]);
    expect(steps.isGrowing()).toBe(false);
    expect(steps.line(piEnd({ content: [{ type: 'text', text: 'some words here and there' }] }))[0]).toMatchObject({ type: 'say', text: 'some words here and there' });
  });

  it('writes no pieces once the file holds 2 MB, and still each finished step', () => {
    const steps = stream('cli-pi');
    let bytes = 0;
    for (let count = 0; bytes < STEP_CAPS.liveUntil; count += 1) {
      const text = `${count} ${'z'.repeat(STEP_CAPS.text - 10)}`;
      for (const record of steps.line(JSON.stringify({ type: 'message_end', message: { role: 'toolResult', toolCallId: `c${count}`, toolName: 'bash', content: [{ type: 'text', text }] } }))) {
        bytes += JSON.stringify(record).length + 1;
      }
    }
    expect(feed(steps, [piStart, piPiece('text_delta', 0, 'some words here ')])).toEqual([]);
    expect(steps.line(piEnd({ content: [{ type: 'text', text: 'some words here' }] }))[0]).toMatchObject({ type: 'say', text: 'some words here' });
  });
});

describe('the output of a command at work', () => {
  it('comes line by line, with new lines alone, and the result closes it', () => {
    const steps = stream('cli-pi');
    steps.line(piCall('c1'));
    const live = feed(steps, [piOutput('c1', ''), piOutput('c1', 'one\ntw'), piOutput('c1', 'one\ntwo\n'), piOutput('c1', 'one\ntwo\nthr')]);
    expect(live.map(({ seq, at, v, ...record }) => record)).toEqual([
      { type: 'tool', id: 'c1', state: 'running', add: 'one' },
      { type: 'tool', id: 'c1', state: 'running', add: '\ntwo' },
    ]);
    const result = steps.line(piResult('c1', 'one\ntwo\nthree'));
    expect(result).toMatchObject([{ id: 'c1', state: 'ok', output: 'one\ntwo\nthree' }]);
    expect(steps.isGrowing()).toBe(false);
    // An update that comes late never opens the call again.
    expect(feed(steps, [piOutput('c1', 'one\ntwo\nthree\nfour\n')])).toEqual([]);
  });

  it('shows the last state of a line that is written over, and no colour code', () => {
    const steps = stream('cli-pi');
    steps.line(piCall('c1'));
    expect(feed(steps, [piOutput('c1', '10%\r20%'), piOutput('c1', '10%\r20%\r\u001b[32m100%\u001b[0m')])).toEqual([]);
    expect(added(feed(steps, [piOutput('c1', '10%\r20%\r\u001b[32m100%\u001b[0m\r\ndone\n')]))).toBe('100%\ndone');
  });

  it('holds back a secret broken over two lines', () => {
    const steps = stream('cli-pi', new Map([['TOKEN', 'zq7a81b2c93d4e5f607182934e5f607182aabbcc']]));
    steps.line(piCall('c1'));
    expect(added(feed(steps, [piOutput('c1', 'start\nzq7a81b2c93d4e5f6071\n')]))).toBe('start');
    expect(added(feed(steps, [piOutput('c1', 'start\nzq7a81b2c93d4e5f6071\n82934e5f607182aabbcc\nend\n')]))).toBe('\n[redacted: TOKEN]\nend');
  });

  it('stops at 16 KB of a very long output, at the end of a line, and says that more came', () => {
    const steps = stream('cli-pi');
    steps.line(piCall('c1'));
    // Pi prints only the last 50 KB of what stands behind these updates.
    const line = 'a line of the build that says very little\n';
    const live: StepRecord[] = [];
    for (let printed = 8 * 1024; printed < 50 * 1024 * 1024; printed += 256 * 1024) {
      const isEnd = printed > 50 * 1024;
      live.push(...feed(steps, [piOutput('c1', line.repeat(Math.ceil((isEnd ? 50 * 1024 : printed) / line.length)), isEnd)]));
    }
    expect(added(live)).not.toBe('');
    expect(added(live).length).toBeLessThanOrEqual(STEP_CAPS.output);
    expect(live.filter((record) => 'cut' in record)).toHaveLength(1);

    const other = stream('cli-pi');
    other.line(piCall('c2'));
    const grown = feed(other, [100, 300, 380, 420, 900].map((lines) => piOutput('c2', line.repeat(lines))));
    const text = added(grown);
    expect(text.length).toBeGreaterThan(STEP_CAPS.output - line.length * 2);
    expect(text.length).toBeLessThanOrEqual(STEP_CAPS.output);
    expect(line.repeat(900).startsWith(`${text}\n`)).toBe(true);
    expect(grown.at(-1)).toMatchObject({ cut: { at: text.split('\n').length, lines: 0, chars: 0, more: true } });
    expect(other.line(piResult('c2', 'whole'))).toMatchObject([{ id: 'c2', state: 'ok', output: 'whole' }]);
  });

  it('says that more came when only the end of it is left, or when what was shown is gone', () => {
    const steps = stream('cli-pi');
    steps.line(piCall('c1'));
    steps.line(piCall('c2'));
    expect(feed(steps, [piOutput('c1', 'one\ntwo\n'), piOutput('c1', 'eight\nnine\n', true), piOutput('c1', 'ten\n', true)])).toMatchObject([{ add: 'one\ntwo' }, { cut: { at: 2, more: true } }]);
    expect(feed(steps, [piOutput('c2', 'one\n'), piOutput('c2', 'other\nlines\n')])).toMatchObject([{ add: 'one' }, { cut: { at: 1, more: true } }]);
    expect(steps.isGrowing()).toBe(false);
  });

  it('shows nothing of another tool, of a call nobody made or when the rule fails', () => {
    const steps = stream('cli-pi');
    steps.line(piCall('c1', 'read'));
    expect(feed(steps, [piOutput('c1', 'one\n', false, 'read'), piOutput('c9', 'one\n')])).toEqual([]);
    control.breaksRule = true;
    const broken = stream('cli-pi');
    broken.line(piCall('c1'));
    expect(feed(broken, [piOutput('c1', 'one\n'), piOutput('c1', 'one\ntwo\n')])).toEqual([]);
    expect(broken.line(piResult('c1', 'one\ntwo'))).toMatchObject([{ state: 'ok', output: 'one\ntwo' }]);
  });

  it('is not shown again once its result was too long to read', () => {
    const steps = stream('cli-pi');
    steps.line(piCall('c1'));
    steps.line(piOutput('c1', 'one\n'));
    expect(steps.tooLong(piResult('c1', 'x').slice(0, 200), '')).toMatchObject([{ id: 'c1', state: 'ended' }]);
    expect(steps.flush()).toEqual([]);
  });
});

// The output of one real run each, with every id, path and signature replaced.
describe('a recorded run', () => {
  const recorded = (name: string): string => readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), 'fixtures/run-steps', name), 'utf8');
  const finished = (records: StepRecord[], type: string): StepRecord[] => records.filter((record) => record.type === type && 'text' in record);

  it.each([
    ['cli-claude-code', 'sample-claude-pieces.jsonl', undefined],
    ['cli-pi', 'sample-pi-pieces.jsonl', 'pi-json'],
  ] as const)('of %s grows into its finished steps, and its last words are the answer', (kind, name, format) => {
    const output = recorded(name);
    const steps = stream(kind);
    const records = feed(steps, output.split('\n'));
    for (const type of ['thinking', 'say']) {
      const whole = finished(records, type);
      expect(whole).toHaveLength(1);
      const live = records.filter((record) => record.type === type && 'add' in record);
      expect(live.length).toBeGreaterThan(0);
      expect(live.every((record) => record.id === whole[0]?.id)).toBe(true);
      expect(String(whole[0]?.text).startsWith(added(live))).toBe(true);
    }
    expect(records.filter((record) => record.type === 'say' && 'add' in record).length).toBeGreaterThan(10);
    expect(steps.unread()).toBe(0);
    expect(runAnswerText(kind, format, output, '/nowhere')).toBe(finished(records, 'say')[0]?.text);
  });

  it('of Codex sends its answer whole and no thought', () => {
    const output = recorded('sample-codex-whole.jsonl');
    const records = feed(stream('cli-codex'), output.split('\n'));
    expect(records.map((record) => record.type)).toEqual(['say', 'usage']);
    expect(added(records)).toBe('');
    expect(runAnswerText('cli-codex', 'codex-json', output, '/nowhere')).toBe(records[0]?.text);
  });
});

describe('how a Pi run in JSON mode ended', () => {
  const text = (value: string): Record<string, unknown> => ({ type: 'text', text: value });

  it('is the text of the last answer', () => {
    const user = JSON.stringify({ type: 'message_end', message: { role: 'user', content: [text('asked')] } });
    const calls = piEnd({ content: [text('I will look.'), { type: 'toolCall', id: 'c1' }], stopReason: 'toolUse' });
    expect(readPiFinal([user, piEnd({ content: [text('first')] }), piEnd({ content: [{ type: 'thinking', thinking: 'no' }, text('one'), text('two')] }), '{"type":"agent_end"}', ''].join('\n'))).toEqual({ answer: 'one\ntwo', failure: null });
    expect(readPiFinal(piEnd({ content: [text('cut sho')], stopReason: 'length' }))).toEqual({ answer: 'cut sho', failure: null });
    // What Pi says before a call is not its answer.
    expect(readPiFinal(calls)).toEqual({ answer: '', failure: null });
    expect(readPiFinal('')).toEqual({ answer: null, failure: null });
  });

  it('is a failure when the last answer broke off, and unknown after a line that cannot be read', () => {
    const good = piEnd({ content: [text('fine')] });
    expect(readPiFinal(`${good}\n${piEnd({ content: [text('half')], stopReason: 'error', errorMessage: 'overloaded' })}`)).toEqual({ answer: null, failure: 'error: overloaded' });
    expect(readPiFinal(`${good}\n${piEnd({ content: [], stopReason: 'aborted' })}`)).toEqual({ answer: null, failure: 'aborted' });
    // Pi tries again by itself, and only the last try counts.
    expect(readPiFinal(`${piEnd({ content: [], stopReason: 'error' })}\n${good}`)).toEqual({ answer: 'fine', failure: null });
    expect(readPiFinal(`${good}\n{"type":"message_end","mess`)).toEqual({ answer: null, failure: null });
    expect(readPiFinal(`${good}\n{"type":"message_update","mess`)).toEqual({ answer: 'fine', failure: null });
    // An event that breaks off after its type began is known to be no answer. One that breaks off before that may be one.
    expect(readPiFinal(`${good}\n{"type":"agent_en`)).toEqual({ answer: 'fine', failure: null });
    expect(readPiFinal(`${piEnd({ content: [], stopReason: 'aborted' })}\n{"type":"agent_en`)).toEqual({ answer: null, failure: 'aborted' });
    expect(readPiFinal(`${good}\n{"type":"mess`)).toEqual({ answer: null, failure: null });
    expect(readPiFinal(`${good}\n{"ty`)).toEqual({ answer: null, failure: null });
    expect(PI_ANSWER_FAILED).not.toContain('{');
  });
});
