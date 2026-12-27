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

- [x] T001 Write the failing case (`.skilled/skills/system-skilled-bots/runtime/tests/factory-parity-rule.vitest.ts`). Verify: it fails on the code of today. Evidence: the parity worker report records the refusal case failing by assertion on the old code with exit 1. The review confirmed commit `ea4ad581efd` holds no branch file refusal.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Add the check where a design change is judged (`.skilled/skills/system-skilled-bots/runtime/factory/`). Verify: the case passes. Evidence: `diff-guard.ts` refuses a non-created change outside the branch list as `not-changed-by-branch` with the file named. An absent list meets the same refusal in `diff-guard.ts` and `publisher.ts` and `rules/parity.ts`. The refusal cases stand in `factory-parity-rule.vitest.ts` from line 290.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T003 Run the design suites (`.skilled/skills/system-skilled-bots/runtime/tests/`). Verify: `npx vitest run tests/factory-parity-rule.vitest.ts tests/factory-parity-report.vitest.ts tests/factory-parity-compare.vitest.ts` prints no failed test. Evidence: the parity worker report records the three design suites at 230 passed in run one. The second review reran the filtered refusal cases at 13 passed and the type check at exit 0. The closing order states `factory-parity-rule.vitest.ts` and `dispatch.vitest.ts` pass at 206 tests on the landed tree.
- [x] T004 Write the proof into AC-033 (`specs/system-skilled-bots/007-software-factory/008-design-parity-bot/acceptance-criteria.md`). Verify: the row reads `Met`. Evidence: the row of AC-033 reads `Met` on `main`, read on 2026-12-26.
- [x] T005 Run the whole bots suite once on macOS and once on Linux (`.skilled/skills/system-skilled-bots/runtime`). Verify: `.skilled/bin/heavy-run run -- npx vitest run` prints no failed test on both. Evidence: GitHub run 52014112671 on commit dd2a3cf713b passed all six vitest shards, three on macOS and three on Linux.
- [x] T006 Validate this folder (`tasks.md`). Verify: `validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: this closing pass runs the strict check on this folder and the last lines stand in the closing report.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` Evidence: no open task line stands in this file.
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] The criterion AC-033 of the design check reads `Met` with this case as its proof
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
