---
title: "Implementation Plan: Keep each skill's benchmark output inside its manual testing playbook"
description: "Teach the writers and readers the new place first, then move the folders with one script."
trigger_phrases:
  - "benchmark into playbook plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Keep each skill's benchmark output inside its manual testing playbook

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Node.js, Python 3, Markdown |
| **Framework** | None |
| **Storage** | Markdown files in git |
| **Testing** | Node and Python test scripts |

### Overview
Teach the writers and readers the new place first, then move the folders with one script. Mistral changes the tools and text. The main session moves, checks and lands.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phase 3 has finished its rollout, because both change playbook files and route lists

### Definition of Done
- [ ] `find .skilled/skills -type d -name benchmark` lists only packages that are out of scope
- [ ] The scenario count per playbook is the same before and after the move
- [ ] Every row in `acceptance-criteria.md` is Met
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Tools first, then move

### Key Components
- **Run recorder**: writes a run into z_benchmark
- **Scenario readers**: skip z_benchmark
- **Move**: git mv plus link updates per skill

### Data Flow
A run is recorded into the playbook folder of its skill. Readers list scenarios and pass over z_benchmark.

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

Setup records scenario counts and route lists. Implementation changes the tools and moves the folders. Verification compares the counts and records one run.

Follow the ordered tasks in `tasks.md`. It owns the phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Recorder, validator and skill packaging | Their existing test files |
| Integration | Playbook validator, route lists, export suite | Repository gates |
| Manual | Record one real run and open its report | Editor |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Mistral allowance in Vibe | External | Green, the remaining amount is not visible | Lanes wait or the operator names another model |
| Phase 3 rollout | Internal | Yellow | Two sessions of link changes in the same playbooks |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A scenario count or an export check changes
- **Procedure**: Revert the commit of that skill. The tools accept both places until the last skill has moved.
<!-- /ANCHOR:rollback -->

---

