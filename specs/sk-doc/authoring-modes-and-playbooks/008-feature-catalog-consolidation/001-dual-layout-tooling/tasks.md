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

- [ ] T001 Create a numbered worktree on the external drive from `main` (`/Volumes/ExternalSSD/worktrees/skilled/`). Verify: `git worktree list` prints the new path.
- [ ] T002 Record validator output and the capability report rows (`scratch/baseline/`). Verify: `ls scratch/baseline` lists both files.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Lane A, Mistral: add the feature reader and move every check onto it (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py`, `.skilled/skills/sk-doc/shared/scripts/validate_document.py`). Verify: `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py` prints 0 fail.
- [ ] T004 Lane A, Mistral: add one table of new layout cases (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/tests/test_validator_fixtures.py`). Verify: the script exits 0, and the new cases fail when the script runs beside `git show main:` of the validator.
- [ ] T005 [P] Lane B, Mistral: check headings on catalog links (`.skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs`). Verify: `--self-test` passes with a missing-heading case that expects a failure.
- [ ] T006 [P] Lane B, Mistral: split category files into features (`.skilled/skills/system-skilled-bots/scripts/capability-report.cjs`). Verify: the rows equal `scratch/baseline`.
- [ ] T007 [P] Lane C, Mistral: rewrite templates, skill text and references (`.skilled/skills/sk-doc/sk-create-feature-catalog/`). Verify: a search of the skill folder for per-feature file advice finds the pinned file rule only.
- [ ] T008 [P] Lane C, Mistral: update the create command and its token fixture (`.skilled/commands/create/assets/`). Verify: the create command contract tests exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T009 Break each new check once (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/fixtures/`). Verify: every broken fixture exits 1 and names its check.
- [ ] T010 Run the catalog, link, sk-doc script and capability report suites (`.github/workflows/sk-doc-script-tests.yml`). Verify: each command exits 0.
- [ ] T011 Review the three lane diffs and add the changelog entry (`.skilled/skills/sk-doc/sk-create-feature-catalog/changelog/`). Verify: `check_changelog_shape.py` exits 0 on the entry.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The validator passes every package in both layouts and the link checker fails on a missing heading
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

- [ ] CHK-001 [P0] None. The phase starts from Skilled `main`.
- [ ] CHK-002 [P1] A Vibe run on `mistral-5-flash` finishes with exit code 0
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The comment hygiene check passes on changed code
- [ ] CHK-011 [P1] No case or option serves an unlikely failure
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] The validator reports 0 fail over all 30 shipped packages
- [ ] CHK-021 [P0] The new fixture cases fail on the old validator and pass on the new one
<!-- /ANCHOR:testing -->

---


<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No secret or personal value enters an order file or a commit
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Changelog entries carry the released version
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Orders, logs and baselines stay in `scratch/` and out of commits
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|---|---|---|
| P0 Items | 5 | 0/5 |
| P1 Items | 4 | 0/4 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not verified yet
<!-- /ANCHOR:summary -->

---



