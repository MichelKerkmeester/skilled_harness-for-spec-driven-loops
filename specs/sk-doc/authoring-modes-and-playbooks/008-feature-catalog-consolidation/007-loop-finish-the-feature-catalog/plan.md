---
title: "Implementation Plan: Phase 7: loop-finish-the-feature-catalog"
description: "The lead asks the loop for the next step, sends a work order, reads the diff and records the step with its check.."
trigger_phrases:
  - "loop finish the feature catalog plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 7: loop-finish-the-feature-catalog

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Python 3, Node.js |
| **Framework** | None |
| **Storage** | Markdown files in git |
| **Testing** | `check.py` per step |

### Overview
The lead asks the loop for the next step, sends a work order, reads the diff and records the step with its check.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Michel approved the loop contract

### Definition of Done
- [ ] `loop.cjs status` prints `"stop":"done"`
- [ ] `loop.cjs check` prints `"ok":true`
- [ ] Every row in `acceptance-criteria.md` is Met
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Graph of verified steps

### Key Components
- **loop.md**: the steps and their order
- **check.py**: the proof per step

### Data Flow
`loop.cjs next` names ready steps. A step is recorded with `--run`, which runs its check.

### Worker dispatch

Mistral 5 Flash does the lanes marked Mistral in `tasks.md`, on high through Vibe. Michel chose this on 2026-12-31, after the free Mistral model reached its limit. A lane gets one order file with its goal, its own files and its verify commands.

```bash
node "$REPO/.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs" vibe -p "$(cat "$ORDER")" \
  --model mistral-5-flash --thinking high --auto-approve --add-dir "$WORKTREE" --output-dir "$RUN_DIR/out" </dev/null
```

The run starts in a scratch folder inside the worktree, with its own `VIBE_HOME` outside it that holds only the Mistral row.

- Lanes that run together own different files.
- A worker never commits, pushes, switches branches or runs a generator.
- The main session reads each diff, runs the gates and lands the work.
- Two failed repairs on one lane stop it. The main session then takes the lane over.
- When the allowance runs out, the lane waits or the operator names another model.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reviews and pins the contract. Implementation runs the steps. Verification reads the final status.

Follow the ordered tasks in `tasks.md`. It owns the phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Each check fails before its step | `check.py` |
| Integration | Whole loop | `loop.cjs status` |
| Manual | Michel judges the pilot | Editor |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Mistral allowance in Vibe | External | Green, the remaining amount is not visible | Lanes wait or the operator names another model |
| Vibe allowance | Internal | Yellow | Worker steps wait |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A check proves wrong
- **Procedure**: Stop, fix the check and pin the contract again after approval.
<!-- /ANCHOR:rollback -->

---

