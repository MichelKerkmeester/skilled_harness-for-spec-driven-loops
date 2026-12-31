---
title: "Feature Specification: Mode and mini design system"
description: "A mode sk-design-loop-artifact with a short design system, so an AI makes a board without reading the page."
trigger_phrases:
  - "progress board mode and mini design system"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Mode and mini design system

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `worktrees/830-progress-board` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 8 |
| **Predecessor** | 001-plan-and-page-design |
| **Successor** | 003-generator |
| **Handoff Criteria** | The joined page equals Q and the hub knows the mode |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the optional progress board for deep loops and nested goals.

**Scope Boundary**: The split changes no picture. A part is at most 7 kB, `DESIGN.md` 8 kB and `SKILL.md` 6 kB.

**Dependencies**:
- Phase 001-plan-and-page-design

**Deliverables**:
- Split page Q into tokens, a shell and seven parts
- Write `SKILL.md`, `ROUTER.md`, `README.md` and `DESIGN.md` of the mode
- Register the mode in the `sk-design` hub
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The approved page is one file of 44 kB. An AI that has to read it for each board or change spends about 12,000 tokens each time.

### Purpose
A mode `sk-design-loop-artifact` with a short design system, so an AI makes a board without reading the page.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ ls .skilled/skills/sk-design
README.md ROUTER.md SKILL.md sk-design-chart sk-design-diagram sk-design-md-generator (shortened)
$ rg -l -e "--board" .skilled/commands
(no output)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Split page Q into tokens, a shell and seven parts
- Write `SKILL.md`, `ROUTER.md`, `README.md` and `DESIGN.md` of the mode
- Register the mode in the `sk-design` hub

### Out of Scope
- The commands of the generator, which are phase 003
- The feature catalog and playbook, which are phase 006

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/` | Create | Tokens, shell and parts |
| `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md` | Create | The mode contract |
| `.skilled/skills/sk-design/sk-design-loop-artifact/DESIGN.md` | Create | The mini design system |
| `.skilled/skills/sk-design/mode-registry.json` | Modify | The fourth mode |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

The ids are the ones of the whole feature, so each requirement stands in one phase only.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-022 | The page joined from tokens, shell and parts looks the same as the approved page Q in every picture |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-019 | A change to one view needs `DESIGN.md` and the file of that part only, and no page passes through the AI when it goes live |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Given the shipped mode, When the size case runs, Then `SKILL.md` is at most 6 kB, `DESIGN.md` at most 8 kB and each part at most 7 kB, and every token in `DESIGN.md` equals `tokens.css`
- **SC-002**: Given the parts, When the generator joins them with the sample data, Then each picture equals the one of page Q in light, dark, phone and desktop width
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 001-plan-and-page-design | This phase cannot start | Finish it first |
| Risk | The rule of this phase is broken: The split changes no picture. A part is at most 7 kB, `DESIGN.md` 8 kB and `SKILL.md` 6 kB. | High | The acceptance rows test it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

