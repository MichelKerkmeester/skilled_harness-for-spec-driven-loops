---
title: "Implementation Summary: Phase 6: narrow-layout"
description: "Under 100 columns the bots panel now stacks above the page with at least eight rows, Enter opens the page over it and Esc gives the list back, clicks read the split the frame draws, and the reply mark and the composer label draw clean in the capture font."
trigger_phrases:
  - "narrow layout implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/006-narrow-layout"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the stacked layout and the glyph fix, retook the pictures"
    next_safe_action: "Merge into the integration branch; the keymap phase binds Tab to the panel"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_panel.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs"
      - ".skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-019-006"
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
| **Spec Folder** | 006-narrow-layout |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Base** | `54a8389784c` on `worktrees/701-bots-redesign-006-narrow`, fast-forwarded to the integration head that holds 001, 002, 003, 004 and 007 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A narrow terminal or a phone used to lose the bots list below the panel's breakpoint. Now the list stays on screen.

- **Stacked split.** From 100 columns the panel stands beside the page as before. At 99 and below it stands above the page across the full width, with a rule under it. `stacked_panel_rows` in `style/metrics.rs` gives it half of the rows it shares with the page, after setting aside the page's title row, its bottom rule and one more row, and never fewer than 8 rows. At 80x24 the panel keeps 8 rows and the page keeps 10 text rows: the framed composer, the blank row above it and 5 transcript rows. When the page cannot keep 9 rows beside a panel of at least 3, no panel draws (92x12, 80x13, 24x8), and no panel draws when there is no bot.
- **One split for drawing, clicks and counts.** `frame::split_in` and `state_split` decide the arrangement from the state. The frame draws from it, `body_rect` and `body_rows` read it, and `panel_hit_at` hit-tests clicks against it, so a click lands on the row the frame drew.
- **Opening the page.** `Enter` on a bot in the stacked panel sets `page_expanded`. The panel then shrinks to the shown bot's two lines, with `Esc all bots` at its right in the footer's key roles, and the page takes the rest. `Esc` on the opened page gives the list back and hands the panel the keys. A click on the strip does the same. `Alt+N` and a pick from the bot picker open the page too, because both say the operator came to that bot. A resize past 100 columns keeps the flag, so the page is still open when the terminal narrows again.
- **Docked panels take the body.** The answer prompt, the command menu, help and the health page hold every key while open. They take the whole body, as they do where no panel stacks, and the prompt measures its rows from that unstacked body. The reducer holds the prompt out of the state while it applies a key, so the split must not change under it.
- **Panel window.** A panel window cut short no longer ends on a bot's first line or a lone heading. It pads to keep `↓ n more` on the last row and counts the bots inside folded groups, which fixed a stray `↓ 0 more`.
- **Keys.** `STACK_ROWS` (`Enter expand`) come first in the table, and `STACK_BACK_ROWS` (`Esc list`) come after the shell rows, so `Esc` leaves a drill before it gives the list back. Two conditions back them, `StackedPanel` and `Expanded`.
- **Glyph fix.** The reply mark is now a plain white `●`. The old record glyph had no face in the capture font, so the renderer drew it from Apple Color Emoji in emoji colours. The composer frame and the welcome block now name the bot alone. The Nerd Font bot icon drew two cells wide in a one-cell slot and lost its right half, so it is gone from the sheet and from `Look`. The docs, the playbook's expected signals and both frame documents name the new mark.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `bots-tui/src/style/metrics.rs` | Modified | The stacked row constants, `stacked_rows`, `stacked_panel_rows` |
| `bots-tui/src/layout/frame.rs` | Modified | `BodySplit.stacked`, `stack_body`, `split_in`, `state_split`, `docked_rect`; 4 unit tests |
| `bots-tui/src/layout/overlay.rs` | Modified | The prompt measures the unstacked body |
| `bots-tui/src/state/mod.rs`, `state/context.rs` | Modified | `page_expanded`, `stacked_panel_rows`, `page_over_panel`, `stacked`; the two key conditions |
| `bots-tui/src/screens/mod.rs`, `screens/bot_panel.rs` | Modified | `draw_stacked_panel`; `strip_lines`, `Hit::List`, the window trim |
| `bots-tui/src/screens/activity.rs`, `screens/bot_page.rs` | Modified | No second bot list under the stacked panel; tests read the body's own top |
| `bots-tui/src/keys/mod.rs`, `keys/shell.rs`, `keys/README.md` | Modified | `ExpandPage`, `CollapsePage`, `STACK_ROWS`, `STACK_BACK_ROWS` and the table order |
| `bots-tui/src/update/mod.rs`, `update/chat.rs` | Modified | Apply the two actions, clicks from the split, the strip click, `Alt+N` and the pick opening the page; 3 unit tests |
| `bots-tui/src/style/sheet.rs`, `style/look.rs`, `components/composer.rs`, `components/welcome.rs`, `components/turn.rs` | Modified | `●` for the reply, the bot icon removed |
| `bots-tui/tests/panes/*.rs`, `tests/panes.rs` | Modified | Breakpoint tests rewritten at 99 and 100; `stacked_budget_keeps_eight_panel_rows_and_a_usable_page`, `the_column_breakpoint_sits_between_99_and_100_columns`, `click_stacked_lands_on_the_drawn_bot_and_the_strip_brings_the_list_back` |
| `bots-tui/tests/chat.rs`, `tests/chat/*.rs`, `tests/render_keys.rs`, `tests/cli_client.rs`, `tests/pty_smoke.rs`, `tests/conversations.rs`, `tests/gallery.rs` | Modified | Sizes fitted to the stacked page, the opened page where a test reads a conversation, the page title found under the panel |
| `bots-tui/tests/golden/chat.txt`, `keys.txt`, `lists.txt`, `panels.txt`, `tiers.txt` | Modified | Re-recorded and read by eye |
| `bots-tui/design/mockups.md`, `chat-mockups.md` and their two packet copies | Modified | Frames rewritten by `write-frames.sh`; the composer row of the frame grammar |
| `USER-GUIDE.md`, `bots-tui/README.md`, `design/DESIGN.md`, `skilled-bot-status/references/terminal-screen.md`, 24 playbook files | Modified | The new reply mark; the bot icon rows and the playbook's icon check |
| `assets/screenshots/terminal-screen/` (index, contact sheet, 59 pictures, 2 new) and `assets/screenshots/components/` (index, 4 pictures) | Modified, Created | The retaken pictures, listed below |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The worktree was fast-forwarded to the integration head and the baselines measured there. The glyph fix landed first, then the row rules, the split, drawing, keys and clicks. After each step the whole suite ran and the failures were sorted into size fits and real defects. Real defects found that way: Esc precedence, a cramped docked prompt, the panel window's `↓ 0 more`, and a prompt that measured itself on a different split than the one it was drawn on. The goldens and frame documents were re-recorded, the 80x24 and 60x30 frames read by eye, and the code committed as `5d58342a53d`. The pictures were then retaken headless from that clean commit and read by eye, and every gate was rerun.

### Pictures retaken

All were captured with `capture.sh --no-window` from the repository's harness at `specs/system-skilled-bots/005-bots-refinement-research/012-tui-style-trials/scratch/harness`, on the release build of `5d58342a53d`. No picture comes from a real window.

- **Desktop, retaken (49):** 23 to 27, 32 to 39, 52 to 54, 64, 66, 70, 72, 88 to 91, 93 to 103, 105 to 111, 113 to 119.
- **Desktop, new (2):** `120-stacked-list.png` (the panel above the page at 80x24) and `121-stacked-page.png` (the page opened over it).
- **Phone, retaken (10):** 01 to 04, 06, 07, 11, 13, 15, 16.
- **Components (4):** `composer.png`, `welcome.png`, `pane-frame.png`, `turn.png`. The other 33 gallery pictures came out byte-identical.

The run also retook 9 other desktop pictures (11, 31, 46, 47, 55, 57, 63, 65, 86). Each differed only by a read age, a clock time or a temp path, so the published pictures were kept. 57 desktop and 6 phone pictures came out byte-identical.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The panel takes half the rows left after the page's title, its bottom rule and one more row, at least 8 | At 80x24 that leaves the page its framed composer and 5 transcript rows, which REQ-002 asks for; plain halving left 4 |
| No panel where the page would keep fewer than 9 rows | A phone in landscape (92x12) reads the page alone rather than two slivers |
| Opening the page keeps the shown bot's two lines and an `Esc all bots` hint | The approved mockup's expanded strip: the operator still sees which bot the page is, and the way back |
| A docked panel takes the whole body | It holds every key while open, so the list above it could not be used anyway, and its rows matter more |
| `Alt+N` and a bot pick open the page; start-up does not | Both say the operator came to a bot. A narrow launch opens on the list with the page under it, as the mockup shows |
| The bot icon is removed rather than given two cells | No face draws it in one cell, and the name alone reads cleanly in every look |
| Pictures from the repository's harness, not the hifi copy | The hifi copy paints the page `#141110` where the published set paints `#1e1e1e`. Using it would have changed every picture's background, and that is no part of this change |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Before (`54a8389784c`) | After |
|-------|--------|-------|
| `cargo test --locked --no-fail-fast` | 1300 passed, 0 failed, 1 ignored | 1309 passed, 0 failed, 1 ignored, exit 0 (+9 tests) |
| `npx vitest run --no-coverage` | 107 files, 2027 passed, 2 failed (`queue-property` and `race` timed out at 133 s and 152 s while cargo ran beside them) | 107 files, 2029 passed, 0 failed, exit 0; no runtime TypeScript file changed |
| `cargo fmt --check` | - | exit 0 |
| `cargo clippy --locked --all-targets -- -D warnings` | - | exit 0 |
| `cargo test --locked --lib frame -- split` | - | 33 passed, 0 failed |
| `cargo test --locked --test panes -- column budget click_stacked` | - | 9 passed, 0 failed, 1 ignored |
| `cargo test --locked --lib -- page_expanded` | - | 3 passed, 0 failed |
| `cargo test --locked --test golden` | 8 passed | 8 passed, 0 failed, re-recorded |
| `cargo test --locked --test gallery --test design_md` | - | 6 and 2 passed |
| `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` | - | Frames rewritten and copied; its plain rerun named `a_stop_flag_ends_a_send_that_honours_sigterm`, which took 21 s under load and passed alone in 0.32 s |
| `validate_document.py` on both screenshot indexes | - | VALID, one document-type fallback warning each; every index row names a file on disk and every file has a row (133 terminal, 37 components) |

Read by eye: the 80x24 and 60x30 frames in the frame documents, all 61 retaken or new terminal pictures and the 4 gallery pictures. The reply mark draws as a white dot and the composer frame names the bot alone. The phone portrait shots stack the panel over the page, the opened page keeps the strip and `Esc all bots`, and every frame keeps the header line and one hint bar.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Tab does not move focus between the stacked panel and the page.** REQ-003 names Tab, and the keymap phase owns the Tab key. Focus reaches the panel by a click or the panel keys, and `Esc` on the opened page hands it over.
2. **The page title still repeats the first message** (`hello · what changed on main since yesterday? · 4 messages`) and the earlier-messages line can name it again. That is a separate punch-list item owned by the keymap phase.
3. **The crate README's state glyph table is stale from an earlier change.** It lists `needs_you` as `●`, `working` as `◑` and `unknown` as `?`, where the sheet draws `?`, `◐` and `◇`. Only the reply row was in this change's scope.
4. **The hifi harness copy in the session scratchpad points at another worktree and paints a different page colour.** The retake used the repository's own harness instead (see Key Decisions).
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Actual | Reason |
|---------|--------|--------|
| Tab moves focus (REQ-003) | Not bound | The Tab key belongs to the keymap phase |
| Clicks routed through `split_body` (T004) | Clicks read `state_split`, which wraps `split_body` and the stacked split | One function serves both arrangements, so the draw and the click cannot disagree |
| Files in the spec's table | Also `layout/overlay.rs`, `state/context.rs`, `keys/*`, `screens/activity.rs`, `screens/bot_page.rs`, `update/chat.rs`, the glyph files and many test files | The key rows, the prompt's measure, the pick, and tests that pinned the old body size live there |
| Capture with the hifi harness | Captured with the repository's harness | See Key Decisions |

## Seams for the Merge

- **Tab focus.** Bind Tab to toggle `state.zone` between `Zone::Panel` and `Zone::Pane` while `state.stacked()`. `Cond.stacked_panel` already reads the zone, so `Enter expand` follows.
- **Key table.** `STACK_ROWS` and `STACK_BACK_ROWS` in `keys/shell.rs` and their place in `rows()`. A keymap rewrite should keep `Esc list` after the drill-back rows, and `tests/golden/keys.txt` needs re-recording after the merge.
- **The panel window.** The `entries()` trim in `screens/bot_panel.rs` touches the grouped panel's file.
- **Test helper.** `tests/panes/support.rs::draw_body` now splits through `split_in`, and `opened()` sets the flag. Tests that read a conversation at narrow sizes open the page first.
- **Bot icon.** `Look.bot` and the sheet's `bot` entry are gone. A branch that draws the icon must drop it.
- **Files most likely to conflict:** `keys/mod.rs`, `keys/shell.rs`, `tests/golden/keys.txt`, `update/mod.rs`, `screens/mod.rs`, `state/mod.rs`, `tests/render_keys.rs`, the five goldens, both frame documents and their packet copies, and the screenshot indexes.

## Post-Merge Fix

The post-merge UI review (`review/review.md`) found one P1 here, F1: with the page expanded and the bots strip holding the keys, the strip read `Esc all bots` but Esc did nothing, and Enter read `Enter expand` for a page that was already expanded. Commit `618c5ce3bfe` follows the one-screen keymap, where Esc steps back one level. A Panel row binds Esc to `CollapsePage` while the page is expanded, ahead of the filter rung, as on the page. The strip names the key only when Esc resolves to `CollapsePage` in the current context, so it no longer names it over an open card, a composer being typed in or a send in flight, where Esc does something nearer. The panel's Enter reads `Enter page` while the page is already expanded.

- **Test:** `tests/panes/panel.rs::esc_on_the_focused_strip_gives_the_list_back` runs Alt+N, Tab, Esc at 80x24. It asserts no strip hint while the card holds the keys, the hint and `Enter page` once Tab hands the strip the keys, and the list's rows back after Esc. It fails on the base `978bdedb803`.
- **Frames:** `design/write-frames.sh` rewrote 10 frames (Chat bot picker, composing and sending; Choice overlay numbered options; Decision overlay gone, grant present, idle, refused, sending and typing), each dropping only the strip hint. The goldens were rewritten with `BOTS_GOLDEN_WRITE=1` and read line by line: the hint, the page title's whole key at short sizes, the reverse video at low colour, and the two new key rows.
- **F5** is fixed in the same commit: the screenshot index line no longer names the light theme.
- **Pictures retaken** with `capture.sh --no-window` from the release build of `618c5ce3bfe`: `mobile/06-phone-typing.png`, whose strip no longer names `Esc all bots` while the message box holds Esc, and, for the title fix, `mobile/08-wide-activity.png` to `mobile/14-wide-empty.png` and `mobile/16-wide-start.png`. Shots 55, 71, 74, 76 to 80, 120, 121, 126 and phone 01 to 05, 07 and 15 drew the same as before the fix and were kept.
- **Left for the docs phase:** F6, `completion_pct: 0`. F3, the start bot scrolling Needs you away, and F4, the two-row panel window, are open.
