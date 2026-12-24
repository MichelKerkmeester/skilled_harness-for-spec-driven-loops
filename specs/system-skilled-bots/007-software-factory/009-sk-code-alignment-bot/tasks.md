---
title: "Tasks: Phase 9: sk-code-alignment-bot"
description: "Seventeen ordered tasks: baseline, the choice of a rule file, the parser, the issues and the author exception, the recipe, then the judgement check and the live scenario."
trigger_phrases:
  - "sk code alignment bot tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 9: sk-code-alignment-bot

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`B` is `.skilled/skills/system-skilled-bots`. `RT` is `B/runtime`. Commands run from `RT` unless a task says otherwise. `scratch/` is the one in this folder.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Write the baseline of the suite and the type check, and the files `sk-code` and `sk-doc` resolve (`scratch/baseline.txt`). Verify: `npm run typecheck` exits 0, `npm test` prints no failed line and the file holds both summaries and two `ARTIFACT:` lines. Result: The numbers in `../003-repo-profile-and-publisher/scratch/baseline.txt` are the start of this worktree at 8d2317fcf78, before any factory code: type check exit 0, 3,558 passed and 1 failed under load that passed alone, so 3,559. `scratch/baseline.txt` holds both summaries. The two `ARTIFACT:` lines were written after the build.
- [x] T002 Confirm section 13 of the contract and the exports of phases 003 to 005 this phase calls (`../shared-contract.md`). Verify: `rg -n 'startAllowed|FactoryRule|runCycle' factory` prints each one, or the task notes the name the phase really used. Done by reading: `rg` prints `startAllowed` (`tracker.ts`, both adapters, `feeder.ts`, `rules/ticket.ts`), `FactoryRule` (`rules/ticket.ts`) and `runCycle` (`feeder.ts`, `person-verbs.ts`). The names are the ones planned, and section 13 of the contract is there.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the rule kind `standards` with `ruleChanges`, false by default, and refuse a second bot with it by dotted name (`RT/factory/profile.ts`). Verify: `npx vitest run tests/factory-profile.vitest.ts` passes, a profile without the bot behaves as before and `ruleChanges: true` without the entry `.skilled/skills/sk-code/` in `allowedPaths` is refused as `field-invalid: allowedPaths` and accepted with it or with `.skilled/`. Result: `tests/factory-profile.vitest.ts` passes with these cases.
- [x] T004 Add the item id `rules-<date>`, the reports of an ending and the path of `standards.json` (`RT/factory/records.ts`, `RT/factory/factory-state.ts`). Verify: `npx vitest run tests/factory-records.vitest.ts` passes, and a record written before this phase still reads. Result: records and state suites pass, a `rules-<date>` item with and without `reports` reads.
- [x] T005 Read the registry and the rows with the seat `default`, whose mode is `sk-code-quality`, add the workflow modes in Skilled only and choose the rule file and its 40 code files (`RT/factory/rules/standards.ts`). Verify: `npx vitest run tests/factory-standards.vitest.ts -t 'choice'` passes: an entry added to the registry fixture is chosen with no code change, a project's own TypeScript never gets a rule of `sk-code-skilled`, a vendoring repository gets `code-quality-standards.md` and no spec folder checklist, a `repo-config` checklist is never chosen, 60 changed files leave 20 places to the rotation, a file with nothing left to do is skipped and a second check on one day does not start. Result: the 17 cases of `choice` pass in the full run of the test file.
- [x] T006 Parse the answer and check rule text, evidence, basis and the P0 rule (`RT/factory/rules/standards.ts`). Verify: `npx vitest run tests/factory-standards.vitest.ts -t 'finding'` passes with one case per check of `plan.md`, and one wrong finding stops the diff and all issues. Result: the 12 cases of `finding` pass. An invalid answer returns no finding to publish or file, the publisher and the issues are not wired yet.
- [x] T007 Refuse `rule-file-edit` for this rule, in Skilled and in a repository that vendors it, and with `ruleChanges: true` for each other bot without the stop `plan`. Add one field to `DiffGuardInput`, fill it in the publisher with the files of the `default` rows at the job's `baseCommit` and ask the rule before `protected-path` (`RT/factory/diff-guard.ts`, `RT/factory/publisher.ts`). Verify: `npx vitest run tests/factory-diff-guard.vitest.ts tests/factory-publisher-guard.vitest.ts -t 'rule-file-edit'` passes, a path without an entry and a path under `.skilled/bin/` end as `rule-file-edit`, with a tree of the upkeep bot and one of the fixer refused, and the same tree from an approved ticket is accepted. A tree that changes the spec folder checklist of `system-spec-kit` is refused too, also when the same tree takes its row out of `quality-defaults.json`. Result: the guard refuses before `protected-path`, and the publisher hands it the files of the default rows at the base commit. The cases of both suites pass.
- [x] T008 Put the calls that list the App's own issues and create one in the client and call them from the adapter (`RT/factory/github-client.ts`, `RT/factory/tracker-github.ts`, `RT/tests/support/fake-github.ts`). Verify: `npx vitest run tests/factory-tracker.vitest.ts -t 'own issues'` passes, and a failed list creates nothing. Result: the GitHub adapter lists the App's own issues and files one per rule, and a failed list creates nothing. The tracker test file passes. The feeder does not file yet.
- [x] T009 Add the author exception with its hostile cases. Export the check for the App's own entry from the client and use it, and take the quote marks off before the key is worked out (`RT/factory/github-client.ts`, `RT/factory/tracker-github.ts`). Verify: `npx vitest run tests/factory-tracker.vitest.ts -t 'rule issue'` passes: only the App's own rule-change issue with a label from an allowed person starts, with the App configured by number and by client id, a report that quotes the marker does not, and every earlier case passes unedited. Result: the adapter holds the exception and the tracker test file passes with the hostile cases. It stays off until the feeder passes `isOwnRules` to the adapter.
- [x] T010 Build the issue text in `outgoing-text.ts` with the title cleaning, quote and scan of the pull request text, the reversible form of rule file and rule text and the two markers. Add the caps and the filing before the item leaves `working` (`RT/factory/outgoing-text.ts`, `RT/factory/rules/standards.ts`, `RT/factory/feeder.ts`). Verify: `npx vitest run tests/factory-standards.vitest.ts tests/factory-outgoing-text.vitest.ts -t 'issue|restart'` passes, no `@` name, link or HTML of the model acts, a rule text that the form would change is refused, and a kill after each write leaves one issue per finding. Done: the cases of both files pass, and a kill after each write leaves one issue per finding.
- [x] T011 Print the last check, result and share of each rule file, and what the caps held back (`RT/factory/person-verbs.ts`). Verify: `npx vitest run tests/factory-verbs.vitest.ts -t 'status'` passes, and a file that was never checked is shown as such. Done: `status` prints each rule file with its last check, its result, its share and what is held back, and a file without a check as never checked. It is built in `person-verbs.ts`, where `status` lives.
- [x] T012 Add the recipe with the body from `plan.md` and its name in the shipped list (`B/assets/recipes/factory-standards/bot.txt`). Verify: `node ../scripts/recipe-instantiate.cjs --check` prints `PASS: factory-standards`, and `npx vitest run tests/recipe-gate.vitest.ts` passes. The body says that `rule.json` lies in the folder `input` beside the job file, and `rg -c 'exit 0, 2 and 4 count as passed|rebuild no index'` on the file prints 2. Result: the recipe and its recipe.json exist and are in the shipped list. The check prints PASS, the text search prints 2 and the gate and smoke files pass with 57 tests.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T013 Ask the operator for the judgement check and the live scenario with 5 expected runs and the cap of 6, then run the judgement check (`scratch/live-proof.md`). Verify: the file holds the question, the answer word for word with its time, and ten rows with the expected and the given verdict. A serious miss or fewer than 8 right answers goes to the operator. Without a yes this task stays `[B]`. Waits for the operator.
- [ ] T014 Run L1 to L3 of `plan.md` section 5, each cycle started by the operator from a plain terminal (`scratch/live-proof.md`). Verify: each step has its run ids and links, the count is 6 or less and the rule file changed only in the pull request of L3. Waits for the operator.
- [x] T015 [P] Write the user guide section with the approval by label and the limits (`B/USER-GUIDE.md`). Verify: `rg -n 'factory-standards|outside the repository' ../USER-GUIDE.md` prints both. Done: the search prints both on 2026-12-23 at 03:51.
- [x] T016 [P] Update the recipe gallery, the factory README, the catalog, the playbook and the changelog (`B/assets/recipes/README.md`). Verify: `rg -ln 'factory-standards' ../assets/recipes/README.md factory/README.md ../feature-catalog ../manual-testing-playbook ../changelog` prints a file from each. Done: the search prints a file from each of the five places on 2026-12-23 at 03:51.
- [x] T017 Run every gate again from the final state (`acceptance-criteria.md`). Verify: `npm run typecheck` exits 0, `npm test` reports 0 failed, the recipe check prints no `FAIL:` line and strict validation of this folder prints `RESULT: PASSED`. Result: the final gate of 2026-12-23 on the merged tree: type check exit 0, bots suite 5471 passed, 9 skipped and 0 failed, recipe check 14 `PASS` lines and no `FAIL`, strict validation passed.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `scratch/live-proof.md` holds the operator's yes, the ten verdicts and the three steps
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

A blocked task names the missing fact and the person who can give it. A step that did not run is reported as not run.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md, REQ-001 to REQ-015. `spec.md` section 4 holds REQ-001 to REQ-015.
- [ ] CHK-002 [P0] Phases 003, 004 and 005 print `RESULT: PASSED`. Open: strict validation printed `RESULT: FAILED` with 1 error for each of 003, 004 and 005 at 03:4x, while their records were still being closed.
- [ ] CHK-003 [P1] The scratch repository has the GitHub tracker and its trigger label. Waits for the operator.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` exits 0. Result: exit 0 in the final gate of 2026-12-23.
- [x] CHK-011 [P0] `npm test` reports 0 failed and no test was removed or skipped. Result: 5471 passed and 0 failed. The 9 skipped are the same number as at the start.
- [x] CHK-012 [P1] Every skip and refusal word has a test that names it. Done: `commit-unreadable` has two cases in `factory-standards.vitest.ts`, the last word that had none.
- [x] CHK-013 [P1] `git diff --stat` over `runtime/lib` and `.skilled/skills/sk-code` prints nothing for this phase. No report of this phase names a file in either folder. `sk-code` has no uncommitted change, and the uncommitted change in `runtime/lib` belongs to another phase.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with evidence. Open: 17 of 22 rows are `Met`.
- [ ] CHK-021 [P0] The live scenario ran within the cap. Waits for the operator.
- [x] CHK-022 [P1] The matrix axes in plan.md each have a case. Done on 2026-12-24 by f009, checked axis by axis against the test files. Repository axis: Skilled is covered by `factory-verbs.vitest.ts` line 389 `adds the rules of the Skilled repository where rule changes are on` and by the `rule issue` cases of `factory-tracker.vitest.ts` with rule changes on. A linked copy is covered by `factory-verbs.vitest.ts` line 396 `leaves those rules out of a repository that only links the Skilled tree` and by `factory-standards.vitest.ts` line 228 `reads the hub through a link when the repository commits none`. A committed copy without an index is covered by `factory-standards.vitest.ts` line 157 `adds the workflow modes only where rule changes are on and the repository does not vendor the hub`, whose second half shows that adding an index folder turns the same repository vendoring. Author axis: the App by `starts with a label of an allowed person, the App configured by number` in `factory-tracker.vitest.ts`, a person by `a person copied it into their own issue`, another App by `another App wrote it`. Marker axis: for a change by the same starts case, a report by `starts no report of the App, also when its login may write and the list is empty` and by `it is a report that quotes the marker of a change`, none by `it has no marker`. Label axis: an allowed person by the starts case, another person by `the label is of a person who may not`, the App by `the factory App set the label`. Every axis value has a case and none is missing. Commands: `npx vitest run tests/factory-tracker.vitest.ts` in `RT`, started through heavy-run, exited 0 with 74 of 74 passed on 2026-12-24 and covers the author, marker and label axes, and `rg -n` over the test files printed the four repository cases at the lines named above, which were verified by reading.
- [x] CHK-023 [P1] A kill after each write was run. The `restart` cases of `tests/factory-standards.vitest.ts` passed (run of 03:39, 237 of 237 in four files).
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hostile case of plan.md starts a run. The `rule issue` cases of `tests/factory-tracker.vitest.ts` passed in the same run (74 of 74 in the file).
- [x] CHK-031 [P0] The recipe names no secret, grant or bypass. `recipe.json` and the head of `bot.txt` of `factory-standards` name none, and `recipes-review.md` reports the posture table of the recipe gate refusing them.
- [x] CHK-032 [P1] The secret scan runs on every issue text. `tests/factory-outgoing-text.vitest.ts` passed, with the case 'refuses a stored value in any text of the model'.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] spec.md, plan.md, tasks.md and contract section 13 name the same words. Done on 2026-12-24 by f009. The words were collected from the code with `rg -o` over `runtime/factory/rules/standards.ts` and the rule issue parts of `outgoing-text.ts`, `tracker-github.ts`, `diff-guard.ts`, `profile.ts`, `person-verbs.ts` and `feeder.ts`, and compared with `rg -c --fixed-strings` against spec.md, plan.md, tasks.md and section 13 of `../shared-contract.md`. The collected set is `pull-query-failed`, `standards-open`, `registry-unreadable`, `nothing-due`, `governs-nothing`, `rule-file-missing`, `standards-invalid`, `finding-invalid`, `commit-unreadable`, `rule-file-edit`, `rule-text-changed`, `field-invalid`, `repo-config`, `code-drift`, `rule-outdated`, `unclear`, `broken`, `contradiction`, `practice`, `factory-rule-change`, `factory-rule-report`, `sk-code-quality`, `rules-` and `person-verbs`. Missing words were added, and no requirement was changed. spec.md now names `code-drift`, `repo-config`, `factory-rule-change`, `factory-rule-report`, `finding-invalid`, `pull-query-failed`, `nothing-due`, `rule-file-missing`, `standards-invalid`, `commit-unreadable`, `rule-text-changed` and `person-verbs.ts` for the `status` listing. plan.md now names `governs-nothing`, `rule-file-missing`, `standards-invalid`, `commit-unreadable`, `rule-text-changed` and `person-verbs.ts`. Contract section 13 now names every word of the set. This row names the set in tasks.md, and T011 names `person-verbs.ts` where its header named `feeder.ts`. The re-run comparison prints at least 1 for every word in spec.md, plan.md, tasks.md and contract section 13, and no document names `feeder.ts` as the place the `status` listing is built any more.
- [x] CHK-041 [P1] Code comments give the lasting reason and no spec path, phase number or requirement id. A search of `runtime/factory` and the recipe for spec paths, phase, task, requirement and decision ids in comments printed nothing.
- [x] CHK-042 [P2] The recipe gallery README names the right number of recipes. Done: the README lists the 14 recipes by name and gives no number, and the recipe check printed 14 `PASS:` lines on 2026-12-23 at 03:51.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Notes and logs of this phase are in `scratch/` only. The only note in the phase folder is `scratch/baseline.txt`.
- [ ] CHK-051 [P1] The prepared mismatches are removed from the scratch repository. Waits for the operator.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 5/8 |
| P1 Items | 10 | 8/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-23, part only
<!-- /ANCHOR:summary -->

---
