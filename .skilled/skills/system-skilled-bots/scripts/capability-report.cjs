#!/usr/bin/env node
'use strict';
// ───────────────────────────────────────────────────────────────────
// MODULE: Capability Report
// ───────────────────────────────────────────────────────────────────
//
// The feature catalog names each feature's test files and the playbook names
// its manual scenarios, but no output said which feature has a passing
// automated test today and which rests on a manual scenario alone. This script
// joins the "Validation And Tests" tables of the hub catalog and of every mode's
// catalog to a vitest JSON report and a cargo test log and prints one row per
// feature. It runs no test itself. --catalog reads that one catalog instead.
//
// A catalog lives in one of two places. An unconverted package keeps the old
// feature-catalog/ folder with one file per feature. A converted package keeps
// its catalog directly in references/, found by its references/feature-catalog.md
// root index: category files at references/feature-catalog-<category>.md, pinned
// files at references/feature-catalog-<category>-<feature>.md, and folded entries
// in the root itself. Other references files are not catalog files. Either way a
// feature is named <category>/<slug>, with no feature-catalog- prefix.
//
// A feature passes only when every automated test it lists passed in the
// results given. A failed test fails it. A feature that lists no automated
// test, or one whose test is absent from the results, reads as not run, never
// as a pass, so a missing result can never look like coverage.
//
// Usage:
//   node capability-report.cjs [--catalog <dir>] [--vitest <report.json>] [--cargo <test.log>] [--json]
//
// Make the inputs with `npx vitest run --reporter=json --outputFile=<report.json>` in backend and
// `cargo test --locked --manifest-path <crate>/Cargo.toml 2>&1 | tee <test.log>`.
// Exit 0 when no feature failed, 1 when one did, 2 when an input does not read.

const fs = require('node:fs');
const path = require('node:path');

const HUB = path.join(__dirname, '..');
const CATALOG = 'feature-catalog';
const ROOT_INDEX = 'feature-catalog.md';
const STATUSES = ['pass', 'fail', 'not run'];

// ───────────────────────────────────────────────────────────────────
// 1. CATALOG
// ───────────────────────────────────────────────────────────────────

/** The catalog dir of one package home: references/ when the package is converted, else the old folder. */
function catalogDirOf(home) {
  const references = path.join(home, 'references');
  try {
    if (fs.readdirSync(references).some((name) => name.toLowerCase() === ROOT_INDEX)) return references;
  } catch { /* no references folder */ }
  return path.join(home, CATALOG);
}

/** The hub's own catalog and one per mode folder. A mode without one stays in the list, so it is refused and not skipped. */
function defaultCatalogs() {
  const modes = fs.readdirSync(HUB, { withFileTypes: true }).filter((entry) => entry.isDirectory() && entry.name.startsWith('skilled-bot-'));
  return [HUB, ...modes.map((mode) => path.join(HUB, mode.name)).sort()].map(catalogDirOf);
}

/** Every pinned feature file of an unconverted catalog folder, as `<group>/<name>` with its listed tests. */
function pinnedFeatures(catalog) {
  const found = [];
  for (const group of fs.readdirSync(catalog, { withFileTypes: true })) {
    if (!group.isDirectory()) continue;
    for (const file of fs.readdirSync(path.join(catalog, group.name))) {
      if (file.endsWith('.md')) {
        const full = path.join(catalog, group.name, file);
        found.push({ feature: `${group.name}/${file.slice(0, -3)}`, listed: listedTests(fs.readFileSync(full, 'utf8')) });
      }
    }
  }
  return found;
}

/** The kind of one listed test: vitest, cargo or script are automated, manual is a playbook scenario, null is neither. */
function kindOf(file, type) {
  if (type === 'Manual playbook') return 'manual';
  if (file.endsWith('.vitest.ts')) return 'vitest';
  if (file.endsWith('.rs') && file.includes('/app/tests/')) return 'cargo';
  if (type === 'Automated test') return 'script';
  return null;
}

/** The rows of a feature's "Validation And Tests" table. */
function listedTests(text) {
  const rows = [];
  let inTable = false;
  for (const line of text.split('\n')) {
    if (/^###\s+Validation And Tests/.test(line)) {
      inTable = true;
      continue;
    }
    if (inTable && (/^#{2,3}\s/.test(line) || line === '---')) break;
    if (!inTable) continue;
    const match = /^\|\s*`([^`]+)`\s*\|\s*([^|]+?)\s*\|/.exec(line);
    if (match === null) continue;
    const kind = kindOf(match[1], match[2]);
    if (kind !== null) rows.push({ file: match[1], kind });
  }
  return rows;
}

function slugifyHeading(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

/** Every heading in one file with its unique slug, ignoring headings inside code fences. */
function headingsIn(text) {
  const lines = text.split('\n');
  const headings = [];
  const counts = new Map();
  let fence = null;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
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
    const headingText = match[2].replace(/\s+#+\s*$/, '');
    const base = slugifyHeading(headingText);
    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    headings.push({ level: match[1].length, text: headingText, slug: seen === 0 ? base : `${base}-${seen}`, line: index });
  }
  return { lines, headings };
}

function sectionEnd(headings, index, limit) {
  const level = headings[index].level;
  for (let next = index + 1; next < headings.length; next += 1) {
    if (headings[next].level <= level) return Math.min(headings[next].line, limit);
  }
  return limit;
}

function childHeading(headings, index, endLine, level, text) {
  for (let next = index + 1; next < headings.length; next += 1) {
    if (headings[next].line >= endLine) return -1;
    if (headings[next].level === level && headings[next].text.toLowerCase() === text.toLowerCase()) return next;
  }
  return -1;
}

function listedRows(lines) {
  const rows = [];
  for (const line of lines) {
    if (line === '---') break;
    const match = /^\|\s*`([^`]+)`\s*\|\s*([^|]+?)\s*\|/.exec(line);
    if (match === null) continue;
    const kind = kindOf(match[1], match[2]);
    if (kind !== null) rows.push({ file: match[1], kind });
  }
  return rows;
}

function rowsUnderHeading(lines, headings, headingIndex, endLine) {
  let tableEnd = endLine;
  const level = headings[headingIndex].level;
  for (let next = headingIndex + 1; next < headings.length; next += 1) {
    if (headings[next].line >= endLine) break;
    if (headings[next].level <= level) {
      tableEnd = headings[next].line;
      break;
    }
  }
  return listedRows(lines.slice(headings[headingIndex].line + 1, tableEnd));
}

/** The detail file a root H3 entry links to, with the fragment that names its heading. Null when the entry links no catalog file. */
function detailLink(lines, headings, index, endLine, catalog) {
  // A linked entry carries its one link in the summary area, before any level-4 section such as Related.
  let limit = endLine;
  for (let next = index + 1; next < headings.length; next += 1) {
    if (headings[next].line >= endLine) break;
    if (headings[next].level >= 4) {
      limit = headings[next].line;
      break;
    }
  }
  for (const line of lines.slice(headings[index].line + 1, limit)) {
    const match = /\]\(\s*([^)\s]+?)\s*(?:\s+"[^"]*")?\)/.exec(line);
    if (match === null) continue;
    const raw = match[1];
    if (/^[a-z]+:/i.test(raw)) continue;
    const hash = raw.indexOf('#');
    const target = hash === -1 ? raw : raw.slice(0, hash);
    let fragment = hash === -1 ? null : raw.slice(hash + 1);
    let resolved;
    try {
      resolved = path.resolve(catalog, decodeURIComponent(target));
      if (fragment !== null) fragment = decodeURIComponent(fragment);
    } catch { continue; }
    // Only a catalog file directly in references/ counts. Other references files are not catalog files.
    if (path.dirname(resolved) !== path.resolve(catalog)) continue;
    const name = path.basename(resolved).toLowerCase();
    if (!name.startsWith('feature-catalog-') || !name.endsWith('.md')) continue;
    if (!fs.existsSync(resolved)) continue;
    return { file: resolved, fragment };
  }
  return null;
}

/** The listed tests of the detail file section a root link names, by heading slug. */
function linkedTests(file, fragment) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return []; }
  const { lines, headings } = headingsIn(text);
  const index = headings.findIndex((heading) => heading.slug === fragment);
  if (index === -1) return [];
  const endLine = sectionEnd(headings, index, lines.length);
  // The Validation And Tests heading sits one level below the feature heading in a category
  // file, but a pinned file that keeps its sections under its own H1 carries it deeper, so
  // accept the first one at any deeper level inside the section.
  let validationIndex = -1;
  for (let next = index + 1; next < headings.length; next += 1) {
    if (headings[next].line >= endLine || headings[next].level <= headings[index].level) break;
    if (headings[next].text.toLowerCase() === 'validation and tests') {
      validationIndex = next;
      break;
    }
  }
  if (validationIndex === -1) return [];
  return rowsUnderHeading(lines, headings, validationIndex, endLine);
}

/** Every root H3 entry that links to a detail file, named <category>/<slug> from the root index. */
function linkedFeatures(text, catalog) {
  const { lines, headings } = headingsIn(text);
  const found = [];
  let category = null;
  for (let index = 0; index < headings.length; index += 1) {
    const heading = headings[index];
    if (heading.level === 2) {
      category = slugifyHeading(heading.text.replace(/^\s*\d+[.)]?\s+/, ''));
      continue;
    }
    if (heading.level !== 3 || category === null) continue;
    const endLine = sectionEnd(headings, index, lines.length);
    // A folded entry holds its detail in the root and is read from there, not from a link.
    if (childHeading(headings, index, endLine, 4, 'Implementation') !== -1) continue;
    const link = detailLink(lines, headings, index, endLine, catalog);
    if (link === null) continue;
    const fragment = link.fragment ?? heading.slug;
    found.push({ feature: `${category}/${fragment}`, listed: linkedTests(link.file, fragment) });
  }
  return found;
}

/** Every folded feature of a catalog root, recognized by an Implementation heading one level below its H3. */
function foldedFeatures(text) {
  const { lines, headings } = headingsIn(text);
  const found = [];
  let category = null;
  for (let index = 0; index < headings.length; index += 1) {
    const heading = headings[index];
    if (heading.level === 2) {
      category = slugifyHeading(heading.text.replace(/^\s*\d+[.)]?\s+/, ''));
      continue;
    }
    if (heading.level !== 3 || category === null) continue;
    const endLine = sectionEnd(headings, index, lines.length);
    if (childHeading(headings, index, endLine, 4, 'Implementation') === -1) continue;
    const validationIndex = childHeading(headings, index, endLine, 4, 'Validation And Tests');
    const listed = validationIndex === -1 ? [] : rowsUnderHeading(lines, headings, validationIndex, endLine);
    found.push({ feature: `${category}/${heading.slug}`, listed });
  }
  return found;
}

/** Every feature of a converted package, read from the root index of its references/ folder. */
function convertedFeatures(catalog) {
  const rootName = fs.readdirSync(catalog).find((name) => name.toLowerCase() === ROOT_INDEX);
  if (rootName === undefined) return [];
  const text = fs.readFileSync(path.join(catalog, rootName), 'utf8');
  return [...foldedFeatures(text), ...linkedFeatures(text, catalog)];
}

/** Every feature of one catalog: from references/ when the package is converted, else from the old one-file-per-feature folder. */
function catalogFeatures(catalog) {
  return path.basename(catalog) === 'references' ? convertedFeatures(catalog) : pinnedFeatures(catalog);
}

// ───────────────────────────────────────────────────────────────────
// 2. RESULTS
// ───────────────────────────────────────────────────────────────────

/** Each vitest file's status from a JSON report, by absolute path. */
function readVitest(file) {
  const report = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (report === null || !Array.isArray(report.testResults)) throw new Error(`${file} holds no testResults`);
  return report.testResults.map((entry) => ({ name: String(entry.name), status: entry.status === 'passed' ? 'pass' : 'fail' }));
}

/** Each cargo test target's status from a test log, by its `tests/<name>.rs` path. */
function readCargo(file) {
  const results = new Map();
  let current = null;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const running = /^\s*Running (tests\/\S+\.rs)\b/.exec(line);
    if (running !== null) {
      current = running[1];
      continue;
    }
    const result = /^test result: (ok|FAILED)\./.exec(line);
    if (result !== null && current !== null) {
      results.set(current, result[1] === 'ok' ? 'pass' : 'fail');
      current = null;
    }
  }
  return results;
}

function testStatus(test, vitest, cargo) {
  if (test.kind === 'vitest') return vitest.find((entry) => entry.name.endsWith(`/${test.file}`))?.status ?? 'not run';
  if (test.kind === 'cargo') return cargo.get(test.file.slice(test.file.indexOf('/app/') + '/app/'.length)) ?? 'not run';
  return 'not run';
}

// ───────────────────────────────────────────────────────────────────
// 3. REPORT
// ───────────────────────────────────────────────────────────────────

/** One row per feature of every catalog, sorted, with its verdict, its tests and its manual scenario count. */
function buildReport(input) {
  const vitest = input.vitest ?? [];
  const cargo = input.cargo ?? new Map();
  const features = input.catalogs
    .flatMap(catalogFeatures)
    .sort((left, right) => left.feature.localeCompare(right.feature));
  return features.map(({ feature, listed }) => {
    const tests = listed.filter((test) => test.kind !== 'manual').map((test) => ({ ...test, status: testStatus(test, vitest, cargo) }));
    const manual = listed.length - tests.length;
    const status = tests.some((test) => test.status === 'fail') ? 'fail' : tests.length > 0 && tests.every((test) => test.status === 'pass') ? 'pass' : 'not run';
    return { feature, status, passed: tests.filter((test) => test.status === 'pass').length, automated: tests.length, manual, tests };
  });
}

function textReport(rows) {
  const width = Math.max(...rows.map((row) => row.feature.length)) + 2;
  const lines = rows.map((row) => `${row.feature.padEnd(width)}${row.status.padEnd(9)}automated ${row.passed}/${row.automated}  manual ${row.manual}`);
  const counts = STATUSES.map((status) => `${status} ${rows.filter((row) => row.status === status).length}`);
  lines.push(`features ${rows.length}: ${counts.join(', ')}`);
  return `${lines.join('\n')}\n`;
}

function main(argv) {
  const flags = { json: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--json') flags.json = true;
    else if (arg === '--catalog' || arg === '--vitest' || arg === '--cargo') {
      flags[arg.slice(2)] = argv[index + 1];
      index += 1;
    } else {
      process.stderr.write(`capability-report: unknown argument ${arg}\n`);
      return 2;
    }
  }
  const catalogs = flags.catalog === undefined ? defaultCatalogs() : [flags.catalog];
  const missing = catalogs.find((catalog) => !fs.existsSync(catalog) || !fs.statSync(catalog).isDirectory());
  if (missing !== undefined) {
    process.stderr.write(`capability-report: catalog-missing: ${missing}\n`);
    return 2;
  }
  let vitest;
  let cargo;
  try {
    if (flags.vitest !== undefined) vitest = readVitest(flags.vitest);
    if (flags.cargo !== undefined) cargo = readCargo(flags.cargo);
  } catch (error) {
    process.stderr.write(`capability-report: results-unreadable: ${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }
  const rows = buildReport({ catalogs, vitest, cargo });
  process.stdout.write(flags.json ? `${JSON.stringify({ version: 1, features: rows.map(({ passed, automated, ...row }) => row) }, null, 2)}\n` : textReport(rows));
  return rows.some((row) => row.status === 'fail') ? 1 : 0;
}

module.exports = { buildReport, listedTests, readCargo, readVitest };

if (require.main === module) process.exitCode = main(process.argv.slice(2));
