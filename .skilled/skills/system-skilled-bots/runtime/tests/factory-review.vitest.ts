// ───────────────────────────────────────────────────────────────────
// MODULE: Factory Review Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests prove that a reviewer's answer is either read whole or refused
// by name, that the severities alone decide the verdict and that nothing a
// reviewer wrote can act as Markdown in the comment.

import { describe, expect, it } from 'vitest';

import { parseReviewAnswer, renderReview, verdictOf } from '../factory/rules/review.js';

import type { Finding } from '../factory/rules/review.js';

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
