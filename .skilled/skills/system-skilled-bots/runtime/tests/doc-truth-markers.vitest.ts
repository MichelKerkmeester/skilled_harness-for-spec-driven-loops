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
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { cleanupTemp, isolatedEnv, tempDir } from './support.js';

const SKILL = resolve(import.meta.dirname, '..', '..');
const REPO = resolve(SKILL, '..', '..', '..');
const CHECKER = join(REPO, '.skilled', 'skills', 'system-deep-loop', 'runtime', 'scripts', 'check-documentation-drift.cjs');
const RECORDER = join(REPO, '.skilled', 'skills', 'sk-doc', 'sk-create-manual-testing-playbook', 'scripts', 'record-playbook-run.cjs');
const REPORTS_INDEX = join(SKILL, 'benchmark', 'reports', 'README.md');
const BENCHMARK_README = join(SKILL, 'benchmark', 'README.md');
const PLAYBOOK = join(SKILL, 'manual-testing-playbook', 'manual-testing-playbook.md');
const TESTS_README = join(SKILL, 'runtime', 'tests', 'README.md');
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

const checker = requireScript(CHECKER) as {
  scanMarkers: (lines: string[]) => Marker[];
  verifiedByErrors?: (paths: string[]) => string[];
};

const { scanMarkers } = checker;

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
  const rule = checker.verifiedByErrors;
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
const ABSENT_TARGET = '.skilled/skills/system-skilled-bots/runtime/tests/absent-marker-target.ts';
const UNRELATED_TARGET = '.skilled/skills/system-skilled-bots/runtime/tests/support.ts';

/** The marker count each guide is planned to carry, one per tested fence. */
const GUIDES: { name: string; markers: number }[] = [
  { name: 'README.md', markers: 1 },
  { name: 'INSTALL-GUIDE.md', markers: 3 },
  { name: 'USER-GUIDE.md', markers: 6 },
];

afterEach(cleanupTemp);

describe('bots guide doc truth', () => {
  it('finds the marker count each guide is planned to carry', () => {
    const counts = GUIDES.map((guide) => verifiedByMarkers(readFileSync(join(SKILL, guide.name), 'utf8')).length);
    expect(counts).toEqual(GUIDES.map((guide) => guide.markers));
  });

  it('passes the deep-loop rule over the three guides', () => {
    const errors = markerRule()(GUIDES.map((guide) => join(SKILL, guide.name)));
    expect(errors).toEqual([]);
  });

  it('reports a broken marker whose target file is missing', () => {
    const root = tempDir('bots-guide-');
    const file = guideWithMarker(root, 'USER-GUIDE.md', ABSENT_TARGET);
    const errors = markerRule()([file]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('USER-GUIDE.md:1:');
    expect(errors[0]).toContain(ABSENT_TARGET);
  });

  it('reports a broken marker whose target never names the fence script', () => {
    const root = tempDir('bots-guide-');
    const file = guideWithMarker(root, 'USER-GUIDE.md', UNRELATED_TARGET);
    const errors = markerRule()([file]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('USER-GUIDE.md:1:');
    expect(errors[0]).toContain(FENCE_SCRIPT);
  });
});

describe('bots benchmark recording', () => {
  it('documents a recording fence with both labels', () => {
    const text = readFileSync(BENCHMARK_README, 'utf8');
    const marked = verifiedByMarkers(text)
      .filter((marker) => marker.fence !== null && marker.value.endsWith('doc-truth-markers.vitest.ts'));
    expect(marked).toHaveLength(1);
    const { bodyStart, bodyEnd } = marked[0].fence as MarkerFence;
    const fence = text.split(/\r?\n/u).slice(bodyStart - 1, bodyEnd).join('\n');
    expect(fence).toContain('record-playbook-run.cjs');
    expect(fence).toContain('--grader');
    expect(fence).toContain('--evidence-class');
    expect(text).toContain('fake-executor');
    expect(text).toContain('live-provider');
    expect(text).toContain('two run folders');
  });

  it('records the recorder labels in source.md and the index row', () => {
    const root = tempDir('bots-benchmark-');
    const skillRoot = join(root, 'system-skilled-bots');
    const playbookRoot = join(skillRoot, 'manual-testing-playbook');
    const reportsDir = join(skillRoot, 'benchmark', 'reports');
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
    copyFileSync(REPORTS_INDEX, join(reportsDir, 'README.md'));
    const results = join(root, 'results.csv');
    writeFileSync(results, [
      'scenario_id,verdict,reason,evidence',
      'BOT-901,PASS,,proof/bot-901',
      'BOT-902,FAIL,no routing row,proof/bot-902',
      '',
    ].join('\n'));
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
    const completion = readFileSync(PLAYBOOK, 'utf8').split(/\r?\n/u)[11];
    expect(completion).toContain('--grader');
    expect(completion).toContain('--evidence-class');
    expect(readFileSync(TESTS_README, 'utf8')).toContain('doc-truth-markers.vitest.ts');
  });
});
