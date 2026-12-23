// ───────────────────────────────────────────────────────────────────
// MODULE: Hold Back
// ───────────────────────────────────────────────────────────────────
//
// Says how much of a growing text may be shown already. A stored secret can
// arrive in pieces, so a text is held back from the first place where a later
// letter could still turn its end into one. What passes is cleaned like any
// finished text, and is then the beginning of what the finished text shows.
//
// The cleaning looks for a secret in several views of a text, such as the one
// without colour codes. So the same views are asked here, and the view that
// holds back the most decides. Key shapes nobody stored are one word each, so
// a word that still grows is never shown.

import { createIndexedMatcher, unwrapEncodedRuns } from './secret-matcher.js';
import { CODE_START, COMBINING_MARK, ESCAPE_SEQUENCE, INVISIBLE, LINE_START, ODD_SPACE, OUTER_STARTS } from './step-text.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** Gives the length of the beginning of a raw text that is safe to clean and show. */
export type HoldBack = (text: string) => number;

/** A text to search, and where in the raw text each of its letters stands. Without offsets it is the raw text. */
interface View {
  text: string;
  offsets: ArrayLike<number> | null;
}

/** How often a cut text is asked about again. A text that needs more is held back whole until it moves on. */
const MAX_ROUNDS = 24;

/** A last line that may still become the first line of a private key. Its words are held from the dashes on. */
const KEY_BLOCK_OPENING = /-----[A-Z0-9 ]{0,70}-{0,5}$/;
const KEY_BLOCK_OPENING_MAX = 80;

/** Any letter an encoder prints, to see what a line break does once the next letter is there. */
const PROBE = 'a';

// ───────────────────────────────────────────────────────────────────
// 2. VIEWS
// ───────────────────────────────────────────────────────────────────

function rawOffset(view: View, index: number): number {
  return view.offsets === null ? index : view.offsets[index] ?? 0;
}

/** The view with every match of an expression replaced. A letter put in stands where its match began. */
function replaceIn(view: View, expression: RegExp, by = ''): View {
  let text = '';
  const offsets: number[] = [];
  let at = 0;
  const keep = (end: number): void => {
    text += view.text.slice(at, end);
    for (let index = at; index < end; index += 1) offsets.push(rawOffset(view, index));
  };
  for (const match of view.text.matchAll(expression)) {
    if (match[0] === '') continue;
    keep(match.index);
    text += by;
    for (let index = 0; index < by.length; index += 1) offsets.push(rawOffset(view, match.index));
    at = match.index + match[0].length;
  }
  if (at === 0) return view;
  keep(view.text.length);
  return { text, offsets };
}

/** The same view `bareText` gives, with its offsets. */
function bareView(view: View): View {
  return replaceIn(replaceIn(replaceIn(view, /\t/g, '    '), INVISIBLE), COMBINING_MARK);
}

/** The view without what a carriage return writes over in each line. */
function overwrittenView(view: View): View {
  if (!view.text.includes('\r')) return view;
  let text = '';
  const offsets: number[] = [];
  let start = 0;
  for (const line of view.text.split('\n')) {
    let end = line.length;
    while (end > 0 && line[end - 1] === '\r') end -= 1;
    const from = end === 0 ? 0 : line.lastIndexOf('\r', end - 1) + 1;
    for (let index = start + from; index < start + end; index += 1) offsets.push(rawOffset(view, index));
    text += line.slice(from, end);
    start += line.length + 1;
    if (start > view.text.length) break;
    text += '\n';
    offsets.push(rawOffset(view, start - 1));
  }
  return { text, offsets };
}

/** What `cleanText` shows, but for half a surrogate pair, which is one letter either way. */
function shownView(view: View): View {
  const clean = replaceIn(replaceIn(overwrittenView(view), /\t/g, '    '), INVISIBLE);
  return { text: clean.text.replace(ODD_SPACE, ' '), offsets: clean.offsets };
}

/** The view up to and with its last line break. */
function wholeLines(view: View): View {
  return { text: view.text.slice(0, view.text.lastIndexOf('\n') + 1), offsets: view.offsets };
}

// ───────────────────────────────────────────────────────────────────
// 3. THE RULE
// ───────────────────────────────────────────────────────────────────

/**
 * Build the rule for one set of secrets.
 *
 * @param values - Every text the redactor looks for.
 * @returns The rule, or null when the secrets are too long together to be
 *   asked for their beginnings. No growing text can be shown then.
 */
export function createHoldBack(values: readonly string[]): HoldBack | null {
  const { tail } = createIndexedMatcher(values);
  if (tail === undefined) return null;

  /** Where in the raw text the end of a view begins that may still become a secret. */
  const heldFrom = (view: View): number => {
    const { text } = view;
    let from = Number.POSITIVE_INFINITY;
    const plain = tail(text);
    if (plain > 0) from = rawOffset(view, text.length - plain);
    // The letter after a last line break decides whether the lines are read as one.
    const isOpenBreak = text.endsWith('\n');
    const joined = unwrapEncodedRuns(isOpenBreak ? text + PROBE : text);
    if (joined.offsets === null) return from;
    const read = isOpenBreak ? joined.text.slice(0, -PROBE.length) : joined.text;
    const held = tail(read);
    return held === 0 ? from : Math.min(from, rawOffset(view, joined.offsets[read.length - held] ?? 0));
  };

  /**
   * The safe length of a text, as far as its end tells. The whole text is read each time: what a view
   * drops, such as an indent, has no longest length, so a part of the text could leave out where a secret began.
   */
  const judge = (text: string): number => {
    const raw: View = { text, offsets: null };
    const plain = replaceIn(raw, ESCAPE_SEQUENCE);
    const bare = bareView(plain);
    const shown = shownView(plain);
    const views = [raw, bare, shown];
    if (plain !== raw) views.push(bareView(replaceIn(raw, CODE_START)));
    if (text.includes('\n')) {
      for (const outer of [null, ...OUTER_STARTS]) {
        const stripped = replaceIn(outer === null ? bare : replaceIn(bare, outer), LINE_START);
        // The last line may be only the start of what stands before a line, so the lines above it are asked alone too.
        views.push(stripped, wholeLines(stripped));
      }
    }

    let cut = text.length;
    const judged = new Set<string>();
    for (const view of views) {
      if (judged.has(view.text)) continue;
      judged.add(view.text);
      cut = Math.min(cut, heldFrom(view));
    }
    const opening = KEY_BLOCK_OPENING.exec(shown.text.slice(-KEY_BLOCK_OPENING_MAX));
    if (opening !== null) cut = Math.min(cut, rawOffset(shown, shown.text.length - opening[0].length));

    // Back to the last blank a reader sees. One inside a colour code, or a character that draws nothing, would split a word.
    for (let index = shown.text.length - 1; index >= 0; index -= 1) {
      const letter = shown.text[index];
      const at = rawOffset(shown, index);
      if (at < cut && (letter === ' ' || letter === '\n')) return at + 1;
    }
    return 0;
  };

  return (text) => {
    let cut = text.length;
    for (let round = 0; round < MAX_ROUNDS; round += 1) {
      const next = judge(text.slice(0, cut));
      // The cut may fall inside a secret that was already whole, so the cut text is asked about again until it stays.
      if (next >= cut) return cut;
      cut = next;
    }
    return 0;
  };
}
