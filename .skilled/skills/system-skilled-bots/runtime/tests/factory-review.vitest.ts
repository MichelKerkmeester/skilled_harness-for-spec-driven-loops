// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Review Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove that a reviewer's answer is either read whole or refused
// by name, that the severities alone decide the verdict and that nothing a
// reviewer wrote can act as Markdown in the comment. The rule cases read no
// repository and no network: items, checks and git output are plain values.

import { readFileSync, renameSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { parsePublishJob, parseReviewRecord } from '../factory/records.js';
import { parseReviewAnswer, renderReview, reviewRule, verdictOf } from '../factory/rules/review.js';
import { writeFiles } from './support/factory-support.js';
import { cleanupTemp, REAL_CHECKOUT, tempDir } from './support.js';

import type { CommitChecks, PullRequest } from '../factory/github-client.js';
import type { FactoryProfile } from '../factory/profile.js';
import type { LastEnding, PublishJob, ReviewRecord, WorkItem } from '../factory/records.js';
import type { Finding, ReviewContext } from '../factory/rules/review.js';
import type { Proposal, RuleResult } from '../factory/rules/ticket.js';
import type { TrackerAdapter } from '../factory/tracker.js';

afterEach(cleanupTemp);

const HEAD = `0123456${'a'.repeat(33)}`;
const TEXT_MAX = 60_000;
const FILES = ['src/a.js', 'docs/b.md'];

const FINDING: Finding = {
  severity: 'P1',
  path: 'src/a.js',
  line: 12,
  rule: 'review.correctness-minimums',
  title: 'Empty list crashes',
  case: 'an empty list',
  evidence: 'reads the first entry unchecked',
  fix: 'return early',
};

function block(body: unknown): string {
  return ['```json', typeof body === 'string' ? body : JSON.stringify(body), '```'].join('\n');
}

function answer(...blocks: string[]): string {
  return ['I read the diff.', ...blocks, 'FACTORY-RESULT: done: 1 findings'].join('\n');
}

function read(findings: unknown, rest: Record<string, unknown> = { notChecked: [] }): ReturnType<typeof parseReviewAnswer> {
  return parseReviewAnswer(answer(block({ findings, ...rest })), FILES);
}

describe('parseReviewAnswer', () => {
  it('returns the findings and what was not checked', () => {
    const body = { findings: [FINDING, { ...FINDING, severity: 'P2', path: 'docs/b.md' }], notChecked: ['the tests were not run'] };
    expect(parseReviewAnswer(answer(block(body)), FILES)).toEqual({ ok: true, value: body });
  });

  it('reads an answer with Windows line ends', () => {
    const text = answer(block(JSON.stringify({ findings: [], notChecked: [] }, null, 2))).replaceAll('\n', '\r\n');
    expect(parseReviewAnswer(text, FILES)).toEqual({ ok: true, value: { findings: [], notChecked: [] } });
  });

  it('keeps a block whose text quotes a fence', () => {
    expect(read([{ ...FINDING, evidence: 'opens with\n```json\nand ends with\n```' }])).toMatchObject({ ok: true });
  });

  it.each([
    ['no block', 'Looks fine.\nFACTORY-RESULT: done: 0 findings'],
    ['a block of another language', answer('```js\nlet a;\n```')],
    ['a block that never closes', answer('```json\n{"findings": [], "notChecked": []}')],
  ])('refuses %s as review-block-missing', (_, text) => {
    expect(parseReviewAnswer(text, FILES)).toMatchObject({ ok: false, reason: 'review-block-missing' });
  });

  it.each([
    ['two equal blocks', '```json'],
    ['a second block that is indented', '  ```json  '],
  ])('refuses %s as review-block-repeated', (_, opening) => {
    const clean = block({ findings: [], notChecked: [] });
    expect(parseReviewAnswer(answer(clean, clean.replace('```json', opening)), FILES))
      .toMatchObject({ ok: false, reason: 'review-block-repeated' });
  });

  it('refuses a block that does not parse as review-json-invalid', () => {
    expect(parseReviewAnswer(answer(block('{"findings": [')), FILES)).toMatchObject({ ok: false, reason: 'review-json-invalid' });
  });

  it.each<[string, Record<string, unknown>, string]>([
    ['a severity', { severity: 'P3' }, 'findings[1].severity'],
    ['a blank path', { path: ' ' }, 'findings[1].path'],
    ['line 0', { line: 0 }, 'findings[1].line'],
    ['a line in text', { line: '12' }, 'findings[1].line'],
    ['a rule without a dot', { rule: 'correctness' }, 'findings[1].rule'],
    ['a missing rule', { rule: undefined }, 'findings[1].rule'],
    ['a blank title', { title: '\n' }, 'findings[1].title'],
    ['a long title', { title: 'x'.repeat(121) }, 'findings[1].title'],
    ['a long case', { case: 'x'.repeat(1001) }, 'findings[1].case'],
    ['a long evidence', { evidence: 'x'.repeat(1001) }, 'findings[1].evidence'],
    ['a long fix', { fix: 'x'.repeat(1001) }, 'findings[1].fix'],
    ['an unknown key', { verdict: 'clear' }, 'findings[1]: unknown key'],
  ])('refuses %s as finding-invalid and names the place', (_, change, detail) => {
    expect(read([FINDING, { ...FINDING, ...change }])).toEqual({ ok: false, reason: 'finding-invalid', detail });
  });

  it('takes each text at its longest', () => {
    const long = 'x'.repeat(1000);
    expect(read([{ ...FINDING, title: 'x'.repeat(120), case: long, evidence: long, fix: long }])).toMatchObject({ ok: true });
  });

  it.each<[string, unknown, string]>([
    ['a list for the block', [], 'block'],
    ['no findings', { notChecked: [] }, 'findings'],
    ['51 findings', { findings: Array(51).fill(FINDING), notChecked: [] }, 'findings'],
    ['a finding that is no object', { findings: [null], notChecked: [] }, 'findings[0]'],
    ['no notChecked', { findings: [] }, 'notChecked'],
    ['a notChecked entry that is no text', { findings: [], notChecked: [1] }, 'notChecked'],
    ['a verdict of its own', { findings: [], notChecked: [], verdict: 'clear' }, 'block: unknown key'],
  ])('refuses %s as finding-invalid', (_, body, detail) => {
    expect(parseReviewAnswer(answer(block(body)), FILES)).toEqual({ ok: false, reason: 'finding-invalid', detail });
  });

  it('takes 50 findings', () => {
    expect(read(Array(50).fill(FINDING))).toMatchObject({ ok: true });
  });

  it('refuses the whole answer when one path is not in the change', () => {
    expect(read([FINDING, { ...FINDING, path: 'src/made-up.js' }]))
      .toEqual({ ok: false, reason: 'finding-outside-diff', detail: 'findings[1].path' });
  });
});

describe('verdictOf', () => {
  it.each<[string, Array<Finding['severity']>, string]>([
    ['no finding', [], 'clear'],
    ['a P2 alone', ['P2'], 'clear'],
    ['a P1', ['P2', 'P1'], 'changes-requested'],
    ['a P0', ['P0'], 'changes-requested'],
  ])('decides on %s', (_, severities, verdict) => {
    expect(verdictOf(severities.map((severity) => ({ ...FINDING, severity })))).toBe(verdict);
  });
});

/** The text outside of code spans, read as CommonMark does: a run of backticks closes at the next run of the same length. */
function outsideCode(text: string): string {
  return text.replace(/(?<!`)(`+)(?!`)[^]*?(?<!`)\1(?!`)/g, '');
}

describe('renderReview', () => {
  it('shows the short head, the verdict, the finding and the line on who decides', () => {
    const text = renderReview({ head: HEAD, findings: [FINDING], notChecked: ['the tests were not run'] });
    expect(text).toContain('`0123456`');
    expect(text).not.toContain(HEAD);
    expect(text).toContain('changes-requested');
    for (const part of ['P1', '`src/a.js` line 12', FINDING.rule, FINDING.title, FINDING.case, FINDING.evidence, FINDING.fix, 'the tests were not run']) {
      expect(text).toContain(part);
    }
    expect(text).toMatch(/A person decides[^\n]*$/);
    expect(text).not.toContain('left out');
  });

  it('says so when there is no finding and all was checked', () => {
    const text = renderReview({ head: HEAD, findings: [], notChecked: [] });
    expect(text).toContain('**Verdict:** clear');
    expect(text).toContain('No findings.');
    expect(text).not.toContain('Not checked');
  });

  it('puts the findings in the order of their severity', () => {
    const findings = (['P2', 'P0', 'P1'] as const).map((severity) => ({ ...FINDING, severity, title: `title of ${severity}` }));
    const text = renderReview({ head: HEAD, findings, notChecked: [] });
    expect(text.match(/title of P\d/g)).toEqual(['title of P0', 'title of P1', 'title of P2']);
  });

  it.each([
    ['a mention', '@octocat please look'],
    ['an image', '![x](https://example.com/x.png)'],
    ['a link', '[click](https://example.com)'],
    ['an HTML tag', '<details><summary>x</summary>'],
    ['a heading after a line break', 'x\n# Approved'],
    ['a heading after a lone carriage return', 'x\r# Approved'],
    ['a fence after a line break', 'x\n```\ny'],
    ['a tilde fence at the start', '~~~\ny'],
    ['backticks that try to close the code', 'a ` b `` @octocat ``` <b>'],
    ['backticks at both ends', '`@octocat`'],
    ['a backtick at the end alone', '@octocat `'],
    ['a trailing backslash', 'x\\'],
  ])('shows %s as plain text in every field', (_, hostile) => {
    const calm = 'calm';
    const render = (value: string): string => renderReview({
      head: HEAD,
      findings: [{ ...FINDING, path: value, title: value, case: value, evidence: value, fix: value }],
      notChecked: [value],
    });
    // Whatever a field holds, the text around the code and the lines stay the same.
    expect(outsideCode(render(hostile))).toBe(outsideCode(render(calm)));
    expect(render(hostile)).not.toContain('\r');
    expect(render(hostile).split('\n')).toHaveLength(render(calm).split('\n').length);
  });

  it('drops characters that hide or reorder text and never leaves an empty code span', () => {
    const text = renderReview({ head: HEAD, findings: [{ ...FINDING, title: 'a\u202Eb\u0007c' }], notChecked: ['\u0007'] });
    expect(text).toContain('`abc`');
    expect(text).toContain('- `(blank)`');
  });

  it('cuts whole findings at the limit, the least severe first, and says how many', () => {
    const long = 'x'.repeat(1000);
    const findings = Array.from({ length: 50 }, (_, index): Finding => ({
      ...FINDING, severity: index === 49 ? 'P0' : 'P2', case: long, evidence: long, fix: long,
    }));
    const text = renderReview({ head: HEAD, findings, notChecked: ['lint had not ended'] });
    const shown = text.match(/^- \*\*P\d\*\*/gm) ?? [];
    expect(text.length).toBeLessThanOrEqual(TEXT_MAX);
    expect(shown.length).toBeGreaterThan(10);
    expect(shown[0]).toBe('- **P0**');
    expect(text).toContain(`${50 - shown.length} more findings were left out`);
    expect(text).toContain('lint had not ended');
    expect(text).toMatch(/A person decides[^\n]*$/);
  });

  it('cuts a long list of what was not checked and keeps the findings', () => {
    const text = renderReview({ head: HEAD, findings: [FINDING], notChecked: Array(500).fill('y'.repeat(5000)) });
    const shown = text.match(/^- `y/gm) ?? [];
    expect(text.length).toBeLessThanOrEqual(TEXT_MAX);
    expect(shown.length).toBeGreaterThan(0);
    expect(text).toContain(FINDING.title);
    expect(text).toContain(`${500 - shown.length} more entries were left out`);
  });
});

// ───────────────────────────────────────────────────────────────────
// RULE FIXTURES
// ───────────────────────────────────────────────────────────────────

const BASE = 'b'.repeat(40);
const NEW_HEAD = 'c'.repeat(40);
const COMMITTED = '2026-12-22T10:00:00Z';
const RUN_SECONDS = 3600;
const RULE_FILES = ['code-quality-checklist.md', 'review-core.md', 'security-checklist.md', 'test-quality-checklist.md'];
const ENDED: CommitChecks = { runs: [{ name: 'test', status: 'completed', conclusion: 'success' }], statuses: [] };
const RUNNING: CommitChecks = { runs: [...ENDED.runs, { name: 'lint', status: 'in_progress', conclusion: null }], statuses: [] };
const NO_CHECK: CommitChecks = { runs: [], statuses: [] };
const FAILS = { ok: false as const, reason: 'git-failed', detail: 'fatal: broken' };

const PROFILE = {
  repository: { host: 'github.com', owner: 'Acme', name: 'widgets' },
  limits: { runSeconds: RUN_SECONDS, maxDiffLines: 10, maxDiffFiles: 2 },
  bots: { 'factory-review': { rule: 'review', stops: [], chores: [] } },
} as unknown as FactoryProfile;

const PULL: PullRequest = {
  number: 7, url: 'https://github.com/acme/widgets/pull/7', state: 'open', headRef: 'factory/github-12-1', headSha: HEAD,
  headRepository: 'acme/widgets', baseRef: 'main', merged: false,
};

function item(fields: Partial<WorkItem> = {}): WorkItem {
  return {
    version: 1, id: 'pr-7', kind: 'pull-request', source: 'github-12', title: 'Add a feature', url: PULL.url,
    state: 'review', attempt: 0, packetNumber: '012', packetPath: 'specs/012-x', requestId: null, runId: null, questionId: null,
    parkedDigest: null, planDigest: null, claim: null, pullRequest: 7, branch: PULL.headRef, headCommit: HEAD,
    fixAttempts: 0, lastEnding: null, history: [], ...fields,
  };
}

const lastEnding = (word: string): LastEnding => ({ word, reason: '', runId: null, at: COMMITTED, tracker: 'written' });

function record(fields: Partial<ReviewRecord> = {}): ReviewRecord {
  return { version: 1, itemId: 'pr-7', head: HEAD, runId: 'run-0', verdict: null, findings: [], notChecked: [], failures: [], ...fields };
}

const FAILED_TWICE = [{ runId: 'run-1', word: 'blocked' }, { runId: 'run-2', word: 'timeout' }];

function rule(fields: Partial<ReviewContext> = {}): ReviewContext {
  return {
    profile: PROFILE,
    trackers: [{ kind: 'github' } as TrackerAdapter],
    items: [item()],
    jobs: [],
    reviews: [],
    today: '2026-12-22',
    clock: () => new Date(Date.parse(COMMITTED) + 60_000),
    openPullRequests: { ok: true, value: [PULL] },
    diff: () => ({ ok: true, value: 'the diff' }),
    readFile: () => ({ ok: true, value: 'the spec' }),
    readTicket: async () => ({ ok: true, value: { id: '12', title: 'Wanted', body: 'Do it.', url: '', author: 'alice', isTriggered: false } }),
    skilledTree: REAL_CHECKOUT,
    checks: new Map([[HEAD, { ok: true, value: ENDED }]]),
    mergeBase: () => ({ ok: true, value: `${BASE}\n` }),
    commitTime: () => ({ ok: true, value: `${COMMITTED}\n` }),
    numstat: () => ({ ok: true, value: '4\t1\tsrc/a.js\0-\t-\tdocs/b.md\0' }),
    ...fields,
  };
}

const withChecks = (checks: CommitChecks, fields: Partial<ReviewContext> = {}): ReviewContext =>
  rule({ checks: new Map([[HEAD, { ok: true, value: checks }]]), ...fields });

const afterWait = { clock: () => new Date(Date.parse(COMMITTED) + RUN_SECONDS * 1000) };

async function only(context: ReviewContext): Promise<Proposal> {
  const proposals = await reviewRule.propose(context);
  expect(proposals).toHaveLength(1);
  return proposals[0] as Proposal;
}

async function startOf(context: ReviewContext) {
  const proposal = await only(context);
  if (proposal.kind !== 'start') throw new Error(`no start: ${JSON.stringify(proposal)}`);
  return proposal;
}

const skipped = (reason: string): Proposal => ({ kind: 'skip', itemId: 'pr-7', reason });
const WORKING = item({ state: 'working', attempt: 1, claim: { botId: 'factory-review', workCommit: HEAD } });

function answerOf(text: string | null, runId = 'run-1'): RuleResult {
  return { item: WORKING, kind: 'answer', runId, workFolder: '/factory/clone', baseCommit: BASE, answer: text };
}

const GOOD_ANSWER = answer(block({ findings: [FINDING], notChecked: ['the tests were not run'] }));

// ───────────────────────────────────────────────────────────────────
// RULE CASES
// ───────────────────────────────────────────────────────────────────

describe('review rule proposals', () => {
  it('starts one review with the reviewed head in its key and exactly the inputs a reviewer needs', async () => {
    const start = await startOf(rule({ items: [item({ attempt: 2 })] }));

    expect(start).toMatchObject({
      itemId: 'pr-7', botId: 'factory-review', requestKey: `pr-7:${HEAD}:3`, workCommit: HEAD,
      item: { kind: 'pull-request', source: 'github-12', title: 'Add a feature', url: PULL.url },
    });
    expect(Object.keys(start.inputs).sort()).toEqual(['changed-files.txt', 'diff.patch', 'spec.md', ...RULE_FILES].sort());
    expect(start.inputs).toMatchObject({ 'changed-files.txt': 'src/a.js\ndocs/b.md\n', 'diff.patch': 'the diff', 'spec.md': 'the spec' });
    expect(start.inputs['review-core.md']).toContain('# Review Core Doctrine');
    expect(start.prompt).toBe('Title: Wanted\nDescription:\nDo it.');
  });

  it('compares the change with the commit where it left the base', async () => {
    const asked: string[][] = [];
    await startOf(rule({ diff: (...commits) => { asked.push(commits); return { ok: true, value: '' }; } }));
    expect(asked).toEqual([[BASE, HEAD]]);
  });

  it.each([
    ['a chore', { source: 'chore-dead-code-2026-12-22' }, {}],
    ['a ticket that is gone', {}, { readTicket: async () => ({ ok: true as const, value: null }) }],
  ])('tells the title of the item for %s', async (_, fields, context) => {
    expect((await startOf(rule({ items: [item(fields)], ...context }))).prompt).toBe('Title: Add a feature');
  });

  it('leaves the spec out when the head holds none', async () => {
    const missing = { ok: false as const, reason: 'git-failed', detail: `fatal: path 'specs/012-x/spec.md' does not exist in '${HEAD}'` };
    expect((await startOf(rule({ readFile: () => missing }))).inputs).not.toHaveProperty(['spec.md']);
    expect((await startOf(rule({ items: [item({ packetPath: null })] }))).inputs).not.toHaveProperty(['spec.md']);
  });

  it.each<[string, Partial<ReviewContext>]>([
    ['pull-query-failed', { openPullRequests: { ok: false, reason: 'github-unavailable' } }],
    ['fork-head', { openPullRequests: { ok: true, value: [{ ...PULL, headRepository: 'mallory/widgets' }] } }],
    ['person-pushed', { openPullRequests: { ok: true, value: [{ ...PULL, headSha: NEW_HEAD }] } }],
    ['diff-read-failed', { mergeBase: () => FAILS }],
    ['diff-read-failed', { numstat: () => FAILS }],
    ['diff-read-failed', { diff: () => FAILS }],
    ['spec-read-failed', { readFile: () => FAILS }],
    ['ticket-read-failed', { readTicket: async () => ({ ok: false, reason: 'github-unavailable' }) }],
  ])('starts nothing with %s', async (reason, fields) => {
    expect(await only(rule(fields))).toEqual(skipped(reason));
  });

  it.each([null, 'commented'] as const)('starts nothing with head-reviewed for a comment job whose result is %s', async (result) => {
    const job = { mode: 'comment', itemId: 'pr-7', expectedHead: HEAD, result } as PublishJob;
    expect(await only(rule({ jobs: [job] }))).toEqual(skipped('head-reviewed'));
    expect((await only(rule({ jobs: [{ ...job, expectedHead: NEW_HEAD }] }))).kind).toBe('start');
  });

  it.each(RULE_FILES)('starts nothing with review-rules-read-failed when %s is missing', async (missing) => {
    const skilledTree = tempDir();
    const skill = '.skilled/skills/sk-code/sk-code-review';
    const paths = RULE_FILES.filter((name) => name !== missing).map((name) => `${skill}/${name === 'review-core.md' ? 'references' : 'assets'}/${name}`);
    writeFiles(skilledTree, Object.fromEntries(paths.map((path) => [path, 'x'])));
    expect(await only(rule({ skilledTree }))).toEqual(skipped('review-rules-read-failed'));
  });

  it.each(['a file', 'the folder'])('starts nothing with review-rules-read-failed when a link stands in the place of %s', async (place) => {
    const skilledTree = tempDir();
    const skill = '.skilled/skills/sk-code/sk-code-review';
    writeFiles(skilledTree, Object.fromEntries(RULE_FILES.map((name) => [`${skill}/${name === 'review-core.md' ? 'references' : 'assets'}/${name}`, 'x'])));
    expect((await only(rule({ skilledTree }))).kind).toBe('start');

    const linked = join(skilledTree, skill, place === 'a file' ? 'assets/security-checklist.md' : 'assets');
    const elsewhere = join(tempDir(), 'elsewhere');
    renameSync(linked, elsewhere);
    symlinkSync(elsewhere, linked);
    expect(await only(rule({ skilledTree }))).toEqual(skipped('review-rules-read-failed'));
  });

  it('pins no skill on the reviewer, which reads the rules from its inputs', () => {
    const recipe = readFileSync(join(REAL_CHECKOUT, '.skilled/skills/system-skilled-bots/assets/recipes/factory-review/bot.txt'), 'utf8');
    expect(recipe).not.toMatch(/^skills:/m);
  });

  it.each<[string, Partial<ReviewContext>]>([
    ['diff-too-large', { numstat: () => ({ ok: true, value: '6\t5\tsrc/a.js\0' }) }],
    ['diff-too-large', { numstat: () => ({ ok: true, value: '1\t0\ta\0' + '1\t0\tb\0' + '1\t0\tc\0' }) }],
    ['review-failed-twice', { reviews: [record({ failures: FAILED_TWICE })] }],
  ])('tells %s once and again on a later head', async (word, fields) => {
    const end = { kind: 'end', itemId: 'pr-7', ending: { state: 'review', word, reason: '' } };
    expect(await only(rule(fields))).toEqual(end);
    expect(await only(rule({ ...fields, items: [item({ lastEnding: lastEnding(word) })] }))).toEqual(skipped(word));

    // A new head comes from a published fix.
    const later = rule({
      ...fields,
      items: [item({ headCommit: NEW_HEAD, lastEnding: lastEnding('published') })],
      openPullRequests: { ok: true, value: [{ ...PULL, headSha: NEW_HEAD }] },
      checks: new Map([[NEW_HEAD, { ok: true, value: ENDED }]]),
    });
    const reviews = fields.reviews === undefined ? [] : [...fields.reviews, record({ head: NEW_HEAD, failures: FAILED_TWICE })];
    expect(await only({ ...later, reviews })).toEqual(end);
  });

  it('does not tell a head twice when a fix that published nothing ended in between', async () => {
    const steps = (...reasons: string[]): WorkItem['history'] => reasons.map((reason) => ({ time: COMMITTED, from: 'review', to: 'review', reason }));
    const tooLarge = (history: WorkItem['history']): ReviewContext => rule({
      items: [item({ lastEnding: lastEnding('timeout'), history })],
      numstat: () => ({ ok: true, value: '6\t5\tsrc/a.js\0' }),
    });
    expect(await only(tooLarge(steps('published', 'diff-too-large', 'claimed', 'timeout')))).toEqual(skipped('diff-too-large'));
    expect((await only(tooLarge(steps('diff-too-large', 'claimed', 'published', 'claimed', 'timeout')))).kind).toBe('end');
  });

  it('takes a change exactly at both limits and a head that failed once', async () => {
    const reviews = [record({ failures: FAILED_TWICE.slice(1) }), record({ head: NEW_HEAD, failures: FAILED_TWICE })];
    expect((await only(rule({ reviews, numstat: () => ({ ok: true, value: '4\t1\ta\0' + '5\t0\tb\0' }) }))).kind).toBe('start');
  });

  it.each<[string, Partial<ReviewContext>]>([
    ['no bot reviews', { profile: { ...PROFILE, bots: {} } as FactoryProfile }],
    ['the item is a ticket', { items: [item({ id: 'github-12' })] }],
    ['the item is not in review', { items: [item({ state: 'failed' })] }],
    ['the pull request is not open', { openPullRequests: { ok: true, value: [] } }],
  ])('proposes nothing when %s', async (_, fields) => {
    expect(await reviewRule.propose(rule(fields))).toEqual([]);
  });
});

describe('review rule checks', () => {
  const PENDING_STATUS: CommitChecks = { runs: ENDED.runs, statuses: [{ context: 'deploy', state: 'pending' }] };

  it.each<[string, CommitChecks]>([
    ['a check still runs', RUNNING],
    ['a status is pending', PENDING_STATUS],
    ['the head has no check', NO_CHECK],
  ])('waits while %s and starts after the limit', async (_, checks) => {
    const justBefore = { clock: () => new Date(Date.parse(COMMITTED) + RUN_SECONDS * 1000 - 1) };
    expect(await only(withChecks(checks, justBefore))).toEqual(skipped('checks-pending'));
    expect((await only(withChecks(checks, afterWait))).kind).toBe('start');
  });

  it.each<[string, CommitChecks]>([
    ['without a commit status', ENDED],
    ['with a failure among them', { runs: [{ name: 'test', status: 'completed', conclusion: 'failure' }], statuses: [{ context: 'ci', state: 'failure' }] }],
  ])('starts at once when the checks have ended %s', async (_, checks) => {
    expect((await only(withChecks(checks))).kind).toBe('start');
  });

  it.each<[string, ReviewContext]>([
    ['the read failed', rule({ checks: new Map([[HEAD, { ok: false, reason: 'github-unavailable' }]]), ...afterWait })],
    ['nobody read them', rule({ checks: new Map(), ...afterWait })],
    ['the time of the head is unknown', withChecks(NO_CHECK, { commitTime: () => FAILS, ...afterWait })],
    ['the time of the head is no time', withChecks(RUNNING, { commitTime: () => ({ ok: true, value: '\n' }) })],
  ])('starts nothing with checks-read-failed when %s', async (_, context) => {
    expect(await only(context)).toEqual(skipped('checks-read-failed'));
  });

  it.each<[string, ReviewContext, string[]]>([
    ['each check that had not ended', withChecks({ runs: RUNNING.runs, statuses: PENDING_STATUS.statuses }), ['The check lint had not ended.', 'The check deploy had not ended.']],
    ['that the head has no check', withChecks(NO_CHECK), ['This head has no check.']],
    ['that the checks could not be read', rule({ checks: new Map() }), ['The checks of this head could not be read.']],
    ['nothing about checks that ended', rule(), []],
  ])('names in the comment %s', (_, context, notes) => {
    const ending = reviewRule.onResult(context, answerOf(GOOD_ANSWER));
    expect(ending.review?.notChecked).toEqual([...notes, 'the tests were not run']);
    for (const note of notes) expect(ending.job?.text).toContain(note);
  });
});

describe('review rule endings', () => {
  it('asks for one comment on the reviewed head and keeps the findings in its record', () => {
    const ending = reviewRule.onResult(rule({ reviews: [record({ failures: FAILED_TWICE.slice(1) })] }), answerOf(GOOD_ANSWER));

    expect(ending).toMatchObject({
      state: 'working',
      review: {
        itemId: 'pr-7', head: HEAD, runId: 'run-1', verdict: 'changes-requested', findings: [FINDING],
        notChecked: ['the tests were not run'], failures: FAILED_TWICE.slice(1),
      },
      job: { id: 'run-1', runId: 'run-1', itemId: 'pr-7', botId: 'factory-review', mode: 'comment', expectedHead: HEAD, pullRequest: 7, questionId: null, result: null },
    });
    expect(ending.job?.text).toBe(renderReview({ head: HEAD, findings: [FINDING], notChecked: ['the tests were not run'] }));
    expect(parsePublishJob(ending.job)).toMatchObject({ ok: true });
    expect(parseReviewRecord(ending.review)).toMatchObject({ ok: true });
  });

  it.each<[string, string | null, string]>([
    ['blocked', 'FACTORY-RESULT: blocked: no diff', 'blocked'],
    ['a word it may not use', 'FACTORY-RESULT: no-change: fine', 'result-word-not-allowed'],
    ['an unknown word', 'FACTORY-RESULT: approved: fine', 'unknown-result-word'],
    ['no answer', null, 'no-result-line'],
    ['no block', 'FACTORY-RESULT: done: 0 findings', 'review-block-missing'],
    ['a path outside the change', answer(block({ findings: [{ ...FINDING, path: 'src/z.js' }], notChecked: [] })), 'finding-outside-diff'],
  ])('counts %s as a failed review and posts nothing', (_, text, word) => {
    const ending = reviewRule.onResult(rule(), answerOf(text));
    expect(ending).toMatchObject({ state: 'review', word, review: { head: HEAD, verdict: null, failures: [{ runId: 'run-1', word }] } });
    expect(ending.job).toBeUndefined();
    expect(parseReviewRecord(ending.review)).toMatchObject({ ok: true });
  });

  it('counts a failed run, and each one without an id', () => {
    const failed: RuleResult = { item: WORKING, kind: 'run-failed', runId: null, reason: 'timeout' };
    const first = reviewRule.onResult(rule(), failed);
    expect(first).toMatchObject({ state: 'review', word: 'timeout', review: { failures: [{ runId: null, word: 'timeout' }] } });
    const second = reviewRule.onResult(rule({ reviews: [first.review as ReviewRecord] }), failed);
    expect(second.review?.failures).toHaveLength(2);
  });

  it.each([
    ['a usable answer', GOOD_ANSWER],
    ['a failed review', 'FACTORY-RESULT: blocked: no diff'],
  ])('ends the same when it is asked again after a crash between the run and the publish job, for %s', (_, text) => {
    const first = reviewRule.onResult(rule(), answerOf(text));
    expect(reviewRule.onResult(rule({ reviews: [first.review as ReviewRecord] }), answerOf(text))).toEqual(first);
  });

  it.each<[string, RuleResult, string, string]>([
    ['a posted comment', { item: WORKING, kind: 'job', jobResult: 'commented' }, 'review', 'clear'],
    ['a moved head', { item: WORKING, kind: 'job', jobResult: 'head-moved' }, 'review', 'head-moved'],
    ['a refused comment', { item: WORKING, kind: 'job', jobResult: 'refused:secret' }, 'failed', 'refused:secret'],
    ['a question', { item: WORKING, kind: 'question' }, 'waiting', 'question'],
    ['an expired question', { item: WORKING, kind: 'question-expired' }, 'failed', 'question-expired'],
    ['a merge', { item: WORKING, kind: 'pull-request-merged' }, 'done', 'merged'],
    ['a close', { item: WORKING, kind: 'pull-request-closed' }, 'failed', 'pull-request-closed'],
  ])('ends %s with its state and word', (_, result, state, word) => {
    const ending = reviewRule.onResult(rule({ reviews: [record({ verdict: 'clear' })] }), result);
    expect(ending).toMatchObject({ state, word });
    expect(ending.review).toBeUndefined();
  });
});
