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

- [ ] T001 Confirm the predecessors are closed and phase 002 recorded a go (`../004-feeder-and-ticket-trackers/spec.md`). Verify: `validate.sh <folder> --strict --quiet` on 002, 003 and 004 prints `RESULT: PASSED` three times, and the 002 summary names the decision go.
- [ ] T002 Load `sk-code` before the first code write and `sk-doc` before the first `.md` write, with what their routers resolve (`.skilled/skills/sk-code/ROUTER.md`). Verify: the build log names both and the files each router resolved.
- [ ] T003 Compare the needs in `plan.md` section 3 with the types phase 004 shipped, and correct the plan where a name differs (`B/runtime/factory/feeder.ts`). Verify: `rg -n 'FactoryRule|Proposal|Ending' B/runtime/factory` prints the three types, and each need maps to a field.
- [ ] T004 Record the test baseline (`L`). Verify: `npm run typecheck` exits 0, and `npm test` prints its totals, which are copied into `L`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T005 Accept a recipe command that starts with `node .skilled/skills/system-skilled-bots/scripts/factory.cjs ` beside `bots `, with a gate test for that prefix and for a refused `node other.cjs` (`B/scripts/recipe-instantiate.cjs`). Verify: `npx vitest run tests/recipe-gate.vitest.ts` exits 0, and the refused case prints `commands-invalid`.
- [ ] T006 Add the ticket recipe with the body from `plan.md` (`B/assets/recipes/factory-ticket/bot.txt`). Verify: `node B/scripts/recipe-instantiate.cjs --check` prints `PASS: factory-ticket`.
- [ ] T007 [P] Add the reviewer recipe with the body from `plan.md` (`B/assets/recipes/factory-review/bot.txt`). Verify: `node B/scripts/recipe-instantiate.cjs --check` prints `PASS: factory-review`.
- [ ] T008 [P] Add the upkeep recipe with the body from `plan.md` (`B/assets/recipes/factory-upkeep/bot.txt`). Verify: `node B/scripts/recipe-instantiate.cjs --check` prints `PASS: factory-upkeep`.
- [ ] T009 Grow the shipped list to 11, compare it with the folders on disk and pin the runtime, sandbox, isolation, time limit and absent `deliver` and `secrets` of the three factory recipes (`B/runtime/tests/recipe-gate.vitest.ts`). Verify: `npx vitest run tests/recipe-gate.vitest.ts` exits 0, and it fails when one name is taken out of the list.
- [ ] T010 Match one-part skill references and read the expected executor kind from the filled definition (`B/runtime/tests/recipe-smoke.vitest.ts`). Verify: `npx vitest run tests/recipe-smoke.vitest.ts` exits 0 and its output names all three factory recipes.
- [ ] T011 Map the ticket bot's result words to endings, with tests for every row of the ticket table and for the prompt limit after two answers (`B/runtime/factory/rules/ticket.ts`). Verify: `npx vitest run tests/factory-ticket-bot.vitest.ts` exits 0 with cases for `no-result-line`, `unknown-result-word` and `result-word-not-allowed`, each with no publish job, and the words are those of the ending table in contract section 5.
- [ ] T012 Write `parseReviewAnswer` and `verdictOf`, with a test per refusal and per severity (`B/runtime/factory/rules/review.ts`). Verify: `npx vitest run tests/factory-review.vitest.ts` exits 0 with cases for all five parser reasons, an empty list as `clear` and a P2 alone as `clear`.
- [ ] T013 Write `renderReview`, with a test that a mention, an image and an HTML tag in a finding come out as plain text (`B/runtime/factory/rules/review.ts`). Verify: `npx vitest run tests/factory-review.vitest.ts` exits 0, and the rendered text holds the short head commit and the verdict.
- [ ] T014 Write the review rule's `propose` and `onResult` and the review record, with a test per reason and one for a crash between run and publish job (`B/runtime/factory/rules/review.ts`). Verify: `npx vitest run tests/factory-review.vitest.ts` exits 0 with cases for `pull-query-failed`, `person-pushed`, `head-reviewed`, `diff-too-large` and `review-failed-twice`, one record file per head and an item that stays in `review` after a failed review.
- [ ] T015 Write the upkeep rule with its due check, shared packet, pause and endings, with a test per reason (`B/runtime/factory/rules/upkeep.ts`). Verify: `npx vitest run tests/factory-upkeep.vitest.ts` exits 0 with cases for `pull-query-failed`, `chore-open`, `chore-paused` on day 6, a proposal on day 8 and `red-base` left out of the count.
- [ ] T016 Put the review rule before the ticket rule and the upkeep rule last in the feeder's list, and store the review record of an ending before its publish job (`B/runtime/factory/feeder.ts`). Verify: `npx vitest run tests/factory-*.vitest.ts` exits 0, and one case with work for all three starts only the review.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T017 Check whether a read-only Claude Code run can read the job folder, from the probe record of phase 002 (`../002-factory-live-probe/implementation-summary.md`). Verify: the record shows a review that quotes the supplied diff. If it shows a refused read or nothing, mark T026 `[B]` and take the choice to the operator.
- [ ] T018 [P] Add three rows, the clone-only warning for shared isolation and the factory command prefix, and drop the number eight (`B/assets/recipes/README.md`). Verify: `rg -c '^\| `factory-' B/assets/recipes/README.md` prints 3.
- [ ] T019 [P] Add three rows to the recipe table and drop the number eight (`B/USER-GUIDE.md`). Verify: `rg -c '^\| `factory-' B/USER-GUIDE.md` prints 3.
- [ ] T020 [P] Name the three recipes in the gallery entry and drop the number eight (`B/feature-catalog/feature-catalog.md`). Verify: `rg -o 'factory-(ticket|review|upkeep)' B/feature-catalog/feature-catalog.md | sort -u | wc -l` prints 3.
- [ ] T021 [P] Drop the number eight from the pointer to the gallery (`B/skilled-bot-creation/references/bot-definition.md`). Verify: `rg -c 'eight recipes' B/skilled-bot-creation/references/bot-definition.md` prints nothing.
- [ ] T022 Drop the number eight and list the three new test files (`B/runtime/tests/README.md`). Verify: `rg -n -i 'eight (shipped |BOT.md )?recipes' B --glob '!changelog/**'` prints nothing.
- [ ] T023 Run the whole gate from the final code and compare it with the baseline (`L`). Verify: `npm run typecheck` and `npm test` exit 0, `node B/scripts/recipe-instantiate.cjs --check` prints 11 `PASS:` lines, and `L` holds the change in totals.
- [ ] T024 Ask the operator to approve the live runs: 11 planned, 14 at most, up to an hour each, with pushes and pull requests in the scratch repository only, each cycle started by the operator from a plain terminal. Wait for the answer (`L`). Verify: `rg -n '^Operator go-ahead:' L` prints one line with the answer and the cap, above the first run row.
- [ ] T025 Install and approve the three bots in the scratch repository with an empty `chores` list, then run the ticket proofs: change and approve, unclear ticket, reject, and a publish job with no question (`L`). Verify: `gh pr list --repo <scratch>` shows one new pull request, the other two items read `blocked` and `rejected`, and the job result is `not-approved`.
- [ ] T026 Run the review proofs on the clean pull request and on one with a planted defect that a hand-made publish job opened, then run `factory.cjs cycle --repo C` twice more (`L`). Verify: `gh api repos/<scratch>/issues/<number>/comments --jq length` prints 1 for each, the verdicts are `clear` and `changes-requested`, and the last two cycles start no run.
- [ ] T027 Fill `chores` and run the upkeep proofs: a planted unused function, a broken test on the base and a read token that fails. Then revert the planted commits (`L`). Verify: `gh pr list --repo <scratch>` shows one new pull request for the chore, the item file of the second chore holds `red-base` in `lastEnding`, and the cycle with the failing token prints `pull-requests-unknown`.
- [ ] T028 Count the paid runs and check each row for its run id, seconds and result line (`L`). Verify: `rg -c '^\| run' L` prints a number of 14 or less.
- [ ] T029 Validate this folder after the summary is written (`implementation-summary.md`). Verify: `validate.sh <this folder> --strict --quiet` prints `RESULT: PASSED`.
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
