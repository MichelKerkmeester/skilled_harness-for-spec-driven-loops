---
title: "Tasks: Loop, build and landing"
description: "The ordered tasks of the phase loop build and landing, each with the check that proves it."
trigger_phrases:
  - "loop build and landing tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Loop, build and landing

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

- [ ] T001 Write `goal.md`, `loop.md`, `items.json` and the checker with its tests (`loop.md`). Verify: `loop.cjs check --packet <this folder>` prints `"ok":true`.
- [ ] T002 Have a second model judge the checks and pin the contract (`loop-state.jsonl`). Verify: the log holds a passing `verify_review` row and a `rebind` row after it.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Run every build and review step (`loop-state.jsonl`). Verify: each has a verified row.
- [ ] T004 Land every accepted copy (`loop-state.jsonl`). Verify: each has a verified row.
- [ ] T005 Run the trials and both whole suites (`loop-state.jsonl`). Verify: each has a verified row.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T006 Read the final status (`loop-state.jsonl`). Verify: `loop.cjs status` prints `"stop":"done"`.
- [ ] T007 Close each phase with evidence (`../spec.md`). Verify: the phase map says Complete or names what is left and why.
- [ ] T008 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `loop.cjs status` prints `"stop":"done"` and no open item
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
