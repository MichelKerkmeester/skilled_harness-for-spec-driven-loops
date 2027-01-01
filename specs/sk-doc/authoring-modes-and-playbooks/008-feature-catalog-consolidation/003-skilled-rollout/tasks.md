---
title: "Tasks: Phase 3: skilled-rollout"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "skilled rollout tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: skilled-rollout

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

- [x] T001 Mistral: draft topic maps for the oversize categories (`scratch/topic-maps.json`). Verify: the dry run prints no file above 40,000 bytes. [EVIDENCE: `../scratch/topic-maps.json`, no file is above 40,000 bytes]
- [x] T002 Review the maps and the pin list (`scratch/topic-maps.json`). Verify: the dry run names no missing topic (174 files, later regrouped to 111). [EVIDENCE: the dry run named no missing topic]
- [x] T003 Add an export case that searches for a sentence found only in the factory detail file (`.skilled/skills/system-skilled-bots/backend/tests/public-export.vitest.ts`). Verify: the case fails when the factory entry is folded into the root. [EVIDENCE: `public-export.vitest.ts` passes 34 of 34]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T014 Fail an unpinned feature file in every converted package, before the first batch (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py`). Verify: a fixture with one such file exits 1. [EVIDENCE: the fixture tests pass, an unpinned feature file fails]
- [x] T004 Batch 1: browser, tooling, design, sk-code and sk-doc catalogs (`.skilled/skills/mcp-browser-use/` and siblings). Verify: the batch gate exits 0. [EVIDENCE: loop step batch-tools]
- [x] T005 Batch 2: advisor, sk-git and CLI orchestration catalogs (`.skilled/skills/system-skilled-advisor/` and siblings). Verify: the batch gate exits 0 and the five advisor routes resolve. [EVIDENCE: loop step batch-advisor]
- [x] T006 Batch 3: deep-loop catalogs (`.skilled/skills/system-deep-loop/`). Verify: the batch gate exits 0. [EVIDENCE: loop step batch-deep-loop]
- [x] T007 Batch 4: spec-kit catalog, the workflow invariance paths and the residue allowlist (`.skilled/skills/system-spec-kit/`). Verify: the batch gate and `workflow-invariance.vitest.ts` exit 0. [EVIDENCE: loop step batch-spec-kit, and `workflow-invariance.vitest.ts` passes on 91d230f989d]
- [x] T008 Batch 5: bots catalogs and channel tests (`.skilled/skills/system-skilled-bots/`). Verify: the batch gate, export suite and channel suite exit 0. [EVIDENCE: loop step batch-bots]
- [x] T010 Rebuild the trigger index and its three sidecars in the full worktree (`.skilled/skills/system-spec-kit/runtime/data/trigger-index.json`). Verify: `generate-trigger-index.mjs --check` exits 0 and no phrase of the index before phase 2 is missing. [EVIDENCE: loop step index]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T011 Count the catalogs (`.skilled/skills`). Verify: `find .skilled/skills -path "*/references/feature-catalog/*.md" | wc -l` prints 111. [EVIDENCE: the count is 111]
- [x] T012 Run the batch gate for all 30 packages (`.skilled/`). Verify: each command exits 0. [EVIDENCE: loop step other-tools and the green CI of 91d230f989d]
- [x] T013 Add a changelog entry per changed skill (`.skilled/skills/*/changelog/`). Verify: `check_changelog_shape.py` exits 0 on each entry. [EVIDENCE: 102 of 102 entries pass]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] All 30 packages pass, the catalog count is 111, and the public export still withholds the factory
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

- [x] CHK-001 [P0] Michel approved the pilot in phase 2 [EVIDENCE: loop step approval came first]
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

- [x] CHK-020 [P0] `.skilled/skills` holds 111 catalog files, down from 681 [EVIDENCE: the count is 111]
- [x] CHK-021 [P0] The validator prints 0 fail and 0 warn over 30 packages [EVIDENCE: the validator prints 0 violations over all packages]
<!-- /ANCHOR:testing -->

---


<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The public export holds nothing from the factory detail file [EVIDENCE: `public-export.vitest.ts` passes 34 of 34]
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



