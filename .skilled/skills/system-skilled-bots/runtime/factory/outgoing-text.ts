// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Outgoing Text
// ───────────────────────────────────────────────────────────────────
//
// Every text the factory sends: the commit message, the pull request title
// and body, the publisher's comment, the comment on a ticket and the issue on
// a coding rule. The commit
// holds only the factory's own words, because a ticket's words there could
// switch CI off. What a ticket or a bot wrote goes to the pull request and the
// comments only. Each builder scans its texts for stored values and token
// shapes and refuses as `secret`, naming the key that matched and never the
// value.

import { createHash } from 'node:crypto';
import { posix } from 'node:path';

import { commitTrailer, findSecretLiteral } from '../lib/dispatch.js';
import { planDigest } from './records.js';

import type { KnownSecrets } from '../lib/dispatch.js';
import type { Result } from '../lib/repo-config.js';
import type { FactoryProfile } from './profile.js';
import type { PublishJob, StandardsReport, WorkItem } from './records.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The packet's two files as the tree to be published holds them. */
export interface PacketText {
  spec: string;
  plan: string;
}

/** Whether a person's label can turn an issue on a rule into a ticket, or the issue only tells. */
export type RuleIssueKind = 'change' | 'report';

export interface RuleIssueInput {
  report: StandardsReport;
  repository: FactoryProfile['repository'];
  /** Whether the coding rules are developed in this repository. */
  isOwnRules: boolean;
  /** The label that starts a ticket, or null without a GitHub tracker. */
  triggerLabel: string | null;
}

export interface RuleIssue {
  title: string;
  /** Its last line is the marker, by which the factory finds the issue again. */
  body: string;
  kind: RuleIssueKind;
  key: string;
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
const RULE_MARKER = /^<!-- factory-rule-(change|report):([0-9a-f]{64}) -->$/;
const RULE_MARKER_WORDS = /factory-rule-(?:change|report)/gi;
const RULE_FILE_HEADING = '### Rule file';
const RULE_TEXT_HEADING = '### Current text';
// The parts of an issue share the room GitHub gives, so no part can push the marker out.
const RULE_PART_MAX = { ruleText: 20_000, proposedText: 15_000, other: 10_000, why: 5_000, evidence: 8_000, shows: 300 };
const DRIFT_GUARDS = 'bash .skilled/skills/sk-code/sk-code-skilled/scripts/run-all-drift-guards.sh';

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

// A reader joins a value again that a bot broke over two lines, indented or split with a
// character nobody sees.
function joinLines(text: string): string {
  return text.split(/[\r\n\v\f\p{Zl}\p{Zp}]/u).map((line) => line.replace(/(?!\t)[\p{Cc}\p{Cf}]/gu, '').trim()).join('');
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

// White space of a rare kind becomes a space, so taking it out joins no two words.
function withoutHidden(text: string): string {
  return text.replace(/[\v\f\p{Zl}\p{Zp}]/gu, ' ').replace(/(?![\t\n\r])[\p{Cc}\p{Bidi_Control}]/gu, '');
}

// Quoted as code, so a bot's text shows as it was written: no mention, closing word,
// link or HTML in it acts, and no heading or open fence reaches the sections around it.
// A lone carriage return ends a line in Markdown too, so it may not end the quote.
// The clip comes last, because the quote marks of many short lines add more than the text itself.
// Hidden characters go first, because taking one out can complete a word that is not allowed.
function quote(text: string, max = TEXT_MAX): string {
  const quoted = withoutHidden(text).replace(ATTRIBUTION, '…').trim()
    .split(/\r\n|\n|\r/)
    .map((line) => `>     ${line}`.trimEnd())
    .join('\n');
  return clip(quoted, max);
}

// Without the marker's words, a text of the bot cannot pass for the line a ticket starts from.
function quoteForRule(text: string, max: number): string {
  return quote(withoutHidden(text).replace(RULE_MARKER_WORDS, '…'), max);
}

function unquote(lines: readonly string[]): string {
  return lines.map((line) => line.replace(/^> {0,5}/, '')).join('\n');
}

const flat = (text: string): string => text.replace(/\s+/g, ' ').trim();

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

// ───────────────────────────────────────────────────────────────────
// 4. RULE ISSUE
// ───────────────────────────────────────────────────────────────────

/**
 * What tells one rule from every other: the SHA-256 of its file and its text.
 * Runs of spaces count as one, as they do when the text is looked up in the
 * file, so a rule that is quoted with another line break gets no second issue.
 */
export function ruleIssueKey(ruleFile: string, ruleText: string): string {
  return createHash('sha256').update(`${ruleFile}\n${flat(ruleText)}`).digest('hex');
}

/** Whether a rule text comes out of an issue as it went in. Without that its key could not be worked out again. */
export function canQuoteRule(ruleText: string): boolean {
  return flat(unquote(quoteForRule(ruleText, RULE_PART_MAX.ruleText).split('\n'))) === flat(ruleText);
}

/** The quoted text right below a heading, or null when the heading is not there. */
function quotedBelow(lines: readonly string[], heading: string): string | null {
  const start = lines.indexOf(heading);
  if (start === -1) return null;
  const rest = lines.slice(start + 2);
  const end = rest.findIndex((line) => !line.startsWith('>'));
  return unquote(end === -1 ? rest : rest.slice(0, end));
}

/**
 * Read the marker of an issue on a rule from its last line.
 *
 * @returns Null when the last line is no marker. `isUnchanged` says whether the
 *   rule file and the current text in the body still give the marker's key. Who
 *   wrote the issue is not known here, and anybody can copy a marker.
 */
export function readRuleIssue(body: string): { kind: RuleIssueKind; key: string; isUnchanged: boolean } | null {
  const lines = body.trimEnd().split(/\r\n|\n|\r/);
  const [, kind, key] = RULE_MARKER.exec(lines.at(-1) ?? '') ?? [];
  if (kind === undefined || key === undefined) return null;
  const ruleFile = quotedBelow(lines, RULE_FILE_HEADING);
  const ruleText = quotedBelow(lines, RULE_TEXT_HEADING);
  const isUnchanged = ruleFile !== null && ruleText !== null && ruleIssueKey(ruleFile, ruleText) === key;
  return { kind: kind as RuleIssueKind, key, isUnchanged };
}

/**
 * The key of the rule an issue is about, or null. A person may write below the
 * marker, which takes the issue its right to start a ticket and not the rule its
 * issue. A marker in a quote does not count.
 */
export function ruleKeyIn(body: string): string | null {
  const marks = body.split(/\r\n|\n|\r/).flatMap((line) => RULE_MARKER.exec(line.trimEnd())?.[2] ?? []);
  return marks.at(-1) ?? null;
}

/** The evidence as links to the checked commit, each with what the bot saw there. */
function evidenceLines({ finding, commit }: StandardsReport, { host, owner, name }: RuleIssueInput['repository']): string[] {
  const shown: string[] = [];
  let left = RULE_PART_MAX.evidence;
  for (const { path, line, shows } of finding.evidence) {
    // Encoded, so nothing in a file's name ends the link or acts beside it.
    const link = `<https://${host}/${owner}/${name}/blob/${commit}/${path.split('/').map(encodeURIComponent).join('/')}#L${line}>`;
    const entry = ['', link, '', quoteForRule(clip(flat(shows), RULE_PART_MAX.shows), RULE_PART_MAX.other)];
    left -= entry.join('\n').length + 1;
    if (left < 0) break;
    shown.push(...entry);
  }
  const hidden = finding.evidence.length - shown.length / 4;
  return hidden === 0 ? shown : [...shown, '', `And ${hidden} more.`];
}

function nextStep({ report, isOwnRules, triggerLabel }: RuleIssueInput): { kind: RuleIssueKind; line: string } {
  if (report.finding.verdict === 'code-drift') return { kind: 'report', line: 'Fix the code by hand, or close this issue.' };
  if (!isOwnRules) {
    return { kind: 'report', line: 'Report the rule to the Skilled repository. A change here can be lost at the next update.' };
  }
  const check = `The change has to pass \`${DRIFT_GUARDS}\`.`;
  if (triggerLabel === null) return { kind: 'report', line: `Make the change by hand, or close this issue. ${check}` };
  return {
    kind: 'change',
    line: `Approve with the label \`${triggerLabel}\`, or close this issue to say no. ${check} `
      + 'To change the proposal, edit the proposed text and leave the current text as it is.',
  };
}

/**
 * The issue on one mismatch between a rule and the code. What the bot wrote
 * stands in quotes and only the factory's own words stand outside of them.
 *
 * @returns The issue, `secret` when a text holds a stored value or a token
 *   shape, or `rule-text-changed` when the rule could not be read back from it.
 *   Neither gets better by trying again.
 */
export function buildRuleIssue(input: RuleIssueInput, known: KnownSecrets): Result<RuleIssue> {
  const { finding } = input.report;
  const { ruleFile, ruleText, proposedText, missing, otherRule } = finding;
  const { kind, line } = nextStep(input);
  const key = ruleIssueKey(ruleFile, ruleText);
  const says = {
    'code-drift': 'The code breaks this rule in a place that no bot may change.',
    'rule-outdated': 'This rule no longer fits the code.',
    unclear: 'This rule and the code do not agree, and it is not clear which of them is right.',
  }[finding.verdict];
  const lacks = missing === undefined ? null : `${missing.kind}: ${missing.value}${missing.in === undefined ? '' : `\nin: ${missing.in}`}`;
  const against = otherRule === undefined ? null : `${otherRule.file}\n\n${otherRule.text}`;
  const part = (heading: string, text: string | null | undefined, max: number): string[] =>
    (text === null || text === undefined ? [] : ['', heading, '', quoteForRule(text, max)]);
  const body = [
    says,
    ...part(RULE_FILE_HEADING, ruleFile, RULE_PART_MAX.other),
    ...part(RULE_TEXT_HEADING, ruleText, RULE_PART_MAX.ruleText),
    ...part('### Proposed text', proposedText, RULE_PART_MAX.proposedText),
    ...(finding.verdict === 'unclear' ? ['', '### Question', '', 'Which one is right, the rule or the code?'] : []),
    ...part('### Reason', finding.why, RULE_PART_MAX.why),
    ...part('### Named by the rule and not there', lacks, RULE_PART_MAX.other),
    ...part('### Cannot hold together with', against, RULE_PART_MAX.other),
    ...(finding.evidence.length === 0 ? [] : ['', '### Evidence', ...evidenceLines(input.report, input.repository)]),
    '',
    '### Next step',
    '',
    line,
    '',
    `<!-- factory-rule-${kind}:${key} -->`,
  ].join('\n');
  if (readRuleIssue(body)?.isUnchanged !== true) return { ok: false, reason: 'rule-text-changed', detail: ruleFile };

  const words = cleanTitle(withoutHidden(finding.title).replace(RULE_MARKER_WORDS, '…')) || posix.basename(ruleFile);
  const title = `sk-code rule: ${words}`;
  const texts = [
    finding.title, ruleText, proposedText ?? '', finding.why, lacks ?? '', against ?? '',
    ...finding.evidence.flatMap(({ path, shows }) => [path, shows]),
  ];
  return scanned({ title, body, kind, key }, [...texts, title, body], known);
}
