---
title: "Tasks: Phase 7: safe-answers-and-small-fixes"
description: "The ordered tasks of phase 7 with a check for each."
trigger_phrases:
  - "safe answers and small fixes tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 7: safe-answers-and-small-fixes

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

- [x] T001 Record how many tests pass today in both suites (`implementation-summary.md`). Verify: `cargo test` and `npx vitest run` exit 0 and both numbers stand in the file. Evidence: both suites passed before the first change, runtime 6,105 and app 1,662.
- [x] T002 Read the files `spec.md` names and the review points of this phase (`spec.md`). Verify: `rg -n 'Files to Change' spec.md` prints one line and every path in the table exists or is marked Create. Evidence: the files were read before the briefs were written.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the wait to the send step of a card (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs`). Verify: the two tests with a fixed clock pass. Evidence: the wait stands in `src/app.rs`, because only the loop knows when a frame reached the terminal. Its tests pass.
- [x] T004 Warn about a short value when it is stored (`.skilled/skills/system-skilled-bots/runtime/lib/secrets.ts`). Verify: the test with 7 and 8 characters passes. Evidence: the test with 7 and 8 characters passes.
- [x] T005 Write the note in a run (`.skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts`). Verify: the steps file of the test holds one note. Evidence: the run writes one note with the name.
- [x] T006 Skip rows without words when scrolling (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/live.rs`). Verify: the scroll test passes. Evidence: both scroll tests pass.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Run both suites from the final state (`.skilled/skills/system-skilled-bots/runtime`). Verify: no failed test, with the difference to T001 written down. Evidence: Runtime: 6,108 passed against 6,105, 0 failed, 11 skipped in both. App: 1,670 passed against 1,662, 0 failed, 2 ignored.
- [x] T008 Look at the page in the running app at both sizes (`implementation-summary.md`). Verify: the file says what was seen at 120 by 40 and at 80 by 24. Evidence: Enter was held on a permission and a question at both sizes and sent nothing.
- [x] T009 Fill every row of the criteria with what was observed (`acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' acceptance-criteria.md` prints nothing. Evidence: 6 of 6 `Met`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] A test presses Enter every 30 ms for 2 seconds on a drawn send line and no answer is sent.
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

- [x] CHK-010 [P0] `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` exit 0. Evidence: both exit 0 on commit `68ee255ff2d`.
- [x] CHK-011 [P0] No comment names a packet, a phase, a task or a finding. Evidence: a search of the added comment lines finds none.
- [x] CHK-012 [P0] `npm run -s typecheck` in the runtime exits 0. Evidence: exits 0.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence. Evidence: 6 of 6 `Met`.
- [x] CHK-021 [P0] Both suites ran again from the final state and the difference to the start is written down. Evidence: the numbers stand at T007.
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

- [x] CHK-040 [P1] README, design document and terminal reference match what this phase changed. Evidence: the README of the app names the wait and the vault page names the warning. The design document holds no key times.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files stand in the session scratch folder only. Evidence: logs and pictures stood in the scratch folder, builds in the build folder of the external disk.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 3 | 3/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-24
<!-- /ANCHOR:summary -->
