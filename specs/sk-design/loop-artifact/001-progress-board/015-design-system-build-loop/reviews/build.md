# Review of the build

Reviewer: Mistral 5 Flash high through Vibe, a fresh session that only read
Run: review-build-3

## Rounds

- First reader (`review-build`): one P1 and one P2, both repaired. `published` stored an address with a secret, and a date that is no date showed as "0 undefined".
- Second reader (`review-build-2`): three P1 and four P2. The P1 and two of the P2 are repaired: a circle in the order of a loop, a wait for a row that does not exist, the open boxes of a phase a loop works on, dates of a loop log and log lines of a removed row.
- Third reader (`review-build-3`): no P0, no P1 and three P2.

## Left open on purpose

- P2: `todo` prints nothing to write, because no item owes a note.
- P2: an address with a secret under a name the scan does not know, such as `?key=`, is stored.
- P2: `Shipped`, `Active` and `Approved` also decide a state, more words than the contract names.
- P2: 30 February counts as a date.
- P2: a page git already tracks is refused with a repair that does not untrack it.

## Last answer, word for word

Review complete. I read the contract, board.cjs, records.cjs, page.cjs, guard.cjs, store.cjs, the three model files, the shell template, board.md, and refreshBoardAfterSave, ran `check.cjs tree` (output matches the given hash), and scanned every asset file with the board's own secret scan. No writes were made.

The four earlier repairs hold in the code: `published` refuses non-https, credentialed, secret-bearing or private addresses before taking the lock (board.cjs, cmdPublished); `cleanOrder` drops circular, missing and removed-row ids and the history filter drops their events (records.cjs, cleanOrder/assemble); a phase merged with a loop row adds its own record's open boxes exactly once, because loop deciders never carry `open` (records.cjs, assemble). The "real date" repair only half holds, which is finding 2 below. Record text reaches the DOM only as text nodes and the JSON embed escapes `<`, so I found no injection path; the save hook drops the board's output and exit code as the contract requires.

Findings:

P2, records.cjs:39 (WORDS; also 46, 51-53), a status word contract §2 does not define decides the state: a spec.md row `| Status | Shipped |` reads done, `Active` reads running, `Approved` reads open, where the contract gives no state for these words, so the `state:` line counts them wrong; repair: drop the five extra words from WORDS or amend contract §2 to name them.
P2, records.cjs:532, the last_updated_at regex checks the month but not the day, so the "real date" repair is incomplete: front matter `last_updated_at: 2027-02-30` is accepted, becomes the item's `at`, and words.js:5 renders it as "30 Feb" on a done card; repair: reject a day that rolls over when parsed as a Date.
P2, board.cjs:663 (with guard.cjs:379), when a page file is already tracked in git, `git check-ignore` without `--no-index` never lists it, so the fault "git would track …; ignore it with set --answer …" offers a repair that cannot work, since exclude lines do not untrack a file: pages committed under `--track yes`, then `set --track no`, make every later build refuse with the same unfollowable message until `git rm --cached` or `--track yes`; repair: name `git rm --cached <page>` in the message.

tree 1134ca8029d88fbebe3aafccdd3f57c8183d9737090bbe59b921c175e81e3477
COUNTS p0=0 p1=0
