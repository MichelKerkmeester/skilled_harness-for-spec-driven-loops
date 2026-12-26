// ───────────────────────────────────────────────────────────────────
// MODULE: Document Checker
// ───────────────────────────────────────────────────────────────────
// Checks the three results that are documents: the table of old boxes and the two plans.
//
// A program can prove that a row belongs to a real box and that a cited line exists. Whether the
// proof is good is a judgment, so a landing also needs the review of a second run that read exactly
// the text that landed and counted no serious fault.
//
// Usage: node check-documents.cjs build|land boxes|questions|steering [document]
// ───────────────────────────────────────────────────────────────────
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const { copies, reports, base, items } = JSON.parse(fs.readFileSync(path.join(__dirname, 'items.json'), 'utf8'));
const MIN_CITES = 5;
const MIN_SECTION_WORDS = 25;
const MIN_PROOF_LENGTH = 15;
const PLACE = /tasks\.md:\d+$/;
// Only endings of real source files, so a host with a port is no citation.
const CITE = /(?<![\w./@-])((?:[\w.@-]+\/|\/)*[\w.@-]+\.(?:ts|tsx|js|cjs|mjs|rs|py|sh|md|json|jsonl|yml|yaml|toml|txt)):(\d+)(?:-(\d+))?/g;

class CheckError extends Error {}

function need(condition, message) {
  if (!condition) throw new CheckError(message);
}

function git(root, args) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

const squash = (text) => text.replace(/\\+\|/g, '|').replace(/\s+/g, ' ').trim();

/** The open boxes as they stood before the work, read from the fixed commit and never from the tree. */
function originalBoxes(root, folders) {
  const files = git(root, ['ls-tree', '-r', '--name-only', base.commit, '--', 'specs/system-skilled-bots']).split('\n')
    .filter((file) => file.endsWith('/tasks.md') && folders.some((folder) => file.startsWith(folder.replace('*', ''))));
  return new Map(files.flatMap((file) => git(root, ['show', `${base.commit}:${file}`]).split('\n')
    .flatMap((line, index) => (line.startsWith('- [ ]') ? [[`${file}:${index + 1}`, line]] : []))));
}

function openCite(root, file, first, last) {
  const full = path.isAbsolute(file) ? file : path.join(root, file);
  need(fs.existsSync(full) && fs.statSync(full).isFile(), `the cited file ${file} does not exist`);
  const lines = fs.readFileSync(full, 'utf8').split('\n');
  need(Number(first) >= 1 && Number(last ?? first) <= lines.length, `${file} has ${lines.length} lines, line ${last ?? first} is cited`);
  need(lines.slice(Number(first) - 1, Number(last ?? first)).some((line) => line.trim() !== ''), `${file}:${first} is an empty line`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. THE TABLE OF OLD BOXES
// ─────────────────────────────────────────────────────────────────────────────

function checkBoxes(root, content, isLanded) {
  const wanted = originalBoxes(root, items.boxes.boxes.folders);
  need(wanted.size === items.boxes.boxes.count, `the fixed commit holds ${wanted.size} open boxes, ${items.boxes.boxes.count} expected`);
  const rows = content.split('\n').map((line) => line.split(/(?<!\\)\|/).map((cell) => cell.trim()))
    .filter((cells) => cells.some((cell) => PLACE.test(cell.replace(/`/g, '')) && cell === cells[1]));
  const seen = new Set();
  for (const cells of rows) {
    need(cells.length === 6, `the row of ${cells[1]} has ${cells.length - 2} columns, 4 needed`);
    const [place, box, verdict, proof] = [cells[1].replace(/`/g, ''), cells[2], cells[3], cells[4]];
    const line = wanted.get(place);
    need(line !== undefined, `${place} was no open box before the work`);
    need(!seen.has(place), `${place} has two rows`);
    seen.add(place);
    need(squash(box) === squash(line.slice(5)), `the text of ${place} is not the text of its box`);
    need(['DONE', 'NOT DONE', 'UNKNOWN'].includes(verdict), `${place} has the verdict "${verdict}"`);
    if (verdict === 'DONE') {
      const cites = [...proof.matchAll(CITE)];
      const commits = [...proof.matchAll(/\b[0-9a-f]{8,40}\b/g)].map((match) => match[0]);
      need(cites.length + commits.length > 0, `${place} is DONE without a line or a commit`);
      for (const [, file, first, last] of cites) {
        need(!(`${file}:${first}` === place), `${place} names itself as its proof`);
        openCite(root, file, first, last);
      }
      for (const commit of commits) {
        need(spawnSync('git', ['-C', root, 'cat-file', '-e', `${commit}^{commit}`]).status === 0, `the commit ${commit} does not exist`);
      }
    }
    if (!isLanded) continue;
    const [, file, number] = /^(.*):(\d+)$/.exec(place);
    const now = fs.readFileSync(path.join(root, file), 'utf8').split('\n')[Number(number) - 1];
    const mark = verdict === 'DONE' ? '- [x]' : '- [ ]';
    need(now === `${mark}${line.slice(5)}`, `${place} says ${verdict} and its line now reads: ${now}`);
  }
  need(seen.size === wanted.size, `${wanted.size - seen.size} open boxes have no row, first ${[...wanted.keys()].find((place) => !seen.has(place))}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. THE PLANS
// ─────────────────────────────────────────────────────────────────────────────

const PARTS = {
  questions: ['data', 'old records', 'files', 'order', 'tests', 'choices'],
  steering: ['first version', 'files', 'tests', 'choices'],
};
const PROGRAMS = ['Claude Code', 'Codex', 'OpenCode', 'Pi', 'Vibe'];

function checkPlan(root, content, id) {
  const sections = content.split(/^## /m).slice(1).map((text) => {
    const [heading, ...body] = text.split('\n');
    return { heading: heading.toLowerCase(), words: body.join(' ').split(/\s+/).filter((word) => /\w/.test(word)).length };
  });
  const used = new Set();
  for (const part of PARTS[id]) {
    const section = sections.find((one) => one.heading.includes(part) && !used.has(one));
    need(section !== undefined, `no "## " heading of its own names "${part}"`);
    used.add(section);
    need(section.words >= MIN_SECTION_WORDS, `the part "${part}" holds ${section.words} words, ${MIN_SECTION_WORDS} needed`);
  }
  const cites = [...content.matchAll(CITE)];
  for (const [text, file, first, last] of cites) {
    need(file.includes('/'), `${text} is cited without its full path`);
    openCite(root, file, first, last);
  }
  const distinct = new Set(cites.map(([, file, first]) => `${file}:${first}`));
  need(distinct.size >= MIN_CITES, `${distinct.size} different lines are cited, ${MIN_CITES} needed`);
  if (id !== 'steering') return;
  for (const program of PROGRAMS) {
    const row = content.split('\n').map((line) => line.split(/(?<!\\)\|/).map((cell) => cell.trim()))
      .find((cells) => cells[1] === program && /^(works|does not|UNKNOWN)\b/.test(cells[2] ?? ''));
    need(row !== undefined, `no row of ${program} has its verdict in the second column`);
    need((row[3] ?? '').length >= MIN_PROOF_LENGTH, `the verdict of ${program} has no proof in the third column`);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. RUN
// ─────────────────────────────────────────────────────────────────────────────

/** The landed text must be the one a second run read without finding a serious fault. */
function checkReviewed(id, content) {
  const file = path.join(reports, id, 'REVIEW.md');
  need(fs.existsSync(file), `${file} is missing`);
  const review = fs.readFileSync(file, 'utf8');
  need(review.includes(crypto.createHash('sha256').update(content).digest('hex')), 'the landed text is not the one the review read');
  need(/^COUNTS p0=0 p1=0\s*$/.test(review.trim().split('\n').at(-1)), 'the review does not end with zero serious faults');
}

function main([step, id, given]) {
  need(['build', 'land'].includes(step) && ['boxes', 'questions', 'steering'].includes(id), 'usage: check-documents.cjs build|land boxes|questions|steering [document]');
  const isLanded = step === 'land';
  const root = isLanded ? git(__dirname, ['rev-parse', '--show-toplevel']).trim() : path.join(copies, id);
  const document = given ?? (isLanded ? path.join(root, items[id].landsAt) : path.join(reports, id, items[id].artifact));
  need(fs.existsSync(document), `${document} is missing`);
  const content = fs.readFileSync(document, 'utf8');
  if (id === 'boxes') checkBoxes(root, content, isLanded);
  else checkPlan(root, content, id);
  if (isLanded) checkReviewed(id, content);
  process.stdout.write(`${step} ${id}: document ok\n`);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  if (!(error instanceof CheckError)) throw error;
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
