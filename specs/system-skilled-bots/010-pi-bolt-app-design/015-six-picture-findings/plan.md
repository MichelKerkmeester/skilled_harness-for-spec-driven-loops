---
title: "Implementation Plan: Phase 15: six-picture-findings"
description: "How phase 15 is built and proven."
trigger_phrases:
  - "six picture findings plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 15: six-picture-findings

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust for the app |
| **Framework** | ratatui 0.30 with crossterm 0.29 |
| **Storage** | The files of today. No new stored field |
| **Testing** | cargo test with approved frames, vitest |

### Overview

Each finding is repaired where its rows are made, and the approved frames are recorded again and read. The mock gives the look.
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
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` exit 0, and `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` prints no failed test
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
### Pattern

State, layout and components apart, as the app is built today

### Key Components

- **Buttons**: `foot_tone` gives the ink, and `Change` stands on the page
- **Marker**: `rest_lines` puts it on the first row
- **Groups**: `call_rows` puts a blank row above each call
- **Key**: `toggle_hint` serves the group and the single call
- **Changed words**: `changed_parts` pairs lines by what they share

### Data Flow

State, rows, inks, frame.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the numbers of both suites and reads the code named in `spec.md`. Implementation follows the order of the tasks, each with its test. Verification runs both suites, looks at the screens and fills the criteria.

Follow the ordered tasks in `tasks.md`. It owns the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Groups, call line, headings, slash list and changed words | cargo test |
| Integration | The page at 120 by 40 and at 80 by 24 | Approved frames in `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests` |
| Manual | The running app with the stand-in and invented bots | tmux and `scratch/capture.sh` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 14 | Internal | Green | The list has its place from there |
| The capture harness | Internal | Green | It made the pictures of phase 13 |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A test of today fails and the cause is this phase, or the operator rejects the result
- **Procedure**: Revert the commits of this phase on the branch. Main does not change before the operator chooses to land it.
<!-- /ANCHOR:rollback -->
