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

- [ ] T001 Mistral: draft topic maps for the oversize categories (`scratch/topic-maps.json`). Verify: the dry run prints no file above 40,000 bytes.
- [ ] T002 Review the maps and the pin list (`scratch/topic-maps.json`). Verify: the dry run totals 169 files including ClickUp.
- [ ] T003 Add an export case that searches for a sentence found only in the factory detail file (`.skilled/skills/system-skilled-bots/backend/tests/public-export.vitest.ts`). Verify: the case fails when the factory entry is folded into the root.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T014 Fail an unpinned feature file in every converted package, before the first batch (`.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py`). Verify: a fixture with one such file exits 1.
- [ ] T004 Batch 1: browser, tooling, design, sk-code and sk-doc catalogs (`.skilled/skills/mcp-browser-use/` and siblings). Verify: the batch gate exits 0.
- [ ] T005 Batch 2: advisor, sk-git and CLI orchestration catalogs (`.skilled/skills/system-skilled-advisor/` and siblings). Verify: the batch gate exits 0 and the five advisor routes resolve.
- [ ] T006 Batch 3: deep-loop catalogs (`.skilled/skills/system-deep-loop/`). Verify: the batch gate exits 0.
- [ ] T007 Batch 4: spec-kit catalog, the workflow invariance paths and the residue allowlist (`.skilled/skills/system-spec-kit/`). Verify: the batch gate and `workflow-invariance.vitest.ts` exit 0.
- [ ] T008 Batch 5: bots catalogs and channel tests (`.skilled/skills/system-skilled-bots/`). Verify: the batch gate, export suite and channel suite exit 0.
- [ ] T010 Rebuild the trigger index and its three sidecars in the full worktree (`.skilled/skills/system-spec-kit/runtime/data/trigger-index.json`). Verify: `generate-trigger-index.mjs --check` exits 0 and no phrase of the index before phase 2 is missing.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T011 Count the catalogs (`.skilled/skills`). Verify: `find .skilled/skills -path "*/references/feature-catalog*.md" | wc -l` prints 169.
- [ ] T012 Run the batch gate for all 30 packages (`.skilled/`). Verify: each command exits 0.
- [ ] T013 Add a changelog entry per changed skill (`.skilled/skills/*/changelog/`). Verify: `check_changelog_shape.py` exits 0 on each entry.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] All 30 packages pass, the catalog count is 169, and the public export still withholds the factory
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

- [ ] CHK-001 [P0] Michel approved the pilot in phase 2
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

- [ ] CHK-020 [P0] `.skilled/skills` holds 169 catalog files, down from 681
- [ ] CHK-021 [P0] The validator prints 0 fail and 0 warn over 30 packages
<!-- /ANCHOR:testing -->

---


<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] The public export holds nothing from the factory detail file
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



