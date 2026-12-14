---
title: "Implementation Summary: Phase 4: inline-answer"
description: "An open question is now answered on its card on the bot's page: Alt+N lands the cursor there, the first Enter arms the least-granting answer, the second sends it keyed to the card's own item, and a receipt names the next waiting question."
trigger_phrases:
  - "inline answer implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/004-inline-answer"
    last_updated_at: "2026-12-12T23:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the card answer, Alt+N landing and receipt"
    next_safe_action: "Merge after 002 and 003; 005 migrates the 46 tests to the card"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/lists.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/tests/answer_flow/card.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-019-004"
      parent_session_id: null
    completion_pct: 95
    open_questions: []
    answered_questions:
      - "AC-001 is deferred to 005 (D012): the 46 answer_flow tests move to the card when the docked panel is removed"
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 004-inline-answer |
| **Completed** | 2026-12-12; AC-001 closed 2026-12-13 once 005 moved the 46 tests onto the card (D012) |
| **Level** | 2 |
| **Base** | `5bd376a5991` on `worktrees/688-bots-redesign-004-answer`, built beside 002 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The answer prompt now has a second home: the question card on the bot's page. The same `Overlay` state machine drives it, so the lock, the refusal handling, the gone state and the typed line are the ones the docked panel already had. The docked panel still opens from the Inbox tab until 005 removes it.

- **Landing on the card.** Alt+N goes to the next bot that needs you, in the order the bots column draws them (`bots_by_attention`, each bot's oldest question first), switches to its page and puts the cursor on its card with nothing armed. With no card open, a shown bot that waits gets the cursor on its own card first. The palette's `answer` entries land in the same place. A typed answer left behind is kept for its item, as before.
- **Two presses.** `OverlayView` gains `on_card` and `armed: Option<ItemId>`. On the card the first `Enter` arms the cursor's reply, or the least-granting one (`default_row`: `Approve once` on a decision, never the grant; nothing on a choice). Only a second `Enter` while `armed` names the overlay's own item sends. A digit arms its reply. A move or an edit disarms. `Esc` disarms first, then leaves the card. `y` and `n` keep their meaning. The grant, armed by picking it, opens its confirm line on the armed `Enter`, and only the confirm writes.
- **Never out of view.** A send, a `y` and a grant confirm on the card act only while the transcript window draws the whole question and the reply or confirm they send; otherwise the page scrolls to the card and nothing is written.
- **Closing under the cursor.** A refresh that drops the item or marks it expired turns the card to `Expired` or `Answered elsewhere`, takes back the arming, and the next `Enter` writes nothing. The card the cursor is on stays on the page whatever the `show` read says, and it draws while the page's other reads are still out.
- **The card.** At rest the card is the read-only three lines 003 built. With the cursor on it, its head stands over the answer flow's own lines (`card_content`, the panel's list math reused inline): the whole question, the numbered replies with the cursor mark, the armed reply on the selection band, the confirm, the command to re-run, a status line saying what the next `Enter` does, and the typed line.
- **Receipt.** A landed card answer leaves one line on the bot's page, `✓ Approved once · next: digest asks Which channel? · Alt+N`, or `⊘ Denied`, `Sent "email"`, `Sent your answer`, `Approved for 1h`, and `nothing else waits on you` when nothing does. The page keeps showing the answered bot, so the column's selection follows it to its new group. A card answered from here leaves the page at once.
- **Keys.** Three overlay rows: `Enter arm`, `Enter send armed`, `Esc disarm`, with four conditions (`OnCard`, `NotOnCard`, `Armed`, `NotArmed`). The panel's `Enter pick` and the typed line's `Enter send` gained `NotOnCard`; `Esc close` gained `NotArmed`. The `advance` field and the Inbox landing it served are gone, since both Alt+N and the palette now land on the card.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `bots-tui/src/state/overlay.rs` | Modified | `on_card`, `armed`, `Receipt`, `default_row`; `advance` removed; 1 unit test |
| `bots-tui/src/state/attention.rs`, `state/mod.rs`, `state/context.rs`, `state/timeline.rs` | Modified | `waiting_walk`, `next_card`; `receipt` on the state; the two key facts; the held card and the answered-card drop |
| `bots-tui/src/keys/mod.rs`, `keys/overlay.rs`, `keys/tests.rs` | Modified | Actions `Arm`, `SendArmed`, `Disarm`; the card rows and conditions; `next_waiting_key` |
| `bots-tui/src/update/overlay.rs` | Modified | `open_prompt`, the card arms, `reveal_card`; disarm on gone and refusal |
| `bots-tui/src/update/answers.rs` | Modified | `leave_receipt` |
| `bots-tui/src/update/lists.rs`, `update/shell.rs`, `update/mod.rs` | Modified | `open_next_waiting` and `open_card`; the palette's answer landing; the wheel on the card |
| `bots-tui/src/layout/overlay.rs`, `layout/chat.rs` | Modified | `card_content`, `card_width`, the card status; per-card line counts, `ChatLine::Receipt`, `card_shows`, `card_scroll` |
| `bots-tui/src/components/question_card.rs`, `screens/bot_page.rs` | Modified | The card's answer lines and the receipt line; 3 unit tests; the held card skips the loading block |
| `bots-tui/src/update/attention_tests.rs` | Modified | The four Alt+N and palette landing tests rewritten for the card |
| `bots-tui/tests/answer_flow/card.rs`, `tests/answer_flow.rs`, `tests/answer_flow/README.md` | Created, Modified | 7 card-path tests and their registration |
| `bots-tui/tests/render_keys.rs` | Modified | 2 card key tests; the bound-label harness sets the card conditions |
| `bots-tui/tests/golden.rs`, `golden/chat.txt`, `golden/keys.txt` | Modified | Two card states at four sizes; the three new key rows |
| `bots-tui/src/update/README.md` | Modified | The `lists.rs` function row |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Baselines were measured first on `5bd376a5991`. The state and key rows landed, then the reducer arms, the card layout and drawing, Alt+N and the receipt. The whole suite ran after each step; the 46 answer_flow tests never changed. The card-path tests, key tests and unit tests followed, the two goldens were re-recorded and read by eye, and every gate was rerun from the final state.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| One state machine, two hosts | The 46 tests pin lock, refusal and gone on `Overlay`; the card reuses it whole, so those rules hold on the card by construction and stay pinned |
| The armed row is the cursor | One field to keep honest; `armed` names the item, the cursor the reply, and a move disarms |
| A digit arms rather than sends on the card | Only a second `Enter` sends, so a stray digit cannot write either |
| Visibility is measured before the prompt leaves the state | The page draws the card from the prompt, so the reducer measures the window first and moves it after |
| Alt+N walks bots in column order | REQ-006 names `attention::rank`; the walk follows the order the column draws, not the oldest question overall |
| No grant receipt word beyond `Approved for 1h` | The grant length is fixed at one hour by `GRANT_HOURS` |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Before (`5bd376a5991`) | After |
|-------|--------|-------|
| `cargo test --locked --no-fail-fast` | 1379 passed, 1 failed, 1 ignored; the failure, `pty_smoke::interposer_passes_a_paste_with_escapes_whole`, passed when rerun alone | 1393 passed, 0 failed, 1 ignored, exit 0 (+13 tests) |
| `cargo test --locked --test answer_flow` | 46 passed | 53 passed, 0 failed; the 46 unchanged |
| `cargo test --locked --lib` | 708 passed | 712 passed, 0 failed (+4) |
| `cargo test --locked --test render_keys` | 134 passed | 136 passed, 0 failed (+2) |
| `cargo test --locked --test golden` | 8 passed | 8 passed; `chat.txt` gains 8 frames and changes none, `keys.txt` changes the card rows |
| `npx vitest run --no-coverage` | 107 files, 2000 passed | 107 files, 1996 passed, 4 failed, exit 1: four process tests timed out (`chain`, `isolation`, `race`, `queue-property`) while six other worktrees ran their own suites (load 12 to 20). Rerun alone, three passed and `queue-property.vitest.ts` timed out again at its hard-coded 120 s (145 to 245 s under load). No runtime TypeScript, test or CLI file differs from `5bd376a5991`, where all 2000 passed |
| `cargo fmt --check` | - | exit 0 |
| `cargo clippy --locked --all-targets -- -D warnings` | - | exit 0 |

The two presses are pinned by a test that bites: with the arm press changed to send, `enter_twice_arms_then_sends_one_approval`, `refresh_between_presses_never_answers_another_item` and `expired_while_armed_writes_nothing` failed, and they pass on the final tree. The eight new frames were read by eye: the card's head over the whole question, `❯ 1. Approve once` on the band with `armed: Approve once · Enter sends it · Esc takes it back` under the replies, the footer `Enter send armed  Esc disarm  Ctrl+C close`, the ASCII stand-ins `>` and `!`, and after the answer `✓ Approved once · next: digest asks Which channel? · Alt+N` above the composer with `hello` still shown.

## NFR Verification

| NFR ID | Target | Actual | Status |
|--------|--------|--------|--------|
| NFR-P01 | Arming draws in the same frame as the key press | Arming sets two view fields in the reducer; the next draw reads them, no effect or read in between | Pass |
| NFR-S01 | An answer is written only by the second press on the armed item id | `SendArmed` sends only while `armed` names the overlay's captured id; `card_shows` gates it on the drawn window; pinned by the card tests | Pass |
| NFR-R01 | A failed send keeps the answer and shows the refusal | The card shares `overlay_on_answered` with the panel, which keeps the buffer and the refusal line; the card also disarms | Pass |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The 46 answer_flow tests still open the docked panel.** They pass unchanged, and no assertion line in the existing files changed. Their frame and row assertions describe the docked panel (`assert_frame("Decision overlay, ...")`, `line_row(.., "    1. Approve once")`, the footer row 23), so they cannot run with the card as the open path without rewriting what they assert. The card path has its own 7 tests in `tests/answer_flow/card.rs`. AC-001 is deferred to 005 by D012 in the parent `decision-record.md`: the 46 move onto the card once, when 005 removes the panel.
2. **No terminal caret on the card's typed line.** The line draws `> text` and edits at the caret, but the terminal cursor is not placed there as the panel does.
3. **The read-only card still names `Alt+2 → inbox`.** Changing it re-records 003's frames; Alt+N answers too, and the hint should change when 005 removes the Inbox tab.
4. **`next_needs_you` is now unused outside its test.** It was the old Alt+N walk; left in `state/attention.rs` to keep that file's diff small beside 002.
5. **Vitest did not come out clean under load.** Four process tests timed out while six other worktrees ran their suites; rerun alone, three passed and `tests/queue-property.vitest.ts` still ran past its hard-coded 120 s. No runtime TypeScript, test or CLI file differs from the base, where all 2000 passed, so the cause is the load, but the gate as written is not met until it runs on a quieter machine.
6. **The crate README's key table** (`bots-tui/README.md` rows for Alt+N and the palette's `answer`) still describes the Inbox landing; docs are 008's.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Actual | Reason |
|---------|--------|--------|
| Point the 46 answer_flow tests' open trigger at the card (T007) | They stay on the docked panel; 7 new tests run the card path | Their assertions are panel frames; see Known Limitations 1 |
| Palette `answer` arms the card | It lands on the card with nothing armed | Arming from a menu `Enter` would make that `Enter` the first of two; landing keeps both presses on the card |
| Re-record `tests/golden/panels.txt` (T009) | `chat.txt` gains the two card states; `panels.txt` is untouched | The card draws on the bot page, whose frames live in `chat.txt`; `write-frames.sh` not run, no picture was needed |
| Files in the spec's table | Also `state/attention.rs`, `state/timeline.rs`, `state/context.rs`, `keys/mod.rs`, `layout/chat.rs`, `screens/bot_page.rs`, `update/shell.rs`, `update/mod.rs` | The walk, the held card, the key facts, the line counts and the palette landing live there |

## Seams for the Merge

- **Selection follows the bot through `chat_view.bot`.** Alt+N and the palette set `state.chat_view.bot` through `choose_chat_bot`, and a landed answer leaves it on the answered bot. 002's panel should read its selected bot from that field (or write it), so the panel's highlight follows the bot to its new group without further work.
- **Alt+N switches `active_tab` to `Tab::Chat`.** `open_card` in `update/lists.rs` sets the tab; when 005 removes the tabs, drop that line and keep the rest.
- **Walk order.** `waiting_walk` reads `bots_by_attention`. If 002 replaces that order with its groups, point `waiting_walk` at the panel's order so Alt+N walks the panel top to bottom.
- **Docked panel.** `layout::overlay::split` returns no panel while `overlay_view.on_card`; the Inbox `Enter` still opens the panel with `on_card` false. 005 can delete the panel path and move the 46 tests to the card (Known Limitations 1).
- **Files most likely to conflict:** `state/attention.rs` (002 groups the panel), `keys/overlay.rs` and `tests/golden/keys.txt` (005 rewrites the key table), `tests/golden/chat.txt` (002 redraws the left side; re-record after the merge), `screens/bot_page.rs` and `layout/chat.rs` (003's files).

## Post-Merge Fix

The post-merge UI review (`review/review.md`) found one P1 here, F1: at 70x16 and 60x14 the arrows moved the card's cursor out of view, an Enter armed a reply nobody could see, and the footer then stuck on `Enter send armed` with nothing it could send. Commit `618c5ce3bfe` makes the card follow its cursor. The window that already kept a typed answer in view now also serves the cursor: it draws the card's lines down to the cursor's reply, with the question above it wherever both fit and the status line under them while there is room. An arrow, a digit, or an arming or sending Enter whose reply the window does not draw moves the page there first. An arming Enter on an unseen reply only moves, so the next Enter arms what the operator now sees. The footer names `Enter send armed` only while the armed reply and its question are drawn.

- **Test:** `tests/answer_flow/card.rs::the_cursor_stays_in_view_at_60x14` and `the_cursor_stays_in_view_at_70x16` press ↓↓ and assert the reply under the cursor and the question are drawn after each press, that `❯ 2. Deny` and then `armed: Deny` draw, that after PgUp the footer drops the send and Enter brings the reply back without writing, and that the last Enter writes `deny` once. Both fail on the base `978bdedb803`.
- **Changed test:** `ui_04_enter_on_a_partly_shown_row_pages_and_sends_nothing` asserted that ↓↓ left the wrapped reply cut. It now asserts that the reply draws whole, then pages it off and checks that two Enters write nothing.
- **Pictures:** none drew differently. No published shot moves a card's cursor on a screen too short for the card.
- **Left for the docs phase:** F3, the acceptance criteria's closure line, `completion_pct: 95` and the `Implemented` status. F2, the card's marker naming `Ctrl+O`, is open.
