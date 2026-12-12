---
title: "Implementation Plan: Phase 3: bot-page-timeline"
description: "Turns the Chat pane into the selected bot's page, drawn as one timeline from `bots show`, with three new components and split band inks."
trigger_phrases:
  - "bot page timeline plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: bot-page-timeline

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust 2021, ratatui |
| **Framework** | The crate's state, update and screens split |
| **Storage** | None |
| **Testing** | cargo test: chat suite, golden, gallery, architecture |

### Overview
`bot_page.rs` grows out of `chat.rs` and keeps its composer, welcome, notice and queued row. The transcript window becomes a timeline window over `TimelinePayload`, drawn by `timeline_event`, `schedule_line` and a read-only `question_card`.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 001 and 002 handoff rows met
- [ ] The approved mockup frames for `hello` and `nightly-report` at 120x36 are at hand for the eye review

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `cargo test --locked --no-fail-fast` reports 0 failed and clippy exits 0
- [ ] Changed chat frames reviewed by eye before `BOTS_FRAMES_ACCEPT=1`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Read model rendered by stateless components.

### Key Components
- **`screens/bot_page.rs`**: Lays out the schedule line, timeline window and composer.
- **`state/timeline.rs`**: Holds the window, scroll offset and per-source staleness.
- **`components/timeline_event.rs`**: Run started, step, done, failed and stopped lines with time on the right.
- **`components/question_card.rs`**: The card's frame, kind title, reason line and options, read-only in this phase.

### Data Flow
`update/reads.rs` issues `show <bot> --json` for the shown bot, the reducer stores the payload, `state/timeline.rs` windows it, and `bot_page` draws it above the composer.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `tests/chat` suite (194 tests) | Pins the chat page | update fixtures, keep send assertions | `cargo test --locked --test chat` |
| `answer_flow` (46 tests) | Pins answering | not a consumer yet | `cargo test --locked --test answer_flow` |
| Gallery STATES table | One entry per component state | add the three components | `cargo test --locked --test gallery` |
| Light sheet chat frames | Boxed light chat | held by `golden_light` | `cargo test --locked --test golden -- golden_light` |
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup saves the chat frame names and baselines. Implementation adds the show read, the timeline state, the three components, the page and the split band inks. Verification reviews and re-records the chat frames and runs the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Timeline window, ordering tie-break, stale marks | cargo test --lib |
| Integration | Page frames at 7 sizes; composer sends unchanged | tests/chat, tests/golden |
| Manual | Eye review against the one-screen mockup | Frame diff |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 001-runtime-reads | Internal | Yellow until 001 lands | No timeline source |
| 002-grouped-panel | Internal | Yellow until 002 lands | No bot selection on the left |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A chat send test fails or a light frame changes inks.
- **Procedure**: Revert the phase commit; 002's panel keeps working with the old chat pane.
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
| Setup | 002 landed | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | 004-inline-answer |
<!-- /ANCHOR:phase-deps -->

---
