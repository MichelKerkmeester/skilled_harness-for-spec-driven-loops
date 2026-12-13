---
title: "Tasks: Let stdin-redirect-required catch a missing redirect when a line continuation splits the CLI name or opencode run"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "dispatch split cli name tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Let stdin-redirect-required catch a missing redirect when a line continuation splits the CLI name or opencode run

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

`L` is `.skilled/hooks/cli-dispatch/lib`. `V` is `.skilled/node_modules/.bin/vitest`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Reproduce the miss with a probe calling `CHECKS['stdin-redirect-required']` on split commands (`$L/dispatch-rule-checks.mjs`). Verify: the probe prints `"opencode \\\n run -m a/b \"go\"" true` and `"claude -p \"hi\"" false`.
- [x] T002 Capture the test baseline (`$L/dispatch-rule-checks.test.mjs`). Verify: `node --test $L/dispatch-rule-checks.test.mjs` prints 66 pass and `$V run --dir $L dispatch-audit.test.mjs` prints 133 passed.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add `joinLineContinuations`, deleting an unquoted backslash-newline only on an odd backslash run and tracking quotes as `shellSegments` does (`$L/dispatch-rule-checks.mjs`). Verify: `rg -n 'function joinLineContinuations' $L/dispatch-rule-checks.mjs` prints one line.
- [x] T004 Read the joined command in the `stdin-redirect-required` entry with `const joined = joinLineContinuations(cmd);`: the applicability gate, the dsh exemption and the pipe count read `joined`, and the dispatch texts and the fallback stay on `cmd` (`$L/dispatch-rule-checks.mjs`). Verify: `rg -n 'const joined = joinLineContinuations\(cmd\);' $L/dispatch-rule-checks.mjs` prints one line.
- [x] T005 Add the regression test with ten assertions: three unredirected splits fail, a redirected split passes, a continuation inside single quotes is not a dispatch, a data-only heredoc whose body line ends in a backslash passes while a dispatch after such a heredoc fails, two piped split dispatches pass and a split `dsh --profile headless --help` passes (`$L/dispatch-rule-checks.test.mjs`). Verify: `node --test $L/dispatch-rule-checks.test.mjs` prints 67 pass, 0 fail.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Confirm the new test fails without the fix (`$L/dispatch-rule-checks.mjs`). Verify: with the change stashed, `node --test $L/dispatch-rule-checks.test.mjs` prints 66 pass, 1 fail.
- [x] T007 Run the audit suite (`$L/dispatch-audit.test.mjs`). Verify: `$V run --dir $L dispatch-audit.test.mjs` prints 133 passed.
- [x] T008 Run the remaining dispatch suites (`$L/process-env-dump.test.mjs`). Verify: `node --test $L/process-env-dump.test.mjs .skilled/hooks/cli-dispatch/tests/dsh-dispatch.test.mjs` prints 12 pass, 0 fail.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the probe reports the three unredirected splits and passes the redirected one
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
