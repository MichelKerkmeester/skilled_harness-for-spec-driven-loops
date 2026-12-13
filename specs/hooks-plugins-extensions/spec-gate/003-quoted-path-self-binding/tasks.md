---
title: "Tasks: Bind on the same turn only to a spec folder the prompt names alone and that exists"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "quoted path self binding tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Bind on the same turn only to a spec folder the prompt names alone and that exists

<!-- SPECKIT_LEVEL: 1 -->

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup
<!-- FILL: Replace the sample tasks with the real setup steps. Each task names a file and a verify command. GOOD: T001 Confirm `logs/archive/` holds 10 archives. Verify: `ls logs/archive | wc -l` prints 10. WEAK: T001 Set up the project. -->

- [x] T001 Trace the bogus binding to its source (session gate state). Verify: the state file mtime, 17:04:12 UTC, matches the transcript entry of the round 3 reviewer notification, the only text that quotes `specs/001-worktree-packet`. [EVIDENCE: state mtime and transcript timestamp, this session]
- [x] T002 Replay the notification on current main (`spec-gate-core.mjs`). Verify: a fresh session prints `satisfied` bound to `specs/001-worktree-packet`, while a session already bound by an answer keeps its binding. [EVIDENCE: temp-repo replay, this session]
- [x] T003 Capture the baseline (`spec-gate-core.test.mjs`). Verify: `node --test` reports 154 tests, 151 pass, 0 fail, 3 skipped. [EVIDENCE: baseline run, exit 0]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation
<!-- FILL: Write one implementation task per file change. Add a `Verify:` line with the command and its expected output. GOOD: T002 Add the `--keep <n>` branch. Verify: `--keep 3` leaves 3 archives. WEAK: T002 Implement the feature. -->

- [x] T004 Add the two self-bind tests (`spec-gate-core.test.mjs`). Verify: on the old code both print `✖` with `actual: 'satisfied'`. [EVIDENCE: both failed before the fix]
- [x] T005 Guard the self-binding branch (`spec-gate-core.mjs`). Verify: `rg -n 'quotedPaths.size <= 1' <file>` prints one line. T011 later replaced that count. [EVIDENCE: git diff]
- [x] T006 Describe the rule (`hooks/lib/spec-gate/README.md`). Verify: `validate_document.py` prints `VALID` with 0 issues. [EVIDENCE: VALID, 0 issues]
- [x] T010 Add the bare-name and folder-plus-file tests for the round 1 review finding (`spec-gate-core.test.mjs`). Verify: on the code that counted only spec paths, the bare-name test prints `actual: 'satisfied'` and the folder-plus-file test prints `actual: 'open'`. [EVIDENCE: both failed with the committed core swapped back in]
- [x] T011 Count distinct folder references through `countFolderReferences()` (`spec-gate-core.mjs`, README). Verify: `rg -n 'countFolderReferences' <file>` prints the definition and the call. [EVIDENCE: git diff]
- [x] T013 Add the round 2 tests: a subfolder file, a bare token that names no folder, and one folder named three ways (`spec-gate-core.test.mjs`). Verify: on the round 1 code the first two fail, and with the `.opencode/` strip or the last-segment filter removed alone the third fails. [EVIDENCE: committed core and two mutants swapped in]
- [x] T014 Cut a quoted path after its last `NNN-name` segment and count a bare token only when it names an existing spec folder (`spec-gate-core.mjs`, README). Verify: `rg -n 'folderOfSpecPath|existingBareFolders' <file>` prints the helper and the count. [EVIDENCE: git diff]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification
<!-- FILL: Write one verification task per requirement. Each one runs a command. GOOD: T003 Run both invocations. Verify: `ls logs/archive | wc -l` prints 3 and 10. WEAK: T003 Test everything. -->

- [x] T007 Run the core suite (`spec-gate-core.test.mjs`). Verify: 156 tests, 153 pass, 0 fail, 3 skipped, exit 0. [EVIDENCE: worktree run, exit 0]
- [x] T008 Replay the real notification against the fixed core (`spec-gate-core.mjs`). Verify: a fresh session prints `open`, and `fix the login bug, use specs/track/001-bound` prints `satisfied`. [EVIDENCE: temp-repo replay, this session]
- [x] T009 Rerun the core suite on main after the merge (`spec-gate-core.test.mjs`). Verify: the same counts as the last worktree run, exit 0. [EVIDENCE: main at merge `09bf1c78696`: 166 tests, 163 pass, 0 fail, 3 skipped; the other spec-gate tests 102 of 102]
- [x] T012 Rerun the core suite after the review fixes (`spec-gate-core.test.mjs`). Verify: 162 tests, 159 pass, 0 fail, 3 skipped. [EVIDENCE: worktree run, exit 0]
- [x] T015 Rerun every spec-gate suite after the round 2 fixes. Verify: core 166 tests, 163 pass, 0 fail, 3 skipped; the other runtimes' spec-gate tests 88 of 88; the OpenCode plugin 14 of 14. [EVIDENCE: worktree run, exit 0]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria
<!-- FILL: Keep the three completion lines and add the one artifact that proves the phase is done. GOOD: `--keep 3` leaves 3 archives and the suite passes. WEAK: Work is complete. -->

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The core suite passes in the worktree
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References
<!-- FILL: Name the spec and plan files. Add the decision record when the packet has one. GOOD: Specification: `spec.md`. Plan: `plan.md`. WEAK: See the other docs. -->

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Origin**: `../002-spec-gate-ask-reduction/`, whose round 3 review report exposed the binding
<!-- /ANCHOR:cross-refs -->

---
