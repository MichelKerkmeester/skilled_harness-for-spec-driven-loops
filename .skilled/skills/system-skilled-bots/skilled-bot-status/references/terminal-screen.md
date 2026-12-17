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
version: 2.0.0.0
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

A key that is not in a table below is not bound, and a key that is in one is drawn in the frame that binds it. The label column is part of the binding rather than a caption added later.

### The Eleven Contexts

| Context | Where it is | What it binds |
|---------|-------------|---------------|
| `main` | The one screen at rest | Focus, bot and tab movement, the command menu, help, refresh, health, edit, pause, redraw, suspend and quit |
| `panel` | The bots panel holding the keys | Up, Down, Enter, Tab and the stacked-panel expand and collapse keys |
| `page` | The shown bot's page holding the keys at rest | Tab and Esc back to the panel, scroll, page, jump, search, viewer, typing, title, details and highlight |
| `card` | The question card answering | Up, Down, digits, `y`, `n`, `t`, `Enter`, `Esc`, `Tab`, `Ctrl+C` and typing |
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
| `Tab` | page | Give the keys back to the panel | `Tab bots` |
| `Up`, `Down` | panel | Show the bot above or below in the panel's order | `↑↓ bot` |
| `Enter` | panel | Open the shown bot's tab and page and give the page the keys; below 60 columns expand the page over the stacked panel | `Enter open` |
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
| `1` to `9` | card, overlay | Pick and arm the reply at that position; a second `Enter` sends it | `1-9 pick` |
| `y` | card, overlay, no options | Approve once, after the card is armed | `y approve once` |
| `n` | card, overlay | Deny | `n deny` |
| `t` | card, overlay | Start a typed answer | `t type` |
| `Enter` | card | Arm the reply under the cursor; nothing is sent. A second `Enter` sends the armed reply while the card and reply draw whole | `Enter arm` / `Enter send` |
| `Esc` | card | Step back one thing at a time: disarm, leave typing, then close the card | `Esc back` |
| `Esc` | overlay, confirm line | Go back to the list, writing nothing | `Esc back` |
| `Enter` | overlay, confirm line | Send the standing grant while the confirm line draws whole | `Enter confirm` |
| `y` | palette, confirm line | Run the verb or grant revoke the confirm line names | `y run` |
| any printable character | card typing, overlay typing | Append it to the typed answer | `type answer` |
| `Backspace` | card typing, overlay typing | Delete the last character | `Bksp delete` |
| `Tab` | card | Take back anything armed and give the keys to the panel | `Tab bots` |
| `Ctrl+C` | card, overlay | Close the prompt and write nothing | `Ctrl+C close` |

### The Composer Keys

| Key | Action | Footer label |
|-----|--------|--------------|
| any printable character | Add it to the message | `type message` |
| `@` at a word start | Open the alias, id and file list; `Enter` inserts the highlight and sends nothing, `Esc` closes | `@ file` |
| `Enter` | Send the message; while a send is out, queue one line behind it | `Enter send` / `Enter queue` |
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
| `Tab` | Leave typing, keeping the draft, and give the keys to the panel | `Tab bots` |

### The Palette, Help and Health Keys

The command menu filters its entries on every printable character, deletes with `Backspace`, moves with `Up` and `Down` and runs the highlighted entry on `Enter`. A verb entry (`run`, `stop`, `pause`, `resume`, `enable`, `disable`) waits on a confirm line until `Enter` or `y`; `Esc` closes the menu. The menu lists the keys of the context it was opened from, one `answer` entry per waiting item oldest first, the shown bot's named conversations as `<name>: <title>`, the health and settings overlays, and the print command.

The help panel and the health page scroll with `Up`, `Down`, `PgUp` and `PgDn`; `?`, `Esc` or `Ctrl+C` closes the help panel, and `Alt+S`, `Esc` or `Ctrl+C` closes the health page.

### The Footer

The status bar holds one row of key labels at its left, read from the key table in table order and by priority, and one status line at its right. `Ctrl+D exit` is kept first, then `? help` and the selected row's own action, then the other close keys, and then the rest. Whole labels drop rather than wrap, and the bar ends blank when nothing needs saying. At its right end it says one thing per frame: the exit hint, a toast, the first line of a failure with its re-run command, the warning the header line could not hold, then a run that just finished.

---

## 3. GLYPHS AND COLOUR

A glyph is shorthand for a state and is never the only thing that says which state. The heading over a group of rows names the group in words and counts it, so a reader whose terminal renders a glyph as a box still reads the state.

### The Row Markers

| State | Unicode | `--ascii` | What names the state beside it |
|-------|---------|-----------|--------------------------------|
| `needs_you` | `●` | `!` | The group heading and count, with the open item's question under the row |
| `working` | `◑` | `*` | The heading and count, with the working verb and age |
| `scheduled` | `◌` | `o` | The heading and count |
| `done` | `✓` | `+` | The heading and count |
| `stopped` | `⊘` | `-` | The heading and count |
| `failed` | `✗` | `x` | The heading and count |
| `recurring` | `↻` | `r` | The heading and count |
| unknown | `?` | `?` | The raw state word |

### The Other Glyphs

| Glyph | Unicode | `--ascii` | Where it draws |
|-------|---------|-----------|----------------|
| Prompt mark | `❯` | `>` | The composer and each line of the operator's turn on the chat page |
| Rule | `─` | `-` | The two screen rules, pane rules, the rule under the stacked panel, the composer's rules and the rule over a docked panel |
| Dashed rule | `╌` | `-` | The rules around the asked text in a prompt |
| Divider | `│` | a vertical bar | The rule between the bots panel and the page while side by side |
| Reply mark | `●` | `+` | The line that opens a bot's reply |
| Tab close | `×` | `x` | The close mark at the end of each open-bot tab |
| Hidden tabs | `‹` `›` | `<` `>` | The count of tabs hidden at each end of a narrow tab row |
| Nested mark | `⎿` | `\` | A command hung under the check it closes on the first-run page |
| Separator | `·` | `-` | Between two parts of one line |
| Arrow | `→` | `>` | Facts under a turn and the card's next-waiting line |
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
| Error and failed mark | 203 | #ff6568 / #ef4444 | The `✗` mark and the failure words |
| Stale warning | 178 | #eab308 | The stale word and age |
| Selection band | 235 | #2a2726 | Reverse video in 16-colour and mono |
| Operator line band | 237 | #373737 | The `❯` mark in front of each line |

`--mono` drops every colour and every background and keeps the weights, so the bold and the dim still say what the colour said. The binary also draws mono when `NO_COLOR` is set to a non-empty value, when `TERM` is `dumb` or when stdout is not a terminal. A mono frame is the same frame with the same glyphs and labels, which is the test of whether colour was carrying meaning.

The active tab draws in reverse video in every tier, the selection band draws behind the picked row only in the zone that holds the keys, and a warning is its own words.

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
| Header line | The brand `bots` at the left and the read age or a warning flag at the right; no counts and no old surface tabs |
| Body | The bots panel, the open-bot tabs, the shown bot's page, the pinned question card and any open sheet or panel |
| Status bar | The keys of the focused zone at the left and one status line at the right |

Nothing is drawn until the first resize arrives, so the frame before the loop knows its size stays empty.

### Synchronized Output

On a terminal each drawn frame sits in a DEC mode 2026 bracket, so a wide redraw never shows a half-painted frame. A stdout that is not a terminal sees neither sequence.

### The Header Line

The header line opens with ` bots` and carries the read age at its right edge, as `read 4s ago`, or a flag: `status failed` when the status read failed, `stale <n>m` when the index is stale, `listener down: <channels>` when a listener is down, or `2 waiting elsewhere` when other identities hold waits. A failure outranks a stale age. The panel's group headings carry the bot counts, so the header line repeats none of them. A line too narrow for its right-hand text drops it and the warning moves to the status bar.

### The Open-Bot Tabs

A row of open-bot tabs stands on the page's first row above the conversation, one tab per open bot in the order opened. Each tab carries only its state glyph, the bot's shown name and a `×` close mark; the active tab draws in reverse video in every tier, inactive tabs draw muted with their glyph in the group's ink. A narrow row draws a window of whole tabs around the active one and counts hidden tabs at the ends with `‹N` and `N›`; only a lone tab too wide for the row cuts its name with an ellipsis. `Ctrl+Left` and `Ctrl+Right` switch tabs and wrap, `Ctrl+W` closes the active tab outside text entry, a click on a tab shows that bot and a click on its close mark closes it. Tabs are session-local and never persisted; a successful board read that omits a bot closes its tab.

### The Bots Panel

The panel lists every bot once under the heading of its most urgent group: Needs you, Failed and Working open, Scheduled, Done and Idle folded to a `▸` heading with a count until opened. Each background row takes two lines: its group glyph, name, alias when it has one and age, then its group word and what it asks for now. The active bot's row in the side-by-side panel stands on one line without its subtitle. From 60 columns the panel stands beside the page at a quarter of the inner width, between 25 and 40 columns including its right rule; below 60 columns it stacks above the page under a rule, keeping at least 8 rows while the page keeps at least 9, and the shown bot's expanded page leaves it the shown bot's two lines. The stacked panel keeps its `Bots N` title row; the side-by-side panel draws no title row because the brand already names the screen. A filter narrows the panel and names its text and hidden count on the title.

### The Bot Page

The page is one timeline newest at the bottom under the open-bot tabs. The schedule line sits on top with `e edit · p pause` at the right, then the operator's messages, the bot's replies, run events with day lines and open questions in time order. The operator's line opens on a grey `❯` with its words on the `#373737` band across the pane's text width, and a reply opens on a `●`. The shown bot's current open question is pinned once as a numbered question card at the bottom of the conversation above the composer, filtered out of the timeline above; the card arms the least-granting reply on the first `Enter` and sends on the second. Expired and withdrawn questions fold into one line on the page with their counts and a hint when the pane can hold it; a withdrawn card reads `Withdrawn` with its cause and takes no answer.

The composer stands at the foot of the page between two plain rules with `❯` in front of the draft. Its top rule carries only hidden-row counts when one stands and names no bot; the placeholder inside reads `Message <bot>`. A short body drops the rules and draws one bare row.

### The Status Bar

The status bar's left end holds the keys of the focused zone in the quiet ink, at the priority order above. Its right end draws one of: the exit hint, a toast, the first line of a failure with its re-run command while it fits, the warning the header line could not hold, or a finished run (`✓ hello done` or `✗ hello failed` for five seconds, several runs counted as `+1`). With nothing to say its right end is blank.

### The Sheets and Panels

The command menu, the help panel, the health page, the settings sheet, the run-detail sheet and the conversation fields dock under a rule at the bottom of the main pane. The health page, the settings sheet and one run's detail share one sheet: a rule, the bold title (`Health`, `Settings` or `Run <run-id>`), then a heading row per block with its rows under it, paged by its own rows. The run-detail sheet adds one `since approval` row above the exit reason, reading `<done> of <n> runs done` or `no runs yet`. Confirm lines wait on a second `Enter` or `y` until `Esc` steps back.

### The Too-Small Screen

Below 24 columns or 8 rows the frame draws one line and nothing else: `Too small <cols>x<rows> · needs 24x8 · Ctrl+D exit` where it fits, the shorter forms from 23 columns. `Ctrl+D` is the only key bound there.

### The Mouse

While the screen captures the mouse, a wheel step scrolls the open panel, moves the card or prompt cursor or scrolls the timeline; a click on a tab shows or closes that bot, a click on a bot row selects it, a click on a footer label runs that key, and a click on a card or prompt row arms it. A drag selects text and copies on release, a double-click selects a word, path or link and a triple-click selects a line; `Ctrl+Shift+C` copies again and a `Cmd`-click (`Ctrl`-click off macOS) opens an `http` or `https` link. The terminal's own selection still works with the native key named in the help panel. Under `--no-mouse` the screen never captures the mouse.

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
| Chat transcript | `bots chat --transcript --json --repo <checkout> -- <bot>` | `version`, bot, conversation and messages; a named conversation adds `--conversation <name>` |
| Chat list | `bots chat --list --json --repo <checkout> -- <bot>` | `version`, conversations with `name` and `title` |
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

The question card answers in place: `1` to `9`, `y`/`n` or `t` picks a reply, the first `Enter` arms the least-granting reply, the second `Enter` sends it and returns a receipt, and `Alt+N` moves to the next waiting question focusing its bot's tab. A landed answer closes the card at once before the next inbox read. A send runs on the chat worker and lands in the bot's own conversation even if its tab was backgrounded. The write goes to `bots answer --scope <scope> --repo <checkout> -- <item-id> <text>`, with `--scope always --expires <hours>` for a grant.

### Quitting

`Ctrl+C` or `Ctrl+D` exits on a second press; the first draws the exit hint naming a queued line or unsent draft first. Quitting never waits for a chat send: the run continues and its reply lands in the conversation file. The terminal guard restores raw mode, the alternate screen, the cursor, focus reports and mouse capture on every exit path, panic included.

---

## 7. THE SIZE FLOOR

The frame draws from 24 columns by 8 rows. Below either bound it draws the one too-small line and binds only `Ctrl+D`. At the floor the three bands draw with four text rows inside the pane's rule. From 60 columns the bots panel stands beside the page; below 60 it stacks above the page, keeping at least 8 panel rows while the page keeps at least 9. From 24 rows each pane draws its title row under the rule; a shorter frame sets the title on the rule.

| Size | What it draws |
|------|---------------|
| 24x8 | One too-small-free ruled page with four text rows |
| 46x36 portrait | Stacked panel above the page (`<60` columns) |
| 59x14 | Stacked layout, panel above page |
| 60x14 | Side-by-side panel and page |
| 80x24 | Stacked or wide per breakpoint; tabs, schedule line, timeline, pinned card and framed composer |
| 200x60 | Widest layout: 40-column panel cap beside the page |

The phone picture set uses 46x36 portrait and 92x12 landscape grids; the 92x12 landscape body holds eight text rows, below the nine a framed composer needs, so the composer draws one bare row.

---

## 8. RELATED RESOURCES

- The crate README at `.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md`: build, flags, keys, exit codes and the screen look.
- The design reference at `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md`: tokens, roles, components and the ruled frame.
- The screenshot index at `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/index.md`: every published capture and how it was taken.
- The manual testing playbook at `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/`: one scenario per screen behavior.
- The user guide section 6 at `.skilled/skills/system-skilled-bots/USER-GUIDE.md`: the operator's walkthrough of the terminal app.
