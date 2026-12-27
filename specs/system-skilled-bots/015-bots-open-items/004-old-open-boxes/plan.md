---
title: "Implementation Plan: Old open boxes"
description: "A worker writes the table and changes nothing else. A second worker tries to break it. Only then are boxes ticked, by a script that reads the table."
trigger_phrases:
  - "old open boxes plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Old open boxes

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
A worker writes the table and changes nothing else. A second worker tries to break it. Only then are boxes ticked, by a script that reads the table.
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
- [x] Every box that was open has a verdict, and every box still open is named in the report to the operator Evidence: `boxes.md` holds the verdicts and the loop step `land-boxes` checked them against the boxes.
- [x] Docs updated (spec/plan/tasks) Evidence: `spec.md`, `plan.md`, `tasks.md` and `implementation-summary.md` state the same on 2026-12-27.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A table with proof, then ticks from the table.

### Key Components
- **`boxes.md`**: new, because a tick alone does not say why

### Data Flow
Find the boxes, look for each in code, tests and history, write the row, review, tick.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup counts the boxes. Implementation writes and reviews the table. Verification ticks and counts again.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Check | Rows, proofs and the count after the ticks | The checker of the loop |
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

- **Trigger**: A verdict is wrong
- **Procedure**: Revert the commit with the ticks
<!-- /ANCHOR:rollback -->
