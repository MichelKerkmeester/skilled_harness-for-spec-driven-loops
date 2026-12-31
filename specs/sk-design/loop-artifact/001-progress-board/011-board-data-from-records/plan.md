---
title: "Implementation Plan: Phase 11: board-data-from-records"
description: "The reader learns the status forms that real specs use and fills five more fields."
trigger_phrases:
  - "board data from records plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 11: board-data-from-records

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Node.js without packages |
| **Framework** | None |
| **Storage** | Files |
| **Testing** | `node --test` and pictures in a browser |

### Overview
The reader learns the status forms that real specs use and fills five more fields. The build stops asking for notes and shows the text of the record instead. The count on the test packet proves it.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The phase before it met its handoff line in the parent `spec.md`
- [ ] The operator said yes to the plan

### Definition of Done
- [ ] Every requirement in `spec.md` is met
- [ ] The suite of the mode prints `fail 0` and the count on the test packet meets REQ-001 and REQ-002.
- [ ] `validate.sh --strict` on this folder prints `RESULT: PASSED`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One reader, one data object

### Key Components
- **`records.cjs`**: Turns records into items
- **`board.cjs`**: Builds with or without notes

### Data Flow
Spec, goal, tasks, loop table and run records go in. One object with groups, items and events comes out, and the page draws only that object.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

The suite of the mode prints `fail 0` and the count on the test packet meets REQ-001 and REQ-002.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None. The test packet is read and never changed.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a loop board shows a wrong state. Revert the commit of this phase, the old pages stay readable.
<!-- /ANCHOR:rollback -->

---

