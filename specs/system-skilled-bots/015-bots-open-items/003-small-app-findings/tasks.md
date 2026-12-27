---
title: "Tasks: Small app findings"
description: "The ordered tasks of the phase small app findings, each with the check that proves it."
trigger_phrases:
  - "small app findings tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Small app findings

<!-- SPECKIT_LEVEL: 1 -->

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

- [x] T001 Write one test per finding (`.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/small_findings.rs`). Verify: the report says red or green for each. Evidence: `implementation-summary.md` lines 52 to 59 give one row per finding as red or green and `small_findings.rs` lines 53 to 279 hold the six tests.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Repair each red finding (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/`). Verify: its test passes. Evidence: `Bots-terminal-screen-crate.log` lines 2638 to 2643 show the five repaired tests passing and the edit test passing at line 2639.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T003 Run the suite of the app (`.skilled/skills/system-skilled-bots/runtime/bots-tui`). Verify: `.skilled/bin/heavy-run run -- cargo test` prints no failed test. Evidence: `Bots-terminal-screen-crate.log` line 489 shows the cargo test command and its result lines sum to 2000 passed with 0 failed.
- [x] T004 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line stands in this file.
- [x] No `[B]` blocked tasks remaining. Evidence: `tasks.md` lines 34 to 51 show T001 to T004 with no B mark on a task line.
- [x] Manual verification passed Evidence: the six tests were run by hand on the old source and on the new one, 3 failed on the old source (`scratch/red-run.txt`) and none on the new one.
- [x] Each of the six findings has a test that passes, and the report says which ones still happened. Evidence: `implementation-summary.md` lines 52 to 59 name each finding as still happened or already gone and `Bots-terminal-screen-crate.log` lines 2638 to 2645 show six passed with 0 failed.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
