---
title: "Tasks: Design bot guard"
description: "The ordered tasks of the phase design bot guard, each with the check that proves it."
trigger_phrases:
  - "design bot guard tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Design bot guard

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

- [ ] T001 Write the failing case (`.skilled/skills/system-skilled-bots/runtime/tests/factory-parity-rule.vitest.ts`). Verify: it fails on the code of today.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 Add the check where a design change is judged (`.skilled/skills/system-skilled-bots/runtime/factory/`). Verify: the case passes.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T003 Run the design suites (`.skilled/skills/system-skilled-bots/runtime/tests/`). Verify: `npx vitest run tests/factory-parity-rule.vitest.ts tests/factory-parity-report.vitest.ts tests/factory-parity-compare.vitest.ts` prints no failed test.
- [ ] T004 Write the proof into AC-033 (`specs/system-skilled-bots/007-software-factory/008-design-parity-bot/acceptance-criteria.md`). Verify: the row reads `Met`.
- [ ] T005 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both.
- [ ] T006 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The criterion AC-033 of the design check reads `Met` with this case as its proof
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
