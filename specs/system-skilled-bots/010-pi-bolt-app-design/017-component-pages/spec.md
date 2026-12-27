---
title: "Feature Specification: Phase 17: component-pages"
description: "Every part of the terminal app has a page, a picture and a link to its source."
trigger_phrases:
  - "component pages"
  - "phase 17 component pages"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 17: component-pages

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-26 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 17 of 18 |
| **Predecessor** | 016-linux-servers |
| **Successor** | 018-design-system-folder |
| **Handoff Criteria** | Every criterion is Met and the change is on main |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 17** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: Documents, pictures and the test that holds them to the code. No part of the app looks or acts differently.

**Dependencies**:
- The bots code of 2026-12-26, because several parts changed in it
- The gallery test, which already draws every state of every part

**Deliverables**:
- A folder per part with a page, a link to its picture and a link to its source
- A script that draws the pictures from the frames of the gallery
- A test that fails when a page, a picture or a link is missing or out of date
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
### Problem Statement

The terminal app has 35 parts and no place that shows what each one looks like, when to use it and when to use another. The one list there is has 34 parts, names one that no longer exists and lacks two that do. It has no picture.

### Purpose

Every part of the terminal app has a page, a picture and a link to its source.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -c '^    \("' .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/gallery.rs
35
$ git ls-files .skilled/skills/system-skilled-bots/assets/screenshots/components
.skilled/skills/system-skilled-bots/assets/screenshots/components/index.md
$ sed -n 3p .skilled/skills/system-skilled-bots/assets/screenshots/components/index.md
description: "The 34 visual parts of the bots-ui terminal screen, each with its file, its inputs, its gallery states and the style roles it reads."
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
### In Scope

- Write one page per part, for a reader who knows no Rust
- Draw one picture per part that shows all its states
- Link each page to its picture and its source
- Let the gallery test compare pages, links and pictures with the code
- Take the old list out and point its readers to the new folder

### Out of Scope

- A change of any part or colour - this phase describes the app as it is
- A web page that shows all parts - the operator asked for folders with a picture and a page
- Pictures in 256 colours, 16 colours or ASCII - the page says in words what changes there

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/components/` | Create | The index and a folder per part |
| `.skilled/skills/system-skilled-bots/assets/screenshots/components/` | Modify | The pictures come, the old list goes |
| `.skilled/skills/system-skilled-bots/scripts/component_pictures.py` | Create | Draws the pictures without a browser |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/gallery.rs` | Modify | Writes the frames and holds the folder to the code |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/gallery/pages.rs` | Create | The comparison itself |
| `.gitignore` | Modify | Lets these pictures in |
| `.skilled/skills/system-skilled-bots/README.md` | Modify | Links that led to the old list |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/README.md` | Modify | Links and the description of the new test |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/README.md` | Modify | Names the new folder |
| `.skilled/skills/system-skilled-bots/scripts/README.md` | Modify | Names the new script |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Every part has a folder with a page, a working link to its source and a working link to a picture |
| REQ-002 | A test fails when a page, a link or a state name is missing, or when a picture is older than the code |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | Each picture shows every state of its part under its name, in the colours of the app |
| REQ-004 | Each page says what the part draws, its states, its keys, how it looks on weaker terminals and when to use it |
| REQ-005 | The old list is gone and nothing in the skill links to it |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `cargo test --test gallery` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` passes with the new check of the pages.
- **SC-002**: `.skilled/skills/system-skilled-bots/assets/screenshots/components` holds 33 PNG files. Two parts draw nothing by themselves and show the picture of another part.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A page says something the code does not do | Med | Every page is read against the source by someone who did not write it |
| Risk | A picture falls behind the code | Med | Each picture carries a sum of the frames it was drawn from, which the test compares |
| Risk | A sign has no font on the machine that draws | Low | The script stops and names the sign |
| Risk | Links do not survive a checkout on Windows | Low | The app runs on macOS and Linux only |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a part that draws nothing by itself links the picture of the part that shows its work
- Maximum input: the part with the most states has 13 and they stand below each other in one picture
- Failure path: a folder that belongs to no part fails the test, so a removed part leaves nothing behind
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None that blocks this phase.
<!-- /ANCHOR:questions -->
