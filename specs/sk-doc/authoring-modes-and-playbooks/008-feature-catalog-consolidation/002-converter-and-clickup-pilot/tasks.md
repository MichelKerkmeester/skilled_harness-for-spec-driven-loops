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

- [ ] T001 Confirm that phase 1 is merged (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py`). Verify: `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py` prints 0 fail.
- [ ] T002 Write the converter order with its input, output and refusals (`scratch/orders/converter.md`). Verify: `ls scratch/orders` lists it.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T003 Mistral: write the converter with dry run, loss check, pin list, no-fold rule and topic map (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/consolidate_catalog.py`). Verify: a dry run on ClickUp prints 118 to 16 and `git status` shows no catalog change.
- [ ] T004 Mistral: write the case table (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/tests/test_consolidate_catalog.py`). Verify: the script exits 0, and a case with one removed line expects exit 1.
- [ ] T005 Review the converter by hand before it writes (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/consolidate_catalog.py`). Verify: every review finding is fixed or answered in `scratch/review.md`.
- [ ] T006 Convert ClickUp and its links (`.skilled/skills/mcp-tooling/mcp-click-up/`). Verify: `find .skilled/skills/mcp-tooling/mcp-click-up/references -name "feature-catalog*.md" | wc -l` prints 16.
- [ ] T007 Add the ClickUp changelog entry (`.skilled/skills/mcp-tooling/mcp-click-up/changelog/`). Verify: `check_changelog_shape.py` exits 0 on the entry.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T008 Run the loss check against the commit before conversion (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/consolidate_catalog.py`). Verify: it prints 0 missing lines and 0 missing phrases.
- [ ] T009 Rebuild the trigger index in the worktree and run the batch gate listed in `../003-skilled-rollout/plan.md` (`.skilled/skills/mcp-tooling/`). Verify: `generate-trigger-index.mjs --check` and each gate command exit 0.
- [ ] T010 Show Michel the pilot and record the answer (`goal` note in `scratch/pilot-answer.md`). Verify: the file holds a dated yes.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The ClickUp catalog is converted, the loss check prints 0 missing, and Michel approves the result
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

- [ ] CHK-001 [P0] Phase 1 merged, so the gate accepts the new layout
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

- [ ] CHK-020 [P0] ClickUp holds 16 catalog files
- [ ] CHK-021 [P0] The loss check prints 0 missing lines and 0 missing phrases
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



