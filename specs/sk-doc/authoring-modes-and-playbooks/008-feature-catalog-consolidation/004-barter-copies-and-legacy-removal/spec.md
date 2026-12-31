---
title: "Feature Specification: Phase 4: barter-copies-and-legacy-removal"
description: "Bring the vendored catalog copies in Product Owner and Document Writer to the new layout and remove leftover text about the old one."
trigger_phrases:
  - "barter copies and legacy removal"
  - "phase 4 barter copies and legacy removal"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: barter-copies-and-legacy-removal

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-31 |
| **Branch** | `main`, built in a numbered worktree |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 4 |
| **Predecessor** | 003-skilled-rollout |
| **Successor** | None |
| **Handoff Criteria** | Both Barter systems match the pushed Skilled version and pass their gates |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Store each feature catalog category as one file instead of one file per feature specification.

**Scope Boundary**: Vendored copies in two Barter systems, and leftover old layout text in Skilled.

**Dependencies**:
- Phase 3 pushed to Skilled, because the vendor tool must pin a public commit

**Deliverables**:
- Updated copies in Product Owner and Document Writer
- No old layout text outside changelogs
- A list of other catalogs that could follow
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Product Owner and Document Writer track 414 catalog files, nearly all copied from Skilled. They stay heavy until each system syncs, and hand edits there would break the vendor pin.

### Purpose
Both Barter systems carry the smaller catalogs through their normal sync.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ git ls-files, catalog files per system
Barter - Product Owner 211, Barter - Document Writer 203
$ diff -rq against Skilled for ClickUp and the four browser catalogs
0 differing files in both systems
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Sync both systems with their own `vendor-sync.py`
- Run each system gate and the Sync Loop format gate
- Remove text that still teaches one file per feature
- List the other catalogs that use the old layout with their file counts

### Out of Scope
- Transcriber, Media Editor, Sync Loop, Proton and HolyArrs catalogs - they have own owners, checks and active work
- Live Claude Projects - feature catalogs are not Project knowledge files

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `AI Systems/Barter - Product Owner/mcp-*/` | Modify | Vendor sync output |
| `AI Systems/Barter - Document Writer/mcp-*/` | Modify | Vendor sync output |
| `.skilled/skills/sk-doc/sk-create-feature-catalog/references/common-pitfalls.md` | Modify | Old layout advice removed |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/sk-doc/sk-create-feature-catalog/references/common-pitfalls.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | Both copies come from `vendor-sync.py` and pin a commit that exists on the Skilled remote |
| REQ-002 | Both systems pass their own gates after the sync |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-003 | No current Skilled document outside changelogs teaches one file per feature as the default |
| REQ-004 | The other catalogs are listed with counts, so Michel can choose the next one |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `vendor-sync.py status` reports both systems level with Skilled
- **SC-002**: ClickUp holds 16 catalog files in each system
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Dependency | Phase 3 on the Skilled remote | The pin would name an unpublished commit | Push Skilled first |
| Risk | A sync also brings unrelated upstream changes | Medium | Read the status first and report what else moves |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a system that is already level changes nothing
- Maximum input: both systems sync one after the other, never together
- Failure path: a failing system gate stops that commit and leaves the other system alone
<!-- /ANCHOR:edge-cases -->

---


<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


