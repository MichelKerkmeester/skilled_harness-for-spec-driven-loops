---
title: "Tasks: Phase 7: loop-finish-the-feature-catalog"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "loop finish the feature catalog tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 7: loop-finish-the-feature-catalog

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

- [x] T001 Check the contract (`loop.md`). Verify: `loop.cjs check` prints `"ok":true`. [EVIDENCE: `loop.cjs check` passes and the loop ran on it]
- [x] T002 Review the checks with a second model and pin (`loop-state.jsonl`). Verify: it holds a passing review row and a rebind row. [EVIDENCE: review V20 passed 23 of 23, the last rebind follows it]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Run the 16 steps in order (`loop.md`). Verify: `loop.cjs status` prints 16 done items. [EVIDENCE: the plan grew from 16 to 23 steps, and `loop.cjs status` prints 23 done]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T004 Close the phase documents (`implementation-summary.md`). Verify: `validate.sh --strict` prints `RESULT: PASSED`. [EVIDENCE: `validate.sh --strict` prints `RESULT: PASSED`]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The loop reports done with every step verified
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



