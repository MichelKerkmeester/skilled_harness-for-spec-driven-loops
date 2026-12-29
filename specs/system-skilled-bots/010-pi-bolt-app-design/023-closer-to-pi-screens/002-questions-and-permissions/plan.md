---
title: "Implementation Plan: Phase 2: questions-and-permissions"
description: "How the six question and permission screens, their tabs and the two ask rows are built and proven."
trigger_phrases:
  - "questions and permissions plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: questions-and-permissions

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

The card model changes its tab labels to Question 1 to Question 8 and Send, closes Send until every required question has an answer and returns full review rows. The question screen draws the proposals at 120 by 40 and 80 by 24 with descriptions under an option and beside it at 80 columns. The transcript adds the tool row `● Ask ...` and the waiting line while the question waits. One app suite run at the end proves every screen and keeps every permission check.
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
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern

State model with a reducer and a separate view.

### Key Components

- **`Card`**: chooses answers, gates the Send tab, keeps per-tab picks and builds the review rows.
- **`question_screen`**: draws the question and permission screens in place of the input.
- **`tab_line`**: draws the tab row and reports the drawn tab cells for clicks.
- **`resting_rows` and `answer_rows`**: build the ask tool row and the waiting line for the transcript.

### Data Flow

A read fills `InboxItem` with `PayloadQuestion` rows and their `required` flags. `Card` holds the picks and exposes them to the screen. The screen reports each drawn row and button back so a key or click acts only on what stood on the frame. A sent answer goes through one `AnswerCall` and an expired or answered item updates the ask rows.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

N/A: this is a new screen phase and not a fix of a reported finding.

Required inventories:
- Same-class producers: `rg -n 'Submit|tab_name|Question [0-9]' .skilled/skills/system-skilled-bots/app/src`.
- Consumers of changed symbols: `rg -n 'Batch|Review|Ask 1 question|Waiting for your answer' .skilled/skills/system-skilled-bots/app/src .skilled/skills/system-skilled-bots/app/tests`.
- Matrix axes: both sizes 120 by 40 and 80 by 24, question count 1 and 3 and 5 to 8, required and optional questions, mono and ASCII looks.
- Algorithm invariant: no answer is sent before a chosen step, no Send screen opens with a required question open and no yes opens for a cut, masked, expired or changed command.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the six proposal files and the four current frame lines. Implementation builds the card rules, the six screens, the new glyphs and the two ask rows. Verification runs the whole app suite once and checks the criteria and the protected tests.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Work Packages

The packages below are ordered. Their files do not overlap when they run side by side. WP2 and WP3 both need `src/style/sheet.rs`. WP2 goes first and adds every new glyph. WP3 then uses those glyphs and does not edit that file.

- **WP1 Card state, keys and send rules**: `.skilled/skills/system-skilled-bots/app/src/state/card.rs`, `.skilled/skills/system-skilled-bots/app/src/event.rs`, `.skilled/skills/system-skilled-bots/app/src/keys/mod.rs`, `.skilled/skills/system-skilled-bots/app/src/keys/overlay.rs`, `.skilled/skills/system-skilled-bots/app/src/update/overlay.rs`
- **WP2 Overlay screens and glyphs**: `.skilled/skills/system-skilled-bots/app/src/layout/overlay/question_screen.rs`, `.skilled/skills/system-skilled-bots/app/src/layout/overlay/card.rs`, `.skilled/skills/system-skilled-bots/app/src/components/question_card.rs`, `.skilled/skills/system-skilled-bots/app/src/style/sheet.rs`
- **WP3 Transcript ask rows**: `.skilled/skills/system-skilled-bots/app/src/state/timeline.rs`, `.skilled/skills/system-skilled-bots/app/src/layout/chat/talk.rs`, `.skilled/skills/system-skilled-bots/app/src/layout/chat.rs`, `.skilled/skills/system-skilled-bots/app/src/components/timeline_event.rs`
- **WP4 Tests and frames**: `.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs`, `.skilled/skills/system-skilled-bots/app/tests/answer_flow/batch.rs`, `.skilled/skills/system-skilled-bots/app/tests/answer_flow/typing.rs`, `.skilled/skills/system-skilled-bots/app/tests/answer_sizes.rs`, `.skilled/skills/system-skilled-bots/app/tests/card_frames.rs`. WP4 runs after WP1, WP2 and WP3.

The protected test files `.skilled/skills/system-skilled-bots/app/tests/answer_flow/lock.rs`, `.skilled/skills/system-skilled-bots/app/tests/answer_flow/refusal.rs`, `.skilled/skills/system-skilled-bots/app/tests/card_opens.rs` and `.skilled/skills/system-skilled-bots/app/tests/permissions.rs` keep their assertions unchanged.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Card tabs, Send gating, review rows, Esc, glyph stand-ins | cargo test |
| Integration | Frame tests for the six screens at 120 by 40 and 80 by 24, batch clicks and keys, the ask tool row and waiting line | cargo test |
| Manual | Open the app at 80 by 24 and answer a 3 question ask and a delete permission | A pseudo terminal without a window |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 001 shared transcript look and footer rows | Internal | Green | The screens could not stand on the shared look and would wait |
| No new package | Internal | Green | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A screen drops the command, place or expiry of a permission or the Send tab opens with a required question empty
- **Procedure**: Revert the commit of this phase and build the app again. No runtime field changes so the earlier app still reads the same payload.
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
| Setup | None | Implementation |
| Implementation | Setup and phase 001 | Verification |
| Verification | Implementation | Phase 003 |
<!-- /ANCHOR:phase-deps -->

---
