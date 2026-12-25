---
title: "Tasks: Phase 12: questions-and-approvals"
description: "The ordered tasks of phase 12 with a check for each."
trigger_phrases:
  - "questions and approvals tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 12: questions-and-approvals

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record how many tests pass today in both suites (`implementation-summary.md`). Verify: `cargo test` and `npx vitest run` exit 0 and both numbers stand in the file. Evidence: both suites passed at the close of phase 8, runtime 6,114 and app 1,786.
- [x] T002 Read the files `spec.md` names and the review points of this phase (`spec.md`). Verify: `rg -n 'Files to Change' spec.md` prints one line and every path in the table exists or is marked Create. Evidence: the files were read before the briefs were written.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Write the four review faults as failing tests (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs`). Verify: the tests fail for the reason they name. Evidence: the faults stand as tests in `src/state/card.rs` and `tests/answer_flow/`.
- [x] T004 Make a digit on the send line choose (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs`). Verify: the test for option 2 passes. Evidence: `a_digit_on_the_send_line_chooses_that_option` passes.
- [x] T005 Draw the question in place of the input (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay/card.rs`). Verify: the approved frames match. Evidence: `the_question_stands_where_the_input_was_with_the_conversation_above` passes at both sizes.
- [x] T006 Draw the permission with its fixed rows (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay/card.rs`). Verify: the frame at 80 by 24 holds all four facts. Evidence: `the_deny_editor_keeps_bot_question_command_and_deadline` passes at 80 by 24.
- [x] T007 Fold and bring back (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs`). Verify: the fold test passes. Evidence: `a_folded_card_waits_and_comes_back_with_its_words` and `ctrl_5_does_the_same` pass.
- [x] T008 Add the notice of the question plugin (`.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md`). Verify: `rg -n ask-user-question` finds it. Evidence: the notice stands there, and `tests/notices.rs` holds it.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run both suites from the final state (`.skilled/skills/system-skilled-bots/runtime`). Verify: no failed test, with the difference to T001 written down. Evidence: Runtime: 6,115 passed against 6,114, 0 failed, 11 skipped in both. App: 1,920 passed against 1,786, 0 failed, 2 ignored.
- [x] T010 Look at the page in the running app at both sizes (`implementation-summary.md`). Verify: the file says what was seen at 120 by 40 and at 80 by 24. Evidence: at 120 by 40 and at 80 by 24 a question and a permission stand where the input was, with the conversation above. Nothing is chosen when they open, a chosen answer stands on a send line, and a command with a hidden part says that a yes is not possible.
- [x] T011 Fill every row of the criteria with what was observed (`acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' acceptance-criteria.md` prints nothing. Evidence: 11 of 11 `Met`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The card tests that refuse a yes for a cut, masked, expired or changed command pass with their assertions unchanged. Evidence: the refusals in `src/state/card.rs` and `tests/card_frames.rs` pass, and a read of the changed tests found no check made weaker.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: See `../006-research-pi-chat-ux-parity/research/research.md`
- **Operator answers**: See `../decision-record.md`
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

- [x] CHK-001 [P0] Requirements documented in spec.md, section 4
- [x] CHK-002 [P0] Technical approach defined in plan.md, section 3
- [x] CHK-003 [P1] Dependencies named in plan.md, section 6
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` exit 0. Evidence: both exit 0 on commit `cd2add82e77`.
- [x] CHK-011 [P0] No comment names a packet, a phase, a task or a finding. Evidence: a search of the added comment lines finds none.
- [x] CHK-012 [P0] `npm run -s typecheck` in the runtime exits 0. Evidence: exits 0.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence. Evidence: 11 of 11 `Met`.
- [x] CHK-021 [P0] Both suites ran again from the final state and the difference to the start is written down. Evidence: the numbers stand at T009.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret and no personal data stands in a test, a fixture or a picture. Evidence: the values and bots are invented.
- [x] CHK-031 [P0] The hold-back test and the card tests that refuse a yes still pass. Evidence: both suites pass, those tests among them.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] README, design document and terminal reference match what this phase changed. Evidence: README, design document, terminal reference, user guide and the test scenarios describe it.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files stand in the session scratch folder only. Evidence: logs stood in the scratch and state folders, builds in the build folder of the external disk.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 3 | 3/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-25
<!-- /ANCHOR:summary -->
