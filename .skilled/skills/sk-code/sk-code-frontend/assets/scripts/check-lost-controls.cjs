#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Lost Controls Detector
// ───────────────────────────────────────────────────────────────────
// Reads source text with patterns, not a parser. A renamed label or
// handler shows as lost. A control built in another way is not seen.
'use strict';

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const EXTENSIONS = new Set(['.html', '.htm', '.jsx', '.tsx', '.js', '.ts',
  '.vue', '.svelte', '.astro', '.swift', '.kt', '.xml']);
const MARKUP = new Set(['.html', '.htm', '.xml', '.vue', '.svelte', '.astro']);
// Each pattern below runs only on the file types it belongs to.
const WEB = new Set(['.html', '.htm', '.jsx', '.tsx', '.js', '.ts',
  '.vue', '.svelte', '.astro']);
const SWIFT = new Set(['.swift']);
const KOTLIN = new Set(['.kt']);
const ANDROID = new Set(['.xml']);
// git show of a large file must not hit the default 1 MB buffer.
const MAX_BUFFER = 256 * 1024 * 1024;
const USAGE = `Usage: node check-lost-controls.cjs --base <git ref> [paths...]
Finds controls lost in a design edit. Reads text with patterns, not a parser.
Exit 0: none lost. Exit 2: at least one lost. Exit 1: usage or git error.`;

function fail(message) {
  console.error(message);
  process.exit(1);
}

function git(args) {
  const r = spawnSync('git', args, { encoding: 'utf8', maxBuffer: MAX_BUFFER });
  if (r.error) fail(`git failed: ${r.error.message}`);
  if (r.status !== 0) fail(`git ${args[0]} failed: ${r.stderr.trim()}`);
  return r.stdout;
}

// True when the base ref holds the path. A spawn error stops the run.
function inBase(base, file) {
  const r = spawnSync('git', ['cat-file', '-e', `${base}:${file}`],
    { encoding: 'utf8', maxBuffer: MAX_BUFFER });
  if (r.error) fail(`git failed: ${r.error.message}`);
  return r.status === 0;
}

function parseArgs(argv) {
  let base = null;
  const paths = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help') { console.log(USAGE); process.exit(0); }
    if (arg === '--base') {
      base = argv[++i];
      if (!base) fail('--base requires a value');
      if (base.startsWith('-')) fail(`ref must not start with "-": ${base}`);
    } else if (arg.startsWith('-')) {
      fail(`unknown option: ${arg}`);
    } else {
      paths.push(arg);
    }
  }
  if (!base) fail(USAGE);
  return { base, paths };
}

// Each entry is [kind, regex, extensions]. The first capture group is the value.
const PATTERNS = [
  ['link', /\bhref\s*=\s*["']([^"']+)["']/g, WEB],
  ['link', /\bhref\s*=\s*\{([^}]+)\}/g, WEB],
  ['link', /\bto\s*=\s*["']([^"']+)["']/g, WEB],
  ['link', /\bto\s*=\s*\{([^}]+)\}/g, WEB],
  ['handler', /\b(?:on[A-Za-z]\w*|@\w+|v-on:[\w-]+|on:[\w-]+)\s*=\s*["']([^"']+)["']/g, WEB],
  ['handler', /\b(?:on[A-Za-z]\w*|@\w+|v-on:[\w-]+|on:[\w-]+)\s*=\s*\{([^}]+)\}/g, WEB],
  ['input-name', /<(?:input|select|textarea)\b[^>]*?\bname\s*=\s*["']([^"']+)["']/g, WEB],
  ['swift-button', /\bButton\s*\(\s*["']([^"']+)["']/g, SWIFT],
  ['swift-button', /\bButton\s*\(\s*(?:action:\s*)?([A-Za-z_][\w.]*)/g, SWIFT],
  ['swift-toggle', /\bToggle\s*\(\s*["']([^"']+)["']/g, SWIFT],
  ['swift-toggle', /\bToggle\s*\(\s*([A-Za-z_][\w.]*)/g, SWIFT],
  ['swift-textfield', /\b(?:TextField|SecureField)\s*\(\s*["']([^"']+)["']/g, SWIFT],
  ['swift-textfield', /\b(?:TextField|SecureField)\s*\(\s*([A-Za-z_][\w.]*)/g, SWIFT],
  ['swift-picker', /\bPicker\s*\(\s*["']([^"']+)["']/g, SWIFT],
  ['swift-picker', /\bPicker\s*\(\s*([A-Za-z_][\w.]*)/g, SWIFT],
  ['swift-navigationlink', /\bNavigationLink\s*\(\s*["']([^"']+)["']/g, SWIFT],
  ['swift-navigationlink', /\bNavigationLink\s*\(\s*([A-Za-z_][\w.]*)/g, SWIFT],
  ['swift-link', /\bLink\s*\(\s*["']([^"']+)["']/g, SWIFT],
  ['swift-link', /\bLink\s*\(\s*([A-Za-z_][\w.]*)/g, SWIFT],
  ['swift-keyboardshortcut', /\.keyboardShortcut\s*\(([^)]+)\)/g, SWIFT],
  ['swift-ontapgesture', /(\.onTapGesture)\b/g, SWIFT],
  ['android-onclick', /android:onClick\s*=\s*["']([^"']+)["']/g, ANDROID],
  ['android-id', /<(?:Button|EditText|Switch|CheckBox)\b[^>]*?android:id\s*=\s*["']([^"']+)["']/g, ANDROID],
];

// Kotlin handlers share one shape: name = { body } or name = identifier.
for (const name of ['onClick', 'onValueChange', 'onCheckedChange']) {
  const kind = 'kotlin-' + name.toLowerCase();
  PATTERNS.push([kind, new RegExp('\\b' + name + '\\s*=\\s*\\{([^}]*)\\}', 'g'), KOTLIN]);
  PATTERNS.push([kind, new RegExp('\\b' + name + '\\s*=\\s*([A-Za-z_][\\w.]*)', 'g'), KOTLIN]);
}

function extractControls(text, filePath) {
  // Strip simple comments so commented-out controls are not counted.
  // A // cut only stands at a line start or after whitespace, so https:// links survive.
  const ext = path.extname(filePath);
  const cleaned = MARKUP.has(ext)
    ? text.replace(/<!--[\s\S]*?-->/g, '')
    : text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/gm, '$1');
  const controls = [];
  for (const [kind, regex, extensions] of PATTERNS) {
    if (!extensions.has(ext)) continue;
    regex.lastIndex = 0;
    let match;
    while ((match = regex.exec(cleaned)) !== null) {
      controls.push({ kind, value: match[1].replace(/\s+/g, ' ').trim(), file: filePath });
    }
  }
  return controls;
}

function main() {
  const { base, paths } = parseArgs(process.argv.slice(2));
  const repoRoot = git(['rev-parse', '--show-toplevel']).trim();
  const pathArgs = paths.length > 0 ? ['--', ...paths] : [];

  const changed = git(['diff', '--name-only', '-z', base, ...pathArgs]).split('\0').filter(Boolean);
  const untracked = git(['ls-files', '--others', '--exclude-standard', '--full-name', '-z', ...pathArgs]).split('\0').filter(Boolean);
  const allFiles = [...new Set([...changed, ...untracked])]
    .filter((file) => EXTENSIONS.has(path.extname(file)));

  const oldControls = [];
  const newControls = [];
  for (const file of allFiles) {
    // A file new since the base ref has no old text.
    if (inBase(base, file)) oldControls.push(...extractControls(git(['show', `${base}:${file}`]), file));
    const diskPath = path.join(repoRoot, file);
    if (fs.existsSync(diskPath)) newControls.push(...extractControls(fs.readFileSync(diskPath, 'utf8'), file));
  }

  // Count each (kind, value) pair on both sides as kind -> value -> count.
  const countBy = (controls) => {
    const map = new Map();
    for (const c of controls) {
      if (!map.has(c.kind)) map.set(c.kind, new Map());
      const inner = map.get(c.kind);
      inner.set(c.value, (inner.get(c.value) || 0) + 1);
    }
    return map;
  };
  const oldCounts = countBy(oldControls);
  const newCounts = countBy(newControls);
  let lostCount = 0;

  for (const [kind, innerOld] of oldCounts) {
    const innerNew = newCounts.get(kind) || new Map();
    for (const [value, oldCount] of innerOld) {
      const lost = oldCount - (innerNew.get(value) || 0);
      if (lost <= 0) continue;
      const source = oldControls.find((c) => c.kind === kind && c.value === value);
      for (let i = 0; i < lost; i++) {
        console.log(`LOST ${kind} ${value} (was in ${source.file})`);
        lostCount++;
      }
    }
  }

  console.log(`Compared ${oldControls.length} controls in ${allFiles.length} changed files: ${lostCount} lost.`);
  if (oldControls.length === 0) console.log('No control was recognised, so this run proves nothing.');
  process.exit(lostCount === 0 ? 0 : 2);
}

main();
