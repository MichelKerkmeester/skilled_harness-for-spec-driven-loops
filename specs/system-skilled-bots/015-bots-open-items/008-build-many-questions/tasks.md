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

- [ ] T001 Freeze the batch shape from the plan and the package file lists (`../005-plan-many-questions/plan-questions.md`). Verify: the merged copies name the same fields and the same refusal words.
- [ ] T002 Record the operator choices of phase 005 in the work orders (`../005-plan-many-questions/decision-record.md`). Verify: cap 8 and descriptions and tabs and footer stand in every package order.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 [P] Build package P1 for the stored contract (`runtime/lib/needs-you.ts`, `runtime/lib/question-kind.ts`). Verify: `rg -n 'questionsOf|answersOf|batchSecretTexts' runtime/lib/needs-you.ts` prints the three helpers.
- [ ] T004 [P] Build package P3 for answering and resume (`runtime/lib/answer.ts`, `runtime/lib/standing-permission.ts`). Verify: `rg -n 'batch-needs-answers|answers-need-batch' runtime/lib/answer.ts` prints both refusal words.
- [ ] T005 [P] Build package P4 for payload and CLI bridge (`runtime/lib/question-facts.ts`, `runtime/lib/timeline.ts`, `.skilled/bin/bots.cjs`). Verify: `rg -n -- '--answers' .skilled/bin/bots.cjs` prints the option on the answer verb.
- [ ] T006 [P] Build package P5 for the app model and card state (`runtime/bots-tui/src/model.rs`, `runtime/bots-tui/src/state/card.rs`, `runtime/bots-tui/src/state/overlay.rs`). Verify: `rg -n 'questions' runtime/bots-tui/src/model.rs` prints the payload list field.
- [ ] T007 [P] Build package P6 for drawing and keys and update wiring (`runtime/bots-tui/src/layout/overlay/question_screen.rs`, `runtime/bots-tui/src/keys/overlay.rs`, `runtime/bots-tui/src/update/overlay.rs`). Verify: `rg -n 'Submit' runtime/bots-tui/src/layout/overlay/question_screen.rs` prints the review tab.
- [ ] T008 [P] Build package P7 for channel degradation (`runtime/lib/delivery.ts`, `runtime/lib/channel-terminal.ts`, `runtime/lib/channel-approval.ts`, `runtime/lib/request-drain.ts`). Verify: `rg -n 'batchSecretTexts' runtime/lib/delivery.ts runtime/lib/request-drain.ts` prints one helper call in each file.
- [ ] T009 [P] Build package P9 for factory tickets (`runtime/factory/feeder.ts`, `runtime/factory/person-verbs.ts`, `runtime/factory/publisher.ts`, `runtime/scripts/factory.cjs`). Verify: `rg -n -- '--answers' runtime/scripts/factory.cjs` prints the factory answer form.
- [ ] T010 Build package P2 for protocol and parking on the frozen shape (`runtime/lib/dispatch.ts`, `runtime/lib/runner.ts`). Verify: `rg -n 'parseDecision' runtime/lib/dispatch.ts` prints the plural parser beside the singular wrapper.
- [ ] T011 Land the copies in dependency order with P2 after P7 and P9 (`runtime/lib/runner.ts`). Verify: `git log --oneline -1` prints the protocol landing last among the package landings.
- [ ] T012 Build package P8 for the docs (`runtime/lib/README.md`, `runtime/tests/README.md`). Verify: `rg -n 'NEEDS-DECISION' runtime/lib/README.md` prints the marker block wording.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T013 Run the type check on the merged tree (`.skilled/skills/system-skilled-bots/runtime`). Verify: `npm run typecheck` prints no error.
- [ ] T014 Run the one test batch at the end on the merged tree (`.skilled/skills/system-skilled-bots/runtime`). Verify: `npx vitest run tests/dispatch.vitest.ts tests/needs-you.vitest.ts tests/answer.vitest.ts tests/payload-contract.vitest.ts` prints no failed test.
- [ ] T015 Run the app tests in the same batch (`runtime/bots-tui`). Verify: `cargo test` prints no failed test.
- [ ] T016 Check the single question regression (`.skilled/skills/system-skilled-bots/runtime/tests/`). Verify: the batch run shows every single question case with its old assertion.
- [ ] T017 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] One parked item holds up to 8 questions in the app with one reviewed submit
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

- [ ] CHK-001 [P0] The operator approved the build of this phase on 2026-12-26
- [ ] CHK-002 [P0] The frozen shape of the plan stands in every copy before code starts
- [ ] CHK-003 [P1] The current bots work has landed before the merge starts
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `npm run typecheck` exits 0 in the runtime
- [ ] CHK-011 [P1] Comments say why with no packet or phase or task number
- [ ] CHK-012 [P1] Every refusal has a named reason and a next step
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row in `acceptance-criteria.md` is `Met` with evidence
- [ ] CHK-021 [P0] The one batch run passes with no test run inside a package copy
- [ ] CHK-022 [P1] The edge cases of `spec.md` have a test
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-025 [P1] The stage one approval ban holds for a block with args and for a no args action named block
- [ ] CHK-026 [P1] No partial batch parks and no partial answer writes
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] A secret in any question or option or note or split over two parts is refused
- [ ] CHK-031 [P0] No refusal names a secret value
- [ ] CHK-032 [P1] A legacy item reads through the derived views with no file rewrite
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The guides describe the marker blocks and the review submit and the channel limits as built
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Each file stands in exactly one main stage package of the plan
- [ ] CHK-051 [P1] No copy folder or temp folder of a package is left in the tree
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 0/7 |
| P1 Items | 10 | 0/10 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not verified yet
<!-- /ANCHOR:summary -->
