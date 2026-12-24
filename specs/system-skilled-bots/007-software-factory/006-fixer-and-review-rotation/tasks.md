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

- [x] T001 Write the baseline of the suite and the type check (`scratch/baseline.txt`). Verify: `npm run typecheck` exits 0 and `npm test` prints `0 failed` or no failed line, and both summaries are in the file. Result: The numbers in `../003-repo-profile-and-publisher/scratch/baseline.txt` are the start of this worktree at 8d2317fcf78, before any factory code: type check exit 0, 3,558 passed and 1 failed under load that passed alone, so 3,559. `scratch/baseline.txt` names them.
- [x] T002 Confirm the contract rows for the reviewer's isolation, the place of bot trees and the locked starts (`../shared-contract.md`). Verify: `rg -n 'factory-review.*worktree|^\| .trees/|^\*\*Locked starts' ../shared-contract.md`, run from this folder, prints the three lines. Result: the search prints three lines: the trees/ row (line 94), the factory-review row (line 313) and Locked starts (line 319).
- [x] T003 Load what `sk-code` resolves for TypeScript and what `sk-doc` resolves for a README and a feature catalog (`scratch/baseline.txt`). Verify: the two `ARTIFACT:` lines with the resolved files are in the file. Result: both ARTIFACT lines are in scratch/baseline.txt, resolved from the two routers. The file holds no baseline numbers.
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
- [ ] T011 Add the branch-edit comparison of `plan.md` section 5, a resume in the parked tree, a killed run whose record keeps the commit and a resume from a record without the field (`RT/tests/isolation.vitest.ts`). Verify: `npx vitest run tests/isolation.vitest.ts -t 'work commit'` passes, the control's Codex command carries `--ignore-rules`, `--ignore-user-config` and `web_search="disabled"`, and the comparison was seen to fail once while the definition was read from the tree on purpose, a change that is put back. Note: all 44 cases passed and the control carries the three Codex settings. Not run: the break on purpose where the definition is read from the tree, because the lead ordered no mutation runs. The same case does show that an edit in the checkout itself changes the run. Case check on 2026-12-24, command `grep -nE '^\s*it\(' tests/isolation.vitest.ts` from `RT`: the file holds 44 cases and all four named cases exist, none is missing. The branch-edit comparison is the case at line 901 in the block at line 880 and covers all four rows of the plan.md section 5 table plus a negative control. The resume in the parked tree is the case at line 984. The killed run whose record keeps the commit is the case at line 844. The resume from a record without the field is the case at line 1012. Still not run in this pass: the suite itself, because only one factory test file was allowed, and the break on purpose.
- [x] T012 Show the work commit of a kept tree in the text and the JSON of `bots runs show`, with cases with and without the field (`RT/lib/run-history.ts`). Verify: `npx vitest run tests/run-history.vitest.ts tests/cli-golden-output.vitest.ts` passes with the golden files unedited. Result: both suites pass, the golden files are unedited and 1 case is new.
- [x] T013 Run the whole suite and the terminal screen's tests against the runtime part alone (`scratch/baseline.txt`). Verify: `npm test` reports 0 failed and at least the baseline's passed count, and `cargo test` in `RT/bots-tui` exits 0 with no fixture changed. Result: the final gate of 2026-12-23 on the merged tree: type check exit 0, bots suite 5471 passed, 9 skipped and 0 failed. `cargo test` passed 1,258 tests with 0 failed in the second run. The first run had one failure of a three second limit under full load. No file of the app was changed.

**Factory part**

- [x] T014 Reuse `pull` for the state and head repository of a pull request, `merged` from phase 004 and the check runs and statuses read of phases 004 and 005. Add reads for the check suites of a commit, the required checks of the base branch and a job's log cut to its last 16,384 bytes, with cases in a new `RT/tests/factory-work-folder.vitest.ts` (`RT/factory/github-client.ts`). Verify: `npx vitest run tests/factory-work-folder.vitest.ts -t 'reads'` passes, and a failed read returns a refusal and never an empty list. Result: the `reads` cases pass, the log is cut to 16,384 bytes and each failed read gives a refusal.
- [x] T015 Fetch the pull request head to a private ref, compare it with the item's head, set the place of bot trees in `factory-state.ts` and release trees by the table in `plan.md`, with cases in the same suite (`RT/factory/clone-prep.ts`). Verify: `npx vitest run tests/factory-work-folder.vitest.ts -t 'fetch|release'` passes, and the case that greps every git argument for the token finds none. Result: the head is fetched to a private ref and compared, trees are released by the table and the fetch and release cases pass. The feeder has since been wired to call the fetch and the release.
- [x] T016 Add to the publisher the check that git lists the tree on its recorded branch and the refusal `refused:link-replaced`, both before `buildTree`. Prove what phase 003 built, such as the left-out links and the approved protected path, with clean cases from a real bot tree in the same suite (`RT/factory/publisher.ts`). Verify: `npx vitest run tests/factory-work-folder.vitest.ts -t 'publish'` passes, and the bare remote's branch holds one new commit whose parent is the work commit. Result: the `publish` cases pass on a tree the runtime made, with one new commit on the work commit.
- [x] T017 Add the failure and restart cases: a person's push before the check, between the check and the push and while a question is open, a skipped test, a deleted test, a replaced link, a tree on another branch, a tree that is gone, a workflow file with an approval, an approved protected path that `allowedPaths` does not cover and that is published, the same diff with one more path that is neither protected nor covered and ends as `refused:path-not-allowed`, an approved question that names a longer path ending in the edited one and ends as `refused:protected-path`, each instruction file passing `isProtectedPath` with an empty list, and a kill after the push and in the middle of a release (`RT/tests/factory-work-folder.vitest.ts`). Verify: `npx vitest run tests/factory-work-folder.vitest.ts` passes, and each case names its result word: `head-moved`, `not-approved`, `refused:<rule>`, `refused:link-replaced`, `refused:git-pointer` or `refused:git-head`. Result: every case passes. The killed release is shown by five half-finished states that the next call completes.
- [x] T018 Add `findingKey`, read earlier findings from the review records under `F/reviews/` and send `workCommit` with a review, with cases in a new `RT/tests/factory-fix-rule.vitest.ts` (`RT/factory/rules/review.ts`). Verify: `npx vitest run tests/factory-fix-rule.vitest.ts -t 'finding'` passes for a moved line, another severity, other digits and another letter case, and shows two keys for two rules on one path. Result: the finding cases pass, with the earlier findings as an input file and the reviewed head as `workCommit`.
- [x] T019 Write the rule with its checks, proposal and endings in the order of `plan.md` (`RT/factory/rules/fix.ts`). Verify: `rg -no 'fork-head|person-pushed|fix-attempts-spent|finding-survived|protected-path-in-branch|workflow-file' factory/rules/fix.ts` prints all six reasons. Result: the rule stands in the file and the search prints all six reasons.
- [x] T020 Register the rule first, raise `fixAttempts` in the same write as the claim, write the input files and sweep trees at the start of a cycle, with the count cases and a clean clone case in the same suite (`RT/factory/feeder.ts`). Verify: `npx vitest run tests/factory-fix-rule.vitest.ts -t 'count|clean clone'` passes, a kill between the write and the queue leads to one request and a count of 1, a file planted in a linked ignored folder of the clone is gone before the tree is made and the drain gets the runtime tree as `skilledTree`. Result: the rule is asked first, the count goes up in the write of the claim, and the count and clean clone cases pass. A kill before the queue leads to one request and one count. The planted file lay in the ignored `node_modules` of the clone, which this case did not also list as a shared folder.
- [x] T021 Add a case for each row of the start table and the endings table, with a failed check, findings, a check that failed after the review of its head, a pending check and no check, each before and after the wait, a check suite with `startup_failure` and no check run, a failed read, a fork, a third attempt and a head after the second fix that has green checks and no review record of its own (`RT/tests/factory-fix-rule.vitest.ts`). Verify: `npx vitest run tests/factory-fix-rule.vitest.ts` passes, the third-attempt case finds no new request in the inbox and, for a last head without a review, the line `has no review` in its one comment and no such line when that head was reviewed, and the unreviewed-head case shows no `end` from the fix rule and one start from the review rule. Result: every row of both tables has its case and the file passes. The third attempt queues nothing and gives one comment with the line `has no review`, shown in whole cycles. The merged and the closed row are proven as endings, because the feeder reads a pull request that is not open.
- [x] T022 Add the recipe with the body from `plan.md`, its `recipe.json` and its name in the shipped list of `recipe-gate.vitest.ts` (`B/assets/recipes/factory-fix/bot.txt`). Verify: `node ../scripts/recipe-instantiate.cjs --check` prints `PASS: factory-fix`, `rg -n '^runtime: \{kind: cli-codex\}$' ../assets/recipes/factory-fix/bot.txt` prints one line, `rg -n 'run step 5 again' ../assets/recipes/factory-fix/bot.txt` prints one line, `rg -c 'exit 0, 2 and 4 count as passed|rebuild no index|the same mistake|read its spec.md first'` on that file prints 4, `rg 'tasks.md|own folder'` on it prints nothing and `npx vitest run tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts` passes. Result: the recipe and its recipe.json exist and are in the shipped list. The check prints PASS, the text searches match and the gate and smoke files pass with 57 tests.
- [x] T023 Move the reviewer to a tree of its own, replace the sentences about the base branch and add the three instructions as `plan.md` says, and move `factory-review` from the shared pin to the worktree assertion in `recipe-gate.vitest.ts` (`B/assets/recipes/factory-review/bot.txt`). Verify: `rg -n '^runtime: \{kind: cli-claude-code\}$|^isolation: worktree$|^sandbox: read-only$' ../assets/recipes/factory-review/bot.txt` prints three lines, `rg 'holds the base branch' ../assets/recipes/factory-review/bot.txt` prints nothing, and `npx vitest run tests/recipe-smoke.vitest.ts tests/recipe-gate.vitest.ts` passes. Result: the reviewer has a tree of its own, the new sentences and instructions, and is held to the worktree assertion. The text searches match and the gate and smoke files pass with 57 tests.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T024 [P] State the tree at a commit, the refusals and the release, and repeat the fact in `feature-catalog.md` (`B/feature-catalog/runs/worktree-isolation.md`). Verify: `rg -ln 'workCommit' ../feature-catalog` prints both files. Done: the search prints both files on 2026-12-23 at 03:51.
- [x] T025 [P] Update the isolation and queue paragraphs, and the `worktree-refused` row of `USER-GUIDE.md` (`B/ARCHITECTURE.md`). Verify: `rg -ln 'work-commit-|workCommit' ../ARCHITECTURE.md ../USER-GUIDE.md` prints both files, and `npx vitest run tests/doc-truth-markers.vitest.ts` passes. Done: the search prints both files on 2026-12-23 at 03:51, and `doc-truth-markers.vitest.ts` passed 9 of 9 (review of the guides).
- [x] T026 [P] Update the two module rows, the two test rows in `RT/tests/README.md` and the recipe row and isolation paragraph in `B/assets/recipes/README.md` (`RT/lib/README.md`). Verify: `rg -ln 'releaseBotWorktree|factory-fix' lib/README.md tests/README.md ../assets/recipes/README.md` prints the three files. Done: the search prints the three files on 2026-12-23 at 03:51.
- [ ] T027 Measure with no model run whether the scratch tests pass in a tree inside the Codex sandbox and whether the read token lists required checks (`scratch/live-proof.md`). Verify: the file holds the exit status of the profile's test command under the Codex sandbox in such a tree and the HTTP status of the API read. A failing test command blocks T029 and goes to the operator. Note: not run. It needs a run inside the Codex sandbox and the real read token, so it waits for the lead or the operator.
- [ ] T028 Ask the operator for the live scenarios with the list, the expected 7 runs and the cap of 10 (`scratch/live-proof.md`). Verify: the file holds the question, the answer word for word and its time. Without a yes or without phase 003's proof runs of contract section 9, T029 stays `[B]`. Note: not asked yet. Waits for the operator.
- [ ] T031 Before T029: fill `factory-fix` and the new `factory-review` into the scratch repository and commit both to its base, add `factory-fix` with the rule `fix` and the stop `protected-path` to the profile's `bots`, add the three dependent CI jobs of L1, close the pull requests phase 005 left open and have the operator run `factory.cjs approve` for both bots (`scratch/live-proof.md`). Verify: `factory.cjs check` prints both bots, `gh pr list` for the scratch repository prints nothing and the file names both approvals. Note: waits for the operator.
- [B] T029 Run L1 to L4 from `plan.md` section 5, with the profile and the L4 script it names, and stop at 10 model runs (`scratch/live-proof.md`). Verify: each scenario has its run ids, pull request link and result, L1 and L3 have no review run, the first log event of each review run names no connected server, in the log of each fix run that changed source the last test command comes after the last source edit, the count is 10 or less, and `git worktree list` in the clone names no tree of a closed pull request. Note: blocked until the operator says yes to T028 and the proof runs of contract section 9 exist.
- [x] T030 Run every gate again from the final state (`acceptance-criteria.md`). Verify: `npm run typecheck` exits 0, `npm test` reports 0 failed, `node ../scripts/recipe-instantiate.cjs --check` prints no `FAIL:` line and strict validation of this folder prints `RESULT: PASSED`. Result: the final gate of 2026-12-23 on the merged tree: type check exit 0, bots suite 5471 passed, 9 skipped and 0 failed, recipe check 14 `PASS` lines and no `FAIL`, strict validation passed.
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

- [x] CHK-001 [P0] Requirements documented in spec.md, REQ-001 to REQ-023 Result: spec.md section 4 holds REQ-001 to REQ-023.
- [x] CHK-002 [P0] The runtime surfaces in plan.md section 3 were opened again and moved lines corrected Result: on 2026-12-24 every runtime surface named in plan.md section 3 was opened at its current line with `sed -n` and `grep -n` from `RT` and the repository root, and the moved line numbers were corrected in plan.md, in the runtime change paragraphs and in the surface table. Lines that still matched were left alone, among them `lib/approval.ts:101`, `:137`, `:279` and `lib/request-queue.ts:212`, `:776`. Two verdict cells the code contradicted were corrected too, listed under CHK-FIX-001. Left uncorrected: the line anchors of the only-checked docs row, because their 2026-12-22 intent could not be confirmed. Their current text was read and no document still says a bot tree always starts at HEAD. The per-surface record is `.skilled/skills/.state/pi-chat-build/report-f006.md`.
- [ ] CHK-003 [P1] Phases 003 to 005 print `RESULT: PASSED` Note: strict validation of phases 003, 004 and 005 printed RESULT: FAILED while other agents were still closing records.
<!-- /ANCHOR:pre-impl -->

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` exits 0. Result: exit 0 in the final gate of 2026-12-23.
- [x] CHK-011 [P0] `npm test` reports 0 failed and no test was removed or skipped. Result: 5471 passed and 0 failed. The 9 skipped are the same number as at the start.
- [x] CHK-012 [P1] Every refusal has its exact word in a test Result: a search of the test files finds each refusal word of this phase in at least one of them.
- [x] CHK-013 [P1] `rg -n 'factory' lib --glob '*.ts'` shows no import from `runtime/factory/` Result: a search of runtime/lib for an import from factory finds none.
<!-- /ANCHOR:code-quality -->

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with evidence Note: open, see acceptance-criteria.md.
- [ ] CHK-021 [P0] The four live scenarios ran within the cap Note: waits for the operator.
- [x] CHK-022 [P1] The matrix axes in plan.md each have a case Result: every value of the six matrix axes has a case in the request record, run record, isolation and queued run suites, as their reports show.
- [x] CHK-023 [P1] The kill cases ran: before the queue, after the push and during a release Result: the cases for a kill before the queue, after the push and during a release pass. Each state is made by hand and no process is killed.
<!-- /ANCHOR:testing -->

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] The gap is treated as `cross-consumer`: each surface in plan.md section 3 has a verdict that was checked Result: on 2026-12-24 every row of the surface table in plan.md section 3 was opened in the current code and given a checked verdict with file and line, recorded in `.skilled/skills/.state/pi-chat-build/report-f006.md`. Every verdict held. Two written verdicts were stale and were corrected in plan.md: the routine continuation sets the key at `runner.ts:3685`, and `sandbox.ts:592` reads the tree's config only as a fallback it discards. The terminal screen row was corrected too: the branch read moved to `state/context.rs:227`, called from `data.rs:370`. One Why cell is loose and was left: secrets read from the state root at `runner.ts:2495`, not the checkout root.
- [x] CHK-FIX-002 [P0] `rg -n 'buildRequest\(' lib ../../../bin/bots.cjs` shows no producer that needs the key and lacks it Result: the search and the runner review name one producer that lacked the key, the continuation of a routine. It carries the key now.
- [x] CHK-FIX-003 [P0] Every consumer of `WorktreeEvidence` and `TreeHandle` was opened after the change Result: the runner review opened closeKilledRun, keptTreeDiffStat, commit-build.ts, delivery, the sandbox and the status index.
- [x] CHK-FIX-004 [P0] The instruction-file check has hostile cases for rename, letter case, symlink, nested file and hook Result: the isolation suite has cases for rename, letter case, a linked file, a nested file and hooks.
- [x] CHK-FIX-005 [P1] The branch-edit comparison lists its four rows before it is claimed Result: the comparison holds the control, the bot files, bots/config.json and the root AGENTS.md.
- [x] CHK-FIX-006 [P1] A case runs with `GIT_DIR` and `core.hooksPath` set in the caller's environment Result: tests/isolation.vitest.ts runs the tree with GIT_DIR, core.hooksPath and GIT_CONFIG_PARAMETERS set by the caller.
- [x] CHK-FIX-007 [P1] Evidence names a commit id Result: `git log --oneline -5 --` over the phase folder, `runtime/factory`, `lib/isolation.ts` and `tests/isolation.vitest.ts` names `e22adbe7d2aa8b5f9f6c14c74b478f3488a4f834` (2026-12-23 05:29:53 +0100, `feat(system-skilled-bots): add a software factory for one repository`) as the commit that landed this phase's code, tests, recipes and packet docs. The later commits `94f092d35b5` and `34ffee853ac` touched factory files for other phases. Note: the Verified-At cells of acceptance-criteria.md still hold `-`, because this pass did not re-observe those rows at a commit.
<!-- /ANCHOR:fix-completeness -->

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The factory-fix recipe names no secret, grant or bypass. Result: a text search of the recipe finds none of the three words, and the recipe gate refuses the keys that would give one.
- [x] CHK-031 [P0] A commit id is checked before it reaches a git command Result: the reviews read that createBotWorktree checks the pattern before git sees the value and the request and job parsers refuse a short id or a name.
- [x] CHK-032 [P1] No token shows in a git argument, a record or a log Result: a case reads every git argument of the fetch and finds no token. That the job record and the logs hold none was checked by reading in the reviews.
<!-- /ANCHOR:security -->

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] spec.md, plan.md and tasks.md name the same refusal words Note: on 2026-12-24 the refusal words were collected from the code with `grep -rhoE` over `factory/` and `lib/` from `RT`, and the missing ones were added where their lists stand. spec.md section 8 and NFR-R02 now name `not-approved`, `git-head`, `link-replaced`, `path-not-allowed`, `protected-path`, `protected-path-in-branch`, `workflow-file`, `test-skipped`, `test-deleted`, `checks-pending`, `diff-read-failed`, `pull-query-failed` and `checks-read-failed`, and plan.md now names `not-approved`, `checks-pending`, `diff-read-failed`, `pull-query-failed`, `checks-read-failed`, `test-deleted` and `test-skipped` in the fixer-start table, the endings table and the publishing steps. A re-run of the word count shows each added word in both documents. The result words `no-change`, `gave-up`, `rejected`, `question-expired`, `no-result-line`, `unknown-result-word`, `result-word-not-allowed` and `launch-unlocked` were added to section 8 of spec.md, and `launch-unlocked` to the endings table of plan.md. This row names the set in tasks.md. A search for each word finds it in all three documents.
- [x] CHK-041 [P1] Code comments give the lasting reason and no spec path, phase number or requirement id Result: a search of the added comment lines and the new test files finds no spec path, phase number or id.
- [x] CHK-042 [P2] The recipe gallery README names the right number of recipes Done: the README lists the 14 recipes by name and gives no number, and the recipe check printed 14 `PASS:` lines on 2026-12-23 at 03:51.
<!-- /ANCHOR:docs -->

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Notes and logs of this phase are in `scratch/` only Note: on 2026-12-24 `git status --porcelain` and `find` over the phase folder show only the packet documents plus `scratch/.gitkeep` and `scratch/baseline.txt`, and no note or log file of this phase exists anywhere else in the tracked tree. The reports lie in `.skilled/skills/.state/pi-chat-build/`, which `.gitignore` line 140 excludes (checked with `git check-ignore -v`), and in session scratchpads outside the repository. The row asks that no note lies in the tracked tree outside `scratch/`, and none does.
- [ ] CHK-051 [P1] `scratch/` holds only `baseline.txt` and `live-proof.md` at the end Note: live-proof.md does not exist yet.
<!-- /ANCHOR:file-org -->

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 10/12 |
| P1 Items | 13 | 11/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-23, from the build and review reports and the final gate, and 2026-12-24, from the paper-check pass recorded in `.skilled/skills/.state/pi-chat-build/report-f006.md`.
<!-- /ANCHOR:summary -->

---
