---
title: "Bots TUI dark page: Style Reference"
description: "The dark page of bots-ui as a style reference: every dark ink with its hex, 256-colour index and 16-colour word, the role each element draws in, and the ruled frame, matched to Claude Code's dark theme."
trigger_phrases:
  - "bots ui design md"
  - "bots tui dark theme tokens"
  - "bots ui claude code dark match"
version: 1.0.0.0
---

# Bots TUI dark page: Style Reference

> A ruled terminal page in Claude Code's dark theme: white words on the terminal's own black, grey rules and no boxes.

**Theme:** dark

---

## 1. OVERVIEW

The dark page draws white text on the terminal's own background and frames the screen with rules alone, the way Claude Code 2.1.346 draws its dark theme. Two full-width `#888888` rules hold the panes between the tab strip and the footer, and a grey `│` parts two panes. Colour is rationed: periwinkle `#b1b9f9` marks what the keys point at and what waits on you, Claude orange `#d77757` marks only a run at work and its verb, and every quiet word, hint and footer label takes the one grey `#999999`. The selected row carries no band. The operator's own chat line is the one fill, a `#373737` band.

This document covers the dark sheet only: `SHEET` in [`../src/style/sheet.rs`](../src/style/sheet.rs), which the dark theme, the system theme on a dark page and the mono theme draw from. The light sheet, `LIGHT` in the same file, keeps its own boxed look and is not described here.

The [`design_md`](../tests/design_md.rs) test reads the token table in section 2 and fails, naming the drifting ink, when a dark ink in `sheet.rs` and its row here disagree on hex, 256 index or 16-colour word, or when either side adds or drops an ink. Change both together.

---

## 2. TOKENS: COLORS

Each row is one ink of the dark sheet. **Ink** is the field name in `Inks`. **Hex** is the truecolor value, **256** the index in the 256-colour table and **16** the terminal colour word the 16-colour tier draws. `default` means the terminal's own colour at every tier.

| Name | Ink | Hex | 256 | 16 | Role |
|---|---|---|---|---|---|
| Terminal Ink | `text` | default | default | DEFAULT | Body text, titles and the operator's words |
| Inactive Grey | `dim` | `#999999` | 246 | DEFAULT | Hints, footer labels, row facts, quiet tabs |
| Periwinkle | `accent` | `#b1b9f9` | 147 | LIGHT_BLUE | The picked row, the active tab, a prompt's rule and title |
| Warning Amber | `stale` | `#ffc107` | 214 | YELLOW | A stale reading |
| Error Pink | `error` | `#ff6b80` | 204 | RED | Error ink and refused sends |
| Prompt Periwinkle | `needs_you` | `#b1b9f9` | 147 | LIGHT_BLUE | What waits on your answer |
| Claude Orange | `working` | `#d77757` | 173 | YELLOW | A run at work and the working verb, nothing else |
| Scheduled Grey | `scheduled` | `#999999` | 246 | DEFAULT | A scheduled run |
| Done Grey | `done` | `#999999` | 246 | DEFAULT | A finished run: grey, never green |
| Stopped Grey | `stopped` | `#999999` | 246 | DEFAULT | A stopped run |
| Failed Pink | `failed` | `#ff6b80` | 204 | RED | A failed run |
| Recurring Grey | `recurring` | `#999999` | 246 | DEFAULT | A recurring routine |
| Unknown Ink | `unknown` | default | default | DEFAULT | A state the screen does not know |
| Tile White | `tile_ink` | `#ffffff` | 231 | BLACK | Kept for a sheet that bands the bot tile; the ruled page draws no band |
| Tile Band | `tile_band` | `#505050` | 239 | DEFAULT | Kept for a sheet that bands the bot tile; the ruled page draws no band |
| Code Periwinkle | `code` | `#b1b9f9` | 147 | CYAN | Inline code and numbers in code |
| Keyword Pink | `keyword` | `#fd5db1` | 205 | MAGENTA | Code keywords |
| Literal Green | `literal` | `#4eba65` | 71 | GREEN | Code strings |
| Added Green | `added` | `#4eba65` | 71 | GREEN | Added lines in a diff |
| Tab White | `tab_ink` | `#ffffff` | 231 | DEFAULT | Kept for a sheet that chips the active tab; the ruled page draws no chip |
| Tab Fill | `tab_fill` | `#505050` | 239 | DEFAULT | Kept for a sheet that chips the active tab; the ruled page draws no chip |
| Rule Grey | `rule` | `#888888` | 245 | DEFAULT | The screen's rules, pane rules, the column rule and the composer's rules |
| Dash Grey | `dash` | `#505050` | 239 | DEFAULT | The dashed `╌` rules inside a prompt |
| Message Band | `band` | `#373737` | 237 | DEFAULT | The band behind the operator's own chat line |

The 16-colour tier draws in the reader's own palette, so it holds no orange and no grey fill: a run at work falls back to YELLOW and the message band is not drawn there, which leaves the grey `❯` to mark the operator's line alone.

---

## 3. TOKENS: TYPOGRAPHY

A terminal draws one monospaced face, the reader's own, so the sheet sets weights alone.

| Weight | Where |
|---|---|
| Bold | Pane titles, group headings, the active tab, a prompt's title, the picked row, the app title |
| Regular | Body text, row words, the operator's line, replies |
| Dim at 16 colours | Every grey role, so the 16-colour tier keeps the quiet step the grey ink gives at the richer tiers |
| Italic | Markdown emphasis and code comments |

---

## 4. COMPONENTS

Each row names an element, the role in `Roles` it draws with, its ink and its weight.

| Element | Role | Ink | Weight |
|---|---|---|---|
| Inactive tab | `tab` | `dim` | regular, dim at 16 colours |
| Active tab | `tab_active`, `tab_chip` | `accent` | bold, no chip |
| Tab count | `tab_count` | `needs_you` | bold |
| Screen and pane rules | `pane_rule`, `pane_rule_focus`, `divider` | `rule` | regular, dim at 16 colours |
| Pane title | `pane_title`, `pane_title_focus` | `text` | bold |
| Group heading | `group_heading` | `text` | bold |
| Row | `row` | `text` | regular |
| Row facts | `row_meta` | `dim` | regular |
| Selected row | `row_selected`, `row_picked` | `accent` | bold, no band |
| Picked bot tile | `tile_selected` | `accent` | bold, bracketed label, no band |
| Needs-you mark | `mark_needs_you` | `needs_you` | bold at 16 colours |
| Working mark and verb | `mark_working`, `working_verb` | `working` | regular |
| Done, scheduled, stopped, recurring marks | `mark_done`, `mark_scheduled`, `mark_stopped`, `mark_recurring` | grey inks | regular, dim at 16 colours |
| Failed mark | `mark_failed` | `failed` | regular |
| Footer key and words | `footer_key`, `footer` | `dim` | regular, no coloured key |
| Hint | `hint` | `dim` | regular |
| Composer rules | `composer_frame`, `composer_rule` | `rule`, `dim` | regular |
| Composer title while typing | `composer_rule_typing` | `text` | bold |
| Operator's turn mark | `turn_bar` | `dim` | regular, on the band |
| Operator's turn words | `turn_text`, `turn_band` | `text` on `band` | regular |
| Reply mark | `turn_text` with the `reply` glyph | `text` | regular |
| Inline code | `md_code` | `code` | regular |
| Prompt rule and title | `panel_rule` | `accent` | bold |
| Prompt dashed rule | `panel_dash` | `dash` | regular |
| Refused prompt | `panel_refused` | `error` | regular |
| Stale flag | `flag_stale` | `stale` | regular |
| Failed flag | `flag_failed` | `error` | regular |

---

## 5. STRUCTURE

The dark sheet sets `structure: Structure::Ruled`. The rules below follow from it.

- **No boxes.** No pane draws a corner or a side. The row a pane's top edge took is a plain rule with the bold title standing on it at the text column, `─ Title ───`, and the row its bottom edge took is a plain rule. The side columns stay blank.
- **Two screen rules.** A full-width `#888888` rule sits under the tab strip and another over the footer. The lower one is laid last and only on a row that holds no words, so a docked panel's last line is never overdrawn.
- **One column rule.** A grey `│` stands in the gap column between a list and its detail pane, and the screen rules run across that gap unbroken.
- **The composer** stands between two plain grey rules with `❯` in front of the draft. The top rule names the bot.
- **The operator's line** opens on a grey `❯` and its words stand white on the `#373737` band across the pane's text width. A reply opens on a white `⏺`.
- **Prompts** keep the panel layout: a periwinkle rule across the panel with the bold title on it, then the content, with dashed `╌` rules in `#505050` around the asked text, and the options under it, the picked one behind `❯`. The panel's rule stops one column short of the pane at each side, so it reads as a band of the pane rather than a box.
- **No planes.** The ruled sheet draws none of the raised, selection or ask fills, so the only background on the page is the message band.
- **Mono** drops every colour and keeps the glyphs, the rules and the weights.
- **Geometry is unchanged.** The ruled frame draws in the cells the boxed frame takes, so layout, keys and every row count match the light page.

---

## 6. CLAUDE CODE MATCH

| Claude Code 2.1.346 dark | Bots TUI dark page |
|---|---|
| Prompt between two `#888888` rules, glyph `❯` | Composer between two `rule` rules, glyph `❯` |
| Orange `#d77757` for the logo and the spinner and its verb | `working` for the working mark and the working verb alone |
| Secondary text, hints and footer `#999999`, no coloured keys | `dim` for hints, row facts, footer keys and footer words |
| Selected row: periwinkle `❯` and text, no band | `row_picked` in `accent`, no band |
| Permission prompt: periwinkle rule and bold title, dashed `#505050` rules | `panel_rule` in `accent`, `panel_dash` in `dash` |
| User message: grey `❯`, white text on `#373737` | `turn_bar` in `dim`, `turn_band` on `band` |
| Assistant reply: white `⏺`, inline code periwinkle | `reply` glyph `⏺` in `text`, `md_code` in `code` |
| Done grey, warnings amber `#ffc107`, errors `#ff6b80` | `done` `#999999`, `stale` `#ffc107`, `error` `#ff6b80` |

Where the match is not one to one:

- A pane title stands on its top rule rather than on a row of its own under it, because the boxed geometry leaves no free row under the tab strip.
- The approval panel keeps its facts on its title line and keeps its row count; the dashed rules take the two blank rows around the question.
- The picked bot in the sidebar keeps its bracketed `[H]` label in periwinkle rather than a `❯`.
- The theme picker keeps the periwinkle panel rule. Claude Code's `▔` rule and green `✔` on the current choice are not drawn.

---

## 7. RELATED

- [`../src/style/sheet.rs`](../src/style/sheet.rs) holds both sheets.
- [`../src/style/README.md`](../src/style/README.md) describes the sheet model, tiers and roles.
- [`README.md`](README.md) describes the frame fixtures in this folder.
