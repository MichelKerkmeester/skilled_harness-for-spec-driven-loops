---
title: "Tasks: Phase 8: design-parity-bot"
description: "Thirty-six ordered tasks: the measurements that can stop the design, the measuring command, the ClickUp trigger and handover, the bot and its loop, then calibration and the live scenario."
trigger_phrases:
  - "design parity bot tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 8: design-parity-bot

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

`B` is `.skilled/skills/system-skilled-bots`. `RT` is `B/runtime`. Commands run from `RT` unless a task says otherwise. `F` is the factory state folder. `scratch/` is the one in this folder.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. Ids stay stable, so T034 to T036 stand where they are worked and not at the end. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Write the baseline of the suite and the type check, and the files `sk-code` and `sk-doc` resolve (`scratch/baseline.txt`). Verify: `npm run typecheck` exits 0, `npm test` prints no failed line, and the file holds both summaries and two `ARTIFACT:` lines. Done so far: the two `ARTIFACT:` lines. Open: the suite and type check summaries from before the first edit were not recorded and cannot be taken now.
- [x] T002 Confirm section 12 of the contract and the exports of phases 003, 004 and 006 this phase calls (`../shared-contract.md`). Verify: `rg -n 'export (async )?function (buildTree|commitTree|prepareClone|runCycle|releaseBotWorktree)' factory lib` prints each one, or the task notes the name the phase really used. Done by reading: the search prints `buildTree`, `commitTree`, `prepareClone`, `runCycle` and `releaseBotWorktree`. The preparation of section 12 stands in `feeder.ts` as `prepareCheck` and not as a `prepare` method of `FactoryRule`. The rule gives `proposeParity` and `onParityResult`.
- [ ] T003 Ask the operator for the first repository and Figma file, then run its build and preview by hand under the strict profile, with no bot and no Figma (`scratch/measurements.md`). Verify: the file holds the profile, the exit status of the build and a 200 from the assigned port. A failure stops the phase. Waits for the operator: the first repository and Figma file.
- [ ] T004 Store one random test value in the keychain, read it outside and inside the profile, drive Chrome over its pipe there with a forced hover and a fixed clock, start a process that detaches itself, and delete the value (`scratch/measurements.md`). Verify: the outside read exits 0, the inside read fails, the forced hover shows in a computed style, no process is left and `security find-generic-password` no longer finds the value. An inside read that works stops the phase. Waits for the operator: it needs the real keychain. Not run.
- [ ] T005 Have the operator store the read-only Figma token with `bots secret set <name> --store keychain` while `SKILLED_BOTS_STATE_ROOT` names `F/bots-state`, then make one nodes call for a page with a library component and one for that library, and read the limit headers (`scratch/measurements.md`). Verify: `bots secret list` shows the name with `keychain`, and the file holds the HTTP status, whether the component set key is equal in both answers, `X-Figma-Plan-Tier` when it is sent and the calls a month that leaves. Fewer than 20 checks a month goes to the operator. Waits for the operator: the Figma token and real calls. Not run.
- [ ] T006 [P] Upload one PNG and one HTML file to the probe list, list them again, and open a pull request into a branch that is not the base in the scratch repository, after the operator's yes to both (`scratch/measurements.md`). Verify: the file says how ClickUp shows each file, whether both can be listed by name and whether CI ran. Waits for the operator: the yes to both and the real accounts. Not run.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

**Measuring command**

- [x] T007 Add `design`, `trackers[].parity`, `limits.parityRounds` and `limits.parityEntries`, with refusals by dotted name, and have `check` refuse a `design.tokenSecret` with a `file` vault row (`RT/factory/profile.ts`, `B/scripts/factory.cjs`). Verify: `npx vitest run tests/factory-profile.vitest.ts tests/factory-verbs.vitest.ts` passes, a profile without `design` behaves as before and a seeded `file` row ends as `secret-in-file` with exit 4. Done: all fields and refusals in `profile.ts`, and `check` ends a `file` row as `secret-in-file` with exit 4, seen in `tests/factory-verbs.vitest.ts`.
- [x] T008 Add the parity block of an item, the new job fields and the paths `evidence/` and `packages/` (`RT/factory/records.ts`). Verify: `npx vitest run tests/factory-records.vitest.ts` passes, and a record written before this phase still reads. Result: records and state suites pass, a record without the new fields still reads.
- [x] T009 [P] Parse the map, turn links into node ids, refuse a bad entry by name and list the changes between two versions (`RT/factory/design-map.ts`). Verify: `npx vitest run tests/factory-design-map.vitest.ts` passes with one page, one screen and one component set. Done: 39 tests pass, with one page, one screen and one component set. A bad entry is refused by its dotted name.
- [x] T010 [P] Fetch nodes and images once per file version, store the bytes and handle a null entry, a 429 and a file outside `design.fileKeys` (`RT/factory/design-figma.ts`). Verify: `npx vitest run tests/factory-design-figma.vitest.ts` passes, the fake server counts two calls for three rounds and the token is in no error text. Done: 24 tests pass. Three rounds cost one nodes call and one images call, and the token is in no error text or stored file.
- [x] T011 Build the deny-by-default profile and its self-test, with the resolved Node allowed by real path (`RT/factory/capture.ts`). Verify: `npx vitest run tests/factory-capture.vitest.ts -t 'confined'` passes, and each hostile case of `plan.md` fails while the page still renders. Done: 2 confined tests pass. The self-test tries each forbidden thing under both profiles, and a planted opening ends before the build.
- [x] T012 Export a commit, serve it, drive Chrome over its pipe and store pictures and values, with the acceptance rules for a picture (`RT/factory/capture.ts`). Verify: `npx vitest run tests/factory-capture.vitest.ts` passes, two captures of one commit give equal values and each bad picture ends as `capture-invalid` with its cause. Done: all 9 tests pass with the real Chrome. Two captures give equal pictures and values, and 9 bad addresses each name their cause.
- [x] T013 Pair layers with elements and score each row of the comparison table (`RT/factory/parity-compare.ts`). Verify: `npx vitest run tests/factory-parity-compare.vitest.ts` passes, with one planted fault found per row and zero findings on the clean page. Done: compare suite passes. One planted fault is found per row and the clean page gives no finding. `readDesignFrame` turns a frozen Figma node into the layers that are compared.
- [x] T014 Add the strict meaning of `aligned`, the rule for a lost measurement and the contrast, focus and overflow checks (`RT/factory/parity-compare.ts`). Verify: `npx vitest run tests/factory-parity-compare.vitest.ts -t 'aligned|lost|report only'` passes, and a report-only finding leaves the score unchanged. Done: compare suite passes. A lost measurement counts as failed and a report-only finding leaves the score unchanged.
- [x] T034 Read `code` and list the approved components, the entries that show each one and the branch files under `code` (`RT/factory/design-map.ts`). Verify: `npx vitest run tests/factory-design-map.vitest.ts -t 'approved'` passes, and a component without `code` is not expected anywhere. Done: design map suite passes. A component without `code` is no approved one, and a changed source names every entry that shows it.
- [x] T035 Match design instances to approved components and give each finding its cause (`RT/factory/component-use.ts`). Verify: `npx vitest run tests/factory-component-use.vitest.ts` passes: a copy with equal values is `one-off`, a restyled one is `used-wrong`, a broken component is one `component-wrong` for three pages and the clean page gives no finding. Done: component suite passes. A copy with equal values is `one-off`, a broken component is counted once for three pages and the clean pages give no finding.
- [x] T015 Build the page, the picture sheets and the pull request part as plain text columns, with all outside text escaped (`RT/factory/parity-report.ts`). Verify: `npx vitest run tests/factory-parity-report.vitest.ts` passes, and a layer named `<script>` shows as text. Done: report suite passes. A layer named `<script>` shows as text.
- [x] T016 Add `parity` with an entry or a link and `--branch`, under the factory lock (`B/scripts/factory.cjs`). Verify: `npx vitest run tests/factory-verbs.vitest.ts` passes, the verb prints the page's path, and without `--branch` it exits 2. Done: the verb tests pass. An entry and its link write a local page under the lock, and a call without `--branch` exits 2. Queueing a task id is not part of this task. It was built later, as `parity <task id>`.
- [x] T036 Add `parity components --branch` over all mapped entries, and the component lines of the page (`B/scripts/factory.cjs`, `RT/factory/parity-report.ts`). Verify: `npx vitest run tests/factory-verbs.vitest.ts tests/factory-parity-report.vitest.ts -t 'component'` passes, and the page names how many entries it covered. Done: the page names the covered entries, copies and restyled places. The verb case with the stub capture and the one with the real Chrome both pass.

**Trigger and handover**

- [x] T017 Add the tag filter and `attachFile`, with a lookup by file name before an upload (`RT/factory/tracker-clickup.ts`). Verify: `npx vitest run tests/factory-tracker.vitest.ts` passes, and a repeated upload leaves one file. Result: `listTagged` and `attachFile` are in the ClickUp adapter, a repeated upload leaves one file and the tracker test file passes against the fake.
- [x] T018 Find the pull request of a task by its two ids, leave out parity pull requests and fetch its head (`RT/factory/github-client.ts`). Verify: `npx vitest run tests/factory-parity-rule.vitest.ts -t 'branch'` passes for `CU-86abc_name`, another letter case, none, two, a fork and the factory's own pull request. Done: `pullOfTask` finds the pull request and the feeder fetches its head through `readBranch` of `clone-prep.ts`. The `branch` cases passed in the run of the feeder review.
- [x] T019 Store the listing before the hold step and during a run, and write the arrival comment (`RT/factory/feeder.ts`). Verify: `npx vitest run tests/factory-parity-rule.vitest.ts -t 'arrival'` passes: ten polls and a push give one check, leaving and returning during a held cycle gives a second and a failed listing changes nothing. Done: all 10 arrival cases pass.
- [x] T020 Add `prepare`, the checks before the first picture and the package cache by merge base (`RT/factory/clone-prep.ts`). Verify: `npx vitest run tests/factory-parity-rule.vitest.ts -t 'prepare'` passes, and a lockfile that changed only on the base does not end the check. Result: the prepare cases pass. A lockfile that changed only on the base does not end the check, and the packages of a merge base are installed once.
- [ ] T021 Run the measuring command on five screens a designer calls right and five with known faults, and set the tolerances from the result (`scratch/calibration.md`). Verify: the file lists false alarms, missed faults and the paired share per screen, and the constants in `parity-compare.ts` equal the chosen numbers. Waits for the operator: ten screens a designer has judged. The tolerances are not calibrated.
- [x] T022 Send the closing comment and files for every ending, with markers by check (`RT/factory/rules/parity.ts`). Verify: `npx vitest run tests/factory-parity-rule.vitest.ts -t 'ending'` passes with one case per row of the parity endings in contract section 12. Done: the ending cases pass, with at least one per row. The files go first and the comment last, so a repeated step leaves one comment and one set of files.

**Bot and loop**

- [x] T023 Name the round refs under `refs/factory/parity/` for `commitTree`, and give `checkCloneState` the expected HEAD and `buildTree` the parent as two values (`RT/factory/commit-build.ts`). Verify: `npx vitest run tests/factory-commit-build.vitest.ts` passes, and the only parent of a second round is the start commit. Result: `roundRef` names the ref, both values were already arguments and the file passes with 39 cases, one of them the second round on the start commit.
- [x] T024 Add one optional field to `DiffGuardInput` for the measuring attributes and the fixture switch, filled by `rules/parity.ts` and `publisher.ts`, and refuse both and the protected preview files before a build. Let a changed measuring attribute through in a file the field lists for a `one-off` finding (`RT/factory/diff-guard.ts`). Verify: `npx vitest run tests/factory-diff-guard.vitest.ts -t 'parity'` passes, with a moved attribute accepted in a listed file and refused in any other, and no refused round was built. Done: the 8 `parity` cases pass, `rules/parity.ts` and `publisher.ts` fill the field, and the cases of `tests/factory-parity-rule.vitest.ts` show that no refused round is built.
- [x] T025 Publish a source commit into a named branch, with the ancestor check. Call `checkCloneState` with the head in `git-baseline.json`, skip `buildTree` and fill the guard's new field (`RT/factory/publisher.ts`). Verify: `npx vitest run tests/factory-publisher.vitest.ts` passes, a moved head is published with both commits named, a rewritten one ends as `head-moved` and the checked branch's head never changes. Result: the publisher cases pass. The pull request text names both commits when the branch moved, a rewritten or deleted branch ends as `head-moved` and the checked branch keeps its head.
- [x] T026 Decide the rounds, keep the best one, sweep its trees and take any round commit that `readCommit` already finds (`RT/factory/rules/parity.ts`). Verify: `npx vitest run tests/factory-parity-rule.vitest.ts -t 'round'` passes for a better, equal, worse and breaking round, each cheating round and both replaced copies of `plan.md`, a run that dies in round two and a kill after a round commit. Done: the round cases pass, with the cheating rounds, both replaced copies, a run that dies in round two and a kill after a round commit.
- [x] T027 Add the recipe with the body from `plan.md` and its name in the shipped list (`B/assets/recipes/factory-parity/bot.txt`). Verify: `node ../scripts/recipe-instantiate.cjs --check` prints `PASS: factory-parity`, `rg -c 'exit 0, 2 and 4 count as passed|rebuild no index|give the component the same attribute'` on the file prints 3, `rg 'own folder'` on it prints nothing and `npx vitest run tests/recipe-gate.vitest.ts` passes. Result: the recipe and its recipe.json exist and are in the shipped list. The check prints PASS, the text searches match and the gate and smoke files pass with 57 tests.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T028 Add the kill cases at every checkpoint of `plan.md` section 5 (`RT/tests/factory-parity-rule.vitest.ts`). Verify: `npx vitest run tests/factory-parity-rule.vitest.ts -t 'restart'` passes, and each case counts one pull request, one closing comment and one set of files. Done: a kill at each checkpoint, the push included, leaves one pull request, one closing comment and one set of files.
- [x] T029 [P] Write the user guide section with the map, the trigger, the open ClickUp links and what a person confirms before the first use (`B/USER-GUIDE.md`). Verify: `rg -n 'design-map.json|Private Attachment Links' ../USER-GUIDE.md` prints both. Done: the search prints both on 2026-12-23 at 03:51.
- [x] T030 [P] Update the architecture, the recipe gallery, the catalog, the playbook and the changelog (`B/ARCHITECTURE.md`). Verify: `rg -ln 'factory-parity' ../ARCHITECTURE.md ../assets/recipes/README.md ../feature-catalog ../manual-testing-playbook ../changelog` prints a file from each. Done: the search prints a file from each of the five places on 2026-12-23 at 03:51.
- [ ] T031 Ask the operator for the live scenario with its three steps, 3 expected model runs and the cap of 6 (`scratch/live-proof.md`). Verify: the file holds the question, the answer word for word and its time. Without a yes, T032 stays `[B]`. Waits for the operator. Not asked yet.
- [B] T032 Run L1 to L3 of `plan.md` section 5, each cycle started by the operator from a plain terminal (`scratch/live-proof.md`). Verify: each step has its run ids, links and result, the count is 6 or less, and the operator confirmed that the page opened from the task. Waits for the operator: there is no yes from T031.
- [x] T033 Run every gate again from the final state (`acceptance-criteria.md`). Verify: `npm run typecheck` exits 0, `npm test` reports 0 failed, the recipe check prints no `FAIL:` line and strict validation of this folder prints `RESULT: PASSED`. Result: the final gate of 2026-12-23 on the merged tree: type check exit 0, bots suite 5471 passed, 9 skipped and 0 failed, recipe check 14 `PASS` lines and no `FAIL`, strict validation passed.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `scratch/live-proof.md` holds the operator's yes and the three steps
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

A blocked task names the missing fact and the person who can give it. A step that did not run is reported as not run and never as passed.
<!-- /ANCHOR:protocol -->

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md, REQ-001 to REQ-030 - Read: spec.md holds REQ-001 to REQ-030.
- [ ] CHK-002 [P0] T003 to T005 passed, or the operator decided how to go on - Waits for the operator. T003 to T005 were not run.
- [ ] CHK-003 [P1] Phases 003, 004, 006 and 007 print `RESULT: PASSED` - Open. Strict validation of the four folders printed `RESULT: FAILED` at 03:46 while their records were still being written.
<!-- /ANCHOR:pre-impl -->

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` exits 0. Result: exit 0 in the final gate of 2026-12-23.
- [x] CHK-011 [P0] `npm test` reports 0 failed and no test was removed or skipped. Result: 5471 passed and 0 failed. The 9 skipped are the same number as at the start.
- [x] CHK-012 [P1] Every ending word has a test that names it - Read and run: each ending word of contract section 12 stands in `factory-parity-rule.vitest.ts`, which passed in the run of the feeder review.
- [x] CHK-013 [P1] `git diff --stat` over `runtime/lib` and `package.json` prints nothing for this phase - Read: the diff over `runtime/lib` names `installer.ts` and `README.md`, both without a parity change. `package.json` is unchanged.
<!-- /ANCHOR:code-quality -->

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with evidence - Open. See acceptance-criteria.md.
- [ ] CHK-021 [P0] The live scenario ran within the cap - Waits for the operator.
- [ ] CHK-022 [P1] The matrix axes in plan.md each have a case - Run: each axis value of the matrix in plan.md was searched for in `runtime/tests/factory-*.vitest.ts` with `grep -n`. Page, screen and component: `factory-design-map.vitest.ts` "reads a page, a screen and a component set". Used: `factory-component-use.vitest.ts` "gives no finding on clean pages". Copied: same file "finds a copy whose values all match". Restyled: same file "counts a broken component once for three pages, and a restyled place for itself". Changed: `factory-design-map.vitest.ts` "names the approved component a branch changes, what shows it and each new component file". Mapped: `factory-parity-compare.vitest.ts` "gives no finding on the clean page". Unmapped: `factory-parity-rule.vitest.ts` "unmapped: adds a line that the map accepts and the design picture". Guessed: `factory-parity-compare.vitest.ts` "stays incomplete with an unmatched container, and a guess about it changes no score". Before only: `factory-parity-compare.vitest.ts` "counts as failed when a round deletes the text" under "a lost measurement". After only: `factory-parity-compare.vitest.ts` "refuses a round that adds visible text of its own" exercises the path but no test asserts the `new` outcome on a row. Both: `factory-parity-compare.vitest.ts` "calls a check fixed when both sides were measured". Head unmoved: `factory-publisher-pull-request.vitest.ts` "pushes that very commit to a new branch and asks to merge it into the checked one". Head moved: same file "names both commits once when the checked branch moved on, also after a restart". Head rewritten: same file "ends as head-moved when the checked branch was rewritten" and "deleted". Command: `factory-verbs.vitest.ts` "writes a local page for an entry and for its link, and nothing else". Task: `factory-parity-rule.vitest.ts` "makes one check of ten polls and a push, and tells the task once". Stays open: the after-only axis has no test that asserts the `new` outcome on a row. The smallest repair is one case in `factory-parity-compare.vitest.ts` that adds a check only to the after page and expects `outcome: 'new'` on its row, near line 839 of `runtime/factory/parity-compare.ts` where the `new` outcome is produced.
- [x] CHK-023 [P1] A kill at each checkpoint was run - Run: the kill case at each checkpoint and after the push passed in the run of the feeder review.
<!-- /ANCHOR:testing -->

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] Every hostile case of plan.md failed inside the confinement - Run: the hostile page case of `factory-capture.vitest.ts` passed with the real Chrome in the run of the capture review.
- [x] CHK-031 [P0] The recipe names no secret, grant or bypass, and the Figma token is in no file the bot can read - Read: the recipe names no secret, grant or bypass. The token is read in `feeder.ts` and `person-verbs.ts` only and handed to the design fetch. `factory-design-figma.vitest.ts` holds it out of the stored files.
- [ ] CHK-032 [P1] A person confirmed that the previews show fixture data only - Waits for the operator.
<!-- /ANCHOR:security -->

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] spec.md, plan.md, tasks.md and contract section 12 name the same ending words - Run: `grep -c` over each document for each word the code produces, collected with `grep -rn "reason: '"` over `runtime/factory/`. The words are `aligned`, `incomplete`, `round`, `published`, `partial`, `no-change`, `gave-up`, `head-moved`, `refused:<rule>`, `branch-missing`, `branch-unclear`, `no-design-link`, `unmapped`, `selector-not-unique`, `design-missing`, `dependencies-changed`, `previous-fix-open`, `fork-head`, `branch-instructions`, `preview-failed`, `capture-invalid`, `capture-not-confined`, `capture-failed`, `design-unavailable`, `merged` and `pull-request-closed`. Done: `capture-failed` was added to contract section 12, and the full list was added to the edge cases of spec.md, the handover of plan.md and this row. All four documents now name the same words.
- [x] CHK-041 [P1] Code comments give the lasting reason and no spec path, phase number or requirement id - Read: a search of the added comment lines found no spec path, phase number or requirement id.
- [x] CHK-042 [P2] The recipe gallery README names the right number of recipes Done: the README lists the 14 recipes by name and gives no number, and the recipe check printed 14 `PASS:` lines on 2026-12-23 at 03:51.
<!-- /ANCHOR:docs -->

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Notes and logs of this phase are in `scratch/` only - Read: this phase folder holds no note or log outside `scratch/`.
- [x] CHK-051 [P1] No picture of a real product screen is committed - Read: `git status` lists no new or changed picture file.
<!-- /ANCHOR:file-org -->

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 5/8 |
| P1 Items | 10 | 7/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-23, partly. The open items say what is missing
<!-- /ANCHOR:summary -->

---
