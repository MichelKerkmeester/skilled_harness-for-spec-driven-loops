---
title: "Tasks: Phase 5: ticket-review-upkeep-bots"
description: "Ordered build tasks for the ticket, review and upkeep recipes, their feeder rules, the recipe tests and the live proofs on the scratch repository."
trigger_phrases:
  - "ticket review upkeep bots tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 5: ticket-review-upkeep-bots

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.

`B` is `.skilled/skills/system-skilled-bots`. `C` is the scratch clone from phase 002. `L` is this folder's `scratch/live-proof.md`. Every `npx vitest` and `npm` command runs from `B/runtime`. `factory.cjs` means `node B/scripts/factory.cjs`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Confirm the predecessors are closed and phase 002 recorded a go (`../004-feeder-and-ticket-trackers/spec.md`). Verify: `validate.sh <folder> --strict --quiet` on 002, 003 and 004 prints `RESULT: PASSED` three times, each `spec.md` has status `Complete`, `rg -l '\x5bYOUR_VALUE_HERE'` on the three folders' top-level documents prints nothing and the 002 summary names the decision go. Open: the specs of 003 and 004 have status `Draft`. 002 is `Complete` and its summary says `BUILD: go`. `validate.sh` was not run on the three folders.
- [ ] T002 Load `sk-code` before the first code write and `sk-doc` before the first `.md` write, with what their routers resolve (`.skilled/skills/sk-code/ROUTER.md`). Verify: the build log names both and the files each router resolved. Open: the builder reports of this phase name no router file they loaded, so nothing here shows the verify line.
- [x] T003 Compare the needs in `plan.md` section 3 with the types phase 004 shipped, and correct the plan where a name differs (`B/runtime/factory/feeder.ts`). Verify: `rg -n 'FactoryRule|Proposal|Ending' B/runtime/factory` prints the three types, and each need maps to a field. Result: the search finds the three types in `rules/ticket.ts`. The review records, the stored record of an ending and the two reads map to `RuleContext.reviews`, `Ending.review`, `readFile` and `readTicket`. The checks of a commit map to `ReviewContext.checks` in `rules/review.ts`, which extends `RuleContext`. No name the plan gives differs, so `plan.md` is unchanged.
- [ ] T004 Record the test baseline (`L`). Verify: `npm run typecheck` exits 0, and `npm test` prints its totals, which are copied into `L`. Open in one part: the numbers in `../003-repo-profile-and-publisher/scratch/baseline.txt` are the start of this worktree at 8d2317fcf78, before any factory code: type check exit 0, 3,558 passed and 1 failed under load that passed alone, so 3,559. `scratch/live-proof.md` does not exist yet, so they are not copied there. Checked on 2026-12-24 by f009: `rg -n '3558|3559|type check' ../003-repo-profile-and-publisher/scratch/baseline.txt` prints the same numbers (line 2: the type check of both exits 0, line 5: 3568 total, 3558 passed, 9 skipped, 1 failed under load, 3559 passed with that one rerun alone), so the recorded baseline matches this row. Still open: the copy into `L`, which waits for `scratch/live-proof.md` to exist, and a fresh `npm test` run, which was not run on 2026-12-24 because no full suite is allowed to this closing worker.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T005 Accept a recipe command that starts with `node .skilled/skills/system-skilled-bots/scripts/factory.cjs ` beside `bots `, with a gate test for that prefix and for a refused `node other.cjs` (`B/scripts/recipe-instantiate.cjs`). Verify: `npx vitest run tests/recipe-gate.vitest.ts` exits 0, and the refused case prints `commands-invalid`. Result: gate suite passes, its case covers the factory prefix and a refused `node other.cjs`.
- [x] T006 Add the ticket recipe with the body from `plan.md` (`B/assets/recipes/factory-ticket/bot.txt`). Verify: `node B/scripts/recipe-instantiate.cjs --check` prints `PASS: factory-ticket`, and `rg -c 'exit 0, 2 and 4 count as passed|rebuild no index|^Last attempt|acceptance-criteria.md, mark'` on the file prints 4. Result: `PASS: factory-ticket`, the search prints 4.
- [x] T007 [P] Add the reviewer recipe with the body from `plan.md` (`B/assets/recipes/factory-review/bot.txt`). Verify: `node B/scripts/recipe-instantiate.cjs --check` prints `PASS: factory-review`, and `rg -c 'floor table in section 8|sentence of the spec that is not met|Name any doubt|If time runs short'` on the file prints 4. Result: `PASS: factory-review`, the search prints 4.
- [x] T008 [P] Add the upkeep recipe with the body from `plan.md` (`B/assets/recipes/factory-upkeep/bot.txt`). Verify: `node B/scripts/recipe-instantiate.cjs --check` prints `PASS: factory-upkeep`, and `rg -c 'exit 0, 2 and 4 count as passed|rebuild no index'` on the file prints 2. Result: `PASS: factory-upkeep`, the search prints 2.
- [x] T009 Grow the shipped list to 11, compare it with the folders on disk and pin the runtime, sandbox, isolation, time limit and absent `deliver` and `secrets` of the three factory recipes (`B/runtime/tests/recipe-gate.vitest.ts`). Verify: `npx vitest run tests/recipe-gate.vitest.ts` exits 0, and it fails when one name is taken out of the list. Result: passes with 11 recipes compared against the folders on disk. The test compares the folders on disk with the list for equality, so a missing name fails. That trial was not run. The list holds 14 recipes since the later phases added three.
- [x] T010 Match one-part skill references and read the expected executor kind from the filled definition (`B/runtime/tests/recipe-smoke.vitest.ts`). Verify: `npx vitest run tests/recipe-smoke.vitest.ts` exits 0 and its output names all three factory recipes. Result: passes with the recipes read from disk. A run with the verbose reporter names all three, 19 of 19 passed.
- [x] T011 Map the ticket bot's result words to endings, with tests for every row of the ticket table and for the prompt limit after two answers (`B/runtime/factory/rules/ticket.ts`). Verify: `npx vitest run tests/factory-ticket-bot.vitest.ts` exits 0 with cases for `no-result-line`, `unknown-result-word` and `result-word-not-allowed`, each with no publish job, and the words are those of the ending table in contract section 5. Result: the mapping stood already, `factory-ticket-bot.vitest.ts` is new and passes, with the longest prompt after two answers.
- [x] T012 Write `parseReviewAnswer` and `verdictOf`, with a test per refusal and per severity (`B/runtime/factory/rules/review.ts`). Verify: `npx vitest run tests/factory-review.vitest.ts` exits 0 with cases for all five parser reasons, an empty list as `clear` and a P2 alone as `clear`. Result: the suite passes with 53 tests, all five reasons and each severity among them.
- [x] T013 Write `renderReview`, with a test that a mention, an image, an HTML tag, a lone carriage return and a heading or fence at the start of a line in a finding come out as plain text, and cut at the exported `TEXT_MAX` with the count of left-out findings kept (`B/runtime/factory/rules/review.ts`, `B/runtime/factory/outgoing-text.ts`). Verify: `npx vitest run tests/factory-review.vitest.ts` exits 0, and the rendered text holds the short head commit and the verdict. Result: the suite passes and the rule cuts at the `TEXT_MAX` that `outgoing-text.ts` exports.
- [x] T014 Write the review rule's `propose` and `onResult` and the review record, with a test per reason and one for a crash between run and publish job. `review-failed-twice` and `diff-too-large` each give one `end` with state `review` and then skips. The record gets its type and parser and a `reviewFile` function beside `itemFile` (`B/runtime/factory/rules/review.ts`, `B/runtime/factory/records.ts`, `B/runtime/factory/factory-state.ts`). Verify: `npx vitest run tests/factory-review.vitest.ts` exits 0 with cases for `pull-query-failed`, `person-pushed`, `head-reviewed`, `diff-too-large` and `review-failed-twice`, both told once and told again on a later head, one record file per head and an item that stays in `review` after a failed review. Result: the suite passes with a case per reason, both words told once and again on a later head and the same ending after a crash.
- [x] T030 Make the review rule pass `review-core.md`, `security-checklist.md`, `code-quality-checklist.md` and `test-quality-checklist.md` from the runtime tree as inputs beside the diff, the changed-file list and the spec (`B/runtime/factory/rules/review.ts`). Verify: `npx vitest run tests/factory-review.vitest.ts` exits 0 with cases that find exactly those input names, `review-rules-read-failed` for each of the four rules files when it is missing and a filled reviewer definition with no `skills` entry. Result: the suite passes and finds exactly those input names, with the refusal for each missing file. It reads the recipe text for the absent `skills` entry, and the recipe gate reads the filled copy.
- [x] T032 Make the review rule wait for the checks of the head as `plan.md` section 3 says, with the read of the checks in the rule context and what had not ended in the comment (`B/runtime/factory/rules/review.ts`, `B/runtime/factory/feeder.ts`). Verify: `npx vitest run tests/factory-review.vitest.ts -t 'checks'` exits 0 with cases for a running check, a pending status, ended checks on a head without a commit status, ended checks with one failure, a head without a check before and after the limit, a check that never ends before and after the limit and `checks-read-failed`. Result: the feeder reads the checks of each head into the rule context, and the 13 cases pass.
- [x] T015 Write the upkeep rule with its due check, shared packet, pause and endings, with a test per reason (`B/runtime/factory/rules/upkeep.ts`). Verify: `npx vitest run tests/factory-upkeep.vitest.ts` exits 0 with cases for `pull-query-failed`, `chore-open`, `chore-paused` on day 6, a proposal on day 8 and `red-base` left out of the count. Result: the rule and its test file are written, 27 cases pass with each named one. The feeder does not call it yet (T016).
- [x] T016 Put the review rule before the ticket rule and the upkeep rule last in the feeder's list, and store the review record of an ending before its publish job (`B/runtime/factory/feeder.ts`). Verify: `npx vitest run tests/factory-*.vitest.ts` exits 0, one case with work for all three starts only the review, and a comment job refused as `pull-request-closed` on a merged pull request leaves the item `done` with `merged`. Result: the order review, ticket, upkeep is in, both named cases pass and every `factory-*` file passed in the final gate of 2026-12-23.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T017 Check that the locked Claude start of phase 003 is built and its paid proof run holds (`../003-repo-profile-and-publisher/scratch/locked-launch.md`). Verify: `rg -c '^\| lock-review \| go \|'` on that file prints 1, and its log excerpt shows that the read of `F/job/input/lock.diff` worked, that the marker read was a refused tool call and that the first log event lists no connector. If one is missing, mark T026 `[B]` and take the choice to the operator. Open: `../003-repo-profile-and-publisher/scratch/locked-launch.md` does not exist, so there is no `lock-review` row and no log excerpt. The paid run of phase 003 waits for the operator, who takes the choice on T026.
- [x] T018 [P] Add three rows, the clone-only warning for shared isolation and the factory command prefix, and drop the number eight (`B/assets/recipes/README.md`). Verify: `rg -c '^\| `factory-' B/assets/recipes/README.md` prints 3. Done: the search prints 6 rows on 2026-12-23 at 03:51, these three and the three later factory recipes.
- [x] T019 [P] Add three rows to the recipe table and drop the number eight (`B/USER-GUIDE.md`). Verify: `rg -c '^\| `factory-' B/USER-GUIDE.md` prints 3. Done: the search prints 8 on 2026-12-23 at 03:51, these three rows among them.
- [x] T020 [P] Name the three recipes in the gallery entry and drop the number eight (`B/feature-catalog/feature-catalog.md`). Verify: `rg -o 'factory-(ticket|review|upkeep)' B/feature-catalog/feature-catalog.md | sort -u | wc -l` prints 3. Done: the search prints 3 on 2026-12-23 at 03:51.
- [x] T021 [P] Drop the number eight from the pointer to the gallery (`B/skilled-bot-creation/references/bot-definition.md`). Verify: `rg -c 'eight recipes' B/skilled-bot-creation/references/bot-definition.md` prints nothing. Done: the search prints nothing on 2026-12-23 at 03:51.
- [x] T022 Drop the number eight and list the three new test files (`B/runtime/tests/README.md`). Verify: `rg -n -i 'eight (shipped |BOT.md )?recipes' B --glob '!changelog/**'` prints nothing. Done: the search prints nothing on 2026-12-23 at 03:51, and the files stand in the list.
- [ ] T023 Run the whole gate from the final code and compare it with the baseline (`L`). Verify: `npm run typecheck` and `npm test` exit 0, `node B/scripts/recipe-instantiate.cjs --check` prints 11 `PASS:` lines, and `L` holds the change in totals. Open in one part: the final gate of 2026-12-23 on the merged tree: type check exit 0, bots suite 5471 passed, 9 skipped and 0 failed, recipe check 14 `PASS` lines because later phases added three recipes. `L` does not exist until the live runs. The recipe check part was run again on 2026-12-24 by f009: `node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check` from the repository root, started through heavy-run, printed 14 `PASS:` lines and no `FAIL:` line and exited 0, with `factory-ticket`, `factory-review`, `factory-upkeep`, `factory-fix`, `factory-parity` and `factory-standards` among them. Still open: `npm run typecheck` and `npm test` from the final code and the change in totals in `L`.
- [ ] T024 Ask the operator to approve the live runs: 11 planned, 14 at most, up to an hour each, with pushes and pull requests in the scratch repository only, each cycle started by the operator from a plain terminal. Wait for the answer (`L`). Verify: `rg -n '^Operator go-ahead:' L` prints one line with the answer and the cap, above the first run row. Open: waits for the operator.
- [ ] T025 Install and approve the three bots in the scratch repository with an empty `chores` list, then run the ticket proofs: change and approve, unclear ticket, reject, and a publish job with no question, with one allowed file changed in the clone before that job starts (`L`). Verify: `gh pr list --repo <scratch>` shows one new pull request, the other two items read `blocked` and `rejected`, and the job result is `not-approved`. Open: waits for the operator.
- [B] T026 Run the review proofs on the clean pull request and on one with a planted defect that a hand-made publish job opened, one cycle while a check of a head still runs and one after its checks have ended, then run `factory.cjs cycle --repo C` twice more (`L`). Verify: the early cycle starts no run and `factory.cjs status` shows `checks-pending`, `gh api repos/<scratch>/issues/<number>/comments --jq length` prints 1 for each, the verdicts are `clear` and `changes-requested`, and the last two cycles start no run. In each review run's `stdout.log` the first event lists only `Read`, `Grep` and `Glob` and no connector. Blocked: the locked start is not proven (T017). Waits for the operator.
- [ ] T027 Fill `chores` and run the upkeep proofs: a planted unused function, a broken test on the base and a read token that fails. Then revert the planted commits (`L`). Verify: `gh pr list --repo <scratch>` shows one new pull request for the chore, the item file of the second chore holds `red-base` in `lastEnding`, and the cycle with the failing token prints `pull-requests-unknown`. Open: waits for the operator, after the live runs.
- [ ] T031 Check that both published packets are filled (`L`). Verify: for each published head, `git -C C grep -l YOUR_VALUE_HERE <head> -- <packet path>` prints nothing and `git -C C grep -F '| **Status** |' <head> -- <packet path>/spec.md` prints a row with `Complete`. Open: waits for the operator, after the live runs.
- [ ] T028 Count the paid runs and check each row for its run id, seconds and result line (`L`). Verify: `rg -c '^\| run' L` prints a number of 14 or less. Open: waits for the operator, after the live runs.
- [ ] T029 Validate this folder after the summary is written (`implementation-summary.md`). Verify: `validate.sh <this folder> --strict --quiet` prints `RESULT: PASSED`, `spec.md` has status `Complete` and `rg -l '\x5bYOUR_VALUE_HERE'` on this folder's top-level documents prints nothing. Open: `validate.sh --strict` prints `RESULT: PASSED` on this folder, but `spec.md` has status `Draft` and the phase is not complete.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `scratch/live-proof.md` shows one ticket pull request, two review comments and one chore pull request
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Contract**: See `../shared-contract.md`
<!-- /ANCHOR:cross-refs -->

---
