---
title: "Implementation Plan: Phase 4: barter-copies-and-legacy-removal"
description: "The main session runs the vendor sync per system, because it needs judgement about upstream changes and pushes."
trigger_phrases:
  - "barter copies and legacy removal plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: barter-copies-and-legacy-removal

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Python 3, Markdown |
| **Framework** | None |
| **Storage** | Markdown files in git |
| **Testing** | System gates |

### Overview
The main session runs the vendor sync per system, because it needs judgement about upstream changes and pushes. Mistral removes leftover old layout text.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phase 3 pushed to Skilled, because the vendor tool must pin a public commit

### Definition of Done
- [ ] `vendor-sync.py status` reports both systems level with Skilled
- [ ] ClickUp holds 16 catalog files in each system
- [ ] Every row in `acceptance-criteria.md` is Met
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Pull from upstream

### Key Components
- **Vendor sync**: copies packages and records the pinned commit
- **Text sweep**: finds leftover old layout advice

### Data Flow
Skilled is pushed, each Barter system pulls, its gates run and its commit lands.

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

Setup checks the remote and each status. Implementation syncs two systems and sweeps old text. Verification runs both gates.

Follow the ordered tasks in `tasks.md`. It owns the phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | None, no new code | Not applicable |
| Integration | Both system validators and the Sync Loop format gate | System scripts |
| Manual | Open one ClickUp feature in each copy | Editor |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Mistral allowance in Vibe | External | Green, the remaining amount is not visible | Lanes wait or the operator names another model |
| Phase 3 on the Skilled remote | Internal | Yellow | The pin would name an unpublished commit |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A system gate fails after the sync
- **Procedure**: Revert that system commit. The other system and Skilled stay as they are.
<!-- /ANCHOR:rollback -->

---

