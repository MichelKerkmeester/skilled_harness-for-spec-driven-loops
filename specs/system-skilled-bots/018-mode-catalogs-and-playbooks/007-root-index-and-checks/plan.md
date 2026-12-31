---
title: "Implementation Plan: Phase 7: root-index-and-checks"
description: "The hub root leads to all five modes, the version and changelog say what changed and every check is green."
trigger_phrases:
  - "root index and checks plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 7: root-index-and-checks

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
The lead updates both root indexes by hand, raises the version, writes the changelog entry and refreshes the generated files. The checks and the GitHub job prove it.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The scope of `spec.md` section 3 is written
- [x] Each criterion names a command or an artifact

### Definition of Done
- [ ] All acceptance criteria met
- [ ] The playbook, catalog and link checks exit 0
- [ ] `spec.md`, `plan.md` and `tasks.md` say the same
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One home for each page

### Key Components
- **Root indexes**: lead a reader to the five modes
- **Compiled route manifest**: carries the version the router reads

### Data Flow
The pages of the modes decide the counts. The version feeds the manifest, and the manifest feeds the router.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup: count the pages of each mode. Implementation: update the root indexes. Verification: run the package checks.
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
| Phases 002 to 006 | Internal | Yellow | The counts are not final |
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

