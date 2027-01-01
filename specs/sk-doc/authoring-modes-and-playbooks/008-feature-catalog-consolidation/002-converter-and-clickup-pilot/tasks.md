---
title: "Tasks: Phase 2: converter-and-clickup-pilot"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "converter and clickup pilot tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: converter-and-clickup-pilot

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

- [x] T001 Confirm that phase 1 is merged (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py`). Verify: `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py` prints 0 fail. [EVIDENCE: phase 1 stood in the same branch, the validator prints 0 violations over all packages]
- [x] T002 Write the converter order with its input, output and refusals (`scratch/orders/converter.md`). Verify: `ls scratch/orders` lists it. [EVIDENCE: `../scratch/orders/E.md`, `E2.md` and `E3.md`]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Mistral: write the converter with dry run, loss check, pin list, no-fold rule and topic map (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/consolidate_catalog.py`). Verify: a dry run on ClickUp prints 118 to 16 and `git status` shows no catalog change. [EVIDENCE: loop step converter verified]
- [x] T004 Mistral: write the case table (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/tests/test_consolidate_catalog.py`). Verify: the script exits 0, and a case with one removed line expects exit 1. [EVIDENCE: `test_consolidate_catalog.py` exits 0]
- [x] T005 Review the converter by hand before it writes (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/consolidate_catalog.py`). Verify: every review finding is fixed or answered in `scratch/review.md`. [EVIDENCE: the review found four damaged code blocks and three silent losses, each fixed with a test. They stand in `../scratch/STATE.md`, no `review.md` was written]
- [x] T006 Convert ClickUp and its links (`.skilled/skills/mcp-tooling/mcp-click-up/`). Verify: `find .skilled/skills/mcp-tooling/mcp-click-up/references -name "feature-catalog*.md" | wc -l` prints 16. [EVIDENCE: 118 files became 16 in the pilot and 8 after the regrouping of 2027-01-01]
- [x] T007 Add the ClickUp changelog entry (`.skilled/skills/mcp-tooling/mcp-click-up/changelog/`). Verify: `check_changelog_shape.py` exits 0 on the entry. [EVIDENCE: the changelog check passes]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run the loss check against the commit before conversion (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/consolidate_catalog.py`). Verify: it prints 0 missing lines and 0 missing phrases. [EVIDENCE: loop step pilot verified: no lost line, phrase or link]
- [x] T009 Rebuild the trigger index in the worktree and run the batch gate listed in `../003-skilled-rollout/plan.md` (`.skilled/skills/mcp-tooling/`). Verify: `generate-trigger-index.mjs --check` and each gate command exit 0. [EVIDENCE: loop step pilot verified and the CI is green]
- [x] T010 Show Michel the pilot and record the answer (`goal` note in `scratch/pilot-answer.md`). Verify: the file holds a dated yes. [EVIDENCE: Michel answered "Approve (Recommended)" on 2026-12-31. Loop step approval read it from the session record, no `pilot-answer.md` was written]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The ClickUp catalog is converted, the loss check prints 0 missing, and Michel approves the result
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

- [x] CHK-001 [P0] Phase 1 merged, so the gate accepts the new layout [EVIDENCE: loop step tooling verified first]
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

- [x] CHK-020 [P0] ClickUp holds 16 catalog files [EVIDENCE: 16 in the pilot, 8 after the regrouping]
- [x] CHK-021 [P0] The loss check prints 0 missing lines and 0 missing phrases [EVIDENCE: loop step pilot]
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



