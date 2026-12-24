---
title: "Bots TUI dark page: Style Reference"
description: "The dark page of bots-ui as a style reference: every dark ink with its hex, 256-colour index and 16-colour word, the role each element draws in, and the ruled two-column frame, matched to the Orca agent app's dark look."
trigger_phrases:
  - "bots ui design md"
  - "bots tui dark theme tokens"
  - "bots ui claude code dark match"
version: 1.3.0.0
---

# Bots TUI dark page: Style Reference

> A ruled terminal page in the Orca agent app's dark look: near-white words on the terminal's own black, quiet grey rules, one box for the open question, and Claude orange for what waits on you.

**Theme:** dark

---

## 1. OVERVIEW

The dark page draws near-white `#f0f0f0` text on the terminal's own background and frames the screen with rules. The one box is the open question from 80 columns. Two full-width `#3f3f46` rules hold the body between the calm header line and the footer, and a `│` in the same grey parts the grouped bots panel from the page while the two stand side by side. The page carries the open-bot tabs above its timeline: the schedule line on top, the bot's turns, run events and question cards below, and the composer at the foot. Colour is rationed: Claude orange `#d77757` marks what waits on your answer, its glyph and its words alike; yellow `#facc15` marks a run at work, emerald `#10b981` a finished one and a red `×` `#ef4444` a failed one. Secondary words take `#acacac` and times, meta and footer words the fainter `#8f8f8f`. The picked row stands on a soft `#2a2726` band with its name in bold and no mark in front of it, and only in the zone that holds the keys. No ink draws in the terminal's cyan or magenta, so nothing drifts toward purple.

This document covers the one sheet: `SHEET` in [`../src/style/sheet.rs`](../src/style/sheet.rs), which the system, dark and mono themes draw from.

The [`design_md`](../tests/design_md.rs) test reads the token table in section 2 and fails, naming the drifting ink, when a dark ink in `sheet.rs` and its row here disagree on hex, 256 index or 16-colour word, or when either side adds or drops an ink. Change both together.

---

## 2. TOKENS: COLORS

Each row is one ink of the dark sheet. **Ink** is the field name in `Inks`. **Hex** is the truecolor value, **256** the index in the 256-colour table and **16** the terminal colour word the 16-colour tier draws. `default` means the terminal's own colour at every tier. The values follow the operator's Claude Code theme Orca, one named ink per meaning; the 256 index and the 16 word are the nearest entries to each value.

| Name | Ink | Hex | 256 | 16 | Role |
|---|---|---|---|---|---|
| Text | `text` | `#f0f0f0` | 255 | DEFAULT | Body text, titles, the brand and the operator's words |
| Secondary | `dim` | `#a1a09f` | 247 | DARK_GRAY | Unfocused pane titles, group headings, footer keys |
| Frame Blue | `accent` | `#a5d5fe` | 153 | BLUE | A link, the new-items divider, a prompt's rule and title, the input's frame |
| Warning Amber | `stale` | `#eab308` | 178 | YELLOW | A stale reading, and a danger or a hidden part on a card |
| Error Red | `error` | `#ff8272` | 209 | RED | Error ink, refused sends and removed lines |
| Attention Yellow | `needs_you` | `#fefdc2` | 229 | YELLOW | What waits on your answer, glyph and words |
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
| Rule | `rule` | `#3f3f46` | 238 | DARK_GRAY | The screen rules, the column rule, the list and detail rule, the composer's rules |
| Dash | `dash` | `#3f3f46` | 238 | DARK_GRAY | The dashed `╌` rules inside a prompt |
| Message Band | `band` | `#221f1e` | 234 | DEFAULT | The band behind the operator's own chat line |
| Faint | `faint` | `#a1a09f` | 247 | DARK_GRAY | Times, row meta, footer words, the read age |
| Failed Dot | `failed_dot` | `#ff8272` | 209 | RED | The dot in front of a failed run |
| Hover | `hover` | `#211e1d` | 234 | DEFAULT | The faint fill behind inline code |
| Question Band | `question_band` | `#3a2a24` | 236 | DEFAULT | The band behind the ANSWER mode chip |
| Card Surface | `card_surface` | `#211e1d` | 234 | DEFAULT | The surface a decision card draws on |
| Error Surface | `error_surface` | `#221a1a` | 234 | DEFAULT | The surface an error outcome block draws on |
| Button | `button` | `#332f2d` | 236 | DEFAULT | The fill behind a button at rest |
| Button Lit | `button_lit` | `#4a4441` | 239 | DEFAULT | The fill behind the chosen button and the one under the pointer |
| Thought | `thought` | `#a1a09f` | 247 | DARK_GRAY | The words of a bot's thought |
| Box Text | `box_text` | `#acacac` | 251 | DEFAULT | What a tool printed and the counts, on the ground of its box |
| Box Error | `box_error` | `#ff8272` | 209 | RED | A failure, its mark and a removed line, on the ground of a box |
| Box Running | `box_running` | `#34383a` | 237 | DEFAULT | The ground of a tool that runs |
| Box Done | `box_done` | `#254131` | 22 | DEFAULT | The ground of a tool that worked |
| Box Failed | `box_failed` | `#5b282a` | 52 | DEFAULT | The ground of a tool that failed, was refused or never ended |

The selection band is a surface, not an ink: the picked row stands on `#2a2726` (256 index 235) across the pane. The 16-colour tier draws in the reader's own palette, so it holds no band: what waits on you falls back to YELLOW, a failure to RED, and the picked row draws in reverse video.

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
| Brand on the header line | `app_title` | `text` | bold |
| Age of the screen's numbers at the header's right edge | `row_meta` | `faint` | regular, `Updated 2m ago` from 60 seconds |
| Waiting count on the header line | `mark_needs_you` | `needs_you` | regular, `1 needs you` or `<n> need you` |
| Failed count and unread questions on the header line | `flag_failed` | `error` | regular, `<n> failed` and `Questions not read` |
| Header warning flag | `flag_failed`, `flag_stale` | `error`, `stale` | regular, `status failed` or the stale age, drawn in place of the screen's age |
| Waits in other identities | `mark_needs_you` | `needs_you` | regular, `<n> waiting elsewhere`, drawn in place of the screen's age |
| Screen, column and list and detail rules | `pane_rule`, `pane_rule_focus`, `divider` | `rule` | regular |
| Pane title | `pane_title`, `pane_title_focus` | `dim`, `text` while focused | regular, bold while focused, on its own row |
| Group heading | `group_heading` | `dim` | regular |
| Expired questions' group line on the page | `group_heading`, then `hint` for the command | `dim` | regular, `▸` folded and `▾` open |
| Row | `row` | `text` | regular |
| Row facts and times | `row_meta` | `faint` | regular |
| Selected row | `row_selected`, `row_picked` | the row's own ink on the selection band | bold name, `❯` in front of the shown bot's row. A step in a box keeps its own ground. Reverse video at 16 colours and mono |
| Second line of a bot row | `tile`, `row_meta` | `dim`, `faint` | regular, the age or `NO QUESTIONS` in front of the words. Only on a bot with news |
| A bot with a permission for every question | `flag_bypass` | `text` | bold `NO QUESTIONS` in the age's place |
| Question page title and rules | `panel_rule` | `accent` | bold, as on the card. The count in the header carries the orange |
| A bot's thinking | `thought`, `divider` for the bar | `thought`, the bar in `rule` | italic, `✻` in front. Below 24 rows the steps view draws `│` before each row |
| A tool's box | `box_running`, `box_done`, `box_failed` | the row's own ink on the ground of its state | the ground fills the row from edge to edge. None at 16 colours, in mono and in an ASCII frame, where the mark of the step says its state |
| What a tool printed | `box_text` | `box_text` | regular |
| The mark and the fact of a failure and a removed line, in a box | `box_error` | `box_error` | regular |
| The picked step in a box | `turn_head` | `text` on the ground of its state | the whole first row in bold with its clock time in reverse video, or its verb where a narrow row has no time |
| A changed word of an edit | `word_changed` | the line's own ink | reverse video, where one line took the place of one line |
| Needs-you mark | `mark_needs_you` | `needs_you` | `?`, bold at 16 colours |
| Working mark | `mark_working` | `working` | regular |
| Done mark | `mark_done` | `done` | regular |
| Scheduled, stopped, recurring marks | `mark_scheduled`, `mark_stopped`, `mark_recurring` | `faint` inks | regular |
| Failed mark | `mark_failed` | `failed_dot` | `×` |
| Footer key | `footer_key` | `dim` | regular |
| Footer words | `footer` | `faint` | regular |
| Hint | `hint` | `dim` | regular |
| Composer rules | `composer_frame`, `composer_rule` | `rule`, `dim` | regular |
| Operator's turn words | `turn_text`, `turn_band` | `text` on `band` | regular |
| Inline code | `md_code` | `code` on `hover` | regular |
| Code keyword | `code_keyword` | `keyword` | bold |
| Prompt rule and title | `panel_rule` | `accent` | bold |
| Prompt dashed rule | `panel_dash` | `dash` | regular |
| Stale flag | `flag_stale` | `stale` | regular |
| A danger or a hidden part on a card | `flag_stale` | `stale` | regular |
| Failed flag and failed count | `flag_failed` | `error` | regular |

Orange marks only what waits for you and yellow only a run at work.

---

## 5. STRUCTURE

The dark sheet sets `structure: Structure::Ruled`. The rules below follow from it.

- **One box.** The open question is a box from 80 columns. No pane draws a corner or a side.
- **Three bands.** The header line takes the first row, the status bar the last row and the body the rows between. A full-width rule sits under the header line and another over the footer; they are the only full-width rules on the page.
- **Two columns from 60 columns.** From 60 columns the bots panel stands at the left of the body, three tenths of the terminal's width between 25 and 40 columns including its right-hand rule, and a `│` parts it from the page beside it with one blank column after the rule. There is no third column.
- **One view below 60 columns.** Nothing stacks on a narrow terminal. The bots list or the page fills the whole body and the zone that holds the keys decides which one. With at least one bot the screen opens on the list. Words typed before the bots were read keep the page. With no bot the page is drawn at every width. `Tab` switches, `Enter` on a bot opens its page and `Esc` on the page goes back to the list. The list takes a title row of its own only while a filter is on or the bots read failed. Message text starts two columns in, where a wider frame starts it seven columns in, under the speaker's name.
- **Pane titles as rows.** From 24 rows a pane's title stands on its own row under the screen rule, the focused pane's in the text ink and bold and the others in the secondary grey. A rule in the pane rule's ink runs under the title row. Side by side it crosses the whole body and meets the column rule at `┼`, so the two panes read as one page under one rule. Beside a sheet or a menu that covers the page the rule stops at the junction, and the first-run page, which names itself on its own first line, draws no title rule. A shorter frame keeps every row for content and sets the title on the rule.
- **The header line** reads `BOTS` at its left edge, then names what needs you, `1 needs you` or `2 need you` in the needs-you ink (`Questions not read` in place of that count while the first read of the questions failed), then `1 failed` for the failed bots, then the warnings (`status failed`, `stale <age>` or `listener down: <channel>`) and from 60 columns the count of waits in other identities. Below 40 columns only the first count stands, and a row too narrow for the brand and the first of those words drops the brand. The right edge holds `Ctrl+N Next question` while a question waits that is not the open one, short `Ctrl+N Next`, then `Ctrl+N`. For ten seconds after an answer while another bot is shown it holds `Ctrl+X Take back <bot>` with the seconds left in its place, and below 60 columns `1 failed` gives way for that time. After a take back it says `Taken back` for ten seconds where the reopened question fills the window. A send that failed after its card was left puts `Not sent: <bot>` there in the error ink until that card is opened. Otherwise it carries the read age of the screen's numbers, `Updated 2m ago`, from 60 seconds and from 60 columns, else nothing. `Tab List` and `Tab Page` stand in the footer only and the footer shows no read age. The list counts its bots after `BOTS` only where the row has room and not below 60 columns, where the list stands alone.
- **The bots panel** lists every bot once, under the heading of its most urgent group: Needs you, Elsewhere, Failed and Working always stand open. Scheduled, Done and Idle stand open while the whole list fits or while they hold the shown bot, and else fold to a `▸` heading with a count. A bot with news takes two lines and a bot without news takes one. The first holds the group's glyph and the name alone, and a name too long for it is cut in the middle so its ending stays. The second opens with the age of the news, or `NO QUESTIONS` in its place. A waiting bot then shows the sentence its question asks with. A working bot shows its age and the step it is on, such as `Run npm test`, `Last: ` in front of a step that ended, or `No new step for 6m` once five minutes brought no new one. It never shows the bot's output. While the first read of the questions failed, a bot with an open question in the status read stands under `MAY NEED YOU` with the line `Open question, text not read`. `e Edit` and `p Pause` stand in the footer of this list.
- **The selection** of the picked row is the `#2a2726` band across the pane with the name in bold. In the bots panel it marks the shown bot with a `❯` in front of its row, also while the page holds the keys. The 16-colour tier and mono draw the selected row in reverse video instead, because no band can draw there. An ASCII frame draws `>` for the `❯`.
- **The open-bot tabs** stand on the page's first row above the conversation, one tab per open bot in the order the bots were opened. Each tab carries only its state glyph, the bot's shown name and a `×` close mark; the active tab draws in reverse video in every tier, and the other tabs draw muted with their glyph in the group's ink. A narrow page draws whole tabs in a window around the active one and counts the hidden tabs at the ends with `‹N` and `N›`; only a lone tab too wide for the page cuts its name with an ellipsis. `Ctrl+Left` and `Ctrl+Right` switch tabs and wrap, `Ctrl+W` closes the active tab outside text entry, and a click on a tab shows that bot while a click on its close mark closes it. Opening a bot that already has a tab focuses its tab instead of adding another; tabs are session-local and do not survive a restart.
- **The bot page** is one timeline newest at the bottom under the tabs. Its schedule line sits on top and holds the schedule alone, then the operator's messages, the bot's replies, run events and open questions in time order. The day lines stay: `Today` or the date stands above the first row of each day. Below 60 columns the schedule line is hidden, so the talk keeps that row. It is hidden too while a question card holds the keys. The operator's turn opens on its time and `You`, with the words below on the `#373737` band across the pane's text width, and a plain reply opens on no mark. One that begins `needs you: ` or `failed: ` opens on its state mark. The shown bot's current open question is pinned once as a numbered question card at the bottom of the conversation above the composer, filtered out of the timeline above. It opens by itself while the page holds the keys, the message box is empty and nothing covers the page. Nothing is chosen until a number, an arrow or a click picks an answer, and a second step sends it. A card that opened by itself takes no number in its first second without a key, its arrows choose nothing and a letter or a paste goes to the message box. On a card the operator opened, any letter that is no shortcut starts a typed answer. The card stands on the `#211e1d` card surface and is at most 64 columns wide, so a wide pane keeps it at reading width and a narrower pane draws it at its own width.
- **The open question** keeps its answers and its last line in place and only the question scrolls. Its title is `PERMISSION`, `QUESTION`, `MEMORY`, `SKILL`, `TEST`, `FAILED`, `STOPPED` or `WARNING`, in `panel_rule` like its rules. The last line says what happens next and names no key, since keys stand in the footer only: `Esc Later` there, or `Esc Close` on a card that takes no answer, under the `ANSWER` chip at every step. While part of the question was not drawn yet its area ends on `↓ N more lines`, the footer reads `Enter Read on` and no yes can be chosen. `Ctrl+O` opens the evidence of the open question. Where rows are short each answer that is not chosen is cut to one line and the chosen one is shown whole.
- **The question page.** Below 80 columns, and on a wider frame too short for the card, the open question fills the whole body and hides the list. From top to bottom it draws the title rule, who wants what with the deadline, the question, what the bot wants to do between two dashed rules, the answers, a rule and the last line, over the footer. Below 40 columns the deadline stands above the name, and only when both do not fit in one row.
- **The composer** stands at the foot of the page under one plain rule. The screen's own rule over the footer closes it. The rule carries no bot name, since the tab and the placeholder show it, and keeps the hidden-row counts and the stash mark when one stands. The input row holds only `❯` and the draft, opening in the page's own text column, and a wrapped draft's later rows start two columns in, under the first row's text. The placeholder reads `Message <bot>`, or `Answer <bot>` while a question of that bot waits. The footer's mode chip still names the mode. A draft that is kept while nobody types stays on its row in the hint ink, so a letter joins words that are in view. While the shown bot's question card holds the keys the page draws no message box.
- **The run at work in the talk.** A run that works has one row on the page: its time, the yellow mark, `working 3m`, the step count from 54 cells of page beside the list and `Ctrl+T Steps` at the right edge. Under it stand its newest steps, and the newest thought is always one of them. From 24 rows as many steps stand there as fit. The newest thought is whole while the window has room, else its end stands under a count such as `12 earlier lines`. A row under the head counts the steps that find no room and says how many of them failed, such as `6 steps not shown, 1 failed`. A click on it opens the steps view there. A thought draws in italics after `✻` with no title, and a click folds it to `Thinking...` or opens it again. A tool stands in a box, and a blank row parts it from the next step. Below 24 rows, and while a question card holds the page, there is no box: four steps stand there from 54 cells of page beside the list and three on a narrower page, a thought opens on `Think`, spoken words on `Says` and a tool on its verb, each on one row. The steps leave when the run ends and its one row says how it ended. The question to stop the run takes the place of that row, or the last row of the talk while the talk has no such row.
- **The steps view** opens with `Ctrl+T` and draws one run, oldest step first. Typing `steps` in the menu also lists the older runs of the page, such as `steps 2h ago`. From top to bottom stand the title, a rule, the steps, a rule, the status line and the footer. The title and the chip say `LIVE` while the run works and `STEPS` once it is over. A step opens on its mark, its verb and its title, with its fact at the right edge: an exit code, a time, `+12 -3` or a line count. From 24 rows a tool stands in a box whose ground runs to the right edge: `box_running` while it works, `box_done` once it worked and `box_failed` when it failed, was refused or never ended. From 36 rows a blank row opens and closes the box, and from 48 rows one also stands over the output and over the time of a folded box. Folded, the box holds the last five rows of the output, long lines wrapped, under the count of the earlier lines and ends on `Took 3.1s`, or on `Elapsed 4s` while a command that printed something still works, or it holds the first rows of an edit with the lines around each change. Such a line opens on its sign and then its number, as in Pi. In a line replaced by one line the changed words are inverted. Below 24 rows a folded tool has no box and shows the last line of a command or the first changed lines of an edit. A folded thought shows its first rows. An open step shows everything that was kept. At 16 colours, under mono and in an ASCII frame no ground draws, so the mark alone tells the state. Its blank edge rows go there too. In the steps view the ground also covers the margin column on both sides. The picked box keeps the ground of its state, so its first row turns bold and its clock time stands in reverse video, or its verb where the row has no time. A thought draws in italics under `Thinking`, below 24 rows with `│` before each row. The status line says how long the run works, how many steps it took and whether the view follows the newest one. A held view names the picked step, how many came since and `End Newest` in their place. The find line and the question to stop the run each take that same row.

| Width | What the steps view draws |
|---|---|
| from 100 columns | The header line and the bots panel stay. The view takes the page beside them, with the runtime and the run's time in its title |
| 80 to 99 | The whole window, with the same title. From 24 rows and two bots a line under it names the other bots |
| 60 to 79 | The same without the runtime and the time in the title. Each step still opens on its clock time |
| below 60 | The whole window without clock times and without the line of bots. A path shows its file name alone |

- **An open question goes first.** It closes the steps view, and the view names who needs you once: in the header line from 100 columns, else in its title or on its status line.
- **Sheets.** The health page and the settings share one sheet in the place of the page, under its tabs: the bold title (`Health` or `Settings`), then a heading row per block with its rows under it, paged by its own rows. It covers the composer. Below 60 columns it takes the window between the header line and the key line. One run's detail opens as the full-screen RUN DETAIL sheet described below. Health and settings open from the command menu as overlays, and the menu also carries the shown bot's named conversations.
- **Whole values.** Health and run detail cut no value. From 60 columns a long value wraps under its value column and below 60 columns the label stands above its value. A path that is too wide breaks after a `/`, else after a `-`. A sheet or the help panel that goes on ends on `↓ N more lines`, and the first-run commands wrap.
- **The command menu** says what each command does, such as `start a run now` or `hold its schedule`, and its last row shows the real command of the chosen entry. The confirm line names the real command too.
- **Key hints.** The key that is needed most stands first. That is `Enter`, except `Ctrl+N Answer` where a question waits for its answer, `x Take back` on the page of permissions and wherever `Enter` does nothing. A row too narrow for every hint first drops `↑↓ Move` or `↑↓ Scroll` (`↑↓ Choose` stays on a card), then takes each word's short form, then drops keys from the last and gives the longer words back where they fit. The first key and `Esc` never go and keep a word, and when the two do not fit beside the mode chip the chip goes. Below 28 columns a chosen row 2 leaves `Esc` without its word. An error on the status line outlasts every hint after the first. Beside the first hint that error is cut with `…` to the room left and dropped under 12 columns.
- **A pane without a text row** draws no `❯`.
- **Expired and withdrawn questions** fold into one line on the page where the newest of them was asked: the fold mark and the counts in the group heading's grey (`N expired questions`, `N withdrawn questions`, or `E expired, W withdrawn` when both are present), then the hint in the hint's. Opened, the line takes `▾` and the questions follow it as resting cards. A withdrawn card reads `Withdrawn` and its cause in words (`bot removed`, `bot disabled` or `approval changed`), and its footer offers `Esc Close` because it takes no answer. The line draws no warning ink, because it asks nothing of the reader.
- **The run-detail sheet** is titled `RUN DETAIL`, then the bot's name and the run's start, with who needs you at the right, as in the steps view. It leads with the diagnosis in the words every run has: `✓ done in 12m`, `× failed after 4m`, `⊘ stopped after 3m` or `? asked you a question`, with the reason behind it and its consequence under it. Then come the fields the run left: the whole `Answer`, `Local changes kept`, `Tree`, `Branch` and `Delivery sent`. Below a rule stand three sections. `WHAT HAPPENED` has one `✓` or `×` step per line and `WHERE TO LOOK` has `Reason` and `Evidence`. The last, `RUN RECORD`, has the `ID` and a facts line of `Duration`, `Cost` and `Since approval`, the last reading `<done> of <n> runs done` or `no runs yet`.
- **Confirm lines.** A verb and `no questions` chosen in the menu wait on a confirm line under its entries, in the row's ink, until a second `Enter`. In a low window the entries and the blank rows of the head give way to it. Where it still does not fit, the menu says `Make the window taller.` and the footer offers no `Enter Yes`. `y` does nothing there and `Esc` steps back to the list.
- **Prompts** keep the panel layout: a rule across the panel with the bold title on it, then the content, with dashed `╌` rules around what the bot wants to do and the options under it.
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

- The header line's right end carries `Updated 2m ago` from 60 seconds, unless the key to the next question, a way to take an answer back or a send that failed takes that end. The footer holds no read age and stays free for keys and news.
- The 16-colour tier and mono draw the selected row in reverse video, since they draw no band.

---

## 7. RELATED

- [`../src/style/sheet.rs`](../src/style/sheet.rs) holds both sheets.
- [`../src/style/README.md`](../src/style/README.md) describes the sheet model, tiers and roles.
- [`README.md`](README.md) describes the frame fixtures in this folder.
