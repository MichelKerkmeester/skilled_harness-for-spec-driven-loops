// ───────────────────────────────────────────────────────────────────
// MODULE: Question Kind Tests
// ───────────────────────────────────────────────────────────────────
//
// What a question asks for decides whether a yes to it approves an action, so
// every rule has a question of its own here.

import { describe, expect, it } from 'vitest';

import { asksOf, isMaskedAction, takesYes } from '../lib/question-kind.js';

const asked = (question: string, action: string | null = null, options: string[] | null = null) => ({ question, action, options });

describe('what a question asks for', () => {
  it.each<[string, string, string | null, string[] | null, 'approval' | 'answer', boolean]>([
    ['a shown action beside replies and a question word', 'Which one or the other?', '{"command":"rm -r x"}', ['a', 'b'], 'approval', true],
    ['replies on a named deed', 'Delete the old build?', null, ['now', 'later'], 'answer', false],
    ['a question word', 'Which channel should I post to?', null, null, 'answer', false],
    ['a question word behind a preposition', 'In which order should I build these?', null, null, 'answer', false],
    ['a question word behind a declaration', '[ACTION: delete] Which folder may go?', null, null, 'answer', false],
    ['a weak word behind a question word', 'What should the commit message say?', null, null, 'answer', false],
    ['a choice', 'Widen the scope or split it?', null, null, 'answer', false],
    ['a strong word', "Delete last year's build folders?", null, null, 'approval', true],
    ['a declared kind', '[ACTION: deploy] Go live tonight?', null, null, 'approval', true],
    ['a word the grants leave out', 'Should I upgrade React?', null, null, 'answer', true],
    ['a weak word alone', 'Should I shorten the message?', null, null, 'answer', true],
    ['a weak word beside a strong one', 'Send the message?', null, null, 'approval', true],
    ['nothing of all that', 'Should I also update the changelog?', null, null, 'answer', true],
    ['a word that only holds or', 'Should I sort the words?', null, null, 'answer', true],
  ])('%s', (_name, question, action, options, asks, yes) => {
    expect(asksOf(asked(question, action, options))).toBe(asks);
    expect(takesYes(asked(question, action, options))).toBe(yes);
  });

  it('knows an action with a hidden stretch', () => {
    expect(isMaskedAction('{"command":"curl -H [redacted: TOKEN]"}')).toBe(true);
    expect(isMaskedAction('{"command":"echo redacted: x"}')).toBe(false);
  });
});
