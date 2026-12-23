// ───────────────────────────────────────────────────────────────────
// MODULE: Approval Ladder
// ───────────────────────────────────────────────────────────────────
//
// A bot asks before an action for one of four reasons, tried in order, and the
// first answer wins: a kind of action, then a rule, then auto-review, then
// extra vigilance. Only the first rung and the bot fallback are implemented,
// because no store supplies a rule, an auto-review switch or an extra-vigilant
// switch. Rungs 2 to 4 are not implemented, and this module never returns
// them. A standing grant attaches to one bot and one kind, never to a phrase,
// and the caller passes the live one it read, so this module still does no
// I/O. An answer itself still records once or deny. The module is pure,
// so it does no I/O and prints nothing.

import { createHash, randomBytes } from 'node:crypto';

import { isUngatedActionKind } from './action-kind.js';

import type { ActionKind } from './action-kind.js';
import type { Result } from './repo-config.js';

// ───────────────────────────────────────────────────────────────────
// 1. RUNGS
// ───────────────────────────────────────────────────────────────────

/** The four rungs in OpenBot's order. */
export const RUNGS = ['kind', 'rule', 'auto-review', 'extra-vigilant'] as const;

/** Where the ladder ends when no rung decides, not a fifth rung. */
export const RUNG_FALLBACK = 'bot' as const;

/** Every rung a grant may name, the fallback included. */
export const GRANT_RUNGS = [...RUNGS, RUNG_FALLBACK] as const;

/** A rung a grant may name. */
export type GrantRung = (typeof GRANT_RUNGS)[number];

/** The rungs no store supplies, so they are not implemented. */
export const NOT_IMPLEMENTED_RUNGS = ['rule', 'auto-review', 'extra-vigilant'] as const;

// ───────────────────────────────────────────────────────────────────
// 2. SCOPES
// ───────────────────────────────────────────────────────────────────

/** The two scopes an answer may grant. */
export const SCOPES = ['once', 'deny'] as const;

/** A scope an answer may grant. */
export type GrantScope = (typeof SCOPES)[number];

/**
 * Named so a reader sees what is refused. The command line raises grant-scope-unsupported for a conversation-wide
 * allow, because no store holds one, so this module raises nothing. Always is no answer scope either: the answer
 * records once and writes a standing grant beside it.
 */
export const UNSUPPORTED_SCOPES = ['conversation'] as const;

/**
 * The words read as a NO on a review item, in a chat's YES or NO reply and in an answer stored before answers carried
 * a scope. They never change a scope the caller gave, because a person's own answer may be any of them.
 */
export const NO_ANSWERS = ['deny', 'no', 'n', 'reject'] as const;

/** True for a text that is one of those words and nothing else. */
export function isNoAnswer(text: string): boolean {
  return (NO_ANSWERS as readonly string[]).includes(text.trim().toLowerCase());
}

// ───────────────────────────────────────────────────────────────────
// 3. DECISION
// ───────────────────────────────────────────────────────────────────

/**
 * What the ladder decided: the bot asks, at the rung that made it ask, or a
 * live standing grant for its bot and kind answers for the operator.
 */
export type ApprovalDecision =
  | { asks: true; rung: 'kind' | 'bot' }
  | { asks: false; rung: 'kind'; grantId: string };

/**
 * Decide why a bot asks before an action. The first answer wins, so a live
 * standing grant answers at rung 1, and a kind other than `other` decides at
 * rung 1 and never reaches a later rung.
 *
 * @param input - The kind of action the question names, and the live standing
 *   grant the caller read for the bot and that kind, or null when there is none.
 * @returns The decision: asking at rung 1 or the bot fallback, or answered by the grant.
 */
export function decideApproval(input: { kind: ActionKind; grant?: { grantId: string } | null }): ApprovalDecision {
  // A grant names one bot and one kind, so it answers at the kind rung, before any later rung. The fallback kind is
  // never granted, because it covers every question the word lists cannot place.
  if (input.grant !== undefined && input.grant !== null && input.kind !== 'other') return { asks: false, rung: 'kind', grantId: input.grant.grantId };
  if (input.kind !== 'other') return { asks: true, rung: 'kind' };
  return { asks: true, rung: 'bot' };
}

// ───────────────────────────────────────────────────────────────────
// 4. SCOPE
// ───────────────────────────────────────────────────────────────────

/** True only for the two scopes an answer may grant. */
export function isGrantScope(value: unknown): value is GrantScope {
  return value === 'once' || value === 'deny';
}

/**
 * Resolve the scope an answer records. The scope the caller gave always
 * stands, because what a person typed is their answer and never a guess at a
 * refusal: `no` may answer a question that asks for a word. With no scope given
 * a bare NO records `deny`, so an unclear word never approves, and every other
 * text records `once`. The answer refuses such a bare no from the terminal
 * before it gets here, so only a chat's own NO reads this way.
 *
 * @param text - The answer as the operator typed it.
 * @param given - The scope the command line asked for, when it asked for one.
 * @returns The scope to record.
 */
export function grantScopeFor(text: string, given?: GrantScope | null): GrantScope {
  return given ?? (isNoAnswer(text) ? 'deny' : 'once');
}

// ───────────────────────────────────────────────────────────────────
// 5. APPROVAL BINDING
// ───────────────────────────────────────────────────────────────────

/** How many random bytes a one-time approval nonce carries. */
export const APPROVAL_NONCE_BYTES = 16;

/** The digest prefix and shape an approved argument set carries. */
const ARGS_DIGEST_PATTERN = /^sha256:[0-9a-f]{64}$/;

/** The shape of a stored approval nonce: 128 random bits as hex. */
const APPROVAL_NONCE_PATTERN = /^[0-9a-f]{32}$/;

/**
 * How deep lists and objects of an action may stand inside each other, the outermost counted. A reader of the inbox
 * stops at a fixed depth and then loses every question in it, so one deep action would hide those of all bots.
 */
export const ARGS_MAX_DEPTH = 32;

/** Half a surrogate pair. A strict JSON reader refuses the whole document that holds one. */
const BROKEN_CHARACTER = /\p{Surrogate}/u;

/** Thrown when action arguments are not plain finite JSON data, are nested too deep or hold half a surrogate pair. */
export class CanonicalArgumentsError extends Error {
  constructor(detail: string) {
    super(detail);
    this.name = 'CanonicalArgumentsError';
  }
}

/**
 * Serialize one validated argument value in canonical JSON form. Objects sort
 * their keys, objects with a null prototype are accepted, and anything JSON
 * would coerce or drop (undefined, non-finite numbers, non-plain objects,
 * toJSON, accessors, symbol keys, functions, symbols, bigint and cycles) is
 * refused so two different argument sets can never share a canonical text.
 * Half a surrogate pair is refused too, because replacing it would show and
 * approve another action than the one that runs.
 * A value below the depth limit is refused before it is entered.
 */
function canonicalJsonValue(value: unknown, ancestors: Set<object>): string {
  if (value === null) return 'null';
  switch (typeof value) {
    case 'string':
      if (BROKEN_CHARACTER.test(value)) throw new CanonicalArgumentsError('broken character');
      return JSON.stringify(value);
    case 'boolean':
      return JSON.stringify(value);
    case 'number':
      if (!Number.isFinite(value)) throw new CanonicalArgumentsError('non-finite number');
      return JSON.stringify(value);
    case 'undefined':
      throw new CanonicalArgumentsError('undefined');
    case 'function':
      throw new CanonicalArgumentsError('function');
    case 'symbol':
      throw new CanonicalArgumentsError('symbol');
    case 'bigint':
      throw new CanonicalArgumentsError('bigint');
    case 'object':
      break;
    default:
      throw new CanonicalArgumentsError(typeof value);
  }
  if (ancestors.has(value)) throw new CanonicalArgumentsError('cycle');
  // The ancestors are the open lists and objects above this one, so their number is the depth.
  if (ancestors.size >= ARGS_MAX_DEPTH) throw new CanonicalArgumentsError('nested too deep');
  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      if (Object.prototype.hasOwnProperty.call(value, 'toJSON')) throw new CanonicalArgumentsError('toJSON');
      if (Object.getOwnPropertySymbols(value).length > 0) throw new CanonicalArgumentsError('symbol key');
      const parts: string[] = [];
      for (let index = 0; index < value.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (descriptor === undefined) throw new CanonicalArgumentsError('undefined');
        if (!('value' in descriptor)) throw new CanonicalArgumentsError('accessor');
        parts.push(canonicalJsonValue(descriptor.value, ancestors));
      }
      return `[${parts.join(',')}]`;
    }
    const prototype = Object.getPrototypeOf(value) as object | null;
    if (prototype !== Object.prototype && prototype !== null) throw new CanonicalArgumentsError('non-plain object');
    if (Object.prototype.hasOwnProperty.call(value, 'toJSON')) throw new CanonicalArgumentsError('toJSON');
    if (Object.getOwnPropertySymbols(value).length > 0) throw new CanonicalArgumentsError('symbol key');
    const record = value as Record<string, unknown>;
    const parts: string[] = [];
    for (const key of Object.keys(record).sort()) {
      const descriptor = Object.getOwnPropertyDescriptor(record, key);
      if (descriptor === undefined || !('value' in descriptor)) throw new CanonicalArgumentsError('accessor');
      if (BROKEN_CHARACTER.test(key)) throw new CanonicalArgumentsError('broken character');
      parts.push(`${JSON.stringify(key)}:${canonicalJsonValue(descriptor.value, ancestors)}`);
    }
    return `{${parts.join(',')}}`;
  } finally {
    ancestors.delete(value);
  }
}

/**
 * Serialize action arguments with object keys sorted recursively, so two
 * objects that differ only in key order produce the same text. No arguments
 * and null both read as the empty object, because an action with no arguments
 * still covers one. Only plain finite JSON data is accepted, at most
 * `ARGS_MAX_DEPTH` levels deep.
 *
 * @param args - The arguments an action will run with.
 * @returns The canonical JSON text.
 */
export function canonicalArguments(...given: [args?: unknown]): string {
  if (given.length === 0) return '{}';
  const args = given[0];
  if (args === undefined) throw new CanonicalArgumentsError('undefined');
  if (args === null) return '{}';
  return canonicalJsonValue(args, new Set<object>());
}

/** The sha256 digest of canonical argument text. */
export function argsDigestOfCanonicalText(canonical: string): string {
  return `sha256:${createHash('sha256').update(canonical).digest('hex')}`;
}

/**
 * The sha256 digest of an action's canonical arguments. The digest covers the
 * whole argument value, however large, so a changed argument can never hash
 * the same.
 */
export function argsDigestOf(...given: [args?: unknown]): string {
  const canonical = given.length === 0 ? canonicalArguments() : canonicalArguments(given[0]);
  return argsDigestOfCanonicalText(canonical);
}

/** A fresh 128-bit one-time approval nonce, as 32 lower-case hex characters. */
export function newApprovalNonce(): string {
  return randomBytes(APPROVAL_NONCE_BYTES).toString('hex');
}

/** The stored approval fields the use-time check reads from an item. */
export interface ApprovalUseItem {
  /** The grant written beside the item's answer, if any. */
  grants?: { kind: ActionKind; scope: string | null } | null;
  /** The item's answer, null while the operator has not approved it. */
  answer?: { text?: string; scope?: GrantScope } | null;
  /** The digest of the arguments the approval covers. */
  argsDigest?: string | null;
  /** The one-time nonce issued with the item. */
  nonce?: string | null;
  /** When the nonce was spent, absent or null until one use claims it. */
  nonceSpentAt?: string | null;
}

/** What the use-time check reads: the item, its kind, the action's arguments and the presented nonce. */
export interface ApprovalUseCheckInput {
  item: ApprovalUseItem;
  kind: ActionKind;
  args: unknown;
  nonce?: string;
}

/** Whether a use may proceed, and whether the kind was bound at all. */
export interface ApprovalUseCheck {
  kind: ActionKind;
  /** True for an ungated kind whose approval must now be recorded spent. */
  checked: boolean;
}

/**
 * Check an approval at the point of use before the action runs. A gated kind
 * is outside the binding and passes unchanged. For an ungated kind the item
 * must be approved once, the presented nonce must be the stored one and
 * unspent, and the arguments must hash to the approved digest. A refusal
 * spends nothing, so the caller can retry the same approval with the right
 * arguments.
 *
 * @returns The check result, or the refusal naming why the use is blocked.
 */
export function checkApprovalUse(input: ApprovalUseCheckInput): Result<ApprovalUseCheck> {
  if (!isUngatedActionKind(input.kind)) return { ok: true, value: { kind: input.kind, checked: false } };
  const { item } = input;
  if (item.answer === null || item.answer === undefined) return { ok: false, reason: 'approval-unapproved' };
  // Only an answer stored before a scope was written beside it is read by its words, so an old NO never approves.
  const isOldNo = (item.grants?.scope ?? null) === null && isNoAnswer(item.answer.text ?? '');
  if (isOldNo || (item.answer.scope ?? 'once') !== 'once' || item.grants?.scope === 'deny') {
    return { ok: false, reason: 'approval-denied' };
  }
  const digest = item.argsDigest ?? null;
  const storedNonce = item.nonce ?? null;
  if (
    digest === null ||
    !ARGS_DIGEST_PATTERN.test(digest) ||
    storedNonce === null ||
    !APPROVAL_NONCE_PATTERN.test(storedNonce)
  ) {
    return { ok: false, reason: 'approval-unreadable', detail: 'the item carries no usable approval binding' };
  }
  if (typeof input.nonce !== 'string' || !APPROVAL_NONCE_PATTERN.test(input.nonce)) {
    return { ok: false, reason: 'approval-nonce-invalid', detail: 'a use needs the 128-bit approval nonce' };
  }
  if (input.nonce !== storedNonce) return { ok: false, reason: 'approval-nonce-invalid' };
  if (item.nonceSpentAt !== undefined && item.nonceSpentAt !== null) return { ok: false, reason: 'approval-reused' };
  let actual: string;
  try {
    actual = argsDigestOf(input.args);
  } catch (error: unknown) {
    if (error instanceof CanonicalArgumentsError) {
      return { ok: false, reason: 'approval-args-mismatch', detail: `the arguments are not plain finite JSON: ${error.message}` };
    }
    throw error;
  }
  if (actual !== digest) return { ok: false, reason: 'approval-args-mismatch' };
  return { ok: true, value: { kind: input.kind, checked: true } };
}
