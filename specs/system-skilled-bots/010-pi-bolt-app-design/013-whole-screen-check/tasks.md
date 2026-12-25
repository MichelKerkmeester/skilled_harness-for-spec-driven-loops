---
title: "Tasks: Phase 13: whole-screen-check"
description: "The ordered tasks of phase 13 with a check for each."
trigger_phrases:
  - "whole screen check tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 13: whole-screen-check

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

- [x] T001 Record how many tests pass today in both suites (`implementation-summary.md`). Verify: `cargo test` and `npx vitest run` exit 0 and both numbers stand in the file. Evidence: app 1,920 and runtime 6,115 passed, 0 failed in both.
- [x] T002 Read the files `spec.md` names and the review points of this phase (`spec.md`). Verify: `rg -n 'Files to Change' spec.md` prints one line and every path in the table exists or is marked Create. Evidence: the files of the table exist.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Write the list of states (`pictures/index.md`). Verify: each of the five groups has rows. Evidence: 36 states in five groups.
- [x] T004 Take the pictures and make the sheets (`pictures/`). Verify: the count equals the list. Evidence: 72 pictures and 41 compare sheets.
- [x] T005 Test the five hard cases (`.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/answer_flow.rs`). Verify: `cargo test` passes. Evidence: the tests of all five cases stood there already and pass. `acceptance-criteria.md` names them.
- [x] T006 Run the review and fix what it finds (`review.md`). Verify: the last round has no open P0 or P1. Evidence: three rounds, the last with P0 0 and P1 0.
- [x] T007 Bring the documents in line (`.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md`). Verify: the key test passes. Evidence: the key test passes, and every changed document was read against the code.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run both suites from the final state (`.skilled/skills/system-skilled-bots/runtime`). Verify: no failed test, with the difference to T001 written down. Evidence: Runtime: 6,119 passed against 6,115, 0 failed, 11 skipped in both. App: 1,956 passed against 1,920, 0 failed, 2 ignored.
- [x] T009 Look at the page in the running app at both sizes (`implementation-summary.md`). Verify: the file says what was seen at 120 by 40 and at 80 by 24. Evidence: At 120 by 40 the page has air between its parts, and a question stands under the talk with its command, its options and its keys in sight. At 80 by 24 the same parts stand with fewer blank rows, the talk above a question is cut under a marker that counts the hidden lines, and no option and no key is lost.
- [x] T010 Fill every row of the criteria with what was observed (`acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' acceptance-criteria.md` prints nothing. Evidence: 6 of 6 `Met`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] `specs/system-skilled-bots/010-pi-bolt-app-design/013-whole-screen-check/pictures` holds one PNG per state at 120 by 40 and at 80 by 24. Evidence: 72 files, 36 at each size.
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

- [x] CHK-010 [P0] `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` exit 0. Evidence: both exit 0 on commit `42f8254de55`.
- [x] CHK-011 [P0] No comment names a packet, a phase, a task or a finding. Evidence: a search of the added comment lines finds none.
- [x] CHK-012 [P0] `npm run -s typecheck` in the runtime exits 0. Evidence: exits 0.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence. Evidence: 6 of 6 `Met`.
- [x] CHK-021 [P0] Both suites ran again from the final state and the difference to the start is written down. Evidence: the numbers stand at T008.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret and no personal data stands in a test, a fixture or a picture. Evidence: the values and bots are invented, and `review.md` says so for the pictures.
- [x] CHK-031 [P0] The hold-back test and the card tests that refuse a yes still pass. Evidence: both suites pass, those tests among them.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] README, design document and terminal reference match what this phase changed. Evidence: README, design document, terminal reference, user guide, architecture and test scenarios describe it.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files stand in the session scratch folder only. Evidence: logs stood in the scratch and state folders. The capture scripts stay in `scratch/harness`, since the next change of the page needs them.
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
