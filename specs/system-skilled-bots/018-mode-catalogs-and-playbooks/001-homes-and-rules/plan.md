---
title: "Implementation Plan: Phase 1: homes-and-rules"
description: "Every feature page and test scenario of the bots skill stands in the mode it belongs to, and every reader of a moved page follows."
trigger_phrases:
  - "homes and rules plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: homes-and-rules

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown pages with bash blocks |
| **Framework** | `sk-create-feature-catalog` and `sk-create-manual-testing-playbook` |
| **Storage** | None |
| **Testing** | Package checks, link check, count script |

### Overview
A map names the home of each page. A script moves the pages, splits the indexes and repairs the links. A count script compares the result with the commit before.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The scope of `spec.md` section 3 is written
- [x] Each criterion names a command or an artifact

### Definition of Done
- [ ] All acceptance criteria met
- [x] The playbook, catalog and link checks exit 0
- [x] `spec.md`, `plan.md` and `tasks.md` say the same
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One home for each page

### Key Components
- **`scratch/homes.py`**: the map
- **`scratch/move.py`**: the move
- **`scratch/count.py`**: the proof that nothing is lost

### Data Flow
The map feeds the mover and the counter. The counter reads the pages before the move from git and the pages after it from the tree.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup: write the map of homes. Implementation: move the pages. Verification: run the package checks.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Package | Form of every page | `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --strict` and `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py` |
| Integration | Links and scenario ids | `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` and the count script |
| Manual | Reading of each moved index | The lead |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| GitHub runs of the bots suites | Internal | Yellow | The whole suite is not proven |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A check that was green before turns red because of this phase
- **Procedure**: `git revert` of the commit of this phase
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Close of the phase |
<!-- /ANCHOR:phase-deps -->

