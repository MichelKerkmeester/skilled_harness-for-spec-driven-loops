---
title: "Implementation Plan: Phase 1: drain-grants-and-review-items"
description: "Pins the drain routing with a table test, then adds three guards in the runner and one notice on manual runs, each test-first."
trigger_phrases:
  - "drain grants and review items plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: drain-grants-and-review-items

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22+ |
| **Framework** | The bots runtime library (runner, drain, approvals) |
| **Storage** | The state root: run records, needs-you items, memory files |
| **Testing** | vitest in the runtime |

### Overview
The failed reasons are listed from dispatch and the runner, and a table test fails on the two retried budget reasons before the drain changes. The runner then reads the request's injection warnings before a grant answers, checks memory room and duplicates before raising a proposal, and records the drift approval a manual run makes.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Every failed reason is listed in scratch with the file and line that produces it
- [ ] The runtime suite baseline is recorded in goal.md

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Table-driven routing with guard clauses in the run path

### Key Components
- **`routeOutcome`**: The one place a failed run becomes retry, quarantine, defer or stop
- **The runner grant check**: Where a standing grant answers a question, now reading the request warnings
- **The memory-proposal raising path**: Checks room and duplicates before writing a review item

### Data Flow
Dispatch returns a failed reason, the drain routes it through the table, and the request is quarantined or retried. In a run, the request record carries its warnings to the runner, which consults them before the grant; a remember line passes the room and duplicate checks before a review item is written.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup lists every failed reason and records the baseline. Implementation writes the failing table, routes the budget reasons, then adds the warning, memory and drift guards. Verification runs the whole runtime suite and the checker over the recipes.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `routeOutcome` rows, grant guard, memory checks | vitest |
| Integration | `bots run` over a drifted fixture definition | vitest with the CLI |
| Manual | None needed: every path has a fixture | None |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| vitest and the runtime node_modules | Internal | Green | No check can run |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A bot that finished normally is quarantined, or a granted kind asks with no warning present.
- **Procedure**: Revert the phase merge commit; the routing table test shows which row changed.
<!-- /ANCHOR:rollback -->
