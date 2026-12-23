// ───────────────────────────────────────────────────────────────
// MODULE: Advisor Prompt Policy Tests
// ───────────────────────────────────────────────────────────────

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  extractMetalinguisticSkillMentions,
  shouldFireAdvisor,
  stripLeadingPastedReply,
  stripReportBlocks,
} from '../../lib/prompt-policy.js';
import { operatorTextOf } from '../../../../system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs';

interface PastedReplyStripCase {
  readonly id: string;
  readonly input: string;
  readonly expected: string;
  readonly ideal?: string;
}

// The Python advisor test reads the same file, so both scorers drop the same text.
const PASTED_REPLY_STRIP_CASES: readonly PastedReplyStripCase[] = (JSON.parse(
  readFileSync(
    resolve(dirname(fileURLToPath(import.meta.url)), '../fixtures/pasted-reply-strip-cases.json'),
    'utf8',
  ),
) as { cases: PastedReplyStripCase[] }).cases;

describe('skill advisor prompt policy', () => {
  it('skips empty, whitespace, and exact navigation commands', () => {
    expect(shouldFireAdvisor('').fire).toBe(false);
    expect(shouldFireAdvisor('   ').reason).toBe('empty_prompt');
    expect(shouldFireAdvisor('/help').reason).toBe('skip_command');
    expect(shouldFireAdvisor(' /CLEAR ').reason).toBe('skip_command');
  });

  it('skips short casual acknowledgements with no work intent', () => {
    expect(shouldFireAdvisor('ok')).toMatchObject({
      fire: false,
      reason: 'short_casual_acknowledgement',
    });
    expect(shouldFireAdvisor('thanks').fire).toBe(false);
    expect(shouldFireAdvisor('hi').fire).toBe(false);
  });

  it('fires for explicit skill, command, and governance markers', () => {
    expect(shouldFireAdvisor('use sk-code here')).toMatchObject({
      fire: true,
      reason: 'explicit_skill_or_governance_marker',
    });
    // A skill outside the sk- family is named just as explicitly, and a short prompt must not skip it.
    for (const name of ['system-deep-loop', 'system-skilled-bots', 'mcp-tooling']) {
      expect(shouldFireAdvisor(`use the ${name} skill`)).toMatchObject({
        fire: true,
        reason: 'explicit_skill_or_governance_marker',
        metalinguisticMentions: [name],
      });
    }
    // A bare family word without a name after the hyphen is not a skill mention.
    expect(shouldFireAdvisor('fix the system').fire).toBe(false);
    expect(shouldFireAdvisor('/speckit:resume now').fire).toBe(true);
    expect(shouldFireAdvisor('spec kit packet alignment').fire).toBe(true);
  });

  it('fires for work-intent verbs with at least three meaningful tokens', () => {
    expect(shouldFireAdvisor('implement feature X')).toMatchObject({
      fire: true,
      reason: 'work_intent_with_meaningful_tokens',
    });
  });

  it('fires for length plus meaningful-token thresholds', () => {
    expect(shouldFireAdvisor('please examine routing behavior today').reason).toBe('length_and_token_threshold');
    expect(shouldFireAdvisor('This prompt has enough visible detail to deserve advisor routing even without a leading verb.').fire)
      .toBe(true);
  });

  it('canonical-folds Unicode before classification and extracts metalinguistic skill names', () => {
    const prompt = 'explain sk-git skill with hidden\u200bspace';
    const result = shouldFireAdvisor(prompt);

    expect(result.fire).toBe(true);
    expect(result.canonicalPrompt).not.toContain('\u200b');
    expect(result.metalinguisticMentions).toEqual(['sk-git']);
    expect(extractMetalinguisticSkillMentions(prompt)).toEqual(['sk-git']);
  });
});

describe('pasted reply stripping', () => {
  it.each(PASTED_REPLY_STRIP_CASES.map((row) => [row.id, row] as const))('%s', (_id, row) => {
    const stripped = stripLeadingPastedReply(row.input);
    expect(stripped).toBe(row.expected);
    // The handler and the scorer both strip, so a second pass must return the same text.
    expect(stripLeadingPastedReply(stripped)).toBe(stripped);
  });

  it('strips a 64K whitespace run with newlines in linear time', () => {
    const input = `Claude replied: ok.${' \n'.repeat(32768)}x`;
    const startedAt = performance.now();
    const stripped = stripLeadingPastedReply(input);
    const elapsedMs = performance.now() - startedAt;

    expect(stripped).toBe(input);
    expect(elapsedMs).toBeLessThan(50);
  });

  it.each([
    ['an indented marker after a newline', 'Claude replied: done.\n   Now: refactor the store'],
    ['a marker after a CRLF line break', 'Claude replied: done.\r\nNow: refactor the store'],
  ])('keeps the task after %s', (_label, input) => {
    expect(stripLeadingPastedReply(input)).toBe('refactor the store');
  });
});

describe('report block stripping', () => {
  const NOTICE = '<task-notification>\n<status>completed</status>\n<result>Refactor the store</result>\n</task-notification>';
  const REMINDER = '<system-reminder>\nImplement the hook.\n</system-reminder>';
  const TYPED = 'fix the remaining ones';

  // Each row names what is left once the machine text is gone.
  const CASES: ReadonlyArray<readonly [label: string, input: string, expected: string]> = [
    ['no block', TYPED, TYPED],
    ['an empty prompt', '', ''],
    ['whitespace with no block', '  \n ', '  \n '],
    ['a notice alone', NOTICE, ''],
    ['a notice with trailing blanks after its closing tag', `${NOTICE} \t\n`, ''],
    ['a reminder alone', REMINDER, ''],
    ['a notice then a reminder', `${NOTICE}\n${REMINDER}`, ''],
    ['a reminder then a notice', `${REMINDER}\n\n${NOTICE}`, ''],
    ['typed text before a block', `${TYPED}\n${NOTICE}`, TYPED],
    ['typed text after a block', `${NOTICE}\n${TYPED}`, TYPED],
    ['typed text after trailing blanks', `${NOTICE} \t\n${TYPED}`, TYPED],
    ['typed text between blocks', `${NOTICE}\n${TYPED}\n${REMINDER}`, TYPED],
    ['prose that names both tags', 'why do <task-notification> and `<system-reminder>` show up', 'why do <task-notification> and `<system-reminder>` show up'],
    ['a report that quotes its closing tag mid-sentence', '<task-notification>\nit stops at </task-notification> early\n</task-notification>\ngo on', 'go on'],
    ['a report line that opens with its closing tag and goes on', '<task-notification>\nx\n</task-notification> is quoted here\n</task-notification>\ngo on', 'go on'],
    ['a report that quotes the other tag', '<task-notification>\n<system-reminder>\n</task-notification>\ngo on', 'go on'],
    ['a block closed only by the other tag', `<task-notification>\nx\n</system-reminder>\n${TYPED}`, ''],
    ['an unclosed block', `<task-notification>\nx\n${TYPED}`, ''],
    ['typed text before an unclosed block', `${TYPED}\n<system-reminder>\nx`, TYPED],
    ['a block closed on its opening line', `<system-reminder>x</system-reminder>\n${TYPED}`, ''],
    ['an indented tag', `  <task-notification>\nx\n</task-notification>`, '<task-notification>\nx\n</task-notification>'],
    ['a tag with an attribute', '<task-notification id="1">\nx\n</task-notification>', '<task-notification id="1">\nx\n</task-notification>'],
    ['a longer tag name', '<task-notification-x>\nx\n</task-notification-x>', '<task-notification-x>\nx\n</task-notification-x>'],
    ['CRLF line breaks', NOTICE.replace(/\n/g, '\r\n'), ''],
    // The closing rule knows LF only, so this block counts as unclosed. Both filters share that limit.
    ['typed text after a CRLF block', `${NOTICE}\n${TYPED}`.replace(/\n/g, '\r\n'), ''],
  ];

  // The advisor build has no edge into the spec kit, so it keeps its own copy of the
  // filter, and these cases keep the two equal.
  it.each(CASES)('leaves what the spec gate leaves for %s', (_label, input, expected) => {
    expect(stripReportBlocks(input)).toBe(expected);
    expect(operatorTextOf(input, ['task-notification', 'system-reminder'])).toBe(expected);
  });

  it('knows every wrapper the spec gate hook names for Claude', () => {
    const adapter = readFileSync(
      resolve(
        dirname(fileURLToPath(import.meta.url)),
        '../../../../system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs',
      ),
      'utf8',
    );
    const list = /const CLAUDE_REPORT_WRAPPERS = \[([^\]]*)\]/.exec(adapter)?.[1] ?? '';
    const names = [...list.matchAll(/'([^']+)'/g)].map(([, name]) => name);

    expect(names).not.toEqual([]);
    for (const name of names) {
      expect(stripReportBlocks(`<${name}>\nx\n</${name}>`), name).toBe('');
    }
  });

  it('strips a 64K run of opening tags in linear time', () => {
    const input = `typed\n${'<task-notification>\n'.repeat(3300)}`;
    const startedAt = performance.now();
    const stripped = stripReportBlocks(input);
    const elapsedMs = performance.now() - startedAt;

    expect(stripped).toBe('typed');
    expect(elapsedMs).toBeLessThan(50);
  });
});
