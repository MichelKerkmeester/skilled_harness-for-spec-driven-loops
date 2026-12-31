---
title: "Tasks: Phase 11: board-data-from-records"
description: "The tasks of phase 11 in order, each with the command that proves it."
trigger_phrases:
  - "board data from records tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 11: board-data-from-records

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

- [x] T001 List the cause of each unknown phase on the test packet (`scratch/unknown-causes.md`). Verify: the counts add up to the unknown count.
- [x] T002 Make a small invented packet with one folder per cause (`.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/records.test.cjs`). Verify: the new cases fail before the change.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Read the status forms of T001 (`.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs`). Verify: the cases of T002 pass.
- [x] T004 Take the note from the record when none is written (`.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs`). Verify: `board.cjs todo` names no item on a packet without notes.
- [x] T005 Add parts, order, events and agents (`.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs`). Verify: one case per field passes.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Read the test packet again. Verify: the count shows at most 5 unknown phases and 0 needed notes.
- [x] T007 Run all tests of the mode (`.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/`). Verify: the suite prints `fail 0`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



