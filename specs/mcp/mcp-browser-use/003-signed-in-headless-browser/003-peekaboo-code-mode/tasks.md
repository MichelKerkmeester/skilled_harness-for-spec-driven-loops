---
title: "Tasks: Phase 3: peekaboo-code-mode"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "peekaboo code mode tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: peekaboo-code-mode

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation
<!-- FILL: Keep the prefix table and add the two shell variables this task list uses. GOOD: `R` is `scripts/rotate-logs.sh`. `A` is `logs/archive/`. WEAK: Variables are defined below. -->

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`H` below is `.skilled/skills/mcp-browser-use`. `HP` is `H/shared/scripts/headless-profile.sh`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup
<!-- FILL: Replace the sample tasks with the real setup steps. Each task names a file and a verify command. GOOD: T001 Confirm `logs/archive/` holds 10 archives. Verify: `ls logs/archive | wc -l` prints 10. WEAK: T001 Set up the project. -->

- [x] T001 Record the HEAD manual count (`.utcp_config.json`). Verify: `git show HEAD:.utcp_config.json | jq '.manual_call_templates | length'` prints 14. Evidence: it printed 14.
- [x] T002 Record the doctor baseline (`.skilled/commands/doctor/scripts/mcp-doctor.sh`). Verify: `git show HEAD:<file> | rg -c peekaboo` prints nothing. Evidence: it exited 1.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation
<!-- FILL: Write one implementation task per file change. Add a `Verify:` line with the command and its expected output. GOOD: T002 Add the `--keep <n>` branch. Verify: `--keep 3` leaves 3 archives. WEAK: T002 Implement the feature. -->

- [x] T003 Insert the two manuals (`.utcp_config.json`). Verify: `jq '.manual_call_templates | length'` prints 16. Evidence: it printed 16, and both names are present. The diff adds 36 lines and removes none.
- [x] T004 Add the Peekaboo section (`.skilled/skills/mcp-code-mode/INSTALL-GUIDE.md`). Verify: `rg -c 'Screen Recording|permissions --no-remote'` prints 2 or more. Evidence: both are present, and the file is at 1.0.5.0.
- [x] T005 List sixteen manuals (`.skilled/skills/mcp-code-mode/references/tool-catalog.md`). Verify: `rg -n sixteen` prints line 62. Evidence: line 62 reads that the config contains sixteen manual names.
- [x] T006 Add `diagnose_peekaboo` and call it (`.skilled/commands/doctor/scripts/mcp-doctor.sh`). Verify: `rg -c diagnose_peekaboo` prints 2. Evidence: the function and its call are both present.
- [x] T007 Raise both versions and write both changelog entries (`.skilled/skills/mcp-code-mode/changelog/v1.0.21.0.md`). Verify: `check_changelog_shape.py` prints PASS for both. Evidence: both printed PASS. `mcp-code-mode` reads 1.0.21.0 and `system-skilled-doctor` reads 2.0.2.0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification
<!-- FILL: Write one verification task per requirement. Each one runs a command. GOOD: T003 Run both invocations. Verify: `ls logs/archive | wc -l` prints 3 and 10. WEAK: T003 Test everything. -->

- [x] T008 Lint the doctor script (`.skilled/commands/doctor/scripts/mcp-doctor.sh`). Verify: `shellcheck -x` exits 0. Evidence: it exited 0. Plain `shellcheck` prints only the existing SC1091 info about the sourced library.
- [x] T009 Run the doctor suites (`.skilled/commands/doctor/scripts/tests/mcp-doctor.test.sh`). Verify: it prints `21 passed, 0 failed` and the contract test reports `fail 0`. Evidence: `Results: 21 passed, 0 failed`, and the contract test printed `pass 2`, `fail 0`.
- [x] T010 Run the doctor live (`.skilled/commands/doctor/scripts/mcp-doctor.sh`). Verify: it prints `[PASS] peekaboo manual registered`. Evidence: it printed that line and the permission step.
- [x] T011 Validate the two SKILL.md files and the INSTALL-GUIDE (`.skilled/skills/mcp-code-mode/SKILL.md`). Verify: `validate_document.py --blocking-only` prints `Total issues: 0`. Evidence: each printed 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria
<!-- FILL: Keep the three completion lines and add the one artifact that proves the phase is done. GOOD: `--keep 3` leaves 3 archives and the suite passes. WEAK: Work is complete. -->

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the live doctor run printed the Peekaboo row
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References
<!-- FILL: Name the spec and plan files. Add the decision record when the packet has one. GOOD: Specification: `spec.md`. Plan: `plan.md`. WEAK: See the other docs. -->

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist
<!-- FILL: Fill each checklist section below. GOOD: Each CHK line names the command that answers it. WEAK: The checklist is done. -->

<!-- ANCHOR:protocol -->
## Verification Protocol
<!-- FILL: Keep the three rows and add the rule this packet uses for a blocked task. GOOD: P0 blocks close. P1 needs a recorded reason. WEAK: Follow the priorities. -->

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A `[B]` task blocks close until the operator answers the question it names.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation
<!-- FILL: Write one check per setup fact, each with a command. GOOD: CHK-001 [P0] The start commit is in `goal.md` section 4. WEAK: Setup is ready. -->

- [x] CHK-001 [P0] Requirements documented in spec.md Evidence: `spec.md` holds six requirements.
- [x] CHK-002 [P0] Technical approach defined in plan.md Evidence: `plan.md` names the function, the entries and the suites.
- [x] CHK-003 [P1] Phase 2 is Complete Evidence: its acceptance rows are all Met.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality
<!-- FILL: Write one check per file rule. A command must answer it. GOOD: CHK-010 [P0] `bash -n scripts/rotate-logs.sh` exits 0. WEAK: Code is clean. -->

- [x] CHK-010 [P0] `shellcheck -x` exits 0 on the doctor script Evidence: T008.
- [x] CHK-011 [P0] Both doctor suites pass Evidence: T009.
- [x] CHK-012 [P1] A missing manual never warns Evidence: the SKIP branch calls `record_skip`, and the function holds no `record_warn`.
- [x] CHK-013 [P1] The function follows the doctor's `diagnose_*` pattern Evidence: it sits beside `diagnose_code_mode` and logs through `_log`.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist
<!-- FILL: Write one check per acceptance criterion. GOOD: CHK-020 [P0] `--keep 3` leaves 3 archives. WEAK: Tests pass. -->

- [x] CHK-020 [P0] All acceptance criteria met Evidence: every row in `acceptance-criteria.md` is Met.
- [x] CHK-021 [P0] The live doctor run prints PASS Evidence: T010.
- [x] CHK-022 [P1] The manual count is 16 Evidence: T003.
- [x] CHK-023 [P1] Each changelog passes Evidence: T007.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS
<!-- FILL: Write this section when the packet fixes a reported finding. Delete it otherwise. GOOD: CHK-FIX-001 [P0] Every finding names one class. WEAK: All findings handled. -->

N/A: this phase fixes no reported finding, so no fix class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security
<!-- FILL: Write one check per security surface. Write `N/A` with a reason when none applies. GOOD: CHK-030 [P0] `scripts/rotate-logs.sh` reads no credential. WEAK: Security is fine. -->

- [x] CHK-030 [P0] Neither manual carries a credential Evidence: both `env` blocks are `{}`.
- [x] CHK-031 [P0] The doctor row reads and never writes Evidence: it only parses `.utcp_config.json`.
- [x] CHK-032 [P1] Permissions stay the user's to grant Evidence: the row and the INSTALL-GUIDE tell the user to grant them.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation
<!-- FILL: Write one check per document that must agree. GOOD: CHK-040 [P1] `spec.md` and `tasks.md` both name `--keep <n>`. WEAK: Docs are updated. -->

- [x] CHK-040 [P1] Spec/plan/tasks synchronized Evidence: all three name the same eight files.
- [x] CHK-041 [P1] The doctor comment states why a missing manual is a skip Evidence: the comment above `diagnose_peekaboo` says a warning would change the exit code on every Mac.
- [x] CHK-042 [P2] The tool catalog lists the new manuals Evidence: T005.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization
<!-- FILL: Write one check per file location rule. GOOD: CHK-050 [P1] Test copies live under `scratch/test/`. WEAK: Files are organized. -->

- [x] CHK-050 [P1] Temp files in scratch/ only Evidence: no temp file was written for this phase.
- [x] CHK-051 [P1] scratch/ cleaned before completion Evidence: this phase's `scratch/` holds nothing.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary
<!-- FILL: Count the boxes by priority and write the three totals. GOOD: P0 12, P1 13, P2 1. WEAK: Most items done. -->

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->

---



