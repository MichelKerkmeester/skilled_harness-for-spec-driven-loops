// ───────────────────────────────────────────────────────────────────
// MODULE: Channel Format
// ───────────────────────────────────────────────────────────────────
//
// A rich part goes out in the best form its channel can show and falls down
// one ladder when it cannot: buttons, then a numbered reply, then a text code;
// Markdown in the channel's own dialect, then plain text; a file as a native
// upload, then a link or a host path. Every rich part carries a fallback text,
// so the bottom rung always has something to send, and the part receipt names
// the rung that went out. This module owns the ladder, the Markdown dialects
// and the file check. It imports only the channel contract, so it has no cycle.

import { realpathSync, statSync } from 'node:fs';
import { basename, isAbsolute, relative } from 'node:path';

import { BUTTON_COUNT_MAX, BUTTON_LABEL_MAX, CAPABILITY_MATRIX, drawnButtonLabels } from './channel.js';

import type { ChannelName, ChannelResult } from './channel.js';

// ───────────────────────────────────────────────────────────────────
// 1. THE LADDER
// ───────────────────────────────────────────────────────────────────

/** The rich parts a message can carry, each with its own ladder. */
export type RichKind = 'buttons' | 'markdown' | 'file';

/** Every rich kind, so a reader can check a stored value. */
export const RICH_KINDS: readonly RichKind[] = ['buttons', 'markdown', 'file'];

/**
 * The form one part went out in. `plain` is a text part with no rich form,
 * and the form an old receipt that names none reads as.
 */
export type PartForm = 'plain' | 'buttons' | 'numbered' | 'code' | 'markdown' | 'upload' | 'link';

/** Every part form, so a reader can check a stored value. */
export const PART_FORMS: readonly PartForm[] = ['plain', 'buttons', 'numbered', 'code', 'markdown', 'upload', 'link'];

/** The rungs of each ladder, richest first. The last rung of each is sent from the part's fallback text. */
export const LADDER: Readonly<Record<RichKind, readonly PartForm[]>> = Object.freeze({
  buttons: Object.freeze(['buttons', 'numbered', 'code'] as const),
  markdown: Object.freeze(['markdown', 'plain'] as const),
  file: Object.freeze(['upload', 'link'] as const),
});

/** The rung a prompt goes out on. */
export type PromptRung = 'buttons' | 'numbered' | 'code';

/**
 * Walk the buttons ladder for one prompt on one channel.
 *
 * Buttons when the channel draws them for this prompt: it declares buttons,
 * the prompt has no more choices than the channel draws, and every drawn label
 * fits the channel's cap, measured on the label as drawn because the number
 * and its two spaces are part of it. Else a numbered reply when a chat on the
 * channel can type one back: the choices go out numbered, or as YES and NO,
 * and a typed number answers either. Else a text code, which names the item to
 * answer on the host, because nothing typed in that chat ever comes back.
 */
export function promptRung(channel: ChannelName, choices: readonly string[]): PromptRung {
  const capabilities = CAPABILITY_MATRIX[channel];
  if (capabilities.buttons === true && choices.length <= (BUTTON_COUNT_MAX[channel] ?? Infinity)) {
    const cap = BUTTON_LABEL_MAX[channel] ?? Infinity;
    if (drawnButtonLabels(choices).every((label) => [...label].length <= cap)) return 'buttons';
  }
  return capabilities.receiveText === true ? 'numbered' : 'code';
}

/** The rung a buttons part takes when its buttons are refused: the best text rung the channel has. */
export function promptFallbackRung(channel: ChannelName): PromptRung {
  return CAPABILITY_MATRIX[channel].receiveText === true ? 'numbered' : 'code';
}

/** The line a text-code prompt ends with, naming the item and the verb that answers it on the host. */
export function textCodeLine(itemId: string): string {
  return `Answer it on the host: bots answer ${itemId} <your answer>`;
}

/** The Markdown dialect each channel renders. A channel with no row shows no Markdown, so its parts go out plain. */
export type MarkdownDialect = 'telegram-html' | 'slack-mrkdwn' | 'discord-md' | 'plain';

/**
 * The dialect of each channel that renders one. Telegram takes its HTML parse
 * mode, whose only reserved characters are the three an HTML escape covers.
 * Slack takes mrkdwn. Discord renders Markdown as it is written.
 */
export const MARKDOWN_DIALECT: Readonly<Partial<Record<ChannelName, MarkdownDialect>>> = Object.freeze({
  telegram: 'telegram-html',
  slack: 'slack-mrkdwn',
  discord: 'discord-md',
});

/** The dialect one channel renders, plain when it renders none. */
export function markdownDialect(channel: ChannelName): MarkdownDialect {
  return MARKDOWN_DIALECT[channel] ?? 'plain';
}

/** Walk the Markdown ladder: the channel's dialect, else the plain fallback. */
export function markdownRung(channel: ChannelName): 'markdown' | 'plain' {
  return markdownDialect(channel) === 'plain' ? 'plain' : 'markdown';
}

/**
 * The largest file each channel uploads, in bytes. Telegram's Bot API takes a
 * document of up to 50 MB and Slack a file of up to 1 GB. A larger file goes
 * out as its link.
 */
export const FILE_SIZE_MAX: Readonly<Partial<Record<ChannelName, number>>> = Object.freeze({
  telegram: 50 * 1024 * 1024,
  slack: 1024 * 1024 * 1024,
});

/** Walk the file ladder: an upload where the channel declares files and the file fits, else the link. */
export function fileRung(channel: ChannelName, sizeBytes: number | null): 'upload' | 'link' {
  if (sizeBytes === null || CAPABILITY_MATRIX[channel].file !== true) return 'link';
  return sizeBytes <= (FILE_SIZE_MAX[channel] ?? 0) ? 'upload' : 'link';
}

// ───────────────────────────────────────────────────────────────────
// 2. THE FILE CHECK
// ───────────────────────────────────────────────────────────────────

/** A file a send may read: its resolved path, its name and its size. */
export interface SendableFile {
  path: string;
  name: string;
  size: number;
}

/**
 * Check that one path names a regular file inside one of the allowed roots.
 *
 * Both sides are resolved through every symbolic link first, so a link inside
 * a root that points outside it is refused, and a relative path is refused
 * because its meaning depends on where the process runs. A file send reads
 * nothing this check did not pass.
 */
export function sendableFile(path: string, roots: readonly string[]): ChannelResult<SendableFile> {
  if (!isAbsolute(path)) return { ok: false, reason: 'file-path-refused', detail: 'not an absolute path' };
  let real: string;
  try {
    real = realpathSync(path);
  } catch {
    return { ok: false, reason: 'file-missing', detail: basename(path) };
  }
  const inside = roots.some((root) => {
    let base: string;
    try {
      base = realpathSync(root);
    } catch {
      return false;
    }
    const rest = relative(base, real);
    return rest !== '' && !rest.startsWith('..') && !isAbsolute(rest);
  });
  if (!inside) return { ok: false, reason: 'file-path-refused', detail: 'outside the allowed roots' };
  let size: number;
  try {
    const stat = statSync(real);
    if (!stat.isFile()) return { ok: false, reason: 'file-not-regular', detail: basename(real) };
    size = stat.size;
  } catch {
    return { ok: false, reason: 'file-missing', detail: basename(real) };
  }
  return { ok: true, value: { path: real, name: basename(real), size } };
}

// ───────────────────────────────────────────────────────────────────
// 3. MARKDOWN
// ───────────────────────────────────────────────────────────────────

/** How one dialect writes each piece of the Markdown subset this module reads. */
interface DialectWriter {
  text(raw: string): string;
  bold(inner: string): string;
  italic(inner: string): string;
  strike(inner: string): string;
  code(raw: string): string;
  pre(raw: string): string;
  link(inner: string, url: string): string;
}

/** Escape the three characters Telegram's HTML parse mode reserves, the ampersand first so no entity is escaped twice. */
export function escapeTelegramHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Escape a value for a quoted HTML attribute. */
function escapeAttribute(text: string): string {
  return escapeTelegramHtml(text).replace(/"/g, '&quot;');
}

/** Escape the three characters Slack reads as markup, the ampersand first. */
function escapeMrkdwn(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const TELEGRAM_HTML: DialectWriter = {
  text: escapeTelegramHtml,
  bold: (inner) => `<b>${inner}</b>`,
  italic: (inner) => `<i>${inner}</i>`,
  strike: (inner) => `<s>${inner}</s>`,
  code: (raw) => `<code>${escapeTelegramHtml(raw)}</code>`,
  pre: (raw) => `<pre>${escapeTelegramHtml(raw)}</pre>`,
  link: (inner, url) => `<a href="${escapeAttribute(url)}">${inner}</a>`,
};

const SLACK_MRKDWN: DialectWriter = {
  text: escapeMrkdwn,
  bold: (inner) => `*${inner}*`,
  italic: (inner) => `_${inner}_`,
  strike: (inner) => `~${inner}~`,
  code: (raw) => `\`${escapeMrkdwn(raw)}\``,
  pre: (raw) => `\`\`\`\n${escapeMrkdwn(raw)}\n\`\`\``,
  link: (inner, url) => `<${escapeMrkdwn(url)}|${inner}>`,
};

const PLAIN: DialectWriter = {
  text: (raw) => raw,
  bold: (inner) => inner,
  italic: (inner) => inner,
  strike: (inner) => inner,
  code: (raw) => raw,
  pre: (raw) => raw,
  link: (inner, url) => (inner === url ? url : `${inner} (${url})`),
};

/** The punctuation a backslash escapes in Markdown, so `\*` reads as a star and never as emphasis. */
const ESCAPABLE = /[\\`*_~[\]()#>!|{}.+-]/;

/**
 * A link the subset reads: bracketed text, then an http or https address with
 * no space in parentheses. It matches only where it is placed, and its text is
 * bounded, so a line of open brackets costs no more than one pass.
 */
const LINK = /\[([^\]\n]{1,500})\]\((https?:\/\/[^\s()]{1,2000})\)/y;

function isWordChar(char: string | undefined): boolean {
  return char !== undefined && /[\p{L}\p{N}]/u.test(char);
}

function isSpace(char: string | undefined): boolean {
  return char === undefined || /\s/.test(char);
}

/**
 * The index of the single marker that closes emphasis opened at `from`, or -1.
 *
 * A closer has text before it that is not a space, and an underscore closer is
 * not followed by a letter or digit, so a name with underscores in it is never
 * read as emphasis. A doubled star is left to the bold rule.
 */
function emphasisClose(src: string, marker: '*' | '_', from: number): number {
  for (let at = from; at < src.length; at += 1) {
    if (src[at] === '\\') {
      at += 1;
      continue;
    }
    if (src[at] !== marker) continue;
    if (marker === '*' && src[at + 1] === '*') {
      at += 1;
      continue;
    }
    if (at === from || isSpace(src[at - 1])) continue;
    if (marker === '_' && isWordChar(src[at + 1])) continue;
    return at;
  }
  return -1;
}

/**
 * Render one line of inline Markdown.
 *
 * Every piece of markup wraps text this function rendered itself, so whatever
 * the input, each tag a dialect opens is closed in order, and every character
 * outside the markup passes through the dialect's escape. A marker with no
 * partner is kept as text, so a cut through the middle of a span never leaves
 * an open tag.
 */
function renderInline(src: string, writer: DialectWriter): string {
  let out = '';
  let pending = '';
  const flush = (): void => {
    if (pending !== '') out += writer.text(pending);
    pending = '';
  };

  // A search for an emphasis closer that found none from one point finds none further on, so each marker scans past that point once and a line of lone markers stays linear.
  const noCloserFrom: Partial<Record<'*' | '_', number>> = {};

  let at = 0;
  while (at < src.length) {
    const char = src[at];

    if (char === '\\' && at + 1 < src.length && ESCAPABLE.test(src[at + 1])) {
      pending += src[at + 1];
      at += 2;
      continue;
    }

    if (char === '`') {
      const close = src.indexOf('`', at + 1);
      if (close > at + 1) {
        flush();
        out += writer.code(src.slice(at + 1, close));
        at = close + 1;
        continue;
      }
    }

    if ((char === '*' && src[at + 1] === '*') || (char === '~' && src[at + 1] === '~')) {
      const marker = char === '*' ? '**' : '~~';
      const close = src.indexOf(marker, at + 2);
      if (close > at + 2 && !isSpace(src[at + 2]) && !isSpace(src[close - 1])) {
        flush();
        const inner = renderInline(src.slice(at + 2, close), writer);
        out += marker === '**' ? writer.bold(inner) : writer.strike(inner);
        at = close + 2;
        continue;
      }
    }

    if ((char === '*' || char === '_') && !isSpace(src[at + 1]) && !(char === '_' && isWordChar(src[at - 1]))) {
      const failed = noCloserFrom[char];
      const close = failed !== undefined && at + 1 >= failed ? -1 : emphasisClose(src, char, at + 1);
      if (close === -1 && failed === undefined) noCloserFrom[char] = at + 1;
      if (close !== -1) {
        flush();
        out += writer.italic(renderInline(src.slice(at + 1, close), writer));
        at = close + 1;
        continue;
      }
    }

    if (char === '[') {
      LINK.lastIndex = at;
      const link = LINK.exec(src);
      if (link !== null) {
        flush();
        out += writer.link(renderInline(link[1], writer), link[2]);
        at += link[0].length;
        continue;
      }
    }

    pending += char;
    at += 1;
  }
  flush();
  return out;
}

/** A fence line opens or closes a code block. */
const FENCE = /^```/;

/** A heading line: one to six hashes, a space and the heading text. */
const HEADING = /^#{1,6}\s+(.*)$/;

/**
 * Render a Markdown text with one dialect writer.
 *
 * The subset is what a run's message holds: bold, italic, strike, inline code,
 * fenced code blocks, links and headings, which turn bold. A span never runs
 * past its line, and a fence with no closing fence is kept as text.
 */
function renderWith(src: string, writer: DialectWriter): string {
  const lines = src.split('\n');
  const out: string[] = [];
  let at = 0;
  while (at < lines.length) {
    const line = lines[at];
    if (FENCE.test(line)) {
      const close = lines.findIndex((other, index) => index > at && FENCE.test(other));
      if (close !== -1) {
        out.push(writer.pre(lines.slice(at + 1, close).join('\n')));
        at = close + 1;
        continue;
      }
    }
    const heading = HEADING.exec(line);
    out.push(heading !== null ? writer.bold(renderInline(heading[1], writer)) : renderInline(line, writer));
    at += 1;
  }
  return out.join('\n');
}

/**
 * Render a Markdown text in one dialect.
 *
 * Discord renders Markdown as written, so its text passes unchanged. The plain
 * dialect strips the markup and keeps every word, and a link keeps its address
 * beside its text.
 */
export function renderMarkdown(src: string, dialect: MarkdownDialect): string {
  switch (dialect) {
    case 'telegram-html':
      return renderWith(src, TELEGRAM_HTML);
    case 'slack-mrkdwn':
      return renderWith(src, SLACK_MRKDWN);
    case 'discord-md':
      return src;
    case 'plain':
      return renderWith(src, PLAIN);
  }
}

/** Strip the Markdown from a text, the plain rung every Markdown part can fall to. */
export function stripMarkdown(src: string): string {
  return renderWith(src, PLAIN);
}
