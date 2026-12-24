---
title: "Implementation Plan: Phase 8: full-page-chat"
description: "How phase 8 is built and proven."
trigger_phrases:
  - "full page chat plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 8: full-page-chat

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

The conversation page stops asking for the frame. The bots list becomes a layer over the page and uses the rows the panel draws today. The colours move to roles first, so the pictures of later phases already use them.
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
- [ ] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` exit 0, and `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` prints no failed test
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
### Pattern

State, layout and components apart, as the app is built today

### Key Components

- **Page**: the conversation, the input and the footer over the full width
- **Bots list**: a layer that opens and closes and never touches the draft
- **Role table**: one colour per meaning, compared with the design document by a test

### Data Flow

Key or slash command, open layer, chosen bot, conversation page. Attention of another bot, footer cue.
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
| Unit | Page and bots list | cargo test |
| Integration | The page at 120 by 40 and at 80 by 24 | Approved frames in `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests` |
| Manual | The running app with the stand-in and invented bots | tmux and the harness of phase 6 |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 7 | Internal | Yellow | This phase builds on its result and waits |
| The operator tries the keys in their own terminals | Internal | Green | The slash command does not wait for it |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A test of today fails and the cause is this phase, or the operator rejects the result
- **Procedure**: Revert the commits of this phase on the branch. Main does not change before the operator chooses to land it.
<!-- /ANCHOR:rollback -->
