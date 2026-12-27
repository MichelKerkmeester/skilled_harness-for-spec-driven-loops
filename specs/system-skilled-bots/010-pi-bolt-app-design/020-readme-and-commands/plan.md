---
title: "Implementation Plan: Phase 20: readme-and-commands"
description: "How phase 20 is built and proven."
trigger_phrases:
  - "readme and commands plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 20: readme-and-commands

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Markdown, YAML |
| **Framework** | `sk-doc`, its README and command modes |
| **Storage** | None |
| **Testing** | `validate_document.py`, the command checks, a second reader |

### Overview

The facts and warnings of the present README are listed first. The new README is written against that list. The commands are compared rule by rule and repaired.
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
- [x] `validate_document.py` exits 0 on the README and the four commands
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
### Pattern

One short front page, details in the guides

### Key Components

- **README**: what it is, features with pictures, first steps, links
- **Commands**: router, presentation text and the two workflow files each

### Data Flow

A reader goes from the README to a guide. A command goes from its router to its assets.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup lists the facts of the README and the rules for commands. Implementation rewrites both. Verification lets a second reader compare them with the code.

Follow the ordered tasks in `tasks.md`. It owns the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Document | Shape, links, pictures | `validate_document.py`, link check |
| Command | Mirrors and contracts | The command tree check |
| Manual | A new reader follows the first steps | Reading |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phase 19 | Internal | Yellow | Paths would be wrong again |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A command no longer runs or the operator rejects the README
- **Procedure**: Revert the commit of this phase.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

| Phase | Depends On | Blocks |
|---|---|---|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | None |
<!-- /ANCHOR:phase-deps -->
