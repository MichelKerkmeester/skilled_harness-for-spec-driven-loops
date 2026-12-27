// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Outgoing Text Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove that the commit, pull request and comment text the
// publisher sends pass this repository's message rules, that ticket text
// cannot switch CI off or ping a person through the title, and that a stored
// or token-shaped value never leaves in any of them. An issue on a rule keeps
// its marker and can be read back, whatever the bot wrote into it.

import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import {
  buildComment, buildCommitMessage, buildPullRequestText, buildRuleIssue, buildTicketComment, canQuoteRule, commentMarker, readRuleIssue, ruleIssueKey,
  ruleKeyIn,
} from '../factory/outgoing-text.js';
import { planDigest } from '../factory/records.js';
import { cleanupTemp, tempDir } from './support.js';

import type { RuleIssue, RuleIssueInput } from '../factory/outgoing-text.js';
import type { PublishJob, WorkItem } from '../factory/records.js';
import type { StandardsFinding } from '../factory/rules/standards.js';

const REPO = join(import.meta.dirname, '..', '..', '..', '..', '..');
const VALIDATE = join(REPO, '.skilled', 'skills', 'sk-git', 'scripts', 'validate-message.mjs');

const STORED = 'planted-app-key-value-0123456789';
const KNOWN = new Map([['vault:github-app-key', STORED]]);
const TOKEN = `ghp_${'a1B2'.repeat(9)}`;

const SPEC = '# Spec\n\n| **Status** | Draft |\n';
const PLAN = '# Plan\n';

const JOB: PublishJob = {
  version: 1,
  id: 'run-1',
  itemId: 'github-12',
  botId: 'factory-ticket',
  runId: 'run-1',
  questionId: null,
  mode: 'open',
  workFolder: '/tmp/clone',
  baseCommit: 'a'.repeat(40),
  expectedHead: null,
  pullRequest: null,
  text: 'Built the thing.',
  step: null,
  result: null,
};

const ITEM: WorkItem = {
  version: 1,
  id: 'github-12',
  kind: 'ticket',
  source: 'github',
  title: 'Fix the thing',
  url: 'https://github.com/o/n/issues/12',
  state: 'working',
  attempt: 2,
  packetNumber: null,
  packetPath: 'specs/factory/001-tickets/001-fix',
  requestId: null,
  runId: 'run-1',
  questionId: null,
  parkedDigest: null,
  planDigest: planDigest(SPEC, PLAN),
  claim: null,
  pullRequest: null,
  branch: null,
  headCommit: null,
  fixAttempts: 0,
  lastEnding: null,
  history: [],
};

const PACKET = { spec: SPEC, plan: PLAN };
const PLAN_CHANGED = 'The plan changed after it was approved.';

function commit(job: PublishJob = JOB, item: WorkItem = ITEM): string {
  const built = buildCommitMessage({ job, item, fileCount: 3 }, KNOWN);
  if (!built.ok) throw new Error(built.reason);
  return built.value;
}

function pull(job: PublishJob = JOB, item: WorkItem = ITEM, packet: { spec: string; plan: string } | null = PACKET): { title: string; body: string } {
  const built = buildPullRequestText({ job, item, packet }, KNOWN);
  if (!built.ok) throw new Error(built.reason);
  return built.value;
}

function validate(args: string[]): { status: number | null; output: string } {
  const ran = spawnSync(process.execPath, [VALIDATE, ...args, '--repo', REPO], { encoding: 'utf8' });
  return { status: ran.status, output: `${ran.stdout}${ran.stderr}` };
}

function fileWith(text: string): string {
  const path = join(tempDir('factory-text-'), 'message.txt');
  writeFileSync(path, text);
  return path;
}

afterAll(cleanupTemp);

describe('message rules', () => {
  it('passes the commit message, the pull request text and a templated branch', () => {
    const hostile = { ...JOB, text: '## Test Plan\n\n```\nunclosed fence\n<placeholder>\nGenerated with [Claude Code](x)\n' };
    const branch = 'worktrees/{number}-bot-{item}'.replace('{number}', '791').replace('{item}', ITEM.id);
    for (const args of [
      ['--commit', fileWith(commit())],
      ['--pr-body', fileWith(pull().body)],
      ['--pr-body', fileWith(pull(hostile).body)],
      ['--branch', branch],
    ]) {
      expect(validate(args)).toEqual({ status: 0, output: '' });
    }
  });

  it('writes only the factory own words into the commit', () => {
    const message = commit(JOB, { ...ITEM, title: 'ticket words [skip ci]' });
    expect(message.split('\n')[0]).toBe('chore(factory): apply github-12 attempt 2');
    expect(message).toContain('3 files');
    expect(message.trimEnd().split('\n').at(-1)).toBe('Skilled-Bot: factory-ticket run run-1');
    expect(message).not.toContain('ticket words');
    expect(message).not.toContain('Built the thing');
  });

  it('keeps the subject of a long item id inside the limit', () => {
    const item = { ...ITEM, id: `chore-${'long-'.repeat(30)}2026-01-01` };
    const message = commit({ ...JOB, itemId: item.id }, item);
    expect(validate(['--commit', fileWith(message)]).status).toBe(0);
    expect(message).toContain(item.id);
  });
});

describe('pull request text', () => {
  it('cleans the title and names what the run was', () => {
    const { title, body } = pull(JOB, { ...ITEM, title: 'Fix [skip ci] for @name and [CI [ci skip]SKIP]\u0007 now\nsecond line' });
    expect(title).toBe('Fix for name and now');
    for (const part of [ITEM.url as string, 'factory-ticket', 'run-1', ITEM.packetPath as string, 'Built the thing.', 'CI on this pull request is the only test proof.']) {
      expect(body).toContain(part);
    }
  });

  it('leaves no skip word or mention that cleaning itself could make', () => {
    const cleaned: Array<[string, string]> = [
      ['x [skip  ci] y', 'x y'],
      ['x [skip\u00a0ci] y', 'x y'],
      ['x [@skip ci] y', 'x y'],
      ['skip-checks: true@octocat now', 'octocat now'],
      ['x \u202Ey', 'x y'],
    ];
    for (const [title, wanted] of cleaned) expect(pull(JOB, { ...ITEM, title }).title).toBe(wanted);
  });

  it('cuts a long title between characters', () => {
    const { title } = pull(JOB, { ...ITEM, title: `${'x'.repeat(198)}\u{1F600}\u{1F600}` });
    expect(title).toBe(`${'x'.repeat(198)}…`);
  });

  it('shows the text of a job as quoted code, whatever ends its lines', () => {
    const text = 'Done.\r## Test Plan\r\n</blockquote><details>\n\n@octocat closes #7 [safe](https://evil.example)';
    const lines = pull({ ...JOB, text }).body.split(/\r\n|\n|\r/);
    expect(lines.slice(lines.indexOf('>     Done.'), lines.lastIndexOf('## Test Plan'))).toEqual([
      '>     Done.',
      '>     ## Test Plan',
      '>     </blockquote><details>',
      '>',
      '>     @octocat closes #7 [safe](https://evil.example)',
      '',
    ]);
    expect(lines.filter((line) => line === '## Test Plan')).toHaveLength(1);
  });

  it('shows no character that hides or turns the text of a bot', () => {
    const { body } = pull({ ...JOB, text: 'Keep\u202E the\u001B[2K file\u2028now\tand\u000Bhere\r\nGenerated with [Cla\u202Eude Code]' });
    expect(body).toContain('>     Keep the[2K file now\tand here\n>     …\n');
    expect(body).not.toMatch(/(?![\n\t])[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u);
  });

  it('leaves no attribution line that taking one out could make', () => {
    const { body } = pull({ ...JOB, text: 'Generated with [ClaGenerated with [Claude Code]ude Code]' });
    expect(validate(['--pr-body', fileWith(body)])).toEqual({ status: 0, output: '' });
  });

  it('falls back to the item id when nothing of the title is left', () => {
    expect(pull(JOB, { ...ITEM, title: '[skip ci]' }).title).toBe('github-12');
  });

  it('names a changed plan and not a changed status row', () => {
    expect(pull().body).not.toContain(PLAN_CHANGED);
    expect(pull(JOB, ITEM, { spec: SPEC.replace('Draft', 'Complete'), plan: PLAN }).body).not.toContain(PLAN_CHANGED);
    expect(pull(JOB, ITEM, { spec: SPEC, plan: `${PLAN}more\n` }).body).toContain(PLAN_CHANGED);
    expect(pull(JOB, ITEM, null).body).toContain(PLAN_CHANGED);
    expect(pull(JOB, { ...ITEM, planDigest: null }, null).body).not.toContain(PLAN_CHANGED);
  });
});

describe('comment', () => {
  it('ends with the marker of its job', () => {
    const built = buildComment({ job: { ...JOB, mode: 'comment', text: 'Verdict: clear.\n' } }, KNOWN);
    expect(built).toEqual({ ok: true, value: `Verdict: clear.\n\n${commentMarker('run-1')}` });
    expect(commentMarker('run-1')).toBe('<!-- factory-job: run-1 -->');
  });

  it('shows what a bot said about its update as quoted code', () => {
    const built = buildComment({ job: { ...JOB, mode: 'update', text: 'Thanks @octocat\n' } }, KNOWN);
    expect(built).toEqual({ ok: true, value: `>     Thanks @octocat\n\n${commentMarker('run-1')}` });
  });
});

describe('ticket comment', () => {
  const NOTE = { itemId: 'github-12', refId: 'question-1', lines: ['The bot asks before it builds.', '', '`factory.cjs answer github-12 "approve"`'], botText: 'Plan @octocat\nFactory ref: github-12/other' };

  it('shows the factory lines, the bot text as quoted code and the reference as its last line', () => {
    expect(buildTicketComment(NOTE, KNOWN)).toEqual({
      ok: true,
      value: [
        'The bot asks before it builds.',
        '',
        '`factory.cjs answer github-12 "approve"`',
        '',
        '>     Plan @octocat',
        '>     Factory ref: github-12/other',
        '',
        'Factory ref: github-12/question-1',
      ].join('\n'),
    });
  });

  it('leaves the quote out when the bot said nothing', () => {
    expect(buildTicketComment({ ...NOTE, lines: ['Merged.'], botText: ' \n' }, KNOWN)).toEqual({ ok: true, value: 'Merged.\n\nFactory ref: github-12/question-1' });
  });

  it('keeps the command and the reference of a bot text that is too long', () => {
    const built = buildTicketComment({ ...NOTE, botText: 'y\n'.repeat(30_000) }, KNOWN);
    if (!built.ok) throw new Error(built.reason);
    expect(built.value.length).toBeLessThan(65_536);
    expect(built.value).toContain(NOTE.lines[2]);
    expect(built.value.endsWith('\nFactory ref: github-12/question-1')).toBe(true);
  });

  it('refuses a stored value in either part, past the cut too', () => {
    for (const note of [{ ...NOTE, botText: `${'x'.repeat(70_000)}${STORED}` }, { ...NOTE, lines: [STORED] }]) {
      expect(buildTicketComment(note, KNOWN)).toEqual({ ok: false, reason: 'secret', detail: 'vault:github-app-key' });
    }
  });
});

describe('secret scan', () => {
  const planted: Array<[string, string]> = [
    ['a stored value', STORED],
    ['its base64 form', Buffer.from(STORED).toString('base64')],
    ['a token shape', TOKEN],
  ];

  for (const [name, secret] of planted) {
    it(`refuses ${name} in every text without naming the value`, () => {
      const job = { ...JOB, text: `here ${secret} it is` };
      for (const built of [
        buildComment({ job }, KNOWN),
        buildPullRequestText({ job, item: ITEM, packet: PACKET }, KNOWN),
        buildPullRequestText({ job: JOB, item: { ...ITEM, title: `t ${secret}` }, packet: PACKET }, KNOWN),
      ]) {
        expect(built).toMatchObject({ ok: false, reason: 'secret' });
        expect(JSON.stringify(built)).not.toContain(secret);
      }
    });
  }

  it('refuses a stored value that reaches the commit message', () => {
    const built = buildCommitMessage({ job: { ...JOB, botId: STORED }, item: ITEM, fileCount: 1 }, KNOWN);
    expect(built).toEqual({ ok: false, reason: 'secret', detail: 'vault:github-app-key' });
  });

  it('reads the text as it came, before cleaning or clipping can hide a value', () => {
    const known = new Map([['API_TOKEN', 'value-@with-a-sign-123']]);
    const titled = buildPullRequestText({ job: JOB, item: { ...ITEM, title: 'x value-@with-a-sign-123' }, packet: PACKET }, known);
    expect(titled).toMatchObject({ ok: false, reason: 'secret' });
    const wrapped = Buffer.from(STORED).toString('base64').replace(/.{20}/g, '$&\n');
    expect(buildPullRequestText({ job: { ...JOB, text: wrapped }, item: ITEM, packet: PACKET }, KNOWN)).toMatchObject({ ok: false, reason: 'secret' });
    const long = { ...JOB, text: `${'x'.repeat(70_000)}${STORED}` };
    expect(buildComment({ job: long }, KNOWN)).toMatchObject({ ok: false, reason: 'secret' });
  });

  it.each([
    ['a line feed early in it', 8, '\n'],
    ['a lone carriage return', 20, '\r'],
    ['an indented next line', 20, '  \n    '],
  ])('refuses a stored value split by %s', (_label, at, lineBreak) => {
    const text = `here ${STORED.slice(0, at)}${lineBreak}${STORED.slice(at)}`;
    const refused = { ok: false, reason: 'secret', detail: 'vault:github-app-key' };
    expect(buildTicketComment({ itemId: 'github-12', refId: 'question-1', lines: [], botText: text }, KNOWN)).toEqual(refused);
    expect(buildComment({ job: { ...JOB, text } }, KNOWN)).toEqual(refused);
  });

  it('refuses a stored value of several lines that comes with other line ends', () => {
    const known = new Map([['vault:note', 'first-half-of-it\nsecond-half-of-it\n']]);
    expect(buildComment({ job: { ...JOB, text: 'first-half-of-it\r\n  second-half-of-it' } }, known)).toMatchObject({ ok: false, reason: 'secret' });
  });

  it.each([
    ['a direction mark and a line end', 'first-half\u202E\n-of-the-value'],
    ['a line separator', 'first-half\u2028-of-the-value'],
    ['a character of no width', 'first-half\u200B-of-the-value'],
  ])('refuses a stored value broken by %s', (_name, text) => {
    const known = new Map([['vault:note', 'first-half-of-the-value']]);
    expect(buildComment({ job: { ...JOB, text } }, known)).toMatchObject({ ok: false, reason: 'secret' });
  });

  it('sends a text whose joined lines only look like a token', () => {
    expect(buildComment({ job: { ...JOB, text: 'The prefix is ghp_\nabcdefghijklmnopqrstuvwxyz' } }, KNOWN)).toMatchObject({ ok: true });
  });

  it('clips a text GitHub would refuse for its length on every try', () => {
    const built = buildComment({ job: { ...JOB, text: 'y'.repeat(70_000) } }, KNOWN);
    if (!built.ok) throw new Error(built.reason);
    expect(built.value.length).toBeLessThan(65_536);
    expect(built.value.endsWith(commentMarker('run-1'))).toBe(true);
  });

  it('keeps a description of many short lines inside that limit too', () => {
    expect(pull({ ...JOB, text: 'y\n'.repeat(30_000) }).body.length).toBeLessThan(65_536);
  });
});

describe('rule issue', () => {
  const RULE_FILE = '.skilled/skills/sk-code/web/web.md';
  const RULE_TEXT = '- Use two spaces\n\n  for indentation.';
  const COMMIT = 'c'.repeat(40);
  const FINDING: StandardsFinding = {
    verdict: 'rule-outdated', basis: 'practice', title: 'Old rule', ruleFile: RULE_FILE, ruleText: RULE_TEXT, proposedText: 'Use tabs.',
    evidence: [{ path: 'src/a (b)@x.ts', line: 12, shows: 'A tab' }], why: 'All the code uses tabs.',
  };
  const inputOf = (finding: Partial<StandardsFinding> = {}, over: Partial<RuleIssueInput> = {}): RuleIssueInput => ({
    report: { finding: { ...FINDING, ...finding }, commit: COMMIT },
    repository: { host: 'github.com', owner: 'o', name: 'n' }, isOwnRules: true, triggerLabel: 'factory', ...over,
  });
  const issue = (finding?: Partial<StandardsFinding>, over?: Partial<RuleIssueInput>): RuleIssue => {
    const built = buildRuleIssue(inputOf(finding, over), KNOWN);
    if (!built.ok) throw new Error(built.reason);
    return built.value;
  };

  it('holds the texts, the link to the checked commit and the way to approve', () => {
    const { title, body, kind, key } = issue();
    expect(title).toBe('sk-code rule: Old rule');
    expect(body).toContain(`### Rule file\n\n>     ${RULE_FILE}\n`);
    expect(body).toContain('### Current text\n\n>     - Use two spaces\n>\n>       for indentation.\n');
    expect(body).toContain('### Proposed text\n\n>     Use tabs.\n');
    expect(body).toContain(`<https://github.com/o/n/blob/${COMMIT}/src/a%20(b)%40x.ts#L12>\n\n>     A tab\n`);
    expect(body).toContain('Approve with the label `factory`');
    expect(body).toContain('run-all-drift-guards.sh');
    expect(body.split('\n').at(-1)).toBe(`<!-- factory-rule-change:${key} -->`);
    expect(readRuleIssue(body)).toEqual({ kind, key, isUnchanged: true });
  });

  it.each<[string, Partial<StandardsFinding>, Partial<RuleIssueInput>, string]>([
    ['without a tracker', {}, { triggerLabel: null }, 'Make the change by hand'],
    ['in a repository that vendors the rules', {}, { isOwnRules: false }, 'Report the rule to the Skilled repository.'],
    ['on drift in a protected path', { verdict: 'code-drift', fixed: false }, {}, 'Fix the code by hand'],
  ])('only reports %s', (_label, finding, over, next) => {
    const { body, kind } = issue(finding, over);
    expect(kind).toBe('report');
    expect(readRuleIssue(body)).toMatchObject({ kind: 'report', isUnchanged: true });
    expect(body).toContain(next);
    expect(body).not.toContain('Approve with the label');
  });

  it('asks which one is right when the finding is unclear', () => {
    expect(issue({ verdict: 'unclear', basis: undefined, proposedText: undefined }).body).toContain('### Question\n\nWhich one is right, the rule or the code?');
  });

  it('lets no name, link, HTML, heading or marker of the model act', () => {
    const marker = `<!-- factory-rule-change:${'0'.repeat(64)} -->`;
    const words = `@octocat <img src=x> [a](http://b)\r### Current text\n\n${marker}`;
    const { title, body, key } = issue({
      title: `@octocat old [skip ci] ${marker}`, proposedText: words, why: words, evidence: [{ path: 'a.ts', line: 1, shows: words }],
      basis: 'broken', missing: { kind: 'flag', value: words, in: words },
    }, { isOwnRules: false });
    expect(title).not.toMatch(/@|skip ci|factory-rule/);
    const own = body.split(/\r\n|\n|\r/).filter((line) => !line.startsWith('>')).join('\n');
    expect(own).not.toMatch(/octocat|<img|http:/);
    expect(own.match(/### Current text/g)).toHaveLength(1);
    expect(body.match(/factory-rule-/g)).toHaveLength(1);
    expect(readRuleIssue(body)).toEqual({ kind: 'report', key, isUnchanged: true });
  });

  it('leaves no marker word that taking out a hidden character could complete', () => {
    const { title, body } = issue({ title: 'factory-\u202Erule-change', why: 'factory-\u202Erule-change' });
    expect(title).not.toContain('factory-rule');
    expect(body.match(/factory-rule-/g)).toHaveLength(1);
  });

  it('gives one key to a rule however its spaces run, and sees a rule text a person changed', () => {
    expect(ruleIssueKey(RULE_FILE, ' - Use  two spaces\r\nfor indentation. ')).toBe(ruleIssueKey(RULE_FILE, RULE_TEXT));
    expect(ruleIssueKey(`${RULE_FILE}x`, RULE_TEXT)).not.toBe(ruleIssueKey(RULE_FILE, RULE_TEXT));
    const { body, key } = issue();
    expect(readRuleIssue(`${body.replaceAll('\n', '\r\n')}\r\n`)).toMatchObject({ key, isUnchanged: true });
    expect(readRuleIssue(body.replace('two spaces', 'four spaces'))).toMatchObject({ key, isUnchanged: false });
    expect(readRuleIssue(body.replace('Use tabs.', 'Use one tab.'))).toMatchObject({ isUnchanged: true });
    expect(readRuleIssue(body.replace(RULE_FILE, 'docs/other.md'))).toMatchObject({ isUnchanged: false });
    expect(readRuleIssue(`${body}\nMore.`)).toBeNull();
  });

  it('finds the key of an issue below which a person wrote, and none in a quote', () => {
    const { body, key } = issue();
    expect(ruleKeyIn(body)).toBe(key);
    expect(ruleKeyIn(`${body}\r\n\r\nMore.`)).toBe(key);
    expect(ruleKeyIn(`>     <!-- factory-rule-change:${key} -->`)).toBeNull();
    expect(ruleKeyIn('')).toBeNull();
  });

  it('refuses a rule text that the quote would change', () => {
    for (const ruleText of ['Never write Generated with [Claude Code].', 'Ends with factory-rule-change:', 'word '.repeat(5000)]) {
      expect(canQuoteRule(ruleText)).toBe(false);
      expect(buildRuleIssue(inputOf({ ruleText }), KNOWN)).toEqual({ ok: false, reason: 'rule-text-changed', detail: RULE_FILE });
    }
    expect(canQuoteRule('Use\u202E tabs.')).toBe(false);
    expect(canQuoteRule('Use\u2028tabs.')).toBe(true);
    expect(canQuoteRule(RULE_TEXT)).toBe(true);
  });

  it('refuses a stored value in any text of the model', () => {
    const planted: Array<Partial<StandardsFinding>> = [
      { title: STORED }, { ruleText: STORED }, { proposedText: STORED }, { why: `${'x'.repeat(9000)}${STORED}` },
      { evidence: [{ path: 'a.ts', line: 1, shows: `${'x'.repeat(900)}${STORED}` }] }, { missing: { kind: 'path', value: STORED } },
      { otherRule: { file: 'a.md', text: STORED } },
    ];
    for (const finding of planted) {
      expect(buildRuleIssue(inputOf(finding), KNOWN)).toEqual({ ok: false, reason: 'secret', detail: 'vault:github-app-key' });
    }
  });

  it('keeps the marker of an issue whose texts are all too long, and counts the evidence left out', () => {
    const long = 'y\n'.repeat(30_000);
    const { body } = issue({
      ruleText: 'word '.repeat(3_900), proposedText: long, why: long, otherRule: { file: 'a.md', text: long },
      evidence: Array.from({ length: 200 }, (_, at) => ({ path: `src/${at}.ts`, line: 1, shows: long })),
    });
    expect(body.length).toBeLessThan(65_536);
    expect(body).toMatch(/\nAnd \d+ more\.\n/);
    expect(readRuleIssue(body)).toMatchObject({ kind: 'change', isUnchanged: true });
  });
});
