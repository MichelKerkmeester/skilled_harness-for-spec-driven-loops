---
title: "Feature Specification: Phase 12: board-design-system"
description: "The chosen design exists as one drawing of 60 kB. This phase makes it the design system of the mode: tokens, parts and views that the generator joins, so no agent writes page code again."
trigger_phrases:
  - "board design system"
  - "phase 12 board design system"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 12: board-design-system

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-31 |
| **Branch** | `worktrees/830-progress-board` |
| **Parent Spec** | ../spec.md |
| **Phase** | 12 of 15 |
| **Predecessor** | 011-board-data-from-records |
| **Successor** | 013-one-command-board |
| **Handoff Criteria** | The built page equals the drawing and `build-previews.cjs --check` prints `previews: current` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 12** of the progress board specification.

**Scope Boundary**: `assets/system/`, `page.cjs`, `DESIGN.md` and the previews.

**Dependencies**:
- 011-board-data-from-records, for the data object
- 010-board-redesign, for the approved drawing

**Deliverables**:
- Tokens, parts and five views of the new design, with a README and a picture per part
- The old parts are gone
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The mode still draws the old look from 144 kB of parts. The new look lives in two loose files, so a second page in this style would mean writing about 60 kB, or 15,000 tokens, again.

### Purpose
Every board gets the approved design from ready parts, and a change of look is a change in one token or one part.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
wc -c app.js style.css in e-final, and the css and js in assets/system
60010 bytes for the new look, 144348 bytes for the old parts
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Split the tokens in colour, type and space, in dark and light, where colour means state only
- Build one folder per part that at least two views use, and one per view
- Keep the header, filters, figures, card, row, graph, replay and panel as parts with a preview
- Remove the old parts, the Roadmap view and what only they used

### Out of Scope
- A framework or a build tool - the pages stay plain files
- Parts nothing uses - they cost reading and upkeep

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/` | Modify | New tokens, parts and views |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs` | Modify | The list of parts to join |
| `.skilled/skills/sk-design/sk-design-loop-artifact/DESIGN.md` | Modify | The rules of the look on one page |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/previews/` | Modify | Rebuilt previews and pictures |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | The built page looks like the drawing in five views and two themes | Pictures of both stand side by side and the operator sees no difference |
| REQ-002 | No colour, size or space stands outside the token files | A test finds no raw value in the parts |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-003 | The parts together are smaller than today | The css and js of `assets/system/` stay under 90 kB |
| REQ-004 | Each part has a README and a picture | `build-previews.cjs --check` prints `previews: current` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The generator draws the approved page from parts, with no page code written by an agent
- **SC-002**: A new accent or state colour is a change in one token file
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | The split changes the look by accident | Med | Compare pictures after each view, not at the end |
| Risk | Many small folders make the system slow to read | Med | A part needs two users or a view, else it stays inside its view |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None. The List replaces the Roadmap. What goes is the line with one stop per group.
<!-- /ANCHOR:questions -->

---


