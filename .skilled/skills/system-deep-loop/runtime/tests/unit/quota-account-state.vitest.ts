// ───────────────────────────────────────────────────────────────────
// MODULE: Quota Account State Unit Tests
// ───────────────────────────────────────────────────────────────────

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

import { afterEach, describe, expect, it } from 'vitest';

const requireCjs = createRequire(import.meta.url);
const {
  createQuotaAccountState,
  exhaustedUntilMs,
  parseResetInMs,
  resolveQuotaStateFile,
  DEFAULT_HOLD_MS,
} = requireCjs('../../scripts/lib/quota-account-state.cjs');

const NOW = Date.UTC(2026, 11, 17, 12, 0, 0);
const HOUR = 60 * 60 * 1000;
const tempDirs: string[] = [];

function stateFile(): string {
  const dir = mkdtempSync(join(tmpdir(), 'quota-account-state-'));
  tempDirs.push(dir);
  return join(dir, 'exhausted.json');
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('quota account reset reading', () => {
  it('reads the reset pi prints for a monthly OpenCode Go limit', () => {
    const text = '429: {"type":"GoUsageLimitError","message":"OpenCode Go usage limit reached (monthly, resets in 16d 16h)."}';
    expect(parseResetInMs(text, NOW)).toBe(NOW + 16 * 24 * HOUR + 16 * HOUR);
  });

  it('reads milliseconds as milliseconds rather than minutes and keeps longer units intact', () => {
    expect(parseResetInMs('resets in 500ms', 0)).toBe(500);
    expect(parseResetInMs('resets in 2h 5m', 0)).toBe(7500000);
    expect(parseResetInMs('resets in 16d 16h', 0)).toBe(16 * 24 * HOUR + 16 * HOUR);
  });

  it('still reads spelled-out units', () => {
    expect(parseResetInMs('resets in 5 minutes', 0)).toBe(5 * 60_000);
    expect(parseResetInMs('Resets in 2 hours 30 minutes', 0)).toBe(2.5 * HOUR);
    expect(parseResetInMs('resets in 3 days', 0)).toBe(3 * 24 * HOUR);
  });

  it('reads spelled-out milliseconds as milliseconds', () => {
    expect(parseResetInMs('resets in 500 milliseconds', 0)).toBe(500);
    expect(parseResetInMs('resets in 500 msec', 0)).toBe(500);
    expect(parseResetInMs('resets in 1 millisecond', 0)).toBe(1);
  });

  it('holds an account for the default time when the limit names no reset', () => {
    expect(exhaustedUntilMs({ text: 'OpenCode Go monthly usage limit reached.', nowMs: NOW })).toBe(NOW + DEFAULT_HOLD_MS);
  });

  it('prefers a stated reset time over the text', () => {
    expect(exhaustedUntilMs({ resetAtMs: NOW + 2 * HOUR, text: 'resets in 16d', nowMs: NOW })).toBe(NOW + 2 * HOUR);
  });
});

describe('createQuotaAccountState', () => {
  it('shares a mark between two stores on one file and drops it after the hold', () => {
    const filePath = stateFile();
    let now = NOW;
    const writer = createQuotaAccountState({ filePath, now: () => now });
    const reader = createQuotaAccountState({ filePath, now: () => now });

    writer.markExhausted('data-home:/pools/go-b', NOW + HOUR, 'go-b-flash');

    expect(reader.isExhausted('data-home:/pools/go-b')).toBe(true);
    expect(reader.isExhausted('data-home:/pools/go-a')).toBe(false);
    expect(JSON.parse(readFileSync(filePath, 'utf8')).accounts['data-home:/pools/go-b']).toMatchObject({ pool: 'go-b-flash' });
    now = NOW + HOUR + 1;
    expect(reader.isExhausted('data-home:/pools/go-b')).toBe(false);
  });

  it('treats a damaged file as no marks and keeps marks in memory without a file', () => {
    const filePath = stateFile();
    writeFileSync(filePath, 'not json');
    expect(createQuotaAccountState({ filePath, now: () => NOW }).isExhausted('data-home:/x')).toBe(false);

    const memoryOnly = createQuotaAccountState({ filePath: null, now: () => NOW });
    memoryOnly.markExhausted('data-home:/x', NOW + HOUR);
    expect(memoryOnly.untilOf('data-home:/x')).toBe(NOW + HOUR);
  });

  it('turns the shared file off with an empty override', () => {
    expect(resolveQuotaStateFile({ HOME: '/home/op', DEEP_LOOP_QUOTA_STATE_FILE: '' })).toBeNull();
    expect(resolveQuotaStateFile({ HOME: '/home/op' })).toBe('/home/op/.local/share/opencode-pools/exhausted.json');
  });
});
