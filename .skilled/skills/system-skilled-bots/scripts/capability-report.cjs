#!/usr/bin/env node
'use strict';
// ───────────────────────────────────────────────────────────────────
// MODULE: Capability Report
// ───────────────────────────────────────────────────────────────────
//
// The feature catalog names each feature's test files and the playbook names
// its manual scenarios, but no output said which feature has a passing
// automated test today and which rests on a manual scenario alone. This script
// joins the test rows in the Source tables of the hub catalog and of every mode's
// catalog to a vitest JSON report and a cargo test log and prints one row per
// feature. It runs no test itself. --catalog reads that one catalog instead.
//
// A catalog stands in the references/feature-catalog/ folder of its package: a
// feature-catalog.md root index with one table of features per category, and the detail
// files it links to. An unconverted package keeps the old feature-catalog/ folder with
// one file per feature and a "Validation And Tests" table. Either way a feature is
// named <category>/<slug>.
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

/** The catalog dir of one package home: in references/ when the package is converted, else the old folder. */
function catalogDirOf(home) {
  const converted = path.join(home, 'references', CATALOG);
  return fs.existsSync(converted) ? converted : path.join(home, CATALOG);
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
  if (type === 'Manual playbook' || type === 'Playbook') return 'manual';
  if (file.endsWith('.vitest.ts')) return 'vitest';
  if (file.endsWith('.rs') && file.includes('/app/tests/')) return 'cargo';
  if (type === 'Automated test' || type === 'Test') return 'script';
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

/** The test rows in the Source table of one feature in a detail file, by heading slug. */
function linkedTests(file, fragment) {
  const { lines, headings } = headingsIn(fs.readFileSync(file, 'utf8'));
  const start = headings.findIndex((heading) => heading.level === 2 && heading.slug === fragment);
  if (start === -1) return [];
  const rest = headings.slice(start + 1);
  const own = rest.slice(0, rest.findIndex((heading) => heading.level <= 2) === -1 ? rest.length : rest.findIndex((heading) => heading.level <= 2));
  const source = own.findIndex((heading) => heading.level === 3 && heading.text === 'Source');
  if (source === -1) return [];
  const end = rest[source + 1]?.line ?? lines.length;
  return listedRows(lines.slice(own[source].line + 1, end));
}

function listedRows(lines) {
  const rows = [];
  for (const line of lines) {
    const match = /^\|\s*`([^`]+)`\s*\|\s*([^|]+?)\s*\|/.exec(line) ?? /^\|\s*\[[^\]]*\]\(([^)\s]+)\)\s*\|\s*([^|]+?)\s*\|/.exec(line);
    if (match === null) continue;
    const kind = kindOf(match[1], match[2]);
    if (kind !== null) rows.push({ file: match[1], kind });
  }
  return rows;
}

/** Every index row that links to a detail file, named <category>/<slug> from the heading above its table. */
function convertedFeatures(catalog) {
  const rootName = fs.readdirSync(catalog).find((name) => name.toLowerCase() === ROOT_INDEX);
  if (rootName === undefined) return [];
  const { lines, headings } = headingsIn(fs.readFileSync(path.join(catalog, rootName), 'utf8'));
  const found = [];
  for (let index = 0; index < lines.length; index += 1) {
    const match = /^\|\s*\[[^\]]*\]\(([^)#/\s]+\.md)#([^)\s]+)\)\s*\|/.exec(lines[index]);
    const category = headings.filter((heading) => heading.level === 2 && heading.line < index).pop();
    if (match === null || category === undefined || !fs.existsSync(path.join(catalog, match[1]))) continue;
    found.push({ feature: `${category.slug}/${match[2]}`, listed: linkedTests(path.join(catalog, match[1]), match[2]) });
  }
  return found;
}

/** Every feature of one catalog: from the root index when the package is converted, else from the old one-file-per-feature folder. */
function catalogFeatures(catalog) {
  return path.basename(path.dirname(catalog)) === 'references' ? convertedFeatures(catalog) : pinnedFeatures(catalog);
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
