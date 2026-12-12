---
title: "Implementation Plan: Phase 6: skill-proposal-hygiene"
description: "Refuses a placeholder at confirm and writes a run reference in the draft, then records and builds the install location decision."
trigger_phrases:
  - "skill proposal hygiene plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 6: skill-proposal-hygiene

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22+ |
| **Framework** | The bots skill-proposal and answer modules |
| **Storage** | Draft and proposal files in the state root; the installed SKILL.md |
| **Testing** | vitest |

### Overview
Two small fixes come first: the confirm refusal and the run reference. The location decision is then written as an ADR with both options weighed, and only the chosen one is built.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Both location options are described with their check command
- [ ] The runtime suite baseline is recorded in goal.md

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `npx vitest run --no-coverage` prints 0 failed and `npm run typecheck` exits 0
- [ ] ADR-001 is Accepted in decision-record.md
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Guard at confirm, decision before build

### Key Components
- **`skill-proposal.ts`**: Writes the draft and installs it
- **`decision-record.md`**: Holds the location choice

### Data Flow
A run becomes a draft with a run reference; confirm checks the description, then installs at the ADR's location after its check.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup lists the draft lines that hold the path and placeholder and records the baseline. Implementation adds the refusal and the reference, writes ADR-001, then builds the chosen location. Verification runs the whole runtime suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Placeholder detection and the run reference | vitest |
| Integration | Confirm installs at the chosen location | vitest with a temp checkout |
| Manual | None needed | None |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The skill validator, if chosen | Internal | Green | The ADR falls back to the bots-owned folder |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A valid proposal cannot be confirmed.
- **Procedure**: Revert the phase merge commit; ADR-001 stays as the record of the choice.
<!-- /ANCHOR:rollback -->
