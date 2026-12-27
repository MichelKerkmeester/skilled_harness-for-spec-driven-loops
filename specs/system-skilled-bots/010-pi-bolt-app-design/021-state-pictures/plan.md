---
title: "Implementation Plan: Phase 21: state-pictures"
description: "How phase 21 is built and proven."
trigger_phrases:
  - "state pictures plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 21: state-pictures

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Rust, Python, Markdown |
| **Framework** | ratatui draws the frames, Pillow draws the pictures |
| **Storage** | Files in the repository |
| **Testing** | cargo test and the folder checks |

### Overview

The states are read from the code first. Workers then add frames part by part. One script draws all pictures and one check compares states, frames and pictures.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES
### Definition of Ready

- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done

- [ ] All acceptance criteria met
- [ ] `cargo test` in `app` exits 0 and the folder checks print `issues 0`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
### Pattern

States from the code, frames from the tests, pictures from the frames

### Key Components

- **`components.json`**: the states of each part
- **`component_pictures.py`**: one picture for each state
- **`component-pages.py`**: compares states and pictures

### Data Flow

Code, test frame, picture, page. The check walks back the same way.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup lists the states. Implementation adds frames, pictures and the check. Verification reads every picture and runs the whole app suite once.

Follow the ordered tasks in `tasks.md`. It owns the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | The folder scripts with a missing and an old picture | `test_` files beside the scripts |
| Integration | States, frames and pictures | `gallery` and `golden` |
| Manual | Each picture by eye | Reading |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phase 19 | Internal | Yellow | The files would move twice |
| Pillow | External | Green | Nobody can draw a new picture |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The pictures or the check get in the way of a change of the app
- **Procedure**: Revert the commits of this phase. No code of the app depends on it.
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
