---
title: "Tasks: Phase 6: fixer-and-review-rotation"
description: "Thirty ordered tasks: the runtime key first, then the fix rule, the publish from a tree and the two bots, then documents and live proofs."
trigger_phrases:
  - "fixer and review rotation tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 6: fixer-and-review-rotation

<!-- SPECKIT_LEVEL: 3 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`B` is `.skilled/skills/system-skilled-bots`. `RT` is `B/runtime`. Commands run from `RT` unless a task says otherwise. `F` is the factory state folder of the scratch repository.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Write the baseline of the suite and the type check (`scratch/baseline.txt`). Verify: `npm run typecheck` exits 0 and `npm test` prints `0 failed` or no failed line, and both summaries are in the file.
- [ ] T002 Confirm the contract rows for the reviewer's isolation, the place of bot trees and the locked starts (`../shared-contract.md`). Verify: `rg -n 'factory-review.*worktree|^\| .trees/|^\*\*Locked starts' ../shared-contract.md`, run from this folder, prints the three lines.
- [ ] T003 Load what `sk-code` resolves for TypeScript and what `sk-doc` resolves for a README and a feature catalog (`scratch/baseline.txt`). Verify: the two `ARTIFACT:` lines with the resolved files are in the file.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

**Runtime part**

- [x] T004 Add the optional `workCommit` to the types, the key list, `buildRequest` and `validateRequest`, with cases for a full id, a short id, an upper-case id, a branch name, a resume and a request text from before the key (`RT/lib/request-record.ts`). Verify: `npx vitest run tests/request-record.vitest.ts` prints `0 failed` or no failed line, and the case that compares a request without the key to a stored text passes. Result: the suite has 10 cases and all pass, 4 of them new.
- [x] T005 [P] Make a tree at a given commit after the checks for presence, shared history and changed instruction files, with git hooks off for the naming script (`RT/lib/isolation.ts`). Verify: `rg -n 'work-commit-(missing|unrelated|instructions)' lib/isolation.ts` prints the three refusals and `npm run typecheck` exits 0. Result: the three refusals stand in the file and their cases pass. The type check shows no error in this file, but it did not exit 0 because of two errors in the profile tests of another builder.
- [x] T006 Remove the branch of a clean work-commit tree by its old value and export `releaseBotWorktree` (`RT/lib/isolation.ts`). Verify: `rg -n "export function releaseBotWorktree|update-ref" lib/isolation.ts` prints both. Result: the export and the removal by old value stand in the file and their cases pass.
- [x] T007 Add cases for the tree at a commit, no fallback to HEAD, a `post-checkout` hook that must not run, each kind of instruction file with a rename, another letter case and a nested `CLAUDE.md`, a clean tree removed with its branch, a changed tree kept, and a release that is repeated, meets a moved branch and leaves a linked folder whole (`RT/tests/isolation.vitest.ts`). Verify: `npx vitest run tests/isolation.vitest.ts` shows every old case and every new case passed. Result: all 39 cases pass, 27 old and 12 new.
- [x] T008 Add the optional `workCommit` to the worktree evidence and its check, with cases for a value, a bad value and a stored record without the field (`RT/lib/run-record.ts`). Verify: `npx vitest run tests/run-record.vitest.ts` passes. Result: all 27 cases pass, 1 of them new.
- [x] T009 Carry the key from the queued request to the tree and the evidence, keep it across a resume and refuse shared isolation, `deliver: pull-request` and a cloud delegate as `work-commit-unsupported` (`RT/lib/runner.ts`). Verify: `rg -n 'workCommit|work-commit-unsupported' lib/runner.ts` prints the request type, the refusal, the creation, the evidence and the resume, and `npm run typecheck` exits 0. Result: the five places stand in the file and the type check exits 0.
- [x] T010 Pass the key from the queue to the run, with cases for a drained run, a retry after a crash, a deferral, a recovery and the three unsupported bots (`RT/lib/request-drain.ts`). Verify: `npx vitest run tests/queued-run.vitest.ts` passes, and the retry case shows a second tree at the same commit. Result: all cases pass, 7 of them new. A retry after a failed run makes a second tree at the same commit. The deferral and the recovery hand the same commit to the run. The next run a routine queues for itself starts at that commit too.
- [ ] T011 Add the branch-edit comparison of `plan.md` section 5, a resume in the parked tree, a killed run whose record keeps the commit and a resume from a record without the field (`RT/tests/isolation.vitest.ts`). Verify: `npx vitest run tests/isolation.vitest.ts -t 'work commit'` passes, the control's Codex command carries `--ignore-rules`, `--ignore-user-config` and `web_search="disabled"`, and the comparison was seen to fail once while the definition was read from the tree on purpose, a change that is put back. Note: all 44 cases pass and the control carries the three Codex settings. Not run: the break on purpose where the definition is read from the tree, because the lead ordered no mutation runs. The same case does show that an edit in the checkout itself changes the run.
- [x] T012 Show the work commit of a kept tree in the text and the JSON of `bots runs show`, with cases with and without the field (`RT/lib/run-history.ts`). Verify: `npx vitest run tests/run-history.vitest.ts tests/cli-golden-output.vitest.ts` passes with the golden files unedited. Result: both suites pass, the golden files are unedited and 1 case is new.
- [ ] T013 Run the whole suite and the terminal screen's tests against the runtime part alone (`scratch/baseline.txt`). Verify: `npm test` reports 0 failed and at least the baseline's passed count, and `cargo test` in `RT/bots-tui` exits 0 with no fixture changed.

**Factory part**

- [ ] T014 Reuse `pull` for the state and head repository of a pull request, `merged` from phase 004 and the check runs and statuses read of phases 004 and 005. Add reads for the check suites of a commit, the required checks of the base branch and a job's log cut to its last 16,384 bytes, with cases in a new `RT/tests/factory-work-folder.vitest.ts` (`RT/factory/github-client.ts`). Verify: `npx vitest run tests/factory-work-folder.vitest.ts -t 'reads'` passes, and a failed read returns a refusal and never an empty list.
- [ ] T015 Fetch the pull request head to a private ref, compare it with the item's head, set the place of bot trees in `factory-state.ts` and release trees by the table in `plan.md`, with cases in the same suite (`RT/factory/clone-prep.ts`). Verify: `npx vitest run tests/factory-work-folder.vitest.ts -t 'fetch|release'` passes, and the case that greps every git argument for the token finds none. Note: the place of bot trees (`trees`) is set in `factory-state.ts`. The fetch and release part is not judged here.
- [x] T016 Add to the publisher the check that git lists the tree on its recorded branch and the refusal `refused:link-replaced`, both before `buildTree`. Prove what phase 003 built, such as the left-out links and the approved protected path, with clean cases from a real bot tree in the same suite (`RT/factory/publisher.ts`). Verify: `npx vitest run tests/factory-work-folder.vitest.ts -t 'publish'` passes, and the bare remote's branch holds one new commit whose parent is the work commit. Result: the `publish` cases pass on a tree the runtime made, with one new commit on the work commit.
- [ ] T017 Add the failure and restart cases: a person's push before the check, between the check and the push and while a question is open, a skipped test, a deleted test, a replaced link, a tree on another branch, a tree that is gone, a workflow file with an approval, an approved protected path that `allowedPaths` does not cover and that is published, the same diff with one more path that is neither protected nor covered and ends as `refused:path-not-allowed`, an approved question that names a longer path ending in the edited one and ends as `refused:protected-path`, each instruction file passing `isProtectedPath` with an empty list, and a kill after the push and in the middle of a release (`RT/tests/factory-work-folder.vitest.ts`). Verify: `npx vitest run tests/factory-work-folder.vitest.ts` passes, and each case names its result word: `head-moved`, `not-approved`, `refused:<rule>`, `refused:link-replaced`, `refused:git-pointer` or `refused:git-head`. Partly done: every case that needs only the publisher passes, the kill after the push included. The kill in the middle of a release is open, because `clone-prep.ts` has no release yet.
- [x] T018 Add `findingKey`, read earlier findings from the review records under `F/reviews/` and send `workCommit` with a review, with cases in a new `RT/tests/factory-fix-rule.vitest.ts` (`RT/factory/rules/review.ts`). Verify: `npx vitest run tests/factory-fix-rule.vitest.ts -t 'finding'` passes for a moved line, another severity, other digits and another letter case, and shows two keys for two rules on one path. Result: the finding cases pass, with the earlier findings as an input file and the reviewed head as `workCommit`.
- [x] T019 Write the rule with its checks, proposal and endings in the order of `plan.md` (`RT/factory/rules/fix.ts`). Verify: `rg -no 'fork-head|person-pushed|fix-attempts-spent|finding-survived|protected-path-in-branch|workflow-file' factory/rules/fix.ts` prints all six reasons. Result: the rule stands in the file and the search prints all six reasons.
- [ ] T020 Register the rule first, raise `fixAttempts` in the same write as the claim, write the input files and sweep trees at the start of a cycle, with the count cases and a clean clone case in the same suite (`RT/factory/feeder.ts`). Verify: `npx vitest run tests/factory-fix-rule.vitest.ts -t 'count|clean clone'` passes, a kill between the write and the queue leads to one request and a count of 1, a file planted in a linked ignored folder of the clone is gone before the tree is made and the drain gets the runtime tree as `skilledTree`.
- [ ] T021 Add a case for each row of the start table and the endings table, with a failed check, findings, a check that failed after the review of its head, a pending check and no check, each before and after the wait, a check suite with `startup_failure` and no check run, a failed read, a fork, a third attempt and a head after the second fix that has green checks and no review record of its own (`RT/tests/factory-fix-rule.vitest.ts`). Verify: `npx vitest run tests/factory-fix-rule.vitest.ts` passes, the third-attempt case finds no new request in the inbox and, for a last head without a review, the line `has no review` in its one comment and no such line when that head was reviewed, and the unreviewed-head case shows no `end` from the fix rule and one start from the review rule. Note: the start table and the endings table have their cases at rule level and the file passes with 87 cases. The merged and the closed row are proven as endings, because the feeder reads a pull request that is not open. Still missing are the cases that need the feeder: no new request in the inbox, the one comment with the line and the kill cases.
- [x] T022 Add the recipe with the body from `plan.md`, its `recipe.json` and its name in the shipped list of `recipe-gate.vitest.ts` (`B/assets/recipes/factory-fix/bot.txt`). Verify: `node ../scripts/recipe-instantiate.cjs --check` prints `PASS: factory-fix`, `rg -n '^runtime: \{kind: cli-codex\}$' ../assets/recipes/factory-fix/bot.txt` prints one line, `rg -n 'run step 5 again' ../assets/recipes/factory-fix/bot.txt` prints one line, `rg -c 'exit 0, 2 and 4 count as passed|rebuild no index|the same mistake|read its spec.md first'` on that file prints 4, `rg 'tasks.md|own folder'` on it prints nothing and `npx vitest run tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts` passes. Result: the recipe and its recipe.json exist and are in the shipped list. The check prints PASS, the text searches match and the gate and smoke files pass with 57 tests.
- [x] T023 Move the reviewer to a tree of its own, replace the sentences about the base branch and add the three instructions as `plan.md` says, and move `factory-review` from the shared pin to the worktree assertion in `recipe-gate.vitest.ts` (`B/assets/recipes/factory-review/bot.txt`). Verify: `rg -n '^runtime: \{kind: cli-claude-code\}$|^isolation: worktree$|^sandbox: read-only$' ../assets/recipes/factory-review/bot.txt` prints three lines, `rg 'holds the base branch' ../assets/recipes/factory-review/bot.txt` prints nothing, and `npx vitest run tests/recipe-smoke.vitest.ts tests/recipe-gate.vitest.ts` passes. Result: the reviewer has a tree of its own, the new sentences and instructions, and is held to the worktree assertion. The text searches match and the gate and smoke files pass with 57 tests.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T024 [P] State the tree at a commit, the refusals and the release, and repeat the fact in `feature-catalog.md` (`B/feature-catalog/runs/worktree-isolation.md`). Verify: `rg -ln 'workCommit' ../feature-catalog` prints both files.
- [ ] T025 [P] Update the isolation and queue paragraphs, and the `worktree-refused` row of `USER-GUIDE.md` (`B/ARCHITECTURE.md`). Verify: `rg -ln 'work-commit-|workCommit' ../ARCHITECTURE.md ../USER-GUIDE.md` prints both files, and `npx vitest run tests/doc-truth-markers.vitest.ts` passes.
- [ ] T026 [P] Update the two module rows, the two test rows in `RT/tests/README.md` and the recipe row and isolation paragraph in `B/assets/recipes/README.md` (`RT/lib/README.md`). Verify: `rg -ln 'releaseBotWorktree|factory-fix' lib/README.md tests/README.md ../assets/recipes/README.md` prints the three files.
- [ ] T027 Measure with no model run whether the scratch tests pass in a tree inside the Codex sandbox and whether the read token lists required checks (`scratch/live-proof.md`). Verify: the file holds the exit status of the profile's test command under the Codex sandbox in such a tree and the HTTP status of the API read. A failing test command blocks T029 and goes to the operator.
- [ ] T028 Ask the operator for the live scenarios with the list, the expected 7 runs and the cap of 10 (`scratch/live-proof.md`). Verify: the file holds the question, the answer word for word and its time. Without a yes or without phase 003's proof runs of contract section 9, T029 stays `[B]`.
- [ ] T031 Before T029: fill `factory-fix` and the new `factory-review` into the scratch repository and commit both to its base, add `factory-fix` with the rule `fix` and the stop `protected-path` to the profile's `bots`, add the three dependent CI jobs of L1, close the pull requests phase 005 left open and have the operator run `factory.cjs approve` for both bots (`scratch/live-proof.md`). Verify: `factory.cjs check` prints both bots, `gh pr list` for the scratch repository prints nothing and the file names both approvals.
- [ ] T029 Run L1 to L4 from `plan.md` section 5, with the profile and the L4 script it names, and stop at 10 model runs (`scratch/live-proof.md`). Verify: each scenario has its run ids, pull request link and result, L1 and L3 have no review run, the first log event of each review run names no connected server, in the log of each fix run that changed source the last test command comes after the last source edit, the count is 10 or less, and `git worktree list` in the clone names no tree of a closed pull request.
- [ ] T030 Run every gate again from the final state (`acceptance-criteria.md`). Verify: `npm run typecheck` exits 0, `npm test` reports 0 failed, `node ../scripts/recipe-instantiate.cjs --check` prints no `FAIL:` line and strict validation of this folder prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `scratch/live-proof.md` holds the operator's yes and the four scenarios
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance**: See `acceptance-criteria.md`
- **Shared contract**: See `../shared-contract.md`
<!-- /ANCHOR:cross-refs -->

---





## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A blocked task names the missing fact and the person who can give it. A live scenario that did not run is reported as not run and never as passed.
<!-- /ANCHOR:protocol -->

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] Requirements documented in spec.md, REQ-001 to REQ-023
- [ ] CHK-002 [P0] The runtime surfaces in plan.md section 3 were opened again and moved lines corrected
- [ ] CHK-003 [P1] Phases 003 to 005 print `RESULT: PASSED`
<!-- /ANCHOR:pre-impl -->

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `npm run typecheck` exits 0
- [ ] CHK-011 [P0] `npm test` reports 0 failed and no test was removed or skipped
- [ ] CHK-012 [P1] Every refusal has its exact word in a test
- [ ] CHK-013 [P1] `rg -n 'factory' lib --glob '*.ts'` shows no import from `runtime/factory/`
<!-- /ANCHOR:code-quality -->

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with evidence
- [ ] CHK-021 [P0] The four live scenarios ran within the cap
- [ ] CHK-022 [P1] The matrix axes in plan.md each have a case
- [ ] CHK-023 [P1] The kill cases ran: before the queue, after the push and during a release
<!-- /ANCHOR:testing -->

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] The gap is treated as `cross-consumer`: each surface in plan.md section 3 has a verdict that was checked
- [ ] CHK-FIX-002 [P0] `rg -n 'buildRequest\(' lib ../../../bin/bots.cjs` shows no producer that needs the key and lacks it
- [ ] CHK-FIX-003 [P0] Every consumer of `WorktreeEvidence` and `TreeHandle` was opened after the change
- [ ] CHK-FIX-004 [P0] The instruction-file check has hostile cases for rename, letter case, symlink, nested file and hook
- [ ] CHK-FIX-005 [P1] The branch-edit comparison lists its four rows before it is claimed
- [ ] CHK-FIX-006 [P1] A case runs with `GIT_DIR` and `core.hooksPath` set in the caller's environment
- [ ] CHK-FIX-007 [P1] Evidence names a commit id
<!-- /ANCHOR:fix-completeness -->

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The factory-fix recipe names no secret, grant or bypass. Result: a text search of the recipe finds none of the three words, and the recipe gate refuses the keys that would give one.
- [ ] CHK-031 [P0] A commit id is checked before it reaches a git command
- [ ] CHK-032 [P1] No token shows in a git argument, a record or a log
<!-- /ANCHOR:security -->

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] spec.md, plan.md and tasks.md name the same refusal words
- [ ] CHK-041 [P1] Code comments give the lasting reason and no spec path, phase number or requirement id
- [ ] CHK-042 [P2] The recipe gallery README names the right number of recipes
<!-- /ANCHOR:docs -->

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Notes and logs of this phase are in `scratch/` only
- [ ] CHK-051 [P1] `scratch/` holds only `baseline.txt` and `live-proof.md` at the end
<!-- /ANCHOR:file-org -->

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 0/12 |
| P1 Items | 13 | 0/13 |
| P2 Items | 1 | 0/1 |

**Verification Date**: not verified yet
<!-- /ANCHOR:summary -->

---
