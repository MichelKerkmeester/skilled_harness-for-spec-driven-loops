---
title: "Implementation Plan: Commands and skills"
description: "How the phase commands and skills is built and proven."
trigger_phrases:
  - "progress board commands and skills plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Commands and skills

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
The question comes once in every command and skill that starts a loop or nested goals. The design of the whole feature stands in `../001-plan-and-page-design/plan.md`. This plan holds only what is special to the phase.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 004-loop-connection is handed over

### Definition of Done
- [ ] Every command holds the same question and the mirrors are fresh
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One generator, thin callers.

### Key Components
- **`.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md`**: The rule file
- **`.skilled/commands/deep/loop.md`**: Flag and question
- **`.skilled/commands/create/goal.md`**: Flag and question
- **`.skilled/commands/speckit/plan.md`**: Flag and question, also in complete and implement
- **`.skilled/commands/speckit/handoff.md`**: The `Board:` line

### Data Flow
The question stands in the setup prompt a command already shows, never in an extra round.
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
| 004-loop-connection | Internal | Open | This phase waits |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: an existing loop, goal or command behaves differently without a board.
- **Procedure**: revert the commits of this phase.
<!-- /ANCHOR:rollback -->

