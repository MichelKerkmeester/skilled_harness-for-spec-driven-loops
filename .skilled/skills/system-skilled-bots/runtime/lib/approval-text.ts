// ───────────────────────────────────────────────────────────────────
// MODULE: Approval Text
// ───────────────────────────────────────────────────────────────────
//
// A chat may only take a yes for what its own message showed. This module
// writes that message and says in the same breath whether it holds the whole
// action, so the sender and the check of a returning yes read one answer.
// It reads no file and no clock: the same question on the same channel always
// gives the same text.
//
// The whole text goes out as one message. A caller that adds a line of its
// own can push the action over the limit, so it adds none.

import { CHANNEL_DESCRIPTORS, NUMBERED_ANSWERS_ONLY } from './channel.js';
import { isReceiverField } from './standing-permission.js';

import type { ActionKind } from './action-kind.js';
import type { ChannelName } from './channel.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────────

/** How the command and the question differ, worked out by the runtime and only worded here. */
export interface ApprovalClash {
  row: 'other' | 'also' | 'unsaid' | 'not-shown';
  command: ActionKind | null;
  question: ActionKind | null;
}

/** The measured change of the asking run, as far as a chat reads it. */
export interface ApprovalChange {
  state: 'read' | 'too-large' | 'failed' | 'not-measured';
  files: readonly unknown[];
  /** Counts per folder of the files that `files` does not name. */
  folders?: readonly { new: number; changed: number; deleted: number }[] | null;
}

/** One approval as a chat has to show it. */
export interface ApprovalQuestion {
  botId: string;
  /** Null for a question an older runtime wrote. It never opens a yes. */
  asks: 'approval' | null;
  /** The bare question, without its arguments. */
  asked: string;
  /** The canonical JSON text of what the bot wants to do, or null when it showed nothing. */
  action: string | null;
  masked: boolean;
  kindShown: ActionKind | null;
  clash: ApprovalClash | null;
  /** Null when the run kept no copy and could not write. */
  change: ApprovalChange | null;
}

/** Why a chat offers NO alone. */
export type NoYesReason = 'older' | 'cut' | 'masked' | 'not-drawn' | 'change' | 'too-long';

/** The message and what it may be answered with. */
export interface ApprovalText {
  text: string;
  choices: ('YES' | 'NO')[];
  /** Null exactly when YES is offered. */
  noYes: NoYesReason | null;
}

/** One action, ready to stand in a message. */
interface DrawnAction {
  noun: 'command' | 'plan' | 'details';
  blocks: { label: string; body: string }[];
  /** The command as the bot wrote it, for the letter check. */
  command: string | null;
}

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const WANTS: Readonly<Partial<Record<ActionKind, string>>> = {
  pay: 'pay',
  credentials: 'use a secret',
  delete: 'delete',
  send: 'send',
  share: 'share',
  post: 'post',
  merge: 'merge',
  deploy: 'deploy',
};

const NOUNS: Readonly<Partial<Record<ActionKind, string>>> = {
  pay: 'a payment',
  credentials: 'a use of a secret',
  delete: 'a delete',
  send: 'a send',
  share: 'a share',
  post: 'a post',
  merge: 'a merge',
  deploy: 'a deploy',
};

/** Slack draws a text with buttons in a section, which takes less than a plain post. A longer text is cut in two. */
export const SLACK_APPROVAL_CHARS = 3000;

/** The room a mail needs for its reply instructions and its reference line. */
const EMAIL_FOOTER_CHARS = 400;

/** A notice on these channels carries its first line and a link, so nobody reads the action there. */
const TITLE_ONLY: Readonly<Partial<Record<ChannelName, true>>> = { ntfy: true };

/**
 * The channels whose app reads signs in a text as markup and takes them out of view. A code block shows the signs. A
 * Teams card knows no code block, so there such a text cannot be shown whole.
 */
const MARKUP: Readonly<Partial<Record<ChannelName, 'fence' | 'none'>>> = {
  slack: 'fence',
  discord: 'fence',
  whatsapp: 'fence',
  teams: 'none',
};

/** Signs one of those apps may draw as something else: a pair of marks, an escape, a link, an entity, a tag, an emoji name or the start of a list, a quote or a heading. */
const MARKUP_SIGNS = /([*_~`|])[^]*\1|\\|\]\(|&#?\w+;|<[^<>]*>|:[\w+-]+:|^ *(?:[-+*>#]|\d+[.)])/m;

/** Every character that is not drawn, moves its neighbours or reads from right to left. A plain blank and a line break are not in it. */
const UNDRAWN = /(?![ \n])[\p{C}\p{Z}\p{M}\p{Default_Ignorable_Code_Point}\u2800\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF\u{10800}-\u{10FFF}\u{1E800}-\u{1EFFF}]/gu;

/** Letters of other alphabets that can pass for a to z. */
const LOOKALIKE = /[\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Armenian}\p{Script=Cherokee}\p{Script=Coptic}\p{Script=Lisu}\u0131\u0250-\u02AF\u1D00-\u1D7F]/u;

const REDACTED = /\[redacted: [^\]]*\]/g;

// ───────────────────────────────────────────────────────────────────
// 3. TEXT FROM A BOT
// ───────────────────────────────────────────────────────────────────

/** Draw each character nobody would see by its name, so a text cannot lie about its shape. */
function shown(text: string): string {
  return text
    .normalize('NFC')
    .replace(UNDRAWN, (char) => `<U+${(char.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}>`)
    .replace(REDACTED, '<secret hidden>')
    .replace(/ {9,}/g, (run) => `[${run.length} blanks]`);
}

/** The same for a text that stands on one row. Lines and boxes go, because a bot could draw a row of the message with them. */
function shownRow(text: string): string {
  return shown(text.replace(/[\r\n]+/g, ' ').replace(/[\u2500-\u259F]/g, '-').replace(/ {2,}/g, ' ').replace(/-{3,}/g, '-')).trim();
}

/** Number the rows of a text with line breaks, so no row of it can pass for a line of the message. */
function numbered(text: string): string {
  const rows = shown(text).split('\n');
  const width = String(rows.length).length;
  return rows.map((row, index) => `${String(index + 1).padStart(width)}${row === '' ? '' : `  ${row}`}`).join('\n');
}

/** A text of the action. One that would draw as nothing is written as JSON. */
function shownValue(text: string): string {
  if (text.includes('\n')) return numbered(text);
  return text.trim() === '' ? shown(JSON.stringify(text)) : shown(text);
}

function count(number: number, one: string): string {
  return `${number} ${one}${number === 1 ? '' : 's'}`;
}

/**
 * One row per leaf, named by its path, so nothing is joined or left out. It walks with a list of its own, because a bot
 * can nest its details deeper than the call stack goes.
 */
function leafRows(root: string, args: unknown): string[] {
  const rows: string[] = [];
  const open: { path: string; value: unknown }[] = [{ path: root, value: args }];
  for (let at = open.pop(); at !== undefined; at = open.pop()) {
    const { path, value } = at;
    const entries = typeof value === 'object' && value !== null ? Object.entries(value) : [];
    if (entries.length > 0) {
      for (const [key, inner] of entries.reverse()) {
        // A dot, a blank or a quote inside a name would read as part of the path.
        const name = key === '' || /[\s."]/.test(key) ? JSON.stringify(key) : key;
        open.push({ path: path === '' ? name : `${path}.${name}`, value: inner });
      }
      continue;
    }
    const name = shownRow(path);
    if (typeof value !== 'string') rows.push(`${name}  ${JSON.stringify(value)}`);
    else rows.push(`${name}${value.includes('\n') ? '\n' : '  '}${shownValue(value)}`);
  }
  return rows;
}

/** Every text under a field that says who receives a message, for the letter check. A text for people may be in any language. */
function receiverTexts(args: unknown): string[] {
  const texts: string[] = [];
  const open: { value: unknown; isReceiver: boolean }[] = [{ value: args, isReceiver: false }];
  for (let at = open.pop(); at !== undefined; at = open.pop()) {
    const { value, isReceiver } = at;
    if (typeof value === 'string' && isReceiver) texts.push(value);
    if (typeof value !== 'object' || value === null) continue;
    for (const [key, inner] of Object.entries(value)) {
      if (isReceiver) texts.push(key);
      open.push({ value: inner, isReceiver: isReceiver || isReceiverField(key) });
    }
  }
  return texts;
}

/** Lay out one parsed action: a command, a plan or its fields. */
function drawAction(args: unknown): DrawnAction {
  const isRecord = typeof args === 'object' && args !== null && !Array.isArray(args);
  if (!isRecord) return { noun: 'details', blocks: [{ label: 'Details', body: leafRows('value', args).join('\n') }], command: null };

  const { command, ...rest } = args as Record<string, unknown>;
  if (typeof command === 'string') {
    const lines = command.split('\n').length;
    const blocks = [{ label: lines > 1 ? `Command  ${lines} lines` : 'Command', body: shownValue(command) }];
    if (Object.keys(rest).length > 0) blocks.push({ label: 'Details', body: leafRows('', rest).join('\n') });
    return { noun: 'command', blocks, command };
  }

  const { plan } = args as { plan?: unknown };
  if (Object.keys(args).length === 1 && Array.isArray(plan) && plan.length > 0 && plan.every((step) => typeof step === 'string')) {
    const body = plan.map((step: string) => `◌${step.includes('\n') ? '\n' : ' '}${shownValue(step)}`).join('\n');
    return { noun: 'plan', blocks: [{ label: `Plan  ${count(plan.length, 'step')}`, body }], command: null };
  }
  return { noun: 'details', blocks: [{ label: 'Details', body: leafRows('', args).join('\n') }], command: null };
}

// ───────────────────────────────────────────────────────────────────
// 4. THE CHANNEL
// ───────────────────────────────────────────────────────────────────

/** Whether one message of the channel carries the whole text, counted the way its sender cuts. */
function fits(text: string, channel: ChannelName): boolean {
  const { chunkLimit, chunkUnit } = CHANNEL_DESCRIPTORS[channel];
  if (channel === 'slack') {
    // Slack counts the text after these three signs became entities.
    const sent = text.replace(/&/g, '&amp;').replace(/[<>]/g, '&lt;');
    return [...sent].length <= SLACK_APPROVAL_CHARS;
  }
  const size = chunkUnit === 'utf8-bytes' ? Buffer.byteLength(text, 'utf8') : [...text].length;
  return size <= (channel === 'email' ? chunkLimit - EMAIL_FOOTER_CHARS : chunkLimit);
}

/** Put a text the app would read as markup in a code block. A run of backticks could close the block, so it is drawn by name. */
function literal(text: string, channel: ChannelName): string {
  if (MARKUP[channel] !== 'fence' || !MARKUP_SIGNS.test(text)) return text;
  return `\`\`\`\n${text.replace(/`{3,}/g, (run) => '<U+0060>'.repeat(run.length))}\n\`\`\``;
}

// ───────────────────────────────────────────────────────────────────
// 5. THE LINES
// ───────────────────────────────────────────────────────────────────

function headLine(botId: string, kind: ActionKind | null, noun: DrawnAction['noun'] | null): string {
  if (noun === 'plan') return `${botId} has a plan`;
  const wants = kind === null ? undefined : WANTS[kind];
  return wants === undefined ? `${botId} asks` : `${botId} wants to ${wants}`;
}

function clashLine(clash: ApprovalClash): string {
  const command = clash.command === null ? undefined : NOUNS[clash.command];
  const said = clash.question === null ? undefined : WANTS[clash.question];
  const asked = clash.question === null ? undefined : NOUNS[clash.question];
  if (clash.row === 'not-shown' && asked !== undefined) return `The command does not show ${asked}.`;
  if (clash.row === 'unsaid' && command !== undefined) return `This is ${command}. The question does not say so.`;
  if (command !== undefined && said !== undefined) return `This is ${clash.row === 'also' ? 'also ' : ''}${command}. The question says ${said}.`;
  // A clash without its kinds is still a clash, so it never goes unsaid.
  return 'The command does not match the question.';
}

/** The line about the changed tree, or null when the run changed nothing. */
function changeLine(change: ApprovalChange, botId: string): string | null {
  switch (change.state) {
    case 'read': {
      const files = (change.folders ?? []).reduce((sum, row) => sum + row.new + row.changed + row.deleted, change.files.length);
      return files === 0 ? null : `It also changed ${count(files, 'file')}.`;
    }
    case 'too-large':
      return 'It also changed more than 200 files.';
    case 'not-measured':
      return `${botId} works in your checkout. Its changes are not measured.`;
    default:
      // A state this version does not know shows no change, so it opens no yes either.
      return 'The change could not be read.';
  }
}

/** Parse the action. Undefined means the text is not whole JSON any more. */
function parseAction(action: string): unknown {
  try {
    return JSON.parse(action) as unknown;
  } catch {
    return undefined;
  }
}

// ───────────────────────────────────────────────────────────────────
// 6. THE MESSAGE
// ───────────────────────────────────────────────────────────────────

/**
 * Write the message that asks for an approval in one chat, and say whether a
 * yes from that chat may count.
 *
 * YES is offered only when this one message shows the whole question and the
 * whole action and nothing else waits to be seen. In every other case the
 * message names the reason and offers NO alone. The bot's own replies never
 * stand in it. The check of a returning yes calls this again with the same
 * question and channel and takes the yes only when `noYes` is null.
 *
 * @param question - The approval, from the stored item and the evidence of its run.
 * @param channel - The channel the message goes to, which sets its limit and its markup.
 * @returns The text of the one message, its choices and why YES is missing.
 */
export function approvalText(question: ApprovalQuestion, channel: ChannelName): ApprovalText {
  const { botId } = question;
  const isShown = question.action !== null && question.action.trim() !== '' && question.action !== '{}';
  const args = isShown ? parseAction(question.action as string) : undefined;
  const drawn = args === undefined ? null : drawAction(args);
  const noun = drawn?.noun ?? 'command';

  const head = headLine(botId, question.kindShown, drawn?.noun ?? null);
  const asked = shownRow(question.asked);
  const clash = question.clash === null ? [] : [clashLine(question.clash)];
  const isOdd = [drawn?.command ?? '', ...receiverTexts(args)].some((text) => [...text].some((char) => LOOKALIKE.test(char) || (char > '\u007F' && /^[a-z]$/i.test(char.normalize('NFKC')))));
  const underAction = [...clash, ...(isOdd ? ['Some letters here only look like a to z.'] : [])];
  const action = drawn === null
    ? [`${botId} did not show what it will run.`]
    : drawn.blocks.flatMap(({ label, body }, index) => [...(index === 0 ? [] : ['']), label, literal(body, channel)]);

  const numbersOnly = NUMBERED_ANSWERS_ONLY[channel] === true;
  const yesNo = numbersOnly ? 'Answer 1 for YES or 2 for NO.' : 'Answer YES or NO.';
  const noAlone = `Open the app to say yes. Answer ${numbersOnly ? '1' : 'NO'} to refuse.`;

  const noYes = (reason: NoYesReason, line: string, withAction: boolean): ApprovalText => {
    const build = (words: string): string =>
      [head, literal(words, channel), '', ...(withAction ? [...action, ...underAction, ''] : clash), line, noAlone].join('\n');
    if (fits(build(asked), channel)) return { text: build(asked), choices: ['NO'], noYes: reason };
    if (withAction) return tooLong();
    // Only a no can be given here, so the question may lose its end. The message must stay one, or the reason goes out alone.
    let points = [...asked];
    while (points.length > 0 && !fits(build(`${points.join('')}…`), channel)) points = points.slice(0, Math.floor(points.length * 0.9));
    return { text: build(`${points.join('')}…`), choices: ['NO'], noYes: reason };
  };
  const tooLong = (): ApprovalText => {
    // Without an action, or when the question fills the message alone, the question is what is too long.
    const isQuestion = drawn === null || !fits([head, literal(asked, channel), '', yesNo].join('\n'), channel);
    const what = isQuestion ? 'question is' : noun === 'details' ? 'details are' : `${noun} is`;
    return noYes('too-long', `The ${what} too long for this chat.`, false);
  };

  if (isShown && drawn === null) return noYes('cut', 'Part of the command is missing.', false);
  if (question.masked || (question.action?.search(REDACTED) ?? -1) !== -1) return noYes('masked', `Part of the ${noun} is hidden.`, false);
  if (TITLE_ONLY[channel] === true) return noYes('not-drawn', `This chat does not show the ${drawn === null ? 'question' : noun}.`, false);
  if (MARKUP[channel] === 'none') {
    const hidden = drawn !== null && action.some((text) => MARKUP_SIGNS.test(text)) ? noun : MARKUP_SIGNS.test(asked) ? 'question' : null;
    if (hidden !== null) return noYes('not-drawn', `This chat cannot show every sign of the ${hidden}.`, false);
  }
  if (question.asks !== 'approval') return noYes('older', 'An older version asked this.', true);
  const changed = question.change === null ? null : changeLine(question.change, botId);
  if (changed !== null) return noYes('change', changed, true);

  const whole = [head, literal(asked, channel), '', ...action, ...underAction, '', yesNo].join('\n');
  return fits(whole, channel) ? { text: whole, choices: ['YES', 'NO'], noYes: null } : tooLong();
}
