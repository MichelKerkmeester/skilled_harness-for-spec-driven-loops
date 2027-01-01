---
title: "Implementation Plan: Phase 9: file-names"
description: "Rename in Skilled first, teach the rule, then one system at a time."
trigger_phrases:
  - "catalog file names plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 9: file-names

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
One script renames the files and rewrites the paths. The rule lands in Skilled first, then the script runs on each other system.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Phases 1 to 8 are on Skilled main

### Definition of Done
- [x] Every catalog passes the validator with the name rule
- [x] Every row in `acceptance-criteria.md` is Met
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Rename, regenerate, check, land per repository

### Key Components
- **Rename script**: maps old to new names and rewrites only paths that lead to a renamed file
- **Name rule**: `check_detail_names` in the validator, `SUBJECT_PREFIX` in the converter

### Data Flow
The script renames and rewrites, the generators renew manifests and the trigger index, then the gates run.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup writes the rename script. Implementation covers Skilled, then the other systems. Verification compares every catalog with its state before the rename.

Follow the ordered tasks in `tasks.md`. It owns the phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Name rule in validator, converter and name check | Python tests |
| Integration | Gates of Skilled and own checks of each system | Per repository |
| Manual | Read the folder listing | Terminal |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phases 1 to 8 | Internal | Green | The layout would still change |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A check of a system fails after landing
- **Procedure**: Revert the commit of that system in both repositories.
<!-- /ANCHOR:rollback -->

---

