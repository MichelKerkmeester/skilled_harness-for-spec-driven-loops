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

- [ ] T001 Record how many tests pass today in both suites (`implementation-summary.md`). Verify: `cargo test` and `npx vitest run` exit 0 and both numbers stand in the file.
- [ ] T002 Read the files `spec.md` names and the review points of this phase (`spec.md`). Verify: `rg -n 'Files to Change' spec.md` prints one line and every path in the table exists or is marked Create.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Write the four review faults as failing tests (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs`). Verify: the tests fail for the reason they name.
- [ ] T004 Make a digit on the send line choose (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs`). Verify: the test for option 2 passes.
- [ ] T005 Draw the question in place of the input (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay/card.rs`). Verify: the approved frames match.
- [ ] T006 Draw the permission with its fixed rows (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay/card.rs`). Verify: the frame at 80 by 24 holds all four facts.
- [ ] T007 Fold and bring back (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs`). Verify: the fold test passes.
- [ ] T008 Add the notice of the question plugin (`.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md`). Verify: `rg -n ask-user-question` finds it.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T009 Run both suites from the final state (`.skilled/skills/system-skilled-bots/runtime`). Verify: no failed test, with the difference to T001 written down.
- [ ] T010 Look at the page in the running app at both sizes (`implementation-summary.md`). Verify: the file says what was seen at 120 by 40 and at 80 by 24.
- [ ] T011 Fill every row of the criteria with what was observed (`acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' acceptance-criteria.md` prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The card tests that refuse a yes for a cut, masked, expired or changed command pass with their assertions unchanged.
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

- [ ] CHK-010 [P0] `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` exit 0
- [ ] CHK-011 [P0] No comment names a packet, a phase, a task or a finding
- [ ] CHK-012 [P0] `npm run -s typecheck` in the runtime exits 0
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence
- [ ] CHK-021 [P0] Both suites ran again from the final state and the difference to the start is written down
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No secret and no personal data stands in a test, a fixture or a picture
- [ ] CHK-031 [P0] The hold-back test and the card tests that refuse a yes still pass
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] README, design document and terminal reference match what this phase changed
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temporary files stand in the session scratch folder only
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 2/9 |
| P1 Items | 3 | 1/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not verified, the phase is not built
<!-- /ANCHOR:summary -->
