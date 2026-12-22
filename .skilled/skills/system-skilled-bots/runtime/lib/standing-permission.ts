// ───────────────────────────────────────────────────────────────────
// MODULE: Standing Permission
// ───────────────────────────────────────────────────────────────────
//
// A standing permission skips one kind of question for one bot. It opens no
// file and no network the bot did not have, and it does not check that the
// next run does only what was asked, which holds for a typed yes as well.
//
// `standingReach` is the one check of a question. The runner reads it before
// a permission answers, the answer reads it before one is given and the inbox
// reads it before one is offered, so a card never offers what the runner
// would refuse. `permissionEnded` is the one check of a stored permission
// against the bot and the folder it is about to serve.
//
// `state-root.ts` owns the files, the lock and the history. This module
// decides, and it writes nothing but a question it opens again.

import { readFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { ACTION_KIND_FALLBACK, ALWAYS_ASKED_KINDS, PLACE_KINDS, bypassReaches, declaredKinds, grantKinds, hasOddLetters, mayNameSecondAction, mentionedKinds, wordKind } from './action-kind.js';
import { approvalKeyOf, readApproval } from './approval.js';
import { definitionPath, readDefinition } from './definition.js';
import { acquireItemLock, approvalKindOf, askedQuestion, isFatigueQuestion, itemKind, listNeedsYouItems, readNeedsYouItem, releaseItemLock, writeNeedsYouItem } from './needs-you.js';
import { forgetSeenMarker, listInbox, queueFolders } from './request-queue.js';
import { readRunRecord, writeRunRecord } from './run-record.js';
import { GRANT_MAX_HOURS, GRANT_MAX_USES, canonicalPath, grantCoversQuestion, grantUses, installFile, listStoredGrants, questionTarget, readGrantHistory, readLiveBypass, readLiveGrant, revokeStandingGrant, stateRootWritableByRun, writeGenerationStamp } from './state-root.js';

import type { ActionKind } from './action-kind.js';
import type { NeedsYouItem, NeedsYouState } from './needs-you.js';
import type { Result } from './repo-config.js';
import type { AnyGrant, GrantHistoryLine, GrantTarget } from './state-root.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────────

/** Why no permission may answer a question, whoever holds one. */
export type StandingBlock =
  | 'kind-always-asks'
  | 'two-actions'
  | 'no-place'
  | 'has-arguments'
  | 'has-options'
  | 'odd-letters'
  | 'full-access'
  | 'unsafe-state-folder';

/** Why a stored permission no longer serves the bot or the folder at hand. */
export type PermissionEnd = 'bot-changed' | 'other-checkout' | 'used-up';

/** Why a bot that holds a permission asked all the same. */
export type AskedAgain = StandingBlock | PermissionEnd | 'other-place' | 'injection-warning';

/** What a card may offer for one question: a permission with the place it is held to, or the reason there is none. */
export type StandingOffer =
  | { offer: true; kind: ActionKind; target: GrantTarget | null; maxHours: number }
  | { offer: false; because: StandingBlock };

/** One question as the bot asked it, before any arguments were written into its text. */
export interface StandingQuestion {
  question: string;
  options: readonly string[] | null;
  kind: ActionKind;
  /** The canonical text of the arguments beside the question, null when it named none. */
  args: string | null;
}

/** Where a permission would serve. */
export interface StandingPlace {
  stateRoot: string;
  identity: string;
  botId: string;
  checkoutRoot: string;
  /** The folder a confined run may write its temp files in. */
  tempFolder: string;
  /** Whether the bot runs with no sandbox, so it could write a permission itself. */
  fullAccess: boolean;
}

// ───────────────────────────────────────────────────────────────────
// 2. THE PLACE
// ───────────────────────────────────────────────────────────────────

/**
 * Whether the operator installed this bot with full access. The record is read directly because the installer imports
 * the drain, which imports the runner. A bot with no install record, or one that does not read, has none.
 */
export function installGrantsFullAccess(stateRoot: string, identity: string, botId: string): boolean {
  try {
    const parsed: unknown = JSON.parse(readFileSync(installFile(stateRoot, identity, botId), 'utf8'));
    return typeof parsed === 'object' && parsed !== null && (parsed as { fullAccess?: unknown }).fullAccess === true;
  } catch {
    return false;
  }
}

/** The place a bot of a checkout would use a permission in, with its access read from its install record and its definition. */
export function standingPlace(input: { stateRoot: string; identity: string; botId: string; checkoutRoot: string; env: NodeJS.ProcessEnv }): StandingPlace {
  const { stateRoot, identity, botId, checkoutRoot, env } = input;
  let fullAccess = false;
  // Full access needs the operator's flag and the definition's word, so a bot without the flag costs no second read.
  if (installGrantsFullAccess(stateRoot, identity, botId)) {
    const definition = readDefinition(definitionPath(checkoutRoot, botId));
    fullAccess = !definition.ok || definition.value.posture.sandbox === 'danger-full-access';
  }
  return { stateRoot, identity, botId, checkoutRoot, tempFolder: env.TMPDIR ?? tmpdir(), fullAccess };
}

/** Why no permission may be given or read in a place at all, or null when one may. */
export function placeBlock(place: StandingPlace): 'full-access' | 'unsafe-state-folder' | null {
  if (place.fullAccess) return 'full-access';
  return stateRootWritableByRun(place.stateRoot, place.checkoutRoot, place.tempFolder) ? 'unsafe-state-folder' : null;
}

// ───────────────────────────────────────────────────────────────────
// 3. THE QUESTION
// ───────────────────────────────────────────────────────────────────

/** An item's question as `standingReach` reads it. */
export function standingQuestionOf(item: NeedsYouItem): StandingQuestion {
  return { question: askedQuestion(item), options: item.options, kind: approvalKindOf(item), args: askedArguments(item) };
}

/** The canonical arguments an item names, bound or only shown, with an empty set read as none. */
function askedArguments(item: Pick<NeedsYouItem, 'approvedArgs' | 'shownArgs'>): string | null {
  const text = item.approvedArgs ?? item.shownArgs ?? null;
  return text === null || text === '{}' ? null : text;
}

/**
 * Decide whether a permission may answer a question at all. The first line that fails sends it to the operator.
 *
 * @returns The offer, with the one place a send, share or post is held to, or the reason it is asked.
 */
export function standingReach(asked: StandingQuestion, place: StandingPlace): StandingOffer {
  const refuse = (because: StandingBlock): StandingOffer => ({ offer: false, because });
  const { question, kind } = asked;
  if (asked.options !== null && asked.options.length > 0) return refuse('has-options');
  if (ALWAYS_ASKED_KINDS.includes(kind)) return refuse('kind-always-asks');
  // The question's own words must name this kind and no other, in any form, through a word with one common sense, and
  // every kind the bot declared must be it too. A mismatch means the words and the kind ask for different actions.
  const oneKind =
    wordKind(question) === kind &&
    mentionedKinds(question).length === 1 &&
    grantKinds(question).includes(kind) &&
    declaredKinds(question).every((declared) => declared === kind);
  if (!oneKind) return refuse('two-actions');
  if (hasOddLetters(question)) return refuse('odd-letters');
  if (mayNameSecondAction(question)) return refuse('two-actions');
  // The words alone do not show what will run, so a person reads the arguments every time.
  if (asked.args !== null) return refuse('has-arguments');
  const blocked = placeBlock(place);
  if (blocked !== null) return refuse(blocked);
  const target = PLACE_KINDS.includes(kind) ? questionTarget(question) : null;
  if (target === null && PLACE_KINDS.includes(kind)) return refuse('no-place');
  return { offer: true, kind, target, maxHours: GRANT_MAX_HOURS };
}

/** Whether a bypass may answer a question in a place, or why not. Its kind and its words are `bypassReaches`'s to judge. */
function bypassBlock(asked: StandingQuestion, place: StandingPlace): StandingBlock | null {
  if (asked.options !== null && asked.options.length > 0) return 'has-options';
  if (hasOddLetters(asked.question)) return 'odd-letters';
  if (!bypassReaches(asked.kind, asked.question)) return 'kind-always-asks';
  return placeBlock(place);
}

// ───────────────────────────────────────────────────────────────────
// 4. THE STORED PERMISSION
// ───────────────────────────────────────────────────────────────────

/**
 * Why a stored permission does not serve a place, or null when it does. The approval in force names the bot as it is
 * now, so any change to its files that was approved since ends every permission given before, and changing the files
 * back makes one valid again until its time is up.
 */
function permissionEnded(grant: AnyGrant, place: StandingPlace, uses: number): PermissionEnd | null {
  const approval = readApproval(place.stateRoot, place.identity, place.botId);
  if (approval === null || approvalKeyOf(approval) !== grant.approvalKey) return 'bot-changed';
  if (canonicalPath(place.checkoutRoot) !== grant.checkout) return 'other-checkout';
  return uses >= GRANT_MAX_USES ? 'used-up' : null;
}

/** What a run does with a parked question: the permission that answers it, or why one the bot holds does not. */
export interface StandingDecision {
  grant: AnyGrant | null;
  /** Set only when a live permission was held and passed over. */
  passedOver: { grantId: string; because: AskedAgain } | null;
}

/**
 * Find the permission that answers a parked question. One for the question's kind is tried first, then the bot's
 * bypass, and the first reason a held one gives is the one reported.
 *
 * @param flagged - True when outside text the run read tripped a high injection rule. It may be what steered the bot to
 *   this action, so nothing but a person answers.
 */
export function decideStanding(input: { asked: StandingQuestion; place: StandingPlace; flagged: boolean; now: Date }): StandingDecision {
  const { asked, place, flagged, now } = input;
  const { stateRoot, identity, botId } = place;
  const history = readGrantHistory(stateRoot, identity);
  // A history that cannot be read cannot be counted, so it reads as used up.
  const usesOf = (grant: AnyGrant): number => (history.ok ? grantUses(history.value, grant).length : GRANT_MAX_USES);
  let passedOver: StandingDecision['passedOver'] = null;

  const byKind = readLiveGrant(stateRoot, identity, botId, asked.kind, now);
  if (byKind !== null) {
    const reach = standingReach(asked, place);
    const because: AskedAgain | null = !reach.offer
      ? reach.because
      : permissionEnded(byKind, place, usesOf(byKind)) ?? (flagged ? 'injection-warning' : grantCoversQuestion(byKind, asked.question) ? null : 'other-place');
    if (because === null) return { grant: byKind, passedOver: null };
    passedOver = { grantId: byKind.grantId, because };
  }

  const bypass = readLiveBypass(stateRoot, identity, botId, now);
  if (bypass !== null) {
    const because: AskedAgain | null = bypassBlock(asked, place) ?? permissionEnded(bypass, place, usesOf(bypass)) ?? (flagged ? 'injection-warning' : null);
    if (because === null) return { grant: bypass, passedOver: null };
    // A bypass never covers these kinds, so nothing the operator expected was withheld.
    if (because !== 'kind-always-asks') passedOver ??= { grantId: bypass.grantId, because };
  }
  return { grant: null, passedOver };
}

/**
 * Check a permission an answer asks for, before anything is written.
 *
 * @param target - The place the caller named, null when it named none.
 * @returns What binds the permission to its bot and its checkout, or the refusal.
 */
export function checkPermissionAsk(
  item: NeedsYouItem,
  place: StandingPlace,
  ask: { bypass: boolean; target: GrantTarget | null },
): Result<{ approvalKey: string; checkout: string; itemId: string }> {
  const asked = standingQuestionOf(item);
  const refuse = (reason: string, detail: string): Result<never> => ({ ok: false, reason, detail });
  if (ask.bypass) {
    const because = bypassBlock(asked, place);
    if (because === 'odd-letters') return refuse('grant-question-unclear', because);
    if (because !== null) return refuse('grant-item-unsupported', because === 'kind-always-asks' ? 'ungated' : because);
  } else {
    const reach = standingReach(asked, place);
    if (!reach.offer) {
      switch (reach.because) {
        case 'kind-always-asks':
          return asked.kind === ACTION_KIND_FALLBACK ? refuse('grant-kind-too-wide', asked.kind) : refuse('grant-kind-always-asks', asked.kind);
        case 'no-place':
          return refuse('grant-target-required', `the question names no one place to ${asked.kind} to`);
        case 'has-options':
          return refuse('grant-item-unsupported', 'options');
        case 'full-access':
        case 'unsafe-state-folder':
          return refuse('grant-item-unsupported', reach.because);
        default:
          return refuse('grant-question-unclear', reach.because);
      }
    }
    if (reach.target !== null && (ask.target === null || ask.target.type !== reach.target.type || ask.target.value !== reach.target.value)) {
      return refuse('grant-target-required', `pass --target ${reach.target.type}:${reach.target.value}, the place the question names`);
    }
    // A kind that covers every place may still be narrowed, and then to a place this question names.
    if (ask.target !== null && !grantCoversQuestion({ target: ask.target }, asked.question)) return refuse('grant-target-required', 'the question names another place');
  }
  const approval = readApproval(place.stateRoot, place.identity, place.botId);
  if (approval === null) return refuse('grant-item-unsupported', 'definition-unapproved');
  return { ok: true, value: { approvalKey: approvalKeyOf(approval), checkout: canonicalPath(place.checkoutRoot), itemId: item.id } };
}

// ───────────────────────────────────────────────────────────────────
// 5. TAKING ONE BACK
// ───────────────────────────────────────────────────────────────────

/**
 * Open a question again whose permission was taken back before the bot went on. The answer, its request id and the
 * name on the parked run go, and the seen marker of the queued request goes with them, or the next answer would count
 * as one already sent.
 *
 * @returns True when the question was opened, false when that permission no longer stands on it.
 */
export function reopenTakenBack(stateRoot: string, identity: string, itemId: string, grantId: string, now: Date = new Date()): Result<boolean> {
  const lock = acquireItemLock(stateRoot, identity, itemId);
  if (!lock.ok) return lock;
  try {
    const read = readNeedsYouItem(stateRoot, identity, itemId);
    if (!read.ok) return read;
    const item = read.value;
    if (item.answer?.grantId !== grantId) return { ok: true, value: false };
    const grants = item.grants === undefined || item.grants === null ? null : { ...item.grants, scope: null, grantedBy: null, grantedAt: null };
    const written = writeNeedsYouItem(stateRoot, { ...item, answer: null, resumeRequestId: null, grants });
    if (!written.ok) return written;
    forgetSeenMarker(queueFolders(stateRoot, identity), item.botId, item.id);
    const parked = readRunRecord(stateRoot, identity, item.runId);
    if (parked.ok) {
      const { answeredByGrant: _grant, ...record } = parked.value.record;
      writeRunRecord(stateRoot, { ...record, answeredBy: null });
    }
    writeGenerationStamp(stateRoot, identity, now);
    return { ok: true, value: true };
  } finally {
    releaseItemLock(lock.value);
  }
}

/**
 * Take a permission back, and open the question it answered again while its request still waits. A request a drain has
 * already claimed is left to the runner, which looks for the file before it starts. A run that started goes on.
 *
 * @returns The id and the question opened again, or the revoke's refusal.
 */
export function takeBackPermission(stateRoot: string, identity: string, grantId: string, options: { by?: string | null; now?: Date } = {}): Result<{ grantId: string; reopenedItemId: string | null }> {
  const revoked = revokeStandingGrant(stateRoot, identity, grantId, options);
  if (!revoked.ok) return revoked;
  let reopenedItemId: string | null = null;
  const folders = queueFolders(stateRoot, identity);
  for (const { item } of listNeedsYouItems(stateRoot, identity, options.now).items) {
    const queued = `${item.resumeRequestId ?? ''}.json`;
    if (item.answer?.grantId !== grantId || !listInbox(folders).includes(queued)) continue;
    // A question that cannot be opened now keeps its request, and the runner opens it when that request starts.
    const opened = reopenTakenBack(stateRoot, identity, item.id, grantId, options.now);
    if (!opened.ok || !opened.value) continue;
    try {
      unlinkSync(join(folders.inbox, queued));
    } catch (error: unknown) {
      // A drain that claimed it in between finds an open question and is refused.
      if ((error as NodeJS.ErrnoException | null)?.code !== 'ENOENT') throw error;
    }
    reopenedItemId = item.id;
  }
  return { ok: true, value: { grantId, reopenedItemId } };
}

// ───────────────────────────────────────────────────────────────────
// 6. WHAT A READER SEES
// ───────────────────────────────────────────────────────────────────

/** What an inbox row says about the action beside the question itself. */
export interface ItemPermissionFacts {
  /** The stored kind of action, null on a review item, so no reader takes it from the question's words. */
  actionKind: ActionKind | null;
  /** The arguments the bot named, null when it named none. */
  args: unknown;
  /** What a card may offer, null on an item that takes no answer now. */
  standing: StandingOffer | null;
  /** Why the bot asked although it holds a permission, null when it holds none that applies. */
  askedAgain: AskedAgain | null;
}

/** The permission facts of one inbox row. */
export function itemPermissionFacts(item: NeedsYouItem, state: NeedsYouState, place: StandingPlace): ItemPermissionFacts {
  if (itemKind(item) !== 'decision') return { actionKind: null, args: null, standing: null, askedAgain: null };
  const args = askedArguments(item);
  const standing = state !== 'open' ? null : isFatigueQuestion(item.question) ? { offer: false as const, because: 'kind-always-asks' as const } : standingReach(standingQuestionOf(item), place);
  return { actionKind: approvalKindOf(item), args: args === null ? null : JSON.parse(args) as unknown, standing, askedAgain: item.askedAgain ?? null };
}

/** One permission as the list prints it. */
export interface PermissionRow {
  grantId: string;
  botId: string;
  kind: AnyGrant['kind'];
  grantedBy: string;
  grantedAt: string;
  expiresAt: string;
  target?: GrantTarget;
  /** The question that gave it, and its words while the item is still there. */
  itemId: string | null;
  question: string | null;
  uses: number;
  lastUsedAt: string | null;
  /** The run whose question it answered last. */
  lastRunId: string | null;
  state: 'active' | 'ended';
  endedBecause: PermissionEnd | 'full-access' | 'unsafe-state-folder' | 'expired' | 'taken-back' | null;
}

/**
 * List the permissions of one identity as a checkout would use them, oldest id first.
 *
 * @param input.all - Adds the ended ones: those out of time, those the runner would pass over and the last one taken
 *   back under each id.
 */
export function listPermissions(input: { stateRoot: string; identity: string; checkoutRoot: string; env: NodeJS.ProcessEnv; all: boolean; now?: Date }): Result<PermissionRow[]> {
  const { stateRoot, identity } = input;
  const stored = listStoredGrants(stateRoot, identity, input.now);
  if (!stored.ok) return stored;
  const history = readGrantHistory(stateRoot, identity);
  if (!history.ok) return history;

  const row = (grant: Omit<PermissionRow, 'question' | 'uses' | 'lastUsedAt' | 'lastRunId' | 'state'>): PermissionRow => {
    const uses = grantUses(history.value, grant);
    const last = uses.at(-1);
    const from = grant.itemId === null ? null : readNeedsYouItem(stateRoot, identity, grant.itemId);
    return {
      ...grant,
      question: from !== null && from.ok ? askedQuestion(from.value) : null,
      uses: uses.length,
      lastUsedAt: last?.at ?? null,
      lastRunId: last?.itemId ?? null,
      state: grant.endedBecause === null ? 'active' : 'ended',
    };
  };

  const rows = stored.value.map(({ grant, live }) => {
    const place = standingPlace({ ...input, botId: grant.botId });
    const { schemaVersion: _version, approvalKey: _key, checkout: _checkout, ...shown } = grant;
    return row({ ...shown, endedBecause: live ? placeBlock(place) ?? permissionEnded(grant, place, grantUses(history.value, grant).length) : 'expired' });
  });
  if (input.all) {
    const kept = new Set(rows.map((entry) => entry.grantId));
    const given = new Map<string, GrantHistoryLine>();
    const takenBack = new Set<string>();
    for (const line of history.value) {
      if (line.event === 'issue' || line.event === 'replace') {
        given.set(line.grantId, line);
        takenBack.delete(line.grantId);
      } else if (line.event === 'revoke') takenBack.add(line.grantId);
    }
    for (const [grantId, line] of given) {
      if (kept.has(grantId) || !takenBack.has(grantId) || line.expiresAt === null) continue;
      rows.push(row({
        grantId,
        botId: line.botId,
        kind: line.kind,
        grantedBy: line.by ?? 'unknown',
        grantedAt: line.at,
        expiresAt: line.expiresAt,
        ...(line.target === null ? {} : { target: line.target }),
        itemId: line.itemId ?? null,
        endedBecause: 'taken-back',
      }));
    }
    rows.sort((left, right) => (left.grantId < right.grantId ? -1 : left.grantId > right.grantId ? 1 : 0));
  }
  return { ok: true, value: input.all ? rows : rows.filter((entry) => entry.state === 'active') };
}
