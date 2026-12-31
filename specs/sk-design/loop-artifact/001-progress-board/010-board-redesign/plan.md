---
title: "Implementation Plan: Phase 10: board-redesign"
description: "One script and one style file draw the page from one data object."
trigger_phrases:
  - "board redesign plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 10: board-redesign

<!-- SPECKIT_LEVEL: 2 -->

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
One script and one style file draw the page from one data object. Pictures and two checks prove it in two themes and five widths.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The phase before it met its handoff line in the parent `spec.md`
- [ ] The operator said yes to the plan

### Definition of Done
- [ ] Every requirement in `spec.md` is met
- [ ] `node shot.cjs <folder>` prints `done` and `node over.cjs` prints `edges done`.
- [ ] `validate.sh --strict` on this folder prints `RESULT: PASSED`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One static page

### Key Components
- **`app.js`**: Draws the five views from the data
- **`style.css`**: Holds the colours, sizes and parts

### Data Flow
`data.cjs` writes the data, `build.sh` puts data, script and style in one file and the checks open that file.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

Use this section when `research_intent=fix_bug`, when planning from a deep-review FAIL/CONDITIONAL verdict, or when any finding touches security, path handling, env precedence, schema boundaries, persistence, public responses, or shared policy.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| The drawing in `scratch/designs/e-final/` | The look of the next phases | Created | `node shot.cjs` prints `done` |
| The mode `sk-design-loop-artifact` | Draws the boards of today | Unchanged | `git diff` on the mode is empty |

Required inventories:
- Same-class producers: `rg -n '<field|string|helper|literal|error-pattern>' <module-or-files>`.
- Consumers of changed symbols: `rg -n '<changedSymbol>|<changedConstant>|<changedPublicField>' . --glob '*.ts' --glob '*.js' --glob '*.md'`.
- Matrix axes: list every independent input axis and the required rows before implementation.
- Algorithm invariant: for path/redaction/parser/resolver/security fixes, state the invariant and adversarial cases.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`node shot.cjs <folder>` prints `done` and `node over.cjs` prints `edges done`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

The browser that `check-page.cjs` already finds. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: the operator rejects the page. The mode is unchanged, so nothing needs to be undone.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | The pictures the operator chose | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | 011-board-data-from-records |
<!-- /ANCHOR:phase-deps -->

---

