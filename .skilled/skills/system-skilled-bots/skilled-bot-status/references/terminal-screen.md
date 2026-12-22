---
title: "Bots Terminal Screen"
description: "How the bots ui one screen binds its keys, draws its glyphs, fills its panel and page, reads its payloads, runs its threads and refuses a terminal below its size floor."
trigger_phrases:
  - "bots ui screen"
  - "terminal screen keys"
  - "bots ui glyphs"
  - "terminal screen panes"
  - "bots ui payloads"
importance_tier: normal
contextType: reference
version: 2.0.6.0
---

# Bots Terminal Screen

`bots ui` draws the bots runtime as one screen, one frame at a time. Open it when a key does nothing, a glyph reads wrong or a pane shows a state nobody named.

---

## 1. OVERVIEW

### Purpose

Describe the screen as it draws today, so a maintainer can change one part without breaking another and an operator can tell a dead key from a slow read.

### When to Use

- A key press does nothing and you need the context that binds it.
- A pane shows a state you cannot name.
- A payload changed and you need the fields the screen actually reads.
- A read hangs, a send outlives the screen or a quit behaves oddly.

### Core Principle

One key table feeds the status bar's keys, one payload feeds each pane and the draw thread starts no process.

### Boundaries

- **In scope**: the `bots ui` screen as the crate in `.skilled/skills/system-skilled-bots/runtime/bots-tui` draws it today: the grouped bots panel, the open-bot tabs, the bot page timeline and question card, the keys, glyphs, payloads, threads and size floor.
- **Out of scope**: what the verbs themselves do, which the status, run and create modes own, plus the frame fixtures under `design/` that the frame tests read.

### Key Sources

- `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/` - the key table, the eleven contexts and the menu entries.
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/` - the style sheet, its three colour tiers, its surface pairs, the glyph table and the ASCII stand-ins.
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs` - the terminal guard and the synchronized-output bracket.
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/text/` - the sanitiser and the age formatters.
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/` - the three bands, the body split, the pane geometry and the docked panels.
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/` - the shell's draw order, the bots panel and the bot page.
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/` - the visual parts, the tab row among them.
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/` and `update/` - the reducer, the context stack, the open tabs and the answer path.
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/data.rs` and `src/cli/` - the workers and the calls they run.
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs` - the payload types and the timestamp parser.
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/fixtures/payloads/` - the sample payloads the frame tests draw.

---

## 2. KEY BINDINGS

A key that is not in a table below is not bound. The label column is part of the binding rather than a caption added later, and many bound keys draw only in the help panel while the footer shows the keys of the current mode.

### The Eleven Contexts

| Context | Where it is | What it binds |
|---------|-------------|---------------|
| `main` | The one screen at rest | Focus, bot and tab movement, the command menu, help, refresh, health, edit, pause, redraw, suspend and quit |
| `panel` | The bots panel holding the keys | Up, Down, Enter and Tab |
| `page` | The shown bot's page holding the keys at rest | Tab and Esc back to the panel, scroll, page, jump, search, viewer, typing, title, details and highlight |
| `card` | The open question answering | Up, Down, PgUp, PgDn, digits, `y`, `n`, `Enter`, `Esc`, `Tab`, `Ctrl+C` and any letter to type |
| `overlay` | The decision or choice prompt | The same answer flow while a prompt is docked |
| `palette` | The command menu | Typing to filter, Backspace, Up, Down, Enter, Esc, `y` on the confirm line and the exit keys |
| `help` | The key help panel | Up, Down, PgUp, PgDn, `?`, Esc and the exit keys |
| `health` | The health page | Up, Down, PgUp, PgDn, Esc, `Alt+S` and the exit keys |
| `composer` | The message box while typing | Typing, editing, history, stash, file list, editor, send, queue, search, viewer and the way out |
| `detail` | The conversation's fields docked under the page | `d` and `Esc` close, plus redraw, suspend and quit |
| `too-small` | Below 24 columns or 8 rows | `Ctrl+D` only |

The reducer resolves a key against a stack of contexts, front first: the too-small screen alone, or the overlay, palette, help, health, detail and card panels when one is open, or `panel`/`page` over `main`, with `composer` replacing the resting contexts while typing. A context is exclusive, so while an overlay is open no `main` key is bound. That is what keeps one key from meaning two things.

A key with no binding does nothing. It never denies and never approves, so a mistyped key cannot answer an item. `Delete`, `q` and `Ctrl+Tab` are unbound, and the mouse is unbound under `--no-mouse`.

A bracketed paste is one message and never a key. On the question card it is appended to the typed answer with each break as one space, and in the message box it is appended to the draft keeping its line feeds. A paste of more than ten lines lands as one chip, `[pasted N lines]`, and the send replaces the chip with the whole paste. The chip is one unit, and its paste is kept while the draft, the stash or the put-back text holds it. Everywhere else a paste does nothing, so a pasted `y` cannot approve.

### The Shell, Panel and Page Keys

| Key | Context | Action | Footer label |
|-----|---------|--------|--------------|
| `Tab` | panel | Give the keys to the page | `Tab page` |
| `Tab`, `Esc` | page | Give the keys back to the panel, which below 60 columns shows the list | `Tab bots`, `Tab List` below 60 columns |
| `Up`, `Down` | panel | Show the bot above or below in the panel's order | `↑↓ bot` |
| `Enter` | panel | Open the shown bot's tab and page and give the page the keys. Below 60 columns the page takes the place of the list | `Enter Open` |
| `Up`, `Down` | page | Scroll the timeline one line, opening the window at rest on its last line first | `↑↓ scroll` |
| `PgUp`, `PgDn` | page | Scroll one window keeping one line in view | `PgUp/PgDn page` |
| `Home`, `End` | page | Jump to the first entry or the newest and follow it again | `Home End jump` |
| `Enter` | page | Start typing a message | `Enter type` |
| `Ctrl+Left`, `Ctrl+Right` | panel, page, composer when two or more tabs are open | Switch to the previous or next open-bot tab, wrapping | `Ctrl+←→ tabs` |
| `Ctrl+W` | panel, page, card when a tab is open | Close the active bot tab; while typing it deletes the word before the caret | `Ctrl+W close` |
| `Alt+N` | main, panel, page, composer, card | Open the next waiting question as a card on its bot's page, oldest first, focusing that bot's tab | `Alt+N next waiting` |
| `Alt+J`, `Alt+K` | main, panel, page, composer | Show the next or previous bot in the panel's order, wrapping | `Alt+J/K bots` |
| `Alt+S` | main, panel, page, composer | Open the health page | `Alt+S health` |
| `Alt+H` | page | Turn code colouring in replies off or back on | `Alt+H highlight` |
| `a` | main, panel, page, a failed run in reach | Open the composer on that bot with `Run <run id> failed: <reason>. What went wrong?`, sending nothing until `Enter` | `a ask` |
| `e` | panel, page, a bot shown | Open the shown bot's `BOT.md` in `VISUAL`, else `EDITOR` | `e edit` |
| `p` | panel, page, a bot shown | Pause or resume the shown bot after the menu's confirm line | `p pause` |
| `/` | main | Open the command menu | `/ commands` |
| `Ctrl+P` | main and most panels | Open the command menu; from an open panel it closes that panel first | `Ctrl+P commands` |
| `?` | main, panel, page | Open the key help panel | `? help` |
| `r` | main | Read every surface again now | `r refresh` |
| `d` | page | Open the conversation's fields under the transcript; `d` or `Esc` closes them | `d detail` |
| `t` | page, a bot chosen | Open the rename prompt for the conversation on screen | `t title` |
| `Ctrl+C`, `Ctrl+D` | main and panels | Exit on a second press, the first drawing the exit hint | `Ctrl+D exit` |
| `Ctrl+L` | everywhere but too-small | Repaint the whole screen, changing no state | `Ctrl+L redraw` |
| `Ctrl+Z` | main and panels | Suspend the screen to the shell | `Ctrl+Z suspend` |

### The Card and Prompt Keys

| Key | Context | Action | Footer label |
|-----|---------|--------|--------------|
| `Up`, `Down` | card, overlay | Move the cursor one reply | `↑↓ move` |
| `1` to `9` | card | Pick the reply at that position and move it into the `REVIEW` step | `1-9 pick` |
| `1` to `9` | overlay, docked answer panel | Pick the reply at that position and send it, or open the grant's confirm line | `1-9 pick` |
| `y` | card, no options | Pick the approve reply into the `REVIEW` step | `y approve once` |
| `y` | overlay, no options | Approve once from the docked answer panel | `y approve once` |
| `n` | card | Pick the deny reply into the `REVIEW` step | `n deny` |
| `n` | overlay | Deny from the docked answer panel | `n deny` |
| `t` | overlay | Start a typed answer from the docked answer panel | `t type` |
| any letter but a shortcut | card | Start a typed answer with that letter | `Type to answer` |
| `PgUp`, `PgDn` | card | Scroll a long question while the answers stay | none |
| `Enter` | card, words unread | Show the next part of the question or of a long answer, sending nothing | `Enter Read on` |
| `Enter` | card, reply under the cursor | Move the reply under the cursor into the `REVIEW` step, while a fresh card with no cursor sends nothing and names no `Enter` | `Enter arm` |
| `Enter` | card, `REVIEW` step | Send the reviewed reply once the whole question was drawn and the reply is on the screen | `Enter Send <action>` |
| `Enter` | card typing | Move the typed answer into the `REVIEW` step | `Enter Review answer` |
| `Esc` | card, `REVIEW` step | Take the pick back and change the answer | `Esc Change answer` |
| `Esc` | card typing | Leave the typed answer for the reply list, keeping the words | `Esc replies` |
| `Esc` | card, unarmed | Close the card | `Esc close` |
| `Esc` | overlay, unarmed | Close the docked answer panel | `Esc close` |
| `Esc` | overlay, confirm line | Go back to the list, writing nothing | `Esc back` |
| `Enter` | overlay, reply under the cursor | Pick and send the highlighted reply | `Enter pick` |
| `Enter` | overlay, confirm line | Send the standing grant while the confirm line draws whole | `Enter confirm` |
| `Enter` | overlay, typing | Send the typed answer | `Enter send` |
| `y` | palette, confirm line | Run the verb or grant revoke the confirm line names | `y run` |
| any printable character | card typing, overlay typing | Append it to the typed answer | `type answer` |
| `Backspace` | card typing, overlay typing | Delete the last character | `Bksp delete` |
| `Tab` | card | Take back anything armed and give the keys to the panel | `Tab bots` / `Tab Back to bots`, `Tab List` below 60 columns |
| `Ctrl+C` | card, overlay | Close the prompt and write nothing | `Ctrl+C close` |

On the card, picking an answer moves it into the `REVIEW` step: the card draws `REVIEW   <answer> for <bot>. Nothing sent yet.` with `Enter` on the left to send the reviewed reply and `Esc` on the right to change the answer. A fresh card rests its cursor on no reply, so two `Enter` presses on it send nothing. On a question with no listed replies, a letter typed after `y` or `n` turns both into the start of a typed answer, and so does a number with no reply after its digits. Where the words are sent from the message box, `Esc` reads `Esc Back to message`. The docked answer panel keeps `y` and `n` as direct answers and also takes the numbered replies, the typed answer and the grant's confirm line.

### The Composer Keys

| Key | Action | Footer label |
|-----|--------|--------------|
| any printable character | Add it to the message | `type message` |
| `@` at a word start | Open the alias, id and file list; `Enter` inserts the highlight and sends nothing, `Esc` closes | `@ file` |
| `Enter` | Send the message. While a send is out, queue one line behind it. While the shown bot's question is open the words answer it | `Enter Send` / `Enter Queue` |
| `Ctrl+J`, `Shift+Enter`, `Alt+Enter`, `\` then `Enter` | Add a line feed | `Ctrl+J new line` |
| `Up`, `Down` | Move the caret between draft rows, or recall a sent line at the first or last row | `↑↓ history` |
| `Ctrl+F`, `Ctrl+O` | Search the transcript, or open the read-only transcript viewer | `Ctrl+F search`, `Ctrl+O transcript` |
| `Ctrl+R` | Search the sent history newest first | `Ctrl+R search history` |
| `Left`, `Right`, `Home`, `End`, `Ctrl+A`, `Ctrl+E` | Move the caret one character or to the line ends | `←→ Home End move` |
| `Ctrl+W`, `Ctrl+K`, `Ctrl+Y` | Delete the word before the caret or to the end of the line, and put the killed text back | `Ctrl+W delete word`, `Ctrl+K delete to end`, `Ctrl+Y put back` |
| `Alt+B`, `Alt+F`, `Alt+D` | Move one word back or forward, or delete the next word where the terminal sends Option as Meta | `Alt+B/F word`, `Alt+D delete next word` |
| `Ctrl+U` | Clear the draft and keep it as the newest history line | `Ctrl+U clear` |
| `Ctrl+G` | Open the draft in `VISUAL`, else `EDITOR` on an owner-only temp file | `Ctrl+G editor` |
| `Ctrl+S` | Set the draft aside, bring it back or swap it | `Ctrl+S stash` |
| `Backspace` | Delete the character before the caret, or the whole paste chip | `Bksp delete` |
| `?` on an empty draft | Open the key help panel | `? every key` |
| `Esc` or `Ctrl+C` | Leave typing and keep the draft; while a send is out, `Esc` stops it and ends its run | `Esc leave` / `Esc stop` |
| `Tab` | Leave typing, keeping the draft, and give the keys to the panel | `Tab Bots`, `Tab List` below 60 columns |

### The Palette, Help and Health Keys

The command menu filters its entries on every printable character, deletes with `Backspace`, moves with `Up` and `Down` and runs the highlighted entry on `Enter`. A verb entry (`run`, `stop`, `pause`, `resume`, `enable`, `disable`) waits on a confirm line until `Enter` or `y`; `Esc` closes the menu. Each verb entry says in words what it does, such as `hold its schedule`, its confirm line names the command and the last row of the menu shows the real command of the chosen entry. A run entry reads by its age and how it ended. The menu lists the keys of the context it was opened from, one `answer` entry per waiting item oldest first, the shown bot's named conversations as `<name>: <title>`, the health and settings overlays, and the print command.

The help panel and the health page scroll with `Up`, `Down`, `PgUp` and `PgDn` and say `↓ <n> more lines · PgDn` while more is below. `?`, `Esc` or `Ctrl+C` closes the help panel, and `Alt+S`, `Esc` or `Ctrl+C` closes the health page.

### The Footer

The status bar opens with a mode chip, `WRITE`, `REVIEW`, `BOTS` or `RUN`, padded by one blank on each side. `WRITE` means the page or the composer holds the keys, `BOTS` the bots panel, `REVIEW` a question card or docked answer panel, and `RUN` a run detail sheet. The chip is bold, drawn on a band where a band draws and in reverse video where none does, and `REVIEW` uses the question band. To the right of the chip the bar draws at most five keys for that mode, four blanks apart, with the mode's first key in bold primary ink and every later key and every words label in the secondary ink. The first label names the mode's main action, such as `Enter Send to <bot>` while typing, `Enter Open` in the panel, `Enter Send approval once` in review or `Esc Back to <bot>` in the run detail sheet. The rest follow in the mode's own order. A row too narrow for the keys shortens them before it drops one, from the last to the first, such as `Enter Send` for `Enter Send approval once` and `↑↓ Move` for `Up/Down Move`. What still does not fit drops from the last, and the first key stays. Keys the table still binds but the footer no longer names, among them `n` deny and `Ctrl+D` exit, stay live and appear in the help panel. When the status line needs room it is measured first and keeps it before every key but the first. A status too wide to stand beside the chip and that key is cut with `…` to the room that key leaves. It is dropped where that room is under 12 columns. Only the exit hint may take the place of the first key. At its right end the bar says one thing per frame: the exit hint, a toast, the first line of a failure with its re-run command, the warning the header line could not hold, a run that just finished, or the read age the header line gave up, and nothing when none of those applies.

---

## 3. GLYPHS AND COLOUR

A glyph is shorthand for a state and is never the only thing that says which state. The heading over a group of rows names the group in words and counts it, so a reader whose terminal renders a glyph as a box still reads the state.

### The Row Markers

| State | Unicode | `--ascii` | What names the state beside it |
|-------|---------|-----------|--------------------------------|
| `needs_you` | `?` | `!` | The group heading and count, with the open item's question under the row |
| `working` | `◐` | `*` | The heading and count, with the working verb and age |
| `scheduled` | `◌` | `o` | The heading and count |
| `done` | `✓` | `+` | The heading and count |
| `stopped` | `⊘` | `-` | The heading and count |
| `failed` | `×` | `x` | The heading and count |
| `recurring` | `↻` | `r` | The heading and count |
| unknown | `◇` | `?` | The raw state word |

### The Other Glyphs

| Glyph | Unicode | `--ascii` | Where it draws |
|-------|---------|-----------|----------------|
| Prompt mark | `❯` | `>` | The composer's prompt, the picked reply on an open card and the bots panel's shown row |
| Rule | `─` | `-` | The two screen rules, pane rules, the composer's rules, the question's rules and the rule over a docked panel |
| Dashed rule | `╌` | `-` | The rules around the asked text in a prompt |
| Divider | `│` | a vertical bar | The rule between the bots panel and the page while side by side |
| Reply mark | `●` | `+` | Nowhere yet, a plain reply opens on no mark |
| Tab close | `×` | `x` | The close mark at the end of each open-bot tab |
| Hidden tabs | `‹` `›` | `<` `>` | The count of tabs hidden at each end of a narrow tab row |
| Nested mark | `⎿` | `\` | A command hung under the check it closes on the first-run page |
| Separator | `·` | `-` | Between two parts of one line |
| Arrow | `→` | `>` | Facts under a turn |
| Arrows | `↑` `↓` | `^` `v` | The transcript's markers and the composer's hidden-row counts |
| Ellipsis | `…` | `...` | The end of a line cut to its width |

`--ascii` draws every cell as ASCII. The per-site choices pick the glyphs they know, and a last pass over the frame replaces whatever is left with its stand-in, so no path that draws can leave a byte at or above 0x80 on an ASCII screen.

### Colour Is Never the Meaning

The sheet names one colour per meaning and holds three values for it, and the tier is read once at start. `COLORTERM` naming `truecolor` or `24bit` takes the 24-bit values, a `TERM` that holds `256color` takes the indexed ones, and every other terminal takes the 16 words. The full token table is in the crate's `design/DESIGN.md`.

| Meaning | 256 colours | 24-bit | What carries it with no colour |
|---------|-------------|--------|--------------------------------|
| Text | 255 | #f0f0f0 | The text itself |
| Secondary text | 145 | #acacac | The dim weight |
| Faint meta, times and hints | 245 | #8f8f8f | The dim weight |
| Rules | 238 | #3f3f46 | The rule glyph |
| Link and prompt accent | 33 | #4493f8 | The link text and the prompt title |
| Needs you | 173 | #d77757 | The `?`/`●` mark and the words `need you` |
| Working | 220 | #facc15 | The `◐` mark and the working verb |
| Done | 36 | #10b981 | The `✓` mark |
| Error and failed mark | 203 | #ff6568 / #ef4444 | The `×` mark and the failure words |
| Stale warning | 178 | #eab308 | The stale word and age |
| Selection band | 235 | #2a2726 | Reverse video in 16-colour and mono |
| Operator line band | 237 | #373737 | The `❯` mark in front of each line |

`--mono` drops every colour and every background and keeps the weights, so the bold and the dim still say what the colour said. The binary also draws mono when `NO_COLOR` is set to a non-empty value, when `TERM` is `dumb` or when stdout is not a terminal. A mono frame is the same frame with the same glyphs and labels, which is the test of whether colour was carrying meaning.

The active tab draws in reverse video in every tier, the selection band draws behind the shown bot in the panel and the picked row or entry of an open card, prompt or menu, and a warning is its own words.

Every runtime string passes through one sanitiser before it reaches a cell. Each control character and each bidirectional override is replaced, and ordinary Unicode is kept, so a payload cannot move the cursor or reorder a cell.

### Surfaces and Links

The ruled frame paints two fills: the selection band behind a picked row and the band behind the operator's own chat line. Each surface is a fill with five inks chosen against it, and a part draws through `Look::on(surface)` so the roles move with the fill. Fills draw only at 256 colours and truecolor; a 16-colour, mono or `--ascii` frame keeps the page.

An `http` or `https` link in a reply, a detail block or a conversation field is wrapped in an OSC 8 pair only when `TERM_PROGRAM` is `Orca`, `iTerm.app`, `WezTerm` or `ghostty` and the frame is neither mono nor ASCII. Every other scheme stays plain text.

---

## 4. PANES AND COMPONENTS

### The Bands

The frame splits into three bands. The header line takes the first row, the status bar the last row and the body every row between.

| Band | What it draws |
|------|---------------|
| Header line | At the left the brand `BOTS` and what waits or failed. At the right the branch with the read age or a warning flag. Below 60 columns the right end names the key to the other view |
| Body | The bots panel, the open-bot tabs, the shown bot's page, the pinned question card and any open sheet or panel |
| Status bar | The mode chip and up to five keys of the mode at the left and one status line at the right |

Nothing is drawn until the first resize arrives, so the frame before the loop knows its size stays empty.

### Synchronized Output

On a terminal each drawn frame sits in a DEC mode 2026 bracket, so a wide redraw never shows a half-painted frame. A stdout that is not a terminal sees neither sequence.

### The Header Line

The header line opens with ` BOTS` in bold and then names what needs the operator: the count `<n> need you` in the needs-you ink, of the bots that wait, and `<n> failed`. While the first read of the questions has failed it reads `Questions not read` in place of the count, at every width, because silence would read as nothing waiting. From 60 columns the next-waiting key and cue, `Alt+N Next question`, stand before the count while there is room. A row too narrow for the words that say who waits drops the brand first.

At its right edge the line carries the checkout branch when one is read, then either the read age as `Updated 4s ago` or a warning flag in its place: `status failed` when the status read failed, `stale <age>` when the index is stale, or a `listener` flag naming each flagged state and its channels when a listener is credential-rejected, halted, down or degraded. With no flag, `<n> waiting elsewhere` in the needs-you ink takes the place of the read age when other identities hold waits. A failure outranks a stale age. A line too narrow for its right-hand text drops it and a warning moves to the status bar. Below 60 columns the read age is not drawn, the right end reads `Tab List` on a page and `Tab Page` on the list unless a warning or `Questions not read` needs that room, and the list counts its bots as `BOTS  N` from the brand where there is room. The panel's group headings carry the bot counts.

### The Open-Bot Tabs

A row of open-bot tabs stands on the page's first row above the conversation as the page's title row, one tab per open bot in the order opened. A tab carries a state glyph when its bot is in Needs you or Failed or a run just finished, then the bot's shown name and a `×` close mark. The active tab draws in reverse video in every tier with a blank cell on each side, while inactive tabs draw muted with their glyph in the group's ink. A narrow row draws a window of whole tabs around the active one and counts hidden tabs at the ends with `‹N` and `N›`, and only a lone tab too wide for the row cuts its name with an ellipsis. `Ctrl+Left` and `Ctrl+Right` switch tabs and wrap, `Ctrl+W` closes the active tab outside text entry, a click on a tab shows that bot and a click on its close mark closes it. Tabs are session-local and never persisted, and a successful board read that omits a bot closes its tab.

### The Bots Panel

The panel lists every bot once under the heading of its most urgent group. Each heading is upper case in the group's ink with its count in the quiet ink: `NEEDS YOU`, `FAILED`, `WORKING`, `SCHEDULED`, `DONE` and `IDLE`. Needs you, Failed and Working stand open, while Scheduled, Done and Idle fold to a `▸` heading until opened and draw `▾` when open. A quiet group stands open while the whole list fits, while it holds the shown bot or under a filter. Every bot row takes two lines, the shown bot included. The first carries the selection mark when the row is shown, the group glyph in the group's ink and the bot's shown name, which is its alias when it has one. The name has the line to itself, and one too long for it keeps its start and its ending with `…` between them. The second line, indented under the name, opens with the age of the news, or `BYPASS` under a live bypass, then says what the bot needs or did: for Needs you the sentence it asks with, which is the last one when the question ends on `?` and else its first line, for Failed and Done the failed reason or done step, for Scheduled its schedule and for Idle its state word. A working bot never shows its output. An answered filter turns the second line into the newest answer and the question it closed. While the first read of the questions has failed, a bot the status read names as asking stands under the heading `MAY NEED YOU`, with `Open question, text not read` on its second line.

The shown bot's row stands on the selection band in bold with its `❯` mark. From 60 columns the panel stands beside the page at three tenths of the terminal's width, between 25 and 40 columns including its right rule, under the title row `BOTS  N`. Below 60 columns the list takes the whole body while the panel holds the keys and the page takes it otherwise. The screen opens on the list there, except when the draft already holds words. The list alone draws its title row only for a filter or a failed board read. While the panel holds the keys the title adds `   /   SELECT` with `SELECT` in the focused title ink. A filter follows the title with its word and hidden count after `·` separators, and a failed board read appends `· stale`.

### The Bot Page

The page is one timeline newest at the bottom under the open-bot tabs. From 60 columns, while the bots panel holds the keys the page leads with a `PREVIEW   <bot>` title line, with `Enter Open tab` at its right while it fits. A bot that waits on a question or has a failed last run draws the preview in place of the page: the outcome block, the `Schedule` and `Next run` rows, a `Last run` heading over its steps, a `Delivery` heading and its line, the `a` line, and the final `Enter` line that opens the timeline and run details. The outcome block reads `? <question>` with `Asked <age>` under it for a waiting question, or `× <reason>` with the consequence under it for a failed run. The `a` line reads `Answer <bot>` for a waiting question or `Ask <bot> what went wrong` for a failed run. Any other bot draws its own page under the `PREVIEW` title line.

When the panel does not hold the keys the schedule line sits on top: `Schedule` and the summary (`On demand` when the bot runs only when asked), then `Next` and its time when a next fire is known, with `stale` at the right while the page holds an older read and `e Edit  p Pause` or `p Resume` at the right for a scheduled bot. A muted line under it names any source the page could not read, such as `timeline unavailable`, `runs unavailable` or `questions unavailable`. Then the operator's messages, the bot's replies, run events with day lines and open questions in time order. A turn opens on a head with its clock time in the quiet ink and the speaker in bold, `HH:MM  You` for the operator and `HH:MM  <bot>` for a reply. The operator's words stand on the `#373737` band across the pane's text width, and a plain reply opens on no mark at all. A reply that carries a state hangs its mark in the gap before the text column: `?` for a reply that needs you, `⊘` for a run the operator stopped, `×` for a failed run and `◇` for a role this build does not know. A turn is its head and its text lines, and no facts line stands under it.

The shown bot's current open question is pinned once as a card at the bottom of the conversation above the composer, filtered out of the timeline above. At rest it draws `? <bot> asks · <kind>`, the question indented two spaces and one line for each answer. The kind reads the item's own kind word when it has one, else `Decision` when the item offers no options or `Choice` when it does. At the head's right edge the deadline reads as a date such as `Expires 21 Dec` more than a day out, an hours or minutes countdown such as `Expires in 23h` within the day, or the same countdown in the stale ink within the hour, and `expired` once its time has passed.

The question opens by itself when the page holds the keys, the message box is empty and nothing else is open, and it is the shown bot's oldest one that can still be answered. Another bot's question never opens this way. One closed with `Esc` stays closed until `Alt+N`, a click on one of its answers or a line sent from the message box. Nothing is chosen and nothing is sent by opening it.

From 80 columns an open question draws inside a ruled box titled `DECISION N of M` or `QUESTION N of M`. Below 80 columns, or where the conversation is too short for the box, it takes the whole body and hides the list: the title rule, `<bot> asks` with the deadline, which stands alone below 40 columns, the question, the numbered answers, a rule and the line that says what `Enter` does. Only the question scrolls. While part of it was not drawn it ends on `↓ N more lines`, the send line reads `Enter Read on` and no reply can be sent. Picking a reply moves it into the `REVIEW` step, `Enter` sends it and `Esc` changes the answer, and a fresh card rests on no reply so two `Enter` presses send nothing. A read keeps the reader's place. A new width wraps the question again, so it is read from its first line once more. A question whose words changed also starts from its first line, with nothing chosen. While a question is open no marker offers `Ctrl+O read all`. Expired and withdrawn questions fold into one line on the page with their counts and the hint that opens them, and a withdrawn card reads `Withdrawn · <cause>` and takes no answer.

When the bot's conversation holds no turns, the page draws its welcome block instead. A failed conversation read draws the failure state: `Could not load <bot>` in bold, the cause line the read came back with, and `r Retry · d Technical details` in the quiet ink, with no send offered.

The composer stands at the foot of the page between two plain rules with `❯` in front of the draft. A chip `WRITE  <bot>` stands in front of the `❯` on the first draft row, the mode word in bold primary ink and the name in the secondary ink, and drops when it would leave the draft fewer than 24 columns. Its top rule carries only hidden-row counts and the word `stash` when one stands and names no bot. At rest the line reads `❯ Enter to type`, and while typing an empty draft it reads `❯   Message <bot>`. While the shown bot's question card holds the keys the composer gives way to a notice with no prompt glyph: `Close the question to write to <bot>.` when the draft is empty, else `Draft saved for <bot>. Close the question to resume writing.` The notice draws no chip and starts in the page's own text column. A short body drops the rules and draws one bare row.

### The Status Bar

The status bar's left end holds the mode chip and up to five keys of that mode, the first key in bold primary ink and the rest in secondary ink, whole labels only. Its right end draws one of: the exit hint, a toast, the first line of a failure with its re-run command while it fits, the warning the header line could not hold, a finished run (`✓ hello done` or `× hello failed` for five seconds, several runs counted as `+1`), or the read age while the header line shows a flag or waits in another identity. With nothing to say its right end is blank.

### The Sheets and Panels

The command menu, the help panel, the conversation fields and a docked answer panel dock under a rule at the bottom of the main pane. The health page, the settings sheet and one run's detail cover the main pane as a raised sheet under that rule: a rule across the pane, the title, then the rows, paged by the sheet's own scroll. The health page is titled `Health` and draws a block for each bot that needs a look, and the settings sheet is titled `Settings`.

The run detail sheet is titled `RUN DETAIL` in the secondary bold ink, then the bot's name in bold, `/` muted and the run's start as its date and clock time (`25 Nov 21:04`), with `Esc Back to <bot>` at the right while it fits. Before the detail lands the title reads `RUN DETAIL    <run-id>` and the body reads `Reading run <run-id>.`, and a failed read reads `The run read failed: <error>`. Once it lands the sheet leads with the diagnosis: `✓ DONE    <reason>`, or `× FAILED    <reason>` on the error band with the consequence indented under it. Then come the fields the run left: every line of its `Answer`, `Local changes kept`, `Tree`, `Branch` and the delivery, such as `Delivery sent`. Below a rule the sheet draws three sections in upper case: `WHAT HAPPENED` with a `✓` or `×` step on each line, `WHERE TO LOOK` with `Reason` and `Evidence` fields. The last, `RUN RECORD`, holds the `ID`, then the facts line holding `Duration`, `Cost` and `Since approval`, the last reading `<done> of <n> runs done` or `no runs yet`. The health page and run detail wrap a long value instead of cutting it, and below 60 columns the label stands above its value. A help or sheet page with more below says `↓ <n> more lines · PgDn`. The first-run page wraps its commands. Confirm lines wait on `Enter`, and the menu's confirm line also takes `y`, until `Esc` steps back.

### The Too-Small Screen

Below 24 columns or 8 rows the frame draws one line and nothing else: `Too small <cols>x<rows> · needs 24x8 · Ctrl+D exit` where it fits, the shorter forms from 23 columns. `Ctrl+D` is the only key bound there.

### The Mouse

While the screen captures the mouse, a wheel step scrolls the open panel, moves the card or prompt cursor or scrolls the timeline. A click on a tab shows or closes that bot, a click on a bot row selects it, a click on a footer label runs that key, and a click on a card or prompt row arms it, with a second click on the armed reply sending it. A click on an answer of a resting card opens its question, and the tabs and bot rows beside an open card still take a click. Below 60 columns a click reaches only the view that is drawn. A drag selects text and copies on release, a double-click selects a word, path or link and a triple-click selects a line; `Ctrl+Shift+C` copies again and a `Cmd`-click (`Ctrl`-click off macOS) opens an `http` or `https` link. The terminal's own selection still works with the native key named in the help panel. Under `--no-mouse` the screen never captures the mouse.

---

## 5. THE PAYLOADS

The binary speaks `contract 2` and checks every payload's `version`. A newer version is a failed read and the last rows stay on screen with their stale note. An unknown enum value is kept as its raw text and drawn with `?`; an unknown field is ignored.

| Read | Argv | Payload shape |
|------|------|---------------|
| Status | `bots status --json --repo <checkout>` | `version`, `builtAt`, `updatedAt`, `stale`, `rows[]` (botId, state, flags, path, pathState, previousPath, launchd, reinstall, fix, heldBy, lastRun), `listeners[]`, `checkout` (`identity`, `bots`, `lastBot`, `aliases`, `waiting_elsewhere`) |
| Activity | `bots activity --json --repo <checkout>` | `version`, `groups[]` with `title` and `rows[]` (botId, state, at, actor, runId, schedule, progress) |
| Inbox | `bots inbox --json --repo <checkout>` | `version`, `items[]` (id, botId, kind, question, state, at, options, expiresAt, createdAt, answer, grants) |
| Routines | `bots routines --json --repo <checkout>` | `version`, `routines[]` (botId, what, starts, does, until, untilMetAt, failureStreak, nextFireAt, lastRun, lastFire, missed, switch) |
| Board | `bots list --json --repo <checkout>` | `version`, `rows[]` (id, group, openItems, schedule, nextFireAt, lastRun) — the grouped bots panel |
| Show | `bots show --json --repo <checkout> -- <bot>` | `version`, `botId`, `transcript`, `runs`, `items`, `truncated`, `entries[]` (schedule, run, message entries) — the bot page timeline |
| Chat transcript | `bots chat --transcript --json --repo <checkout> -- <bot>` | `version`, `conversationId` and `messages`. A named conversation adds `--conversation <name>`. |
| Chat list | `bots chat --list --json --repo <checkout> -- <bot>` | `version`, `botId`, `alias` and `conversations[]` (conversationId, lastMessageAt, title, titleSource) |
| Grants and run detail | `bots grants list --json`, `bots runs show --json -- <run-id>` | The live grants and one run's detail for the menu, run-detail sheet and revoke confirm |

A merged refresh answers `inbox --json --with <names>` with one document carrying each named part's `code`, `stdout` and `stderr`, the inbox part first. A part that fails marks only its own surface; a document that does not parse or a child that fails gives every surface the same error. A failed read never blanks a pane that has rows.

---

## 6. THE THREAD MODEL AND THE ANSWER PATH

### The Threads

| Thread | Runs | Owns |
|--------|------|------|
| Event loop (`app.rs`) | Draws frames and reduces messages | Never blocks on a child or a read |
| Input (`event.rs`) | Reads keys, pastes, mouse and resize | Sends `Msg` on the one channel |
| Read worker (`data.rs`) | Status, activity, inbox, routines, board, show, chat transcript and list, plus flag verbs | One child at a time, each under the read deadline |
| Chat send worker (`data.rs`) | One `bots chat --message -` run | Its own process group, stdout closed and stderr to an unlinked temp file |
| Measured writes | `answer`, verb writes and grant revokes | Detached or bounded as the write requires |

### The Poll and Answer Path

The screen polls every 5 seconds while something changes and every 10 once a poll found nothing new; a key pulls the next poll to at most 5 seconds away. The first poll asks for status alone to learn the own identity; later polls read the merged inbox, activity and status surfaces, the board in its own call and the shown bot's page and transcript.

The question card answers in place: `1` to `9`, `y`, `n` and `Enter` on the reply under the cursor each move a reply into the `REVIEW` step, any other letter starts a typed answer, `Enter` on the reviewed answer sends it and returns a receipt, and `Esc` changes the answer. A fresh card rests on no reply, so two `Enter` presses on it send nothing. `Alt+N` moves to the next waiting question focusing its bot's tab. A landed answer closes the card at once before the next inbox read. A send runs on the chat worker and lands in the bot's own conversation even if its tab was backgrounded. The write goes to `bots answer --scope <scope> --repo <checkout> -- <item-id> <text>`, with `--scope always --expires <hours>` for a grant.

### Quitting

`Ctrl+C` or `Ctrl+D` exits on a second press; the first draws the exit hint naming a queued line or unsent draft first. Quitting never waits for a chat send: the run continues and its reply lands in the conversation file. The terminal guard restores raw mode, the alternate screen, the cursor, focus reports and mouse capture on every exit path, panic included.

---

## 7. THE SIZE FLOOR

The frame draws from 24 columns by 8 rows. Below either bound it draws the one too-small line and binds only `Ctrl+D`. At the floor the three bands draw with four text rows inside the pane's rule. From 60 columns the bots panel stands beside the page. Below 60 the list or the page takes the whole body. From 24 rows each pane draws its title row under the rule with a rule under it, which side by side crosses both panes and meets the column rule at `┼`. Beside a sheet or a menu that covers the page that rule stops at the junction, and the first-run page draws no title rule. A shorter frame sets the title on the rule.

| Size | What it draws |
|------|---------------|
| 24x8 | One too-small-free ruled page with four text rows |
| 46x36 portrait | The list or the page alone (`<60` columns) |
| 59x14 | The list or the page alone |
| 60x14 | Side-by-side panel and page |
| 80x24 | Side by side with tabs, schedule line, timeline, pinned card and framed composer |
| 200x60 | Widest layout: 40-column panel cap beside the page |

The phone picture set uses 46x36 portrait and 92x12 landscape grids; the 92x12 landscape body holds eight text rows, below the nine a framed composer needs, so the composer draws one bare row.

---

## 8. RELATED RESOURCES

- The crate README at `.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md`: build, flags, keys, exit codes and the screen look.
- The design reference at `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md`: tokens, roles, components and the ruled frame.
- The screenshot index at `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/index.md`: the contact sheet of the main screens and how to take it again.
- The manual testing playbook at `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/`: one scenario per screen behavior.
- The user guide section 6 at `.skilled/skills/system-skilled-bots/USER-GUIDE.md`: the operator's walkthrough of the terminal app.
