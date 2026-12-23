// ───────────────────────────────────────────────────────────────────
// MODULE: Live Lines Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove that the pieces of an answer are told apart from every
// other line of a log, however the log is cut, and that taking them out never
// loses a line or leaves half a log behind.

import { appendFileSync, chmodSync, readdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { createLiveCounter, isLiveLine, removeLiveLines } from '../lib/live-lines.js';
import { cleanupTemp, tempDir } from './support.js';

afterEach(cleanupTemp);

const line = (event: Record<string, unknown>): string => `${JSON.stringify(event)}\n`;
const piece = (text: string): string => line({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } });
const whole = (text: string): string => line({ type: 'assistant', message: { content: [{ type: 'text', text }] } });

describe('live lines', () => {
  it('knows the events that only repeat a message, for the runtime that prints them', () => {
    expect(isLiveLine('cli-claude-code', piece('a'))).toBe(true);
    expect(isLiveLine('cli-claude-code', whole('a'))).toBe(false);
    expect(isLiveLine('cli-pi', line({ type: 'message_update' }))).toBe(true);
    expect(isLiveLine('cli-pi', line({ type: 'message_end' }))).toBe(false);
    expect(isLiveLine('cli-codex', piece('a'))).toBe(false);
    // A text that only quotes such an event is no event.
    expect(isLiveLine('cli-claude-code', whole('{"type":"stream_event"}'))).toBe(false);
    expect(isLiveLine('cli-claude-code', 'stream_event')).toBe(false);
  });

  it('counts the pieces of a log that grows in steps, a line cut anywhere among them', () => {
    const log = join(tempDir(), 'stdout.log');
    const text = piece('one') + whole('two') + piece('caf\u00e9') + 'plain words\n' + piece('x'.repeat(3000)) + whole('end');
    const live = Buffer.byteLength(piece('one') + piece('caf\u00e9') + piece('x'.repeat(3000)));
    const bytes = Buffer.from(text);
    for (const step of [1, 7, 130, bytes.length]) {
      writeFileSync(log, '');
      const counter = createLiveCounter('cli-claude-code', log);
      let count = 0;
      for (let at = 0; at < bytes.length; at += step) {
        appendFileSync(log, bytes.subarray(at, at + step));
        count = counter.upTo(statSync(log).size);
      }
      expect(count, `${step} bytes at a time`).toBe(live);
      expect(counter.upTo(statSync(log).size)).toBe(live);
    }
    expect(createLiveCounter('cli-codex', log).upTo(bytes.length)).toBe(0);
    expect(createLiveCounter('cli-claude-code', join(tempDir(), 'missing.log')).upTo(10)).toBe(0);
  });

  it('takes the pieces out, one over a megabyte too, and keeps every other byte and the mode', () => {
    const folder = tempDir();
    const log = join(folder, 'stdout.log');
    const kept = [whole('one'), 'not json \u00e9\n', '\n', whole('y'.repeat(1_500_000)), whole('two'), '{"type":"assis'];
    writeFileSync(log, [piece('a'), kept[0], kept[1], piece('z'.repeat(2_500_000)), kept[2], kept[3], piece('b'), kept[4], kept[5]].join(''));
    chmodSync(log, 0o600);
    expect(removeLiveLines('cli-claude-code', log)).toBe(true);
    expect(readFileSync(log, 'utf8') === kept.join('')).toBe(true);
    expect(statSync(log).mode & 0o777).toBe(0o600);
    expect(removeLiveLines('cli-claude-code', log)).toBe(false);
    expect(readdirSync(folder)).toEqual(['stdout.log']);
  });

  it('leaves a log it cannot replace as it was', () => {
    const folder = tempDir();
    const log = join(folder, 'stdout.log');
    const text = piece('a') + whole('b');
    writeFileSync(log, text);
    symlinkSync(log, join(folder, 'linked.log'));
    expect(() => removeLiveLines('cli-claude-code', join(folder, 'linked.log'))).toThrow('ELOOP');
    chmodSync(folder, 0o500);
    try {
      expect(() => removeLiveLines('cli-claude-code', log)).toThrow('EACCES');
    } finally {
      chmodSync(folder, 0o700);
    }
    expect(readFileSync(log, 'utf8')).toBe(text);
    expect(removeLiveLines('cli-claude-code', join(folder, 'never-made.log'))).toBe(false);
  });
});
