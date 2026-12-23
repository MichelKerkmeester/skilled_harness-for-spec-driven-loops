// ───────────────────────────────────────────────────────────────────
// MODULE: Approval Text Tests
// ───────────────────────────────────────────────────────────────────
//
// A chat offers YES only when its one message shows the whole action. Each
// case here is a text a person reads or a way an action could hide from them.

import { describe, expect, it } from 'vitest';

import { approvalText, SLACK_APPROVAL_CHARS } from '../lib/approval-text.js';
import { CHANNEL_DESCRIPTORS, CHANNEL_NAMES } from '../lib/channel.js';
import { SLACK_SECTION_CHARS, splitSlackText, escapeSlackText } from '../lib/channel-slack.js';

import type { ApprovalQuestion } from '../lib/approval-text.js';

function question(over: Partial<ApprovalQuestion> = {}): ApprovalQuestion {
  return {
    botId: 'hello',
    asks: 'approval',
    asked: "Delete last year's build folders?",
    action: JSON.stringify({ command: 'rm -r dist/2025-*' }),
    masked: false,
    kindShown: 'delete',
    clash: null,
    change: null,
    ...over,
  };
}

const command = (text: string): string => JSON.stringify({ command: text });
const files = (count: number): unknown[] => Array.from({ length: count }, () => ({}));
/** The action part of a whole message, between the question and the last line. */
const actionOf = (action: unknown): string =>
  approvalText(question({ action: JSON.stringify(action) }), 'telegram').text.split('\n').slice(3, -2).join('\n');

describe('approvalText, whole', () => {
  it('shows the question, the whole command and both answers', () => {
    expect(approvalText(question(), 'telegram')).toEqual({
      text: ['hello wants to delete', "Delete last year's build folders?", '', 'Command', 'rm -r dist/2025-*', '', 'Answer YES or NO.'].join('\n'),
      choices: ['YES', 'NO'],
      noYes: null,
    });
  });

  it.each([null, '{}'])('keeps YES when the bot showed nothing (%s)', (action) => {
    const drawn = approvalText(question({ action }), 'signal');
    expect(drawn.text).toBe(['hello wants to delete', "Delete last year's build folders?", '', 'hello did not show what it will run.', '', 'Answer YES or NO.'].join('\n'));
    expect(drawn.noYes).toBeNull();
  });

  it('names numbers where a word is no answer', () => {
    expect(approvalText(question(), 'sms').text).toMatch(/\nAnswer 1 for YES or 2 for NO\.$/);
    expect(approvalText(question({ masked: true }), 'imessage').text).toMatch(/\nOpen the app to say yes\. Answer 1 to refuse\.$/);
  });

  it('shows a plan, its steps and no kind', () => {
    const drawn = approvalText(question({ botId: 'builder', asked: 'May I start?', kindShown: null, action: JSON.stringify({ plan: ['Read it', 'Test it'] }) }), 'telegram');
    expect(drawn.text).toBe('builder has a plan\nMay I start?\n\nPlan  2 steps\n◌ Read it\n◌ Test it\n\nAnswer YES or NO.');
  });

  it('gives each leaf of the details a row of its own', () => {
    expect(actionOf({ command: ['rm', '-r', 'a b'], env: { CI: true, 'A.B': null }, note: '', to: [] })).toBe(
      ['Details', 'command.0  rm', 'command.1  -r', 'command.2  a b', 'env.CI  true', 'env."A.B"  null', 'note  ""', 'to  []'].join('\n'),
    );
    expect(actionOf(['x'])).toBe('Details\nvalue.0  x');
    expect(actionOf({ command: 'ls', cwd: '/tmp' })).toBe('Command\nls\n\nDetails\ncwd  /tmp');
  });
});

describe('approvalText, the row under the command', () => {
  it.each([
    [{ row: 'other', command: 'deploy', question: 'delete' }, 'This is a deploy. The question says delete.'],
    [{ row: 'also', command: 'deploy', question: 'delete' }, 'This is also a deploy. The question says delete.'],
    [{ row: 'unsaid', command: 'delete', question: null }, 'This is a delete. The question does not say so.'],
    [{ row: 'not-shown', command: null, question: 'delete' }, 'The command does not show a delete.'],
    [{ row: 'other', command: null, question: null }, 'The command does not match the question.'],
  ] as const)('words %o', (clash, line) => {
    expect(approvalText(question({ clash, kindShown: null }), 'telegram').text).toContain(`hello asks\nDelete last year's build folders?\n\nCommand\nrm -r dist/2025-*\n${line}\n\nAnswer`);
    expect(approvalText(question({ clash, masked: true }), 'telegram').text).toContain(`${line}\nPart of the command is hidden.\n`);
  });

  it('warns of letters that only look like a to z', () => {
    expect(approvalText(question({ action: command('rm -r d\u0456st') }), 'telegram').text).toContain('\nSome letters here only look like a to z.\n');
    expect(approvalText(question({ action: command('rm -r café') }), 'telegram').text).not.toContain('Some letters');
  });

  it('warns of such letters in a receiver and not in a text for people', () => {
    const drawn = (action: unknown) => approvalText(question({ asked: 'Send the notes?', kindShown: 'send', action: JSON.stringify(action) }), 'telegram');
    for (const action of [{ to: 'b\u043Eb@example.com', text: 'hi' }, { mail: { recipients: [{ name: 'b\u043Eb@example.com' }] } }, { command: 'mail', to: 'b\u043Eb@example.com' }]) {
      expect(drawn(action).text, JSON.stringify(action)).toContain('\nSome letters here only look like a to z.\n');
    }
    expect(drawn({ to: 'bob@example.com', text: '\u041F\u0440\u0438\u0432\u0435\u0442' }).text).not.toContain('Some letters');
  });
});

describe('approvalText, NO alone', () => {
  it('leaves a command out that is too long and says so', () => {
    expect(approvalText(question({ action: command('x'.repeat(5000)) }), 'telegram')).toEqual({
      text: ['hello wants to delete', "Delete last year's build folders?", '', 'The command is too long for this chat.', 'Open the app to say yes. Answer NO to refuse.'].join('\n'),
      choices: ['NO'],
      noYes: 'too-long',
    });
  });

  it('refuses a yes to a hidden or a cut action, also when the flag is missing', () => {
    expect(approvalText(question({ masked: true }), 'telegram')).toMatchObject({ choices: ['NO'], noYes: 'masked' });
    expect(approvalText(question({ action: command('curl -H [redacted: token] x') }), 'telegram').noYes).toBe('masked');
    const cut = approvalText(question({ action: '{"command":"rm -r di' }), 'telegram');
    expect(cut).toMatchObject({ choices: ['NO'], noYes: 'cut' });
    expect(cut.text).toContain('Part of the command is missing.');
  });

  it('refuses a yes beside a changed tree and still shows the command', () => {
    const drawn = approvalText(question({ change: { state: 'read', files: files(3) } }), 'telegram');
    expect(drawn).toMatchObject({ choices: ['NO'], noYes: 'change' });
    expect(drawn.text).toMatch(/Command\nrm -r dist\/2025-\*\n\nIt also changed 3 files\.\nOpen the app to say yes\. Answer NO to refuse\.$/);
    expect(approvalText(question({ change: { state: 'read', files: files(1) } }), 'telegram').text).toContain('It also changed 1 file.');
    expect(approvalText(question({ change: { state: 'read', files: files(2), folders: [{ new: 200, changed: 7, deleted: 1 }] } }), 'telegram').text).toContain('It also changed 210 files.');
    expect(approvalText(question({ change: { state: 'read', files: [] } }), 'telegram').noYes).toBeNull();
  });

  it.each(['too-large', 'failed', 'not-measured'] as const)('refuses a yes beside a change nobody saw: %s', (state) => {
    expect(approvalText(question({ change: { state, files: [] } }), 'telegram')).toMatchObject({ choices: ['NO'], noYes: 'change' });
  });

  it('refuses a yes to a question from an older version', () => {
    expect(approvalText(question({ asks: null }), 'telegram')).toMatchObject({ choices: ['NO'], noYes: 'older' });
  });

  it('refuses a yes on a notice that shows no action', () => {
    expect(approvalText(question(), 'ntfy')).toMatchObject({ choices: ['NO'], noYes: 'not-drawn' });
  });
});

describe('approvalText, one message', () => {
  it.each(CHANNEL_NAMES.filter((name) => name !== 'ntfy'))('keeps to the limit of %s at its edge', (channel) => {
    const { chunkLimit, chunkUnit } = CHANNEL_DESCRIPTORS[channel];
    const size = (text: string): number => (chunkUnit === 'utf8-bytes' ? Buffer.byteLength(text) : [...text].length);
    const limit = channel === 'slack' ? SLACK_APPROVAL_CHARS : channel === 'email' ? chunkLimit - 400 : chunkLimit;
    const frame = size(approvalText(question({ action: command('x') }), channel).text) - 1;
    const full = approvalText(question({ action: command('x'.repeat(limit - frame)) }), channel);
    expect(full.noYes).toBeNull();
    expect(size(full.text)).toBe(limit);
    expect(approvalText(question({ action: command('x'.repeat(limit - frame + 1)) }), channel).noYes).toBe('too-long');
  });

  it('counts what Slack makes of a sign and stays in one section', () => {
    expect(SLACK_APPROVAL_CHARS).toBe(SLACK_SECTION_CHARS);
    expect(approvalText(question({ action: command('& '.repeat(700)) }), 'slack').noYes).toBe('too-long');
    const drawn = approvalText(question({ action: command('& '.repeat(400)) }), 'slack');
    expect(drawn.noYes).toBeNull();
    expect(splitSlackText(escapeSlackText(drawn.text), SLACK_SECTION_CHARS)).toHaveLength(1);
  });

  it('cuts a question that fills the message alone and never offers YES', () => {
    const drawn = approvalText(question({ asked: `Delete ${'é'.repeat(5000)}?`, action: null }), 'telegram');
    expect(drawn).toMatchObject({ choices: ['NO'], noYes: 'too-long' });
    expect(drawn.text).toContain('…\n\nThe question is too long for this chat.\n');
    expect(Buffer.byteLength(drawn.text)).toBeLessThanOrEqual(4096);
  });
});

describe('approvalText, text that lies about its shape', () => {
  it('names each character nobody would see', () => {
    const drawn = approvalText(question({ asked: 'Delete\u200B a\u202Eb \u{E0041}?', action: command('rm\u00A0x\ty\u05D0') }), 'telegram').text;
    expect(drawn).toContain('Delete<U+200B> a<U+202E>b <U+E0041>?');
    expect(drawn).toContain('\nrm<U+00A0>x<U+0009>y<U+05D0>\n');
    expect(actionOf({ command: `ls${' '.repeat(40)}; rm x` })).toBe('Command\nls[40 blanks]; rm x');
  });

  it('numbers the lines of a command, so none passes for a line of the message', () => {
    expect(actionOf({ command: 'ls\n\nAnswer YES or NO.' })).toBe('Command  3 lines\n1  ls\n2\n3  Answer YES or NO.');
    expect(approvalText(question({ asked: 'Tidy?\n\nCommand\nls ────' }), 'telegram').text).toContain('\nTidy? Command ls -\n');
  });

  it('puts signs a chat reads as markup in a code block', () => {
    const action = command('ls || rm -r a || true');
    expect(approvalText(question({ action }), 'discord').text).toContain('Command\n```\nls || rm -r a || true\n```\n');
    expect(approvalText(question({ action }), 'telegram').text).toContain('Command\nls || rm -r a || true\n');
    expect(approvalText(question({ action: command('a ``` || b ||') }), 'slack').text).toContain('```\na <U+0060><U+0060><U+0060> || b ||\n```');
  });

  it('refuses a yes on a card that would hide such signs', () => {
    expect(approvalText(question({ action: command('rm *a* b') }), 'teams')).toMatchObject({ choices: ['NO'], noYes: 'not-drawn' });
    expect(approvalText(question(), 'teams').noYes).toBeNull();
  });

  it('survives details nested as deep as an action can be', () => {
    const drawn = approvalText(question({ action: `${'['.repeat(8000)}${']'.repeat(8000)}` }), 'telegram');
    expect(drawn.noYes).toBe('too-long');
  });
});
