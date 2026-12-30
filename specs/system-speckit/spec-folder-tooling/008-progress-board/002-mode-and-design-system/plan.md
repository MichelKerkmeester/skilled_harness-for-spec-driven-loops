---
title: "Implementation Plan: Mode and mini design system"
description: "How the phase mode and mini design system is built and proven."
trigger_phrases:
  - "progress board mode and mini design system plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Mode and mini design system

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS, plain HTML and CSS, Markdown |
| **Framework** | None, no new package |
| **Storage** | Files in the packet |
| **Testing** | `node --test` and the validators of `sk-doc` |

### Overview
A mode `sk-design-loop-artifact` with a short design system, so an AI makes a board without reading the page. The design of the whole feature stands in `../001-plan-and-page-design/plan.md`. This plan holds only what is special to the phase.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 001-plan-and-page-design is handed over

### Definition of Done
- [ ] The joined page equals Q and the hub knows the mode
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One generator, thin callers.

### Key Components
- **`.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/`**: Tokens, shell and parts
- **`.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md`**: The mode contract
- **`.skilled/skills/sk-design/sk-design-loop-artifact/DESIGN.md`**: The mini design system
- **`.skilled/skills/sk-design/mode-registry.json`**: The fourth mode

### Data Flow
The split changes no picture. A part is at most 7 kB, `DESIGN.md` 8 kB and `SKILL.md` 6 kB.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. The deep loop in `../008-loop-board-build/loop.md` runs them.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Loop item | The acceptance rows of this phase | `../008-loop-board-build/check.cjs` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 001-plan-and-page-design | Internal | Open | This phase waits |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: an existing loop, goal or command behaves differently without a board.
- **Procedure**: revert the commits of this phase.
<!-- /ANCHOR:rollback -->

