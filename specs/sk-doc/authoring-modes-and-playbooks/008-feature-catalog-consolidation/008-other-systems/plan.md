---
title: "Implementation Plan: Phase 8: other-systems"
description: "One system at a time, small ones first."
trigger_phrases:
  - "other systems plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 8: other-systems

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Markdown, Python 3, Node.js |
| **Framework** | None |
| **Storage** | Markdown files in git |
| **Testing** | Validator, link check and own checks per system |

### Overview
One system at a time, small ones first. The converter does the merging. The main session checks, commits and lands per repository.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The catalog rollout, the benchmark move and the merge into sk-create-skill are on Skilled main

### Definition of Done
- [ ] The 17 catalogs pass the validator in the new layout
- [ ] The app catalog of the Transcriber still stands in `app/feature-catalog/`
- [ ] Every row in `acceptance-criteria.md` is Met
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Convert, check, land per system

### Key Components
- **App catalog option**: keeps the folder and merges per category
- **System rows**: one conversion and one landing per system

### Data Flow
The converter reads a system catalog and writes category files, then the checks of that system run.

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

Setup lists checks, open work and repositories per system. Implementation converts Moneybird, Proton, Media Editor and the Sync Loop, then HolyArrs, then the Transcriber. Verification compares each result with its old state.

Follow the ordered tasks in `tasks.md`. It owns the phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | App catalog option | Converter tests |
| Integration | Own checks of each system | Per system |
| Manual | Open the app catalog | Editor |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Mistral allowance in Vibe | External | Green, the remaining amount is not visible | Lanes wait or the operator names another model |
| Phases 3, 5 and 6 | Internal | Yellow | The tools would still change |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A check of a system fails after landing
- **Procedure**: Revert the commit of that system in both repositories.
<!-- /ANCHOR:rollback -->

---

