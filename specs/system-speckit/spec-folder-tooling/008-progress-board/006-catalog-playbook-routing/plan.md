---
title: "Implementation Plan: Catalog, playbook and routing"
description: "How the phase catalog, playbook and routing is built and proven."
trigger_phrases:
  - "progress board catalog, playbook and routing plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Catalog, playbook and routing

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
The mode follows the `sk-doc` standards in full, and a plain request leads to it. The design of the whole feature stands in `../001-plan-and-page-design/plan.md`. This plan holds only what is special to the phase.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 005-commands-and-skills is handed over

### Definition of Done
- [ ] Every validator of `sk-doc` exits 0 on the mode and the hub
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One generator, thin callers.

### Key Components
- **`.skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/`**: One page per feature
- **`.skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/`**: One scenario per behaviour
- **`.skilled/skills/sk-design/manual-testing-playbook/`**: Scenarios that route to the mode

### Data Flow
The standards of `sk-create-skill`, `sk-create-feature-catalog` and `sk-create-manual-testing-playbook` decide the form.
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
| 005-commands-and-skills | Internal | Open | This phase waits |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: an existing loop, goal or command behaves differently without a board.
- **Procedure**: revert the commits of this phase.
<!-- /ANCHOR:rollback -->

