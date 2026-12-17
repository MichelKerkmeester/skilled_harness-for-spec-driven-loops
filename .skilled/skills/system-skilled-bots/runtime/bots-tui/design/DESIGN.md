---
title: "Bots TUI dark page: Style Reference"
description: "The dark page of bots-ui as a style reference: every dark ink with its hex, 256-colour index and 16-colour word, the role each element draws in, and the ruled two-column frame, matched to the Orca agent app's dark look."
trigger_phrases:
  - "bots ui design md"
  - "bots tui dark theme tokens"
  - "bots ui claude code dark match"
version: 1.1.0.0
---

# Bots TUI dark page: Style Reference

> A ruled terminal page in the Orca agent app's dark look: near-white words on the terminal's own black, quiet grey rules, no boxes, and Claude orange for what waits on you.

**Theme:** dark

---

## 1. OVERVIEW

The dark page draws near-white `#f0f0f0` text on the terminal's own background and frames the screen with rules alone. Two full-width `#3f3f46` rules hold the body between the header line and the footer, a `│` in the same grey parts the bots column from the right column, and a rule across the right column parts the list from the detail under it. Colour is rationed: Claude orange `#d77757` marks what waits on your answer, its glyph and its words alike; yellow `#facc15` marks a run at work, emerald `#10b981` a finished one and a red `✗` `#ef4444` a failed one. Secondary words take `#acacac` and times, meta and footer words the fainter `#8f8f8f`. The picked row stands on a soft `#2a2726` band with its name in bold and no mark in front of it, and only in the zone that holds the keys. No ink draws in the terminal's cyan or magenta, so nothing drifts toward purple.

This document covers the one sheet: `SHEET` in [`../src/style/sheet.rs`](../src/style/sheet.rs), which the system, dark and mono themes draw from.

The [`design_md`](../tests/design_md.rs) test reads the token table in section 2 and fails, naming the drifting ink, when a dark ink in `sheet.rs` and its row here disagree on hex, 256 index or 16-colour word, or when either side adds or drops an ink. Change both together.

---

## 2. TOKENS: COLORS

Each row is one ink of the dark sheet. **Ink** is the field name in `Inks`. **Hex** is the truecolor value, **256** the index in the 256-colour table and **16** the terminal colour word the 16-colour tier draws. `default` means the terminal's own colour at every tier.

| Name | Ink | Hex | 256 | 16 | Role |
|---|---|---|---|---|---|
| Text | `text` | `#f0f0f0` | 255 | DEFAULT | Body text, titles, the brand and the operator's words |
| Secondary | `dim` | `#acacac` | 145 | DEFAULT | Unfocused pane titles, group headings, footer keys |
| Link Blue | `accent` | `#4493f8` | 33 | BLUE | A link, the new-items divider, a prompt's rule and title |
| Warning Amber | `stale` | `#eab308` | 178 | YELLOW | A stale reading |
| Error Red | `error` | `#ff6568` | 203 | RED | Error ink and refused sends |
| Claude Orange | `needs_you` | `#d77757` | 173 | RED | What waits on your answer, glyph and words |
| Working Yellow | `working` | `#facc15` | 220 | YELLOW | A run at work and the working verb |
| Scheduled Faint | `scheduled` | `#8f8f8f` | 245 | DARK_GRAY | A scheduled run |
| Done Emerald | `done` | `#10b981` | 36 | GREEN | A finished run |
| Stopped Faint | `stopped` | `#8f8f8f` | 245 | DARK_GRAY | A stopped run |
| Recurring Faint | `recurring` | `#8f8f8f` | 245 | DARK_GRAY | A recurring routine |
| Unknown Ink | `unknown` | default | default | DEFAULT | A state the screen does not know |
| Code Text | `code` | `#f0f0f0` | 255 | DEFAULT | Inline code, on the faint `hover` fill |
| Keyword Text | `keyword` | `#f0f0f0` | 255 | DEFAULT | Code keywords, in bold |
| Literal Green | `literal` | `#86efac` | 121 | GREEN | Code strings |
| Added Green | `added` | `#81b88b` | 108 | GREEN | Added lines in a diff |
| Rule | `rule` | `#3f3f46` | 238 | DARK_GRAY | The screen rules, the column rule, the list and detail rule, the composer's rules |
| Dash | `dash` | `#3f3f46` | 238 | DARK_GRAY | The dashed `╌` rules inside a prompt |
| Message Band | `band` | `#373737` | 237 | DEFAULT | The band behind the operator's own chat line |
| Faint | `faint` | `#8f8f8f` | 245 | DARK_GRAY | Times, row meta, footer words, the read age |
| Failed Dot | `failed_dot` | `#ef4444` | 203 | RED | The dot in front of a failed run |
| Hover | `hover` | `#211e1d` | 234 | DEFAULT | The faint fill behind inline code |

The selection band is a surface, not an ink: the picked row stands on `#2a2726` (256 index 235) across the pane. The 16-colour tier draws in the reader's own palette, so it holds no orange and no band: what waits on you falls back to RED and tells itself from a failure by its `?` glyph and its weight, and the picked row draws in reverse video with no mark in front of it.

---

## 3. TOKENS: TYPOGRAPHY

A terminal draws one monospaced face, the reader's own, so the sheet sets weights alone.

| Weight | Where |
|---|---|
| Bold | The focused pane's title, the picked row's name, a code keyword, a prompt's title, the app title |
| Regular | Body text, row words, unfocused pane titles, group headings, the operator's line, replies |
| Dim at 16 colours | The secondary roles that read as plain words at that tier, so the quiet step survives where no grey ink does |
| Italic | Markdown emphasis and code comments |

---

## 4. COMPONENTS

Each row names an element, the role in `Roles` it draws with, its ink and its weight.

| Element | Role | Ink | Weight |
|---|---|---|---|
| Brand on the header line | `app_title` | `text` | bold |
| Header counts | `mark_needs_you`, `mark_working`, `mark_failed` | their state inks | `? N need you`, `◐ N working`, `✗ N failed`, each only above zero |
| Read age at the header's right edge | `row_meta` | `faint` | regular |
| Screen, column and list and detail rules | `pane_rule`, `pane_rule_focus`, `divider` | `rule` | regular |
| Pane title | `pane_title`, `pane_title_focus` | `dim`, `text` while focused | regular, bold while focused, on its own row |
| Group heading | `group_heading` | `dim` | regular |
| Expired questions' group line on the page | `group_heading`, then `hint` for the command | `dim` | regular, `▸` folded and `▾` open |
| Row | `row` | `text` | regular |
| Row facts and times | `row_meta` | `faint` | regular |
| Selected row | `row_selected`, `row_picked` | the row's own ink on the selection band | bold name, no mark; reverse video at 16 colours and mono |
| Needs-you mark | `mark_needs_you` | `needs_you` | `?`, bold at 16 colours |
| Working mark and verb | `mark_working`, `working_verb` | `working` | regular |
| Done mark | `mark_done` | `done` | regular |
| Scheduled, stopped, recurring marks | `mark_scheduled`, `mark_stopped`, `mark_recurring` | `faint` inks | regular |
| Failed mark | `mark_failed` | `failed_dot` | `✗` |
| Footer key | `footer_key` | `dim` | regular |
| Footer words and read age | `footer` | `faint` | regular |
| Hint | `hint` | `dim` | regular |
| Composer rules | `composer_frame`, `composer_rule` | `rule`, `dim` | regular |
| Operator's turn words | `turn_text`, `turn_band` | `text` on `band` | regular |
| Inline code | `md_code` | `code` on `hover` | regular |
| Code keyword | `code_keyword` | `keyword` | bold |
| Prompt rule and title | `panel_rule` | `accent` | bold |
| Prompt dashed rule | `panel_dash` | `dash` | regular |
| Stale flag | `flag_stale` | `stale` | regular |
| Failed flag and failed count | `flag_failed` | `error` | regular |

---

## 5. STRUCTURE

The dark sheet sets `structure: Structure::Ruled`. The rules below follow from it.

- **No boxes.** No pane draws a corner or a side.
- **Two screen rules.** A full-width rule sits under the header line and another over the footer. They are the only full-width rules on the page.
- **Two columns.** From 100 columns the bots column stands at the left, a quarter of the width between 25 and 40 columns, and a `│` parts it from the right column. Below 100 columns the right column takes the whole width. There is no third column.
- **List over detail.** A list tab's right column holds the list on top and the selected row's detail under it, parted by a rule across the column. The detail takes two fifths of the body, between 7 and 16 rows, once the body has 14 rows; a shorter body draws the list alone and `d` opens the detail as a page.
- **Pane titles as rows.** From 24 rows a pane's title stands on its own row under the screen rule, the focused pane's in the text ink and bold and the others in the secondary grey. A shorter frame keeps every row for content and draws the title on no rule.
- **The selection** is the `#2a2726` band across the pane with the name in bold, drawn only in the zone that holds the keys: the bots panel after a walk or a click on it, the pane otherwise. No `❯` and no edge mark draw in front of it. The 16-colour tier and mono draw the selected row in reverse video instead, because no band can draw there; an ASCII frame in colour keeps a plain `>` mark.
- **The header line** reads `bots`, then `? N need you`, `◐ N working` and `✗ N failed`, each segment only while its count is above zero and split by a faint `·`, with the read age or a flag at its right edge. It draws no tabs.
- **The bots panel** lists every bot once, under the heading of its most urgent group: Needs you, Failed and Working stand open, Scheduled, Done and Idle fold to a `▸` heading with a count until opened. A bot takes two lines: its group's glyph, its name and an age, then its group's word and what it asks for now.
- **The composer** stands between two plain rules with `❯` in front of the draft. The top rule names the bot.
- **The operator's line** opens on a grey `❯` and its words stand on the `#373737` band across the pane's text width. A reply opens on a `●`.
- **Sheets.** The health page, the settings and one run's detail share one sheet raised above the composer: a rule, the bold title (`Health`, `Settings` or `Run <run-id>`), then a heading row per block in bold with its rows under it, paged by its own rows.
- **Expired and withdrawn questions** fold into one line on the page where the newest of them was asked: the fold mark and the counts in the group heading's grey (`N expired questions`, `N withdrawn questions`, or `E expired, W withdrawn` when both are present), then the hint in the hint's. The `Ctrl+P expired` hint is drawn only when the chat pane can hold it: the golden frames show the short `· Ctrl+P expired` hint at 80x24 and the heading alone at 70x16 and 60x14, while a pane wide enough takes `Ctrl+P expired shows them` (or `folds them`) and an intermediate one the command-only `Ctrl+P expired`. Opened, the line takes `▾` and the questions follow it as resting cards. A withdrawn card reads `Withdrawn` and its cause in words (`bot removed`, `bot disabled` or `approval changed`), and its status line offers only `Esc leaves the card` because it takes no answer. The line draws no warning ink, because it asks nothing of the reader.
- **The run-detail sheet** adds one `since approval` row above the exit reason, reading `<done> of <n> runs done` (or `no runs yet`) in the same setting row as the bot and started rows.
- **Confirm lines.** A verb and a grant revoke chosen in the menu wait on a confirm line under its entries, in the row's ink, until a second `Enter` or `y`; `Esc` steps back to the list.
- **Prompts** keep the panel layout: a rule across the panel with the bold title on it, then the content, with dashed `╌` rules around the asked text and the options under it.
- **Mono** drops every colour and every fill and keeps the glyphs, the rules and the weights, the selected row in reverse video.

---

## 6. AGENT APP MATCH

| Orca agent app dark | Bots TUI dark page |
|---|---|
| Text `#f0f0f0`, secondary `#acacac`, faint `#8f8f8f` | `text`, `dim`, `faint` |
| Hairline rules `#3f3f46` under the header line and over the footer | `rule` for the two screen rules and the column rule |
| Needs-you in Claude orange `#d77757`, glyph and words | `needs_you` for the `?` mark and `? N need you` |
| Working `#facc15`, done `#10b981`, failed `#ef4444` | `working`, `done`, `failed_dot` |
| Selected row: a soft `#2a2726` band, name in bold | the selection surface's fill and `row_picked` bold |
| Links `#4493f8` | `accent` |

Where the match is not one to one:

- The read age stands at the header line's right end unless a wait in another identity takes it there; then the footer names it, and otherwise the footer stays free for news.
- The 16-colour tier and mono draw the selected row in reverse video, since they draw no band.

---

## 7. RELATED

- [`../src/style/sheet.rs`](../src/style/sheet.rs) holds both sheets.
- [`../src/style/README.md`](../src/style/README.md) describes the sheet model, tiers and roles.
- [`README.md`](README.md) describes the frame fixtures in this folder.
