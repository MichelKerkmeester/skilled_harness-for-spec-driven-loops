---
title: "Implementation Plan: Phase 2: buttons-and-mouse"
description: "How phase 2 is built and proven."
trigger_phrases:
  - "buttons and mouse plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: buttons-and-mouse

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Rust 2021 |
| **Framework** | ratatui with crossterm 0.29 |
| **Storage** | None |
| **Testing** | cargo test, golden frames, tmux for pictures |

### Overview
The reducer gets a press and a release instead of one click. The press remembers which button it hit, the release acts when it hits the same one. The code that acts on a click today stays and runs on release, so its tests keep their meaning.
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
- [ ] `cargo test` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` prints no failed test and no fewer tests than the baseline
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Message and reducer, as the app has it today

### Key Components
- **Press and release messages**: `Msg::Press`, `Msg::Release` with its cell and `Msg::Point` for a move. `Msg::Click` stays the act itself
- **Button name**: one enum that names an answer by question and number, `Send`, `Change`, `Take back` or a footer key. Without it a release could not tell whether it hits the same button
- **Pointer state**: the button under the pointer, the armed one and since when each button stands where it stands
- **Card buttons**: the card layout returns the cells of each button, so drawing and hit test read the same facts

### Data Flow
crossterm event, `Msg::Press` with the guards in `App::feed`, armed button in the state, `Msg::Release`, same button, `Msg::Click`, the act of today.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup takes the baseline of the suite. Implementation goes from the messages over the guards to the drawing. Verification runs the suite, a real terminal session in tmux and the pictures.

Follow the ordered tasks in `tasks.md`. It owns the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Each guard, each look of a button, the hit test | cargo test |
| Integration | Choose and send through the reducer to `SendAnswer` | `tests/answer_flow`, `tests/card_frames.rs` |
| Manual | Real mouse bytes sent to the app in tmux, pictures at three widths | tmux, a browser for the picture |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| crossterm mouse events with moves | External | Green | No light under the pointer |
| Operator answer on clicks | Internal | Green | None, it is recorded |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: An answer leaves without a second click, or a key test fails
- **Procedure**: Revert the commits of this phase. No stored data changes.
<!-- /ANCHOR:rollback -->
