// ───────────────────────────────────────────────────────────────────
// MODULE: Standing Permission
// ───────────────────────────────────────────────────────────────────
//
// A standing permission skips the questions of one bot that show the same
// action or name the same place. It opens no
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

import { ACTION_KIND_FALLBACK, ALWAYS_ASKED_KINDS, PLACE_KINDS, bypassReaches, commandMentions, declaredKinds, grantKinds, hasOddCommandLetters, hasOddLetters, isUngatedActionKind, mayNameSecondAction, mentionedKinds } from './action-kind.js';
import { approvalKeyOf, readApproval } from './approval.js';
import { commandKinds, hasSeveralActions, isListedCommand } from './command-kinds.js';
import { definitionPath, readDefinition } from './definition.js';
import { acquireItemLock, approvalKindOf, askedQuestion, isFatigueItem, itemAction, itemAsks, itemKind, listNeedsYouItems, readNeedsYouItem, releaseItemLock, writeNeedsYouItem } from './needs-you.js';
import { isMaskedAction, wantsWords } from './question-kind.js';
import { forgetSeenMarker, listInbox, queueFolders } from './request-queue.js';
import { readRunRecord, writeRunRecord } from './run-record.js';
import { GRANT_MAX_HOURS, GRANT_MAX_USES, actionDigestOf, bypassGrantId, canonicalPath, formatGrantTarget, grantUses, installFile, isSameTarget, listStoredGrants, namesPlace, questionTarget, readGrant, readGrantHistory, revokeStandingGrant, stateRootWritableByRun, writeGenerationStamp } from './state-root.js';

import type { ActionKind } from './action-kind.js';
import type { NeedsYouItem, NeedsYouState, ParkedQuestion } from './needs-you.js';
import type { Result } from './repo-config.js';
import type { AnyGrant, GrantBinding, GrantHistoryLine, GrantTarget, StandingGrant } from './state-root.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────────

/** Why no permission may answer a question, whoever holds one. The first that fits in this order is the one named. */
export type StandingBlock =
  | 'kind-always-asks'
  | 'has-options'
  | 'command-differs'
  | 'not-shown'
  | 'masked'
  | 'cut'
  | 'two-actions'
  | 'not-listed'
  | 'no-place'
  | 'details-change'
  | 'odd-letters'
  | 'kind-unknown'
  | 'plan'
  | 'batch'
  | 'full-access'
  | 'unsafe-state-folder';

/** Why a stored permission no longer serves the bot or the folder at hand. */
export type PermissionEnd = 'bot-changed' | 'other-checkout' | 'used-up';

/** Why a bot that holds a permission asked all the same. */
export type AskedAgain = StandingBlock | PermissionEnd | 'expired' | 'other-place' | 'other-action' | 'injection-warning';

/** What a card may offer for one question: a permission for what it shows or for the one place, or the reason there is none. */
export type StandingOffer =
  | { offer: true; kind: ActionKind; covers: 'action'; target: null; maxHours: number }
  | { offer: true; kind: ActionKind; covers: 'place'; target: GrantTarget; maxHours: number }
  | { offer: false; because: StandingBlock };

/** One question as the bot asked it, before any arguments were written into its text. */
export interface StandingQuestion {
  question: string;
  options: readonly string[] | null;
  kind: ActionKind;
  /** The canonical text of what the card shows beside the question, null when the bot showed nothing. */
  action: string | null;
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
  return { question: askedQuestion(item), options: item.options, kind: approvalKindOf(item), action: itemAction(item) };
}

/** One stored question as `standingReach` reads it, with the kind its own approval captured when it captured one. */
function standingQuestionFromParked(item: NeedsYouItem, question: ParkedQuestion): StandingQuestion {
  const shown = question.approvedArgs ?? question.shownArgs ?? null;
  return {
    question: question.text,
    options: question.options === null ? null : question.options.map((option) => option.label),
    kind: question.approvalKind ?? approvalKindOf(item),
    action: shown === null || shown === '{}' ? null : shown,
  };
}

/** What stands on the card, as far as the check has to tell it apart. */
interface ShownAction {
  shape: 'none' | 'cut' | 'command' | 'plan' | 'details';
  /** The command, when it is one text. */
  command: string | null;
  /** Everything that may say what runs: the command with the fields beside it, a command in another shape or a plan. */
  runs: string | null;
  /** The fields of details that are flat text, null when any of them is not. */
  fields: Readonly<Record<string, string>> | null;
  /** Whether the details, or a command with the fields beside it, may do what the bypass never answers. */
  isAlwaysAsked: boolean;
}

/** A plain value with the name of the field it stands in, null when none does. */
interface LeafValue {
  text: string;
  field: string | null;
  /** Whether it is a text that stands in a list, at any depth. */
  isListedText: boolean;
}

/**
 * Every plain value of a parsed action and every name in it, in the order they stand. It keeps a list of its own, since
 * a bot can nest deeper than the call stack goes.
 */
function readLeaves(value: unknown): { texts: string[]; names: string[]; values: LeafValue[] } {
  const texts: string[] = [];
  const names: string[] = [];
  const values: LeafValue[] = [];
  const open: { value: unknown; field: string | null; isListed: boolean }[] = [{ value, field: null, isListed: false }];
  while (open.length > 0) {
    const next = open.pop() as { value: unknown; field: string | null; isListed: boolean };
    if (typeof next.value !== 'object' || next.value === null) {
      const text = String(next.value);
      values.push({ text, field: next.field, isListedText: next.isListed && typeof next.value === 'string' });
      texts.push(text);
      continue;
    }
    const isList = Array.isArray(next.value);
    for (const [name, inner] of Object.entries(next.value).reverse()) {
      open.push({ value: inner, field: isList ? next.field : name, isListed: next.isListed || isList });
      if (isList) continue;
      names.push(name);
      texts.push(name);
    }
  }
  return { texts, names, values };
}

/** The name of a field as words, so that `autoDeploy`, `CIDeploy` and `access_token` read as what they name. */
function fieldWords(name: string): string {
  return name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').replaceAll('_', ' ');
}

/** The whole names of fields that hold a text for people. */
const SENT_TEXT_FIELD = /^(?:messages?|commit message|text|body|subject|content|caption|title)$/i;

/** The whole names of fields that say how or where a file is written. */
const EDIT_FIELD = /^(?:files?|file ?names?|(?:file ?)?paths?|folder|directory|mode|lines?|line ?numbers?|branch|encoding|dry ?run|(?:old|new) ?string)$/i;

/** The whole names of fields that may hold a list of texts, since a list of files is no list of steps. */
const FILE_LIST_FIELD = /^(?:files?|file ?names?|(?:file ?)?paths?)$/i;

/** The whole names of fields that say how a command beside them runs. */
const COMMAND_FIELD = /^(?:cwd|timeout|description)$/i;

/** The whole names of fields whose words name no place, as the text an edit replaces. */
const FREE_TEXT_FIELD = /^(?:(?:old|new) ?string|description)$/i;

/**
 * Whether details may do what the bypass never answers, which the question may leave out. Every field must have a name
 * of the two lists. A receiver can be misspelt, foreign or called anything, so a list of receivers would miss one. A
 * place outside the text itself and a value that names a payment or a kind with no later gate ask as well. So does a
 * list of texts other than files, because it reads as the steps of a plan under another name. The letters
 * are not judged, since a text for people may be in any language.
 *
 * @param isBesideCommand - Whether the fields stand beside a command, which may have fields of its own.
 */
function namesAlwaysAsked(details: unknown, isBesideCommand = false): boolean {
  const { names, values } = readLeaves(details);
  const isText = (name: string): boolean => SENT_TEXT_FIELD.test(fieldWords(name));
  const isKnown = (name: string): boolean => isText(name) || EDIT_FIELD.test(fieldWords(name)) || (isBesideCommand && COMMAND_FIELD.test(name));
  if (!names.every(isKnown)) return true;
  return values.some(({ text, field, isListedText }) => {
    if (isListedText && field !== null && !FILE_LIST_FIELD.test(fieldWords(field))) return true;
    if (field === null || (!isText(field) && !FREE_TEXT_FIELD.test(fieldWords(field)) && namesPlace(text))) return true;
    return mentionedKinds(text.replaceAll('[', ' ')).some((each) => each === 'pay' || isUngatedActionKind(each));
  });
}

/** An address of the web, of a mailbox or of a person at an IP number in a command. Other marks of a place, such as `@{u}` or `lodash@4.17.21`, are common in one. */
const COMMAND_PLACE = /:\/\/|[^\s@]@(?:(?:[a-z0-9-]+\.)+[a-z]|\d{1,3}(?:\.\d{1,3}){3}|\[[0-9a-f]*:)/i;

/** Read the stored text of an action. Only a text that is whole JSON shows what the bot wrote. */
function readShownAction(action: string | null): ShownAction {
  const none = { command: null, runs: null, fields: null, isAlwaysAsked: false };
  if (action === null) return { ...none, shape: 'none' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(action);
  } catch {
    return { ...none, shape: 'cut' };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return { ...none, shape: 'details', isAlwaysAsked: namesAlwaysAsked(parsed) };
  const { command, ...rest } = parsed as Record<string, unknown>;
  if (typeof command === 'string') return { ...none, shape: 'command', command, runs: [command, ...readLeaves(rest).texts].join('\n'), isAlwaysAsked: COMMAND_PLACE.test(command) || namesAlwaysAsked(rest, true) };
  const { plan } = parsed as { plan?: unknown };
  if (Object.keys(parsed).length === 1 && Array.isArray(plan) && plan.length > 0 && plan.every((step) => typeof step === 'string')) {
    return { ...none, shape: 'plan', runs: plan.join('\n') };
  }
  const isFlat = Object.values(parsed).every((value) => typeof value === 'string' && value !== '');
  return { ...none, shape: 'details', runs: command === undefined ? null : readLeaves(command).texts.join(' '), fields: isFlat ? (parsed as Record<string, string>) : null, isAlwaysAsked: namesAlwaysAsked(parsed) };
}

/** The words in the name of a field that says who receives a message. A bare name in one is a place the reader does not know. */
const RECEIVER_FIELD = /(?<![a-z])(?:to|cc|bcc|recipients?|channels?|chat|room|address|email|domain|host|url|webhook|destinations?|targets?|users?|usernames?|members?|people|person|groups?|teams?|workspaces?|servers?|conversations?|threads?|phones?|numbers?|handles?|audience|dm)(?![a-z])/i;

/** The whole names of the fields that say what is sent and never who receives it. */
const CONTENT_FIELD = /^(?:messages?|text|body|subject|content|caption|title|file|path|document|attachment)$/i;

/** Whether a field says who receives a message, also as `sendTo` or `extra_channel`. */
export function isReceiverField(name: string): boolean {
  return RECEIVER_FIELD.test(fieldWords(name));
}

/**
 * Whether a receiver field holds the place and nothing else. The reader of places finds one inside a longer text, so
 * `#releases|C0999` would read as `#releases` while a second receiver stands beside it.
 */
function isWholePlace(text: string, target: GrantTarget): boolean {
  // Only blanks may stand around it. `trim` would also take away a mark nobody sees.
  const value = text.replace(/^ +| +$/g, '');
  if (value.toLowerCase() === target.value) return true;
  // Programs disagree on which host a backslash in an address leads to.
  if (target.type !== 'domain' || !/^[\x21-\x7E]+$/.test(value) || value.includes('\\')) return false;
  try {
    const { protocol, hostname, username, password } = new URL(value);
    return (protocol === 'https:' || protocol === 'http:') && hostname === target.value && username === '' && password === '';
  } catch {
    return false;
  }
}

/**
 * The one place the question and its details name, and no field that sends the message to another. A field of any
 * other name gives no place, because it may name a receiver in a form nobody reads, as an id does.
 */
function shownPlace(question: string, fields: Readonly<Record<string, string>>): GrantTarget | null {
  const target = questionTarget(question, Object.entries(fields).flat());
  if (target === null) return null;
  const receivers = Object.entries(fields).filter(([name]) => !CONTENT_FIELD.test(name));
  return receivers.every(([name, value]) => isReceiverField(name) && isWholePlace(value, target)) ? target : null;
}

/** What the words of a question and its action name, and whether the two fit one yes. */
interface QuestionFit {
  /** Every kind the words mention, the bot declared and the command holds. */
  named: readonly string[];
  /** The command does something the words do not say. */
  isOtherCommand: boolean;
  /** One yes would cover more than one action. */
  hasSecondAction: boolean;
}

/** Hold a question against what the card shows. A permission and the bypass both read this, so neither says yes where the other sees a difference. */
function questionFit(asked: StandingQuestion, shown: ShownAction): QuestionFit {
  const { question, kind } = asked;
  const { shape, command, runs } = shown;
  const isKnown = kind !== ACTION_KIND_FALLBACK;
  const said = mentionedKinds(question);
  const run = command === null ? [] : commandKinds(command);
  const named = [...said, ...declaredKinds(question), ...(shape !== 'command' || runs === null ? [] : commandMentions(runs))];
  const isOther = run.length > 0 && !run.some((each) => each === kind || said.includes(each));
  // A script may do what the question says without showing it. A command of listed programs shows all it does.
  const isMissing = command !== null && run.length === 0 && isKnown && isListedCommand(command);
  // The words must name this kind and no other, in any form, and every kind the bot declared must be it too.
  const namesOther = isKnown && named.some((each) => each !== kind);
  return {
    named,
    isOtherCommand: isOther || isMissing,
    hasSecondAction: namesOther || said.length > 1 || mayNameSecondAction(question) || (command !== null && hasSeveralActions(command)),
  };
}

/**
 * Decide whether a permission may answer a question at all. The question and what the card shows are read together,
 * because the bot words both. The first line that fails sends it to the operator.
 *
 * @returns The offer, for the exact command or for the one place a send, share or post goes to, or the reason it is
 *   asked.
 */
export function standingReach(asked: StandingQuestion, place: StandingPlace): StandingOffer {
  const refuse = (because: StandingBlock): StandingOffer => ({ offer: false, because });
  const { question, kind, action } = asked;
  const shown = readShownAction(action);
  const { shape, command, runs, fields } = shown;
  const { named, isOtherCommand, hasSecondAction } = questionFit(asked, shown);

  if ([kind, ...named].some((each) => each !== ACTION_KIND_FALLBACK && (ALWAYS_ASKED_KINDS as readonly string[]).includes(each))) return refuse('kind-always-asks');
  if (asked.options !== null && asked.options.length > 0) return refuse('has-options');
  if (isOtherCommand) return refuse('command-differs');
  if (shape === 'none') return refuse('not-shown');
  if (action !== null && isMaskedAction(action)) return refuse('masked');
  if (shape === 'cut') return refuse('cut');
  if (hasSecondAction) return refuse('two-actions');
  // A program that sends, shares or posts is on no list, so such a kind is never given for a command.
  if (command !== null && (PLACE_KINDS.includes(kind) || !isListedCommand(command))) return refuse('not-listed');
  let target: GrantTarget | null = null;
  if (shape === 'details') {
    if (fields === null || !PLACE_KINDS.includes(kind)) return refuse('details-change');
    target = shownPlace(question, fields);
    if (target === null) return refuse('no-place');
  }
  if (hasOddLetters(question) || (runs !== null && hasOddCommandLetters(runs))) return refuse('odd-letters');
  if (shape === 'plan') return refuse('plan');
  // A word with a second common sense places a question in a kind and earns no permission.
  if (kind === ACTION_KIND_FALLBACK || !grantKinds(question).includes(kind)) return refuse('kind-unknown');
  const blocked = placeBlock(place);
  if (blocked !== null) return refuse(blocked);
  return target === null
    ? { offer: true, kind, covers: 'action', target, maxHours: GRANT_MAX_HOURS }
    : { offer: true, kind, covers: 'place', target, maxHours: GRANT_MAX_HOURS };
}

/**
 * Whether a bypass may answer a question in a place, or why not. Nobody may say yes to a hidden or cut action, so a
 * bypass does not either, nor to a command its question does not say or to two actions at once. The kinds and the words,
 * those of the command among them, are `bypassReaches`'s to judge.
 */
function bypassBlock(asked: StandingQuestion, place: StandingPlace): StandingBlock | null {
  const shown = readShownAction(asked.action);
  const { shape, runs, isAlwaysAsked } = shown;
  // The bypass says yes, so a question that wants a choice or a name waits for a person, whether or not it lists replies
  // or shows an action.
  if ((asked.options !== null && asked.options.length > 0) || wantsWords(asked.question)) return 'has-options';
  if (asked.action !== null && isMaskedAction(asked.action)) return 'masked';
  if (shape === 'cut') return 'cut';
  if (hasOddLetters(asked.question) || (runs !== null && hasOddCommandLetters(runs))) return 'odd-letters';
  if (isAlwaysAsked || !bypassReaches(asked.kind, asked.question, runs)) return 'kind-always-asks';
  // The steps of a plan are words, so no check can hold them against the question as it does with a command.
  if (shape === 'plan') return 'plan';
  // Behind the kinds, because a bypass that passes over one of those withheld nothing and the card says no reason.
  const { isOtherCommand, hasSecondAction } = questionFit(asked, shown);
  if (isOtherCommand) return 'command-differs';
  if (hasSecondAction) return 'two-actions';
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

/** Whether a permission was given for what this question offers one for: the same action or the same place. */
function isCovered(grant: StandingGrant, asked: StandingQuestion, reach: StandingOffer): boolean {
  if (!reach.offer || grant.kind !== reach.kind) return false;
  if (grant.covers === 'action') return reach.covers === 'action' && asked.action !== null && actionDigestOf(asked.action) === grant.actionDigest;
  return reach.covers === 'place' && isSameTarget(grant.target, reach.target);
}

/** What a run does with a parked question: the permission that answers it, or why one the bot holds does not. */
export interface StandingDecision {
  grant: AnyGrant | null;
  /** Set only when a permission was held and passed over. `endedAt` stands beside `expired` alone. */
  passedOver: { grantId: string; because: AskedAgain; endedAt?: string } | null;
}

/**
 * Find the permission that answers a parked question. One for what the question shows is tried first, then the bot's
 * bypass. The reason reported is that of the permission that was given for this very question, else that of one for
 * another action or place.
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
  const endOf = (grant: AnyGrant): AskedAgain | null => permissionEnded(grant, place, usesOf(grant)) ?? (flagged ? 'injection-warning' : null);
  let passedOver: StandingDecision['passedOver'] = null;

  const stored = listStoredGrants(stateRoot, identity, now);
  const held = (stored.ok ? stored.value : []).filter(({ grant }) => grant.botId === botId && grant.kind === asked.kind);
  if (held.length > 0) {
    const reach = standingReach(asked, place);
    const fitting = held.find(({ grant }) => grant.kind !== 'bypass' && isCovered(grant, asked, reach));
    const other = held.find(({ live }) => live);
    if (fitting !== undefined) {
      const { grant, live } = fitting;
      const because = live ? endOf(grant) : 'expired';
      if (because === null) return { grant, passedOver: null };
      passedOver = { grantId: grant.grantId, because, ...(live ? {} : { endedAt: grant.expiresAt }) };
    } else if (other !== undefined) {
      const because = !reach.offer ? reach.because : reach.covers === 'action' ? 'other-action' : 'other-place';
      passedOver = { grantId: other.grant.grantId, because };
    }
  }

  const bypass = readGrant(stateRoot, identity, bypassGrantId(botId), now);
  if (bypass !== null) {
    const { grant, live } = bypass;
    const block = bypassBlock(asked, place);
    const because = block ?? (live ? endOf(grant) : 'expired');
    if (because === null) return { grant, passedOver: null };
    // A bypass never covers these kinds, so nothing the operator expected was withheld. An ended one withheld nothing
    // it could not have answered.
    if (because !== 'kind-always-asks' && (live || block === null)) passedOver ??= { grantId: grant.grantId, because, ...(live ? {} : { endedAt: grant.expiresAt }) };
  }
  return { grant: null, passedOver };
}

/**
 * Whether the permission that answered an item is still the one it was answered under. The run that goes on asks this
 * right before it starts, because the permission may have been taken back, or given again for something else, while
 * the answer waited. One that only ran out of time stands, since it answered in time.
 */
export function answeringGrantStands(stateRoot: string, identity: string, item: NeedsYouItem): boolean {
  const { answer } = item;
  if (answer === null || answer.grantId === undefined) return true;
  const grant = readGrant(stateRoot, identity, answer.grantId)?.grant;
  if (grant === undefined || grant.botId !== item.botId || grant.grantedAt !== answer.grantFrom) return false;
  if (grant.kind === 'bypass') return true;
  const asked = standingQuestionOf(item);
  if (grant.covers === 'action') return asked.action !== null && actionDigestOf(asked.action) === grant.actionDigest;
  const { fields } = readShownAction(asked.action);
  const target = fields === null ? null : shownPlace(asked.question, fields);
  return target !== null && isSameTarget(grant.target, target);
}

/**
 * Check a permission an answer asks for, before anything is written.
 *
 * @param target - The place the caller named, null when it named none.
 * @returns What binds the permission to its bot and its checkout and what it covers, or the refusal.
 */
export function checkPermissionAsk(
  item: NeedsYouItem,
  place: StandingPlace,
  ask: { bypass: boolean; target: GrantTarget | null },
): Result<{ binding: GrantBinding; target: GrantTarget | null; action: string | null }> {
  const refuse = (reason: string, detail: string): Result<never> => ({ ok: false, reason, detail });
  // A permission stands for one approval because a set also holds questions no permission covers.
  const stored = item.questions;
  if (stored !== undefined && stored.length !== 1) return refuse('grant-item-unsupported', 'batch');
  const asked = stored !== undefined && stored[0] !== undefined ? standingQuestionFromParked(item, stored[0]) : standingQuestionOf(item);
  const asks = stored !== undefined && stored[0] !== undefined ? stored[0].asks : itemAsks(item);
  let target: GrantTarget | null = null;
  let action: string | null = null;
  if (ask.bypass) {
    const because = bypassBlock(asked, place);
    if (because === 'odd-letters' || because === 'command-differs' || because === 'two-actions') return refuse('grant-question-unclear', because);
    if (because !== null) return refuse('grant-item-unsupported', because === 'kind-always-asks' ? 'ungated' : because);
  } else {
    // An answer approves nothing, so there is nothing a permission could stand for.
    if (asks === 'answer') return refuse('grant-item-unsupported', asked.options !== null && asked.options.length > 0 ? 'options' : 'answer');
    const reach = standingReach(asked, place);
    if (!reach.offer) {
      switch (reach.because) {
        case 'kind-always-asks':
          return refuse('grant-kind-always-asks', ALWAYS_ASKED_KINDS.includes(asked.kind) ? asked.kind : reach.because);
        case 'kind-unknown':
          return refuse('grant-kind-too-wide', asked.kind);
        case 'no-place':
          return refuse('grant-target-required', `the question and its details name no one place to ${asked.kind} to`);
        case 'has-options':
          return refuse('grant-item-unsupported', 'options');
        case 'full-access':
        case 'unsafe-state-folder':
          return refuse('grant-item-unsupported', reach.because);
        default:
          return refuse('grant-question-unclear', reach.because);
      }
    }
    if (reach.covers === 'place') {
      if (ask.target === null || !isSameTarget(ask.target, reach.target)) return refuse('grant-target-required', `pass --target ${formatGrantTarget(reach.target)}, the place the question names`);
      target = reach.target;
    } else {
      if (ask.target !== null) return refuse('grant-target-invalid', 'a permission for one exact command takes no place');
      action = asked.action;
    }
  }
  const approval = readApproval(place.stateRoot, place.identity, place.botId);
  if (approval === null) return refuse('grant-item-unsupported', 'definition-unapproved');
  return { ok: true, value: { binding: { approvalKey: approvalKeyOf(approval), checkout: canonicalPath(place.checkoutRoot), itemId: item.id }, target, action } };
}

// ───────────────────────────────────────────────────────────────────
// 5. TAKING ONE BACK
// ───────────────────────────────────────────────────────────────────

/** Take the name of the person who answered off the run that asked. A record that does not read is left alone. */
export function clearAnsweredBy(stateRoot: string, identity: string, runId: string): void {
  const parked = readRunRecord(stateRoot, identity, runId);
  if (!parked.ok) return;
  const { answeredByGrant: _grant, ...record } = parked.value.record;
  writeRunRecord(stateRoot, { ...record, answeredBy: null });
}

/**
 * Open an answered question again. The answer, its request id and the name on the parked run go, and the seen marker
 * of its request goes with them, or the next answer would count as one already sent. The caller holds the item's lock
 * and sees to the request.
 *
 * @returns The open question, or the refusal of its write.
 */
export function reopenAnswered(stateRoot: string, identity: string, item: NeedsYouItem): Result<NeedsYouItem> {
  const grants = item.grants === undefined || item.grants === null ? null : { ...item.grants, scope: null, grantedBy: null, grantedAt: null };
  // Dropping the whole answer drops its stored set with it because a taken back set must not read as answered again.
  // The stored questions stay because the reopened item asks the same questions.
  const { answer: _answered, ...rest } = item;
  const open: NeedsYouItem = { ...rest, answer: null, resumeRequestId: null, grants };
  const written = writeNeedsYouItem(stateRoot, open);
  if (!written.ok) return written;
  forgetSeenMarker(queueFolders(stateRoot, identity), item.botId, item.id);
  clearAnsweredBy(stateRoot, identity, item.runId);
  return { ok: true, value: open };
}

/**
 * End every permission an answer to one question gave. A permission that has been given again since by another question
 * names that one and stays.
 */
export function endPermissionsOf(stateRoot: string, identity: string, itemId: string, options: { by?: string | null; now?: Date } = {}): Result<string[]> {
  const stored = listStoredGrants(stateRoot, identity, options.now);
  if (!stored.ok) return stored;
  const ended: string[] = [];
  for (const { grant } of stored.value) {
    if (grant.itemId !== itemId) continue;
    const revoked = revokeStandingGrant(stateRoot, identity, grant.grantId, options);
    // One that went in between is ended, which is all this asks.
    if (!revoked.ok && revoked.reason !== 'grant-unknown') return revoked;
    ended.push(grant.grantId);
  }
  return { ok: true, value: ended };
}

/**
 * Open a question again whose permission was taken back before the bot went on.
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
    const opened = reopenAnswered(stateRoot, identity, item);
    if (!opened.ok) return opened;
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
export function takeBackPermission(stateRoot: string, identity: string, grantId: string, options: { by?: string | null; now?: Date } = {}): Result<{ grantId: string; reopenedItemId: string | null; reopenedItemIds: string[] }> {
  const revoked = revokeStandingGrant(stateRoot, identity, grantId, options);
  if (!revoked.ok) return revoked;
  const reopenedItemIds: string[] = [];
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
    reopenedItemIds.push(item.id);
  }
  // The single id stays beside the list, because a released app reads only that one.
  return { ok: true, value: { grantId, reopenedItemId: reopenedItemIds[0] ?? null, reopenedItemIds } };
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
  const args = itemAction(item);
  // A row for several questions offers no permission because one permission cannot cover the set.
  // A row with one stored question is read from that question so its own approval fields judge the offer.
  const stored = item.questions;
  const standing: StandingOffer | null = state !== 'open'
    ? null
    : isFatigueItem(item)
      ? { offer: false as const, because: 'kind-always-asks' as const }
      : stored !== undefined && stored.length !== 1
        ? { offer: false as const, because: 'batch' as const }
        : stored !== undefined && stored[0] !== undefined
          ? standingReach(standingQuestionFromParked(item, stored[0]), place)
          : standingReach(standingQuestionOf(item), place);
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
  /** What it answers for, null on a bypass and on an ended one of an older version. */
  covers: 'action' | 'place' | null;
  target?: GrantTarget;
  /** The action it covers, null when it covers a place. */
  action: string | null;
  /** The question that gave it, and its words while the item is still there. */
  itemId: string | null;
  question: string | null;
  uses: number;
  /** How often it may answer before a person is asked again. */
  maxUses: number;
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

  const row = (grant: Omit<PermissionRow, 'question' | 'uses' | 'maxUses' | 'lastUsedAt' | 'lastRunId' | 'state'>): PermissionRow => {
    const uses = grantUses(history.value, grant);
    const last = uses.at(-1);
    const from = grant.itemId === null ? null : readNeedsYouItem(stateRoot, identity, grant.itemId);
    return {
      ...grant,
      question: from !== null && from.ok ? askedQuestion(from.value) : null,
      uses: uses.length,
      maxUses: GRANT_MAX_USES,
      lastUsedAt: last?.at ?? null,
      lastRunId: last?.itemId ?? null,
      state: grant.endedBecause === null ? 'active' : 'ended',
    };
  };

  const rows = stored.value.map(({ grant, live }) => {
    const place = standingPlace({ ...input, botId: grant.botId });
    const { schemaVersion: _version, approvalKey: _key, checkout: _checkout, actionDigest: _digest, covers = null, action = null, ...shown } = grant;
    return row({ ...shown, covers, action, endedBecause: live ? placeBlock(place) ?? permissionEnded(grant, place, grantUses(history.value, grant).length) : 'expired' });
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
        covers: line.covers ?? null,
        ...(line.target === null ? {} : { target: line.target }),
        action: line.action ?? null,
        itemId: line.itemId ?? null,
        endedBecause: 'taken-back',
      }));
    }
    rows.sort((left, right) => (left.grantId < right.grantId ? -1 : left.grantId > right.grantId ? 1 : 0));
  }
  return { ok: true, value: input.all ? rows : rows.filter((entry) => entry.state === 'active') };
}
