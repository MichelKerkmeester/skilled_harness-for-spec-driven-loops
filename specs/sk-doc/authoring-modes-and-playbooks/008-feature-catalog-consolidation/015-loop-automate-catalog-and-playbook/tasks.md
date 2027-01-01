---
title: "Tasks: Phase 15: loop-automate-catalog-and-playbook"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "loop automate catalog and playbook tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 15: loop-automate-catalog-and-playbook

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Write the loop decision, the round cap and the no-progress exit (`goal.md`). Verify: `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook` prints `"shape":"graph"` and `"cap":20`.
- [ ] T002 Write the 18 steps with their order and verify commands (`loop.md`). Verify: the same command prints `"ok":true` and lists 18 items.
- [ ] T003 Write one independent check per step (`check.py`). Verify: `python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py read-skilled` exits 1 before the work and 0 after it.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Review the checks with a second model and pin the contract (`loop-state.jsonl`). Verify: it holds a `verify_review` row with verdict `pass` and a rebind row before the first work row.
- [ ] T005 Run the 18 steps in the order of `loop.md` (`loop.md`). Verify: `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook` prints 18 done items.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T006 Close the phase documents (`implementation-summary.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The loop reports done with every step verified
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

- [ ] CHK-001 [P0] The 18 steps and their dependencies stand in `loop.md`
- [ ] CHK-002 [P0] `check.py` holds one check per step
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Every verify command names `check.py` with its own step id
- [ ] CHK-011 [P1] No verify command always succeeds
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] `loop.cjs check` prints `"ok":true`
- [ ] CHK-021 [P0] Each check fails before its step and passes after it
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No secret or personal value enters a commit
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] `spec.md`, `goal.md` and `loop.md` name the same 18 steps
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] `check.py` stands in the packet folder and nowhere else
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 6 | 0/6 |
| P1 Items | 3 | 0/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2027-01-01
<!-- /ANCHOR:summary -->

---

