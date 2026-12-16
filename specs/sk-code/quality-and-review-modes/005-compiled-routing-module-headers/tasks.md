---
title: "Tasks: Add the MODULE header to the headerless compiled-routing code files"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "compiled routing module headers tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Add the MODULE header to the headerless compiled-routing code files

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
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Count the headerless files (`.skilled/bin/lib/compiled-routing/`). Verify: the header scan prints 24 with a header and 20 without.
- [x] T002 Confirm every served file has an identical authored copy (`015-router-unification-program/`). Verify: the comparison prints 44 identical, 0 differing.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the module header to the 20 served files and their authored copies (`**/*.cjs`). Verify: the script prints `files headed: 20`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T004 Syntax-check every changed file (`git diff --name-only`). Verify: `node --check` prints nothing for all 40.
- [x] T005 Rerun the routing gates (`.skilled/bin/`). Verify: the guard prints all hubs fresh and the sync check prints all 63 copies matching.
- [x] T006 Rerun the bin test gate (`.skilled/bin/tests/`). Verify: it prints `pass 218` and `fail 0`.
- [x] T007 Convert the 24 box headers to the `MODULE:` form in both copies, keeping purpose sentences (`**/*.cjs`). Verify: the header scan prints 44 `MODULE:` and 0 box, and the T004 to T006 checks pass again.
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
