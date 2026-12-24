// ───────────────────────────────────────────────────────────────────
// MODULE: Process Kill Pattern Rule
// ───────────────────────────────────────────────────────────────────
// Dependency-free check that a shell command would kill processes it did not start.
//
// A kill by pattern reaches every process whose name or command line holds the text. macOS also
// reads an option after the pattern as a second pattern, so `pkill -f "build" -n` signals every
// process with `-n` in its command line. One such command closed every terminal of an operator.
// A pid stored at the start of a process names that process only.
//
// The rule reads command text and runs nothing. It applies to every shell command, not just a
// dispatch. The shell parser follows the one in `process-env-dump.mjs`, which does not export it.
// This copy also keeps which commands a pipe joins and which words hold a substitution, because
// `pgrep x | xargs kill` and `kill $(pgrep x)` can only be judged with both.
// ───────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// 1. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

/** Stands in for a skill name in a verdict, since this rule belongs to no skill. */
export const PROCESS_KILL_PATTERN_GUARD = 'process-kill-guard';
export const PROCESS_KILL_PATTERN_RULE_ID = 'process-kill-pattern';

export const MAX_SHELL_NESTING = 4;

// Programs that many sessions run at once, or that hold every terminal, so killing one by name
// stops them all.
const SHARED_NAMES = [
  'node', 'bun', 'deno', 'python', 'python3', 'zsh', 'bash', 'sh', 'login', 'tmux',
  'claude', 'codex', 'opencode', 'vibe', 'pi', 'orca',
  'terminal', 'iterm2', 'ghostty', 'wezterm', 'alacritty', 'kitty',
];

// Words that run the next word as the program, so `sudo pkill` is judged as `pkill`.
const PASS_THROUGH = new Set([
  'sudo', 'command', 'builtin', 'exec', 'nohup', 'time', 'env', 'xargs', 'timeout', 'gtimeout', 'nice',
  'caffeinate', 'setsid',
]);
const TIMEOUT_OPTIONS = new Set(['-k', '-s', '--kill-after', '--signal']);
// Options of those wrappers that take the following word as their value.
const WRAPPER_VALUE_OPTIONS = {
  sudo: new Set(['-u', '-g', '-C', '-D', '-h', '-p', '-r', '-t', '-T', '-U', '--user', '--group', '--chdir']),
  env: new Set(['-u', '-C', '--unset', '--chdir']),
  xargs: new Set([
    '-I', '-J', '-R', '-n', '-P', '-L', '-d', '-E', '-s', '-a', '--arg-file', '--max-args', '--max-procs',
    '--delimiter',
  ]),
  time: new Set(['-f', '-o', '--format', '--output']),
  timeout: TIMEOUT_OPTIONS,
  gtimeout: TIMEOUT_OPTIONS,
  nice: new Set(['-n', '--adjustment']),
  caffeinate: new Set(['-t', '-w']),
};
const NO_OPTIONS = new Set();
const SHELL_KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{']);
// Words that close a compound command. A pipe after one still carries the output of its body.
const SHELL_CLOSERS = new Set(['}', 'done', 'fi', 'esac']);
export const SCRIPT_SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh', 'fish']);

const PKILL_VALUE_OPTIONS = new Set(['F', 'G', 'P', 'U', 'd', 'g', 't', 'u']);
const KILLALL_VALUE_OPTIONS = new Set(['c', 'n', 'o', 't', 'u', 'y', 'Z']);
const LONG_OPTIONS = {
  full: 'f', exact: 'x', inverse: 'v', parent: 'P', pgroup: 'g', pidfile: 'F', regexp: 'r', list: 'l', user: 'u',
  help: 'h', version: 'V',
};
const LONG_VALUE_OPTIONS = new Set([
  'signal', 'parent', 'pgroup', 'group', 'session', 'terminal', 'euid', 'uid', 'user', 'pidfile', 'older',
  'older-than', 'younger-than', 'delimiter', 'ns',
]);
// A signal is no option bundle: read as one, `-STOP` would hold a `-P` and swallow the next word.
const SIGNAL_OPTION = new RegExp('^-(?:\\d+|(?:SIG)?(?:HUP|INT|QUIT|ILL|TRAP|ABRT|EMT|FPE|KILL|BUS|SEGV|SYS|PIPE'
  + '|ALRM|TERM|URG|STOP|TSTP|CONT|CHLD|TTIN|TTOU|IO|XCPU|XFSZ|VTALRM|PROF|WINCH|INFO|USR1|USR2))$', 'i');
const ASSIGNMENT = /^([A-Za-z_]\w*)\+?=/;
const DECLARERS = new Set(['export', 'local', 'declare', 'typeset', 'readonly']);
const LIST_READERS = new Set(['read', 'mapfile', 'readarray']);
const TEXT_FILTERS = new Set(['grep', 'egrep', 'fgrep', 'rg']);
// An `awk` or `sed` that only picks a column selects nothing. One with a match does.
const FILTER_SCRIPT = /\/[^/]+\/|~|==\s*"|\b(?:index|match)\s*\(/;
const REDIRECTION = /^(?:\d*|&)(?:<<<|<<-?|<&|<>|<|>>|>&|>)(.*)$/s;
const HEREDOC_MARKER = /^<<-?\s*\\?(['"]?)([A-Za-z_][\w-]*)\1/;
const ANSI_ESCAPES = { n: '\n', t: '\t', r: '\r', e: '\x1b', a: '\x07', b: '\b', f: '\f', v: '\v' };
// A variable read, with the zsh flags of `${(f)P}` and `${=P}` stepped over.
const VARIABLE_READ = /\$\{?(?:\([^)]*\))?[=~^#!+]*([A-Za-z_]\w*)/g;

// ─────────────────────────────────────────────────────────────────────────────
// 2. SHELL PARSER
// ─────────────────────────────────────────────────────────────────────────────

/** The last segment of a path in lower case, since macOS finds `PKILL` as `pkill`. */
export function programName(word) {
  return word.split(/[\\/]/).pop().toLowerCase();
}

/**
 * The index that closes the span opened just before `start`. Quotes and nested substitutions
 * are stepped over, so a `)` inside a quoted pattern does not end the span.
 */
function closingIndex(text, start, closer) {
  for (let i = start; i < text.length; i += 1) {
    const c = text[i];
    if (c === '\\') i += 1;
    else if (c === closer) return i;
    else if (c === '(' && (closer === ')' || text[i - 1] === '$')) i = closingIndex(text, i + 1, ')');
    else if (closer === ')' && c === '"') i = closingIndex(text, i + 1, '"');
    else if (closer === ')' && c === "'") {
      const end = text.indexOf("'", i + 1);
      i = end < 0 ? text.length : end;
    }
  }
  return text.length;
}

/** The text of a `$'...'` word with its escapes read, and the index of its closing quote. */
function ansiQuoted(text, start) {
  let value = '';
  let i = start;
  for (; i < text.length && text[i] !== "'"; i += 1) {
    if (text[i] === '\\' && i + 1 < text.length) {
      i += 1;
      value += ANSI_ESCAPES[text[i]] ?? text[i];
    } else {
      value += text[i];
    }
  }
  return { value, end: i };
}

/** The substitution bodies inside a span the shell reads as one word, such as `${(f)"$(pgrep x)"}`. */
function innerBodies(span) {
  return parseCommands(span).flatMap((command) => command.words).flatMap((item) => item.bodies);
}

/**
 * Split a command line into simple commands. A word carries its text with quotes removed and
 * the bodies of the substitutions in it, which the shell runs as commands of their own. A
 * command carries whether a pipe feeds it.
 * @param {string} text
 * @returns {Array<{words: Array<{text: string, bodies: string[]}>, piped: boolean}>}
 */
export function parseCommands(text) {
  const commands = [];
  let words = [];
  let word = null;
  let quote = null;
  let piped = false;
  const add = (part) => {
    word = word ?? { text: '', bodies: [] };
    word.text += part;
  };
  const endWord = () => {
    if (word) words.push(word);
    word = null;
  };
  const endCommand = (separator) => {
    endWord();
    // A pipe still feeds the next command across a line break or an opening parenthesis.
    const isPipeOpen = !words.length && (separator === '\n' || separator === '(');
    if (words.length) commands.push({ words, piped });
    if (!isPipeOpen) piped = separator === '|';
    words = [];
  };
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    const next = text[i + 1];
    if (quote === "'") {
      if (c === "'") quote = null;
      else add(c);
    } else if (c === '\\' && next !== undefined) {
      i += 1;
      if (next !== '\n') add(next);
    } else if (!quote && c === '$' && next === "'") {
      // `$'a\nb'` reads its escapes, so `bash -c $'cd /tmp\npkill -f x'` runs two commands.
      const { value, end } = ansiQuoted(text, i + 2);
      add(value);
      i = end;
    } else if (c === '$' && next === '{') {
      const end = closingIndex(text, i + 2, '}');
      add(text.slice(i, end + 1));
      word.bodies.push(...innerBodies(text.slice(i + 2, end)));
      i = end;
    } else if (!quote && !word && c === '[' && next === '[' && /\s/.test(text[i + 2] ?? '')) {
      // The `(` and `|` of `[[ $c =~ (a|b) ]]` belong to a pattern and split no command.
      const close = text.indexOf(']]', i + 2);
      const end = close < 0 ? text.length : close + 1;
      add(text.slice(i, end + 1));
      word.bodies.push(...innerBodies(text.slice(i + 2, end - 1)));
      i = end;
    } else if (c === '`' || (next === '(' && (c === '$' || (!quote && '<>'.includes(c))))) {
      const start = c === '`' ? i + 1 : i + 2;
      const end = closingIndex(text, start, c === '`' ? '`' : ')');
      add(text.slice(i, end + 1));
      word.bodies.push(text.slice(start, end));
      i = end;
    } else if (quote) {
      if (c === quote) quote = null;
      else add(c);
    } else if (c === "'" || c === '"') {
      quote = c;
      add('');
    } else if (c === '#' && !word) {
      // An apostrophe in a comment would otherwise open a quote and hide the next line.
      while (i + 1 < text.length && text[i + 1] !== '\n') i += 1;
    } else if (c === '(' && word && ASSIGNMENT.test(word.text) && word.text.endsWith('=')) {
      // The words of an array are data. Only the substitutions among them run.
      const end = closingIndex(text, i + 1, ')');
      add(text.slice(i, end + 1));
      word.bodies.push(...innerBodies(text.slice(i + 1, end)));
      i = end;
    } else if (c === '<' || c === '>') {
      if (word && !/^(?:\d*|&)[<>]*$/.test(word.text)) endWord();
      add(c);
    } else if (c === '&' && (next === '>' || /[<>]$/.test(word?.text ?? ''))) {
      // The `&` of `2>&1` and `&>file` belongs to a redirection and ends no command.
      if (next === '>') endWord();
      add(c);
    } else if ('|;&\n()'.includes(c)) {
      const isPair = (c === '|' && (next === '|' || next === '&')) || (c === '&' && next === '&');
      endCommand(c === '|' && next === '|' ? '||' : c);
      if (isPair) i += 1;
    } else if (/\s/.test(c)) {
      endWord();
    } else {
      add(c);
    }
  }
  endCommand('');
  return commands;
}

/** The index of the program a command runs, past assignments, keywords, wrappers and their options. */
function programIndex(words) {
  let index = 0;
  while (index < words.length) {
    const word = words[index];
    if (ASSIGNMENT.test(word) || SHELL_KEYWORDS.has(word)) {
      index += 1;
      continue;
    }
    const wrapper = programName(word);
    if (!PASS_THROUGH.has(wrapper)) break;
    const valueOptions = WRAPPER_VALUE_OPTIONS[wrapper] || NO_OPTIONS;
    index += 1;
    while (index < words.length && words[index].startsWith('-')) {
      const option = words[index];
      // `command -v pkill` looks a program up and runs nothing.
      if (wrapper === 'command' && /^-[A-Za-z]*[vV]/.test(option)) return words.length;
      index += valueOptions.has(option) ? 2 : 1;
      if (option === '--') break;
    }
    // The first word after the options of `timeout` is the duration.
    if (wrapper === 'timeout' || wrapper === 'gtimeout') index += 1;
  }
  return index;
}

/** The words with the string of `env -S "pkill -f x"` split into the words `env` runs. */
function withEnvStringSplit(words) {
  const start = words.findIndex((word) => programName(word) === 'env') + 1;
  for (let i = start; start && words[i]?.startsWith('-'); i += 1) {
    const option = words[i].match(/^(?:-[0iv]*S|--split-string=?)(.*)$/s);
    if (!option) continue;
    const string = option[1] || (words[i + 1] ?? '');
    return [...words.slice(0, i), ...string.trim().split(/\s+/), ...words.slice(i + (option[1] ? 1 : 2))];
  }
  return words;
}

/** Split a parsed command into its wrappers, its program and the arguments without redirections. */
export function readCommand(command) {
  const words = withEnvStringSplit(command.words.map((word) => word.text));
  const index = programIndex(words);
  const args = [];
  for (let i = index + 1; i < words.length; i += 1) {
    const redirect = words[i].match(REDIRECTION);
    if (!redirect) args.push(words[i]);
    else if (!redirect[1]) i += 1;
  }
  return { wrappers: words.slice(0, index).map(programName), program: programName(words[index] ?? ''), args };
}

/**
 * The text with every here-document body removed, unless a shell reads it. A body is data for
 * `cat` or `git commit`, so a rule text that names `pkill -f` in it is not a command.
 */
export function withoutHeredocBodies(text) {
  const lines = text.split('\n');
  const kept = [];
  // A quote can span lines, and a `<<` inside one opens no here-document.
  let quote = null;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    kept.push(line);
    const markers = [];
    for (let j = 0; j < line.length; j += 1) {
      const c = line[j];
      if (quote === "'") {
        if (c === "'") quote = null;
      } else if (c === '\\') {
        j += 1;
      } else if (quote) {
        if (c === quote.at(-1)) quote = null;
      } else if (c === '#' && (j === 0 || /[\s;&|(]/.test(line[j - 1]))) {
        break;
      } else if (c === "'" || c === '"') {
        quote = c;
      } else if (c === '$' && line[j + 1] === "'") {
        quote = "$'";
        j += 1;
      } else if (c === '<' && line[j + 1] === '<' && line[j - 1] !== '<') {
        const marker = line.slice(j).match(HEREDOC_MARKER);
        if (marker) markers.push({ index: j, word: marker[2] });
        j += marker ? marker[0].length - 1 : 2;
      }
    }
    for (const marker of markers) {
      const reader = parseCommands(line.slice(0, marker.index)).pop();
      if (reader && SCRIPT_SHELLS.has(readCommand(reader).program)) continue;
      while (i + 1 < lines.length && lines[i + 1].trim() !== marker.word) i += 1;
    }
  }
  return kept.join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. PROGRAM CHECKS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Read the option letters with their values, the patterns or names, the signal given before them
 * and whether an option follows the first of them. Only `killall` reads `-s` as its signal.
 */
function readMatcher(args, valueOptions, hasSignalS = false) {
  const flags = new Set();
  const values = new Map();
  const operands = [];
  let signal = null;
  let hasLateOption = false;
  const keep = (letter, value) => {
    if (value) values.set(letter, [...(values.get(letter) ?? []), value]);
  };
  for (let i = 0; i < args.length; i += 1) {
    const word = args[i];
    if (operands.length) {
      if (/^-./.test(word)) hasLateOption = true;
      else operands.push(word);
    } else if (word === '--') {
      if (i + 1 < args.length) operands.push(args[++i]);
    } else if (!/^-./.test(word)) {
      operands.push(word);
    } else if (word.startsWith('--')) {
      const [name, value] = word.slice(2).split('=');
      const letter = LONG_OPTIONS[name] ?? name;
      flags.add(letter);
      if (LONG_VALUE_OPTIONS.has(name)) {
        const given = value ?? args[++i];
        keep(letter, given);
        if (name === 'signal') signal = given;
      }
    } else if (SIGNAL_OPTION.test(word)) {
      signal = word.slice(1);
    } else {
      const letters = word.slice(1).replace(/^\d+/, '');
      for (let j = 0; j < letters.length; j += 1) {
        const letter = letters[j];
        const isLast = j === letters.length - 1;
        flags.add(letter);
        // On Linux `-s` takes a signal. On macOS it takes nothing, so the next word decides.
        if (letter === 's' && isLast && SIGNAL_OPTION.test(`-${args[i + 1]}`)) {
          i += 1;
          if (hasSignalS) signal = args[i];
        }
        if (valueOptions.has(letter)) {
          keep(letter, isLast ? args[i + 1] : letters.slice(j + 1));
          if (isLast) i += 1;
          break;
        }
      }
    }
  }
  return { flags, values, operands, signal, hasLateOption };
}

/** True for signal 0, which only asks whether a process is alive and stops none. */
function isAliveCheck(signal) {
  return /^0+$/.test(signal ?? '');
}

/** True when a process group list names groups by number or through a variable, as `kill $PID` does. */
function isGroupList(value) {
  return value.split(',').every((item) => /^[$`]/.test(item) || /^0*[1-9]\d*$/.test(item));
}

/** True when an option limits the match to the children of a pid, a process group or a pid file. */
function selectsNarrowly(flags, values) {
  const groups = values.get('g') ?? [];
  return flags.has('P') || values.has('F') || (groups.length > 0 && groups.every(isGroupList));
}

/** The shared program name a `pkill -x` pattern matches. The pattern is a regular expression. */
function sharedNameForPattern(pattern) {
  const bare = pattern.replace(/^-/, '');
  try {
    const expression = new RegExp(`^(?:${bare})$`, 'i');
    return SHARED_NAMES.find((name) => expression.test(name));
  } catch {
    return SHARED_NAMES.find((name) => name === bare.toLowerCase());
  }
}

function pkillProblem(args, isFedPids) {
  const { flags, values, operands, signal, hasLateOption } = readMatcher(args, PKILL_VALUE_OPTIONS);
  // `--help` and `--version` print and exit, and macOS refuses both, so neither signals anything.
  if (flags.has('h') || flags.has('V') || isAliveCheck(signal)) return null;
  if (hasLateOption) return 'pkill reads an option after the pattern as one more pattern';
  if (flags.has('f')) return 'pkill -f matches every command line that holds the text';
  if (flags.has('v')) return 'pkill -v signals every process that does not match';
  if (isFedPids) return 'pkill with pids from a search reaches every process that matches the pattern';
  if ((values.get('g') ?? []).some((value) => value.split(',').some((item) => /^0+$/.test(item)))) {
    return 'pkill -g 0 signals the whole process group of the shell that runs it';
  }
  if (!operands.length && selectsNarrowly(flags, values)) return null;
  if (!flags.has('x')) return 'pkill without -x matches parts of process names';
  const shared = operands.map(sharedNameForPattern).find(Boolean);
  return shared ? `pkill -x matches ${shared}, a program that many sessions run` : null;
}

function killallProblem(args) {
  const { flags, operands, signal, hasLateOption } = readMatcher(args, KILLALL_VALUE_OPTIONS, true);
  if (flags.has('l') || flags.has('h') || flags.has('V') || isAliveCheck(signal)) return null;
  if (hasLateOption) return 'killall reads an option after the name as one more name';
  if (flags.has('m') || flags.has('r')) return 'killall with -m or -r matches names by pattern';
  if (!operands.length && ['u', 't', 'c'].some((flag) => flags.has(flag))) {
    return 'killall without a name signals every process of the user or terminal';
  }
  const shared = operands.map((name) => programName(name).replace(/^-/, ''))
    .find((name) => SHARED_NAMES.includes(name));
  return shared ? `killall matches ${shared}, a program that many sessions run` : null;
}

function killProblem(args, wrappers, isFedPids) {
  if (args[0] === '-0' || (/^-[sn]$/.test(args[0] ?? '') && isAliveCheck(args[1]))) return null;
  if (isFedPids) return 'kill with pids from a search signals every process that matches the pattern';
  let rest = args;
  if (/^-[sn]$/.test(args[0] ?? '')) rest = args.slice(2);
  // `kill -1 123` sends signal 1 to one pid, and `xargs kill -1` reads its pids from the pipe.
  else if (SIGNAL_OPTION.test(args[0] ?? '') && (args.length > 1 || wrappers.includes('xargs'))) rest = args.slice(1);
  return rest.includes('-1') ? 'kill with pid -1 signals every process you own' : null;
}

/**
 * True when a command finds pids by pattern. `pgrep -P <pid>`, `pgrep -g <group>` and
 * `pgrep -F <file>` list the processes of one parent, group or pid file instead.
 */
function isPatternSearch({ program, args }) {
  if (program === 'pidof') return true;
  if (program !== 'pgrep') return false;
  const { flags, values, hasLateOption } = readMatcher(args, PKILL_VALUE_OPTIONS);
  return !selectsNarrowly(flags, values) || flags.has('f') || flags.has('v') || hasLateOption;
}

/** True when a command keeps the lines of its input that match a text. */
function isTextFilter({ program, args }) {
  return TEXT_FILTERS.has(program)
    || (['awk', 'gawk', 'sed'].includes(program) && args.some((word) => FILTER_SCRIPT.test(word)));
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. PID TRACKING
// ─────────────────────────────────────────────────────────────────────────────

/** True when a word holds pids from a pattern search, by substitution or through a tracked variable. */
function holdsSearch(word, tracked, depth = 0) {
  return [...word.text.matchAll(VARIABLE_READ)].some((match) => tracked.has(match[1]))
    || word.bodies.some((body) => searchesByPattern(body, tracked, depth));
}

/**
 * A reader that takes the commands of one line in order and answers whether the pipeline
 * carries pids from a pattern search after each. `ps` alone is no search until a filter picks
 * lines from it, and `ps -p <pid>` never is.
 */
function pipelineReader(tracked, depth) {
  let isSearch = false;
  let isProcessList = false;
  return (parsed, simple) => {
    if (!parsed.piped) {
      isSearch = false;
      isProcessList = false;
    }
    const { program, args } = simple;
    if (program === 'ps') isProcessList = !args.some((word) => /^(?:-p|--pid)/.test(word));
    const isEcho = program === 'echo' || program === 'printf';
    if (isPatternSearch(simple) || (isProcessList && isTextFilter(simple))
      || (isEcho && parsed.words.some((word) => holdsSearch(word, tracked, depth + 1)))) isSearch = true;
    return isSearch;
  };
}

/** True when a substitution body holds a pattern search at any depth. */
function searchesByPattern(body, tracked, depth = 0) {
  if (depth > MAX_SHELL_NESTING) return false;
  const readPipeline = pipelineReader(tracked, depth);
  return parseCommands(body).some((command) => readPipeline(command, readCommand(command))
    || command.words.some((word) => holdsSearch(word, tracked, depth + 1)));
}

/** Track or forget the variables a command sets, so a later `kill $PIDS` is judged by their source. */
function trackVariables(parsed, { program, args }, isFedBySearch, tracked) {
  const { words } = parsed;
  const mark = (name, isSearch) => (isSearch ? tracked.add(name) : tracked.delete(name));
  if (!program || DECLARERS.has(program)) {
    for (const word of words) {
      const name = word.text.match(ASSIGNMENT)?.[1];
      if (name) mark(name, holdsSearch(word, tracked));
    }
  } else if (program === 'for') {
    const at = words.findIndex((word) => word.text === 'for');
    if (words[at + 1]) mark(words[at + 1].text, words.slice(at + 2).some((word) => holdsSearch(word, tracked)));
  } else if (LIST_READERS.has(program)) {
    const isSearch = isFedBySearch || words.some((word) => holdsSearch(word, tracked));
    const names = args.filter((word) => /^[A-Za-z_]\w*$/.test(word));
    for (const name of names.length ? names : ['REPLY']) mark(name, isSearch);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. EVALUATION
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Why a shell command would kill processes by pattern or by a shared name, or null. A variable
 * counts only when the same command fills it from a search, since an unexplained one may hold a
 * pid the agent stored itself. A script file is not read.
 * @param {string} command
 * @param {number} [depth] - Nesting level of a substitution or `-c` script. Callers pass 0.
 * @param {Set<string>} [outer] - Variables the outer command filled from a search. Callers omit it.
 * @returns {string|null} The reason, for the refusal to open with.
 */
export function processKillPatternTarget(command, depth = 0, outer = new Set()) {
  if (typeof command !== 'string' || !command || depth > MAX_SHELL_NESTING) return null;
  const tracked = new Set(outer);
  const readPipeline = pipelineReader(tracked, depth);
  const commands = parseCommands(withoutHeredocBodies(command));
  // `done < <(pgrep x)` names the input of a loop after its body.
  const isLoopFedBySearch = commands.some(({ words }) => words[0].text === 'done'
    && words.some((word) => holdsSearch(word, tracked)));
  for (const parsed of commands) {
    for (const body of parsed.words.flatMap((word) => word.bodies)) {
      const hit = processKillPatternTarget(body, depth + 1, tracked);
      if (hit) return hit;
    }
    const first = parsed.words[0].text;
    if (SHELL_CLOSERS.has(first)) continue;
    const simple = readCommand(parsed);
    const { wrappers, program, args } = simple;
    const isFedBySearch = readPipeline(parsed, simple);
    const isLoopHead = first === 'while' || first === 'until';
    trackVariables(parsed, simple, isFedBySearch || (isLoopHead && isLoopFedBySearch), tracked);
    const isFedPids = (isFedBySearch && wrappers.includes('xargs'))
      || parsed.words.some((word) => holdsSearch(word, tracked));
    let hit = null;
    if (program === 'pkill') {
      hit = pkillProblem(args, isFedPids);
    } else if (program === 'killall') {
      hit = killallProblem(args);
    } else if (program === 'kill') {
      hit = killProblem(args, wrappers, isFedPids);
    } else if (program === 'trap') {
      // The first word that is no option is the command the shell runs on the signal.
      const action = args.find((word) => !word.startsWith('-'));
      if (action) hit = processKillPatternTarget(action, depth + 1, tracked);
    } else if (program === 'eval') {
      hit = processKillPatternTarget(args.join(' '), depth + 1, tracked);
    } else if (SCRIPT_SHELLS.has(program)) {
      const flag = args.findIndex((word) => /^-[A-Za-z]*c$/.test(word));
      if (flag >= 0) hit = processKillPatternTarget(args[flag + 1], depth + 1, tracked);
    }
    if (hit) return hit;
  }
  return null;
}

/**
 * The refusal text for one reason `processKillPatternTarget` gave.
 * @param {string} target
 * @returns {string}
 */
export function processKillPatternMessage(target) {
  return `${target}, so it can stop terminals and sessions you did not start. `
    + 'Store the pid when you start the process and run kill <pid>.';
}
