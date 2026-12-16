// ───────────────────────────────────────────────────────────────────
// MODULE: Sync Runtime Mirrors
// ───────────────────────────────────────────────────────────────────
//
// Claude and OpenCode discover agents and commands by file convention,
// each at its own path and in its own shape. Rather than fork the content, every
// entry is a symlink back to one canonical file, so a mirror cannot drift from
// what it mirrors. This script owns those symlink trees.
//
// A real file sitting where a symlink belongs is the failure this guards: it
// still works today and silently stops tracking the source tomorrow. That is
// reported as STALE, never quietly accepted.
//
// Hook mirrors are derived from each runtime's own hook config rather than a
// hand-kept list, because the config is what the runtime actually executes; a
// list would be one more thing to forget to update.

'use strict';

// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────

const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { isCanonicalMirrorExcluded, isRuntimeNativeCommand } = require('./command-scope.cjs');

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

const { findRepoRoot } = require('@spec-kit/shared/workspace/repo-root.mjs');
const REPO_ROOT = findRepoRoot(__dirname);
const EXCLUDED_COMMAND_DIRS = new Set(['assets', 'scripts', 'fixtures']);
// An open Claude Code bug (anthropics/claude-code#85786) makes a command file
// named skill.md, in any capitalisation, turn its folder into one skill that
// hides the other commands, so no command file may carry that name.

const CLAUDE_COMMANDS = '.claude/commands';
const CANONICAL_COMMANDS = '.skilled/commands';
// OpenCode reads the canonical tree in its own shape, so it mirrors each top-level
// entry rather than each command file, and keeps its native command beside them.
const OPENCODE_COMMANDS = '.opencode/commands';
// Command roots that must be real directories of links, never one link to the tree.
const REAL_COMMAND_ROOTS = [CLAUDE_COMMANDS, OPENCODE_COMMANDS];

const HOOK_CONFIGS = [
  { runtime: 'claude', config: '.claude/settings.json', mirror: '.claude/hooks' },
  { runtime: 'codex', config: '.codex/hooks.json', mirror: '.codex/hooks' },
];

// ───────────────────────────────────────────────────────────────────
// 3. HELPERS
// ───────────────────────────────────────────────────────────────────

function parseArguments(argv) {
  if (argv.length === 0) {
    return { check: false };
  }
  if (argv.length === 1 && argv[0] === '--check') {
    return { check: true };
  }
  throw new Error('Usage: node sync-runtime-mirrors.cjs [--check]');
}

function listCommandPaths(repoRoot = REPO_ROOT) {
  const root = path.join(repoRoot, CANONICAL_COMMANDS);
  if (!fs.existsSync(root)) {
    throw new Error(`No canonical commands found at ${CANONICAL_COMMANDS}`);
  }
  const found = [];
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const absolute = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (!EXCLUDED_COMMAND_DIRS.has(entry.name)) walk(absolute);
        continue;
      }
      if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
      if (entry.name === 'README.md' || entry.name.endsWith('.contract.md')) continue;
      found.push(path.relative(root, absolute).split(path.sep).join('/'));
    }
  };
  walk(root);
  return found.sort();
}

function isGitIgnored(repoPath, repoRoot) {
  try {
    execFileSync('git', ['-c', 'core.fsmonitor=false', 'check-ignore', '-q', '--', repoPath], {
      cwd: repoRoot,
      stdio: 'ignore',
    });
    return true;
  } catch (error) {
    if (error.status === 1) return false;
    throw new Error(`Unable to check Git ignore state for ${repoPath}: ${error.message}`);
  }
}

// Git-ignored mirror paths cannot be represented in a fresh checkout.
function listCommandRootEntries(repoRoot = REPO_ROOT) {
  return fs.readdirSync(path.join(repoRoot, CANONICAL_COMMANDS))
    .filter((name) => !name.startsWith('.') && !name.startsWith('local-'))
    .filter((name) => !isGitIgnored(`${OPENCODE_COMMANDS}/${name}`, repoRoot))
    .sort();
}

function hookSourcesFromConfig(configRelative, repoRoot = REPO_ROOT) {
  const absolute = path.join(repoRoot, configRelative);
  if (!fs.existsSync(absolute)) return [];
  const raw = fs.readFileSync(absolute, 'utf8');
  const matches = raw.match(/\.skilled\/[A-Za-z0-9_./-]+?\.(?:mjs|cjs|js|sh|py)/g) || [];
  return [...new Set(matches)].sort();
}

// Each entry: { mirror: repo-relative path of the symlink, source: repo-relative target }
/** Derive mirror expectations using the ignore rules of the given repository. */
function buildExpectedLinks(repoRoot = REPO_ROOT) {
  const links = [];
  const commands = listCommandPaths(repoRoot);

  for (const relativePath of commands) {
    // Runtime-exclusive commands (the goal triggers) are not cross-mirrored; each
    // runtime carries only its own hand-authored native command instead.
    if (isCanonicalMirrorExcluded(relativePath)) continue;
    const source = `${CANONICAL_COMMANDS}/${relativePath}`;
    links.push({ tree: 'claude-commands', mirror: `${CLAUDE_COMMANDS}/${relativePath}`, source });
  }

  for (const name of listCommandRootEntries(repoRoot)) {
    links.push({ tree: 'opencode-commands', mirror: `${OPENCODE_COMMANDS}/${name}`, source: `${CANONICAL_COMMANDS}/${name}` });
  }

  for (const { runtime, config, mirror } of HOOK_CONFIGS) {
    for (const source of hookSourcesFromConfig(config, repoRoot)) {
      links.push({ tree: `${runtime}-hooks`, mirror: `${mirror}/${path.posix.basename(source)}`, source });
    }
  }

  if (links.length === 0) throw new Error('No expected mirrors were derived');
  return links;
}

// Mirrors are relative symlinks so the tree stays valid when the repo moves.
function expectedTarget(mirrorRelative, sourceRelative, repoRoot = REPO_ROOT) {
  return path.relative(
    path.dirname(path.join(repoRoot, mirrorRelative)),
    path.join(repoRoot, sourceRelative),
  );
}

/**
 * Count the commands each runtime actually shows. Claude Code resolves a folder
 * holding a file named skill.md, in any capitalisation, as one skill, so its
 * siblings disappear.
 */
function commandVisibility(expectedLinks) {
  const folders = new Map();
  for (const link of expectedLinks) {
    if (link.tree !== 'claude-commands') continue;
    const relativePath = link.mirror.slice(`${CLAUDE_COMMANDS}/`.length);
    const folder = path.posix.dirname(relativePath);
    // A command at the root belongs to no folder, so Claude Code cannot collapse it.
    if (folder === '.') continue;
    if (!folders.has(folder)) folders.set(folder, []);
    folders.get(folder).push(path.posix.basename(relativePath));
  }
  let visible = 0;
  let total = 0;
  for (const names of folders.values()) {
    total += names.length;
    const hidesSiblings = names.some((name) => name.toLowerCase() === 'skill.md');
    visible += hidesSiblings ? 1 : names.length;
  }
  return { claude: { visible, total } };
}

/** Folders where a file named skill.md, in any capitalisation, hides the folder's other commands from Claude Code. */
function collapseDrift(expectedLinks) {
  const folders = new Map();
  for (const link of expectedLinks) {
    if (link.tree !== 'claude-commands') continue;
    const relativePath = link.mirror.slice(`${CLAUDE_COMMANDS}/`.length);
    const folder = path.posix.dirname(relativePath);
    if (folder === '.') continue;
    if (!folders.has(folder)) folders.set(folder, []);
    folders.get(folder).push(path.posix.basename(relativePath));
  }
  const drift = [];
  for (const [folder, names] of folders) {
    const skillFile = names.find((name) => name.toLowerCase() === 'skill.md');
    if (!skillFile) continue;
    drift.push(`COLLAPSE ${folder}/${skillFile} hides ${names.length - 1} sibling commands on Claude Code`);
  }
  return drift;
}

/** Build output is regenerated, never committed, so its absence is not drift. */
function isBuildArtifact(target) {
  return target.split('/').includes('dist');
}

function inspect(link, repoRoot = REPO_ROOT) {
  const absolute = path.join(repoRoot, link.mirror);
  let stat = null;
  try {
    stat = fs.lstatSync(absolute);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    return { state: 'MISSING' };
  }
  if (!stat.isSymbolicLink()) return { state: 'STALE', why: 'not a symlink (silent fork risk)' };
  const want = expectedTarget(link.mirror, link.source, repoRoot);
  const actual = fs.readlinkSync(absolute);
  if (actual !== want) return { state: 'STALE', why: `points at ${actual}, expected ${want}` };
  // A mirror aimed at the right place but resolving to nothing is either a deleted source
  // or an unbuilt artifact, and only the first is drift. Build output is gitignored, so a
  // fresh checkout has none of it — treating that as drift makes this gate fail on every
  // run in CI while passing on any machine that happens to have built, which reports
  // build state as mirror integrity and trains readers to ignore the result.
  if (!fs.existsSync(absolute) && !isBuildArtifact(want)) {
    return { state: 'STALE', why: 'broken symlink (source is gone)' };
  }
  return { state: 'OK' };
}

/** Find unignored mirror entries that no canonical source expects. */
function findOrphans(expectedLinks, repoRoot = REPO_ROOT) {
  const expectedByDir = new Map();
  for (const link of expectedLinks) {
    const dir = path.posix.dirname(link.mirror);
    if (!expectedByDir.has(dir)) expectedByDir.set(dir, new Set());
    expectedByDir.get(dir).add(path.posix.basename(link.mirror));
  }

  const orphans = [];
  for (const [dir, names] of expectedByDir) {
    const absoluteDir = path.join(repoRoot, dir);
    if (!fs.existsSync(absoluteDir)) continue;
    for (const entry of fs.readdirSync(absoluteDir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      if ((entry.name === 'README.md' || entry.name === 'README.txt') && !names.has(entry.name)) continue;
      // A local-* entry is private to one checkout and git-ignored, so it is neither
      // drift nor an orphan to prune.
      if (entry.name.startsWith('local-')) continue;
      // Runtime trees may hold directories for native entries; their files are not mirrors.
      if (entry.isDirectory()) continue;
      // A runtime's own hand-authored native command is deliberately not a mirror.
      if (isRuntimeNativeCommand(dir, entry.name)) continue;
      const mirror = path.posix.join(dir, entry.name);
      if (!names.has(entry.name) && !isGitIgnored(mirror, repoRoot)) orphans.push(mirror);
    }
  }

  return orphans.sort();
}

// ───────────────────────────────────────────────────────────────────
// 4. SYNC EXECUTION
// ───────────────────────────────────────────────────────────────────

/** Check for missing or stale links under the repository used to derive them. */
function checkMirrors(expectedLinks, repoRoot = REPO_ROOT) {
  const drift = [];
  for (const commandsRoot of REAL_COMMAND_ROOTS) {
    try {
      const rootStat = fs.lstatSync(path.join(repoRoot, commandsRoot));
      if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) {
        drift.push(`STALE ${commandsRoot} — must be a real filtered command directory`);
      }
    } catch (error) {
      if (error?.code === 'ENOENT') drift.push(`MISSING ${commandsRoot}`);
      else throw error;
    }
  }
  for (const link of expectedLinks) {
    const result = inspect(link, repoRoot);
    if (result.state === 'MISSING') drift.push(`MISSING ${link.mirror}`);
    else if (result.state === 'STALE') drift.push(`STALE ${link.mirror} — ${result.why}`);
  }
  for (const orphan of findOrphans(expectedLinks, repoRoot)) drift.push(`EXTRA ${orphan}`);
  for (const collapse of collapseDrift(expectedLinks)) drift.push(collapse);

  if (drift.length > 0) {
    console.error('[runtime-mirror-sync] Drift detected:');
    for (const item of drift) console.error(`[runtime-mirror-sync] ${item}`);
    return false;
  }

  const visibility = commandVisibility(expectedLinks);
  const trees = new Set(expectedLinks.map((l) => l.tree));
  console.log(`[runtime-mirror-sync] visibility claude ${visibility.claude.visible}/${visibility.claude.total}`);
  console.log(`[runtime-mirror-sync] PASS: ${expectedLinks.length} mirrors across ${trees.size} trees are in sync.`);
  return true;
}

/** Apply expected links under the repository used to derive them. */
function writeMirrors(expectedLinks, repoRoot = REPO_ROOT) {
  let changed = 0;
  for (const commandsRoot of REAL_COMMAND_ROOTS) {
    const absoluteRoot = path.join(repoRoot, commandsRoot);
    try {
      const rootStat = fs.lstatSync(absoluteRoot);
      if (rootStat.isSymbolicLink()) {
        fs.unlinkSync(absoluteRoot);
      } else if (!rootStat.isDirectory()) {
        throw new Error(`${commandsRoot} exists but is not a directory`);
      }
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
    }
    fs.mkdirSync(absoluteRoot, { recursive: true });
  }

  for (const link of expectedLinks) {
    const result = inspect(link, repoRoot);
    if (result.state === 'OK') continue;
    const absolute = path.join(repoRoot, link.mirror);
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    if (result.state === 'STALE') fs.rmSync(absolute, { force: true });
    fs.symlinkSync(expectedTarget(link.mirror, link.source, repoRoot), absolute);
    changed += 1;
  }

  let removed = 0;
  for (const orphan of findOrphans(expectedLinks, repoRoot)) {
    const absolute = path.join(repoRoot, orphan);
    fs.rmSync(absolute, { force: true });
    removed += 1;
  }

  console.log(`[runtime-mirror-sync] Linked ${changed}, removed ${removed}, of ${expectedLinks.length} expected mirrors.`);
}

// ───────────────────────────────────────────────────────────────────
// 5. ENTRY POINT
// ───────────────────────────────────────────────────────────────────

function main() {
  const options = parseArguments(process.argv.slice(2));
  const expectedLinks = buildExpectedLinks();
  if (options.check) {
    if (!checkMirrors(expectedLinks)) process.exitCode = 1;
    return;
  }
  writeMirrors(expectedLinks);
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(`[runtime-mirror-sync] ERROR: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = { buildExpectedLinks, checkMirrors, collapseDrift, commandVisibility, findOrphans, writeMirrors };
