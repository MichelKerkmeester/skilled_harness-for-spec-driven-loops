// ───────────────────────────────────────────────────────────────────
// MODULE: Secret Matcher
// ───────────────────────────────────────────────────────────────────
//
// Finds many values in a text in one pass, so checking a body against
// every stored secret costs one walk over the text rather than one walk
// per secret.
//
// Lifted from Rakazo, packages/core/src/messages/secret-matcher.ts,
// Copyright 2026 Rakazo contributors, used under the Apache License,
// Version 2.0 (SPDX-License-Identifier: Apache-2.0). The licence text is
// in THIRD-PARTY-NOTICES.md at the root of this skill.
//
// Changes from the source: this header and the numbered section dividers
// were added and comment sentences that held a semicolon were reworded.
// The one-pass matcher also got the method `tail`. The rest of the matcher
// code is unchanged. Sections 5 and 6, encoded forms and redaction, are this
// runtime's own additions and not part of the lifted code.

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/**
 * Finds many values in a text in one pass (Aho–Corasick over UTF-16 code units, as `indexOf`
 * matches), so the cost grows with the text and the matches rather than with values × text.
 */
export type SecretMatcher = {
  /** True when there is no value to find. */
  empty: boolean;
  /** The stretches values cover, in order, as [start, end). Overlapping matches make one stretch. */
  ranges(text: string): Array<[number, number]>;
  /** Whether any value occurs in `text`. */
  test(text: string): boolean;
  /**
   * The length of the longest end of `text` that a value begins with, so what a later letter could
   * still turn into a value. Only the one-pass matcher knows it.
   */
  tail?(text: string): number;
};

/** The shortest stored value that is looked for. A shorter one is too common to be a secret and would refuse ordinary text. The dispatch, the run steps and the vault all read it here, so none of them keeps a second copy of the number. */
export const MIN_SECRET_LENGTH = 8;

const ROOT = 0;

/**
 * The most states the one-pass matcher builds. Its states grow with the values' combined length,
 * which very long values (keys of thousands of characters, each in several encodings) could push
 * past what a Map holds. Past this, each value is scanned for in turn instead.
 */
const MAX_SECRET_MATCHER_STATES = 1_000_000;

/**
 * Scanned work, in values × text code units, worth one code unit of building the one-pass
 * matcher: building costs about a Map write per code unit of the values, a scan a compare.
 */
const BUILD_COST = 8;

// ───────────────────────────────────────────────────────────────────
// 2. CHOOSING A MATCHER
// ───────────────────────────────────────────────────────────────────

/**
 * Scans for each value in turn until the scans have cost about what building the one-pass matcher
 * would, then builds it. A short text checked against a fresh list, as a field's check is, costs
 * what one scan always did. Long texts, or many over one list, get the one-pass matcher.
 */
export function createSecretMatcher(values: readonly string[]): SecretMatcher {
  const scanning = scanningMatcher(values);
  if (scanning.empty) return scanning;
  const present = values.filter(Boolean);
  const budget = present.reduce((total, value) => total + value.length, 0) * BUILD_COST;
  let scanned = 0;
  let indexed: SecretMatcher | undefined;
  const pick = (text: string) => {
    if (indexed) return indexed;
    scanned += text.length * present.length;
    if (scanned <= budget) return scanning;
    indexed = createIndexedMatcher(present);
    return indexed;
  };
  return {
    empty: false,
    ranges: (text) => pick(text).ranges(text),
    test: (text) => pick(text).test(text),
  };
}

// ───────────────────────────────────────────────────────────────────
// 3. ONE-PASS MATCHER
// ───────────────────────────────────────────────────────────────────

/** The one-pass matcher, or past `maxStates` states the per-value scan. */
export function createIndexedMatcher(
  values: readonly string[],
  maxStates = MAX_SECRET_MATCHER_STATES,
): SecretMatcher {
  // Each state's children, keyed by state and code unit in one map.
  const children = new Map<number, number>();
  const key = (state: number, code: number) => state * 0x10000 + code;
  const depth = [0];
  // The longest value that ends at this state, as a suffix of the text read so far. 0 when none.
  const longest = [0];
  for (const value of values) {
    if (!value) continue;
    let state = ROOT;
    for (let index = 0; index < value.length; index += 1) {
      const edge = key(state, value.charCodeAt(index));
      let child = children.get(edge);
      if (child === undefined) {
        if (depth.length >= maxStates) return scanningMatcher(values);
        child = depth.length;
        depth.push(index + 1);
        longest.push(0);
        children.set(edge, child);
      }
      state = child;
    }
    longest[state] = value.length;
  }

  const fail = new Int32Array(depth.length);
  // Breadth first, so a state's fallback is settled before its children need it.
  const byState = new Map<number, Array<[number, number]>>();
  for (const [edge, child] of children) {
    const parent = Math.floor(edge / 0x10000);
    const list = byState.get(parent) ?? [];
    list.push([edge - parent * 0x10000, child]);
    byState.set(parent, list);
  }
  const queue: number[] = [ROOT];
  for (let head = 0; head < queue.length; head += 1) {
    const state = queue[head]!;
    for (const [code, child] of byState.get(state) ?? []) {
      if (state !== ROOT) {
        let fallback = fail[state]!;
        while (fallback !== ROOT && !children.has(key(fallback, code))) fallback = fail[fallback]!;
        fail[child] = children.get(key(fallback, code)) ?? ROOT;
      }
      if (longest[child] === 0) longest[child] = longest[fail[child]!]!;
      queue.push(child);
    }
  }
  const empty = depth.length === 1;

  /** Calls `found(end, length)` with the longest value ending at each offset that ends one. Returns the last state. */
  const scan = (text: string, found: (end: number, length: number) => boolean | undefined): number => {
    let state = ROOT;
    for (let index = 0; index < text.length; index += 1) {
      const code = text.charCodeAt(index);
      let child = children.get(key(state, code));
      while (child === undefined && state !== ROOT) {
        state = fail[state]!;
        child = children.get(key(state, code));
      }
      state = child ?? ROOT;
      const length = longest[state]!;
      if (length > 0 && found(index + 1, length)) return state;
    }
    return state;
  };

  return {
    empty,
    ranges(text) {
      if (empty) return [];
      // Of the matches ending at one offset only the longest counts: the others lie inside it,
      // so they overlap it and can't change a stretch. Ends only grow, so a match that starts
      // before the current stretch ends joins it. One that only touches it starts another.
      const ranges: Array<[number, number]> = [];
      scan(text, (end, length) => {
        const start = end - length;
        const last = ranges.at(-1);
        if (last && start < last[1]) last[0] = Math.min(last[0], start);
        else ranges.push([start, end]);
        // A match starting before earlier stretches swallows them too.
        while (ranges.length > 1 && ranges.at(-1)![0] < ranges.at(-2)![1]) {
          const [merged] = ranges.splice(-1, 1);
          const previous = ranges.at(-1)!;
          previous[0] = Math.min(previous[0], merged![0]);
          previous[1] = merged![1];
        }
        const current = ranges.at(-1)!;
        current[1] = end;
        return undefined;
      });
      return ranges;
    },
    test(text) {
      if (empty) return false;
      let found = false;
      scan(text, () => {
        found = true;
        return true;
      });
      return found;
    },
    tail: (text) => depth[scan(text, () => undefined)]!,
  };
}

// ───────────────────────────────────────────────────────────────────
// 4. PER-VALUE SCAN
// ───────────────────────────────────────────────────────────────────

/** Scans for each value in turn: memory stays at the text's length, time grows with values × text. */
function scanningMatcher(values: readonly string[]): SecretMatcher {
  const present = values.filter(Boolean);
  return {
    empty: present.length === 0,
    ranges(text) {
      // Count matches starting and ending at each offset rather than listing every match, so a
      // value that repeats or overlaps itself costs no more than two counters per offset.
      let starts: Int32Array | undefined;
      let ends: Int32Array | undefined;
      for (const value of present) {
        for (let at = text.indexOf(value); at !== -1; at = text.indexOf(value, at + 1)) {
          starts ??= new Int32Array(text.length + 1);
          ends ??= new Int32Array(text.length + 1);
          starts[at] = starts[at]! + 1;
          ends[at + value.length] = ends[at + value.length]! + 1;
        }
      }
      if (!starts || !ends) return [];
      const ranges: Array<[number, number]> = [];
      let open = 0;
      let start = 0;
      for (let offset = 0; offset <= text.length; offset += 1) {
        const ending = ends[offset]!;
        const starting = starts[offset]!;
        if (ending === 0 && starting === 0) continue;
        open -= ending;
        if (ending > 0 && open === 0) ranges.push([start, offset]);
        if (starting > 0 && open === 0) start = offset;
        open += starting;
      }
      return ranges;
    },
    test(text) {
      return present.some((value) => text.includes(value));
    },
  };
}

// ───────────────────────────────────────────────────────────────────
// 5. ENCODED FORMS
// ───────────────────────────────────────────────────────────────────

/**
 * Join the lines of a text so a value broken over lines reads as one value.
 *
 * A line break of any kind ends a line. Control and format characters other than a tab are taken out of the line. Each line is then trimmed and the lines are joined with nothing between them. A value broken in the middle or indented on its next line therefore reads again as the value itself.
 *
 * @param text - The text whose lines are joined.
 * @returns The joined text.
 */
export function joinLines(text: string): string {
  return text.split(/[\r\n\v\f\p{Zl}\p{Zp}]/u).map((line) => line.replace(/(?!\t)[\p{Cc}\p{Cf}]/gu, '').trim()).join('');
}

/**
 * The shortest stored value, in UTF-8 bytes, whose encoded forms are matched.
 * Hex and base64 of a shorter value are short runs of letters and digits that
 * ordinary text holds by chance, so only longer values earn them.
 */
export const ENCODED_FORM_MIN_BYTES = 12;

/**
 * The base64 text that encodes a value wherever it sits in the encoder's input.
 *
 * Base64 works on 3-byte groups, so a value behind a prefix such as `user:` or
 * `KEY=` encodes to different text at each of the three byte offsets. For each
 * offset the value is encoded behind that many zero bytes, and the characters
 * that also carry bits of the bytes around it are cut from both ends, so what
 * is left is the text any input with the value at that offset holds.
 *
 * @returns The core text for offsets 0, 1 and 2.
 */
function offsetBase64(bytes: Buffer): string[] {
  const cores: string[] = [];
  for (let offset = 0; offset < 3; offset += 1) {
    const text = Buffer.concat([Buffer.alloc(offset), bytes]).toString('base64');
    cores.push(text.slice(Math.ceil((offset * 8) / 6), Math.floor(((offset + bytes.length) * 8) / 6)));
  }
  return cores;
}

/**
 * The encoded forms a child is likely to print instead of a stored value:
 * lowercase and uppercase hex, the base64 and base64url core at each of the
 * three byte offsets (the offset 0 core starts the padded and the unpadded
 * text alike), so the value encoded on its own or behind a prefix such as
 * `user:` (HTTP Basic) or `KEY=` is caught, and the
 * percent-encoded form when it differs from the value. An encoder that wraps
 * its output is read through `unwrapEncodedRuns`.
 *
 * @param value - One stored value.
 * @returns The distinct forms other than the value itself, none when the value
 *   is shorter than ENCODED_FORM_MIN_BYTES.
 */
export function encodedSecretForms(value: string): string[] {
  const bytes = Buffer.from(value, 'utf8');
  if (bytes.length < ENCODED_FORM_MIN_BYTES) return [];
  const hex = bytes.toString('hex');
  const forms = [hex, hex.toUpperCase()];
  // The offset 0 core is the unpadded base64 less at most its last character, so it stands for the whole-value forms too.
  for (const core of offsetBase64(bytes)) forms.push(core, core.replace(/\+/g, '-').replace(/\//g, '_'));
  try {
    forms.push(encodeURIComponent(value));
  } catch {
    // A lone surrogate has no percent-encoded form, so there is none to match.
  }
  return [...new Set(forms)].filter((form) => form !== value);
}

/** A run of base64, base64url or hex characters at least this long, ended by a line break, is read as wrapped. */
const WRAPPED_RUN_MIN = 16;

/** One line break, found on its own so no pattern has to look back over a run to reach it. */
const LINE_BREAK = /\r?\n/g;

/** One character base64, base64url and hex all draw from. */
const ENCODING_CHAR = /[A-Za-z0-9+/=_-]/;

/** Whether a character can sit inside base64, base64url or hex text. */
function isEncodingChar(char: string | undefined): boolean {
  return char !== undefined && ENCODING_CHAR.test(char);
}

/** Whether a line break sits between two runs of encoding characters, so an encoder wrapped there. */
function wrappedAt(text: string, breakStart: number, breakEnd: number): boolean {
  if (!isEncodingChar(text[breakEnd])) return false;
  let back = breakStart - 1;
  while (back >= breakStart - WRAPPED_RUN_MIN && isEncodingChar(text[back])) back -= 1;
  return breakStart - 1 - back >= WRAPPED_RUN_MIN;
}

/** A text with the line breaks inside wrapped encoded runs taken out, and where each of its characters came from. */
export interface UnwrappedText {
  text: string;
  /** The offset in the original text of each character, one longer than the text, or null when nothing was taken out. */
  offsets: Int32Array | null;
}

/**
 * Join the lines of wrapped encoder output, so a matcher reads it as one run.
 *
 * GNU base64 wraps at 76 characters, PEM and openssl at 64 and `xxd -p` at 60,
 * with `\n` or `\r\n`. A line break is taken out when the line ends in a run of
 * at least WRAPPED_RUN_MIN encoding characters and the next line starts with
 * one. Only line breaks are taken out, so every match in the original text is
 * still a match here, and `offsets` maps a stretch found here back to the text.
 *
 * @param text - The text to read.
 * @returns The joined text, and the offsets when it differs from the text.
 */
export function unwrapEncodedRuns(text: string): UnwrappedText {
  if (!text.includes('\n')) return { text, offsets: null };
  const cuts: Array<[number, number]> = [];
  for (const match of text.matchAll(LINE_BREAK)) {
    const start = match.index as number;
    const end = start + match[0].length;
    if (wrappedAt(text, start, end)) cuts.push([start, end]);
  }
  if (cuts.length === 0) return { text, offsets: null };
  let joined = '';
  const offsets = new Int32Array(text.length + 1);
  let at = 0;
  let written = 0;
  for (const [start, end] of [...cuts, [text.length, text.length] as [number, number]]) {
    joined += text.slice(at, start);
    for (let index = at; index < start; index += 1) offsets[written++] = index;
    at = end;
  }
  offsets[written] = text.length;
  return { text: joined, offsets: offsets.slice(0, written + 1) };
}

// ───────────────────────────────────────────────────────────────────
// 6. REDACTION
// ───────────────────────────────────────────────────────────────────

/** One text to look for, with the name a redaction reports it under. */
export interface SecretForm {
  name: string;
  value: string;
}

/** A redacted text, the name of each stretch replaced and how many there were. */
export interface Redaction {
  text: string;
  names: string[];
  stretches: number;
}

/**
 * The shortest line of a several-line value that is matched on its own. A
 * shorter line is ordinary text often enough that redacting it would damage
 * output that holds no secret.
 */
export const SECRET_LINE_MIN_LENGTH = 16;

/** A line of one character over and over, such as a row of equal signs. Ordinary output rules off its sections with such lines. */
const SEPARATOR_LINE = /^(.)\1*$/u;

/** The shortest value left after its trailing line breaks are cut that is still worth matching. */
const TRIMMED_VALUE_MIN_LENGTH = 8;

/**
 * The other shapes a several-line value is printed in: with either line end,
 * without its trailing line breaks and one long line at a time. An armor line
 * such as `-----BEGIN ... -----` is the same in every key, so it is no secret.
 * A separator line holds nothing secret either.
 * Each shape is also taken as a JSON string escapes it, because a child's event
 * stream prints a line that holds a quote or a backslash only in that form.
 * The check of prompts and messages looks for the same shapes, so what would be
 * redacted from output is also refused on the way in.
 */
export function severalLineForms(value: string): string[] {
  const lf = value.replace(/\r\n/g, '\n');
  const shapes = [lf, lf.replace(/\n/g, '\r\n')];
  const trimmed = shapes.map((shape) => shape.replace(/[\r\n]+$/, '')).filter((shape) => shape.length >= TRIMMED_VALUE_MIN_LENGTH);
  const lines = lf
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length >= SECRET_LINE_MIN_LENGTH && !(line.startsWith('-----') && line.endsWith('-----')) && !SEPARATOR_LINE.test(line));
  const plain = [...shapes, ...trimmed, ...lines];
  return [...plain, ...plain.map((shape) => JSON.stringify(shape).slice(1, -1))];
}

/** Redacts one text. `ranges` gives the stretches it would replace, in order, as [start, end), and `values` every text it looks for. */
export type SecretRedactor = ((text: string) => Redaction) & { ranges(text: string): Array<[number, number]>; readonly values: readonly string[] };

/**
 * Build the one function that replaces every stretch a known value covers with
 * the name it is filed under.
 *
 * Each text is read twice. As it stands, so a value that holds line breaks
 * between long runs still matches. And with the line breaks inside wrapped
 * encoder output taken out, so wrapped base64 or hex is one stretch.
 *
 * @param forms - The values to look for. A repeated value keeps its first name.
 * @returns A function that redacts one text.
 */
export function createSecretRedactor(forms: readonly SecretForm[]): SecretRedactor {
  const all = [...forms];
  for (const { name, value } of forms) {
    if (!value.includes('\n')) continue;
    for (const shape of severalLineForms(value)) all.push({ name, value: shape });
  }
  const seen = new Set<string>();
  const known = all.filter(({ value }) => {
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
  const values = known.map((form) => form.value);
  const matcher = createSecretMatcher(values);

  // The longest value starting where the stretch starts names it, so a value that
  // begins the stretch wins over one buried inside it.
  const nameOf = (source: string, start: number, end: number): string => {
    let longest: SecretForm | null = null;
    for (const form of known) {
      if (!source.startsWith(form.value, start)) continue;
      if (longest === null || form.value.length > longest.value.length) longest = form;
    }
    if (longest !== null) return longest.name;
    const inside = source.slice(start, end);
    return known.filter((form) => inside.includes(form.value)).map((form) => form.name).sort()[0] ?? 'secret';
  };

  const stretchesOf = (text: string): Array<{ start: number; end: number; name: string }> => {
    if (matcher.empty) return [];
    const found = matcher.ranges(text).map(([start, end]) => ({ start, end, name: nameOf(text, start, end) }));
    const view = unwrapEncodedRuns(text);
    const { offsets } = view;
    if (offsets !== null) {
      for (const [start, end] of matcher.ranges(view.text)) {
        // The last character of the stretch maps back one to one, so the end is the character after it.
        found.push({ start: offsets[start]!, end: offsets[end - 1]! + 1, name: nameOf(view.text, start, end) });
      }
    }
    found.sort((a, b) => a.start - b.start || b.end - a.end);
    // Stretches that only touch stay apart, so two secrets printed back to back are both named.
    const merged: typeof found = [];
    for (const range of found) {
      const last = merged.at(-1);
      if (last && range.start < last.end) last.end = Math.max(last.end, range.end);
      else merged.push(range);
    }
    return merged;
  };

  const redact = (text: string): Redaction => {
    const merged = stretchesOf(text);
    let out = '';
    let at = 0;
    for (const { start, end, name } of merged) {
      out += `${text.slice(at, start)}[redacted: ${name}]`;
      at = end;
    }
    return { text: out + text.slice(at), names: merged.map((range) => range.name), stretches: merged.length };
  };
  return Object.assign(redact, { ranges: (text: string) => stretchesOf(text).map(({ start, end }): [number, number] => [start, end]), values });
}
