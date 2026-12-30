# Style sheet

The one sheet that decides every ink, role, glyph and spacing value the app draws with.

| Fact | Value |
|---|---|
| Layer | Tokens |
| Rust module | `style::sheet` |
| Code | [`sheet.rs`](../../../../src/style/sheet.rs) |

## When to use it

- To change a colour that many parts share in one place.
- To change a sign, its ASCII stand-in or its Nerd Font icon.
- To change a column width that drawing code reads.
- Read the value tables in [`DESIGN.md`](../../../DESIGN.md) before you change an ink.
- Never add a raw value in a part. Add or change the field here and read it by role or glyph.

## What it holds

### Inks

| Names | Use it for |
|---|---|
| `text` `dim` `faint` `thought` | Body words, secondary words, quiet meta and thinking words |
| `accent` | Prompt rules, prompt titles, card borders and a panel top rule |
| `needs_you` `working` `scheduled` `done` `stopped` `recurring` `unknown` | State colours for waiting, working, planned, finished, stopped, recurring and unknown runs |
| `error` `stale` `failed_dot` | Failure, warning and failed mark colours |
| `code` `keyword` `literal` `added` | Highlighted code and added line colours |
| `rule` `dash` | Frame rules and dashed rules in prompts |
| `band` `question_band` `card_surface` `error_surface` `button` `button_lit` | Bands, fills and surfaces behind words |
| `box_text` `box_error` `box_running` `box_done` `box_failed` | Tool box words and grounds by state |
| `add_row` `add_gutter` `add_word` `del_row` `del_gutter` `del_word` | Diff row grounds, gutter grounds and changed word grounds |

### Roles

| Names | Use it for |
|---|---|
| `app_title` `flag_failed` `flag_stale` `flag_bypass` | The header title and flags. `flag_bypass` also stands on the bots panel and bot page |
| `pane_rule` `pane_rule_focus` `pane_title` `pane_title_focus` `divider` `group_heading` `day_heading` | Pane frames and headings |
| `row` `row_meta` `tile` `detail` | List rows and row words |
| `row_selected` `row_band` `row_picked` `selection` | The picked row and picked cells |
| `mark_needs_you` `mark_working` `mark_scheduled` `mark_done` `mark_stopped` `mark_failed` `mark_recurring` `mark_unknown` | Marks for the eight run states |
| `turn_text` `turn_head` `turn_failed` `turn_bar` `turn_band` | Conversation turn words and marks |
| `composer_frame` `composer` `composer_rule` `composer_rule_typing` | The input and its rules |
| `footer` `footer_key` `footer_mode` `footer_mode_review` `footer_mode_flat` `footer_key_primary` `footer_key_plain` `footer_key_secondary` `hint` `note` `status` `status_failed` | Footer keys, status words and hints |
| `panel` `panel_rule` `panel_dash` | Panels and prompt frames |
| `md_bold` `md_italic` `md_code` `md_heading` `md_bullet` `md_block` | Reply words and reply marks |
| `code_keyword` `code_string` `code_comment` `code_number` `code_added` `code_removed` | Highlighted code words |
| `thought` `box_text` `box_error` `box_running` `box_done` `box_failed` `word_changed` | Thinking, tool boxes and changed words |
| `add_row` `add_gutter` `add_word` `del_row` `del_gutter` `del_word` | Diff grounds under changed lines |

### Glyphs

| Names | Use it for |
|---|---|
| `needs_you` `working` `scheduled` `done` `stopped` `failed` `recurring` `unknown` | Signs for the eight run states |
| `focus_mark` `composer_prompt` `reply` | Picked row, input prompt and reply marks |
| `rule` `divider` `separator` `nested` `arrow_to` `arrow_up` `arrow_down` `ellipsis` `list_bullet` `quote_bar` `idle` `fold_closed` `fold_open` `dash` | Rules, separators, arrows and list marks |
| `PANEL_JUNCTION` `THINKING` `THOUGHT_BULLET` `WORDS_MARK` | Marks that stand outside the glyph table |
| `ARROWS_SCROLL` `ARROWS_MOVE` `ARROWS_UNTIL` | Footer words for arrow keys |

### Spacing and frames

| Names | Use it for |
|---|---|
| `chat_detail_label` `palette_name` | Column widths that drawing code reads |
| `spinner` `star` | `star` stands on the working line while a run works. No part draws `spinner` now |
| `borders` | The border kind every panel draws |
| `chrome` `raised` `selection` | One fill and five inks for each plane. Only the selection fill draws |
| `TAB_INK` | Ink behind open tab lettering in reverse video where colour draws. Mono keeps reverse video with no ink |
| `DARK` | Name for the same sheet as `SHEET` |

## Rules

- Parts read roles, glyphs and spacing through `Look`. Footer arrow words are sheet constants a part may name.
- The structs in `look.rs` are closed lists so a field the sheet does not name does not compile.
- Change a dark ink in `sheet.rs` and in `DESIGN.md` together because a test holds them equal.
- No dark ink takes the cyan or magenta word at 16 colours.
- Mono and ASCII are looks over this sheet. They are not values in it.
- Pale yellow marks only what waits on you. Light blue marks a run at work, prompt frames, paths, commands, inline code and list marks.

## Change it safely

1. Change the value in `sheet.rs` or add the field to its struct in `look.rs` and in `sheet.rs`.
2. Update `DESIGN.md` in the same change when an ink value moves.
3. Run `.skilled/bin/heavy-run run -- env BOTS_TOKENS_WRITE=1 cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test design_md` from the repository root.
4. Run the gallery test and draw the changed pictures before you commit them.
