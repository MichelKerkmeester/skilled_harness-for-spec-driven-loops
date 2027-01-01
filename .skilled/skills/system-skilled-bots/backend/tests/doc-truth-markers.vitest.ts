// ───────────────────────────────────────────────────────────────────
// MODULE: Doc Truth Marker Tests
// ───────────────────────────────────────────────────────────────────
//
// The three bots guides print the commands an operator runs, and a guide
// that drifts from the code it describes fails nobody: it just sends the
// operator to a command that no longer works. These cases hand the guides
// to the deep-loop marker rule, which owns every `verified-by` check, so
// the guidance is checked by the skill that defines the marker instead of
// a second copy of the rule here.
//
// The benchmark section that teaches a recording is held to the same rule,
// and the recorder it names is run once against a fixture, so the command
// the guide prints is one that has actually written a run.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { cleanupTemp, HAS_SKILLED, isolatedEnv, tempDir } from './support.js';

const SKILL = resolve(import.meta.dirname, '..', '..');
const REPO = resolve(SKILL, '..', '..', '..');
const CHECKER = join(REPO, '.skilled', 'skills', 'system-deep-loop', 'runtime', 'scripts', 'check-documentation-drift.cjs');
const RECORDER = join(REPO, '.skilled', 'skills', 'sk-doc', 'sk-create-manual-testing-playbook', 'scripts', 'record-playbook-run.cjs');
const PARENT_SKILL_CHECK = join(REPO, '.skilled', 'commands', 'doctor', 'scripts', 'parent-skill-check.cjs');
const BENCHMARK_README = join(SKILL, 'manual-testing-playbook', 'z_benchmark', 'README.md');
const PLAYBOOK = join(SKILL, 'manual-testing-playbook', 'manual-testing-playbook.md');
const TESTS_README = join(SKILL, 'backend', 'tests', 'README.md');
const requireScript = createRequire(import.meta.url);

interface MarkerFence {
  open: number;
  close: number | null;
  lang: string;
  bodyStart: number;
  bodyEnd: number;
}

interface Marker {
  kind: string;
  value: string;
  line: number;
  fence: MarkerFence | null;
}

// A tree without the deep-loop checker or the sk-doc recorder still loads this file, so only the cases that run one of them stand down there.
const HAS_CHECKER = existsSync(CHECKER);

const checker = HAS_CHECKER
  ? (requireScript(CHECKER) as {
      scanMarkers: (lines: string[]) => Marker[];
      verifiedByErrors?: (paths: string[]) => string[];
    })
  : null;

const scanMarkers = checker?.scanMarkers ?? (() => []);

/**
 * The markers a guide carries, read by the deep-loop parser. The parser owns
 * what a marker is, so a guide's markers and the checker's idea of them can
 * never disagree.
 */
function verifiedByMarkers(text: string): Marker[] {
  return scanMarkers(text.split(/\r?\n/u)).filter((marker) => marker.kind === 'verified-by');
}

/**
 * The deep-loop marker rule, or a failure that names what is missing. A rule
 * this suite cannot reach is a check that silently stops happening, so the
 * absence fails here rather than leaving the guides unread.
 */
function markerRule(): (paths: string[]) => string[] {
  const rule = checker?.verifiedByErrors;
  if (typeof rule !== 'function') {
    throw new Error(
      `${CHECKER} exports no verified-by rule over a file list: expected `
      + 'verifiedByErrors(paths: string[]), which the deep-loop checker must export for the bots '
      + 'guides to be checked by its rule rather than by a copy of it here',
    );
  }
  return rule;
}

/** A guide fixture whose one marker sits above a fence that runs a real script. */
function guideWithMarker(root: string, name: string, markerValue: string): string {
  const file = join(root, name);
  writeFileSync(file, [
    `<!-- verified-by: ${markerValue} -->`,
    '',
    '```bash',
    'node .skilled/bin/bots.cjs setup --check',
    '```',
    '',
  ].join('\n'));
  return file;
}

/** The walk-step command the install guide prints, as the fixture fence runs it. */
const FENCE_SCRIPT = 'bots.cjs';
const ABSENT_TARGET = '.skilled/skills/system-skilled-bots/backend/tests/absent-marker-target.ts';
const UNRELATED_TARGET = '.skilled/skills/system-skilled-bots/backend/tests/support.ts';

/** The marker count each guide is planned to carry, one per tested fence. */
const GUIDES: { name: string; markers: number }[] = [
  { name: 'README.md', markers: 1 },
  { name: 'INSTALL-GUIDE.md', markers: 3 },
  { name: 'USER-GUIDE.md', markers: 6 },
];

interface RecorderFixture {
  playbookRoot: string;
  reportsDir: string;
  results: string;
}

/**
 * A temp skill tree holding a playbook, two scenarios, a synthetic reports index and a
 * two-row results CSV. The index is written here rather than copied from the repository
 * so the case proves the recorder adds a row, not that the repository has one row.
 */
function recorderFixture(prefix: string): RecorderFixture {
  const root = tempDir(prefix);
  const skillRoot = join(root, 'system-skilled-bots');
  const playbookRoot = join(skillRoot, 'manual-testing-playbook');
  const reportsDir = join(skillRoot, 'manual-testing-playbook', 'z_benchmark', 'reports');
  const scenarios = join(playbookRoot, 'scenarios');
  mkdirSync(scenarios, { recursive: true });
  mkdirSync(reportsDir, { recursive: true });
  writeFileSync(join(playbookRoot, 'manual-testing-playbook.md'), '# Fixture Playbook\n');
  for (const id of ['BOT-901', 'BOT-902']) {
    writeFileSync(join(scenarios, `${id}-fixture.md`), [
      '---',
      `id: ${id}`,
      'title: "Fixture scenario"',
      '---',
      '',
      `# ${id}: Fixture scenario`,
      '',
    ].join('\n'));
  }
  writeFileSync(join(reportsDir, 'README.md'), [
    '---',
    'title: "Fixture Benchmark Reports"',
    '---',
    '',
    '# Fixture Benchmark Reports',
    '',
    '| Executed | Folder | Runtime | Result | Verdict | Source |',
    '|---|---|---|---|---|---|',
    '| 2026-01-01 | [`2026-01-01--fixture--seed/`](./2026-01-01--fixture--seed/README.md) | fixture runtime | 1 PASS | **PASS** | `source.md` in the run folder |',
    '',
  ].join('\n'));
  const results = join(root, 'results.csv');
  writeFileSync(results, [
    'scenario_id,verdict,reason,evidence',
    'BOT-901,PASS,,proof/bot-901',
    'BOT-902,FAIL,no routing row,proof/bot-902',
    '',
  ].join('\n'));
  return { playbookRoot, reportsDir, results };
}

afterEach(cleanupTemp);

describe('bots guide doc truth', () => {
  it.skipIf(!HAS_SKILLED)('finds the marker count each guide is planned to carry (needs the deep-loop documentation checker)', () => {
    const counts = GUIDES.map((guide) => verifiedByMarkers(readFileSync(join(SKILL, guide.name), 'utf8')).length);
    expect(counts).toEqual(GUIDES.map((guide) => guide.markers));
  });

  it.skipIf(!HAS_SKILLED)('passes the deep-loop rule over the three guides (needs the deep-loop documentation checker)', () => {
    const errors = markerRule()(GUIDES.map((guide) => join(SKILL, guide.name)));
    expect(errors).toEqual([]);
  });

  it.skipIf(!HAS_SKILLED)('passes the parent-skill check on the bots hub (needs the doctor parent-skill check script)', () => {
    const run = spawnSync(process.execPath, [
      PARENT_SKILL_CHECK,
      '.skilled/skills/system-skilled-bots',
    ], {
      cwd: REPO,
      encoding: 'utf8',
      env: isolatedEnv(),
      timeout: 60_000,
    });
    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);
    expect(run.stdout).toContain('OK: parent-skill-check');
  });

  it.skipIf(!HAS_SKILLED)('reports a broken marker whose target file is missing (needs the deep-loop documentation checker)', () => {
    const root = tempDir('bots-guide-');
    const file = guideWithMarker(root, 'USER-GUIDE.md', ABSENT_TARGET);
    const errors = markerRule()([file]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('USER-GUIDE.md:1:');
    expect(errors[0]).toContain(ABSENT_TARGET);
  });

  it.skipIf(!HAS_SKILLED)('reports a broken marker whose target never names the fence script (needs the deep-loop documentation checker)', () => {
    const root = tempDir('bots-guide-');
    const file = guideWithMarker(root, 'USER-GUIDE.md', UNRELATED_TARGET);
    const errors = markerRule()([file]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('USER-GUIDE.md:1:');
    expect(errors[0]).toContain(FENCE_SCRIPT);
  });

  it.skipIf(!HAS_SKILLED)('reports a named guide path that is not a file (needs the deep-loop documentation checker)', () => {
    const missing = '.skilled/skills/system-skilled-bots/backend/tests/absent-guide.md';
    const missingErrors = markerRule()([missing]);
    expect(missingErrors).toHaveLength(1);
    expect(missingErrors[0]).toContain(missing);
    expect(missingErrors[0]).toContain('not a file');

    const directory = '.skilled/skills/system-skilled-bots/backend/tests';
    const directoryErrors = markerRule()([directory]);
    expect(directoryErrors).toHaveLength(1);
    expect(directoryErrors[0]).toContain(directory);
    expect(directoryErrors[0]).toContain('not a file');
  });
});

describe('bots benchmark recording', () => {
  it.skipIf(!HAS_SKILLED)('documents a recording fence with both labels (needs the deep-loop documentation checker and the sk-doc recorder)', () => {
    const text = readFileSync(BENCHMARK_README, 'utf8');
    const marked = verifiedByMarkers(text)
      .filter((marker) => marker.fence !== null && marker.value.endsWith('doc-truth-markers.vitest.ts'));
    expect(marked).toHaveLength(1);
    const { bodyStart, bodyEnd } = marked[0].fence as MarkerFence;
    const fence = text.split(/\r?\n/u).slice(bodyStart - 1, bodyEnd).join('\n');
    expect(fence).toContain('record-playbook-run.cjs');
    expect(fence).toMatch(/(^|\s)--grader(\s|$)/m);
    expect(fence).toMatch(/(^|\s)--evidence-class(\s|$)/m);
    expect(text).toContain('fake-executor');
    expect(text).toContain('live-provider');
    expect(text).toContain('two run folders');

    // Every flag the fence prints is handed to the recorder, so a misspelt or dropped
    // option fails here instead of reaching a reader who copies the command.
    const fenceFlags = [...new Set(
      [...fence.matchAll(/(?:^|\s)(--[a-z][a-z-]*)(?=\s|$)/gm)].map((match) => match[1]),
    )];
    const fixture = recorderFixture('bots-fence-');
    const values: Record<string, string> = {
      '--playbook': fixture.playbookRoot,
      '--results': fixture.results,
      '--label': 'system-skilled-bots--fence',
      '--date': '2026-12-13',
      '--executor': 'stub-executor',
      '--grader': 'operator',
      '--evidence-class': 'fake-executor',
      '--base': 'deadbeef',
      '--reports': fixture.reportsDir,
    };
    const argv = [RECORDER];
    for (const flag of fenceFlags) argv.push(flag, values[flag] ?? `unsupported-${flag.slice(2)}`);
    if (!fenceFlags.includes('--reports')) argv.push('--reports', fixture.reportsDir);
    const run = spawnSync(process.execPath, argv, {
      encoding: 'utf8',
      env: isolatedEnv(),
      timeout: 60_000,
    });
    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);
  });

  it.skipIf(!HAS_SKILLED)('records the recorder labels in source.md and the index row (needs the sk-doc recorder)', () => {
    const fixture = recorderFixture('bots-benchmark-');
    const { playbookRoot, reportsDir, results } = fixture;
    const run = spawnSync(process.execPath, [
      RECORDER,
      '--playbook', playbookRoot,
      '--results', results,
      '--reports', reportsDir,
      '--label', 'manual-testing-playbook--doc-truth',
      '--date', '2026-12-13',
      '--executor', 'stub-executor',
      '--grader', 'operator',
      '--evidence-class', 'fake-executor',
      '--base', 'deadbeef',
    ], { encoding: 'utf8', env: isolatedEnv(), timeout: 60_000 });
    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);

    const runDir = join(reportsDir, '2026-12-13--manual-testing-playbook--doc-truth');
    const source = readFileSync(join(runDir, 'source.md'), 'utf8');
    expect(source).toContain('| Grader | operator |');
    expect(source).toContain('| Evidence class | fake-executor |');

    const rows = readFileSync(join(reportsDir, 'README.md'), 'utf8')
      .split(/\r?\n/u)
      .filter((line) => line.startsWith('| 20'));
    expect(rows).toHaveLength(2);
    const cells = (row: string): string[] => row.split('|').slice(1, -1).map((name) => name.trim());
    expect(cells(rows[0])).toHaveLength(6);
    expect(cells(rows[0])).toHaveLength(cells(rows[1]).length);
    expect(cells(rows[0])[0]).toBe('2026-12-13');
  });

  it('docs point at the labels from the playbook and the test index', () => {
    const completion = readFileSync(PLAYBOOK, 'utf8').split(/\r?\n/u).find((line) => line.includes('**COMPLETION**'));
    expect(completion).toContain('--grader');
    expect(completion).toContain('--evidence-class');
    expect(readFileSync(TESTS_README, 'utf8')).toContain('doc-truth-markers.vitest.ts');
  });
});
