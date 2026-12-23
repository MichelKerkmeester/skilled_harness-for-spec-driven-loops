// ───────────────────────────────────────────────────────────────────
// MODULE: env-secret-guard Core (runtime-neutral policy)
// ───────────────────────────────────────────────────────────────────
// Keeps dotenv values out of the model's context. Decides whether a pending
// tool call reads or writes a dotenv file, and answers the three value-free
// questions an agent may ask instead: which keys exist, whether the syntax is
// valid, and a keyed HMAC fingerprint of one value. No function here returns a
// value or the pepper. Each adapter owns its own transport and output; this
// core writes neither stdout nor stderr.
'use strict';

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const CONCERN = 'env-secret-guard';
const PEPPER_ENV = 'ENV_SECRET_GUARD_PEPPER';
const ALLOWED_TEMPLATE = '.env.example';
const MAX_DOTENV_BYTES = 1024 * 1024;
const CLI_HINT = 'node .skilled/hooks/env-secret-guard/cli/env-secret.cjs keys|validate|fingerprint <file> [KEY]';

// Tool names are compared lower-cased, so one set covers Claude's `Read` and
// Pi's `read`. Every runtime's file reader, writer, patcher and grep is here.
const FILE_TOOLS = new Set([
  'read', 'view', 'read_file',
  'write', 'edit', 'multiedit', 'notebookedit', 'delete',
  'patch', 'apply_patch', 'apply-patch',
  'grep',
]);
// Pi registers `powershell` in place of `bash` on Windows.
const SHELL_TOOLS = new Set(['bash', 'exec', 'shell', 'powershell']);
// The file tools that change a file, as opposed to reading or searching one.
const WRITE_TOOLS = new Set([
  'write', 'edit', 'multiedit', 'notebookedit', 'delete', 'patch', 'apply_patch', 'apply-patch',
]);
const DISABLE_ENV = 'SYSTEM_ENV_SECRET_GUARD_DISABLED';
const MASTER_DISABLE_ENV = 'SYSTEM_HOOKS_DISABLED';
// The guard's own code. An agent that can rewrite it can switch it off.
const GUARD_FOLDER = /(?:^|[\\/])hooks[\\/]env-secret-guard(?:[\\/]|$)/;
// The value-free CLI the refusal names; it is the one script allowed to take a dotenv file.
const GUARD_CLI = /(?:^|[\\/])hooks[\\/]env-secret-guard[\\/]cli[\\/]env-secret\.cjs$/;
const EVENT_LOG = ['.skilled', 'skills', '.state', 'env-secret-guard.log'];
const MAX_EVENT_LOG_BYTES = 256 * 1024;
// Programs whose first plain argument is the search pattern, not a file.
const PATTERN_FIRST = new Set(['grep', 'egrep', 'fgrep', 'rg', 'ag', 'select-string']);
// Of those, the ones whose `-f FILE` reads patterns from a file. ag's `-f` follows symlinks instead.
const PATTERN_FILE = new Set(['grep', 'egrep', 'fgrep', 'rg']);

// A shell command is refused only when one of these programs is handed a
// dotenv file, or a redirection points at one. Running an app that loads its
// own .env (`node --env-file=.env app.js`, `docker compose up`) stays allowed,
// because the values then never pass through the agent's output.
const READ_VERBS = new Set([
  'cat', 'tac', 'less', 'more', 'head', 'tail', 'bat', 'batcat', 'nl', 'od', 'xxd', 'hexdump', 'strings',
  'grep', 'egrep', 'fgrep', 'rg', 'ag', 'awk', 'gawk', 'sed', 'cut', 'sort', 'uniq', 'paste', 'column',
  'diff', 'cmp', 'comm', 'base64', 'cp', 'mv', 'scp', 'rsync', 'tee', 'dd', 'jq', 'yq',
  'vi', 'vim', 'nvim', 'nano', 'emacs', 'open', 'code', 'truncate', 'rm', 'ln', 'link',
  // PowerShell's own readers. Its command names ignore case, so verbs are compared lower-cased.
  'get-content', 'gc', 'type', 'select-string', 'copy-item', 'set-content', 'add-content',
]);
// Words that run the next word as the program, so `sudo cat .env` is judged as `cat`.
const PASS_THROUGH = new Set(['sudo', 'command', 'builtin', 'exec', 'nohup', 'time', 'env', 'xargs']);
// Options of those wrappers that take the following word as their value, so
// `sudo -u root cat .env` skips `root` and still finds `cat`.
const WRAPPER_VALUE_OPTIONS = {
  sudo: new Set(['-u', '-g', '-C', '-D', '-h', '-p', '-r', '-t', '-T', '-U', '--user', '--group', '--chdir']),
  env: new Set(['-u', '-C', '--unset', '--chdir']),
  xargs: new Set([
    '-I', '-n', '-P', '-L', '-d', '-E', '-s', '-a', '--arg-file', '--max-args', '--max-procs', '--delimiter',
  ]),
  time: new Set(['-f', '-o', '--format', '--output']),
};
// xargs reads its arguments from the file these options name.
// Words that open a compound command. The program follows them, so
// `if [ -f .env ]; then cat .env; fi` runs `cat` after `then`.
const SHELL_KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{', '(']);
const XARGS_FILE_OPTIONS = new Set(['-a', '--arg-file']);
// Programs that start another program on this computer, written `NAME [options] [subcommand] [options] PROGRAM`.
// `subcommands` are the ones that start a program; without them the runner always does. `values` are the
// options that take the next word, `operands` counts plain words before the program and `script` names the
// options whose value is a command line. Package scripts (`npm run build`) name no program, and a container
// or a remote shell reads other files, so neither is here.
const UV_VALUES = new Set([
  '--extra', '--no-extra', '--group', '--no-group', '--only-group', '--env-file', '-w', '--with', '--with-editable',
  '--with-requirements', '--package', '--index', '--default-index', '-i', '--index-url', '--extra-index-url', '-f',
  '--find-links', '--index-strategy', '--keyring-provider', '-P', '--upgrade-package', '--resolution', '--prerelease',
  '--fork-strategy', '--exclude-newer', '--reinstall-package', '--link-mode', '-C', '--config-setting',
  '--config-settings-package', '--no-build-isolation-package', '--no-build-package', '--no-binary-package', '--cache-dir',
  '--refresh-package', '-p', '--python', '--color', '--allow-insecure-host', '--directory', '--project', '--config-file',
  '--from', '-c', '--constraints', '-b', '--build-constraints', '--overrides',
]);
const NPM_VALUES = new Set(['-p', '--package', '-w', '--workspace', '--allow-scripts', '--prefix', '--registry', '--cache', '--loglevel']);
const PNPM_VALUES = new Set(['-C', '--dir', '-F', '--filter', '--filter-prod', '--package', '--allow-build', '--reporter']);
const YARN_VALUES = new Set(['--cwd', '-p', '--package']);
const RUNNERS = new Map([
  ['uv', { subcommands: new Set(['run', 'tool run']), values: UV_VALUES }],
  ['uvx', { values: UV_VALUES }],
  ['poetry', { subcommands: new Set(['run']), values: new Set(['-C', '--directory', '-P', '--project']) }],
  ['pipenv', { subcommands: new Set(['run']), values: new Set(['--python', '--pypi-mirror']) }],
  ['npx', { values: NPM_VALUES, script: new Set(['-c', '--call']) }],
  ['npm', { subcommands: new Set(['exec', 'x']), values: NPM_VALUES, script: new Set(['-c', '--call']) }],
  ['bunx', { values: new Set(['-p', '--package']) }],
  ['pnpm', { subcommands: new Set(['exec', 'dlx']), values: PNPM_VALUES }],
  ['pnpx', { values: PNPM_VALUES }],
  ['yarn', { subcommands: new Set(['exec', 'dlx']), values: YARN_VALUES }],
  ['timeout', { values: new Set(['-k', '--kill-after', '-s', '--signal']), operands: 1 }],
  ['nice', { values: new Set(['-n', '--adjustment']) }],
]);
// Options that make `uv run` hand the next word to Python itself.
const UV_PYTHON_OPTIONS = new Set(['-m', '--module', '-s', '--script', '--gui-script']);
// Shells whose `-c` argument is a script of its own, judged like the outer line.
const SCRIPT_SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh', 'fish']);
// Programs that hand their standard input or a script file to a shell.
const SHELL_FED = new Set(['source', '.', 'ssh', 'eval']);
// The name of a shell in inline code, as in `subprocess.run(['bash', 'run.sh'])`, but no `.sh` suffix.
const SHELL_NAMED = /(?<![.\w-])(?:ba|z|da|k)?sh(?![\w-])/;
// Interpreters whose inline code can open a file, with the options that carry that code.
const INLINE_CODE = {
  node: new Set(['-e', '-p', '--eval', '--print']),
  bun: new Set(['-e', '-p', '--eval', '--print']),
  deno: new Set(['eval']),
  python: new Set(['-c']),
  python3: new Set(['-c']),
  ruby: new Set(['-e']),
  perl: new Set(['-e', '-E']),
  php: new Set(['-r']),
};

// Keys an agent's tool input uses to name a file, across every runtime.
const PATH_KEY = /^(?:file_?path|filepath|path|paths|file|files|filename|target_file|target|notebook_path)$/i;
// Keys whose string value may hold an apply_patch body or a unified diff. A
// write tool's `content` is the text being written, so it is never read as a patch.
const PATCH_KEY = /^(?:patch|patchtext|patch_text|input|diff|command)$/i;
const DOTENV_KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;
// `${NAME}`, `${NAME:-default}` and the other default forms, capturing the name and the default.
const BRACED_VARIABLE = /\$\{([A-Za-z_][A-Za-z0-9_]*)(?::?[-=+?]([^}]*))?\}/g;
// Nesting limits. Real tool input and shell lines sit far below them; they only
// stop a hostile, deeply nested payload from recursing without bound.
const MAX_INPUT_DEPTH = 6;
const MAX_SHELL_NESTING = 4;
// Programs whose output is only their operands, so a substitution running one
// can be judged by what it prints without running it.
const PRODUCERS = new Set(['echo', 'printf', 'realpath', 'readlink', 'basename']);
// Programs that write their operands to the output, so a loaded variable handed to one is printed.
const PRINTERS = new Set(['echo', 'printf', 'print', 'write-output', 'write-host']);
// One escape that `echo -e` and the format of `printf` decode, and one `printf` directive.
const PRINT_ESCAPE = String.raw`\\(?:x[\da-fA-F]{1,2}|u[\da-fA-F]{1,4}|U[\da-fA-F]{1,8}|0?[0-7]{1,3}|[\s\S])`;
const PRINT_ESCAPES = new RegExp(PRINT_ESCAPE, 'g');
const PRINTF_PARTS = new RegExp(String.raw`%%|%([-+ #0]*)(\*|\d+)?(?:\.(\*|\d*))?[hlLqjzt]*([a-zA-Z])|${PRINT_ESCAPE}`, 'g');
const ESCAPED_CHARACTERS = { a: '\x07', b: '\b', c: '', e: '\x1b', E: '\x1b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' };
// A format repeats for every operand, so a short command can print a long text. It is followed this far past the
// length of the command's own words.
const MAX_PRINTED_GROWTH = 16 * 1024;
const MAX_PRINTED_WIDTH = 100;
// Printed text is followed out of this many nested groups, so deep nesting costs no time.
const MAX_PRINT_LEVELS = 6;
// The names of a program's standard input.
const STANDARD_INPUT = /^(?:-|\/dev\/stdin|\/dev\/fd\/0|\/proc\/self\/fd\/0)$/;
// Options that take the next word, so `bash -o pipefail` and `python3 -X dev` name no script file.
const SHELL_VALUES = new Set(['-o', '+o', '-O', '+O', '--rcfile', '--init-file']);
const INTERPRETER_VALUES = new Set(['-W', '-X', '-r', '--require', '--import', '--input-type', '-C', '--conditions', '-I']);
const SSH_VALUES = /^-[A-Za-z]*[BbcDEeFIiJLlmOoPpQRSWw]$/;
// Shell builtins that list every variable when given no name.
const VARIABLE_LISTERS = new Set(['export', 'declare', 'typeset', 'set']);
// PowerShell's directory listers, which list the environment when pointed at `Env:`.
const POWERSHELL_LISTERS = new Set(['get-childitem', 'gci', 'dir', 'ls']);
// Stands in for a `$` the shell keeps literal; a control character no command
// line uses, so it never collides with a real word.
const LITERAL_DOLLAR = '\u0001';
// Stand in for a quoted `<` and `>`, which are text and no redirection.
const LITERAL_LESS = '\u0003';
const LITERAL_GREATER = '\u0004';
// Marks the pipeline a simple command belongs to, as a word of its own before
// the command: this character and the pipeline's number.
const PIPELINE_MARK = '\u0002';
const PIPELINE_WORD = new RegExp(`^${PIPELINE_MARK}(\\d+)$`);
const PIPELINE_MARKS = new RegExp(`${PIPELINE_MARK}(\\d+) `, 'g');
// Words that open a compound command where a command can start, with the word that closes it.
const COMPOUND_CLOSERS = { '{': '}', if: 'fi', while: 'done', until: 'done', for: 'done', select: 'done', case: 'esac' };
// Compound openers followed by a name or a value instead of a command.
const NAMES_FIRST = new Set(['for', 'select', 'case']);
const SHELL_WORD = /(?:[{}!]|if|then|elif|else|fi|while|until|for|select|do|done|case|esac|time)(?=[\s;&|()<>`]|$)/y;
// `<<END`, `<<-END` and the quoted and escaped spellings of the end word.
const HERE_DOCUMENT = /<<(-?)[ \t]*((?:\\[\s\S]|'[^']*'|"[^"]*"|[^ \t\n;&|<>()'"\\`])+)/y;

// ─────────────────────────────────────────────────────────────────────────────
// 3. PATH CLASSIFICATION
// ─────────────────────────────────────────────────────────────────────────────

/** True when a base name is `.env` or `.env.<suffix>`, except the committed template. */
function isDotenvName(name) {
  if (typeof name !== 'string') return false;
  if (name === '.env') return true;
  return name.startsWith('.env.') && name !== ALLOWED_TEMPLATE;
}

/** The last segment of a path, split on both separators so `C:\repo\.env` reads as `.env` on any host. */
function baseName(candidate) {
  return candidate.split(/[\\/]/).pop();
}

/**
 * True when a path names a dotenv file, by its own name or, for an existing
 * symlink, by the name of the file it resolves to.
 * @param {string} candidate
 * @param {string} [cwd]
 */
function isDotenvPath(candidate, cwd = process.cwd()) {
  if (typeof candidate !== 'string' || !candidate.trim()) return false;
  const cleaned = candidate.trim().replace(/^['"]|['"]$/g, '');
  if (isDotenvName(baseName(cleaned))) return true;
  // A unified diff prefixes paths with `a/` or `b/`, but a real folder can carry
  // the same name, so the symlink check tries the path both as given and stripped.
  for (const variant of new Set([cleaned, cleaned.replace(/^[ab]\//, '')])) {
    try {
      if (isDotenvName(path.basename(fs.realpathSync.native(path.resolve(cwd, variant))))) return true;
    } catch {
      // A path that does not exist cannot be a symlink to a dotenv file.
    }
    if (isHardLinkToDotenv(path.resolve(cwd, variant), cwd)) return true;
  }
  return false;
}

/**
 * True when a file is a hard link to a dotenv file in its own folder or the
 * project root. A hard link carries any name, so only the file's identity
 * shows what it is.
 */
function isHardLinkToDotenv(file, cwd) {
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    return false;
  }
  if (!stat.isFile() || stat.nlink < 2) return false;
  for (const dir of new Set([path.dirname(file), path.resolve(cwd)])) {
    let names;
    try {
      names = fs.readdirSync(dir);
    } catch {
      continue;
    }
    for (const name of names) {
      if (!isDotenvName(name)) continue;
      try {
        const other = fs.statSync(path.join(dir, name));
        if (other.ino === stat.ino && other.dev === stat.dev) return true;
      } catch {
        // A dotenv entry that cannot be read is not the same file.
      }
    }
  }
  return false;
}

/** Every path an apply_patch body or unified diff names, including rename targets. */
function pathsFromPatch(text) {
  if (typeof text !== 'string') return [];
  const paths = [];
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\*\*\* (?:Add|Update|Delete) File:\s*(.+?)\s*$/)
      || line.match(/^\*\*\* Move to:\s*(.+?)\s*$/)
      || line.match(/^(?:---|\+\+\+) ([^\t ]+)/);
    if (match && match[1] !== '/dev/null') paths.push(match[1]);
  }
  return paths;
}

/**
 * Collect every file path a tool input names, at any depth.
 * @param {unknown} input - The tool's argument object.
 * @param {number} [depth] - Current nesting level; callers pass 0.
 * @returns {string[]}
 */
function pathsFromToolInput(input, depth = 0) {
  if (!input || typeof input !== 'object' || depth > MAX_INPUT_DEPTH) return [];
  const paths = [];
  for (const [key, value] of Object.entries(input)) {
    if (PATH_KEY.test(key)) {
      if (typeof value === 'string') paths.push(value);
      else if (Array.isArray(value)) paths.push(...value.filter((item) => typeof item === 'string'));
    } else if (PATCH_KEY.test(key) && typeof value === 'string') {
      paths.push(...pathsFromPatch(value));
    }
    if (value && typeof value === 'object') paths.push(...pathsFromToolInput(value, depth + 1));
  }
  return paths;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. SHELL COMMANDS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Split a command line into simple commands, each a list of words, the way the
 * shell does: `|`, `;`, `&` and newlines inside quotes are text, and quotes and
 * backslashes are removed where they sit, so `.e"nv"` and `.en\v` both become
 * `.env`. A pattern such as `"API_KEY|PORT"` therefore stays one word.
 * PowerShell escapes with a backtick, so there a backslash is a path separator.
 * @param {string} command
 * A redirection starts a word of its own, so `cat<.env` splits like `cat <.env`.
 * @param {string} [escape] - The escape character: `\` for POSIX shells, `` ` `` for PowerShell.
 * @param {{splitRedirects?: boolean, holdOperators?: boolean}} [options] - `splitRedirects` is off for a text that
 *   may hold prose, where `<code>.env</code>` is no redirection. `holdOperators` marks each quoted `<` and `>`.
 */
function simpleCommands(command, escape = '\\', { splitRedirects = true, holdOperators = false } = {}) {
  const commands = [];
  let words = [];
  let word = null;
  let quote = null;
  // True while the word is only an unquoted redirection, such as `2>` or `<<`.
  let opening = false;
  let afterOperator = false;
  const endWord = () => {
    if (word !== null) words.push(word);
    word = null;
  };
  const endCommand = () => {
    endWord();
    if (words.length) commands.push(words);
    words = [];
  };
  // A `$` the shell keeps literal, inside single quotes or escaped, is held as
  // LITERAL_DOLLAR so expandVariables never expands it.
  const held = (ch) => (holdOperators && ch === '<' ? LITERAL_LESS : holdOperators && ch === '>' ? LITERAL_GREATER : ch);
  const literal = (ch) => (ch === '$' ? LITERAL_DOLLAR : held(ch));
  for (let i = 0; i < command.length; i += 1) {
    const c = command[i];
    if (quote === "'") {
      if (c === "'") quote = null;
      else word += literal(c);
    } else if (quote === '"') {
      if (c === '"') quote = null;
      else if (c === escape && i + 1 < command.length) word += literal(command[++i]);
      else word += held(c);
    } else if (c === "'" || c === '"') {
      quote = c;
      word = word ?? '';
      opening = false;
    } else if (c === escape && i + 1 < command.length) {
      opening = false;
      word = (word ?? '') + literal(command[++i]);
    } else if (c === '|' || c === ';' || c === '&' || c === '\n') {
      endCommand();
    } else if (c === ')' || (c === '(' && !(i > 0 && '$<>'.includes(command[i - 1])))) {
      // A subshell's parentheses bound a command: `(cat .env)` runs `cat`.
      endCommand();
    } else if (/\s/.test(c)) {
      endWord();
    } else {
      const isOperator = c === '<' || c === '>';
      if (isOperator && splitRedirects && word !== null && !opening) endWord();
      if (word === null) {
        opening = true;
        afterOperator = false;
      }
      // Only a file number can stand before the operator, and what follows it is the target.
      if (!isOperator && (afterOperator || c < '0' || c > '9')) opening = false;
      afterOperator = isOperator;
      word = (word ?? '') + c;
    }
  }
  endCommand();
  return commands;
}

/**
 * The bodies of every command substitution in a command line: `$(...)`,
 * backticks and the process substitutions `<(...)` and `>(...)`. The shell
 * runs each body as its own command, so each is judged as one.
 */
function substitutionBodies(command, escape = '\\') {
  return substitutionSpans(command, escape).map((span) => span.body);
}

/**
 * Every command substitution in a command line with its position: `start` is
 * the index of its `$`, `<`, `>` or opening backtick and `end` the index just
 * past its close. `kind` is `$` for `$(...)` and backticks, else `<` or `>`.
 * `quoted` is set inside double quotes, where the output stays one word.
 */
function substitutionSpans(command, escape = '\\') {
  const bodies = [];
  let quote = null;
  for (let i = 0; i < command.length; i += 1) {
    const c = command[i];
    if (quote === "'") {
      if (c === "'") quote = null;
      continue;
    }
    if (c === escape) {
      i += 1;
      continue;
    }
    if (c === "'" && quote === null) {
      quote = "'";
    } else if (c === '"') {
      quote = quote === '"' ? null : '"';
    } else if (c === '`') {
      const end = command.indexOf('`', i + 1);
      if (end < 0) break;
      bodies.push({ body: command.slice(i + 1, end), start: i, end: end + 1, kind: '$', quoted: quote === '"' });
      i = end;
    } else if (c === '(' && i > 0 && '$<>'.includes(command[i - 1])) {
      let depth = 1;
      let j = i + 1;
      for (; j < command.length && depth > 0; j += 1) {
        if (command[j] === '(') depth += 1;
        else if (command[j] === ')') depth -= 1;
      }
      bodies.push({ body: command.slice(i + 1, depth === 0 ? j - 1 : j), start: i - 1, end: j, kind: command[i - 1], quoted: quote === '"' });
      i = j - 1;
    }
  }
  return bodies;
}

/**
 * The command lines of a shell text without the text they only carry: comments
 * and here-document bodies, which may hold a quote that is no quote. The
 * substitutions of an unquoted body run, so they stay as lines of their own. A
 * here-document that never ends is left as it is, so a misread `<<` can hide
 * nothing.
 *
 * Each body, here-strings included, goes to `carried.bodies` and is fed to a
 * pipeline in `carried.pipelines`. A pipeline inside a group, a loop or a
 * substitution names the one around it as `parent`, and is fed what that one
 * is. What a group holds is fed to the programs after its `|`, and what a
 * substitution holds to the whole pipeline it stands in. When there is a body,
 * each command starts with the mark of its pipeline.
 *
 * What `echo` or `printf` prints is a body too, fed to the programs after its
 * `|` or in the substitution around it. It is held as an object from
 * printedCommand, because its text can depend on variables.
 * @param {string} command
 * @param {{powershell?: boolean, carried?: {bodies: string[], pipelines: object[]}, isBody?: boolean, depth?: number}} [options]
 *   `isBody` reads `command` as an unquoted body, where only substitutions count.
 * @returns {string}
 */
function commandLinesOnly(command, { powershell = false, carried = { bodies: [], pipelines: [] }, isBody = false, depth = 0 } = {}) {
  if (depth > MAX_SHELL_NESTING) return '';
  if (!isBody && !(powershell ? /[#|]|@['"]/ : /[#|]|<<|[<>]\(/).test(command)) return command;
  const { bodies, pipelines } = carried;
  const escape = powershell ? '`' : '\\';
  const length = command.length;
  // Each open construct with the character that closes it. `text` keeps quotes
  // and # literal, `joined` means a # right after its close is part of a word.
  const frames = [{ text: isBody }];
  // Each open list of commands: the text itself, a group, a compound command or a substitution.
  const levels = [];
  let out = '';
  let pending = [];
  let lastLines = null;
  let unfinished = null;
  let lastHereStringEnd = null;
  let atWordStart = true;
  let i = 0;

  const addPipeline = (parent, fed = []) => pipelines.push({ parent, fed }) - 1;
  const openLevel = (closer) => {
    const parent = levels[levels.length - 1]?.pipeline;
    levels.push({ parent, pipeline: addPipeline(parent), closer, held: [], firstBody: bodies.length, atCommand: true, commandStart: null });
  };
  /** Hold what the command that ends at `end` prints for the programs its output goes to. */
  const endCommand = (level, end) => {
    const start = level.commandStart;
    level.commandStart = null;
    if (start === null || levels.length > MAX_PRINT_LEVELS) return;
    const printed = printedCommand(command.slice(start, end), escape);
    if (!printed) return;
    const index = bodies.push(printed) - 1;
    (printed.toSubstitution ? pipelines[level.pipeline].fed : level.held).push([index, index + 1]);
  };
  const closeLevel = (index, isSubstitution) => {
    endCommand(levels[levels.length - 1], i);
    // Bodies are numbered in order, so what a level holds is one range.
    const range = [levels[index].firstBody, bodies.length];
    levels.length = index;
    if (range[0] === range[1]) return;
    const around = levels[index - 1];
    (isSubstitution ? pipelines[around.pipeline].fed : around.held).push(range);
  };
  const endPipeline = (level) => {
    endCommand(level, i);
    Object.assign(level, { pipeline: addPipeline(level.parent), held: [], atCommand: true });
  };
  /** Go on in the same pipeline, where the output of a closed group now arrives. */
  const passOn = (level) => {
    if (level.held.length) Object.assign(level, { pipeline: addPipeline(level.pipeline, level.held), held: [] });
    level.atCommand = true;
  };
  const feed = (level, index) => pipelines[level.pipeline].fed.push([index, index + 1]);
  const carry = (body, expands) => {
    if (!expands) return '';
    const runs = commandLinesOnly(body, { powershell, carried, isBody: true, depth: depth + 1 });
    return runs ? `\n${runs}` : '';
  };
  /** Where a line that can end a here-document last starts, or -1. With `tabs`, tabs before the end word are skipped. */
  const lastLineStart = (end, tabs) => {
    if (!lastLines) {
      lastLines = new Map();
      let start = 0;
      for (const line of command.split('\n')) {
        lastLines.set(line, start).set(`\t${line.replace(/^\t+/, '')}`, start);
        start += line.length + 1;
      }
    }
    return lastLines.get(tabs ? `\t${end}` : end) ?? -1;
  };
  /** Take the bodies that start at `at` out of the text, and return where the commands go on. */
  const takeBodies = (at) => {
    let next = at;
    for (const { end, tabs, expands, index } of pending) {
      // An end word that no longer follows is not searched for.
      if (lastLineStart(end, tabs) < next) continue;
      let start = next;
      while (start < length) {
        const stop = command.indexOf('\n', start) < 0 ? length : command.indexOf('\n', start);
        const line = command.slice(start, stop);
        if ((tabs ? line.replace(/^\t+/, '') : line) === end) {
          bodies[index] = command.slice(next, start);
          out += carry(bodies[index], expands).slice(1);
          next = stop + 1;
          break;
        }
        start = stop + 1;
      }
    }
    pending = [];
    return next;
  };
  const endHereString = (frame, end) => {
    const { index, start } = frame.hereString;
    bodies[index] = restoreDollar(simpleCommands(command.slice(start ?? end, end), escape).flat().join(' '));
    frame.hereString = null;
  };

  openLevel();
  while (i < length) {
    const c = command[i];
    const frame = frames[frames.length - 1];
    const level = levels[levels.length - 1];
    const wasWordStart = atWordStart;
    const kept = !isBody || frames.length > 1;
    const inCommand = !frame.text && !frame.expansion;
    let taken = c;
    let written = null;
    let mark = '';
    let shellWord = null;
    atWordStart = false;
    if (frame.hereString) {
      if (frame.hereString.start !== null && (/[\s;&|<>()]/.test(c) || c === frame.close)) endHereString(frame, i);
      else if (frame.hereString.start === null && !/[ \t]/.test(c)) frame.hereString.start = i;
    }
    if (inCommand && c === '>' && level.held.length) passOn(level);
    if (inCommand && level.atCommand && c !== frame.close && !/[\s;&|()#]/.test(c)) {
      mark = `${PIPELINE_MARK}${level.pipeline} `;
      level.atCommand = false;
      SHELL_WORD.lastIndex = i;
      shellWord = powershell ? null : SHELL_WORD.exec(command)?.[0];
      // After `2>&1` the same command goes on, so its start stays.
      if (!shellWord) level.commandStart ??= i;
    }
    if (shellWord) {
      taken = shellWord;
      if (COMPOUND_CLOSERS[shellWord]) {
        openLevel(COMPOUND_CLOSERS[shellWord]);
        levels[levels.length - 1].atCommand = !NAMES_FIRST.has(shellWord);
      } else if (shellWord === level.closer) {
        closeLevel(levels.length - 1);
      } else {
        level.atCommand = !Object.values(COMPOUND_CLOSERS).includes(shellWord);
      }
    } else if (c === escape && i + 1 < length) {
      taken += command[i + 1];
      if (command[i + 1] === '\n') atWordStart = wasWordStart;
    } else if ((c === '$' && (command[i + 1] === '(' || command[i + 1] === '{'))
      || (!frame.text && (c === '<' || c === '>') && command[i + 1] === '(')) {
      taken += command[i + 1];
      const expansion = command[i + 1] === '{';
      const arithmetic = frame.arithmetic || command.startsWith('$((', i);
      frames.push({ close: expansion ? '}' : ')', text: expansion && frame.text, expansion, joined: true, arithmetic, level: levels.length });
      if (!expansion) openLevel();
      atWordStart = !expansion;
    } else if (c === '`' && frame.close !== '`') {
      frames.push({ close: '`', joined: true, level: levels.length });
      openLevel();
      atWordStart = true;
    } else if (c === frame.close) {
      frames.pop();
      atWordStart = !frame.joined;
      if (frame.level && !frame.expansion) closeLevel(frame.level, frame.joined);
      // A function's body follows its empty parentheses, and a `case` branch its pattern.
      if (command.startsWith('()', i - 1) || (c === ')' && !frame.joined && level.closer === undefined
        && levels[levels.length - 1].closer === 'esac')) levels[levels.length - 1].atCommand = true;
    } else if (c === '"' && frames.length > (isBody ? 1 : 0)) {
      frames.push({ close: '"', text: true, joined: true });
    } else if (frame.text) {
      // Quoted or body text. Only the substitutions above mean anything in it.
    } else if (c === "'") {
      const end = command.indexOf("'", i + 1);
      taken = command.slice(i, end < 0 ? length : end + 1);
    } else if (frame.expansion) {
      // Inside `${...}` a # and a < are operators of the expansion.
    } else if (c === '(') {
      level.atCommand = false;
      frames.push({ close: ')', arithmetic: frame.arithmetic || command[i + 1] === '(', level: levels.length });
      openLevel();
      atWordStart = true;
    } else if (c === '#' && wasWordStart) {
      // Backticks are read before the comment inside them, so they end it too.
      const ends = [command.indexOf('\n', i), frames.some(({ close }) => close === '`') ? command.indexOf('`', i) : -1]
        .filter((end) => end >= 0);
      taken = command.slice(i, ends.length ? Math.min(...ends) : length);
      written = '';
    } else if (powershell && command.startsWith('<#', i)) {
      const end = command.indexOf('#>', i + 2);
      taken = command.slice(i, end < 0 ? length : end + 2);
      written = ' ';
      atWordStart = true;
    } else if (powershell && c === '@' && /^@['"][ \t]*\r?\n/.test(command.slice(i, i + 80))) {
      const quote = command[i + 1];
      // Looked up once, so a text full of opened here-strings is not searched to its end for each.
      lastHereStringEnd ??= { "'": command.lastIndexOf("\n'@"), '"': command.lastIndexOf('\n"@') };
      if (lastHereStringEnd[quote] >= i) {
        const end = command.indexOf(`\n${quote}@`, i);
        taken = command.slice(i, end + 3);
        const body = command.slice(command.indexOf('\n', i) + 1, end + 1);
        feed(level, bodies.push(body) - 1);
        written = ` ${carry(body, quote === '"')}`;
      }
    } else if (command.startsWith('<<<', i)) {
      taken = '<<<';
      frame.hereString = { index: bodies.push('') - 1, start: null };
      feed(level, frame.hereString.index);
    } else if (!powershell && command.startsWith('<<', i)) {
      HERE_DOCUMENT.lastIndex = i;
      const [operator, tabs, word] = HERE_DOCUMENT.exec(command) ?? [];
      const end = word?.replace(/\\([\s\S])|['"]/g, '$1');
      // In `$((1<<2))` it shifts a number. Its `))` stands on the same line, unlike that of `$((cat <<END`.
      const shifts = frame.arithmetic && /^[^\n]*\)\)/.test(command.slice(i, i + 200));
      if (operator && !shifts && lastLineStart(end, tabs) > i) {
        taken = operator;
        pending.push({ end, tabs, expands: !/['"\\]/.test(word), index: bodies.length });
        feed(level, bodies.push('') - 1);
        written = ' ';
      } else {
        taken = '<<';
        // The shell feeds the rest of the text. The first rest holds every later one.
        if (operator && !shifts && command.includes('\n', i)) {
          unfinished ??= bodies.push(command.slice(command.indexOf('\n', i) + 1)) - 1;
          feed(level, unfinished);
        }
      }
    } else if (c === '\n') {
      atWordStart = true;
      // A line that ends in `|` goes on, and so does its pipeline.
      if (!level.atCommand) endPipeline(level);
      if (pending.length) {
        out += c;
        i = takeBodies(i + 1);
        continue;
      }
    } else if (c === '|' && command[i + 1] !== '|') {
      atWordStart = true;
      if (command[i + 1] === '&') taken += '&';
      endCommand(level, i);
      passOn(level);
    } else if (c === ';' || command.startsWith('||', i) || command.startsWith('&&', i)) {
      atWordStart = true;
      endPipeline(level);
      if (c !== ';') taken += c;
    } else if (c === '&') {
      atWordStart = true;
      // In `2>&1` and `&>` it belongs to a redirection, though the split into commands breaks there too.
      if (/[<>]/.test(command[i - 1] ?? '') || command[i + 1] === '>') level.atCommand = true;
      else endPipeline(level);
    } else if (c === ')') {
      // The end of a `case` pattern.
      level.atCommand = true;
      atWordStart = true;
    } else if (/[\s<>]/.test(c)) {
      atWordStart = true;
    }
    if (kept || frames.length > 1) out += mark + (written ?? taken);
    if (isBody && kept && frames.length === 1) out += '\n';
    i += taken.length;
  }
  for (const frame of frames) if (frame.hereString) endHereString(frame, length);
  endCommand(levels[levels.length - 1], length);
  // A body with an unfinished substitution is an error in the shell, and its open end would swallow what follows.
  if (isBody) return frames.length > 1 ? '' : out;
  return bodies.length ? out : withoutMarks(out);
}

/**
 * The text a substitution prints when its body is a program that only echoes
 * its operands, such as `echo .env` or `printf %s .env`, else null. Anything
 * else would have to run before its output is known, so it is not guessed.
 */
function producedText(body, escape, depth) {
  const commands = simpleCommands(withoutMarks(expandProducers(body, escape, depth + 1)), escape);
  if (commands.length !== 1) return null;
  const [program, ...args] = commands[0];
  const verb = baseName(program).toLowerCase();
  if (!PRODUCERS.has(verb)) return null;
  // The shell drops the newlines at the end of a substitution.
  if (PRINTERS.has(verb)) return (printedTexts(verb, args)[0] ?? '').replace(/\n+$/, '');
  return args.filter((word) => !word.startsWith('-')).join(' ');
}

/** The character one escape of `echo -e` or `printf` stands for, or the escape as it is when it stands for none. */
function decodeEscape(escape) {
  const code = escape.slice(1);
  if (code in ESCAPED_CHARACTERS) return ESCAPED_CHARACTERS[code];
  if (/^[xuU]./.test(code)) return String.fromCodePoint(Math.min(parseInt(code.slice(1), 16), 0x10ffff));
  if (/^[0-7]/.test(code)) return String.fromCharCode(parseInt(code, 8) % 256);
  return /^[\\'"]$/.test(code) ? code : escape;
}

/** What `printf` prints for a format and its operands. The format repeats until every operand is used. */
function printfText([format = '', ...operands]) {
  let text = '';
  let used = 0;
  let work = 0;
  const most = operands.reduce((sum, word) => sum + word.length, format.length) + MAX_PRINTED_GROWTH;
  const next = () => operands[used++] ?? '';
  for (let before = -1; before < used && (before < 0 || used < operands.length) && work < most; work += format.length) {
    before = used;
    text += format.replace(PRINTF_PARTS, (part, flags, width, precision, type) => {
      if (part === '%%') return '%';
      if (!type) return decodeEscape(part);
      const wide = Math.min(Number(width === '*' ? next() : width) || 0, MAX_PRINTED_WIDTH);
      const kept = precision === '*' ? next() : precision;
      let value = next();
      if (type === 'b') value = value.replace(PRINT_ESCAPES, decodeEscape);
      if (type === 'c') value = value.slice(0, 1);
      if (type === 'q') value = value.replace(/[^\w./-]/g, '\\$&');
      if (type === 's' && kept !== undefined) value = value.slice(0, Number(kept) || 0);
      return flags.includes('-') ? value.padEnd(wide) : value.padStart(wide);
    });
  }
  return text.slice(0, most);
}

/**
 * The texts `echo` or `printf` can print for its operands. Shells differ in
 * whether a plain `echo` decodes `\n`, so a text with an escape gives both.
 */
function printedTexts(verb, args) {
  if (verb === 'printf') {
    if (args[0] === '-v') return [];
    return [printfText(args[0] === '--' ? args.slice(1) : args)];
  }
  const first = args.findIndex((word) => !/^-[A-Za-z]*$/.test(word));
  const text = (first < 0 ? [] : args.slice(first)).join(' ');
  const decoded = text.replace(PRINT_ESCAPES, decodeEscape);
  return decoded === text ? [text] : [text, decoded];
}

/**
 * The `echo` or `printf` a command line runs, with the operands it prints, or
 * null for any other program and for output that goes to a file. Its
 * substitutions are left out, since a program computes what they print.
 * `toSubstitution` is set when the output goes to a `>(...)`.
 */
function printedCommand(line, escape, depth = 0) {
  const noVars = new Map();
  // The start of a line shows its program, so a long line of another program is not read.
  const program = resolveProgram(simpleCommands(line.slice(0, 200), escape).flat(), '/', noVars).verb;
  if (program === 'eval' && depth < MAX_SHELL_NESTING) {
    const evaluated = resolveProgram(simpleCommands(line, escape).flat(), '/', noVars).args.join(' ');
    return printedCommand(restoreDollar(evaluated), escape, depth + 1);
  }
  if (!PRINTERS.has(program)) return null;
  const expanded = expandProducers(escape === '\\' ? withoutAnsiQuotes(line) : line, escape);
  let text = '';
  let last = 0;
  let toSubstitution = false;
  for (const { start, end, kind } of substitutionSpans(expanded, escape)) {
    text += expanded.slice(last, start);
    last = end;
    toSubstitution ||= kind === '>';
  }
  const words = simpleCommands(text + expanded.slice(last), escape, { holdOperators: true }).flat();
  const { verb, args } = resolveProgram(words, '/', noVars);
  if (!PRINTERS.has(verb)) return null;
  const operands = [];
  for (let i = 0; i < args.length; i += 1) {
    const redirect = args[i].match(/^(\d*)(<>?|>>?)([\s\S]*)$/);
    if (!redirect) {
      operands.push(args[i]);
      continue;
    }
    const target = redirect[3] || args[i += 1];
    const leaves = redirect[2][0] === '>' && /^1?$/.test(redirect[1]) && target && !/^(?:1|\/dev\/(?:stdout|fd\/1))$/.test(target);
    if (leaves && !toSubstitution) return null;
  }
  return { verb, operands, toSubstitution, texts: [] };
}

/** A command line with each `$'...'` decoded and written as a plain quoted word. */
function withoutAnsiQuotes(line) {
  return line.replace(/\$'((?:[^'\\]|\\[\s\S])*)'/g, (_, text) => `'${text.replace(PRINT_ESCAPES, decodeEscape).replaceAll("'", `'\\''`)}'`);
}

/**
 * The command line with every `$(...)` and backtick that only echoes text
 * replaced by that text, so `f=$(printf .env); cat "$f"` is judged as
 * `f=.env; cat "$f"`. The text is escaped character by character, which holds
 * inside and outside double quotes; whitespace stays bare so it still splits
 * words where the shell would.
 */
function expandProducers(command, escape = '\\', depth = 0) {
  if (depth > MAX_SHELL_NESTING) return command;
  let result = '';
  let last = 0;
  for (const span of substitutionSpans(command, escape)) {
    if (span.kind !== '$') continue;
    const text = producedText(span.body, escape, depth);
    if (text === null) continue;
    // Outside quotes a newline in the output splits words like a space.
    const escaped = [...(span.quoted ? text : text.replaceAll('\n', ' '))].map((ch) => (/[\w./$\s-]/.test(ch) ? ch : escape + ch)).join('');
    result += command.slice(last, span.start) + escaped;
    last = span.end;
  }
  return result + command.slice(last);
}

/**
 * Replace `$NAME`, `${NAME}` and `${NAME:-default}` the way the shell would,
 * using the assignments seen earlier in the same command line. An unknown
 * variable becomes empty, so `$HOME/.env` is still judged as `/.env`.
 */
function expandVariables(word, vars) {
  return restoreDollar(word
    .replace(BRACED_VARIABLE, (_, name, fallback) => vars.get(name) ?? fallback ?? '')
    .replace(/\$([A-Za-z_][A-Za-z0-9_]*)/g, (_, name) => vars.get(name) ?? ''));
}

/** A word with each literal `$` held by simpleCommands put back. */
function restoreDollar(word) {
  return word.split(LITERAL_DOLLAR).join('$');
}

/** A word with each quoted `<` and `>` held by simpleCommands put back. */
function restoreOperators(word) {
  return word.replaceAll(LITERAL_LESS, '<').replaceAll(LITERAL_GREATER, '>');
}

/** A text without the pipeline marks commandLinesOnly put in it. */
function withoutMarks(text) {
  return text.replace(PIPELINE_MARKS, '');
}

/** A shell glob as a regular expression over one path segment. */
function globRegex(glob) {
  let source = '';
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i];
    if (c === '*') source += '[^/]*';
    else if (c === '?') source += '[^/]';
    else if (c === '[') {
      const end = glob.indexOf(']', i + 2);
      if (end < 0) {
        source += '\\[';
        continue;
      }
      const body = glob.slice(i + 1, end).replace(/^!/, '^').replace(/[\\\]]/g, '\\$&');
      source += `[${body}]`;
      i = end;
    } else source += c.replace(/[.+^${}()|\\]/g, '\\$&');
  }
  return new RegExp(`^${source}$`);
}

// The dotenv names of each folder a glob named, listed once per judged command.
const listedDotenvNames = new Map();

/**
 * True when a glob can expand to a dotenv file. The shell matches a leading
 * dot only when the glob spells it, so only a glob that starts with `.` can.
 * A glob that could match `.env` itself is refused even when the listed
 * directory has none: an earlier `cd` in the same line can move the shell to
 * a directory the guard never lists, so the listing is a second check only.
 */
function globMatchesDotenv(value, cwd) {
  const base = baseName(value);
  if (!base.startsWith('.')) return false;
  let pattern;
  try {
    pattern = globRegex(base);
  } catch {
    // A range such as `[z-a]` matches nothing. Throwing here would leave the rest of the line unjudged.
    return false;
  }
  if (pattern.test('.env')) return true;
  const dir = path.resolve(cwd, value.slice(0, value.length - base.length) || '.');
  if (!listedDotenvNames.has(dir)) {
    let names = [];
    try {
      names = fs.readdirSync(dir).filter(isDotenvName);
    } catch {
      // A folder that cannot be listed gives the shell nothing to expand.
    }
    listedDotenvNames.set(dir, names);
  }
  return listedDotenvNames.get(dir).some((name) => pattern.test(name));
}

/** True when a shell word, or the value after `=` in `--flag=` or `if=`, names a dotenv file or a dotenv glob. */
function wordIsDotenv(word, cwd, vars = new Map()) {
  const expanded = expandVariables(word, vars);
  const value = expanded.includes('=') ? expanded.slice(expanded.indexOf('=') + 1) : expanded;
  // A glob is judged by what it can expand to, never by its literal text.
  if (/[*?[]/.test(value)) return globMatchesDotenv(value, cwd);
  return isDotenvPath(value, cwd);
}

/**
 * The arguments a reading program treats as files. For grep and its kin the
 * first plain argument is the pattern, unless `-e` or `--regexp` supplied one,
 * so `grep -n .env README.md` reads README.md and is allowed. `-f FILE` reads
 * its patterns from FILE, so that word is a file the program opens.
 */
function fileArguments(verb, args) {
  if (!PATTERN_FIRST.has(verb)) return args;
  const patternFile = PATTERN_FILE.has(verb);
  const files = [];
  let patternGiven = false;
  for (let i = 0; i < args.length; i += 1) {
    const word = args[i];
    if (patternFile && (word === '-f' || word === '--file')) {
      if (i + 1 < args.length) files.push(args[i + 1]);
      patternGiven = true;
      i += 1;
    } else if (patternFile && /^(?:--file=|-f.)/.test(word)) {
      files.push(word.startsWith('--file=') ? word.slice('--file='.length) : word.slice(2));
      patternGiven = true;
    } else if (/^--(?:exclude|exclude-dir|include|glob|iglob)(?:=|$)/.test(word) || word === '-g') {
      // A filter on which files to search, never a file the program opens.
      if (!word.includes('=')) i += 1;
    } else if (word === '-e' || word === '--regexp' || word === '-Pattern') {
      patternGiven = true;
      i += 1;
    } else if (word === '-Path' || word === '-LiteralPath') {
      if (i + 1 < args.length) files.push(args[i + 1]);
      i += 1;
    } else if (/^(?:-e.+|--regexp=)/.test(word)) {
      patternGiven = true;
    } else if (word.startsWith('-')) {
      files.push(word);
    } else if (!patternGiven) {
      patternGiven = true;
    } else {
      files.push(word);
    }
  }
  return files;
}

/** The dotenv name inline interpreter code mentions, such as `readFileSync('.env')`, or null. */
function dotenvNamedInCode(code) {
  for (const match of String(code).matchAll(/(^|[^\w.-])(\.env(?:\.[\w.-]+)?)(?![\w-])/g)) {
    const name = match[2].replace(/\.$/, '');
    if (isDotenvName(name)) return name;
  }
  return null;
}

/** The dotenv name inline code hands straight to a call that opens a file, such as `open('.env')`, or null. */
function dotenvOpenedInCode(code) {
  for (const match of code.matchAll(/\b(?:open|read\w*|createReadStream|file_get_contents|Path|load_dotenv)\s*\(\s*(['"`])([^'"`\n]*)\1/gi)) {
    if (isDotenvName(baseName(match[2]))) return match[2];
  }
  return null;
}

/**
 * Where the program a runner starts stands in the words, or null when this
 * call starts none, such as `uv sync`. `python` is set when the runner hands
 * the word to Python itself, as `uv run -` does, and `script` when it is given
 * a command line, as in `npx -c 'cat file'`.
 */
function runnerProgram(words, at) {
  const name = baseName(words[at]).toLowerCase();
  const { subcommands, values, operands = 0, script } = RUNNERS.get(name);
  let index = at + 1;
  let python = false;
  let shellMode = false;
  let path = subcommands ? '' : null;
  while (index < words.length) {
    const word = words[index];
    if (word === '--') {
      index += 1;
      if (path === null) break;
    } else if (word.startsWith('-') && word !== '-') {
      const [option, inline] = word.startsWith('--') ? word.split(/=(.*)/s) : [word];
      if (script?.has(option)) return { index, script: inline ?? words[index + 1] ?? '' };
      if (name === 'uv' && path === null && UV_PYTHON_OPTIONS.has(option)) python = true;
      if (/^pnp[mx]$/.test(name) && (option === '-c' || option === '--shell-mode')) shellMode = true;
      index += values.has(option) && inline === undefined ? 2 : 1;
    } else if (path === null) {
      break;
    } else {
      path = path ? `${path} ${word}` : word;
      index += 1;
      if (subcommands.has(path)) path = null;
      else if (![...subcommands].some((known) => known.startsWith(`${path} `))) return null;
    }
  }
  if (path !== null) return null;
  if (shellMode) return { index, script: words.slice(index).join(' ') };
  index += operands;
  // `uv run app.py` and `uv run -` start Python on the file and on standard input.
  if (name === 'uv' && /^-$|\.pyw?$/i.test(words[index] ?? '')) python = true;
  return { index, python };
}

/**
 * The program a simple command runs as `verb`, its `args` and its index.
 * Assignments, wrappers such as `sudo` and `env`, runners such as `uv run`, and
 * their options and option values are skipped, so `sudo -u root cat .env` runs
 * `cat`. `xargs -a FILE` reads FILE itself, so that file is returned as a hit.
 * `viaRunner` is set when a runner stands before the program.
 */
function resolveProgram(words, cwd, vars) {
  let index = 0;
  let viaRunner = false;
  while (index < words.length) {
    const word = words[index];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(word) || SHELL_KEYWORDS.has(word)) {
      index += 1;
      continue;
    }
    if (RUNNERS.has(baseName(word).toLowerCase())) {
      const started = runnerProgram(words, index);
      if (!started) break;
      index = started.index;
      viaRunner = true;
      if (started.script !== undefined) return { index, viaRunner, verb: 'sh', args: ['-c', started.script] };
      if (started.python) return { index, viaRunner, verb: 'python', args: words.slice(index) };
      continue;
    }
    // A redirection can stand before the program, as in `</dev/null cat file`.
    const redirect = word.match(/^\d*[<>]+(?!\()(.*)$/);
    if (redirect) {
      index += redirect[1] ? 1 : 2;
      continue;
    }
    if (!PASS_THROUGH.has(word)) break;
    const valueOptions = WRAPPER_VALUE_OPTIONS[word] || new Set();
    const wrapper = word;
    index += 1;
    while (index < words.length && words[index].startsWith('-')) {
      const option = words[index];
      if (option === '--') {
        index += 1;
        break;
      }
      const inline = option.match(/^(--[^=]+)=(.*)$/);
      if (wrapper === 'xargs' && inline && XARGS_FILE_OPTIONS.has(inline[1]) && wordIsDotenv(inline[2], cwd, vars)) {
        return { hit: inline[2] };
      }
      if (valueOptions.has(option)) {
        const value = words[index + 1];
        const readsFile = wrapper === 'xargs' && XARGS_FILE_OPTIONS.has(option);
        if (readsFile && value && wordIsDotenv(value, cwd, vars)) return { hit: value };
        index += 2;
      } else {
        index += 1;
      }
    }
  }
  const verb = baseName(words[index] || '').toLowerCase();
  // `python3.12` and `node22` are the interpreter without its version.
  const unversioned = verb.replace(/(?<![\d.])[\d.]+$/, '');
  return { index, viaRunner, verb: INLINE_CODE[unversioned] ? unversioned : verb, args: words.slice(index + 1) };
}

/** The command line `env -S "..."` or `env --split-string=...` runs, or null. */
function envSplitString(words) {
  const at = words.findIndex((word) => baseName(word) === 'env');
  if (at < 0) return null;
  for (let i = at + 1; i < words.length && words[i].startsWith('-'); i += 1) {
    const word = words[i];
    if (word === '-S' || word === '--split-string') return words[i + 1] ?? null;
    if (word.startsWith('--split-string=')) return word.slice('--split-string='.length);
    if (/^-[A-Za-z]*S./.test(word)) return word.slice(word.indexOf('S') + 1);
  }
  return null;
}

/**
 * The command line an argv array runs. `['bash', '-lc', 'cat .env']` runs its
 * script argument, so that is what gets judged, not the shell's own name.
 */
function argvScript(argv) {
  const words = argv.filter((word) => typeof word === 'string');
  const flag = words.findIndex((word) => /^-[A-Za-z]*c$/.test(word));
  return flag >= 0 && flag + 1 < words.length ? words[flag + 1] : words.join(' ');
}

/** The number of the pipeline a simple command belongs to. The innermost mark stands last. */
function pipelineOf(words) {
  return words.findLast((word) => PIPELINE_WORD.test(word))?.match(PIPELINE_WORD)[1];
}

/** The files a simple command redirects its output into. */
function redirectTargets(words) {
  return words.flatMap((word, i) => {
    const redirect = word.match(/^\d*>>?(.*)$/);
    return redirect ? [redirect[1] || words[i + 1] || ''] : [];
  });
}

/**
 * The pipelines that write what they are fed into a file, by the file's base
 * name, as in `cat > run.py <<END` or `tee run.sh <<END`. A later command can
 * run that file. A pipeline that reads such a file notes its writers in `reads`.
 */
function writtenScripts(commands, pipelines, vars) {
  const scripts = new Map();
  for (const words of commands) {
    const pipeline = pipelineOf(words);
    if (pipeline === undefined) continue;
    // `cat run.sh | bash` and `bash < run.sh` feed the file on, so its pipeline reads what the writer was fed.
    const reads = words.some((word) => READ_VERBS.has(baseName(word)));
    for (const [i, word] of words.entries()) {
      const input = word.match(/^\d*<(?!<)(.*)$/);
      const name = input ? input[1] || words[i + 1] || '' : (reads && word);
      const writers = name && scripts.get(baseName(expandVariables(name, vars)));
      if (writers && pipelines[pipeline]) (pipelines[pipeline].reads ??= new Set()).add(writers);
    }
    const targets = redirectTargets(words);
    const tee = words.findIndex((word) => baseName(word) === 'tee');
    if (tee >= 0) targets.push(...words.slice(tee + 1).filter((word) => !/^[-<>]/.test(word)));
    for (const name of targets.map(baseName).filter(Boolean)) scripts.set(name, (scripts.get(name) ?? new Set()).add(pipeline));
  }
  return scripts;
}

/**
 * The first hit `judge` gives for a body fed to a pipeline or to one around it,
 * or null. `clean` holds what this judge already passed, so a body is judged
 * once however many programs are fed it. With `printed` it judges what `echo`
 * and `printf` print and no other body, without it the other way round.
 */
function fedTarget(pipeline, { bodies, pipelines }, clean, judge, printed = false) {
  for (let at = pipeline; pipelines[at] && !clean.has(pipelines[at]); at = pipelines[at].parent) {
    for (const [from, to] of pipelines[at].fed) {
      for (let index = from; index < to; index += 1) {
        const body = bodies[index];
        if (clean.has(index) || (typeof body !== 'string') !== printed) continue;
        for (const text of printed ? body.texts : [body]) {
          const hit = judge(text);
          if (hit) return hit;
        }
        clean.add(index);
      }
    }
    clean.add(pipelines[at]);
  }
  return null;
}

/**
 * The writers of every script that inline code names, as in `bash -c 'sh run.sh'`,
 * `node -e "require('./run')"` or `python3 -m run`.
 */
function writersNamed(code, scripts) {
  const words = new Set(code.split(/[^\w.-]+/).flatMap((word) => [word, word.replace(/^\.+|\.+$/g, '')]));
  return [...scripts].flatMap(([name, writers]) => (words.has(name) || words.has(name.replace(/\.\w+$/, '')) ? [writers] : []));
}

/** The writers of every file that a pipeline or one around it reads. */
function writersRead(pipeline, pipelines) {
  const writers = [];
  for (let at = pipeline; pipelines[at]; at = pipelines[at].parent) {
    writers.push(...(pipelines[at].reads ?? []));
  }
  return writers;
}

/** True when a simple command starts a shell, also inside a container or on another host. */
function startsShell(verb, words) {
  // A program held in a variable, as in `$SHELL <<END`, can be a shell.
  if (SHELL_FED.has(verb) || SCRIPT_SHELLS.has(verb) || verb.startsWith('$')) return true;
  // The name of a shell is a file or a pattern here: `tee docs/bash`, `grep bash`.
  if (READ_VERBS.has(verb)) return false;
  return words.some((word, i) => SCRIPT_SHELLS.has(baseName(word)) && !/^\d*>/.test(word) && !/^\d*>>?$/.test(words[i - 1] ?? ''));
}

/**
 * True when a program with these arguments runs what it reads on its standard
 * input. A script file, a module or inline code makes that input plain data.
 * A shell's `-c` script is judged by runsPipedText.
 */
function runsItsInput(args, codeOptions) {
  const values = codeOptions ? INTERPRETER_VALUES : SHELL_VALUES;
  for (let i = 0; i < args.length; i += 1) {
    const word = args[i];
    const redirect = word.match(/^\d*[<>]+(?!\()(.*)$/);
    // `bash <(echo ...)` runs the output of the substitution, and `bash < <(echo ...)` too.
    if (word.startsWith('<(') || (redirect && args[i + 1]?.startsWith('<('))) return true;
    if (redirect) {
      if (!redirect[1]) i += 1;
    } else if (STANDARD_INPUT.test(word)) {
      return true;
    } else if (codeOptions?.has(word)) {
      // `xargs python3 -c` hands its input over as the code.
      return i + 1 >= args.length;
    } else if (codeOptions ? word === '-m' : /^-[A-Za-z]*s[A-Za-z]*$/.test(word)) {
      return !codeOptions;
    } else if (/^[-+]/.test(word)) {
      if (values.has(word)) i += 1;
    } else if (word !== 'run' || !codeOptions) {
      return false;
    }
  }
  return true;
}

/** How a simple command runs text piped into it: as `code` of an interpreter, as a shell `script` or not at all, null. */
function runsPipedText(verb, args, words) {
  if (INLINE_CODE[verb]) return runsItsInput(args, INLINE_CODE[verb]) ? 'code' : null;
  if (!startsShell(verb, words)) return null;
  if (verb === 'eval') return 'script';
  if (verb === 'source' || verb === '.') return STANDARD_INPUT.test(args[0] ?? '') || args[0]?.startsWith('<(') ? 'script' : null;
  if (verb === 'ssh') {
    const [, ...remote] = args.filter((word, i) => !word.startsWith('-') && !SSH_VALUES.test(args[i - 1] ?? ''));
    return !remote.length || SHELL_NAMED.test(remote.join(' ')) ? 'script' : null;
  }
  const shell = SCRIPT_SHELLS.has(verb) || verb.startsWith('$') ? -1 : words.findLastIndex((word) => SCRIPT_SHELLS.has(baseName(word)));
  const given = shell < 0 ? args : words.slice(shell + 1);
  const flag = given.findIndex((word) => /^-[A-Za-z]*c$/.test(word));
  if (flag < 0) return runsItsInput(given) ? 'script' : null;
  // `xargs bash -c` hands its input over as the script.
  if (flag + 1 >= given.length) return 'script';
  // A `-c` script gets the input too. It runs it through a program of its own, or as a command that an
  // expansion or the placeholder of xargs stands for.
  for (const inner of simpleCommands(restoreDollar(given[flag + 1]))) {
    const program = resolveProgram(inner, '/', new Map());
    if (/^[$`{}@%]/.test(program.verb ?? '')) return 'script';
    const runs = program.verb ? runsPipedText(program.verb, program.args, inner) : null;
    if (runs) return runs;
  }
  return null;
}

/** Every assignment in the commands of one line, so a later `$NAME` can be read. */
function assignedVariables(commands) {
  const vars = new Map();
  for (const words of commands) {
    for (const word of words) {
      const assignment = word.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
      if (assignment) vars.set(assignment[1], expandVariables(assignment[2], vars));
    }
    const at = words.indexOf('printf');
    if (at >= 0 && words[at + 1] === '-v') vars.set(words[at + 2], printfText(words.slice(at + 3).map((word) => expandVariables(word, vars))));
  }
  return vars;
}

/**
 * The dotenv path a shell command reads or redirects into, or null.
 * @param {string|string[]} command - A command string, or an argv array as Codex sends it.
 * @param {string} [cwd] - Directory relative paths and globs resolve against.
 * @param {number} [depth] - Nesting level of a substitution or `-c` script; callers pass 0.
 * @param {{powershell?: boolean, carried?: {bodies: (string|object)[], pipelines: object[]}|null, prose?: boolean}} [options] -
 *   `powershell` makes the backtick the escape character. `carried` is set on the second look, over the
 *   output of commandLinesOnly. `prose` is set for a part of a text that may be a comment or a body, where
 *   only the second look on the whole text can tell a redirection or a pipe from words.
 * @returns {string|null} The word or name that targets a dotenv file.
 */
function shellDotenvTarget(command, cwd = process.cwd(), depth = 0, { powershell = false, carried = null, prose = false } = {}) {
  const text = Array.isArray(command) ? argvScript(command) : command;
  // No substring pre-filter: the shell joins `.e"nv"` into `.env` only after tokenizing.
  if (typeof text !== 'string' || !text || depth > MAX_SHELL_NESTING) return null;
  if (depth === 0 && !carried) listedDotenvNames.clear();
  const escape = powershell ? '`' : '\\';
  const second = { bodies: [], pipelines: [] };
  const lines = carried ? text : commandLinesOnly(text, { powershell, carried: second });
  const mayHoldProse = prose || lines !== text;
  for (const body of substitutionBodies(text, escape)) {
    const hit = shellDotenvTarget(body, cwd, depth + 1, { powershell, carried, prose: mayHoldProse });
    if (hit) return hit;
  }
  // `f=.env; cat "$f"` reads the file through a variable, so every assignment
  // in the line is remembered before any word is judged.
  const marked = simpleCommands(expandProducers(text, escape), escape, { splitRedirects: !mayHoldProse });
  const commands = carried ? marked.map((words) => words.filter((word) => !PIPELINE_WORD.test(word))) : marked;
  const vars = assignedVariables(commands);
  // Each word costs file lookups, so a word that repeats is looked up once.
  const known = new Map();
  const namesDotenv = (word) => {
    if (!known.has(word)) known.set(word, wordIsDotenv(word, cwd, vars));
    return known.get(word);
  };
  const scripts = carried ? writtenScripts(marked, carried.pipelines, vars) : null;
  const clean = { code: new Set(), opened: new Set(), script: new Set(), printedCode: new Set(), printedScript: new Set() };
  let namedInText;
  const asCode = (body) => dotenvNamedInCode(body);
  const asScript = (body) => shellDotenvTarget(body, cwd, depth + 1);
  for (const [position, words] of commands.entries()) {
    for (let i = 0; i < words.length; i += 1) {
      const redirect = words[i].match(/^\d*(?:<>?|>>?)(.*)$/);
      if (!redirect) continue;
      const target = redirect[1] || words[i + 1];
      if (target && namesDotenv(target)) return target;
    }
    // `for f in .env; do cat "$f"; done` hands the file to the loop body by name.
    if (words[0] === 'for' && words[2] === 'in') {
      const looped = words.slice(3).find((word) => namesDotenv(word));
      if (looped) return looped;
    }
    const split = envSplitString(words);
    const splitHit = split ? shellDotenvTarget(restoreDollar(withoutMarks(split)), cwd, depth + 1, { prose: mayHoldProse }) : null;
    if (splitHit) return splitHit;
    const program = resolveProgram(words, cwd, vars);
    if (program.hit) return program.hit;
    const { verb, args } = program;
    if (carried) {
      // The second look knows which body each program is fed or finds in a
      // script file, so it judges those bodies and no other.
      const pipeline = pipelineOf(marked[position]);
      const hit = (INLINE_CODE[verb] ? fedTarget(pipeline, carried, clean.code, asCode) : null)
        ?? (startsShell(verb, words) ? fedTarget(pipeline, carried, clean.script, asScript) : null);
      if (hit) return hit;
      if (carried.printed && !prose) {
        // What `echo` or `printf` prints counts only for a program that runs its input. Elsewhere it is data.
        const named = verb.startsWith('$') ? baseName(expandVariables(verb, vars)).toLowerCase() || verb : verb;
        const runs = runsPipedText(named, args, words);
        const printed = (runs === 'code' && fedTarget(pipeline, carried, clean.printedCode, asCode, true))
          || (runs === 'script' && fedTarget(pipeline, carried, clean.printedScript, asScript, true));
        if (printed) return printed;
      }
      // Only the file a program runs is a script. A later argument is its data. Code in a
      // file counts when it opens the name, since scripts that only mention it are common.
      const takesScript = INLINE_CODE[verb] || SCRIPT_SHELLS.has(verb) || SHELL_FED.has(verb);
      const file = takesScript ? args.find((word) => !/^[-<>]/.test(word)) : words[program.index];
      const isShell = startsShell(verb, words);
      const inline = split ?? (takesScript && args.some((word) => /^-[A-Za-z]*[cempr]$/.test(word)) ? args.join(' ') : null);
      const ran = [
        ...(inline && scripts.size ? writersNamed(withoutMarks(inline), scripts) : []),
        scripts.get(baseName(expandVariables(file ?? '', vars))) ?? [],
        ...(scripts.size && (takesScript || isShell) ? writersRead(pipeline, carried.pipelines) : []),
      ];
      const judges = [[clean.opened, dotenvOpenedInCode]];
      if (!INLINE_CODE[verb] || (inline && SHELL_NAMED.test(inline))) judges.push([clean.script, asScript]);
      for (const writers of ran) {
        for (const [passed, judge] of judges) {
          // All writers of a file are judged once, however often the file is run.
          if (passed.has(writers)) continue;
          for (const writer of writers) {
            const written = fedTarget(writer, carried, passed, judge);
            if (written) return written;
          }
          passed.add(writers);
        }
      }
    } else if (!program.viaRunner && (INLINE_CODE[verb] || SCRIPT_SHELLS.has(verb))) {
      // A here-document feeds the interpreter its program on stdin, so the
      // program is in the command text: `python3 - <<'PY' ... open('.env')`.
      // Behind a runner the second look judges the body on its own instead.
      // The answer is the same for every interpreter in the line, so it is looked up once.
      if (namedInText === undefined) {
        namedInText = /<<-?\s*['"\\]?\w/.test(text) ? dotenvNamedInCode(restoreDollar(text)) : null;
      }
      if (namedInText) return namedInText;
    }
    if (SCRIPT_SHELLS.has(verb)) {
      const flag = args.findIndex((word) => /^-[A-Za-z]*c$/.test(word));
      const script = flag >= 0 && args[flag + 1] ? restoreDollar(withoutMarks(args[flag + 1])) : null;
      const hit = script ? shellDotenvTarget(script, cwd, depth + 1, { prose: mayHoldProse }) : null;
      if (hit) return hit;
      // `bash -c 'cat "$1"' _ .env` hands the file to the script as an argument.
      // `bash append.sh .env` hands it to a script file the same way.
      const rest = script ? args.slice(flag + 2) : args.filter((word) => !word.startsWith('-'));
      const passed = rest.find((word) => namesDotenv(word));
      if (passed) return passed;
      continue;
    }
    if (INLINE_CODE[verb]) {
      const flag = args.findIndex((word) => INLINE_CODE[verb].has(word));
      const named = flag >= 0 && args[flag + 1] ? dotenvNamedInCode(restoreDollar(args[flag + 1])) : null;
      if (named) return named;
      // Inline code can open any file it is handed, so `node -e '...' .env`
      // counts even though the code never names the file.
      // A script file is code too, so `node append.js .env` counts the same
      // way. Only the interpreter's own options, such as `--env-file=.env`,
      // and the guard's own value-free CLI, are left alone when there is no inline code.
      const passed = flag >= 0
        ? args.find((word, i) => i !== flag + 1 && namesDotenv(word))
        : !GUARD_CLI.test(args.find((word) => !word.startsWith('-')) ?? '')
          && args.find((word, i) => !word.startsWith('-') && args[i - 1] !== '--env-file' && namesDotenv(word));
      if (passed) return passed;
      continue;
    }
    if (verb === 'eval' && args.length) {
      // `eval "$(echo 'cat file')"` runs the text it is handed.
      const evaluated = shellDotenvTarget(restoreDollar(withoutMarks(args.join(' '))), cwd, depth + 1, { prose: mayHoldProse });
      if (evaluated) return evaluated;
    }
    if (!READ_VERBS.has(verb)) continue;
    const hit = fileArguments(verb, args).find((word) => namesDotenv(word));
    if (hit) return hit;
  }
  // A quote in a comment or a here-document body opens a string for the split
  // above, which then swallows every later command. So a text that holds either
  // is judged once more on its command lines alone. This can only add a refusal.
  if (carried || lines === text) return null;
  const printed = second.bodies.filter((body) => typeof body !== 'string');
  if (printed.length) {
    second.printed = true;
    const known = assignedVariables(simpleCommands(expandProducers(lines, escape), escape));
    for (const body of printed) {
      body.texts = printedTexts(body.verb, body.operands.map((word) => restoreOperators(expandVariables(word, known))));
    }
  }
  return shellDotenvTarget(lines, cwd, depth, { powershell, carried: second, prose });
}

/** Every key the dotenv files directly in `cwd` define. Names only, never a value. */
function loadedDotenvKeys(cwd) {
  const keys = new Set();
  let names;
  try {
    names = fs.readdirSync(path.resolve(cwd));
  } catch {
    return keys;
  }
  for (const name of names) {
    if (!isDotenvName(name)) continue;
    const listed = listKeys(name, cwd);
    if (listed.ok) listed.keys.forEach((key) => keys.add(key));
  }
  return keys;
}

/** The dotenv key a shell word expands, as `$KEY`, `${KEY}` or PowerShell's `$env:KEY`, or null. */
function loadedKeyInWord(word, keys) {
  for (const match of String(word).matchAll(/\$(?:env:)?\{?([A-Za-z_][A-Za-z0-9_]*)/gi)) {
    if (keys.has(match[1])) return match[1];
  }
  return null;
}

/**
 * What a shell command would print from the process environment, or null.
 * For a runtime that loads the project's dotenv file into its own process,
 * where the shell inherits those values and no file is ever opened. A command
 * that only uses a variable, such as `psql "$DATABASE_URL"`, stays allowed:
 * the value then goes to the program, not to the output.
 * @param {string|string[]} command
 * @param {Set<string>} keys - The keys the project's dotenv files define.
 * @param {number} [depth] - Nesting level of a substitution or `-c` script; callers pass 0.
 * @param {{powershell?: boolean}} [options]
 * @returns {string|null} The command or variable that would be printed.
 */
function loadedEnvTarget(command, keys, depth = 0, { powershell = false } = {}) {
  const text = Array.isArray(command) ? argvScript(command) : command;
  if (typeof text !== 'string' || !text || depth > MAX_SHELL_NESTING) return null;
  const escape = powershell ? '`' : '\\';
  for (const body of substitutionBodies(text, escape)) {
    const hit = loadedEnvTarget(body, keys, depth + 1, { powershell });
    if (hit) return hit;
  }
  const noVars = new Map();
  for (const words of simpleCommands(text, escape)) {
    const split = envSplitString(words);
    const splitHit = split ? loadedEnvTarget(restoreDollar(split), keys, depth + 1) : null;
    if (splitHit) return splitHit;
    // A here-string prints its word into the command's input: `cat <<< "$KEY"`.
    const fed = words
      .map((word, i) => (word.startsWith('<<<') ? loadedKeyInWord(word.slice(3) || words[i + 1], keys) : null))
      .find(Boolean);
    if (fed) return `$${fed}`;
    const { index = words.length, verb, args } = resolveProgram(words, '/', noVars);
    // `env` with no program after it prints the environment.
    if (index >= words.length) {
      if (words.slice(0, index).includes('env')) return 'env';
      continue;
    }
    const operands = args.filter((word) => !word.startsWith('-') && !/^\d*[<>]/.test(word));
    if (verb === 'printenv') {
      if (!operands.length) return 'printenv';
      const named = operands.find((word) => keys.has(word));
      if (named) return `printenv ${named}`;
    } else if (VARIABLE_LISTERS.has(verb)) {
      // `set -e` and `export NAME=value` change the shell; only the listing forms print.
      const lists = verb === 'set' ? !args.length : !operands.length;
      if (lists) return verb;
      const named = verb !== 'set' && args.some((word) => /^-[A-Za-z]*p/.test(word))
        ? operands.find((word) => keys.has(word))
        : null;
      if (named) return `${verb} -p ${named}`;
    } else if (POWERSHELL_LISTERS.has(verb) && operands.some((word) => /^env:/i.test(word))) {
      return `${verb} Env:`;
    } else if (PRINTERS.has(verb)) {
      const printed = args.map((word) => loadedKeyInWord(word, keys)).find(Boolean);
      if (printed) return `$${printed}`;
    } else if (SCRIPT_SHELLS.has(verb)) {
      const flag = args.findIndex((word) => /^-[A-Za-z]*c$/.test(word));
      const hit = flag >= 0 && args[flag + 1] ? loadedEnvTarget(restoreDollar(args[flag + 1]), keys, depth + 1) : null;
      if (hit) return hit;
    } else if (INLINE_CODE[verb]) {
      // Inline code reads the environment by variable name, so a dotenv key named in it counts.
      const flag = args.findIndex((word) => INLINE_CODE[verb].has(word));
      const code = flag >= 0 ? restoreDollar(args[flag + 1] ?? '') : '';
      const named = [...keys].find((key) => new RegExp(`(?<![A-Za-z0-9_])${key}(?![A-Za-z0-9_])`).test(code));
      if (named) return named;
    }
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. POLICY EVALUATION (runtime-neutral)
// ─────────────────────────────────────────────────────────────────────────────

function loadedEnvRefusal(target) {
  return `env-secret-guard: ${target} would print a value this runtime loaded from the project's dotenv file, `
    + 'and those values must not reach the model. Use the variable without printing it, '
    + `or compare a value without seeing it: run ${CLI_HINT}.`;
}

function refusal(target, extraHint) {
  const hint = extraHint ? `${extraHint}, or run ${CLI_HINT}` : `run ${CLI_HINT}`;
  return `env-secret-guard: ${target} is a dotenv file and its values must not reach the model. `
    + `To inspect it without values, ${hint}.`;
}

/**
 * Decide whether a pending tool call may run.
 * @param {{tool: string, input: unknown, cwd?: string, hint?: string, loadedEnv?: boolean}} request
 *   `hint` names runtime-native tools the refusal should mention first.
 *   `loadedEnv` is set by a runtime that loads the project's dotenv file into
 *   its own process; a shell command that would print one of those values is then refused too.
 * @returns {{decision: 'allow'|'deny', reason: string|null}}
 */
function evaluateToolCall({ tool, input, cwd = process.cwd(), hint, loadedEnv = false } = {}) {
  const allow = { decision: 'allow', reason: null };
  const name = String(tool || '').toLowerCase();
  const deny = (reason) => {
    recordEvent(cwd, `${name}: ${reason}`);
    return { decision: 'deny', reason };
  };
  if (SHELL_TOOLS.has(name)) {
    const command = input && typeof input === 'object'
      ? (input.command ?? input.cmd ?? input.script ?? input.code ?? input.input)
      : input;
    const powershell = name === 'powershell';
    for (const candidate of [command, ...wrappedShellCommands(command)]) {
      const target = shellDotenvTarget(candidate, cwd, 0, { powershell });
      if (target) return deny(refusal(target, hint));
    }
    const text = Array.isArray(command) ? argvScript(command) : command;
    // The second look, for the reason shellDotenvTarget gives. These two checks need no body, so the marks go too.
    const lines = typeof text === 'string' ? withoutMarks(commandLinesOnly(text, { powershell })) : text;
    const second = lines === text ? null : lines;
    const guarded = shellGuardFolderTarget(command, powershell, { splitRedirects: second === null }) ?? shellGuardFolderTarget(second, powershell);
    if (guarded) return deny(guardFolderRefusal(guarded));
    const keys = loadedEnv ? loadedDotenvKeys(cwd) : null;
    const printed = keys && keys.size
      ? loadedEnvTarget(command, keys, 0, { powershell }) ?? loadedEnvTarget(second, keys, 0, { powershell })
      : null;
    return printed ? deny(loadedEnvRefusal(printed)) : allow;
  }
  if (!FILE_TOOLS.has(name)) return allow;
  const paths = pathsFromToolInput(input);
  const target = paths.find((candidate) => isDotenvPath(candidate, cwd));
  if (target) return deny(refusal(target, hint));
  const guarded = WRITE_TOOLS.has(name) ? paths.find((candidate) => GUARD_FOLDER.test(candidate)) : null;
  return guarded ? deny(guardFolderRefusal(guarded)) : allow;
}

/**
 * The shell commands inside a code-mode tool call. Codex sends its `exec` tool
 * a small JavaScript program such as `tools.exec_command({cmd: "cat .env"})`,
 * so the command the shell runs is a string literal inside that program.
 */
function wrappedShellCommands(code) {
  if (typeof code !== 'string' || !code.includes('exec_command')) return [];
  const commands = [];
  for (const match of code.matchAll(/["']?\b(?:cmd|command)["']?\s*:\s*("(?:[^"\\]|\\.)*")/g)) {
    try {
      commands.push(JSON.parse(match[1]));
    } catch {
      // A literal that is not valid JSON is left to the plain text check.
    }
  }
  return commands;
}

function guardFolderRefusal(target) {
  return `env-secret-guard: ${target} is part of the guard itself and an agent may not change it. `
    + `A person can, or can start the session with ${DISABLE_ENV}=1 to work on the guard.`;
}

/** The guard file a shell command redirects output into, or null. Reading the guard's code stays allowed. */
function shellGuardFolderTarget(command, powershell, options) {
  const text = Array.isArray(command) ? argvScript(command) : command;
  if (typeof text !== 'string' || !text) return null;
  for (const words of simpleCommands(text, powershell ? '`' : '\\', options)) {
    for (let i = 0; i < words.length; i += 1) {
      const redirect = words[i].match(/^\d*>>?(.*)$/);
      const target = redirect ? restoreDollar(redirect[1] || words[i + 1] || '') : '';
      if (target && GUARD_FOLDER.test(target)) return target;
    }
  }
  return null;
}

/**
 * True unless the guard was switched off for this process. The switch is read
 * from the environment only: a flags file in the checkout is one an agent can
 * write, and a guard the agent can switch off guards nothing.
 * @param {NodeJS.ProcessEnv} [env]
 */
function isGuardEnabled(env = process.env) {
  const on = (value) => typeof value === 'string' && /^(?:1|true|yes|on)$/i.test(value.trim());
  return !on(env[DISABLE_ENV]) && !on(env[MASTER_DISABLE_ENV]);
}

/**
 * Append one line to the guard's event log in the project's runtime-state
 * folder, when the project has one. The line holds a tool name and a path,
 * never a value. A logging failure is swallowed: it must not change a decision.
 */
function recordEvent(cwd, line) {
  try {
    const state = path.join(path.resolve(cwd), ...EVENT_LOG.slice(0, 3));
    if (!fs.existsSync(state)) return;
    const logPath = path.join(state, EVENT_LOG[3]);
    try {
      if (fs.statSync(logPath).size >= MAX_EVENT_LOG_BYTES) fs.renameSync(logPath, `${logPath}.1`);
    } catch {
      // A missing log is the normal first-write case.
    }
    fs.appendFileSync(logPath, `${new Date().toISOString()} ${String(line).replace(/\s+/g, ' ').slice(0, 400)}\n`);
  } catch {
    // Swallowed on purpose, see above.
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. VALUE-FREE INSPECTION
// ─────────────────────────────────────────────────────────────────────────────

/** The index of the quote that closes a quoted dotenv value, or -1. Only a double quote honours backslash escapes. */
function closingQuote(body, quote) {
  for (let i = 0; i < body.length; i += 1) {
    if (quote === '"' && body[i] === '\\') i += 1;
    else if (body[i] === quote) return i;
  }
  return -1;
}

/**
 * Parse dotenv text into entries and the 1-based line numbers that fail to
 * parse, the way dotenv reads it: a quoted value may span lines, may be
 * followed by a `#` comment, and a double-quoted value expands `\n` and `\r`.
 * @param {string} text
 * @returns {{entries: {key: string, value: string}[], invalidLines: number[]}}
 */
function parseDotenv(text) {
  const entries = [];
  const invalidLines = [];
  const lines = String(text).split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line || line.startsWith('#')) continue;
    const assignment = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!assignment) {
      invalidLines.push(index + 1);
      continue;
    }
    const value = assignment[2];
    const quote = value[0];
    if (quote !== '"' && quote !== "'" && quote !== '`') {
      entries.push({ key: assignment[1], value: value.replace(/\s+#.*$/, '').trim() });
      continue;
    }
    const start = index;
    let body = value.slice(1);
    let close = closingQuote(body, quote);
    while (close < 0 && index + 1 < lines.length) {
      index += 1;
      body += `\n${lines[index]}`;
      close = closingQuote(body, quote);
    }
    // Only a `#` comment may follow the closing quote. An unclosed quote marks
    // its own line invalid and leaves the lines after it to be read normally.
    if (close < 0 || !/^\s*(?:#.*)?$/.test(body.slice(close + 1).split('\n')[0])) {
      invalidLines.push(start + 1);
      index = start;
      continue;
    }
    const raw = body.slice(0, close);
    entries.push({ key: assignment[1], value: quote === '"' ? raw.replace(/\\n/g, '\n').replace(/\\r/g, '\r') : raw });
  }
  return { entries, invalidLines };
}

/**
 * Resolve a file an inspection request names. Only a dotenv file or the
 * template may be inspected, and only inside the project directory.
 * @returns {string|null} The absolute path, or null when the request is refused.
 */
function resolveInspectable(filePath, cwd) {
  if (typeof filePath !== 'string' || !filePath.trim()) return null;
  let root;
  let real;
  try {
    root = fs.realpathSync.native(path.resolve(cwd));
    real = fs.realpathSync.native(path.resolve(root, filePath.trim()));
  } catch {
    return null;
  }
  const relative = path.relative(root, real);
  if (relative.startsWith('..') || path.isAbsolute(relative)) return null;
  const base = path.basename(real);
  return isDotenvName(base) || base === ALLOWED_TEMPLATE ? real : null;
}

function readInspectable(filePath, cwd) {
  const resolved = resolveInspectable(filePath, cwd);
  if (!resolved) return { error: 'Refused: not a dotenv file inside the project.' };
  try {
    // A FIFO would block the synchronous read forever and a huge file would
    // exhaust the host, and both run inside the agent's own process.
    const stat = fs.statSync(resolved);
    if (!stat.isFile()) return { error: 'Refused: not a regular file.' };
    if (stat.size > MAX_DOTENV_BYTES) return { error: 'Refused: the dotenv file is too large to inspect.' };
    return { parsed: parseDotenv(fs.readFileSync(resolved, 'utf8')) };
  } catch {
    return { error: 'Unable to read the dotenv file.' };
  }
}

/**
 * The keys a dotenv file defines, never their values.
 * @param {string} filePath
 * @param {string} [cwd]
 * @returns {{ok: true, keys: string[], valid: boolean} | {ok: false, error: string}}
 */
function listKeys(filePath, cwd = process.cwd()) {
  const { parsed, error } = readInspectable(filePath, cwd);
  if (error) return { ok: false, error };
  return { ok: true, keys: parsed.entries.map(({ key }) => key), valid: parsed.invalidLines.length === 0 };
}

/**
 * Whether every line parses, with the line numbers that do not.
 * @param {string} filePath
 * @param {string} [cwd]
 * @returns {{ok: true, valid: boolean, invalidLines: number[]} | {ok: false, error: string}}
 */
function validate(filePath, cwd = process.cwd()) {
  const { parsed, error } = readInspectable(filePath, cwd);
  if (error) return { ok: false, error };
  return { ok: true, valid: parsed.invalidLines.length === 0, invalidLines: parsed.invalidLines };
}

/**
 * HMAC-SHA256 of one key's value, keyed by the pepper in the environment.
 * Two equal digests mean equal values. Without the pepper a digest of a short
 * secret could be brute-forced, so no pepper means no digest.
 * @param {string} filePath
 * @param {string} key
 * @param {string} [cwd]
 * @param {Record<string, string|undefined>} [env] - Where the pepper is read from.
 * @returns {{ok: true, key: string, algorithm: 'hmac-sha256', fingerprint: string} | {ok: false, error: string}}
 */
function fingerprint(filePath, key, cwd = process.cwd(), env = process.env) {
  if (typeof key !== 'string' || !DOTENV_KEY.test(key)) return { ok: false, error: 'Refused: invalid key name.' };
  const pepper = env[PEPPER_ENV];
  if (!pepper) return { ok: false, error: `Fingerprint unavailable: set ${PEPPER_ENV} in the environment.` };
  const { parsed, error } = readInspectable(filePath, cwd);
  if (error) return { ok: false, error };
  // dotenv keeps the last of a repeated key, so the fingerprint does too.
  const entry = parsed.entries.filter((candidate) => candidate.key === key).pop();
  if (!entry) return { ok: false, error: 'Key not found.' };
  const digest = crypto.createHmac('sha256', pepper).update(entry.value).digest('hex');
  // No length: an exact length narrows an offline search for a short secret.
  return { ok: true, key, algorithm: 'hmac-sha256', fingerprint: digest };
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  CONCERN,
  PEPPER_ENV,
  DISABLE_ENV,
  SHELL_TOOLS,
  evaluateToolCall,
  isGuardEnabled,
  recordEvent,
  isDotenvName,
  isDotenvPath,
  pathsFromToolInput,
  shellDotenvTarget,
  loadedEnvTarget,
  parseDotenv,
  listKeys,
  validate,
  fingerprint,
};
