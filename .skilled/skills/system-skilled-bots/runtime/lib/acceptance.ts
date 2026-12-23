// ───────────────────────────────────────────────────────────────────
// MODULE: Acceptance Stub
// ───────────────────────────────────────────────────────────────────
//
// An author can state what one run of a bot should produce in an optional
// file beside its BOT.md, and ask for that check once, when they choose to.
// Reading and judging are kept apart: a read answers whether the file is a
// stub at all, and a judge answers whether one finished run met it. Neither
// starts a run, so no schedule, drain, chain or checker can reach an
// executor through this module.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Result } from './repo-config.js';

/** The stub file an author leaves beside BOT.md. */
export const ACCEPTANCE_FILE = 'acceptance.json';

/** The most a stub's prompt may carry, counted in bytes. */
export const ACCEPTANCE_PROMPT_MAX_BYTES = 4096;

/** The kinds a stub may expect: the kinds a run ends on and that mean something to an author. */
export const ACCEPTANCE_OUTCOMES = Object.freeze(['completed', 'awaiting-decision', 'refused'] as const);

/** One kind a run can end on, as a stub names it. */
export type AcceptanceOutcome = (typeof ACCEPTANCE_OUTCOMES)[number];

/** What a run must produce: the kind it ends on and the lines its answer must hold. */
export interface AcceptanceExpectation {
  outcome: AcceptanceOutcome;
  answerContains: string[];
}

/** A stub read from disk, with every optional part defaulted. */
export interface AcceptanceStub {
  /** The request text the run carries, or null for a plain manual run. */
  prompt: string | null;
  expect: AcceptanceExpectation;
}

/** What one finished run reports, as a judge reads it. */
export interface AcceptanceRun {
  kind: string;
  answer?: string | null;
}

/** A verdict: the run met the stub, or the cause it did not. */
export type AcceptanceVerdict = { ok: true } | { ok: false; cause: string };

const TOP_KEYS: readonly string[] = ['prompt', 'expect'];
const EXPECT_KEYS: readonly string[] = ['outcome', 'answerContains'];
// Read from the list itself, so a refusal names the values that are accepted today.
const OUTCOME_HINT = `${ACCEPTANCE_OUTCOMES.slice(0, -1).join(', ')} or ${ACCEPTANCE_OUTCOMES.at(-1)}`;

/** The stub file of one bot folder. */
export function acceptanceFile(botDir: string): string {
  return join(botDir, ACCEPTANCE_FILE);
}

function invalid(detail: string): Result<AcceptanceStub> {
  return { ok: false, reason: 'acceptance-invalid', detail };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The first key of an object that a stub does not allow, or null when every key is known. */
function unknownKey(value: Record<string, unknown>, allowed: readonly string[]): string | null {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) return key;
  }
  return null;
}

/** Whether a value is one of the kinds a stub may expect. */
function isAcceptanceOutcome(value: unknown): value is AcceptanceOutcome {
  return typeof value === 'string' && ACCEPTANCE_OUTCOMES.some((allowed) => allowed === value);
}

/** Whether a stored value is an expectation as `readAcceptance` returns it. */
export function isAcceptanceExpectation(value: unknown): value is AcceptanceExpectation {
  return isPlainObject(value) && isAcceptanceOutcome(value.outcome) && Array.isArray(value.answerContains) && value.answerContains.every((entry) => typeof entry === 'string');
}

/**
 * Read one bot's stub.
 *
 * An unknown key is refused rather than ignored, because a mistyped
 * expectation that reads as absent would pass a run the author meant to hold.
 *
 * @param botDir - The folder that holds the bot's BOT.md.
 * @returns The stub with every optional part defaulted, or a refusal naming
 *   `acceptance-missing` for a file that is not there and `acceptance-invalid`
 *   with the first thing that did not read.
 */
export function readAcceptance(botDir: string): Result<AcceptanceStub> {
  const path = acceptanceFile(botDir);
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    return { ok: false, reason: 'acceptance-missing', detail: path };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return invalid('not JSON');
  }
  if (!isPlainObject(parsed)) return invalid('a stub must be a JSON object');

  const stray = unknownKey(parsed, TOP_KEYS);
  if (stray !== null) return invalid(`unknown key: ${stray}`);

  if (parsed.expect === undefined) return invalid('expect is required');
  if (!isPlainObject(parsed.expect)) return invalid('expect must be an object');
  const expected = parsed.expect;
  const strayExpect = unknownKey(expected, EXPECT_KEYS);
  if (strayExpect !== null) return invalid(`expect holds an unknown key: ${strayExpect}`);

  if (expected.outcome === undefined) return invalid('expect.outcome is required');
  const outcome = expected.outcome;
  if (!isAcceptanceOutcome(outcome)) return invalid(`expect.outcome must be ${OUTCOME_HINT}`);

  const answerContains: string[] = [];
  if (expected.answerContains !== undefined) {
    const listed = expected.answerContains;
    if (!Array.isArray(listed) || listed.some((entry) => typeof entry !== 'string')) {
      return invalid('expect.answerContains must be a list of strings');
    }
    // Only a completed run hands the judge an answer, so text pinned on any
    // other kind could never be found. Refusing it here names the shape that is
    // wrong, where the author is looking, rather than failing the run later
    // with a cause that reads as the bot's fault.
    if (outcome !== 'completed' && listed.length > 0) {
      return invalid('expect.answerContains needs expect.outcome completed');
    }
    answerContains.push(...(listed as string[]));
  }

  let prompt: string | null = null;
  if (parsed.prompt !== undefined) {
    if (typeof parsed.prompt !== 'string') return invalid('prompt must be a string');
    // A prompt of nothing but space is no prompt, which is the rule the run
    // request itself applies before it carries one to a child.
    if (parsed.prompt.trim() !== '') {
      if (Buffer.byteLength(parsed.prompt, 'utf8') > ACCEPTANCE_PROMPT_MAX_BYTES) {
        return invalid(`prompt over ${ACCEPTANCE_PROMPT_MAX_BYTES} bytes`);
      }
      prompt = parsed.prompt;
    }
  }

  return { ok: true, value: { prompt, expect: { outcome, answerContains } } };
}

/**
 * Judge one finished run against a stub.
 *
 * The kind is compared first, because a run that ended on another kind never
 * produced the answer the rest of the stub is written about.
 *
 * @param stub - The stub the operator asked to be held to.
 * @param run - The kind the run ended on and the answer it ended with.
 * @returns Pass, or the cause naming what was expected and what was observed.
 */
export function judgeAcceptance(stub: AcceptanceStub, run: AcceptanceRun): AcceptanceVerdict {
  if (run.kind !== stub.expect.outcome) {
    return { ok: false, cause: `expected ${stub.expect.outcome}, got ${run.kind}` };
  }
  const answer = run.answer ?? '';
  for (const wanted of stub.expect.answerContains) {
    if (!answer.includes(wanted)) {
      return { ok: false, cause: `expected the answer to hold ${JSON.stringify(wanted)}` };
    }
  }
  return { ok: true };
}
