---
title: "Feature Specification: Phase 16: readable-design-system"
description: "The design system of the board is hard to read without its code. This phase gives every folder a README with pictures and brings the code to the Skilled style."
trigger_phrases:
  - "readable design system"
  - "phase 16 readable design system"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 16: readable-design-system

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
| **Phase** | 16 of 16 |
| **Predecessor** | 015-design-system-build-loop |
| **Successor** | None |
| **Handoff Criteria** | Every folder shows itself, every view draws as before and every validator passes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 16** of the progress board specification.

**Scope Boundary**: `assets/system`, `assets/previews`, the scripts that build and draw them and the docs that name them.

**Dependencies**:
- 012-board-design-system

**Deliverables**:
- A README with pictures in each of the 27 folders
- Sources in the Skilled code style and a page that stays small
- One test that keeps folders, READMEs and pictures together
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Nine folders have no README and the other eighteen have a few lines that do not show their picture. The scripts and styles are packed into long lines with names of one or two letters, against the Skilled style.

### Purpose
A designer or an engineer reads any part of the board from its folder, by picture first.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
find assets/system assets/previews -type d, compared with the README files in them
27 folders, 18 with a README, 0 that show a picture
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- A README in the form of the Transcriber and of Skilled bots, with real picture files
- Pictures of the colours, the sizes, both previews and each view in dark, in light and on a phone
- The Skilled header, sections, JSDoc, layout and whole names in the scripts and styles
- A joined page without comments and indentation
- The part count on a card, which always said 0

### Out of Scope
- A new look - every view has to draw as before
- Splitting the graph script - it works, and a split changes behaviour for no reader

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/` | Modify | READMEs, pictures and code style |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/previews/` | Modify | README, pictures and the new examples |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-pictures.cjs` | Modify | All pictures, four at once |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs` | Modify | The small joined page |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/guard.test.cjs` | Modify | The README and picture test |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | Every folder has a README that shows its pictures | The test `[docs] every design folder` passes, and fails when a README or a picture is gone |
| REQ-002 | The style change changes no pixel | Five views, the panel and the preview page in two themes and two widths equal the pictures from before, apart from the part count |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-003 | The code follows the Skilled style | `verify_alignment_drift.py` prints `Findings: 0` |
| REQ-004 | A card counts its finished parts | The sample card with one of two parts done reads `1/2` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: 27 of 27 folders show themselves with a picture
- **SC-002**: The page code of a board stays under 90,000 bytes
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | A rename changes behaviour | High | Names changed by scope with the TypeScript service, then 28 pictures compared |
| Dependency | An installed browser for the pictures | Low | Without one the old pictures stay |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- The protected check of phase 015 allows 90,000 bytes of source in `assets/system`. The written out source has 127,358. The page a board carries has 75,618. May the limit count the page in place of the source, and may the check stop reading `white-space` as a colour?
<!-- /ANCHOR:questions -->

---


