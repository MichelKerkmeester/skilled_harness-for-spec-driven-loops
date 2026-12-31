// ───────────────────────────────────────────────────────────────────
// MODULE: Capability Report Tests
// ───────────────────────────────────────────────────────────────────
//
// The feature catalog names each feature's test files and the playbook its
// manual scenarios, and nothing joined them to a test run. The report reads
// both and a vitest JSON report and a cargo test log, runs no test itself and
// prints one row per feature. A feature passes only when every automated test
// it lists passed in the given results. One that lists none, or one whose
// test is missing from the results, reads as not run, never as a pass.
//
// A converted package keeps its catalog in references/, found by its root
// index, and a feature keeps its <category>/<slug> name there. An
// unconverted package keeps the old feature-catalog/ folder with one file
// per feature. Both worlds are exercised below.

import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { cleanupTemp, tempDir } from './support.js';

afterEach(cleanupTemp);

const SCRIPT = resolve(import.meta.dirname, '..', '..', 'scripts', 'capability-report.cjs');
const RT = '.skilled/skills/system-skilled-bots/backend';
const APP = '.skilled/skills/system-skilled-bots/app';

/** One old-layout feature file at <dir>/<group>/<name>.md with its Validation And Tests table. */
function feature(dir: string, group: string, name: string, rows: string[]): void {
  mkdirSync(join(dir, group), { recursive: true });
  writeFileSync(join(dir, group, `${name}.md`), [
    '---', `title: "${name}"`, '---', `# ${name}`, '', '## 3. SOURCE FILES', '', '### Validation And Tests', '', '| File | Type | Role |', '|---|---|---|', ...rows, '', '---', '',
  ].join('\n'));
}

/** One pinned feature file of a converted package: a category file at references/feature-catalog-<category>-<name>.md that holds one feature. */
function pinnedFeature(dir: string, category: string, name: string, title: string, rows: string[]): void {
  writeFileSync(join(dir, `feature-catalog-${category}-${name}.md`), [
    '---', `title: "${title}"`, '---', `# ${category}`, '',
    `## ${title}`, '',
    'Summary.', '',
    '### Implementation', '',
    '| File | Layer | Role |', '|---|---|---|', '| `x.ts` | Test | x |', '',
    '### Validation And Tests', '',
    '| File | Type | Role |', '|---|---|---|', ...rows, '',
  ].join('\n'));
}

/** A converted package of eight features covering every verdict and every detail home, with the results that decide them. */
function convertedWorld() {
  const dir = join(tempDir('bots-catalog-'), 'references');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'feature-catalog.md'), [
    '# root', '',
    '## 2. Folded Group', '',
    '### Folded Feature', '',
    'Summary.', '',
    '#### Implementation', '',
    '| File | Layer | Role |', '|---|---|---|', '| `x.ts` | Test | x |', '',
    '#### Validation And Tests', '',
    '| File | Type | Role |', '|---|---|---|',
    `| \`${RT}/tests/a.vitest.ts\` | Vitest | a |`,
    '| `x/manual.md` | Manual playbook | c |', '',
    '## Notes', '',
    '### Passing', '',
    'Summary.', '',
    'See [feature-catalog-notes.md#passing](feature-catalog-notes.md#passing).', '',
    '### Failing', '',
    'Summary.', '',
    'See [feature-catalog-notes.md#failing](feature-catalog-notes.md#failing).', '',
    '## Runs', '',
    '### All Pass', '',
    'Summary.', '',
    'See [feature-catalog-runs-all-pass.md#all-pass](feature-catalog-runs-all-pass.md#all-pass).', '',
    '### One Fails', '',
    'Summary.', '',
    'See [feature-catalog-runs-one-fails.md#one-fails](feature-catalog-runs-one-fails.md#one-fails).', '',
    '### Manual Only', '',
    'Summary.', '',
    'See [feature-catalog-runs-manual-only.md#manual-only](feature-catalog-runs-manual-only.md#manual-only).', '',
    '### Missing Result', '',
    'Summary.', '',
    'See [feature-catalog-runs-missing-result.md#missing-result](feature-catalog-runs-missing-result.md#missing-result).', '',
    '### Cargo Fails', '',
    'Summary.', '',
    'See [feature-catalog-runs-cargo-fails.md#cargo-fails](feature-catalog-runs-cargo-fails.md#cargo-fails).', '',
  ].join('\n'));
  writeFileSync(join(dir, 'feature-catalog-notes.md'), [
    '---', 'title: "Notes"', '---', '# Notes', '',
    '## Passing', '',
    'Summary.', '',
    '### Implementation', '',
    '| File | Layer | Role |', '|---|---|---|', '| `x.ts` | Test | x |', '',
    '### Validation And Tests', '',
    '| File | Type | Role |', '|---|---|---|',
    `| \`${RT}/tests/a.vitest.ts\` | Vitest | a |`, '',
    '## Failing', '',
    'Summary.', '',
    '### Implementation', '',
    '| File | Layer | Role |', '|---|---|---|', '| `x.ts` | Test | x |', '',
    '### Validation And Tests', '',
    '| File | Type | Role |', '|---|---|---|',
    `| \`${RT}/tests/b.vitest.ts\` | Vitest | b |`, '',
  ].join('\n'));
  pinnedFeature(dir, 'runs', 'all-pass', 'All Pass', [`| \`${RT}/tests/a.vitest.ts\` | Vitest | a |`, `| \`${APP}/tests/panes.rs\` | Integration | b |`, '| `x/manual.md` | Manual playbook | c |']);
  pinnedFeature(dir, 'runs', 'one-fails', 'One Fails', [`| \`${RT}/tests/a.vitest.ts\` | Vitest | a |`, `| \`${RT}/tests/b.vitest.ts\` | Vitest | b |`]);
  pinnedFeature(dir, 'runs', 'manual-only', 'Manual Only', ['| `x/manual.md` | Manual playbook | c |', `| \`${RT}/tests/runner-support.ts\` | Test harness | d |`]);
  pinnedFeature(dir, 'runs', 'missing-result', 'Missing Result', [`| \`${RT}/tests/a.vitest.ts\` | Vitest | a |`, `| \`${RT}/tests/never-ran.vitest.ts\` | Vitest | e |`]);
  pinnedFeature(dir, 'runs', 'cargo-fails', 'Cargo Fails', [`| \`${APP}/tests/chat.rs\` | Integration | f |`]);
  // A plain references file is not a catalog file and must never reach the report.
  writeFileSync(join(dir, 'other-reference.md'), [
    '# Other Reference', '',
    '## Ghost', '',
    'Summary.', '',
    '### Validation And Tests', '',
    '| File | Type | Role |', '|---|---|---|',
    `| \`${RT}/tests/a.vitest.ts\` | Vitest | a |`, '',
  ].join('\n'));
  const vitest = join(dir, 'vitest.json');
  writeFileSync(vitest, JSON.stringify({ testResults: [
    { name: `/abs/repo/${RT}/tests/a.vitest.ts`, status: 'passed' },
    { name: `/abs/repo/${RT}/tests/b.vitest.ts`, status: 'failed' },
  ] }));
  const cargo = join(dir, 'cargo.txt');
  writeFileSync(cargo, [
    '     Running tests/chat.rs (target/debug/deps/chat-1a2b)', 'test chat_send ... FAILED', 'test result: FAILED. 3 passed; 1 failed; 0 ignored',
    '     Running tests/panes.rs (target/debug/deps/panes-3c4d)', 'test result: ok. 12 passed; 0 failed; 0 ignored',
  ].join('\n'));
  return { dir, vitest, cargo };
}

/** An unconverted package: the old feature-catalog folder with one file per feature. */
function oldWorld() {
  const dir = tempDir('bots-catalog-old-');
  writeFileSync(join(dir, 'feature-catalog.md'), '# root\n');
  feature(dir, 'runs', 'all-pass', [`| \`${RT}/tests/a.vitest.ts\` | Vitest | a |`, `| \`${APP}/tests/panes.rs\` | Integration | b |`, '| `x/manual.md` | Manual playbook | c |']);
  feature(dir, 'runs', 'one-fails', [`| \`${RT}/tests/a.vitest.ts\` | Vitest | a |`, `| \`${RT}/tests/b.vitest.ts\` | Vitest | b |`]);
  const vitest = join(dir, 'vitest.json');
  writeFileSync(vitest, JSON.stringify({ testResults: [
    { name: `/abs/repo/${RT}/tests/a.vitest.ts`, status: 'passed' },
    { name: `/abs/repo/${RT}/tests/b.vitest.ts`, status: 'failed' },
  ] }));
  const cargo = join(dir, 'cargo.txt');
  writeFileSync(cargo, [
    '     Running tests/panes.rs (target/debug/deps/panes-3c4d)', 'test result: ok. 12 passed; 0 failed; 0 ignored',
  ].join('\n'));
  return { dir, vitest, cargo };
}

function report(args: string[]) {
  const run = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

describe('capability report', () => {
  it('reads a converted package from references and keeps every feature name at <category>/<slug>', () => {
    const w = convertedWorld();
    const run = report(['--catalog', w.dir, '--vitest', w.vitest, '--cargo', w.cargo]);
    expect(run.stdout.split('\n').filter((line) => line !== '')).toEqual([
      'folded-group/folded-feature  pass     automated 1/1  manual 1',
      'notes/failing                fail     automated 0/1  manual 0',
      'notes/passing                pass     automated 1/1  manual 0',
      'runs/all-pass                pass     automated 2/2  manual 1',
      'runs/cargo-fails             fail     automated 0/1  manual 0',
      'runs/manual-only             not run  automated 0/0  manual 1',
      'runs/missing-result          not run  automated 1/2  manual 0',
      'runs/one-fails               fail     automated 1/2  manual 0',
      'features 8: pass 3, fail 3, not run 2',
    ]);
    // A failing feature fails the report, so CI can gate on it.
    expect(run.status).toBe(1);
  });

  it('reads every test of a converted package as not run when no results are given, and exits 0 since nothing failed', () => {
    const w = convertedWorld();
    const run = report(['--catalog', w.dir, '--json']);
    expect(run.status).toBe(0);
    const parsed = JSON.parse(run.stdout) as { features: Array<{ feature: string; status: string; tests: Array<{ file: string; status: string }> }> };
    expect(parsed.features.map((row) => row.feature)).toEqual([
      'folded-group/folded-feature', 'notes/failing', 'notes/passing', 'runs/all-pass',
      'runs/cargo-fails', 'runs/manual-only', 'runs/missing-result', 'runs/one-fails',
    ]);
    expect(parsed.features.map((row) => row.status)).toEqual(['not run', 'not run', 'not run', 'not run', 'not run', 'not run', 'not run', 'not run']);
    expect(parsed.features.find((row) => row.feature === 'runs/all-pass')?.tests).toEqual([
      { file: `${RT}/tests/a.vitest.ts`, kind: 'vitest', status: 'not run' },
      { file: `${APP}/tests/panes.rs`, kind: 'cargo', status: 'not run' },
    ]);
  });

  it('still reads an unconverted package from its old one-file-per-feature folder', () => {
    const w = oldWorld();
    const run = report(['--catalog', w.dir, '--vitest', w.vitest, '--cargo', w.cargo]);
    expect(run.stdout.split('\n').filter((line) => line !== '')).toEqual([
      'runs/all-pass   pass     automated 2/2  manual 1',
      'runs/one-fails  fail     automated 1/2  manual 0',
      'features 2: pass 1, fail 1, not run 0',
    ]);
    expect(run.status).toBe(1);
  });

  it('reads the hub catalog and every mode catalog by default, and none passes without results', () => {
    const run = report(['--json']);
    expect(run.status).toBe(0);
    const parsed = JSON.parse(run.stdout) as { features: Array<{ feature: string; status: string }> };
    expect(parsed.features.length).toBeGreaterThanOrEqual(45);
    // One feature of the hub catalog and one of each mode's.
    expect(parsed.features.map((row) => row.feature)).toEqual(expect.arrayContaining([
      'foundations/capability-report', 'cloud-agent-work/cloud-agent-work', 'definition/botmd-definition-contract',
      'runs/bot-runner', 'scheduling/launchd-installer', 'status/status-and-inbox-report',
    ]));
    expect(parsed.features.every((row) => row.status === 'not run')).toBe(true);
  });

  it('refuses a missing catalog and a results file that does not read', () => {
    expect(report(['--catalog', '/nonexistent/catalog']).status).toBe(2);
    const w = convertedWorld();
    writeFileSync(w.vitest, 'not json');
    const bad = report(['--catalog', w.dir, '--vitest', w.vitest]);
    expect(bad.status).toBe(2);
    expect(bad.stderr).toContain('capability-report: results-unreadable');
  });
});
