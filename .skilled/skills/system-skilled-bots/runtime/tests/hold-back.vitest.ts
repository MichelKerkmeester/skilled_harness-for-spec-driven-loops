// ───────────────────────────────────────────────────────────────────
// MODULE: Hold Back Tests
// ───────────────────────────────────────────────────────────────────
//
// Cuts texts that hold an invented secret at every place and compares what
// may be shown there with what the finished text shows. All values are made
// here and open nothing.

import { randomBytes } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { createHoldBack } from '../lib/hold-back.js';
import { createStepStream, secretForms } from '../lib/run-steps.js';
import { createSecretRedactor } from '../lib/secret-matcher.js';

// ───────────────────────────────────────────────────────────────────
// 1. THE TEXTS
// ───────────────────────────────────────────────────────────────────

/** Repeats the same choices in each run, so a failure can be looked at again. */
let seed = 77;
const pick = (count: number): number => (seed = (seed * 1103515245 + 12345) % 2147483648) % count;

const madeUpKey = (lines: number): string => Array.from({ length: lines }, () => randomBytes(36).toString('base64')).join('\n');
const TOKEN = `zq7${randomBytes(18).toString('hex')}`;
const PHRASE = 'correct horse battery staple nine';
const SEVERAL_LINES = `line-one-of-a-made-up-value\n${madeUpKey(24)}\nlast-line-of-it`;
const KNOWN = new Map([['TOKEN', TOKEN], ['PHRASE', PHRASE], ['SEVERAL_LINES', SEVERAL_LINES]]);

const WORDS = 'the lookup client reports a timeout before the form changes so check the field and run the tests'.split(' ');
const say = (count: number): string => Array.from({ length: count }, () => WORDS[pick(WORDS.length)]).join(' ');

/** Puts something unseen into a value at a few places. */
const broken = (value: string, inside: string, times: number): string => {
  let out = value;
  for (let round = 0; round < times; round += 1) {
    const at = 1 + pick(out.length - 2);
    out = out.slice(0, at) + inside + out.slice(at);
  }
  return out;
};
const inPieces = (value: string, width: number): string[] => value.match(new RegExp(`.{1,${width}}`, 'g')) ?? [];
const pickedWidth = (): number => Math.ceil(TOKEN.length / (2 + pick(3))) + pick(4);

/** Each case gives the secret and the way a child prints it. */
const CASES: Record<string, () => [secret: string, printed: string]> = {
  'a token with a colour code inside': () => [TOKEN, broken(TOKEN, '\u001b[31m', 1 + pick(3))],
  'a phrase with a colour code inside': () => [PHRASE, broken(PHRASE, '\u001b[31m', 1 + pick(3))],
  'a phrase with a character of no width inside': () => [PHRASE, broken(PHRASE, '\u200b', 1 + pick(4))],
  'a plain phrase': () => [PHRASE, PHRASE],
  'a token as wrapped base64': () => {
    const encoded = Buffer.from(TOKEN).toString('base64');
    return [encoded, inPieces(encoded, 16 + pick(20)).join('\n')];
  },
  'a value of several lines as wrapped base64': () => {
    const encoded = Buffer.from(SEVERAL_LINES).toString('base64');
    return [encoded.slice(0, 400), inPieces(encoded, 76).join('\n')];
  },
  'a token as hex': () => {
    const encoded = Buffer.from(TOKEN).toString('hex');
    return [encoded, encoded];
  },
  'a value of several lines with numbers': () => [SEVERAL_LINES, SEVERAL_LINES.split('\n').map((line, index) => `${index + 1}: ${line}`).join('\n')],
  'a token broken over lines': () => [TOKEN, inPieces(TOKEN, pickedWidth()).join(['\n', '\n  ', '\n> ', '\n + ', '\n12: ', '\r\n'][pick(6)])],
  'a key shape nobody stored': () => {
    const value = `ghp_${randomBytes(18).toString('hex')}`;
    return [value, value];
  },
  'a bearer token nobody stored': () => {
    const value = randomBytes(20).toString('hex');
    return [value, `Bearer ${value}`];
  },
  'a private key nobody stored': () => {
    const value = `-----BEGIN RSA PRIVATE KEY-----\n${madeUpKey(8)}\n-----END RSA PRIVATE KEY-----`;
    return [value, value];
  },
  'a token broken over lines behind file names': () => [TOKEN, inPieces(TOKEN, pickedWidth()).join('\nsrc/key.txt:12:')],
  'a phrase with an accent, a tab and a wide space around it': () => [PHRASE, `\u00a0e\u0301\t${PHRASE}\u3000`],
};

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

/** One stream cleans many texts, since making one costs more than using it. A new one comes long before its file would be full. */
let stream = createStepStream({ kind: 'cli-claude-code', known: KNOWN });
let cleanings = 0;

/** What the finished step of a text shows. */
const cleaned = (text: string): string => {
  cleanings += 1;
  if (cleanings % 200 === 0) stream = createStepStream({ kind: 'cli-claude-code', known: KNOWN });
  const block = { type: 'thinking', thinking: text };
  const [record] = stream.line(JSON.stringify({ type: 'assistant', message: { id: 'm', content: [block] } }));
  return String(record?.text ?? '');
};

const ruleFor = (known: ReadonlyMap<string, string>) => {
  const rule = createHoldBack(createSecretRedactor([...known].flatMap(([name, value]) => secretForms(name, value))).values);
  if (rule === null) throw new Error('these values must allow a rule');
  return rule;
};
const rule = ruleFor(KNOWN);
const live = (text: string): string => cleaned(text.slice(0, rule(text))).trimEnd();

/** The length of the longest piece of a secret that stands in a text. */
const longestPiece = (text: string, secret: string): number => {
  let best = 0;
  for (let start = 0; start + best < secret.length; start += 1) {
    while (start + best < secret.length && text.includes(secret.slice(start, start + best + 1))) best += 1;
  }
  return best;
};

const cutsOf = (text: string): number[] => {
  const step = text.length > 600 ? 5 : 1;
  return Array.from({ length: Math.floor(text.length / step) }, (_, index) => (index + 1) * step);
};

// ───────────────────────────────────────────────────────────────────
// 3. TESTS
// ───────────────────────────────────────────────────────────────────

describe('how much of a growing text may be shown', () => {
  it.each(Object.entries(CASES))('shows only a beginning of the finished text for %s', (_name, make) => {
    for (let round = 0; round < 40; round += 1) {
      const text = `${say(5)} ${make()[1]} ${say(8)}`;
      const whole = cleaned(text);
      const wrong = cutsOf(text).filter((cut) => !whole.startsWith(live(text.slice(0, cut))));
      expect(wrong, JSON.stringify(text)).toEqual([]);
    }
  }, 60_000);

  it.each(Object.entries(CASES))('shows only finished lines of the output of a command that holds %s', (_name, make) => {
    let shownRounds = 0;
    for (let round = 0; round < 40; round += 1) {
      const text = `${say(5)}\n${say(3)} ${make()[1]} ${say(8)}\n${say(4)}\n`;
      const whole = cleaned(text);
      const steps = createStepStream({ kind: 'cli-pi', known: KNOWN });
      steps.line(JSON.stringify({ type: 'message_end', message: { role: 'assistant', stopReason: 'toolUse', content: [{ type: 'toolCall', id: 'c1', name: 'bash', arguments: { command: 'x' } }] } }));
      let shown = '';
      // Only a finished line can change what is shown, so the places around each line break matter most.
      const cuts = Array.from(text, (letter, at) => (letter === '\n' || at % 7 === 0 ? [at, at + 1] : [])).flat();
      for (const cut of cuts) {
        const update = { type: 'tool_execution_update', toolCallId: 'c1', toolName: 'bash', partialResult: { content: [{ type: 'text', text: text.slice(0, cut) }], details: {} } };
        steps.line(JSON.stringify(update));
        for (const record of steps.flush()) shown += String(record.add ?? '');
        // A line that ends inside a hidden value goes on behind it.
        const isWholeLine = shown === '' || whole[shown.length] === '\n' || shown.endsWith(']');
        expect(whole.startsWith(shown) && isWholeLine, JSON.stringify([text, cut, shown])).toBe(true);
      }
      if (shown !== '') shownRounds += 1;
    }
    expect(shownRounds).toBe(40);
  }, 60_000);

  // The finished text drops the line numbers above such a value, or the accents of the whole text, once it holds one.
  // The growing text cannot know that yet. So here it only has to show no more of the secret.
  it.each([
    ['numbers from the first line on', () => `${say(5)}\n${SEVERAL_LINES.split('\n').map((line, index) => `${index + 1}: ${line}`).join('\n')}\n${say(8)}`],
    ['file names from the first line on', () => `caf\u00e9 cafe\u0301\n${SEVERAL_LINES.split('\n').map((line, index) => `src/key.txt:${index + 1}:${line}`).join('\n')}\n${say(8)}`],
    ['a line that is written over', () => `${say(3)} 10%\r${say(3)} ${PHRASE}\r${say(4)}\n${say(3)}`],
  ])('never shows more of a secret than the finished text does with %s', (_name, make) => {
    for (let round = 0; round < 10; round += 1) {
      const text = make();
      for (const secret of [SEVERAL_LINES, PHRASE]) {
        const most = Math.max(longestPiece(cleaned(text), secret), longestPiece(cleaned(text.replace(secret, '')), secret), 3);
        for (const cut of cutsOf(text)) expect(longestPiece(live(text.slice(0, cut)), secret)).toBeLessThanOrEqual(most);
      }
    }
  }, 60_000);

  // What a view drops has no longest length, so the start of a value can stand far before the end of the text.
  it.each([
    ['a line that is indented very far', `${say(2000)}\n${SEVERAL_LINES.split('\n')[0]}\n${' '.repeat(80_000)}x`, 'line-one'],
    ['a colour code with a very long end', `${say(2000)} correct \u001b]0;${'pay load '.repeat(9000)}`, 'correct'],
  ])('holds back a value whose next letter comes after %s', (_name, text, start) => {
    expect(text.slice(0, rule(text))).not.toContain(start);
  });

  it('shows an ordinary text up to its last blank', () => {
    expect(rule('')).toBe(0);
    expect(rule('one')).toBe(0);
    expect(rule('one two')).toBe(4);
    expect(rule('one two ')).toBe(8);
    expect(rule('one\ntwo')).toBe(4);
  });

  it('gives no rule when the secrets are too long together to ask for their beginnings', () => {
    expect(createHoldBack([randomBytes(600_000).toString('hex')])).toBeNull();
  });

  it('judges a long text by its end in little time', () => {
    const text = `${say(20_000)} correct horse`;
    const started = performance.now();
    expect(rule(text)).toBe(text.length - 'correct horse'.length);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});
