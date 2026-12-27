---
title: "Implementation Plan: Plan for a message to a running bot"
description: "One worker reads and writes, a second one checks the claims."
trigger_phrases:
  - "plan message to running bot plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Plan for a message to a running bot

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown |
| **Framework** | None |
| **Storage** | None |
| **Testing** | The checker of the loop and a second worker |

### Overview
One worker reads and writes, a second one checks the claims.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified
- [x] The operator approved the build of this phase

### Definition of Done
- [x] All acceptance criteria met Evidence: every box of `goal.md` is ticked.
- [x] The operator can say yes or no to a first version for one program Evidence: the plan was built as phase 009 after the operator approved it.
- [x] Docs updated (spec/plan/tasks) Evidence: `spec.md`, `plan.md`, `tasks.md` and `implementation-summary.md` state the same on 2026-12-27.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A plan from the code and the help of each program.

### Key Components
- **`plan-steering.md`**: new, because the build needs a yes on something concrete

### Data Flow
Read the research, check each program's help and files, write the plan.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup checks the earlier claims. Implementation writes the plan. Verification checks its claims.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Check | Headings, five rows and cited lines | The checker of the loop |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The code and the records of today | Internal | Green | Nothing can be proven without them |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The operator does not want it
- **Procedure**: Keep the plan as a record and close the phase
<!-- /ANCHOR:rollback -->
