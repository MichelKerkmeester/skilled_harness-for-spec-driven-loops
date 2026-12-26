// ───────────────────────────────────────────────────────────────────
// MODULE: Question Kind
// ───────────────────────────────────────────────────────────────────
//
// A parked question either asks for approval of an action or asks for an
// answer. The runtime decides which once, when the bot asks, so the card, the
// answer and the next run never read it out of the words again. When in doubt
// it is an answer, because an answer approves nothing.

import { ACTION_KIND_FALLBACK, declaredKinds, grantKinds } from './action-kind.js';

// ───────────────────────────────────────────────────────────────────
// 1. TYPES & CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** What a parked question may ask for. */
export const QUESTION_ASKS = ['approval', 'answer'] as const;

/** Whether a question asks for approval of an action or for an answer that approves nothing. */
export type QuestionAsks = (typeof QUESTION_ASKS)[number];

/** A question as the bot asked it, with what stands beside it. */
export interface AskedQuestion {
  question: string;
  options: readonly string[] | null;
  /** The canonical text of the action the bot showed, null when it showed none. */
  action: string | null;
}

/** A declaration token, taken out so a question behind it is read from its first word. */
const DECLARATION = /\[ACTION:[^\[\]\r\n]*\]/gi;

/** A question that opens with one of these words wants a name, a place, a time or a reason. */
const QUESTION_WORD = /^\W*(?:(?:in|on|to|at|for)\s+)?(?:which|what|who(?:m|se)?|when|where|why|how)\b/i;

/** A choice inside the question, which no yes can settle. */
const CHOICE = /\bor\b/i;

/** Listed words that are as often a thing as a deed, as in `the commit message`, so they alone ask for no approval. */
const WEAK_WORDS = /(?<![a-z])(?:checkout|message|comment|invoice|archive|permissions?)(?![a-z])/gi;

/** The mark the output scan leaves in place of a stored secret. */
const MASKED = /\[redacted: /;

// ───────────────────────────────────────────────────────────────────
// 2. THE RULE
// ───────────────────────────────────────────────────────────────────

/** Whether the words want more than a yes or a no. */
export function wantsWords(question: string): boolean {
  const text = question.replace(DECLARATION, ' ');
  return QUESTION_WORD.test(text) || CHOICE.test(text);
}

/** Whether the question names or declares a kind of action in words that leave no second reading. */
function namesAction(question: string): boolean {
  return grantKinds(question.replace(WEAK_WORDS, ' ')).length > 0 || declaredKinds(question).some((kind) => kind !== ACTION_KIND_FALLBACK);
}

/**
 * Decide what a question asks for. The first rule that fits wins: a shown action is an approval whatever else stands
 * there, then replies, a question word and a choice each make it an answer, then a named action makes it an approval.
 */
export function asksOf(asked: AskedQuestion): QuestionAsks {
  if (asked.action !== null) return 'approval';
  if (asked.options !== null && asked.options.length > 0) return 'answer';
  if (wantsWords(asked.question)) return 'answer';
  return namesAction(asked.question) ? 'approval' : 'answer';
}

/**
 * What every question of a parsed block list asks for, one verdict per block in print order.
 * A block verdict is the verdict of `asksOf` for that block alone, so a caller can refuse a whole batch when any verdict is an approval.
 *
 * @param askedList - The parsed blocks as asked questions with their shown actions already resolved.
 * @returns The verdict of each block, in the order the blocks were given.
 */
export function asksOfList(askedList: readonly AskedQuestion[]): QuestionAsks[] {
  return askedList.map((asked) => asksOf(asked));
}

/**
 * Whether a plain yes settles the question. Nobody can say yes to `Which channel should I use?`, so what answers with
 * a fixed yes leaves such a question to a person.
 */
export function takesYes(asked: AskedQuestion): boolean {
  if (asksOf(asked) === 'approval') return true;
  return (asked.options === null || asked.options.length === 0) && !wantsWords(asked.question);
}

/** Whether an action holds a stretch the scan took out, so nobody can read all of it. */
export function isMaskedAction(action: string): boolean {
  return MASKED.test(action);
}
