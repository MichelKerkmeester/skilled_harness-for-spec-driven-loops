---
title: "Tasks: Commands and skills"
description: "The ordered work of the phase commands and skills."
trigger_phrases:
  - "progress board commands and skills tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Commands and skills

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. The ids are the ones of the whole feature.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T010 Write the rule file (`progress-board.md`). Verify: `rg -c 'Do you want a progress board' progress-board.md` prints 1.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T011 Add the flag and the question to the loop command (`deep-loop-presentation.txt`). Verify: `rg -n -e '--board' .skilled/commands/deep/loop.md` prints a line.
- [ ] T012 Add the flag and the question to the goal command (`create-goal-presentation.txt`). Verify: `rg -n -e '--board' .skilled/commands/create/goal.md` prints a line.
- [ ] T013 Add the flag, the question and the shared block to the three spec commands (`speckit-lifecycle-shared.yaml`). Verify: `rg -l -e '--board' .skilled/commands/speckit/*.md | wc -l` prints 3.
- [ ] T014 Point the three skills at the rule file (`SKILL.md`). Verify: `rg -l 'progress-board.md' .skilled/skills --glob SKILL.md | wc -l` prints 3.
- [ ] T015 Add the `Board:` line to the handover note (`handoff.md`). Verify: `rg -n 'Board:' .skilled/commands/speckit/handoff.md` prints a line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T016 Regenerate the mirrors and the command metadata with their own scripts (`sync-runtime-mirrors.cjs`). Verify: their check mode exits 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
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

- [x] CHK-001 [P0] The operator approved the plan
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-011 [P1] No packet number or task id stands in a code comment
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every acceptance row is met
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-031 [P0] No private text stands in this repository
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The documents of this phase say what was built
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temporary files stand in `scratch/` only
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 3 | 1/3 |
| P1 Items | 3 | 0/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not verified yet
<!-- /ANCHOR:summary -->

