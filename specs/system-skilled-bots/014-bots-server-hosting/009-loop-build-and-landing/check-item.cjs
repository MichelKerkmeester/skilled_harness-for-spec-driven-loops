// ───────────────────────────────────────────────────────────────────
// MODULE: Work Order Checker
// ───────────────────────────────────────────────────────────────────
// Checks one step of a work order: its build, its review, its landing or a trial.
//
// A worker reports success about itself, so nothing here reads that report as proof. The tests also run
// on the old product files, because a test that passes there proves nothing about the change. A landing
// does that in a fresh tree made from the lead's own copy and the main tree, never in the worker's copy,
// so it judges the tests that landed.
//
// Usage: node check-item.cjs <items.json> build|review|land|trial|digest <id>
// ───────────────────────────────────────────────────────────────────
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const MAX_OUTPUT_BYTES = 256 * 1024 * 1024;
const VERDICTS = new Set(['DONE', 'NOT DONE', 'UNKNOWN']);

// ─────────────────────────────────────────────────────────────────────────────
// 1. HELPERS
// ─────────────────────────────────────────────────────────────────────────────

class CheckError extends Error {}

function need(condition, message) {
  if (!condition) throw new CheckError(message);
}

function git(root, args) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: MAX_OUTPUT_BYTES });
}

function run(command, args, cwd, extraEnv = {}) {
  const result = spawnSync(command, args, {
    cwd, encoding: 'utf8', maxBuffer: MAX_OUTPUT_BYTES, env: { ...process.env, ...extraEnv },
  });
  return { exit: result.status, output: `${result.stdout ?? ''}${result.stderr ?? ''}` };
}

function tail(text) {
  return text.trim().split('\n').slice(-15).join('\n');
}

/** Every changed or new file of a tree, relative to its root. */
function changedFiles(root) {
  const fields = git(root, ['status', '--porcelain', '-uall', '-z', '--no-renames']).split('\0').filter(Boolean);
  return fields.map((field) => field.slice(3));
}

function isAllowed(file, allowed) {
  return allowed.some((entry) => (entry.endsWith('/') ? file.startsWith(entry) : file === entry));
}

/** What a review is bound to: the whole change of a copy, or the one document of a reading order. */
function digestOf(item) {
  const hash = crypto.createHash('sha256');
  if (item.artifact) return hash.update(fs.readFileSync(path.join(item.out, item.artifact))).digest('hex');
  for (const file of changedFiles(item.copy).sort()) {
    const full = path.join(item.copy, file);
    hash.update(`${file}\0`);
    hash.update(fs.existsSync(full) ? fs.readFileSync(full) : 'deleted');
  }
  return hash.digest('hex');
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. TESTS
// ─────────────────────────────────────────────────────────────────────────────

/** Runs the named test files and returns each case as `{ name, passed }`. */
function runCases(root, tests) {
  const cwd = path.join(root, tests.cwd);
  if (tests.runner === 'cargo') {
    const args = ['test', '-j', '4', ...tests.files.flatMap((file) => ['--test', file]), '--', '--test-threads', '4'];
    const env = tests.targetDir ? { CARGO_TARGET_DIR: tests.targetDir } : {};
    const { exit, output } = run('cargo', args, cwd, env);
    const cases = [...output.matchAll(/^test (\S+) \.\.\. (ok|FAILED|ignored)/gm)]
      .map((match) => ({ name: match[1], passed: match[2] === 'ok' }));
    return { exit, output, cases };
  }
  const report = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'check-item-')), 'report.json');
  try {
    const { exit, output } = run(
      path.join(cwd, 'node_modules/.bin/vitest'),
      ['run', ...tests.files, '--no-coverage', '--reporter=json', `--outputFile=${report}`],
      cwd,
    );
    const suites = fs.existsSync(report) ? JSON.parse(fs.readFileSync(report, 'utf8')).testResults : [];
    const cases = suites.flatMap((suite) => suite.assertionResults)
      .map((result) => ({ name: result.fullName, passed: result.status === 'passed' }));
    return { exit, output, cases };
  } finally {
    fs.rmSync(path.dirname(report), { recursive: true, force: true });
  }
}

function matching(cases, word) {
  const wanted = word.toLowerCase();
  return cases.filter((testCase) => testCase.name.toLowerCase().includes(wanted));
}

/** The cases of one word. "overlay" does not count a case that only names "fuse-overlayfs". */
function casesOf(cases, word, words) {
  const longer = words.filter((other) => other !== word && other.toLowerCase().includes(word.toLowerCase()));
  return matching(cases, word).filter((testCase) => {
    const rest = longer.reduce((name, other) => name.replaceAll(other.toLowerCase(), ''), testCase.name.toLowerCase());
    return rest.includes(word.toLowerCase());
  });
}

function requirePassing(root, tests, where) {
  const result = runCases(root, tests);
  need(result.exit === 0, `the test files fail in ${where}:\n${tail(result.output)}`);
  for (const word of tests.words) {
    const found = casesOf(result.cases, word, tests.words);
    need(found.length > 0, `no case in ${where} has "${word}" in its name`);
    need(found.every((testCase) => testCase.passed), `a case with "${word}" did not pass in ${where}`);
  }
}

/**
 * Runs the tests on the old product files and requires that the named cases run and fail there.
 * A module that is new gets an empty stand-in: without the file no case would run at all, and a case
 * that never ran proves nothing.
 */
function requireRedOnOldCode(tree, tests, files, oldFrom) {
  need(files.length > 0, 'the change touches no product file');
  const saved = files.map((file) => {
    const full = path.join(tree, file);
    const isPresent = fs.existsSync(full);
    return { full, file, content: isPresent ? fs.readFileSync(full) : null, mode: isPresent ? fs.statSync(full).mode : null };
  });
  const restore = () => {
    for (const { full, content, mode } of saved) {
      if (content === null) fs.rmSync(full, { force: true });
      else fs.writeFileSync(full, content, { mode });
    }
  };
  const stop = () => { restore(); process.exit(1); };
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, stop);
  try {
    for (const { full, file } of saved) {
      const old = spawnSync('git', ['-C', oldFrom, 'show', `HEAD:${file}`], { maxBuffer: MAX_OUTPUT_BYTES });
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, old.status === 0 ? old.stdout : file.endsWith('.ts') ? 'export {};\n' : '');
    }
    const { cases, output } = runCases(tree, tests);
    const isRed = (word) => casesOf(cases, word, tests.words).some((one) => !one.passed);
    for (const word of tests.red ?? []) {
      need(casesOf(cases, word, tests.words).length > 0, `no case "${word}" runs on the old code, so it proves nothing:\n${tail(output)}`);
      need(isRed(word), `the case "${word}" also passes on the old code, so it proves nothing`);
    }
    if (tests.redMin) {
      const count = tests.words.filter(isRed).length;
      need(count >= tests.redMin, `${count} named cases run and fail on the old code, ${tests.redMin} needed`);
    }
  } finally {
    restore();
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.removeListener(signal, stop);
  }
}

/** Runs the landed tests on the old code, in a throwaway tree so the main tree is never swapped. */
function requireLandedRed(item, root) {
  const { folder, commit } = item.base;
  need(changedFiles(folder).length === 0, 'the copy of the lead was changed, so it is no old state');
  const list = (...args) => git(root, args).split('\0').filter(Boolean);
  const differing = [...list('diff', '--name-only', '--no-renames', '-z', commit), ...list('ls-files', '--others', '--exclude-standard', '-z')];
  const tree = fs.mkdtempSync(path.join(os.tmpdir(), 'check-land-'));
  const drop = () => fs.rmSync(tree, { recursive: true, force: true });
  process.once('exit', drop);
  try {
    // The whole tree comes along, spec documents too, because some product tests read their fixtures there.
    execFileSync('cp', [process.platform === 'darwin' ? '-cR' : '-R', `${folder}/.`, `${tree}/`]);
    for (const file of differing) {
      const from = path.join(root, file);
      const to = path.join(tree, file);
      fs.rmSync(to, { recursive: true, force: true });
      if (!fs.existsSync(from)) continue;
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.cpSync(from, to, { recursive: true, verbatimSymlinks: true });
    }
    // The tests must hold here first. Else a fault of this tree would look like a red case.
    requirePassing(tree, item.tests, 'the fresh tree');
    requireRedOnOldCode(tree, item.tests, differing.filter((file) => isAllowed(file, item.product)), folder);
  } finally {
    drop();
    process.removeListener('exit', drop);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. TEXTS AND TABLES
// ─────────────────────────────────────────────────────────────────────────────

function requireTexts(root, texts) {
  for (const [file, patterns] of Object.entries(texts ?? {})) {
    const full = path.join(root, file);
    need(fs.existsSync(full), `${file} is missing`);
    const content = fs.readFileSync(full, 'utf8');
    for (const pattern of patterns) need(new RegExp(pattern, 'imu').test(content), `${file} has no text for /${pattern}/`);
  }
}

/** Opens every `path:line` a document cites. */
function requireCitedLines(root, document) {
  const content = fs.readFileSync(document, 'utf8');
  const cited = [...content.matchAll(/`([\w./@-]+\/[\w./@-]+\.\w+):(\d+)(?:-(\d+))?`/g)];
  need(cited.length >= 5, `only ${cited.length} cited lines were found, 5 needed`);
  for (const [, file, first, last] of cited) {
    const full = path.isAbsolute(file) ? file : path.join(root, file);
    need(fs.existsSync(full), `cited file ${file} does not exist`);
    const lines = fs.readFileSync(full, 'utf8').split('\n').length;
    need(Number(last ?? first) <= lines, `${file} has ${lines} lines, line ${last ?? first} is cited`);
  }
}

/** The open boxes of the named task lists, as `file:line`. */
function openBoxes(root, boxes) {
  const files = git(root, ['ls-files', '--', ...boxes.folders]).split('\n').filter((file) => /(^|\/)tasks\.md$/.test(file));
  return files.flatMap((file) => fs.readFileSync(path.join(root, file), 'utf8').split('\n')
    .flatMap((line, index) => (line.startsWith('- [ ]') ? [`${file}:${index + 1}`] : [])));
}

function readRows(document) {
  return fs.readFileSync(document, 'utf8').split('\n')
    .map((line) => line.split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/^`|`$/g, '')))
    .filter((cells) => cells.length >= 6 && /tasks\.md:\d+$/.test(cells[1]))
    .map((cells) => ({ place: cells[1], verdict: cells[3], proof: cells[4] }));
}

function requireBoxTable(root, document, boxes) {
  const rows = readRows(document);
  for (const { place, verdict, proof } of rows) {
    need(VERDICTS.has(verdict), `${place} has the verdict "${verdict}"`);
    if (verdict !== 'DONE') continue;
    const file = /([\w./@-]+\/[\w./@-]+\.\w+)(?::(\d+))?/.exec(proof);
    const commit = /\b[0-9a-f]{8,40}\b/.exec(proof);
    const isFile = file !== null && fs.existsSync(path.join(root, file[1]))
      && Number(file[2] ?? 1) <= fs.readFileSync(path.join(root, file[1]), 'utf8').split('\n').length;
    const isCommit = commit !== null && spawnSync('git', ['-C', root, 'cat-file', '-e', `${commit[0]}^{commit}`]).status === 0;
    need(isFile || isCommit, `${place} is DONE without a file or commit that exists: ${proof}`);
  }
  need(new Set(rows.map((row) => row.place)).size === rows.length, 'a box has two rows');
  need(rows.length === boxes.count, `${rows.length} rows for ${boxes.count} boxes`);
  return rows;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. STEPS
// ─────────────────────────────────────────────────────────────────────────────

const STEPS = {
  build(item) {
    need(fs.existsSync(path.join(item.out, 'REPORT.md')), 'REPORT.md is missing');
    const changed = changedFiles(item.copy);
    const outside = changed.filter((file) => !isAllowed(file, item.allowed));
    need(outside.length === 0, `changed outside the allowed paths: ${outside.join(', ')}`);
    if (item.artifact) {
      const document = path.join(item.out, item.artifact);
      need(fs.existsSync(document), `${item.artifact} is missing`);
      requireTexts(item.out, item.artifactTexts);
      if (item.cites) requireCitedLines(item.copy, document);
      if (item.boxes) {
        const places = new Set(readRows(document).map((row) => row.place));
        const missing = openBoxes(item.copy, item.boxes).filter((place) => !places.has(place));
        need(missing.length === 0, `${missing.length} open boxes have no row, first ${missing[0]}`);
        requireBoxTable(item.copy, document, item.boxes);
      }
      return;
    }
    need(changed.length > 0, 'the copy holds no change');
    requireTexts(item.copy, item.texts);
    if (!item.tests) return;
    if (item.tests.runner !== 'cargo') {
      const types = run('npm', ['run', 'typecheck'], path.join(item.copy, item.tests.cwd));
      need(types.exit === 0, `the typecheck fails:\n${tail(types.output)}`);
    }
    requirePassing(item.copy, item.tests, 'the copy');
    requireRedOnOldCode(item.copy, item.tests, changed.filter((file) => isAllowed(file, item.product)), item.copy);
  },

  review(item) {
    const file = path.join(item.out, 'REVIEW.md');
    need(fs.existsSync(file), 'REVIEW.md is missing');
    const content = fs.readFileSync(file, 'utf8');
    need(content.includes(digestOf(item)), 'the review names another state than the one in the copy');
    const counts = [...content.matchAll(/^COUNTS p0=(\d+) p1=(\d+)\s*$/gm)].at(-1);
    need(counts !== undefined, 'the review has no COUNTS line');
    need(counts[1] === '0' && counts[2] === '0', `the review counts p0=${counts[1]} p1=${counts[2]}`);
  },

  land(item, root) {
    if (item.artifact) {
      const document = path.join(root, item.landsAt);
      need(fs.existsSync(document), `${item.landsAt} is missing`);
      requireTexts(root, { [item.landsAt]: Object.values(item.artifactTexts ?? {}).flat() });
      if (item.cites) requireCitedLines(root, document);
      if (item.boxes) {
        const open = new Set(openBoxes(root, item.boxes));
        for (const { place, verdict } of requireBoxTable(root, document, item.boxes)) {
          need(open.has(place) === (verdict !== 'DONE'), `${place} says ${verdict} and its box is ${open.has(place) ? 'open' : 'ticked'}`);
        }
      }
      return;
    }
    requireTexts(root, { ...item.texts, ...item.landTexts });
    if (item.command) {
      const result = run('bash', ['-c', item.command], root);
      need(result.exit === 0, `the landing command ends with ${result.exit}:\n${tail(result.output)}`);
    }
    if (!item.tests) return;
    if (item.tests.runner !== 'cargo') {
      const types = run('npm', ['run', 'typecheck'], path.join(root, item.tests.cwd));
      need(types.exit === 0, `the typecheck fails:\n${tail(types.output)}`);
    }
    requirePassing(root, item.tests, 'the main tree');
    requireLandedRed(item, root);
  },

  trial(item, root) {
    const result = run('bash', ['-c', item.command], root);
    need(result.exit === 0, `the trial ends with ${result.exit}:\n${tail(result.output)}`);
    for (const pattern of item.prints ?? []) {
      need(new RegExp(pattern, 'imu').test(result.output), `the trial printed nothing for /${pattern}/:\n${tail(result.output)}`);
    }
  },

  digest(item) {
    process.stdout.write(`${digestOf(item)}\n`);
  },
};

function main([itemsFile, step, id]) {
  need(itemsFile && Object.hasOwn(STEPS, step ?? ''), 'usage: check-item.cjs <items.json> build|review|land|trial|digest <id>');
  const { copies, reports, base, items } = JSON.parse(fs.readFileSync(itemsFile, 'utf8'));
  need(Object.hasOwn(items, id ?? ''), `no item "${id}" in ${itemsFile}`);
  const item = { ...items[id], copy: path.join(copies, id), out: path.join(reports, id), base };
  STEPS[step](item, git(path.dirname(path.resolve(itemsFile)), ['rev-parse', '--show-toplevel']).trim());
  if (step !== 'digest') process.stdout.write(`${step} ${id}: ok\n`);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  if (!(error instanceof CheckError)) throw error;
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
