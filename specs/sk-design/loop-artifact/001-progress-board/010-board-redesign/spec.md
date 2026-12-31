---
title: "Feature Specification: Phase 10: board-redesign"
description: "The operator found the first board too plain and chose a new design in several rounds. This phase fixes that design, so the next phases build one agreed page."
trigger_phrases:
  - "board redesign"
  - "phase 10 board redesign"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 10: board-redesign

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-31 |
| **Branch** | `worktrees/830-progress-board` |
| **Parent Spec** | ../spec.md |
| **Phase** | 10 of 15 |
| **Predecessor** | 009-review-progress-board-build |
| **Successor** | 011-board-data-from-records |
| **Handoff Criteria** | The operator approved the page and `e-final/` holds its script, style and notes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 10** of the progress board specification.

**Scope Boundary**: drawings and one example page. The mode itself does not change here.

**Dependencies**:
- The seven reference pictures in `scratch/designs/references/`

**Deliverables**:
- `scratch/designs/e-final/` with `app.js`, `style.css`, `data.cjs` and `DESIGN-NOTES.md`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The first board had one look, a roadmap that said little and a kanban without order or workers. The operator asked for a new design after the open source boards they had approved.

### Purpose
One approved design with five views, two themes and the real data of a large packet.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
node scratch/designs/e-final/over.cjs
edges done
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Draw Overview, Board, List, Graph with a replay and Decisions in one page
- Use the colours of repolens, the header of plandeck and one meaning per colour
- Show folder names, paths, the order of the work and the agents with model, effort and command line

### Out of Scope
- A change to the mode - phases 011 to 014 own it
- Private data in the repository - the example with real data stays outside it

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `specs/sk-design/loop-artifact/001-progress-board/010-board-redesign/scratch/designs/e-final/` | Create | The chosen design with sample data |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | The page shows the five views in dark and light without a script error, a sideways scroll or text below 4.5 to 1 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-002 | The operator approves the page |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node shot.cjs` and `node over.cjs` report no fault on the sample data and on a packet of 159 phases
- **SC-002**: The operator said yes to the page
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | The drawing and the built mode drift apart | Med | Phase 012 compares pictures of both |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: A packet of 159 phases opens as one page of at most 200 kB.

### Security
- **NFR-S01**: The page loads nothing from outside, and real data never enters the repository.

### Reliability
- **NFR-R01**: The page works from a file, without a server.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a column without items says that nothing is there.
- Maximum input: above 60 items the graph opens on open work and finished groups start folded.
- Failure path: an unknown state stands in Trouble with its reason.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | One page, two files, no change to the mode |
| Risk | 4/25 | Drawings only |
| Research | 14/20 | Five open source boards, ClickUp and Notion |
| **Total** | **28/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does the operator approve the page as it stands on 31 December 2026?
<!-- /ANCHOR:questions -->

---


