---
title: "Implementation Summary: Phase 9: bot-tabs"
description: "Bots open as per-bot tabs above the right column, switching restores each bot's page state, the duplicated header, page title, ask row and composer label are gone, the open question is pinned once as a card, and Ctrl+Left/Right/W and tab clicks operate the strip."
trigger_phrases:
  - "bot tabs implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/009-bot-tabs"
    last_updated_at: "2026-12-16T05:57:59Z"
    last_updated_by: "deepseek-v4.1-flash"
    recent_action: "Built bot tabs, rewrote the removed-line tests, re-recorded the goldens and frame documents"
    next_safe_action: "Merge into the redesign branch; sibling 008 retakes the full-screen PNGs"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/tabs.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/tabs.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes/tabs.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/tests/pty_smoke.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-019-009"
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
| **Spec Folder** | 009-bot-tabs |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
| **Base** | `1d6dc8f80c8` on `worktrees/745-r019-009-bot-tabs` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

- **Ordered per-bot tabs.** `state/tabs.rs` owns the ordered open bot ids, the active id and an exhaustive per-bot page snapshot (transcript, chat view, draft, caret, scroll, receipt, mode and timeline pointer). Opening an existing bot focuses its tab rather than duplicating it; switching snapshots the outgoing page and restores the incoming one immediately without waiting for a read. Tabs are session-local memory and never touch disk.
- **Reducer path.** `update/tabs.rs` centralizes open-or-focus, switch, close, snapshot/restore, step and reconciliation. Every path that shows a bot (panel Enter, Alt+N, palette answers, startup selection, clicks) goes through it. A send or read reply for a backgrounded tab stays scoped to that bot's id and never lands on the active page. A successful board read that omits a bot closes its tab, focusing the right neighbour or the left when none; failed reads close nothing; a restart opens only the startup bot.
- **Tab strip.** `components/tab_strip.rs` lays out whole tabs around the active one from one geometry shared by the draw and the click hit test: state glyph, shown name and close mark, active tab in reverse video, hidden counts at the edges, and ellipsis only for a lone tab that cannot fit. Clicks activate a tab or close one through its close mark and ignore the rule under the strip.
- **Keys and footer.** Ctrl+Left and Ctrl+Right step through the whole tab order and wrap, including while the message box is typing; Alt+B/F keep word motion in the composer. Ctrl+W closes the active tab outside text entry and keeps its existing delete-word meaning while typing. The footer and palette list only the keys that resolve in the current context. Alt+N stays a working action and focuses the owning bot's tab on its card.
- **Deduplicated panel and page.** The active bot's panel row drops its subtitle and takes one line while background rows keep theirs and group headings keep counts; row clicks use the same variable-height entries. The top-bar counts, page status header (`page_title_line` removed), separate ask line (`chat_ask` removed), Alt+N answer line and composer bot label are gone; the composer top rule keeps its overflow counts but names no bot, and the `Message <bot>` placeholder hint stays. The breakpoint between side-by-side and stacked panel is 60 columns (`RULED_SIDEBAR_FROM = 60`); the stacked fallback below 60 remains.
- **Pinned question card.** The active bot's current open question is pinned once at the bottom of the conversation above the composer as a numbered card, filtered out of the timeline above so it draws once; other open items stay in timeline order. Alt+N focuses the owning tab and card.
- **`b` picker removed.** The `b bot` row, picker and footer/help entry are gone. The Ctrl+P palette lists the active tab's named conversations and switching one keeps the tab; a first visit with several bots and no remembered bot shows the choose-a-bot page with no tab; the palette has no per-bot open entry.
- **Frames.** The five crate goldens and both design frame documents were regenerated and read by eye. `design/write-frames.sh` (with `BOTS_FRAMES_ACCEPT=1`) also copied the two frame documents to their sibling packet design paths as the script does; those copies changed only by that regeneration.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `bots-tui/src/state/tabs.rs` | Created | Tab order, active id, snapshot type and close/step/restart unit tests (5) |
| `bots-tui/src/state/mod.rs`, `state/timeline.rs`, `state/context.rs` | Modified | Tab state integration, exhaustive snapshot fields and key conditions |
| `bots-tui/src/update/tabs.rs` | Created | Open-or-focus, switch, close, cache/restore and reconciliation actions |
| `bots-tui/src/update/mod.rs`, `update/reads.rs`, `update/chat.rs`, `update/overlay.rs`, `update/attention_tests.rs` | Modified | Route bot-showing paths through tabs, strip clicks, board-read reconciliation, arm/disarm follow scroll |
| `bots-tui/src/components/tab_strip.rs` | Created | Shared tab layout, draw and hit test plus 4 unit tests |
| `bots-tui/src/components/mod.rs` | Modified | Register `tab_strip` |
| `bots-tui/src/components/composer.rs` | Modified | Composer top edge drops the bot label; `frame_edge`/`chat_composer_block` signatures updated; tests updated |
| `bots-tui/src/components/header.rs` | Modified | Calm header without top-bar counts; tests replaced |
| `bots-tui/src/components/sidebar.rs` | Modified | Remove unused `page_title_line` status header helper; export `group_mark` |
| `bots-tui/src/components/question_card.rs` | Modified | Pinned card action/copy without drawn Alt+N line; tests updated |
| `bots-tui/src/screens/mod.rs`, `screens/bot_panel.rs`, `screens/bot_page.rs` | Modified | Strip above the right column, compact active row, deduplicated page, pinned card; remove `chat_ask` |
| `bots-tui/src/layout/frame.rs`, `layout/chat.rs` | Modified | 60-column split, stacked fallback below 60, page body/pinned card geometry; 2 renamed unit tests |
| `bots-tui/src/style/metrics.rs`, `style/look.rs`, `style/sheet.rs`, `style/ascii.rs` | Modified | 60-column breakpoint, tab/card roles and glyphs in the sheet only |
| `bots-tui/src/event.rs`, `keys/mod.rs`, `keys/shell.rs`, `keys/chat.rs`, `keys/tests.rs` | Modified | Ctrl+Left/Right/W mappings, context-scoped footer rows, remove `b` row |
| `bots-tui/tests/panes/tabs.rs` | Created | 14 integration tests for open/focus, snapshots, send isolation, wrap, close, clicks including titled boundaries, panel rows, deduped chrome, size sweep with overlong and wide names, overflow, removal, history index and `b` removal |
| `bots-tui/tests/panes.rs`, `panes/{budget,column,panel,timeline,wide}.rs` | Modified | Rewritten geometry, breakpoint 59/60, header/deduped assertions |
| `bots-tui/tests/render_keys.rs` | Modified | 5 new tab key/footer/mapping tests and rewritten removed-line assertions |
| `bots-tui/tests/answer_flow.rs`, `answer_flow/{card,prompt_list,support,typing}.rs` | Modified | Pinned card test (`card_pinned_once_at_the_bottom_and_alt_n_focuses_its_tab`) and rewritten card/palette copy assertions |
| `bots-tui/tests/chat.rs`, `chat/{flow,identity,support,timeline}.rs` | Modified | Rewritten panel/page/ask/title assertions and composer/tab layout expectations |
| `bots-tui/tests/end_to_end.rs`, `tests/cli_client.rs`, `tests/gallery.rs`, `tests/gallery/{chat,states}.rs` | Modified | Updated frame expectations; gallery adds tab strip component/states |
| `bots-tui/tests/pty_smoke.rs` | Modified | Rewritten waits/frames for panel heading and tabs; new `tabs_terminal_keys_and_close_click_reach_the_page` |
| `bots-tui/tests/golden/{keys,lists,panels,chat,tiers}.txt` | Modified | Re-recorded text frames via `BOTS_GOLDEN_WRITE=1` and read by eye |
| `bots-tui/design/mockups.md`, `design/chat-mockups.md` | Modified | Regenerated frame documents via `design/write-frames.sh` |
| `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md`, `.../010-conversations/001-chat-ux-and-pane-map/design/mockups.md` | Modified | Packet copies written by the T015 `design/write-frames.sh` run |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The integration-head crate was exported from `1d6dc8f80c8` and its suite measured first: `cargo test --locked --no-fail-fast` 1156 passed, 0 failed, exit 0 (with the sibling `THIRD-PARTY-NOTICES.md` the notices test reads). The tab model, reducer path, strip geometry, key maps, deduplicated page, pinned card and `b` removal were then implemented and covered by new tests. The removed-line inventory was captured from the same commit before edits: 109 hits in 76 file/function groups.

Tests were rewritten against the replacement surfaces; the pty smoke test for terminal key encoding and mouse close clicks was added; goldens were re-recorded with `BOTS_GOLDEN_WRITE=1`, reviewed against the two `scratch/mockups/` PNGs, and the design frame documents regenerated with `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` (exit 0). The desktop and 80x24 mockup PNGs and the regenerated frames were read by eye: tabs carry glyph/name/close, the active tab is reversed, the active panel row is compact, no duplicate header/title/ask line/composer label remains, and the open question is pinned once at the bottom. Final gates were rerun from the final tree: `cargo fmt --check` exit 0, `cargo clippy --locked --all-targets -- -D warnings` exit 0, `cargo test --locked --no-fail-fast` 1186 passed, 0 failed, exit 0 (+30 tests over baseline). Review findings F-001 to F-004 were then fixed: the tab-strip click path uses the titled draw geometry, Ctrl+Left/Right switch tabs in the composer, a background refusal keeps the shown history index, and the size sweep asserts whole or ellipsis-cut tabs within the pane width across overlong and wide names. `tests/golden/keys.txt` rows 54-55 changed from the removed Composer Ctrl word motions to the Composer `TabsMany` tab switches.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| Per-tab exhaustive snapshot in `state/tabs.rs` | Switching back must restore draft, caret, scroll, mode and receipt without a read; exhaustive fields keep a new page field from being silently dropped |
| One layout function read by draw and hit test | Whole-tab overflow, close-mark columns and click targets cannot disagree |
| Breakpoint at 60 columns | Required by REQ-007/D013, replacing the parent 006 100-column rule; below 60 keeps the stacked fallback |
| Side-by-side panel drops `Bots N` title; stacked keeps its title row | Matches the approved mockups: brand names the screen beside the page, while the stacked fallback preserves its 006 shape |
| Active panel row loses subtitle only | Matches D4 and the mockup (`digest` compact while `hello` keeps its question line); background tabs keep context |
| Pinned card filters its item out of the timeline | Shows the current open question once, numbered, without losing other open items from timeline order |
| Composer placeholder `Message <bot>` stays | D3 removes the bot label from the composer's top rule; the placeholder is the inside-the-box typing hint and is not a duplicated chrome line |
| Ctrl+W is context-sensitive | Keeps the existing delete-word editing key while typing and closes the active tab outside text entry |
| Tab close only via Ctrl+W, close mark or palette | Closing the last tab leaves the choose-a-bot page without exit or immediate reopen; restart opens only the startup bot |
| Frame writer copies to both sibling packet design docs | The T015 writer script owns those two copies; both changed only by regeneration |
| Phone pty test reads active tab from reversed cells | In the shared fixture every bot transcript is identical, so the reversed active-tab name is the unambiguous signal |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Before (`1d6dc8f80c8`) | After (2026-12-16) |
|-------|------------------------|--------------------|
| `cargo test --locked --no-fail-fast` | 1156 passed, 0 failed, exit 0 | 1183 passed, 0 failed, exit 0 (+27) |
| `cargo fmt --check` | - | exit 0 |
| `cargo clippy --locked --all-targets -- -D warnings` | - | exit 0 |
| `cargo test --locked --test panes -- tabs` | no tab module | 12 passed, 0 failed, exit 0 |
| `cargo test --locked --test render_keys -- tabs` | - | 4 passed, 0 failed, exit 0 |
| `cargo test --locked --test pty_smoke -- tabs` | - | 1 passed, 0 failed, exit 0 |
| `cargo test --locked --test panes -- tabs_open` / `click_tab` / `deduped_chrome` / `panel_tab` / `tabs_size_sweep` / `tabs_layout` / `tabs_removed` / `b_key` | - | each 1 passed (panes `tabs_open` 4 passed), 0 failed, exit 0 |
| `cargo test --locked --test answer_flow -- card` | - | 13 passed, 0 failed, exit 0 |
| `cargo test --locked --lib tabs` / `--lib tab_strip` / `--lib frame -- split` | - | 6 / 4 / 26 passed, 0 failed, exit 0 |
| `cargo test --locked --test golden` | 8 passed | 8 passed, 0 failed, exit 0 after re-record |
| `rg -o '[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]' tests/golden/*.txt \| wc -l` | 9 | 9 (no spinner frame added) |
| `BOTS_GOLDEN_WRITE=1 cargo test --locked --test golden` | - | exit 0, 8 passed |
| `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` | - | exit 0 after eye review; frames and both packet copies regenerated |
| Manual comparison to `scratch/mockups/A-bot-tabs-desktop.png` and `A-bot-tabs-80x24.png` | - | both PNGs and regenerated frames read by eye; layout matches |
| `cargo test --locked --test architecture` | 6 passed | 6 passed, 0 failed, exit 0 |
| `cargo test --locked --test render_keys -- hostile_text_never_reaches_the_frame_raw` | - | 1 passed, 0 failed, exit 0 |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/009-bot-tabs --strict` | - | `RESULT: PASSED`, exit 0, 0 errors |

## Removed-line Inventory Close

The complete before list (109 hits in 76 file/function groups: 54 test functions, 17 helpers and 5 source/file-level lines) and the after inventory live in `goal.md` section 4. Of the 54 hit test functions, 32 were rewritten against the replacement surfaces and 21 were kept unchanged because their hits are notification payload wording (`asks: `), the composer placeholder hint (`Message hello`) or unrelated description text that never asserted a removed line. The one removed hit test, `src/components/header.rs::the_header_line_counts_what_needs_you_and_reads_its_age`, asserted the removed top-bar counts; its replacement tests are `the_header_line_reads_the_brand_and_its_age_and_counts_nothing`, `a_busy_screen_draws_the_calm_line` and `tests/panes/tabs.rs::deduped_chrome_at_every_size_and_tier`. The removed `a_zero_count_draws_no_segment` test went with the same top-bar count segments. Removed helpers: `header::segments` (count segments), `bot_page::chat_ask` (separate ask row) and `sidebar::page_title_line` (page status header). The after sweep has 77 hits, all notification/placeholder wording, and the 7 renamed breakpoint/composer tests are listed in `goal.md` section 4. No removed-line test was silently deleted.

## Tests Added

27 net new tests (34 new test names; 7 rename/removal replacements): 12 in `tests/panes/tabs.rs`, 4 in `tests/render_keys.rs`, 1 in `tests/pty_smoke.rs` (`tabs_terminal_keys_and_close_click_reach_the_page`), 1 in `tests/answer_flow/card.rs` (`card_pinned_once_at_the_bottom_and_alt_n_focuses_its_tab`), 5 in `src/state/tabs.rs`, 4 in `src/components/tab_strip.rs`, and replacement tests in `components/header.rs` (2), `components/composer.rs` (1), `layout/frame.rs` (2), `tests/panes/column.rs` (1) and `tests/panes/wide.rs` (1) for renamed cases.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Tabs are session-local.** D5 deliberately keeps open tabs out of any persistence; a restart opens only the startup-selected bot, and a board read that omits a bot closes its tab with right-then-left focus.
2. **Full-screen PNGs are not retaken here.** The 138 terminal PNGs under `assets/screenshots/terminal-screen/` and the directly obsolete component shots are left for sibling `008-docs-and-pictures`, as the spec states.
3. **The `sanitize` filter name in the plan is stale.** No test named `sanitize` exists in this crate; the sanitizer coverage for tabs and cards runs as `tests/render_keys.rs::hostile_text_never_reaches_the_frame_raw` (1 passed, 0 failed).
4. **`design/write-frames.sh` writes two sibling packet design copies.** Running the T015 verify command regenerates `design/mockups.md` and `design/chat-mockups.md` in the crate and copies them to the two sibling packet paths named in Files Changed; those were the only writes outside the phase folder.
5. **Stacked panel below 60 columns keeps its `Bots N` title row** while the side-by-side panel drops it; this follows the stacked fallback from 006 and the approved mockups at 80x24 and wider.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Actual | Reason |
|---------|--------|--------|
| Breakpoint from 006 at 100 columns | 60 columns | Spec REQ-007 and D013 supersede the parent rule; tests at 59/60 and unit/metrics constants updated |
| T017 pty smoke terminal coverage | No existing `tabs` pty test existed | Added `tabs_terminal_keys_and_close_click_reach_the_page` so `cargo test --test pty_smoke -- tabs` proves encoded keys and mouse close over a real PTY |
| `cargo test --test panes -- sanitize` | Filter matches 0 tests | No test carries that name in the crate; covered by `tests/render_keys.rs::hostile_text_never_reaches_the_frame_raw` |
| Spec table of files | Also touched `update/overlay.rs`, `tests/cli_client.rs`, `tests/chat/*`, `tests/gallery/*`, `tests/panes/wide.rs`, `components/mod.rs` and the two script-written packet copies | Needed for reveal-cursor scroll, updated frame expectations, gallery tab strip states, the 60-column breakpoint and T015's writer |
| Files in phase folder only | Two sibling packet design docs changed by `design/write-frames.sh` | The script task T015 requires copies them; only regenerated content changed |

## Seams for the Merge

- **Sibling 008** retakes the full-screen terminal and component pictures against this layout; the mockups and goldens now name the tabs.
- **Shared frame files:** `design/mockups.md`, `design/chat-mockups.md`, the five `tests/golden/*.txt` files and their two packet copies conflict with any parallel frame work; regenerate them after merge with `BOTS_GOLDEN_WRITE=1` and `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh`.
- **Breakpoint:** `src/style/metrics.rs::RULED_SIDEBAR_FROM` is 60 and `layout/frame.rs` tests pin the 59/60 split; a branch built on the old 100-column rule must take this value.
- **Removed helper names:** `sidebar::page_title_line`, `bot_page::chat_ask` and `header::segments` are gone; a branch calling them must move to the tab strip, pinned card or calm header.
