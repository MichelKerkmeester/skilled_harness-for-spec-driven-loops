---
title: "Implementation Plan: Phase 12: board-design-system"
description: "The drawing is cut into tokens, parts and views in the folders the mode already has."
trigger_phrases:
  - "board design system plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 12: board-design-system

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | HTML, CSS and JavaScript without packages |
| **Framework** | None |
| **Storage** | Files |
| **Testing** | `node --test` and pictures in a browser |

### Overview
The drawing is cut into tokens, parts and views in the folders the mode already has. `page.cjs` joins them as it does today. Pictures of the drawing and of the build prove that nothing moved.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The phase before it met its handoff line in the parent `spec.md`
- [ ] The operator said yes to the plan

### Definition of Done
- [ ] Every requirement in `spec.md` is met
- [ ] `board.cjs check` prints `check: ok`, the previews are current and the suite prints `fail 0`.
- [ ] `validate.sh --strict` on this folder prints `RESULT: PASSED`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Tokens, parts, views

### Key Components
- **`assets/system/tokens/`**: The only place with raw values
- **`assets/system/`**: Parts and views
- **`page.cjs`**: Joins them with the data in one file

### Data Flow
The data object of phase 011 goes into the page. The view code draws it with the parts, and the parts read their values from the tokens.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`board.cjs check` prints `check: ok`, the previews are current and the suite prints `fail 0`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a board breaks after the join. Revert the commit of this phase, the data of phase 011 also feeds the old page.
<!-- /ANCHOR:rollback -->

---

