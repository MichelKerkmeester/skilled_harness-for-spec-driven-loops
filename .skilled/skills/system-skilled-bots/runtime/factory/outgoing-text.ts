// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Outgoing Text
// ───────────────────────────────────────────────────────────────────
//
// Every text the factory sends: the commit message, the pull request title
// and body, the publisher's comment and the comment on a ticket. The commit
// holds only the factory's own words, because a ticket's words there could
// switch CI off. What a ticket or a bot wrote goes to the pull request and the
// comments only. Each builder scans its texts for stored values and token
// shapes and refuses as `secret`, naming the key that matched and never the
// value.

import { commitTrailer, findSecretLiteral } from '../lib/dispatch.js';
import { planDigest } from './records.js';

import type { KnownSecrets } from '../lib/dispatch.js';
import type { Result } from '../lib/repo-config.js';
import type { PublishJob, WorkItem } from './records.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The packet's two files as the tree to be published holds them. */
export interface PacketText {
  spec: string;
  plan: string;
}

const SUBJECT_MAX = 100;
const TITLE_MAX = 200;
/** GitHub refuses a longer body or comment on every try, which would leave the job open for good. */
export const TEXT_MAX = 60_000;
const CI_SKIP_WORDS = /\[(?:skip ci|ci skip|no ci|skip actions|actions skip)\]|skip-checks:\s*true|\*\*\*NO_CI\*\*\*/gi;
// An `@` after a letter or digit is part of an address and mentions nobody.
const MENTION_SIGN = /(?<![A-Za-z0-9])@+/g;
// The pull request rules refuse these anywhere in a description, inside a quote too.
const ATTRIBUTION = /Generated with \[Claude Code\]|claude\.ai\/code\/session/gi;

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

// A reader joins a value again that a bot broke over two lines or indented.
function joinLines(text: string): string {
  return text.split(/[\r\n]/).map((line) => line.trim()).join('');
}

// Scans what came in as well as what goes out: cleaning, clipping or quoting can
// change a stored value so that the sent text no longer matches it. With the lines
// joined only stored values count, because two harmless lines can make a token shape.
function scanned<T>(value: T, texts: readonly string[], known: KnownSecrets): Result<T> {
  const joinedKnown = new Map([...known].map(([key, stored]) => [key, joinLines(stored)]));
  for (const text of texts) {
    const joined = findSecretLiteral(joinLines(text), joinedKnown);
    const match = findSecretLiteral(text, known) ?? (joined?.kind === 'key' ? joined : null);
    if (match !== null) return { ok: false, reason: 'secret', detail: match.name };
  }
  return { ok: true, value };
}

// A cut inside a character would leave half of it, which is no valid text to send.
function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, '')}…` : text;
}

function cleanTitle(title: string): string {
  let line = (title.split(/[\r\n\u2028\u2029]/)[0] ?? '').replace(/[\p{Cc}\p{Bidi_Control}]/gu, '');
  // Each step can make what another one removes, such as a skip word out of its two halves.
  for (let before = ''; before !== line;) {
    before = line;
    line = line.replace(MENTION_SIGN, '').replace(CI_SKIP_WORDS, '').replace(/\s+/g, ' ');
  }
  return clip(line.trim(), TITLE_MAX);
}

// Quoted as code, so a bot's text shows as it was written: no mention, closing word,
// link or HTML in it acts, and no heading or open fence reaches the sections around it.
// A lone carriage return ends a line in Markdown too, so it may not end the quote.
// The clip comes last, because the quote marks of many short lines add more than the text itself.
function quote(text: string): string {
  const quoted = text.replace(ATTRIBUTION, '…').trim()
    .split(/\r\n|\n|\r/)
    .map((line) => `>     ${line}`.trimEnd())
    .join('\n');
  return clip(quoted, TEXT_MAX);
}

// ───────────────────────────────────────────────────────────────────
// 3. TEXTS
// ───────────────────────────────────────────────────────────────────

/** The hidden line that ends a comment, by which a restart finds the comment it already posted. */
export function commentMarker(jobId: string): string {
  return `<!-- factory-job: ${jobId} -->`;
}

/** The commit message: the item and attempt, the bot, the file count and the run's trailer. */
export function buildCommitMessage(input: { job: PublishJob; item: WorkItem; fileCount: number }, known: KnownSecrets): Result<string> {
  const { job, item, fileCount } = input;
  const prefix = 'chore(factory): apply ';
  const suffix = ` attempt ${item.attempt}`;
  const subject = `${prefix}${clip(item.id, SUBJECT_MAX - prefix.length - suffix.length)}${suffix}`;
  const files = fileCount === 1 ? '1 file' : `${fileCount} files`;
  const message = [
    subject,
    '',
    `Bot ${job.botId} changed ${files} for item ${item.id}.`,
    '',
    commitTrailer(job.botId, job.runId ?? job.id),
    '',
  ].join('\n');
  return scanned(message, [message], known);
}

/**
 * The pull request title and description. The title is the item's, cleaned.
 * `packet` is null when the tree holds no packet, which counts as a changed
 * plan for an item whose plan was approved.
 */
export function buildPullRequestText(
  input: { job: PublishJob; item: WorkItem; packet: PacketText | null },
  known: KnownSecrets,
): Result<{ title: string; body: string }> {
  const { job, item, packet } = input;
  const title = cleanTitle(item.title) || item.id;
  const changed = item.planDigest !== null && (packet === null || planDigest(packet.spec, packet.plan) !== item.planDigest);
  const facts = [
    item.url === null ? null : `- Ticket: ${item.url}`,
    `- Bot: ${job.botId}`,
    job.runId === null ? null : `- Run: ${job.runId}`,
    item.packetPath === null ? null : `- Packet: ${item.packetPath}`,
  ].filter((line) => line !== null);
  const body = [
    '## Summary',
    '',
    `Factory change for item ${item.id}.${changed ? ' The plan changed after it was approved.' : ''}`,
    '',
    ...facts,
    ...(job.text.trim() === '' ? [] : ['', quote(job.text)]),
    '',
    '## Test Plan',
    '',
    'CI on this pull request is the only test proof.',
    '',
  ].join('\n');
  return scanned({ title, body }, [item.title, item.url ?? '', job.text, title, body], known);
}

/**
 * A comment and the marker of its job. In `comment` mode the job's text is the
 * whole comment and its maker has made it safe to show. Any other text is a
 * bot's own words, so it goes out quoted.
 */
export function buildComment(input: { job: PublishJob }, known: KnownSecrets): Result<string> {
  const { job } = input;
  const text = job.mode === 'comment' ? clip(job.text.trim(), TEXT_MAX) : quote(job.text);
  const comment = `${text}\n\n${commentMarker(job.id)}`;
  return scanned(comment, [job.text, comment], known);
}

/**
 * A comment on a ticket or pull request: the factory's own lines, then what a
 * bot said as quoted code, then the line that names the item and its question
 * or run. A restart finds a comment it already posted by that last line. Only
 * `botText` is quoted, so a reason or a plan a bot wrote never goes in `lines`.
 */
export function buildTicketComment(
  input: { itemId: string; refId: string; lines: readonly string[]; botText: string },
  known: KnownSecrets,
): Result<string> {
  const { itemId, refId, lines, botText } = input;
  const comment = [
    ...lines,
    ...(botText.trim() === '' ? [] : ['', quote(botText)]),
    '',
    `Factory ref: ${itemId}/${refId}`,
  ].join('\n');
  return scanned(comment, [botText, comment], known);
}
