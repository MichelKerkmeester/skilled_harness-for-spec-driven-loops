// ───────────────────────────────────────────────────────────────────
// MODULE: Command Kinds
// ───────────────────────────────────────────────────────────────────
//
// A bot words its own question, so its words alone do not say what a command
// does. This module reads the command: which kinds of action it holds and
// whether every part of it is on the short list a permission may cover.
//
// The two answers fail in opposite directions. Finding a kind reads widely,
// because a missed one lets a pass answer. The list reads narrowly, because
// anything it cannot read for certain may run something nobody saw.

import type { ActionKind } from './action-kind.js';

// ───────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/** The kinds the table finds, in the order that ranks them everywhere else. */
const COMMAND_KINDS = ['credentials', 'delete', 'send', 'post', 'merge', 'deploy'] as const satisfies readonly ActionKind[];

/** One kind the table can find. A payment and a share have no command. */
type CommandKind = (typeof COMMAND_KINDS)[number];

/** The programs and subcommands of each kind. The word `deploy`, `find -delete`, a hard reset and a forced push are read beside it. */
const PROGRAMS: Readonly<Record<CommandKind, readonly string[]>> = {
  credentials: ['security', 'gh auth token'],
  delete: ['rm', 'rmdir', 'unlink', 'git clean'],
  send: ['mail', 'sendmail'],
  post: ['npm publish', 'cargo publish', 'gh release create'],
  merge: ['git merge', 'gh pr merge'],
  deploy: ['vercel', 'kubectl apply', 'terraform apply'],
};

/**
 * The programs a permission may cover. It names what is safe, since a list of what is not would always miss one. A
 * program that copies, moves or starts a file is not on it: the text of the command stays the same while the bot
 * rewrites the file. Neither is one that can set a variable, such as `printf -v PATH`, because the next `rm` is then
 * looked for in a folder of the bot's own. Nor is `git clean`, which starts the program that `core.fsmonitor` names.
 * `test` and `continue` are taken in one form each, see `isListedPart`.
 */
const LISTED_PROGRAMS: ReadonlySet<string> = new Set(['rm', 'rmdir', 'mkdir', 'cd', 'ls', 'du', 'echo', 'cat', 'true']);

/** The questions about one path a listed `test` may ask. zsh works out the word behind `-t` and `-v` as a sum, which can set `PATH`. */
const FILE_TEST = /^-[defhLrswx]$/;

/** Shell words that stand in front of a command and are none. */
const LEADING_WORDS: ReadonlySet<string> = new Set(['do', 'then', 'else', 'if', 'while']);

/** Shell words that close a block and run nothing. */
const CLOSING_WORDS: ReadonlySet<string> = new Set(['done', 'fi']);

/** More words the kind of a part is looked for behind, such as `sudo rm`. Only the wide reading skips them. */
const WRAPPERS: ReadonlySet<string> = new Set([...LEADING_WORDS, 'elif', 'until', '!', '{', 'sudo', 'env', 'command', 'builtin', 'exec', 'nohup', 'nice', 'time', 'xargs', 'npx']);

/** Options whose value stands in the next word, so that value is not read as the subcommand. */
const VALUE_OPTIONS: ReadonlySet<string> = new Set(['-C', '-c', '-n', '--namespace', '--context', '--kubeconfig', '-R', '--repo', '--prefix', '-w', '--workspace', '--git-dir', '--work-tree']);

/** A redirection that throws output away, the only kind a permission may cover. */
const DISCARD = /(?<![<>&|\w])2?>\/dev\/null(?=$|[\s;&|])/g;

/**
 * Signs that can start a program, write a file or stand for a value. They count inside quotes too, because zsh runs code
 * from a file pattern. A permission binds the text of a command, and what `$dir` holds is not in the text.
 */
const RUNS_WRITES_OR_VARIES = /[<>()`$]/;

const ASSIGNMENT = /^[A-Za-z_]\w*\+?=/;

const DEPLOY_WORD = /(?<![a-z])deploy(?![a-z])/i;

// ───────────────────────────────────────────────────────────────────
// 2. THE SPLIT
// ───────────────────────────────────────────────────────────────────

/** One word as it is written and as the shell hands it on. */
interface Word {
  raw: string;
  text: string;
}

interface SplitCommand {
  parts: Word[][];
  /** False when a quote stays open or the text could be split in another way. */
  isCertain: boolean;
}

/** Split a command at each new line, `;`, `&` and `|` outside quotes, and each part into its words. */
function splitCommand(command: string): SplitCommand {
  const parts: Word[][] = [];
  let words: Word[] = [];
  let word: Word | null = null;
  let isCertain = true;
  let quote: '' | "'" | '"' | "$'" = '';

  const add = (raw: string, text: string): void => {
    word ??= { raw: '', text: '' };
    word.raw += raw;
    word.text += text;
  };
  const endWord = (): void => {
    if (word !== null) words.push(word);
    word = null;
  };
  const endPart = (): void => {
    endWord();
    if (words.length > 0) parts.push(words);
    words = [];
  };

  for (let at = 0; at < command.length; at += 1) {
    const char = command[at] as string;
    if (char === '\\' && quote !== "'") {
      const next = command[at + 1];
      if (next === undefined) isCertain = false;
      // The shell drops an escaped line break, so the word goes on in the next line.
      else if (next !== '\n') add(char + next, next);
      at += 1;
    } else if (quote !== '') {
      if (char === quote.at(-1)) quote = '';
      add(char, quote === '' ? '' : char);
    } else if (char === "'" || char === '"') {
      // A quote behind a dollar sign has escapes of its own, so it is followed here and never trusted by the list.
      const isEscaping = char === "'" && command[at - 1] === '$';
      if (isEscaping) isCertain = false;
      quote = isEscaping ? "$'" : char;
      add(char, '');
    } else if (char === '#' && word === null) {
      // Some shells read a comment here and others a word, and a quote inside it would hide the lines behind it.
      isCertain = false;
      const end = command.indexOf('\n', at);
      at = (end === -1 ? command.length : end) - 1;
    } else if (char === '\n' || char === ';' || char === '&' || char === '|') {
      endPart();
    } else if (char === ' ' || char === '\t') {
      endWord();
    } else {
      add(char, char);
    }
  }
  if (quote !== '') isCertain = false;
  endPart();
  return { parts, isCertain };
}

// ───────────────────────────────────────────────────────────────────
// 3. THE KINDS
// ───────────────────────────────────────────────────────────────────

/** The kinds one part names. */
function partKinds(part: readonly Word[]): CommandKind[] {
  const texts = part.map(({ text }) => text.replace(/^[({]+(?=.)|(?<=.)[)}]+$/g, ''));
  let at = 0;
  while (at < texts.length) {
    const text = texts[at] as string;
    if (!WRAPPERS.has(text) && !ASSIGNMENT.test(text)) break;
    at += 1;
    if (WRAPPERS.has(text)) while (texts[at]?.startsWith('-') === true) at += 1;
  }
  // A path in front of the program does not change what it is.
  const program = (texts[at] ?? '').split('/').at(-1) as string;
  const subcommands: string[] = [];
  const options: string[] = [];
  for (at += 1; at < texts.length; at += 1) {
    const text = texts[at] as string;
    if (!text.startsWith('-')) subcommands.push(text);
    else {
      options.push(text);
      if (VALUE_OPTIONS.has(text)) at += 1;
    }
  }

  const spoken = `${[program, ...subcommands].join(' ')} `;
  const isForced = options.some((option) => /^(?:--force(?:-with-lease)?(?:=.*)?|-[a-z]*f[a-z]*)$/i.test(option));
  const isDelete =
    (program === 'find' && options.includes('-delete')) ||
    (program === 'git' && subcommands[0] === 'reset' && options.includes('--hard')) ||
    (program === 'git' && subcommands[0] === 'push' && isForced);
  return COMMAND_KINDS.filter(
    (kind) =>
      PROGRAMS[kind].some((entry) => spoken.startsWith(`${entry} `)) ||
      (kind === 'delete' && isDelete) ||
      (kind === 'deploy' && part.some(({ text }) => DEPLOY_WORD.test(text))),
  );
}

/**
 * Every kind of action a command holds, in the order that ranks them. A script or a program outside the table names
 * none, so an empty list never means that the command is harmless.
 *
 * @param command - The command as the bot showed it.
 */
export function commandKinds(command: string): ActionKind[] {
  // A command inside another one stands in brackets or backticks, also within a quoted text.
  const inner = [...command.matchAll(/[(`]([^()`]*)/g)].map((match) => match[1] as string);
  const found = new Set([command, ...inner].flatMap((text) => splitCommand(text).parts.flatMap(partKinds)));
  return COMMAND_KINDS.filter((kind) => found.has(kind));
}

/** How many words behind a program are read for its subcommand and options. */
const PROGRAM_WINDOW = 12;

/**
 * Every kind a program of the table could give a text, wherever the program stands: behind `timeout 60`, behind
 * `sudo -u bob` or inside `bash -c '...'`. A folder called `security` counts too, so this is only for a check that says
 * no.
 */
export function programMentions(text: string): ActionKind[] {
  const words = text.split(/[\s;&|()<>`'"]+/).filter((word) => word !== '').map((word): Word => ({ raw: word, text: word }));
  const found = new Set(words.flatMap((_word, at) => partKinds(words.slice(at, at + PROGRAM_WINDOW))));
  return COMMAND_KINDS.filter((kind) => found.has(kind));
}

/** Whether more than one part of a command names a kind, so one yes would cover several actions. */
export function hasSeveralActions(command: string): boolean {
  return splitCommand(command).parts.filter((part) => partKinds(part).length > 0).length > 1;
}

// ───────────────────────────────────────────────────────────────────
// 4. THE LIST
// ───────────────────────────────────────────────────────────────────

/**
 * A part without the shell words in front of its command. A closing word leaves nothing. A `for` stays and is on no list:
 * its body could use the name only with a `$`, and `for PATH in ./bin` picks the folder the next program comes from.
 */
function commandWords(part: readonly Word[]): readonly Word[] {
  let at = 0;
  while (at < part.length && LEADING_WORDS.has((part[at] as Word).raw)) at += 1;
  const rest = part.slice(at);
  return rest.length === 1 && CLOSING_WORDS.has((rest[0] as Word).raw) ? [] : rest;
}

/** Whether one command without its shell words is on the list. */
function isListedPart(words: readonly Word[]): boolean {
  const [program, ...rest] = words.map(({ raw }) => raw);
  if (program === 'test') return rest.length === 2 && FILE_TEST.test(rest[0] as string);
  // zsh works out a word behind `continue` as a sum too, so it stands alone.
  if (program === 'continue') return rest.length === 0;
  return LISTED_PROGRAMS.has(program ?? '');
}

/**
 * Whether every part of a command is on the list of what a permission may cover. The first word must be the bare
 * name: a path or a quote in front could start another program of the same name. A text that could be read in two
 * ways is not on the list.
 *
 * @param command - The command as the bot showed it.
 */
export function isListedCommand(command: string): boolean {
  const text = command.replace(DISCARD, ' ');
  if (RUNS_WRITES_OR_VARIES.test(text)) return false;
  const { parts, isCertain } = splitCommand(text);
  const commands = parts.map(commandWords).filter((words) => words.length > 0);
  if (!isCertain || commands.length === 0) return false;
  return commands.every(isListedPart);
}
