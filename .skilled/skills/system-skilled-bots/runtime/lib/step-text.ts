// ───────────────────────────────────────────────────────────────────
// MODULE: Step Text
// ───────────────────────────────────────────────────────────────────
//
// What a terminal shows of a text a child printed, and the views of it a
// stored secret may be hidden in. The cleaning of a step and the rule that
// holds back a growing one read a text the same way, so both take it from here.

// ───────────────────────────────────────────────────────────────────
// 1. WHAT IS SHOWN
// ───────────────────────────────────────────────────────────────────

/** Whole escape sequences. One without an end stops at the line break, so it hides one line and not the rest. */
export const ESCAPE_SEQUENCE =
  /(?:\u001b\]|\u009d|\u001b[P^_X]|[\u0090\u0098\u009e\u009f])[^\n\u0007\u001b\u009c]*(?:\u0007|\u001b\\|\u009c)?|(?:\u001b\[|\u009b)[0-?]*[ -/]*[@-~]?|\u001b[ -/]*[0-~]?/g;

/** The start of a colour code without the letter that ends it. */
export const CODE_START = /(?:\u001b\[|\u009b)[0-?]*[ -/]*/g;

/** Every control character but the line feed, and every character that draws nothing. */
export const INVISIBLE = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f]|\p{Cf}|\p{Default_Ignorable_Code_Point}|[\u2028\u2029]/gu;

/** Spaces of another width. */
export const ODD_SPACE = /[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g;

/** What a terminal would show of a line that rewrites itself: the text after the last carriage return. */
function lastOverwrite(line: string): string {
  let end = line.length;
  while (end > 0 && line[end - 1] === '\r') end -= 1;
  return end === 0 ? '' : line.slice(line.lastIndexOf('\r', end - 1) + 1, end);
}

/**
 * Make a text plain: no escape code, no control character but the line feed
 * and no character that draws nothing.
 *
 * @param text - Text a child printed.
 * @returns The text a terminal would show, a tab as four spaces and half a surrogate pair as U+FFFD.
 */
export function cleanText(text: string): string {
  return text
    .replace(ESCAPE_SEQUENCE, '')
    .split('\n')
    .map((line) => lastOverwrite(line).replace(/\t/g, '    '))
    .join('\n')
    .replace(INVISIBLE, '')
    .replace(ODD_SPACE, ' ')
    // A strict JSON reader refuses the whole line over half a surrogate pair.
    .replace(/\p{Surrogate}/gu, '\ufffd');
}

// ───────────────────────────────────────────────────────────────────
// 2. VIEWS TO SEARCH
// ───────────────────────────────────────────────────────────────────

/** Marks drawn onto the character before them, such as an accent. */
export const COMBINING_MARK = /\p{M}/gu;

/**
 * A text without anything that can stand inside a value and break it up. This
 * is only a view to search: it also drops what a reader should see, such as an
 * accent or the text before a carriage return.
 */
export function bareText(text: string): string {
  return text.replace(/\t/g, '    ').replace(INVISIBLE, '').replace(COMBINING_MARK, '');
}

/** What a listing or a patch puts before each line: spaces, a line number, a plus or a minus. */
export const LINE_START = /^ *(?:\d+[ :|→-]+|[+-])? */gm;

export function withoutLineStarts(text: string): string {
  return text.replace(LINE_START, '');
}

/**
 * What a search or a mail puts before all that: the file with a line number,
 * as `path:12:` or for a line beside a match `path-12-`, the file alone, or
 * quote marks. Each is looked for apart, since a line such as `port: 1` starts
 * like a file name. A file's ending tells its line number from a number in its name.
 */
export const OUTER_STARTS: readonly RegExp[] = [
  /^(?:[^:\n]*:\d+:(?:\d+:)?|[^:\n]*?\.\w+-\d+-|[^:\n]*?-\d+-)/gm,
  /^[^:\n]+:/gm,
  /^ *(?:> ?)+/gm,
];
