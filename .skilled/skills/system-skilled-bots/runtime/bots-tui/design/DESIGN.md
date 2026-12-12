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

The dark page draws near-white `#f0f0f0` text on the terminal's own background and frames the screen with rules alone. Two full-width `#3f3f46` rules hold the body between the tab strip and the footer, a `│` in the same grey parts the bots column from the right column, and a rule across the right column parts the list from the detail under it. Colour is rationed: Claude orange `#d77757` marks what waits on your answer, its glyph and its words alike, and the Inbox count as a solid badge; yellow `#facc15` marks a run at work, emerald `#10b981` a finished one and a red dot `#ef4444` a failed one. Secondary words take `#acacac` and times, meta and footer words the fainter `#8f8f8f`. The picked row stands on a soft `#2a2726` band with its name in bold and no mark in front of it, and the active tab stands on a `#403e3d` pill. No ink draws in the terminal's cyan or magenta, so nothing drifts toward purple.

This document covers the dark sheet only: `SHEET` in [`../src/style/sheet.rs`](../src/style/sheet.rs), which the dark theme, the system theme on a dark page and the mono theme draw from. The light sheet, `LIGHT` in the same file, keeps its own boxed look and is not described here.

The [`design_md`](../tests/design_md.rs) test reads the token table in section 2 and fails, naming the drifting ink, when a dark ink in `sheet.rs` and its row here disagree on hex, 256 index or 16-colour word, or when either side adds or drops an ink. Change both together.

---

## 2. TOKENS: COLORS

Each row is one ink of the dark sheet. **Ink** is the field name in `Inks`. **Hex** is the truecolor value, **256** the index in the 256-colour table and **16** the terminal colour word the 16-colour tier draws. `default` means the terminal's own colour at every tier.

| Name | Ink | Hex | 256 | 16 | Role |
|---|---|---|---|---|---|
| Text | `text` | `#f0f0f0` | 255 | DEFAULT | Body text, titles, the active tab and the operator's words |
| Secondary | `dim` | `#acacac` | 145 | DEFAULT | Inactive tabs, unfocused pane titles, group headings, footer keys |
| Link Blue | `accent` | `#4493f8` | 33 | BLUE | A link, the new-items divider, a prompt's rule and title |
| Warning Amber | `stale` | `#eab308` | 178 | YELLOW | A stale reading |
| Error Red | `error` | `#ff6568` | 203 | RED | Error ink and refused sends |
| Claude Orange | `needs_you` | `#d77757` | 173 | RED | What waits on your answer, glyph and words |
| Working Yellow | `working` | `#facc15` | 220 | YELLOW | A run at work and the working verb |
| Scheduled Faint | `scheduled` | `#8f8f8f` | 245 | DARK_GRAY | A scheduled run |
| Done Emerald | `done` | `#10b981` | 36 | GREEN | A finished run |
| Stopped Faint | `stopped` | `#8f8f8f` | 245 | DARK_GRAY | A stopped run |
| Failed Red | `failed` | `#ff6568` | 203 | RED | A failed run's words |
| Recurring Faint | `recurring` | `#8f8f8f` | 245 | DARK_GRAY | A recurring routine |
| Unknown Ink | `unknown` | default | default | DEFAULT | A state the screen does not know |
| Tile White | `tile_ink` | `#ffffff` | 231 | BLACK | Kept for a sheet that bands the bot tile; the ruled page draws no tile band |
| Tile Band | `tile_band` | `#505050` | 239 | DEFAULT | Kept for a sheet that bands the bot tile; the ruled page draws no tile band |
| Code Text | `code` | `#f0f0f0` | 255 | DEFAULT | Inline code, on the faint `hover` fill |
| Keyword Text | `keyword` | `#f0f0f0` | 255 | DEFAULT | Code keywords, in bold |
| Literal Green | `literal` | `#86efac` | 121 | GREEN | Code strings |
| Added Green | `added` | `#81b88b` | 108 | GREEN | Added lines in a diff |
| Tab Text | `tab_ink` | `#f0f0f0` | 255 | DEFAULT | The active tab's words on its pill |
| Tab Pill | `tab_fill` | `#403e3d` | 237 | DEFAULT | The pill the active tab stands on |
| Rule | `rule` | `#3f3f46` | 238 | DARK_GRAY | The screen rules, the column rule, the list and detail rule, the composer's rules |
| Dash | `dash` | `#3f3f46` | 238 | DARK_GRAY | The dashed `╌` rules inside a prompt |
| Message Band | `band` | `#373737` | 237 | DEFAULT | The band behind the operator's own chat line |
| Faint | `faint` | `#8f8f8f` | 245 | DARK_GRAY | Times, row meta, footer words, the read age |
| Failed Dot | `failed_dot` | `#ef4444` | 203 | RED | The dot in front of a failed run |
| Badge | `badge` | `#d77757` | 173 | DEFAULT | The solid fill of the Inbox count |
| Badge Text | `badge_ink` | `#141110` | 233 | RED | The Inbox count's digits on the badge |
| Hover | `hover` | `#211e1d` | 234 | DEFAULT | The faint fill behind inline code |

The selection band is a surface, not an ink: the picked row stands on `#2a2726` (256 index 235) across the pane. The 16-colour tier draws in the reader's own palette, so it holds no orange, no pill and no band: what waits on you falls back to RED and tells itself from a failure by its `?` glyph and its weight, the Inbox count draws as bold red digits, and the picked row keeps the `❯` mark in front of it.

---

## 3. TOKENS: TYPOGRAPHY

A terminal draws one monospaced face, the reader's own, so the sheet sets weights alone.

| Weight | Where |
|---|---|
| Bold | The active tab, the Inbox count, the focused pane's title, the picked row's name, a code keyword, a prompt's title, the app title |
| Regular | Body text, row words, unfocused pane titles, group headings, the operator's line, replies |
| Dim at 16 colours | The secondary roles that read as plain words at that tier, so the quiet step survives where no grey ink does |
| Italic | Markdown emphasis and code comments |

---

## 4. COMPONENTS

Each row names an element, the role in `Roles` it draws with, its ink and its weight.

| Element | Role | Ink | Weight |
|---|---|---|---|
| Inactive tab | `tab` | `dim` | regular |
| Active tab | `tab_active`, `tab_chip` | `tab_ink` on `tab_fill` | bold, on the pill |
| Inbox count | `tab_count` | `badge_ink` on `badge` | bold, a solid badge |
| What waits, at the strip's right edge | `mark_needs_you` | `needs_you` | `? N need you` |
| Screen, column and list and detail rules | `pane_rule`, `pane_rule_focus`, `divider` | `rule` | regular |
| Pane title | `pane_title`, `pane_title_focus` | `dim`, `text` while focused | regular, bold while focused, on its own row |
| Group heading | `group_heading` | `dim` | regular |
| Row | `row` | `text` | regular |
| Row facts and times | `row_meta` | `faint` | regular |
| Selected row | `row_selected`, `row_picked` | the row's own ink on the selection band | bold name, no mark |
| Picked bot tile | `tile_selected` | `text` | bold, on the selection band |
| Needs-you mark | `mark_needs_you` | `needs_you` | `?`, bold at 16 colours |
| Working mark and verb | `mark_working`, `working_verb` | `working` | regular |
| Done mark | `mark_done` | `done` | regular |
| Scheduled, stopped, recurring marks | `mark_scheduled`, `mark_stopped`, `mark_recurring` | `faint` inks | regular |
| Failed mark | `mark_failed` | `failed_dot` | `●` |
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
- **Two screen rules.** A full-width rule sits under the tab strip and another over the footer. They are the only full-width rules on the page.
- **Two columns.** From 100 columns the bots column stands at the left, a quarter of the width between 25 and 40 columns, and a `│` parts it from the right column. Below 100 columns the right column takes the whole width. There is no third column.
- **List over detail.** A list tab's right column holds the list on top and the selected row's detail under it, parted by a rule across the column. The detail takes two fifths of the body, between 7 and 16 rows, once the body has 14 rows; a shorter body draws the list alone and `d` opens the detail as a page.
- **Pane titles as rows.** From 24 rows a pane's title stands on its own row under the screen rule, the focused pane's in the text ink and bold and the others in the secondary grey. A shorter frame keeps every row for content and draws the title on no rule.
- **The selection** is the `#2a2726` band across the pane with the name in bold. No `❯` and no edge mark draw in front of it at the 256-colour and truecolor tiers. The 16-colour tier, mono and ASCII keep the `❯` mark, because no band can draw there.
- **The tab strip** names each tab by its word in the full form, the active one on its pill, the Inbox count as a solid badge after its word, and `? N need you` at the right edge while anything waits. The read age moves to the footer's right end then. The compact forms keep the digits.
- **The composer** stands between two plain rules with `❯` in front of the draft. The top rule names the bot.
- **The operator's line** opens on a grey `❯` and its words stand on the `#373737` band across the pane's text width. A reply opens on a `⏺`.
- **Prompts** keep the panel layout: a rule across the panel with the bold title on it, then the content, with dashed `╌` rules around the asked text and the options under it.
- **Mono** drops every colour and every fill and keeps the glyphs, the rules, the weights and the `❯` mark.

---

## 6. AGENT APP MATCH

| Orca agent app dark | Bots TUI dark page |
|---|---|
| Text `#f0f0f0`, secondary `#acacac`, faint `#8f8f8f` | `text`, `dim`, `faint` |
| Hairline rules `#3f3f46` under the tabs and over the footer | `rule` for the two screen rules and the column rule |
| Active tab on a `#403e3d` pill | `tab_chip`: `tab_ink` on `tab_fill` |
| Needs-you in Claude orange `#d77757`, glyph and words | `needs_you` for the `?` mark and `? N need you` |
| Count badge: solid orange with dark digits | `tab_count`: `badge_ink` on `badge` |
| Working `#facc15`, done `#10b981`, failed dot `#ef4444` | `working`, `done`, `failed_dot` |
| Selected row: a soft `#2a2726` band, name in bold | the selection surface's fill and `row_picked` bold |
| Links `#4493f8` | `accent` |

Where the match is not one to one:

- The read age leaves the tab strip only while something waits; with nothing waiting the strip still names it, and the footer stays free for news.
- The 16-colour tier keeps the `❯` mark, since it draws no band.
- The light page keeps its boxed look unchanged.

---

## 7. RELATED

- [`../src/style/sheet.rs`](../src/style/sheet.rs) holds both sheets.
- [`../src/style/README.md`](../src/style/README.md) describes the sheet model, tiers and roles.
- [`README.md`](README.md) describes the frame fixtures in this folder.
