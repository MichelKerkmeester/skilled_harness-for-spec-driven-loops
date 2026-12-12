---
title: "Tasks: Re-pin the hook registry binding count and the Claude SessionStart entry count in two registration tests"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "registration count pins tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Re-pin the hook registry binding count and the Claude SessionStart entry count in two registration tests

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

- [x] T001 Count the bindings per hook id at each registry commit since the pin (`hook-registry.json`). Verify: the count goes 119, 117 after `5c40528c31d` drops `injection-screen`, 121 after `52eda283f40` adds `native-mcp-advisory`, 124 after `40265d74608` adds `spec-gate-answer`. [EVIDENCE: per-commit count, this session]
- [x] T002 Count the Claude `SessionStart` entries at each settings commit since the pin (`.claude/settings.json`). Verify: 9 until `52eda283f40`, 10 from it, the new entry running `native-mcp-advisory.cjs`. [EVIDENCE: per-commit count, this session]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation
<!-- FILL: Write one implementation task per file change. Add a `Verify:` line with the command and its expected output. GOOD: T002 Add the `--keep <n>` branch. Verify: `--keep 3` leaves 3 archives. WEAK: T002 Implement the feature. -->

- [x] T003 Change the binding total from 119 to 124 (`hook-registration-sync.vitest.ts`). Verify: `rg -n 'toBe\(124\)' <file>` prints one line. [EVIDENCE: git diff, one line]
- [x] T004 Change the `SessionStart` count from 9 to 10 (`settings-driven-invocation-parity.vitest.ts`). Verify: `rg -n 'SessionStart: 10' <file>` prints one line. [EVIDENCE: git diff, one line]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification
<!-- FILL: Write one verification task per requirement. Each one runs a command. GOOD: T003 Run both invocations. Verify: `ls logs/archive | wc -l` prints 3 and 10. WEAK: T003 Test everything. -->

- [x] T005 Run the registry sync test (`hook-registration-sync.vitest.ts`). Verify: `npx vitest run runtime/cli/tests/hook-registration-sync.vitest.ts` from `system-spec-kit` prints `12 passed (12)`, exit 0. [EVIDENCE: 12 passed (12), exit 0]
- [x] T006 Run the advisor parity test (`settings-driven-invocation-parity.vitest.ts`). Verify: `npx vitest run tests/hooks/settings-driven-invocation-parity.vitest.ts` from `system-skilled-advisor/runtime` prints `41 passed (41)`, exit 0. [EVIDENCE: 41 passed (41), exit 0]
- [x] T007 Rerun both tests on main after the merge (both files). Verify: the same two lines, exit 0. [EVIDENCE: main `cd67f593789`, 12 passed (12) and 41 passed (41), both exit 0]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria
<!-- FILL: Keep the three completion lines and add the one artifact that proves the phase is done. GOOD: `--keep 3` leaves 3 archives and the suite passes. WEAK: Work is complete. -->

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Both test files pass in the worktree
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References
<!-- FILL: Name the spec and plan files. Add the decision record when the packet has one. GOOD: Specification: `spec.md`. Plan: `plan.md`. WEAK: See the other docs. -->

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



