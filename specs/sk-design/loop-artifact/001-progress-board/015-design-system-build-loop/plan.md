---
title: "Implementation Plan: Phase 15: design-system-build-loop"
description: "One graph loop orders eleven items."
trigger_phrases:
  - "design system build loop plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 15: design-system-build-loop

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Node.js and Markdown |
| **Framework** | None |
| **Storage** | Files |
| **Testing** | `node --test` and pictures in a browser |

### Overview
One graph loop orders eleven items. Mistral 5 Flash builds and reviews, the lead starts the workers and records what the runner measured. The checks share no code with the workers.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The phase before it met its handoff line in the parent `spec.md`
- [ ] The operator said yes to the plan

### Definition of Done
- [ ] Every requirement in `spec.md` is met
- [ ] `loop.cjs status` prints `"stop":"done"`.
- [ ] `validate.sh --strict` on this folder prints `RESULT: PASSED`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One bounded loop

### Key Components
- **`loop.md`**: Order, worker and check of each item
- **`contract.md`**: What must come out
- **`check.cjs`**: The outside checks

### Data Flow
The runner names the next item, the lead starts a worker, the runner checks the result and writes the log. The board of this packet reads that log.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`loop.cjs status` prints `"stop":"done"`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

Vibe with a valid sign-in and the browser the checks already use.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: an item fails three times. The loop stops, and each item is one commit that can be reverted.
<!-- /ANCHOR:rollback -->

---

