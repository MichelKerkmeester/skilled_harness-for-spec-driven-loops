---
title: "Tasks: Phase 2: buttons-and-mouse"
description: "The ordered tasks of phase 2 with a check for each."
trigger_phrases:
  - "buttons and mouse tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: buttons-and-mouse

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|---|---|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Record the suite result of the unchanged code (`scratch/`). Verify: the log ends with one `test result` line per test file.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Send press, release and move as messages (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs`). Verify: the event tests pass.
- [ ] T003 Name the buttons and arm on press, act on release (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs`). Verify: a slide off a button leaves the state unchanged in its test.
- [ ] T004 Add the focus, the settle and the double click guard (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs`). Verify: each guard has a test that fails when the guard is taken out.
- [ ] T005 Draw answers, Send and Change as buttons and return their cells (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay/card.rs`). Verify: the card frame tests pass at every size.
- [ ] T006 Wire Send, Change and Take back (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs`). Verify: the two click test sends exactly one answer.
- [ ] T007 Light up footer hints and buttons (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs`). Verify: a moved pointer changes the drawn cells in its test.
- [ ] T008 Change the documents about a click (`.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md`). Verify: the search for `never sends` prints no line that denies the new rule.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T009 Run the whole suite, clippy and the format check (`.skilled/skills/system-skilled-bots/runtime/bots-tui`). Verify: all exit 0 and the test count is not below the baseline.
- [ ] T010 Send real mouse bytes to the app in tmux (`pictures/`). Verify: one click leaves the question open and the second one on Send answers it.
- [ ] T011 Look at the pictures at 120, 80 and 46 columns (`pictures/`). Verify: each look of a button can be told apart.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The pictures and the tmux session show an answer sent with two clicks
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: See `../001-research-pi-bolt-terminal-design/research/research.md`
- **Operator answers**: See `../decision-record.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|---|---|---|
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
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence
- [ ] CHK-021 [P0] The whole suite ran again from the final state and its delta against the baseline is written down
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No secret and no personal data stands in a test, a fixture or a picture
- [ ] CHK-031 [P0] No path sends an answer from one click
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] README, user guide, architecture and drawings describe the same two clicks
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
|---|---|---|
| P0 Items | 8 | 2/8 |
| P1 Items | 3 | 1/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-23
<!-- /ANCHOR:summary -->
