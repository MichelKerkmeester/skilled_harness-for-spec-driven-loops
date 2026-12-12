---
title: "Implementation Plan: Phase 9: author-loop"
description: "Adds a collecting parse beside the first-refusal parse, scopes the checker to one bot with JSON output, and wires the scoped check into recipe instantiation and /doctor:bots."
trigger_phrases:
  - "author loop plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 9: author-loop

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript and CommonJS on Node 22+ |
| **Framework** | The bots definition parser, bot-check.cjs and recipe-instantiate.cjs |
| **Storage** | None |
| **Testing** | vitest |

### Overview
The parser's checks run from one ordered list; the runtime stops at the first failure and the checker collects them all. The checker gains a bot filter and JSON output, and recipe instantiation calls it on the file it wrote.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 003 is in this worktree's base
- [ ] The runtime suite baseline is recorded in goal.md

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0
- [ ] The /doctor:bots doc names both flags
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One check list, two consumers

### Key Components
- **`definition.ts`**: Runs the check list in first-refusal or collecting mode
- **`bot-check.cjs`**: Filters by bot and prints text or JSON

### Data Flow
The checker loads the definitions, filters to one bot when asked, runs the collecting parse and the posture checks, and prints every refusal.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and a three-defect fixture. Implementation adds the collecting parse, the flags, the instantiation check, the runtime-undeclared name and the doctor wiring. Verification runs the whole runtime suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Collecting parse and equality with the first refusal | vitest |
| Integration | bot-check over fixture roots; recipe instantiation | vitest |
| Manual | None needed | None |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 003 merged | Internal | Yellow until merged | No refusals to collect |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The runtime refuses a definition the checker passed, or the reverse.
- **Procedure**: Revert the phase merge commit.
<!-- /ANCHOR:rollback -->
