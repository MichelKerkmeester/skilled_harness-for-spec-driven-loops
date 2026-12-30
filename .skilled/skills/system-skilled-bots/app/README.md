---
title: "bots-ui: the terminal screen for skilled bots"
description: "Build, run and drive the bots-ui binary that draws the bots CLI's JSON reads and answers a needs-you item."
trigger_phrases:
  - "bots-ui terminal screen"
  - "bots ui build and run"
  - "terminal screen keys and glyphs"
version: 1.4.5.0
---

# bots-ui: the terminal screen for skilled bots

---

## 1. OVERVIEW

`.skilled/skills/system-skilled-bots/app/` builds `bots-ui`, a Rust binary that draws the bots CLI's JSON reads on one screen and answers a needs-you item in place. It reads the board through `bots list --json --repo <checkout>`, one bot's timeline through `bots show --json --repo <checkout> -- <bot>`, and the status, activity, inbox and routines surfaces, each called as `<verb> --json --repo <checkout>`. It answers an item with `answer`. The bot page reads the shown bot's conversation with `bots chat <bot> --transcript --json` and sends a line with `bots chat <bot> --message -`, which reads the line from stdin so it never sits in a process table.

One poll starts one child. `bots inbox --json --with activity,status,list,chat,show --bot <bot> --repo <checkout>` answers the inbox, the surfaces beside it, the board and the page of the shown bot, and `--conversation <name>` names the chosen conversation. The document carries each verb's own code, stdout and stderr, the inbox first and then the others. A read that is the only one due keeps its plain call. A child that fails, or a document that does not parse, marks every read it asked for, while a failed part marks only its own. A bots command that refuses the merged call as a usage error is older than the screen, so each read then goes out as its own call. The live permissions keep a call of their own, at most every 30 seconds.

The screen polls every 5 seconds while something changes and every 10 once a poll found nothing new. A key, a paste, a landed answer, verb or chat send, a failed read or a read whose rows changed brings the 5-second poll back, and a key pulls the next poll to at most 5 seconds away. After five minutes without a key, a click, a paste or a landed write, a poll that found nothing new waits 30 seconds. The first touch then reads at once. A new question can ring up to 30 seconds late on such a screen. A poll never waits that long while a chat send is out.

Current state:

- The binary opens one small file of its own, `skilled-bots/ui.json` in the user's config folder (`XDG_CONFIG_HOME`, else `~/.config`), which holds the display choices changed on the settings list. It reads `NO_COLOR`, `TERM`, `COLORTERM` and `TERM_PROGRAM` and whether stdout is a terminal to pick the palette, the colour tier, the key that selects text past a captured mouse and whether a frame may wrap a link, and only under `--bell` it reads `TERM_PROGRAM`, `TMUX`, `TERM` and `KITTY_WINDOW_ID` to decide how a notice for a new waiting item is posted. `BOTS_NO_MOTION` stills the moving marks. A copy reads `SSH_CONNECTION`, `TMUX` and `WAYLAND_DISPLAY` to pick its clipboard route, and `Ctrl+G` reads `VISUAL`, then `EDITOR`, to pick the editor. A start flag, `NO_COLOR`, `TERM=dumb`, a redirected stream and `BOTS_NO_MOTION=1` win over the file and lock their row on the settings list for that start. Every other choice comes from argv.
- The `ui` verb finds the built binary, checks that it reads the same payload contract and passes `--repo`, `--skilled-tree` and the display flags.
- Licence `MIT AND Apache-2.0`: the crate is MIT, with three Apache-2.0 files, `src/notify_osc.rs`, `src/paste_burst.rs` and `src/external_editor.rs`, named in the licence section.

---

## 2. WHAT BELONGS HERE

The crate folder holds the binary's own files, and nothing the bots runtime or the bots CLI owns.

| Belongs here | Does not belong here |
|---|---|
| The crate manifest and lock file, `Cargo.toml` and `Cargo.lock`, and this README. | The `target/` build output, which git ignores. |
| The binary's Rust source under `src/`. | The bots runtime TypeScript, which lives under `../backend/lib/`. |
| Integration tests and their fixtures under `tests/`. | The bots CLI, which lives at `../../../bin/bots.cjs`. |
| `design/` holds the frame fixtures the tests read, `mockups.md` and `chat-mockups.md`, the `write-frames.sh` script and a `README.md`. | A design change made only here. The `design/` files are copies, and the bots CI workflow diffs them against their source, so the source changes first and the copy in the same change. |
| `design-system/` holds one page for each part, each token file and each screen, with pictures, guides and the scripts that check them. | A second copy of the code or of a value. Code files there are links, and `DESIGN.md` and `tokens/tokens.json` are held to the sheet by a test. |
| Nothing else. | Run-time state. The binary reads the bots CLI's JSON output and opens one small settings file of its own, `skilled-bots/ui.json` in the user's config folder. |

---

## 3. STRUCTURE

The crate folder holds four folders, and `tests/` holds seven more.

```text
app/
+-- design/                  # the frame fixtures the tests read, mockups.md and chat-mockups.md, write-frames.sh and a README.md
+-- design-system/           # one page for each part, token file and screen, with pictures, guides and the checks that hold them to the code
+-- scripts/                 # the picture scripts and the release manifest script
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
`-- tests/                   # one integration test target per top-level .rs file: answer_flow, answer_sizes, architecture, card_frames, card_opens, chat, cli_client, conversations, design_md, end_to_end, full_page, gallery, golden, interposer, live, notices, panes, permissions, pty_smoke, question_screen_frames, render_keys and small_findings
    +-- answer_flow/         # the modules of the target with the same name, loaded by that target's .rs file
    +-- chat/                # the modules of the target with the same name, loaded by that target's .rs file
    +-- gallery/             # the six entry modules the gallery target loads: chat, frame, lists, panels, states and timeline
    +-- golden/              # the seven whole-cell golden files: chat.txt, keys.txt, lists.txt, mockups.txt, panels.txt, tiers.txt and withdrawn.txt
    +-- panes/               # the modules of the target with the same name, loaded by that target's .rs file
    +-- common/              # helpers the targets share through mod common
    `-- fixtures/            # the bots file, a fake bots CLI the answer_flow, answer_sizes, chat, cli_client, end_to_end, live and pty_smoke targets run instead of the real one
        `-- payloads/        # sample JSON payloads. CI diffs status, activity, inbox, routines, board and show against the payload contract samples, and the chat and grant samples feed the chat and answer tests
```

A colour, a weight, a border or a glyph is decided once in `src/style/sheet.rs`, and a file that draws takes it from the sheet. [`src/style/README.md`](src/style/README.md) is the styling guide: the five parts of the sheet, the resolver and the steps to change a look.

Each code folder carries its own README:

- [`scripts/README.md`](scripts/README.md): the picture scripts and the release manifest script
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
cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml
```

The binary lands at `.skilled/skills/system-skilled-bots/app/target/release/bots-ui`.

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
.skilled/skills/system-skilled-bots/app/target/release/bots-ui --repo <checkout> --skilled-tree <skilled tree> [--mono] [--ascii] [--nerd-font] [--bell] [--bell-failed]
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
| `--nerd-font` | Kept for the icons of a Nerd Font. No frame draws one today, so the flag changes nothing you see. No bot icon draws before a bot's name, because the Nerd Font faces draw it two cells wide in a one-cell slot and cut its right half off. The font is never detected. An `--ascii` frame draws its plain stand-ins whatever the flag. Off by default. |
| `--bell` | When a read lists a waiting item no earlier notice named, posts one desktop notification naming its bot and the first words of its question, `bots: <bot> asks: <question>`, with `(+<n> more)` when one read brings several. An item rings once however many reads list it, and an item answered and another raised between two reads still rings for the new one. iTerm2, WezTerm and Ghostty get OSC 9 and Kitty, found by `TERM=xterm-kitty` or `KITTY_WINDOW_ID`, gets OSC 99. Inside tmux the OSC 9 form is wrapped for tmux and followed by the plain bell, since tmux drops the wrap unless `allow-passthrough` is on, and any other terminal gets the plain bell. A stdout that is not a terminal only ever gets the bell. A notice or bell posts only while the terminal reports the screen unfocused, or while it has reported no focus at all, and an item that arrives while the screen is focused counts as named and never posts later. Inside tmux the focus reports need `set -g focus-events on`. Off by default. |
| `--bell-failed` | Turns `--bell` on and also posts `bots: <bot> run failed` once for each run that fails while the screen is open, sharing one notice with the failure notice the same run files. The runs that had failed before the first status read post nothing. Off by default. |
| `--no-mouse` | Leaves the mouse to the terminal. The screen captures it by default, so the wheel scrolls and a click acts, except under `TERM=dumb`, a piped stdout or an input that is not a terminal. `--mouse` is still accepted and changes nothing. While it holds the mouse the screen selects text itself: a drag, a double-click (word, path or link) or a triple-click (line) selects, the release copies through `pbcopy`, `wl-copy`, `xclip` or `xsel`, the tmux buffer inside tmux (loaded with `-w`, so tmux 3.2 and later pass it to the terminal's clipboard) and OSC 52 over SSH outside tmux, a transcript copy joining wrapped lines back as the message reads, `Ctrl+Shift+C` copies again and `Cmd`-click (`Ctrl`-click off macOS) opens an `http` or `https` link. The terminal's own selection still works past the capture: `Fn`-drag in macOS Terminal, `Option`-drag in iTerm2, `Shift`-drag elsewhere. `--no-mouse` gives the terminal back its copy-on-select. |
| `--no-motion` | Holds the working marks still: the working line keeps its first star frame `✻` (`*` under ASCII), every other working mark draws the working glyph `◐`, and the loop stays on its one-second tick while a chat send is out, so a slow link or a screen reader gets no redraw per step. `BOTS_NO_MOTION=1` does the same, and `bots ui` passes the variable through; `bots ui` forwards the flag. |
| `--theme <system\|dark\|mono>` | Opens the screen in one of three themes, `system` by default. `system` and `dark` draw the sheet as written for a dark page, and `mono` draws no colour. `NO_COLOR`, `TERM=dumb`, a stdout that is not a terminal and `--mono` still draw without colour whatever the theme. The removed theme name still opens the screen: it draws dark and prints `the light theme was removed; drawing dark` once on stderr. Any other value is refused. |
| `--version` | Prints `bots-ui <version> contract <n>` and exits. |

The display choices also live in `skilled-bots/ui.json` under the config folder (`XDG_CONFIG_HOME`, else `~/.config`). The settings list changes them on screen at once and saves the file whole, re-reading it first so a choice another screen saved stays. Its rows are `Theme` (`dark` or `mono`), `Mouse` (`on` or `off`), `Notices` (`off`, `questions` or `questions and failed runs`), `Motion` (`on` or `off`), `Glyphs` (`unicode` or `ascii`) and `Editor` (the `VISUAL` or `EDITOR` command, set before the screen starts and never changed on screen). What wins over the file: `--mono`, `--theme`, `NO_COLOR` set to a non-empty value, `TERM=dumb` and a stdout that is not a terminal decide the theme, `--mouse` and `--no-mouse`, `TERM=dumb` and a redirected stream decide the mouse, `--bell` and `--bell-failed` decide the notices, `--no-motion` and `BOTS_NO_MOTION=1` decide the motion, and `--ascii` decides the glyphs. A setting so decided is locked for that start: its row says `<source> wins this start`, does not change on screen and never reaches the file.

---

## 7. KEYS

The screen is one view: the open bot's page, with the bots list, the health list and the settings list each standing in the place of the input while it is open and the transcript above them. A conversation is the whole terminal at every width, and the list opens on `Tab` or `Alt+S` rather than beside it. `Tab` switches between them, `Enter` on a bot shows its page and `Esc` on the page opens the list. On the screens that keep a key bar, it names the keys of the zone that holds them, each `Enter` as the action it runs there. A narrow bar shortens its hints and drops them from the last one, but never the first one or `Esc`.

| Where | Key | Action |
|---|---|---|
| Anywhere but the live view | `Ctrl+P` | Open the command menu for what you are on, also while you type and from a question card. From the help, health, permissions, run detail and fields sheets it closes the sheet first |
| Bots panel, and the page or the message box while the message is empty | `/` | Open the command menu. With text typed `/` is a letter |
| Bots panel, live view, and the page or the message box while the message is empty | `?` | Open the key help panel. With text typed `?` is a letter |
| Live view, and the page only where no message can be typed | `r` | Read the bots and the page again at once. In the bots list `r` types into the search, so use `refresh` in the command menu there |
| Bots panel, page, message box, question card, live view, permissions page and page of another repository | `Ctrl+N` or `Alt+N` | Open the next question that waits on you on its bot's page, keeping a half-typed answer. Pressed before the questions were read, it shows `Reading the questions` and holds every key but `Esc`, the next-question keys, exit, suspend and repaint until they are. If that read fails the screen says `Questions not read`. For `Alt+N` on macOS the terminal must send Option as Meta |
| Panel, page, message box, question card and run detail | `Ctrl+T` | Open the live view on the steps of the run. From a question card it shows the run that asked, and from a run detail the run shown there |
| Bots panel, page, message box and question card | `Alt+J` and `Alt+K` | Show the next or the previous bot in the panel's order, wrapping. On macOS the terminal must send Option as Meta |
| Bots panel, page, message box and question card | `Alt+E` | Open the health list in the place of the input, with the transcript above it. It holds one row per bot that waits for you or whose last run failed, and per bot with a setup fault, in the order of the bots list. The rows under a bot say the cause and give the repair command to copy, which the screen never runs. A listener that is down has a line of its own. With nothing to look at the list says `Every bot is fine.` |
| Bots panel, page, message box and question card | `Ctrl+X` | Take back the newest answer you sent, while its run still waits. For ten seconds it works whatever bot is shown and the header counts them down, as `Ctrl+X Take back <bot> 9s`. After that it takes back the newest answer of the shown bot until its run starts. While your message or your words hold text it does nothing, and `take back` in the command menu still works |
| Page, message box and live view, a run of the shown bot at work | `Ctrl+C` | Ask in the row of the run whether it must stop, as `Stop <bot>? This ends its run.` `Enter` stops it and `Esc` keeps it. A second `Ctrl+C` leaves the screen and the run goes on. On the page any other key closes the question and does its usual job |
| Bots panel, and the page with no run at work | `Ctrl+C` | Exit on a second press, the first draws an exit hint |
| Anywhere | `Ctrl+D` | Exit on a second press, the first draws an exit hint |
| Anywhere | `Ctrl+L` | Repaint the whole screen |
| Anywhere | `Ctrl+Z` | Suspend the screen to the shell, and stay and say so where the shell holds no job control |
| Bots list | `Up` and `Down` | Move the pick to the bot above or below |
| Bots list | Any printable key but `/` and `?` | Type it into the search, which narrows the list to the bots it matches |
| Bots list | A click | Pick the row it lands on. A click on the picked row opens it, as `Enter` does |
| Bots list | `Enter` | Open the picked bot's page. When a question of that bot waits, its card opens. Else the keys go to the message box |
| Bots list, a row of another repository | `Enter`, or a click on the picked row | Show in the place of the page which repository waits and the commands that open it |
| Page of another repository | `c` | Copy the commands |
| Page of another repository | `Esc` or `Ctrl+C` | Close it and go back to the list |
| Bots list | `Tab` | Give the keys to the page |
| Bots panel, page, message box and question card | `Ctrl+Left` and `Ctrl+Right` | Show the previous or next open-bot tab, wrapping |
| Bots panel or page, a tab open | `Ctrl+W` | Close the active bot tab. In the message box and in your words on a card it deletes the word before the caret |
| Bots list, a search typed | `Esc` | Take the search off, and a second `Esc` closes the list |
| Bot page | `Tab` or `Esc` | Open the bots list in the place of the input |
| Bot page | `Up` and `Down` | Scroll the timeline one line. Up from the window at rest opens the window at the line that window ends on, and Down takes it back to rest |
| Bot page | `PgUp` and `PgDn` | Scroll one window keeping one line in view |
| Bot page | `Home` and `End` | Jump to the first entry or to the newest, which follows new entries again |
| Bot page, also typing | `Ctrl+F` | Search the transcript; `Enter` jumps to the newest match, `n` and `N` step older and newer, `Esc` closes it with the scroll put back |
| Bot page, also typing | `Ctrl+O` | Open the output of every group and command on the page while any stands folded, or fold them all when all stand open. The row at the top of the window keeps its place. A click opens or folds one row, and a click folds a thought, which the key leaves alone. A page with no group or command does nothing, and the key never chooses or sends an answer. The line of a command that has output names the key behind its title, folded and open, where the row has room for it. In an opened group a blank row stands above each call. |
| Bot page | Any letter, digit or sign | Start a message to the shown bot with it, so no letter is a command here. `/` and `?` keep their work while the message is empty |
| Bot page | `Enter` | Put the keys in the message box |
| Bot page | `Alt+H` | Turn the colouring of a reply's fenced code blocks off and back on |
| Typing a message | Any printable character | Add it to the message |
| Typing a message | `@` at a word start | Type `@` and open the list. Once a letter is typed after the `@`, it first offers each bot's alias and then its id, as `@<name>`, for every name that starts with the typed text. Then come the files of the folder `bots ui` started in, from `git ls-files` inside a repository or a four-level walk outside one, dot paths left out, sorted and at most 200 matches shown, with no file read. `Up` and `Down` move the highlight, `Enter` puts the highlighted name or relative path in place of the `@` and its text and sends nothing, and `Esc`, a space or a `Backspace` past the `@` closes it and keeps the text |
| Typing a message | `Enter` | Send the message. While a send is out it holds the message as one queued line, drawn muted on its own row above the input as `queued · <line> · Alt+Up Take back`, the key leaving first where the row is too narrow for it, and sent as typed when the send returns. With a line already queued it does nothing. A send that fails sends no queued line: both go back to the draft. While a question of this bot waits, the words go to it as its answer instead, picked where they name a reply or its number, and one more `Enter` sends it |
| Typing a message | `Alt+Up` | Take the queued line back in front of the draft, sending nothing. It answers on the page and while typing, while a send is out and a line is queued |
| Typing a message | `Up` and `Down` | Move the caret between draft rows, and recall a sent line from the first or the last row |
| Typing a message | `Ctrl+R` | Search the history newest first; `Ctrl+R` again steps older, `Enter` keeps the match in the draft, `Esc` puts the draft back |
| Typing a message | `Ctrl+J` | Add a line feed. The hint names `Ctrl+J` alone. `Shift+Enter`, `Alt+Enter` and `\` then `Enter` still add a line feed. `Shift+Enter` needs a terminal that grants disambiguated keys and `Alt+Enter` one that sends Option as Meta. `\` then `Enter` works in every terminal |
| Typing a message | `Left`, `Right`, `Home`, `End`, `Ctrl+A` and `Ctrl+E` | Move the caret one character, or to the start or the end of its line |
| Typing a message | `Ctrl+W`, `Ctrl+K` and `Ctrl+Y` | Delete the word before the caret, or from the caret to the end of its line, keeping the text for `Ctrl+Y`, which puts it back |
| Typing a message | `Alt+B`, `Alt+F` and `Alt+D` | Move one word back or forward, or delete the word after the caret, where the terminal sends Option as Meta |
| Typing a message | `Ctrl+U` | Clear the draft and keep it as the newest history line |
| Typing a message | `Ctrl+G` | Open the draft in `VISUAL`, else `EDITOR`, on an owner-only temporary file; the screen steps aside until the editor exits, then the file is the draft and is removed |
| Typing a message | `Ctrl+S` | Set the draft aside, bring it back or swap it with the draft. The composer's top edge reads `stash` while a draft is set aside |
| Typing a message | `Backspace` | Delete the character before the caret, or the whole paste chip when the caret is just after one |
| Typing a message | `?` on an empty draft | Open the key help panel; with text typed, `?` is a letter |
| Typing a message | `Esc` | Leave typing and keep the draft. A send that is out goes on. `Ctrl+C` is what asks to stop its run |
| Typing a message, no run at work | `Ctrl+C` | Leave typing and keep the draft |
| Typing a message | `Tab` | Leave typing, keeping the draft, and give the keys to the panel |
| Question card | `1` to `9`, `Up` and `Down` | `1` to `9` choose the answer with that number, or type the digit into your words. `Up` and `Down` move a `❯` mark over the answers and choose nothing. While a text is longer than its room they scroll it instead, and while your words are open they move in the words |
| Question card | `Enter` | Choose the marked answer, send the chosen answer, or show the next part of a text you did not read to its end. The first `Enter` on your own words puts them on the send line in quotes, and the next `Enter` sends them. `Enter` sends only once the send line has stood for 350 ms and no other `Enter` came in that time, so a held key or a double press sends nothing, and a next `Enter` sends only 700 ms after one that did something. With nothing chosen, no mark standing and nothing left to read it does nothing |
| Question card | Any letter | Open the line for your words with that letter. Your words are never a yes. On a `PERMISSION` card they go back as a No with a reason |
| Question card | A click on an answer | Choose it, while the screen holds the mouse. It sends nothing |
| Question card | A click on `Send` | Send the chosen answer or your own words, so an answer by mouse takes two clicks. `Send` is grey until an answer is chosen. A card without room for its row sends from the `Enter Send` hint in the footer |
| Question card | A click on `Change` | Let go of the chosen answer, as `Esc` does |
| Page, a run of the shown bot at work, from 24 rows | A click on a thought | Fold it to `Thinking...`, or open it again |
| Bot page | A click on a group or a command | Open its output where it stands, or fold it again. The row stays where it was clicked while the rows under it open, and the click never chooses or sends an answer |
| Any button or footer hint | Press and release | It lights up under the pointer and acts when the mouse button comes up on it. Moving off it before letting go does nothing. A press within 300 ms after the window came to the front, or on a button that only just came to stand there, does nothing either |
| Question card | `Left` and `Right` | Change how long the chosen permission stands |
| Question card | `Ctrl+O` | Open the folded text, or fold it again |
| Question card | `PgUp` and `PgDn` | Move the text one page |
| Question card | `Esc` | Go one step back: the chosen answer, the opened text, then the card. A closed question stays closed until you open it again |
| Question card | `Ctrl+T` | Show the steps of the run that asked |
| Question card | `Tab` | Give the keys to the panel, with nothing chosen and your words kept |
| Question card | `Ctrl+C` | Close the card, keeping your words for the next time it opens |
| Question card | `Ctrl+]` | Fold the question away, and the same key brings it back. A plain terminal sends the byte as `Ctrl+5`, which does the same |
| Question card, typing | `Ctrl+J`, `Shift+Enter` or `Alt+Enter` | Add a new line |
| Question card, typing | `Left`, `Right`, `Home`, `End`, `Backspace`, `Ctrl+A`, `Ctrl+E`, `Ctrl+W`, `Ctrl+K`, `Ctrl+Y`, `Alt+B`, `Alt+F` and `Alt+D` | Edit your words as the chat keys edit a message |
| Live view | `Up` and `Down` | Pick the step above or below |
| Live view | `Enter` | Open the picked step, or fold it |
| Live view | `Ctrl+O` | Open every step, or fold them again |
| Live view | `Ctrl+F` | Find text in the steps. `Enter` goes to the newest match and `Esc` closes the find with the view put back |
| Live view | `n` and `N` | Go to the next older match of the find, or back to the newer one |
| Live view | `c` | Copy the whole picked step, also the rows a fold hides |
| Live view | `PgUp` and `PgDn` | Move one page, keeping one row in view |
| Live view | `Home` and `End` | Go to the first step, or to the newest one and follow it |
| Live view | `Ctrl+N` | Move on to the next question that waits on you |
| Live view | `Alt+J` and `Alt+K` | Show the next or previous bot with the view open on its run |
| Live view | `i` | Open the detail of this run |
| Live view | `Ctrl+C` | While the run works, ask whether it must stop. `Enter` stops it and `Esc` keeps it. Else close the view |
| Live view | `Esc` or `Ctrl+T` | Close the view and go back to what was under it |
| Command menu | `Up` and `Down` | Select the entry above or below |
| Command menu | Any printable character | Filter the entries: names a word of which starts with the text first, then entries whose detail does, then those that hold it inside a word, then those whose name's words start with its letters in order, so `nq` finds `Ctrl+N Next question`. A key entry matches on its label alone and an `answer` entry starts a word only on its bot's name. Every matched letter of the name draws bold |
| Command menu | `Backspace` | Delete the last filter character |
| Command menu | `Enter` | Run the highlighted command: a read command at once, a confirm line for `run`, `stop`, `pause`, `resume`, `enable` and `disable`, such as `Pause digest?  Its schedule stops until you resume it` |
| Command menu | `Enter` on `edit`, `refresh` or `ask why` | Open the shown bot's `BOT.md` in `VISUAL`, else `EDITOR`, read every surface again, or put `Run <run id> failed: <reason>. What went wrong?` in the message box, sending nothing until `Enter`. `ask why` stands there only after a failed run |
| Command menu | `Enter` on `rename` | Open the rename prompt for the conversation on screen, in the row above the message box as `title: <typed>_ · Enter rename · Esc cancel`. `Enter` runs `bots chat --rename <title> [--conversation <name>] --repo <checkout> -- <bot>` and `Esc` or `Ctrl+C` closes it with nothing run. A refusal shows on the notice row, and a rename that lands toasts `Renamed to <title>` |
| Command menu | `Enter` on `fields` | Open the conversation's fields under the transcript. `d` or `Esc` closes them. Where no message can be typed `d` on the page opens them too |
| Command menu | `Enter` on `no questions` | Say yes to the shown bot's oldest open approval and to the same kind of question for one hour, after a confirm line that names the question. A question whose card was not read to its end opens instead and gets no yes. A yes to paying, sending, merging, deploying or credentials never gets it |
| Command menu | `Enter` on `permissions` | Open the page of what runs without asking |
| Command menu | `Enter` on `take back` | Do what `Ctrl+X` does, also while a message is typed. It stands there only while an answer can be taken back |
| Command menu | `Enter` on `answer` | Open that waiting question's card on its bot's page, as `Ctrl+N` would, sending nothing. One `answer` per waiting question follows the health command, oldest first |
| Command menu | `Enter` on `ask @a @b <text>` | Send the text to each bot named, one at a time through the chat send, and toast whom it asked. A line naming no bot, an unknown bot or no text sends nothing and says why under the filter |
| Command menu | `Enter` on `settings` | Open the settings list, where each setting changes on screen at once and is kept in `skilled-bots/ui.json` |
| Command menu | `Enter` on `print` | Write the shown conversation to the shell as plain text once the screen exits cleanly |
| Command menu | `Enter` on `transcript` | Open the transcript viewer, full screen and read-only; the arrows, `PgUp`, `PgDn`, `Home` and `End` scroll it and `Esc` closes it. The `/transcript` command reaches it too, and no key does |
| Command menu | `Enter` on `conversation` | Read that conversation of the shown bot on its page. The menu lists the bot's own conversation while a named one is shown, then each named one the page does not show, as `<name>: <title>` or `<name>` |
| Command menu | `Enter`, on the confirm line | Send the confirmed verb, only while its line is shown whole |
| Command menu | `Esc`, on the confirm line | Go back to the list, sending nothing |
| Command menu | `Esc` or `Ctrl+C` | Close the menu |
| Help panel | `Up`, `Down`, `PgUp` and `PgDn` | Scroll one row or one page |
| Help panel | `?`, `Esc` or `Ctrl+C` | Close the panel |
| Health list and settings list | `Up` and `Down` | Move the pick to the row above or below |
| Health list | `i` | Name the item that holds a bot and the launchd jobs it lost, or leave them out again. They are left out each time the list opens |
| Health list and settings list | `Esc`, `Alt+E` or `Ctrl+C` | Close the list |
| Settings list | `Enter` or `Space` | Change the picked setting at once. The change is kept in `skilled-bots/ui.json` in the config folder. A row that a flag or a variable decided says `<source> wins this start` and does not change |
| Permissions page | `Up` and `Down` | Pick the permission above or below |
| Permissions page | `x` | Ask whether to take the picked permission back. `Enter` takes it back and `Esc` keeps it |
| Permissions page | `Enter` | Open the steps of the run that used it last, or the question it came from |
| Permissions page | `Esc` or `Ctrl+C` | Close the page |
| Conversation fields | `d` or `Esc` | Close the fields and return to the page |
| Too-small screen | `Ctrl+D` | Exit |

On the page and in the message box every letter is text, and in the bots list every printable key but `/` and `?` types into the search. The commands stand in the command menu under their name, so `Ctrl+P` reaches them from anywhere. On a conversation page the command menu stands in at most five rows under the input, between the input's lower rule and the footer, and a short window shortens the list to the rows it leaves while the transcript keeps one row. The list starts three columns in, under the words you type, and on a screen under 40 columns in the first column. The chosen command wears a `→` mark in front of its name, and names that start with the typed letters stand first. When more commands match than the list shows, a quiet count row such as `(1/23)` closes it. A first run and the bots list keep the docked panel. A paste into the message keeps its line feeds and never sends it, and a paste into a typed answer keeps them too. A paste of more than ten lines draws in the message as one chip, `[pasted N lines]`, and the send puts the whole paste back in its place. The chip is one unit: the caret steps over it, a delete that touches it takes it whole, and it keeps its paste while the message, the set-aside draft or the put-back text holds it. A terminal that does not mark a paste sends it as a fast run of keys, and a run whose keys arrive within 8 ms of each other lands as one paste too, so a key in it never acts as a shortcut and its returns stay line feeds. Only a typed line, a menu or a card holds keys that way. On the panel and the page, keys that arrive together each act.

A waiting question of the shown bot opens by itself on its page while the page holds the keys, the message box is empty and nothing covers the page. Another bot's question never opens this way. On a conversation page it stands as a screen in the place of the input: one rule above and one below across the full width, no box, no title rule, no close button and no key bar of its own, with rows of the conversation above it. Nothing is chosen when it opens. `Up` and `Down` move a `❯` mark over the answers and choose nothing. `Enter` or a number chooses the marked or numbered answer, and the chosen answer or your own words stand on a short send line with `Enter to send` and `Esc to change` before a second `Enter` or a click on `Send` sends, and after an `Enter` that did something a next `Enter` sends only 700 ms later. While it waits, the transcript above shows the ask as a tool row, `● Ask 1 question`, with `✻ Waiting for your answer (asked 13:37)` under it. On a delete permission the command stands in red. The quiet row of keys under the screen's lower rule names the numbers, arrows and `Esc` while nothing is chosen. Only when the screen cannot hold what an answer needs, in a small window or under a very long question, the question takes the whole window. In both forms only the text scrolls. A yes can be chosen only after the whole question was drawn.

### The live view

`Ctrl+T` shows what a run does, step by step: its thoughts, what it says, its commands with their output and its edits as a diff. It opens on the run at work, else on the bot's newest run. From 100 columns it draws under the header line and its rules, and below that no header line is drawn and the steps start at the top row. It follows the newest step until you move. A view you moved stands still, says how many steps came since and follows again on `End`. An open question always goes first and closes the view. The view keeps the newest 2,000 steps of a run.

You also see the current step without the view:

- In the bots list a working bot's row names its current step, such as `Run cargo test`. A step that has ended opens on `Last: `. After more than five minutes without a new step the row says so, as `No new step for 6m`.
- In the chat the working line above the input is the row of the run at work, and the transcript draws no second head row for that run. It stands for any run at work of the shown bot, also one no send from this app started, and reads `✻ Working… (12m)`, or `✶ Running npm run build… (41s · ↓ 52 tokens · 2 steps · Ctrl+T shows them)` while the runtime reports a step. A narrow row drops the step count, then the tokens, then the key's word. Its time counts from the send's own start until the page names the run it began, and from the run's own start once it does. From 24 rows one blank row stands above the working line and one stands between it and the input's top rule, and while the bot's open question stands in place of the input there is no working line. The newest steps stand in the transcript where the run stands, at the column of the messages: the mark at column 1 and the words at column 3, at every width. From 24 rows the chat shows as many steps as fit. A row such as `1 step not shown` or `6 steps not shown, 1 failed` counts the ones that do not, and a click on it opens the live view. The newest thought stands whole while the window has room, else its last lines stand under a count of the earlier ones. A thought carries the mark `∴`, and a click folds it to `Thinking...` and a click again opens it. A run that stopped for a permission says `asked for a permission` before and after its answer, and `the permission expired` once that wait has run out. A run that stopped for a plain question says `asked you a question`, and `the question expired` once that wait has run out. One blank row stands between two steps, also around an edit, and a task that repeats the message is not drawn. No tool stands in a box on the page: a call draws as one quiet line, its dot in the ink of its state with its verb in bold and what it did and its facts at the right edge, where a command line puts its count and clock, and calls in a row fold into one sentence under the group's dot. A tool's other rows draw under its head, so only the lines an edit changed stand on a ground. An added line keeps its green number and sign on a faint green ground and a removed line its red number and sign on a faint red ground, the words the edit changed stand on a stronger ground of the same colour, the code draws in the colours of its language and the lines around the change stay quiet grey. The head's count reads `+3` in green and `-1` in red, and without colour the signs + and - say it. The box grounds, grey while a tool runs, green when it worked and red when it did not, draw in the steps view that `Ctrl+T` opens. Below 24 rows a tool takes one row and no box, four steps show on a wide page and three on a narrower one.

The steps are cleaned before they are stored, so the screen only reads clean text. The cleaning removes the secrets the bots runtime knows. Three kinds can slip through:

- a secret nobody stored, because the runtime does not know it
- a secret shorter than 8 characters
- a secret printed in pieces, such as one half per line

So do not share a copied step before you read it.

---

## 8. THE CONVERSATION ON THE PAGE

The screen opens on the shown bot's page with the composer focused, at every width. The first status read picks the bot: the one the payload's `checkout.lastBot` names while the checkout still defines it, else the only bot. With several bots and none remembered it picks the first bot in attention order. The bots list, which opens over the page on `Tab` or `Alt+S`, and the command menu are the ways to pick another bot.

| Call | Argv | When | Deadline |
|---|---|---|---|
| Read | `bots chat --transcript --json --repo <checkout> -- <bot>` | On showing a bot, on choosing a conversation in the menu and after each send. A refresh poll reads it as the `chat` part of the merged call | 10 seconds |
| List | `bots chat --list --json --repo <checkout> -- <bot>` | On opening the command menu, when a transcript read of a bot lands before its list was read or while the list lacks a conversation that now has messages, and after a rename lands | 10 seconds |
| Rename | `bots chat --rename <title> [--conversation <name>] --repo <checkout> -- <bot>`, the title one argument | `Enter` in the rename prompt | 30 seconds |
| Send | `bots chat --message - --repo <checkout> -- <bot>`, with the line on stdin | `Enter` while typing | None, the bot run's own bound ends it |

With a named conversation chosen, the read and the send add `--conversation <name>`.

A bot reads by its alias wherever the screen names it: the bots panel, a reply's facts line, the working line, the welcome block, the open question, the composer placeholder, the conversation fields' `last reply`, the status bar's finished-run line and the desktop notices. The alias comes from the status read's `alias` on the bot's row, else its `checkout.aliases` map, and only an alias of 1 to 32 lowercase letters, digits and dashes is drawn, so any other text reads as the id. An alias that is a listed bot's id, or that two listed bots carry, is never drawn and never offered, so the bot reads by its id, as the CLI resolves an id first. The id stays in reach where a bot is examined: the conversation fields name `default bot <alias> (<id>)`. The command menu's confirm line names both: its question reads `Pause <alias> (<id>)?  Its schedule stops until you resume it`, and the line under it holds the command with the id, as `bots pause -- <id>`. A compact tile is the shortest leading part of the shown name no other shown name shares, so `pb-alpha` and `pb-beta` with the aliases `ada` and `abe` read `AD` and `AB`.

A conversation reads by its title. The command menu lists a named conversation as `<name>: <title>`, and the conversation fields add a `title` line. The name comes first, so a long title the menu cuts never cuts the name `--conversation` takes. The title comes from the list read's `title`, which the screen cleans again before it draws: control characters become one space, format characters such as bidi marks and zero-width spaces leave, the joiners emoji are built with stay, at most 320 characters are kept and the cut at the pane's width counts display cells, so a wide character is never split. A conversation with no title, or a list from a runtime that sends none, draws as before.

The send runs on a chat worker thread of its own, in its own process group with stdout closed, so the panel and the page keep reading while a run lasts minutes. The line stands on the page at once as the operator's own turn, before the bot's file has it, and a line that was refused and is sent again stands once. While the send is out, the last row of that line carries `sending…` at its right end, or the mark stands alone at the right edge under the text when the last row has no room. A reader who scrolled up keeps the same rows when a send starts, when it ends and when an answer lands. A send that exits 0, 1 or 5 appended a reply, so the pane reads the transcript again. A send that exits 6 saved the line and queued it behind a bot busy with another run, so the line stays out of the draft, the pane reads the transcript again, and the notice row draws the CLI's own sentence with no failed mark and no key beside it. The exit code is what marks that row, not the sentence, so a reworded line still draws as a wait, and the next send that lands clean takes the line off the row. A send that exits 1, 2 or 4 puts its line back in the draft behind `Enter sends it again`, and the first line the bots CLI wrote itself shows in the notice row. Exit 1 appended the line and its failed reply before it failed, while exit 2 and a refusal at 4 appended nothing. A run drains an executor whose own stderr the CLI echoes on the same stream, so the notice row and the status bar's failure line never carry a line the executor wrote. A send that leaves nothing but executor chatter draws no line there. Quitting never waits for a send: the run goes on and its reply lands in the conversation file.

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
| `❯` | `>` | A selected row's focus mark, a picked bot's mark, the mark over a highlighted or chosen answer, the send line and the composer prompt |
| `●` | `=` | What the bot says among the steps of a run |
| `∴` | `~` | The mark in front of a thought on the page and in the steps view |
| `─` | `-` | The screen's rules under the header line and over the footer, a pane's top and bottom rule, the rule above a docked detail, a panel's top rule and the composer's rule |
| `╌` | `-` | The dashed rules around the asked text in an open question |
| `│` | a vertical bar | The bar that marks a thought row in the steps |
| `▎` | a vertical bar | A markdown quote's bar |
| `·` | `-` | The separator between two facts, two footer labels or two parts of a sentence |
| `⎿` | a backslash | The next step on the page a repository with no bot draws |
| `→` | `>` | The mark in front of the chosen command in the slash list |
| `↑` and `↓` | `^` and `v` | A scroll hint and the count of the rows a panel or a composer hides |
| `…` | `...` | The end of a line cut to its width |

The working line in Chat carries a star that steps through `SHEET.star` every 250 ms, and the screen ticks at that rate only while a send is out:

| Frames | Fallback frames | Where it draws |
|---|---|---|
| `✻ ✽ ✶ ✢` | `*` | The star of the chat working line |

Every other working mark keeps the braille spinner of `SHEET.spinner`, `⠋ ⠙ ⠹ ⠸ ⠼ ⠴ ⠦ ⠧ ⠇ ⠏` with the fallbacks `\| / - \`.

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
| `src/components/` | The 34 visual parts of the screen, one part per file |
| `src/screens/` | The band split, the draw order, the ASCII pass, the bots panel, the bot page and the live view |

---

## 12. VALIDATION

Run from the repository root:

```bash
cargo fmt --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --check
cargo clippy --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --all-targets -- -D warnings
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --release --test pty_smoke
```

The last command runs the release binary in a pseudo-terminal and approves one item. The `answer_flow`, `answer_sizes`, `chat`, `cli_client`, `end_to_end`, `live` and `pty_smoke` targets run the fake bots CLI at `tests/fixtures/bots` instead of the real one. The `card_frames`, `panes`, `permissions`, `render_keys`, `golden` and `gallery` targets draw from states the tests build, and `architecture` reads the crate's own sources, so none of them starts a CLI at all.

The frame comparisons write only when a run asks them to. `BOTS_FRAMES_WRITE=1` turns the `panes`, `chat`, `answer_flow` and `end_to_end` comparisons into writes of `design/mockups.md` and `design/chat-mockups.md`, and `BOTS_GOLDEN_WRITE=1` rewrites the files under `tests/golden/`. [`design/write-frames.sh`](design/write-frames.sh) runs the first pass, copies each design document to the file CI diffs and then runs its test targets again plainly, so a test that spells a glyph in its own assertion is named rather than silently rewritten. Neither variable is set in CI, and the script never runs there.

---

## 13. DESIGN DOCUMENTS

- [`design-system/README.md`](design-system/README.md) opens the design system: every part, token file and screen with its picture, the guides and the style reference.
- [`design/mockups.md`](design/mockups.md) holds one frame per screen state at 80x24 and 120x40, and the too-small screen at 30x7.
- [`design/chat-mockups.md`](design/chat-mockups.md) holds the bot page's twelve conversation states at 80x24 and 120x40, copied from the approved chat design.
- [`../skilled-bot-status/references/terminal-screen.md`](../skilled-bot-status/references/terminal-screen.md) describes the key bindings, glyphs, panes, payloads, thread model and size floor.

---

## 14. DESIGN REFERENCE AND LICENCE

openhuman's terminal client (licensed GPL-3.0) was read as a design reference for the screen's shape, the terminal guard, the minimum-size screen, the footer key line, the banner and the two palettes, and no code or text was copied from it. The crate is MIT.

`src/notify_osc.rs` is an adapted port of `codex-rs/tui/src/notifications/osc.rs` from OpenAI Codex at commit `7fbe0a8018eb3ea4db1cefa7cd37005c83b24bbc`, under the Apache License, Version 2.0. The file keeps the Apache-2.0 header, the Codex NOTICE lines and the Ratatui attribution lines, and says how it was changed. [`THIRD-PARTY-NOTICES.md`](../THIRD-PARTY-NOTICES.md) names the source path and the commit and holds the licence text. `Cargo.toml` names both licences in its `license` field, `MIT AND Apache-2.0`; the field changed for that file alone, and the dependencies and `Cargo.lock` did not.

`src/paste_burst.rs` is an adapted port of `codex-rs/tui/src/bottom_pane/paste_burst.rs` from OpenAI Codex at the same commit, `7fbe0a8018eb3ea4db1cefa7cd37005c83b24bbc`, under the Apache License, Version 2.0. It keeps the Apache-2.0 header, the Codex NOTICE lines and the Ratatui attribution lines, and says how it was changed. [`THIRD-PARTY-NOTICES.md`](../THIRD-PARTY-NOTICES.md) names its source path and the commit. It imports only `std`, so it added no dependency, and the `license` field already named Apache-2.0.

`src/external_editor.rs` is an adapted port of `codex-rs/tui/src/external_editor.rs` from OpenAI Codex at the same commit, `7fbe0a8018eb3ea4db1cefa7cd37005c83b24bbc`, under the Apache License, Version 2.0. It keeps the Apache-2.0 header, the Codex NOTICE lines and the Ratatui attribution lines, and says how it was changed. [`THIRD-PARTY-NOTICES.md`](../THIRD-PARTY-NOTICES.md) names its source path and the commit. The source's `tokio`, `tempfile`, `thiserror`, `color_eyre` and `codex_protocol` uses were replaced with `std` and `libc`, so it added no dependency.

---

## 15. THE SCREEN

The help panel, the permissions page and the page of a question in another repository split the frame into three bands: the header line on the first row, the body and the status bar on the last row. A conversation is the whole terminal, first row to last, and the bots, health and settings lists and a run's page draw no bands. The frame draws no boxes: two full-width grey `#3f3f46` rules sit under the header line and over the status bar on the screens that keep them, and each pane's title stands on its own row or on the rule where the frame is short. The bots list stands in the place of the input with the transcript above it: a title row, a keys row, a search line and one row per bot in attention order. A pane of three rows or more draws its rules, so the 24x8 floor still draws a ruled pane with four text rows, and a shorter pane draws its text alone. [`design-system/DESIGN.md`](design-system/DESIGN.md) writes the page down as a style reference.

The header line opens with ` BOTS` and names what needs you: `1 needs you` or `<n> need you`, `Questions not read` in place of that count while the first read of the questions failed and `<n> failed`. A warning follows when a read failed, a read went stale or a listener is down, and from 60 columns the count of waits in other identities. The right end holds one thing: an answer that was not sent, `Taken back` while the reopened question fills the window, the way to take an answer back, `Ctrl+N Next question` while another question waits or, from 60 columns, the age of a reading that is a minute old, as `Updated 2m ago`. A warning the line cannot hold goes to the status bar. In the bots list the picked row stands on the selection band with a `›` mark in front of it. At 16 colours and in mono it draws in reverse video.

The bots list draws one row per bot in attention order. On a conversation it stands between two rules directly above the two footer lines, as tall as its content, and the page stays in view above it. Where the page would keep fewer than three rows above it, the list takes the whole terminal. Its title row reads `Bots (3)` with the count of bots that wait at the right edge, a keys row under it reads `type to search · ↑↓ move · Enter open · / actions · Esc close`, and a search line with a `>` in front takes the typing. A bot takes one row: its state mark and name, its status in whole words with the news behind it and its time at the right edge, and the picked row wears a band and a `›` mark. A name or a news too long for the row is cut with `…`. A list taller than its room keeps the picked row in view and counts the rows it holds back, as `↑ 4 more` and `↓ 2 more`. No row of open-bot tabs stands above the conversation and no schedule line stands on top of it: one timeline of messages, replies, run events and open questions opens on a blank row and the day line, and the shown bot's open question stands as a screen in the place of the input. A line that says `Today` or the date opens each day of the timeline.

On the screens that keep one, the status bar holds a chip that names where you are and the keys of that place, and its right end says one thing per frame, in this order: the exit hint, a toast, the first line of a failure with its re-run command while it fits, the warning the header line could not hold, then a run that just finished. A conversation draws no status bar: a status line takes its footer's first line whole while one stands. A run that was working in one Activity read and is done or failed in the next draws `✓ hello done` or `× hello failed` for five seconds, with a failed run's mark and words in the same roles the failure line uses, and when several runs finish in one read a failed run is named first whatever the read order, else the first run read, and the rest are counted, as `✓ hello done +1` or `× digest failed +1`. A failure holds the line for its five seconds: a later read in which runs only finished well adds them to its count, and only a newer failure replaces it. Otherwise the right end is blank. A status too wide to stand beside the first key hint is cut with `…` to the room that hint leaves. It is dropped where that room is under 12 columns. Only the exit hint may take the place of the first key hint.

The dark palette is the sheet written in [`design-system/DESIGN.md`](design-system/DESIGN.md): near-white `#f0f0f0` text on the terminal's own background, secondary and faint `#a1a09f`, rules `#3f3f46`, accent `#a5d5fe`, pale yellow `#fefdc2` for what waits on your answer, working `#a5d5fe`, done `#b4fa72`, failed `#ff8272` and the selection band `#2a2726`. It is decided once in the sheet and the tier is read once at start. The full token table is in [`design-system/DESIGN.md`](design-system/DESIGN.md):

| Role | Ink | 256 | truecolor |
|---|---|---|---|
| Text | `text` | 255 | #f0f0f0 |
| Secondary | `dim` | 247 | #a1a09f |
| Link and prompt accent | `accent` | 153 | #a5d5fe |
| Needs you | `needs_you` | 229 | #fefdc2 |
| Working | `working` | 153 | #a5d5fe |
| Done | `done` | 155 | #b4fa72 |
| Error and failed dot | `error`, `failed_dot` | 209 | #ff8272 |
| Rules | `rule` | 238 | #3f3f46 |
| Faint meta and hint | `faint` | 247 | #a1a09f |
| Operator line band | `band` | 234 | #221f1e |

A `COLORTERM` of `truecolor` or `24bit` takes the RGB values, a `TERM` that holds `256color` the indexed ones, and every other terminal takes the 16 words. Mono comes from `--mono`, from a `NO_COLOR` set to a value that is not empty or from `TERM=dumb`, or from a stdout that is not a terminal: every colour and background is dropped and every weight is kept, so the glyph, the weight and the word still carry the meaning.

The sheet names four surfaces. Each one is a fill with the inks chosen against it, held as a surface pair, and the ask takes the chrome pair. The ruled frame paints one of them, the selection band behind a picked row; its other fill is the band behind the operator's line.

| Surface | Where it draws |
|---|---|
| Chrome | No part paints this fill. The header line and the status bar draw on the page, and the ask draws through this pair. |
| Raised | No part paints this fill on the ruled frame. |
| Selection | The selected row's band, `#2a2726` at truecolor and 235 at 256 colours. |
| Ask | No part paints this fill on the ruled frame. |

The fills draw at 256 colours and at truecolor only. A 16-colour terminal draws the page alone, and mono or `--ascii` drops every fill, so a part keeps the style it had. A drawing part names the plane, not a colour: it draws with `Look::on(surface)` and takes its inks from that surface pair, so a fill and its inks move together.

The chat transcript and the welcome block stand open on the page. On a conversation the composer stands between two full-width accent rules with the footer's two quiet lines under them, and on the screens that keep a frame it stands under one plain rule, with `❯` in front of the draft. An empty box on a conversation draws a bare `❯` and reads `Answer <bot>` only while a question of that bot waits. The operator's turn opens on the prompt sign `❯` and draws its words white on the `#221f1e` band across the whole width. A plain reply opens on the round mark `●` in the gap before its words, so the words of both turns start in the same column. No head row carries a clock and a name any more. The day line names the day, and the closing line of a turn carries its clock time. Where more than one speaker talks, the name stands quiet on its own row. The shown bot's row draws on the selection band with its name in bold and `❯` in front of it. No status line stands under the composer on the screens that keep a status bar. A state glyph draws in its state's colour with no chip behind it.

The screen asks the terminal nothing about its page: it writes no background query and never turns on mode 2031. A terminal can still send a colour-scheme report unasked, `CSI ? 997 ; 1 n` or `CSI ? 997 ; 2 n`, and crossterm 0.29's event reader cannot carry one: it holds a `CSI ?` sequence ending in `n` until a later `u` or `c` arrives, and every key typed in between is lost. So a pseudo-terminal interposer stands in front of crossterm's reader (`src/input/`): at start the real terminal moves to a saved descriptor and the pseudo-terminal's slave takes descriptor 0 before crossterm's first read, and a copy thread reads the real terminal, takes such a report out and writes every other byte, unchanged, to the master. crossterm's own reader, unmodified, parses keys, pastes and mouse reports from there, and its own `SIGWINCH` source sends each resize, which the key loop copies onto the pseudo-terminal. A lone escape is held at most 15 ms, and when it goes on it goes in a write of its own: the bytes after it wait, at most 10 ms, until crossterm has read it, so an Esc followed at once by a mouse report, an arrow key or a paste reaches crossterm as Esc and that event, never as Esc and typed keys. A longer report prefix waits for its rest with no limit, as crossterm's own parser waits for an unfinished sequence, and a pause drops it, because its tail goes to the program that has the terminal next; nothing inside a bracketed paste is held or taken. The external editor gets the real terminal as its stdin while the copy thread is paused, and every other child takes a null or piped stdin. The guard turns the real terminal's raw mode off on exit, on a panic, across `Ctrl+Z` and around the external editor, and the interposer puts the real terminal back on descriptor 0 when the screen ends or panics. A panic while the editor or a stop has the terminal leaves descriptor 0 alone, and the interposer comes out when the screen ends. The interposer goes in whenever stdin is a terminal, so a report the screen never asked for costs no key and leaves the frame as it was.

Each frame sits in a DEC mode 2026 bracket on a terminal, so the terminal swaps a whole frame rather than half of one.

A web link in a chat reply or a detail page is wrapped in an OSC 8 pair only where the terminal reads one. `TERM_PROGRAM` has to be `Orca`, `iTerm.app`, `WezTerm` or `ghostty`, and the frame has to be neither mono nor ASCII. Only `http` and `https` links are wrapped, and a link of any other scheme stays plain text.

The bots list opens over the lower part of the page. It lists every bot the checkout defines once under the heading of its most urgent group, Needs you, Elsewhere, Failed and Working open and Scheduled, Done and Idle open unless the operator folded them. A bot takes one main row: its pick mark, state mark, name, status in whole words and age at the right edge, with `NO QUESTIONS` before the status words while a bypass is live, and a waiting bot's question wraps on the rows under its own. A working bot's row names its current step, never its output. While the first read of the questions failed, a bot with an open question in the status read stands under `May need you` with `Open question, text not read`. Message text starts two columns in on a narrow page. No row of open-bot tabs stands on the page: `Ctrl+Left` and `Ctrl+Right` switch the open bots and wrap, and `Ctrl+W` closes the active bot's tab outside text entry.

Run detail shows the whole answer of a run. Run detail and health cut no value: a long value wraps, the label stands above its value below 60 columns and a page that goes on ends on `↓ N more lines`. Help says the same when more keys are below. A pane without a text row draws no `❯`.

A phone grid keeps the same dark page. From 24 rows the pane draws its title row and rules, and a short pane draws its text alone:

| Frame | What it draws |
|---|---|
| 46x36 portrait | The page with its timeline and composer and without the schedule line, and the bots list over the lower part of the page. A waiting question stands as a screen in the place of the input |
| 92x12 landscape | Eight body rows, below the nine the framed composer needs, so the composer is one bare row |

Both phone grids keep the fills the dark sheet draws at 256 colours and truecolor, and their mono frames keep every glyph and weight.
