---
title: "Feature Specification: Phase 17: before-and-after-page"
description: "A board shows the state of the work and not what it means for its user. This phase adds a view that tells before, change and after in plain words."
trigger_phrases:
  - "before and after page"
  - "phase 17 before and after page"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 17: before-and-after-page

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2027-01-01 |
| **Branch** | `worktrees/830-progress-board` |
| **Parent Spec** | ../spec.md |
| **Phase** | 17 of 19 |
| **Predecessor** | 016-readable-design-system |
| **Successor** | 018-cheap-updates |
| **Handoff Criteria** | A topic written with one command stands on the page, and a board without one looks as before |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 17** of the progress board specification.

**Scope Boundary**: one part of Overview, one form of `note`, the phone layout and the docs that name them.

**Dependencies**:
- 016-readable-design-system

**Deliverables**:
- The part Before and after on the view Overview, with its README and picture
- `note --change` with the privacy scan over its texts
- Writing rules for a before and after in plain words
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The five views say what is done, running and open. None says how the thing worked before, what changed and how it works now, so a reader who only uses the result has to ask in chat.

### Purpose
A reader who never saw the work understands from one page what is different for them.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs note --change x --packet <folder>
usage: node board.cjs <ask|set|note|build|published|todo|check|status|show> --packet <dir> [options]
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- One part of Overview, left out while the notes hold no topic
- One command that writes a topic with its three texts and its specs
- A bottom bar on a phone with evenly spaced links, and the same space above it on every page
- List heads that grow with a long title
- The writing guide, catalog, command reference and changelog

### Out of Scope
- Texts written by the generator - only somebody who read the work can tell the story
- A new look for the other views

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/organisms/changes/` | Create | The part, its README and picture |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/pages/` | Modify | Decisions, List and Overview |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/atoms/base/media.css` | Modify | The bottom bar and the space above it |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Modify | The `--change` form |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs` | Modify | The stored list |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs` | Modify | The scan of the texts |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/writing-notes.md` | Modify | The writing rules |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | One command writes a topic | The test `a before and after stands on the page` passes |
| REQ-002 | No private text reaches the page | The same test plants an address in the last text and the build refuses |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-003 | A board keeps five views | The bar shows five links with and without a topic |
| REQ-005 | A topic lists its related specs | The same test stores the ids and refuses one that is not on the board |
| REQ-006 | Every page ends 24 px above the bar | Measured on five views at 320 and 393 px with the home bar of a phone |
| REQ-007 | A long group title fits its head | It takes at most three lines, and icon and count stay on the first |
| REQ-004 | The texts are easy to read | `references/writing-notes.md` section 5 asks for plain words and the Human Voice Rules |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The view reads well on a desktop and on a phone of 390 px
- **SC-002**: All board tests pass
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | A text claims more than the work does | Medium | The guide asks to read the records first and to leave out open work |
| Dependency | The design system of phase 016 | Low | The part uses its parts and tokens |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---


