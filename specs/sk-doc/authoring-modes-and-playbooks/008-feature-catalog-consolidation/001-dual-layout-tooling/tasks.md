---
title: "Tasks: Phase 1: dual-layout-tooling"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "dual layout tooling tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: dual-layout-tooling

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

- [x] T001 Create a numbered worktree on the external drive from `main` (`/Volumes/ExternalSSD/worktrees/skilled/`). Verify: `git worktree list` prints the new path. [EVIDENCE: worktree 831 on the external drive]
- [x] T002 Record validator output and the capability report rows (`scratch/baseline/`). Verify: `ls scratch/baseline` lists both files. [EVIDENCE: `../scratch/baseline/` holds the validator output, the capability rows and the links]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Lane A, Mistral: add the feature reader and move every check onto it (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py`, `.skilled/skills/sk-doc/shared/scripts/validate_document.py`). Verify: `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py` prints 0 fail. [EVIDENCE: the validator prints 0 violations over all packages]
- [x] T004 Lane A, Mistral: add one table of new layout cases (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/tests/test_validator_fixtures.py`). Verify: the script exits 0, and the new cases fail when the script runs beside `git show main:` of the validator. [EVIDENCE: `test_validator_fixtures.py` exits 0. The script stands in `sk-create-skill/scripts/tests/` since phase 6]
- [x] T005 [P] Lane B, Mistral: check headings on catalog links (`.skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs`). Verify: `--self-test` passes with a missing-heading case that expects a failure. [EVIDENCE: `--self-test` passes, a missing heading fails]
- [x] T006 [P] Lane B, Mistral: split category files into features (`.skilled/skills/system-skilled-bots/scripts/capability-report.cjs`). Verify: the rows equal `scratch/baseline`. [EVIDENCE: loop step tooling verified the rows]
- [x] T007 [P] Lane C, Mistral: rewrite templates, skill text and references (`.skilled/skills/sk-doc/sk-create-feature-catalog/`). Verify: a search of the skill folder for per-feature file advice finds the pinned file rule only. [EVIDENCE: loop step tooling verified, the guide teaches one file per category]
- [x] T008 [P] Lane C, Mistral: update the create command and its token fixture (`.skilled/commands/create/assets/`). Verify: the create command contract tests exit 0. [EVIDENCE: the three create command contract tests pass in loop step merge-mode]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Break each new check once (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/fixtures/`). Verify: every broken fixture exits 1 and names its check. [EVIDENCE: the fixture tests expect each broken fixture to fail and pass]
- [x] T010 Run the catalog, link, sk-doc script and capability report suites (`.github/workflows/sk-doc-script-tests.yml`). Verify: each command exits 0. [EVIDENCE: the Skilled CI of 91d230f989d is green]
- [x] T011 Review the three lane diffs and add the changelog entry (`.skilled/skills/sk-doc/sk-create-feature-catalog/changelog/`). Verify: `check_changelog_shape.py` exits 0 on the entry. [EVIDENCE: the changelog check passes]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The validator passes every package in both layouts and the link checker fails on a missing heading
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

- [x] CHK-001 [P0] None. The phase starts from Skilled `main`. [EVIDENCE: nothing to wait for]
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

- [x] CHK-020 [P0] The validator reports 0 fail over all 30 shipped packages [EVIDENCE: the validator prints 0 violations over all packages]
- [x] CHK-021 [P0] The new fixture cases fail on the old validator and pass on the new one [EVIDENCE: `test_validator_fixtures.py` exits 0 on the new validator, loop step tooling had a red baseline]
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



