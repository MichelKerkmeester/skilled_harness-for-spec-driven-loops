---
title: "Implementation Plan: Phase 17: component-pages"
description: "How phase 17 is built and proven."
trigger_phrases:
  - "component pages plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 17: component-pages

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown, Rust for the test, Python for the pictures |
| **Framework** | ratatui 0.30 draws the frames, Pillow draws the pictures |
| **Storage** | Files in the repository, no stored data of a bot |
| **Testing** | cargo test |

### Overview

The gallery test already draws each state of each part. It now writes those frames in full colour, a script draws them as pictures and the test compares both with the pages. The shape of a folder follows the design system of the Skilled Transcriber, which the operator named as the example.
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
- [ ] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` exit 0
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
### Pattern

One source per fact, and a test that compares the copies

### Key Components

- **Frames**: the gallery test writes one file per part with every state in full colour
- **Pictures**: `component_pictures.py` draws each file and writes a sum of its text into the picture
- **Pages**: one folder per part under `design/components`, in kebab case
- **Check**: `pages.rs` reads folders, headings, state names, links and sums

### Data Flow

Code, frames, pictures, pages. The test walks the same way back.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records what exists. Implementation writes the script, the check and one example page first, then the other pages side by side. Verification reads every page against its source, looks at the pictures and runs the whole app suite once.

Follow the ordered tasks in `tasks.md`. It owns the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Folders, headings, state names, links and sums | `every_component_has_its_page_and_picture` |
| Integration | The whole app suite, since the check stands beside its other tests | cargo test |
| Manual | Signs, wide signs and box lines in the pictures, and each page against its source | Reading |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The bots code of 2026-12-26 | Internal | Yellow | It has to be on main first, since the pages describe it |
| Pillow | External | Green | Without it nobody can draw a new picture. The test does not need it |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The operator rejects the shape, or the check gets in the way of a change of the app
- **Procedure**: Revert the one commit of this phase. No code of the app depends on it.
<!-- /ANCHOR:rollback -->
