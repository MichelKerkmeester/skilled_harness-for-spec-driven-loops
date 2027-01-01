---
title: "Feature Specification: Phase 9: file-names"
description: "Every feature catalog names its detail files features.md or features--<subject>.md."
trigger_phrases:
  - "catalog file names"
  - "phase 9 file names"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 9: file-names

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2027-01-01 |
| **Branch** | `main`, built in a numbered worktree |
| **Parent Spec** | ../spec.md |
| **Phase** | 9 of 10 |
| **Predecessor** | 008-other-systems |
| **Successor** | 010-reading-layout |
| **Handoff Criteria** | The validator accepts only the new names and every system with a catalog uses them |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 9** of the feature catalog consolidation.

**Scope Boundary**: File names of detail files and the paths that name them. No catalog text changes.

**Dependencies**:
- Phases 1 to 8 are closed and on main

**Deliverables**:
- The renamed files in Skilled and in the other systems
- One naming rule in the guide, the templates, the converter and the validator
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Only `feature-catalog.md` had a fixed name. Of the catalogs with one detail file, eight called it `features.md` and nine used a subject name. Michel saw this on 2027-01-01 and chose the rule: "features | subject file? features--{subject}".

### Purpose
A folder listing shows what each catalog file is.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rename.py on Skilled at cebd0a08df2, without writing
80 files renamed, 794 files edited, 2384 paths and 603 link labels
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- One detail file is `features.md`, several are `features--<subject>.md`, the index keeps its name
- Every link, route, alias, allowlist and export rule that names a renamed file
- The guide, the templates, the create command, the converter and the validator
- HolyArrs, Transcriber with its app catalog, Moneybird, Proton, Media Editor, Sync Loop, Product Owner and Document Writer, with their Barter copies

### Out of Scope
- What a catalog says about a feature
- Names in changelogs, specs and run reports, because they record the past

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/*/references/feature-catalog/` | Rename | 80 detail files |
| `.skilled/skills/sk-doc/sk-create-skill/` | Modify | Rule, converter, validator |
| `AI Systems/` | Rename | The catalogs of eight systems |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/sk-doc/sk-create-skill/scripts/validate_catalog_package.py
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | No line, phrase, code block or link of a catalog is lost |
| REQ-002 | The validator refuses a detail file with any other name |
| REQ-003 | The own checks of each system pass before its change lands |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-004 | Each public repository and its Barter copy hold the same names |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Every catalog passes the validator with the name rule
- **SC-002**: A catalog with a wrong name fails the validator
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | A short name such as `status.md` also names other files | High | The rename resolves each path on disk before it changes a word |
| Risk | Active sessions work in HolyArrs and the Transcriber | High | Own worktrees, a message before and after |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a catalog that holds only the index keeps it
- A second detail file: `features.md` gets a subject name then
- Failure path: a failing check of one system stops that system only
<!-- /ANCHOR:edge-cases -->

---


<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


