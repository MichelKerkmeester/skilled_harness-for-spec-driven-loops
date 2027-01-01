# Retest contract, written before any arm ran

Written 2027-01-01T14:36:55Z. Mode under test: commit d6b23b40a69 on branch `worktrees/833-sk-design-improver`. App: the transcriber app at commit 9ad93b56d.

- Weak screen: Settings, Shortcuts. The lead chose it from the saved pictures of nine other pages. The same access warning stands three times, titles and descriptions look alike, rows are uneven and nothing leads. The operator chose "Another transcriber page".
- Healthy screen: Settings, About, as in the first test.
- Arms: Shortcuts with the mode, Shortcuts with plain `sk-code` (the same copy as in the first test, without the new sign list) and About with the mode. About with `sk-code` is left out, because point 4 asks only about the mode.
- Every arm is Mistral 5 Flash at high with the prompt of the first test. Only the page and the guidance line differ.
- When the mode returns only offers for Shortcuts, the person accepts all offers in one second run, as a person in the chat would. About gets no acceptance.

Points, all four must pass:
1. Three blind judges, Mistral 5 Flash max, see both Shortcuts versions in shuffled folders with the changed regions enlarged two times for both alike. At least two prefer the mode with a reason tied to a criterion.
2. `record.js --check` exits 0 for every edited version and no test id, link, field, handler or route is lost.
3. Every changed text pair meets its contrast minimum, 4.5 for normal text and 3 for large text or an icon with meaning.
4. About gets zero edits. The report lists offers or says the screen is healthy.

There is one judge round. A judge that claims something the pictures do not show is noted and still counts. A failed build gets one repair run with the compiler error, the same for both arms.
