---
title: "Implementation Plan: Phase 10: reading-layout"
description: "A script moves and reshapes, one worker per detail file rewrites, a check guards the facts."
trigger_phrases:
  - "catalog reading layout plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 10: reading-layout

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
| **Testing** | Validator, fact check, link check and own checks per system |

### Overview
A script does the mechanical part. Then one worker per detail file rewrites the text, with a check that finds each lost command, name and number. The index sentences follow from that work. Skilled lands first, then one system at a time.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Phases 1 to 9 are on Skilled main
- [x] Michel approved the layout

### Definition of Done
- [x] Every catalog passes the validator with the layout rules
- [x] Every row in `acceptance-criteria.md` is Met
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Reshape by script, rewrite by reader, check, land per repository

### Key Components
- **Layout script**: `catalog_layout.py` builds the tables, moves detail out of the index, joins the file tables and moves the links
- **Layout rules**: `check_index_layout` and `check_detail_layout` in the validator
- **Fact check**: compares each feature with its text before the rewrite

### Data Flow
Flat catalog, layout script, one worker per detail file, sentences into the index, one worker per index, generators, gates.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup builds the script and the rules. Implementation rewrites Skilled and then the other systems. Verification compares facts and reads samples.

Follow the ordered tasks in `tasks.md`. It owns the phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Layout script, layout rules, capability report | Python tests, vitest |
| Integration | Gates of Skilled and own checks of each system | Per repository |
| Manual | A sample of each package against the old text | Reading |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phases 1 to 9 | Internal | Green | Names and places would still change |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A check of a system fails after landing
- **Procedure**: Revert the commit of that system in both repositories.
<!-- /ANCHOR:rollback -->

---

