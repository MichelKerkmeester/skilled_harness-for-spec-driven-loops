---
title: "Feature Specification: Phase 21: state-pictures"
description: "The design system folder shows a picture for each state of a part and of a page."
trigger_phrases:
  - "state pictures"
  - "phase 21 state pictures"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 21: state-pictures

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-27 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 21 of 22 |
| **Predecessor** | 020-readme-and-commands |
| **Successor** | 022-one-call-refresh |
| **Handoff Criteria** | Every criterion is Met and the change is on main |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 21** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: Test frames, pictures, the folder scripts and the pages of the design system. No part of the app looks or acts differently.

**Dependencies**:
- Phase 19, which moves the folder
- Phase 18, whose frames and checks this phase extends

**Deliverables**:
- One picture for each state of a part and a page
- Test frames for the states that have none
- A check that fails when a state has no picture
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
### Problem Statement

A part has one picture that holds all its recorded states together, so a page cannot show one state beside its text. Ten parts record only one state or none, though the code draws more. Five pages of the app have one picture.

### Purpose

A person finds each look of a part as its own picture, and a new state cannot arrive without one.
<!-- /ANCHOR:problem -->
<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ find .skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/components -name '*.png' | wc -l
35
$ find .skilled/skills/system-skilled-bots/runtime/bots-tui/design-system/pages -name '*.png' | wc -l
43
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
### In Scope

- List the states that the code of each part and page can draw
- Record a test frame for each state that has none
- Draw one picture for each state and show it on the page of its part
- Let the check fail when a state has no picture

### Out of Scope

- A state that the code cannot draw - a picture may not invent one
- A change of the look of a part - faults found go on a list

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/system-skilled-bots/app/tests/gallery/` | Modify | Frames for the missing states |
| `.skilled/skills/system-skilled-bots/app/tests/golden/` | Modify | Frames for the missing states of pages |
| `.skilled/skills/system-skilled-bots/app/scripts/component_pictures.py` | Modify | Draws one picture for each state |
| `.skilled/skills/system-skilled-bots/app/design-system/` | Modify | Pictures, manifests, pages and scripts |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/references/design-system/` | Modify | The recipes name the new step |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | Each state that the code of a part or page can draw has a test frame and its own picture |
| REQ-002 | A check fails and names the state when its picture is missing or old |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-003 | The README of each part and page shows its states with a name |
| REQ-004 | Every picture is looked at by eye and compared with the list of states |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The folder checks print `issues 0`.
- **SC-002**: The list of states and the list of pictures have the same length.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | The list of states is read from the code by hand and misses one | Med | Take it from the enums and branches, and let a second run read it |
| Risk | Many pictures make the repository larger | Low | Measure the size, the pictures are small PNG files |
| Dependency | Pillow for drawing | Low | Only needed to draw |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

- **NFR-P01**: The checks need no picture library.
- **NFR-S01**: Frames hold invented data only.
- **NFR-R01**: The checks give the same result on macOS and Linux.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `activity-row` and `key-fit` draw nothing alone, so they show the states of the part that uses them
- Maximum input: a part with many states shows them in groups
- Failure path: a state removed from the code fails the check until its picture goes
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Triggers |
|---|---|---|
| Scope | 14/25 | About 40 parts and pages, frames and pictures |
| Risk | 3/25 | Tests and documents only |
| Research | 8/20 | The states come from reading the code |
| **Total** | **25/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
