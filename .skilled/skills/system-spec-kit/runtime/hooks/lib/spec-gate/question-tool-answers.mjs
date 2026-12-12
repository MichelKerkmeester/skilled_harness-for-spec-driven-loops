// ───────────────────────────────────────────────────────────────────
// MODULE: Spec Gate Question-Tool Answers
// ───────────────────────────────────────────────────────────────────
// A runtime's question tool (AskUserQuestion and its equivalents) returns the
// operator's choice as a tool result, never as a prompt, so the classify hook
// never sees it. Each runtime adapter that can observe that result hands it
// here: one reader per runtime turns its payload into question and answer
// pairs, and bindQuestionToolAnswers passes each pair to the core, which binds,
// rebinds or skips only when the question asks about the spec folder.
//
// Every reader returns an empty list for anything it does not recognise, so an
// unfamiliar payload binds nothing instead of guessing. Answer text keeps the
// operator's wording: the core reads a path or a skip out of it.

import { bindQuestionToolAnswer } from './spec-gate-core.mjs';

// ─────────────────────────────────────────────────────────────────────────────
// 1. SHARED HELPERS
// ─────────────────────────────────────────────────────────────────────────────

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

// Hosts hand some arguments and results over as JSON text and some as objects.
function objectOf(value) {
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return isObject(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  return isObject(value) ? value : null;
}

function questionsOf(input) {
  const parsed = objectOf(input);
  return Array.isArray(parsed?.questions) ? parsed.questions : [];
}

function textOf(value) {
  return typeof value === 'string' ? value : '';
}

// A multi-select answer arrives as a list; the core reads one string.
function joinedText(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.filter((item) => typeof item === 'string' && item).join(', ');
  return '';
}

// The header often carries the topic ("Spec folder") while the question
// itself does not, so the core sees both when it decides whether a question
// asks about the spec folder.
function pair(questionText, answerText, item) {
  const question = textOf(questionText);
  const answer = textOf(answerText).trim();
  const header = textOf(item?.header).trim();
  if (!question || !answer) return null;
  return { questionText: header ? `${header}: ${question}` : question, answerText: answer };
}

function compact(pairs) {
  return pairs.filter(Boolean);
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. RUNTIME READERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Claude `AskUserQuestion`: `tool_response.answers` maps each question's exact
 * text to the chosen label, or to the typed text for "Other".
 */
export function claudeQuestionAnswers(toolInput, toolResponse) {
  const response = objectOf(toolResponse);
  const input = objectOf(toolInput);
  const answers = isObject(response?.answers) ? response.answers : (isObject(input?.answers) ? input.answers : null);
  if (!answers) return [];
  const questions = questionsOf(input).length > 0 ? questionsOf(input) : questionsOf(response);
  return compact(questions.map((item) => {
    const question = textOf(item?.question);
    if (!question || !Object.hasOwn(answers, question)) return null;
    return pair(question, joinedText(answers[question]), item);
  }));
}

const CODEX_NONE_OPTION = 'None of the above';
const CODEX_USER_NOTE_PREFIX = 'user_note: ';

// A free-text answer arrives as the none row plus a `user_note: ` entry, so the
// note replaces the placeholder row.
function codexAnswerText(values) {
  if (!Array.isArray(values)) return '';
  const items = values.filter((value) => typeof value === 'string');
  if (!items.some((item) => item.startsWith(CODEX_USER_NOTE_PREFIX))) return items.join(', ');
  return items
    .filter((item) => item !== CODEX_NONE_OPTION)
    .map((item) => (item.startsWith(CODEX_USER_NOTE_PREFIX) ? item.slice(CODEX_USER_NOTE_PREFIX.length) : item))
    .join(', ');
}

/**
 * Codex `request_user_input`: answers are keyed by question id, as
 * `{ answers: { <id>: { answers: [<label>] } } }`, often as JSON text.
 */
export function codexQuestionAnswers(toolInput, toolResponse) {
  const answers = objectOf(toolResponse)?.answers;
  if (!isObject(answers)) return [];
  return compact(questionsOf(toolInput).map((item) => {
    const id = textOf(item?.id);
    if (!id || !Object.hasOwn(answers, id)) return null;
    return pair(item?.question, codexAnswerText(answers[id]?.answers), item);
  }));
}

const DEVIN_ANSWER_PREFIX = 'User answered your questions:';

function devinAnswerText(value) {
  if (!isObject(value) || value.skipped === true || !Array.isArray(value.selected)) return '';
  const custom = textOf(value.custom_text);
  return value.selected
    .filter((label) => typeof label === 'string' && label)
    .map((label) => (label === 'Other' && custom ? custom : label))
    .join(', ');
}

// The result text carries the answer map after a fixed first line; a refused
// call carries prose instead and yields nothing.
function devinAnswerMap(toolInput, toolResponse) {
  const output = textOf(objectOf(toolResponse)?.output);
  if (output.startsWith(DEVIN_ANSWER_PREFIX)) {
    const newline = output.indexOf('\n');
    const parsed = newline === -1 ? null : objectOf(output.slice(newline + 1));
    if (parsed) return parsed;
  }
  const inputAnswers = objectOf(toolInput)?.answers;
  return isObject(inputAnswers) ? inputAnswers : null;
}

/**
 * Devin `ask_user_question`: the answer map is keyed by question text, each
 * value `{ selected: [<label>], custom_text?, skipped }`.
 */
export function devinQuestionAnswers(toolInput, toolResponse) {
  const answers = devinAnswerMap(toolInput, toolResponse);
  if (!answers) return [];
  return compact(questionsOf(toolInput).map((item) => {
    const question = textOf(item?.question);
    if (!question || !Object.hasOwn(answers, question)) return null;
    return pair(question, devinAnswerText(answers[question]), item);
  }));
}

/**
 * OpenCode `question`: `output.metadata.answers` is one label list per
 * question, in the order asked.
 */
export function openCodeQuestionAnswers(args, metadataAnswers) {
  if (!Array.isArray(metadataAnswers)) return [];
  return compact(questionsOf(args).map((item, index) => pair(item?.question, joinedText(metadataAnswers[index]), item)));
}

/**
 * Pi `ask_user_question` (rpiv-ask-user-question) answers by question index
 * with a kind; Pi `question` (pi-plan-build) answers in the order asked with a
 * label list. A cancelled call carries no answer.
 */
export function piQuestionAnswers(toolName, toolInput, details) {
  if (!isObject(details) || details.cancelled === true || !Array.isArray(details.answers)) return [];
  const questions = questionsOf(toolInput);
  if (toolName === 'question') {
    return compact(details.answers.map((answer, index) => {
      const question = textOf(questions[index]?.question);
      if (!question || answer?.question !== question) return null;
      return pair(question, joinedText(answer?.answers), questions[index]);
    }));
  }
  if (toolName !== 'ask_user_question') return [];
  return compact(details.answers.map((answer) => {
    if (!Number.isInteger(answer?.questionIndex)) return null;
    const item = questions[answer.questionIndex];
    const question = item?.question;
    if (answer.kind === 'multi') return pair(question, joinedText(answer.selected), item);
    if (answer.kind === 'option' || answer.kind === 'custom') return pair(question, textOf(answer.answer), item);
    return null;
  }));
}

function dshAnswerText(answer) {
  const labels = Array.isArray(answer?.selected)
    ? answer.selected.filter((label) => typeof label === 'string' && label)
    : [];
  if (typeof answer?.custom === 'string' && answer.custom.trim()) labels.push(answer.custom);
  return labels.join(', ');
}

/**
 * DSH `ask_user_question`: answers are keyed by question id, as
 * `{ answers: [{ id, selected: [<label>], custom? }] }`; a timed question
 * reports `pending` until a later reply answers it.
 */
export function dshQuestionAnswers(args, value) {
  const result = objectOf(value);
  if (!result || result.pending === true || !Array.isArray(result.answers)) return [];
  const byId = new Map(questionsOf(args)
    .filter((item) => typeof item?.id === 'string')
    .map((item) => [item.id, item]));
  return compact(result.answers.map((answer) => pair(byId.get(answer?.id)?.question, dshAnswerText(answer), byId.get(answer?.id))));
}

/**
 * Vibe `ask_user_question`: `tool_output.answers` repeats each question's text
 * beside its answer; a dismissed widget sets `cancelled`.
 */
export function vibeQuestionAnswers(toolOutput) {
  const output = objectOf(toolOutput);
  if (!output || output.cancelled === true || !Array.isArray(output.answers)) return [];
  return compact(output.answers.map((item) => pair(item?.question, joinedText(item?.answer), item)));
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. BINDING
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Hand each question and answer pair to the core, in the order asked. The core
 * decides per pair, so a call that mixes a spec-folder question with others
 * binds from that one question only. Never throws.
 *
 * @param {Array<{ questionText: string, answerText: string }>} pairs
 * @param {{ sessionID?: string, projectDir?: string, env?: object }} session
 * @param {(request: object) => object} [bind] - The core binder; tests may pass a stand-in.
 * @returns {Array<object>} One core result per pair.
 */
export function bindQuestionToolAnswers(pairs, { sessionID, projectDir, env } = {}, bind = bindQuestionToolAnswer) {
  const results = [];
  for (const entry of Array.isArray(pairs) ? pairs : []) {
    try {
      results.push(bind({ questionText: entry.questionText, answerText: entry.answerText, sessionID, projectDir, env }));
    } catch {
      results.push({ accepted: false, status: null, resolvedPath: null, reason: 'internal' });
    }
  }
  return results;
}
