---
title: "Tasks: Let the stdin-redirect-required dispatch lint rule accept a redirected command split with backslash line continuations"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "dispatch line continuation tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Let the stdin-redirect-required dispatch lint rule accept a redirected command split with backslash line continuations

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

`L` is `.skilled/hooks/cli-dispatch/lib`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Reproduce the failure with a probe on the old code (`$L/dispatch-audit.mjs`). Verify: the probe prints `splitBefore false ["claude -p \\"]`.
- [x] T002 Capture the test baseline (`$L/dispatch-rule-checks.test.mjs`). Verify: `node --test $L/dispatch-rule-checks.test.mjs` prints 65 pass and vitest on `$L/dispatch-audit.test.mjs` prints 133 passed.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the line-continuation branch to `shellSegments`, continuing only on an odd backslash run and joining with nothing (`$L/dispatch-audit.mjs`). Verify: the probe prints `splitBefore true` and `evenPair [ 'cli-claude-code' ] false`.
- [x] T004 Add the regression test for split dispatches (`$L/dispatch-rule-checks.test.mjs`). Verify: `node --test $L/dispatch-rule-checks.test.mjs` prints 66 pass, 0 fail.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T005 Confirm the new test fails without the fix (`$L/dispatch-audit.mjs`). Verify: with the change stashed, `node --test $L/dispatch-rule-checks.test.mjs` prints 65 pass, 1 fail.
- [x] T006 Run the audit suite (`$L/dispatch-audit.test.mjs`). Verify: `.skilled/node_modules/.bin/vitest run $L/dispatch-audit.test.mjs` prints 133 passed.
- [x] T007 Run the remaining dispatch suites (`$L/process-env-dump.test.mjs`). Verify: `node --test $L/process-env-dump.test.mjs .skilled/hooks/cli-dispatch/tests/dsh-dispatch.test.mjs` prints 12 pass, 0 fail.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the probe shows split redirected dispatches pass and the unredirected one fails
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
