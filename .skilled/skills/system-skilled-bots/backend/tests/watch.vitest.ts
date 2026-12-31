// MODULE: Watch Tests
// ───────────────────────────────────────────────────────────────────

import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { writeStateFile } from '../lib/state-root.js';
import {
  checkWatch,
  initialWatchState,
  readWatchRule,
  readWatchState,
  transitionWatch,
  watchStateFile,
} from '../lib/watch.js';
import { cleanupTemp, tempDir } from './support.js';

import type { WatchRule, WatchState, WatchStateName } from '../lib/watch.js';

afterEach(cleanupTemp);

const AT = Date.parse('2026-01-01T00:00:00.000Z');
const IDENTITY = 'acme/tool';

function rule(overrides: Partial<WatchRule> = {}): WatchRule {
  return {
    id: 'watch',
    command: 'printf 1',
    direction: 'above',
    fire_at: 10,
    clear_at: 5,
    lasting_seconds: 1,
    cooling_seconds: 1,
    record: false,
    ...overrides,
  };
}

function state(overrides: Partial<WatchState> = {}): WatchState {
  return { ...initialWatchState('watch'), ...overrides };
}

function writeRule(folder: string, value: unknown): void {
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'rule.json'), `${JSON.stringify(value, null, 2)}\n`);
}

function mode(path: string): number {
  return statSync(path).mode & 0o777;
}

describe('watch rules', () => {
  it('accepts exact keys and refuses each invalid shape without a command', () => {
    const folder = tempDir();
    writeRule(folder, rule());
    expect(readWatchRule('rule.json', folder)).toEqual({ ok: true, value: rule() });
    expect(readWatchRule('missing.json', folder)).toEqual({ ok: false, reason: 'watch-rule-missing', detail: 'missing.json' });

    const cases: Array<[string, unknown, string]> = [
      ['unknown key', { ...rule(), extra: true }, 'unknown key extra'],
      ['unsafe id', rule({ id: '../escape' }), 'id is not a safe name'],
      ['empty command', rule({ command: ' ' }), 'command is empty'],
      ['above clear side', rule({ clear_at: 10 }), 'clear_at must be less than fire_at'],
      ['below clear side', rule({ direction: 'below', clear_at: 10 }), 'clear_at must be greater than fire_at'],
      ['zero duration', rule({ lasting_seconds: 0 }), 'lasting_seconds is not a whole number'],
      ['long duration', rule({ cooling_seconds: 2_592_001 }), 'cooling_seconds is not a whole number'],
      ['record type', { ...rule(), record: 'yes' }, 'record is not a boolean'],
    ];
    for (const [name, value, detail] of cases) {
      writeRule(folder, value);
      expect(readWatchRule('rule.json', folder), name).toMatchObject({ ok: false, reason: 'watch-rule-invalid', detail: expect.stringContaining(detail) });
    }
    writeRule(folder, rule({ lasting_seconds: 2_592_000, cooling_seconds: 2_592_000 }));
    expect(readWatchRule('rule.json', folder).ok).toBe(true);
  });
});

describe('watch transition', () => {
  it('moves both directions through every state in one pure table', () => {
    const since = new Date(AT - 1000).toISOString();
    const firedAt = new Date(AT).toISOString();
    const cases: Array<{
      name: string;
      rule?: Partial<WatchRule>;
      state?: Partial<WatchState>;
      reading: number | null;
      nowMs?: number;
      expected: { state: Partial<WatchState>; fired: boolean } | null;
    }> = [
      { name: 'armed holds below fire', reading: 9, expected: { state: { state: 'armed' }, fired: false } },
      { name: 'above fires at the exact threshold into lasting', reading: 10, expected: { state: { state: 'lasting', since: new Date(AT).toISOString() }, fired: false } },
      { name: 'below fires at the exact threshold into lasting', rule: { direction: 'below', clear_at: 15 }, reading: 10, expected: { state: { state: 'lasting' }, fired: false } },
      { name: 'lasting holds between thresholds and keeps since', state: { state: 'lasting', since }, reading: 7, nowMs: AT + 5000, expected: { state: { state: 'lasting', since }, fired: false } },
      { name: 'above clears at the exact clear threshold', state: { state: 'lasting', since }, reading: 5, expected: { state: { state: 'armed', since: null }, fired: false } },
      { name: 'below clears at the exact clear threshold', rule: { direction: 'below', clear_at: 15 }, state: { state: 'lasting', since }, reading: 15, expected: { state: { state: 'armed' }, fired: false } },
      { name: 'lasting waits before the duration', state: { state: 'lasting', since: new Date(AT).toISOString() }, reading: 10, nowMs: AT + 999, expected: { state: { state: 'lasting' }, fired: false } },
      { name: 'lasting fires at the exact duration', state: { state: 'lasting', since }, reading: 10, nowMs: AT, expected: { state: { state: 'fired', firedAt }, fired: true } },
      { name: 'the check after firing enters cooling', state: { state: 'fired', firedAt }, reading: 10, nowMs: AT + 500, expected: { state: { state: 'cooling', coolingUntil: new Date(AT + 1000).toISOString() }, fired: false } },
      { name: 'cooling holds a high reading before its end', state: { state: 'cooling', firedAt, coolingUntil: new Date(AT + 1000).toISOString() }, reading: 10, nowMs: AT + 500, expected: { state: { state: 'cooling' }, fired: false } },
      { name: 'cooling restarts a new lasting period after its end', state: { state: 'cooling', firedAt, coolingUntil: new Date(AT + 1000).toISOString() }, reading: 10, nowMs: AT + 1000, expected: { state: { state: 'lasting', since: new Date(AT + 1000).toISOString(), firedAt: null }, fired: false } },
      { name: 'cooling clears after its end', state: { state: 'cooling', firedAt, coolingUntil: new Date(AT + 1000).toISOString() }, reading: 5, nowMs: AT + 1000, expected: { state: { state: 'armed' }, fired: false } },
      { name: 'cooling returns to armed between thresholds after its end', state: { state: 'cooling', firedAt, coolingUntil: new Date(AT + 1000).toISOString() }, reading: 7, nowMs: AT + 1000, expected: { state: { state: 'armed' }, fired: false } },
      { name: 'record stays armed and silent above fire', rule: { record: true }, state: { state: 'lasting', since }, reading: 99, expected: { state: { state: 'armed', lastReading: 99, observedAt: new Date(AT).toISOString() }, fired: false } },
      { name: 'a missing reading asks for no write', state: { state: 'lasting', since }, reading: null, expected: null },
    ];
    for (const entry of cases) {
      const next = transitionWatch(rule(entry.rule), state(entry.state), entry.reading, entry.nowMs ?? AT);
      if (entry.expected === null) {
        expect(next, entry.name).toBeNull();
      } else {
        expect(next?.state, entry.name).toMatchObject(entry.expected.state);
        expect(next?.fired, entry.name).toBe(entry.expected.fired);
      }
    }
  });
});

describe('watch state files', () => {
  it('keeps three record checks armed and stores only the newest number and time at mode 0600', async () => {
    const folder = tempDir();
    const stateRoot = tempDir();
    writeRule(folder, rule({ id: 'record', command: 'printf 11', record: true }));
    for (let index = 0; index < 3; index += 1) {
      const result = await checkWatch({ rulePath: 'rule.json', checkoutRoot: folder, stateRoot, identity: IDENTITY, env: { PATH: '/usr/bin:/bin' }, nowMs: AT + index * 1000 });
      expect(result).toMatchObject({ ok: true, value: { id: 'record', reading: 11, fired: false, state: { state: 'armed', lastReading: 11 } } });
    }
    const path = watchStateFile(stateRoot, IDENTITY, 'record');
    expect(path).toBe(join(stateRoot, 'acme%2Ftool', 'watches', 'record.json'));
    expect(mode(path)).toBe(0o600);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject({ state: 'armed', lastReading: 11, observedAt: new Date(AT + 2000).toISOString() });
  });

  it('leaves state bytes and mtime unchanged for nonzero, empty and invalid readings', async () => {
    const folder = tempDir();
    const stateRoot = tempDir();
    const path = watchStateFile(stateRoot, IDENTITY, 'watch');
    const secret = 'watch-reading-secret-9f27';
    const cases: Array<[string, string]> = [
      ['nonzero', `printf '${secret}'; printf '${secret}' >&2; exit 7`],
      ['empty', "printf ''"],
      ['invalid', `printf '${secret}'`],
      ['more than one number', "printf '1 2'"],
    ];
    for (const [name, command] of cases) {
      writeRule(folder, rule({ command }));
      writeStateFile(path, state({ state: 'lasting', since: new Date(AT).toISOString(), lastReading: 7 }));
      const before = readFileSync(path);
      const beforeMtime = statSync(path).mtimeMs;
      const result = await checkWatch({ rulePath: 'rule.json', checkoutRoot: folder, stateRoot, identity: IDENTITY, env: { PATH: '/usr/bin:/bin' }, nowMs: AT + 1000 });
      expect(result, name).toMatchObject({ ok: true, value: { reading: null, fired: false } });
      expect(JSON.stringify(result), name).not.toContain(secret);
      expect(readFileSync(path).equals(before), name).toBe(true);
      expect(statSync(path).mtimeMs, name).toBe(beforeMtime);
      expect(readFileSync(path, 'utf8'), name).not.toContain(secret);
    }
  });

  it('ends a timed-out reading process group with its grandchild and writes no state', async () => {
    const folder = tempDir();
    const stateRoot = tempDir();
    const pidFile = join(folder, 'grandchild.pid');
    const path = watchStateFile(stateRoot, IDENTITY, 'watch');
    writeRule(folder, rule({ command: `sleep 5 & echo $! > ${JSON.stringify(pidFile)}; wait` }));
    writeStateFile(path, state({ lastReading: 7 }));
    const before = readFileSync(path);
    const beforeMtime = statSync(path).mtimeMs;

    const result = await checkWatch({ rulePath: 'rule.json', checkoutRoot: folder, stateRoot, identity: IDENTITY, env: { PATH: '/usr/bin:/bin' }, timeoutMs: 50, nowMs: AT });
    expect(result).toMatchObject({ ok: true, value: { reading: null, fired: false } });
    const grandchild = Number(readFileSync(pidFile, 'utf8').trim());
    const alive = (): boolean => {
      try {
        process.kill(grandchild, 0);
        return true;
      } catch {
        return false;
      }
    };
    const until = Date.now() + 5000;
    while (alive() && Date.now() < until) await new Promise((done) => setTimeout(done, 25));
    const survived = alive();
    if (survived) process.kill(grandchild, 'SIGKILL');
    expect(survived).toBe(false);
    expect(readFileSync(path).equals(before)).toBe(true);
    expect(statSync(path).mtimeMs).toBe(beforeMtime);
  }, 15_000);

  it('reads damaged state as armed and rewrites it after a good reading', async () => {
    const folder = tempDir();
    const stateRoot = tempDir();
    const path = watchStateFile(stateRoot, IDENTITY, 'watch');
    writeRule(folder, rule({ command: 'printf 10' }));
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, 'damaged');
    const result = await checkWatch({ rulePath: 'rule.json', checkoutRoot: folder, stateRoot, identity: IDENTITY, env: { PATH: '/usr/bin:/bin' }, nowMs: AT });
    expect(result).toMatchObject({ ok: true, value: { fired: false, state: { state: 'lasting' } } });
    expect(readWatchState(stateRoot, IDENTITY, 'watch').state).toBe('lasting');
    expect(mode(path)).toBe(0o600);
  });

  it('leaves one whole state file after two checks at the same instant', async () => {
    const folder = tempDir();
    const stateRoot = tempDir();
    writeRule(folder, rule({ command: 'printf 10' }));
    const input = { rulePath: 'rule.json', checkoutRoot: folder, stateRoot, identity: IDENTITY, env: { PATH: '/usr/bin:/bin' }, nowMs: AT };
    await Promise.all([checkWatch(input), checkWatch(input)]);
    const path = watchStateFile(stateRoot, IDENTITY, 'watch');
    const written = JSON.parse(readFileSync(path, 'utf8')) as WatchState;
    expect(['armed', 'lasting', 'fired', 'cooling'] as WatchStateName[]).toContain(written.state);
    expect(written.id).toBe('watch');
    expect(mode(path)).toBe(0o600);
  });
});
