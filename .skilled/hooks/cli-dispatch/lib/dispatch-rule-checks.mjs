// ───────────────────────────────────────────────────────────────────
// MODULE: Dispatch Hard-Rule Engine
// ───────────────────────────────────────────────────────────────────
// Dependency-free dispatch hard-rule engine.
//
// Reads the `hard-rules.json` sidecar beside a dispatch skill's SKILL.md and evaluates each rule
// against a composed shell command BEFORE it is spawned. Used by the PreToolUse preflight hook
// (manual/ad-hoc dispatch) and available to the fan-out in-process guard.
// No external deps and no daemon: the enforcement path must survive even when the advisor is
// down, so the rules live in plain JSON a built-in parse reads without a YAML dependency.
// ───────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { resolveOpencodeVersionSync, SUPPORTED_FAMILIES } from './opencode-version.mjs';
import {
  resolveDispatchCommands,
  resolveDispatchPackets,
  VIBE_SESSION_FREE_FLAGS,
  VIBE_SESSION_FREE_SUBCOMMANDS,
} from './dispatch-audit.mjs';
import {
  PROCESS_ENV_DUMP_GUARD,
  PROCESS_ENV_DUMP_RULE_ID,
  processEnvDumpMessage,
  processEnvDumpTarget,
} from './process-env-dump.mjs';
import { HEAVY_RUN_GUARD, HEAVY_RUN_RULE_ID, heavyRunMessage, heavyRunTarget } from './heavy-run-required.mjs';
import {
  PROCESS_KILL_PATTERN_GUARD,
  PROCESS_KILL_PATTERN_RULE_ID,
  processKillPatternMessage,
  processKillPatternTarget,
} from './process-kill-pattern.mjs';
import { isHookEnabled } from '../../shared/hook-flags.mjs';

// ─────────────────────────────────────────────────────────────────────────────
// 2. RULE LOADING
// ─────────────────────────────────────────────────────────────────────────────

const HARD_RULES_FILENAME = 'hard-rules.json';
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
// A shell variable or command substitution cannot be resolved from command text, so a rule that
// needs the value it names refuses it rather than guessing.
const UNEXPANDED_SHELL_VALUE = /(?:\$(?:[A-Za-z_][A-Za-z0-9_]*|\{[^}]*\}|\()|`)/;
// The version probe runs the binary these capture, so they name only what can be OpenCode: the
// bare name, a path ending in it, or OPENCODE_BIN. A numbered launcher is not probed; with no
// version the engine holds it to every rule at its declared severity.
const QUOTED_OPENCODE_RUN_BINARY = /(?:^|[\s;&|])["']((?:[^"']*[\\/])?opencode)["']\s+run\b/;
const OPENCODE_RUN_BINARY = /(?:^|[\s;&|'" ])((?:[^\s"';&|]*[\\/])?opencode|\$OPENCODE_BIN|\$\{OPENCODE_BIN\})["']?\s+run\b/;
const UNRESOLVED_FAMILIES = Object.freeze(['unknown']);

/** Read the sibling sidecar beside a SKILL.md; [] on any read, parse or shape error (fail-open). */
export function readHardRules(skillMdPath) {
  try {
    if (typeof skillMdPath !== 'string' || path.basename(skillMdPath) !== 'SKILL.md') return [];
    const parsed = JSON.parse(fs.readFileSync(path.join(path.dirname(skillMdPath), HARD_RULES_FILENAME), 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((rule) => rule && typeof rule === 'object' && rule.id && rule.check);
  } catch {
    return [];
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. CHECK FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

// Each check is pure and returns true when the command SATISFIES the rule.
// A check returning false means the rule is VIOLATED and should be surfaced.

const STDIN_REDIRECT = /<\s*\/dev\/null|0<\s*\/dev\/null|<<-?\s*['"]?\w|<<</; // </dev/null, heredoc, herestring
// A pipe feeding a headless CLI (`... | opencode run`) closes inherited stdin for the run it
// feeds, not for the whole chain. The pipe is shell syntax around the dispatch, so it is read
// from the whole command, unquoted, with this global copy. The CLI-name prefix also matches
// commands that are not dispatches (`pi --version`), so a match counts only when the command
// it feeds is itself a headless dispatch: one pipe closes stdin for one run, so each run that
// closes no stdin of its own must be covered by one.
const PIPE_FED_DISPATCH = new RegExp(
  String.raw`\|\s*(?:[A-Z_]+=\S+\s+)*(?:opencode\d*\s+run|pi|claude|codex|`
    + String.raw`vibe|npx)\b`,
  'g',
);

// The shell deletes an unquoted backslash-newline before it reads the command, so a
// continuation can fall inside a CLI name or between `opencode` and `run`. A shape test on the
// raw text misses that dispatch, so the stdin check's gate and pipe count read the joined text. Only an odd run of
// backslashes continues a line; in an even run the last backslash is escaped.
function joinLineContinuations(command) {
  let result = '';
  let quote = null;
  for (let i = 0; i < command.length; i += 1) {
    const ch = command[i];
    if (quote) {
      result += ch;
      if (ch === quote && command[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; result += ch; continue; }
    if (ch === '\\' && command[i + 1] === '\n') {
      let run = 1;
      while (i - run >= 0 && command[i - run] === '\\') run += 1;
      if (run % 2 === 1) { i += 1; continue; }
    }
    result += ch;
  }
  return result;
}

// A prompt is an argument, not syntax: a quoted span is text the CLI receives, so a flag or
// redirect spelled inside one is not evidence the dispatch passes it. Blank the span contents
// and keep the quotes, leaving only the command's own argument structure. In ANSI-C `$'...'`
// a backslash escapes the next character, so only an unescaped quote ends the span.
// A quoted heredoc delimiter is syntax rather than prompt text -- `<<'EOF'` is exactly what
// the stdin rule looks for -- so a quoted word of any shape after `<<` or `<<-` survives.
function blankQuotedSpans(command) {
  let result = '';
  for (let index = 0; index < command.length; index += 1) {
    if (command[index] === '<') {
      const heredoc = /^<<-?\s*(?:'[^'\n]+'|"[^"\n]+")/.exec(command.slice(index));
      if (heredoc) {
        result += heredoc[0];
        index += heredoc[0].length - 1;
        continue;
      }
    }
    const character = command[index];
    if (character === '$' && command[index + 1] === "'") {
      let cursor = index + 2;
      let closed = false;
      while (cursor < command.length) {
        // ANSI-C quoting: a backslash escapes the next character, so `\'` stays inside.
        if (command[cursor] === '\\' && cursor + 1 < command.length) {
          cursor += 2;
          continue;
        }
        if (command[cursor] === "'") {
          closed = true;
          break;
        }
        cursor += 1;
      }
      if (!closed) {
        result += character;
        continue;
      }
      result += "''";
      index = cursor;
      continue;
    }
    if (character === "'") {
      const end = command.indexOf("'", index + 1);
      if (end === -1) {
        result += character;
        continue;
      }
      result += "''";
      index = end;
      continue;
    }
    if (character === '"') {
      let cursor = index + 1;
      let closed = false;
      while (cursor < command.length) {
        // A backslash-escaped quote inside a double-quoted span is part of the span.
        if (command[cursor] === '\\' && cursor + 1 < command.length) {
          cursor += 2;
          continue;
        }
        if (command[cursor] === '"') {
          closed = true;
          break;
        }
        cursor += 1;
      }
      if (!closed) {
        result += character;
        continue;
      }
      result += '""';
      index = cursor;
      continue;
    }
    result += character;
  }
  return result;
}

// The texts the stdin and model checks read: each resolved dispatch's own blanked arguments,
// in command order, so one dispatch's flag or redirect cannot answer for another. When
// nothing resolves the whole blanked command is the one text. Quotes are blanked either way,
// so a prompt cannot lend a check a flag or redirect the dispatch never passed.
function dispatchArgumentTexts(command) {
  const dispatches = resolveDispatchCommands(command);
  const texts = dispatches.length > 0
    ? dispatches.map((dispatch) => dispatch.text)
    : [command];
  return texts.map(blankQuotedSpans);
}

// Claude's print-mode shape, shared by the headless list below and the permission-mode check.
const CLAUDE_PRINT = /\bclaude\s+(?:[^|;&]*\s)?(?:-p|--print)\b/;

// Every headless CLI here inherits the parent terminal's stdin and can hang
// indefinitely with no output, which reads as a slow model rather than a deadlock.
// Seven packets declare the stdin rule, and the check once recognised only `opencode run`,
// so their rule never fired; these are the print-mode shapes each one documents.
const HEADLESS_DISPATCH_SHAPES = [
  /\bopencode\d*\s+run\b/,
  /\bpi\s+(?:[^|;&]*\s)?(?:-p|--print)\b/,
  CLAUDE_PRINT,
  /\bcodex\s+exec\b/,
  /\bvibe(?:-rs)?\s+(?:[^|;&]*\s)?(?:--prompt-file|--prompt|-p)\b/,
];

/** Split a resolved shell command into words while keeping quoted values together. */
function shellWords(command) {
  const words = [];
  let word = '';
  let quote = null;
  let escaped = false;
  let started = false;

  for (const character of command) {
    if (escaped) {
      word += character;
      escaped = false;
      started = true;
      continue;
    }
    if (quote === "'") {
      if (character === "'") quote = null;
      else word += character;
      continue;
    }
    if (quote === '"') {
      if (character === '"') quote = null;
      else if (character === '\\') escaped = true;
      else word += character;
      continue;
    }
    if (character === '\\') {
      escaped = true;
      started = true;
      continue;
    }
    if (character === "'" || character === '"') {
      quote = character;
      started = true;
      continue;
    }
    if (/\s/.test(character)) {
      if (started) words.push(word);
      word = '';
      started = false;
      continue;
    }
    word += character;
    started = true;
  }
  if (started) words.push(word);
  return words;
}

/** Remove shell redirections from the argument list the executable receives. */
function commandArguments(words, startIndex) {
  const args = [];
  for (let index = startIndex; index < words.length; index += 1) {
    const word = words[index];
    if (/^\d*(?:<<|>>|<|>)/.test(word) || ['<', '>', '<<', '>>', '<<<'].includes(word)) {
      if (!/[<>].+/.test(word)) index += 1;
      continue;
    }
    if (['|', '||', '&&', ';', '&'].includes(word)) break;
    args.push(word);
  }
  return args;
}

/** Read one home variable only from assignments before the executable, honoring env resets. */
function homePrefix(invocation, name) {
  let isSet = false;
  let value = '';
  let inEnv = false;
  const before = invocation.words.slice(0, invocation.commandIndex);
  const segmentStart = before.reduce((start, word, index) => (
    ['|', '||', '&&', ';', '&'].includes(word) ? index + 1 : start
  ), 0);
  const prefix = before.slice(segmentStart);

  for (let index = 0; index < prefix.length; index += 1) {
    const word = prefix[index];
    if (word === 'env') {
      inEnv = true;
      continue;
    }
    if (inEnv && (word === '-i' || word === '--ignore-environment')) {
      isSet = false;
      value = '';
      continue;
    }
    if (inEnv && (word === '-u' || word === '--unset')) {
      if (prefix[index + 1] === name) {
        isSet = false;
        value = '';
      }
      index += 1;
      continue;
    }
    if (inEnv && (word === `-u${name}` || word === `--unset=${name}`)) {
      isSet = false;
      value = '';
      continue;
    }
    if (word.startsWith(`${name}=`)) {
      isSet = true;
      value = word.slice(name.length + 1);
    }
  }
  return { isSet, value };
}

/** Read VIBE_HOME the same way, from the assignments on the dispatch's own command. */
function vibeHomePrefix(invocation) {
  return homePrefix(invocation, 'VIBE_HOME');
}

const VIBE_FILE_TOKEN_STORES = new Set(['file']);

/** True when a Vibe dispatch sets a token-store switch that would fork the shared sign-in. */
function setsPrivateVibeTokenStore(invocation) {
  const store = homePrefix(invocation, 'VIBE_TOKEN_STORE');
  if (store.isSet && (VIBE_FILE_TOKEN_STORES.has(store.value.trim().toLowerCase())
    || UNEXPANDED_SHELL_VALUE.test(store.value))) {
    return true;
  }
  const disableKeyring = homePrefix(invocation, 'VIBE_TEST_DISABLE_KEYRING');
  return disableKeyring.isSet
    && (disableKeyring.value.trim() === '1' || UNEXPANDED_SHELL_VALUE.test(disableKeyring.value));
}

// Vibe loads `.vibe/hooks.toml` from the home, not from the checkout, so a home that holds no
// rendered copy runs every tool with no guard. The renderer takes the home as its only
// positional argument and never reads an inherited VIBE_HOME, so the argument must repeat the
// value the run sets. A quoted span is one word, so a prompt that merely quotes the command
// cannot satisfy the rule.
const RENDER_HOME_HOOKS_SCRIPT = 'render-home-hooks.cjs';

/** Return the home argument of every `render-home-hooks.cjs` invocation in a word list. */
function renderHomeArguments(words) {
  const separators = new Set(['|', '||', '&&', ';', '&']);
  const homes = [];
  for (let index = 0; index < words.length; index += 1) {
    if (path.basename(words[index]) !== RENDER_HOME_HOOKS_SCRIPT) continue;
    const home = words[index + 1];
    if (!home || home.startsWith('-') || separators.has(home)) continue;
    const runner = path.basename(words[index - 1] || '');
    // A script path is a command only behind a runner or a command boundary; a path handed to
    // `echo` or `grep` is a mention of the render, not a render.
    const commandStart = index === 0 || separators.has(words[index - 1])
      || /(?:^|[^\\])(?:;|&&|\|\||\||&)$/.test(words[index - 1]);
    if (!['node', 'nodejs'].includes(runner) && !commandStart) continue;
    homes.push(home);
  }
  return homes;
}

const VIBE_SKILL = 'cli-mistral-vibe';
const VIBE_BINARIES = new Set(['vibe', 'vibe-rs', 'vibe-acp']);
// Mirrors the alias row in the cli-mistral-vibe providers reference.
export const VIBE_ROSTER_ALIASES = new Set(['deepseek-flash', 'mistral-5-flash']);
// `max` is every row's own level. An alias listed here may also run at the levels it names.
const VIBE_EXTRA_THINKING = new Map([['mistral-5-flash', new Set(['high'])]]);

/** Read one flag's value in either `--flag value` or `--flag=value` form. */
function vibeFlagValue(args, index, inlineValue) {
  if (inlineValue !== null) return { value: inlineValue, nextIndex: index };
  const next = args[index + 1];
  return next !== undefined && !next.startsWith('-')
    ? { value: next, nextIndex: index + 1 }
    : { value: '', nextIndex: index };
}

/** Parse one Vibe invocation: its binary, env prefix, arguments and print-mode flags. */
function parseVibeInvocation(text) {
  const words = shellWords(text);
  let commandIndex = 0;
  while (commandIndex < words.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[commandIndex])) {
    commandIndex += 1;
  }
  const binary = path.basename(words[commandIndex] || '');
  if (!VIBE_BINARIES.has(binary)) return null;

  // A command word named `__proto__` must not reach the object's prototype.
  const env = Object.create(null);
  for (let index = 0; index < commandIndex; index += 1) {
    const assignment = words[index];
    const equalsIndex = assignment.indexOf('=');
    env[assignment.slice(0, equalsIndex)] = assignment.slice(equalsIndex + 1);
  }

  const args = commandArguments(words, commandIndex + 1);
  if (VIBE_SESSION_FREE_SUBCOMMANDS.has(args[0])
    || args.some((argument) => VIBE_SESSION_FREE_FLAGS.has(argument))) return null;

  let hasPromptFlag = false;
  let promptFile = '';
  let model = '';
  let outputDir = '';
  let workdir = '';
  // Null means the flag is absent, so the model row's own thinking level stands.
  let thinking = null;

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    const equalsIndex = argument.indexOf('=');
    const optionName = equalsIndex === -1 ? argument : argument.slice(0, equalsIndex);
    const inlineValue = equalsIndex === -1 ? null : argument.slice(equalsIndex + 1);
    if (optionName === '-p' || optionName === '--prompt') {
      // The prompt value is optional: a bare `-p` reads it from stdin.
      hasPromptFlag = true;
      index = vibeFlagValue(args, index, inlineValue).nextIndex;
      continue;
    }
    if (optionName === '--prompt-file') {
      const read = vibeFlagValue(args, index, inlineValue);
      promptFile = read.value;
      index = read.nextIndex;
      continue;
    }
    if (optionName === '--model') {
      const read = vibeFlagValue(args, index, inlineValue);
      model = read.value;
      index = read.nextIndex;
      continue;
    }
    if (optionName === '--thinking') {
      const read = vibeFlagValue(args, index, inlineValue);
      thinking = read.value;
      index = read.nextIndex;
      continue;
    }
    if (optionName === '--output-dir') {
      const read = vibeFlagValue(args, index, inlineValue);
      outputDir = read.value;
      index = read.nextIndex;
      continue;
    }
    if (optionName === '--workdir') {
      const read = vibeFlagValue(args, index, inlineValue);
      workdir = read.value;
      index = read.nextIndex;
    }
  }

  return {
    text,
    words,
    commandIndex,
    binary,
    env,
    args,
    hasPromptFlag,
    promptFile,
    model,
    thinking,
    outputDir,
    workdir,
  };
}

/** Return each Vibe dispatch with its independently parsed flags. */
function vibeDispatches(command) {
  return resolveDispatchCommands(String(command || ''))
    .filter(({ entry }) => entry.skill === VIBE_SKILL)
    .map(({ text }) => parseVibeInvocation(text))
    .filter(Boolean);
}

/**
 * The directory a Vibe dispatch starts in: the last literal `cd` before its own segment, else
 * the caller's cwd. The resolver hands each check only the dispatch segment, so a `cd` before
 * the run is read from the full text. Returns null when a `cd` names a variable, which text
 * cannot resolve.
 */
function vibeWorkingDirectory(command, dispatch, context) {
  const raw = String(command || '');
  const segmentStart = raw.indexOf(dispatch.text);
  const before = shellWords(segmentStart === -1 ? '' : raw.slice(0, segmentStart));
  let directory = typeof context?.cwd === 'string' && context.cwd ? path.resolve(context.cwd) : null;
  for (let index = 0; index < before.length; index += 1) {
    // Only a `cd` in command position changes directory; `echo cd` merely prints the word.
    // The word splitter leaves a separator glued to the word before it (`W=1;`), so the
    // previous word counts as a boundary when it ends in one.
    const atCommandStart = index === 0 || /(?:^|[^\\])(?:;|&&|\|\||\||&)$/.test(before[index - 1]);
    if (!atCommandStart || before[index].replace(/^\(+/, '') !== 'cd') continue;
    const target = before[index + 1];
    if (!target || ['|', '||', '&&', ';', '&'].includes(target)) {
      directory = os.homedir();
      continue;
    }
    if (UNEXPANDED_SHELL_VALUE.test(target)) return null;
    // A relative `cd` with no caller cwd has no base to resolve against, so the folder is unknown.
    if (!directory && !path.isAbsolute(target)) return null;
    directory = path.resolve(directory || os.homedir(), target.replace(/^~(?=\/|$)/, os.homedir()));
  }
  return directory;
}

/**
 * The directory a Vibe run starts in: `--workdir` when given, else the `cd` before it, else the
 * caller's cwd. Returns null when neither the flag nor a `cd` names a path text can resolve.
 */
function vibeRunDirectory(command, dispatch, context) {
  const base = vibeWorkingDirectory(command, dispatch, context);
  const workdir = dispatch.workdir;
  if (!workdir) return base;
  // A variable or command substitution resolves only at run time; the dispatcher owns it.
  if (UNEXPANDED_SHELL_VALUE.test(workdir)) return null;
  const expanded = workdir.replace(/^~(?=\/|$)/, os.homedir());
  // A relative `--workdir` with no base to resolve against names no folder text can place.
  if (!base && !path.isAbsolute(expanded)) return null;
  return path.resolve(base || os.homedir(), expanded);
}

/** The checkout the rules protect: the caller's repoRoot, else the one holding this file. */
function contextRepoRoot(context) {
  return typeof context?.repoRoot === 'string' && context.repoRoot ? path.resolve(context.repoRoot) : REPO_ROOT;
}

/**
 * Replaces a leading `$REPO` or `${REPO}`, quoted or not, with the checkout root. A packet that
 * documents REPO defines it as the checkout, so a path built on it is the checkout and not an
 * unknown value.
 */
function expandRepoAlias(value, repoRoot) {
  const unquoted = String(value).replace(/^(["'])(.*)\1$/, '$2');
  const match = unquoted.match(/^\$(?:REPO|\{REPO\})(?=\/|$)/);
  return match ? repoRoot + unquoted.slice(match[0].length) : value;
}

/** Return true when target is equal to or inside parent. */
function isPathInside(parent, target) {
  const relative = path.relative(path.resolve(parent), path.resolve(target));
  return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

// Pi's headless shape, reused by the two pi-specific checks below.
const PI_PRINT = /\bpi\s+(?:[^|;&]*\s)?(?:-p|--print)\b/;

/**
 * Build a check that refuses a dispatch whose binary is absent from PATH.
 *
 * Fail-open by construction: it refuses only when PATH is readable AND the binary is
 * conclusively not on it. A missing PATH, an unreadable directory or any thrown error
 * resolves to a pass, because the cost of a false refusal is a blocked dispatch while
 * the cost of a false pass is the exec failure the caller would have seen anyway.
 *
 * @param {string} binary
 * @param {RegExp} shape - matches commands that actually invoke the binary
 * @returns {(cmd: string) => boolean}
 */
function binaryOnPathCheck(binary, shape) {
  return (cmd) => {
    if (!shape.test(cmd)) return true; // command does not invoke it → n/a
    const rawPath = process.env.PATH;
    if (!rawPath) return true; // nothing to resolve against → cannot refuse
    for (const dir of rawPath.split(path.delimiter)) {
      if (!dir) continue;
      try {
        fs.accessSync(path.join(dir, binary), fs.constants.X_OK);
        return true;
      } catch {
        // Not here, or not executable here. Keep looking.
      }
    }
    return false;
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. CHECK REGISTRY
// ─────────────────────────────────────────────────────────────────────────────

export const CHECKS = {
  // A headless dispatch must close/redirect stdin or it can inherit an open stdin
  // and hang at 0% CPU, emitting nothing at all.
  'stdin-redirect-required': (cmd) => {
    // The gate and the pipe count read the joined text, as the shell does. The dispatch
    // texts below stay on the resolver, which joins continuations only after it strips heredoc
    // bodies, so a body line ending in a backslash never merges with its delimiter.
    const joined = joinLineContinuations(cmd);
    if (!HEADLESS_DISPATCH_SHAPES.some((shape) => shape.test(joined))) return true; // not a dispatch shape → n/a
    // The pipe count is the budget of runs whose stdin the shell closes for them; it is counted
    // on the whole blanked command because the pipe is syntax around the dispatch, not part of it.
    // Only a pipe whose fed command is itself a headless dispatch closes stdin: `| pi --version`
    // matches the pipe pattern but leaves the later `opencode run`'s inherited stdin open.
    const blanked = blankQuotedSpans(joined);
    const pipeFed = [...blanked.matchAll(PIPE_FED_DISPATCH)].filter((match) => {
      const fed = blanked.slice(match.index + 1).match(/^[^;|&\n]*/)[0];
      return HEADLESS_DISPATCH_SHAPES.some((shape) => shape.test(fed));
    }).length;
    // Every dispatch answers for its own stdin: a redirect on one run cannot close stdin on
    // a later run that has none. When no resolved text carries a headless shape, the whole
    // command is the one text, so a shape the resolver did not name is still checked.
    const texts = dispatchArgumentTexts(cmd);
    const headless = texts.filter((text) => HEADLESS_DISPATCH_SHAPES.some((shape) => shape.test(text)));
    const held = headless.length > 0 ? headless : [blankQuotedSpans(cmd)];
    const unclosed = held.filter((text) => !STDIN_REDIRECT.test(text));
    // One pipe can feed only one run, so more unclosed runs than pipes means at least one run
    // inherits an open stdin and can hang with no output.
    return unclosed.length <= pipeFed;
  },
  // Without an explicit model the run falls back to the configured default; when that
  // provider is out of quota the 429 retries forever and emits nothing, which looks
  // exactly like a deadlock.
  'explicit-model-required': (cmd) => {
    if (!/\bopencode\d*\s+run\b/.test(cmd)) return true; // not the dispatch shape → n/a
    // Every opencode run in the chain must name its own model: one run's -m cannot cover
    // a later run that falls back to the configured default.
    const texts = dispatchArgumentTexts(cmd);
    const runs = texts.filter((text) => /\bopencode\d*\s+run\b/.test(text));
    const held = runs.length > 0 ? runs : [blankQuotedSpans(cmd)];
    return held.every((text) => /(^|\s)(-m|--model)(\s|=)/.test(text));
  },
  'v2-slash-prompt-route': (cmd) => !/(?:["']|\s)\s*\/[a-z0-9]+:[a-z0-9-]+/i.test(cmd),
  // --share publishes nothing: OpenCode `run` has no such flag. A dispatch that passes it,
  // bare or as `--share=<value>`, still expects a share, so the advisory names the flag.
  'share-requires-confirmation': (cmd) => !/--share(?:\s|=|$)/.test(cmd),
  // The four availability rules below were declared with `severity: error` but had no
  // implementation, so they never refused anything. Each answers one question: does the
  // binary this command invokes actually resolve on PATH? Anything uncertain passes —
  // a guard that cannot see PATH must not invent a refusal.
  // Pi's startup network probes are not bounded by the dispatch timeout: a non-interactive
  // run without --offline hung past two minutes in the packet's own live probe, which reads
  // as a slow model rather than a stalled startup.
  'pi-offline-required': (cmd) => !PI_PRINT.test(cmd) || /(^|\s)--offline(\s|$)/.test(cmd),
  // Pi resolves a bare model id against its own default provider, so an unqualified selector
  // silently runs a different provider's model instead of failing. The gateway needs the
  // two-segment `provider/model` form and 400s without it.
  'pi-provider-qualified-model': (cmd) => {
    if (!PI_PRINT.test(cmd)) return true;
    const model = cmd.match(/(?:^|\s)(?:-m|--model)(?:\s+|=)([^\s"']+)/);
    if (!model) return true; // absence is the availability/model rule's business, not this one
    return model[1].includes('/');
  },
  'command-v-codex-required': binaryOnPathCheck('codex', /\bcodex\s+/),
  'command-v-pi-required': binaryOnPathCheck('pi', /\bpi\s+/),
  // Non-interactive claude -p with a Bash-heavy prompt and no permission bypass can deadlock.
  'non-interactive-permission-mode-risk': (cmd) => {
    if (!CLAUDE_PRINT.test(cmd)) return true;
    return /--dangerously-skip-permissions|--permission-mode\s+bypassPermissions/.test(cmd);
  },
  // An unattended run has no terminal: a bare `vibe` is the interactive client and `vibe-acp`
  // a stdio agent, so neither returns a result. Only a prompt flag (a bare `-p` reads stdin)
  // or a prompt file selects print mode.
  'print-mode-only': (cmd) => {
    const dispatches = vibeDispatches(cmd);
    if (dispatches.length === 0) return true;
    return dispatches.every((dispatch) => (dispatch.binary === 'vibe' || dispatch.binary === 'vibe-rs')
      && (dispatch.hasPromptFlag || Boolean(dispatch.promptFile)));
  },
  // Vibe's stdout carries no exit code, so a run whose tool calls were denied still reads as a
  // clean run. The dispatcher reads the outcome from `DIR/export.json`, which exists only when
  // the dispatch names its own output folder, and a folder inside the checkout is not a result
  // the caller can discard with the working copy.
  'output-dir-required': (cmd, context) => {
    const dispatches = vibeDispatches(cmd);
    if (dispatches.length === 0) return true;
    const repoRoot = contextRepoRoot(context);
    return dispatches.every((dispatch) => {
      const value = dispatch.outputDir;
      if (!value) return false;
      // A variable or command substitution resolves only at run time; the dispatcher owns it.
      if (UNEXPANDED_SHELL_VALUE.test(value)) return true;
      const expanded = value.replace(/^~(?=\/|$)/, os.homedir());
      if (path.isAbsolute(expanded)) return !isPathInside(repoRoot, expanded);
      const workingDirectory = vibeWorkingDirectory(cmd, dispatch, context);
      // Without a known working directory a relative path cannot be placed, so it is accepted.
      if (!workingDirectory) return true;
      return !isPathInside(repoRoot, path.resolve(workingDirectory, expanded));
    });
  },
  // Vibe writes its logs, history and trust store into VIBE_HOME, so a dispatch without a
  // disposable home writes them into the operator's ~/.vibe or into the checkout.
  'isolated-vibe-home': (cmd, context) => {
    const dispatches = vibeDispatches(cmd);
    if (dispatches.length === 0) return true;
    const repoRoot = contextRepoRoot(context);
    const operatorHome = path.join(os.homedir(), '.vibe');
    return dispatches.every((dispatch) => {
      const { isSet, value: rawValue } = vibeHomePrefix(dispatch);
      if (!isSet || !rawValue) return false;
      const value = expandRepoAlias(rawValue, repoRoot);
      // The current directory, a command substitution and the operator's own home can each land
      // on the checkout or on ~/.vibe, so none of them counts as a disposable home.
      if (/\$\{?PWD\b|\$\(|`|^~|^\$\{?HOME\b/.test(value)) return false;
      // Any other variable resolves only at run time; the dispatcher owns making it disposable.
      if (UNEXPANDED_SHELL_VALUE.test(value)) return true;
      if (path.isAbsolute(value)) {
        return !isPathInside(repoRoot, value) && !isPathInside(operatorHome, value);
      }
      // A relative home resolves against the folder the run starts in, the same base
      // `output-dir-required` uses, so a `cd` before the run is honored instead of the caller's cwd.
      const workingDirectory = vibeWorkingDirectory(cmd, dispatch, context);
      // Without a known working directory a relative path cannot be placed, so it is accepted.
      if (!workingDirectory) return true;
      const home = path.resolve(workingDirectory, value);
      return !isPathInside(repoRoot, home) && !isPathInside(operatorHome, home);
    });
  },
  // Vibe loads `.vibe/hooks.toml` from the dispatch's home, so a home without a rendered
  // copy runs every tool with no guard and still exits 0. The render must be chained before
  // the run in the same command, and its argument must repeat the home the run sets.
  'rendered-home-hooks': (cmd) => {
    const dispatches = vibeDispatches(cmd);
    if (dispatches.length === 0) return true;
    const raw = String(cmd || '');
    return dispatches.every((dispatch) => {
      const { isSet, value } = vibeHomePrefix(dispatch);
      // An unset or empty home is `isolated-vibe-home`'s refusal; this rule proves only the
      // render that belongs to a home the dispatch names.
      if (!isSet || !value) return true;
      const start = raw.indexOf(dispatch.text);
      const before = shellWords(start === -1 ? raw : raw.slice(0, start));
      return renderHomeArguments(before).includes(value);
    });
  },
  // Vibe's project discovery reads the directory it starts in, and the checkout root holds the
  // root AGENTS.md and a dotenv file, so a run started there reads both.
  'no-repo-root-cwd': (cmd, context) => {
    const dispatches = vibeDispatches(cmd);
    if (dispatches.length === 0) return true;
    const repoRoot = contextRepoRoot(context);
    return dispatches.every((dispatch) => {
      const workingDirectory = vibeRunDirectory(cmd, dispatch, context);
      // A `cd` to a variable is the documented scratch-folder pattern; text cannot resolve it.
      if (!workingDirectory) return true;
      return workingDirectory !== repoRoot;
    });
  },
  // Mistral rotates refresh tokens. A run with its own token copy refreshes a forked grant
  // and revokes the shared keychain sign-in for every other run, so the switches that
  // select a private file store are refused and the run reads the shared keychain entry.
  'shared-keychain-sign-in': (cmd) => {
    const dispatches = vibeDispatches(cmd);
    if (dispatches.length === 0) return true;
    return dispatches.every((dispatch) => !setsPrivateVibeTokenStore(dispatch));
  },
  // Vibe resolves `--model` against a model row, and its built-in catalog keeps
  // rows selectable beside the one hand-written row, so a value outside the
  // roster runs a model the dispatch never approved. An unexpanded variable is refused for the
  // same reason: command text cannot prove which row it names. Every row runs at max
  // thinking, and `--thinking` overrides that, so a level is refused unless the roster
  // approves it for that alias.
  'vibe-closed-roster': (cmd) => {
    const dispatches = vibeDispatches(cmd);
    if (dispatches.length === 0) return true;
    return dispatches.every((dispatch) => VIBE_ROSTER_ALIASES.has(dispatch.model)
      && (dispatch.thinking === null || dispatch.thinking === 'max'
        || Boolean(VIBE_EXTRA_THINKING.get(dispatch.model)?.has(dispatch.thinking))));
  },
};

export const KNOWN_CHECKS = Object.keys(CHECKS);

// ─────────────────────────────────────────────────────────────────────────────
// 5. EVALUATION
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Evaluate a skill's hard rules against a command string. Those are the rules `readHardRules`
 * reads from the `hard-rules.json` sidecar beside the skill's SKILL.md.
 *
 * The optional third argument lets a caller supply its own check registry and a context object
 * describing state the command has not yet touched. Dispatch rules are answerable from the
 * command text alone, but rules about a *repository* are not: whether `git reset` is worth a
 * word depends entirely on whether the commit actually moves. Checks receive the context as a
 * second parameter, which the command-only checks above simply ignore. They also receive the
 * rule itself as a third parameter, so a declarative check can read its own data from the rule
 * (a pattern, for example) instead of every rule needing its own function.
 *
 * @param {string} command
 * @param {Array<object>} rules
 * @param {Object} [options]
 * @param {object} [options.checks] - Check registry override.
 * @param {object} [options.context] - State available to checks.
 * @param {'v2' | 'unknown'} [options.version] - Resolved OpenCode version.
 * @returns {Array<{id,severity,message,check,passed:boolean}>} only the VIOLATED rules.
 */
export function evaluate(command, rules, options = {}) {
  const registry = options.checks || CHECKS;
  const context = options.context;
  const hasVersion = [...SUPPORTED_FAMILIES, ...UNRESOLVED_FAMILIES].includes(options.version);
  const commandText = String(command || '');
  const opencodeRun = commandText.match(QUOTED_OPENCODE_RUN_BINARY)
    || commandText.match(OPENCODE_RUN_BINARY);
  const hasApplicability = rules.some((rule) =>
    rule && Object.prototype.hasOwnProperty.call(rule, 'appliesTo'));
  let version = hasVersion ? options.version : undefined;
  let filterByVersion = hasVersion;

  if (!filterByVersion && opencodeRun && hasApplicability) {
    version = resolveOpencodeVersionSync(opencodeRun[1]);
    filterByVersion = true;
  }

  const violations = [];
  for (const rule of rules) {
    const fn = registry[rule.check];
    if (!fn) continue; // unknown check → skip (the CI validator catches typos, not this hot path)
    const appliesTo = Array.isArray(rule.appliesTo) ? rule.appliesTo : SUPPORTED_FAMILIES;
    const appliesToAll = SUPPORTED_FAMILIES.every((family) => appliesTo.includes(family));
    // A binary that is not a supported family gets every rule, so an old install cannot slip
    // past the checks that guard every family.
    const unresolved = filterByVersion && UNRESOLVED_FAMILIES.includes(version);
    if (filterByVersion && !unresolved && !appliesTo.includes(version)) continue;
    let passed = true;
    try {
      passed = fn(String(command || ''), context, rule);
    } catch {
      passed = true; // a check that throws must never block a dispatch (fail-open)
    }
    if (!passed) {
      // A rule that declares itself blocking (`block` or the stronger `error`
      // the availability/self-invocation guards use) denies the dispatch;
      // everything else is advisory. A skill's own SKILL.md severity is the
      // source of truth here.
      const severity = unresolved && !appliesToAll
        ? 'warn'
        : rule.severity;
      const blocking = severity === 'block' || severity === 'error';
      violations.push({
        id: rule.id,
        severity: blocking ? 'block' : 'warn',
        message: rule.message || rule.id,
        check: rule.check,
        passed: false,
      });
    }
  }
  return violations;
}

/**
 * Evaluate every dispatch in a command chain against its own packet's hard rules.
 *
 * A chain such as `opencode run ... && pi -p ...` is two dispatches governed by two packets,
 * and reading only the first packet held the second executor to the wrong rule set: cli-opencode
 * declares nothing about `--offline`, so the pi half of that chain was never checked at all.
 * Each resolved dispatch is therefore measured against the rules beside the SKILL.md of the
 * packet that governs it, and a packet that declares no rules contributes nothing.
 *
 * @param {string} command - raw command text.
 * @param {string} skillsRoot - directory holding the `cli-*` packets.
 * @param {Object} [options] - forwarded to `evaluate` (checks, context, version).
 * Two more verdicts apply to every shell command, dispatch or not. A command that would print a
 * process environment is refused, because a key passed to a process sits in that listing. A kill
 * by pattern or shared name is refused, because it can stop processes of other sessions. They
 * carry the pseudo-skill names `env-dump-guard` and `process-kill-guard`, so each adapter that
 * denies on a `block` violation denies them with no change of its own.
 *
 * @returns {Array<{skill: string, violations: Array<object>}>} one item per packet with at
 *   least one violation, in command order, then the process-environment and process-kill
 *   verdicts when they apply; empty when nothing resolves or nothing is violated.
 */
export function evaluateDispatch(command, skillsRoot, options = {}) {
  const verdicts = [];
  for (const { skill, packetPath } of resolveDispatchPackets(command)) {
    const rules = readHardRules(path.join(skillsRoot, packetPath, 'SKILL.md'));
    if (rules.length === 0) continue; // packet declares nothing → nothing to enforce here
    const violations = evaluate(command, rules, options);
    if (violations.length > 0) verdicts.push({ skill, violations });
  }
  const dump = evaluateProcessEnvDump(command);
  if (dump) verdicts.push(dump);
  const kill = evaluateProcessKillPattern(command);
  if (kill) verdicts.push(kill);
  const heavy = evaluateHeavyRun(command);
  if (heavy) verdicts.push(heavy);
  return verdicts;
}

/**
 * The process-environment verdict for one shell command, or null. A throw counts as satisfied.
 * `evaluateDispatch` appends it for every adapter. An adapter that returns before it calls
 * `evaluateDispatch` on a command that is no dispatch calls this instead.
 * @param {string} command
 * @returns {{skill: string, violations: Array<object>}|null}
 */
export function evaluateProcessEnvDump(command) {
  let target = null;
  try {
    target = processEnvDumpTarget(String(command || ''));
  } catch {
    return null; // a check that throws must never block a command (fail-open)
  }
  if (!target) return null;
  return {
    skill: PROCESS_ENV_DUMP_GUARD,
    violations: [{
      id: PROCESS_ENV_DUMP_RULE_ID,
      severity: 'block',
      message: processEnvDumpMessage(target),
      check: 'processEnvDumpTarget',
      passed: false,
    }],
  };
}

/**
 * The process-kill verdict for one shell command, or null. A throw counts as satisfied. An
 * adapter that skips `evaluateDispatch` on a command that is no dispatch calls this instead.
 * @param {string} command
 * @returns {{skill: string, violations: Array<object>}|null}
 */
export function evaluateProcessKillPattern(command) {
  let target = null;
  try {
    target = processKillPatternTarget(String(command || ''));
  } catch {
    return null; // A check that throws must never block a command (fail-open)
  }
  if (!target) return null;
  return {
    skill: PROCESS_KILL_PATTERN_GUARD,
    violations: [{
      id: PROCESS_KILL_PATTERN_RULE_ID,
      severity: 'block',
      message: processKillPatternMessage(target),
      check: 'processKillPatternTarget',
      passed: false,
    }],
  };
}

/**
 * The machine-wide lock verdict for one shell command, or null. It is off until the operator sets
 * `SYSTEM_HEAVY_RUN_GUARD_ENABLED`. A throw counts as satisfied. An adapter that skips
 * `evaluateDispatch` on a command that is no dispatch calls this instead.
 * @param {string} command
 * @returns {{skill: string, violations: Array<object>}|null}
 */
export function evaluateHeavyRun(command) {
  let target = null;
  try {
    if (isHookEnabled('heavy-run-guard')) target = heavyRunTarget(String(command || ''));
  } catch {
    return null; // A check that throws must never block a command (fail-open)
  }
  if (!target) return null;
  return {
    skill: HEAVY_RUN_GUARD,
    violations: [{
      id: HEAVY_RUN_RULE_ID,
      severity: 'block',
      message: heavyRunMessage(target),
      check: 'heavyRunTarget',
      passed: false,
    }],
  };
}
