---
title: "Implementation Plan: Phase 2: converter-and-clickup-pilot"
description: "Mistral writes a deterministic converter with a loss check."
trigger_phrases:
  - "converter and clickup pilot plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: converter-and-clickup-pilot

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Python 3 standard library |
| **Framework** | None |
| **Storage** | Markdown files in git |
| **Testing** | Python fixture script |

### Overview
Mistral writes a deterministic converter with a loss check. The script converts ClickUp, never the model. Michel then judges the result.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phase 1 merged, so the gate accepts the new layout

### Definition of Done
- [ ] ClickUp holds 16 catalog files
- [ ] The loss check prints 0 missing lines and 0 missing phrases
- [ ] Every row in `acceptance-criteria.md` is Met
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Plan, write, prove

### Key Components
- **Merger**: builds category files and folded root entries
- **Link rewriter**: maps each old path to its new file and heading across tracked Markdown and JSON
- **Loss check**: compares the committed source with the result

### Data Flow
The script reads the root order, builds the new files in memory, runs the loss check, writes the files and links, then removes the old files.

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

Setup confirms the phase 1 gate. Implementation builds the converter and converts ClickUp. Verification proves no loss and asks Michel.

Follow the ordered tasks in `tasks.md`. It owns the phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Merge, fold, split, pin list, link map, rerun | `test_consolidate_catalog.py` |
| Integration | ClickUp package with all gates | Validator, link checker, playbook validator |
| Manual | Michel compares one feature before and after | Editor |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Mistral allowance in Vibe | External | Green, the remaining amount is not visible | Lanes wait or the operator names another model |
| Phase 1 gate | Internal | Yellow | The converted catalog cannot pass |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A gate fails or Michel rejects the pilot
- **Procedure**: Revert the ClickUp commit. The converter commit can stay.
<!-- /ANCHOR:rollback -->

---

