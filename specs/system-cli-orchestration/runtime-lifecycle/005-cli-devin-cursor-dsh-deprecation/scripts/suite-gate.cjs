#!/usr/bin/env node
'use strict';

// Runs one named test suite and compares its failures with the baseline taken
// before the removal began. Exits 1 when a test fails that did not fail at
// baseline, so a removal that breaks a surviving behavior is caught while a
// failure that already existed on main, or a test deleted with its subject,
// does not block the loop.
//
//   node suite-gate.cjs <suite>            compare against the baseline
//   node suite-gate.cjs <suite> --record   write the baseline for that suite

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..', '..', '..', '..');
const BASELINE_DIR = path.join(__dirname, '..', 'scratch', 'baseline');

const SUITES = {
  'deep-loop': { kind: 'vitest', cwd: '.skilled/skills/system-deep-loop/runtime' },
  bots: { kind: 'vitest', cwd: '.skilled/skills/system-skilled-bots/runtime' },
  advisor: { kind: 'vitest', cwd: '.skilled/skills/system-skilled-advisor/runtime' },
  hooks: { kind: 'vitest', cwd: '.skilled/hooks' },
  'cli-dispatch': { kind: 'node', cwd: '.', files: ['.skilled/hooks/cli-dispatch/lib'] },
  doctor: { kind: 'node', cwd: '.', files: ['.skilled/commands/doctor/scripts/tests'] },
  'sk-git-hooks': { kind: 'node', cwd: '.', files: ['.skilled/skills/sk-git/scripts/hooks'] },
  speckit: { kind: 'vitest', cwd: '.skilled/skills/system-spec-kit/runtime' },
  'git-hooks': { kind: 'sh', cwd: '.', files: ['.skilled/scripts/git-hooks/tests'] },
};

function testFiles(dirs) {
  const out = [];
  for (const d of dirs) {
    const abs = path.join(ROOT, d);
    if (!fs.existsSync(abs)) continue;
    for (const f of fs.readdirSync(abs)) {
      if (/\.test\.(c|m)?js$/.test(f)) out.push(path.join(d, f));
    }
  }
  return out.sort();
}

function runVitest(suite) {
  const report = path.join(os.tmpdir(), `suite-gate-${process.pid}-${Date.now()}.json`);
  const r = spawnSync('npx', ['vitest', 'run', '--no-coverage', '--reporter=json', `--outputFile=${report}`], {
    cwd: path.join(ROOT, suite.cwd),
    encoding: 'utf8',
    maxBuffer: 1 << 28,
  });
  if (!fs.existsSync(report)) {
    process.stderr.write(`${r.stdout || ''}${r.stderr || ''}\nvitest wrote no report\n`);
    process.exit(2);
  }
  const data = JSON.parse(fs.readFileSync(report, 'utf8'));
  fs.rmSync(report, { force: true });
  const failed = [];
  let passed = 0;
  for (const file of data.testResults || []) {
    const rel = path.relative(path.join(ROOT, suite.cwd), file.name);
    if ((file.assertionResults || []).length === 0 && file.status === 'failed') {
      failed.push(`${rel} :: <file failed to load>`);
    }
    for (const t of file.assertionResults || []) {
      if (t.status === 'passed') passed += 1;
      else if (t.status === 'failed') failed.push(`${rel} :: ${t.fullName}`);
    }
  }
  return { passed, failed };
}

function runNode(suite) {
  const files = testFiles(suite.files);
  const failed = [];
  let passed = 0;
  for (const f of files) {
    const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', f], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
    for (const line of (r.stdout || '').split('\n')) {
      const m = /^\s*(not ok|ok) \d+ - (.*)$/.exec(line);
      if (!m || /# (SKIP|TODO)/.test(line)) continue;
      // Indented lines are subtests; count leaf results only.
      if (m[1] === 'ok') passed += 1;
      else failed.push(`${f} :: ${m[2].trim()}`);
    }
    if (r.status !== 0 && !failed.some((x) => x.startsWith(`${f} ::`))) failed.push(`${f} :: <exit ${r.status}>`);
  }
  return { passed, failed };
}

function runSh(suite) {
  const failed = [];
  let passed = 0;
  for (const d of suite.files) {
    const abs = path.join(ROOT, d);
    if (!fs.existsSync(abs)) continue;
    for (const f of fs.readdirSync(abs).filter((x) => x.endsWith('.test.sh')).sort()) {
      const rel = path.join(d, f);
      const r = spawnSync('bash', [rel], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
      if (r.status === 0) passed += 1;
      else failed.push(`${rel} :: <exit ${r.status}>`);
    }
  }
  return { passed, failed };
}

const [name, flag] = process.argv.slice(2);
const suite = SUITES[name];
if (!suite) {
  process.stderr.write(`unknown suite "${name}"; choose one of ${Object.keys(SUITES).join(', ')}\n`);
  process.exit(2);
}
const result = suite.kind === 'vitest' ? runVitest(suite) : suite.kind === 'sh' ? runSh(suite) : runNode(suite);
const baselineFile = path.join(BASELINE_DIR, `${name}.json`);

if (flag === '--record') {
  fs.mkdirSync(BASELINE_DIR, { recursive: true });
  fs.writeFileSync(baselineFile, `${JSON.stringify({ suite: name, passed: result.passed, failed: [...new Set(result.failed)].sort() }, null, 2)}\n`);
  process.stdout.write(`baseline suite=${name} passed=${result.passed} failed=${result.failed.length}\n`);
  process.exit(0);
}

if (!fs.existsSync(baselineFile)) {
  process.stderr.write(`no baseline for ${name}; run with --record first\n`);
  process.exit(2);
}
const base = JSON.parse(fs.readFileSync(baselineFile, 'utf8'));
const known = new Set(base.failed);
const fresh = [...new Set(result.failed)].filter((f) => !known.has(f));
for (const f of fresh) process.stdout.write(`NEW FAILURE ${f}\n`);
process.stdout.write(`suite=${name} passed=${result.passed} failed=${result.failed.length} baseline_passed=${base.passed} baseline_failed=${base.failed.length} new_failures=${fresh.length}\n`);
process.exitCode = fresh.length === 0 ? 0 : 1;
