#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Markdown Link Integrity Guard
// ───────────────────────────────────────────────────────────────────
'use strict';
// Complements check-links.sh (which validates wikilinks `[[...]]`): this walks the
// active skills/commands/agents docs and verifies every relative markdown link `](path)`
// (and `[id]: path` ref-def) resolves on disk. It exists because feature removal/migration
// edits have deleted snippet files or moved targets without updating the hand-maintained
// catalog/playbook roots that link to them — breakage that nothing else catches. Whole-repo
// (not changed-files) on purpose: a deleted target breaks UNCHANGED referrers.
//
// Conventions: a relative link is valid if it resolves against EITHER the source file's
// directory OR the repo root. Fenced code blocks, http(s), and template-variable refs are not
// links. When a link targets a catalog Markdown file and carries a fragment, the fragment must
// equal the slug of a heading in that file. A catalog file is one inside a feature-catalog/
// folder, or references/feature-catalog.md and references/feature-catalog-*.md in the
// references folder of a converted package. A pure #fragment link inside a catalog Markdown
// file is checked the same way. Links to other files ignore the fragment. A narrow (file,ref) allowlist below covers the intentional template
// fill-in placeholders + one illustrative example so the guard is green today and only fires
// on NEW breakage — it deliberately does NOT skip whole template directories.
//
// Exit: 0 = clean ("0 broken"); 1 = one or more real broken links (listed).
// ───────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ───────────────────────────────────────────────────────────────────
const fs = require('fs');
const path = require('path');

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────
const ROOTS = [
  '.skilled/skills', '.skilled/commands', '.skilled/agents',
  '.claude/agents', '.claude/commands',
];

// Files in these path segments are not link-checked: archives/runtime dumps (broken links
// there are expected), changelogs (links were correct at write-time; history is frozen),
// and test fixtures (some are deliberately broken to exercise validators).
const EXCLUDE_SEGMENTS = [
  'node_modules', 'z_archive', 'z-future', '.worktrees', '_archive', 'review-archive',
  '/research/', '/deltas/', '/prompts/', '/iterations/', '/changelog/', '/tests/fixtures/', '/scripts/tests/', '/scripts/fixtures/',
];

// Intentional broken links: template fill-in placeholders the author replaces when copying
// the template, plus one illustrative example path. Keyed by "<sourceFile>::<rawRef>".
// Adding a genuinely-new broken link still fails — these specific pairs are the only waivers.
const ALLOWLIST = new Set([
  // completion-sentinel advisory log — written at runtime when advisories occur, so the
  // path is correct and simply has no file until the sentinel has something to say
  '.skilled/skills/.state/completion-sentinel/README.md::../../../logs/completion-sentinel-advisories.log',
  // benchmark report template — sibling artifacts the report author creates
  '.skilled/skills/sk-doc/sk-create-benchmark/assets/shared/benchmark-report-template.md::./source.md',
  '.skilled/skills/sk-doc/sk-create-benchmark/assets/shared/benchmark-report-template.md::./results.csv',
  '.skilled/skills/sk-doc/sk-create-benchmark/assets/shared/benchmark-report-template.md::./per-probe.jsonl',
  '.skilled/skills/sk-doc/sk-create-benchmark/assets/shared/benchmark-report-template.md::./runtime-measurements.md',
  '.skilled/skills/sk-doc/sk-create-benchmark/assets/shared/benchmark-report-template.md::../README.md',
  // behavior benchmark index template — destination package resources
  '.skilled/skills/sk-doc/sk-create-benchmark/assets/behavior-benchmark/behavior-benchmark-index-template.md::../../shared/behavior-benchmark/framework.md',
  '.skilled/skills/sk-doc/sk-create-benchmark/assets/behavior-benchmark/behavior-benchmark-index-template.md::../../shared/behavior-benchmark/behavior-bench-run.cjs',
  '.skilled/skills/sk-doc/sk-create-benchmark/assets/behavior-benchmark/behavior-benchmark-index-template.md::./baselines/claude-baseline.md',
  '.skilled/skills/sk-doc/sk-create-benchmark/assets/behavior-benchmark/behavior-benchmark-index-template.md::../README.md',
  '.skilled/skills/sk-doc/sk-create-benchmark/assets/behavior-benchmark/behavior-benchmark-index-template.md::../SKILL.md',
  // skill_md_template — fill-in names the author replaces per skill
  '.skilled/skills/sk-doc/sk-create-skill/assets/skill/skill-md-template.md::./references/workflow-details.md',
  '.skilled/skills/sk-doc/sk-create-skill/assets/skill/skill-md-template.md::./references/reference-name.md',
  '.skilled/skills/sk-doc/sk-create-skill/assets/skill/skill-md-template.md::./references/workflow-name.md',
  '.skilled/skills/sk-doc/sk-create-skill/assets/skill/skill-md-template.md::./assets/template-name.md',
  '.skilled/skills/sk-doc/sk-create-skill/assets/skill/skill-md-template.md::./assets/checklist-name.md',
  '.skilled/skills/sk-doc/sk-create-skill/assets/skill/skill-md-template.md::INSTALL-GUIDE.md',
  // skill_reference_template — use-site example paths
  '.skilled/skills/sk-doc/sk-create-skill/assets/skill/skill-reference-template.md::./scripts/workflow_router.py',
  '.skilled/skills/sk-doc/sk-create-skill/assets/skill/skill-reference-template.md::../scripts/',
  '.skilled/skills/sk-doc/sk-create-skill/assets/skill/skill-reference-template.md::../assets/',
  // router pointer placeholders — every scaffold links the sibling ROUTER.md that the author
  // writes beside SKILL.md, so the target exists only in the rendered skill, never next to the
  // template that carries the link
  '.skilled/skills/sk-doc/sk-create-skill/assets/skill/skill-md-template.md::./ROUTER.md',
  '.skilled/skills/sk-doc/sk-create-skill/assets/skill/skill-scaffold-template.md::./ROUTER.md',
  '.skilled/skills/sk-doc/sk-create-skill/assets/skill/skill-router-template.md::./SKILL.md',
  '.skilled/skills/sk-doc/sk-create-skill/assets/parent-skill/scaffold/hub-skill-scaffold.md::./ROUTER.md',
  '.skilled/skills/sk-doc/sk-create-skill/assets/parent-skill/scaffold/packet-skill-scaffold.md::./ROUTER.md',
  // runtime-generated, gitignored advisory log — written only when the sentinel emits one,
  // so it is never a committed file; the referring row itself says "when the log exists"
  '.skilled/skills/.state/completion-sentinel/README.md::../../logs/completion-sentinel-advisories.log',
  // API parameter tables document ClickUp's inline mention link syntax rather than a catalog heading
  '.skilled/skills/mcp-tooling/mcp-click-up/references/feature-catalog-mcp-high-priority.md::#user_mention#user_id',
  '.skilled/skills/mcp-tooling/mcp-click-up/references/feature-catalog-mcp-high-priority.md::#user_mention#81344',
  '.skilled/skills/mcp-tooling/mcp-click-up/references/feature-catalog-mcp-medium-priority-tasks-and-time.md::#user_mention#user_id',
]);

// ───────────────────────────────────────────────────────────────────
// 3. HELPERS
// ───────────────────────────────────────────────────────────────────
// Runtime state is gitignored except each folder's own README, so a clean clone holds only
// those READMEs. Anything deeper is local residue whose links were never meant to resolve.
function isUntrackedRuntimeState(p) {
  const rest = p.split(path.sep).join('/').split('/.state/')[1];
  if (rest === undefined) return false;
  const parts = rest.split('/');
  return parts.length > 2 || (parts.length === 2 && parts[1] !== 'README.md');
}

function excluded(p) {
  return EXCLUDE_SEGMENTS.some((seg) => p.includes(seg)) || isUntrackedRuntimeState(p);
}

function walk(dir, out) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (excluded(p)) continue;
    if (e.isDirectory()) walk(p, out);
    else if (e.isFile() && (p.endsWith('.md') || p.endsWith('.markdown'))) out.push(p);
  }
}

// Blank out inline code spans so link/ref syntax DOCUMENTED inside backticks (prose showing
// the bracket-paren link form) is not mistaken for a real link. Mirrors the fenced-block strip:
// per CommonMark, code spans are literal text, not link surface. Guard-safe by construction —
// it strips a span only when an opening backtick run is closed by a run of the SAME length,
// treats a backslash-escaped backtick as literal (never a delimiter), and leaves unmatched runs
// untouched. So the worst case is a documented placeholder staying checkable (a false positive
// the ALLOWLIST handles), never a hidden real link (a false negative — the dangerous direction
// for a guard). Blanks rather than deletes, preserving offsets/newlines so refDefRe's `^\s*`
// cannot promote a stripped line into a phantom reference definition.
function stripInlineCode(content) {
  let out = '';
  for (let i = 0; i < content.length; ) {
    const ch = content[i];
    if (ch === '\\' && i + 1 < content.length) { out += ch + content[i + 1]; i += 2; continue; }
    if (ch !== '`') { out += ch; i++; continue; }
    const open = i;
    while (i < content.length && content[i] === '`') i++;
    const runLen = i - open;
    let close = -1;
    for (let j = i; j < content.length; ) {
      if (content[j] !== '`') { j++; continue; }
      const r = j;
      while (j < content.length && content[j] === '`') j++;
      if (j - r === runLen) { close = r; break; }
    }
    if (close === -1) { out += content.slice(open, i); continue; }     // unmatched run: not a span
    const end = close + runLen;
    out += content.slice(open, end).replace(/[^\n]/g, ' ');            // blank the span, keep newlines
    i = end;
  }
  return out;
}

function extractRefs(content) {
  const refs = [];
  content = content.replace(/```[\s\S]*?```/g, '\n'); // fenced code is not links
  content = stripInlineCode(content);                 // inline code is not links either
  const linkRe = /\]\(\s*([^)\s]+?)\s*(?:\s+"[^"]*")?\)/g;
  let m;
  while ((m = linkRe.exec(content)) !== null) refs.push(m[1]);
  const refDefRe = /^\s*\[[^\]]+\]:\s+(\S+)\s*$/gm;
  while ((m = refDefRe.exec(content)) !== null) refs.push(m[1]);
  return refs;
}

function checkable(raw) {
  if (!raw) return false;
  if (/^[a-z]+:/i.test(raw)) return false;                 // http:, mailto:, etc.
  if (/[<>{}*$]/.test(raw)) return false;                  // autolink / placeholder / glob / var
  return true;
}

function isMarkdown(p) {
  return /\.(md|markdown)$/i.test(p);
}

function isCatalogMarkdown(p) {
  if (!isMarkdown(p)) return false;
  const parts = path.resolve(p).split(path.sep);
  if (parts.includes('feature-catalog')) return true;
  const name = parts[parts.length - 1];
  // A converted package keeps its catalog directly in references/ with no folder of its own.
  // Other references files are not catalog files.
  return parts[parts.length - 2] === 'references' && /^feature-catalog(?:-.+)?\.(md|markdown)$/i.test(name);
}

function slugifyHeading(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

function headingSlugs(content) {
  const slugs = [];
  const counts = new Map();
  let fence = null;
  for (const line of content.split(/\r?\n/)) {
    const fenceMatch = /^\s{0,3}(`{3,}|~{3,})/.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      const length = fenceMatch[1].length;
      if (fence === null) fence = { marker, length };
      else if (fence.marker === marker && length >= fence.length) fence = null;
      continue;
    }
    if (fence !== null) continue;
    const match = /^\s{0,3}(#{1,6})\s+(.*?)\s*$/.exec(line);
    if (match === null) continue;
    const text = match[2].replace(/\s+#+\s*$/, '');
    const base = slugifyHeading(text);
    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    slugs.push(seen === 0 ? base : `${base}-${seen}`);
  }
  return slugs;
}

function hasHeading(content, fragment) {
  return headingSlugs(content).includes(fragment);
}

function fragmentOf(raw) {
  const hash = raw.indexOf('#');
  if (hash === -1 || hash === raw.length - 1) return null;
  const fragment = raw.slice(hash + 1);
  try { return decodeURIComponent(fragment); } catch { return fragment; }
}

function readText(file, cache) {
  const key = path.resolve(file);
  if (!cache.has(key)) {
    try { cache.set(key, fs.readFileSync(key, 'utf8')); } catch { cache.set(key, null); }
  }
  return cache.get(key);
}

function headingSet(file, contentCache, headingCache) {
  const key = path.resolve(file);
  if (!headingCache.has(key)) {
    headingCache.set(key, new Set(headingSlugs(readText(file, contentCache) ?? '')));
  }
  return headingCache.get(key);
}

function targetOf(file, raw) {
  let t = raw.split('#')[0].split('?')[0].trim();
  if (!t) return null;
  try { t = decodeURIComponent(t); } catch { /* malformed % */ }
  t = t.replace(/\/+$/, '');
  if (!t) return null;
  const cands = t.startsWith('/')
    ? [path.join('.', t)]
    : [path.join(path.dirname(file), t), path.join('.', t)];
  // A candidate that climbs out of the checkout must not count. Otherwise a
  // link like ../../README.md is judged against whatever happens to sit above
  // the repo, so it passes on one machine and fails on another — and the way
  // it fails is by hiding a broken link, which is the direction that matters.
  const inside = (c) => {
    const rel = path.relative('.', path.resolve(c));
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
  };
  for (const c of cands) {
    try {
      if (inside(c) && fs.existsSync(c)) return path.resolve(c);
    } catch { /* keep looking */ }
  }
  return undefined;
}

// `--self-test`: assert inline-code handling on synthetic inputs (no filesystem walk). A guard's
// dangerous failure is a FALSE NEGATIVE (hiding a real broken link), so the same-line and
// escaped-backtick cases below are the ones that MUST stay caught.
function runSelfTest() {
  const T = 'missing.md';
  const targets = (s) => extractRefs(s).filter(checkable);
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const cases = [
    { name: 'inline-code link ignored',                      input: 'Literal `[bad](missing.md)` syntax.',                  expect: [] },
    { name: 'real link on same line as inline code caught',  input: 'Pre `[x](missing.md)` then [bad](missing.md).',         expect: [T] },
    { name: 'ref-style def inside inline code ignored',       input: '`[bad]: missing.md`',                                   expect: [] },
    { name: 'escaped backticks do NOT hide a real link',     input: '\\`[bad](missing.md)\\`',                               expect: [T] },
    { name: 'variable-length delimiter strips whole span',   input: '``Use `[x](missing.md)` with `tick` inside``',          expect: [] },
    { name: 'plain broken link still caught (control)',      input: 'See [bad](missing.md) here.',                           expect: [T] },
  ];
  let failed = 0;
  for (const c of cases) {
    const got = targets(c.input);
    const ok = eq(got, c.expect);
    if (!ok) failed++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.name}  → [${got.join(', ')}] (expect [${c.expect.join(', ')}])`);
  }
  const anchorCases = [
    { name: 'heading present matches its slug',                content: '# Overview\n\n## How It Works\n',    fragment: 'how-it-works', expect: true },
    { name: 'heading missing is refused',                      content: '# Overview\n',                     fragment: 'missing',      expect: false },
    { name: 'heading inside a code fence does not count',      content: '```md\n## Hidden\n```\n',           fragment: 'hidden',       expect: false },
    { name: 'repeated heading gets -1',                        content: '## Same\n\n## Same\n',             fragment: 'same-1',       expect: true },
  ];
  for (const c of anchorCases) {
    const got = hasHeading(c.content, c.fragment);
    const ok = got === c.expect;
    if (!ok) failed++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.name}  → ${got} (expect ${c.expect})`);
  }
  const catalogCases = [
    { name: 'old folder leaf is a catalog file',     path: '/repo/.skilled/skills/x/feature-catalog/runs/all-pass.md',            expect: true },
    { name: 'old folder root is a catalog file',     path: '/repo/.skilled/skills/x/feature-catalog/feature-catalog.md',         expect: true },
    { name: 'references root index is a catalog file', path: '/repo/.skilled/skills/x/references/feature-catalog.md',             expect: true },
    { name: 'references root index compares case-insensitively', path: '/repo/.skilled/skills/x/references/FEATURE-CATALOG.md',   expect: true },
    { name: 'references category file is a catalog file', path: '/repo/.skilled/skills/x/references/feature-catalog-runs.md',     expect: true },
    { name: 'references pinned file is a catalog file', path: '/repo/.skilled/skills/x/references/feature-catalog-runs-all-pass.md', expect: true },
    { name: 'other references file is not a catalog file', path: '/repo/.skilled/skills/x/references/quick-reference.md',         expect: false },
    { name: 'root index outside references is not a catalog file', path: '/repo/docs/feature-catalog.md',                         expect: false },
    { name: 'non-markdown references file is not a catalog file', path: '/repo/.skilled/skills/x/references/feature-catalog-runs.txt', expect: false },
  ];
  for (const c of catalogCases) {
    const got = isCatalogMarkdown(c.path);
    const ok = got === c.expect;
    if (!ok) failed++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.name}  → ${got} (expect ${c.expect})`);
  }
  console.log(failed ? `\nself-test: ${failed} case(s) FAILED` : '\nself-test: all cases passed');
  process.exit(failed ? 1 : 0);
}

// ───────────────────────────────────────────────────────────────────
// 4. CORE LOGIC
// ───────────────────────────────────────────────────────────────────
const unknown = process.argv.slice(2).find((arg) => arg !== '--self-test');
if (unknown !== undefined) {
  console.error(`check-markdown-links.cjs: unknown option: ${unknown}`);
  console.error('usage: check-markdown-links.cjs [--self-test]');
  process.exit(2);
}
if (process.argv.includes('--self-test')) runSelfTest();

const files = [];
for (const root of ROOTS) if (fs.existsSync(root)) walk(root, files);

const broken = [];
let checked = 0;
const contentCache = new Map();
const headingCache = new Map();
for (const file of files) {
  const content = readText(file, contentCache);
  if (content === null) continue;
  for (const raw of extractRefs(content)) {
    const pureAnchor = raw.startsWith('#');
    if (pureAnchor && !isCatalogMarkdown(file)) continue;
    if (!checkable(raw)) continue;
    const fragment = fragmentOf(raw);
    if (pureAnchor) {
      if (fragment === null) continue;
      checked++;
      if (headingSet(file, contentCache, headingCache).has(fragment)) continue;
      if (ALLOWLIST.has(file + '::' + raw)) continue;
      broken.push({ file, raw, reason: `heading is missing in ${path.relative('.', path.resolve(file))}: #${fragment}` });
      continue;
    }
    checked++;
    const target = targetOf(file, raw);
    if (target === undefined) {
      if (ALLOWLIST.has(file + '::' + raw)) continue;      // intentional placeholder/example
      broken.push({ file, raw });
      continue;
    }
    if (fragment !== null && target !== null && isCatalogMarkdown(target)) {
      if (headingSet(target, contentCache, headingCache).has(fragment)) continue;
      if (ALLOWLIST.has(file + '::' + raw)) continue;
      broken.push({ file, raw, reason: `heading is missing in ${path.relative('.', target)}: #${fragment}` });
    }
  }
}

console.log(`check-markdown-links: ${files.length} files, ${checked} links checked, ${broken.length} broken`);
if (broken.length) {
  console.error('\nBroken markdown links (target missing, or heading missing in a catalog file):');
  for (const b of broken) console.error(`  ${b.file}  ](${b.raw})${b.reason ? `  ${b.reason}` : ''}`);
  console.error('\nFix the link, or — if it is an intentional placeholder/example — add it to the ALLOWLIST in this script.');
  process.exit(1);
}
console.log('OK — 0 broken markdown links.');
process.exit(0);
