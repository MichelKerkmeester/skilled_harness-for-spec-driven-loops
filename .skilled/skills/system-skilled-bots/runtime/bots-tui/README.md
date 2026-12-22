---
title: "bots-ui: the terminal screen for skilled bots"
description: "Build, run and drive the bots-ui binary that draws the bots CLI's JSON reads and answers a needs-you item."
trigger_phrases:
  - "bots-ui terminal screen"
  - "bots ui build and run"
  - "terminal screen keys and glyphs"
version: 1.3.1.0
---

# bots-ui: the terminal screen for skilled bots

---

## 1. OVERVIEW

`.skilled/skills/system-skilled-bots/runtime/bots-tui/` builds `bots-ui`, a Rust binary that draws the bots CLI's JSON reads on one screen and answers a needs-you item in place. It reads the board through `bots list --json --repo <checkout>`, one bot's timeline through `bots show --json --repo <checkout> -- <bot>`, and the status, activity, inbox and routines surfaces, each called as `<verb> --json --repo <checkout>`. It answers an item with `answer`. The bot page reads the shown bot's conversation with `bots chat <bot> --transcript --json` and sends a line with `bots chat <bot> --message -`, which reads the line from stdin so it never sits in a process table.

When the inbox and at least one other surface are due in one poll, the screen answers them with one child: `bots inbox --json --with <names> --repo <checkout>` prints one document that carries each named verb's own code, stdout and stderr, with the inbox part first and the names as given. A surface that is the only one due keeps its plain `<verb> --json` call, and the page keeps its own `show` and `chat --transcript` children beside it. A child that fails, or a document that does not parse, marks every surface it asked for, while a failed part marks only its own.

The screen polls every 5 seconds while something changes and every 10 once a poll found nothing new. A key, a paste, a landed answer, verb or chat send, a failed read or a read whose rows changed brings the 5-second poll back, and a key pulls the next poll to at most 5 seconds away.

Current state:

- The binary opens no state file. It reads `NO_COLOR`, `TERM`, `COLORTERM` and `TERM_PROGRAM` and whether stdout is a terminal to pick the palette, the colour tier, the key that selects text past a captured mouse and whether a frame may wrap a link, and only under `--bell` it reads `TERM_PROGRAM`, `TMUX`, `TERM` and `KITTY_WINDOW_ID` to decide how a notice for a new waiting item is posted. `BOTS_NO_MOTION` stills the moving marks. A copy reads `SSH_CONNECTION`, `TMUX` and `WAYLAND_DISPLAY` to pick its clipboard route, and `Ctrl+G` reads `VISUAL`, then `EDITOR`, to pick the editor. Every other choice comes from argv.
- The `ui` verb finds the built binary, checks that it reads the same payload contract and passes `--repo`, `--skilled-tree` and the display flags.
- Licence `MIT AND Apache-2.0`: the crate is MIT, with three Apache-2.0 files, `src/notify_osc.rs`, `src/paste_burst.rs` and `src/external_editor.rs`, named in the licence section.

---

## 2. WHAT BELONGS HERE

The crate folder holds the binary's own files, and nothing the bots runtime or the bots CLI owns.

| Belongs here | Does not belong here |
|---|---|
| The crate manifest and lock file, `Cargo.toml` and `Cargo.lock`, and this README. | The `target/` build output, which git ignores. |
| The binary's Rust source under `src/`. | The bots runtime TypeScript, which lives under `../lib/`. |
| Integration tests and their fixtures under `tests/`. | The bots CLI, which lives at `../../../../bin/bots.cjs`. |
| `design/` holds the frame fixtures the tests read, `mockups.md` and `chat-mockups.md`, the `write-frames.sh` script and a `README.md`. | A design change made only here. The `design/` files are copies, and the bots CI workflow diffs them against their source, so the source changes first and the copy in the same change. |
| Nothing else. | Run-time state. The binary reads the bots CLI's JSON output and opens no state file of its own. |

---

## 3. STRUCTURE

The crate folder holds three folders, and `tests/` holds seven more.

```text
bots-tui/
+-- design/                  # the frame fixtures the tests read, mockups.md and chat-mockups.md, write-frames.sh and a README.md
+-- src/                     # the binary's modules, listed in KEY FILES below
|   +-- state/               # the screen state, its messages and the questions the screen asks of it
|   +-- update/              # the reducer: how a message becomes an effect
|   +-- keys/                # the key table, its contexts and the footer labels
|   +-- cli/                 # runs the bots verbs and the helper tools as child processes
|   +-- ids.rs               # the names every module shares: the ids, the clock and the surfaces
|   +-- text/                # the pure string functions
|   +-- style/               # the style sheet, its resolver, the theme and the sizes
|   +-- layout/              # the bands, the rectangles and the measured rows
|   +-- components/          # the visual parts of the screen, one part per file
|   `-- screens/             # what stands where and the order the frame draws in
`-- tests/                   # one integration test target per top-level .rs file: answer_flow, architecture, chat, cli_client, conversations, design_md, end_to_end, gallery, golden, interposer, notices, panes, pty_smoke and render_keys
    +-- answer_flow/         # the modules of the target with the same name, loaded by that target's .rs file
    +-- chat/                # the modules of the target with the same name, loaded by that target's .rs file
    +-- gallery/             # the six entry modules the gallery target loads: chat, frame, lists, panels, states and timeline
    +-- golden/              # the seven whole-cell golden files: chat.txt, keys.txt, lists.txt, mockups.txt, panels.txt, tiers.txt and withdrawn.txt
    +-- panes/               # the modules of the target with the same name, loaded by that target's .rs file
    +-- common/              # helpers the targets share through mod common
    `-- fixtures/            # the bots file, a fake bots CLI the answer_flow, chat, cli_client, end_to_end and pty_smoke targets run instead of the real one
        `-- payloads/        # sample JSON payloads. CI diffs status, activity, inbox, routines, board and show against the payload contract samples, and the chat and grant samples feed the chat and answer tests
```

A colour, a weight, a border or a glyph is decided once in `src/style/sheet.rs`, and a file that draws takes it from the sheet. [`src/style/README.md`](src/style/README.md) is the styling guide: the five parts of the sheet, the resolver and the steps to change a look.

Each code folder carries its own README:

- [`src/README.md`](src/README.md): the binary's modules
- [`src/text/README.md`](src/text/README.md): the pure string functions
- [`src/style/README.md`](src/style/README.md): the style sheet and its resolver
- [`src/layout/README.md`](src/layout/README.md): the bands, the rectangles and the measured rows
- [`src/components/README.md`](src/components/README.md): the visual parts of the screen
- [`src/screens/README.md`](src/screens/README.md): what stands where and the draw order
- [`tests/README.md`](tests/README.md): the integration test targets
- [`tests/answer_flow/README.md`](tests/answer_flow/README.md): the answer flow test modules
- [`tests/chat/README.md`](tests/chat/README.md): the bot page and conversation test modules
- [`tests/panes/README.md`](tests/panes/README.md): the pane test modules
- [`tests/common/README.md`](tests/common/README.md): the shared test helpers
- [`tests/fixtures/README.md`](tests/fixtures/README.md): the fake bots CLI
- [`tests/fixtures/payloads/README.md`](tests/fixtures/payloads/README.md): the sample JSON payloads

---

## 4. BUILD

Run from the repository root:

```bash
cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml
```

The binary lands at `.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui`.

---

## 5. RUN

The usual way is the bots verb, from inside a checkout:

```bash
node .skilled/bin/bots.cjs ui
```

The verb refuses with `ui-unavailable` when the crate folder is missing and `ui-not-built` when the binary is missing. At a terminal and outside a bot run, a missing binary first offers `cargo build --release --locked`, and only a typed `yes` runs it. It passes `--mono` when `NO_COLOR` is set, `--ascii` when you run `node .skilled/bin/bots.cjs ui --ascii` and `--bell` when you run `bots ui --bell`.

The verb draws the screen in the terminal it was run in, whatever that terminal is, and passes `--nerd-font` only when you run `bots ui --nerd-font`. `bots ui --terminal ghostty`, `wezterm`, `kitty` or `terminal` opens a new window of that terminal instead, on macOS at a desktop terminal, in JetBrainsMono Nerd Font with `--nerd-font` passed. Over SSH, inside tmux or screen, without a TTY and off macOS a named terminal runs in place too.

The binary also runs directly:

```bash
.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui --repo <checkout> --skilled-tree <skilled tree> [--mono] [--ascii] [--nerd-font] [--bell] [--bell-failed]
```

`bots-ui --version` prints `bots-ui <version> contract <n>`.

While it runs, the screen sets the terminal title to `bots`, or `! <n> waiting - bots` when items wait, and puts the old title back on exit.

---

## 6. FLAGS

| Flag | What it does |
|---|---|
| `--repo <path>` | The checkout the screen reads. Required unless `--version` is given. |
| `--skilled-tree <path>` | The skilled tree the screen runs `bots` from. Required unless `--version` is given. |
| `--mono` | Draws with the Mono palette and no colour. The binary also draws mono when `NO_COLOR` is set to a value that is not empty or `TERM` is `dumb`. It draws mono as well when stdout is not a terminal, so a piped or redirected screen writes no colour. |
| `--ascii` | Draws every cell from the ASCII set. |
| `--nerd-font` | Draws the Nerd Font icon: the branch icon in front of the checkout's branch at the right of the header line. No bot icon draws before a bot's name, because the Nerd Font faces draw it two cells wide in a one-cell slot and cut its right half off. The font is never detected, so without the flag these icons draw nothing. An `--ascii` frame draws its plain stand-ins whatever the flag. Off by default. |
| `--bell` | When a read lists a waiting item no earlier notice named, posts one desktop notification naming its bot and the first words of its question, `bots: <bot> asks: <question>`, with `(+<n> more)` when one read brings several. An item rings once however many reads list it, and an item answered and another raised between two reads still rings for the new one. iTerm2, WezTerm and Ghostty get OSC 9 and Kitty, found by `TERM=xterm-kitty` or `KITTY_WINDOW_ID`, gets OSC 99. Inside tmux the OSC 9 form is wrapped for tmux and followed by the plain bell, since tmux drops the wrap unless `allow-passthrough` is on, and any other terminal gets the plain bell. A stdout that is not a terminal only ever gets the bell. A notice or bell posts only while the terminal reports the screen unfocused, or while it has reported no focus at all, and an item that arrives while the screen is focused counts as named and never posts later. Inside tmux the focus reports need `set -g focus-events on`. Off by default. |
| `--bell-failed` | Turns `--bell` on and also posts `bots: <bot> run failed` once for each run that fails while the screen is open, sharing one notice with the failure notice the same run files. The runs that had failed before the first status read post nothing. Off by default. |
| `--no-mouse` | Leaves the mouse to the terminal. The screen captures it by default, so the wheel scrolls and a click acts, except under `TERM=dumb`, a piped stdout or an input that is not a terminal. `--mouse` is still accepted and changes nothing. While it holds the mouse the screen selects text itself: a drag, a double-click (word, path or link) or a triple-click (line) selects, the release copies through `pbcopy`, `wl-copy`, `xclip` or `xsel`, the tmux buffer inside tmux (loaded with `-w`, so tmux 3.2 and later pass it to the terminal's clipboard) and OSC 52 over SSH outside tmux, a transcript copy joining wrapped lines back as the message reads, `Ctrl+Shift+C` copies again and `Cmd`-click (`Ctrl`-click off macOS) opens an `http` or `https` link. The terminal's own selection still works past the capture: `Fn`-drag in macOS Terminal, `Option`-drag in iTerm2, `Shift`-drag elsewhere. `--no-mouse` gives the terminal back its copy-on-select. |
| `--no-motion` | Holds the working mark still: the spinner draws the working glyph `◐` (`*` under ASCII) and the loop stays on its one-second tick while a chat send is out, so a slow link or a screen reader gets no redraw per step. `BOTS_NO_MOTION=1` does the same, and `bots ui` passes the variable through; `bots ui` forwards the flag. |
| `--theme <system\|dark\|mono>` | Opens the screen in one of three themes, `system` by default. `system` and `dark` draw the sheet as written for a dark page, and `mono` draws no colour. `NO_COLOR`, `TERM=dumb`, a stdout that is not a terminal and `--mono` still draw without colour whatever the theme. The removed theme name still opens the screen: it draws dark and prints `the light theme was removed; drawing dark` once on stderr. Any other value is refused. |
| `--version` | Prints `bots-ui <version> contract <n>` and exits. |

---

## 7. KEYS

The screen is one view: the grouped bots panel and the open bot's page, with one tab per open bot above the page. From 60 columns the panel stands down the left beside the page. Below 60 columns the screen draws the list or the page, never both, and opens on the list. `Tab` switches between them, `Enter` on a bot shows its page and `Esc` on the page goes back to the list. The right end of the header line reads `Tab List` on the page and `Tab Page` on the list. The footer names the keys of the zone that holds them, each `Enter` as the action it runs there. A hint takes a shorter form before a narrow footer drops it and hints drop from the last one.

| Where | Key | Action |
|---|---|---|
| Anywhere outside a typed line | `Ctrl+P` or `/` | Open the command menu for what you are on. `Ctrl+P` also opens it while typing, from a question card and from the help, health and detail sheets, which it closes first |
| Anywhere outside a typed line | `?` | Open the key help panel |
| Anywhere outside a typed line | `r` | Read the bots and the page again at once |
| Anywhere | `Alt+N` | Open the next question that waits on you on its bot's page, oldest first, keeping a half-typed answer. Pressed before the questions were read, it shows `Reading the questions` and holds every key but `Esc`, `Alt+N`, exit, suspend and repaint until they are. If that read fails the screen says `Questions not read`. On macOS the terminal must send Option as Meta |
| Anywhere | `Alt+J` and `Alt+K` | Show the next or the previous bot in the panel's order, wrapping. On macOS the terminal must send Option as Meta |
| Anywhere | `Alt+S` | Open the health page: a block per bot that needs a look, with its state word, a missing or moved path, its reinstall reasons, the repair command to copy and never run, its holder and the launchd jobs not loaded, a line per listener that is down, or `Nothing needs a look.` |
| Anywhere outside a typed line | `a` | Open the composer on the bot of a failed run with `Run <run id> failed: <reason>. What went wrong?`, sending nothing until `Enter`. Bound only while the shown bot's last run failed and it takes chat |
| Anywhere outside a typed line, a bot shown | `e` | Open the shown bot's `BOT.md` in `VISUAL`, else `EDITOR`; with neither set, or no file, the status line says why |
| Anywhere outside a typed line, a bot shown | `p` | Pause or resume the shown bot, after the menu's confirm line |
| Anywhere | `Ctrl+C` and `Ctrl+D` | Exit on a second press, the first draws an exit hint. While typing, `Ctrl+C` leaves the line instead |
| Anywhere | `Ctrl+L` | Repaint the whole screen |
| Anywhere | `Ctrl+Z` | Suspend the screen to the shell, and stay and say so where the shell holds no job control |
| Bots panel | `Up` and `Down` | Show the bot above or below |
| Bots panel | `Enter` | Open the shown bot's tab and page and give the page the keys. Below 60 columns the page takes the place of the list |
| Bots panel | `Tab` | Give the keys to the page. Below 60 columns this shows the page |
| Bots panel or page | `Ctrl+Left` and `Ctrl+Right` | Show the previous or next open-bot tab, wrapping, also while typing a message |
| Bots panel or page, a tab open | `Ctrl+W` | Close the active bot tab outside text entry; while typing, it deletes the word before the caret as before |
| Bots panel or page, a filter on | `Esc` | Take the panel filter off and list every bot again. Below 60 columns `Esc` on the page first goes to the list, where the next `Esc` takes the filter off |
| Bot page | `Tab` or `Esc` | Give the keys back to the panel. Below 60 columns this shows the list |
| Bot page | `Up` and `Down` | Scroll the timeline one line. Up from the window at rest opens the window at the line that window ends on, and Down takes it back to rest |
| Bot page | `PgUp` and `PgDn` | Scroll one window keeping one line in view |
| Bot page | `Home` and `End` | Jump to the first entry or to the newest, which follows new entries again |
| Bot page, also typing | `Ctrl+F` | Search the transcript; `Enter` jumps to the newest match, `n` and `N` step older and newer, `Esc` closes it with the scroll put back |
| Bot page, also typing | `Ctrl+O` | Open the transcript viewer, full screen and read-only; the arrows, `PgUp`, `PgDn`, `Home` and `End` scroll it and `Esc` or `Ctrl+O` closes it |
| Bot page | `Enter` | Start typing a message to the shown bot |
| Bot page | `t` | Open the rename prompt for the conversation on screen, in the row above the composer as `title: <typed>_ · Enter rename · Esc cancel`. `Enter` runs `bots chat --rename <title> [--conversation <name>] --repo <checkout> -- <bot>` and `Esc` or `Ctrl+C` closes it with nothing run. A refusal shows on the notice row, and a rename that lands toasts `Renamed to <title>` |
| Bot page | `d` | Open the conversation's fields under the transcript; `d` or `Esc` closes them |
| Bot page | `Alt+H` | Turn the colouring of a reply's fenced code blocks off and back on |
| Typing a message | Any printable character | Add it to the message |
| Typing a message | `@` at a word start | Type `@` and open the list. Once a letter is typed after the `@`, it first offers each bot's alias and then its id, as `@<name>`, for every name that starts with the typed text. Then come the files of the folder `bots ui` started in, from `git ls-files` inside a repository or a four-level walk outside one, dot paths left out, sorted and at most 200 matches shown, with no file read. `Up` and `Down` move the highlight, `Enter` puts the highlighted name or relative path in place of the `@` and its text and sends nothing, and `Esc`, a space or a `Backspace` past the `@` closes it and keeps the text |
| Typing a message | `Enter` | Send the message. While a send is out it holds the message as one queued line, drawn muted right above the composer and sent as typed when the send returns. With a line already queued it does nothing. A send that fails sends no queued line: both go back to the draft. While a question of this bot waits, the words go to it as its answer instead, picked where they name a reply or its number, and one more `Enter` sends it |
| Typing a message | `Up` and `Down` | Move the caret between draft rows, and recall a sent line from the first or the last row |
| Typing a message | `Ctrl+R` | Search the history newest first; `Ctrl+R` again steps older, `Enter` keeps the match in the draft, `Esc` puts the draft back |
| Typing a message | `Ctrl+J`, `Shift+Enter`, `Alt+Enter`, or `\` then `Enter` | Add a line feed. `Shift+Enter` needs a terminal that grants disambiguated keys and `Alt+Enter` one that sends Option as Meta; `\` then `Enter` works in every terminal |
| Typing a message | `Left`, `Right`, `Home`, `End`, `Ctrl+A` and `Ctrl+E` | Move the caret one character, or to the start or the end of its line |
| Typing a message | `Ctrl+W`, `Ctrl+K` and `Ctrl+Y` | Delete the word before the caret, or from the caret to the end of its line, keeping the text for `Ctrl+Y`, which puts it back |
| Typing a message | `Alt+B`, `Alt+F` and `Alt+D` | Move one word back or forward, or delete the word after the caret, where the terminal sends Option as Meta |
| Typing a message | `Ctrl+U` | Clear the draft and keep it as the newest history line |
| Typing a message | `Ctrl+G` | Open the draft in `VISUAL`, else `EDITOR`, on an owner-only temporary file; the screen steps aside until the editor exits, then the file is the draft and is removed |
| Typing a message | `Ctrl+S` | Set the draft aside, bring it back or swap it with the draft. The composer's top edge reads `stash` while a draft is set aside |
| Typing a message | `Backspace` | Delete the character before the caret, or the whole paste chip when the caret is just after one |
| Typing a message | `?` on an empty draft | Open the key help panel; with text typed, `?` is a letter |
| Typing a message | `Esc` or `Ctrl+C` | Leave typing and keep the draft. While a send is out, `Esc` stops it and ends its run |
| Typing a message | `Tab` | Leave typing, keeping the draft, and give the keys to the panel |
| Question card | `Up` and `Down` | Move the cursor one reply |
| Question card | `1` to `9` | Pick the reply at that position, ready for `Enter` to send |
| Question card | `y` and `n` | `y` picks `Approve once` on a question with no listed replies and `n` picks `Deny`, ready for `Enter` to send |
| Question card | Any letter that is no shortcut | Start a typed answer with that letter. A shortcut letter followed by another letter starts the answer with both |
| Question card | `Enter` | While part of the question is unread, read on. Else arm the reply under the cursor, then send the armed reply. With no reply chosen it does nothing and the footer names no `Enter`. A reply is sent only after every line of the question was drawn and while the whole reply is on the screen |
| Question card | A click on a reply | Pick it, and a click on the picked reply sends it, while the screen holds the mouse. A click on a closed question opens it first |
| Question card | `PgUp` and `PgDn` | Page the question where it is longer than its area, else the timeline |
| Question card | `Up` and `Down` on a reply taller than its area | Scroll that reply before the cursor moves on |
| Question card | `Esc` | Step back one thing at a time: disarm an armed reply, leave a typed answer for the replies with the words kept, then close the question. A closed question stays closed until you open it again or another question arrives |
| Question card | `Tab` | Take back anything armed and give the keys to the panel. Below 60 columns this shows the list |
| Question card | `Ctrl+C` | Close the card, keeping a typed answer for the next time it opens |
| Question card, out of the window | Any answer key | Bring the card back into view, sending and arming nothing. While no line of the card is drawn the footer offers only the keys that act without it. A conversation or timeline read that lands while the page still stands where it moved to show the card keeps the card in view |
| Question card, typing | Any printable character | Add it to the typed answer; the window keeps the typed line in view, with the question above it where both fit |
| Question card, typing | `Enter` | Arm the typed answer; a second `Enter` sends it |
| Question card, typing | `Left`, `Right`, `Home`, `End`, `Backspace`, `Ctrl+A`, `Ctrl+E`, `Ctrl+W`, `Ctrl+K`, `Ctrl+Y`, `Alt+B`, `Alt+F` and `Alt+D` | Edit the typed answer as the chat keys edit a message |
| Question card, a grant | `Enter` or `Esc`, on the confirm line | Grant, or go back to the replies, sending nothing |
| Command menu | `Up` and `Down` | Select the entry above or below |
| Command menu | Any printable character | Filter the entries: names a word of which starts with the text first, then entries whose detail does, then those that hold it inside a word, then those whose name's words start with its letters in order, so `nw` finds `Alt+N next waiting`. A key entry matches on its label alone and an `answer` entry starts a word only on its bot's name. Every matched letter of the name draws bold |
| Command menu | `Backspace` | Delete the last filter character |
| Command menu | `Enter` | Run the highlighted command: a read command at once, a confirm line for `run`, `stop`, `pause`, `resume`, `enable` and `disable` |
| Command menu | `Enter` on `answer` | Open that waiting question's card on its bot's page, as `Alt+N` would, sending nothing. One `answer` per waiting question follows the health command, oldest first |
| Command menu | `Enter` on `is:needs`, `is:answered` or `answered today` | Narrow the panel to the bots that need you, that have an answered question, or that you answered today; the panel's title names the filter and `Esc` takes it off |
| Command menu | `Enter` on `ask @a @b <text>` | Send the text to each bot named, one at a time through the chat send, and toast whom it asked. A line naming no bot, an unknown bot or no text sends nothing and says why under the filter |
| Command menu | `Enter` on `settings` | Open the read-only settings sheet: each setting the screen started with and the flag that changes it |
| Command menu | `Enter` on `print` | Write the shown conversation to the shell as plain text once the screen exits cleanly |
| Command menu | `Enter` on `conversation` | Read that conversation of the shown bot on its page. The menu lists the bot's own conversation while a named one is shown, then each named one the page does not show, as `<name>: <title>` or `<name>` |
| Command menu | `Enter` or `y`, on the confirm line | Send the confirmed verb, only while its line is shown whole |
| Command menu | `Esc`, on the confirm line | Go back to the list, sending nothing |
| Command menu | `Esc` or `Ctrl+C` | Close the menu |
| Help panel | `Up`, `Down`, `PgUp` and `PgDn` | Scroll one row or one page |
| Help panel | `?`, `Esc` or `Ctrl+C` | Close the panel |
| Health page and settings sheet | `Up`, `Down`, `PgUp` and `PgDn` | Scroll one row or one page |
| Health page and settings sheet | `Esc`, `Alt+S` or `Ctrl+C` | Close the page |
| Conversation fields | `d` or `Esc` | Close the fields and return to the page |
| Too-small screen | `Ctrl+D` | Exit |

`?`, `/`, `r`, `a`, `d`, `e`, `p` and `t` are text while you type, so press `Esc` first to use them. A paste into the message keeps its line feeds and never sends it, while a paste into a typed answer joins its lines with spaces. A paste of more than ten lines draws in the message as one chip, `[pasted N lines]`, and the send puts the whole paste back in its place. The chip is one unit: the caret steps over it, a delete that touches it takes it whole, and it keeps its paste while the message, the set-aside draft or the put-back text holds it. A terminal that does not mark a paste sends it as a fast run of keys, and a run whose keys arrive within 8 ms of each other lands as one paste too, so a key in it never acts as a shortcut and its returns stay line feeds. Only a typed line, a menu or a card holds keys that way; on the panel and the page, keys that arrive together each act.

A waiting question of the shown bot opens by itself on its page while the page holds the keys, the message box is empty and nothing covers the page. Another bot's question never opens this way. From 80 columns it stands as a card. Below 80 columns, or where the frame is too short for the card, it fills the whole body. In both forms the replies and the send line stay in place and only the question scrolls.

---

## 8. THE CONVERSATION ON THE PAGE

From 60 columns the screen opens on the shown bot's page with the composer focused. Below 60 columns it opens on the list, unless words typed before the first read already belong to the page. The first status read picks the bot: the one the payload's `checkout.lastBot` names while the checkout still defines it, else the only bot. With several bots and none remembered no bot is picked, so the choice is yours. The bots panel and the command menu are the ways to pick another bot; no key opens a bot list of its own.

| Call | Argv | When | Deadline |
|---|---|---|---|
| Read | `bots chat --transcript --json --repo <checkout> -- <bot>` | On showing a bot, on choosing a conversation in the menu, on every refresh poll and after each send | 10 seconds |
| List | `bots chat --list --json --repo <checkout> -- <bot>` | On opening the command menu, when a transcript read of a bot lands before its list was read or while the list lacks a conversation that now has messages, and after a rename lands | 10 seconds |
| Rename | `bots chat --rename <title> [--conversation <name>] --repo <checkout> -- <bot>`, the title one argument | `Enter` in the rename prompt | 30 seconds |
| Send | `bots chat --message - --repo <checkout> -- <bot>`, with the line on stdin | `Enter` while typing | None, the bot run's own bound ends it |

With a named conversation chosen, the read and the send add `--conversation <name>`.

A bot reads by its alias wherever the screen names it: the bots panel, the open-bot tabs, a reply's facts line, the working line, the welcome block, the pinned question card, the composer placeholder, the conversation fields' `last reply`, the status bar's finished-run line and the desktop notices. The alias comes from the status read's `alias` on the bot's row, else its `checkout.aliases` map, and only an alias of 1 to 32 lowercase letters, digits and dashes is drawn, so any other text reads as the id. An alias that is a listed bot's id, or that two listed bots carry, is never drawn and never offered, so the bot reads by its id, as the CLI resolves an id first. The id stays in reach where a bot is examined: the conversation fields name `default bot <alias> (<id>)`. Every write confirmation names both: the grant row and the grant question read `from <alias> (<id>)`, and the command menu's confirm line reads `Send bots <verb> to <alias> (<id>)?`, while a bot with no alias keeps `Send bots <verb> -- <id>?`. A compact tile is the shortest leading part of the shown name no other shown name shares, so `pb-alpha` and `pb-beta` with the aliases `ada` and `abe` read `AD` and `AB`.

A conversation reads by its title. The command menu lists a named conversation as `<name>: <title>`, and the conversation fields add a `title` line. The tab names the bot with its state glyph and shown name, never the conversation. The name comes first, so a long title the menu cuts never cuts the name `--conversation` takes. The title comes from the list read's `title`, which the screen cleans again before it draws: control characters become one space, format characters such as bidi marks and zero-width spaces leave, the joiners emoji are built with stay, at most 320 characters are kept and the cut at the pane's width counts display cells, so a wide character is never split. A conversation with no title, or a list from a runtime that sends none, draws as before.

The send runs on a chat worker thread of its own, in its own process group with stdout closed, so the panel and the page keep reading while a run lasts minutes. A send that exits 0, 1 or 5 appended a reply, so the pane reads the transcript again. A send that exits 6 saved the line and queued it behind a bot busy with another run, so the line stays out of the draft, the pane reads the transcript again, and the notice row draws the CLI's own sentence with no failed mark and no key beside it. The exit code is what marks that row, not the sentence, so a reworded line still draws as a wait, and the next send that lands clean takes the line off the row. A send that exits 1, 2 or 4 puts its line back in the draft behind `Enter sends it again`, and the first line the bots CLI wrote itself shows in the notice row. Exit 1 appended the line and its failed reply before it failed, while exit 2 and a refusal at 4 appended nothing. A run drains an executor whose own stderr the CLI echoes on the same stream, so the notice row and the status bar's failure line never carry a line the executor wrote. A send that leaves nothing but executor chatter draws no line there. Quitting never waits for a send: the run goes on and its reply lands in the conversation file.

The command menu says what each command does, such as `start a run now` or `hold its schedule`, and its last row shows the real command of the chosen entry. The command menu's six verbs call `bots <verb> --repo <checkout> -- <bot>`. The five flag verbs, `stop`, `pause`, `resume`, `enable` and `disable`, run on the read worker under a 30-second bound. `run` takes a thread of its own and waits with no deadline, because a bot run lasts as long as its own bound.

---

## 9. GLYPHS

| State | Glyph | Fallback |
|---|---|---|
| `working` | `◐` | `*` |
| `done` | `✓` | `+` |
| `failed` | `×` | `x` |
| `needs_you` | `?` | `!` |
| `stopped` | `⊘` | `-` |
| `scheduled` | `◌` | `o` |
| `recurring` | `↻` | `r` |
| `unknown` | `◇` | `?` |

These eight rows are the state glyphs of `SHEET.glyphs` in [`src/style/sheet.rs`](src/style/sheet.rs), each with its `--ascii` stand-in beside it. The sheet holds twenty-three more entries, the marks the shell itself draws, and the table below names the main ones as the dark page draws them:

| Glyph | Fallback | Where it draws |
|---|---|---|
| `❯` | `>` | A selected row's focus mark, a picked bot's mark, the question card's cursor mark, the composer prompt and the grey mark in front of each line of the operator's turn |
| `●` | `+` | Held in the sheet for a reply's mark. No frame draws it |
| `─` | `-` | The screen's rules under the header line and over the footer, a pane's top and bottom rule, the rule above a docked detail, a panel's top rule and the composer's two rules |
| `╌` | `-` | The dashed rules around the asked text in an approval or question panel |
| `│` | a vertical bar | The column rule between a list and its detail pane, and the thin rule beside the bots column |
| `▎` | a vertical bar | A markdown quote's bar |
| `·` | `-` | The separator between two facts, two footer labels or two parts of a sentence |
| `⎿` | a backslash | The next step on the page a repository with no bot draws |
| `→` | `>` | The arrow between a key and what it does, as in `Alt+N → answer` |
| `↑` and `↓` | `^` and `v` | A scroll hint and the count of the rows a panel or a composer hides |
| `…` | `...` | The end of a line cut to its width |
| the branch icon | none | The branch icon on the header line, drawn only under `--nerd-font` |

The working line in Chat moves while a send is out. Its mark steps through `SHEET.spinner` every 250 ms, and the screen ticks at that rate only while a send is out:

| Frames | Fallback frames | Where it draws |
|---|---|---|
| `⠋ ⠙ ⠹ ⠸ ⠼ ⠴ ⠦ ⠧ ⠇ ⠏` | `\| / - \` | The mark of the chat working line |

---

## 10. EXIT CODES

| Code | When |
|---|---|
| `0` | A second `Ctrl+C` or `Ctrl+D`, or a closed input |
| `1` | A lost thread or a terminal error |
| `2` | A usage error: an unknown option, or a missing value for `--repo` or `--skilled-tree` |
| `101` | A panic |
| `128` plus N | Signal N: `129` SIGHUP, `130` SIGINT, `143` SIGTERM |

A terminal that closes without a signal quits with `129`, because the screen watches its own input for the hang-up instead of waiting for a signal.

The `ui` verb returns 4 when the crate folder is missing, the binary is missing or the binary speaks another payload contract, and 1 when the binary does not start. Otherwise it returns the binary's own code, with a signal turned into 128 plus N.

---

## 11. KEY FILES

| File | Responsibility |
|---|---|
| `src/lib.rs` | The argument parser, the version line and the run entry |
| `src/main.rs` | Passes argv in and the exit code out |
| `src/app.rs` | The loop that draws a frame and reads the next message |
| `src/ids.rs` | The names every module shares: the ids, the epoch clock and the surfaces |
| `src/state/` | The screen state, its messages and the questions the screen asks of it |
| `src/update/` | The reducer: the key dispatch, the merged refresh it plans as one `Effect::FetchRefresh` and one file per area |
| `src/keys/` | The key table, its contexts and the label each row draws |
| `src/model.rs` | The payload shapes (status, activity, inbox, routines, board and show), the chat transcript and the conversation list |
| `src/cli/` | Runs the bots verbs as child processes, the one refresh call `read_refresh`, the chat calls and the verb writes included |
| `src/data.rs` | The worker thread that runs every read, the merged refresh as `Job::FetchRefresh`, the answer and the five flag verbs, the thread each menu `run` takes and the chat worker that runs each send |
| `src/event.rs` | The terminal events and the clock |
| `src/terminal.rs` | The terminal guard, the signal handling, the focus reports turned on beside mouse capture and off on every way out, the synchronized-output bracket around each frame and the suspend |
| `src/input/` | The pseudo-terminal interposer in front of crossterm's own reader: the saved real terminal, the copy thread, the filter that takes a stray mode-2031 colour-scheme report out, the pause around the editor and a stop, and the restore |
| `src/notify_osc.rs` | The OSC 9 desktop notification and the check of which terminals show it, an adapted port under Apache-2.0 |
| `src/paste_burst.rs` | The paste-burst detector that takes a fast run of keys as one paste, an adapted port under Apache-2.0 |
| `src/external_editor.rs` | The `Ctrl+G` editor run on an owner-only draft file and the start sweep of drafts a crashed screen left, an adapted port under Apache-2.0 |
| `src/text/` | The pure string functions: the sanitizers, the cut, the pad, the count and the age forms |
| `src/style/` | The styling: `sheet.rs` holds the inks, roles, glyphs, border, column widths and the surface pairs, `look.rs` the types, the resolver and `Look::on`, which scopes a part to one surface, `mod.rs` the theme, `metrics.rs` the sizes and `ascii.rs` the fallback table |
| `src/layout/` | The three bands, a pane's geometry, the question card's answer rows and the palette's fit |
| `src/components/` | The 30 visual parts of the screen, one part per file |
| `src/screens/` | The band split, the draw order, the ASCII pass and the two pane screens |

---

## 12. VALIDATION

Run from the repository root:

```bash
cargo fmt --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --check
cargo clippy --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --all-targets -- -D warnings
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --release --test pty_smoke
```

The last command runs the release binary in a pseudo-terminal and approves one item. The `answer_flow`, `chat`, `cli_client`, `end_to_end` and `pty_smoke` targets run the fake bots CLI at `tests/fixtures/bots` instead of the real one. The `panes`, `render_keys`, `golden` and `gallery` targets draw from states the tests build, and `architecture` reads the crate's own sources, so none of them starts a CLI at all.

The frame comparisons write only when a run asks them to. `BOTS_FRAMES_WRITE=1` turns the `panes`, `chat`, `answer_flow` and `end_to_end` comparisons into writes of `design/mockups.md` and `design/chat-mockups.md`, and `BOTS_GOLDEN_WRITE=1` rewrites the files under `tests/golden/`. [`design/write-frames.sh`](design/write-frames.sh) runs the first pass, copies each design document to the file CI diffs and then runs its test targets again plainly, so a test that spells a glyph in its own assertion is named rather than silently rewritten. Neither variable is set in CI, and the script never runs there.

---

## 13. DESIGN DOCUMENTS

- [`design/mockups.md`](design/mockups.md) holds one frame per screen state at 80x24 and 120x40, and the too-small screen at 30x7.
- [`design/chat-mockups.md`](design/chat-mockups.md) holds the bot page's twelve conversation states at 80x24 and 120x40, copied from the approved chat design.
- [`../../skilled-bot-status/references/terminal-screen.md`](../../skilled-bot-status/references/terminal-screen.md) describes the key bindings, glyphs, panes, payloads, thread model and size floor.

---

## 14. DESIGN REFERENCE AND LICENCE

openhuman's terminal client (licensed GPL-3.0) was read as a design reference for the screen's shape, the terminal guard, the minimum-size screen, the footer key line, the banner and the two palettes, and no code or text was copied from it. The crate is MIT.

`src/notify_osc.rs` is an adapted port of `codex-rs/tui/src/notifications/osc.rs` from OpenAI Codex at commit `7fbe0a8018eb3ea4db1cefa7cd37005c83b24bbc`, under the Apache License, Version 2.0. The file keeps the Apache-2.0 header, the Codex NOTICE lines and the Ratatui attribution lines, and says how it was changed. [`THIRD-PARTY-NOTICES.md`](../../THIRD-PARTY-NOTICES.md) names the source path and the commit and holds the licence text. `Cargo.toml` names both licences in its `license` field, `MIT AND Apache-2.0`; the field changed for that file alone, and the dependencies and `Cargo.lock` did not.

`src/paste_burst.rs` is an adapted port of `codex-rs/tui/src/bottom_pane/paste_burst.rs` from OpenAI Codex at the same commit, `7fbe0a8018eb3ea4db1cefa7cd37005c83b24bbc`, under the Apache License, Version 2.0. It keeps the Apache-2.0 header, the Codex NOTICE lines and the Ratatui attribution lines, and says how it was changed. [`THIRD-PARTY-NOTICES.md`](../../THIRD-PARTY-NOTICES.md) names its source path and the commit. It imports only `std`, so it added no dependency, and the `license` field already named Apache-2.0.

`src/external_editor.rs` is an adapted port of `codex-rs/tui/src/external_editor.rs` from OpenAI Codex at the same commit, `7fbe0a8018eb3ea4db1cefa7cd37005c83b24bbc`, under the Apache License, Version 2.0. It keeps the Apache-2.0 header, the Codex NOTICE lines and the Ratatui attribution lines, and says how it was changed. [`THIRD-PARTY-NOTICES.md`](../../THIRD-PARTY-NOTICES.md) names its source path and the commit. The source's `tokio`, `tempfile`, `thiserror`, `color_eyre` and `codex_protocol` uses were replaced with `std` and `libc`, so it added no dependency.

---

## 15. THE SCREEN

The shell splits the frame into three bands: the header line on the first row, the body and the status bar on the last row. The frame draws no boxes: two full-width grey `#3f3f46` rules sit under the header line and over the status bar, a grey `│` parts the bots panel from the page from 60 columns, and each pane's title stands on its own row or on the rule where the frame is short. The bots panel stands open behind one thin rule at its right edge: every bot once under the heading of its most urgent group, Needs you, Failed and Working open and Scheduled, Done and Idle folded to a heading with a count until opened. A pane of three rows or more draws its rules, so the 24x8 floor still draws a ruled pane with four text rows, and a shorter pane draws its text alone. [`design/DESIGN.md`](design/DESIGN.md) writes the page down as a style reference.

The header line opens with ` BOTS` and names what needs you: `<n> need you`, `Questions not read` in place of that count while the first read of the questions failed and `<n> failed`. From 60 columns its right end carries the age of the screen's numbers, as `Updated 4s ago`. A warning flag takes that place when a read failed, a read went stale or a listener is down. The count of waits in other identities takes it when no flag stands. Below 60 columns no read age is drawn and the right end names the other view, unless a warning or `Questions not read` needs that room. The group headings in the bots panel carry their own counts. A line too narrow for its right-hand text drops it, and the warning it cannot hold goes to the status bar. In the bots panel the shown bot's row stands on the selection band in bold with `❯` in front of it, also while the page holds the keys. At 16 colours and in mono it draws in reverse video.

The bots panel lists every bot once under its group heading. Every bot takes two lines: its mark and name, then the age of its news and what it says. A name too long for its line is cut in the middle, so its ending stays. The side-by-side panel takes a title row of its own from 24 rows, reading `BOTS` and its count and adding `   /   SELECT` while the panel holds the keys. Under 24 rows the title stands on the rule under the header line. Below 60 columns the list fills the body and takes a title row only while a filter is on or the bots read failed. The page carries a row of open-bot tabs above the conversation: every open bot has a tab with its state glyph, shown name and `×` close mark, the active tab is reverse video, and a narrow row windows whole tabs around the active one with hidden-tab counts at the ends. Under the tabs the bot page draws the schedule line on top with `e edit · p pause`, then one timeline of messages, replies, run events and the pinned open-question card above the composer.

The status bar holds the keys of the focused zone, every key and label in the quiet grey, and its right end says one thing per frame, in this order: the exit hint, a toast, the first line of a failure with its re-run command while it fits, the warning the header line could not hold, then a run that just finished. A run that was working in one Activity read and is done or failed in the next draws `✓ hello done` or `× hello failed` for five seconds, with a failed run's mark and words in the same roles the failure line uses, and when several runs finish in one read a failed run is named first whatever the read order, else the first run read, and the rest are counted, as `✓ hello done +1` or `× digest failed +1`. A failure holds the line for its five seconds: a later read in which runs only finished well adds them to its count, and only a newer failure replaces it. Otherwise the right end is blank, because the header line names the read's age. A status too wide to stand beside the first key hint is cut with `…` to the room that hint leaves. It is dropped where that room is under 12 columns. Only the exit hint may take the place of the first key hint.

The dark palette is the sheet written in [`design/DESIGN.md`](design/DESIGN.md): near-white `#f0f0f0` text on the terminal's own background, secondary `#acacac`, faint `#8f8f8f`, rules `#3f3f46`, link `#4493f8`, Claude orange `#d77757` for what waits on your answer, working `#facc15`, done `#10b981`, failed `#ef4444`/`#ff6568` and the selection band `#2a2726`. It is decided once in the sheet and the tier is read once at start. The full token table is in [`design/DESIGN.md`](design/DESIGN.md):

| Role | Ink | 256 | truecolor |
|---|---|---|---|
| Text | `text` | 255 | #f0f0f0 |
| Secondary | `dim` | 145 | #acacac |
| Link and prompt accent | `accent` | 33 | #4493f8 |
| Needs you | `needs_you` | 173 | #d77757 |
| Working | `working` | 220 | #facc15 |
| Done | `done` | 36 | #10b981 |
| Error and failed dot | `error`, `failed_dot` | 203 | #ff6568, #ef4444 |
| Rules | `rule` | 238 | #3f3f46 |
| Faint meta and hint | `faint` | 245 | #8f8f8f |
| Operator line band | `band` | 237 | #373737 |

A `COLORTERM` of `truecolor` or `24bit` takes the RGB values, a `TERM` that holds `256color` the indexed ones, and every other terminal takes the 16 words. Mono comes from `--mono`, from a `NO_COLOR` set to a value that is not empty or from `TERM=dumb`, or from a stdout that is not a terminal: every colour and background is dropped and every weight is kept, so the glyph, the weight and the word still carry the meaning.

The sheet names four surfaces. Each one is a fill with the inks chosen against it, held as a surface pair, and the ask takes the chrome pair. The ruled frame paints one of them, the selection band behind a picked row; its other fill is the band behind the operator's line.

| Surface | Where it draws |
|---|---|
| Chrome | No part paints this fill. The header line and the status bar draw on the page, and the ask draws through this pair. |
| Raised | No part paints this fill on the ruled frame. |
| Selection | The selected row's band, `#2a2726` at truecolor and 235 at 256 colours. |
| Ask | No part paints this fill on the ruled frame. |

The fills draw at 256 colours and at truecolor only. A 16-colour terminal draws the page alone, and mono or `--ascii` drops every fill, so a part keeps the style it had. A drawing part names the plane, not a colour: it draws with `Look::on(surface)` and takes its inks from that surface pair, so a fill and its inks move together.

The lists and the detail pane stand on the page between their rules. The chat transcript and the welcome block stand open on the page. The composer stands between two plain grey rules, the top one ending on the bot's name in capitals, with `❯` in front of the draft, the operator's line opens on a grey `❯` with its words white on the `#373737` band across the pane's text width, and a plain reply opens on no mark. The shown bot's row draws on the selection band with its name in bold and `❯` in front of it. A status line stands under the composer and the operator's sender and age stand under their line. A state glyph draws in its state's colour with no chip behind it.

The screen asks the terminal nothing about its page: it writes no background query and never turns on mode 2031. A terminal can still send a colour-scheme report unasked, `CSI ? 997 ; 1 n` or `CSI ? 997 ; 2 n`, and crossterm 0.29's event reader cannot carry one: it holds a `CSI ?` sequence ending in `n` until a later `u` or `c` arrives, and every key typed in between is lost. So a pseudo-terminal interposer stands in front of crossterm's reader (`src/input/`): at start the real terminal moves to a saved descriptor and the pseudo-terminal's slave takes descriptor 0 before crossterm's first read, and a copy thread reads the real terminal, takes such a report out and writes every other byte, unchanged, to the master. crossterm's own reader, unmodified, parses keys, pastes and mouse reports from there, and its own `SIGWINCH` source sends each resize, which the key loop copies onto the pseudo-terminal. A lone escape is held at most 15 ms, and when it goes on it goes in a write of its own: the bytes after it wait, at most 10 ms, until crossterm has read it, so an Esc followed at once by a mouse report, an arrow key or a paste reaches crossterm as Esc and that event, never as Esc and typed keys. A longer report prefix waits for its rest with no limit, as crossterm's own parser waits for an unfinished sequence, and a pause drops it, because its tail goes to the program that has the terminal next; nothing inside a bracketed paste is held or taken. The external editor gets the real terminal as its stdin while the copy thread is paused, and every other child takes a null or piped stdin. The guard turns the real terminal's raw mode off on exit, on a panic, across `Ctrl+Z` and around the external editor, and the interposer puts the real terminal back on descriptor 0 when the screen ends or panics. A panic while the editor or a stop has the terminal leaves descriptor 0 alone, and the interposer comes out when the screen ends. The interposer goes in whenever stdin is a terminal, so a report the screen never asked for costs no key and leaves the frame as it was.

Each frame sits in a DEC mode 2026 bracket on a terminal, so the terminal swaps a whole frame rather than half of one.

A web link in a chat reply, a detail page or the detail column is wrapped in an OSC 8 pair only where the terminal reads one. `TERM_PROGRAM` has to be `Orca`, `iTerm.app`, `WezTerm` or `ghostty`, and the frame has to be neither mono nor ASCII. Only `http` and `https` links are wrapped, and a link of any other scheme stays plain text.

The bots panel draws from 60 columns while a bot is installed. It takes three tenths of the frame's columns, at least 25 and at most 40, with its thin right rule included, and the page starts one blank column after it. It lists every bot the checkout defines once under the heading of its most urgent group, Needs you, Failed and Working open and Scheduled, Done and Idle folded to a heading with a count. A quiet group stands open while the whole list fits, while it holds the shown bot or under a filter. Every bot takes two lines. The second opens with the age or the `BYPASS` mark, a waiting bot then shows the sentence its question asks with and a working bot never shows its output. While the first read of the questions failed, a bot with an open question in the status read stands under `MAY NEED YOU` with `Open question, text not read`. Below 60 columns the list and the page each fill the body in turn and message text starts two columns in. The open-bot tabs stand on the page's first row: one tab per open bot in opening order, each with its state glyph, shown name and `×` close mark, the active tab in reverse video. `Ctrl+Left`/`Ctrl+Right` switch tabs and wrap, `Ctrl+W` closes the active tab outside text entry, and a click on a tab or its close mark shows or closes that bot.

Run detail shows the whole answer of a run. Run detail and health cut no value: a long value wraps, the label stands above its value below 60 columns and a page that goes on ends on `↓ N more lines · PgDn`. Help says the same when more keys are below. A pane without a text row draws no `❯`.

A phone grid keeps the same dark page. From 24 rows the pane draws its title row and rules, and a short pane draws its text alone:

| Frame | What it draws |
|---|---|
| 46x36 portrait | One view below 60 columns: the list, or the page with its schedule line, timeline and composer. A waiting question fills the body |
| 92x12 landscape | Eight body rows, below the nine the framed composer needs, so the composer is one bare row |

Both phone grids keep the fills the dark sheet draws at 256 colours and truecolor, and their mono frames keep every glyph and weight.
