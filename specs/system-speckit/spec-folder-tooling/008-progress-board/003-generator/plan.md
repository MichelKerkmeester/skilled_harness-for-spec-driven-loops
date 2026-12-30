---
title: "Implementation Plan: Generator"
description: "How the phase generator is built and proven."
trigger_phrases:
  - "progress board generator plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Generator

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
One script `board.cjs` that turns the records of any packet into a right and safe board. The design of the whole feature stands in `../001-plan-and-page-design/plan.md`. This plan holds only what is special to the phase.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 002-mode-and-design-system is handed over

### Definition of Done
- [ ] All cases pass and Astra found no open P0 or P1
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One generator, thin callers.

### Key Components
- **`.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs`**: The generator
- **`.skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs`**: One case per rule
- **`.skilled/skills/sk-design/sk-design-loop-artifact/assets/notes.schema.json`**: The form of the notes

### Data Flow
A record decides Done, never a claim. A refused build keeps the last good page.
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
| 002-mode-and-design-system | Internal | Open | This phase waits |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: an existing loop, goal or command behaves differently without a board.
- **Procedure**: revert the commits of this phase.
<!-- /ANCHOR:rollback -->

