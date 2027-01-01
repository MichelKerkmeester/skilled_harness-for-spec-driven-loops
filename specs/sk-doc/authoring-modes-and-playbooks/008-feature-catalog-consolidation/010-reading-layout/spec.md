---
title: "Feature Specification: Phase 10: reading-layout"
description: "Every feature catalog has tables in its index and one short shape for each feature."
trigger_phrases:
  - "catalog reading layout"
  - "phase 10 reading layout"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 10: reading-layout

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2027-01-01 |
| **Branch** | `main`, built in a numbered worktree |
| **Parent Spec** | ../spec.md |
| **Phase** | 10 of 10 |
| **Predecessor** | 009-file-names |
| **Successor** | None |
| **Handoff Criteria** | The validator asks for the layout and every system with a catalog has it |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 10** of the feature catalog consolidation.

**Scope Boundary**: How a catalog reads. File names stay, apart from two catalogs that get a second detail file. Facts stay.

**Dependencies**:
- Phases 1 to 9 are closed and on main

**Deliverables**:
- The layout in the templates, the guide, the create command and the validator
- A script for the mechanical part
- The catalogs of Skilled and of the other systems in the new layout
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A reader had to work to find a feature. The index took about 14 lines per feature and its summaries had 265 characters in the middle. Two in three features opened with the index sentence again. Long paragraphs held the behavior, and one in six features named a whole folder as its test. Michel asked on 2027-01-01 for a better layout and approved the proposal with "Build and convert all".

### Purpose
Someone who does not know a system finds a feature in the index within seconds and reads in its section what it is for, how it works and where it stops.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
Skilled at 732162d333e: 30 indexes with 8425 lines, 81 detail files, 613 features
393 features repeat the index sentence, 101 name only the playbook folder as test
80 behavior parts hold a paragraph over 90 words
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- The index: two sentences, a category table, one feature table per category, one sentence of at most 160 characters per feature
- The detail files: a feature list, then opening, example, How it works, Limits, one Source table and Related for each feature
- Features whose detail stood in the index move to a detail file
- The validator, the templates, the guide, the create command and the capability report of the bots
- HolyArrs, Transcriber with its app catalog, Moneybird, Proton, Media Editor, Sync Loop, Product Owner and Document Writer, with their Barter copies

### Out of Scope
- New facts about a feature
- Playbook scenarios, apart from their links to a feature

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/*/references/feature-catalog/` | Modify | 30 catalogs |
| `.skilled/skills/sk-doc/sk-create-skill/` | Modify | Templates, guide, validator, layout script |
| `.skilled/skills/system-skilled-bots/scripts/capability-report.cjs` | Modify | Reads the Source tables |
| `AI Systems/` | Modify | The catalogs of eight systems |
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
| REQ-001 | No command, path, option, number or condition of a catalog is lost |
| REQ-002 | The validator refuses a catalog that does not have the layout |
| REQ-003 | Each feature names an existing test or scenario, or says that it has none |
| REQ-004 | The own checks of each system pass before its change lands |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-005 | Each public repository and its Barter copy hold the same catalogs |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Every catalog passes the validator with the layout rules
- **SC-002**: The fact check finds nothing lost, and each dropped item has a reason that was read
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | A rewritten sentence changes the meaning | High | A check on each command, name and number, then the lead reads a sample of each package against the old text |
| Risk | A scenario is named that does not test the feature | Medium | Workers open the scenario before they name it, and the sample covers the Source tables |
| Risk | Active sessions work in HolyArrs and the Transcriber | High | Own worktrees, a message before and after |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- A catalog with one file per feature keeps that layout until someone converts it
- A feature that another document explains: its row may link to that document
- Failure path: a failing check of one system stops that system only
<!-- /ANCHOR:edge-cases -->

---


<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


