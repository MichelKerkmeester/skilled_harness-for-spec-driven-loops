---
title: "Implementation Plan: Phase 18: design-system-folder"
description: "How phase 18 is built and proven."
trigger_phrases:
  - "design system folder plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 18: design-system-folder

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown, Python for the scripts, Rust for the tests |
| **Framework** | ratatui draws the frames, Pillow draws the pictures |
| **Storage** | Files in the repository, no stored data of a bot |
| **Testing** | cargo test, and `test_` files beside the scripts |

### Overview

The new folder stands beside `design/`, which keeps the two frame documents and the script its own title names. The scripts come first, because they write the links and lists that every page needs. One part, one token file and one page are finished as examples. The other pages then follow side by side.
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
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` exit 0
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
### Pattern

One source per fact, a script that writes the copies and a check that compares them

### Key Components

- **`components.json`**: every part with its layer, source, functions and states. The gallery test holds it to the code
- **`pages/pages.json`**: every page with its code files and pictures
- **`component-pages.py`**: writes the blocks for functions, roles, callers and lists. `--check` writes nothing
- **`component-links.py`**: source links, picture links and the READMEs of `code/` and `screenshots/`
- **`check-readme-shape.py`**: the form, the length limits and dead links, taken over with its limits unchanged
- **Tests in Rust**: states, picture sums and token values

### Changed Headings

The forms stay as they are except for two names. "Keyboard and VoiceOver" becomes "Keyboard and mouse". "Properties" lists Rust functions. "Looks by terminal" from phase 17 becomes a topic under "Behaviour", so no fact of the old pages is lost.

### Layer Rule

A part belongs to the lowest layer whose rule it meets, judged by what it draws. A small helper function that a lower part borrows from a higher one does not move it.

### Data Flow

Code, frames, pictures, manifests, generated blocks. The checks walk the same way back.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the starting numbers and settles the README forms. Implementation moves the parts, brings the scripts over, finishes one example of each form and then writes the rest side by side. Verification reads every page against the code, looks at the pictures and runs the whole app suite once.

Follow the ordered tasks in `tasks.md`. It owns the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Each script on a small made-up folder, with one fault per check | `test_` files beside the scripts |
| Integration | Parts, states, pictures, links and tokens against the code | `gallery`, `design_md`, then the whole app suite |
| Manual | Each page against its source, each picture by eye, and the HTML page without a visible window | Reading |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Yes of the operator for the build | Internal | Green | Given on 2026-12-27 |
| The example in the Transcriber project | Internal | Green | Its forms are copied into the template of this phase |
| Pillow | External | Green | Without it nobody can draw a new picture. The checks do not need it |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The operator rejects the shape, or a check gets in the way of a change of the app
- **Procedure**: Revert the commits of this phase. No code of the app depends on it.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | None |
<!-- /ANCHOR:phase-deps -->
