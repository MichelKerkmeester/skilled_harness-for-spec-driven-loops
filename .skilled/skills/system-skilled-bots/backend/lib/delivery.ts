// ───────────────────────────────────────────────────────────────────
// MODULE: Delivery
// ───────────────────────────────────────────────────────────────────
//
// An unattended run that fails is silent until someone reads the state
// root, so every run tells its declared targets what happened. Delivery is
// at most once: a send is claimed before it is made, by creating a claim file
// exclusively and recording the entry as claimed, so no pass can send the
// same notice twice. A send whose result is uncertain is recorded `unknown`
// and never retried, because a duplicate notice costs more than a lost one.
// Run outcome and delivery outcome stay separate fields: delivery only ever
// changes the record's delivery entries, and it starts only after the
// run's terminal record is written.
//
// The first channels are local-only, which sends nothing, and the macOS
// desktop notice. Nothing acknowledges a desktop notice, so it can claim
// `attempted` and never `delivered`. A host with no desktop, such as a
// Linux server, sends a desktop target to the first chat linked to it
// instead, or records it local-only when no chat is linked, so a bot that
// moves off the laptop keeps telling someone without a definition change. A message carries the bot id, run id,
// outcome, evidence pointers, a kept worktree and a needs-you question:
// never a command line or an environment value, and a body that holds a
// known secret literal is withheld rather than sent. The chat channels never
// send from here. A chat target becomes one entry on the durable send queue
// that its drain sends, and a chat prompt is checked with its choice block
// before it is queued. A notify-only chat, one whose channel answers nothing
// or whose reply path the host has not linked, is queued one title line and
// no item, so the prompt's text never leaves the host on it and the prompt
// stays with a chat that can answer it. A bot that opts into escalation queues a
// parked question to its first chat that can hold it, and hands every later
// chat target to the approval index, which reaches them one at a time.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, relative } from 'node:path';

import { writeStateAtomic } from '../engine/atomic-state.js';
import { approvalText } from './approval-text.js';
import { approvalQuestionOf, BATCH_CHAT_REPLY, chatAsk, chatMayHoldPrompt, chatOnlyNotifies, ESCALATION_WAITING, REJECT_ALONE_CHOICES, writeEscalation, YES_NO_CHOICES } from './channel-approval.js';
import { readLinks } from './channel-link.js';
import { enqueueChannel, noticeKey, promptForm, splitChatThread } from './channel-queue.js';
import { NETWORK_CHANNEL_NAMES, NUMBERED_ANSWERS_ONLY, offersYesNo } from './channel.js';
import { definitionPath, LOCAL_ONLY, readDefinition } from './definition.js';
import { collectAllKnownSecrets, findSecretLiteral, NO_UPDATE_EVIDENCE } from './dispatch.js';
import { answersOf, batchSecretTexts, itemAction, questionsOf, readNeedsYouItem } from './needs-you.js';
import { runChange } from './run-changes.js';
import { AWAITING_DECISION, HANDED_OFF, postRunCausesOf, PROVIDER_UNAVAILABLE, pullRequestLine, readRunRecord, writeRunRecord } from './run-record.js';
import { deliveryClaimFolder, deliveryHoldFolder, deliveryRecentFile, isSafeSegment, recordFile, STATE_DIR_MODE, writeGenerationStamp, writeStateFile } from './state-root.js';

import type { ApprovalChange } from './approval-text.js';
import type { EscalationTarget } from './channel-approval.js';
import type { ChannelName, NetworkChannelName } from './channel.js';
import type { Delivery, QuietHours } from './definition.js';
import type { NeedsYouItem, ParkedQuestion } from './needs-you.js';
import type { Result } from './repo-config.js';
import type { DeliveryEntry, DeliveryState, RunExit, RunRecord } from './run-record.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** Channels a target may name. A target is `<channel>` or `<channel>:<address>`. */
export const DELIVERY_CHANNELS: readonly DeliveryChannel[] = ['desktop', ...NETWORK_CHANNEL_NAMES];

/** One channel a delivery target may name. */
export type DeliveryChannel = 'desktop' | NetworkChannelName;

/** The chat channels, which queue their notice instead of sending it here. The terminal is never one, because its transport reads the open needs-you items itself. */
export const CHAT_CHANNELS: readonly NetworkChannelName[] = NETWORK_CHANNEL_NAMES;
/** One chat channel, whose notice is queued instead of sent here. */
export type ChatChannel = NetworkChannelName;

/** Whether a channel queues its notice instead of sending it here. */
function isChatChannel(channel: string): channel is ChatChannel {
  return (CHAT_CHANNELS as readonly string[]).includes(channel);
}

/**
 * Whether a target may be sent to: always, except on SMS, where the target
 * must be a phone that linked itself with the host's code. A text costs a fee
 * and a bot definition could otherwise name any number, so a link is the only
 * proof the number is the operator's. A links file that does not read refuses
 * the send. iMessage is weakly proven too, but a post costs nothing and its own
 * path decides what a handle may hold, so it is left to that path.
 */
export function targetLinkedWhereRequired(stateRoot: string, identity: string, channel: ChatChannel, conversation: string): boolean {
  if (channel !== 'sms') return true;
  const links = readLinks(stateRoot, identity);
  if (!links.ok) return false;
  return Object.values(links.value.links).some((link) => link.channel === channel && link.chatId === conversation);
}

/** The evidence of a chat target that waits for escalation to reach it, kept with the escalation it waits on. */
export { ESCALATION_WAITING };

/** Whether a channel's sender can learn that its notice arrived. Only such a channel may record `delivered`. */
const CHANNEL_ACKNOWLEDGES: Readonly<Record<DeliveryChannel, boolean>> = Object.freeze({
  desktop: false,
  telegram: true,
  slack: true,
  signal: true,
  whatsapp: true,
  ntfy: true,
  discord: true,
  teams: true,
  webpush: true,
  imessage: true,
  sms: true,
  email: true,
  matrix: true,
});

/** The one entry of a run that sends nothing: local-only, no target, or a refusal that is not a failure. */
export const NO_SEND_ENTRY: Readonly<DeliveryEntry> = Object.freeze({
  channel: LOCAL_ONLY,
  target: 'local',
  state: 'not-attempted',
  evidence: null,
});

/** The evidence a failed run's no-send entry carries when an earlier failure in the same streak already told its targets. */
export const QUIET_FAILURE_EVIDENCE = 'failure-streak';

const OSASCRIPT_TIMEOUT_MS = 10_000;

/** What a sender is handed. The body is already checked for secret literals. */
export interface DeliveryMessage {
  channel: DeliveryChannel;
  target: string;
  title: string;
  body: string;
}

/**
 * What a sender reports. `acknowledged` means the far end confirmed the
 * notice; `uncertain` means it may or may not have gone out.
 */
export interface SendResult {
  outcome: 'acknowledged' | 'attempted' | 'failed' | 'uncertain';
  evidence: string | null;
}

/** A function that sends one notice on one channel. */
export type DeliverySender = (message: DeliveryMessage) => SendResult;

/** The senders a pass may call, keyed by channel. */
export type DeliverySenders = Partial<Record<DeliveryChannel, DeliverySender>>;

/** What one delivery pass is handed. */
export interface DeliverInput {
  stateRoot: string;
  identity: string;
  runId: string;
  /** Replaces the real channel senders; tests always pass stubs. */
  senders?: DeliverySenders;
  /** The environment whose secret values a body must not hold. */
  env?: NodeJS.ProcessEnv;
  /** The checkout whose dotenv values a body must not hold. */
  checkoutRoot?: string | null;
  /** The bot's escalation time, when it opts in. A parked question then reaches its later chat targets one at a time. */
  escalateAfterMs?: number | null;
  /** The delivery settings in force for this pass. Absent leaves both windows off. */
  delivery?: Delivery | null;
  /** The request's reply target. A run that has one passes both windows. */
  replyTarget?: string | null;
  /** The clock this pass reads. Tests set it to prove window edges without waiting. */
  now?: Date;
  /** The host platform, which decides whether a desktop target can be shown; tests pass a stub. Defaults to this process's own. */
  platform?: NodeJS.Platform;
}

/** What one delivery pass reports: the updated record and the number of senders it called. */
export interface DeliverOutcome {
  record: RunRecord;
  /** How many senders this pass called. */
  sends: number;
  /** True when a quiet window kept every queued entry and wrote its hold file. */
  held?: boolean;
}

/** What a release pass needs beside the delivery inputs, with the current checkout required. */
export interface ReleaseHeldInput extends Omit<DeliverInput, 'runId' | 'delivery' | 'replyTarget' | 'checkoutRoot' | 'escalateAfterMs'> {
  checkoutRoot: string;
}

interface ClaimFile {
  runId: string;
  itemId: string | null;
  channel: string;
  target: string;
  state: DeliveryState;
  evidence: string | null;
  at: string;
}

interface RecentNotice {
  fingerprint: string;
  sentAt: string;
}

// ───────────────────────────────────────────────────────────────────
// 2. TARGET RESOLUTION
// ───────────────────────────────────────────────────────────────────

/** The channel a target names, and whether this build can send on it. */
export function parseTarget(target: string): { channel: string; known: boolean } {
  const channel = target.split(':')[0]?.trim() ?? '';
  return { channel, known: (DELIVERY_CHANNELS as readonly string[]).includes(channel) };
}

/**
 * Turn a definition's delivery fields and a run's exit into the entries the
 * terminal record carries. A failed run goes to the failure override when
 * one is declared. A refusal that is not a failure (a disabled or paused bot,
 * a held lease, a skipped precheck) tells nobody. A run that parked a
 * question sends a notice for its needs-you item, keyed by the item id.
 *
 * A failed run tells its declared targets only when it is the first failure
 * in a row. A streak above one sends nothing, except the failure whose count
 * reaches the fatigue threshold, which is told because it is the run that
 * stops the bot. The fatigue stop raises its own inbox item as well. A null
 * streak, from a caller that cannot count one, keeps every send.
 *
 * The reply target is the request's, never the definition's, so a
 * chat-started run answers the chat that asked: its reply and a parked
 * question are built from that chat's own conversation, so the bot's
 * declared targets, which may be another chat or a team channel, never get
 * them. A failed chat run still alerts the failure targets, because a failure
 * notice carries no chat text. A completed run that printed the no-update
 * marker tells no declared target.
 *
 * @returns One `queued` entry per target, or the single no-send entry.
 */
export function resolveDeliveryEntries(delivery: Delivery | null, exit: RunExit, replyTarget: string | null = null, failureStreak: number | null = null, noUpdate = false, queued = false): DeliveryEntry[] {
  if (exit.refusal !== undefined && exit.refusal !== null && exit.class === null) return [{ ...NO_SEND_ENTRY }];
  // A queued request that met a provider outage waits in the queue and its retry answers, so its run tells
  // nobody. A scheduled or manual run has no retry behind it, so it tells its targets like any failure.
  if (exit.reason === PROVIDER_UNAVAILABLE && queued) return [{ ...NO_SEND_ENTRY, evidence: PROVIDER_UNAVAILABLE }];
  const parked = exit.reason === AWAITING_DECISION && exit.needsYouItemId !== null;
  const failed = exit.class !== null && !parked;
  // A refusal is not part of the streak, so a classed one always tells its targets.
  const quiet = failed && (exit.refusal === undefined || exit.refusal === null) && failureStreak !== null && failureStreak > 1;
  // A run that found nothing worth telling keeps quiet to its declared targets; a chat that asked still gets its reply.
  if (noUpdate && !failed && !parked && replyTarget === null) return [{ ...NO_SEND_ENTRY, evidence: NO_UPDATE_EVIDENCE }];
  const declared = delivery === null || delivery.mode === 'local-only' || quiet || (noUpdate && !failed && !parked)
    ? []
    : failed && delivery.onFailure !== null
      ? delivery.onFailure
      : replyTarget !== null ? [] : delivery.targets;
  const asked = replyTarget === null ? [] : [replyTarget];
  const targets = [...new Set([...asked, ...declared].map((target) => target.trim()).filter((target) => target !== ''))];
  if (targets.length === 0) return quiet ? [{ ...NO_SEND_ENTRY, evidence: QUIET_FAILURE_EVIDENCE }] : [{ ...NO_SEND_ENTRY }];
  return targets.map((target) => {
    const { channel, known } = parseTarget(target);
    const entry: DeliveryEntry = known
      ? { channel, target, state: 'queued', evidence: null }
      : { channel, target, state: 'not-attempted', evidence: 'channel-unsupported' };
    if (parked) entry.itemId = exit.needsYouItemId as string;
    return entry;
  });
}

// ───────────────────────────────────────────────────────────────────
// 3. MESSAGE
// ───────────────────────────────────────────────────────────────────

/** Show a path relative to the state root or HOME, so no environment value is spelled out in a notice. */
function pointer(path: string, stateRoot: string, home: string): string {
  const fromState = relative(stateRoot, path);
  if (fromState !== '' && !fromState.startsWith('..') && !isAbsolute(fromState)) return `<bots state>/${fromState}`;
  const fromHome = relative(home, path);
  if (fromHome !== '' && !fromHome.startsWith('..') && !isAbsolute(fromHome)) return `~/${fromHome}`;
  return path;
}

function outcomeWord(record: RunRecord): string {
  if (record.exit.reason === AWAITING_DECISION) return 'needs your decision';
  if (record.exit.class === null && record.evidence.vendorState === HANDED_OFF) return 'handed off to the vendor';
  if (record.exit.class === null) return record.exit.refusal ? 'did not start' : 'completed';
  return `failed (${record.exit.class})`;
}

/**
 * Build the notice for one run: bot id, run id, outcome, evidence pointers,
 * a kept worktree's path and branch, a parked run's question, and the pull
 * request a run opened, so a person can review and merge it from the message.
 */
export function deliveryMessage(
  record: RunRecord,
  item: NeedsYouItem | null,
  stateRoot: string,
  env: NodeJS.ProcessEnv = process.env,
): { title: string; body: string } {
  const home = env.HOME?.trim() || homedir();
  const lines = [
    `Run ${record.identity.runId}: ${outcomeWord(record)}`,
    `Reason: ${record.exit.reason}`,
  ];
  if (item !== null) {
    lines.push(`Needs-you item ${item.id}: ${item.question}`);
    // A non-chat notice shows every question of a batch, so nobody opens the app to find the later ones missing.
    const questions = questionsOf(item);
    if (questions.length > 1) {
      for (const question of questions) lines.push(question.text);
    }
  }
  const tree = record.evidence.worktree;
  if (tree?.disposition === 'kept' && record.evidence.worktreePath !== null) {
    lines.push(`Worktree kept (${tree.keptReason ?? 'unknown'}): ${pointer(record.evidence.worktreePath, stateRoot, home)} on ${record.evidence.branch ?? 'unknown branch'}`);
  }
  if (record.evidence.pullRequest !== undefined) lines.push(pullRequestLine(record.evidence.pullRequest));
  lines.push(`Record: ${pointer(recordFile(stateRoot, record.identity.repository, record.identity.runId), stateRoot, home)}`);
  return { title: `Skilled bot ${record.identity.botId}`, body: lines.join('\n') };
}

/**
 * The lines a question that approves nothing ends with. Without choices the
 * person's own words answer it. The button line stays the last one, because a
 * mail takes it off by its place.
 */
function answerBlock(choices: readonly string[], words: boolean, form: 'buttons' | 'text', numbersOnly: boolean): string {
  if (choices.length === 0) return words ? 'Type your answer as a reply.' : 'This answer needs words. Open the app to give it.';
  const lines = [
    ...(words ? ['You can also type your answer as a reply.'] : []),
    ...(choices.length === 1 && choices[0] === REJECT_ALONE_CHOICES[0] ? ['Open the app to read it and to say yes.'] : []),
  ];
  return [...lines, choiceBlock({ options: offersYesNo(choices) ? null : [...choices] }, form, numbersOnly)].join('\n');
}

/**
 * The choice block a prompt ends with. The text form numbers the options, two
 * spaces after each number, or asks for YES or NO, or for 1 or 2 on a channel
 * that takes no word as an answer. The button form points at the buttons.
 */
export function choiceBlock(item: Pick<NeedsYouItem, 'options'>, form: 'buttons' | 'text', numbersOnly = false): string {
  if (form === 'buttons') return 'Press a button to answer.';
  const options = item.options;
  if (options === null || options.length === 0) return numbersOnly ? 'Reply 1 for YES or 2 for NO.' : 'Reply YES or NO.';
  return ['Reply with a number:', ...options.map((option, i) => `${i + 1}  ${option}`)].join('\n');
}

/**
 * One stored question as a chat reads it, with each description under its option.
 * The description is reading help only, so it stands indented under the label it explains.
 */
function questionBlock(question: ParkedQuestion, withId: boolean): string {
  const lines = [withId ? `${question.id}: ${question.text}` : question.text];
  if (question.options !== null) {
    for (const [index, option] of question.options.entries()) {
      lines.push(`${index + 1}  ${option.label}`);
      if (option.description !== null) lines.push(`   ${option.description}`);
    }
  }
  return lines.join('\n');
}

/** Every question of an item as one chat message reads them, in the order the bot printed them. */
function questionsBlock(questions: readonly ParkedQuestion[]): string {
  return questions.map((question) => questionBlock(question, true)).join('\n\n');
}

/** One open question as one chat is sent it. */
export interface ChatMessage {
  text: string;
  /** What it may be answered with. Empty when only words answer it. */
  choices: string[];
  /** Whether a typed line of the person's own is an answer too. */
  words: boolean;
  /** The text for a chat whose buttons are refused, null when the message asks for no press. */
  fallback: string | null;
  /** False when nothing this chat can send answers the question, so it holds no prompt. */
  isAnswerable: boolean;
}

/**
 * Write one open question for one chat.
 *
 * An approval is the text of `approvalText` and nothing around it, because a
 * line of its own could push the action over what one message holds. Every
 * other question stands under the notice of its run. A batch shows every
 * question and holds no prompt, because a chat line answers one question only.
 *
 * @param input.notice - The notice of the run, which the question already stands in.
 * @param input.change - Measures what the run changed. It is called for an approval alone, because it reads the whole tree.
 */
export function chatMessage(input: { item: NeedsYouItem; channel: ChannelName; notice: string; change: () => ApprovalChange | null }): ChatMessage {
  const { item, channel, notice } = input;
  const questions = questionsOf(item);
  // A chat line can carry one answer only, so a batch is shown whole and answered on the review screen.
  if (questions.length > 1) {
    return { text: `${notice}\n\n${questionsBlock(questions)}\n\n${BATCH_CHAT_REPLY}`, choices: [], words: false, fallback: null, isAnswerable: false };
  }
  const ask = chatAsk(item, channel);
  if (ask.kind === 'approval') {
    const { text, choices } = approvalText(approvalQuestionOf(item, input.change()), channel);
    return { text, choices, words: false, fallback: promptForm(channel, choices) === 'buttons' ? text : null, isAnswerable: true };
  }
  const { choices, words } = ask;
  const form = choices.length === 0 ? 'text' : promptForm(channel, choices);
  const only = questions[0];
  const described = only !== undefined && only.options !== null && only.options.some((option) => option.description !== null);
  const write = (as: 'buttons' | 'text'): string => {
    if (!described || only === undefined) return `${notice}\n\n${answerBlock(choices, words, as, NUMBERED_ANSWERS_ONLY[channel] === true)}`;
    // A lone stored question keeps its answerable form, with the description read under each numbered option.
    const head = as === 'text' && only.options !== null && only.options.length > 0 ? 'Reply with a number:\n' : '';
    const list = (only.options ?? []).map((option, i) => `${i + 1}  ${option.label}${option.description !== null ? `\n   ${option.description}` : ''}`).join('\n');
    const tail = [...(words ? ['You can also type your answer as a reply.'] : []), ...(as === 'buttons' ? ['Press a button to answer.'] : [])];
    return `${notice}\n\n${only.text}\n${head}${list}${tail.length > 0 ? `\n\n${tail.join('\n')}` : ''}`;
  };
  return { text: write(form), choices, words, fallback: form === 'buttons' ? write('text') : null, isAnswerable: choices.length > 0 || words };
}

// ───────────────────────────────────────────────────────────────────
// 4. CHANNELS
// ───────────────────────────────────────────────────────────────────

/**
 * Build the macOS desktop notice sender around an `osascript` binary. The
 * title and body go in as script arguments, never spliced into the script
 * text, because the body may hold a question a child wrote. A clean exit
 * means the notice was handed over, not seen.
 *
 * @param binary - The osascript to call; tests pass an absolute stub path.
 */
export function createDesktopSender(binary = 'osascript'): DeliverySender {
  return (message) => sendDesktopNotice(binary, message);
}

function sendDesktopNotice(binary: string, message: DeliveryMessage): SendResult {
  const run = spawnSync(
    binary,
    ['-e', 'on run argv', '-e', 'display notification (item 2 of argv) with title (item 1 of argv)', '-e', 'end run', message.title, message.body],
    { encoding: 'utf8', timeout: OSASCRIPT_TIMEOUT_MS, stdio: ['ignore', 'ignore', 'pipe'] },
  );
  if (run.error !== undefined) {
    const code = (run.error as NodeJS.ErrnoException).code;
    // A missing binary sent nothing; a timeout may already have shown the notice.
    if (code === 'ENOENT') return { outcome: 'failed', evidence: 'osascript not found' };
    return { outcome: 'uncertain', evidence: `osascript ${code ?? 'error'}` };
  }
  if (run.signal !== null) return { outcome: 'uncertain', evidence: `osascript ended by ${run.signal}` };
  if (run.status !== 0) return { outcome: 'failed', evidence: `osascript exit ${String(run.status)}` };
  return { outcome: 'attempted', evidence: 'osascript exit 0' };
}

/** The real desktop channel. */
export const desktopSender: DeliverySender = createDesktopSender();

/** The one platform with a desktop notice this build can show. */
const DESKTOP_PLATFORM: NodeJS.Platform = 'darwin';

/** The evidence a desktop target records on a host with no desktop notice and no linked chat to take it. */
export function desktopUnavailableEvidence(platform: NodeJS.Platform): string {
  return `desktop unavailable on ${platform}`;
}

/**
 * The chat a desktop target goes to on a host with no desktop: the chat
 * linked first, so the answer stays the same as more chats are linked. Only a
 * chat channel can take it, because only those queue a notice here.
 *
 * @returns The chat target as `<channel>:<chat id>`, null when none is linked,
 * or the refusal of a links file that does not read.
 */
export function linkedChatTarget(stateRoot: string, identity: string): Result<string | null> {
  const links = readLinks(stateRoot, identity);
  if (!links.ok) return { ok: false, reason: links.reason, detail: links.detail };
  const chats = Object.values(links.value.links)
    .filter((link) => isChatChannel(link.channel))
    .sort((left, right) => left.linkedAt.localeCompare(right.linkedAt) || `${left.channel}:${left.chatId}`.localeCompare(`${right.channel}:${right.chatId}`));
  const first = chats[0];
  return { ok: true, value: first === undefined ? null : `${first.channel}:${first.chatId}` };
}

/**
 * Turn each queued desktop entry into the linked chat's entry on a host with
 * no desktop notice, or into a local-only entry that says why when no chat is
 * linked. macOS keeps its desktop entries as they are.
 *
 * @returns True when an entry changed, so the caller writes the record.
 */
function resolveDesktopEntries(entries: DeliveryEntry[], stateRoot: string, identity: string, platform: NodeJS.Platform): boolean {
  if (platform === DESKTOP_PLATFORM) return false;
  const desktop = entries.filter((entry) => entry.state === 'queued' && entry.channel === 'desktop');
  if (desktop.length === 0) return false;
  const chat = linkedChatTarget(stateRoot, identity);
  for (const entry of desktop) {
    if (chat.ok && chat.value !== null) {
      entry.channel = parseTarget(chat.value).channel;
      entry.target = chat.value;
      continue;
    }
    entry.channel = LOCAL_ONLY;
    entry.state = 'not-attempted';
    // A links file that does not read is named, so the operator learns why no chat took the notice.
    entry.evidence = chat.ok ? desktopUnavailableEvidence(platform) : `${desktopUnavailableEvidence(platform)}: ${chat.reason}`;
  }
  return true;
}

/** The senders a real run uses. */
export const DEFAULT_SENDERS: Readonly<DeliverySenders> = Object.freeze({ desktop: desktopSender });

function stateFor(channel: DeliveryChannel, result: SendResult): DeliveryState {
  switch (result.outcome) {
    case 'acknowledged':
      return CHANNEL_ACKNOWLEDGES[channel] ? 'delivered' : 'attempted';
    case 'attempted':
      return 'attempted';
    case 'failed':
      return 'failed';
    case 'uncertain':
      return 'unknown';
  }
}

// ───────────────────────────────────────────────────────────────────
// 5. DELIVER
// ───────────────────────────────────────────────────────────────────

function claimPath(stateRoot: string, identity: string, runId: string, entry: DeliveryEntry): string {
  const key = `${entry.itemId !== undefined ? `item:${entry.itemId}` : `run:${runId}`}|${entry.target}`;
  return join(deliveryClaimFolder(stateRoot, identity), `${createHash('sha256').update(key).digest('hex').slice(0, 32)}.json`);
}

/** Claim one send by creating its file exclusively. @returns null when claimed here, else what the earlier claim holds. */
function claim(path: string, body: ClaimFile): ClaimFile | null {
  try {
    writeFileSync(path, `${JSON.stringify(body)}\n`, { flag: 'wx', mode: 0o600 });
    return null;
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException | null)?.code !== 'EEXIST') throw error;
    try {
      return JSON.parse(readFileSync(path, 'utf8')) as ClaimFile;
    } catch {
      return { ...body, state: 'unknown', evidence: 'claim unreadable' };
    }
  }
}

const REPEAT_WINDOW_EVIDENCE = 'repeat-window';

function clockMinutes(value: string): number {
  const [hour, minute] = value.split(':').map(Number);
  return (hour ?? 0) * 60 + (minute ?? 0);
}

/** Read the wall-clock minute in the declared zone, or in the host zone when none is declared. */
function wallClockMinutes(now: Date, timeZone: string | undefined): number {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === 'hour')?.value);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value);
  return hour * 60 + minute;
}

/** The end minute is outside the window, and a window whose start is later wraps midnight. */
export function insideQuietHours(quiet: QuietHours, now: Date): boolean {
  const minute = wallClockMinutes(now, quiet.timeZone);
  const from = clockMinutes(quiet.from);
  const to = clockMinutes(quiet.to);
  return from < to ? minute >= from && minute < to : minute >= from || minute < to;
}

/** Hash only the fields that make two completed notices the same news. Answer text and worktree lines stay out. */
function sameNewsFingerprint(record: RunRecord): string {
  const news = JSON.stringify({
    botId: record.identity.botId,
    outcome: outcomeWord(record),
    reason: record.exit.reason,
    pullRequest: record.evidence.pullRequest?.url ?? null,
  });
  return createHash('sha256').update(news).digest('hex');
}

/** The marker of one held run, named by its run id alone and holding no settings. */
function holdPath(stateRoot: string, identity: string, runId: string): string {
  return join(deliveryHoldFolder(stateRoot, identity), runId);
}

/** A damaged recent file reads as no history, so it can never suppress a notice. */
function readRecentNotices(path: string): RecentNotice[] {
  try {
    const value = JSON.parse(readFileSync(path, 'utf8')) as { notices?: unknown };
    if (!Array.isArray(value.notices)) return [];
    return value.notices.filter((entry): entry is RecentNotice => {
      if (typeof entry !== 'object' || entry === null) return false;
      const row = entry as Record<string, unknown>;
      return typeof row.fingerprint === 'string' && /^[0-9a-f]{64}$/.test(row.fingerprint) && typeof row.sentAt === 'string' && Number.isFinite(Date.parse(row.sentAt));
    });
  } catch {
    return [];
  }
}

function recentIsFresh(notice: RecentNotice, now: Date, repeatWindowMs: number): boolean {
  const age = now.getTime() - Date.parse(notice.sentAt);
  return age >= 0 && age < repeatWindowMs;
}

/** Record confirmed news after its send, and prune what the window has aged out. */
function recordRecent(stateRoot: string, identity: string, botId: string, fingerprint: string, now: Date, repeatWindowMs: number): void {
  const path = deliveryRecentFile(stateRoot, identity, botId);
  const earlier = readRecentNotices(path);
  const notices = earlier.filter((notice) => notice.fingerprint !== fingerprint && recentIsFresh(notice, now, repeatWindowMs));
  notices.push({ fingerprint, sentAt: now.toISOString() });
  writeStateFile(path, { notices });
}

/**
 * Send every `queued` entry of a run's record once. Each send is claimed
 * and recorded as `claimed` before the sender runs, then recorded with its
 * outcome. A second pass over the same run or the same needs-you item finds
 * nothing queued and sends nothing; an entry claimed by an earlier pass takes
 * that pass's recorded state instead of a second send.
 *
 * @returns The updated record and the number of sends made, or the record read refusal.
 */
export function deliverRecord(input: DeliverInput): Result<DeliverOutcome> {
  const read = readRunRecord(input.stateRoot, input.identity, input.runId);
  if (!read.ok) return read;
  const record = read.value.record;
  const senders = input.senders ?? DEFAULT_SENDERS;
  const env = input.env ?? process.env;
  const now = input.now ?? new Date();
  const delivery = input.delivery ?? null;
  const windows = delivery?.mode === 'targets' ? delivery : null;
  const completed = outcomeWord(record) === 'completed' && (input.replyTarget ?? null) === null;
  const fingerprint = completed && windows?.repeatWindowMs !== undefined ? sameNewsFingerprint(record) : null;

  // A rewrite the record refuses or that throws is noted in the claim file, which
  // stays the authority on what was sent, rather than dropped unseen.
  const persist = (): string | null => {
    try {
      const written = writeRunRecord(input.stateRoot, record);
      return written.ok ? null : `${written.reason}${written.detail !== undefined ? ` (${written.detail})` : ''}`;
    } catch (error: unknown) {
      return error instanceof Error ? error.message : String(error);
    }
  };

  if (!record.delivery.some((entry) => entry.state === 'queued')) return { ok: true, value: { record, sends: 0 } };
  if (completed && windows !== null) {
    if (windows.quietHours !== undefined && insideQuietHours(windows.quietHours, now)) {
      // The marker is named by the run id and holds no settings. A name that is no safe segment is skipped.
      if (isSafeSegment(input.runId)) writeStateFile(holdPath(input.stateRoot, input.identity, input.runId), {});
      return { ok: true, value: { record, sends: 0, held: true } };
    }
    if (windows.repeatWindowMs !== undefined && fingerprint !== null) {
      const recent = readRecentNotices(deliveryRecentFile(input.stateRoot, input.identity, record.identity.botId));
      if (recent.some((notice) => notice.fingerprint === fingerprint && recentIsFresh(notice, now, windows.repeatWindowMs as number))) {
        for (const entry of record.delivery) {
          if (entry.state !== 'queued') continue;
          entry.state = 'not-attempted';
          entry.evidence = REPEAT_WINDOW_EVIDENCE;
        }
        const failed = persist();
        if (failed !== null) return { ok: false, reason: 'record-write-failed', detail: failed };
        writeGenerationStamp(input.stateRoot, input.identity);
        return { ok: true, value: { record, sends: 0 } };
      }
    }
  }

  let item: NeedsYouItem | null = null;
  const itemId = record.delivery.find((entry) => entry.itemId !== undefined)?.itemId;
  if (itemId !== undefined) {
    const found = readNeedsYouItem(input.stateRoot, input.identity, itemId);
    item = found.ok ? found.value : null;
  }
  const message = deliveryMessage(record, item, input.stateRoot, env);
  const notice = `${message.title}\n${message.body}`;
  // A run whose child printed a stored value is never delivered, and a vault
  // that cannot be read withholds the send rather than checking against the
  // environment alone. The message's own literal is checked first, because
  // naming the key the message holds is the evidence an operator acts on.
  const leaked = postRunCausesOf(record).some((row) => row.cause === 'secret-in-output');
  const allKnown = collectAllKnownSecrets(env, input.checkoutRoot ?? null, input.stateRoot, input.identity);
  // The check runs over the notice, every reply and the whole action whatever a
  // channel draws of them, so a chat can show nothing the check did not see, and
  // a hit withholds the whole prompt.
  const batchTexts = item === null ? [] : batchSecretTexts(questionsOf(item), answersOf(item));
  const checked = [notice, ...(item?.options ?? []), ...(item === null ? [] : [itemAction(item) ?? '']), ...batchTexts].join('\n');
  const secret = allKnown.ok ? findSecretLiteral(checked, allKnown.value) : null;
  mkdirSync(deliveryClaimFolder(input.stateRoot, input.identity), { recursive: true, mode: STATE_DIR_MODE });

  const withWriteFailure = (evidence: string | null, failures: string[]): string | null =>
    failures.length === 0 ? evidence : [evidence, `record write failed: ${failures.join('; ')}`].filter((part) => part !== null).join('; ');

  // The whole tree is read for it, so it is measured once and only when a chat is asked for an approval.
  let measured: { change: ApprovalChange | null } | null = null;
  const change = (): ApprovalChange | null => (measured ??= { change: runChange(input.stateRoot, record, { env }) }).change;

  let sends = 0;
  let confirmed = false;
  // The record names where a desktop target went before anything is sent, so a pass that stops early still says so.
  let changed = resolveDesktopEntries(record.delivery, input.stateRoot, input.identity, input.platform ?? process.platform);
  if (changed) persist();
  // A bot that opts into escalation sends a parked question to its first chat that may hold it now, and every
  // later chat target waits its turn, so the question reaches one more chat at a time and never all at once.
  const escalateAfterMs = item !== null && typeof input.escalateAfterMs === 'number' && input.escalateAfterMs > 0 ? input.escalateAfterMs : null;
  let holderQueued = false;
  let firstHolder: { channel: NetworkChannelName; conversation: string } | null = null;
  const waiting: Array<{ entry: DeliveryEntry; target: EscalationTarget }> = [];
  for (const entry of record.delivery) {
    if (entry.state !== 'queued') continue;
    if (isChatChannel(entry.channel)) {
      changed = true;
      if (secret !== null) {
        entry.state = 'not-attempted';
        entry.evidence = `withheld: the message holds a literal of ${secret.kind} ${secret.name}`;
      } else if (leaked) {
        entry.state = 'not-attempted';
        entry.evidence = 'withheld: secret-in-output';
      } else if (!allKnown.ok) {
        entry.state = 'not-attempted';
        entry.evidence = 'withheld: secret-store-unreadable';
      } else {
        const colon = entry.target.indexOf(':');
        // A target that names a thread inside the chat is answered in that thread, and the queue still keys the chat itself.
        const { chatId: conversation, threadId } = splitChatThread(entry.channel, colon === -1 ? '' : entry.target.slice(colon + 1).trim());
        if (conversation === '') {
          entry.state = 'not-attempted';
          entry.evidence = 'channel-conversation-missing';
        } else if (!targetLinkedWhereRequired(input.stateRoot, input.identity, entry.channel, conversation)) {
          entry.state = 'not-attempted';
          entry.evidence = `channel-not-linked: ${entry.channel} sends only to a chat linked with the host's code`;
        } else {
          // Nothing comes back from a chat that only notifies, so it can neither hold nor answer a prompt.
          const notifyOnly = chatOnlyNotifies(input.stateRoot, input.identity, { channel: entry.channel, conversation });
          // A notify-only channel gets the title and the outcome on one line, never the body or the question.
          const prompt = notifyOnly || item === null ? null : chatMessage({ item, channel: entry.channel, notice, change });
          const text = notifyOnly ? `${message.title}: ${outcomeWord(record)}` : prompt?.text ?? notice;
          // A prompt that asks for a press carries its text form as the fallback, so a chat whose buttons are refused still gets a prompt it can answer.
          const fallback = prompt?.fallback ?? null;
          // A chat that cannot send the answer back is told of the question and never holds it, so the prompt stays with one that can.
          const holdsNothing = notifyOnly || prompt?.isAnswerable === false;
          const key = noticeKey(input.runId, entry.channel);
          if (escalateAfterMs !== null && holderQueued) {
            // The send waits for escalation, which records its own outcome on this entry once it goes out.
            waiting.push({ entry, target: { channel: entry.channel, conversation, chatThreadId: threadId, text, notifyOnly: holdsNothing, ...(fallback !== null ? { fallback } : {}) } });
            entry.state = 'not-attempted';
            entry.evidence = ESCALATION_WAITING;
            persist();
            continue;
          }
          const queued = enqueueChannel({
            stateRoot: input.stateRoot,
            identity: input.identity,
            key,
            channel: entry.channel,
            conversationId: conversation,
            text,
            itemId: holdsNothing ? null : entry.itemId ?? null,
            runId: input.runId,
            chatThreadId: threadId,
            rich: fallback !== null && entry.itemId !== undefined && entry.itemId !== null ? { kind: 'buttons', fallback } : null,
          });
          if (!queued.ok) {
            entry.state = 'not-attempted';
            entry.evidence = `queue-refused: ${queued.reason}${queued.detail !== undefined ? ` (${queued.detail})` : ''}`;
          } else if (queued.value.entry.conversationId !== conversation) {
            // A notice key names one chat per channel and run, so a second chat of one channel gets no entry.
            entry.state = 'not-attempted';
            entry.evidence = `queue-key-taken: ${key}`;
          } else {
            const state = queued.value.entry.state;
            // The entry reads queued until the drain writes its final state, so no reader sees a prompt as delivered before the platform took it.
            entry.state = state === 'delivered' || state === 'failed' || state === 'unknown' ? state : 'queued';
            entry.evidence = key;
            if (entry.state === 'queued' || entry.state === 'delivered') confirmed = true;
            if (!holdsNothing && !holderQueued && chatMayHoldPrompt(input.stateRoot, input.identity, { channel: entry.channel, conversation })) {
              holderQueued = true;
              firstHolder = { channel: entry.channel, conversation };
            }
          }
        }
      }
      // The queue file is the authority on what was sent, so a failed record write is not noted elsewhere.
      persist();
      continue;
    }
    const path = claimPath(input.stateRoot, input.identity, input.runId, entry);
    const claimBody: ClaimFile = {
      runId: input.runId,
      itemId: entry.itemId ?? null,
      channel: entry.channel,
      target: entry.target,
      state: 'claimed',
      evidence: null,
      at: new Date().toISOString(),
    };
    const earlier = claim(path, claimBody);
    if (earlier !== null) {
      entry.state = earlier.state;
      entry.evidence = earlier.evidence ?? 'claimed by an earlier pass';
      changed = true;
      const failed = persist();
      // A claim still marked claimed belongs to a send in flight, whose own final write must not be overwritten.
      if (failed !== null && earlier.state !== 'claimed') {
        writeStateAtomic(path, { ...earlier, evidence: withWriteFailure(earlier.evidence, [failed]) } satisfies ClaimFile);
      }
      continue;
    }
    entry.state = 'claimed';
    changed = true;
    const failures: string[] = [];
    const claimedWrite = persist();
    if (claimedWrite !== null) failures.push(`as claimed: ${claimedWrite}`);

    const { channel, known } = parseTarget(entry.target);
    const sender = known ? senders[channel as DeliveryChannel] : undefined;
    if (secret !== null) {
      entry.state = 'not-attempted';
      entry.evidence = `withheld: the message holds a literal of ${secret.kind} ${secret.name}`;
    } else if (leaked) {
      entry.state = 'not-attempted';
      entry.evidence = 'withheld: secret-in-output';
    } else if (!allKnown.ok) {
      entry.state = 'not-attempted';
      entry.evidence = 'withheld: secret-store-unreadable';
    } else if (sender === undefined) {
      entry.state = 'not-attempted';
      entry.evidence = 'channel-unsupported';
    } else {
      sends += 1;
      try {
        const result = sender({ channel: channel as DeliveryChannel, target: entry.target, title: message.title, body: message.body });
        entry.state = stateFor(channel as DeliveryChannel, result);
        entry.evidence = result.evidence;
      } catch (error: unknown) {
        // The sender may have sent before it threw, so the send is uncertain, never failed.
        entry.state = 'unknown';
        entry.evidence = `sender threw: ${error instanceof Error ? error.message : String(error)}`;
      }
    }
    if (entry.state === 'attempted' || entry.state === 'delivered') confirmed = true;
    const finalWrite = persist();
    if (finalWrite !== null) failures.push(`as ${entry.state}: ${finalWrite}`);
    writeStateAtomic(path, { ...claimBody, state: entry.state, evidence: withWriteFailure(entry.evidence, failures), at: new Date().toISOString() } satisfies ClaimFile);
  }
  if (item !== null && escalateAfterMs !== null && waiting.length > 0) {
    const recorded = writeEscalation({
      stateRoot: input.stateRoot,
      identity: input.identity,
      itemId: item.id,
      runId: input.runId,
      afterMs: escalateAfterMs,
      targets: waiting.map(({ target }) => target),
      first: firstHolder,
    });
    if (!recorded.ok) {
      // Nothing will reach these targets, so each says why instead of reading as still waiting.
      for (const { entry } of waiting) entry.evidence = `escalation-refused: ${recorded.reason}${recorded.detail !== undefined ? ` (${recorded.detail})` : ''}`;
      persist();
    }
  }
  // One stamp per pass, so a status index sees the delivery transitions.
  if (changed) writeGenerationStamp(input.stateRoot, input.identity);
  if (fingerprint !== null && confirmed && windows?.repeatWindowMs !== undefined) {
    recordRecent(input.stateRoot, input.identity, record.identity.botId, fingerprint, now, windows.repeatWindowMs);
  }
  return { ok: true, value: { record, sends } };
}

/**
 * Release each due hold through the normal delivery path. A marker is named by its run id and holds
 * no settings, so the run record names the bot and the current definition decides the windows.
 * Run ids sort by their start second, so name order releases the oldest hold first.
 * A marker is removed only after its delivery finishes, so a later pass can finish an interrupted
 * release. A run record that is gone loses its marker, a bot whose BOT.md is gone has no window in
 * force and sends, and any other refusal keeps its marker. One bad hold never stops the others.
 * This pass never throws to its caller.
 */
export function releaseHeldNotices(input: ReleaseHeldInput): void {
  const folder = deliveryHoldFolder(input.stateRoot, input.identity);
  let names: string[];
  try {
    names = readdirSync(folder);
  } catch {
    return;
  }
  for (const name of names.sort()) {
    // A name that is no safe segment is not a hold of this folder.
    if (!isSafeSegment(name)) continue;
    const path = join(folder, name);
    try {
      const read = readRunRecord(input.stateRoot, input.identity, name);
      if (!read.ok) {
        // A run record that is gone has nothing left to send. Any other refusal keeps the marker.
        if (read.reason === 'record-missing') rmSync(path, { force: true });
        continue;
      }
      const botId = read.value.record.identity.botId;
      if (!isSafeSegment(botId)) continue;
      const definition = readDefinition(definitionPath(input.checkoutRoot, botId));
      // A bot whose BOT.md is gone has no window in force, so its notice sends. A BOT.md that does
      // not parse or that fails to read for another reason keeps its marker.
      if (!definition.ok && definition.reason !== 'definition-missing') continue;
      const delivered = deliverRecord({ ...input, runId: name, delivery: definition.ok ? definition.value.delivery : null, replyTarget: null });
      if (!delivered.ok || delivered.value.held === true) continue;
      // A claim still in flight belongs to a pass inside its sender, whose own write finishes the release.
      if (delivered.value.record.delivery.some((entry) => entry.state === 'claimed')) continue;
      rmSync(path, { force: true });
    } catch {
      // The hold stays for the next pass, and one failure does not fail the run, drain or listener that called here.
    }
  }
}
