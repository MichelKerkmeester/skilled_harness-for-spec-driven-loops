---
title: "Bots TUI dark page: Style Reference"
description: "The dark page of bots-ui as a style reference: every dark ink with its hex, 256-colour index and 16-colour word, the role each element draws in, and the full-page conversation frame, in the values of the Claude Code theme Orca."
trigger_phrases:
  - "bots ui design md"
  - "bots tui dark theme tokens"
  - "bots ui claude code dark match"
version: 1.3.1.0
---

# Bots TUI dark page: Style Reference

> A full-page terminal conversation in the dark look of the Claude Code theme Orca: near-white words on the terminal's own black, the input between two quiet grey rules, two quiet footer lines under them, the open question as a screen in the place of the input, and pale yellow for what waits on you.

**Theme:** dark

---

## 1. OVERVIEW

The dark page draws near-white `#f0f0f0` text on the terminal's own background. A conversation is the whole terminal: the transcript opens on a blank row and the day line, the input stands between two full-width `#3f3f46` rules at the foot, and two quiet footer lines close the page under them. No header line, bots column, pane title row, outer rule, key legend or side margin draws on a conversation, at any width. The open question stands as a screen in the place of the input, and only when the screen cannot hold what an answer needs does its card take the whole window. The bots panel opens over the lower part of the page, one key away. The screens that cover the page keep the header line and the key legend bar over the full width, except the live view, which draws the header line from 100 columns, and the run detail sheet, which draws no header line. Colour is rationed: pale yellow `#fefdc2` marks what waits on your answer, its glyph and its words alike; light blue `#a5d5fe` marks a run at work and a prompt's rule and title; green `#b4fa72` marks a finished run and a red `×` `#ff8272` a failed one. Secondary words, times, meta and footer words take the one muted grey `#a1a09f`, and `#8f8f8f` marks scheduled, stopped and recurring runs. The picked row stands on a soft `#2a2726` band with its name in bold and a `❯` in front of it in the list. No ink draws in the terminal's cyan or magenta, so nothing drifts toward purple.

This document covers the one sheet: `SHEET` in [`../src/style/sheet.rs`](../src/style/sheet.rs), which the system, dark and mono themes draw from.

The [`design_md`](../tests/design_md.rs) test reads the token table in section 2 and fails, naming the drifting ink, when a dark ink in `sheet.rs` and its row here disagree on hex, 256 index or 16-colour word, or when either side adds or drops an ink. Change both together.

---

## 2. TOKENS: COLORS

Each row is one ink of the dark sheet. **Ink** is the field name in `Inks`. **Hex** is the truecolor value, **256** the index in the 256-colour table and **16** the terminal colour word the 16-colour tier draws. `default` means the terminal's own colour at every tier. The values follow the operator's Claude Code theme Orca, one named ink per meaning; the 256 index and the 16 word are the nearest entries to each value.

| Name | Ink | Hex | 256 | 16 | Role |
|---|---|---|---|---|---|
| Text | `text` | `#f0f0f0` | 255 | DEFAULT | Body text, titles, the brand and the operator's words |
| Secondary | `dim` | `#a1a09f` | 247 | DARK_GRAY | Unfocused pane titles on the framed screens, group headings, the list's filter word, hints |
| Frame Blue | `accent` | `#a5d5fe` | 153 | BLUE | A prompt's rule and title, a card's border, a docked panel's top rule |
| Warning Amber | `stale` | `#eab308` | 178 | YELLOW | A stale reading, and a danger or a hidden part on a card |
| Error Red | `error` | `#ff8272` | 209 | RED | Error ink, refused sends and removed lines |
| Attention Yellow | `needs_you` | `#fefdc2` | 229 | YELLOW | What waits on your answer, glyph and words, and the footer's cue for another bot |
| Work Blue | `working` | `#a5d5fe` | 153 | BLUE | A run at work and the working verb |
| Scheduled Faint | `scheduled` | `#8f8f8f` | 245 | DARK_GRAY | A scheduled run |
| Done Green | `done` | `#b4fa72` | 155 | GREEN | A finished run |
| Stopped Faint | `stopped` | `#8f8f8f` | 245 | DARK_GRAY | A stopped run |
| Recurring Faint | `recurring` | `#8f8f8f` | 245 | DARK_GRAY | A recurring routine |
| Unknown Ink | `unknown` | default | default | DEFAULT | A state the screen does not know |
| Code Text | `code` | `#f8f8f2` | 255 | DEFAULT | Inline code, on the faint `hover` fill |
| Keyword Cyan | `keyword` | `#66d9ef` | 81 | BLUE | Code keywords, in bold; blue at 16 colours, never the cyan slot |
| Literal Yellow | `literal` | `#e6db74` | 186 | YELLOW | Code strings |
| Added Green | `added` | `#b4fa72` | 155 | GREEN | Added lines in a diff |
| Rule | `rule` | `#3f3f46` | 238 | DARK_GRAY | The frame rules on the screens that keep them, the bar before a thought, the composer's rules |
| Dash | `dash` | `#3f3f46` | 238 | DARK_GRAY | The dashed `╌` rules inside a prompt |
| Message Band | `band` | `#221f1e` | 234 | DEFAULT | The band behind the operator's own chat line and the footer's mode chip |
| Faint | `faint` | `#a1a09f` | 247 | DARK_GRAY | Times, row meta, footer words, the read age |
| Failed Dot | `failed_dot` | `#ff8272` | 209 | RED | The `×` mark in front of a failed run |
| Hover | `hover` | `#211e1d` | 234 | DEFAULT | The faint fill behind inline code |
| Question Band | `question_band` | `#3a2a24` | 236 | DEFAULT | The band behind the ANSWER mode chip |
| Card Surface | `card_surface` | `#211e1d` | 234 | DEFAULT | The surface a decision card draws on |
| Error Surface | `error_surface` | `#221a1a` | 234 | DEFAULT | The surface an error outcome block draws on |
| Button | `button` | `#332f2d` | 236 | DEFAULT | The fill behind a button at rest |
| Button Lit | `button_lit` | `#4a4441` | 239 | DEFAULT | The fill behind the chosen button and the one under the pointer |
| Thought | `thought` | `#a1a09f` | 247 | DARK_GRAY | The words of a bot's thought |
| Box Text | `box_text` | `#acacac` | 251 | DEFAULT | What a tool printed and the counts, on the ground of its box |
| Box Error | `box_error` | `#ff8272` | 209 | RED | A failure, its mark and a removed line, on the ground of a box |
| Box Running | `box_running` | `#34383a` | 237 | DEFAULT | The ground of a tool's box in the steps view while it runs |
| Box Done | `box_done` | `#254131` | 22 | DEFAULT | The ground of a tool's box in the steps view once it worked |
| Box Failed | `box_failed` | `#5b282a` | 52 | DEFAULT | The ground of a tool's box in the steps view when it failed, was refused or never ended |
| Added Row | `add_row` | `#2c341f` | 22 | DEFAULT | The ground of a line a diff adds |
| Added Gutter | `add_gutter` | `#212418` | 234 | DEFAULT | The ground of the number column of an added line, quieter than its row |
| Added Word | `add_word` | `#475c2f` | 58 | DEFAULT | The ground of a word an added line changed, stronger than its row |
| Removed Row | `del_row` | `#37221f` | 52 | DEFAULT | The ground of a line a diff removes |
| Removed Gutter | `del_gutter` | `#271a18` | 234 | DEFAULT | The ground of the number column of a removed line, quieter than its row |
| Removed Word | `del_word` | `#5f352f` | 88 | DEFAULT | The ground of a word a removed line changed, stronger than its row |

The selection band is a surface, not an ink: the picked row stands on `#2a2726` (256 index 235) across the row. The 16-colour tier draws in the reader's own palette, so it holds no band: what waits on you falls back to YELLOW, a failure to RED, and the picked row draws in reverse video.

---

## 3. TOKENS: TYPOGRAPHY

A terminal draws one monospaced face, the reader's own, so the sheet sets weights alone.

| Weight | Where |
|---|---|
| Bold | The focused pane's title, the picked row's name, a code keyword, a prompt's title, the app title |
| Regular | Body text, row words, unfocused pane titles, group headings, the operator's line, replies |
| Dim at 16 colours | The secondary roles that read as plain words at that tier, so the quiet step survives where no grey ink does |
| Italic | Markdown emphasis, code comments and a bot's thinking |

---

## 4. COMPONENTS

Each row names an element, the role in `Roles` it draws with, its ink and its weight.

| Element | Role | Ink | Weight |
|---|---|---|---|
| Brand on the header line, on the screens that keep one | `app_title` | `text` | bold |
| Age of the screen's numbers at the header's right edge | `row_meta` | `faint` | regular, `Updated 2m ago` from 60 seconds; a conversation carries the read age on the footer's first line in the `footer` ink |
| Waiting count on the header line, at the list title's right edge and in the footer's cue | `mark_needs_you` | `needs_you` | regular, `1 needs you` or `<n> need you` |
| Failed count and unread questions on the header line, on the screens that keep one | `flag_failed` | `error` | regular, `<n> failed` and `Questions not read` |
| Header warning flag, and the same warning on a conversation's footer first line | `flag_failed`, `flag_stale` | `error`, `stale` | regular, `status failed`, the stale age or `listener down: <channel>`; on the footer it takes the place of the repository and bot |
| Waits in other identities, on the screens that keep the header line | `mark_needs_you` | `needs_you` | regular, `<n> waiting elsewhere`, from 60 columns |
| Screen rules on the screens that keep a frame | `pane_rule`, `pane_rule_focus` | `rule` | regular |
| Pane title on the screens that keep a titled frame | `pane_title`, `pane_title_focus` | `dim`, `text` while focused | regular, bold while focused, on its own row |
| Group heading | `group_heading` | `dim` | regular |
| Expired questions' group line on the page | `group_heading`, then `hint` for the command | `dim` | regular, `▸` folded and `▾` open |
| Row | `row` | `text` | regular |
| Row facts and times | `row_meta` | `faint` | regular |
| Selected row | `row_selected`, `row_picked` | the row's own ink on the selection band | bold name, `❯` in front of the shown bot's row in the list. A step in a box keeps its own ground. Reverse video at 16 colours and mono |
| The question rows under a waiting bot | `tile` | `dim` | regular, the question wrapped and indented under the bot's name |
| A bot with a permission for every question | `flag_bypass` | `text` | bold `NO QUESTIONS` between the name and the status words |
| Question page title and rules | `panel_rule` | `accent` | bold, as on the card. The waiting count carries the needs-you ink |
| A bot's thinking | `thought`, `divider` for the bar | `thought`, the bar in `rule` | italic, `∴` in front. Below 24 rows the steps view draws `│` before each row |
| A tool's box in the steps view | `box_running`, `box_done`, `box_failed` | the row's own ink on the ground of its state | the ground fills the row from edge to edge in the steps view, and no tool stands on a box ground on the page. None at 16 colours, in mono and in an ASCII frame, where the mark of the step says its state |
| What a tool printed | `box_text` | `box_text` | regular |
| The mark and the fact of a failure and a removed line, in a box | `box_error` | `box_error` | regular |
| The picked step in a box | `turn_head` | `text` on the ground of its state | the whole first row in bold with its clock time in reverse video, or its verb where a narrow row has no time |
| A changed word of an edit | `word_changed` | the line's own ink | reverse video. A removed line is held against the added line that shares the most with it |
| Needs-you mark | `mark_needs_you` | `needs_you` | `?`, bold at 16 colours |
| Working mark | `mark_working` | `working` | regular |
| Done mark | `mark_done` | `done` | regular |
| Scheduled, stopped, recurring marks | `mark_scheduled`, `mark_stopped`, `mark_recurring` | `faint` inks | regular |
| Failed mark | `mark_failed` | `failed_dot` | `×` |
| The filter word on the list's title row | `footer_key` | `dim` | regular |
| The conversation's two quiet footer lines | `footer` | `faint` | regular |
| Hint | `hint` | `dim` | regular |
| The input's rules | `composer_frame`, `composer_rule` | `rule`, `dim` | regular, the stash mark and the hidden-row counts in the quiet ink |
| Operator's turn words | `turn_text`, `turn_band` | `text` on `band` | regular |
| Inline code | `md_code` | `code` on `hover` | regular |
| Code keyword | `code_keyword` | `keyword` | bold |
| Prompt rule and title | `panel_rule` | `accent` | bold |
| Prompt dashed rule | `panel_dash` | `dash` | regular |
| Stale flag | `flag_stale` | `stale` | regular |
| A danger or a hidden part on a card | `flag_stale` | `stale` | regular |
| Failed flag and failed count | `flag_failed` | `error` | regular |

Pale yellow marks only what waits for you, and light blue only a run at work and the prompt frames.

---

## 5. STRUCTURE

The dark sheet draws plain borders and lifts no chrome: the selection's band is the one fill that draws. The rules below follow from how the screens draw.

- **No box on the page.** On a conversation page the open question stands as a screen in the place of the input: one rule on top across the full width, no box, no title rule, no close button and no key bar of its own. Only when the screen cannot hold what an answer needs, in a small window or under a very long question, the card takes the whole window with its title rule as before. No pane draws a corner or a side.
- **The conversation is the whole terminal.** A conversation draws no header line, no bots column, no pane title row, no outer rules, no key legend row and no side margin, at every width. The transcript opens on a blank row and the day line. Fixed rows stand between the transcript and the input's top rule and do not scroll. From top to bottom they are the notice, the held step, the search line or rename prompt, the queued line, the file list, the folded question and the working line. A row stands only while there is something to say. From 24 rows one blank row stands above the working line and one blank row stands between it and the input's top rule, and while the bot's open question stands in place of the input there is no working line. The input stands between two full-width rules at the foot, with the footer's two quiet rows under them. Those are the only rules on the page. Nothing stacks on a narrow terminal: one layout draws at every width, and a narrow window changes how the words wrap and nothing else.
- **No column beside the page.** No screen draws the bots panel beside the page any more. The bots panel opens over the page and draws there alone. The screens that cover the page keep the header line and the key legend bar over the full width, the live view draws the header line from 100 columns, and the run detail sheet keeps the key bar alone.
- **One key away.** The bots list opens over the conversation with `Alt+S`, `Tab` or the `/bots` command, and the same keys or `Esc` close it. The conversation underneath keeps its draft, caret, scroll and mode while the layer is open, so it draws again as it was left. `Alt+S` also opens the list while a question stands on the page, folding the question away as `Ctrl+]` does, and closing the list on the same bot brings the question back. `Enter` on a bot shows that bot. A message's words start three cells in, after its turn's mark, at every width.
- **Pane titles as rows, on the framed screens.** On the screens that keep a frame, from 24 rows a pane's title stands on its own row under the screen rule, the focused pane's in the text ink and bold and the others in the secondary grey. A conversation draws no title row. The rule runs under the header line across the whole body, and the first-run page, which names itself on its own first line, draws no title rule. A shorter frame keeps every row for content and sets the title on the rule.
- **The header line**, on the screens that keep one, reads `BOTS` at its left edge, then names what needs you, `1 needs you` or `2 need you` in the needs-you ink (`Questions not read` in place of that count while the first read of the questions failed), then `1 failed` for the failed bots, then the warnings (`status failed`, `stale <age>` or `listener down: <channel>`) and from 60 columns the count of waits in other identities. Below 40 columns only the first count stands, and a row too narrow for the brand and the first of those words drops the brand. The right edge holds `Ctrl+N Next question` while a question waits that is not the open one, short `Ctrl+N Next`, then `Ctrl+N`. For ten seconds after an answer while another bot is shown it holds `Ctrl+X Take back <bot>` with the seconds left in its place, and below 60 columns `1 failed` gives way for that time. After a take back it says `Taken back` for ten seconds where the reopened question fills the window. A send that failed after its card was left puts `Not sent: <bot>` there in the error ink until that card is opened. Otherwise it carries the read age of the screen's numbers, `Updated 2m ago`, from 60 seconds and from 60 columns, else nothing. A conversation draws no header line: its footer's first line carries the warning, else the read age, else the place, as the footer bullet below describes. `Tab Bots` and `Tab Page` stand in the key legend bar only, on the screens that keep one.
- **The bots panel** opens over the lower part of the page and lists every bot once, under the heading of its most urgent group. It stands between two rules directly above the two footer lines, as tall as its content, and the page stays in view above it. Where the page would keep fewer than three rows, and on every screen that is no conversation, it takes the whole terminal without rules. Its title row reads ` Bots · <n>`, then the filter word and `<n> hidden` while a filter is on, then `stale` while the board read failed, and at the right edge `? <n> needs you` in the needs-you ink. Needs you, Elsewhere, Failed and Working always stand open; Scheduled, Done and Idle stand open unless the operator folded them, and a folded quiet group shows a `▸` heading with its count. While the first read of the questions failed the waiting group's heading reads `May need you`. One main row per bot holds the pick mark (`❯` on the shown bot, a blank otherwise), the state mark, the name, `NO QUESTIONS` in bold where a standing grant lets the bot act unasked, the status in whole words with its news after a `·`, and the age at the right edge, all but the name and its mark in the quiet meta ink. A name too long for its row is cut in the middle so its ending stays. The status words are `Needs you`, `Working`, `Stopped`, `Run failed`, `Done`, `Scheduled`, `No run yet`, `Idle` and `Elsewhere`; the news is the sentence a waiting bot's question asks with, a failed run's reason, a working bot's step such as `Run npm test`, `Last: ` in front of a step that ended or `No new step for 6m`, the schedule, or what became of the bot's question. A waiting bot's question wraps on the rows under its own, indented under the name, and a bot with an open question the status read alone names shows the line `Open question, text not read`. Rows for other repositories stand under Elsewhere with how many questions wait in each. A list taller than its rows scrolls so the picked row stays whole in view, with `↑ <n> more` on its first row and `↓ <n> more` on its last. Its last row names its own keys: `↑↓ move · Enter open · Esc close`, or `Esc Clear filter` while a filter is on.
- **The selection** of the picked row is the `#2a2726` band across the row with the name in bold. In the bots panel it marks the shown bot with a `❯` in front of its row. The 16-colour tier and mono draw the selected row in reverse video instead, because no band can draw there. An ASCII frame draws `>` for the `❯`.
- **The open-bot tabs** no longer stand above the conversation: a conversation draws none, and no schedule line, bot name, permissions or unread row stands above its transcript either. The bots panel and the slash commands reach the other bots and their views instead.
- **The bot page** is one timeline newest at the bottom, and on a conversation it is the whole terminal: no tabs, no schedule line and no name row stand above it, so the transcript opens on a blank row and the day line. The operator's messages, the bot's replies, run events and open questions stand in time order, one blank row between two turns. The day lines stay: a blank row stands above each one, and `Today` or the date stands above the first row of each day. A cut window opens on the day line that carries the count of the lines above it at its right edge. A cut window whose rows reach no day line keeps the marker ` ↑ <n> lines above · PgUp` on the first row of the window, with no blank row of its own under it. A scrolled window ends on ` ↓ <n> lines below · PgDn`, which stands on the input's rule with no blank row between. A turn opens on its mark. No head row carries a clock and a name any more: that row stands empty where a blank separated the turns before, and where more than one speaker talks the speaker's name stands quiet on it. The operator's turn opens on the prompt sign `❯`, and its words stand on the `#221f1e` band across the whole width. A plain reply opens on the round mark `●`. One that begins `needs you: ` or `failed: ` opens on its state mark. Both hang the mark in the gap before the words, so the words of both turns start in the same column, three cells in, at every width. The clock stands on the run rows only, and the day line names the day. The shown bot's current open question stands as a screen in the place of the input, with rows of the conversation above it, filtered out of the timeline above. It opens by itself while the page holds the keys, the message box is empty and nothing covers the page. Nothing is chosen when it opens. Up and Down move a `❯` mark over the offers and choose nothing. A number, Enter on a marked answer or a click chooses an answer, and the chosen answer or your own words stand on a short send line first. A second Enter or a click on `Send` sends it. On a delete permission the command stands in red. A card that opened by itself takes no number in its first second without a key, its arrows do nothing and a letter or a paste goes to the message box. On a card the operator opened, any letter that is no shortcut starts a typed answer. The open question stands on the `#211e1d` card surface where the look draws one, as a screen or a whole-window card over the full width, or as a card at most 64 columns wide where the page holds a box for it, so a wide pane keeps that card at reading width and a narrower pane draws it at its own width.
- **The open question** keeps its answers and its last line in place and only the question scrolls. Where the card draws, its title is `PERMISSION`, `QUESTION`, `MEMORY`, `SKILL`, `TEST`, `FAILED`, `STOPPED` or `WARNING`, in `panel_rule` like its rules; the screen draws one rule on top across the full width with no title. The last line says what happens next. Where a key line draws — the screens that keep one, and a question that takes the whole window — the card's keys stand there under the `ANSWER` chip: `Esc Later`, or `Esc Close` on a card that takes no answer; a conversation draws no key line at any other time. On the conversation screen the quiet row under the lower rule names the keys of the state. It reads `Nothing is chosen yet · 1-3 or ↑/↓ to choose · Esc for later` with nothing chosen, `Enter to choose · ↑/↓ to move · Esc for later` while a mark stands on an answer, and the keys of the open words while your words are open. Where a key bar draws, its numbers stand first, such as `1-3 Choose`, then `↑↓ Move`. While the send line stands the keys name sending and changing, and a standing permission also names `←/→ to change the end`. While part of the question was not drawn yet its area ends on `↓ N more lines` and no yes can be chosen, with `Enter Read on` in the key line where one draws and on one quiet row under the evidence on the screen. `Ctrl+O` opens or folds the evidence of the open question. `Ctrl+]` folds the question away, and the same key brings it back. The folded question keeps a row of its own above the input on every size. It says the fold key brings the question back and that typing does not answer it. A plain terminal sends the key as `Ctrl+5`, which does the same. A yes that waits for its folder says so in a status row. Where rows are short each answer that is not chosen is cut to one line and the chosen one is shown whole. A No with typed words has the button `Use No`, and its send line opens with `No, `, such as `No, “keep the newest one”  Enter to send`, so the quoted words never read like a plain reply.
- **The question page.** On a conversation page the open question stands as a screen in the place of the input, and only when the screen cannot hold what an answer needs, in a small window or under a very long question, the card takes the whole window and draws instead of the page, with the answer keys on the footer row and the header line where the card leaves it a row. A card that is neither a question nor a permission, and a page that is no conversation, keep the card's own drawing. From top to bottom it draws the title rule, who wants what with the deadline, the question, what the bot wants to do between two dashed rules, the answers, a rule and the last line, over the footer. Below 40 columns the deadline stands above the name, and only when both do not fit in one row.
- **The composer** stands at the foot of the page. On a conversation the input stands between two full-width rules whatever the height, and the footer's two quiet rows close the page under the lower rule, so the page has no bottom part outside them. The first input row opens on a blank, the prompt `❯` and a blank, and every later row on three blanks, so the draft wraps three columns before the edge. The rule above the input carries the word `stash` while a draft is set aside and the count of the draft rows above the window, `↑ <n> more lines`; the rule below carries the count of the rows below it, `↓ <n> more lines`. A rule too narrow for a field drops it, the stash first. The placeholder reads `Message <bot>`, or `Answer <bot>` while a question of that bot stands open. Once the question is folded or put off it reads `Message <bot>` again. A draft that is kept while nobody types stays on its row in the hint ink, so a letter joins words that are in view. On the screens that keep a frame the composer draws one rule above the input and the screen's own rule closes it. While the shown bot's question card holds the keys the page draws no message box.
- **The footer** is the conversation's two quiet lines under the input's lower rule, in the faint footer ink. The first names where the operator is — the checkout folder with the branch in parentheses, then `·`, then the shown bot's name — unless a warning stands, and a status line takes the whole line while one stands, in its own colours. The warning is the first of these that holds: the header's flag (`status failed`, the stale age or `listener down: <channel>`, in the error or stale ink), the words of a source this page could not read, or the read age `Updated 2m ago` from 60 seconds; it takes the place of the repository and bot. At the right edge the first line carries the cue for the other bots that wait, in the needs-you ink: `? <name> needs you · /bots or Alt+N` (Option+N on macOS) while one other bot waits, and `? <name> +<n> needs you · /bots or Alt+N` while several wait, naming the first and counting the rest. A line too narrow for the cue gives way in two steps, first the repository to the bot's name alone, then the cue to its count form `? <n> needs you · /bots` or `? <n> need you · /bots`. While the bots list is open over the page it draws no cue, since the list itself shows every bot that waits. The second line holds what the app knows of the shown bot's last run on the left — the tokens in `↑<n>`, the tokens out `↓<n>` and the cost `$0.02`, each left out where no record names it — and the model the run asked for at the right.
- **The run at work on the page.** The working line is the fixed row above the input. It stands for any run at work of the shown bot, also one no send from this app started, and it is the only row that says a run works: the transcript draws no head row for that run. It opens on one blank, the moving star in the working ink and one blank, then the words `Working…` with the run's time in brackets beside them, as ` ✻ Working… (12m)`, and `Ctrl+T Steps` at the right edge while the page names the run, shortened to `Ctrl+T` on a small page. It names the step the runtime reports, as ` ✻ Running npm run build… (41s)`, and a send counts its time from its own start until the page names the run it began. The star steps through `✻ ✽ ✶ ✢` every 250 ms. The line carries no clock in front and no step count, and a click on it opens the steps. The steps of the run at work stay in the transcript at the column of the messages, the mark at column 1 and the words at column 3 at every width, and the newest thought is always one of them. From 24 rows as many steps stand there as fit. The newest thought is whole while the window has room, else its end stands under a count such as `12 lines above`. A row under the head counts the steps that find no room and says how many of them failed, such as `1 step not shown` or `6 steps not shown, 1 failed`. A click on it opens the steps view there. A thought draws in italics after `∴` with no title, and a click folds it to `Thinking...` or opens it again. No tool stands in a box on the page, and one blank row stands between two steps, also around an edit: a call draws as one quiet line, its dot in the ink of its state with its verb in bold and what it did, calls in a row fold into one sentence under the group's dot, and an opened call hangs its output rows under its own line. A task that repeats the message is not drawn. Only the changed rows of an edit stand on a ground colour: an added line keeps its green number and sign on a faint green ground and a removed line its red number and sign on a faint red ground, the words the edit changed stand on a stronger ground of the same colour, the code draws in the colours of its language and the lines around the change stay quiet grey. The head's count reads `+3` in green and `-1` in red, and without colour the signs + and - say it. Below 24 rows, and while a question card holds the page, the steps stand one to a row: four steps on a wide page and three on a narrower one, a thought opens on `∴ Think`, spoken words on `Says` and a tool on its verb. A finished run keeps its steps where it stands, each whole and in the order they happened, under the head row that says how it ended. A run whose steps were not kept says so in one quiet line, `The work of this run was not kept.` The question to stop the run stands on the working line while it draws, else on the last row of the talk. A stop question that is not drawn whole is not answered by Enter.
- **The steps view** opens with `Ctrl+T` and draws one run, oldest step first. Typing `steps` in the menu also lists the older runs of the page, such as `steps 2h ago`. From top to bottom stand the title, a rule, the steps, a rule, the status line and the footer. The title and the chip say `LIVE` while the run works and `STEPS` once it is over. A step opens on its mark, its verb and its title, with its fact at the right edge: an exit code, a time, `+12 -3` or a line count. From 24 rows a tool stands in a box whose ground runs to the right edge: `box_running` while it works, `box_done` once it worked and `box_failed` when it failed, was refused or never ended. From 36 rows a blank row opens and closes the box, and from 48 rows one also stands over the output and over the time of a folded box. Folded, the box holds the last five rows of the output, long lines wrapped, under the count of the earlier lines and ends on `Took 3.1s`, or on `Elapsed 4s` while a command that printed something still works, or it holds every changed line of an edit with the lines around each change. Such a line opens on its sign and then its number, as in Pi. In a line replaced by one line the changed words are inverted. Below 24 rows a folded tool has no box and shows the last line of a command, and an edit shows every changed line. A folded thought shows its first rows. An open step shows everything that was kept. At 16 colours, under mono and in an ASCII frame no ground draws, so the mark alone tells the state. Its blank edge rows go there too. In the steps view the ground also covers the margin column on both sides. The picked box keeps the ground of its state, so its first row turns bold and its clock time stands in reverse video, or its verb where the row has no time. A thought draws in italics under `∴ Thinking`, below 24 rows with `│` before each row. The status line says how long the run works, how many steps it took and whether the view follows the newest one. A held view names the picked step, how many came since and `End Newest` in their place. The find line and the question to stop the run each take that same row.

| Width | What the steps view draws |
|---|---|
| from 100 columns | The header line stays above the view, with the runtime and the run's time in its title |
| 80 to 99 | The whole window, with the same title. From 24 rows and two bots a line under it names the other bots |
| 60 to 79 | The same without the runtime and the time in the title. Each step still opens on its clock time |
| below 60 | The whole window without clock times and without the line of bots. A path shows its file name alone |

- **An open question goes first.** It closes the steps view, and the view names who needs you once: in the header line from 100 columns, else in its title or on its status line.
- **Sheets.** The health page and the settings share one sheet over the page: the bold title (`Health` or `Settings`), then a heading row per block with its rows under it, paged by its own rows. It covers the composer and draws between the header line and the key line at every width. One run's detail opens as the full-screen RUN DETAIL sheet described below, which takes the window above the key line with no header line. Health and settings open from the command menu as overlays, and the menu also carries the shown bot's named conversations.
- **Whole values.** Health and run detail cut no value. From 60 columns a long value wraps under its value column and below 60 columns the label stands above its value. A path that is too wide breaks after a `/`, else after a `-`. A sheet or the help panel that goes on ends on `↓ N more lines`, and the first-run commands wrap.
- **The command menu** says what each command does, such as `start a run now` or `hold its schedule`, and its last row shows the real command of the chosen entry. The list under the input starts three columns in, below the typed words, and in the first column under 40 columns. The chosen entry wears a `→` mark in front of its name, names that start with the typed letters stand first, and a list longer than it shows ends on a quiet count row such as `(1/23)`. The confirm line names the real command too.
- **Key hints.** On the screens that keep the key line, the key that is needed most stands first. That is `Enter`, except `Ctrl+N Answer` where a question waits for its answer, `x Take back` on the page of permissions and wherever `Enter` does nothing. A row too narrow for every hint first drops `↑↓ Move` or `↑↓ Scroll` (a card names its numbers first, such as `1-3 Choose`, and keeps them), then takes each word's short form, then drops keys from the last and gives the longer words back where they fit. The first key and `Esc` never go, and when the two do not fit beside the mode chip the chip goes. Where the row is still too narrow, the first key keeps its words and `Esc` stands without its word. An error on the status line outlasts every hint after the first. Beside the first hint that error is cut with `…` to the room left and dropped under 12 columns.
- **A pane without a text row** draws no `❯`.
- **Expired and withdrawn questions** fold into one line on the page where the newest of them was asked: the fold mark and the counts in the group heading's grey (`N expired questions`, `N withdrawn questions`, or `E expired, W withdrawn` when both are present, and `N expired permissions` or `N withdrawn permissions` when every one is a permission), then the hint in the hint's, such as `/expired shows them`. Opened, the line takes `▾` and the questions follow it as resting cards. A withdrawn card reads `Withdrawn` and its cause in words (`bot removed`, `bot disabled` or `approval changed`), and the key line offers `Esc Close` where one draws, because it takes no answer. The line draws no warning ink, because it asks nothing of the reader.
- **The run-detail sheet** is titled `RUN DETAIL`, then the bot's name and the run's start, with who needs you at the right, as in the steps view. It leads with the diagnosis in the words every run has: `✓ done in 12m`, `× failed after 4m`, `⊘ stopped after 3m`, `? asked for a permission`, `? asked you a question`, `the permission expired` or `the question expired`, with the reason behind it and its consequence under it. Then come the fields the run left: the whole `Answer`, `Local changes kept`, `Tree`, `Branch` and `Delivery sent`. Below a rule stand three sections. `WHAT HAPPENED` has one `✓` or `×` step per line and `WHERE TO LOOK` has `Reason` and `Evidence`. The last, `RUN RECORD`, has the `ID` and a facts line of `Duration`, `Cost` and `Since approval`, the last reading `<done> of <n> runs done` or `no runs yet`. Under the sheet stand the hint ` /ask why for the reason · Ctrl+T shows the steps · Esc goes back`, with `/ask why` only for a failed run, and the input with its `❯` prompt between two rules. A character typed or pasted closes the sheet and lands in the message box of the run's bot.
- **Confirm lines.** A verb and `no questions` chosen in the menu wait on a confirm line under its entries, in the row's ink, until a second `Enter`. In a low window the entries and the blank rows of the head give way to it. Where it still does not fit, the menu says `Make the window taller.` and the key line offers no `Enter Yes` where one draws. `y` does nothing there and `Esc` steps back to the list.
- **Prompts** keep the panel layout: a rule across the panel with the bold title on it, then the content, with dashed `╌` rules around what the bot wants to do and the options under it.
- **Mono** drops every colour and every fill and keeps the glyphs, the rules and the weights, the selected row and active tab in reverse video.

---

## 6. THEME MATCH

| Claude Code theme Orca | Bots TUI dark page |
|---|---|
| Text `#f0f0f0`, secondary lines, hints and the footer in one muted grey `#a1a09f` | `text`, `dim`, `faint` |
| Hairline rules `#3f3f46` | `rule` for the frame rules on the screens that keep them and the composer's two rules |
| Needs-you in pale attention yellow `#fefdc2`, glyph and words | `needs_you` for the `?` mark on a bot's row, the waiting counts and the footer's cue |
| Working blue `#a5d5fe`, done green `#b4fa72`, failed red `#ff8272` | `working`, `done`, `failed_dot` |
| Selected row: a soft `#2a2726` band, name in bold | the selection surface's fill and `row_picked` bold |
| A question's frame and title in light blue `#a5d5fe` | `accent` for a prompt's rule and title, a card's border and a docked panel's top rule |

Where the match is not one to one:

- A conversation draws no header line. Its footer's first line carries the warning, else the read age `Updated 2m ago` from 60 seconds, else the place, with the cue for another bot that waits at the right edge. The screens that keep the header line carry the read age at its right end, unless the key to the next question, a way to take an answer back or a send that failed takes that end.
- The 16-colour tier and mono draw the selected row in reverse video, since they draw no band.

---

## 7. RELATED

- [`../src/style/sheet.rs`](../src/style/sheet.rs) holds both sheets.
- [`../src/style/README.md`](../src/style/README.md) describes the sheet model, tiers and roles.
- [`README.md`](README.md) describes the frame fixtures in this folder.
