---
title: "Implementation Plan: Phase 4: inline-answer"
description: "Moves the answer state machine from the docked panel onto the inline card, with Enter twice, a receipt and Alt+N landing."
trigger_phrases:
  - "inline answer plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: inline-answer

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust 2021, ratatui |
| **Framework** | The crate's state, update, keys split |
| **Storage** | None |
| **Testing** | cargo test: answer_flow, render_keys, golden panels |

### Overview
The overlay logic stays and only its trigger and drawing move. `OverlayView` gains an `armed` item id; the card keys arm then send; the receipt reuses the post-answer refresh; Alt+N reads `attention::rank`.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 003 handoff row met
- [ ] The 46 answer_flow tests pass on the starting tree

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `cargo test --locked --no-fail-fast` reports 0 failed and clippy exits 0
- [ ] The two-press rule has a key test that refreshes between the presses
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Explicit state machine with an armed token keyed on item id.

### Key Components
- **`state/overlay.rs`**: The phases plus `armed`; the default option is the least-granting one.
- **`keys/overlay.rs`**: Card keys: Enter, Esc, digits, `y`, `n`, `t`.
- **`update/answers.rs`**: Writes only when the armed id equals the card's id.
- **`components/question_card.rs`**: Armed, sending, refused, receipt and expired states.

### Data Flow
A key on the card goes to `keys/overlay.rs`, the reducer arms or sends, `answers.rs` calls `bots answer --scope ... -- <id> <text>`, the refresh lands, the receipt draws and the selection follows the bot.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `answer_flow` suite | Pins lock, no-write and refusal | update open trigger only | `cargo test --locked --test answer_flow` |
| `update/overlay.rs:1517-1528` kind-aware options test | Pins the option list | update with the card | `cargo test --locked --lib overlay` |
| Docked panel from the Inbox tab | Second open path until 005 | unchanged | answer_flow runs on both paths |
| Palette `answer` command | Jumps to an item | update to arm the card | `cargo test --locked --lib palette` |
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup runs answer_flow on the starting tree and saves its count. Implementation adds `armed`, the card keys, the receipt and Alt+N landing. Verification runs answer_flow on both paths and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Arm, disarm, armed-id check, default option rule | cargo test --lib |
| Integration | answer_flow on the card and the docked panel; key rows | tests/answer_flow, tests/render_keys |
| Manual | Answer `hello` and `digest` in the fixture world | The built screen with the fixture CLI |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 003-bot-page-timeline | Internal | Yellow until 003 lands | No card to arm |
| cargo toolchain | External | Green | No check can run |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Any answer_flow test fails, or a single Enter writes an answer.
- **Procedure**: Revert the phase commit; the docked panel path still answers.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 003 landed | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | 005-remove-tabs-keymap |
<!-- /ANCHOR:phase-deps -->

---
