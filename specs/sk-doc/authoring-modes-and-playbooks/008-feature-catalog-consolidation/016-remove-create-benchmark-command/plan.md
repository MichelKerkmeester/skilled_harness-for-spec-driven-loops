---
title: "Implementation Plan: Phase 16: remove-create-benchmark-command"
description: "Delete /create:benchmark and its runtime copies, keep its work as the benchmark operation of the playbook command, and key the small-edit gate on the mode."
trigger_phrases:
  - "remove create benchmark command plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 16: remove-create-benchmark-command

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown, JSON, TypeScript and Node.js |
| **Framework** | None |
| **Storage** | Markdown and JSON files in git |
| **Testing** | Routing probes, registry tests and the one test stage, which ran green on 2027-01-02 |

### Overview
The command `/create:benchmark` and its four runtime copies are deleted, and its work stays as the third operation `benchmark` of `/create:manual-testing-playbook` with the same options. The hub mode `sk-create-manual-testing-playbook-benchmark` now names the playbook command, so two modes share one command, and the small-edit gate in `command-attach.ts` keys on the mode because of that sharing. The proof is a set of reads over the working tree, which `tasks.md` lists with their output, plus the rebuild and the one test stage that ran on 2027-01-02. The work landed on main through sk-git finish in commit `79950b71756`.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] The one test stage ran green on 2027-01-02
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Delete, reroute, prove

### Key Components
- **Command surface**: `.skilled/commands/create/` loses `benchmark.md`, and `manual-testing-playbook.md` carries the benchmark operation as its third operation
- **Mode row**: `sk-create-manual-testing-playbook-benchmark` in `mode-registry.json` names `/create:manual-testing-playbook`, so two modes share one command
- **Small-edit gate**: `command-attach.ts` keys on the mode, because a gate that keys on the command cannot tell two modes that share one command apart

### Data Flow
A request reaches the advisor, the advisor resolves the mode, the mode names the playbook command, and the command resolves the benchmark asset pair when the second positional token is `benchmark`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

N/A: this phase answers an operator request, not a review finding, so no fix surface applies. The surfaces the change touches are named in `spec.md` under Files to Change.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| N/A | N/A | N/A | N/A |
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup confirms the request and inventories the command surface. Implementation deletes the command, keeps the benchmark operation, reroutes the mode and updates the naming files. Verification rebuilds the generated routing files, runs the one test stage and lands the work on main.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The mode row, the renamed assets and the small-edit gate | json reads and `rg` over the changed files |
| Integration | The routing baseline, the trigger index and the command registries | The rebuild commands and the one test stage, which ran on 2027-01-02 |
| Manual | Read the changed command and agent files against the old command at HEAD | Reading and `git show` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 015 | Internal | Green | The removal waits for the loop that automated the catalog and the playbook |
| The one test stage | Internal | Green | It ran green on 2027-01-02 on the final code state |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A routing probe fails after the removal, or a current file is found that still needs the old command
- **Procedure**: Revert the change in git. The old command and its runtime copies return with the revert, and the mode row points back at `/create:benchmark`.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phase 015 is closed | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | The landing on main and the close of this phase |
<!-- /ANCHOR:phase-deps -->

---

