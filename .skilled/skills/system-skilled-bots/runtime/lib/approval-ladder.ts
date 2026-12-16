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

/** The answers a NO reads as. */
export const NO_ANSWERS = ['deny', 'no', 'n', 'reject'] as const;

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
 * Resolve the scope an answer records. A refusal is never recorded as an
 * approval, so a NO reads as `deny` even when `once` was given.
 *
 * @param text - The answer as the operator typed it.
 * @param given - The scope the command line asked for, when it asked for one.
 * @returns The scope to record.
 */
export function grantScopeFor(text: string, given?: GrantScope | null): GrantScope {
  const answer = text.trim().toLowerCase();
  if ((NO_ANSWERS as readonly string[]).includes(answer)) return 'deny';
  return given ?? 'once';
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
 * Serialize action arguments with object keys sorted recursively, so two
 * objects that differ only in key order produce the same text. No arguments
 * and null both read as the empty object, because an action with no arguments
 * still covers one.
 *
 * @param args - The arguments an action will run with.
 * @returns The canonical JSON text.
 */
export function canonicalArguments(args: unknown = {}): string {
  const source = args === undefined || args === null ? {} : args;
  const text = JSON.stringify(source, (_key, value: unknown) => {
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      const record = value as Record<string, unknown>;
      const sorted: Record<string, unknown> = {};
      for (const key of Object.keys(record).sort()) sorted[key] = record[key];
      return sorted;
    }
    return value;
  });
  return text ?? '{}';
}

/**
 * The sha256 digest of an action's canonical arguments. The digest covers the
 * whole argument value, however large, so a changed argument can never hash
 * the same.
 */
export function argsDigestOf(args: unknown = {}): string {
  return `sha256:${createHash('sha256').update(canonicalArguments(args)).digest('hex')}`;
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
  answer?: { scope?: GrantScope } | null;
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
  if ((item.answer.scope ?? 'once') !== 'once' || item.grants?.scope === 'deny') return { ok: false, reason: 'approval-denied' };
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
  if (argsDigestOf(input.args) !== digest) return { ok: false, reason: 'approval-args-mismatch' };
  return { ok: true, value: { kind: input.kind, checked: true } };
}
