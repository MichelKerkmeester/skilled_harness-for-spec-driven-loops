// ───────────────────────────────────────────────────────────────────
// MODULE: Question Facts
// ───────────────────────────────────────────────────────────────────
//
// Everything a card draws about one question that does not stand in its words:
// what it asks for, the kind in its title, how the command and the question
// differ, where it runs, what is proposed and what the run changed. The screen
// draws these fields and decides nothing, so they are worked out here once.
//
// The place comes from the record of the run and the kinds from the command
// table, never from what the bot says about them. What cannot be read is null,
// and a reader opens no yes on a null.

import { homedir } from 'node:os';
import { isAbsolute, relative } from 'node:path';

import { clashOf, kindShownOf } from './channel-approval.js';
import { commandKinds } from './command-kinds.js';
import { collectAllKnownSecrets, MIN_SECRET_LENGTH } from './dispatch.js';
import { findCandidateByRunId } from './fixture-candidate.js';
import { askedQuestion, isFatigueItem, itemAction, itemAsks, itemKind } from './needs-you.js';
import { isMaskedAction, takesYes } from './question-kind.js';
import { runChange } from './run-changes.js';
import { readRunRecord } from './run-record.js';
import { createSecretRedactor, encodedSecretForms } from './secret-matcher.js';
import { VAULT_KEY_PREFIX } from './secrets.js';
import { readProposalDraft } from './skill-proposal.js';
import { isSpendWindowQuestion } from './spend-window.js';

import type { AcceptanceExpectation } from './acceptance.js';
import type { ActionKind } from './action-kind.js';
import type { ApprovalClash } from './approval-text.js';
import type { KnownSecrets } from './dispatch.js';
import type { ChangedKey, ItemNotice, NeedsYouItem, NeedsYouState, ParkedQuestion } from './needs-you.js';
import type { QuestionAsks } from './question-kind.js';
import type { RunChange } from './run-changes.js';
import type { RunRecord } from './run-record.js';
import type { SecretForm } from './secret-matcher.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────────

/** Where the action of a question runs, from the record of the run that asked. */
export interface QuestionPlace {
  /** `copy` is a tree of the bot's own, `checkout` the operator's. */
  kind: 'checkout' | 'copy';
  /** With `~` for the home folder. */
  path: string;
  branch: string | null;
}

/** What a review item proposes. Each kind fills the fields it has. */
export interface QuestionProposal {
  /** The bot that proposes, since the item itself carries a reserved name. */
  bot: string;
  type?: string;
  fact?: string;
  name?: string;
  path?: string;
  /** The proposed text, null when there is none that can be shown whole. */
  body?: string | null;
  /** What the runs of a proposed test must end on and hold, null when its bot states none. */
  expected?: AcceptanceExpectation | null;
  /** True while a skill's description still waits for the operator. */
  placeholder?: boolean;
  draftPath?: string;
  /** What `--shown` of an answer is checked against. Only a skill and a test have one, because no other answer takes it. */
  draftDigest?: string | null;
}

/** The fields of one question beside its words and its permission facts. */
export interface QuestionFacts {
  /** Null on a review and on a notice of the runtime, which ask for neither. */
  asks: QuestionAsks | null;
  /** The question without its `Arguments:` line. */
  asked: string;
  /** Whether a plain yes or no answers a question that approves nothing, so nobody is offered a yes to `Which channel?`. */
  yesNo: boolean;
  masked: boolean;
  /** Null when no command was shown. */
  commandKinds: ActionKind[] | null;
  kindShown: ActionKind | null;
  clash: ApprovalClash | null;
  where: QuestionPlace | null;
  notice: ItemNotice | null;
  changedKeys: ChangedKey[] | null;
  askedAgainAt: string | null;
  proposal: QuestionProposal | null;
}

/** The facts of one question of a batch, worked out from that question alone. */
export interface QuestionPayloadFacts {
  /** Null on a review and on a notice of the runtime, which ask for neither. */
  asks: QuestionAsks | null;
  /** The question without its `Arguments:` line. */
  asked: string;
  /** Whether a plain yes or no answers this question. */
  yesNo: boolean;
  masked: boolean;
  /** Null when no command was shown for this question. */
  commandKinds: ActionKind[] | null;
  kindShown: ActionKind | null;
  clash: ApprovalClash | null;
  where: QuestionPlace | null;
}

/** One stored question of a batch beside the facts worked out for it. */
export interface QuestionPayload extends ParkedQuestion {
  facts: QuestionPayloadFacts;
}

/** What one read of the facts needs. */
export interface QuestionFactsInput {
  stateRoot: string;
  identity: string;
  item: NeedsYouItem;
  state: NeedsYouState;
  env: NodeJS.ProcessEnv;
  /** The stored secrets, null when they do not read. It is called for an open skill alone, because it asks the secret store. */
  known: () => KnownSecrets | null;
}

// ───────────────────────────────────────────────────────────────────
// 2. HELPERS
// ───────────────────────────────────────────────────────────────────

/** A path with `~` for the home folder. */
function fromHome(path: string, env: NodeJS.ProcessEnv): string {
  const inside = relative(env.HOME?.trim() || homedir(), path);
  if (inside === '') return '~';
  return inside === '..' || inside.startsWith('../') || isAbsolute(inside) ? path : `~/${inside}`;
}

function placeOf(record: RunRecord, env: NodeJS.ProcessEnv): QuestionPlace | null {
  const { worktree, worktreePath, branch } = record.evidence;
  if ((worktree ?? null) === null) return { kind: 'checkout', path: fromHome(record.identity.repositoryPath, env), branch: branch ?? null };
  return worktreePath === null ? null : { kind: 'copy', path: fromHome(worktreePath, env), branch: branch ?? null };
}

/** The kinds in the shown command, read again for an item written before items stored them. */
function kindsOf(item: NeedsYouItem, action: string | null): ActionKind[] | null {
  if (item.commandKinds !== undefined) return item.commandKinds;
  if (action === null) return null;
  try {
    const command = (JSON.parse(action) as { command?: unknown } | null)?.command;
    return typeof command === 'string' ? commandKinds(command) : null;
  } catch {
    return null;
  }
}

function proposalOf(input: QuestionFactsInput): QuestionProposal | null {
  const { stateRoot, identity, item, state } = input;
  switch (itemKind(item)) {
    case 'memory-proposal':
      return { bot: item.proposalBotId as string, type: item.proposalType as string, fact: item.proposalFact as string };
    case 'skill-proposal': {
      const known = state === 'open' ? input.known() : null;
      const read = readProposalDraft({ stateRoot, identity, runId: item.runId, known: known ?? new Map() });
      if (!read.ok) return null;
      // Without the stored secrets nobody knows whether the text holds one, so it is not shown and nothing can be confirmed.
      return known === null ? { ...read.value, body: null, draftDigest: null } : read.value;
    }
    case 'fixture-candidate': {
      const found = findCandidateByRunId(stateRoot, identity, item.runId);
      if (!found.ok || found.value === null) return null;
      const { botId, candidate, digest, path } = found.value;
      return { bot: botId, name: candidate.sourceRunId, body: candidate.prompt, expected: candidate.expect, draftPath: path, draftDigest: digest };
    }
    default:
      return null;
  }
}

/** A text without the stored secrets, in the forms a program prints them in too. */
function secretCleaner(known: KnownSecrets): (text: string) => string {
  const forms: SecretForm[] = [];
  for (const [key, value] of known) {
    if (value.length < MIN_SECRET_LENGTH) continue;
    const isVault = key.startsWith(VAULT_KEY_PREFIX);
    const name = isVault ? key.slice(VAULT_KEY_PREFIX.length) : key;
    forms.push({ name, value });
    if (isVault) for (const form of encodedSecretForms(value)) forms.push({ name, value: form });
  }
  const redact = createSecretRedactor(forms);
  return (text) => redact(text).text;
}

// ───────────────────────────────────────────────────────────────────
// 3. THE FACTS
// ───────────────────────────────────────────────────────────────────

/** Whether an item is a spend stop that an older version stored as a failure, so its card still offers a way to go on. */
function isStoredSpendStop(item: NeedsYouItem): boolean {
  return item.kind === 'failure-notice' && (item.notice ?? 'failure') === 'failure' && isSpendWindowQuestion(item.botId, item.question);
}

/**
 * Read what a card draws about one question. It writes nothing and refuses nothing: a record, a draft or a test that
 * does not read leaves its field null.
 */
export function questionFacts(input: QuestionFactsInput): QuestionFacts {
  const { stateRoot, identity, item, env } = input;
  // The question after repeated failures is the runtime's own, and the reasons it names can read like an action.
  const isFatigue = isFatigueItem(item);
  const isAsked = itemKind(item) === 'decision' && !isFatigue && item.notice === undefined;
  const action = isAsked ? itemAction(item) : null;
  const asks = isAsked ? itemAsks(item) : null;
  const asked = askedQuestion(item);
  const run = isAsked ? readRunRecord(stateRoot, identity, item.runId) : null;
  return {
    asks,
    asked,
    yesNo: asks === 'answer' && takesYes({ question: asked, options: item.options, action }),
    masked: item.masked === true || (action !== null && isMaskedAction(action)),
    commandKinds: isAsked ? kindsOf(item, action) : null,
    kindShown: isAsked ? kindShownOf(item) : null,
    clash: isAsked ? clashOf(item) : null,
    where: run !== null && run.ok ? placeOf(run.value.record, env) : null,
    notice: isStoredSpendStop(item) ? 'spend' : item.notice ?? (isFatigue ? 'fatigue' : null),
    changedKeys: item.changedKeys ?? null,
    askedAgainAt: item.askedAgainAt ?? null,
    proposal: proposalOf(input),
  };
}

/**
 * The item as one question of a batch reads it, so the whole-item fact rules
 * judge that question by its own words and its own action. The top-level
 * fields of a batch item hold the first question only and would leak its
 * facts onto every later question.
 */
function questionView(item: NeedsYouItem, question: ParkedQuestion): NeedsYouItem {
  return {
    ...item,
    question: question.text,
    options: question.options === null ? null : question.options.map((option) => option.label),
    asks: question.asks,
    approvedArgs: question.approvedArgs ?? null,
    shownArgs: question.shownArgs ?? null,
    approvalKind: question.approvalKind ?? null,
    grants: null,
    argsDigest: question.argsDigest ?? null,
    nonce: question.nonce ?? null,
    nonceSpentAt: question.nonceSpentAt ?? null,
    actionDigest: question.actionDigest,
    masked: question.masked,
    commandKinds: question.commandKinds,
  };
}

/**
 * Every stored question of a batch item with the facts of each one, or null
 * when the item carries no stored batch. A legacy item therefore keeps the
 * single answer of `questionFacts` unchanged and gains no payload questions.
 */
export function questionPayloads(input: QuestionFactsInput): QuestionPayload[] | null {
  const { stateRoot, identity, item, env } = input;
  if (item.questions === undefined || item.questions.length === 0) return null;
  const isFatigue = isFatigueItem(item);
  const isAsked = itemKind(item) === 'decision' && !isFatigue && item.notice === undefined;
  const run = isAsked ? readRunRecord(stateRoot, identity, item.runId) : null;
  const where = run !== null && run.ok ? placeOf(run.value.record, env) : null;
  return item.questions.map((question) => {
    const view = questionView(item, question);
    const action = isAsked ? itemAction(view) : null;
    const asks = isAsked ? question.asks : null;
    const asked = askedQuestion(view);
    return {
      ...question,
      facts: {
        asks,
        asked,
        yesNo: asks === 'answer' && takesYes({ question: asked, options: view.options, action }),
        masked: question.masked === true || (action !== null && isMaskedAction(action)),
        commandKinds: isAsked ? kindsOf(view, action) : null,
        kindShown: isAsked ? kindShownOf(view) : null,
        clash: isAsked ? clashOf(view) : null,
        where,
      },
    };
  });
}

/**
 * What a run changed, for a person to read. A change that cannot be cleaned of the stored secrets is not shown and
 * reads as one that failed.
 *
 * @returns The change, or null for a run that kept no copy and could not write.
 */
export function shownChange(stateRoot: string, record: RunRecord, env: NodeJS.ProcessEnv): RunChange | null {
  const known = collectAllKnownSecrets(env, record.identity.repositoryPath, stateRoot, record.identity.repository);
  if (!known.ok) return { state: 'failed', files: [], folders: [], added: null, removed: null };
  return runChange(stateRoot, record, { env, clean: secretCleaner(known.value) });
}
