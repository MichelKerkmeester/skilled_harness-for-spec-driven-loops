---
title: "Implementation Plan: Phase 11: merge-benchmark-into-playbook-skill"
description: "Merge the benchmark skill into the playbook skill the way commit c2f70609d12 merged the catalog skill."
trigger_phrases:
  - "merge benchmark into playbook skill plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 11: merge-benchmark-into-playbook-skill

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Markdown, JSON, Node.js |
| **Framework** | None |
| **Storage** | Markdown and JSON files in git |
| **Testing** | Routing probes, registry tests and link checks |

### Overview
A script has already moved the guide, the templates, the scenarios and the release notes into the owner. The rest of the merge follows the model of commit c2f70609d12, which merged sk-create-feature-catalog into sk-create-skill: the mode keeps its command and its phrases, the packet changes, and the old folder goes. The proof is a routing probe over every old phrase and a file-by-file comparison with the old folder.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phase 010 is closed and on main
- [ ] The old folder and the owner are inventoried

### Definition of Done
- [ ] Every row in `acceptance-criteria.md` is Met
- [ ] The old folder is gone and the advisor probe reaches the owner for every old phrase
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Move, reroute, prove

### Key Components
- **Owner packet**: `sk-create-manual-testing-playbook` gains references/benchmark/, assets/benchmark/, changelog/benchmark/ and the benchmark scenarios
- **Mode row**: `sk-create-manual-testing-playbook-benchmark` in mode-registry.json carries the command `/create:benchmark` and every old alias
- **Routing proof**: `ci-router-vocabulary-reach.cjs` probes every phrase a router declares through the advisor

### Data Flow
Old folder, move into the owner, mode row reroutes, hub and command name the owner, probes and tests prove it.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup inventories the old folder and the owner. Implementation moves the rest, reroutes the mode and updates the hub, the command and the advisor. Verification probes every old phrase and compares every file.

Follow the ordered tasks in `tasks.md`. It owns the phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Mode row and alias move | python3 json checks |
| Integration | Routing probe, registry test, link check | `ci-router-vocabulary-reach.cjs`, `test_create_benchmark_family_registry.py` |
| Manual | Read the owner folder against the old one | Reading |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phase 010 | Internal | In Progress | The merge waits for its landing |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A routing probe fails after the merge lands
- **Procedure**: Revert the merge commit. The old folder and the old mode row return with it.
<!-- /ANCHOR:rollback -->

---

