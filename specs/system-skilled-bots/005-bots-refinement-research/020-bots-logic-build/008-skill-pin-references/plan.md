---
title: "Implementation Plan: Phase 8: skill-pin-references"
description: "Adds a digest-pinned reference form to the skills field, read by the child by path, and moves the review recipes onto it."
trigger_phrases:
  - "skill pin references plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 8: skill-pin-references

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22+ |
| **Framework** | The bots skills, approval and dispatch modules |
| **Storage** | Approval digests in the state root |
| **Testing** | vitest |

### Overview
The skills field accepts a reference entry that resolves under .skilled/skills to a skill or a hub mode. Approval folds the referenced bytes into its digest, so a change refuses the run as drifted. Dispatch lists references by path instead of inlining them.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The approval digest inputs are listed
- [ ] The runtime suite baseline is recorded in goal.md

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0
- [ ] The template documents the form
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Pinned reference with content digest

### Key Components
- **`skills.ts`**: Resolves and bounds a reference
- **`approval.ts`**: Digests the referenced bytes

### Data Flow
The definition names a reference, the parser resolves it, approval hashes it, and dispatch writes its path into the prompt for the child to read.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup lists the digest inputs and records the baseline. Implementation adds the parse, the digest, the prompt lines and the recipe pins, each test-first. Verification runs the whole runtime suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Reference parse, bounds and digest | vitest |
| Integration | A drifted reference refuses an unattended run | vitest |
| Manual | None needed | None |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The approval digest | Internal | Green | No refuse-on-change |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: An inline-pinned bot changes behavior.
- **Procedure**: Revert the phase merge commit.
<!-- /ANCHOR:rollback -->
