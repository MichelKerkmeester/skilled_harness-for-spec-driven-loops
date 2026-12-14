#!/usr/bin/env node
'use strict';

// Reports live references to the removed Devin, Cursor and DeepSeek Harness
// integrations. Exits 1 when any hit remains in the chosen area, so a loop
// verify fails until the area is clean. History (specs, released changelogs)
// and pinned fixtures are excluded on purpose: rewriting them would falsify
// the record or break hash-pinned tests.

const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = process.env.RESIDUE_ROOT || path.resolve(__dirname, '..', '..', '..', '..', '..');

const PATTERNS = [
  'cli-devin',
  'cli-cursor',
  'cli-deepseek-harness',
  'deepseek[ _-]harness',
  '\\bdevin\\b',
  '\\bdsh\\b',
  'cursor-agent',
  'cursor[ -](cli|agent|ide|hooks?|rules?|runtime)\\b',
  // A dot folder after a quote, slash or backtick, or one followed by a path
  // or a word. An indented `.cursor` method chain, an `a..cursor` slice or a
  // hyphenated name such as the `.cursor-guide` chart class is code.
  '[^A-Za-z0-9_.\\s]\\.(cursor|devin|dsh)(/|[^-A-Za-z0-9_]|$)',
  '(^|\\s)\\.(cursor|devin|dsh)(/|[ \\t]+\\S)',
  // An unindented entry such as a .gitignore line.
  '^\\.(cursor|devin|dsh)(/|[^-A-Za-z0-9_]|$)',
];

// Case-sensitive brand form; lowercase "cursor" is CSS, pagination or a DB cursor.
const BRAND = [
  '\\bCursor\\b',
  '\\b(DEVIN|DSH)_',
  '_(DEVIN|DSH)(_|\\b)',
  '\\bCURSOR_(AUTH|API|BIN|MODEL|HOME|CLI)',
  '_CURSOR_(ENABLED|MODEL|BIN)',
  '[a-z](Devin|Dsh)',
  '\\b(Devin|Dsh)[A-Z]',
  'Cursor(Hook|Model|Response|Approval|Binary|Command|Runtime|Agent|Mirror|Session|Auth|Shell)',
].join('|');

const COMMON_EXCLUDES = [
  '!specs/**',
  '!**/node_modules/**',
  '!**/dist/**',
  '!.git/**',
  // In a linked worktree .git is a file whose gitdir path carries the branch name.
  '!.git',
  '!.worktrees/**',
  '!barter/**',
  '!relative-repo/**',
  // Released changelog entries record past releases and stay as written.
  '!**/changelog/**',
  // Frozen fixtures pin exact counts or hashes of historical text.
  '!**/anchor-repair-sample/**',
  '!**/held-out*/**',
  '!**/benchmark/reports/**',
  '!**/research-stop-evidence/**',
  // Measured brand styles; Cursor and Devin appear there as websites, not integrations.
  '!**/styles/library/**',
  // The AGENTS.md manifest records released section bodies as history, and released text stays as written.
  '!**/agents-md-manifest.json',
  // The sk-doc baselines index every tracked README, so they name paths inside the history areas above.
  '!**/code-folder/baseline-readme-verdicts.json',
  '!**/code-folder/durable-directory-manifest.json',
  // This checker names the patterns it hunts.
  '!**/residue-check.cjs',
];

const AREAS = {
  'deep-loop': ['.skilled/skills/system-deep-loop', '.skilled/commands/deep'],
  'bots-advisor-dispatch': [
    '.skilled/skills/system-skilled-bots',
    '.skilled/skills/system-skilled-advisor',
    '.skilled/hooks/cli-dispatch',
  ],
  hooks: [
    '.skilled/hooks',
    '.skilled/skills/system-spec-kit/runtime',
  ],
  tooling: [
    '.skilled/commands/doctor',
    '.skilled/scripts',
    '.skilled/bin',
    '.github',
    '.skilled/skills/sk-git/scripts',
    '.skilled/skills/sk-doc/scripts',
  ],
  docs: ['.'],
  all: ['.'],
};

// Areas whose generated or derived files are rebuilt later by their own generators.
const AREA_EXCLUDES = {
  'bots-advisor-dispatch': ['!**/skill-graph.json', '!.skilled/hooks/cli-dispatch/{cursor,devin,dsh}/**'],
  hooks: ['!.skilled/hooks/cli-dispatch/**', '!**/trigger-index.json', '!**/retrieval/fixtures/**'],
  tooling: ['!.skilled/bin/lib/compiled-routing/**'],
  all: ['!**/trigger-index.json', '!**/retrieval/fixtures/**', '!**/skill-graph.json'],
  docs: ['!**/trigger-index.json', '!**/retrieval/fixtures/**', '!**/skill-graph.json', '!.skilled/bin/lib/compiled-routing/**', '!**/compiled/*.contract.markdown'],
};

function run(area) {
  const roots = AREAS[area];
  if (!roots) {
    process.stderr.write(`unknown area "${area}"; choose one of ${Object.keys(AREAS).join(', ')}\n`);
    process.exit(2);
  }
  const globs = [...COMMON_EXCLUDES, ...(AREA_EXCLUDES[area] || [])].flatMap((g) => ['-g', g]);
  const base = ['--hidden', '--no-config', '-n', '--no-heading', ...globs];
  const ci = spawnSync('rg', [...base, '-i', '-e', PATTERNS.join('|'), ...roots], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
  const cs = spawnSync('rg', [...base, '-e', BRAND, ...roots], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
  for (const r of [ci, cs]) {
    if (r.status !== null && r.status > 1) {
      process.stderr.write(r.stderr || 'rg failed\n');
      process.exit(2);
    }
  }
  const lines = [...new Set(`${ci.stdout}${cs.stdout}`.split('\n').filter(Boolean))].sort();
  return lines;
}

const args = process.argv.slice(2);
const areaIdx = args.indexOf('--area');
const area = args.includes('--all') ? 'all' : areaIdx >= 0 ? args[areaIdx + 1] : 'all';
const summary = args.includes('--summary');
const hits = run(area);
if (summary) {
  const byFile = new Map();
  for (const l of hits) {
    const f = l.split(':')[0];
    byFile.set(f, (byFile.get(f) || 0) + 1);
  }
  for (const [f, n] of [...byFile].sort((a, b) => b[1] - a[1])) process.stdout.write(`${n}\t${f}\n`);
} else {
  for (const l of hits) process.stdout.write(`${l}\n`);
}
process.stdout.write(`residue area=${area} hits=${hits.length}\n`);
process.exitCode = hits.length === 0 ? 0 : 1;
