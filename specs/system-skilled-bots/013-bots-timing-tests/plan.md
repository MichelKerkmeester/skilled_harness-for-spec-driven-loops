---
title: "Implementation Plan: Repair the time-bound bots tests and the focus walk on slow machines"
description: "Ends smooth scrolling before the focus walk and takes the speed of the computer out of two recorder tests."
trigger_phrases:
  - "bots timing tests plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Repair the time-bound bots tests and the focus walk on slow machines

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 |
| **Framework** | Chrome through its DevTools protocol |
| **Storage** | None |
| **Testing** | Vitest |

### Overview
One style rule in the page ends smooth scrolling before the focus walk. Two recorder tests stop depending on the speed of the computer. The proof is a run of the old and the new code under the same load, a broken limit that the test must catch and the whole suite.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] The light, process and timing parts of the bots suite each exit 0
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Fix at the source

### Key Components
- **`walkFocus` in `factory/capture.ts`**: adds one style sheet to the page, after the picture of the shot is taken.
- **`run-steps-runner.vitest.ts`**: measures the recorder from the receipt of the ended child to the gap the runner writes.

### Data Flow
The Tab key moves the focus, the page jumps to the element, and both pictures show the page at the same place.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`npx vitest run --no-coverage --project process tests/run-steps-runner.vitest.ts tests/factory-capture.vitest.ts` prints no failure, on a quiet computer and with processes that compete for its cores.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a capture that worked is refused or read differently. Revert the one code commit.
<!-- /ANCHOR:rollback -->

---
