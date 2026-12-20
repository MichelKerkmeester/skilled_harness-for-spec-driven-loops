---
title: "Implementation Plan: Phase 19: composer-claude-input"
description: "Moves the bot's name from a chip in front of the composer's prompt to the right end of the composer's top rule, in capitals, so the input row holds only the prompt and the text. One crate commit with re-recorded frames, then a retake of both capture sets."
trigger_phrases:
  - "composer claude input plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 19: composer-claude-input

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust (bots-tui crate) |
| **Framework** | ratatui, crossterm |
| **Storage** | None |
| **Testing** | `cargo test`, whole-cell goldens, design frames, the crate gate |

### Overview
`frame_edge` already draws a right-end tail of fields on the composer's top rule. The bot's name, in capitals, joins that tail as its last field, and the chip helpers in `layout/chat.rs` give way to one `composer_label`. The input rows lose their lead, so the prompt opens the row and the caret, the click column and the draft width follow.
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
- [x] `crate-gate.sh` prints `failed 0` with `passed` at 1255 or more
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Component drawing over a pure layout layer.

### Key Components
- **`components/composer.rs`**: draws the top rule with its tail and the input rows.
- **`layout/chat.rs`**: owns `composer_label` and `chat_draft_width`, which the drawing and the click mapping share.

### Data Flow
`State` gives the shown bot. `composer_label` returns its printable name in capitals while the rule draws. `chat_composer_block` hands it to `frame_edge`, which drops fields from the front of the tail until the rule fits, so the name goes last.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `composer_chip`, `composer_lead`, `CHIP_MODE`, `CHIP_GAP` | The chip and its width | Removed, `composer_label` added | `rg -n "composer_lead\|composer_chip\|CHIP_MODE" .skilled/skills/system-skilled-bots/runtime/bots-tui` prints nothing |
| `composer_index_at` in `screens/bot_page.rs` | Maps a click to a draft index | Subtracts the prompt's two columns only | The chat click test reads index 5 for the sixth character |
| Goldens, `design/*.md`, the packet copy of `mockups.md` | Recorded frames | Re-recorded | The crate gate compares every frame |
| Capture key scripts | Wait on screen text | Unchanged by the drawing; shot 11's racy wait fixed | `rg -n "WRITE" shots-*.tsv` prints nothing |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `frame_edge` tail order and drops, the rows, the caret | `cargo test --lib components::composer` |
| Integration | Whole frames and the composer rows in `tests/chat.rs`, `tests/panes.rs` | `cargo test`, goldens |
| Manual | Published shots on desktop and phone grids | `capture.sh`, `retake.sh` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 018 merged to main | Internal | Green | The card and notice row would differ |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The operator rejects the new composer, or a capture shows the caret off its cell.
- **Procedure**: Revert the crate commit and the retake commit with `git revert`, which restores the chip, the frames and the published shots together.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 018 merged | Implementation |
| Implementation | Setup | Verification |
| Verification | The crate commit, since `retake.sh` compares shots against it | Closure |
<!-- /ANCHOR:phase-deps -->

---
