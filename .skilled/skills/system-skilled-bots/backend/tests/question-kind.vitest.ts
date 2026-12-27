// ───────────────────────────────────────────────────────────────────
// MODULE: Question Kind Tests
// ───────────────────────────────────────────────────────────────────
//
// What a question asks for decides whether a yes to it approves an action, so
// every rule has a question of its own here.

import { describe, expect, it } from 'vitest';

import { asksOf, asksOfList, isMaskedAction, takesYes } from '../lib/question-kind.js';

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

  it('classifies a parsed block list one verdict per block in print order', () => {
    expect(asksOfList([])).toEqual([]);
    expect(asksOfList([
      asked('Which channel should hold the notes?', null, ['email', 'chat']),
      asked('Delete the old build folders?'),
      asked('Publish the release?', '{"command":"npm publish"}'),
      asked('Should I also update the changelog?'),
    ])).toEqual(['answer', 'approval', 'approval', 'answer']);
  });

  it('reads a block with no shown action by the same words rule as a block whose arguments are empty', () => {
    // A caller resolves an empty argument set to a null action, so both forms reach the rule as one block with no action.
    expect(asksOfList([asked('Delete the old build folders?', null)])).toEqual(['approval']);
    expect(asksOfList([asked('What should the commit message say?', null)])).toEqual(['answer']);
  });

  it('knows an action with a hidden stretch', () => {
    expect(isMaskedAction('{"command":"curl -H [redacted: TOKEN]"}')).toBe(true);
    expect(isMaskedAction('{"command":"echo redacted: x"}')).toBe(false);
  });
});
