---
title: "Tasks: Build several questions in one bot run"
description: "The ordered tasks of the phase build many questions, each with the check that proves it."
trigger_phrases:
  - "build many questions tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Build several questions in one bot run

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A path that starts with `scratch/` lies in this folder.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Freeze the batch shape from the plan and the package file lists (`../005-plan-many-questions/plan-questions.md`). Verify: the merged copies name the same fields and the same refusal words. Evidence: needs-you.ts:800 and answer.ts:745 and person-verbs.ts:490 name the same fields and refusal words in the merged tree.
- [x] T002 Record the operator choices of phase 005 in the work orders (`../005-plan-many-questions/decision-record.md`). Verify: cap 8 and descriptions and tabs and footer stand in every package order. Evidence: every package order names `plan-questions.md` as binding with the choices at its end, where the cap of 8, the tabs, the footer and the descriptions stand.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 [P] Build package P1 for the stored contract (`runtime/lib/needs-you.ts`, `runtime/lib/question-kind.ts`). Verify: `rg -n 'questionsOf|answersOf|batchSecretTexts' runtime/lib/needs-you.ts` prints the three helpers. Evidence: rg prints questionsOf at needs-you.ts:800 and answersOf at 822 and batchSecretTexts at 884.
- [x] T004 [P] Build package P3 for answering and resume (`runtime/lib/answer.ts`, `runtime/lib/standing-permission.ts`). Verify: `rg -n 'batch-needs-answers|answers-need-batch' runtime/lib/answer.ts` prints both refusal words. Evidence: rg prints answers-need-batch at answer.ts:744 and batch-needs-answers at 745.
- [x] T005 [P] Build package P4 for payload and CLI bridge (`runtime/lib/question-facts.ts`, `runtime/lib/timeline.ts`, `.skilled/bin/bots.cjs`). Verify: `rg -n -- '--answers' .skilled/bin/bots.cjs` prints the option on the answer verb. Evidence: rg prints the answer verb usage with --answers at bots.cjs:175 and the parser refusal at 1213.
- [x] T006 [P] Build package P5 for the app model and card state (`runtime/bots-tui/src/model.rs`, `runtime/bots-tui/src/state/card.rs`, `runtime/bots-tui/src/state/overlay.rs`). Verify: `rg -n 'questions' runtime/bots-tui/src/model.rs` prints the payload list field. Evidence: rg prints the payload list field questions at model.rs:291.
- [x] T007 [P] Build package P6 for drawing and keys and update wiring (`runtime/bots-tui/src/layout/overlay/question_screen.rs`, `runtime/bots-tui/src/keys/overlay.rs`, `runtime/bots-tui/src/update/overlay.rs`). Verify: `rg -n 'Submit' runtime/bots-tui/src/layout/overlay/question_screen.rs` prints the review tab. Evidence: rg prints Submit answers on the review tab at question_screen.rs:202.
- [x] T008 [P] Build package P7 for channel degradation (`runtime/lib/delivery.ts`, `runtime/lib/channel-terminal.ts`, `runtime/lib/channel-approval.ts`, `runtime/lib/request-drain.ts`). Verify: `rg -n 'batchSecretTexts' runtime/lib/delivery.ts runtime/lib/request-drain.ts` prints one helper call in each file. Evidence: rg prints a batchSecretTexts call in delivery.ts:559 and in request-drain.ts:366.
- [x] T009 [P] Build package P9 for factory tickets (`runtime/factory/feeder.ts`, `runtime/factory/person-verbs.ts`, `runtime/factory/publisher.ts`, `runtime/scripts/factory.cjs`). Verify: `rg -n -- '--answers' runtime/scripts/factory.cjs` prints the factory answer form. Evidence: factory.cjs:53 prints the `--answers` form in `scripts/`, where the file lives.
- [x] T010 Build package P2 for protocol and parking on the frozen shape (`runtime/lib/dispatch.ts`, `runtime/lib/runner.ts`). Verify: `rg -n 'parseDecision' runtime/lib/dispatch.ts` prints the plural parser beside the singular wrapper. Evidence: rg prints parseDecisionMarker at dispatch.ts:1206 and parseDecisionMarkers at 1275.
- [x] T011 Land the copies in dependency order with P2 after P7 and P9 (`runtime/lib/runner.ts`). Verify: `git log --oneline -1` prints the protocol landing last among the package landings. Evidence: the packages were merged in one copy and landed together as commit 38e579d8ded. No reader could come after the protocol, so the order of the plan had nothing left to protect.
- [x] T012 Build package P8 for the docs (`runtime/lib/README.md`, `runtime/tests/README.md`). Verify: `rg -n 'NEEDS-DECISION' runtime/lib/README.md` prints the marker block wording. Evidence: the search prints the passage at `runtime/lib/README.md:17`. It names the back to back shape, the one write of all answers and the cap of 8.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T013 Run the type check on the merged tree (`.skilled/skills/system-skilled-bots/runtime`). Verify: `npm run typecheck` prints no error. Evidence: Bots-runtime-vitest-suites--ubuntu-latest--1-.log:325 runs the typecheck with no error line before the next step at 333.
- [x] T014 Run the one test batch at the end on the merged tree (`.skilled/skills/system-skilled-bots/runtime`). Verify: `npx vitest run tests/dispatch.vitest.ts tests/needs-you.vitest.ts tests/answer.vitest.ts tests/payload-contract.vitest.ts` prints no failed test. Evidence: dispatch passed in Bots-runtime-vitest-suites--macos-latest--1-.log:368 and needs-you passed in Bots-runtime-vitest-suites--ubuntu-latest--3-.log:350 and answer passed in Bots-runtime-vitest-suites--ubuntu-latest--2-.log:743 and payload-contract passed in Bots-runtime-vitest-suites--ubuntu-latest--3-.log:1284.
- [x] T015 Run the app tests in the same batch (`runtime/bots-tui`). Verify: `cargo test` prints no failed test. Evidence: Bots-terminal-screen-crate.log:2472 shows the batch screen test passed and its test result lines show 0 failed.
- [x] T016 Check the single question regression (`.skilled/skills/system-skilled-bots/runtime/tests/`). Verify: the batch run shows every single question case with its old assertion. Evidence: needs-you.vitest.ts:779 pins the single prompt byte-identical and Bots-runtime-vitest-suites--macos-latest--1-.log:368 shows dispatch with 89 tests and none skipped.
- [x] T017 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line stands in this file.
- [x] No `[B]` blocked tasks remaining Evidence: rg prints no blocked task line in tasks.md outside the notation row at line 24.
- [x] Manual verification passed Evidence: the lead drew the tab screen and its review once on 2026-12-27 and read it, `scratch/batch-screen.txt`.
- [x] One parked item holds up to 8 questions in the app with one reviewed submit Evidence: runner.vitest.ts:849 parks two blocks and question_screen_frames.rs:1770 shows eight tabs and answer_flow/batch.rs:93 sends once from the review.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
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
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] The operator approved the build of this phase on 2026-12-26 Evidence: decision-record.md:106 records the Build both answer and goal.md:81 repeats the approval.
- [x] CHK-002 [P0] The frozen shape of the plan stands in every copy before code starts Evidence: `plan-questions.md` was the same file in all eleven copies, checked by its sum. It was placed at 19:13:55 on 2026-12-26 and the first builder started after 19:16:41.
- [x] CHK-003 [P1] The current bots work has landed before the merge starts Evidence: every landing of the hosting packet was verified by 13:49 on 2026-12-26 in `loop-state.jsonl` and the merge landed at 22:04 as commit 38e579d8ded.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `npm run typecheck` exits 0 in the runtime Evidence: Bots-runtime-vitest-suites--ubuntu-latest--1-.log:325 runs the typecheck with no error line before the next step at 333.
- [x] CHK-011 [P1] Comments say why with no packet or phase or task number Evidence: a search of the lines this build added finds no packet, phase or task number in a comment and the comment check of the commit passed.
- [x] CHK-012 [P1] Every refusal has a named reason and a next step Evidence: The refusals this phase added name a reason and a next step. Older ones that name only the reason are not part of it: `answer-not-approver`, `grant-terminal-only`, `item-unknown` and `--as needs a tty`.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence Evidence: all rows are Met.
- [x] CHK-021 [P0] The one batch run passes with no test run inside a package copy Evidence: the logs of the six package builders hold no test run and GitHub run 52014112671 on commit dd2a3cf713b passed the whole suite.
- [x] CHK-022 [P1] The edge cases of `spec.md` have a test Evidence: dispatch.vitest.ts:453 covers the empty question, runner.vitest.ts:947 and :970 cover eight and nine blocks and dispatch.vitest.ts:482 covers prose between blocks. tests/runner.vitest.ts, tests/dispatch.vitest.ts and tests/answer.vitest.ts pass with 343 tests on 2026-12-27.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-025 [P1] The stage one approval ban holds for a block with args and for a no args action named block Evidence: runner.vitest.ts:981 refuses a batch with a valid approval that carries args and runner.vitest.ts:993 refuses one that names an action without args. tests/runner.vitest.ts, tests/dispatch.vitest.ts and tests/answer.vitest.ts pass with 343 tests on 2026-12-27.
- [x] CHK-026 [P1] No partial batch parks and no partial answer writes Evidence: runner.vitest.ts:921 asserts an empty needs-you folder and answer.vitest.ts:2185 asserts no stored answer after a shape refusal.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] A secret in any question or option or note or split over two parts is refused Evidence: answer.vitest.ts:2102 and runner.vitest.ts:962 and delivery.vitest.ts:871 refuse secrets in batch parts.
- [x] CHK-031 [P0] No refusal names a secret value Evidence: answer.ts:829 names only the secret kind and key name in its refusal detail.
- [x] CHK-032 [P1] A legacy item reads through the derived views with no file rewrite Evidence: needs-you.vitest.ts:647 derives a legacy question and 695 writes no derived lists on a legacy answer.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The guides describe the marker blocks and the review submit and the channel limits as built Evidence: USER-GUIDE.md:789 describes the blocks and 791 describes the Submit tab and 801 describes the channel limits.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Each file stands in exactly one main stage package of the plan Evidence: a count over the package table of the plan finds 60 files and none in two packages.
- [x] CHK-051 [P1] No copy folder or temp folder of a package is left in the tree Evidence: the phase scratch folder holds only .gitkeep and git status --short printed nothing.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 7/7 |
| P1 Items | 10 | 10/10 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-27
<!-- /ANCHOR:summary -->
