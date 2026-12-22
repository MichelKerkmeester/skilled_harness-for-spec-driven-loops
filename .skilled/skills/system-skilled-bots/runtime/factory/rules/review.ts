// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Review Rule
// ───────────────────────────────────────────────────────────────────
//
// What a reviewer's answer means. The answer is read whole or refused by
// name, because a review that is right in part cannot be told from one that
// is not. The verdict comes from the severities alone. The comment text is
// made safe here, since the publisher sends a comment job's text as it is.

import { TEXT_MAX } from '../outgoing-text.js';

import type { Result } from '../../lib/repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** In the order the comment shows them. */
const SEVERITIES = ['P0', 'P1', 'P2'] as const;

export type Severity = (typeof SEVERITIES)[number];
export type Verdict = 'clear' | 'changes-requested';

/** One defect as the reviewer reports it. `case` is the input or caller that hits it. */
export interface Finding {
  severity: Severity;
  path: string;
  line: number;
  rule: string;
  title: string;
  case: string;
  evidence: string;
  fix: string;
}

/** A reviewer's answer. `notChecked` names what could not be judged. */
export interface ReviewAnswer {
  findings: Finding[];
  notChecked: string[];
}

const BLOCK_START = '```json';
const BLOCK_END = '```';
const FINDINGS_MAX = 50;
const TITLE_MAX = 120;
const FIELD_MAX = 1000;
const RULE_ID = /^[a-z][a-z0-9-]*\.[a-z0-9][a-z0-9-]*$/;

/** What the list of unchecked things may take, so it neither crowds out the findings nor is crowded out. */
const NOT_CHECKED_MAX = 15_000;
/** Room for the "left out" line of a list. */
const LEFT_OUT_ROOM = 100;
const SHORT_COMMIT = 7;

// ───────────────────────────────────────────────────────────────────
// 2. PARSER
// ───────────────────────────────────────────────────────────────────

type Check = (value: unknown) => boolean;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isWord: Check = (value) => typeof value === 'string' && value.trim() !== '';
const isWordUpTo = (max: number): Check => (value) => isWord(value) && (value as string).length <= max;

const FINDING_CHECKS: Record<keyof Finding, Check> = {
  severity: (value) => (SEVERITIES as readonly unknown[]).includes(value),
  path: isWord,
  line: (value) => Number.isSafeInteger(value) && (value as number) >= 1,
  rule: (value) => typeof value === 'string' && RULE_ID.test(value),
  title: isWordUpTo(TITLE_MAX),
  case: isWordUpTo(FIELD_MAX),
  evidence: isWordUpTo(FIELD_MAX),
  fix: isWordUpTo(FIELD_MAX),
};

const ANSWER_CHECKS: Record<keyof ReviewAnswer, Check> = {
  findings: (value) => Array.isArray(value) && value.length <= FINDINGS_MAX,
  notChecked: (value) => Array.isArray(value) && value.every(isWord),
};

/** The first thing wrong with a record, or null. An unknown key is not repeated, because the reviewer chose its text. */
function faultIn(value: unknown, checks: Record<string, Check>, place: string, prefix: string): string | null {
  if (!isObject(value)) return place;
  for (const [key, check] of Object.entries(checks)) {
    if (!check(value[key])) return `${prefix}${key}`;
  }
  return Object.keys(value).every((key) => Object.hasOwn(checks, key)) ? null : `${place}: unknown key`;
}

function readBlock(answer: string): Result<string> {
  const lines = answer.split(/\r?\n/).map((line) => line.trim());
  const start = lines.indexOf(BLOCK_START);
  if (start === -1) return { ok: false, reason: 'review-block-missing' };
  if (lines.lastIndexOf(BLOCK_START) !== start) return { ok: false, reason: 'review-block-repeated' };
  const end = lines.indexOf(BLOCK_END, start);
  if (end === -1) return { ok: false, reason: 'review-block-missing', detail: 'the block does not close' };
  return { ok: true, value: lines.slice(start + 1, end).join('\n') };
}

/**
 * Read the one JSON block of a reviewer's answer.
 *
 * @param answer - The whole answer.
 * @param changedFiles - The paths of the reviewed change. A finding on any other path refuses the answer.
 * @returns The findings and what was not checked, or `review-block-missing`,
 *   `review-block-repeated`, `review-json-invalid`, `finding-invalid` or
 *   `finding-outside-diff`. The last two name the place that is wrong.
 */
export function parseReviewAnswer(answer: string, changedFiles: readonly string[]): Result<ReviewAnswer> {
  const block = readBlock(answer);
  if (!block.ok) return block;
  let parsed: unknown;
  try {
    parsed = JSON.parse(block.value);
  } catch {
    return { ok: false, reason: 'review-json-invalid' };
  }
  const fault = faultIn(parsed, ANSWER_CHECKS, 'block', '');
  if (fault !== null) return { ok: false, reason: 'finding-invalid', detail: fault };

  const review = parsed as ReviewAnswer;
  for (const [index, finding] of review.findings.entries()) {
    const place = `findings[${index}]`;
    const wrong = faultIn(finding, FINDING_CHECKS, place, `${place}.`);
    if (wrong !== null) return { ok: false, reason: 'finding-invalid', detail: wrong };
    if (!changedFiles.includes(finding.path)) return { ok: false, reason: 'finding-outside-diff', detail: `${place}.path` };
  }
  return { ok: true, value: review };
}

// ───────────────────────────────────────────────────────────────────
// 3. VERDICT
// ───────────────────────────────────────────────────────────────────

/** A P0 or P1 asks for changes. A P2 never does. */
export function verdictOf(findings: ReadonlyArray<Pick<Finding, 'severity'>>): Verdict {
  return findings.some(({ severity }) => severity !== 'P2') ? 'changes-requested' : 'clear';
}

// ───────────────────────────────────────────────────────────────────
// 4. COMMENT
// ───────────────────────────────────────────────────────────────────

/**
 * Text from outside as one code span. In a span no mention, link, image or tag
 * acts, and on one line no heading or fence can start. A backslash would not do,
 * because GitHub looks for mentions after it has taken the escapes away.
 */
function asCode(text: string): string {
  const cut = text.length > FIELD_MAX ? `${text.slice(0, FIELD_MAX - 1)}…` : text;
  const line = cut.replace(/\s+/g, ' ').replace(/[\p{Cc}\p{Cs}\p{Bidi_Control}]/gu, '').trim() || '(blank)';
  // Only a run of the same length closes a span, so the fence is longer than any run in the text.
  const longest = Math.max(0, ...(line.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(longest + 1);
  const pad = line.startsWith('`') || line.endsWith('`') ? ' ' : '';
  return `${fence}${pad}${line}${pad}${fence}`;
}

function showFinding(finding: Finding): string {
  return [
    `- **${finding.severity}** ${asCode(finding.title)}`,
    `  - Where: ${asCode(finding.path)} line ${finding.line}`,
    `  - Rule: ${asCode(finding.rule)}`,
    `  - Case: ${asCode(finding.case)}`,
    `  - Evidence: ${asCode(finding.evidence)}`,
    `  - Fix: ${asCode(finding.fix)}`,
  ].join('\n');
}

/** The entries that fit in `room` from the first on, and a line with the number of the rest. */
function fitList(entries: readonly string[], room: number, noun: string): string {
  let used = LEFT_OUT_ROOM;
  const firstOut = entries.findIndex((entry) => (used += entry.length + 1) > room);
  if (firstOut === -1) return entries.join('\n');
  return [...entries.slice(0, firstOut), '', `${entries.length - firstOut} more ${noun} were left out because the comment is full.`].join('\n');
}

/**
 * The comment for one reviewed head. The least severe findings are the first
 * to go when it would be too long, and the text then says how many went.
 *
 * @param review - The head commit, the findings and what was not checked. Put
 *   the entries of `notChecked` that must be seen first, because its end is cut.
 * @returns Markdown that a comment job can carry as it is.
 */
export function renderReview(review: { head: string; findings: readonly Finding[]; notChecked: readonly string[] }): string {
  const { findings, notChecked } = review;
  const sorted = SEVERITIES.flatMap((severity) => findings.filter((finding) => finding.severity === severity));
  const top = [
    `## Factory review of \`${review.head.slice(0, SHORT_COMMIT)}\``,
    '',
    `**Verdict:** ${verdictOf(findings)}`,
    '',
    '### Findings',
    '',
    '',
  ].join('\n');
  const unchecked = fitList(notChecked.map((entry) => `- ${asCode(entry)}`), NOT_CHECKED_MAX, 'entries');
  const bottom = [
    '',
    '',
    ...(notChecked.length === 0 ? [] : ['### Not checked', '', unchecked, '']),
    'A person decides on the merge. This review approves nothing.',
  ].join('\n');
  // The publisher clips a longer comment, and a clip there could open a code span.
  const shown = findings.length === 0
    ? 'No findings.'
    : fitList(sorted.map(showFinding), TEXT_MAX - top.length - bottom.length, 'findings');
  return `${top}${shown}${bottom}`;
}
