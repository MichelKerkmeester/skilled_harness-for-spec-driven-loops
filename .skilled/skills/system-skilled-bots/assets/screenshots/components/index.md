---
title: "Component reference"
description: "The 34 visual parts of the bots-ui terminal screen, each with its file, its inputs, its gallery states and the style roles it reads."
trigger_phrases:
  - "bots ui components"
  - "terminal component library"
  - "bots ui component reference"
importance_tier: "normal"
contextType: "reference"
version: 1.3.1.0
---

# Component reference

Every visual part of the bots-ui terminal screen, with what it reads and which states it draws.

## 1. OVERVIEW

### Purpose

This page lists the screen's 34 components. Each one is a file in the component folder that holds plain functions and reads its look from the style sheet by role. `tests/gallery.rs` names the same files in its `STATES` table.

### Usage

Draw every state of every part in your own terminal:

```bash
BOTS_GALLERY_NERD_FONT=1 cargo test -q --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test gallery -- --nocapture
```

The variable turns the Nerd Font icons on. Leave it out for the plain look. The repository keeps no picture per component, and the [contact sheet](../contact-sheet.png) shows the parts at work on the main screens.

---

## 2. COMPONENTS

Inputs are the arguments besides the area, the look and the width.

| # | Component | File | Inputs | States | Roles |
|---|---|---|---|---|---|
| 1 | header | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/header.rs` | state | full, branch, stale flag, status failed, listener down, waiting elsewhere, flag overflow (7) | app_title, flag_failed, flag_stale, separator |
| 2 | rule | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/rule.rs` | width | focused with counts, quiet, a long title (3) | rule |
| 3 | too_small | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/too_small.rs` | none | one (1) | note |
| 4 | pane_frame | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/pane_frame.rs` | body, composer | narrow, wide list, wide chat, open chat (4) | divider, detail |
| 5 | group_heading | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/group_heading.rs` | text | plain, clipped, folded, open, selected (5) | group_heading |
| 6 | status_mark | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/status_mark.rs` | run state | needs you, working, scheduled, done, stopped, failed, recurring, unknown (8) | mark_*, the run glyphs |
| 7 | activity_row | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/activity_row.rs` | row, selected | none of its own, the sidebar draws its helpers (0) | row, row_selected, focus_mark, bot_column, activity_state_column |
| 8 | detail_block | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/detail_block.rs` | the selected row | chat, none (2) | detail, detail_label, chat_detail_label, separator |
| 9 | turn | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs` | message | human, human wrapped, human unanswered, bot done, bot list, bot needs you, bot failed, unknown role (8) | turn_label, turn_text, mark_*, arrow_to |
| 10 | scroll_marker | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/scroll_marker.rs` | count | earlier, newer whole, newer short, newer bare, below whole, below bare (6) | note, arrow_up, arrow_down |
| 11 | working_line | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs` | bot, elapsed | one (1) | mark_working, ellipsis |
| 12 | composer | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | draft, caret, width | idle, typing empty, typing, several rows, bare, bare wrapped, sending (7) | composer, composer_rule, composer_rule_typing, hint, composer_prompt |
| 13 | empty_state | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/empty_state.rs` | kind | no bot, no bots, no messages (3) | note |
| 14 | first_run | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/first_run.rs` | state | index built, index missing (2) | note, the run glyphs |
| 15 | status_line | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/status_line.rs` | state, width | keys alone, failure, failure with re-run, notice, exit hint, exit hint with a draft, blank (7) | status, status_failed |
| 16 | footer_keys | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs` | state, width | page, card, panel, typing, answer panel, palette, help, shortened (8) | footer, separator |
| 17 | panel | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/panel.rs` | title, hidden rows above and below | plain, above, below, both (4) | panel, borders.panel, arrow_up, arrow_down |
| 18 | palette_panel | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/palette_panel.rs` | state | all, filtered, no match, none armed, scrolled (5) | panel, row_selected, focus_mark, palette_name |
| 19 | palette_confirm | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/palette_confirm.rs` | verb, bot | in the palette, compact (2) | panel |
| 20 | help_panel | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/help_panel.rs` | state | whole, scrolled (2) | panel, arrow_up, arrow_down |
| 21 | highlight | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/highlight.rs` | line tag, line | rust, diff (2) | md_block, code_keyword, code_string, code_comment, code_number, code_added, code_removed |
| 22 | markdown | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/markdown.rs` | rendered line, highlight | inline, block, quote, tasks, table and rule (3) | turn_text, md_bold, md_italic, md_code, md_heading, md_bullet, md_block, code_keyword, code_string, code_comment |
| 23 | selection_mark | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/selection_mark.rs` | the covered cells | two rows (1) | selection |
| 24 | sidebar | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs` | state, shown bot, width, rows | four bots, an unseen run, beside the pane, a bot that never ran (4) | row, row_meta, row_selected, tile, tab_underline, mark_needs_you, mark_failed |
| 25 | welcome | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/welcome.rs` | state, form, width | ready, loading, refused, no bot, folded (5) | row, row_meta, row_selected |
| 26 | health_page | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/health_page.rs` | state | blocks, calm (2) | panel, pane_title, row, row_selected, flag_failed, hint, separator |
| 27 | question_card | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs` | bot, card, line | decision, choice, the cursor on a reply, a bypass on offer (4) | mark_needs_you, md_bold, row, row_meta, row_band, flag_stale, hint, turn_failed |
| 28 | schedule_line | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/schedule_line.rs` | schedule, stale flag | scheduled, no schedule and stale, a live bypass, runs unavailable (4) | mark_recurring, group_heading, flag_stale, row_meta |
| 29 | timeline_event | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/timeline_event.rs` | run, day | working, done, failed, stopped, day line (5) | row, row_meta, turn_failed, panel_dash |
| 30 | tab_strip | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs` | state, shown bot, width | one tab, windowed, long name cut (3) | hint, pane_title_focus, selection, tab_close, more_before, more_after, ellipsis |
| 31 | step_row | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/step_row.rs` | step, open flag, width | running, picked, failed and folded, edit open, thinking, says, plan, denied, hostile text (9) | row, row_meta, row_picked, row_selected, turn_text, turn_failed, mark_working, code_added, code_removed, pane_rule, hint |
| 32 | permissions_page | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/permissions_page.rs` | state | listed, empty (2) | pane_title_focus, group_heading, row, row_meta, row_picked, mark_done, mark_failed, flag_failed, flag_stale, hint |
| 33 | elsewhere_page | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/elsewhere_page.rs` | state | waiting (1) | pane_title_focus, row, hint |
| 34 | key_fit | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/key_fit.rs` | chip, keys, width | none of its own, footer_keys draws its rows (0) | none |
