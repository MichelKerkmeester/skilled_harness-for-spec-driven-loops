---
title: "Implementation Plan: Phase 15: loop-automate-catalog-and-playbook"
description: "The lead pins the contract, then asks the loop for the next step and records each step with its own check."
trigger_phrases:
  - "loop automate catalog and playbook plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 15: loop-automate-catalog-and-playbook

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown, Python 3, Node.js |
| **Framework** | None |
| **Storage** | Markdown files in git |
| **Testing** | `check.py` per step and `loop.cjs check` |

### Overview
This phase writes the loop that holds phases 10 to 14 in this packet. `goal.md` holds the loop decision, `loop.md` holds the 18 steps with their order and verify commands, and `check.py` holds one independent check per step. The lead pins the contract, then runs the steps through `loop.cjs`, and each step is proven by its own command rather than by a worker report.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Michel approved the loop contract

### Definition of Done
- [ ] `loop.cjs check` prints `"ok":true`
- [ ] `loop.cjs status` prints `"stop":"done"`
- [ ] Every row in `acceptance-criteria.md` is Met
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Graph of verified steps

### Key Components
- **`loop.md`**: the 18 steps, their order and their verify commands
- **`goal.md`**: the loop decision, the round cap and the no-progress exit
- **`check.py`**: one independent check per step

### Data Flow
`loop.cjs next` names the ready steps. A worker builds the step, the lead reads the diff and records the step with `--run`, which runs its check. Mistral 5 Flash on high or max builds the work rows, and the lead reviews, commits and lands.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup writes `goal.md` and `loop.md` and checks the contract with `loop.cjs check`. Implementation runs the 18 steps in the order of `loop.md`, each recorded with its own check. Verification reads the final status and closes the phase documents.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Each check fails before its step | `check.py` |
| Integration | Whole loop | `loop.cjs status` |
| Manual | Michel judges the pilot | Editor |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `check.py`, written next to this phase | Internal | Yellow | The verify cells name a file that does not exist yet, and the contract is pinned once it lands |
| Phases 011 to 014 | Internal | Yellow | The loop proves their steps, and each phase owns what it asks for |
| Mistral allowance in Vibe | External | Green, the remaining amount is not visible | Worker steps wait or the operator names another model |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A check proves wrong
- **Procedure**: Stop, fix the check and pin the contract again after approval.
<!-- /ANCHOR:rollback -->

---

