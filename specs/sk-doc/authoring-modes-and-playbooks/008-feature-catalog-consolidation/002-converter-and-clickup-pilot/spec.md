---
title: "Feature Specification: Phase 2: converter-and-clickup-pilot"
description: "Build one script that merges feature files into category files without losing content, and prove it on the ClickUp catalog."
trigger_phrases:
  - "converter and clickup pilot"
  - "phase 2 converter and clickup pilot"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: converter-and-clickup-pilot

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-31 |
| **Branch** | `main`, built in a numbered worktree |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 4 |
| **Predecessor** | 001-dual-layout-tooling |
| **Successor** | 003-skilled-rollout |
| **Handoff Criteria** | The ClickUp catalog is converted, the loss check prints 0 missing, and Michel approves the result |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Store each feature catalog category as one file instead of one file per feature specification.

**Scope Boundary**: The converter and the ClickUp catalog with its inbound links. No other package changes.

**Dependencies**:
- Phase 1 merged, so the gate accepts the new layout

**Deliverables**:
- `consolidate_catalog.py` with a dry run and a loss check
- The ClickUp catalog in 16 files
- A before and after view for Michel
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
ClickUp has 117 feature files, each with its own frontmatter and closing metadata. Rewriting files with a model would risk changed facts and costs tokens for work that is purely mechanical.

### Purpose
A repeatable script converts a package and proves that no fact was lost.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ headings over all 651 feature files
650 OVERVIEW, HOW IT WORKS, SOURCE FILES, SOURCE METADATA
  1 OVERVIEW, HOW IT WORKS, SOURCE FILES, KEY BEHAVIORS, RELATED CATALOG ENTRIES, INVARIANTS
duplicate titles inside one category: 0
$ target count at a 40,000 byte limit
mcp-tooling/mcp-click-up: 118 -> 16
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Merge each category into one file with one H2 per feature
- Carry every trigger phrase into the category file, without duplicates
- Keep related links that cross a category and drop the repeated group and path lines
- Rewrite every inbound link to the new file and heading
- Fold a single-feature category into the root while the root stays within 40,000 bytes, except in `sk-git` and the advisor, whose generated route lists skip the root file
- Split a larger category by a topic map that a person can read

### Out of Scope
- Rewriting prose - conversion must be provable line by line
- Dropping the ClickUp server parameter tables - they are content readers use

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/consolidate_catalog.py` | Create | Without it 651 files need hand merging |
| `.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/tests/test_consolidate_catalog.py` | Create | Loss, links, split and pin cases in one table |
| `.skilled/skills/mcp-tooling/mcp-click-up/references/` | Modify | 118 files of `feature-catalog/` become 16 here |
| `.skilled/skills/mcp-tooling/mcp-click-up/manual-testing-playbook/` | Modify | Links point to headings |
| `.skilled/skills/system-spec-kit/runtime/data/trigger-index.json` | Modify | Generator output with its three sidecar fixtures |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/fixtures/lane-residue-allowlist.json` | Modify | New path of the ClickUp entry |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/consolidate_catalog.py
.skilled/skills/mcp-tooling/mcp-click-up/feature-catalog/FEATURE-CATALOG.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | The converter proves that every body line, table row and trigger phrase of the source is present after conversion, apart from a printed list of dropped metadata lines |
| REQ-002 | Every inbound link to a removed file points to the matching heading |
| REQ-003 | The converter gives a feature on its pin list a file of its own, `references/feature-catalog/<category>-<feature>.md`, and never folds in a package whose `leaf-manifest.config.json` lists `feature-catalog` as a leaf root |
| REQ-004 | Michel approves the pilot before phase 3 starts |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-005 | A second run on a converted package changes nothing |
| REQ-006 | The dry run writes nothing |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: ClickUp holds 16 catalog files
- **SC-002**: The loss check prints 0 missing lines and 0 missing phrases
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Dependency | Phase 1 gate | The converted catalog cannot pass | Finish phase 1 first |
| Risk | A merge drops a fact without notice | High | The loss check compares against the git version of the source, not the converter output |
| Risk | Whole-file reads cost more than one feature file | Medium | The skill text tells readers to search the heading and read that range |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a package without categories is left alone and exits 0
- Maximum input: a single feature above the limit stays in its own file and is reported
- Failure path: a lost line exits 1 before any file is removed
<!-- /ANCHOR:edge-cases -->

---


<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


