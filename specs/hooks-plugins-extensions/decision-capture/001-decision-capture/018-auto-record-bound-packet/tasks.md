---
title: "Tasks: Phase 18: auto-record-bound-packet"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "auto record bound packet tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 18: auto-record-bound-packet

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

- [x] T001 Trace the misfiled rows (`008-dynamic-loop-mode/decision-record.md`). Verify: each added row's source tag carries the spec-gate session's id, and `autoRecordDecisions()` picks its folder from the transcript tail alone. [EVIDENCE: git diff source tags, session-stop.ts read]
- [x] T002 Remove the three rows from the deep-loop packet (`decision-record.md`). Verify: `git status` on main is clean, with a backup kept in the scratchpad. [EVIDENCE: operator chose removal; restored to the committed version]
- [x] T003 Capture the baseline (`hook-session-stop.vitest.ts`). Verify: 32 passed (32). [EVIDENCE: baseline run]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation
<!-- FILL: Write one implementation task per file change. Add a `Verify:` line with the command and its expected output. GOOD: T002 Add the `--keep <n>` branch. Verify: `--keep 3` leaves 3 archives. WEAK: T002 Implement the feature. -->

- [x] T004 Bind fixture sessions and add the two cases (`hook-session-stop.vitest.ts`). Verify: against the old hook source, 2 failed and 32 passed (34). [EVIDENCE: old-source run]
- [x] T005 Add the bound-packet check (`session-stop.ts`). Verify: `rg -n 'not_bound_packet' <file>` prints the reason type and the return. [EVIDENCE: git diff]
- [x] T006 Update both READMEs (`decision-capture/README.md`, `session-lifecycle/README.md`). Verify: `validate_document.py` prints `VALID` with 0 issues for each. [EVIDENCE: VALID, 0 issues]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification
<!-- FILL: Write one verification task per requirement. Each one runs a command. GOOD: T003 Run both invocations. Verify: `ls logs/archive | wc -l` prints 3 and 10. WEAK: T003 Test everything. -->

- [x] T007 Run the Stop hook suite (`hook-session-stop.vitest.ts`). Verify: 34 passed (34). [EVIDENCE: worktree run]
- [x] T008 Typecheck, lint and build the runtime (`system-spec-kit/runtime`). Verify: each exits 0 and `dist/hooks/claude/session-stop.js` contains `isSessionBoundPacket`. [EVIDENCE: typecheck, lint and build exit 0, 2 matches in dist]
- [x] T009 Rebuild and rerun the suite on main after the merge (`system-spec-kit/runtime`). Verify: build exit 0 and 35 passed (35). [EVIDENCE: main at merge `09bf1c78696`: build exit 0, `realPathOrNull` in `dist/hooks/claude/session-stop.js`, 35 passed (35)]
- [x] T010 Add the symlinked-root case for the round 1 review finding (`hook-session-stop.vitest.ts`). Verify: on the code that compared unresolved paths it fails with `status: 'skipped'`, 1 failed and 34 passed. [EVIDENCE: committed hook swapped back in]
- [x] T011 Compare real paths in `isSessionBoundPacket()` (`session-stop.ts`). Verify: typecheck, lint and build exit 0, the suite prints 35 passed (35), and `dist/hooks/claude/session-stop.js` contains `realPathOrNull`. [EVIDENCE: worktree run, 3 matches in dist]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria
<!-- FILL: Keep the three completion lines and add the one artifact that proves the phase is done. GOOD: `--keep 3` leaves 3 archives and the suite passes. WEAK: Work is complete. -->

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The Stop hook suite passes in the worktree
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References
<!-- FILL: Name the spec and plan files. Add the decision record when the packet has one. GOOD: Specification: `spec.md`. Plan: `plan.md`. WEAK: See the other docs. -->

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Predecessor**: `../016-stop-hook-auto-record/`, which built the automatic record
<!-- /ANCHOR:cross-refs -->

---
