---
title: "Tasks: Phase 3: creation-mode"
description: "The ordered tasks of this phase, each with the command that proves it."
trigger_phrases:
  - "creation mode tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: creation-mode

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

- [x] T001 Confirm the pages of today (`.skilled/skills/system-skilled-bots/skilled-bot-creation/`). Verify: `find .skilled/skills/system-skilled-bots/skilled-bot-creation/manual-testing-playbook -mindepth 2 -name '*.md' | wc -l` prints 3.
- [x] T002 Write the brief of the worker with the scope, the id block and the stand-ins (`scratch/brief.md`). Verify: `ls scratch/brief.md` prints the path.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Write the feature pages and their index rows (`.skilled/skills/system-skilled-bots/skilled-bot-creation/feature-catalog/`). Verify: `find .skilled/skills/system-skilled-bots/skilled-bot-creation/feature-catalog -mindepth 2 -name '*.md' | wc -l` prints 5, and the third subject is a section of `recipe-gallery.md`.
- [x] T004 Write the scenario pages and their index rows (`.skilled/skills/system-skilled-bots/skilled-bot-creation/manual-testing-playbook/`). Verify: `find .skilled/skills/system-skilled-bots/skilled-bot-creation/manual-testing-playbook -mindepth 2 -name '*.md' | wc -l` prints 6, and `goal.md` section 4 names the four that were dropped.
- [x] T005 Review the package with a second fresh run (`scratch/review.md`). Verify: the file ends with a line that says 0 open P0 and P1.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Run every new block in the run lane (`scratch/runs.md`). Verify: the file names each new id with PASS.
- [x] T007 Run the package checks (`.skilled/skills/system-skilled-bots/skilled-bot-creation/`). Verify: the playbook, catalog and link checks exit 0.
- [x] T008 Run the count script (`.skilled/skills/system-skilled-bots/`). Verify: it prints 0 lost and 0 double.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every row of `acceptance-criteria.md` is met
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

- [x] CHK-001 [P0] `spec.md` names every path of the phase
- [x] CHK-002 [P0] `plan.md` names the approach and its checks
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The playbook and catalog checks exit 0
- [x] CHK-011 [P1] Each page follows the template of its `sk-doc` mode
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met
- [x] CHK-021 [P0] The count script prints 0 lost and 0 double
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No page holds a key, a token or a real address
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Each index names every page of its package
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Work files stand only in `scratch/`
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 6 | 6/6 |
| P1 Items | 3 | 3/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-30
<!-- /ANCHOR:summary -->

