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

- [x] T001 Write the loop decision, the round cap and the no-progress exit (`goal.md`). Verify: `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook` prints `"shape":"graph"` and `"cap":20`. [EVIDENCE: the command exits 0 and prints `"shape":"graph"`, `"cap":20`]
- [x] T002 Write the 18 steps with their order and verify commands (`loop.md`). Verify: the same command prints `"ok":true` and lists 18 items. [EVIDENCE: the same run prints `"ok":true` and lists 18 items, and `grep -c` on the verify cells prints 18]
- [x] T003 Write one independent check per step (`check.py`). Verify: `python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py read-skilled` exits 1 before the work and 0 after it. [EVIDENCE: `STEPS` in `check.py` maps all 18 ids to 18 functions, `read-skilled` exits 0 on the current tree, and the before failure stands in the `loop.md` baseline line, 20 faults on 1e41dbed822]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Review the checks with a second model and pin the contract (`loop-state.jsonl`). Verify: it holds a `verify_review` row with verdict `pass` and a rebind row before the first work row. [EVIDENCE: a `verify_review` row with verdict `pass` at 17:05:56 and a `rebind` row at 17:05:56.871, both before the first work row at 17:06:19; 5 passing reviews and 5 rebinds in all]
- [x] T005 Run the 18 steps in the order of `loop.md` (`loop.md`). Verify: `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook` prints 18 done items. [EVIDENCE: the command exits 0 and prints `"items_done":18`, `"items_total":18`, `"stop":"done"`]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Close the phase documents (`implementation-summary.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook --strict` prints `RESULT: PASSED`. [EVIDENCE: `validate.sh --strict` prints RESULT: PASSED after the metadata was refreshed]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` [EVIDENCE: every task row above is ticked]
- [x] No `[B]` blocked tasks remaining [EVIDENCE: no row carries `[B]`]
- [x] The loop reports done with every step verified [EVIDENCE: `loop.cjs status` prints `"stop":"done"` with 18 of 18 done]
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

- [x] CHK-001 [P0] The 18 steps and their dependencies stand in `loop.md` [EVIDENCE: `loop.cjs check` lists 18 items with their after cells]
- [x] CHK-002 [P0] `check.py` holds one check per step [EVIDENCE: `STEPS` maps 18 ids to 18 functions, and the file hash matches the pinned sha 11c3af55]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Every verify command names `check.py` with its own step id [EVIDENCE: a script over all 18 rows finds 0 mismatches between the row id and the verify cell id]
- [x] CHK-011 [P1] No verify command always succeeds [EVIDENCE: `benchmark-merge`, `playbook-pilot` and `playbook-tool` exit 1 on the current tree, 14 baseline rows exit 1 in `loop-state.jsonl`, and `approval.md` is absent before a30e34c0901]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] `loop.cjs check` prints `"ok":true` [EVIDENCE: the command exits 0 and prints `"ok":true`]
- [x] CHK-021 [P0] Each check fails before its step and passes after it [EVIDENCE: 14 steps show a baseline exit 1 then a verified exit 0 in `loop-state.jsonl`; the `loop.md` baseline lines cover read-skilled, land-transcriber and barter, barter's before run outside the loop; `approval.md` is absent before a30e34c0901 for pilot-approval]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret or personal value enters a commit [EVIDENCE: a grep of the packet files finds no home path and no secret, the token is read from the environment at run time, and the one account name in `check.py` stands in the script the operator approved in Q003]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `loop.md` names the 18 steps, and `spec.md` points there for them [EVIDENCE: 18 rows in `loop.md`, and `spec.md` names `loop.md` with the 18 steps. The row once asked for every step name in all three files, which would be three copies of one list]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] `check.py` stands in the packet folder and nowhere else [EVIDENCE: `find` shows `check.py` only here and in 007 (a different file), and a hash search finds no other copy of this one]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 6 | 6/6 |
| P1 Items | 3 | 3/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2027-01-01
<!-- /ANCHOR:summary -->

---

