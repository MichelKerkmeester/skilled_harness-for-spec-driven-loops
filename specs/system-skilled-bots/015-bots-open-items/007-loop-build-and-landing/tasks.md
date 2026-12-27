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

- [x] T001 Write `goal.md`, `loop.md`, `items.json` and the checker with its tests (`loop.md`). Verify: `loop.cjs check --packet <this folder>` prints `"ok":true`. Evidence: `loop.cjs check` prints `"ok":true` on 2026-12-27.
- [x] T002 Have a second model judge the checks and pin the contract (`loop-state.jsonl`). Verify: the log holds a passing `verify_review` row and a `rebind` row after it. Evidence: `loop-state.jsonl` line 3 is a `verify_review` row with `pass` and line 4 the `rebind` row. The contract was judged and pinned again at lines 49 and 50.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Run every build and review step (`loop-state.jsonl`). Verify: each has a verified row. Evidence: the six build steps and the six review steps have a verified row in `loop-state.jsonl`.
- [x] T004 Land every accepted copy (`loop-state.jsonl`). Verify: each has a verified row. Evidence: the six landing steps have a verified row in `loop-state.jsonl`, the last is `land-app`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T005 Read the final status (`loop-state.jsonl`). Verify: `loop.cjs status` prints `"stop":"done"`. Evidence: `scratch/loop-status.txt` prints `"stop":"done"` with 18 of 18 steps and no open item, saved on 2026-12-27 before these boxes were ticked.
- [x] T006 Close each phase with evidence (`../spec.md`). Verify: the phase map says Complete or names what is left and why. Evidence: phases 001 to 006 and 008 read Complete in `../spec.md`, and 009 names its one open checklist row.
- [x] T007 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED` on 2026-12-27.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line stands in this file.
- [x] No `[B]` blocked tasks remaining Evidence: no task line of this file carries `[B]`.
- [x] Manual verification passed Evidence: the lead read each review and each landing diff before it recorded the step.
- [x] `loop.cjs status` prints `"stop":"done"` and no open item Evidence: `scratch/loop-status.txt` prints `"stop":"done"` with 18 of 18 steps and no open item, saved on 2026-12-27 before these boxes were ticked.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
