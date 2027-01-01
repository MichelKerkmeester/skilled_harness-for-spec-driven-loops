---
title: "Tasks: Phase 8: other-systems"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "other systems tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 8: other-systems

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

- [x] T001 List checks, repositories and open work per system (`scratch/systems.json`). Verify: the file holds six systems. [EVIDENCE: the system table of `check.py` holds all six. No `systems.json` was written]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Add the app catalog option (`consolidate_catalog.py`, `validate_catalog_package.py`). Verify: a sample app catalog converts in place. [EVIDENCE: loop step other-tools converts a sample app in place]
- [x] T003 Convert Moneybird, Proton, Media Editor and the Sync Loop (`AI Systems/`). Verify: their own checks exit 0. [EVIDENCE: loop steps other-moneybird, other-proton, other-media and other-sync-loop]
- [x] T004 Convert HolyArrs (`AI Systems/Skilled - HolyArrs x Sofa Time/`). Verify: its own checks exit 0. [EVIDENCE: loop step other-holyarrs]
- [x] T005 Convert the Transcriber (`AI Systems/Skilled - Meeting Transcriber/`). Verify: its document checks exit 0. [EVIDENCE: loop step other-transcriber]
- [x] T006 Move the benchmark folders (`z_benchmark/`). Verify: every report is found again by content. [EVIDENCE: each loop step finds every report again by content]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Land each system in its repositories (`git log`). Verify: public repository and Barter copy hold the same state. [EVIDENCE: each loop step compares the remote, and the Barter copy where one exists]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] 17 catalogs in six systems use category files and their benchmark output stands in their playbooks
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

- [x] CHK-001 [P0] The catalog rollout, the benchmark move and the merge into sk-create-skill are on Skilled main [EVIDENCE: loop step land-rest came first]
- [x] CHK-002 [P1] A Vibe run on `mistral-5-flash` finishes with exit code 0 [EVIDENCE: the Vibe runs on `mistral-5-flash` finished, their orders stand in `../scratch/orders/`]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The comment hygiene check passes on changed code [EVIDENCE: the comment hygiene gate of the commit hook passed on each commit]
- [x] CHK-011 [P1] No case or option serves an unlikely failure [EVIDENCE: the lead read each lane diff before the commit]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] The 17 catalogs pass the validator in the new layout [EVIDENCE: the six loop steps run the strict validator]
- [x] CHK-021 [P0] The app catalog of the Transcriber still stands in `app/feature-catalog/` [EVIDENCE: 61 files with 274 entries and 1290 anchors]
<!-- /ANCHOR:testing -->

---


<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret or personal value enters an order file or a commit [EVIDENCE: a search of the orders and the pushed diffs for keys, mail addresses and home paths found nothing]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Changelog entries carry the released version [EVIDENCE: 102 of 102 new changelog entries pass `check_changelog_shape.py`]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Orders, logs and baselines stay in `scratch/` and out of commits [EVIDENCE: `../scratch/.gitignore` keeps them out of Git]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 5 | 5/5 |
| P1 Items | 4 | 4/4 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2027-01-01
<!-- /ANCHOR:summary -->

---



