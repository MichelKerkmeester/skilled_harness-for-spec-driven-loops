---
title: "Tasks: Phase 21: state-pictures"
description: "The ordered tasks of phase 21 with a check for each."
trigger_phrases:
  - "state pictures tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 21: state-pictures

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|---|---|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 List every state the code can draw with its source line (`scratch/states.md`). Verify: each part and page has at least one row.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T002 [P] Record frames for the missing states (`.skilled/skills/system-skilled-bots/app/tests/gallery/`). Verify: the `gallery` and `golden` tests pass.
- [ ] T003 Draw one picture for each state (`.skilled/skills/system-skilled-bots/app/scripts/component_pictures.py`). Verify: the number of pictures is the number of states. Progress: 136 pictures for 136 states in the build copy, commit e1c926d3d86. The looks without a frame are still to come.
- [ ] T004 Fail on a state without a picture (`.skilled/skills/system-skilled-bots/app/design-system/scripts/component-pages.py`). Verify: a removed picture makes `--check` exit 1 and name the state. Progress: a removed picture made both checks exit 1 and name `step_row running`.
- [ ] T005 [P] Show the states on the pages (`.skilled/skills/system-skilled-bots/app/design-system/components/`). Verify: the shape check prints `issues 0`.
- [ ] T006 Name the new step in the recipes (`.skilled/skills/system-skilled-bots/skilled-bot-status/references/design-system/add-a-state.md`). Verify: `validate_document.py` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T007 Look at every picture (`scratch/picture-review.md`). Verify: a row for each picture and no open fault.
- [ ] T008 Run the whole app suite from the final state on macOS and Linux (`implementation-summary.md`). Verify: no failed test.
- [ ] T009 Fill every row of the criteria (`acceptance-criteria.md`). Verify: `rg -c '\| Unmet \|' acceptance-criteria.md` prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The folder checks and the app suite pass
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
|---|---|---|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md, section 4
- [x] CHK-002 [P0] Technical approach defined in plan.md, section 3
- [x] CHK-003 [P1] Dependencies named in plan.md, section 6
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `cargo clippy --all-targets -- -D warnings` and `cargo fmt --check` exit 0
- [ ] CHK-011 [P0] No comment names a packet, a phase, a task or a finding
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row of acceptance-criteria.md is `Met` with observed evidence
- [ ] CHK-021 [P0] The whole app suite ran from the final state and its numbers are written down
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No secret and no personal data stands in a picture
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] The pages, the recipes and the README files show the states
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temporary files stand in the session scratch folder only
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 7 | 2/7 |
| P1 Items | 3 | 1/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: Not verified yet
<!-- /ANCHOR:summary -->
