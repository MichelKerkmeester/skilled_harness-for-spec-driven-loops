---
title: "Feature Specification: Phase 1: dual-layout-tooling"
description: "Teach the catalog validator, link checker, templates and readers to accept one file per category beside the current one file per feature."
trigger_phrases:
  - "dual layout tooling"
  - "phase 1 dual layout tooling"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: dual-layout-tooling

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
| **Phase** | 1 of 4 |
| **Predecessor** | None |
| **Successor** | 002-converter-and-clickup-pilot |
| **Handoff Criteria** | The validator passes every package in both layouts and the link checker fails on a missing heading |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Store each feature catalog category as one file instead of one file per feature specification.

**Scope Boundary**: Tooling, templates and skill text only. No shipped catalog changes layout in this phase.

**Dependencies**:
- None. The phase starts from Skilled `main`.

**Deliverables**:
- A validator that reads category files and feature files
- A link checker that checks headings
- Templates and a create command for the new layout
- Corrected claims in the skill text
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The catalog contract demands one file per feature, and the validator, templates and create command all enforce it. A converted catalog would fail the gate. The link checker drops everything after `#`, so a playbook link to a missing heading would pass unseen.

### Purpose
Both layouts pass the same gate, so catalogs can convert one package at a time.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ find . -type d -name feature-catalog, summed per package from .skilled/skills
packages 30, feature files 651, categories 162, single-feature categories 58
$ python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py
WARN: 3 violation(s) (0 fail, 3 warn, 0 note)
$ rg -n '26 packages|104-orphan' SKILL.md
248:The starting corpus measured 26 packages and 804 leaves.
255:Those four packages carry the measured 104-orphan backlog.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Accept `references/feature-catalog/<category>.md` with one H2 per feature, and features folded into the root file
- Check links to headings in catalog files, in `references/` and in the old folder
- Read test tables per feature in the bots capability report
- Rewrite the templates, skill text, references and create command for the new layout
- Remove the stale package, leaf and backlog counts from `SKILL.md`

### Out of Scope
- Converting a catalog - phase 2 and 3 own that
- Checking headings on links outside catalogs - it would surface unrelated old failures

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py` | Modify | Read features from category files, feature files and the root |
| `.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/tests/test_validator_fixtures.py` | Modify | One table of cases for the new layout |
| `.skilled/skills/sk-doc/shared/scripts/validate_document.py` | Modify | Classify a category file as a catalog document |
| `.skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` | Modify | Check headings on catalog targets |
| `.skilled/skills/system-skilled-bots/scripts/capability-report.cjs` | Modify | Split a category file into features |
| `.skilled/skills/sk-doc/sk-create-feature-catalog/assets/feature-catalog-snippet-template.md` | Modify | Category file scaffold |
| `.skilled/skills/sk-doc/sk-create-feature-catalog/assets/feature-catalog-template.md` | Modify | Root links to headings |
| `.skilled/skills/sk-doc/sk-create-feature-catalog/SKILL.md` | Modify | New contract, stale counts removed |
| `.skilled/skills/sk-doc/sk-create-feature-catalog/references/` | Modify | Examples and pitfalls match the new contract |
| `.skilled/commands/create/assets/create-feature-catalog.yaml` | Modify | Create and update the new layout |
| `.skilled/commands/create/assets/create-feature-catalog-presentation.txt` | Modify | New layout wording |
| `.skilled/commands/create/assets/tests/fixtures/emitted-name-contract.json` | Modify | Required tokens name a category file |
| `.skilled/skills/sk-doc/shared/scripts/check_no_hyphenated_catalog_content.py` | Modify | Check the names of category files too |
| `.skilled/skills/sk-doc/shared/references/` | Modify | Old layout advice in the shared guides |
| `.skilled/skills/system-cli-orchestration/cli-opencode/references/providers-and-models.md` | Modify | The free DeepSeek model joins the roster |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py
.skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs
.skilled/skills/system-skilled-bots/scripts/capability-report.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | The validator accepts both layouts and keeps every check it runs today for each feature |
| REQ-002 | A link into a catalog file whose heading does not exist fails the link checker |
| REQ-003 | The capability report prints the same rows for a feature in either layout |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-004 | Templates, skill text and create command describe only the new layout, with pinned feature files as the one exception |
| REQ-005 | `SKILL.md` states no measured count that the validator can print |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The validator reports 0 fail over all 30 shipped packages
- **SC-002**: The new fixture cases fail on the old validator and pass on the new one
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Dependency | The shared Skilled checkout holds staged bots work of another session | A shared edit could collide | Work in an own worktree and stage named files only |
| Risk | A looser parser lets a broken catalog pass | High | Break one fixture per check and confirm each one fails |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a category file without an H2 fails with the file name
- Maximum input: a category file above 40,000 bytes fails
- Failure path: two features with one heading slug in one file fail
<!-- /ANCHOR:edge-cases -->

---


<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


