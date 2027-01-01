---
title: "Implementation Plan: Phase 3: skilled-rollout"
description: "The main session runs the converter per batch."
trigger_phrases:
  - "skilled rollout plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: skilled-rollout

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Python 3, Node.js, TypeScript tests |
| **Framework** | None |
| **Storage** | Markdown files in git |
| **Testing** | Package gates, vitest, export test |

### Overview
The main session runs the converter per batch. Mistral drafts the topic maps for the nine oversize categories and repairs tests and routers per batch. Batches land one after another.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Michel approved the pilot in phase 2
- [ ] No other session holds uncommitted work in the batch being converted

### Definition of Done
- [ ] `.skilled/skills` holds 111 catalog files, down from 681
- [ ] The validator prints 0 fail and 0 warn over 30 packages
- [ ] Every row in `acceptance-criteria.md` is Met
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Batch, prove, land

### Key Components
- **Topic maps**: name the parts of the nine categories above the limit
- **Keep list**: six routed files, the bots factory file and the `sk-doc` registry routing file, all at their current paths
- **Batch gate**: loss check, validator, links, routing and owned tests

### Data Flow
A batch converts in the worktree, generators run, Mistral repairs path references, gates run, the main session reviews and lands it.

### Batch gate

Every batch runs this list in the worktree. Each command exits 0.

1. `consolidate_catalog.py --check <package>` for each package, with 0 missing lines and phrases
2. `validate_catalog_package.py`
3. `check-markdown-links.cjs`
4. A search for each removed path outside changelogs, `specs/` and benchmark reports finds nothing, plain mentions included
5. `ci-skill-root-metadata.cjs` and `compiled-route-guard.cjs`
6. `package_skill.py --check --strict` for each changed skill
7. The suites that name a path of the batch, listed in its commit message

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

Setup fixes the topic maps and pin list. Implementation converts five batches. Verification checks the whole tree and the public export.

Follow the ordered tasks in `tasks.md`. It owns the phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Suites that name catalog paths | vitest |
| Integration | Validator, link checker, routing, retrieval | Repository gates |
| Manual | Open one router-pinned file and one split category | Editor |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Mistral allowance in Vibe | External | Green, the remaining amount is not visible | Lanes wait or the operator names another model |
| Staged bots work of another session | Internal | Yellow | The bots batch would collide |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A batch gate fails after landing
- **Procedure**: Revert that batch commit and rerun the generators.
<!-- /ANCHOR:rollback -->

---

