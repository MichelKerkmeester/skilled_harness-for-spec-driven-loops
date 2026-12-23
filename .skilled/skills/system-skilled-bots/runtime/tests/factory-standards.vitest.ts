// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Standards Rule Tests
// ───────────────────────────────────────────────────────────────────
//
// Which rule file is checked today and with which code, and which answers of
// the bot are believed. Every case reads commits of a temporary repository,
// with a small mode registry in the place of the real one. The restart cases
// end a real cycle between two writes and count what the next one leaves.

import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { buildRuleIssue } from '../factory/outgoing-text.js';
import {
  chooseHeldBack, chooseReports, chooseStandardsCheck, needsIssue, parseStandardsAnswer, parseStandardsState, recordStandardsCheck, withoutHeldBack,
} from '../factory/rules/standards.js';
import { writeStateFile } from '../lib/state-root.js';
import {
  approveWorldBots, commitToBase, makeFactoryWorld, stubRuns, WORLD_APP, WORLD_IDENTITY, WORLD_TRACKERS, worldGit, worldSecrets, writeFiles,
} from './support/factory-support.js';
import { startFakeGithub } from './support/fake-github.js';
import { cleanupTemp, isolatedEnv, tempDir } from './support.js';

import type { Checkpoint } from '../factory/feeder.js';
import type { WorkItem } from '../factory/records.js';
import type { StandardsCheck, StandardsChoiceInput, StandardsFinding, StandardsState } from '../factory/rules/standards.js';
import type { FactoryWorld } from './support/factory-support.js';
import type { FakeGithub } from './support/fake-github.js';

afterEach(cleanupTemp);

// ───────────────────────────────────────────────────────────────────
// 1. FIXTURES
// ───────────────────────────────────────────────────────────────────

const HUB = '.skilled/skills/sk-code/';
const TS_RULE = `${HUB}skilled/ts.md`;
const WEB_RULE = `${HUB}web/web.md`;
const DEFAULTS = `${HUB}sk-code-quality/assets/quality-defaults.json`;
const FLOOR_RULE = `${HUB}shared/floor.md`;
const SPEC_RULE = '.skilled/skills/spec-kit/docs/spec.md';
const TODAY = '2026-12-22';

const SKILLED_MODE = {
  workflowMode: 'skilled', packetKind: 'surface', packet: 'skilled',
  surfaceDetection: { label: 'SKILLED', role: 'fallback', pathMarkers: ['.skilled/'], fileMarkers: [], contentMarkers: [] },
  quality: { checklists: [{ extensions: ['.ts'], file: 'skilled/ts.md' }] },
};
const WEB_MODE = {
  workflowMode: 'web', packetKind: 'surface', packet: 'web',
  surfaceDetection: { label: 'WEB', role: 'specific', pathMarkers: [], fileMarkers: ['.css'], contentMarkers: [] },
  quality: { checklists: [{ extensions: ['.css'], file: 'web/web.md' }] },
};
const REVIEW_MODE = { workflowMode: 'review', packetKind: 'workflow', packet: 'review' };

const registry = (...modes: object[]): string => JSON.stringify({ skill: 'sk-code', modes });
const defaults = (...checklists: object[]): string => JSON.stringify({ schemaVersion: 1, checklists });
const FLOOR_ROW = { file: 'hub:sk-code/shared/floor.md', why: 'floor', paths: ['**'] };
const SPEC_ROW = { file: 'hub:spec-kit/docs/spec.md', why: 'specs', paths: ['specs/**'], hubRepo: true };

const TS_TEXT = [
  '# Rules', '', 'See [more](./more.md) and [shared](../shared/base.md).', '',
  '## P0 blockers', '', '### Header', '', 'Every file starts with a header.', '',
  '## P1 required', '', '- Use   two spaces', '  for indentation.', '', 'Run `scripts/gone.sh --old` first.',
  'Run `scripts/check.sh --quick` too.', 'Read `docs/old.md` and `web/web.md` and `dist/out.js`.', 'Never use tabs.', 'Never commit `build/` output.', '',
].join('\n');

interface Repo {
  folder: string;
  env: NodeJS.ProcessEnv;
  commit: (files: Record<string, string>, removed?: string[]) => string;
}

function makeRepo(): Repo {
  const folder = tempDir('standards-');
  const env: NodeJS.ProcessEnv = {
    ...isolatedEnv(),
    GIT_AUTHOR_NAME: 'Test Person', GIT_AUTHOR_EMAIL: 'person@example.invalid',
    GIT_COMMITTER_NAME: 'Test Person', GIT_COMMITTER_EMAIL: 'person@example.invalid',
  };
  const git = (...args: string[]): string => worldGit({ env }, folder, ...args);
  git('init', '-q', '-b', 'main');
  return {
    folder,
    env,
    commit: (files, removed = []) => {
      writeFiles(folder, files);
      for (const path of removed) rmSync(join(folder, path));
      git('add', '-A');
      git('commit', '-q', '-m', 'chore: change');
      return git('rev-parse', 'HEAD');
    },
  };
}

const numbered = (count: number, text: string, folder = 'web'): Record<string, string> =>
  Object.fromEntries(Array.from({ length: count }, (_, at) => [`${folder}/f${String(at).padStart(3, '0')}.css`, text]));

/** The hub every case starts from. Only the web rule governs code of the project itself. */
const hubFiles = (...modes: object[]): Record<string, string> => ({
  [`${HUB}mode-registry.json`]: registry(...modes),
  [DEFAULTS]: defaults(),
  [TS_RULE]: TS_TEXT,
  [WEB_RULE]: '# Web\n\n## Rules\n\nUse tokens.\n',
});

function inputOf(repo: Repo, commit: string, over: Partial<StandardsChoiceInput> = {}): StandardsChoiceInput {
  return {
    repository: repo.folder, env: repo.env, commit, scratchRoot: tempDir('standards-scratch-'), ruleChanges: false,
    today: TODAY, items: [], openPullRequests: { ok: true, value: [] }, state: { version: 1, rules: {} }, ...over,
  };
}

function checkOf(input: StandardsChoiceInput): StandardsCheck {
  const choice = chooseStandardsCheck(input);
  if (choice.kind !== 'check') throw new Error(`${choice.reason} ${choice.detail ?? ''}`);
  return choice.check;
}

const after = (check: StandardsCheck, state: StandardsState = { version: 1, rules: {} }): StandardsState =>
  recordStandardsCheck(state, check, { word: 'no-change', isUsable: true, pending: [] });

// ───────────────────────────────────────────────────────────────────
// 2. CHOICE
// ───────────────────────────────────────────────────────────────────

describe('choice of the rule file', () => {
  it('takes a rule file that the registry gained, with no other change', () => {
    const repo = makeRepo();
    const first = repo.commit({ ...hubFiles(WEB_MODE, SKILLED_MODE), 'web/a.css': 'a{}\n', 'src/a.vue': '<a/>\n' });
    const state = after(checkOf(inputOf(repo, first)));
    const vue = {
      workflowMode: 'vue', packetKind: 'surface', packet: 'vue',
      surfaceDetection: { label: 'VUE', role: 'specific', fileMarkers: ['.vue'] },
      quality: { checklists: [{ extensions: ['.vue'], file: 'vue/vue.md' }] },
    };
    const next = repo.commit({ [`${HUB}mode-registry.json`]: registry(WEB_MODE, vue, SKILLED_MODE), [`${HUB}vue/vue.md`]: '# Vue\n' });
    const check = checkOf(inputOf(repo, next, { state }));
    expect(check.input).toEqual({
      mode: 'vue', ruleFile: `${HUB}vue/vue.md`, files: ['src/a.vue'], pending: [], sinceCommit: null, today: TODAY,
    });
  });

  it('never gives a project\'s own TypeScript a rule of the hub\'s own surface', () => {
    const repo = makeRepo();
    const commit = repo.commit({ ...hubFiles(SKILLED_MODE), 'src/a.ts': 'export {};\n', '.skilled/skills/x/a.ts': 'export {};\n' });
    expect(checkOf(inputOf(repo, commit, { ruleChanges: true })).governed).toEqual(['.skilled/skills/x/a.ts']);
    // Without rule changes the vendored tree is not the project's to fix, so nothing is left to govern.
    expect(chooseStandardsCheck(inputOf(repo, commit))).toEqual({
      kind: 'skip', reason: 'nothing-due', skipped: [{ ruleFile: TS_RULE, reason: 'governs-nothing' }],
    });
  });

  it('adds the workflow modes only where rule changes are on and the repository does not vendor the hub', () => {
    const repo = makeRepo();
    const packet = { [`${HUB}review/SKILL.md`]: '# Review\n', [`${HUB}review/run.cjs`]: '// Run\n' };
    const commit = repo.commit({ ...hubFiles(REVIEW_MODE), ...packet });
    const check = checkOf(inputOf(repo, commit, { ruleChanges: true }));
    expect(check.input).toMatchObject({ mode: 'review', ruleFile: `${HUB}review/SKILL.md`, files: [`${HUB}review/run.cjs`] });
    expect(chooseStandardsCheck(inputOf(repo, commit))).toMatchObject({ kind: 'skip', reason: 'nothing-due' });
    const vendoring = repo.commit({ '.speckit-index/trigger-index.json': '{}\n' });
    expect(chooseStandardsCheck(inputOf(repo, vendoring, { ruleChanges: true }))).toMatchObject({ kind: 'skip', reason: 'nothing-due' });
  });

  it('adds the default rows after the registry, and the row of the hub\'s own repository only there', () => {
    const repo = makeRepo();
    const files = {
      ...hubFiles(WEB_MODE), [DEFAULTS]: defaults(FLOOR_ROW, SPEC_ROW), [FLOOR_RULE]: '# Floor\n', [SPEC_RULE]: '# Spec\n',
      'web/a.css': 'a{}\n', 'web/a.png': 'a\0b', 'dist/a.js': 'a\n', 'specs/a.md': '# A\n', 'src/a.ts': 'a\n',
    };
    const commit = repo.commit(files);
    // The next checks go on from the state of the one before, so each due rule file gets its turn.
    const order = (over: Partial<StandardsChoiceInput>): StandardsCheck[] => {
      const checks: StandardsCheck[] = [];
      let state: StandardsState = { version: 1, rules: {} };
      for (let choice = chooseStandardsCheck(inputOf(repo, commit, over)); choice.kind === 'check';) {
        checks.push(choice.check);
        state = after(choice.check, state);
        choice = chooseStandardsCheck(inputOf(repo, commit, { ...over, state }));
      }
      return checks;
    };
    const elsewhere = order({});
    expect(elsewhere.map(({ input }) => [input.ruleFile, input.mode])).toEqual([[WEB_RULE, 'web'], [FLOOR_RULE, 'sk-code-quality']]);
    expect(elsewhere[1]?.governed).toEqual(['specs/a.md', 'src/a.ts', 'web/a.css']);
    const own = order({ ruleChanges: true });
    expect(own.map(({ input }) => input.ruleFile)).toEqual([WEB_RULE, FLOOR_RULE, SPEC_RULE]);
    expect(own[1]?.governed).toContain(WEB_RULE);
    expect(own[2]?.governed).toEqual(['specs/a.md']);
  });

  it('reads the default rows from the commit, and starts nothing when they are unreadable', () => {
    const repo = makeRepo();
    const commit = repo.commit({ ...hubFiles(), [DEFAULTS]: defaults(FLOOR_ROW), [FLOOR_RULE]: '# Floor\n', 'src/a.ts': 'a\n' });
    writeFiles(repo.folder, { [DEFAULTS]: defaults() });
    expect(checkOf(inputOf(repo, commit)).input.ruleFile).toBe(FLOOR_RULE);
    for (const text of ['{', '{}', defaults({ ...FLOOR_ROW, file: 'docs/own.md' }), defaults({ ...FLOOR_ROW, file: 'hub:../x.md' })]) {
      const broken = repo.commit({ [DEFAULTS]: text });
      expect(chooseStandardsCheck(inputOf(repo, broken))).toMatchObject({ kind: 'skip', reason: 'registry-unreadable' });
    }
  });

  it('never chooses a checklist of the repository\'s own config', () => {
    const repo = makeRepo();
    const config = 'docs/quality.json';
    const commit = repo.commit({
      ...hubFiles(WEB_MODE), 'web/a.css': 'a{}\n', 'src/a.ts': 'a\n', 'docs/own.md': '# Own\n',
      [config]: JSON.stringify({ schemaVersion: 1, checklists: [{ file: 'docs/own.md', extensions: ['.ts'] }, { file: 'hub:sk-code/web/web.md', extensions: ['.ts'] }] }),
    });
    worldGit({ env: repo.env }, repo.folder, 'config', 'skcode.qualityConfig', config);
    const check = checkOf(inputOf(repo, commit));
    expect(check.governed).toEqual(['web/a.css']);
    expect(chooseStandardsCheck(inputOf(repo, commit, { state: after(check) }))).toMatchObject({ kind: 'skip', reason: 'nothing-due' });
  });

  it('reads the commit and not the files a bot left in the folder', () => {
    const repo = makeRepo();
    const commit = repo.commit({ ...hubFiles(WEB_MODE), 'web/a.css': 'a{}\n' });
    writeFiles(repo.folder, { [`${HUB}mode-registry.json`]: registry(), 'web/b.css': 'b{}\n' });
    const input = inputOf(repo, commit);
    expect(checkOf(input).governed).toEqual(['web/a.css']);
    expect(readdirSync(input.scratchRoot)).toEqual([]);
  });

  it('reads the hub through a link when the repository commits none', () => {
    const repo = makeRepo();
    const commit = repo.commit({ 'web/a.css': 'a{}\n', '.gitignore': '.skilled\n' });
    expect(chooseStandardsCheck(inputOf(repo, commit))).toMatchObject({ kind: 'skip', reason: 'registry-unreadable' });
    symlinkSync(join(import.meta.dirname, '..', '..', '..', '..'), join(repo.folder, '.skilled'));
    const check = checkOf(inputOf(repo, commit));
    expect(check.governed).toContain('web/a.css');
    expect(check.input.ruleFile.startsWith(HUB)).toBe(true);
  });

  it('leaves out generated, binary and excluded files, and follows a shebang', () => {
    const repo = makeRepo();
    const shell = { workflowMode: 'sh', packetKind: 'surface', packet: 'sh', quality: { checklists: [{ extensions: ['.sh', '.py'], file: 'sh/sh.md' }] } };
    const commit = repo.commit({
      ...hubFiles(shell), [`${HUB}sh/sh.md`]: '# Shell\n', 'bin/run': '#!/usr/bin/env bash\n', 'bin/LICENSE': 'Text\n',
      'a.sh': 'true\n', 'b.sh': 'a\0b', 'dist/c.sh': 'true\n',
    });
    expect(checkOf(inputOf(repo, commit)).governed).toEqual(['a.sh', 'bin/run']);
  });

  it('leaves 20 places to the rotation when 60 files changed, and starts the round again', () => {
    const repo = makeRepo();
    const first = repo.commit({ ...hubFiles(WEB_MODE), ...numbered(100, 'a{}\n') });
    const one = checkOf(inputOf(repo, first));
    expect(one.input.files).toEqual(Object.keys(numbered(40, '')));
    const state = after(one);
    expect(state.rules[WEB_RULE]).toMatchObject({ looked: 40, governed: 100, offset: 40, commit: first });

    const second = repo.commit(numbered(60, 'b{}\n'));
    const two = checkOf(inputOf(repo, second, { state, today: '2026-12-30' }));
    expect(two.input.files).toHaveLength(40);
    expect(two.input.files.slice(0, 20)).toEqual(Object.keys(numbered(20, '')));
    expect(two.input.files.slice(20)).toEqual(Object.keys(numbered(60, '')).slice(40));
    expect(two.input.sinceCommit).toBe(first);
    // Forty changed files were not looked at in this check, so what the round had before does not count.
    expect(after(two, state).rules[WEB_RULE]).toMatchObject({ looked: 20, offset: 60 });
  });

  it.each([
    ['each once when the round starts at the changed ones', 120, 0],
    ['and only the changed ones that went first again when the round starts behind them', 100, 20],
  ] as const)('hands over every file before the rule file is done, %s', (_name, count, again) => {
    const repo = makeRepo();
    let state: StandardsState = { version: 1, rules: {} };
    let day = Date.parse(TODAY);
    const checksUntilSkip = (commit: string): string[][] => {
      const checks: string[][] = [];
      while (checks.length < 10) {
        const choice = chooseStandardsCheck(inputOf(repo, commit, { state, today: new Date(day).toISOString().slice(0, 10) }));
        // A week on the rule file is due again, so only finished work can skip it.
        day += 7 * 86_400_000;
        if (choice.kind === 'skip') return checks;
        checks.push(choice.check.input.files);
        state = after(choice.check, state);
      }
      throw new Error('the rule file was never done');
    };
    checksUntilSkip(repo.commit({ ...hubFiles(WEB_MODE), ...numbered(count, 'a{}\n') }));

    const checks = checksUntilSkip(repo.commit(numbered(60, 'b{}\n')));

    const all = Object.keys(numbered(count, ''));
    expect(checks).toHaveLength(3);
    expect(checks.flat().sort()).toEqual([...all, ...all.slice(0, again)].sort());
  });

  it('skips a rule file with nothing left to do, and takes it again after a change or with something pending', () => {
    const repo = makeRepo();
    const first = repo.commit({ ...hubFiles(WEB_MODE), 'web/a.css': 'a{}\n', 'web/b.css': 'b{}\n' });
    const state = after(checkOf(inputOf(repo, first)));
    const later = { state, today: '2027-01-05' };
    expect(chooseStandardsCheck(inputOf(repo, first, later))).toEqual({ kind: 'skip', reason: 'nothing-due', skipped: [] });
    const other = repo.commit({ 'README.md': '# Text\n' });
    expect(chooseStandardsCheck(inputOf(repo, other, later))).toMatchObject({ kind: 'skip', reason: 'nothing-due' });

    const pending: StandardsState = { version: 1, rules: { [WEB_RULE]: { ...state.rules[WEB_RULE], pending: [DRIFT] } } };
    expect(checkOf(inputOf(repo, first, { ...later, state: pending })).input.pending).toEqual([DRIFT]);
    const code = repo.commit({ 'web/b.css': 'c{}\n' });
    expect(checkOf(inputOf(repo, code, later)).input.files).toEqual(['web/b.css', 'web/a.css']);
    const rule = repo.commit({ 'web/b.css': 'b{}\n', [WEB_RULE]: '# Web\n\nUse no tokens.\n' });
    expect(checkOf(inputOf(repo, rule, later)).input.ruleFile).toBe(WEB_RULE);
  });

  it('starts no second check on one day and takes back one whose claim was given back', () => {
    const repo = makeRepo();
    const commit = repo.commit({ ...hubFiles(WEB_MODE), 'web/a.css': 'a{}\n' });
    const item = { id: `rules-${TODAY}`, state: 'failed', pullRequest: null } as const;
    expect(chooseStandardsCheck(inputOf(repo, commit, { items: [item] }))).toEqual({ kind: 'skip', reason: 'nothing-due', skipped: [] });
    expect(checkOf(inputOf(repo, commit, { items: [{ ...item, state: 'queued' }] })).itemId).toBe(item.id);
  });

  it('takes up an item of an earlier day that was given back, under the date of today, and starts no second check beside it', () => {
    const repo = makeRepo();
    const commit = repo.commit({ ...hubFiles(WEB_MODE), 'web/a.css': 'a{}\n' });
    const items = [{ id: `rules-${TODAY}`, state: 'queued', pullRequest: null } as const];
    const check = checkOf(inputOf(repo, commit, { items, today: '2026-12-24' }));
    expect(check).toMatchObject({ itemId: `rules-${TODAY}`, input: { today: '2026-12-24' } });

    const done = [{ ...items[0], state: 'review' } as const];
    const more = repo.commit({ [`${HUB}two/two.md`]: '# Two\n', ...hubFiles(WEB_MODE, { ...WEB_MODE, workflowMode: 'two', packet: 'two', quality: { checklists: [{ extensions: ['.css'], file: 'two/two.md' }] }, surfaceDetection: undefined }) });
    const next = { items: done, state: after(check) };
    expect(chooseStandardsCheck(inputOf(repo, more, { ...next, today: '2026-12-24' }))).toMatchObject({ kind: 'skip', reason: 'nothing-due' });
    expect(checkOf(inputOf(repo, more, { ...next, today: '2026-12-25' })).itemId).toBe('rules-2026-12-25');
  });

  it('waits 7 days, takes the oldest first and sends a failed one to the back of the line', () => {
    const repo = makeRepo();
    const second = { ...WEB_MODE, workflowMode: 'two', packet: 'two', quality: { checklists: [{ extensions: ['.css'], file: 'two/two.md' }] } };
    const commit = repo.commit({ ...hubFiles(WEB_MODE, { ...second, surfaceDetection: undefined }), [`${HUB}two/two.md`]: '# Two\n', ...numbered(50, 'a{}\n') });
    const failed = checkOf(inputOf(repo, commit));
    expect(failed.input.ruleFile).toBe(WEB_RULE);
    let state = recordStandardsCheck({ version: 1, rules: {} }, failed, { word: 'gave-up', isUsable: false, pending: [] });
    expect(state.rules[WEB_RULE]).toEqual({ at: TODAY, commit: null, ruleBlob: null, word: 'gave-up', looked: 0, governed: 50, offset: 0, pending: [] });

    const next = checkOf(inputOf(repo, commit, { state, today: '2026-12-23' }));
    expect(next.input.ruleFile).toBe(`${HUB}two/two.md`);
    state = after(next, state);
    expect(chooseStandardsCheck(inputOf(repo, commit, { state, today: '2026-12-28' }))).toMatchObject({ reason: 'nothing-due' });
    expect(checkOf(inputOf(repo, commit, { state, today: '2026-12-29' })).input.ruleFile).toBe(WEB_RULE);
  });

  it('starts nothing without the pull requests, beside an open one or on a registry it cannot read', () => {
    const repo = makeRepo();
    const commit = repo.commit({ ...hubFiles(WEB_MODE), 'web/a.css': 'a{}\n' });
    const items = [{ id: 'rules-2026-12-10', state: 'review', pullRequest: 7 } as const];
    expect(chooseStandardsCheck(inputOf(repo, commit, { openPullRequests: { ok: false, reason: 'github-timeout' } })))
      .toMatchObject({ kind: 'skip', reason: 'pull-query-failed' });
    expect(chooseStandardsCheck(inputOf(repo, commit, { items, openPullRequests: { ok: true, value: [7] } })))
      .toMatchObject({ kind: 'skip', reason: 'standards-open' });
    expect(chooseStandardsCheck(inputOf(repo, commit, { items })).kind).toBe('check');
    for (const text of ['{', '{}', registry({ ...WEB_MODE, quality: { checklists: [{ extensions: ['.css'], file: '../../../x.md' }] } })]) {
      const broken = repo.commit({ [`${HUB}mode-registry.json`]: text });
      expect(chooseStandardsCheck(inputOf(repo, broken))).toMatchObject({ kind: 'skip', reason: 'registry-unreadable' });
    }
  });

  it('names a rule file that the registry lists and the commit does not hold', () => {
    const repo = makeRepo();
    const commit = repo.commit({ [`${HUB}mode-registry.json`]: registry(WEB_MODE), [DEFAULTS]: defaults(), 'web/a.css': 'a{}\n' });
    expect(chooseStandardsCheck(inputOf(repo, commit))).toMatchObject({ skipped: [{ ruleFile: WEB_RULE, reason: 'rule-file-missing' }] });
  });

  it('starts nothing when git cannot read the commit', () => {
    const repo = makeRepo();
    repo.commit(hubFiles(WEB_MODE));
    const input = inputOf(repo, 'f'.repeat(40));
    expect(chooseStandardsCheck(input)).toMatchObject({ kind: 'skip', reason: 'registry-unreadable' });
    expect(existsSync(join(input.scratchRoot, 'standards-tree'))).toBe(false);
  });

  it('reads back the record it wrote and refuses a damaged one by its field', () => {
    const repo = makeRepo();
    const commit = repo.commit({ ...hubFiles(WEB_MODE), 'web/a.css': 'a{}\n' });
    const state = after(checkOf(inputOf(repo, commit)));
    expect(parseStandardsState(JSON.parse(JSON.stringify(state)))).toEqual({ ok: true, value: state });
    const damaged = { version: 1, rules: { [WEB_RULE]: { ...state.rules[WEB_RULE], offset: -1 } } };
    expect(parseStandardsState(damaged)).toEqual({ ok: false, reason: 'standards-invalid', detail: `${WEB_RULE}.offset` });
    expect(parseStandardsState({ version: 2, rules: {} })).toEqual({ ok: false, reason: 'standards-invalid', detail: 'version' });
  });
});

// ───────────────────────────────────────────────────────────────────
// 3. FINDINGS
// ───────────────────────────────────────────────────────────────────

const DRIFT: StandardsFinding = {
  verdict: 'code-drift', title: 'Tabs in one file', ruleFile: TS_RULE, ruleText: 'Never use tabs.',
  evidence: [{ path: 'src/a.ts', line: 2, shows: 'A tab' }], why: 'The rule holds.', fixed: true,
};
const OUTDATED = {
  verdict: 'rule-outdated', title: 'Old rule', ruleFile: TS_RULE, ruleText: 'Never use tabs.', proposedText: 'Use tabs.', why: 'It moved.',
} as const;
const PRACTICE = {
  ...OUTDATED, basis: 'practice', evidence: ['a', 'b', 'c', 'd', 'e'].map((name) => ({ path: `src/${name}.ts`, line: 1, shows: 'Tabs' })),
} as const;
const missing = (kind: string, value: string, ruleText: string, script?: string): object =>
  ({ ...OUTDATED, basis: 'broken', ruleText, missing: { kind, value, ...(script === undefined ? {} : { in: script }) } });

interface Judged {
  folder: string;
  parse: (...findings: object[]) => ReturnType<typeof parseStandardsAnswer>;
  raw: (answer: string) => ReturnType<typeof parseStandardsAnswer>;
}

function judged(): Judged {
  const repo = makeRepo();
  const code = Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f'].map((name) => [`src/${name}.ts`, 'one\ntwo\n']));
  const commit = repo.commit({
    ...hubFiles(SKILLED_MODE), ...code, '.gitignore': 'dist/\nbuild/\n', 'docs/a.md': '# A\n',
    'scripts/check.sh': '#!/bin/sh\n# --quick-look\n', 'scripts/full.sh': '#!/bin/sh\n# --quick\n',
    [`${HUB}skilled/more.md`]: '# More\n\nAlways use tabs.\n', [`${HUB}skilled/lone.md`]: '# Lone\n\nNever use tabs.\n',
    [`${HUB}shared/base.md`]: '# Base\n\nKeep it short.\n',
  });
  // The run edits files after the commit, and the answer still speaks of the commit.
  writeFiles(repo.folder, { 'src/a.ts': 'one\n', 'src/new.ts': 'new\n' });
  const governed = Object.keys(code).filter((path) => path !== 'src/f.ts');
  const raw: Judged['raw'] = (answer) =>
    parseStandardsAnswer(answer, { repository: repo.folder, env: repo.env, commit, ruleFile: TS_RULE, governed });
  return { folder: repo.folder, raw, parse: (...findings) => raw(answerOf(findings)) };
}

const answerOf = (findings: readonly object[], notJudged: unknown = []): string =>
  `Looked at it.\n\n\`\`\`json\n${JSON.stringify({ findings, notJudged }, null, 2)}\n\`\`\`\n\nFACTORY-RESULT: done: fixed one\n`;

const invalid = (detail: string): object => ({ ok: false, reason: 'finding-invalid', detail });

describe('finding', () => {
  it('reads an answer with every verdict, and one without a finding', () => {
    const { parse, raw } = judged();
    const unclear = { ...DRIFT, verdict: 'unclear', fixed: false, ruleText: 'Use two spaces for indentation.' };
    const read = parse(DRIFT, unclear, missing('path', 'docs/old.md', 'Read `docs/old.md` and'));
    if (!read.ok) throw new Error(read.detail);
    expect(read.value.findings.map(({ verdict }) => verdict)).toEqual(['code-drift', 'unclear', 'rule-outdated']);
    expect(read.value.findings[0]).toEqual(DRIFT);
    expect(raw(answerOf([], ['The rest'])).ok && raw(answerOf([], ['The rest']))).toEqual({ ok: true, value: { findings: [], notJudged: ['The rest'] } });
    expect(raw(`${JSON.stringify({ findings: [], notJudged: [] }, null, 2)}\nFACTORY-RESULT: no-change: clean`).ok).toBe(true);
  });

  it('refuses an answer without exactly one readable block', () => {
    const { raw } = judged();
    for (const answer of ['Nothing.', answerOf([]) + answerOf([]), '```json\n{"findings": [\n```\n', '```json\n{}']) {
      expect(raw(answer)).toMatchObject({ ok: false, reason: 'finding-invalid' });
    }
    expect(raw(answerOf([], 'none'))).toEqual(invalid('notJudged'));
  });

  it('refuses a wrong field, an unknown key and a fixed mark that is not on drift', () => {
    const { parse } = judged();
    expect(parse({ ...DRIFT, verdict: 'fine' })).toEqual(invalid('findings[0].verdict'));
    expect(parse({ ...DRIFT, why: ' ' })).toEqual(invalid('findings[0].why'));
    expect(parse({ ...DRIFT, fixed: undefined })).toEqual(invalid('findings[0].fixed'));
    expect(parse({ ...DRIFT, verdict: 'unclear' })).toEqual(invalid('findings[0].fixed'));
    expect(parse({ ...DRIFT, note: 'x' })).toEqual(invalid('findings[0]: unknown key'));
    expect(parse({ ...PRACTICE, basis: 'habit' })).toEqual(invalid('findings[0].basis'));
    expect(parse({ ...PRACTICE, proposedText: 'Never  use tabs.' })).toEqual(invalid('findings[0].proposedText'));
  });

  it('takes a rule text from the rule file or a file it links to in the same mode or the shared folder', () => {
    const { parse } = judged();
    expect(parse({ ...DRIFT, ruleFile: `${HUB}skilled/more.md`, ruleText: 'Always use tabs.' }).ok).toBe(true);
    expect(parse({ ...DRIFT, ruleFile: `${HUB}shared/base.md`, ruleText: 'Keep it short.' }).ok).toBe(true);
    expect(parse({ ...DRIFT, ruleFile: `${HUB}skilled/lone.md` })).toEqual(invalid('findings[0].ruleFile'));
    expect(parse({ ...DRIFT, ruleFile: 'docs/a.md', ruleText: '# A' })).toEqual(invalid('findings[0].ruleFile'));
    expect(parse({ ...DRIFT, ruleText: 'Never use tab.' })).toEqual(invalid('findings[0].ruleText'));
  });

  it('takes a linked rule of the same skill when a default row names a file outside the hub', () => {
    const repo = makeRepo();
    const other = '.skilled/skills/other/x.md';
    const commit = repo.commit({
      [SPEC_RULE]: '# Spec\n\n[more](more.md) [other](../../other/x.md)\n', '.skilled/skills/spec-kit/docs/more.md': 'Keep it.\n',
      [other]: 'Keep it.\n', 'src/a.ts': 'one\ntwo\n',
    });
    const parse = (ruleFile: string): ReturnType<typeof parseStandardsAnswer> => parseStandardsAnswer(
      answerOf([{ ...DRIFT, ruleFile, ruleText: 'Keep it.' }]), { repository: repo.folder, env: repo.env, commit, ruleFile: SPEC_RULE, governed: [] },
    );
    expect(parse('.skilled/skills/spec-kit/docs/more.md').ok).toBe(true);
    expect(parse(other)).toEqual(invalid('findings[0].ruleFile'));
  });

  it('refuses a rule text that an issue could not hold unchanged', () => {
    const repo = makeRepo();
    const ruleText = 'Never write Generated with [Claude Code].';
    const commit = repo.commit({ [TS_RULE]: `# Rules\n\n${ruleText}\n`, 'src/a.ts': 'one\ntwo\n' });
    expect(parseStandardsAnswer(answerOf([{ ...DRIFT, ruleText }]), { repository: repo.folder, env: repo.env, commit, ruleFile: TS_RULE, governed: [] }))
      .toEqual(invalid('findings[0].ruleText'));
  });

  it('refuses evidence that the checked commit does not hold', () => {
    const { parse } = judged();
    const at = (path: string, line: number): object => ({ ...DRIFT, evidence: [{ path, line, shows: 'x' }] });
    expect(parse(at('src/a.ts', 2)).ok).toBe(true);
    for (const wrong of [at('src/a.ts', 3), at('src/a.ts', 0), at('src/new.ts', 1), at('src', 1), at('../a.ts', 1), at('/etc/hosts', 1)]) {
      expect(parse(wrong)).toEqual(invalid('findings[0].evidence[0]'));
    }
    expect(parse({ ...DRIFT, evidence: [] })).toEqual(invalid('findings[0].evidence'));
  });

  it('believes a broken rule only when what it names is gone', () => {
    const { parse } = judged();
    const gone = 'Run `scripts/gone.sh --old` first.';
    const check = 'Run `scripts/check.sh --quick` too.';
    const paths = 'Read `docs/old.md` and `web/web.md` and `dist/out.js`.';
    expect(parse(missing('script', 'scripts/gone.sh', gone)).ok).toBe(true);
    // The script holds --quick-look, which is another flag.
    expect(parse(missing('flag', '--quick', check, 'scripts/check.sh')).ok).toBe(true);
    for (const wrong of [
      missing('script', 'scripts/check.sh', check),
      missing('path', 'docs/other.md', paths),
      missing('path', 'web/web.md', paths),
      missing('path', 'dist/out.js', paths),
      missing('path', 'old', gone),
      missing('flag', '--quick', check, 'scripts/full.sh'),
      missing('flag', '--quick', check, 'scripts/gone.sh'),
      missing('flag', '--quick', check),
      { ...OUTDATED, basis: 'broken' },
    ]) expect(parse(wrong)).toEqual(invalid('findings[0].missing'));
  });

  it('believes no missing path for a plain word of the rule, and asks the committed ignore files', () => {
    const { parse, folder } = judged();
    expect(parse(missing('path', 'tabs', 'Never use tabs.'))).toEqual(invalid('findings[0].missing'));
    expect(parse(missing('path', 'build/', 'Never commit `build/` output.'))).toEqual(invalid('findings[0].missing'));
    // A run that rewrites the ignore file does not turn a build output into a missing file.
    writeFiles(folder, { '.gitignore': '' });
    const paths = 'Read `docs/old.md` and `web/web.md` and `dist/out.js`.';
    expect(parse(missing('path', 'dist/out.js', paths))).toEqual(invalid('findings[0].missing'));
  });

  it('refuses hostile values by their field and never throws', () => {
    const { parse, folder } = judged();
    const noText = { toString: 'x', valueOf: 'x' };
    expect(parse({ ...PRACTICE, ruleText: noText })).toEqual(invalid('findings[0].ruleText'));
    expect(parse({ ...DRIFT, ruleText: 'a b '.repeat(100_000) })).toEqual(invalid('findings[0].ruleText'));
    expect(parse(missing('path', 'a/'.repeat(1_000_000), 'Never use tabs.'))).toEqual(invalid('findings[0].missing'));

    const repo = makeRepo();
    const commit = repo.commit({ 'src/a.ts': 'one\n', '.gitignore': '.skilled\n' });
    symlinkSync(join(folder, '.skilled'), join(repo.folder, '.skilled'));
    for (const path of ['.skilled/a\0b', `.skilled/${'a'.repeat(5000)}`]) {
      const answer = answerOf([{ ...DRIFT, evidence: [{ path, line: 1, shows: 'x' }] }]);
      expect(parseStandardsAnswer(answer, { repository: repo.folder, env: repo.env, commit, ruleFile: TS_RULE, governed: [] }))
        .toEqual(invalid('findings[0].evidence[0]'));
    }
  });

  it('sees a P0 heading in a file with Windows line ends', () => {
    const repo = makeRepo();
    const code = Object.fromEntries(PRACTICE.evidence.map(({ path }) => [path, 'one\n']));
    const commit = repo.commit({ ...code, [TS_RULE]: TS_TEXT.replaceAll('\n', '\r\n') });
    const read = parseStandardsAnswer(
      answerOf([{ ...PRACTICE, ruleText: 'Every file starts with a header.' }]),
      { repository: repo.folder, env: repo.env, commit, ruleFile: TS_RULE, governed: Object.keys(code) },
    );
    expect(read.ok && read.value.findings[0]?.verdict).toBe('unclear');
  });

  it('believes a contradiction only when the other text exists', () => {
    const { parse } = judged();
    const against = (file: string, text: string): object => ({ ...OUTDATED, basis: 'contradiction', otherRule: { file, text } });
    expect(parse(against(`${HUB}skilled/more.md`, 'Always use tabs.')).ok).toBe(true);
    for (const wrong of [against(`${HUB}skilled/more.md`, 'Always use spaces.'), against('docs/none.md', 'x'), against(TS_RULE, 'Never use tabs.')]) {
      expect(parse(wrong)).toEqual(invalid('findings[0].otherRule'));
    }
  });

  it('needs 5 different governed files for a practice', () => {
    const { parse } = judged();
    expect(parse(PRACTICE).ok).toBe(true);
    const [first, ...rest] = PRACTICE.evidence;
    expect(parse({ ...PRACTICE, evidence: rest })).toEqual(invalid('findings[0].evidence'));
    expect(parse({ ...PRACTICE, evidence: [...rest, rest[0]] })).toEqual(invalid('findings[0].evidence'));
    expect(parse({ ...PRACTICE, evidence: [...rest, { ...first, path: 'src/f.ts' }] })).toEqual(invalid('findings[0].evidence'));
  });

  it('turns a practice against a rule under a P0 heading into unclear, and leaves another basis', () => {
    const { parse } = judged();
    const header = { ruleText: 'Every file starts with a header.', proposedText: 'No header.' };
    const read = parse({ ...PRACTICE, ...header });
    if (!read.ok) throw new Error(read.detail);
    expect(read.value.findings[0]).toMatchObject({ verdict: 'unclear', ruleText: header.ruleText, proposedText: 'No header.' });
    expect(read.value.findings[0]).not.toHaveProperty('basis');
    const other = parse({ ...OUTDATED, ...header, basis: 'contradiction', otherRule: { file: `${HUB}skilled/more.md`, text: 'Always use tabs.' } });
    expect(other.ok && other.value.findings[0]?.verdict).toBe('rule-outdated');
  });

  it('refuses two verdicts on one rule text', () => {
    const { parse } = judged();
    expect(parse(DRIFT, PRACTICE)).toEqual(invalid('findings[1].verdict'));
    expect(parse(DRIFT, { ...DRIFT, ruleText: 'Never  use\ntabs.', fixed: false }).ok).toBe(true);
  });

  it('gives nothing to publish or to file when one of several findings is wrong', () => {
    const { parse } = judged();
    expect(parse(DRIFT, missing('path', 'docs/old.md', 'Read `docs/old.md`'), { ...DRIFT, ruleText: 'Made up.' })).toEqual(invalid('findings[2].ruleText'));
  });
});

// ───────────────────────────────────────────────────────────────────
// 4. ISSUES
// ───────────────────────────────────────────────────────────────────

describe('issue', () => {
  const PROTECTED = ['deploy/'];
  const ruleText = (at: number): string => `Rule number ${at}.`;
  const doubt = (at: number): StandardsFinding => ({
    verdict: 'unclear', title: `Doubt ${at}`, ruleFile: WEB_RULE, ruleText: ruleText(at), evidence: [{ path: 'web/a.css', line: 1, shows: 'x' }], why: 'Both.',
  });
  const drift = (at: number, path: string, fixed = false): StandardsFinding =>
    ({ ...doubt(at), verdict: 'code-drift', fixed, evidence: [{ path, line: 1, shows: 'x' }] });
  const texts = (findings: ReadonlyArray<{ ruleText: string } | { finding: StandardsFinding }>): string[] =>
    findings.map((entry) => ('finding' in entry ? entry.finding.ruleText : entry.ruleText));
  const filed = (finding: StandardsFinding, state: 'open' | 'closed' = 'open'): { body: string; state: 'open' | 'closed' } => {
    const built = buildRuleIssue({
      report: { finding, commit: 'a'.repeat(40) }, repository: { host: 'github.com', owner: 'o', name: 'n' }, isOwnRules: true, triggerLabel: 'factory',
    }, new Map());
    if (!built.ok) throw new Error(built.reason);
    return { body: built.value.body, state };
  };

  function world(): { repo: Repo; room: Parameters<typeof chooseHeldBack>[0]; stateOf: (pending: StandardsFinding[]) => StandardsState } {
    const repo = makeRepo();
    const rules = Array.from({ length: 12 }, (_, at) => ruleText(at)).join('\n');
    const commit = repo.commit({ ...hubFiles(WEB_MODE), [WEB_RULE]: `# Web\n\n${rules}\n`, 'web/a.css': 'a{}\n', 'deploy/b.css': 'b{}\n' });
    const check = checkOf(inputOf(repo, commit));
    const stateOf = (pending: StandardsFinding[]): StandardsState =>
      recordStandardsCheck({ version: 1, rules: {} }, check, { word: 'no-change', isUsable: true, pending });
    const room = { repository: repo.folder, env: repo.env, commit, protectedPaths: PROTECTED, issues: { ok: true as const, value: [] }, state: stateOf([]) };
    return { repo, room, stateOf };
  }
  const chosen = <T>(result: { ok: true; value: T } | { ok: false; reason: string }): T => {
    if (!result.ok) throw new Error(result.reason);
    return result.value;
  };

  it('needs a person for a doubt and for drift no bot may fix', () => {
    expect(needsIssue(doubt(0), PROTECTED)).toBe(true);
    expect(needsIssue(drift(0, 'deploy/b.css'), PROTECTED)).toBe(true);
    expect(needsIssue(drift(0, '.github/workflows/ci.yml'), [])).toBe(true);
    expect(needsIssue(drift(0, `${HUB}review/run.cjs`), [])).toBe(true);
    expect(needsIssue(drift(0, '.skilled/skills/sk-code-other/run.cjs'), [])).toBe(false);
    expect(needsIssue(drift(0, 'web/a.css'), PROTECTED)).toBe(false);
    expect(needsIssue(drift(0, 'deploy/b.css', true), PROTECTED)).toBe(false);
  });

  it('files at most 3 at once and keeps the others with the drift that is left', () => {
    const { room } = world();
    const findings = [drift(0, 'web/a.css', true), drift(1, 'web/a.css'), doubt(2), drift(3, 'deploy/b.css'), doubt(4), doubt(5), doubt(5)];
    const { reports, pending } = chosen(chooseReports({ ...room, findings, earlier: [] }));
    expect(texts(reports)).toEqual([2, 3, 4].map(ruleText));
    expect(reports.every(({ commit }) => commit === room.commit)).toBe(true);
    expect(texts(pending)).toEqual([1, 5].map(ruleText));
  });

  it('leaves 5 open at most, and none is filed twice or against a closed one', () => {
    const { room } = world();
    const open = [6, 7, 8].map((at) => filed(doubt(at)));
    const some = { ok: true as const, value: [...open, filed(doubt(2), 'closed'), { body: 'An issue on something else.', state: 'open' as const }] };
    const first = chosen(chooseReports({ ...room, issues: some, findings: [1, 2, 3, 4, 6].map(doubt), earlier: [] }));
    expect(texts(first.reports)).toEqual([1, 3].map(ruleText));
    expect(texts(first.pending)).toEqual([4].map(ruleText));
    const full = { ok: true as const, value: [...open, filed(doubt(1)), filed(doubt(3))] };
    expect(chosen(chooseReports({ ...room, issues: full, findings: [doubt(4)], earlier: [] }))).toEqual({ reports: [], pending: [doubt(4)] });
  });

  it('still knows an issue that a person wrote below', () => {
    const { room, stateOf } = world();
    const noted = [1, 2, 3, 4, 5].map((at) => ({ ...filed(doubt(at)), body: `${filed(doubt(at)).body}\r\n\r\nI would keep this rule.` }));
    const one = { ok: true as const, value: noted.slice(0, 1) };
    expect(chosen(chooseReports({ ...room, issues: one, findings: [doubt(1)], earlier: [] }))).toEqual({ reports: [], pending: [] });
    const all = { ok: true as const, value: noted };
    expect(chosen(chooseHeldBack({ ...room, issues: all, state: stateOf([doubt(6)]) })).reports).toEqual([]);
  });

  it('files nothing and loses nothing when the issues could not be listed', () => {
    const { room, stateOf } = world();
    const issues = { ok: false as const, reason: 'github-unavailable' };
    expect(chosen(chooseReports({ ...room, issues, findings: [doubt(1)], earlier: [] }))).toEqual({ reports: [], pending: [doubt(1)] });
    const state = stateOf([doubt(1)]);
    expect(chosen(chooseHeldBack({ ...room, issues, state }))).toEqual({ reports: [], state });
  });

  it('says that git could not read the commit, and calls no finding wrong for it', () => {
    const { room, stateOf } = world();
    const gone = { ...room, commit: 'f'.repeat(40) };
    const unreadable = { ok: false, reason: 'commit-unreadable', detail: expect.stringContaining('git ls-tree: ') };
    expect(parseStandardsAnswer(answerOf([doubt(1)]), { ...gone, ruleFile: WEB_RULE, governed: ['web/a.css'] })).toEqual(unreadable);
    expect(chooseReports({ ...gone, findings: [], earlier: [doubt(1)] })).toEqual(unreadable);
    expect(chooseHeldBack({ ...gone, state: stateOf([doubt(1)]) })).toEqual(unreadable);
  });

  it('keeps an earlier one that the next answer leaves out, as long as the commit holds it', () => {
    const { room } = world();
    const gone = { ...doubt(1), ruleText: 'No longer a rule.' };
    const earlier = [doubt(2), gone, drift(3, 'web/a.css'), drift(4, 'deploy/b.css'), { ...doubt(5), title: 'Old words' }];
    const { reports, pending } = chosen(chooseReports({ ...room, findings: [doubt(5)], earlier }));
    expect(reports.map(({ finding }) => finding)).toEqual([doubt(2), drift(4, 'deploy/b.css'), doubt(5)]);
    expect(pending).toEqual([]);
  });

  it('files what was held back when a place is free, and a restart files none again', () => {
    const { repo, room, stateOf } = world();
    const state = stateOf([drift(9, 'web/a.css'), doubt(1), doubt(2)]);
    const open = [5, 6, 7, 8, 10].map((at) => filed(doubt(at)));
    expect(chosen(chooseHeldBack({ ...room, state, issues: { ok: true, value: open } })).reports).toEqual([]);

    // A later commit moves the base, and the lines still count in the commit of the check.
    const next = repo.commit({ 'README.md': '# Text\n' });
    const issues = [...open.slice(1), { body: open[0]?.body ?? '', state: 'closed' as const }];
    const free = chosen(chooseHeldBack({ ...room, commit: next, state, issues: { ok: true, value: issues } }));
    expect(free.reports).toEqual([{ finding: doubt(1), commit: room.commit }]);
    expect(free.state).toEqual(state);

    // Stopped after the issue was made and before anything was stored.
    const again = chosen(chooseHeldBack({ ...room, commit: next, state, issues: { ok: true, value: [...issues, filed(doubt(1))] } }));
    expect(again.reports).toEqual([]);
    expect(texts(again.state.rules[WEB_RULE]?.pending ?? [])).toEqual([9, 2].map(ruleText));
  });

  it('files no held-back one whose rule is gone, and drops one that can never be filed', () => {
    const { repo, room, stateOf } = world();
    const state = stateOf([doubt(1), drift(1, 'web/a.css')]);
    const next = repo.commit({ [WEB_RULE]: '# Web\n\nAnother rule.\n' });
    expect(chosen(chooseHeldBack({ ...room, commit: next, state }))).toEqual({ reports: [], state });
    const left = withoutHeldBack(state, new Set([/factory-rule-change:(\w+)/.exec(filed(doubt(1)).body)?.[1] ?? '']), PROTECTED);
    expect(left.rules[WEB_RULE]?.pending).toEqual([drift(1, 'web/a.css')]);
    expect(state.rules[WEB_RULE]?.pending).toHaveLength(2);
  });
});

describe('restart', () => {
  const NOW = new Date(`${TODAY}T12:00:00.000Z`);
  const DRIVER = resolve(import.meta.dirname, 'support', 'factory-feeder-driver.cjs');
  const PACKET = 'specs/factory/001-tickets/001-standards';
  const RULES = ['Use tokens.', 'Never use ids.', 'Keep it short.'];
  const [DRIFTED, DOUBT, OTHER_DOUBT] = RULES.map((ruleText, at) => ({
    verdict: at === 0 ? 'code-drift' : 'unclear', title: `Finding ${at}`, ruleFile: WEB_RULE, ruleText, evidence: [{ path: 'src/a.css', line: 1, shows: 'x' }], why: 'Both.',
    ...(at === 0 ? { fixed: true } : {}),
  })) as [StandardsFinding, StandardsFinding, StandardsFinding];
  const fakes: FakeGithub[] = [];

  afterEach(async () => { for (const fake of fakes.splice(0)) await fake.close(); });

  interface Factory {
    world: FactoryWorld;
    github: FakeGithub;
  }

  /** A factory whose bot repairs one drift, writes its packet and answers with these findings. */
  async function factory(findings: readonly StandardsFinding[] = [DRIFTED, DOUBT, OTHER_DOUBT]): Promise<Factory> {
    const { tokenSecret: _none, ...tracker } = WORLD_TRACKERS.github;
    const world = makeFactoryWorld({ trackers: [tracker], bots: { 'factory-standards': { rule: 'standards' } } }, { bots: true, tracker: 'github' });
    const definition = readFileSync(join(world.loaded.profile.clone, 'bots/factory-ticket/BOT.md'), 'utf8').replace('id: factory-ticket', 'id: factory-standards');
    const base = commitToBase(world, {
      ...hubFiles(WEB_MODE), [WEB_RULE]: `# Web\n\n${RULES.join('\n\n')}\n`, 'src/a.css': 'a { color: #fff }\n',
      'bots/factory-standards/BOT.md': [
        `${definition}STUB:write=src/a.css|a { color: var(--ink) }`, `STUB:write=${PACKET}/spec.md|| **Status** | Complete |`, `STUB:write=${PACKET}/plan.md|Fix one file.`,
        `STUB:say=${JSON.stringify({ findings, notJudged: [] })}`, 'STUB:last=FACTORY-RESULT: done: fixed', '',
      ].join('\n'),
    });
    approveWorldBots(world);
    const github = await startFakeGithub({ appId: WORLD_APP.appId, installationId: WORLD_APP.installationId, publicKey: world.publicKey });
    fakes.push(github);
    github.checkRuns.push({ repository: WORLD_IDENTITY, commit: base, name: 'ci', status: 'completed', conclusion: 'success' });
    return { world, github };
  }

  /** One cycle in a process of its own with the real publisher, killed at the checkpoint when one is given. */
  function drive({ world, github }: Factory, killAt?: Checkpoint, now = NOW): Promise<{ signal: string | null; answer: unknown }> {
    const plan = {
      module: 'factory/feeder.ts', call: 'runCycle', world, secrets: worldSecrets(world), input: { githubApiBase: github.apiBase },
      now: now.toISOString(), publish: { apiBase: github.apiBase }, killAt,
    };
    return new Promise((settle, reject) => {
      const child = spawn(process.execPath, [DRIVER, JSON.stringify(plan)], { env: { PATH: process.env.PATH, HOME: world.env.HOME }, stdio: ['ignore', 'pipe', 'inherit'] });
      let output = '';
      child.stdout.on('data', (chunk: Buffer) => { output += chunk.toString(); });
      child.on('error', reject);
      child.on('close', (_code, signal) => settle({ signal, answer: output === '' ? null : JSON.parse(output) }));
    });
  }

  const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
  const itemPath = ({ world }: Factory): string => join(world.loaded.paths.items, `rules-${TODAY}.json`);
  const issuesOf = ({ github }: Factory): string[] => github.issues.map(({ title }) => title);

  /** What one check leaves, however often its cycle died. */
  function expectOneCheck(made: Factory): void {
    const { world, github } = made;
    expect(issuesOf(made)).toEqual(['sk-code rule: Finding 1', 'sk-code rule: Finding 2']);
    expect(github.pulls).toHaveLength(1);
    expect(stubRuns(world)).toHaveLength(1);
    expect(readJson<WorkItem>(itemPath(made))).toMatchObject({ state: 'review', attempt: 1, claim: null, packetPath: PACKET, pullRequest: github.pulls[0]!.number, lastEnding: { word: 'published' } });
    expect(readJson<StandardsState>(world.loaded.paths.standards).rules[WEB_RULE]).toMatchObject({ at: TODAY, word: expect.stringMatching(/./), looked: 1, governed: 1, pending: [] });
  }

  it.each([['after-handover', 1], ['after-run', 1], ['after-reports', 1], ['after-issue', 1], ['after-issue', 2], ['after-job', 1], ['after-publish', 1]] as const)(
    'at %s, killed %i times, leaves one issue per finding and one pull request', { timeout: 120_000 },
    async (killAt, times) => {
      const made = await factory();

      for (let kill = 0; kill < times; kill += 1) expect(await drive(made, killAt)).toEqual({ signal: 'SIGKILL', answer: null });
      await drive(made);
      await drive(made);

      expectOneCheck(made);
    },
  );

  it('goes on the next day with a check whose claim was cut short, as the one check of that day', { timeout: 120_000 }, async () => {
    const made = await factory();
    const next = new Date(NOW.getTime() + 86_400_000);
    await drive(made, 'after-claim');

    await drive(made, undefined, next);
    await drive(made, undefined, next);

    expect(readdirSync(made.world.loaded.paths.items).filter((name) => name.startsWith('rules-'))).toEqual([`rules-${TODAY}.json`]);
    expect(readJson<WorkItem>(itemPath(made))).toMatchObject({ state: 'review', attempt: 1, lastEnding: { word: 'published' } });
    expect(readJson<StandardsState>(made.world.loaded.paths.standards).rules[WEB_RULE]).toMatchObject({ at: next.toISOString().slice(0, 10) });
  });

  it('decides the same issues when it died between the state of the rule files and the item', { timeout: 120_000 }, async () => {
    const made = await factory();
    await drive(made, 'after-reports');
    const { reports, ...item } = readJson<WorkItem>(itemPath(made));
    expect(reports).toHaveLength(2);
    writeStateFile(itemPath(made), item);

    await drive(made);

    expectOneCheck(made);
  });

  it('ends an answer with an invented rule text as invalid, and files and publishes nothing of it', { timeout: 120_000 }, async () => {
    const made = await factory([DRIFTED, DOUBT, { ...OTHER_DOUBT, ruleText: 'Never use floats.' }]);
    const { world, github } = made;

    expect(await drive(made)).toEqual({ signal: null, answer: { ok: true, value: { word: 'finding-invalid', detail: `rules-${TODAY}` } } });
    await drive(made);

    expect(readJson<WorkItem>(itemPath(made))).toMatchObject({
      state: 'failed', claim: null, pullRequest: null, lastEnding: { word: 'finding-invalid', reason: 'findings[2].ruleText' },
    });
    expect(issuesOf(made)).toEqual([]);
    // The folder is made with the first job.
    expect(existsSync(world.loaded.paths.jobs)).toBe(false);
    expect(github.pulls).toEqual([]);
    expect(stubRuns(world)).toHaveLength(1);
    expect(readJson<StandardsState>(world.loaded.paths.standards).rules[WEB_RULE]).toMatchObject({ word: 'finding-invalid', commit: null, looked: 0 });
  });

  it('records nothing while git cannot read the checked commit, and ends the check once it can', { timeout: 120_000 }, async () => {
    const made = await factory();
    const { world, github } = made;
    await drive(made, 'after-run');
    const checkFile = join(world.loaded.paths.evidence, `rules-${TODAY}`, 'check.json');
    const stored = readJson<{ check: StandardsCheck }>(checkFile);
    writeStateFile(checkFile, { ...stored, check: { ...stored.check, commit: 'f'.repeat(40) } });

    expect(await drive(made)).toMatchObject({ signal: null, answer: { ok: false, reason: 'commit-unreadable' } });
    expect(existsSync(world.loaded.paths.standards)).toBe(false);
    expect(readJson<WorkItem>(itemPath(made))).toMatchObject({ state: 'working' });
    expect(issuesOf(made)).toEqual([]);
    expect(github.pulls).toEqual([]);

    writeStateFile(checkFile, stored);
    await drive(made);
    expectOneCheck(made);
  });

  it('keeps the item at work while an issue cannot be filed, and files it later', { timeout: 120_000 }, async () => {
    const made = await factory();
    made.github.failures.push({ method: 'POST', path: /\/issues$/, answer: 500 });

    expect(await drive(made)).toMatchObject({ signal: null, answer: { ok: false } });
    expect(readJson<WorkItem>(itemPath(made))).toMatchObject({ state: 'working', reports: [expect.anything(), expect.anything()] });
    expect(made.github.pulls).toEqual([]);

    made.github.failures.length = 0;
    await drive(made);
    expectOneCheck(made);
  });

  it('files an issue that was held back once a place is free, without a run and only once', { timeout: 120_000 }, async () => {
    const made = await factory();
    const { world, github } = made;
    await drive(made);
    const state = readJson<StandardsState>(world.loaded.paths.standards);
    // A third doubt that found no place, beside five open issues.
    writeStateFile(world.loaded.paths.standards, { ...state, rules: { ...state.rules, [WEB_RULE]: { ...state.rules[WEB_RULE], pending: [{ ...DOUBT, title: 'Held back', ruleText: '# Web' }] } } });
    const [first] = github.issues;
    const spare = [3, 4, 5].map((at) => ({ ...first!, number: 100 + at, title: `Spare ${at}`, body: first!.body!.replace(/[0-9a-f]{64}(?= -->$)/, String(at).repeat(64)) }));
    github.issues.push(...spare);

    await drive(made);
    expect(issuesOf(made)).not.toContain('sk-code rule: Held back');
    Object.assign(spare[0]!, { state: 'closed' });
    await drive(made, 'after-issue');
    await drive(made);
    await drive(made);

    expect(issuesOf(made).filter((title) => title === 'sk-code rule: Held back')).toHaveLength(1);
    expect(readJson<StandardsState>(world.loaded.paths.standards).rules[WEB_RULE]?.pending).toEqual([]);
    expect(stubRuns(world)).toHaveLength(1);
  });
});
