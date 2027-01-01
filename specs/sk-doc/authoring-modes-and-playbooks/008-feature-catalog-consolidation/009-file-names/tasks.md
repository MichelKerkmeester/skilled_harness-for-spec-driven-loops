---
title: "Tasks: Phase 9: file-names"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "catalog file names tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 9: file-names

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

- [x] T001 Write the rename script (`../scratch/rename.py`). Verify: a run without writing lists 80 files. [EVIDENCE: 80 files renamed, 794 files edited]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Rename in Skilled with every path (`.skilled/skills/`). Verify: the link check finds 0 broken links. [EVIDENCE: job links of `gate.sh` passed]
- [x] T003 Teach the rule (`.skilled/skills/sk-doc/sk-create-skill/`). Verify: the validator and converter tests pass. [EVIDENCE: both end with ALL PASS]
- [x] T004 Land Skilled (`git log`). Verify: the CI is green. [EVIDENCE: ae9eb4877b8, then 6b91c36aa1b for one test that the rename missed]
- [x] T005 Rename in the six systems with own catalogs (`AI Systems/`). Verify: their own checks exit 0. [EVIDENCE: HolyArrs 2ee3b1f85, Transcriber 9ad93b56d, Moneybird 3a7e952, Proton d1342c8, Media Editor fdc2ecd. The Sync Loop checks that were red before stay red in the same way]
- [x] T006 Sync Product Owner and Document Writer (`AI Systems/`). Verify: their gates match the state before. [EVIDENCE: Product Owner ab3527b9 passes its 18 gates, Document Writer 20c7b1e passes all checks]
- [x] T007 Land the Barter copies (`git log`). Verify: public repository and copy hold the same names. [EVIDENCE: Barter 57fd1a537, each copy compared as a tree]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Compare every catalog with its state before the rename (`../scratch/same.py`). Verify: it prints 0 differences. [EVIDENCE: 0 differences in nine repositories]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every system with a catalog uses the new names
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

- [x] CHK-001 [P0] Phases 1 to 8 are on Skilled main [EVIDENCE: cebd0a08df2]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The comment hygiene check passes on changed code [EVIDENCE: the commit hook runs it]
- [x] CHK-011 [P1] No case or option serves an unlikely failure [EVIDENCE: one check, two constants, no option]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every catalog passes the validator with the name rule [EVIDENCE: strict run on each package]
- [x] CHK-021 [P0] A wrong name fails the validator [EVIDENCE: three refused cases in `test_validate_catalog_package.py`]
<!-- /ANCHOR:testing -->

---


<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret or personal value enters a commit [EVIDENCE: a search of the added lines and the privacy checks of each system]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Changelog entries carry the released version [EVIDENCE: the changelog job of `gate2.sh`]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Scripts stay in `scratch/` and out of commits [EVIDENCE: `../scratch/.gitignore`]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 5 | 5/5 |
| P1 Items | 3 | 3/3 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2027-01-01
<!-- /ANCHOR:summary -->

---



