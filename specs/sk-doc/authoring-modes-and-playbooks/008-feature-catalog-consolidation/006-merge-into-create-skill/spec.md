---
title: "Feature Specification: Phase 6: merge-into-create-skill"
description: "The feature catalog mode becomes part of sk-create-skill, and the create command stays."
trigger_phrases:
  - "merge into create skill"
  - "phase 6 merge into create skill"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 6: merge-into-create-skill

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
| **Phase** | 6 of 6 |
| **Predecessor** | 005-benchmark-into-playbook |
| **Successor** | None |
| **Handoff Criteria** | The sk-create-feature-catalog folder is gone and /create:feature-catalog works through sk-create-skill |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6** of the Finish the catalog and benchmark consolidation specification.

**Scope Boundary**: [To be defined during planning]

**Dependencies**:
- [To be defined during planning]

**Deliverables**:
- [To be defined during planning]
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A catalog is now part of the references of a skill, yet sk-doc still has a mode of its own for it. That mode carries its own router, readme, playbook, changelog and route entries, which must agree with the mode that creates skills.

### Purpose
One mode creates a skill with everything that belongs in its references.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -l sk-create-feature-catalog over .skilled and the runtime folders, without changelogs and benchmark reports
49 files
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Move the catalog templates, scripts, guide text and playbook scenarios into `sk-create-skill`
- Point `/create:feature-catalog` at the new owner and keep its arguments
- Keep every trigger phrase of the old mode on the new owner
- Let `fork/check-skills.sh` in HolyArrs find the validator at the new path before the merge is pushed, because it calls the old path today
- Remove the old mode from the registry, routers, advisor tables, tests and CI paths

### Out of Scope
- Removing `/create:feature-catalog` - it also serves apps that are not skills, such as the Transcriber
- Old changelog entries - they move unchanged and are not rewritten

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-doc/sk-create-feature-catalog/` | Delete | Content moves to the new owner |
| `.skilled/skills/sk-doc/sk-create-skill/` | Modify | Catalog section, templates and scripts |
| `.skilled/skills/sk-doc/mode-registry.json, hub-router.json and command-metadata.json` | Modify | One mode less |
| `.skilled/skills/system-skilled-advisor/runtime/` | Modify | Owner of the command |
| `.skilled/commands/create/` | Modify | Resource paths |
| `.github/workflows/sk-doc-script-tests.yml` | Modify | Script paths |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/sk-doc/mode-registry.json
.skilled/commands/create/feature-catalog.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | A request for a feature catalog reaches `sk-create-skill` through the command, the hub router and the advisor |
| REQ-002 | The catalog validator, link checks and CI run from the new place |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-003 | No current file outside changelogs and specs names the old mode |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `parent-skill-check.cjs` passes for sk-doc
- **SC-002**: A search for `sk-create-feature-catalog` outside changelogs, specs and reports finds nothing
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Dependency | Phases 3 and 5 | Paths would move under running work | Run this phase last |
| Risk | A catalog request no longer finds its workflow | High | Route the old trigger phrases in a test before and after |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: the command without a skill name asks as it does today
- Maximum input: not applicable, the content is one mode folder
- Failure path: a failing route test keeps the old mode in place
<!-- /ANCHOR:edge-cases -->

---


<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


