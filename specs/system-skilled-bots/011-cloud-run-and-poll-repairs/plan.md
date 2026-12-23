---
title: "Implementation Plan: Cloud run and poll repairs"
description: "Three guard changes in the bots runtime, one CI step and one exit fix, each proven by a test that failed first."
trigger_phrases:
  - "cloud run and poll repairs plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Cloud run and poll repairs

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22, one CommonJS script |
| **Framework** | None |
| **Storage** | Files under the bots state root |
| **Testing** | Vitest, node:test and one shell harness |

### Overview
The runner treats every clean delegated run as work held elsewhere. The drain gets a flag that sets an unknown start aside. The ClickUp reconcile becomes async and yields before each entry.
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
- [x] `npm test` in the bots runtime prints no failed test and exits 0
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Small guard changes

### Key Components
- **`runner.ts`**: decides which checks follow a run and marks an unknown start.
- **`request-drain.ts`**: routes the outcome of a queued run.
- **`event-intake.ts`**: queues the entries a poll found.

### Data Flow
The dispatch returns the vendor state, the runner turns it into an outcome and the drain moves the request to done, back to the inbox or to quarantine.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`npm test -- --shard=<n>/3` for the three parts prints no failed test. Each new test failed before its fix.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a delegated run skips a check that should judge local work. Revert the commits of this packet.
<!-- /ANCHOR:rollback -->

---

