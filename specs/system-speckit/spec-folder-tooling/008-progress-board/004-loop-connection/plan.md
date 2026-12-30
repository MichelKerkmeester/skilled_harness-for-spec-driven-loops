---
title: "Implementation Plan: Loop connection"
description: "How the phase loop connection is built and proven."
trigger_phrases:
  - "progress board loop connection plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Loop connection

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
The loop runner refreshes the board itself and can never be harmed by it. The design of the whole feature stands in `../001-plan-and-page-design/plan.md`. This plan holds only what is special to the phase.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 003-generator is handed over

### Definition of Done
- [ ] A crashing board leaves a loop unchanged and Astra found no open P0 or P1
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One generator, thin callers.

### Key Components
- **`.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`**: Refresh after a write
- **`.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs`**: The note rule for the lead

### Data Flow
A board error goes to stderr only. Without a board the loop does one file lookup more.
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
| 003-generator | Internal | Open | This phase waits |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: an existing loop, goal or command behaves differently without a board.
- **Procedure**: revert the commits of this phase.
<!-- /ANCHOR:rollback -->

