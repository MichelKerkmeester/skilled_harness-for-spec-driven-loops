// ───────────────────────────────────────────────────────────────────
// MODULE: Public Export
// ───────────────────────────────────────────────────────────────────
//
// One command builds the public bots tree from one commit of this
// repository and pushes nothing. The tree comes only from a git
// archive of that commit so that local leftovers in the working
// folder cannot slip in. Rules decide what travels and the longest
// prefix wins. A file below the bots skill with no rule stops the
// export so that a forgotten file is found here and not by a user.
// A rule that decides no file also stops the export so that the
// table cannot rot in silence. Scans for secrets and private names
// and broken links run over the finished tree before anything is
// moved into the named output folder. An error therefore leaves
// that folder empty and removes every temp folder.

import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  accessSync,
  chmodSync,
  constants,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { delimiter, dirname, join, relative, resolve, sep } from 'node:path';
import { posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const BOT_SKILL = '.skilled/skills/system-skilled-bots';
const BACKEND = `${BOT_SKILL}/backend`;
const ASSETS_PREFIX = `${BOT_SKILL}/assets/public-repo`;
const KNOWN_VALUES = `${BOT_SKILL}/assets/public-export-known-values.json`;
const PLAYBOOK = `${BOT_SKILL}/manual-testing-playbook/terminal-screen/ui-download-verified-release.md`;
const BOTS_CLI = '.skilled/bin/bots.cjs';
const ENGINE_FILES_SCRIPT = `${BACKEND}/scripts/engine-files.mjs`;
const ENGINE_ROOT = '.skilled/skills/system-deep-loop/runtime';
const ENGINE_PACKAGE = `${ENGINE_ROOT}/package.json`;
const ENGINE_LOCK = `${ENGINE_ROOT}/package-lock.json`;
const UI_LINE = /^const UI_RELEASE_REPO = '([^'\r\n]+)';$/gm;
const REPO_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const SHA256_PATTERN = /^[0-9a-f]{64}$/i;

/** One travelling rule. The reason stays empty because travel needs no excuse. */
function travel(prefix) {
  return { prefix, travels: true };
}

/** One staying rule with the short reason a reader needs to judge it. */
function stay(prefix, reason) {
  return { prefix, travels: false, reason };
}

/**
 * The rule table. Each part of the bots skill is listed on its own
 * and no rule covers the skill as a whole, so a new part cannot
 * travel or stay by accident. The longest matching prefix decides.
 * A prefix that ends in a dash matches file names by that prefix,
 * which lets one rule cover a family of suites in one folder.
 */
export const RULES = [
  travel('LICENSE'),
  travel('.github/workflows/bots-image.yml'),
  travel('.github/workflows/bots-ui-release.yml'),
  travel(BOTS_CLI),
  travel('.skilled/bin/worktree-session.sh'),
  travel('.skilled/bin/worktree-reaper.sh'),
  travel('.skilled/bin/fsmonitor-daemon-reaper.sh'),
  travel('.skilled/bin/heavy-run'),
  travel('.skilled/scripts/git-hooks/lib/bounded-git.sh'),
  travel('.skilled/skills/sk-code/shared/scripts/lib/repository-identity.cjs'),
  travel('.skilled/skills/sk-git/scripts/worktree-naming.sh'),
  travel('.skilled/skills/sk-git/scripts/worktree-provision-paths.txt'),
  travel('.skilled/hooks/goal/bin/goal.cjs'),
  travel('.skilled/hooks/goal/lib/goal-core.cjs'),
  travel('.skilled/hooks/goal/lib/goal-slice.cjs'),
  travel('.skilled/hooks/env-secret-guard/lib/env-secret-guard.cjs'),
  travel('.skilled/hooks/shared/hook-flags.cjs'),
  travel('.skilled/hooks/shared/payload-dir.mjs'),
  travel('.skilled/hooks/shared/env-aliases.cjs'),
  travel('.skilled/commands/bots'),
  travel('.skilled/commands/doctor/bots.md'),
  travel('.skilled/commands/doctor/assets/doctor-bots-auto.yaml'),
  travel('.skilled/commands/doctor/assets/doctor-bots-confirm.yaml'),
  travel('.skilled/commands/doctor/assets/doctor-bots-presentation.txt'),
  travel('.claude/commands/bots'),
  travel('.claude/commands/doctor/bots.md'),
  travel('.vibe/config.toml'),
  travel('.vibe/plugins/repo-guards/env-secret-guard.mjs'),
  travel('.vibe/plugins/repo-guards/lib/hook-io.mjs'),
  travel('.vibe/plugins/repo-guards/render-home-hooks.cjs'),
  ...[
    'ARCHITECTURE.md',
    'INSTALL-GUIDE.md',
    'README.md',
    'ROUTER.md',
    'SKILL.md',
    'THIRD-PARTY-NOTICES.md',
    'USER-GUIDE.md',
    'WORK-IN-PROGRESS.md',
    'command-metadata.json',
    'description.json',
    'graph-metadata.json',
    'hub-router.json',
    'leaf-manifest.json',
    'mode-registry.json',
  ].map((name) => travel(`${BOT_SKILL}/${name}`)),
  travel(`${BOT_SKILL}/app`),
  travel(`${BOT_SKILL}/assets`),
  travel(`${BOT_SKILL}/backend`),
  travel(`${BOT_SKILL}/changelog`),
  travel(`${BOT_SKILL}/docker`),
  travel(`${BOT_SKILL}/manual-testing-playbook`),
  travel(`${BOT_SKILL}/references`),
  travel(`${BOT_SKILL}/scripts`),
  travel(`${BOT_SKILL}/skilled-bot-creation`),
  travel(`${BOT_SKILL}/skilled-bot-execution`),
  travel(`${BOT_SKILL}/skilled-bot-scheduling`),
  travel(`${BOT_SKILL}/skilled-bot-status`),
  travel(`${BOT_SKILL}/skilled-bot-cloud`),
  travel(`${BACKEND}/tests`),
  stay(`${BOT_SKILL}/assets/public-repo`, 'these files are copied to the root of the new tree with new names'),
  stay(`${BOT_SKILL}/assets/recipes/factory-`, 'factory recipes stay with the factory'),
  stay(`${BOT_SKILL}/backend/factory`, 'the software factory stays in the source repository'),
  stay(`${BOT_SKILL}/manual-testing-playbook/z_benchmark`, 'benchmarks stay in the source repository'),
  stay(`${BOT_SKILL}/references/feature-catalog/features--software-factory.md`, 'factory feature entries stay with the factory'),
  stay(`${BOT_SKILL}/manual-testing-playbook/factory`, 'factory playbook cases stay with the factory'),
  stay(`${BOT_SKILL}/scripts/factory.cjs`, 'the factory front door stays with the factory folder'),
  stay(`${BOT_SKILL}/scripts/public-export.mjs`, 'the export script stays in the source repository'),
  stay(KNOWN_VALUES, 'the known values list belongs to the export scan in the source repository'),
  stay(`${BACKEND}/tests/factory-`, 'factory suites cannot load without the factory folder'),
  stay(`${BACKEND}/tests/public-export.vitest.ts`, 'this suite tests the export script and that script stays in the source repository'),
  stay(`${BACKEND}/tests/support/factory-support.ts`, 'only factory suites use this support file and it loads the factory folder'),
  stay(`${BACKEND}/tests/support/factory-publisher-support.ts`, 'only factory suites use this support file and it loads factory support'),
  stay(`${BACKEND}/tests/support/factory-feeder-driver.cjs`, 'only factory suites run this driver'),
  stay(`${BACKEND}/tests/support/factory-publish-driver.cjs`, 'only factory suites run this driver'),
  stay(`${BACKEND}/tests/support/fake-clickup.ts`, 'only factory suites use this fake'),
];

/** Stop the export with one plain sentence that says what to do. */
function refuse(message) {
  throw new Error(message);
}

/** True when the rule prefix covers the path. */
function ruleMatches(prefix, path) {
  if (path === prefix) return true;
  if (prefix.endsWith('-')) return path.startsWith(prefix);
  return path.startsWith(`${prefix}/`);
}

/** The deciding rule for one path or null when no rule covers it. */
function decidingRule(path) {
  let best = null;
  for (const rule of RULES) {
    if (!ruleMatches(rule.prefix, path)) continue;
    if (best === null || rule.prefix.length > best.prefix.length) best = rule;
  }
  return best;
}

/** Normalize a repo path and give the empty string to the root. */
function normalizeRepoPath(path) {
  const normalized = posix.normalize(path.split('\\').join('/'));
  if (normalized === '.') return '';
  return normalized.replace(/\/+$/, '');
}

/** Join two repo paths and normalize the result. */
function joinRepoPath(left, right) {
  return normalizeRepoPath(left === '' ? right : posix.join(left, right));
}

/** True when a normalized repo path climbs out of the root. */
function escapesRoot(path) {
  return path === '..' || path.startsWith('../');
}

/** The ancestor folders of one repo path including the root. */
function ancestorFolders(path) {
  const folders = [''];
  const parts = path.split('/').filter((part) => part !== '');
  for (let index = 1; index < parts.length; index += 1) {
    folders.push(parts.slice(0, index).join('/'));
  }
  return folders;
}

/** Every folder that holds at least one of the paths. */
function folderSetOf(paths) {
  const folders = new Set();
  for (const path of paths) {
    for (const folder of ancestorFolders(path)) folders.add(folder);
  }
  return folders;
}

/** Escape a text for use inside a regular expression. */
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Find an executable file on PATH and give its absolute path or null. */
function findOnPath(name, env, cwd) {
  const pathValue = env.PATH ?? '';
  for (const entry of pathValue.split(delimiter)) {
    const folder = entry === '' ? cwd : resolve(cwd, entry);
    const candidate = join(folder, name);
    try {
      accessSync(candidate, constants.X_OK);
      if (statSync(candidate).isFile()) return candidate;
    } catch {
      continue;
    }
  }
  return null;
}

/** Reduce a text to lower case words, so that line breaks, punctuation and invisible characters hide nothing. */
function plainWords(text) {
  return text
    .normalize('NFKC')
    .replace(/\p{Cf}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Co}]+/gu, ' ');
}

/** A code point as text, or a space when the number names none. */
function codePointText(digits, radix) {
  const point = Number.parseInt(digits, radix);
  return point <= 0x10ffff ? String.fromCodePoint(point) : ' ';
}

/** Read a text the way a browser or a parser shows it: web escapes, entities, string escapes and tags. */
function decodedText(text) {
  let current = text;
  // An escape can itself be escaped, and three rounds undo more than any page here nests.
  for (let round = 0; round < 3; round += 1) {
    const next = decodeEntities(
      current
        .replace(/(?:%[0-9a-f]{2})+/gi, (run) => Buffer.from(run.replaceAll('%', ''), 'hex').toString('utf8'))
        .replace(/&#x([0-9a-f]{1,6});/gi, (_, digits) => codePointText(digits, 16))
        .replace(/&#([0-9]{1,7});/g, (_, digits) => codePointText(digits, 10))
        .replace(/\\u\{?([0-9a-f]{4,6})\}?/gi, (_, digits) => codePointText(digits, 16))
        .replace(/&nbsp;/g, ' ')
        .replace(/&shy;/g, '')
        .replace(/\\[nrt]/g, ' '),
    );
    if (next === current) break;
    current = next;
  }
  return current.replace(/<[^<>]{1,300}>/g, ' ');
}

/** The first listed name one text holds in any readable form, or null. The public addresses do not count. */
function nameIn(text, names, addresses) {
  for (const form of new Set([text, decodedText(text)])) {
    let open = form;
    for (const address of addresses) {
      // The mark keeps the words around a removed address apart.
      if (address !== '') open = open.replace(new RegExp(escapeRegExp(address), 'gi'), '\uE000');
    }
    const words = plainWords(open);
    for (const name of names) {
      if (name.forms.some((form) => words.includes(form))) return name;
    }
  }
  return null;
}

/** Read a names file into entries with their line numbers. */
function readNames(file, cwd) {
  const absolute = resolve(cwd, file);
  let text;
  try {
    text = readFileSync(absolute, 'utf8');
  } catch {
    refuse('Refusing because the names file cannot be read, so give an existing names file with --names and run the command again.');
  }
  const entries = [];
  const lines = text.split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].replace(/\r$/, '').trim();
    if (line === '' || line.startsWith('#')) continue;
    const words = plainWords(line).trim();
    if (words === '') {
      refuse(`Refusing because line ${index + 1} of the names file holds no letter and no digit, so write a name on that line and run the command again.`);
    }
    const forms = new Set([words, plainWords(line.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')).trim()]);
    // A name of several words also hides as one word, as in a type name. Digits stay out, because a run of digits turns up in any hash.
    if (/^\p{L}+(?: \p{L}+)+$/u.test(words)) forms.add(words.replaceAll(' ', ''));
    entries.push({ forms: [...forms], line: index + 1 });
  }
  if (entries.length === 0) {
    refuse('Refusing because the names file holds no name, so put one name on each line of the file named by --names and run the command again.');
  }
  return entries;
}

/** Parse the four required arguments and refuse any other shape. */
function parseArgs(argv) {
  const known = new Set(['--commit', '--repo', '--out', '--names']);
  const values = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!known.has(arg)) {
      refuse('Refusing because an argument was not expected, so give only --commit, --repo, --out and --names with a value for each and run the command again.');
    }
    if (values[arg] !== undefined) {
      refuse(`Refusing because ${arg} was given twice, so give it once and run the command again.`);
    }
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) {
      refuse(`Refusing because ${arg} has no value, so give a value after ${arg} and run the command again.`);
    }
    values[arg] = value;
    index += 1;
  }
  for (const flag of known) {
    if (values[flag] === undefined) {
      refuse('Refusing because a required argument is missing, so give --commit, --repo, --out and --names with a value for each and run the command again.');
    }
  }
  if (!REPO_PATTERN.test(values['--repo'])) {
    refuse('Refusing because --repo is not an owner and name pair, so give the repository as owner/name and run the command again.');
  }
  if (values['--commit'].startsWith('-') || /\s/.test(values['--commit'])) {
    refuse('Refusing because --commit is not a usable commit name, so give a commit hash or ref from this repository and run the command again.');
  }
  return {
    commit: values['--commit'],
    repo: values['--repo'],
    out: values['--out'],
    names: values['--names'],
  };
}

/** Run git in text form and refuse with the given sentence on failure. */
function gitText(cwd, env, args, failure) {
  const run = spawnSync('git', args, { cwd, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (run.error || run.status !== 0) refuse(failure);
  return run.stdout;
}

/** Resolve a commit name to its full hash in this repository. */
function resolveCommit(cwd, env, commit) {
  const text = gitText(
    cwd,
    env,
    ['rev-parse', '--verify', `${commit}^{commit}`],
    'Refusing because the commit cannot be read in this repository, so name a commit hash or ref that exists here and run the command again.',
  );
  const hash = text.trim().toLowerCase();
  if (!/^[0-9a-f]{40,64}$/.test(hash)) {
    refuse('Refusing because the commit cannot be read in this repository, so name a commit hash or ref that exists here and run the command again.');
  }
  return hash;
}

/** List the tracked entries of one commit with their modes. */
function listTracked(cwd, env, hash) {
  const run = spawnSync('git', ['ls-tree', '-r', '-z', hash], {
    cwd,
    env,
    maxBuffer: 64 * 1024 * 1024,
  });
  if (run.error || run.status !== 0) {
    refuse('Refusing because the files of the commit cannot be listed, so name a commit hash or ref that exists here and run the command again.');
  }
  const entries = [];
  for (const record of run.stdout.toString('utf8').split('\0')) {
    if (record === '') continue;
    const tab = record.indexOf('\t');
    if (tab < 0) continue;
    const meta = record.slice(0, tab).split(' ');
    const path = record.slice(tab + 1);
    entries.push({ mode: meta[0], type: meta[1], oid: meta[2], path });
  }
  entries.sort((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0));
  return entries;
}

/**
 * The paths worth unpacking. The rest of the repository is many times larger
 * than the tree, and only its symlinks matter, because a link may lead through one.
 */
function unpackPaths(tracked) {
  const wanted = [...RULES.filter((rule) => rule.travels).map((rule) => rule.prefix), dirname(ENGINE_ROOT)];
  const symlinks = tracked.filter((entry) => entry.mode === '120000').map((entry) => entry.path);
  return [...new Set([...wanted, ...symlinks])].map((path) => `:(literal)${path}`);
}

/** Unpack the wanted paths of one commit with git archive into a temp folder. */
async function unpackCommit(cwd, env, hash, paths, unpack) {
  const failure = 'Refusing because the commit cannot be unpacked, so check that git and tar work here and run the command again.';
  const git = spawn('git', ['archive', '--format=tar', hash, '--', ...paths], { cwd, env });
  const tar = spawn('tar', ['-xf', '-', '-C', unpack], { cwd, env });
  // Drain the child error streams so a child cannot block on a full pipe.
  // Their text stays out of the refusal so that it stays one sentence.
  git.stderr.on('data', () => {});
  tar.stderr.on('data', () => {});
  // tar may exit at the end marker while git still sends padding, as the tar of
  // macOS does. The exit codes below decide, so a closed pipe is no fault, and
  // the rest is read away because an unread stream would keep git from closing.
  tar.stdin.on('error', () => {});
  tar.stdin.on('close', () => git.stdout.resume());
  git.stdout.pipe(tar.stdin);
  const settled = await Promise.allSettled([
    new Promise((done) => git.on('close', (code) => done(code))),
    new Promise((done) => tar.on('close', (code) => done(code))),
  ]);
  const codes = settled.map((entry) => (entry.status === 'fulfilled' ? entry.value : null));
  if (codes[0] !== 0 || codes[1] !== 0) refuse(failure);
}

/** Make the parent folders of a path inside one root. */
function ensureParent(root, relativePath) {
  const parent = dirname(join(root, relativePath));
  mkdirSync(parent, { recursive: true });
  try {
    chmodSync(parent, 0o755);
  } catch {
    // The folder mode matters less than the file modes below it.
  }
}

/** Copy one unpacked entry into the staging tree with its mode or link. */
function copyEntry(unpack, staging, relativePath, destinationPath = relativePath) {
  const source = join(unpack, relativePath);
  const destination = join(staging, destinationPath);
  ensureParent(staging, destinationPath);
  const info = lstatSync(source);
  if (info.isSymbolicLink()) {
    symlinkSync(readlinkSync(source), destination);
    return;
  }
  copyFileSync(source, destination);
  chmodSync(destination, info.mode & 0o777);
}

/** Remove comments while keeping positions so line numbers stay true. */
function blankComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ' '))
    .replace(/(^|[\s;])\/\/[^\n]*/gm, '$1');
}

/** The symlink targets of the tracked entries read from the unpack. */
function symlinkTargets(unpack, tracked) {
  const targets = new Map();
  for (const entry of tracked) {
    if (entry.mode !== '120000') continue;
    try {
      targets.set(entry.path, readlinkSync(join(unpack, entry.path)));
    } catch {
      refuse('Refusing because a symlink in the commit cannot be read, so repair that symlink in the commit and run the command again.');
    }
  }
  return targets;
}

/** Follow commit symlinks in one path or give null when it leaves the tree. */
function canonicalInCommit(candidate, targets) {
  let current = normalizeRepoPath(candidate);
  if (escapesRoot(current)) return null;
  for (let round = 0; round < 40; round += 1) {
    if (current === '') return '';
    const parts = current.split('/');
    let replaced = false;
    for (let index = 1; index <= parts.length; index += 1) {
      const prefix = parts.slice(0, index).join('/');
      const target = targets.get(prefix);
      if (target === undefined) continue;
      if (target.startsWith('/')) return null;
      const folder = dirname(prefix);
      const base = folder === '.' ? '' : folder.split(sep).join('/');
      const resolved = joinRepoPath(base, target);
      if (escapesRoot(resolved)) return null;
      const rest = parts.slice(index).join('/');
      current = rest === '' ? resolved : joinRepoPath(resolved, rest);
      if (escapesRoot(current)) return null;
      replaced = true;
      break;
    }
    if (!replaced) return current;
  }
  return null;
}

/** Blank one range in a character list while keeping newlines. */
function blankRange(chars, start, end) {
  for (let index = start; index < end && index < chars.length; index += 1) {
    if (chars[index] !== '\n') chars[index] = ' ';
  }
}

/** Mask fenced and indented code plus inline code and comments in markdown. */
function maskMarkdown(text) {
  const chars = text.split('');
  const lines = [];
  let lineStart = 0;
  for (let index = 0; index <= text.length; index += 1) {
    if (index === text.length || text[index] === '\n') {
      lines.push({ start: lineStart, end: index });
      lineStart = index + 1;
    }
  }
  let fence = null;
  for (const line of lines) {
    const source = text.slice(line.start, line.end);
    const fenceMatch = source.match(/^[ ]{0,3}(`{3,}|~{3,})/);
    if (fence === null && fenceMatch) {
      fence = { marker: fenceMatch[1][0], length: fenceMatch[1].length };
      blankRange(chars, line.start, line.end);
      continue;
    }
    if (fence !== null) {
      blankRange(chars, line.start, line.end);
      if (fenceMatch && fenceMatch[1][0] === fence.marker && fenceMatch[1].length >= fence.length) {
        fence = null;
      }
      continue;
    }
    if (source.startsWith('\t') || source.startsWith('    ')) {
      blankRange(chars, line.start, line.end);
    }
  }
  let masked = chars.join('');
  const runPattern = /`+/g;
  let opening;
  while ((opening = runPattern.exec(masked)) !== null) {
    const width = opening[0].length;
    let closing = null;
    const probe = /`+/g;
    probe.lastIndex = opening.index + width;
    let candidate;
    while ((candidate = probe.exec(masked)) !== null) {
      if (candidate[0].length === width) {
        closing = candidate;
        break;
      }
    }
    if (closing === null) {
      runPattern.lastIndex = opening.index + width;
      continue;
    }
    // Both searches only look ahead of this pair, so the text needs no rebuild until the end.
    blankRange(chars, opening.index, closing.index + width);
    runPattern.lastIndex = closing.index + width;
  }
  masked = chars.join('');
  masked = masked.replace(/<!--[\s\S]*?-->/g, (match) => match.replace(/[^\n]/g, ' '));
  return masked;
}

/** Mask code elements and comments in a html text while keeping positions. */
function maskHtml(text) {
  let masked = text.replace(/<!--[\s\S]*?-->/g, (match) => match.replace(/[^\n]/g, ' '));
  masked = masked.replace(/<(script|style|pre|code)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, (match) => match.replace(/[^\n]/g, ' '));
  return masked;
}

/** The line number of one offset in a text. */
function lineAt(text, offset) {
  let line = 1;
  for (let index = 0; index < offset && index < text.length; index += 1) {
    if (text[index] === '\n') line += 1;
  }
  return line;
}

/** The matching open bracket for one close bracket or -1. */
function matchingBracket(text, closeIndex) {
  let depth = 0;
  for (let index = closeIndex; index >= 0; index -= 1) {
    if (text[index] === ']') depth += 1;
    else if (text[index] === '[') {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return -1;
}

/** Parse one markdown destination after a closing bracket. */
function parseMarkdownDestination(text, start) {
  let index = start;
  while (index < text.length && /\s/.test(text[index])) index += 1;
  if (text[index] === '<') {
    const end = text.indexOf('>', index + 1);
    if (end < 0) return null;
    let after = end + 1;
    while (after < text.length && /[ \t\n]/.test(text[after])) after += 1;
    if (text[after] === '"' || text[after] === "'") {
      const quote = text[after];
      const quoteEnd = text.indexOf(quote, after + 1);
      if (quoteEnd < 0) return null;
      after = quoteEnd + 1;
    } else if (text[after] === '(') {
      const quoteEnd = text.indexOf(')', after + 1);
      if (quoteEnd < 0) return null;
      after = quoteEnd + 1;
    }
    while (after < text.length && /[ \t\n]/.test(text[after])) after += 1;
    if (text[after] !== ')') return null;
    return { start: index + 1, end };
  }
  const destStart = index;
  let depth = 0;
  while (index < text.length) {
    const char = text[index];
    if (char === '\\' && index + 1 < text.length) {
      index += 2;
      continue;
    }
    if (char === '(') depth += 1;
    else if (char === ')') {
      if (depth === 0) break;
      depth -= 1;
    } else if (depth === 0 && /\s/.test(char)) break;
    index += 1;
  }
  const destEnd = index;
  while (index < text.length && /\s/.test(text[index])) index += 1;
  if (text[index] === '"' || text[index] === "'") {
    const quote = text[index];
    const quoteEnd = text.indexOf(quote, index + 1);
    if (quoteEnd < 0) return null;
    index = quoteEnd + 1;
  } else if (text[index] === '(') {
    const quoteEnd = text.indexOf(')', index + 1);
    if (quoteEnd < 0) return null;
    index = quoteEnd + 1;
  }
  while (index < text.length && /\s/.test(text[index])) index += 1;
  if (text[index] !== ')') return null;
  return { start: destStart, end: destEnd };
}

/** Every link destination in one markdown or html text with its range. */
function extractLinks(text, extension) {
  const masked = extension === '.html' ? maskHtml(text) : maskMarkdown(text);
  const links = [];
  if (extension === '.html') {
    const patterns = [
      { pattern: /<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'`>]+))/gid, isImage: false },
      { pattern: /<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'`>]+))/gid, isImage: true },
    ];
    for (const entry of patterns) {
      for (const match of masked.matchAll(entry.pattern)) {
        for (let group = 1; group <= 3; group += 1) {
          if (match.indices[group] === undefined) continue;
          const range = match.indices[group];
          links.push({
            start: range[0],
            end: range[1],
            raw: text.slice(range[0], range[1]),
            isImage: entry.isImage,
            html: true,
          });
          break;
        }
      }
    }
    return links.sort((left, right) => left.start - right.start);
  }
  for (let index = 0; index + 1 < masked.length; index += 1) {
    if (masked[index] !== ']' || masked[index + 1] !== '(') continue;
    const parsed = parseMarkdownDestination(masked, index + 2);
    if (parsed === null) continue;
    const open = matchingBracket(masked, index);
    const isImage = open > 0 && masked[open - 1] === '!' && masked[open - 2] !== '\\';
    links.push({
      start: parsed.start,
      end: parsed.end,
      raw: text.slice(parsed.start, parsed.end),
      isImage,
      html: false,
    });
  }
  const usages = new Map();
  const usagePattern = /(!?)\[[^\]\n]*\]\[([^\]\n]+)\]/g;
  for (const match of masked.matchAll(usagePattern)) {
    const key = match[2].trim().replace(/\s+/g, ' ').toLowerCase();
    const kinds = usages.get(key) ?? { image: false, plain: false };
    if (match[1] === '!') kinds.image = true;
    else kinds.plain = true;
    usages.set(key, kinds);
  }
  const definitionPattern = /^[ ]{0,3}\[([^\]\n]+)\]:[ \t]*(?:\n[ \t]*)?(<[^>\n]*>|[^\s]+)/gmd;
  for (const match of masked.matchAll(definitionPattern)) {
    const range = match.indices[2];
    const angled = masked[range[0]] === '<';
    const start = angled ? range[0] + 1 : range[0];
    const end = angled ? range[1] - 1 : range[1];
    const key = match[1].trim().replace(/\s+/g, ' ').toLowerCase();
    const kinds = usages.get(key) ?? { image: false, plain: true };
    links.push({
      start,
      end,
      raw: text.slice(start, end),
      isImage: kinds.image && !kinds.plain,
      html: false,
    });
  }
  return links.sort((left, right) => left.start - right.start);
}

/** Decode html entities that can stand in one attribute value. */
function decodeEntities(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

/** Encode each segment of one repo path for a web address. */
function encodeRepoPath(path) {
  return path.split('/').map((part) => encodeURIComponent(part)).join('/');
}

/** Walk a tree and list every entry with a repo relative path. */
function walkTree(root) {
  const entries = [];
  const visit = (folder, relativeFolder) => {
    const names = readdirSync(folder).sort();
    for (const name of names) {
      const absolute = join(folder, name);
      const relativePath = relativeFolder === '' ? name : `${relativeFolder}/${name}`;
      const info = lstatSync(absolute);
      entries.push({ path: relativePath.split(sep).join('/'), absolute, info });
      if (info.isDirectory() && !info.isSymbolicLink()) visit(absolute, relativePath);
    }
  };
  visit(root, '');
  entries.sort((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0));
  return entries;
}

/** Rewrite the engine package files so no outside path remains. */
function rewriteEnginePackage(staging, engineFiles) {
  const refusals = 'Refusing because a travelling engine file imports the shared package outside the tree, so remove that import in the commit and run the command again.';
  for (const file of engineFiles) {
    if (file === ENGINE_PACKAGE || file === ENGINE_LOCK) continue;
    let code;
    try {
      code = blankComments(readFileSync(join(staging, file), 'utf8'));
    } catch {
      continue;
    }
    if (/['"]@spec-kit\/shared(?:\/[^'"]*)?['"]/.test(code)) refuse(refusals);
  }
  const packagePath = join(staging, ENGINE_PACKAGE);
  const lockPath = join(staging, ENGINE_LOCK);
  let pkg;
  let lock;
  try {
    pkg = JSON.parse(readFileSync(packagePath, 'utf8'));
    lock = JSON.parse(readFileSync(lockPath, 'utf8'));
  } catch {
    refuse('Refusing because the engine package files cannot be read, so repair those files in the commit and run the command again.');
  }
  if (pkg && typeof pkg === 'object' && pkg.dependencies && typeof pkg.dependencies === 'object') {
    delete pkg.dependencies['@spec-kit/shared'];
    if (Object.keys(pkg.dependencies).length === 0) delete pkg.dependencies;
  }
  if (pkg && typeof pkg === 'object' && pkg.scripts && typeof pkg.scripts === 'object') {
    for (const name of Object.keys(pkg.scripts)) {
      if (String(pkg.scripts[name]).includes('../')) delete pkg.scripts[name];
    }
    if (Object.keys(pkg.scripts).length === 0) delete pkg.scripts;
  }
  if (lock && typeof lock === 'object' && lock.packages && typeof lock.packages === 'object') {
    const packages = lock.packages;
    const rootEntry = packages[''];
    if (rootEntry && rootEntry.dependencies) {
      delete rootEntry.dependencies['@spec-kit/shared'];
      if (Object.keys(rootEntry.dependencies).length === 0) delete rootEntry.dependencies;
    }
    const removedPrefixes = ['../../system-spec-kit/shared', 'node_modules/@spec-kit/shared'];
    for (const key of Object.keys(packages)) {
      for (const prefix of removedPrefixes) {
        if (key === prefix || key.startsWith(`${prefix}/`)) delete packages[key];
      }
    }
    let changed = true;
    while (changed) {
      changed = false;
      const referenced = new Set();
      for (const entry of Object.values(packages)) {
        if (!entry || typeof entry !== 'object') continue;
        for (const field of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
          const deps = entry[field];
          if (deps && typeof deps === 'object') {
            for (const name of Object.keys(deps)) referenced.add(name);
          }
        }
        if (Array.isArray(entry.bundledDependencies)) {
          for (const name of entry.bundledDependencies) referenced.add(String(name));
        }
        if (Array.isArray(entry.bundleDependencies)) {
          for (const name of entry.bundleDependencies) referenced.add(String(name));
        }
      }
      for (const key of Object.keys(packages)) {
        if (key === '') continue;
        const marker = 'node_modules/';
        const at = key.lastIndexOf(marker);
        if (at < 0) continue;
        const name = key.slice(at + marker.length).split('/node_modules/')[0];
        if (!referenced.has(name)) {
          delete packages[key];
          changed = true;
        }
      }
    }
  }
  writeFileSync(packagePath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
  writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`, 'utf8');
}

/** Read the known values list from the unpacked commit. */
function readKnownValues(unpack) {
  const file = join(unpack, KNOWN_VALUES);
  let data;
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    refuse('Refusing because the known values file cannot be read, so repair that file in the commit and run the command again.');
  }
  if (!Array.isArray(data)) {
    refuse('Refusing because the known values file is not a list, so repair that file in the commit and run the command again.');
  }
  return data.map((entry) => {
    if (!entry || typeof entry.file !== 'string' || typeof entry.rule !== 'string' || typeof entry.sha256 !== 'string' || !SHA256_PATTERN.test(entry.sha256)) {
      refuse('Refusing because a known values entry has the wrong shape, so repair that file in the commit and run the command again.');
    }
    return { file: entry.file.split('\\').join('/'), rule: entry.rule, sha256: entry.sha256.toLowerCase() };
  });
}

/**
 * The secret one finding names read back from its file.
 * A redacted report gives the whole match columns and no secret
 * value, so the value is the quoted content inside that match.
 * The longest quoted content there is the secret in an assignment
 * or a pair list because names and labels around it are shorter.
 */
function findingSecret(staging, file, finding) {
  if (typeof finding.Secret === 'string' && finding.Secret !== '' && finding.Secret !== 'REDACTED') {
    return finding.Secret;
  }
  try {
    const lines = readFileSync(join(staging, file), 'utf8').split('\n');
    const line = lines[Number(finding.StartLine) - 1] ?? '';
    const points = [...line];
    const start = Number(finding.StartColumn) - 1;
    const end = Number(finding.EndColumn);
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start) return '';
    const pointIndex = (offset) => [...line.slice(0, offset)].length;
    const quoted = [];
    for (const match of line.matchAll(/'([^'\n]*)'|"([^"\n]*)"/gd)) {
      const content = match[1] ?? match[2] ?? '';
      if (content === '') continue;
      const group = match[1] !== undefined ? 1 : 2;
      const range = match.indices[group];
      const quotedStart = pointIndex(range[0]);
      const quotedEnd = pointIndex(range[1]);
      if (quotedStart < end && quotedEnd > start) {
        quoted.push({ content, length: [...content].length });
      }
    }
    if (quoted.length > 0) {
      quoted.sort((left, right) => right.length - left.length);
      return quoted[0].content;
    }
    const segment = points.slice(start, end).join('');
    const equalAt = segment.lastIndexOf('=');
    if (equalAt >= 0) {
      const tail = segment.slice(equalAt + 1).trim().replace(/^[`'"]+/, '');
      return tail.split(/[\s`,]/)[0] ?? '';
    }
    return segment.trim();
  } catch {
    return '';
  }
}

/** The chunks a plain picture may hold. Each other chunk could carry text that no scan here can read. */
const PNG_CHUNKS = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tEXt', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'sBIT', 'bKGD', 'pHYs', 'tIME']);
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** The text a plain PNG picture carries, or null when the bytes are anything else. */
function pictureText(bytes) {
  if (!bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return null;
  const texts = [];
  let at = 8;
  while (at + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(at);
    const kind = bytes.toString('latin1', at + 4, at + 8);
    const end = at + 12 + length;
    if (!PNG_CHUNKS.has(kind) || end > bytes.length) return null;
    if (kind === 'tEXt') texts.push(bytes.toString('latin1', at + 8, at + 8 + length).replaceAll('\0', '\n'));
    if (kind === 'IEND') return end === bytes.length ? texts.join('\n') : null;
    at = end;
  }
  return null;
}

/** Read what the scans can see of one file, and refuse a file they would pass over in silence. */
function scannableText(entry) {
  const bytes = readFileSync(entry.absolute);
  if (!bytes.includes(0)) {
    try {
      return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    } catch {
      // The bytes are no text in UTF-8, so only a picture is left.
    }
  }
  const text = pictureText(bytes);
  if (text === null) {
    refuse(`Refusing because ${entry.path} is neither UTF-8 text nor a plain PNG picture and the scans cannot read it, so save a picture as PNG without metadata, save a text as UTF-8 or remove the file and run the command again.`);
  }
  return text;
}

/** Run gitleaks over one folder and give its findings. */
function gitleaksFindings(folder, report, env, cwd) {
  const executable = findOnPath('gitleaks', env, cwd);
  if (executable === null) {
    refuse('Refusing because gitleaks is not on PATH, so install gitleaks or put it on PATH and run the command again.');
  }
  const run = spawnSync(
    executable,
    ['detect', '--source', '.', '--no-git', '--no-banner', '--redact', '--ignore-gitleaks-allow', '--report-format', 'json', '--report-path', report],
    { cwd: folder, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  if (run.error || (run.status !== 0 && run.status !== 1)) {
    refuse('Refusing because the secret scan could not finish, so check that gitleaks works here and run the command again.');
  }
  let findings;
  try {
    findings = JSON.parse(readFileSync(report, 'utf8'));
  } catch {
    refuse('Refusing because the secret scan left no readable report, so check that gitleaks works here and run the command again.');
  }
  if (!Array.isArray(findings)) {
    refuse('Refusing because the secret scan left no readable report, so check that gitleaks works here and run the command again.');
  }
  return findings;
}

/**
 * Run gitleaks over texts under neutral file names. It reads no file name and no link target,
 * and it leaves whole kinds of files out by their name, so the tree alone does not show it all.
 * Each finding gets the entry it belongs to.
 */
function neutralFindings(unpack, texts, env, cwd) {
  const folder = mkdtempSync(join(unpack, 'scan-'));
  texts.forEach(({ text }, index) => writeFileSync(join(folder, `${index}.txt`), text, 'utf8'));
  return gitleaksFindings(folder, `${folder}.json`, env, cwd).map((finding) => ({
    ...finding,
    entry: texts[Number.parseInt(posix.basename(String(finding.File ?? '').split(sep).join('/')), 10)]?.entry,
  }));
}

/** Put each part of some paths on lines of its own, also without its extension, because a rule can want the end of a line behind a secret. */
function pathLines(paths) {
  const parts = paths.flatMap((path) => [path, ...path.split('/')]);
  return `${parts.flatMap((part) => [part, part.replace(/\.[^.]*$/, '')]).join('\n')}\n`;
}

/**
 * Scan each file name and each link target for names and secrets. This runs before any refusal
 * that prints a path of the tree, and it names only the folder, so it never prints what it found.
 */
function scanPaths(staging, unpack, env, cwd, names, addresses) {
  const entries = walkTree(staging);
  const place = (entry) => {
    const folder = posix.dirname(entry.path);
    return folder === '.' ? 'the root of the tree' : folder;
  };
  // A folder comes before what it holds, so the folder named here was already found clean.
  for (const entry of entries) {
    const pathName = nameIn(entry.path, names, addresses);
    if (pathName !== null) {
      refuse(`Refusing because a file or folder name in ${place(entry)} holds a word from line ${pathName.line} of the names file, so rename it and run the command again.`);
    }
    if (!entry.info.isSymbolicLink()) continue;
    const targetName = nameIn(readlinkSync(entry.absolute), names, addresses);
    if (targetName !== null) {
      refuse(`Refusing because the target of the symlink ${entry.path} holds a word from line ${targetName.line} of the names file, so retarget it and run the command again.`);
    }
  }
  const texts = entries.map((entry) => {
    const paths = [posix.basename(entry.path)];
    if (entry.info.isSymbolicLink()) paths.push(readlinkSync(entry.absolute));
    return { entry, text: pathLines(paths) };
  });
  const found = neutralFindings(unpack, texts, env, cwd)
    .sort((left, right) => (left.entry.path < right.entry.path ? -1 : 1))[0];
  if (found !== undefined) {
    refuse(`Refusing because a file name or a link target in ${place(found.entry)} matches a secret under rule ${found.RuleID}, so rename it and run the command again.`);
  }
}

/** Run gitleaks over the staging tree and match the known values. */
function scanSecrets(staging, unpack, env, cwd, knownValues) {
  const texts = walkTree(staging)
    .filter((entry) => entry.info.isFile())
    .map((entry) => ({ entry, text: scannableText(entry) }));
  const findings = [
    ...gitleaksFindings(staging, join(unpack, 'gitleaks-report.json'), env, cwd),
    ...neutralFindings(unpack, texts, env, cwd).map((finding) => ({ ...finding, File: finding.entry.path })),
  ];
  const stagingAbsolute = resolve(staging);
  const matched = knownValues.map(() => false);
  for (const finding of findings) {
    let file = String(finding.File ?? '').split(sep).join('/');
    if (file.startsWith('/')) {
      file = relative(stagingAbsolute, resolve(file)).split(sep).join('/');
    } else {
      file = relative(stagingAbsolute, resolve(stagingAbsolute, file)).split(sep).join('/');
    }
    const rule = String(finding.RuleID ?? '');
    const line = Number(finding.StartLine);
    if (file === '' || file.startsWith('../') || file === '..') {
      refuse(`Refusing because the secret scan found a secret under rule ${rule} outside the tree, so remove that value and run the command again.`);
    }
    const secret = findingSecret(staging, file, finding);
    const hash = createHash('sha256').update(secret, 'utf8').digest('hex');
    let known = false;
    knownValues.forEach((entry, index) => {
      if (entry.file === file && entry.rule === rule && entry.sha256 === hash) {
        known = true;
        matched[index] = true;
      }
    });
    if (!known) {
      refuse(`Refusing because ${file}:${line} matches a secret under rule ${rule}, so remove or replace that value and run the command again.`);
    }
  }
  const stale = matched.indexOf(false);
  if (stale >= 0) {
    refuse(`Refusing because known values entry ${stale + 1} matches no finding, so remove that entry or restore the value it names and run the command again.`);
  }
}

/** Scan what each file in the staging tree says for the given names. */
function scanNames(entries, names, addresses) {
  for (const entry of entries) {
    if (!entry.info.isFile()) continue;
    const text = scannableText(entry);
    const name = nameIn(text, names, addresses);
    if (name === null) continue;
    // A name can span lines, so the line reported is the one where it is complete.
    const lines = text.split('\n');
    let low = 1;
    let high = lines.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (nameIn(lines.slice(0, middle).join('\n'), [name], addresses) !== null) high = middle;
      else low = middle + 1;
    }
    refuse(`Refusing because ${entry.path}:${low} holds a word from line ${name.line} of the names file, so remove that word and run the command again.`);
  }
}

/** True when one candidate path exists in the staging tree. */
function stagingHas(staging, stagingReal, candidate, destPaths, destFolders) {
  if (candidate === '') return true;
  if (destPaths.has(candidate) || destFolders.has(candidate)) return true;
  try {
    const found = statSync(join(staging, candidate));
    if (!found.isFile() && !found.isDirectory()) return false;
    const real = realpathSync(join(staging, candidate));
    return real === stagingReal || real.startsWith(`${stagingReal}${sep}`);
  } catch {
    return false;
  }
}

/** Classify one link destination as keep, rewrite or broken. */
function classifyLink(context) {
  let raw = context.link.raw.trim();
  if (context.link.html) raw = decodeEntities(raw);
  else raw = raw.replace(/\\([\\()[\]<> ])/g, '$1');
  if (raw === '' || raw.startsWith('#')) return { action: 'keep' };
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(raw)) return { action: 'keep' };
  if (raw.startsWith('//')) return { action: 'keep' };
  const hashAt = raw.indexOf('#');
  const fragment = hashAt >= 0 ? raw.slice(hashAt) : '';
  const beforeFragment = hashAt >= 0 ? raw.slice(0, hashAt) : raw;
  const queryAt = beforeFragment.indexOf('?');
  const query = queryAt >= 0 ? beforeFragment.slice(queryAt) : '';
  const pathPart = queryAt >= 0 ? beforeFragment.slice(0, queryAt) : beforeFragment;
  if (pathPart === '') return { action: 'keep' };
  let decoded;
  try {
    decoded = decodeURIComponent(pathPart);
  } catch {
    return { action: 'broken' };
  }
  let candidate;
  if (decoded.startsWith('/')) {
    candidate = normalizeRepoPath(decoded.slice(1));
  } else {
    const folder = dirname(context.file);
    const base = folder === '.' ? '' : folder.split(sep).join('/');
    candidate = joinRepoPath(base, decoded);
  }
  if (escapesRoot(candidate)) return { action: 'broken' };
  if (stagingHas(context.staging, context.stagingReal, candidate, context.destPaths, context.destFolders)) {
    return { action: 'keep' };
  }
  const canonical = canonicalInCommit(candidate, context.commitSymlinks);
  if (canonical === null || canonical === '') return { action: 'broken' };
  const inCommit = context.commitFiles.has(canonical) || context.commitFolders.has(canonical);
  if (!inCommit) return { action: 'broken' };
  if (stagingHas(context.staging, context.stagingReal, canonical, context.destPaths, context.destFolders)) {
    let rewritten = posix.relative(dirname(context.file), canonical);
    if (rewritten === '') rewritten = '.';
    if (decoded.endsWith('/') && context.commitFolders.has(canonical) && !rewritten.endsWith('/')) {
      rewritten = `${rewritten}/`;
    }
    const encoded = rewritten.split('/').map((part) => encodeURIComponent(part)).join('/');
    return { action: 'rewrite', replacement: `${encoded}${query}${fragment}` };
  }
  const kind = context.link.isImage
    ? 'raw'
    : context.commitFolders.has(canonical) && !context.commitFiles.has(canonical)
      ? 'tree'
      : 'blob';
  const url = `https://github.com/${context.oldRepo}/${kind}/${context.hash}/${encodeRepoPath(canonical)}`;
  return { action: 'rewrite', replacement: `${url}${query}${fragment}` };
}

/** Rewrite links that leave the tree and refuse links that lead nowhere. */
function rewriteLinks(staging, contextBase) {
  const rewritten = [];
  const entries = walkTree(staging);
  const stagingReal = realpathSync(staging);
  for (const entry of entries) {
    const lower = entry.path.toLowerCase();
    const extension = lower.endsWith('.html') ? '.html' : lower.endsWith('.md') ? '.md' : null;
    if (extension === null) continue;
    if (!entry.info.isFile() || entry.info.isSymbolicLink()) continue;
    const text = readFileSync(entry.absolute, 'utf8');
    const links = extractLinks(text, extension);
    const edits = [];
    for (const link of links) {
      const verdict = classifyLink({ ...contextBase, staging, stagingReal, file: entry.path, link });
      if (verdict.action === 'broken') {
        refuse(`Refusing because ${entry.path}:${lineAt(text, link.start)} links to a file that is not in the commit, so fix that link or add the file and run the command again.`);
      }
      if (verdict.action === 'rewrite') {
        edits.push({ start: link.start, end: link.end, replacement: verdict.replacement });
        rewritten.push(`${entry.path}:${lineAt(text, link.start)}: ${link.raw} -> ${verdict.replacement}`);
      }
    }
    if (edits.length === 0) continue;
    let updated = text;
    edits.sort((left, right) => right.start - left.start);
    for (const edit of edits) {
      updated = updated.slice(0, edit.start) + edit.replacement + updated.slice(edit.end);
    }
    writeFileSync(entry.absolute, updated, 'utf8');
  }
  return rewritten;
}

/** Refuse a broken relative link in the finished tree. */
function scanFinalLinks(staging, destPaths, destFolders) {
  const stagingReal = realpathSync(staging);
  const noLinks = new Map();
  for (const entry of walkTree(staging)) {
    const lower = entry.path.toLowerCase();
    const extension = lower.endsWith('.html') ? '.html' : lower.endsWith('.md') ? '.md' : null;
    if (extension === null) continue;
    if (!entry.info.isFile() || entry.info.isSymbolicLink()) continue;
    const text = readFileSync(entry.absolute, 'utf8');
    for (const link of extractLinks(text, extension)) {
      const verdict = classifyLink({
        staging,
        stagingReal,
        file: entry.path,
        link,
        destPaths,
        destFolders,
        commitFiles: new Set(),
        commitFolders: new Set(),
        commitSymlinks: noLinks,
        oldRepo: '',
        hash: '',
      });
      if (verdict.action === 'broken') {
        refuse(`Refusing because ${entry.path}:${lineAt(text, link.start)} links to a file that is not in the tree, so fix that link and run the command again.`);
      }
    }
  }
}

/**
 * Build the public tree from one commit into one output folder.
 * The options carry the working folder and the environment so a
 * caller can run the same path the command line runs.
 */
export async function main(argv = process.argv.slice(2), options = {}) {
  const cwd = resolve(options.cwd ?? process.cwd());
  const env = options.env ?? process.env;
  const stdout = options.stdout ?? process.stdout;
  const args = parseArgs(argv);
  const names = readNames(args.names, cwd);
  if (findOnPath('gitleaks', env, cwd) === null) {
    refuse('Refusing because gitleaks is not on PATH, so install gitleaks or put it on PATH and run the command again.');
  }
  const outAbsolute = resolve(cwd, args.out);
  const outParent = dirname(outAbsolute);
  if (existsSync(outAbsolute)) {
    let info;
    try {
      info = lstatSync(outAbsolute);
    } catch {
      refuse('Refusing because the output folder cannot be read, so name another folder with --out and run the command again.');
    }
    if (info.isSymbolicLink() || !info.isDirectory()) {
      refuse('Refusing because --out is not a folder, so name a folder with --out and run the command again.');
    }
    if (readdirSync(outAbsolute).length > 0) {
      refuse('Refusing because the output folder already holds files, so empty it or name another folder with --out and run the command again.');
    }
  }
  const hash = resolveCommit(cwd, env, args.commit);
  let unpack = null;
  let staging = null;
  try {
    mkdirSync(outParent, { recursive: true });
    unpack = mkdtempSync(join(outParent, '.public-export-unpack-'));
    const tracked = listTracked(cwd, env, hash);
    for (const entry of tracked) {
      if (entry.type !== 'blob') {
        const rule = decidingRule(entry.path);
        if (rule?.travels) {
          refuse('Refusing because a travelling entry in the commit is not a plain file, so remove that entry from the commit and run the command again.');
        }
      }
    }
    const assetFiles = tracked.filter((entry) => entry.path.startsWith(`${ASSETS_PREFIX}/`));
    if (assetFiles.length === 0) {
      refuse(`Refusing because the commit holds no public files folder at ${ASSETS_PREFIX}, so add that folder to the commit and run the command again.`);
    }
    const wins = new Map(RULES.map((rule) => [rule.prefix, 0]));
    const travelling = [];
    for (const entry of tracked) {
      const rule = decidingRule(entry.path);
      if (rule === null) {
        if (entry.path.startsWith(`${BOT_SKILL}/`)) {
          refuse(`Refusing because ${entry.path} has no rule in the rule table, so add a rule for it in the export script and run the command again.`);
        }
        continue;
      }
      wins.set(rule.prefix, (wins.get(rule.prefix) ?? 0) + 1);
      if (rule.travels) travelling.push(entry.path);
    }
    for (const rule of RULES) {
      if ((wins.get(rule.prefix) ?? 0) === 0) {
        refuse(`Refusing because the rule for ${rule.prefix} decides no file in the commit, so add the file it names to the commit or remove the rule and run the command again.`);
      }
    }
    staging = mkdtempSync(join(outParent, '.public-export-staging-'));
    await unpackCommit(cwd, env, hash, unpackPaths(tracked), unpack);
    const engineScript = join(unpack, ENGINE_FILES_SCRIPT);
    if (!existsSync(engineScript)) {
      refuse('Refusing because the engine list script is missing in the commit, so add that script to the commit and run the command again.');
    }
    let engineFiles;
    try {
      const loaded = await import(pathToFileURL(engineScript).href);
      engineFiles = loaded.collectEngineFiles({ root: unpack });
    } catch {
      refuse('Refusing because the engine list cannot be read from the commit, so fix the engine imports in the commit and run the command again.');
    }
    const trackedPaths = new Set(tracked.map((entry) => entry.path));
    for (const file of engineFiles) {
      if (!trackedPaths.has(file) || !existsSync(join(unpack, file))) {
        refuse(`Refusing because an engine file named by the engine list is missing in the commit at ${file}, so add that file to the commit and run the command again.`);
      }
    }
    if (!trackedPaths.has(ENGINE_LOCK)) {
      refuse('Refusing because the engine lock file is missing in the commit, so add that file to the commit and run the command again.');
    }
    const knownValues = readKnownValues(unpack);
    const commitSymlinks = symlinkTargets(unpack, tracked);
    const destPaths = new Set();
    for (const path of travelling) {
      copyEntry(unpack, staging, path);
      destPaths.add(path);
    }
    const engineSet = [...new Set([...engineFiles, ENGINE_LOCK])].sort();
    for (const file of engineSet) {
      if (destPaths.has(file)) continue;
      copyEntry(unpack, staging, file);
      destPaths.add(file);
    }
    const botsPath = join(staging, BOTS_CLI);
    let botsText;
    try {
      botsText = readFileSync(botsPath, 'utf8');
    } catch {
      refuse('Refusing because the bots command is missing in the tree, so add that file to the commit and run the command again.');
    }
    const uiMatches = [...botsText.matchAll(UI_LINE)];
    if (uiMatches.length !== 1) {
      refuse('Refusing because the bots command does not hold the release repository line exactly once, so restore that one line in the commit and run the command again.');
    }
    const oldRepo = uiMatches[0][1];
    const uiLine = uiMatches[0][0];
    botsText = botsText.replace(uiLine, `const UI_RELEASE_REPO = '${args.repo}';`);
    writeFileSync(botsPath, botsText, 'utf8');
    const playbookPath = join(staging, PLAYBOOK);
    if (existsSync(playbookPath)) {
      const playbookText = readFileSync(playbookPath, 'utf8');
      if (playbookText.includes(oldRepo)) {
        writeFileSync(playbookPath, playbookText.split(oldRepo).join(args.repo), 'utf8');
      }
    }
    rewriteEnginePackage(staging, engineSet);
    for (const entry of assetFiles) {
      const inside = entry.path.slice(ASSETS_PREFIX.length + 1);
      const segments = inside.split('/').map((segment, index, all) => {
        if (segment.startsWith('dot-') && segment.length > 4) return `.${segment.slice(4)}`;
        // GitHub reads issue forms only from this name, and a folder inside a skill has to be kebab-case.
        if (segment === 'issue-template' && index === 1 && all[0] === 'dot-github') return 'ISSUE_TEMPLATE';
        return segment;
      });
      const destinationPath = segments.join('/');
      if (destinationPath === '' || destinationPath === '.' || escapesRoot(normalizeRepoPath(destinationPath))) {
        refuse('Refusing because a public file would land outside the tree, so rename that file in the public files folder and run the command again.');
      }
      if (destPaths.has(destinationPath)) {
        refuse(`Refusing because the public file ${destinationPath} would overwrite a travelling file, so remove one of those files from the commit and run the command again.`);
      }
      copyEntry(unpack, staging, entry.path, destinationPath);
      const wanted = join(staging, destinationPath);
      destPaths.add(destinationPath);
      if (lstatSync(wanted).isSymbolicLink()) continue;
      const buffer = readFileSync(wanted);
      if (!buffer.includes(0)) {
        let text = buffer.toString('utf8');
        // The guides carry frontmatter for the document checks of Skilled, which no reader of the tree needs.
        if (entry.path.endsWith('.md')) text = text.replace(/^---\n[\s\S]*?\n---\n+/, '');
        text = text.split('{{SOURCE_REPO}}').join(oldRepo);
        text = text.split('{{REPO}}').join(args.repo);
        text = text.split('{{COMMIT}}').join(hash);
        writeFileSync(wanted, text, 'utf8');
      }
    }
    const addresses = [oldRepo, args.repo];
    scanPaths(staging, unpack, env, cwd, names, addresses);
    const destFolders = folderSetOf(destPaths);
    for (const path of [...destPaths].sort()) {
      const absolute = join(staging, path);
      let info;
      try {
        info = lstatSync(absolute);
      } catch {
        continue;
      }
      if (!info.isSymbolicLink()) continue;
      const target = readlinkSync(absolute);
      if (target.startsWith('/')) {
        refuse(`Refusing because the travelling symlink ${path} points outside the tree, so retarget that symlink in the commit and run the command again.`);
      }
      const folder = dirname(path);
      const base = folder === '.' ? '' : folder.split(sep).join('/');
      const resolved = joinRepoPath(base, target);
      if (escapesRoot(resolved) || (!destPaths.has(resolved) && !destFolders.has(resolved))) {
        refuse(`Refusing because the travelling symlink ${path} points to a file that does not travel, so add its target to the travelling files or remove the symlink and run the command again.`);
      }
    }
    const commitFiles = new Set(tracked.map((entry) => entry.path));
    const commitFolders = folderSetOf(commitFiles);
    const rewrittenLinks = rewriteLinks(staging, {
      destPaths,
      destFolders,
      commitFiles,
      commitFolders,
      commitSymlinks,
      oldRepo,
      hash,
    });
    const sourceCommit = join(staging, 'SOURCE-COMMIT');
    if (existsSync(sourceCommit)) {
      refuse('Refusing because the tree already holds a SOURCE-COMMIT file, so remove that file from the commit and run the command again.');
    }
    writeFileSync(sourceCommit, `${oldRepo}\n${hash}\n`, 'utf8');
    chmodSync(sourceCommit, 0o644);
    destPaths.add('SOURCE-COMMIT');
    const finalFolders = folderSetOf(destPaths);
    scanSecrets(staging, unpack, env, cwd, knownValues);
    scanNames(walkTree(staging), names, addresses);
    scanFinalLinks(staging, destPaths, finalFolders);
    const summaryEntries = walkTree(staging).filter((entry) => entry.info.isFile() || entry.info.isSymbolicLink());
    const totalBytes = summaryEntries.reduce((sum, entry) => sum + entry.info.size, 0);
    const summary = { files: summaryEntries.length, bytes: totalBytes, hash, rewrittenLinks };
    if (existsSync(outAbsolute)) {
      for (const name of readdirSync(staging).sort()) {
        renameSync(join(staging, name), join(outAbsolute, name));
      }
    } else {
      renameSync(staging, outAbsolute);
    }
    stdout.write(`public-export: ${summary.files} files, ${summary.bytes} bytes, ${summary.hash}\n`);
    return summary;
  } catch (error) {
    // A refusal before the path scan can name a file, and a terminal or a job log keeps what it prints.
    if (unpack === null || !(error instanceof Error)) throw error;
    const name = nameIn(error.message, names, []);
    if (name !== null) {
      refuse(`Refusing because a path in the commit holds a word from line ${name.line} of the names file, so rename that path and run the command again.`);
    }
    const [secret] = neutralFindings(unpack, [{ entry: null, text: pathLines(error.message.split(' ')) }], env, cwd);
    if (secret !== undefined) {
      refuse(`Refusing because a path in the commit matches a secret under rule ${secret.RuleID}, so rename that path and run the command again.`);
    }
    throw error;
  } finally {
    if (unpack !== null) {
      try {
        rmSync(unpack, { recursive: true, force: true });
      } catch {
        // A leftover temp folder harms no output folder.
      }
    }
    if (staging !== null) {
      try {
        rmSync(staging, { recursive: true, force: true });
      } catch {
        // A leftover temp folder harms no output folder.
      }
    }
  }
}

const invoked = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  try {
    await main();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const single = message.endsWith('.') ? message : `${message}.`;
    process.stderr.write(`${single}\n`);
    process.exitCode = 1;
  }
}
