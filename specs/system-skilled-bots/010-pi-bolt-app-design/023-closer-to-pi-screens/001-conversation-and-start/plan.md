---
title: "Implementation Plan: Phase 1: conversation-and-start"
description: "How the shared conversation look and the eight conversation and start screens are built and proven."
trigger_phrases:
  - "conversation and start plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: conversation-and-start

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust |
| **Framework** | ratatui draws the screen |
| **Storage** | None |
| **Testing** | cargo test |

### Overview
The shared look lands first in the transcript layout, the footer and the style sheet. The eight screens then draw from that look, the run detail moves from its own sheet into the conversation page and every old frame is checked at 120 by 40 and 80 by 24. The whole app suite runs once from the final state.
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
- [ ] `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` exits 0 with no failed test
- [ ] `cargo clippy --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --all-targets -- -D warnings` exits 0
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One shared transcript look

### Key Components
- **`layout::chat::page_lines`**: orders turns, kept steps and the closing line in the mark and text columns with one blank row between blocks
- **`state::timeline::run_standing`**: gives one set of words for a run on every surface and handles the missing facts
- **`components::footer_keys::page_footer`**: draws the two quiet footer rows
- **`components::step_row::step_lines`**: draws each kept or live step and applies the narrow red rule
- **`components::health_page::draw_health` and `state::health::run_rows`**: draw the run detail today and change to the conversation transcript rows

### Data Flow
The reads land in state and `page_items` orders the page. `layout/chat.rs` turns those items into display lines with the closing line at the end of a turn. `screens/bot_page.rs` draws the lines inside the page above the composer and the two footer rows. The run detail read lands in `state.health.run` and draws through the same conversation path so it shares the closing line, the hint line and the footer.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

N/A: this packet builds the conversation and start screens, it does not fix a reported finding.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the eight proposals, the notes and the safety rules and records today's changed frame lines. Implementation carries work packages 1 to 4 in order with packages 2 and 3 side by side. Verification runs work package 5 and the whole app suite once from the final state.

### Work Packages

1. **WP-1 Shared conversation look. Goes first because every later package and phases 002 and 003 stand on it.**
   - `.skilled/skills/system-skilled-bots/app/src/layout/chat.rs`
   - `.skilled/skills/system-skilled-bots/app/src/layout/chat/talk.rs`
   - `.skilled/skills/system-skilled-bots/app/src/layout/chat/block.rs`
   - `.skilled/skills/system-skilled-bots/app/src/components/turn.rs`
   - `.skilled/skills/system-skilled-bots/app/src/components/timeline_event.rs`
   - `.skilled/skills/system-skilled-bots/app/src/components/working_line.rs`
   - `.skilled/skills/system-skilled-bots/app/src/components/footer_keys.rs`
   - `.skilled/skills/system-skilled-bots/app/src/components/composer.rs`
   - `.skilled/skills/system-skilled-bots/app/src/state/timeline.rs`
   - `.skilled/skills/system-skilled-bots/app/src/style/sheet.rs`
   - `.skilled/skills/system-skilled-bots/app/src/style/look.rs`
   - `.skilled/skills/system-skilled-bots/app/design-system/tokens/tokens.json`
   - `.skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs` (shared with WP-2 and WP-4, WP-1 goes first)

2. **WP-2 Conversation screens. Runs after WP-1 and beside WP-3.**
   - `.skilled/skills/system-skilled-bots/app/src/components/welcome.rs`
   - `.skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs` (shared with WP-1 and WP-4, WP-2 goes after WP-1 and before WP-4)

3. **WP-3 Transcript output, folds and red lines. Runs beside WP-2 and shares no file with it.**
   - `.skilled/skills/system-skilled-bots/app/src/layout/chat/kept.rs`
   - `.skilled/skills/system-skilled-bots/app/src/layout/live.rs`
   - `.skilled/skills/system-skilled-bots/app/src/components/step_row.rs`

4. **WP-4 Run detail as a conversation page. Runs after WP-1 and WP-2.**
   - `.skilled/skills/system-skilled-bots/app/src/components/health_page.rs`
   - `.skilled/skills/system-skilled-bots/app/src/state/health.rs`
   - `.skilled/skills/system-skilled-bots/app/src/layout/palette.rs`
   - `.skilled/skills/system-skilled-bots/app/src/screens/mod.rs`
   - `.skilled/skills/system-skilled-bots/app/src/state/mod.rs`
   - `.skilled/skills/system-skilled-bots/app/src/state/context.rs`
   - `.skilled/skills/system-skilled-bots/app/src/keys/health.rs`
   - `.skilled/skills/system-skilled-bots/app/src/screens/live_run.rs`
   - `.skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs` (shared with WP-1 and WP-2, WP-2 goes first)

5. **WP-5 Tests and goldens. Runs last after WP-1 to WP-4.**
   - `.skilled/skills/system-skilled-bots/app/tests/chat.rs`
   - `.skilled/skills/system-skilled-bots/app/tests/chat/queued.rs`
   - `.skilled/skills/system-skilled-bots/app/tests/chat/working_line.rs`
   - `.skilled/skills/system-skilled-bots/app/tests/chat/quiet.rs`
   - `.skilled/skills/system-skilled-bots/app/tests/chat/transcript.rs`
   - `.skilled/skills/system-skilled-bots/app/tests/panes/timeline.rs`
   - `.skilled/skills/system-skilled-bots/app/tests/panes/first_run.rs`
   - `.skilled/skills/system-skilled-bots/app/tests/gallery.rs`
   - `.skilled/skills/system-skilled-bots/app/tests/golden.rs`
   - `.skilled/skills/system-skilled-bots/app/tests/golden/chat.txt`
   - `.skilled/skills/system-skilled-bots/app/tests/golden/mockups.txt`
   - `.skilled/skills/system-skilled-bots/app/tests/live.rs`
   - `.skilled/skills/system-skilled-bots/app/tests/full_page.rs`

Follow the ordered tasks in `tasks.md`. It owns the task state and the Setup, Implementation and Verification checkboxes.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Closing line words and missing facts, footer rows, group sentence, red output rule, working line width | cargo test |
| Integration | The eight screens at 120 by 40 and 80 by 24, keys and mouse, mono and ASCII | cargo test with `tests/chat.rs`, `tests/panes/timeline.rs`, `tests/live.rs` and `tests/full_page.rs` |
| Frame compare | The eight proposal states at both approved sizes | Golden frames in `tests/golden/chat.txt` and `tests/golden/mockups.txt` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Parent goal decisions D1 to D7 | Internal | Green | The screens cannot match the approved design |
| The proposals and `scratch/RULES.md` | Internal | Green | The text and the safety rules have no source |
| Rust toolchain and `cargo test` | External | Green | No check runs |
| Phase 004 design-system pages and pictures | Internal | Later | Phase 001 updates only `app/design-system/tokens/tokens.json`, pages and pictures stay in phase 004 |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A shared look change breaks a screen of phase 002 or phase 003, or a golden frame at 120 or 80 disagrees with its proposal after review.
- **Procedure**: Revert the phase commit and build the app again. Phases 002 and 003 build only after this phase lands.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation (WP-1, then WP-2 beside WP-3, then WP-4) ──► Verification (WP-5)
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Phase handoff to 002 |
<!-- /ANCHOR:phase-deps -->

---
