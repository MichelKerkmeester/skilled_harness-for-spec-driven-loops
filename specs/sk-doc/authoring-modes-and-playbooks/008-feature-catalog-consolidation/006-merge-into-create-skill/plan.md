---
title: "Implementation Plan: Phase 6: merge-into-create-skill"
description: "Move the content first, then the routes, then remove the old folder."
trigger_phrases:
  - "merge into create skill plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 6: merge-into-create-skill

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Markdown, JSON, TypeScript, Python 3 |
| **Framework** | None |
| **Storage** | Markdown files in git |
| **Testing** | Hub, routing and advisor tests |

### Overview
Move the content first, then the routes, then remove the old folder. Mistral moves text and paths. The main session regenerates routing and lands.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phase 3 has landed, because the rollout uses the scripts of the old mode

### Definition of Done
- [ ] `parent-skill-check.cjs` passes for sk-doc
- [ ] A search for `sk-create-feature-catalog` outside changelogs, specs and reports finds nothing
- [ ] Every row in `acceptance-criteria.md` is Met
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Move, reroute, remove

### Key Components
- **Catalog section**: the workflow inside sk-create-skill
- **Routes**: registry, hub router and advisor tables

### Data Flow
The command loads its workflow, which reads the templates and scripts from sk-create-skill.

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

Setup records how catalog requests route today. Implementation moves content and routes. Verification repeats the same requests.

Follow the ordered tasks in `tasks.md`. It owns the phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Catalog scripts at the new place | Python test scripts |
| Integration | Hub check, compiled routing, advisor suites | Repository gates |
| Manual | Run the command once on a small skill | Editor |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Mistral allowance in Vibe | External | Green, the remaining amount is not visible | Lanes wait or the operator names another model |
| Phases 3 and 5 | Internal | Yellow | Paths would move under running work |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A catalog request routes to nothing
- **Procedure**: Revert the phase commit.
<!-- /ANCHOR:rollback -->

---

