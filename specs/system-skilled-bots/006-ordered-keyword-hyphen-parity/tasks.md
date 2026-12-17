---
title: "Tasks: Ordered keyword hyphen parity and stale compiled-route test pins"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "ordered keyword hyphen parity tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Ordered keyword hyphen parity and stale compiled-route test pins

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

- [x] T001 Record the baseline (`.skilled/bin/tests/`). Verify: `node --test .skilled/bin/tests/*.test.cjs` on clean HEAD prints `pass 211` and `fail 6`.
- [x] T002 Trace the overlay contract failure (`.skilled/commands/doctor/scripts/tests/doctor-overlay-contract.test.cjs`). Verify: with an installed `yaml` on `NODE_PATH` it prints `pass 10` and `fail 0`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add hyphen and space parity to ordered matching (`011-system-skilled-bots/lib/router.cjs`). Verify: `compiledRoute` routes "answer the needs you item".
- [x] T004 Copy the router to its authored copy (`015-router-unification-program/009-parent-hub-rollout/011-system-skilled-bots/lib/router.cjs`). Verify: `compiled-route-sync.cjs --check` prints that all 63 served copies match.
- [x] T005 [P] Add the eighth hub to the expected list (`.skilled/bin/tests/compiled-route-hub-registry.test.cjs`). Verify: the file's tests pass.
- [x] T006 [P] Set the corpus pin to 94 (`.skilled/bin/tests/compiled-route-admission.test.cjs`). Verify: the file's tests pass.
- [x] T007 Add the whole-word edge test (`.skilled/bin/tests/compiled-route-hyphen-parity.test.cjs`). Verify: "run the release-bot please" defers.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Rerun the whole gate (`.skilled/bin/tests/`). Verify: `node --test .skilled/bin/tests/*.test.cjs` prints `pass 218` and `fail 0`.
- [x] T009 Rerun the route guard (`.skilled/bin/compiled-route-guard.cjs`). Verify: it prints that all hubs are fresh or excused.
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
