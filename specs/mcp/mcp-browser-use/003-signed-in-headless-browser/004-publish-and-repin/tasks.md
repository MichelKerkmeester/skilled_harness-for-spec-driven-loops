---
title: "Tasks: Phase 4: publish-and-repin"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "publish and repin tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: publish-and-repin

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

`H` below is `.skilled/skills/mcp-browser-use`. `PO` is `AI Systems/Product Owner` in the AI Systems repository.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup
<!-- FILL: Replace the sample tasks with the real setup steps. Each task names a file and a verify command. GOOD: T001 Confirm `logs/archive/` holds 10 archives. Verify: `ls logs/archive | wc -l` prints 10. WEAK: T001 Set up the project. -->

- [x] T001 Record the current vendor pins (`PO/vendor.json`). Verify: the pin listing prints `9e09abb1e48` for `mcp-browser-use` and `2de4609dd31` for `mcp-code-mode`. Evidence: the measured-behavior block in `spec.md`.
- [ ] T002 Check the scratch clone diff before staging (scratch clone root). Verify: `git status --short` lists only the files of phases 1 to 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation
<!-- FILL: Write one implementation task per file change. Add a `Verify:` line with the command and its expected output. GOOD: T002 Add the `--keep <n>` branch. Verify: `--keep 3` leaves 3 archives. WEAK: T002 Implement the feature. -->

- [ ] T003 Commit the change in the scratch clone (scratch clone root). Verify: `git log -1 --format=%B` shows a body and a `Spec:` trailer.
- [ ] T004 Push `publish` to Skilled main after the operator's yes (scratch clone root). Verify: `git ls-remote <skilled remote> main` prints the new hash.
- [ ] T005 Add `chrome_devtools_headless` (`.utcp_config.json` in AI Systems). Verify: `jq -r '.manual_call_templates[].name' .utcp_config.json | rg -c chrome_devtools_headless` prints 1.
- [ ] T006 Re-pin both packages (`PO/vendor.json`). Verify: `vendor-sync.py status --local` reports both matching and the pins equal the pushed hash.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification
<!-- FILL: Write one verification task per requirement. Each one runs a command. GOOD: T003 Run both invocations. Verify: `ls logs/archive | wc -l` prints 3 and 10. WEAK: T003 Test everything. -->

- [ ] T007 Run the Product Owner gates (`PO/benchmark/gates/run_gates.sh`). Verify: it exits 0.
- [ ] T008 Commit and push the Product Owner repository and Barter after the operator's yes (`PO`). Verify: `git status --short` lists none of the staged paths and each remote prints the new hash.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria
<!-- FILL: Keep the three completion lines and add the one artifact that proves the phase is done. GOOD: `--keep 3` leaves 3 archives and the suite passes. WEAK: Work is complete. -->

- [ ] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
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
- [x] CHK-002 [P0] Technical approach defined in plan.md Evidence: `plan.md` names each command.
- [x] CHK-003 [P1] Phases 1 to 3 pass strict validation Evidence: each printed `RESULT: PASSED`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality
<!-- FILL: Write one check per file rule. A command must answer it. GOOD: CHK-010 [P0] `bash -n scripts/rotate-logs.sh` exits 0. WEAK: Code is clean. -->

- [ ] CHK-010 [P0] The Product Owner gates pass
- [ ] CHK-011 [P0] Vendor status reports both packages matching
- [ ] CHK-012 [P1] Each commit has a body and a `Spec:` trailer
- [ ] CHK-013 [P1] Only the named paths are staged
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist
<!-- FILL: Write one check per acceptance criterion. GOOD: CHK-020 [P0] `--keep 3` leaves 3 archives. WEAK: Tests pass. -->

- [ ] CHK-020 [P0] All acceptance criteria met
- [ ] CHK-021 [P0] Skilled main carries the commit
- [ ] CHK-022 [P1] The vendored SKILL.md versions read 1.2.2.0 and 1.0.21.0
- [ ] CHK-023 [P1] The AI Systems config lists the headless manual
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

- [ ] CHK-030 [P0] No commit carries a secret or a cookie
- [ ] CHK-031 [P0] Each push waited for the operator's yes
- [x] CHK-032 [P1] The headless profile folders stay outside every repository Evidence: they live under `~/.local/state/skilled/headless-browser`.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation
<!-- FILL: Write one check per document that must agree. GOOD: CHK-040 [P1] `spec.md` and `tasks.md` both name `--keep <n>`. WEAK: Docs are updated. -->

- [ ] CHK-040 [P1] Spec/plan/tasks synchronized
- [ ] CHK-041 [P1] The implementation summary names the pushed hashes
- [ ] CHK-042 [P2] `SYNC.md` records whether the Claude Project needs a change
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization
<!-- FILL: Write one check per file location rule. GOOD: CHK-050 [P1] Test copies live under `scratch/test/`. WEAK: Files are organized. -->

- [x] CHK-050 [P1] Temp files in scratch/ only Evidence: no temp file is written for this phase.
- [ ] CHK-051 [P1] scratch/ cleaned before completion
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary
<!-- FILL: Count the boxes by priority and write the three totals. GOOD: P0 12, P1 13, P2 1. WEAK: Most items done. -->

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 2/8 |
| P1 Items | 10 | 3/10 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->

---



