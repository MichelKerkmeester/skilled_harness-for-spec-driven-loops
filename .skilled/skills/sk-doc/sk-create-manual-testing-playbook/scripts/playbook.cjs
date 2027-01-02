#!/usr/bin/env node
// ───────────────────────────────────────────────────────────────────
// MODULE: Playbook Tool
// ───────────────────────────────────────────────────────────────────
'use strict';

// One entry point over the playbook tools. Keeps computed parts current. Never writes a catalog file.

// ─────────────────────────────────────────────────────────────────────────────
// 1. IMPORTS
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const v = require('./validate-playbook-package.cjs');

// ─────────────────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ─────────────────────────────────────────────────────────────────────────────

const EXIT_OK = 0, EXIT_FAULT = 1, EXIT_USAGE = 2;
const INDEX_START = '<!-- playbook-index:start, written by playbook.cjs sync -->';
const INDEX_END = '<!-- playbook-index:end -->';
const ROOT_NAME = v.ROOT_FILENAME;
const PLAYBOOK_DIR = 'manual-testing-playbook';
const DESCRIPTION_LIMIT = 160;
const RECORDER_MARK = 'recorded by record-playbook-run.cjs';
const RUNNER = path.join(__dirname, 'run-conversation-scenario.cjs');
const RECORDER = path.join(__dirname, 'record-playbook-run.cjs');
const VALIDATOR = path.join(__dirname, 'validate-playbook-package.cjs');
const CATALOG_TOOL = path.join('sk-doc', 'sk-create-skill', 'scripts', 'catalog.py');

// ─────────────────────────────────────────────────────────────────────────────
// 3. HELPERS
// ─────────────────────────────────────────────────────────────────────────────
const readText = (file) => fs.readFileSync(file, 'utf8');
const writeText = (file, text) => fs.writeFileSync(file, text);
const posix = (rel) => rel.split(path.sep).join('/');
const relTo = (root, file) => posix(path.relative(root, file));
const stripLinks = (text) => text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
const norm = (text) => text.replace(/\s+/g, ' ').trim();

function slugify(text) {
  // The anchor a heading carries: lowercase, punctuation dropped, spaces dashed.
  return stripLinks(text).toLowerCase().replace(/[^a-z0-9 _-]/g, '').trim().replace(/ /g, '-');
}

function findRepoRoot(start) {
  // The working folder decides the repository.
  let current = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(current, '.git')) || fs.existsSync(path.join(current, '.skilled', 'skills'))) return current;
    const parent = path.dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

const defaultRepoRoot = () => path.resolve(__dirname, '../../../../..');

// The roots a run reads: the options when given, else the working folder and its skills tree.
function resolveRoots(opts) {
  const repoRoot = opts.repoRoot ? path.resolve(opts.repoRoot) : findRepoRoot(process.cwd()) || defaultRepoRoot();
  const skillsRoot = opts.skillsRoot ? path.resolve(opts.skillsRoot) : path.join(repoRoot, '.skilled', 'skills');
  return { repoRoot, skillsRoot };
}

function git(repoRoot, args) {
  const done = spawnSync('git', args, { cwd: repoRoot, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (done.error) return { code: 127, out: String(done.error) };
  return { code: done.status === null ? 127 : done.status, out: (done.stdout || '') + (done.stderr || '') };
}

function usageError(message) {
  process.stderr.write(`${message}\nUsage: node playbook.cjs <check|sync|add|drift|run|record|benchmark|facts> [options]\n`);
  return EXIT_USAGE;
}

function parseArgs(argv, valueFlags, boolFlags, helpText) {
  // One parser for value flags, boolean flags and positionals.
  const opts = {};
  const positionals = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      process.stdout.write(`${helpText}\n`);
      return { help: true };
    }
    if (!arg.startsWith('--')) {
      positionals.push(arg);
      continue;
    }
    const key = arg.slice(2);
    if (boolFlags.includes(key)) {
      opts[key] = true;
      continue;
    }
    if (!valueFlags.includes(key)) return { error: `unknown option ${arg}` };
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) return { error: `${arg} needs a value` };
    opts[key] = value;
    i += 1;
  }
  return { opts, positionals };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. PACKAGE RESOLUTION
// ─────────────────────────────────────────────────────────────────────────────

function loadManifestFor(repoRoot) {
  // The manifest names trees of this repository. Against another repo its entries are skipped.
  const manifestPath = path.join(__dirname, '..', 'playbook-corpus-manifest.json');
  if (!fs.existsSync(manifestPath)) return { routingGoldRoots: [], warnPackages: [], defaultContract: v.CONTRACT, skippedRoots: [] };
  return v.loadManifest(manifestPath, repoRoot, { skipMissingRoots: repoRoot !== defaultRepoRoot() });
}

function packageContext(skillArg, roots, manifest) {
  // The package a skill argument resolves to, with its root text and scenarios.
  let playbookRoot;
  try {
    playbookRoot = v.resolvePackageFilter(skillArg, roots.skillsRoot, roots.repoRoot);
  } catch { return null; }
  if (!playbookRoot) return null;
  const rootPath = path.join(playbookRoot, ROOT_NAME);
  if (!fs.existsSync(rootPath)) return null;
  const packageDir = path.basename(playbookRoot) === PLAYBOOK_DIR ? path.dirname(playbookRoot) : playbookRoot;
  const rootText = readText(rootPath);
  const scenarios = v.walkMarkdown(playbookRoot)
    .filter((file) => file !== rootPath && path.basename(file).toLowerCase() !== 'readme.md');
  const idRows = scenarios.map((file) => {
    const text = readText(file);
    return { file, text, id: v.extractFeatureId(text, v.extractFrontmatter(text)) };
  });
  return { skillArg, roots, manifest, playbookRoot, rootPath, packageDir, rootText, scenarios, idRows };
}

function duplicateIds(idRows) {
  const seen = new Map();
  for (const row of idRows) {
    if (!row.id) continue;
    if (!seen.has(row.id)) seen.set(row.id, []);
    seen.get(row.id).push(row.file);
  }
  return [...seen.entries()].filter(([, files]) => files.length > 1);
}

function idKey(id) {
  const match = id && /^([A-Z][A-Z0-9]*-)(\d+)$/.exec(id);
  return match ? [match[1], Number(match[2])] : [id || '', 0];
}

function nextFreeId(idRows, rootText) {
  // The next free ID continues the highest ID in use, keeping prefix and width.
  let best = null;
  for (const row of idRows) {
    const match = row.id && /^([A-Z][A-Z0-9]*-)(\d+)$/.exec(row.id);
    if (!match) continue;
    const number = Number(match[2]);
    if (!best || number > best.number) best = { prefix: match[1], number, width: match[2].length };
  }
  if (best) return best.prefix + String(best.number + 1).padStart(best.width, '0');
  const hint = /\b([A-Z][A-Z0-9]*-)(\d{3})\b/.exec(rootText || '');
  return hint ? hint[1] + '001' : null;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. LINKS BETWEEN SCENARIOS AND FEATURES
// ─────────────────────────────────────────────────────────────────────────────

function resolveMention(token, fromFile, packageDir, repoRoot) {
  // The repository file a mention points at, or null.
  const clean = token.trim().replace(/[.,;:]+$/, '');
  if (!clean || /^[a-z][a-z0-9+.-]*:/i.test(clean) || clean.startsWith('#')) return null;
  let bases;
  if (clean.startsWith('.skilled/')) bases = [repoRoot];
  else if (/^(manual-testing-playbook|references|assets)\//.test(clean)) bases = [packageDir, repoRoot];
  else bases = [path.dirname(fromFile), packageDir, repoRoot];
  for (const base of bases) {
    const goal = path.resolve(base, clean);
    if (!v.isWithin(goal, repoRoot)) continue;
    if (fs.existsSync(goal) && fs.statSync(goal).isFile()) return goal;
  }
  return null;
}

function catalogFilesIn(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  const visit = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) files.push(full);
    }
  };
  visit(dir);
  return files;
}

function catalogFilesOf(packageDir) {
  return catalogFilesIn(path.join(packageDir, 'references', 'feature-catalog'));
}

function catalogDirsUnder(skillsRoot) {
  // Every references/feature-catalog directory under the skills root, with the package
  // directory that holds it. Generated and vendored trees are skipped, and a symlinked
  // directory is not descended into, the way the proof walks.
  const found = [];
  const skip = new Set(['node_modules', '.git', 'z_benchmark', 'specs', 'scratch']);
  const visit = (dir) => {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (!entry.isDirectory() || skip.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.name === 'feature-catalog' && path.basename(dir) === 'references') {
        found.push({ packageDir: path.dirname(dir), catalogDir: full });
        continue;
      }
      visit(full);
    }
  };
  visit(skillsRoot);
  return found;
}

function mentionTargets(line) {
  // The link targets and backtick spans a line carries, each as [path, fragment].
  const targets = [];
  for (const match of line.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const raw = match[1].trim();
    const hash = raw.indexOf('#');
    targets.push([v.trimLinkTarget(hash < 0 ? raw : raw.slice(0, hash)), hash < 0 ? '' : raw.slice(hash + 1).split(/\s+/)[0]]);
  }
  for (const match of line.matchAll(/`([^`\n]+)`/g)) {
    const raw = match[1].trim();
    const hash = raw.indexOf('#');
    targets.push([hash < 0 ? raw : raw.slice(0, hash), hash < 0 ? '' : raw.slice(hash + 1)]);
  }
  return targets;
}

const catalogScanCache = new Map();

function catalogScan(skillsRoot, repoRoot) {
  // Every catalog mention under the skills root. Each catalog file is read and resolved
  // once per run. A mention keeps the file and section it stands in and the scenario
  // file it resolves to, whatever package that scenario belongs to.
  if (catalogScanCache.has(skillsRoot)) return catalogScanCache.get(skillsRoot);
  const rows = [];
  for (const { packageDir, catalogDir } of catalogDirsUnder(skillsRoot)) {
    for (const file of catalogFilesIn(catalogDir)) {
      const lines = readText(file).split('\n');
      let anchor = '', anchorTitle = '', firstH1 = '';
      lines.forEach((line, index) => {
        const h2 = /^##\s+(.+?)\s*$/.exec(line);
        if (h2) { anchor = slugify(h2[1]); anchorTitle = stripLinks(h2[1]).trim(); }
        const h1 = /^#\s+(.+?)\s*$/.exec(line);
        if (h1 && !firstH1) firstH1 = stripLinks(h1[1]).trim();
        for (const [target] of mentionTargets(line)) {
          if (!target.includes(PLAYBOOK_DIR)) continue;
          const goal = resolveMention(target, file, packageDir, repoRoot);
          if (!goal) continue;
          if (relTo(repoRoot, goal).split('/').includes('z_benchmark')) continue;
          // A file directly in the playbook root is its index, not a scenario.
          if (path.basename(path.dirname(goal)) === PLAYBOOK_DIR) continue;
          if (path.basename(goal).toLowerCase() === 'readme.md') continue;
          rows.push({ file, line: index + 1, anchor, anchorTitle, firstH1, scenario: goal });
        }
      });
    }
  }
  catalogScanCache.set(skillsRoot, rows);
  return rows;
}

function catalogMentions(ctx, scopeDir) {
  // Every place a catalog under the skills root names a file inside scopeDir. Check and
  // sync pass the playbook root, so a mention lands in the package that owns the scenario
  // it names, whatever package the catalog stands in. Drift passes the package directory.
  return catalogScan(ctx.roots.skillsRoot, ctx.roots.repoRoot)
    .filter((m) => v.isWithin(m.scenario, scopeDir));
}

function scenarioMentions(ctx) {
  // Every place a scenario names a catalog feature, with its line and fragment.
  const found = [];
  const visit = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) { if (entry.name !== 'z_benchmark') visit(full); }
      else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md') && path.dirname(full) !== ctx.playbookRoot) {
        readText(full).split('\n').forEach((line, index) => {
          for (const [target, fragment] of mentionTargets(line)) {
            if (!target.includes('feature-catalog')) continue;
            const goal = resolveMention(target, full, ctx.packageDir, ctx.roots.repoRoot);
            if (goal) found.push({ file: full, line: index + 1, catalogFile: goal, anchor: fragment || '' });
          }
        });
      }
    }
  };
  visit(ctx.playbookRoot);
  return found;
}

const anchorMatches = (left, right) => left === right || !left || !right;

function oneWayMentions(forward, backward) {
  // A catalog mention no scenario mention answers. The other direction is catalog.py's.
  return forward.filter((f) => !backward.some(
    (b) => b.file === f.scenario && b.catalogFile === f.file && anchorMatches(b.anchor, f.anchor),
  ));
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. COMPUTED PARTS OF A ROOT PLAYBOOK
// ─────────────────────────────────────────────────────────────────────────────

function markerState(rootText) {
  const lines = rootText.split('\n');
  const at = (marker) => lines.map((l, i) => (l.trim() === marker ? i : -1)).filter((i) => i >= 0);
  const starts = at(INDEX_START), ends = at(INDEX_END);
  if (starts.length === 0 && ends.length === 0) return { state: 'old', lines, starts, ends };
  if (starts.length === 1 && ends.length === 1 && starts[0] < ends[0]) return { state: 'new', lines, starts, ends };
  return { state: 'broken', lines, starts, ends };
}

function sectionSpans(lines) {
  // [start, end) line spans of the level-2 sections.
  const spans = [];
  let current = null;
  lines.forEach((line, index) => {
    if (/^##\s+/.test(line)) {
      if (current) spans.push(current);
      current = { start: index, end: lines.length };
    } else if (current) current.end = index + 1;
  });
  if (current) spans.push(current);
  return spans;
}

function rootLinkTargets(line, rootPath, playbookRoot) {
  // Scenario files a root line links to, as absolute paths.
  const targets = [];
  for (const match of line.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const target = v.trimLinkTarget(match[1]);
    if (!target || target.startsWith('#') || /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('//')) continue;
    const candidate = path.resolve(path.dirname(rootPath), target);
    if (!v.isWithin(candidate, playbookRoot) || candidate === rootPath) continue;
    if (path.basename(candidate).toLowerCase() === 'readme.md') continue;
    targets.push(candidate);
  }
  return targets;
}

function sectionFolders(lines, span, rootPath, playbookRoot) {
  const folders = new Set();
  for (let i = span.start; i < span.end; i += 1) {
    for (const target of rootLinkTargets(lines[i], rootPath, playbookRoot)) {
      if (fs.existsSync(target)) folders.add(path.dirname(target));
    }
  }
  return folders;
}

function countFolderSize(folder) {
  if (!folder || !fs.existsSync(folder)) return null;
  let count = 0;
  const visit = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) { if (entry.name !== 'z_benchmark') visit(full); }
      else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md') && entry.name.toLowerCase() !== 'readme.md') count += 1;
    }
  };
  visit(folder);
  return count;
}

function countSentences(ctx, lines) {
  // Count sentences in the prose, each with the one category folder its section links to.
  const found = [];
  const countRe = /\bcovers?\s+(\d+)\s+scenarios?\b/i;
  for (const span of sectionSpans(lines)) {
    const folders = sectionFolders(lines, span, ctx.rootPath, ctx.playbookRoot);
    for (let i = span.start; i < span.end; i += 1) {
      const match = countRe.exec(lines[i]);
      if (match) found.push({ line: i, said: Number(match[1]), folder: folders.size === 1 ? [...folders][0] : null });
    }
  }
  return found;
}

function promptCopies(ctx) {
  // Root summary prompt copies that disagree with their scenario contract.
  const index = v.rootPromptIndex(ctx.rootText, ctx.rootPath, ctx.playbookRoot);
  const found = [];
  for (const row of ctx.idRows) {
    const copy = index.get(path.normalize(row.file));
    if (!copy) continue;
    const contract = v.contractPrompt(row.text);
    if (!contract || v.isTemplateSlot(contract.value) || copy.value === contract.value) continue;
    found.push({ line: copy.line - 1, contract: contract.value });
  }
  return found;
}

function rewritePromptLine(line, contract) {
  // Replace a copy's value with the contract prompt, keeping the line's shape.
  const match = v.PROMPT_LABEL_LINE.exec(line);
  if (!match) return null;
  const raw = match[1];
  const at = line.indexOf(raw, line.indexOf(':'));
  if (at < 0) return null;
  const replacement = raw.startsWith('`') ? `\`${contract}\`` : contract;
  return line.slice(0, at) + replacement + line.slice(at + raw.length);
}

function rewriteCountLine(line, computed) {
  return line.replace(/\bcovers?\s+\d+\s+scenarios?\b/i, (m) => m
    .replace(/\d+/, String(computed)).replace(/scenarios?\b/i, computed === 1 ? 'scenario' : 'scenarios'));
}

function phantomLines(ctx) {
  const { problems } = v.extractRootIndexLinks(ctx.rootText, ctx.rootPath, ctx.playbookRoot, ctx.roots.repoRoot);
  const lines = ctx.rootText.split('\n');
  return problems.filter((p) => p.code === 'INDEX_PHANTOM_FILE' && p.line)
    .map((p) => ({ line: p.line - 1, text: lines[p.line - 1] || '' }));
}

const isFeatureFileLine = (line) => /^\s*>\s*\*\*Feature File:\*\*\s*\[[^\]]*\]\([^)]+\)\s*$/.test(line);

function orphanFiles(ctx) {
  const { links } = v.extractRootIndexLinks(ctx.rootText, ctx.rootPath, ctx.playbookRoot, ctx.roots.repoRoot);
  return ctx.scenarios.filter((file) => !v.isRoutingGoldScenario(file, ctx.manifest.routingGoldRoots)
    && !links.has(path.normalize(file)));
}

function entryNameFor(row) {
  const frontmatter = v.extractFrontmatter(row.text);
  const title = (frontmatter && frontmatter.fields.title) || '';
  if (!title) return '';
  if (row.id && title.startsWith(row.id)) return title.slice(row.id.length).replace(/^[\s|:-]+/, '').trim();
  return title.trim();
}

function insertEntryEdit(ctx, row) {
  // One root edit that adds the minimal entry in ID order inside the claiming section.
  const lines = ctx.rootText.split('\n');
  const folder = path.dirname(row.file);
  const rel = relTo(ctx.playbookRoot, row.file);
  let target = null;
  for (const span of sectionSpans(lines)) {
    const folders = sectionFolders(lines, span, ctx.rootPath, ctx.playbookRoot);
    if (folders.size === 1 && [...folders][0] === folder) { target = span; break; }
  }
  if (!target) return null;
  const entries = [];
  for (let i = target.start; i < target.end; i += 1) {
    const heading = /^###\s+([A-Z][A-Z0-9]*-\d+)\b/.exec(lines[i]);
    if (heading) entries.push({ line: i, id: heading[1] });
  }
  const [newPrefix, newNumber] = idKey(row.id || '');
  const name = entryNameFor(row);
  const block = [`### ${row.id || ''}${name ? ` | ${name}` : ''}`, '', `> **Feature File:** [${row.id || ''}](${rel})`];
  for (const entry of entries) {
    const [prefix, number] = idKey(entry.id);
    if (prefix === newPrefix && number > newNumber) return { at: entry.line, remove: 0, add: [...block, ''] };
  }
  let end = target.end;
  while (end > target.start && (lines[end - 1].trim() === '' || lines[end - 1].trim() === '---')) end -= 1;
  return { at: end, remove: 0, add: ['', ...block] };
}

// The wordings that say no feature catalog exists yet. They are false once the scenario
// is linked, so the sync that writes a back link replaces the row and drops the line.
// These are the shapes that stand under .skilled/skills today, no others.
const FALSE_CATALOG_ROW = /^\| `references\/feature-catalog\/feature-catalog\.md` \| No dedicated feature catalog exists yet for `[^`]+`[;,] use the live docs below as the implementation contract \|$/;
const FALSE_CATALOG_STATUS = /^- Feature catalog status: `references\/feature-catalog\/feature-catalog\.md` exists under `[^`]+`; this scenario does not currently cite a specific catalog entry\.$/;
const PLAYBOOK_SOURCES_HEADING = /^###\s+Playbook Sources\s*$/i;
const SOURCE_FILES_HEADING = /^##\s+(\d+\.\s+)?SOURCE FILES\s*$/i;

const tableHeadCache = new Map();

function sourceTableHead(style) {
  // The Playbook Sources table head of the scenario's own snippet template: the header
  // row and the separator row as the template writes them. Null when it cannot be read.
  if (tableHeadCache.has(style)) return tableHeadCache.get(style);
  const name = `manual-testing-playbook${style === 'conversation' ? '-conversation' : ''}-snippet-template.md`;
  let head = null;
  try {
    const scaffold = extractScaffold(readText(path.join(__dirname, '..', 'assets', name)));
    if (scaffold) {
      const lines = scaffold.split('\n');
      const at = lines.findIndex((line) => PLAYBOOK_SOURCES_HEADING.test(line));
      if (at >= 0) {
        const rows = [];
        for (let i = at + 1; i < lines.length && rows.length < 2; i += 1) {
          if (lines[i].trim() === '') continue;
          if (!lines[i].startsWith('|')) break;
          rows.push(lines[i]);
        }
        if (rows.length === 2) head = rows;
      }
    }
  } catch { head = null; }
  tableHeadCache.set(style, head);
  return head;
}

function placeKind(lines, style) {
  // Where a back-link row can land in a scenario: 'table', 'heading', 'section', or null
  // when the scenario has no place at all.
  const start = lines.findIndex((line) => PLAYBOOK_SOURCES_HEADING.test(line));
  if (start >= 0) {
    let end = start + 1;
    while (end < lines.length && lines[end].trim() === '') end += 1;
    if (end < lines.length && lines[end].startsWith('|')) return 'table';
    return sourceTableHead(style) ? 'heading' : null;
  }
  if (lines.some((line) => SOURCE_FILES_HEADING.test(line))) return sourceTableHead(style) ? 'section' : null;
  return null;
}

const placeCache = new Map();

function scenarioPlace(ctx, scenarioFile) {
  // The place kind of one scenario, read once per run.
  if (placeCache.has(scenarioFile)) return placeCache.get(scenarioFile);
  const row = ctx.idRows.find((r) => r.file === scenarioFile);
  const text = row ? row.text : fs.existsSync(scenarioFile) ? readText(scenarioFile) : null;
  const place = text === null ? null : placeKind(text.split('\n'), scenarioStyle(text));
  placeCache.set(scenarioFile, place);
  return place;
}

function backlinkEdit(lines, mention, scenarioFile, style, replaceFalse) {
  // The scenario-file edits that add one back-link row. Null when the scenario has no
  // place for it. replaceFalse lets the first row of a scenario take the place of a row
  // that says no feature catalog exists yet, which the link makes false.
  const kind = placeKind(lines, style);
  if (!kind) return null;
  const title = mention.anchor ? mention.anchorTitle : mention.firstH1;
  const rel = relTo(path.dirname(scenarioFile), mention.file);
  const href = mention.anchor ? `${rel}#${mention.anchor}` : rel;
  const row = `| [${title}](${href}) | Matching feature catalog entry |`;
  const start = lines.findIndex((line) => PLAYBOOK_SOURCES_HEADING.test(line));
  if (kind === 'table') {
    let end = start + 1;
    while (end < lines.length && lines[end].trim() === '') end += 1;
    let last = end;
    while (last + 1 < lines.length && lines[last + 1].startsWith('|')) last += 1;
    if (replaceFalse) {
      for (let i = end; i <= last; i += 1) {
        if (FALSE_CATALOG_ROW.test(lines[i])) return [{ at: i, remove: 1, add: [row] }];
      }
    }
    return [{ at: last + 1, remove: 0, add: [row] }];
  }
  const head = sourceTableHead(style);
  if (kind === 'heading') return [{ at: start + 1, remove: 0, add: ['', ...head, row] }];
  const section = lines.findIndex((line) => SOURCE_FILES_HEADING.test(line));
  return [{ at: section + 1, remove: 0, add: ['', '### Playbook Sources', '', ...head, row] }];
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. GENERATED INDEX BLOCK
// ─────────────────────────────────────────────────────────────────────────────

function whatItChecks(text) {
  // Most descriptions open with "This scenario validates X for `ID`. It focuses on confirming ...".
  // Under the heading "What it checks" that opening says nothing, so only the rest is kept.
  const bare = norm(text).replace(/\\"/g, '"');
  const focus = /^This scenario\b.*?\. It (?:focuses on|confirms)(?: confirming)?(?: that)? (.+)$/.exec(bare);
  const plain = /^This scenario (?:validates|proves|confirms|checks|verifies)(?: that)? (.+)$/.exec(bare);
  if (!focus && !plain) return bare;
  const rest = (focus || plain)[1];
  // A plain word gets its capital. A name such as notion_move-page keeps its spelling.
  return /^[a-z]+(?=[\s,;:])/.test(rest) ? rest.charAt(0).toUpperCase() + rest.slice(1) : rest;
}

function shortenDescription(text) {
  // The scenario's own description, shortened at a word. The tool never writes its own sentence.
  const clean = whatItChecks(text).replace(/\|/g, '\\|');
  if (clean.length <= DESCRIPTION_LIMIT) return clean;
  let cut = clean.slice(0, DESCRIPTION_LIMIT - 1);
  const space = cut.lastIndexOf(' ');
  if (space > 0) cut = cut.slice(0, space);
  return `${cut.replace(/[\s\\|]+$/, '')}…`;
}

const scenarioStyle = (text) => (v.parseConversationScript(text).block ? 'conversation' : 'single');

function buildIndexBlock(ctx) {
  // Row order follows the scenarios' order in the root today. Unlinked ones follow by ID.
  const position = new Map();
  ctx.rootText.split('\n').forEach((line, index) => {
    for (const target of rootLinkTargets(line, ctx.rootPath, ctx.playbookRoot)) {
      const key = path.normalize(target);
      if (!position.has(key)) position.set(key, index);
    }
  });
  const rows = [...ctx.idRows].sort((a, b) => {
    const pa = position.get(path.normalize(a.file));
    const pb = position.get(path.normalize(b.file));
    if (pa !== undefined || pb !== undefined) return (pa ?? Infinity) - (pb ?? Infinity);
    const [ap, an] = idKey(a.id);
    const [bp, bn] = idKey(b.id);
    return ap === bp ? an - bn : ap < bp ? -1 : 1;
  });
  const out = [INDEX_START, '| Category | ID | Name | What it checks | Style |', '| --- | --- | --- | --- | --- |'];
  const categories = new Set();
  for (const row of rows) {
    const rel = relTo(ctx.playbookRoot, row.file);
    const dir = path.dirname(rel);
    const category = dir === '.' ? '' : dir.split('/')[0];
    categories.add(category);
    const frontmatter = v.extractFrontmatter(row.text);
    const description = (frontmatter && frontmatter.fields.description) || '';
    out.push(`| ${category} | ${row.id || ''} | [${entryNameFor(row)}](${rel}) | ${shortenDescription(description)} | ${scenarioStyle(row.text)} |`);
  }
  const next = nextFreeId(ctx.idRows, ctx.rootText);
  out.push('', `Scenarios: ${rows.length} across ${categories.size} categories.${next ? ` Next free ID: ${next}.` : ''}`, INDEX_END);
  return out.join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. PACKAGE STATE
// ─────────────────────────────────────────────────────────────────────────────

// The full fault state of one package, computed once per check or sync run.
function computeState(ctx) {
  const markers = markerState(ctx.rootText);
  // Blank the generated block so prose scans never read generated rows.
  const proseLines = markers.state === 'new'
    ? markers.lines.map((line, i) => (i >= markers.starts[0] && i <= markers.ends[0] ? '' : line))
    : markers.lines;
  const broken = markers.state === 'broken';
  const forward = catalogMentions(ctx, ctx.playbookRoot);
  const backward = scenarioMentions(ctx);
  let block = null;
  if (markers.state === 'new') {
    const wanted = buildIndexBlock(ctx);
    const current = markers.lines.slice(markers.starts[0], markers.ends[0] + 1).join('\n');
    block = { stale: current !== wanted, wanted };
  }
  const counts = broken ? [] : countSentences(ctx, proseLines)
    .map((c) => ({ ...c, computed: c.folder ? countFolderSize(c.folder) : null }))
    .filter((c) => c.computed !== null && c.said !== c.computed);
  return {
    markers, counts, block,
    dups: duplicateIds(ctx.idRows),
    prompts: broken ? [] : promptCopies(ctx),
    phantoms: broken ? [] : phantomLines(ctx),
    orphans: broken ? [] : orphanFiles(ctx),
    oneWay: broken ? [] : oneWayMentions(forward, backward)
      .map((m) => ({ ...m, place: scenarioPlace(ctx, m.scenario) })),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 9. FAULT REPORTING AND CHECK
// ─────────────────────────────────────────────────────────────────────────────

function toolRef(roots) {
  const rel = relTo(roots.repoRoot, __filename);
  return rel.startsWith('..') ? __filename : rel;
}

const syncFix = (ctx) => `node ${toolRef(ctx.roots)} sync ${ctx.skillArg} --write`;

function validatorFix(ctx) {
  const rel = relTo(ctx.roots.repoRoot, VALIDATOR);
  return `node ${rel.startsWith('..') ? VALIDATOR : rel} --package ${ctx.skillArg}`;
}

function faultLine(roots, file, line, message, fix) {
  const rel = v.isWithin(file, roots.repoRoot) ? relTo(roots.repoRoot, file) : file;
  return `${line ? `${rel}:${line}` : rel}: ${message} fix: ${fix}`;
}

function checkPackage(ctx) {
  // All faults of one package: validator errors, prompt copies, stale computed parts.
  const faults = [];
  const state = computeState(ctx);
  const add = (file, line, message, fix) => faults.push({ file, line, message, fix });
  let report;
  try {
    report = v.validatePackage({
      playbookRoot: ctx.playbookRoot, repoRoot: ctx.roots.repoRoot,
      skillsRoot: ctx.roots.skillsRoot, manifest: ctx.manifest, coverage: false,
    });
  } catch (error) {
    add(ctx.rootPath, 0, `validator could not run: ${error.message}`, validatorFix(ctx));
    return { faults, state };
  }
  const syncFixed = new Set(['INDEX_PHANTOM_FILE', 'INDEX_ORPHAN_FILE']);
  const rootLines = ctx.rootText.split('\n');
  for (const problem of report.violations) {
    const files = problem.file.split(', ').map((f) => path.join(ctx.playbookRoot, f));
    let message = `${problem.code}: ${problem.message}`;
    if (problem.code === 'INDEX_PHANTOM_FILE' && problem.line) {
      // Name the missing file the root line points at, so a deleted scenario is named.
      const target = /\]\(([^)]+)\)/.exec(rootLines[problem.line - 1] || '');
      if (target) message += ` ${v.trimLinkTarget(target[1])}`;
    }
    add(files[0], problem.line || 0, `${message}${files.length > 1 ? ` (also ${files.slice(1).map((f) => relTo(ctx.playbookRoot, f)).join(', ')})` : ''}`,
      syncFixed.has(problem.code) ? syncFix(ctx) : validatorFix(ctx));
  }
  for (const warning of report.warnings) {
    // Root summary copies are reported by the computed scan. Scenario copies stay.
    if (warning.code !== 'PROMPT_UNSYNCED' || /root summary/.test(warning.message)) continue;
    add(path.join(ctx.playbookRoot, warning.file), warning.line || 0,
      `${warning.code}: ${warning.message} (needs a writer)`, validatorFix(ctx));
  }
  if (state.markers.state === 'broken') add(ctx.rootPath, (state.markers.starts[0] ?? state.markers.ends[0] ?? 0) + 1, 'the generated index markers stand twice or only once', validatorFix(ctx));
  for (const [id, files] of state.dups) add(files[0], 0, `two files carry one ID ${id}: ${files.map((f) => relTo(ctx.playbookRoot, f)).join(', ')} (needs a writer)`, validatorFix(ctx));
  for (const c of state.counts) add(ctx.rootPath, c.line + 1, `count sentence says ${c.said} scenarios but the category holds ${c.computed}`, syncFix(ctx));
  for (const p of state.prompts) add(ctx.rootPath, p.line + 1, 'prompt copy differs from the scenario contract prompt', syncFix(ctx));
  for (const m of state.oneWay) {
    const fix = m.place
      ? syncFix(ctx)
      : `add a ### Playbook Sources table with the back-link row under the SOURCE FILES section of ${relTo(ctx.playbookRoot, m.scenario)} (needs a writer)`;
    add(m.file, m.line, `catalog names ${relTo(ctx.playbookRoot, m.scenario)} but the scenario names no catalog feature back`, fix);
  }
  if (state.block && state.block.stale) add(ctx.rootPath, state.markers.starts[0] + 1, 'the generated index block is not current', syncFix(ctx));
  return { faults, state };
}

function collectPackages(argv, roots) {
  const manifest = loadManifestFor(roots.repoRoot);
  const parsed = parseArgs(argv, [], ['all', 'staged', 'new', 'json'],
    'Usage: node playbook.cjs check <skill>... | --all | --staged [--new] [--json] [--repo-root PATH] [--skills-root PATH|--path DIR]\nReads the working tree, not the staged content. --staged selects packages by their staged files. --new with --staged judges the staged content against HEAD and reports only the faults it adds.');
  if (parsed.help) return { help: true };
  if (parsed.error) return { error: `check: ${parsed.error}` };
  const { all, staged, json } = parsed.opts;
  const stagedNew = Boolean(parsed.opts.new);
  const named = parsed.positionals;
  if (all && staged) return { error: 'check: pass --all or --staged, not both' };
  if (stagedNew && !staged) return { error: 'check: --new needs --staged' };
  let discovered = null;
  if (all || staged) {
    try {
      discovered = v.discoverPackages(roots.skillsRoot, roots.repoRoot);
    } catch (error) { return { error: `check: ${error.message}` }; }
  }
  if (all) return { packages: discovered.map((p) => p.id), manifest, json };
  if (staged) {
    const done = git(roots.repoRoot, ['diff', '--cached', '--name-only', '-z']);
    if (done.code !== 0) return { error: `check: git could not list staged files: ${done.out.trim()}` };
    const stagedPaths = done.out.split('\0').filter(Boolean);
    const packages = discovered.filter((p) => {
      const book = relTo(roots.repoRoot, p.playbookRoot) + '/';
      const catalog = relTo(roots.repoRoot, path.join(path.dirname(p.playbookRoot), 'references', 'feature-catalog')) + '/';
      return stagedPaths.some((s) => s.startsWith(book) || s.startsWith(catalog));
    });
    return { packages: packages.map((p) => p.id), rows: packages, manifest, json, staged: true, stagedNew };
  }
  if (named.length === 0) return { error: 'check: names no skill, --all or --staged' };
  return { packages: named, manifest, json };
}

// ─────────────────────────────────────────────────────────────────────────────
// 10. CHECK OF STAGED CONTENT
// ─────────────────────────────────────────────────────────────────────────────

const faultKey = (line) => line.replace(/^([^:]+):\d+:/, '$1:');

function addedFaultLines(baseLines, stagedLines) {
  // The staged lines whose key the HEAD run does not carry as often. An edit above
  // a faulty line shifts its number, so the key drops the number and the report keeps it.
  const available = new Map();
  for (const line of baseLines) {
    const key = faultKey(line);
    available.set(key, (available.get(key) || 0) + 1);
  }
  const seen = new Map();
  const added = [];
  for (const line of stagedLines) {
    const key = faultKey(line);
    const count = (seen.get(key) || 0) + 1;
    seen.set(key, count);
    if (count > (available.get(key) || 0)) added.push(line);
  }
  return added;
}

function farmTree(repoRoot, mirror, packageDirs) {
  // Link every path outside the package directories into the mirror. Directories on
  // the way to a package directory stay real so the written package content is not
  // shadowed. Everything else becomes one symlink into the working tree, so a change
  // outside the packages reads the same in both mirrors and cancels in the comparison.
  const packageSet = new Set(packageDirs);
  const ancestors = new Set();
  for (const relDir of packageDirs) {
    const parts = relDir.split('/');
    for (let i = 1; i < parts.length; i += 1) ancestors.add(parts.slice(0, i).join('/'));
  }
  const walk = (realDir, mirrorDir, prefix) => {
    for (const name of fs.readdirSync(realDir).sort()) {
      const rel = prefix + name;
      if (rel === '.git' || packageSet.has(rel)) continue;
      const realPath = path.join(realDir, name);
      const mirrorPath = path.join(mirrorDir, name);
      if (ancestors.has(rel)) {
        fs.mkdirSync(mirrorPath, { recursive: true });
        const stat = fs.lstatSync(realPath);
        if (stat.isDirectory() && !stat.isSymbolicLink()) walk(realPath, mirrorPath, `${rel}/`);
      } else if (!fs.lstatSync(mirrorPath, { throwIfNoEntry: false })) {
        fs.symlinkSync(realPath, mirrorPath);
      }
    }
  };
  walk(repoRoot, mirror, '');
}

function fillMirror(repoRoot, mirror, packageDirs, source) {
  // Write the package directories from HEAD or from the index into the mirror.
  fs.mkdirSync(mirror, { recursive: true });
  if (source === 'HEAD') {
    const existing = packageDirs.filter((d) => git(repoRoot, ['cat-file', '-e', `HEAD:${d}`]).code === 0);
    if (existing.length > 0) {
      const archive = path.join(path.dirname(mirror), `${path.basename(mirror)}.tar`);
      const done = git(repoRoot, ['archive', '--output', archive, 'HEAD', '--', ...existing]);
      if (done.code !== 0) throw new Error(`git archive failed: ${done.out.trim()}`);
      const extracted = spawnSync('tar', ['-x', '-C', mirror, '-f', archive], { encoding: 'utf8' });
      if (extracted.status !== 0) throw new Error(`tar could not extract the HEAD archive: ${(extracted.stderr || '').trim()}`);
    }
  } else {
    for (const relDir of packageDirs) {
      const listed = git(repoRoot, ['ls-files', '-z', '--', relDir]);
      if (listed.code !== 0) throw new Error('git ls-files failed');
      const rels = listed.out.split('\0').filter(Boolean);
      if (rels.length === 0) continue;
      const done = spawnSync('git', ['-C', repoRoot, 'checkout-index', '-z', '--stdin', '--prefix', mirror + path.sep],
        { input: `${rels.join('\0')}\0`, encoding: 'utf8' });
      if (done.status !== 0) throw new Error(`git checkout-index failed: ${(done.stderr || '').trim()}`);
    }
  }
  farmTree(repoRoot, mirror, packageDirs);
}

function runMirrorCheck(mirror, skillsRel, names) {
  // Run this tool's own check over one mirror and return its fault lines. The run
  // gets an environment without the GIT_* variables a commit hook exports, so the
  // git reads inside the check fail the way they fail outside a checkout and the
  // checker's own fallbacks decide. Null means the run could not be judged.
  if (names.length === 0) return [];
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  const done = spawnSync(process.execPath, [__filename, 'check', ...names,
    '--repo-root', mirror, '--skills-root', path.join(mirror, skillsRel)],
  { cwd: mirror, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (done.error || done.status === null || done.status > 1) return null;
  return (done.stdout || '').split('\n').filter((line) => line.trim() && !line.startsWith('check:'));
}

function commandCheckStagedNew(selection, roots) {
  // Judge the staged content against HEAD and print only the faults it adds. Each
  // package directory is written twice into a temporary folder, once from the index
  // and once from HEAD, with every other path linked to the working tree, and the
  // same check runs over both folders. Exit 1 only for added faults.
  const selected = selection.rows;
  if (selected.length === 0) {
    process.stdout.write('check: no staged playbook files (0 packages)\n');
    return EXIT_OK;
  }
  const packageDirs = [...new Set(selected.map((p) => relTo(roots.repoRoot,
    path.basename(p.playbookRoot) === PLAYBOOK_DIR ? path.dirname(p.playbookRoot) : p.playbookRoot)))].sort();
  const skillsRel = relTo(roots.repoRoot, roots.skillsRoot);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'playbook-staged-'));
  try {
    const mirrors = { HEAD: path.join(work, 'head'), index: path.join(work, 'index') };
    const runs = { HEAD: [] };
    for (const label of ['index', 'HEAD']) {
      // Staged content without a fault adds none, so HEAD is only read when there is one.
      if (label === 'HEAD' && runs.index.length === 0) break;
      const mirror = mirrors[label];
      fillMirror(roots.repoRoot, mirror, packageDirs, label);
      const names = selected
        .filter((p) => fs.existsSync(path.join(mirror, relTo(roots.repoRoot, p.playbookRoot), ROOT_NAME)))
        .map((p) => p.id);
      runs[label] = runMirrorCheck(mirror, skillsRel, names);
      if (runs[label] === null) {
        process.stderr.write(`check: the playbook checker could not run over the ${label} content, so the staged content was not judged; CI checks the packages instead\n`);
        return EXIT_OK;
      }
    }
    const added = addedFaultLines(runs.HEAD, runs.index);
    for (const line of added) process.stdout.write(`${line}\n`);
    if (added.length > 0) return EXIT_FAULT;
    process.stdout.write(`check: no new faults in ${selected.length} package(s)\n`);
    return EXIT_OK;
  } catch (error) {
    process.stderr.write(`check: the staged-content mirror could not be built (${error.message}); CI checks the packages instead\n`);
    return EXIT_OK;
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

function commandCheck(argv, roots) {
  const selection = collectPackages(argv, roots);
  if (selection.help) return EXIT_OK;
  if (selection.error) return usageError(selection.error);
  if (selection.staged && selection.stagedNew) return commandCheckStagedNew(selection, roots);
  const allFaults = [];
  let checked = 0;
  for (const skillArg of selection.packages) {
    const ctx = packageContext(skillArg, roots, selection.manifest);
    if (!ctx) {
      allFaults.push({ file: skillArg, line: 0, message: `no playbook package for ${skillArg}`, fix: '' });
      continue;
    }
    const { faults } = checkPackage(ctx);
    checked += 1;
    allFaults.push(...faults);
  }
  if (selection.json) {
    const rows = allFaults.map((f) => ({ file: v.isWithin(f.file, roots.repoRoot) ? relTo(roots.repoRoot, f.file) : f.file, line: f.line || null, fault: f.message, fix: f.fix }));
    process.stdout.write(`${JSON.stringify(rows)}\n`);
  } else if (allFaults.length === 0) {
    const note = selection.staged && checked === 0 ? 'no staged playbook files' : 'all current';
    process.stdout.write(`check: ${note} (${checked} package${checked === 1 ? '' : 's'})\n`);
  } else {
    for (const f of allFaults) process.stdout.write(`${faultLine(roots, f.file, f.line, f.message, f.fix)}\n`);
  }
  return allFaults.length > 0 ? EXIT_FAULT : EXIT_OK;
}

// ─────────────────────────────────────────────────────────────────────────────
// 11. SYNC
// ─────────────────────────────────────────────────────────────────────────────

function applyEdits(text, edits) {
  // Line replacements against the original text, applied bottom-up.
  const lines = text.split('\n');
  for (const edit of [...edits].sort((a, b) => b.at - a.at)) lines.splice(edit.at, edit.remove, ...edit.add);
  return lines.join('\n');
}

function phantomEdits(ctx, state) {
  // Remove an entry whose file is gone: the feature file line and its heading.
  const lines = ctx.rootText.split('\n');
  const edits = [];
  for (const phantom of state.phantoms) {
    if (!isFeatureFileLine(phantom.text)) continue;
    const at = phantom.line;
    let head = at - 1;
    while (head >= 0 && lines[head].trim() === '') head -= 1;
    const isHeading = head >= 0 && /^###\s+/.test(lines[head]);
    let blockEnd = at + 1;
    while (blockEnd < lines.length && lines[blockEnd].trim() === '') blockEnd += 1;
    const blockHasContent = blockEnd < lines.length && !/^#{1,3}\s/.test(lines[blockEnd]) && lines[blockEnd].trim() !== '---';
    if (isHeading && !blockHasContent) {
      let removeAt = head;
      while (removeAt > 0 && lines[removeAt - 1].trim() === '') removeAt -= 1;
      edits.push({ at: removeAt, remove: blockEnd - removeAt, add: [] });
    } else edits.push({ at, remove: 1, add: [] });
  }
  return edits;
}

function repairPlan(ctx, state, options) {
  // All edits sync would apply, per file. Null when a fault needs a writer.
  if (state.markers.state === 'broken' || state.dups.length > 0) return null;
  const plan = new Map();
  const addRoot = (edit) => {
    if (!plan.has(ctx.rootPath)) plan.set(ctx.rootPath, []);
    plan.get(ctx.rootPath).push(edit);
  };
  const lines = ctx.rootText.split('\n');
  for (const c of state.counts) addRoot({ at: c.line, remove: 1, add: [rewriteCountLine(lines[c.line], c.computed)] });
  for (const p of state.prompts) { const rewritten = rewritePromptLine(lines[p.line], p.contract); if (rewritten !== null) addRoot({ at: p.line, remove: 1, add: [rewritten] }); }
  for (const edit of phantomEdits(ctx, state)) addRoot(edit);
  for (const file of state.orphans) { const row = ctx.idRows.find((r) => r.file === file); if (row) { const edit = insertEntryEdit(ctx, row); if (edit) addRoot(edit); } }
  if (state.markers.state === 'new' && state.block && state.block.stale) addRoot({ at: state.markers.starts[0], remove: state.markers.ends[0] - state.markers.starts[0] + 1, add: state.block.wanted.split('\n') });
  if (state.markers.state === 'old' && options.index) {
    // --index approves the new form. The block sits before the first level-2 section.
    let at = lines.findIndex((line) => /^##\s+/.test(line));
    if (at < 0) at = lines.length;
    while (at > 0 && lines[at - 1].trim() === '') at -= 1;
    addRoot({ at, remove: 0, add: ['', ...buildIndexBlock(ctx).split('\n'), ''] });
  }
  // Back links: one row per catalog mention no scenario mention answers. The row lands
  // in the scenario that is named, whatever package the catalog stands in.
  const byScenario = new Map();
  for (const m of state.oneWay) {
    if (!byScenario.has(m.scenario)) byScenario.set(m.scenario, []);
    byScenario.get(m.scenario).push(m);
  }
  for (const [scenario, mentions] of byScenario) {
    if (!fs.existsSync(scenario)) continue;
    const scenarioLines = readText(scenario).split('\n');
    const style = scenarioStyle(scenarioLines.join('\n'));
    const seen = new Set();
    const edits = [];
    let linked = false;
    for (const m of mentions) {
      const key = `${m.file}#${m.anchor}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const placed = backlinkEdit(scenarioLines, m, scenario, style, !linked);
      if (!placed) continue;
      edits.push(...placed);
      linked = true;
    }
    if (!linked) continue;
    // A status line that says the scenario cites no catalog entry is false once linked.
    scenarioLines.forEach((line, i) => {
      if (FALSE_CATALOG_STATUS.test(line)) edits.push({ at: i, remove: 1, add: [] });
    });
    if (edits.length > 0) plan.set(scenario, edits);
  }
  return plan;
}

const catalogToolPath = (roots) => path.join(roots.skillsRoot, CATALOG_TOOL);

function runCatalogSide(ctx, write) {
  // The catalog side has one writer, catalog.py. A missing tool is a fault.
  const tool = catalogToolPath(ctx.roots);
  if (catalogFilesOf(ctx.packageDir).length === 0) return { code: EXIT_OK, out: '' };
  if (!fs.existsSync(tool)) return { code: EXIT_USAGE, out: `sync: catalog.py is not there: ${tool}\n` };
  const args = [tool, 'sync', ctx.skillArg, '--repo-root', ctx.roots.repoRoot, '--skills-root', ctx.roots.skillsRoot];
  if (write) args.push('--write');
  const done = spawnSync('python3', args, { cwd: ctx.roots.repoRoot, encoding: 'utf8' });
  if (done.error) return { code: EXIT_USAGE, out: `catalog.py could not start: ${done.error.message}\n` };
  return { code: done.status === null ? EXIT_USAGE : done.status, out: (done.stdout || '') + (done.stderr || '') };
}

function commandSync(argv, roots) {
  const parsed = parseArgs(argv, [], ['write', 'index'],
    'Usage: node playbook.cjs sync <skill> [--write] [--index] [--repo-root PATH] [--skills-root PATH|--path DIR]\nReads the working tree, not the staged content.');
  if (parsed.help) return EXIT_OK;
  if (parsed.error) return usageError(`sync: ${parsed.error}`);
  if (parsed.positionals.length > 1) return usageError('sync: takes one skill');
  const opts = { ...parsed.opts, skill: parsed.positionals[0] || null };
  if (!opts.skill) return usageError('sync: names no skill');
  const ctx = packageContext(opts.skill, roots, loadManifestFor(roots.repoRoot));
  if (!ctx) return usageError(`sync: no playbook package for ${opts.skill}`);
  const state = computeState(ctx);
  if (state.markers.state === 'broken') { process.stderr.write('sync: the generated index markers stand twice or only once\n'); return EXIT_USAGE; }
  if (state.dups.length > 0) {
    for (const [id, files] of state.dups) process.stderr.write(`sync: two files carry one ID ${id}: ${files.map((f) => relTo(ctx.playbookRoot, f)).join(', ')}\n`);
    process.stderr.write('sync: writes nothing while two files carry one ID\n');
    return EXIT_USAGE;
  }
  const plan = repairPlan(ctx, state, opts);
  const changed = [];
  for (const [file, edits] of plan) {
    const text = file === ctx.rootPath ? ctx.rootText : readText(file);
    const next = applyEdits(text, edits);
    if (next !== text) changed.push([file, next]);
  }
  if (!opts.write) {
    for (const [file] of changed) process.stdout.write(`sync: would repair ${relTo(roots.repoRoot, file)}\n`);
    const side = runCatalogSide(ctx, false);
    if (side.out.trim()) process.stdout.write(side.out);
    if (side.code === EXIT_USAGE) return EXIT_USAGE;
    if (changed.length === 0 && side.code === EXIT_OK) { process.stdout.write(`sync: ${opts.skill} is current\n`); return EXIT_OK; }
    return EXIT_FAULT;
  }
  for (const [file, text] of changed) writeText(file, text);
  for (const [file] of changed) process.stdout.write(`sync: repaired ${relTo(roots.repoRoot, file)}\n`);
  const side = runCatalogSide(ctx, true);
  if (side.out.trim()) process.stdout.write(side.out);
  return side.code === EXIT_OK ? EXIT_OK : side.code;
}

// ─────────────────────────────────────────────────────────────────────────────
// 12. ADD
// ─────────────────────────────────────────────────────────────────────────────

function extractScaffold(templateText) {
  // The scaffold is the markdown fence inside the template page.
  const match = /````markdown\n([\s\S]*?)````/.exec(templateText);
  return match ? match[1] : null;
}

function fillSkeleton(scaffold, values, catalogRow, catalogPath) {
  let text = scaffold;
  for (const [key, value] of Object.entries(values)) text = text.split(`{${key}}`).join(value);
  // Routing-gold fields stay out until a writer claims a route. YAML comments go too.
  const kept = [];
  let skipList = false;
  let inFrontmatter = false;
  for (const line of text.split('\n')) {
    if (line.trim() === '---') { inFrontmatter = !inFrontmatter; kept.push(line); continue; }
    if (inFrontmatter && line.trim().startsWith('#')) continue;
    if (/^(expected_intent|expected_resources|expected_workflow_mode|expected_leaf_resources|stage):/.test(line)) {
      skipList = /^(expected_resources|expected_leaf_resources):/.test(line);
      continue;
    }
    if (skipList && /^\s+[-\w]/.test(line)) continue;
    skipList = false;
    if (line.includes('{CATALOG_ROW}')) {
      if (catalogRow) kept.push(catalogRow);
      continue;
    }
    if (line.includes('{CATALOG_PATH}')) {
      if (catalogPath) kept.push(line.split('{CATALOG_PATH}').join(catalogPath));
      continue;
    }
    kept.push(inFrontmatter ? line.replace(/\s+#.*$/, '') : line);
  }
  return `${kept.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\n+$/, '')}\n`;
}

function commandAdd(argv, roots) {
  const parsed = parseArgs(argv, ['category', 'name', 'style', 'feature'], [],
    'Usage: node playbook.cjs add <skill> --category <name> --name <name> [--style single|conversation] [--feature <catalog link>] [--repo-root PATH] [--skills-root PATH|--path DIR]');
  if (parsed.help) return EXIT_OK;
  if (parsed.error) return usageError(`add: ${parsed.error}`);
  if (parsed.positionals.length > 1) return usageError('add: takes one skill');
  const opts = { style: 'single', ...parsed.opts, skill: parsed.positionals[0] || null };
  if (!opts.skill || !opts.category || !opts.name) return usageError('add: needs a skill, --category and --name');
  if (!['single', 'conversation'].includes(opts.style)) return usageError(`add: unknown style ${opts.style}`);
  const manifest = loadManifestFor(roots.repoRoot);
  const ctx = packageContext(opts.skill, roots, manifest);
  if (!ctx) return usageError(`add: no playbook package for ${opts.skill}`);
  const dirs = fs.readdirSync(ctx.playbookRoot, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name !== 'z_benchmark').map((e) => e.name);
  const folder = dirs.find((d) => d === opts.category) || dirs.find((d) => slugify(d) === slugify(opts.category));
  if (!folder) return usageError(`add: no category folder for ${opts.category}`);
  const slug = slugify(opts.name);
  if (!slug) return usageError('add: the name slugs to nothing');
  const file = path.join(ctx.playbookRoot, folder, `${slug}.md`);
  if (fs.existsSync(file)) return usageError(`add: ${relTo(ctx.playbookRoot, file)} is there already`);
  const next = nextFreeId(ctx.idRows, ctx.rootText);
  if (!next) return usageError('add: no ID prefix to continue; name one scenario ID first');
  let catalogRow = '';
  let catalogPath = '';
  if (opts.feature) {
    const hash = opts.feature.indexOf('#');
    const goal = resolveMention(hash < 0 ? opts.feature : opts.feature.slice(0, hash), ctx.rootPath, ctx.packageDir, roots.repoRoot);
    if (!goal || !relTo(ctx.packageDir, goal).includes('feature-catalog')) return usageError(`add: catalog link does not resolve: ${opts.feature}`);
    catalogPath = relTo(path.join(ctx.packageDir, 'references'), goal) + (hash < 0 ? '' : `#${opts.feature.slice(hash + 1)}`);
    catalogRow = `| \`../../references/${catalogPath}\` | Feature-catalog source describing the implementation contract |`;
  }
  const templateName = `manual-testing-playbook${opts.style === 'conversation' ? '-conversation' : ''}-snippet-template.md`;
  const templatePath = path.join(__dirname, '..', 'assets', templateName);
  if (!fs.existsSync(templatePath)) return usageError(`add: template is not there: ${templatePath}`);
  const scaffold = extractScaffold(readText(templatePath));
  if (!scaffold) return usageError(`add: no scaffold fence in ${templatePath}`);
  const skeleton = fillSkeleton(scaffold, { FEATURE_ID: next, FEATURE_NAME: opts.name, CATEGORY_DIR: folder, CATEGORY_NAME: opts.category, FEATURE_SLUG: slug }, catalogRow, catalogPath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeText(file, skeleton);
  process.stdout.write(`add: wrote ${relTo(roots.repoRoot, file)} with ID ${next}\n`);
  // Keep the package consistent: root entry and counts follow, as sync repairs them.
  const fresh = packageContext(opts.skill, roots, manifest);
  const plan = repairPlan(fresh, computeState(fresh), { index: false });
  if (plan) {
    for (const [target, edits] of plan) {
      const text = target === fresh.rootPath ? fresh.rootText : readText(target);
      const nextText = applyEdits(text, edits);
      if (nextText !== text) writeText(target, nextText);
    }
  }
  return EXIT_OK;
}

// ─────────────────────────────────────────────────────────────────────────────
// 13. DRIFT
// ─────────────────────────────────────────────────────────────────────────────

function driftPackage(ctx) {
  const findings = [];
  const { roots, packageDir } = ctx;
  const forward = catalogMentions(ctx, packageDir);
  const backward = scenarioMentions(ctx);
  for (const file of catalogFilesOf(packageDir)) {
    readText(file).split('\n').forEach((line, index) => {
      const h2 = /^##\s+(.+?)\s*$/.exec(line);
      if (!h2) return;
      const anchor = slugify(h2[1]);
      const covered = forward.some((f) => f.file === file && anchorMatches(f.anchor, anchor))
        || backward.some((b) => b.catalogFile === file && anchorMatches(b.anchor, anchor));
      if (!covered) findings.push(`${relTo(roots.repoRoot, file)}:${index + 1}: feature ${stripLinks(h2[1]).trim()} has no scenario`);
    });
  }
  const anchorCache = new Map();
  const anchorsOf = (file) => {
    if (!anchorCache.has(file)) anchorCache.set(file, new Set(readText(file).split('\n').map((line) => /^##\s+(.+?)\s*$/.exec(line)).filter(Boolean).map((m) => slugify(m[1]))));
    return anchorCache.get(file);
  };
  for (const b of backward) {
    if (!fs.existsSync(b.catalogFile)) {
      findings.push(`${relTo(roots.repoRoot, b.file)}:${b.line}: names ${relTo(roots.repoRoot, b.catalogFile)} which is gone`);
    } else if (b.anchor && !anchorsOf(b.catalogFile).has(b.anchor)) {
      findings.push(`${relTo(roots.repoRoot, b.file)}:${b.line}: names anchor ${b.anchor} which ${relTo(roots.repoRoot, b.catalogFile)} does not carry`);
    }
  }
  // Only the recorder's own record counts as a run.
  const reportsDir = path.join(ctx.playbookRoot, 'z_benchmark', 'reports');
  const defined = new Set(ctx.idRows.map((r) => r.id).filter(Boolean));
  const commitTime = new Map();
  const lastCommit = (rel) => {
    if (!commitTime.has(rel)) { const done = git(roots.repoRoot, ['log', '-1', '--format=%ct', '--', rel]); commitTime.set(rel, done.code === 0 && done.out.trim() ? Number(done.out.trim()) : null); }
    return commitTime.get(rel);
  };
  if (fs.existsSync(reportsDir)) {
    for (const entry of fs.readdirSync(reportsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const runDir = path.join(reportsDir, entry.name);
      const csvPath = path.join(runDir, 'results.csv');
      if (!fs.existsSync(csvPath)) continue;
      const csv = readText(csvPath);
      const rows = v.parseCsv(csv);
      const idColumn = (rows[0] || []).map((h) => h.trim().toLowerCase()).indexOf('scenario_id');
      if (idColumn < 0) continue;
      const recorderRun = csv.includes(RECORDER_MARK);
      const dateMatch = /^(\d{4}-\d{2}-\d{2})/.exec(entry.name);
      for (const row of rows.slice(1)) {
        const id = (row[idColumn] || '').trim();
        if (!id) continue;
        if (!defined.has(id)) { findings.push(`${relTo(roots.repoRoot, runDir)}: expired report records ${id}, which no scenario defines`); continue; }
        const scenario = ctx.idRows.find((r) => r.id === id);
        if (!recorderRun || !dateMatch || !scenario) continue;
        const runTime = Date.parse(`${dateMatch[1]}T23:59:59Z`) / 1000;
        for (const match of scenario.text.matchAll(/`([^`\s]+)`/g)) {
          const token = match[1].replace(/[.,;:]+$/, '');
          if (!token.includes('/') || !/\.[a-z0-9]+$/i.test(token)) continue;
          const goal = resolveMention(token, scenario.file, packageDir, roots.repoRoot);
          if (!goal || !v.isWithin(goal, roots.repoRoot) || v.isWithin(goal, ctx.playbookRoot)) continue;
          const when = lastCommit(relTo(roots.repoRoot, goal));
          if (when !== null && when > runTime) { findings.push(`${relTo(roots.repoRoot, scenario.file)}: source ${relTo(roots.repoRoot, goal)} changed after its last recorded run ${dateMatch[1]}`); break; }
        }
      }
    }
  }
  return findings;
}

function commandDrift(argv, roots) {
  const parsed = parseArgs(argv, [], ['strict', 'all'],
    'Usage: node playbook.cjs drift <skill> | --all [--strict] [--repo-root PATH] [--skills-root PATH|--path DIR]');
  if (parsed.help) return EXIT_OK;
  if (parsed.error) return usageError(`drift: ${parsed.error}`);
  const opts = parsed.opts;
  let packages = parsed.positionals;
  if (opts.all) {
    try {
      packages = v.discoverPackages(roots.skillsRoot, roots.repoRoot).map((p) => p.id);
    } catch (error) { return usageError(`drift: ${error.message}`); }
  }
  if (packages.length === 0) return usageError('drift: names no skill or --all');
  const manifest = loadManifestFor(roots.repoRoot);
  const findings = [];
  for (const skill of packages) {
    const ctx = packageContext(skill, roots, manifest);
    if (ctx) findings.push(...driftPackage(ctx));
  }
  if (findings.length === 0) { process.stdout.write('drift: no findings\n'); return EXIT_OK; }
  for (const line of findings) process.stdout.write(`drift: ${line}\n`);
  return opts.strict ? EXIT_FAULT : EXIT_OK;
}

// ─────────────────────────────────────────────────────────────────────────────
// 14. RUN AND RECORD
// ─────────────────────────────────────────────────────────────────────────────

function passthrough(script, argv) {
  const done = spawnSync(process.execPath, [script, ...argv], { stdio: 'inherit' });
  if (done.error) {
    process.stderr.write(`playbook: ${path.basename(script)} could not start: ${done.error.message}\n`);
    return EXIT_USAGE;
  }
  return done.status === null ? EXIT_USAGE : done.status;
}

// ─────────────────────────────────────────────────────────────────────────────
// 15. BENCHMARK
// ─────────────────────────────────────────────────────────────────────────────

// Templates stand flat in assets/benchmark/ of this skill. The benchmark skill is
// merged into this one, so one root remains and a missing template is an error.
const BENCHMARK_TEMPLATE_ROOTS = () => [
  path.join(__dirname, '..', 'assets', 'benchmark'),
];

// Each template writes its scaffold under the target name benchmark-workflow.md lists.
const BENCHMARK_TARGETS = {
  'mcp-promotion': [['benchmark-report-template.md', 'benchmark-report.md'], ['source-template.md', 'source.md']],
  behavior: [
    ['behavior-benchmark-index-template.md', 'behavior-benchmark.md'],
    ['behavior-benchmark-scenario-template.md', path.join('scenarios', 'scenario.md')],
    ['behavior-benchmark-baseline-template.md', path.join('baselines', 'claude-baseline.md')],
  ],
};

function benchmarkScaffold(templateText) {
  // The scaffold starts after the first HTML comment block. Without one the whole text is the scaffold.
  const comment = /<!--[\s\S]*?-->/.exec(templateText);
  const rest = comment ? templateText.slice(comment.index + comment[0].length) : templateText;
  return rest.replace(/^\s*\n/, '');
}

function findBenchmarkTemplate(name) {
  for (const root of BENCHMARK_TEMPLATE_ROOTS()) {
    const file = path.join(root, name);
    if (fs.existsSync(file)) return file;
  }
  return null;
}

function localDate() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function isCalendarDate(text) {
  // A real YYYY-MM-DD day, the way the recorder judges its own --date.
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return false;
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1];
}

function commandBenchmark(argv, roots) {
  const parsed = parseArgs(argv, ['family', 'date'], [],
    'Usage: node playbook.cjs benchmark <skill> --family mcp-promotion|behavior [--date YYYY-MM-DD] [--repo-root PATH] [--skills-root PATH|--path DIR]\n--date names the day the benchmark ran and belongs to the mcp-promotion family.');
  if (parsed.help) return EXIT_OK;
  if (parsed.error) return usageError(`benchmark: ${parsed.error}`);
  if (parsed.positionals.length > 1) return usageError('benchmark: takes one skill');
  const opts = { ...parsed.opts, skill: parsed.positionals[0] || null };
  if (!opts.skill || !opts.family) return usageError('benchmark: needs a skill and --family');
  if (!['mcp-promotion', 'behavior'].includes(opts.family)) return usageError(`benchmark: unknown family ${opts.family}`);
  if (opts.date && !isCalendarDate(opts.date)) return usageError(`benchmark: --date must be a real YYYY-MM-DD date: ${opts.date}`);
  if (opts.date && opts.family !== 'mcp-promotion') return usageError('benchmark: --date belongs to the mcp-promotion family');
  const skillDir = path.join(roots.skillsRoot, opts.skill);
  if (!fs.existsSync(skillDir) || !fs.statSync(skillDir).isDirectory()) return usageError(`benchmark: no skill at ${opts.skill}`);
  const targets = BENCHMARK_TARGETS[opts.family];
  const scaffolds = [];
  for (const [templateName, targetName] of targets) {
    const file = findBenchmarkTemplate(templateName);
    if (!file) {
      const expected = path.join(BENCHMARK_TEMPLATE_ROOTS()[0], templateName);
      process.stderr.write(`benchmark: no template at ${expected}\n`);
      return EXIT_USAGE;
    }
    scaffolds.push([targetName, benchmarkScaffold(readText(file))]);
  }
  const destination = opts.family === 'mcp-promotion'
    ? path.join(skillDir, 'mcp-server', 'benchmarks', `benchmark-${opts.date || localDate()}`)
    : path.join(skillDir, 'behavior-benchmark');
  if (fs.existsSync(destination)) { process.stderr.write(`benchmark: ${relTo(roots.repoRoot, destination)} is there already; refusing to overwrite\n`); return EXIT_FAULT; }
  for (const [targetName, scaffold] of scaffolds) {
    const file = path.join(destination, targetName);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    writeText(file, scaffold);
    process.stdout.write(`benchmark: wrote ${relTo(roots.repoRoot, file)}\n`);
  }
  return EXIT_OK;
}

// ─────────────────────────────────────────────────────────────────────────────
// 16. FACTS
// ─────────────────────────────────────────────────────────────────────────────

function commandFacts(argv, roots) {
  const parsed = parseArgs(argv, ['against', 'accepted'], [],
    'Usage: node playbook.cjs facts <skill> --against <rev> [--accepted <file>] [--repo-root PATH] [--skills-root PATH|--path DIR]');
  if (parsed.help) return EXIT_OK;
  if (parsed.error) return usageError(`facts: ${parsed.error}`);
  if (parsed.positionals.length > 1) return usageError('facts: takes one skill');
  const opts = { ...parsed.opts, skill: parsed.positionals[0] || null };
  if (!opts.skill || !opts.against) return usageError('facts: needs a skill and --against <rev>');
  const ctx = packageContext(opts.skill, roots, loadManifestFor(roots.repoRoot));
  if (!ctx) return usageError(`facts: no playbook package for ${opts.skill}`);
  if (opts.accepted && !fs.existsSync(opts.accepted)) return usageError(`facts: accepted file is not there: ${opts.accepted}`);
  // The facts code lives in catalog.py alone. It judges playbook and catalog.
  const tool = catalogToolPath(roots);
  if (!fs.existsSync(tool)) return usageError(`facts: catalog.py is not there: ${tool}`);
  const args = [tool, 'facts', opts.skill, '--against', opts.against, '--repo-root', roots.repoRoot, '--skills-root', roots.skillsRoot];
  if (opts.accepted) args.push('--accepted', opts.accepted);
  const done = spawnSync('python3', args, { cwd: roots.repoRoot, encoding: 'utf8' });
  if (done.error) return usageError(`facts: catalog.py could not start: ${done.error.message}`);
  const out = (done.stdout || '') + (done.stderr || '');
  if (out.trim()) process.stdout.write(out);
  return done.status === null ? EXIT_USAGE : done.status;
}

// ─────────────────────────────────────────────────────────────────────────────
// 17. COMMAND LINE ENTRY POINT
// ─────────────────────────────────────────────────────────────────────────────

function usage() {
  return [
    'Usage: node playbook.cjs <command> [options]',
    '',
    'Commands:',
    '  check <skill>... | --all | --staged [--new] [--json]   Report every fault, one line each',
    '  sync <skill> [--write] [--index]               Repair the computed parts',
    '  add <skill> --category <name> --name <name> [--style single|conversation] [--feature <link>]',
    '  drift <skill> | --all [--strict]                Report coverage and staleness',
    '  run [runner options]                            Pass options to the scenario runner',
    '  record [recorder options]                       Pass options to the run recorder',
    '  benchmark <skill> --family mcp-promotion|behavior   Write a benchmark skeleton',
    '  facts <skill> --against <rev> [--accepted <file>]   Prove no fact left the package',
    '',
    'Options: --repo-root PATH, --skills-root PATH (or --path DIR, the same name the create commands take). Defaults: the working folder and its .skilled/skills. run and record pass every option through, --path included.',
  ].join('\n');
}

// The command dispatch: the roots first, then the command with its own options.
function main(argv) {
  const [command, ...rest] = argv;
  const rootsOpts = {};
  const rest2 = [];
  for (let i = 0; i < rest.length; i += 1) {
    if (rest[i] === '--repo-root') { rootsOpts.repoRoot = rest[i + 1]; i += 1; }
    else if (rest[i] === '--skills-root' || rest[i] === '--path') { rootsOpts.skillsRoot = rest[i + 1]; i += 1; }
    else rest2.push(rest[i]);
  }
  const roots = resolveRoots(rootsOpts);
  switch (command) {
    case undefined:
      process.stderr.write(`${usage()}\n`);
      return EXIT_USAGE;
    case '--help':
    case '-h':
      process.stdout.write(`${usage()}\n`);
      return EXIT_OK;
    case 'check': return commandCheck(rest2, roots);
    case 'sync': return commandSync(rest2, roots);
    case 'add': return commandAdd(rest2, roots);
    case 'drift': return commandDrift(rest2, roots);
    case 'run': return passthrough(RUNNER, rest);
    case 'record': return passthrough(RECORDER, rest);
    case 'benchmark': return commandBenchmark(rest2, roots);
    case 'facts': return commandFacts(rest2, roots);
    default: return usageError(`playbook: unknown command ${command}`);
  }
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`playbook: ${error.message}\n`);
    process.exitCode = EXIT_USAGE;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 18. EXPORTS
// ─────────────────────────────────────────────────────────────────────────────

module.exports = { INDEX_START, INDEX_END, buildIndexBlock, computeState, packageContext, resolveRoots, shortenDescription, nextFreeId, main };
