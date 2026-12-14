// ───────────────────────────────────────────────────────────────────
// MODULE: Secret Matcher Tests
// ───────────────────────────────────────────────────────────────────
//
// Lifted from Rakazo's secret-matcher test, Copyright 2026 Rakazo contributors,
// used under the Apache License, Version 2.0. The licence text is in
// THIRD-PARTY-NOTICES.md at the root of this skill.

import { describe, expect, it } from 'vitest';

import { MIN_SECRET_LENGTH, findSecretLiteral } from '../lib/dispatch.js';
import { createIndexedMatcher, createSecretMatcher, ENCODED_FORM_MIN_BYTES, encodedSecretForms } from '../lib/secret-matcher.js';

/** The per-value scan the matcher replaced, kept to check it finds the same stretches. */
function scannedRanges(value: string, secrets: string[]): Array<[number, number]> {
  const starts = new Int32Array(value.length + 1);
  const ends = new Int32Array(value.length + 1);
  for (const secret of secrets) {
    if (!secret) continue;
    for (let at = value.indexOf(secret); at !== -1; at = value.indexOf(secret, at + 1)) {
      starts[at] = starts[at]! + 1;
      ends[at + secret.length] = ends[at + secret.length]! + 1;
    }
  }
  const ranges: Array<[number, number]> = [];
  let open = 0;
  let start = 0;
  for (let offset = 0; offset <= value.length; offset += 1) {
    const ending = ends[offset]!;
    const starting = starts[offset]!;
    if (ending === 0 && starting === 0) continue;
    open -= ending;
    if (ending > 0 && open === 0) ranges.push([start, offset]);
    if (starting > 0 && open === 0) start = offset;
    open += starting;
  }
  return ranges;
}

/** A seeded generator (mulberry32), so a failure reproduces. */
function random(seed: number) {
  let state = seed;
  return (below: number) => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);
    return ((mixed ^ (mixed >>> 14)) >>> 0) % below;
  };
}

describe('createSecretMatcher', () => {
  it('finds the same stretches as scanning for each value', () => {
    // A small alphabet makes overlaps, repeats and touching matches common. The surrogate
    // halves check matching is by code unit, as indexOf is.
    const alphabet = ['a', 'b', 'c', '\uD83D', '\uDE00', '\n'];
    const next = random(42);
    const word = (max: number) =>
      Array.from({ length: 1 + next(max) }, () => alphabet[next(alphabet.length)]).join('');
    for (let round = 0; round < 2_000; round += 1) {
      const secrets = Array.from({ length: next(6) }, () => word(5));
      if (next(4) === 0) secrets.push('');
      const text = Array.from({ length: next(4) }, () => word(30)).join(secrets[0] ?? '');
      // The one-pass matcher, past a tiny state budget where it scans for each value instead,
      // and the matcher that picks between them.
      for (const matcher of [
        createIndexedMatcher(secrets),
        createIndexedMatcher(secrets, 3),
        createSecretMatcher(secrets),
      ]) {
        expect(matcher.ranges(text), JSON.stringify({ secrets, text })).toEqual(
          scannedRanges(text, secrets),
        );
        expect(matcher.test(text)).toBe(scannedRanges(text, secrets).length > 0);
      }
    }
  });

  it('merges overlapping matches and keeps touching ones apart', () => {
    const matcher = createIndexedMatcher(['abc', 'cde', 'xy', 'y']);
    expect(matcher.ranges('abcde xyxy')).toEqual([
      [0, 5],
      [6, 8],
      [8, 10],
    ]);
    expect(createIndexedMatcher(['bcdef', 'ab', 'a']).ranges('abcdefg')).toEqual([[0, 6]]);
    expect(createSecretMatcher([]).ranges('anything')).toEqual([]);
    expect(createSecretMatcher(['', '']).empty).toBe(true);
    expect(createIndexedMatcher(['', ''], 1).empty).toBe(true);
  });
});

describe('findSecretLiteral one pass', () => {
  it('returns the same key as a per-value scan', () => {
    const next = random(11);
    const known = new Map<string, string>();
    for (let index = 0; index < 20; index += 1) {
      const value = Array.from({ length: 12 }, () => String.fromCharCode(97 + next(26))).join('');
      known.set(`K${String(index).padStart(2, '0')}`, value);
    }
    const letters = random(13);
    const plain = Array.from({ length: 10_000 }, () => String.fromCharCode(97 + letters(26))).join(
      '',
    );
    const planted = known.get('K13')!;
    const text = plain.slice(0, 5_000) + planted + plain.slice(5_000 + planted.length);
    // The scan the detector replaced: the first key in map order whose value the text holds.
    let expected: string | null = null;
    for (const [key, value] of known) {
      if (value.length >= MIN_SECRET_LENGTH && text.includes(value)) {
        expected = key;
        break;
      }
    }
    expect(findSecretLiteral(text, known)).toEqual({ kind: 'key', name: expected });
    expect(expected).toBe('K13');
    expect(findSecretLiteral(plain, known)).toBeNull();
  });
});

describe('encoded stored values', () => {
  /** A stored value whose base64 holds `+` and `/`, so base64url and the percent-encoded form each differ from it. */
  const STORED = 'skilled~~~test?value>7f3a';

  it('encoded: a stored value is caught as hex, uppercase hex, base64, base64url and percent-encoding', () => {
    const bytes = Buffer.from(STORED, 'utf8');
    const padded = bytes.toString('base64');
    const forms = [
      bytes.toString('hex'),
      bytes.toString('hex').toUpperCase(),
      padded,
      padded.replace(/=+$/, ''),
      bytes.toString('base64url'),
      encodeURIComponent(STORED),
    ];
    expect(new Set(forms).size).toBe(forms.length);
    const known = new Map([['vault:demo', STORED]]);
    for (const form of forms) {
      expect(findSecretLiteral(`the token is ${form} today`, known)).toEqual({ kind: 'key', name: 'vault:demo' });
    }
    expect(findSecretLiteral(`the token is ${STORED}`, known)).toEqual({ kind: 'key', name: 'vault:demo' });
  });

  it('encoded: a short value and an environment value earn no encoded forms, and ordinary text passes', () => {
    const short = 'short-val01';
    expect(Buffer.byteLength(short, 'utf8')).toBeLessThan(ENCODED_FORM_MIN_BYTES);
    expect(encodedSecretForms(short)).toEqual([]);
    const known = new Map([
      ['vault:short', short],
      ['SOME_TOKEN', STORED],
    ]);
    // The short value's hex is ordinary-looking text, so it is not flagged.
    expect(findSecretLiteral(`build ${Buffer.from(short).toString('hex')} passed`, known)).toBeNull();
    // An environment value is matched as written and not in encoded form.
    expect(findSecretLiteral(`blob ${Buffer.from(STORED).toString('base64')}`, known)).toBeNull();
    expect(findSecretLiteral('the build passed on the first try', known)).toBeNull();
    expect(findSecretLiteral(`the token is ${short}`, known)).toEqual({ kind: 'key', name: 'vault:short' });
  });

  it('encoded: a value with a lone surrogate keeps its other forms', () => {
    const odd = `skilled-value-${String.fromCharCode(0xd800)}-tail`;
    const forms = encodedSecretForms(odd);
    expect(forms).toContain(Buffer.from(odd, 'utf8').toString('hex'));
    expect(forms.some((form) => form.includes('%'))).toBe(false);
  });
});

describe('encoded stored values in the shapes common tools print', () => {
  /** An 89-byte key, long enough that GNU base64, PEM and xxd -p all wrap it. */
  const LONG = 'sk-skilled-test-89-byte-key-0123456789abcdefghijklmnopqrstuvwxyz-ABCDEFGHIJKLMNOPQRSTUVWX';
  const known = new Map([['vault:long', LONG]]);
  /** Cut a text into lines of a width and join them with a line ending, as an encoder wraps. */
  const wrap = (text: string, width: number, eol: string) => (text.match(new RegExp(`.{1,${width}}`, 'g')) ?? []).join(eol) + eol;
  const b64 = Buffer.from(LONG).toString('base64');
  const hex = Buffer.from(LONG).toString('hex');

  it.each([
    ['base64 wrapped at 76 characters with LF', wrap(b64, 76, '\n'), '\n'],
    ['base64 wrapped at 76 characters with CRLF', wrap(b64, 76, '\r\n'), '\r\n'],
    ['base64 wrapped at 64 characters with LF', wrap(b64, 64, '\n'), '\n'],
    ['base64 wrapped at 64 characters with CRLF', wrap(b64, 64, '\r\n'), '\r\n'],
    ['xxd -p hex wrapped at 60 characters with LF', wrap(hex, 60, '\n'), '\n'],
    ['xxd -p hex wrapped at 60 characters with CRLF', wrap(hex, 60, '\r\n'), '\r\n'],
  ])('encoded: %s is caught', (_label, text, eol) => {
    expect(Buffer.byteLength(LONG)).toBe(89);
    expect(text.split(eol).length).toBeGreaterThan(2);
    expect(findSecretLiteral(`output:${eol}${text}done${eol}`, known)).toEqual({ kind: 'key', name: 'vault:long' });
  });

  it.each([
    ['user:<value>', 'user:'],
    ['KEY=<value>', 'KEY='],
  ])('encoded: base64 of %s is caught', (_label, prefix) => {
    const encoded = Buffer.from(`${prefix}${LONG}`).toString('base64');
    expect(findSecretLiteral(`Authorization: Basic ${encoded}`, known)).toEqual({ kind: 'key', name: 'vault:long' });
    expect(findSecretLiteral(wrap(encoded, 76, '\n'), known)).toEqual({ kind: 'key', name: 'vault:long' });
  });
});
