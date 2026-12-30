---
title: "Implementation Plan: Build loop"
description: "How the phase build loop is built and proven."
trigger_phrases:
  - "progress board build loop plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Build loop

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
One bounded deep loop carries phases 002 to 007 to their proof. The design of the whole feature stands in `../001-plan-and-page-design/plan.md`. This plan holds only what is special to the phase.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 007-proof is handed over

### Definition of Done
- [ ] `loop.cjs status` prints done
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One generator, thin callers.

### Key Components
- **`loop.md`**: The work table
- **`check.cjs`**: The checks behind the table

### Data Flow
At most 3 rounds. A failed item is repaired, and after the third failure the operator hears about it.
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
| 007-proof | Internal | Open | This phase waits |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: an existing loop, goal or command behaves differently without a board.
- **Procedure**: revert the commits of this phase.
<!-- /ANCHOR:rollback -->

