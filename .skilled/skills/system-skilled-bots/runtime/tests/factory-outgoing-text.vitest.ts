// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Outgoing Text Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove that the commit, pull request and comment text the
// publisher sends pass this repository's message rules, that ticket text
// cannot switch CI off or ping a person through the title, and that a stored
// or token-shaped value never leaves in any of the three.

import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { buildComment, buildCommitMessage, buildPullRequestText, buildTicketComment, commentMarker } from '../factory/outgoing-text.js';
import { planDigest } from '../factory/records.js';
import { cleanupTemp, tempDir } from './support.js';

import type { PublishJob, WorkItem } from '../factory/records.js';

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
