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
// and the file check. It imports only the channel contract and the state
// layout, so it has no cycle.

import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs';
import { basename, isAbsolute, join, relative, sep } from 'node:path';

import { BUTTON_COUNT_MAX, BUTTON_LABEL_MAX, CAPABILITY_MATRIX, drawnButtonLabels } from './channel.js';
import { channelFolder } from './state-root.js';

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
 * the prompt has a choice and no more of them than the channel draws, and every drawn label
 * fits the channel's cap, measured on the label as drawn because the number
 * and its two spaces are part of it. Else a numbered reply when a chat on the
 * channel can type one back: the choices go out numbered, or as YES and NO,
 * and a typed number answers either. Else a text code, which names the item to
 * answer on the host, because nothing typed in that chat ever comes back.
 */
export function promptRung(channel: ChannelName, choices: readonly string[]): PromptRung {
  const capabilities = CAPABILITY_MATRIX[channel];
  if (capabilities.buttons === true && choices.length > 0 && choices.length <= (BUTTON_COUNT_MAX[channel] ?? Infinity)) {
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

/** A file read for an upload: its name and the bytes read through one descriptor. */
export interface ReadFile {
  name: string;
  bytes: Uint8Array<ArrayBuffer>;
}

/** Where a file part may come from: the identity's attachments folder, plus roots a caller names. */
export interface FilePolicy {
  stateRoot: string;
  identity: string;
  /** Roots beside the attachments folder. A root never opens any of the state root beyond the attachments folder. */
  extraRoots?: readonly string[];
}

/**
 * The one folder of the state root a file part may name. Everything else the
 * state root holds, the secret vault, the queue, the approval index and the
 * run records, is never sent as a file.
 */
export function attachmentsFolder(stateRoot: string, identity: string): string {
  return join(channelFolder(stateRoot, identity), 'attachments');
}

/** Whether `inner` lies strictly inside `base`, compared by whole path segments. */
function isWithin(base: string, inner: string): boolean {
  const rest = relative(base, inner);
  return rest !== '' && rest !== '..' && !rest.startsWith(`..${sep}`) && !isAbsolute(rest);
}

/**
 * The attachments folder resolved, or null when it is missing or any folder
 * from the state root down to it, the attachments folder included, is a
 * symbolic link. A link there could point the folder at the vault, so the
 * folder is only trusted where every step of it is a real folder.
 */
function realAttachments(stateRoot: string, identity: string): string | null {
  const base = realFolder(stateRoot);
  if (base === null) return null;
  const steps = relative(stateRoot, attachmentsFolder(stateRoot, identity)).split(sep);
  let at = base;
  for (const step of steps) {
    at = join(at, step);
    try {
      const stat = lstatSync(at);
      if (stat.isSymbolicLink() || !stat.isDirectory()) return null;
    } catch {
      return null;
    }
  }
  return at;
}

/** A folder resolved through its links, or null when it does not exist. */
function realFolder(path: string): string | null {
  try {
    return realpathSync(path);
  } catch {
    return null;
  }
}

/**
 * Check that one path names a regular file a file part may send.
 *
 * The path must be absolute and must not itself be a symbolic link. It is
 * resolved through every link along it, and the resolved path must lie inside
 * the attachments folder, or inside a root the caller names, and never
 * anywhere else in the state root, which holds the secret vault. The
 * attachments folder counts only when no folder down to it is a link, and a
 * file with a second hard link is refused. A file send reads nothing this
 * check did not pass.
 */
export function sendableFile(path: string, policy: FilePolicy): ChannelResult<SendableFile> {
  if (!isAbsolute(path)) return { ok: false, reason: 'file-path-refused', detail: 'not an absolute path' };
  let real: string;
  try {
    real = realpathSync(path);
  } catch {
    return { ok: false, reason: 'file-missing', detail: basename(path) };
  }
  try {
    if (lstatSync(path).isSymbolicLink()) return { ok: false, reason: 'file-path-refused', detail: 'the path is a symbolic link' };
  } catch {
    return { ok: false, reason: 'file-missing', detail: basename(path) };
  }

  const attachments = realAttachments(policy.stateRoot, policy.identity);
  const state = realFolder(policy.stateRoot);
  const inAttachments = attachments !== null && isWithin(attachments, real);
  const inExtra = (policy.extraRoots ?? []).some((root) => {
    const base = realFolder(root);
    return base !== null && isWithin(base, real);
  });
  const inState = state !== null && isWithin(state, real);
  if (!inAttachments && (!inExtra || inState)) return { ok: false, reason: 'file-path-refused', detail: 'outside the attachments folder' };

  let size: number;
  try {
    const stat = lstatSync(real);
    if (!stat.isFile()) return { ok: false, reason: 'file-not-regular', detail: basename(real) };
    // A second hard link could name a vault file from inside an allowed folder, so a file with one is refused.
    if (stat.nlink > 1) return { ok: false, reason: 'file-path-refused', detail: `${basename(real)} has another hard link` };
    size = stat.size;
  } catch {
    return { ok: false, reason: 'file-missing', detail: basename(real) };
  }
  return { ok: true, value: { path: real, name: basename(real), size } };
}

/**
 * Check one file part's file and read it through one descriptor.
 *
 * The file is opened without following a final link, the opened file must
 * still be the one at the checked path, and the regular-file check and the
 * size cap run on that descriptor, so nothing swapped in after the path check
 * is read. At most the size the descriptor reported is read,
 * and a file that grew past it while being read is refused rather than cut.
 */
export function readSendableFile(path: string, policy: FilePolicy, capBytes: number): ChannelResult<ReadFile> {
  const checked = sendableFile(path, policy);
  if (!checked.ok) return checked;
  let fd: number;
  try {
    fd = openSync(checked.value.path, constants.O_RDONLY | constants.O_NOFOLLOW);
  } catch {
    return { ok: false, reason: 'file-missing', detail: checked.value.name };
  }
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) return { ok: false, reason: 'file-not-regular', detail: checked.value.name };
    if (stat.nlink > 1) return { ok: false, reason: 'file-path-refused', detail: `${checked.value.name} has another hard link` };
    // The file opened is the one the check passed: its path still resolves to itself and names the same file, so a folder swapped for a link after the check is refused.
    const now = lstatSync(checked.value.path);
    if (realpathSync(checked.value.path) !== checked.value.path || now.ino !== stat.ino || now.dev !== stat.dev) {
      return { ok: false, reason: 'file-path-refused', detail: `${checked.value.name} changed after the check` };
    }
    if (stat.size > capBytes) return { ok: false, reason: 'file-too-large', detail: `${checked.value.name} has ${stat.size} bytes, over ${capBytes}` };
    const buffer = new Uint8Array(stat.size);
    let total = 0;
    while (total < buffer.length) {
      const read = readSync(fd, buffer, total, buffer.length - total, null);
      if (read === 0) break;
      total += read;
    }
    if (readSync(fd, new Uint8Array(1), 0, 1, null) > 0) return { ok: false, reason: 'file-changed', detail: `${checked.value.name} grew while it was read` };
    return { ok: true, value: { name: checked.value.name, bytes: total === buffer.length ? buffer : buffer.slice(0, total) } };
  } catch {
    return { ok: false, reason: 'file-missing', detail: checked.value.name };
  } finally {
    closeSync(fd);
  }
}

/** The pace an upload is given time for: 256 KiB a second, about 2 Mbit/s, a slow uplink. */
export const UPLOAD_FLOOR_BYTES_PER_S = 256 * 1024;

/**
 * How long one upload may take: the send timeout plus one second for every
 * 256 KiB, so a file near a channel's cap has time on a slow uplink rather
 * than the 30 seconds a text post gets. A 50 MB Telegram document gets about
 * 230 seconds and a 1 GB Slack file about 68 minutes.
 */
export function uploadTimeoutMs(sizeBytes: number, baseMs: number): number {
  return baseMs + Math.ceil(Math.max(0, sizeBytes) / UPLOAD_FLOOR_BYTES_PER_S) * 1000;
}

/** The line a file part's link follows when its upload may have landed, so the chat knows the two may both be there. */
export const UPLOAD_MAY_HAVE_LANDED_LINE = 'The upload of this file may have landed above. If it did not, here is its link:';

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

/** Where an inline span sits: inside how many other spans, and whether inside a link. */
interface InlineContext {
  depth: number;
  inLink: boolean;
}

const TOP: InlineContext = { depth: 0, inLink: false };

/**
 * Render one line of inline Markdown.
 *
 * Every piece of markup wraps text this function rendered itself, so whatever
 * the input, each tag a dialect opens is closed in order, and every character
 * outside the markup passes through the dialect's escape. A marker with no
 * partner is kept as text, so a cut through the middle of a span never leaves
 * an open tag. Code goes out as code only at the top of a line and a link never
 * holds another, because Telegram lets no entity sit around code or inside a
 * link's text, so inside another span both stay plain text.
 */
function renderInline(src: string, writer: DialectWriter, ctx: InlineContext = TOP): string {
  const inner: InlineContext = { depth: ctx.depth + 1, inLink: ctx.inLink };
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
        if (ctx.depth > 0) {
          pending += src.slice(at + 1, close);
          at = close + 1;
          continue;
        }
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
        const body = renderInline(src.slice(at + 2, close), writer, inner);
        out += marker === '**' ? writer.bold(body) : writer.strike(body);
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
        out += writer.italic(renderInline(src.slice(at + 1, close), writer, inner));
        at = close + 1;
        continue;
      }
    }

    if (char === '[' && !ctx.inLink) {
      LINK.lastIndex = at;
      const link = LINK.exec(src);
      if (link !== null) {
        flush();
        out += writer.link(renderInline(link[1], writer, { depth: inner.depth, inLink: true }), link[2]);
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
    out.push(heading !== null ? writer.bold(renderInline(heading[1], writer, { depth: 1, inLink: false })) : renderInline(line, writer));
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
