---
title: "Bots Terminal Screen"
description: "How the bots ui one screen binds its keys, draws its glyphs, fills its conversation page and bots list, reads its payloads, runs its threads and refuses a terminal below its size floor."
trigger_phrases:
  - "bots ui screen"
  - "terminal screen keys"
  - "bots ui glyphs"
  - "terminal screen panes"
  - "bots ui payloads"
importance_tier: normal
contextType: reference
version: 2.1.13.0
---

# Bots Terminal Screen

`bots ui` draws the bots runtime as one screen, one frame at a time. Open it when a key does nothing, a glyph reads wrong or a view shows a state nobody named.

---

## 1. OVERVIEW

### Purpose

Describe the screen as it draws today, so a maintainer can change one part without breaking another and an operator can tell a dead key from a slow read.

### When to Use

- A key press does nothing and you need the context that binds it.
- A view shows a state you cannot name.
- A payload changed and you need the fields the screen actually reads.
- A read hangs, a send outlives the screen or a quit behaves oddly.

### Core Principle

One key table feeds the keys every surface names, one payload feeds each view and the draw thread starts no process.

### Boundaries

- **In scope**: the `bots ui` screen as the crate in `.skilled/skills/system-skilled-bots/app` draws it today: the conversation page that takes the whole terminal, the bots, health and settings lists that stand in the place of the input, the question screen, a run's page, the live view of a run's steps, the keys, glyphs, payloads, threads and size floor.
- **Out of scope**: what the verbs themselves do, which the status, run and create modes own, plus the frame fixtures under `design/` that the frame tests read.

### Key Sources

- `.skilled/skills/system-skilled-bots/app/src/keys/` - the key table, the fourteen contexts and the menu entries.
- `.skilled/skills/system-skilled-bots/app/src/style/` - the style sheet, its three colour tiers, its surface pairs, the glyph table and the ASCII stand-ins.
- `.skilled/skills/system-skilled-bots/app/src/terminal.rs` - the terminal guard and the synchronized-output bracket.
- `.skilled/skills/system-skilled-bots/app/src/text/` - the sanitiser and the age formatters.
- `.skilled/skills/system-skilled-bots/app/src/layout/` - the frame bands of the screens that keep them, the body split, the pane geometry and the docked panels.
- `.skilled/skills/system-skilled-bots/app/src/screens/` - the shell's draw order, the lists, the bot page, a run's page and the live view.
- `.skilled/skills/system-skilled-bots/app/src/components/` - the visual parts, the composer and the footer lines among them.
- `.skilled/skills/system-skilled-bots/app/src/state/` and `update/` - the reducer, the context stack, the open bots and the answer path.
- `.skilled/skills/system-skilled-bots/app/src/data.rs` and `src/cli/` - the workers and the calls they run.
- `.skilled/skills/system-skilled-bots/app/src/model.rs` - the payload types and the timestamp parser.
- `.skilled/skills/system-skilled-bots/app/tests/fixtures/payloads/` - the sample payloads the frame tests draw.

---

## 2. KEY BINDINGS

A key that is not in a table below is not bound. The label column is part of the binding rather than a caption added later, and many bound keys draw only in the help panel. A conversation draws no key legend row: its keys stand in the help panel and the command menu. The help panel, the permissions page and the page of a question in another repository keep a status bar that names the keys of the current mode, and the bots, health and settings lists name their keys on a row of their own.

### The Fourteen Contexts

| Context | Where it is | What it binds |
|---------|-------------|---------------|
| `main` | The one screen at rest, under the page or the bots list | Bot and tab movement, the next question, taking an answer back, the command menu, help, health, the live view, redraw, suspend and quit |
| `panel` | The bots list holding the keys | Typing to search, Backspace, Up, Down, Enter, Tab, `/`, `?`, `Esc` and the keys every context keeps |
| `page` | The shown bot's page holding the keys at rest | Tab and Esc open the bots list, scroll, page, jump, search, output, highlight, `Enter` and every letter to start a message and `Ctrl+C` to stop a run at work |
| `card` | The open question answering | `Tab` and `Shift+Tab` between the questions of a batch, `Alt+S`, `Ctrl+T`, `Ctrl+X`, bot and tab movement and the command menu, over the answer keys of `overlay` |
| `overlay` | The answer keys of an open question | Up, Down, PgUp, PgDn, digits, `Enter`, `Esc`, `Ctrl+O`, `Ctrl+N`, `Ctrl+C`, any letter to type and the keys that edit your words |
| `palette` | The command menu | Typing to filter, Backspace, Up, Down, Enter, Esc and the exit keys |
| `help` | The key help panel | Up, Down, PgUp, PgDn, `?`, Esc and the exit keys |
| `health` | The health list, the settings list and one run's page | Up, Down, Enter, Space to change a setting, typing to search the settings, Backspace, `i` for the ids on the health list, PgUp, PgDn, Esc, `Alt+E`, `Ctrl+T` on a run's page, the command menu and the exit keys. A character typed on a run's page goes to the bot's message box |
| `live` | The live view of a run's steps | Up, Down, Enter, `Ctrl+O`, find, copy, paging, the next question, bot movement, the run detail and the way back |
| `permissions` | The page of standing permissions | Up, Down, `x`, Enter, the next question, the command menu and the way back |
| `elsewhere` | The page of a question that waits in another repository | `c` to copy the commands, the next question, the command menu and the way back |
| `composer` | The message box while typing | Typing, editing, history, stash, file list, editor, send, queue, search, output, `Ctrl+C` to stop a run at work, the next question, taking an answer back and the way out |
| `detail` | The conversation's fields docked under the page | `d` and `Esc` close, plus the command menu, redraw, suspend and quit |
| `too-small` | Below 24 columns or 8 rows | `Ctrl+D` only |

The reducer resolves a key against a stack of contexts, front first: the too-small screen alone, or `card` over `overlay` for an open question, or the first open one of palette, help, health, live view, permissions, elsewhere and detail, or `panel`/`page` over `main`, with `composer` replacing the resting contexts while typing. A context is exclusive, so while an overlay is open no `main` key is bound. That is what keeps one key from meaning two things.

A key with no binding does nothing. It never denies and never approves, so a mistyped key cannot answer an item. `Delete`, `q` and `Ctrl+Tab` are unbound, and the mouse is unbound under `--no-mouse`.

A bracketed paste is one message and never a key. On the question card it goes into your words with its line breaks kept, in the live view its first line goes into an open find and in the message box it is appended to the draft keeping its line feeds. A paste of more than ten lines lands as one chip, `[pasted N lines]`, and the send replaces the chip with the whole paste. The chip is one unit, and its paste is kept while the draft, the stash or the put-back text holds it. Everywhere else a paste does nothing, so a pasted `y` cannot approve.

### The Shell, Panel and Page Keys

| Key | Context | Action | Footer label |
|-----|---------|--------|--------------|
| `Tab` | panel | Close the list and give the keys to the page | `Tab Page` |
| `Tab`, `Esc` | page | Open the bots list in the place of the input. The list closes on the next `Tab` or `Esc` and gives the draft back unchanged | `Tab Bots`, `Esc Bots` |
| `Up`, `Down` | panel | Move the pick to the row above or below in the list | `↑↓ Move` |
| `Enter` | panel | Open the picked bot's page and give it the keys, and close the list | `Enter Open` |
| `Up`, `Down` | page | Scroll the timeline one line, opening the window at rest on its last line first | `↑↓ Scroll` |
| `PgUp`, `PgDn` | page | Scroll one window keeping one line in view | `PgUp/PgDn Page` |
| `Home`, `End` | page | Jump to the first entry or the newest and follow it again | `Home End Jump` |
| `Enter` | page | Put the keys in the message box | `Enter Type` |
| any letter, digit or sign | page, a bot shown whose message box takes text | Start the message with it, so no letter is a command here | `Type message` |
| `Ctrl+F` | page | Search the transcript. `n` and `N` step on and `Esc` closes the search | `Ctrl+F Search` |
| `Ctrl+O` | page | Open the output of every group and command on the page while any stands folded, or fold them all when all stand open. The row at the top of the window keeps its place. A click opens or folds one row, and a click folds a thought, which the key leaves alone. A page with no group or command does nothing, and the key never chooses or sends an answer. The read-only transcript viewer opens by the menu's `transcript` entry and by `/transcript`, and no key opens it | `Ctrl+O Output` |
| `Ctrl+Left`, `Ctrl+Right` | panel, page, composer, card when two or more bots are open | Show the previous or next open bot, wrapping. No row draws the open bots | `Ctrl+←→ Tabs` |
| `Ctrl+W` | panel, page when a bot is open | Close the shown bot. While you type a message or your words on a card it deletes the word before the caret | `Ctrl+W Close` |
| `Ctrl+N`, `Alt+N` | panel, page, composer, card, live view, permissions, elsewhere | Open the next waiting question as a card on its bot's page, showing that bot. A question whose answer did not leave goes first | `Ctrl+N Next question` |
| `Ctrl+X` | panel, page, composer, card | Take back the newest answer while its run still waits. For ten seconds it works whatever bot is shown, after that for the shown bot. While the message or your words hold text it does nothing, and the menu's `take back` still works. For one second after it another Ctrl key is dropped | `Ctrl+X Take back` |
| `Ctrl+T` | main, panel, page, composer, card, a run's page | Open the live view on the steps of the run | `Ctrl+T Steps` |
| `Alt+J`, `Alt+K` | main, panel, page, composer, card, live view | Show the next or previous bot in the list's order, wrapping. In the live view the view stays open on that bot's run | `Alt+J/K Bots` |
| `Alt+S` | main, composer and card | Open the bots list, or close it when it is open. On an open question it folds the question away first, and closing the list on the same bot brings the question back | `Alt+S Bots` |
| `Alt+E` | main | Open the health list. `Esc` or `Alt+E` closes it | `Alt+E Health` |
| `Alt+H` | page | Turn code colouring in replies off or back on | `Alt+H Highlight` |
| `/` | panel, and page or composer while the message is empty | Open the command menu | `/ Commands` |
| `Ctrl+P` | everywhere but the menu, the live view and too-small | Open the command menu. It opens over the bots list and leaves the list open under it | `Ctrl+P Commands` |
| `?` | panel, live view, and page or composer while the message is empty | Open the key help panel | `? Help`, `? Every key` |
| `r` | live view, and the page only where no message can be typed | Read every surface again now | `r Refresh` |
| `d` | page only where no message can be typed | Open the conversation's fields under the transcript. `d` or `Esc` closes them | `d Detail` |
| `Esc` | panel | Clear the search, else close the bots list and give the keys back to the page | `Esc Close` |
| any printable character | panel | Narrow the list to the bots whose name or id holds the text. Backspace deletes the last character | `type to search` |
| `Ctrl+C` | page, composer and live view while a run of the shown bot works | Ask in the row of the run whether it must stop. `Enter` stops it and `Esc` keeps it. A second `Ctrl+C` leaves the screen and the run goes on. On the page any other key closes the question and does its usual job. A stop question that was not drawn whole is not answered by `Enter` | `Ctrl+C Stop` |
| `Alt+Up` | page, composer | Put the queued line back in front of the draft, sending nothing. The queued row ends with `Alt+Up takes it back`, and on a narrow window the key leaves before the words of the message | `Alt+Up Take back` |
| `Ctrl+C` | panel, and page with no run at work | Exit on a second press, the first drawing the exit hint. In the message box it leaves the box, on a sheet, a menu or a card it closes it | `Ctrl+C Exit`, `Ctrl+C Close` |
| `Ctrl+D` | everywhere but too-small | Exit on a second press. The first press draws the exit hint. In too-small the key exits at once with no hint | `Ctrl+D Exit` |
| `Ctrl+L` | everywhere but too-small | Repaint the whole screen, changing no state | `Ctrl+L Redraw` |
| `Ctrl+Z` | main and panels | Suspend the screen to the shell | `Ctrl+Z Suspend` |

On the page, in the message box and in the list a letter is text, so what acts on a bot stands in the command menu under a name: `edit`, `refresh`, `ask why`, `rename` and `fields`. `rename` has no key at all.

### The Card Keys

| Key | Context | Action | Footer label |
|-----|---------|--------|--------------|
| `Up`, `Down` | card, overlay | Move a `❯` mark over the answers, scroll a text that is longer than its room or move in your words. An arrow chooses nothing, and a marked answer is chosen by `Enter` or its number | `↑↓ Move`, `↑↓ Scroll` |
| `1` to `9` | card, overlay | Choose the answer with that number, or type the digit into your words | `1-3 Choose`, `1 Yes`, `3 No` |
| any letter | card, overlay | Open the line for your words with that letter. Your words are never a yes | `Type your answer` |
| `Enter` | card, overlay | Choose the marked answer, send what is chosen, or show the next part of a text you did not read to its end. The first `Enter` on your own words puts them on the send line in quotes, and the next `Enter` sends them. With nothing chosen, no mark standing and nothing left to read it does nothing | `Enter Choose Yes`, `Enter Send Yes`, `Enter Send No`, `Enter Read on` |
| `Esc` | card, overlay | Go one step back: the chosen answer, the opened text, then the card. The question waits | `Esc Change`, `Esc Fold`, `Esc Later`, `Esc Close` |
| `Ctrl+O` | card, overlay | Open the folded text of the card, or fold it again | `Ctrl+O Open all` |
| `Ctrl+]`, `Ctrl+5` | card, overlay | Fold the question away, and `Ctrl+]` brings it back. A plain terminal sends the same key as `Ctrl+5`. The folded question keeps its rows above the input at every size | `Ctrl+] Fold` |
| `Left`, `Right` | card, overlay, no words open | Change how long the chosen permission stands | `←→ Until` |
| `PgUp`, `PgDn` | card, overlay | Move up or down one page | none |
| `Ctrl+J`, `Shift+Enter`, `Alt+Enter` | card, overlay, words open | Add a new line to your words | `Ctrl+J New line` |
| the caret and delete keys of the composer | card, overlay, words open | Edit your words | none |
| `Ctrl+N`, `Alt+N` | card, overlay | Open the next question that waits on you | none |
| `Ctrl+X` | card | Take back the newest answer, while your words are empty | none |
| `Ctrl+T` | card | Show the steps of the run that asked. Closing the steps brings the card back with nothing chosen | `Ctrl+T Steps` |
| `Tab` | card | On a card with several questions, show the next question, or the Send screen once it is open. `Shift+Tab` shows the previous one. On any other card, give the keys to the bots list, with nothing chosen and your words kept | `Tab Next question`, `Tab Bots` |
| `Alt+S` | card | Fold the question away, as `Ctrl+]` does, and open the bots list. Closing the list on the same bot brings the question back | `Alt+S Bots` |
| `Ctrl+C` | card, overlay | Close the card | none |

Nothing is chosen when a card opens, so `Enter` sends nothing until you choose an answer. `Up` and `Down` move a `❯` mark over the answers and choose nothing. A number, `Enter` on a marked answer or a click chooses an answer, and the chosen answer or your own words stand on one short send line with `Enter to send` and `Esc to change`. A second `Enter` or a click on `Send` sends it, so every answer takes two steps. After an `Enter` that did something, a next `Enter` sends only 700 ms later, so a doubled or held key approves nothing nobody meant to approve. On a delete permission the command stands in red. A yes waits until the whole question and all it shows were drawn. Until then `Enter Read on` stands on one quiet row under the evidence on the screen and in the key line where one draws, and Yes cannot be chosen, while No and your own words work at any time. On a `PERMISSION` card typed words go back as a No with a reason: the button reads `Use No`, and the send line opens with `No, `, such as `No, “keep the newest one”`. When the whole text is a habit such as `y` or `yes`, `Enter` chooses Yes and sends nothing, and the next `Enter` sends it. A card that opened by itself takes no number in its first second without a key, its arrows do nothing and a letter or a paste goes to the message box. On the screen the quiet row under the lower rule reads `Nothing is chosen yet · 1-4 or ↑/↓ to choose · Esc for later` while nothing is chosen, with the numbers counting the offers. Once an answer is chosen it stands marked `❯` with `Enter to send   Esc to change` under it. On a card with several questions the row reads `1 of 3 answered · nothing is sent yet · 1-4 or ↑/↓ to choose · Tab for the next question · Esc for later`, and the tabs end on `✓ Send` once every required question has an answer. Where a key bar draws, the bar names the numbers first, such as `1-3 Choose`, then `↑↓ Move`.

### The Live View Keys

The live view shows the steps of one run. `Ctrl+T` opens it on the shown bot from the list, the page, the message box and the card of a question, and from the run detail on the run shown there. The view holds the keys alone, so each key of the page that still works has a row of its own here.

| Key | Action | Label |
|-----|--------|-------|
| `Up`, `Down` | Pick the step above or below | `↑↓ Move` |
| `Enter` | Open the picked step, or fold it | `Enter Open` |
| `Ctrl+O` | Open every step, or fold them again | `Ctrl+O Open all` |
| `Ctrl+F` | Find text in the steps | `Ctrl+F Find` |
| `n` | Go to the next older match of the find | `n Next` |
| `N` | Go back to the match before, a newer one | `N Previous` |
| `c` | Copy the whole picked step | `c Copy` |
| `PgUp`, `PgDn` | Move up or down one page, keeping one row in view | `PgUp/PgDn Page` |
| `Home` | Go to the first step | `Home First step` |
| `End` | Go to the newest step and follow it | `End Newest step` |
| `Ctrl+N`, `Alt+N` | Move on to the next question that waits on you, from inside the view | `Ctrl+N Next question` |
| `Alt+J` | Show the next bot, with the view open on its run | `Alt+J Next bot` |
| `Alt+K` | Show the previous bot, with the view open on its run | `Alt+K Previous bot` |
| `i` | Open the detail of this run over the view | `i Run detail` |
| `r` | Read the bots and the page again now | `r Refresh` |
| `?` | Open the key help panel | `? Help` |
| `Ctrl+C` | While the run works, ask whether it must stop. `Enter` stops it and `Esc` keeps it. Else close the view | `Ctrl+C Stop`, `Ctrl+C Close` |
| `Esc`, `Ctrl+T` | Close the view and go back to what was under it | `Esc Back`, `Ctrl+T Close` |
| `Ctrl+L`, `Ctrl+Z` | Repaint the screen, or suspend it to the shell | `Ctrl+L Redraw`, `Ctrl+Z Suspend` |
| `Ctrl+D` | Exit on a second press | `Ctrl+D Exit` |

The find line takes the place of the status line. `Enter` goes to the newest match and opens its step, then `n` and `N` step on. `Esc` closes the find and gives the view back as it was. `c` copies the title and everything that was kept of the step, also the rows a fold hides, with a line at each place where something was cut.

### The Composer Keys

| Key | Action | Footer label |
|-----|--------|--------------|
| any printable character | Add it to the message | `Type message` |
| `@` at a word start | Open the alias, id and file list; `Enter` inserts the highlight and sends nothing, `Esc` closes | `@ File` |
| `Enter` | Send the message. While a send is out, queue one line behind it. While the shown bot's question is open the words answer it | `Enter Send`, `Enter Answer`, `Enter Queue` |
| `Ctrl+J`, `Shift+Enter`, `Alt+Enter`, `\` then `Enter` | Add a line feed | `Ctrl+J New line` |
| `Up`, `Down` | Move the caret between draft rows, or recall a sent line at the first or last row | `↑↓ History` |
| `Ctrl+F`, `Ctrl+O` | Search the transcript, or open the output of every group and command on the page while any stands folded, and fold them all when all stand open | `Ctrl+F Search`, `Ctrl+O Output` |
| `Ctrl+R` | Search the sent history newest first | `Ctrl+R Search history` |
| `Left`, `Right`, `Home`, `End`, `Ctrl+A`, `Ctrl+E` | Move the caret one character or to the line ends | `←→ Home End Move`, `Ctrl+A/E Line ends` |
| `Ctrl+W`, `Ctrl+K`, `Ctrl+Y` | Delete the word before the caret or to the end of the line, and put the killed text back | `Ctrl+W Delete word`, `Ctrl+K Delete to end`, `Ctrl+Y Put back` |
| `Alt+B`, `Alt+F`, `Alt+D` | Move one word back or forward, or delete the next word where the terminal sends Option as Meta | `Alt+B/F Word`, `Alt+D Delete next word` |
| `Ctrl+U` | Clear the draft and keep it as the newest history line | `Ctrl+U Clear` |
| `Ctrl+G` | Open the draft in `VISUAL`, else `EDITOR` on an owner-only temp file | `Ctrl+G Editor` |
| `Ctrl+S` | Set the draft aside, bring it back or swap it | `Ctrl+S Stash` |
| `Backspace` | Delete the character before the caret, or the whole paste chip | `Bksp Delete` |
| `?` on an empty draft | Open the key help panel | `? Every key` |
| `/` on an empty draft | Open the command menu. With text typed `/` is a letter | `/ Commands` |
| `Esc` | Leave typing and keep the draft. A send that is out goes on | `Esc Read` |
| `Ctrl+C` | While a run of the bot works, ask whether it must stop. Else leave typing and keep the draft | `Ctrl+C Stop`, `Ctrl+C Leave` |
| `Ctrl+N`, `Ctrl+X`, `Ctrl+T`, `Alt+S`, `Ctrl+P`, `Alt+Up` | Work as on the page. `Ctrl+X` needs an empty message | none |
| `Tab` | Leave typing, keeping the draft, and open the bots list | `Tab Bots` |

### The Palette, Help and Health Keys

The command menu filters its entries on every printable character, deletes with `Backspace`, moves with `Up` and `Down` and runs the highlighted entry on `Enter`. Names that start with the typed letters stand first. On a conversation page the slash list under the input draws at most five rows, three columns in so it stands under the words you type, or in the first column on a screen under 40 columns. The chosen command wears a `→` mark in front of its name, and when more commands match than the list shows, a quiet count row such as `(1/23)` closes it. A verb entry (`run`, `stop`, `pause`, `resume`, `enable`, `disable`) waits on a confirm line until `Enter`. `Esc` steps back from that line and else closes the menu. Each verb entry says in words what it does, such as `hold its schedule`. Its confirm line asks and says what follows, as `Pause digest?  Its schedule stops until you resume it`, and the row under it holds the real command. `y` does nothing there. A run entry reads by its age and how it ended. The menu also holds `edit`, `refresh`, `rename` and `fields`, `ask why` after a failed run, `steps`, `permissions` for the page of what runs without asking, `take back` while an answer can be taken back and `no questions` while the shown bot's oldest open approval can take it. `no questions` says yes to that question and to the same kind for one hour, 20 times at most, after its confirm line. It is never offered for paying, sending, merging, deploying or credentials. The menu lists the keys of the context it was opened from, one `answer` entry per waiting item oldest first, the shown bot's named conversations as `<name>: <title>`, the health and settings lists, and the print command.

The help panel scrolls with `Up`, `Down`, `PgUp` and `PgDn` and says `↓ <n> more lines` while more is below. `?`, `Esc` or `Ctrl+C` closes it. The health list moves its pick with `Up` and `Down`, opens the picked row with `Enter`, and closes on `Alt+E`, `Esc` or `Ctrl+C`. On it `i` names the item that holds a bot and the launchd jobs it lost, or leaves them out again (`i Show ids`, `i Hide ids`), and they are left out each time the list opens. The settings list takes typing as a search over the setting names, deletes with `Backspace`, changes the picked setting with `Enter` or `Space`, and closes on `Esc`, which clears the search first.

### The Permissions and Elsewhere Keys

| Key | Context | Action | Footer label |
|-----|---------|--------|--------------|
| `Up`, `Down` | permissions | Pick the permission above or below | `↑↓ Move` |
| `x` | permissions | Ask whether to take the picked permission back. `Enter` takes it back and `Esc` keeps it | `x Take back`, `Enter Take back`, `Esc Keep` |
| `Enter` | permissions | Open the steps of the run that used it last, or the question it came from | `Enter Last use` |
| `c` | elsewhere | Copy the commands that open the other repository | `c Copy` |
| `Esc`, `Ctrl+C` | permissions, elsewhere | Close the page and go back | `Esc Back`, `Esc Bots` |
| `Ctrl+N`, `Alt+N`, `Ctrl+P`, `Ctrl+L`, `Ctrl+Z`, `Ctrl+D` | permissions, elsewhere | Work as on the page | none |

### The Footer

A conversation draws no status bar and no key legend. Its foot is the input between two full-width rules, with two quiet lines under them. The first names the repository folder, the branch and the shown bot at the left, and while another bot waits for you it carries the cue `? <bot> needs you · /bots or Option+N` at the right edge (`Alt+N` off macOS). A warning, such as a listener that is down or a read that failed or went stale, takes the left of the line while it stands. The cue never moves the focus or the draft, it stands down while the bots list or the health list is open, and under the settings list and on a run's page it reads `? <bot> needs you · Ctrl+N`. The health list names its listeners itself, so the listener warning stands down there as well, while a failed or stale read still shows. The second line holds the tokens the run took in and gave out and their cost at the left, such as `↑74k ↓214 · $0.04`, and the model with its effort at the right, such as `deepseek-v4.1-flash · high`, each left out where the app does not know it.

The help panel, the permissions page, the page of a question in another repository and the live view keep the status bar, and so does a question that takes the whole window. It opens with a chip that says where you are: `READ`, `ANSWER`, `MENU`, `HELP`, `LIVE` or `STEPS`. `READ` names a page at rest, `ANSWER` an open question at every step, `MENU` the command menu and `HELP` the key help panel. The live view reads `LIVE` while its run works and `STEPS` once it is over. The chip is bold, drawn on a band where a band draws and in reverse video where none does, and `ANSWER` uses the question band. To the right of the chip stand the keys of that place, four blanks apart and two below 40 columns, with the key that is needed most first. That is `Enter`, except where a question waits for its answer (`Ctrl+N Answer` in the live view), on the page of permissions and where `Enter` does nothing.

On those screens a row too narrow for its keys gives way in a fixed order. First `↑↓ Move` or `↑↓ Scroll` goes. Then each word takes its shorter form and the keys go from the last, and the longer words come back where they fit. The first key and `Esc` never go. When those two do not fit beside the chip the chip goes. Keys the table binds but the footer does not name stay live and appear in the help panel.

When the status line needs room it is measured first and keeps it before every key but the first. A status too wide to stand beside the chip and that key is cut with `…` to the room that key leaves. It is dropped where that room is under 12 columns. Only the exit hint may take the place of the first key. At its right end the bar says one thing per frame: the exit hint, a toast, the first line of a failure with its re-run command, the warning the header line could not hold or a run that just finished, and nothing when none of those applies.

---

## 3. GLYPHS AND COLOUR

A glyph is shorthand for a state and is never the only thing that says which state. The status words on the row name the state in words, so a reader whose terminal renders a glyph as a box still reads the state.

### The Row Markers

| State | Unicode | `--ascii` | What names the state beside it |
|-------|---------|-----------|--------------------------------|
| `needs_you` | `?` | `!` | The status words `Needs you` on the row, with the question behind them |
| `working` | `◐` | `*` | The status words `Working` on the row, with the step and age |
| `scheduled` | `◌` | `o` | The status words `Scheduled` on the row |
| `done` | `✓` | `+` | The status words `Done` on the row |
| `stopped` | `⊘` | `-` | The status words `Stopped` on the row |
| `failed` | `×` | `x` | The status words `Run failed` on the row |
| `recurring` | `↻` | `r` | The status words on the row |
| unknown | `◇` | `?` | The raw state word |

### The Other Glyphs

| Glyph | Unicode | `--ascii` | Where it draws |
|-------|---------|-----------|----------------|
| Prompt mark | `❯` | `>` | The composer's prompt and the chosen answer on an open question screen |
| Pick mark | `›` | `>` | The picked row of the bots, health and settings lists |
| Rule | `─` | `-` | The two rules around the input, the pane rules of the screens that keep them, the question's rules and the rule over a docked panel |
| Dashed rule | `╌` | `-` | The rules around the asked text in a prompt |
| Reply mark | `●` | `=` | What the bot says in the steps view and in the steps under a run at work |
| Nested mark | `⎿` | `\` | A command hung under the check it closes on the first-run page |
| Separator | `·` | `-` | Between two parts of one line |
| Arrow | `→` | `>` | Facts under a turn |
| Arrows | `↑` `↓` | `^` `v` | The transcript's markers and the composer's hidden-row counts |
| Ellipsis | `…` | `...` | The end of a line cut to its width |

`--ascii` draws every cell as ASCII. The per-site choices pick the glyphs they know, and a last pass over the frame replaces whatever is left with its stand-in, so no path that draws can leave a byte at or above 0x80 on an ASCII screen.

### Colour Is Never the Meaning

The sheet names one colour per meaning and holds three values for it, and the tier is read once at start. `COLORTERM` naming `truecolor` or `24bit` takes the 24-bit values, a `TERM` that holds `256color` takes the indexed ones, and every other terminal takes the 16 words. The values are those of the Orca theme, and the full token table is in the crate's `design-system/DESIGN.md`.

| Meaning | 256 colours | 24-bit | What carries it with no colour |
|---------|-------------|--------|--------------------------------|
| Text | 255 | #f0f0f0 | The text itself |
| Secondary text | 247 | #a1a09f | The dim weight |
| Faint meta, times and hints | 247 | #a1a09f | The dim weight |
| Rules | 238 | #3f3f46 | The rule glyph |
| Link and prompt accent | 153 | #a5d5fe | The link text and the prompt title |
| Needs you | 229 | #fefdc2 | The `?` mark and the words `need you` |
| Working | 153 | #a5d5fe | The `◐` mark and the working verb |
| Done | 155 | #b4fa72 | The `✓` mark |
| Error and failed mark | 209 | #ff8272 | The `×` mark and the failure words |
| Stale warning | 178 | #eab308 | The stale word and age |
| Selection band | 235 | #2a2726 | Reverse video in 16-colour and mono |
| Operator line band | 234 | #221f1e | The name `You` over the lines |

`--mono` drops every colour and every background and keeps the weights, so the bold and the dim still say what the colour said. The binary also draws mono when `NO_COLOR` is set to a non-empty value, when `TERM` is `dumb` or when stdout is not a terminal. A mono frame is the same frame with the same glyphs and labels, which is the test of whether colour was carrying meaning.

The selection band draws behind the picked bot in the list and the picked row or entry of an open card, prompt or menu, and a warning is its own words.

Every runtime string passes through one sanitiser before it reaches a cell. Each control character and each bidirectional override is replaced, and ordinary Unicode is kept, so a payload cannot move the cursor or reorder a cell.

### Surfaces and Links

The screen paints two fills: the selection band behind a picked row and the band behind the operator's own chat line. Each surface is a fill with five inks chosen against it, and a part draws through `Look::on(surface)` so the roles move with the fill. Fills draw only at 256 colours and truecolor; a 16-colour, mono or `--ascii` frame keeps the page.

An `http` or `https` link in a reply, a detail block or a conversation field is wrapped in an OSC 8 pair only when `TERM_PROGRAM` is `Orca`, `iTerm.app`, `WezTerm` or `ghostty` and the frame is neither mono nor ASCII. Every other scheme stays plain text.

---

## 4. PANES AND COMPONENTS

### The Bands

A conversation takes the whole terminal at every size. No header line, no status bar, no pane title row, no outer rule and no side margin stands around it. The transcript opens on a blank row and the day line, and the input stands at the foot between two rules with two quiet lines under them. The help panel, the permissions page and the page of a question in another repository keep the three bands: the header line on the first row, the status bar on the last row and the body every row between. The bots, health and settings lists stand in the place of the input with the transcript above and the two footer rows under them, and a run's page carries its own hint line, input and footer rows. The live view draws a header line from 100 columns and keeps its status bar at every width.

| Band | What it draws |
|------|---------------|
| Header line | On the screens that keep it: at the left the brand `BOTS`, what waits, what failed and any warning. At the right one thing: a send that failed, the way to take an answer back, the key to the next question or the read age |
| Body | The shown bot's page, the bots, health and settings lists in the place of the input, an open question standing as a screen in the place of the input and any open sheet or panel. The live view takes the rows under the header line from 100 columns and the whole window below that |
| Status bar | On the screens that keep it: the chip and the keys of the place at the left and one status line at the right |

Nothing is drawn until the first resize arrives, so the frame before the loop knows its size stays empty.

### Synchronized Output

On a terminal each drawn frame sits in a DEC mode 2026 bracket, so a wide redraw never shows a half-painted frame. A stdout that is not a terminal sees neither sequence.

### The Header Line

A conversation draws no header line, and neither do the bots, health and settings lists or a run's page. The help panel, the permissions page and the page of a question in another repository keep it, the live view draws it from 100 columns, and a question that takes the whole window draws it only in the rows the question leaves above itself. Where it draws, it opens with ` BOTS` in bold and then names what needs the operator: `1 needs you` or `<n> need you` in the needs-you ink, of the bots that wait, then `<n> failed`. While the first read of the questions has failed it reads `Questions not read` in place of the count, at every width, because silence would read as nothing waiting. A warning follows: `status failed` when the status read failed, `stale <age>` when the index is stale or a `listener` flag naming each flagged state and its channels when a listener is credential-rejected, halted, down or degraded. From 60 columns `<n> waiting elsewhere` comes last, when other identities hold waits. Below 40 columns only the first count stands. A warning the line has no room for moves to the status bar.

The right end holds one thing, the first of these that applies:

| What it says | When |
|---|---|
| `Not sent: <bot>` | An answer did not leave after its card was left |
| `Ctrl+X Take back <bot> 8s` | The newest answer can still be taken back and another bot is shown. Below 60 columns `<n> failed` gives way for it |
| `Ctrl+N Next question` | A question waits that is not the open one. A narrower line reads `Ctrl+N Next`, then `Ctrl+N` |
| `Updated 2m ago` | From 60 columns, once the reading is a minute old and no warning stands |

The key to the other view stands in the footer only.

### The Open Bots

Bots stay open in an order, and `Ctrl+Left`, `Ctrl+Right` and `Ctrl+W` use it: the arrows show the previous or next open bot and wrap, and `Ctrl+W` closes the shown one outside text entry. No row draws the open bots, and nothing on the page shows or closes one by mouse. The bots list reaches every bot by key. The open bots are session-local and never persisted.

### The Bots List

The bots list opens with `Option+S` (`Alt+S` off macOS), `Tab` or the `/bots` command. `Esc` clears the search, else closes the list and gives the draft, the caret, the scroll and the mode back unchanged. On a conversation it stands in the place of the input between two rules, as tall as its content, with the transcript above it and the two footer rows under them. Where the rows above would keep fewer than three transcript rows, no page stands above it. No width draws a bots column beside the page, and a click or the wheel outside the list does nothing.

The list opens on a title row that names how many bots there are, `Bots (3)`, with `? <n> needs you` at the right edge while bots wait and ` · stale` while a board read failed. Under it a keys row names the keys, `type to search · ↑↓ move · Enter open · / actions · Esc close · Ctrl+N next question`, and a narrow row drops `↑↓ move` first. While you type, a search line opened on `>` stands under the keys row and narrows the list to the bots whose name or id holds the text, and `Nothing matches <text>.` says when none does. The list is flat: every bot takes one row under no heading, and what acts on a bot stands in the command menu behind `/`. While the first read of the questions has failed, a bot the status read names as asking says `May need you`.

A bot takes one row: the `›` pick mark on the picked row, which also wears the selection band, its state mark, its shown name, which is its alias when it has one, its status in whole words with the news behind it while that fits, and its age at the right edge, with the word `new` before the age while its last run ended unseen. A name too long for the row keeps its start and its ending with `…` between them. `NO QUESTIONS` stands on the row while a permission for every question stands. News that does not fit the main row stays off it whole and wraps on the rows under the bot, indented under the name, so no row cuts it with an ellipsis. The news says what the bot needs or did:

| State | What the news says |
|---|---|
| Needs you | The sentence the bot asks with, which is the last one when the question ends on `?` and else its first line |
| Failed, Done | The reason it failed or the step it ended on |
| Working | The current step, such as `Run npm test`, `Edit src/app.rs` or `Think` with the first line of a thought |
| Scheduled | Its schedule |
| Idle | Its state word, when there is one |

A working bot that brought no new step for more than five minutes says `No new step for 6m` in place of the step. A run whose steps nobody keeps draws its age alone, so it is never said to lack a new one. The news never shows the bot's output. A list taller than its rows scrolls so the picked bot stays in view, with `↑ <n> more` above and `↓ <n> more` below. `Enter` opens the picked bot and closes the list. A click picks a row, and a click on the picked row does what `Enter` does.

### The Bot Page

The page is one timeline, newest at the bottom, and it takes the whole terminal at every width. No name, schedule, permissions or unread row stands above it: the transcript opens on a blank row and the day line, and its first words are the day the page's turns belong to. No schedule line draws on the page. The bots list shows a scheduled bot's schedule on its row, and editing and pausing the bot stand in the command menu.

Then come the operator's messages, the bot's replies, runs and questions in time order. A blank row and a day line, `Today` or the date, stand above the first row of each day at every width. A turn draws no head row with a time and a name while only one speaker talks. The operator's words stand on the `#221f1e` band across the whole width and open on the prompt mark. A plain reply opens on the round reply mark. A reply that carries a state hangs its mark in the gap before the text column: `?` for a reply that needs you, `⊘` for a run the operator stopped, `×` for a failed run and `◇` for a role this build does not know. Where a second speaker talks in the same conversation, each turn names its speaker quiet on a head row of its own, with a blank row above it. A turn ends on one quiet closing line with the star in the mark's column: `✻ Turn took 21s (8 steps · 13:29)` names how the turn ended, how long it took, the steps it took and its clock time. A failed turn ends in the failure ink with its reason, and the newest failed run adds the hint `/ask why for the reason`. A stopped turn ends quiet. A narrow row gives up the step count first, then the clock, then the reason. No run row with a clock stands above the work.

**The run at work.** A run at work draws no row of its own in the transcript. The working line above the input is the only row that says a run works, and it stands for every run at work of the shown bot, also one this app did not send. It reads ` ✶ Running grep -rn applyDiscounts src… (36s · ↓ 52 tokens · 4 steps · Ctrl+T shows them)` when the runtime reports a step, and ` ✻ Working… (12m)` while it names no step, its star stepping through ✻ ✽ ✶ ✢. The time in brackets counts from the run's own start, and a send counts from its own start until the page names the run it began. The facts give way on a narrow row in a fixed order: the step count first, then the tokens, then the key's word, which reads `Ctrl+T steps`. While the bot's open question stands in place of the input there is no working line. Any other run closes its turn on the same line. A run that stopped to ask says so there, `Asked you a question` or `Asked for a permission`, and one whose wait ran out says `The permission expired` or `The question expired`. The steps of a run stand in the transcript where the run stands, at the column of the messages: the mark at column 1 and the words at column 3, at every width. One blank row stands between two steps, also around an edit. A window with room draws the steps whole. A thought opens on `∴` and spoken words on the reply mark. A tool opens on one quiet line with a dot in the ink of its state, its verb in bold and what it did. Reads, searches and commands in a row fold into one sentence behind one dot, such as `Read 2 files, ran 1 shell command`. A failure turns the dot red and the sentence says `1 failed`. A task that repeats the message is not drawn. An edit never folds and keeps its changed lines. No tool draws a box or a ground colour, and only the rows of a diff stand on a ground. An added line keeps its green number and sign on a faint green ground and a removed line its red number and sign on a faint red one, its code draws in the colours of its language, and the lines around the change stay quiet grey. The head of an edit counts its changes as `+3` in green and `-1` in red, and without colour the signs `+` and `-` say it. The newest edit stands whole even past the room of the block, and a row counts the steps left out, such as `1 step not shown` or `6 steps not shown, 1 failed`. A small window draws one line a step instead: four steps on a wide page and three on a narrower one, which is every page below 60 columns. The newest thought is always one of them, since it says why the steps after it are taken. There a thought opens on `∴ Think`, spoken words on `Says` and a tool on its verb, such as `Run`, `Read` or `Edit`. From 24 rows the newest thought may take two rows on the wide page, and every other step takes one. The wide page also counts the steps on the row of a run that ended. The block goes when the run ends.

**Questions.** The shown bot's oldest open question stands as a screen in the place of the input, between two rules, with rows of the conversation above it and the page's two footer rows under them. It opens on a header that names the bot and what it asks, ` shop-helper asks`, ` shop-helper asks 3 questions` for several in one ask, or ` shop-helper wants to delete` for a permission, with the deadline `Expires in 23h` at the right edge. Under it stand the question in the bot's words, what it shows, such as the command and where it would run, and the numbered answers, each with its description indented under it. Nothing is chosen when it opens. While it waits, the talk above carries the rows `● Ask 1 question`, or `● Ask <n> questions` for several in one ask, or `● Ask permission to <deed>`, with the quiet line `✻ Waiting for your answer (asked 13:44)` under them. An answered question stays in the talk as one row such as `21:14  ✓ You said yes, this one time` for a yes that holds once, or `21:14  ✓ You said yes` for a standing one, with the question and what it showed under it and `Take back` while that is still possible.

The question opens by itself when the page holds the keys, the message box is empty and nothing else is open, and it is the shown bot's oldest one that can still be answered. Another bot's question never opens this way. One closed with `Esc` stays closed until the next-question key, a click on it, `Enter` in the message box or `Ctrl+]`, which folds the open question away and brings it back. Nothing is chosen and nothing is sent by opening it.

The screen draws one rule above and one below across the full width, with no box, no title rule, no close button and no key bar of its own. Only when the screen cannot hold what an answer needs, in a small window or under a very long question, the question takes the whole window, with the header line above it where it leaves rows and the answer keys on the status bar under it. From top to bottom the screen stands:

- the header ` <bot> asks`, ` <bot> asks <n> questions` or ` <bot> wants to <deed>`, with the deadline at the right edge. On a narrow window the deadline stands above it when both do not fit in one row
- for several questions in one ask, a row of tabs from `Question 1` to `Question 8` and `Send`, with `■` on each answered question and `✓ Send` once every required question has an answer
- the question in the bot's own words
- what the bot wants to do, such as the command and where it would run
- the numbered answers, each with its description indented under it. On a permission these are `Yes`, a yes that also skips the same question for a time and a No with a reason. Where no such permission can be given the second row says why
- while nothing is chosen, one quiet row under the lower rule that names the keys, such as `Nothing is chosen yet · 1-4 or ↑/↓ to choose · Esc for later`

Only the text scrolls. While part of it was not drawn it ends on `↓ N more lines` and Yes cannot be chosen, with `Enter Read on` on one quiet row under the evidence on the screen and in the key line where one draws. A yes that waits for the folder the command runs in says so in a status row, since no other row gives that reason. Expired and withdrawn questions fold into one line on the page with their counts and the hint `/expired shows them`, and an opened line takes `▾` with the questions as cards below it. A withdrawn card reads `Withdrawn · <cause>` and takes no answer.

When the bot's conversation holds no turns, the page draws its welcome block instead: a blank row, the app's name ` bots`, a blank row, the keys that matter, `/` for commands, `/bots` to see all N bots, `Ctrl+N` to open the next bot that needs you, `Ctrl+T` to read each step and `Ctrl+D` twice to leave, then one sentence, `<bot> has no conversation yet. Write a message to start one.` A failed conversation read draws the failure state: `Could not load <bot>` in bold, the cause line the read came back with and in the quiet ink `r Retry · d Technical details`, with no send offered. Where a letter on the page is text the line reads `Ctrl+P refresh · Ctrl+P fields`, because the menu holds the two under those names.

**The rows above the input.** Fixed rows stand between the transcript and the top rule of the input and do not scroll. From top to bottom they are the notice, the held step, the search line or the rename prompt, the queued line, the file list, the folded question and the working line. A row stands only while there is something to say. The working line is the last fixed row, and from 24 rows one blank row stands above the working line and one stands between it and the input's top rule. It names the running command when the runtime reports it, and a click on it opens the steps. The steps of the run at work stay in the transcript. The queued line reads ` Queued: <line>` with ` ↳ Sends when this reply is in · Alt+Up takes it back` under it, and on a narrow window the key leaves before the words of the message. A question folded away with `Ctrl+]` keeps its rows on every size while no list is open: `? <bot> asks` with the deadline at the right edge, the question, and `Ctrl+] brings it back · typing does not answer the question`.

**The composer** stands at the foot of the page between two full-width rules with `❯` in front of the draft, and two quiet footer lines stand under them. The input grows to 30 percent of the terminal rows, at least five, so twelve rows at 40 and seven at 24, and the transcript keeps its rows above it. An empty input draws the bare ` ❯ ` and no words. Words stand only while a question of the bot waits that is neither folded away nor put off, when the input reads `Answer <bot>`, or while a refusal holds the input, which then reads the refusal. A screen that is not a conversation and keeps a framed input reads `Message <bot>`, or `Answer <bot>` while a question waits. The rules carry the hidden-row counts and the word `stash` when one stands. The first footer line names the repository folder, the branch and the shown bot, and while another bot waits it carries the cue `? <bot> needs you · /bots or Option+N` at the right edge. The second holds the tokens and cost at the left and the model with its effort at the right. While the shown bot's question screen is open the input is not drawn: the screen stands in its place, and the draft is kept and comes back with the input when the question is folded away.

### The Live View

`Ctrl+T` opens the steps of one run: the run at work, else the bot's newest one. The view reads them as they arrive and keeps the newest step in view until you move. The title and the chip read `LIVE` while the run works and `STEPS` once it is over.

| Width | What it draws |
|---|---|
| from 100 columns | The header line stays and the view takes the rows under it |
| 60 to 99 | The whole window. From 24 rows and with two bots or more, a line under the title names the other bots |
| below 60 | The whole window, without clock times and with the file name of a path alone |

The title names the bot, from 80 columns with the runtime and the run's time, and says who needs you with `Ctrl+N Next` where the header line does not. Each step takes one row with its mark, its verb, its title and one fact at the right edge, such as `exit 1`, `4.2s`, `+12 -3` or `38 lines`. Folded it shows the news of the step under that row: the last line of a command, every changed line of an edit or the first rows of a thought. A folded thought keeps ten rows, six in a window under 60 columns or 24 rows and two under 12 rows. `Enter` opens it to everything that was kept. A diff that also holds changes of earlier steps opens on `all changes so far`.

The status line says how the run stands, how many steps it took, how many failed once it is over and the tokens it used. A view that follows ends that line on `following the newest`. A view you moved stands still while steps arrive, names the picked step as `step 12 of 38` and says how many came since, with `End Newest` as the way back. A new run is named there too and does not move a held view.

The view says what it cannot show in words: thinking the model does not share, steps that were not kept, lines that could not be read or a bots runtime without steps. An open question always goes first, so it closes the view, and a run that ended on a question shows that question as its last row.

### The Status Bar

A conversation draws no status bar, and neither do the bots, health and settings lists or a run's page. On the screens that keep one, its left end holds the chip and the keys of that place, in the order and with the short forms of [The Footer](#the-footer). Its right end draws one of: the exit hint, a toast, the first line of a failure with its re-run command while it fits, the warning the header line could not hold, or a finished run (`✓ hello done` or `× hello failed` for five seconds, several runs counted as `+1`). With nothing to say its right end is blank.

### The Sheets and Panels

The command menu and the help panel dock under a rule at the bottom of the page, and the conversation fields dock above the input while the page is a conversation. The page of permissions, opened from the command menu or `Alt+P`, takes the page's place and lists what runs without asking and what ended. The page of a question in another repository takes the page's place too. It says which repository waits and holds the commands that open it.

The health list stands in the place of the input with the transcript above it and the two footer rows under them. Its title row reads `Health` with the count of problems at the right, `3 problems`, and a calm list counts none. Under it a keys row reads `↑↓ move · Enter open · i show ids · Esc close`. Each row names a bot that needs you with its question and age, a bot with a setup fault with the cause and the fix indented under it, `to fix it, run:` and the command in full, or a listener flag such as `× listener down: telegram`. With nothing to look at it says `Every bot is fine.`

The settings list stands in the same place. Its rows name the settings Theme, Mouse, Notices, Motion, Glyphs and Editor with their values, and the picked row wears a `→` mark. Under the rows a quiet line explains the picked setting, such as `Colours of the screen: dark or mono`, and the hint reads `Type to search · Enter/Space to change · Esc to close`. A change acts at once and is kept in `skilled-bots/ui.json` in the user's config folder. A start flag, `NO_COLOR` or `BOTS_NO_MOTION` wins over the file and locks its row for that start, and the row says so, `<source> wins this start`. The Editor row names the editor the app would open and never changes on screen.

A run's page stands on its own, with no header line and no status bar. Its rows read as a transcript from the top: each step with its mark, the delivery or the failure indented under it, the answer, then the facts the run left, `◉ Kept: 2 files changed, 14 lines added`, `◉ Folder: <tree>` and `◉ Branch: <branch>`. The turn closes on `✻ Run failed after 4m 12s (24 Nov 21:50 · 2 of 3 runs done since approval)`, with the run id under it. Before the detail lands the body reads `Reading run <run-id>.`, and a failed read reads `The run read failed: <error>`. Under the rows stand the hint ` /ask why for the reason · Ctrl+T shows the steps · Esc goes back`, with `/ask why` only for a failed run, and the input with its bare `❯` between two rules, then the two footer rows. A character typed or pasted leaves for the message box of the run's bot. A page with more below counts the rows left and names the key that reaches them. The first-run page wraps its commands. Confirm lines wait on `Enter`, until `Esc` steps back.

### The Too-Small Screen

Below 24 columns or 8 rows the frame draws one line and nothing else: `Too small <cols>x<rows> · needs 24x8 · Ctrl+D Exit` where it fits, the shorter forms from 23 columns. `Ctrl+D` is the only key bound there.

### The Mouse

While the screen captures the mouse, a wheel step scrolls the open list, the text of a card, the steps of the live view or the timeline. A click on a row of the bots, health or settings list picks it, and a click on the picked row does what `Enter` does. On the screens that draw a status bar a click on a footer label runs that key, a click on an answer of a card chooses it and never sends, and a click on a question tab moves to that question. In the live view a click on a step picks it and opens or folds it, and a click on `End Newest` follows the newest step again. A click on a resting question opens it, and a click on the working row above the input opens the steps of the run. No row of open bots draws, so no click shows or closes one. A drag selects text and copies on release, a double-click selects a word, path or link and a triple-click selects a line. `Ctrl+Shift+C` copies again and a `Cmd`-click (`Ctrl`-click off macOS) opens an `http` or `https` link. The terminal's own selection still works with the native key named in the help panel. Under `--no-mouse` the screen never captures the mouse.

---

## 5. THE PAYLOADS

The binary speaks `contract 2` and checks every payload's `version`. A newer version is a failed read and the last rows stay on screen with their stale note. An unknown enum value is kept as its raw text and drawn with `?`; an unknown field is ignored.

| Read | Argv | Payload shape |
|------|------|---------------|
| Status | `bots status --json --repo <checkout>` | `version`, `builtAt`, `updatedAt`, `stale`, `rows[]` (botId, state, flags, path, pathState, previousPath, launchd, reinstall, fix, heldBy, lastRun), `listeners[]`, `checkout` (`identity`, `bots`, `lastBot`, `aliases`, `waiting_elsewhere`) |
| Activity | `bots activity --json --repo <checkout>` | `version`, `groups[]` with `title` and `rows[]` (botId, state, at, actor, runId, schedule, progress). `progress.step` of a working row (`kind`, `title`, `since`, `running`) is the current step of the bots list |
| Inbox | `bots inbox --json --repo <checkout>` | `version`, `items[]` (id, botId, kind, question, state, at, options, expiresAt, createdAt, answer, grants) |
| Routines | `bots routines --json --repo <checkout>` | `version`, `routines[]` (botId, what, starts, does, until, untilMetAt, failureStreak, nextFireAt, lastRun, lastFire, missed, switch) |
| Board | `bots list --json --repo <checkout>` | `version`, `rows[]` (id, group, openItems, schedule, nextFireAt, lastRun), the bots list |
| Show | `bots show --json --repo <checkout> -- <bot>` | `version`, `botId`, `transcript`, `runs`, `items`, `truncated`, `entries[]` (schedule, run, message entries) — the bot page timeline |
| Steps | `bots show --follow --jsonl [--run <run>] [--after <seq>] --repo <checkout> -- <bot>` | One JSON record per line for as long as the run works: `run`, `task`, `thinking`, `say`, `tool`, `plan`, `usage`, `note`, `gap` and `end`. The live view and the block under a run at work |
| Chat transcript | `bots chat --transcript --json --repo <checkout> -- <bot>` | `version`, `conversationId` and `messages`. A named conversation adds `--conversation <name>`. |
| Chat list | `bots chat --list --json --repo <checkout> -- <bot>` | `version`, `botId`, `alias` and `conversations[]` (conversationId, lastMessageAt, title, titleSource) |
| Grants and run detail | `bots grants list --json`, `bots runs show --json -- <run-id>` | The live grants and one run's detail for the menu, run-detail sheet and revoke confirm |

One refresh is one call: `bots inbox --json --with activity,status,list,chat,show --bot <bot> --repo <checkout>`, with `--conversation <name>` for a named one. Its document carries each part's `code`, `stdout` and `stderr`, the inbox part first. A part that fails marks only its own surface. A document that does not parse or a child that fails gives every read the same error. An older bots command refuses the call with exit 2, and each read then goes out as its own call. A failed read never blanks a pane that has rows.

---

## 6. THE THREAD MODEL AND THE ANSWER PATH

### The Threads

| Thread | Runs | Owns |
|--------|------|------|
| Event loop (`app.rs`) | Draws frames and reduces messages | Never blocks on a child or a read |
| Input (`event.rs`) | Reads keys, pastes, mouse and resize | Sends `Msg` on the one channel |
| Read worker (`data.rs`) | Status, activity, inbox, routines, board, show, chat transcript and list, plus flag verbs | One child at a time, each under the read deadline |
| Follow worker (`data.rs`) | One `bots show --follow` call at a time | Its child ends with the view or, once the view is closed, with the run. Leaving the app ends it too |
| Chat send worker (`data.rs`) | One `bots chat --message -` run | Its own process group, stdout closed and stderr to an unlinked temp file |
| Measured writes | `answer`, verb writes and grant revokes | Detached or bounded as the write requires |

### The Poll and Answer Path

The screen polls every 5 seconds while something changes and every 10 once a poll found nothing new. A key pulls the next poll to at most 5 seconds away. After five minutes without a key, a click, a paste or a landed write, a poll that found nothing new waits 30 seconds, so a new question can ring that much later. The first touch reads at once, and no poll waits that long while a chat send is out. The first poll asks for status alone to learn the own identity. Later polls read the inbox, activity, status, the board and the shown bot's page and transcript in one call. The live permissions have a call of their own, at most every 30 seconds.

The question screen answers in place in two steps: the arrows move a mark over the offers, a number, `Enter` on a marked answer or a click chooses an answer, and the chosen answer or own words stand on the send line first. A second `Enter` or a click on `Send` sends it, and after an `Enter` that did something a next `Enter` sends only 700 ms later. `Esc` takes the choice back. The next-question key moves on to the next waiting question and shows its bot. A landed answer closes the card at once before the next inbox read. A send runs on the chat worker and lands in the bot's own conversation even while another bot is shown. The write goes to `bots answer --scope <scope> --repo <checkout> -- <item-id> <text>`, with `--scope always --expires <hours>` for a grant.

### Quitting

`Ctrl+D` exits on a second press everywhere but too-small. It exits at once in too-small with no exit hint. `Ctrl+C` does the same in the bots list and on a page with no run at work. The first press draws the exit hint naming a queued line or unsent draft first. While a run of the shown bot works, `Ctrl+C` asks whether it must stop and a second `Ctrl+C` leaves the screen. Quitting never waits for a chat send: the run continues and its reply lands in the conversation file. The terminal guard restores raw mode, the alternate screen, the cursor, focus reports and mouse capture on every exit path, panic included.

---

## 7. THE SIZE FLOOR

The frame draws from 24 columns by 8 rows. Below either bound it draws the one too-small line and binds only `Ctrl+D`. A conversation takes the whole terminal at every size at or above the floor: no width draws a bots column beside the page, and a narrow window changes how text wraps and nothing else. The help panel, the permissions page and the page of a question in another repository keep their header line, status bar and pane rules, and from 24 rows a pane draws its title row under a rule. The bots, health and settings lists and a run's page draw none of them.

| Size | What it draws |
|------|---------------|
| 24x8 | The conversation at the floor, its input between two rules and the two footer lines under them |
| 46x36 portrait | The same page, with the text wrapped to the narrow width |
| 80x24 | The same page at a common laptop size |
| 120x40 | The same page wide |
| 200x60 | The same page at the widest size, unchanged but for the wrap |

The phone picture set uses 46x36 portrait and 92x12 landscape grids, and the conversation draws the same page on both, with the text wrapped to each width.

---

## 8. RELATED RESOURCES

- The crate README at `.skilled/skills/system-skilled-bots/app/README.md`: build, flags, keys, exit codes and the screen look.
- The design reference at `.skilled/skills/system-skilled-bots/app/design-system/DESIGN.md`: tokens, roles, components and the ruled frame.
- The [design system folder](../../app/design-system/README.md): one page for each part, each token file and each screen, with its pictures.
- The [folder rule](./design-system/folder-rule.md): what a change of the screen owes that folder.
- The screenshot index at `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/index.md`: the contact sheet of the main screens and how to draw it again.
- The manual testing playbook at `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/`: one scenario per screen behavior.
- The user guide section 6 at `.skilled/skills/system-skilled-bots/USER-GUIDE.md`: the operator's walkthrough of the terminal app.
