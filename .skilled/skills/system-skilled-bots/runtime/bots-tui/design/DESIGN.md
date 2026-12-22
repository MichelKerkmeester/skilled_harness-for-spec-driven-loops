---
title: "Bots TUI dark page: Style Reference"
description: "The dark page of bots-ui as a style reference: every dark ink with its hex, 256-colour index and 16-colour word, the role each element draws in, and the ruled two-column frame, matched to the Orca agent app's dark look."
trigger_phrases:
  - "bots ui design md"
  - "bots tui dark theme tokens"
  - "bots ui claude code dark match"
version: 1.2.0.0
---

# Bots TUI dark page: Style Reference

> A ruled terminal page in the Orca agent app's dark look: near-white words on the terminal's own black, quiet grey rules, no boxes, and Claude orange for what waits on you.

**Theme:** dark

---

## 1. OVERVIEW

The dark page draws near-white `#f0f0f0` text on the terminal's own background and frames the screen with rules alone. Two full-width `#3f3f46` rules hold the body between the calm header line and the footer, and a `│` in the same grey parts the grouped bots panel from the page while the two stand side by side. The page carries the open-bot tabs above its timeline: the schedule line on top, the bot's turns, run events and question cards below, and the composer at the foot. Colour is rationed: Claude orange `#d77757` marks what waits on your answer, its glyph and its words alike; yellow `#facc15` marks a run at work, emerald `#10b981` a finished one and a red `×` `#ef4444` a failed one. Secondary words take `#acacac` and times, meta and footer words the fainter `#8f8f8f`. The picked row stands on a soft `#2a2726` band with its name in bold and no mark in front of it, and only in the zone that holds the keys. No ink draws in the terminal's cyan or magenta, so nothing drifts toward purple.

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
| Question Band | `question_band` | `#3a2a24` | 236 | DEFAULT | The band behind the REVIEW mode chip |
| Card Surface | `card_surface` | `#211e1d` | 234 | DEFAULT | The surface a decision card draws on |
| Error Surface | `error_surface` | `#221a1a` | 234 | DEFAULT | The surface an error outcome block draws on |

The selection band is a surface, not an ink: the picked row stands on `#2a2726` (256 index 235) across the pane. The 16-colour tier draws in the reader's own palette, so it holds no orange and no band: what waits on you falls back to RED and tells itself from a failure by its `?` glyph and its weight, and the picked row draws in reverse video.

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
| Read age at the header's right edge | `row_meta` | `faint` | regular |
| Waiting count on the header line | `mark_needs_you` | `needs_you` | regular, `<n> need you` |
| Failed count and unread questions on the header line | `flag_failed` | `error` | regular, `<n> failed` and `Questions not read` |
| Header warning flag | `flag_failed`, `flag_stale` | `error`, `stale` | regular, `status failed` or the stale age, drawn in place of the screen's age |
| Waits in other identities | `mark_needs_you` | `needs_you` | regular, `<n> waiting elsewhere`, drawn in place of the screen's age |
| Screen, column and list and detail rules | `pane_rule`, `pane_rule_focus`, `divider` | `rule` | regular |
| Pane title | `pane_title`, `pane_title_focus` | `dim`, `text` while focused | regular, bold while focused, on its own row |
| Group heading | `group_heading` | `dim` | regular |
| Expired questions' group line on the page | `group_heading`, then `hint` for the command | `dim` | regular, `▸` folded and `▾` open |
| Row | `row` | `text` | regular |
| Row facts and times | `row_meta` | `faint` | regular |
| Selected row | `row_selected`, `row_picked` | the row's own ink on the selection band | bold name, `❯` in front of the shown bot's row. Reverse video at 16 colours and mono |
| Second line of a bot row | `tile`, `row_meta` | `dim`, `faint` | regular, the age or `BYPASS` in front of the words |
| Live bypass mark on a bot row | `flag_bypass` | `stale` | bold `BYPASS` in the age's place |
| Question page rules | `mark_needs_you` | `needs_you` | regular, the title rule and the rule over the send line |
| Needs-you mark | `mark_needs_you` | `needs_you` | `?`, bold at 16 colours |
| Working mark and verb | `mark_working`, `working_verb` | `working` | regular |
| Done mark | `mark_done` | `done` | regular |
| Scheduled, stopped, recurring marks | `mark_scheduled`, `mark_stopped`, `mark_recurring` | `faint` inks | regular |
| Failed mark | `mark_failed` | `failed_dot` | `×` |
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
- **Three bands.** The header line takes the first row, the status bar the last row and the body the rows between. A full-width rule sits under the header line and another over the footer; they are the only full-width rules on the page.
- **Two columns from 60 columns.** From 60 columns the bots panel stands at the left of the body, three tenths of the terminal's width between 25 and 40 columns including its right-hand rule, and a `│` parts it from the page beside it with one blank column after the rule. There is no third column.
- **One view below 60 columns.** Nothing stacks on a narrow terminal. The bots list or the page fills the whole body and the zone that holds the keys decides which one. With at least one bot the screen opens on the list. Words typed before the bots were read keep the page. With no bot the page is drawn at every width. `Tab` switches, `Enter` on a bot opens its page and `Esc` on the page goes back to the list. The list takes a title row of its own only while a filter is on or the bots read failed. Message text starts two columns in, where a wider frame starts it seven columns in, under the speaker's name.
- **Pane titles as rows.** From 24 rows a pane's title stands on its own row under the screen rule, the focused pane's in the text ink and bold and the others in the secondary grey. A rule in the pane rule's ink runs under the title row. Side by side it crosses the whole body and meets the column rule at `┼`, so the two panes read as one page under one rule. Beside a sheet or a menu that covers the page the rule stops at the junction, and the first-run page, which names itself on its own first line, draws no title rule. A shorter frame keeps every row for content and sets the title on the rule.
- **The header line** reads `BOTS` at its left edge and then names what needs you: `2 need you` in the needs-you ink, `Questions not read` in place of that count while the first read of the questions failed and `1 failed` for the failed bots. From 60 columns the `Alt+N Next question` key stands in front of the waiting count where there is room. A row too narrow for the brand and the first of those words drops the brand. From 60 columns the right edge carries the age of the screen's numbers (`Updated 12s ago`) or the warning flag (`status failed`, `stale <age>` or `listener down: <channel>`) and the count of waits in other identities when one stands. Below 60 columns no read age is drawn and the right end names the other view, `Tab List` on the page and `Tab Page` on the list, unless a warning or `Questions not read` needs that room. The list also counts its bots after `BOTS` where the row has room. The footer's status line names the read age (`read 4s ago`), and the group headings in the bots panel keep their own counts.
- **The bots panel** lists every bot once, under the heading of its most urgent group: Needs you, Failed and Working always stand open. Scheduled, Done and Idle stand open while the whole list fits or while they hold the shown bot, and else fold to a `▸` heading with a count. Every bot takes two lines. The first holds the group's glyph and the name alone, and a name too long for it is cut in the middle so its ending stays. The second opens with the age of the news, or the `BYPASS` mark in its place. A waiting bot then shows the sentence its question asks with. A working bot shows its age and never its output. While the first read of the questions failed, a bot with an open question in the status read stands under `MAY NEED YOU` with the line `Open question, text not read`.
- **The selection** of the picked row is the `#2a2726` band across the pane with the name in bold. In the bots panel it marks the shown bot with a `❯` in front of its row, also while the page holds the keys. The 16-colour tier and mono draw the selected row in reverse video instead, because no band can draw there. An ASCII frame draws `>` for the `❯`.
- **The open-bot tabs** stand on the page's first row above the conversation, one tab per open bot in the order the bots were opened. Each tab carries only its state glyph, the bot's shown name and a `×` close mark; the active tab draws in reverse video in every tier, and the other tabs draw muted with their glyph in the group's ink. A narrow page draws whole tabs in a window around the active one and counts the hidden tabs at the ends with `‹N` and `N›`; only a lone tab too wide for the page cuts its name with an ellipsis. `Ctrl+Left` and `Ctrl+Right` switch tabs and wrap, `Ctrl+W` closes the active tab outside text entry, and a click on a tab shows that bot while a click on its close mark closes it. Opening a bot that already has a tab focuses its tab instead of adding another; tabs are session-local and do not survive a restart.
- **The bot page** is one timeline newest at the bottom under the tabs. Its schedule line sits on top with `e edit · p pause` at the right, then the operator's messages, the bot's replies, run events with day lines and open questions in time order. The operator's line opens on a grey `❯` with its words on the `#373737` band across the pane's text width, and a plain reply opens on no mark. One that begins `needs you: ` or `failed: ` opens on its state mark. The shown bot's current open question is pinned once as a numbered question card at the bottom of the conversation above the composer, filtered out of the timeline above. It opens by itself while the page holds the keys, the message box is empty and nothing covers the page. Nothing is chosen until a number, an arrow or a click picks an answer. Any letter that is no shortcut starts a typed answer. A second step sends it. The card stands on the `#211e1d` card surface and is at most 64 columns wide, so a wide pane keeps it at reading width and a narrower pane draws it at its own width.
- **The open question** keeps its answers and its send line in place and only the question scrolls. While part of the question was not drawn yet its area ends on `↓ N more lines`, the send line reads `Enter Read on` and nothing can be sent. When all of it was drawn and an answer is chosen, the send line names it: `Enter Send 2` on the question page and the answer's own words on the card. Where rows are short each answer that is not chosen is cut to one line and the chosen one is shown whole. While a question is open no marker offers `Ctrl+O read all`.
- **The question page.** Below 80 columns, and on a wider frame too short for the card, the open question fills the whole body and hides the list. From top to bottom it draws the rule `QUESTION  n of m` (`DECISION` where no reply is listed), the bot's name with the deadline, the question, the answers, a rule and the send line, over the footer. Below 40 columns the deadline stands alone on its row without the bot's name, so it shows at every width.
- **The composer** stands at the foot of the page between two plain rules, drawn the way Claude Code draws its input. The top rule ends on the bot's name in capitals (`──── ARCHIVE ─`) in the rule's quiet weight, after the hidden-row counts and the stash mark when one stands; a rule too narrow for every field drops the stash first and the name last. The input row holds only `❯` and the draft, opening in the page's own text column, and a wrapped draft's later rows start two columns in, under the first row's text. The placeholder reads `Message <bot>`. The footer's mode chip still names the mode. While the shown bot's question card holds the keys the row carries the card's notice instead, with no prompt and no rule above it, starting in the page's own text column.
- **Sheets.** The health page and the settings share one sheet raised above the composer: a rule, the bold title (`Health` or `Settings`), then a heading row per block in bold with its rows under it, paged by its own rows. One run's detail opens as the full-screen RUN DETAIL sheet described below. Health and settings open from the command menu as overlays, and the menu also carries the shown bot's named conversations.
- **Whole values.** Health and run detail cut no value. From 60 columns a long value wraps under its value column and below 60 columns the label stands above its value. A path that is too wide breaks after a `/`, else after a `-`. A sheet or the help panel that goes on ends on `↓ N more lines · PgDn`, and the first-run commands wrap.
- **The command menu** says what each command does, such as `start a run now` or `hold its schedule`, and its last row shows the real command of the chosen entry. The confirm line names the real command too.
- **Key hints.** In the message box and at an open question `Enter`, `Esc` and `Tab` lead the footer. The bots panel leads with `Enter Open` and run detail with `Esc Back`. A row too narrow for every hint first writes them short, from the last to the first, and then drops them from the last. The first hint stays from 24 columns, and an error on the status line outlasts every hint after it. Beside the first hint that error is cut with `…` to the room left and dropped under 12 columns.
- **A pane without a text row** draws no `❯`.
- **Expired and withdrawn questions** fold into one line on the page where the newest of them was asked: the fold mark and the counts in the group heading's grey (`N expired questions`, `N withdrawn questions`, or `E expired, W withdrawn` when both are present), then the hint in the hint's. Opened, the line takes `▾` and the questions follow it as resting cards. A withdrawn card reads `Withdrawn` and its cause in words (`bot removed`, `bot disabled` or `approval changed`), and its status line offers only `Esc leaves the card` because it takes no answer. The line draws no warning ink, because it asks nothing of the reader.
- **The run-detail sheet** is titled `RUN DETAIL`, then the bot's name, `/` and the run's start, with `Esc Back to <bot>` at the right. It leads with the diagnosis: `✓ DONE` or `× FAILED` with the exit reason and its consequence under it. Then come the fields the run left: the whole `Answer`, `Local changes kept`, `Tree`, `Branch` and `Delivery sent`. Below a rule stand three sections. `WHAT HAPPENED` has one `✓` or `×` step per line and `WHERE TO LOOK` has `Reason` and `Evidence`. The last, `RUN RECORD`, has the `ID` and a facts line of `Duration`, `Cost` and `Since approval`, the last reading `<done> of <n> runs done` or `no runs yet`.
- **Confirm lines.** A verb and a grant revoke chosen in the menu wait on a confirm line under its entries, in the row's ink, until a second `Enter` or `y`; `Esc` steps back to the list.
- **Prompts** keep the panel layout: a rule across the panel with the bold title on it, then the content, with dashed `╌` rules around the asked text and the options under it.
- **Mono** drops every colour and every fill and keeps the glyphs, the rules and the weights, the selected row and active tab in reverse video.

---

## 6. AGENT APP MATCH

| Orca agent app dark | Bots TUI dark page |
|---|---|
| Text `#f0f0f0`, secondary `#acacac`, faint `#8f8f8f` | `text`, `dim`, `faint` |
| Hairline rules `#3f3f46` under the header line and over the footer | `rule` for the two screen rules and the column rule |
| Needs-you in Claude orange `#d77757`, glyph and words | `needs_you` for the `?` mark on a bot's row and the count on its group heading |
| Working `#facc15`, done `#10b981`, failed `#ef4444` | `working`, `done`, `failed_dot` |
| Selected row: a soft `#2a2726` band, name in bold | the selection surface's fill and `row_picked` bold |
| Links `#4493f8` | `accent` |

Where the match is not one to one:

- From 60 columns the screen's age stands at the header line's right end unless a flag or a wait in another identity takes that end. The footer's status line names the read age then, and otherwise the footer stays free for news.
- The 16-colour tier and mono draw the selected row in reverse video, since they draw no band.

---

## 7. RELATED

- [`../src/style/sheet.rs`](../src/style/sheet.rs) holds both sheets.
- [`../src/style/README.md`](../src/style/README.md) describes the sheet model, tiers and roles.
- [`README.md`](README.md) describes the frame fixtures in this folder.
