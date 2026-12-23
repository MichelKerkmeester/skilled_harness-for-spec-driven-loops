---
title: "Tasks: Repair the time-bound bots tests and the focus walk on slow machines"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "bots timing tests tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Repair the time-bound bots tests and the focus walk on slow machines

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Reproduce the failures with processes that compete for the slow cores (`runtime/tests/factory-capture.vitest.ts`, `runtime/tests/run-steps-runner.vitest.ts`). Verify: the capture test prints 1 failed with `"unseen": []` on the old code. [VERIFIED_AT:34ffee853ac]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 End smooth scrolling before the walk (`runtime/factory/capture.ts`). Verify: ten pages under load read `true` in every page taken. [VERIFIED_AT:34ffee853ac]
- [x] T003 Measure only the wait for the recorder (`runtime/tests/run-steps-runner.vitest.ts`). Verify: the test fails with `RECORDER_HURRIED_STOP_MS` at 4,000 and passes at 500. [VERIFIED_AT:34ffee853ac]
- [x] T004 Let the child wait for the recorded piece (`runtime/tests/run-steps-runner.vitest.ts`). Verify: three rounds under load print 4 passed each. [VERIFIED_AT:34ffee853ac]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T005 Run the stress case (`runtime/tests/run-steps-runner.vitest.ts`). Verify: `SKILLED_BOTS_STRESS=1 npx vitest run -t "ends on a stop"` prints 2 passed. [VERIFIED_AT:34ffee853ac]
- [x] T006 Run the whole bots suite and the type check (`runtime/tests/`). Verify: every part exits 0. [VERIFIED_AT:34ffee853ac]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` [VERIFIED_AT:34ffee853ac]
- [x] No `[B]` blocked tasks remaining [VERIFIED_AT:34ffee853ac]
- [x] Manual verification passed (old and new code compared under load) [VERIFIED_AT:34ffee853ac]
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
