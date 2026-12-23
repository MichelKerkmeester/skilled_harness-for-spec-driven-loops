// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Records Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove that the work item, bot job and publish job parsers
// refuse a record that could not be acted on safely, that a bot's result line
// is read without trusting it, and that the plan digest moves with every
// change except the status row of the spec.

import { describe, expect, it } from 'vitest';

import { isProtectedPath, protectedPathsOf } from '../factory/diff-guard.js';
import { parseBotJob, parsePublishJob, parseResultLine, parseReviewRecord, parseWorkItem, planDigest } from '../factory/records.js';

const COMMIT = 'a'.repeat(40);
const HEAD = 'b'.repeat(40);

const SPEC = ['# Spec', '', '| Field | Value |', '|-------|-------|', '| **Status** | Draft |', '| **Level** | 2 |', ''].join('\n');
const PLAN = '# Plan\n\nBuild it.\n';

const JOB = {
  version: 1,
  id: 'run-1',
  itemId: 'github-12',
  botId: 'factory-ticket',
  runId: 'run-1',
  questionId: null,
  mode: 'open',
  workFolder: '/tmp/clone',
  baseCommit: COMMIT,
  expectedHead: null,
  pullRequest: null,
  text: '',
  step: null,
  result: null,
};

const ITEM = {
  version: 1,
  id: 'github-12',
  kind: 'ticket',
  source: 'github',
  title: 'Fix the thing',
  url: 'https://github.com/o/n/issues/12',
  state: 'working',
  attempt: 1,
  packetNumber: '001',
  packetPath: 'specs/factory/001-tickets/001-fix',
  requestId: 'req-1',
  runId: 'run-1',
  questionId: null,
  parkedDigest: null,
  planDigest: null,
  claim: { botId: 'factory-ticket', workCommit: null },
  pullRequest: null,
  branch: null,
  headCommit: null,
  fixAttempts: 0,
  lastEnding: { word: 'published', reason: '', runId: 'run-1', at: '2026-01-01T00:00:00Z', tracker: 'pending' },
  history: [{ time: '2026-01-01T00:00:00Z', from: 'queued', to: 'working', reason: 'claimed' }],
};

const BOT_JOB = {
  version: 1,
  itemId: 'github-12',
  kind: 'ticket',
  attempt: 1,
  requestKey: 'github-12:1',
  packetNumber: '001',
  packetPath: 'specs/factory/001-tickets/001-fix',
  base: 'main',
  baseCommit: COMMIT,
  workCommit: null,
  commands: { setup: 'npm ci', test: 'npm test' },
  inputs: ['diff.patch'],
  limits: { runSeconds: 3600 },
  allowedPaths: ['src/', 'package.json'],
  protectedPaths: ['.github/', 'AGENTS.md'],
};

describe('plan digest', () => {
  it('ignores the status row of the spec and nothing else', () => {
    const digest = planDigest(SPEC, PLAN);
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(planDigest(SPEC.replace('| Draft |', '| Complete |'), PLAN)).toBe(digest);
    expect(planDigest(SPEC.replace('| 2 |', '| 3 |'), PLAN)).not.toBe(digest);
    expect(planDigest(SPEC, `${PLAN}\nAnd more.\n`)).not.toBe(digest);
    expect(planDigest(`${SPEC}| **Status** | a second row |\n`, PLAN)).not.toBe(digest);
  });

  it('ends the status row at any line end, so nothing can hide behind it', () => {
    const digest = planDigest(SPEC, PLAN);
    expect(planDigest(SPEC.replace('| Draft |', '| Complete |\rNew work.'), PLAN)).not.toBe(digest);
    const windows = SPEC.replaceAll('\n', '\r\n');
    expect(planDigest(windows.replace('| Draft |', '| Complete |'), PLAN)).toBe(planDigest(windows, PLAN));
  });

  it('keeps the two files apart', () => {
    expect(planDigest('ab', 'c')).not.toBe(planDigest('a', 'bc'));
  });
});

describe('result line', () => {
  it('reads the word and reason of the last line', () => {
    expect(parseResultLine('work\nFACTORY-RESULT: done: built it: all of it\n\n')).toEqual({ word: 'done', reason: 'built it: all of it' });
  });

  it('reads a missing line as failed', () => {
    const missing = { word: 'failed', reason: 'no-result-line' };
    expect(parseResultLine('I am done.')).toEqual(missing);
    expect(parseResultLine('')).toEqual(missing);
    expect(parseResultLine('FACTORY-RESULT: done: early\nmore text')).toEqual(missing);
  });

  it('reads an unknown word as failed', () => {
    expect(parseResultLine('FACTORY-RESULT: shipped: yes')).toEqual({ word: 'failed', reason: 'unknown-result-word' });
  });
});

describe('publish job', () => {
  const refused = (change: Record<string, unknown>, detail: string): void => {
    expect(parsePublishJob({ ...JOB, ...change })).toEqual({ ok: false, reason: 'job-invalid', detail });
  };

  it('accepts a job of each mode', () => {
    expect(parsePublishJob(JOB)).toEqual({ ok: true, value: JOB });
    expect(parsePublishJob({ ...JOB, mode: 'update', expectedHead: HEAD, pullRequest: 3, step: 'pushed' }).ok).toBe(true);
    expect(parsePublishJob({ ...JOB, mode: 'comment', expectedHead: HEAD, pullRequest: 3, text: 'Looks fine.', result: 'commented' }).ok).toBe(true);
    expect(parsePublishJob({ ...JOB, runId: null, result: 'refused:protected-path' }).ok).toBe(true);
  });

  it('reads the detail of a result and the files of a copied component, and refuses a wrong one', () => {
    const job = { ...JOB, step: 'finished', result: 'refused:path-not-allowed', detail: 'docs/a.md', oneOffFiles: ['src/Page.tsx'] };
    expect(parsePublishJob(job)).toEqual({ ok: true, value: job });
    refused({ detail: 5 }, 'detail');
    for (const oneOffFiles of ['src/Page.tsx', [1], [''], ['/etc/hosts'], ['src/../../x']]) refused({ oneOffFiles }, 'oneOffFiles');
  });

  it('refuses an update or comment job without the head and pull request it was made for', () => {
    for (const mode of ['update', 'comment']) {
      refused({ mode, pullRequest: 3, text: 'x' }, 'expectedHead');
      refused({ mode, expectedHead: HEAD, text: 'x' }, 'pullRequest');
    }
  });

  it('refuses an unsafe id', () => {
    for (const key of ['id', 'itemId', 'botId', 'runId', 'questionId']) {
      refused({ [key]: '../up' }, key);
      refused({ [key]: 'a/b' }, key);
    }
  });

  it('refuses a comment with no text, and other wrong values', () => {
    refused({ mode: 'comment', expectedHead: HEAD, pullRequest: 3, text: '  \n' }, 'text');
    refused({ version: 2 }, 'version');
    refused({ mode: 'merge' }, 'mode');
    refused({ workFolder: 'clone' }, 'workFolder');
    refused({ baseCommit: 'main' }, 'baseCommit');
    refused({ step: 'started' }, 'step');
    refused({ result: 'refused:' }, 'result');
    expect(parsePublishJob(null)).toEqual({ ok: false, reason: 'job-invalid', detail: 'record' });
  });
});

describe('work item', () => {
  it('accepts a full item', () => {
    expect(parseWorkItem(ITEM)).toEqual({ ok: true, value: ITEM });
  });

  it('refuses an unsafe id, a packet path that leaves the tree and a wrong state', () => {
    const refused = (change: Record<string, unknown>, detail: string): void => {
      expect(parseWorkItem({ ...ITEM, ...change })).toEqual({ ok: false, reason: 'item-invalid', detail });
    };
    refused({ id: '..' }, 'id');
    refused({ packetPath: '/etc' }, 'packetPath');
    refused({ packetPath: 'specs/../..' }, 'packetPath');
    refused({ state: 'merged' }, 'state');
    refused({ pullRequest: '3' }, 'pullRequest');
    refused({ claim: { botId: '../x', workCommit: null } }, 'claim');
    refused({ lastEnding: { word: 'x' } }, 'lastEnding');
    refused({ history: 'none' }, 'history');
  });
});

describe('bot job', () => {
  it('accepts a full job and refuses one without a test command or with an unsafe input name', () => {
    expect(parseBotJob(BOT_JOB)).toEqual({ ok: true, value: BOT_JOB });
    expect(parseBotJob({ ...BOT_JOB, commands: { setup: 'x' } })).toEqual({ ok: false, reason: 'bot-job-invalid', detail: 'commands' });
    expect(parseBotJob({ ...BOT_JOB, inputs: ['../key'] })).toEqual({ ok: false, reason: 'bot-job-invalid', detail: 'inputs' });
    expect(parseBotJob({ ...BOT_JOB, itemId: 'a/b' })).toEqual({ ok: false, reason: 'bot-job-invalid', detail: 'itemId' });
  });

  it('reads a job from before the path lists, and refuses a list that names no path', () => {
    const { allowedPaths: _allowed, protectedPaths: _protected, ...older } = BOT_JOB;
    expect(parseBotJob(older)).toEqual({ ok: true, value: older });
    for (const key of ['allowedPaths', 'protectedPaths']) {
      for (const paths of ['src/', [''], [1], null]) {
        expect(parseBotJob({ ...BOT_JOB, [key]: paths })).toEqual({ ok: false, reason: 'bot-job-invalid', detail: key });
      }
    }
  });

  it('gets one protected list that holds the built-in entries and the ones of the profile', () => {
    const listed = protectedPathsOf(['infra/', 'AGENTS.md']);
    expect(listed).toEqual(expect.arrayContaining(['.github/', '.skilled/bin/', '.gitattributes', 'infra/']));
    expect(listed.filter((entry) => entry === 'AGENTS.md')).toHaveLength(1);
    expect(listed.every((entry) => isProtectedPath(entry, ['infra/']))).toBe(true);
  });
});

describe('review record', () => {
  const FINDING = {
    severity: 'P1', path: 'src/a.ts', line: 3, rule: 'review.correctness-minimums',
    title: 'Off by one', case: 'An empty list', evidence: 'The loop starts at 1', fix: 'Start at 0',
  };
  const RECORD = {
    version: 1, itemId: 'pr-7', head: HEAD, runId: 'run-2', verdict: 'changes-requested',
    findings: [FINDING], notChecked: ['The check build had not ended'], failures: [{ runId: 'run-1', word: 'blocked' }],
  };

  it('accepts a record with a verdict and one that only holds failures', () => {
    expect(parseReviewRecord(RECORD)).toEqual({ ok: true, value: RECORD });
    const failed = { ...RECORD, runId: null, verdict: null, findings: [], notChecked: [], failures: [{ runId: null, word: 'failed' }] };
    expect(parseReviewRecord(failed)).toEqual({ ok: true, value: failed });
  });

  it('refuses a record that could not be acted on', () => {
    const refused = (change: Record<string, unknown>, detail: string): void => {
      expect(parseReviewRecord({ ...RECORD, ...change })).toEqual({ ok: false, reason: 'review-invalid', detail });
    };
    refused({ version: 2 }, 'version');
    refused({ itemId: '../up' }, 'itemId');
    refused({ head: 'main' }, 'head');
    refused({ verdict: 'approved' }, 'verdict');
    refused({ findings: [{ ...FINDING, severity: 'P3' }] }, 'findings');
    refused({ notChecked: [1] }, 'notChecked');
    refused({ failures: [{ runId: 'a/b', word: 'blocked' }] }, 'failures');
    refused({ failures: [{ runId: 'run-1', word: '' }] }, 'failures');
    expect(parseReviewRecord([])).toEqual({ ok: false, reason: 'review-invalid', detail: 'record' });
  });
});

describe('parity fields', () => {
  const BLOCK = {
    check: 1, entries: ['Checkout'], designVersions: { KEY: '123' }, branch: 'feature/checkout', startCommit: COMMIT,
    rounds: 2, best: { round: 1, commit: HEAD, failing: 1 }, seenAway: false, notBefore: null,
  };

  it('reads an item with a parity block, before and after its first check', () => {
    const item = { ...ITEM, id: 'parity-86abc', kind: 'parity', parity: BLOCK };
    expect(parseWorkItem(item)).toEqual({ ok: true, value: item });
    const arrived = { ...BLOCK, check: 0, entries: [], designVersions: {}, branch: null, startCommit: null, rounds: 0, best: null };
    expect(parseWorkItem({ ...item, parity: arrived }).ok).toBe(true);
  });

  it('refuses a damaged parity block', () => {
    for (const change of [{ check: -1 }, { entries: 'all' }, { designVersions: { KEY: 1 } }, { startCommit: 'main' }, { best: { round: 1 } }, { seenAway: 'no' }, { branch: '--upload-pack=x' }, { notBefore: 'soon' }]) {
      expect(parseWorkItem({ ...ITEM, parity: { ...BLOCK, ...change } })).toEqual({ ok: false, reason: 'item-invalid', detail: 'parity' });
    }
  });

  it('reads the branch and commit a publish job may name, and refuses a branch read as an option', () => {
    const job = { ...JOB, baseBranch: 'feature/checkout', sourceCommit: HEAD };
    expect(parsePublishJob(job)).toEqual({ ok: true, value: job });
    expect(parsePublishJob({ ...JOB, sourceCommit: null }).ok).toBe(true);
    expect(parsePublishJob({ ...JOB, baseBranch: 'dependabot/npm/@types/node-1#2' }).ok).toBe(true);
    for (const baseBranch of ['--force', 'main:refs/heads/other', '../main', 'a b', 'main\0']) {
      expect(parsePublishJob({ ...JOB, baseBranch }), baseBranch).toEqual({ ok: false, reason: 'job-invalid', detail: 'baseBranch' });
    }
    expect(parsePublishJob({ ...JOB, sourceCommit: 'HEAD' })).toEqual({ ok: false, reason: 'job-invalid', detail: 'sourceCommit' });
  });
});

describe('standards check', () => {
  const FINDING = {
    verdict: 'unclear', title: 'Two readings', ruleFile: '.skilled/skills/sk-code/x.md', ruleText: 'Keep it short.',
    evidence: [{ path: 'src/a.ts', line: 1, shows: 'A long one' }], why: 'Short is not defined.',
  };

  it('reads its item, with and without the issues still to file', () => {
    const item = { ...ITEM, id: 'rules-2026-01-02', kind: 'standards', source: 'standards' };
    expect(parseWorkItem(item)).toEqual({ ok: true, value: item });
    const reporting = { ...item, reports: [{ finding: FINDING, commit: COMMIT }] };
    expect(parseWorkItem(reporting)).toEqual({ ok: true, value: reporting });
    const outdated = {
      ...FINDING, verdict: 'rule-outdated', basis: 'broken', proposedText: 'Drop the flag.', evidence: [],
      missing: { kind: 'flag', value: '--old', in: 'scripts/x.sh' },
    };
    expect(parseWorkItem({ ...item, reports: [{ finding: outdated, commit: COMMIT }] }).ok).toBe(true);
  });

  it('refuses a report without the rule, its text or the checked commit', () => {
    for (const report of [{ finding: FINDING, commit: 'main' }, { finding: { ...FINDING, ruleText: '' }, commit: COMMIT }, { commit: COMMIT }]) {
      expect(parseWorkItem({ ...ITEM, reports: [report] })).toEqual({ ok: false, reason: 'item-invalid', detail: 'reports' });
    }
  });

  it('refuses a report whose optional fields or line could not be put in an issue', () => {
    for (const change of [{ proposedText: 5 }, { basis: 'taste' }, { missing: 'x' }, { otherRule: { file: 'a.md' } }, { fixed: 'yes' }, { evidence: [{ path: 'a', line: 0, shows: 'b' }] }]) {
      const report = { finding: { ...FINDING, ...change }, commit: COMMIT };
      expect(parseWorkItem({ ...ITEM, reports: [report] })).toEqual({ ok: false, reason: 'item-invalid', detail: 'reports' });
    }
  });
});
