---
title: "Tasks: Deep-loop setup always asks for a max iteration limit"
description: "Ordered tasks for removing the setup default from the deep-loop iteration cap and adding the loop round-cap question."
trigger_phrases:
  - "always ask max iterations tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Deep-loop setup always asks for a max iteration limit

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at.

`A` is `.skilled/commands/deep/assets/`. `R` is `.skilled/skills/system-deep-loop/runtime/`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Capture the baseline of every `R/tests` vitest file that reads the deep command assets, and of `node --test loop.test.cjs`. Verify: the two scratchpad logs end with the pass and fail counts. [VERIFIED_AT:35d7ef7f7e8]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Research and review presentations: offer row, resolution table row, Tier 2 and Tier 3 rules, PRE-BOUND comment, parse branch, defaults line, Q3 and the parse-response line (`A/deep-research-presentation.txt`, `A/deep-review-presentation.txt`). Verify: AC-001, AC-002, AC-004 and AC-005 greps. [VERIFIED_AT:35d7ef7f7e8]
- [x] T003 Research and review routers: flag row and `:auto` routing rule (`.skilled/commands/deep/research.md`, `.skilled/commands/deep/review.md`). Verify: `rg -n 'max-iterations' .skilled/commands/deep/research.md .skilled/commands/deep/review.md` shows the new rule. [VERIFIED_AT:35d7ef7f7e8]
- [x] T004 Research and review YAML input descriptions for `max_iterations` and `max_iterations_source` (`A/deep-research.yaml`, `A/deep-review.yaml`). Verify: `rg -n 'Default: 10\.|Default: 7\.' A/deep-research.yaml A/deep-review.yaml` prints nothing. [VERIFIED_AT:35d7ef7f7e8]
- [x] T005 Loop mode: flag, setup row, question, draft requirement (`.skilled/commands/deep/loop.md`, `A/deep-loop-presentation.txt`, `A/deep-loop.yaml`). Verify: AC-003 grep. [VERIFIED_AT:35d7ef7f7e8]
- [x] T006 [P] Skill docs that say the cap is left at its default (`.skilled/skills/system-deep-loop/deep-research/**`, `.skilled/skills/system-deep-loop/deep-review/**`). Verify: AC-006 grep prints nothing. [VERIFIED_AT:35d7ef7f7e8]
- [x] T007 Recompile both contracts (`A/compiled/`). Verify: `node R/scripts/compile-command-contracts.cjs --command deep/research --write` and the review twin exit 0. [VERIFIED_AT:35d7ef7f7e8]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Rerun the T001 tests from the final state. Verify: no failure that the baseline did not already have. [VERIFIED_AT:35d7ef7f7e8]
- [x] T009 Run the acceptance greps and mark each row. Verify: every row in `acceptance-criteria.md` is `Met`. [VERIFIED_AT:35d7ef7f7e8]
- [x] T010 Strict-validate the packet. Verify: `validate.sh <packet> --strict` prints `RESULT: PASSED`. [VERIFIED_AT:35d7ef7f7e8]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The T008 rerun matches or beats the baseline
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md
- [x] CHK-002 [P0] Technical approach defined in plan.md
- [x] CHK-003 [P1] Baseline captured before the first edit
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Each edited YAML still parses: `node -e "require('js-yaml')"` load of the three assets exits 0 (checked with a Python `yaml.safe_load` of all three)
- [x] CHK-011 [P1] No spec path or requirement id lands in an edited contract or doc
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met
- [x] CHK-021 [P0] T008 rerun shows no new failure
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] N/A: contract text only, no credential or input path changes
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan, tasks and acceptance criteria agree on the resume rule and the seed option
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Test logs live in the session scratchpad, not the repo
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 6 | 6/6 |
| P1 Items | 4 | 4/4 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-19
<!-- /ANCHOR:summary -->

---
