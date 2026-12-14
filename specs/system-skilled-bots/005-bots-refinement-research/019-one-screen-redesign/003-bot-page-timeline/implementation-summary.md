---
title: "Implementation Summary: Phase 3: bot-page-timeline"
description: "The chat pane became the selected bot's page: a schedule line on top, then one timeline of turns, run events and read-only question cards in time order, newest above the composer, read from bots show beside the transcript."
trigger_phrases:
  - "bot page timeline implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/003-bot-page-timeline"
    last_updated_at: "2026-12-12T21:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the bot page timeline, its show read and three components, re-recorded the chat goldens"
    next_safe_action: "Merge after 002 into the redesign branch, then build 004-inline-answer on the read-only card"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/timeline.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/reads.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/timeline_event.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-019-003"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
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
| **Spec Folder** | 003-bot-page-timeline |
| **Completed** | 2026-12-12 |
| **Level** | 2 |
| **Base** | `f5f7317da10` on `worktrees/685-bots-redesign-003-timeline`, built beside 002 and 007 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The chat pane now draws the selected bot's page as one timeline, in the place the Chat tab draws today, so it sits beside whatever left side the merge brings.

- **The `show` read.** Choosing a bot and each refresh on the page issue `bots show <bot> --json` beside the transcript read (`Effect::FetchShow`, `Msg::Shown`, `Payload::Timeline`, `cli::show`, `parse_timeline`). The payload is kept per bot in `State::timelines`. A read of another bot supersedes one still out; a failed read keeps the last good payload. A send's reply still reads the transcript alone, so every chat send, queue and failure path and its effect list stayed as it was.
- **One timeline.** `state::page_items` places the runs and the open questions of the `show` read among the transcript's turns by time. At one instant a turn draws first, then a run, then a question. A run whose `runId` matches a reply's folds into that reply. A parked-question message folds into the question's card. A working run is left out while a send is out, since the working line already stands for it.
- **The page.** `screens/chat.rs` became `screens/bot_page.rs`. It draws the schedule line (`↻ every day at 09:00 · next run in 11h`, or `no schedule · runs when you ask`) on the first row, a muted `runs unavailable` (or questions, or both) line under it when a source did not read, then the timeline with a dashed day line where the UTC day changes, the composer unchanged at the bottom. The folded ask row above the composer stays away when the card already draws that question.
- **Three components.** `schedule_line` (the schedule line and the unread line), `timeline_event` (one run line with its static state glyph and its age at the right, `r retry · a ask why` as text on a failed run, and the day line) and `question_card` (head with kind and expiry, the question, the answers and the inbox key; read-only).
- **Band inks.** The selection band (`#2a2726`, selection surface) and the turn band (`#373737`, `band` ink) were already two inks. `sheet::tests::bands_differ` now pins them apart at 256 colours and truecolor and fails when they are made equal.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `bots-tui/src/state/timeline.rs` | Created | Per-bot `show` store, page order, folds, staleness, unread sources; 7 unit tests |
| `bots-tui/src/screens/chat.rs` -> `screens/bot_page.rs` | Renamed, Modified | The page: top lines, timeline lines, welcome kept only for a page with nothing to tell |
| `bots-tui/src/components/schedule_line.rs`, `timeline_event.rs`, `question_card.rs` | Created | The three parts, 10 unit tests |
| `bots-tui/src/layout/chat.rs` | Modified | `ChatLine::Day`, `Event`, `Card`; `chat_top_rows`; the window cuts at any entry's start; the ask row suppressed under a card |
| `bots-tui/src/update/reads.rs`, `update/mod.rs`, `update/chat.rs` | Modified | `issue_page_fetch`, `on_shown`, the pick issuing the page reads |
| `bots-tui/src/state/messages.rs`, `state/mod.rs`, `cli/*.rs`, `data.rs`, `app.rs` | Modified | The read's message, effect, payload, call and worker job |
| `bots-tui/src/style/sheet.rs` | Modified | `bands_differ` test, dark sheet only |
| `bots-tui/src/screens/mod.rs`, `screens/body.rs`, `components/mod.rs` | Modified | Module wiring and the renamed screen's path |
| `bots-tui/tests/chat/timeline.rs`, `tests/gallery/timeline.rs` | Created | Page tests and the gallery entries |
| `bots-tui/tests/chat.rs`, `chat/support.rs`, `gallery.rs`, `golden.rs`, `golden/chat.txt` | Modified | Registration, `land_show`, STATES rows, two golden states at four sizes |
| `bots-tui/tests/fixtures/payloads/show-hello.json`, `tests/fixtures/bots` | Created, Modified | The hello timeline fixture; the fake CLI answers `show` |
| `bots-tui/tests/panes/support.rs`, `panes/dl_15.rs`, `panes/dl_17.rs`, `gallery/frame.rs` | Modified | The new payload arm and the renamed screen path |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Baselines were measured first on `f5f7317da10`. The read plumbing landed and the two effect-list tests that pin a pick and a refresh were updated, while every send test kept its assertion. Then the order logic, the components, the page and the tests landed, the chat goldens were re-recorded and read by eye, and every gate was rerun from the final state.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| Turns come from the transcript read, runs and questions from `show` | The send, queue and failure paths live on the transcript, and a sent line must draw before any read returns |
| A send's reply reads the transcript only | REQ-003 keeps every send test's effect list; the poll brings the runs within one interval |
| Day lines only where the day changes | The existing chat frames keep their bytes; a page of one day draws none |
| UTC days and ages, not clock times | Goldens stay independent of the zone the tests run in, and turns already read by age |
| The schedule line's stale word stands at its right edge | The pane title belongs to `pane_title.rs`, which another phase reshapes; the mark still sits on the page's first row |
| No new glyph or role | The run marks, `↻`, `╌` and `?` already live in the sheet with ASCII stand-ins |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Before (`f5f7317da10`) | After |
|-------|--------|-------|
| `cargo test --locked --no-fail-fast` | 1354 passed, 0 failed, 1 ignored | 1380 passed, 0 failed, 1 ignored, exit 0 (+26) |
| `npx vitest run --no-coverage` | 106 files, 1990 passed | 106 files, 1990 passed, exit 0 (no runtime file changed) |
| `cargo fmt --check` | - | exit 0 |
| `cargo clippy --locked --all-targets -- -D warnings` | - | exit 0 |
| `cargo test --locked --test chat` | 218 passed | 225 passed, 0 failed |
| `cargo test --locked --test golden` | 8 passed | 8 passed; `chat.txt` gains 8 frames, 0 existing frames changed |
| `grep -c '^=== ' tests/golden/chat.txt` | 141 | 149 |

The eight new frames (`bot page: the timeline` and `bot page: runs unavailable`, each at 120x36 color, 80x24 color, ascii and mono) were read by eye: schedule line first, the failed run of the day before above the `Today` line, the folded reply with no `run done` line, the working run, the card just above the composer, no ask row, and ASCII stand-ins `r`, `*`, `!`, `-` in the ascii frame.

## NFR Verification

| NFR ID | Target | Actual | Status |
|--------|--------|--------|--------|
| NFR-P01 | A switch draws the cached page in the same frame | `timelines` is keyed by bot and read on every draw; the fetch is an effect, never a wait | Pass |
| NFR-S01 | Bot text goes through the sanitizer | every new string passes `printable` | Pass |
| NFR-R01 | A failed `show` keeps the last good page, marked stale | `runs_unavailable_keeps_a_stale_page_and_names_a_first_failure` | Pass |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Nine spinner frames predate this phase in `chat.txt`.** They are the send's working line at its spinner frame; the eight new frames add none, and the run marks are static. CHK-022 as written counts the file, so it is recorded against the new frames only.
2. **`r retry` and `a ask why` are text.** No key acts on them yet; the keys belong with the panel focus of 004 and 005.
3. **Answered questions stay off the page.** The read omits `--answered`; reading them back is the `is:answered` filter's, per D008.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Actual | Reason |
|---------|--------|--------|
| Draw the page from `TimelinePayload` alone | Turns from the transcript, the rest from `show` | Keeps REQ-003's send paths intact; recorded above |
| `state/timeline.rs` holds a window and scroll | It holds the store and the order; the window stays in `layout/chat.rs` | The transcript window already scrolls by line; a second window would disagree with it |
| Split the band ink into `row_band` and `turn_band` | The inks were already separate; a test now pins it | `row_band` takes the selection surface `#2a2726`, `turn_band` the `band` ink `#373737` |
| Salvage `routine_row`, `activity_row`, `detail_block` | Reused `status_mark` and `age` helpers; the three files are untouched | Nothing in them was needed; their removal waits for 005 |
| Stale mark in the page title | At the schedule line's right edge | `pane_title.rs` is outside the bot page's own rows |
| `T009` via `design/write-frames.sh` | Goldens re-recorded with `BOTS_GOLDEN_WRITE=1` | No picture capture was needed for this phase; pictures are 008's |
| Files beyond the spec's table | `cli/*`, `data.rs`, `app.rs`, `state/messages.rs`, `update/mod.rs`, `update/chat.rs`, the fake CLI and its fixture | The `show` read needs a call, a job, a message and a fake answer |

## Seams for the Merge

- **Screen rename.** `screens/chat.rs` is now `screens/bot_page.rs`; every `screens::chat::` path in `src/` and `tests/` was moved. A merge that edits `screens/chat.rs` lands its hunks on `bot_page.rs`.
- **The left side.** The page reads `state.chat_view.bot` as the shown bot. 002's panel selection should set that field (or the page should read 002's selection) so the page follows the panel.
- **Refresh.** The `show` read is issued from the `Tab::Chat` arm of `refresh` and from `choose_chat_bot`; when 005 removes the tabs, move `issue_page_fetch` to whatever decides the page is shown.
- **Docs.** `src/state/README.md`, `src/screens/README.md`, `src/components/README.md`, `tests/fixtures/payloads/README.md` and `design/chat-mockups.md` still name `screens/chat.rs` or lack the new files; left for 008.

## Post-Merge Fix

The post-merge UI review (`review/review.md`) found one P1 here, F1: day lines and the names `Today` and `Yesterday` bucketed entries by UTC day, so west of UTC an evening run stood under a wrong `Today` line. Commit `618c5ce3bfe` moves the answered-today filter's `local_day` into `state/timeline.rs` and uses it for the page's day lines and their names, so both follow the offset the state holds at draw time, which the binary reads from the machine's zone.

- **Test:** `tests/chat/timeline.rs::day_lines_follow_the_operators_own_day` fixes the clock at 00:50 on 26 Nov in Los Angeles and the offset at UTC minus eight hours, with runs at local noon and evening of 25 Nov, either side of UTC midnight, and one after local midnight. It asserts one `Today` line, standing between the evening run and the night run. It fails on the base `978bdedb803`. The offset is a fixed function, so the test reads the same in any machine zone; the whole suite passed under two other zones too. The unit test `timeline_event_names_the_operators_own_day` pins the names.
- **Also fixed with it:** the page title set into a short screen's rule is laid out at the width the rule leaves, so `Alt+N next waiting` draws whole at 70 and 60 columns (`the_title_on_a_rule_keeps_its_key_whole`).
- **Pictures retaken** with `capture.sh --no-window` from the release build of `618c5ce3bfe`: `mobile/08-wide-activity.png` to `mobile/14-wide-empty.png` and `mobile/16-wide-start.png`, where the title on the short screen's rule now draws `Alt+N next waiting` whole. The day-line change draws no picture differently, since no fixture entry crosses midnight in the capture's zone.
- **Left open:** F5, the `b bot` picker, stays. The operator decision record never names the picker, and 005 kept it as a recorded deviation, so removing it needs that decision first. F4, NFR-R01's wording of where `stale` stands, is left for the docs phase. F2 (no day line over the oldest day), F3 (short stacked page drops the schedule line) and F6 (`next run 16d ago`) are open.
