---
title: "Tasks: Phase 10: reading-layout"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "catalog reading layout tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 10: reading-layout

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

- [x] T001 Write the layout script (`.skilled/skills/sk-doc/sk-create-skill/scripts/catalog_layout.py`). Verify: `test_catalog_layout.py` ends with ALL PASS. [EVIDENCE: `python3 .skilled/skills/sk-doc/sk-create-skill/scripts/tests/test_catalog_layout.py` prints ALL PASS]
- [x] T002 Teach the validator the layout (`.skilled/skills/sk-doc/sk-create-skill/scripts/validate_catalog_package.py`). Verify: its tests end with ALL PASS. [EVIDENCE: `python3 .skilled/skills/sk-doc/scripts/tests/test_validate_catalog_package.py` prints ALL PASS]
- [x] T003 Rewrite the templates, the guide and the create command (`.skilled/skills/sk-doc/sk-create-skill/`). Verify: `validate_document.py` finds no issue. [EVIDENCE: 1e41dbed822 changes template-rules.json, frontmatter-templates.md, feature-catalog-template.md and the snippet template]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Rewrite the detail files of Skilled (`.skilled/skills/`). Verify: the fact check prints PASS for each. [EVIDENCE: 1e41dbed822 lands the rewrite, fd2d98ec0dd repairs 90 files after the second reader]
- [x] T005 Put the sentences into the index files and clean them (`.skilled/skills/`). Verify: the index check prints PASS for each. [EVIDENCE: 1e41dbed822 and fd2d98ec0dd, `check.py read-skilled` exits 0]
- [x] T006 Land Skilled (`git log`). Verify: the CI is green. [EVIDENCE: 1e41dbed822 then fd2d98ec0dd on main]
- [x] T007 Convert the six systems with own catalogs (`AI Systems/`). Verify: their own checks exit 0. [EVIDENCE: Media Editor f639ad4, Transcriber 8867b4c7c, Moneybird b03fc30, Proton 4e4b7ab, HolyArrs 0b86aaba8 and edf71c3d5]
- [x] T008 Sync Product Owner and Document Writer (`AI Systems/`). Verify: their gates match the state before. [EVIDENCE: Product Owner 83c8a61c, Document Writer 3d6b9df]
- [x] T009 Land the Barter copies (`git log`). Verify: public repository and copy hold the same catalogs. [EVIDENCE: `diff -rq` on the .skilled/skills trees of five pairs prints 0 catalog differences]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Read a sample of each package against the old text and every dropped item (`../scratch/phase10/`). Verify: no changed meaning stays. [EVIDENCE: fd2d98ec0dd gives back about 230 sentences the second reader found, `check.py read-skilled` exits 0]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every system with a catalog has the layout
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

- [x] CHK-001 [P0] Phases 1 to 9 are on Skilled main [EVIDENCE: 732162d333e]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The comment hygiene check passes on changed code [EVIDENCE: the commit hook runs it on 1e41dbed822 and fd2d98ec0dd]
- [x] CHK-011 [P1] No case or option serves an unlikely failure [EVIDENCE: one layout script, one set of validator rules, no extra option]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every catalog passes the validator with the layout rules [EVIDENCE: `python3 .skilled/skills/sk-doc/sk-create-skill/scripts/validate_catalog_package.py` exits 0, `check.py read-skilled` exits 0]
- [x] CHK-021 [P0] A catalog without the layout fails the validator [EVIDENCE: a 200-character summary in a temp copy makes the validator exit 1 with `summary_shape` and `category_table` faults, the clean tree exits 0]
<!-- /ANCHOR:testing -->

---


<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret or personal value enters a commit [EVIDENCE: both commits change catalog prose and scripts only, no credential or key]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Changelog entries carry the released version [EVIDENCE: 1e41dbed822 adds changelog files for the touched skills, for example mcp-tooling/changelog/v1.10.9.0.md]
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



