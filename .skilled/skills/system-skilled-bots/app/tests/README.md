---
title: "bots-tui tests: the crate integration tests"
description: "The crate's integration test targets, the modules each one loads, the fake bots CLI they all run and the commands that run them."
trigger_phrases:
  - "bots-tui integration tests"
  - "bots-ui test targets and fake bots CLI"
version: 1.0.2.0
---

# bots-tui tests: the crate integration tests

---

## 1. OVERVIEW

`tests/` holds the crate's integration test targets. Each top-level `.rs` file is one cargo test target and a crate root, so it declares its own modules and cargo builds it as its own binary. `answer_flow.rs`, `chat.rs` and `panes.rs` load the modules in the subfolder of the same name through `#[path = "..."]` lines, and `gallery.rs` loads the six entry modules and the page check under `gallery/`. `gallery.rs` and `golden.rs` also load `chat/support.rs` and `panes/support.rs`, while `conversations.rs` and `full_page.rs` load `chat/support.rs`, the support module that builds the chat states their entries read. `card_opens.rs` and `card_sweep.rs` load `answer_flow/support.rs`, which builds the page with its questions. The targets that declare `mod common` are `answer_flow.rs`, `answer_sizes.rs`, `card_opens.rs`, `card_sweep.rs`, `chat.rs`, `cli_client.rs`, `conversations.rs`, `design_md.rs`, `end_to_end.rs`, `full_page.rs`, `gallery.rs`, `golden.rs`, `live.rs`, `panes.rs` and `small_findings.rs`. `end_to_end.rs` also loads `panes/support.rs` through a `#[path]` line, for the fixed clock `support::now` and the expected frames `support::expected_frame` reads. `architecture.rs`, `card_frames.rs`, `interposer.rs`, `notices.rs`, `permissions.rs`, `pty_smoke.rs`, `question_screen_frames.rs` and `render_keys.rs` stand alone.

The `answer_flow`, `answer_sizes`, `chat`, `cli_client`, `end_to_end`, `live` and `pty_smoke` targets run the fake bots CLI at `fixtures/bots` instead of the real one. The `card_frames`, `card_opens`, `card_sweep`, `full_page`, `panes`, `permissions`, `question_screen_frames`, `render_keys`, `small_findings`, `golden`, `gallery` and `conversations` targets draw from states the tests build, and `architecture` and `notices` read the crate's own sources, so none of them starts a CLI at all. `common::fixture::fixture` builds a temp folder per test, points the program at the fake CLI and passes that folder as `--repo`, so a test reads canned payloads and never a live state root. The frames a test compares against come from the crate's `design/` documents through `common::frames::load_frame`, and `golden` compares against the recorded blocks under `golden/` instead.

---

## 2. DIRECTORY TREE

```text
tests/
├── answer_flow.rs      # Target: the answer flow, proven from the fake CLI's argv log
├── answer_sizes.rs     # Target: a long question answered in every window, and an `Enter` before the frame of a new size
├── architecture.rs     # Target: the module layout, read from the crate's own sources
├── card_frames.rs      # Target: the open question as it is drawn, each card beside its drawing
├── card_opens.rs       # Target: which question opens by itself and which thing on the screen each key reaches
├── card_sweep.rs       # Target: one permission in every window, what a yes rests on and a no that always goes
├── chat.rs             # Target: the chat page's frames and the flows behind them
├── cli_client.rs       # Target: the argv `read` and `answer` build, and a failed read's stderr
├── conversations.rs    # Target: the six seeded conversations landed on the chat page and drawn
├── design_md.rs        # Target: the dark sheet's inks against the token table in `../design-system/DESIGN.md`
├── end_to_end.rs       # Target: the scripted loop, from the fake CLI to a drawn frame
├── full_page.rs        # Target: the conversation as the whole page, every view by key and by slash command
├── gallery.rs          # Target: every component in every state, drawn from a fixture
├── golden.rs           # Target: every drawn cell, style run and cursor against a recorded block
├── interposer.rs       # Target: the input interposer's restore, and Esc then a sequence through crossterm
├── live.rs             # Target: the live view from its key to the drawn frame, and the follow child behind it
├── notices.rs          # Target: the files lifted from Codex quote its NOTICE line, and Pi and Pi-Bolt stand in the notices with their licences
├── panes.rs            # Target: the pane bodies, their states and the frames they match
├── permissions.rs      # Target: the page of standing permissions and the page of another repository
├── pty_smoke.rs        # Target: the built binary answering one item on a real pseudo-terminal
├── question_screen_frames.rs # Target: the question and permission screen frames at 120x40 and 80x24
├── render_keys.rs      # Target: every bound key drawn, and the shell bands at both sizes
├── small_findings.rs   # Target: small findings in the drawn live view and the transcript
├── answer_flow/        # The modules `answer_flow.rs` loads: batch, card, click, fold, lock, no_write, quit, refusal, resize, support, switch, take_back, typing, writes
├── chat/               # The modules `chat.rs` loads: copy, ended, flow, held_back, identity, motion, open, queued, quiet, sent_line, slash, snapshot, support, timeline, transcript, views, working_line
├── common/             # `common/fixture.rs` builds a fake CLI, `common/frames.rs` loads a design frame and writes one back, `common/live.rs` builds the states of the live view
├── fixtures/           # The fake bots CLI and the payloads it prints
├── gallery/            # What `gallery.rs` loads: the entry modules chat, frame, lists, panels, states and timeline, and the page check pages
├── golden/             # The recorded blocks `golden.rs` compares: lists.txt, chat.txt, panels.txt, tiers.txt, withdrawn.txt, mockups.txt, keys.txt
└── panes/              # The 15 modules `panes.rs` loads: budget, chat, column, dl_04, dl_11, dl_15, dl_17, drawn, first_run, panel, snapshot, support, tabs, timeline, wide, and `end_to_end.rs`, `gallery.rs` and `golden.rs` load its support module
```

---

## 3. TEST TARGETS

| Target | What it proves | Command |
|---|---|---|
| `answer_flow` | The answer flow, proven from the fake CLI's argv log, so no test needs a terminal. The modules cover the in-flight lock, the two clicks that send, the paths that must write nothing, the open card, taking an answer back, the quit path, refusals and expired items, the typed line's caret and the argv each answer writes. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test answer_flow` |
| `answer_sizes` | A question of 260 characters is answered in eight windows from 24 to 80 columns, picked and typed, and a long command takes its yes once it was scrolled to its end. The fake CLI's log holds exactly the answer that was given. An `Enter` between a resize and the next frame sends nothing that no frame showed. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test answer_sizes` |
| `architecture` | The crate's own module layout. Every file under `src/` is cut at its first test-only module and stripped of comments, then two scanners run. The import scanner checks every `crate::` name against a table of the crate modules each folder may name, and the look scanner fails on a colour, a weight, a border, a glyph or a non-ASCII byte in a file under `components/` or `screens/`. Two more tests drive the same scanners on built source, so a scanner cannot go quiet. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test architecture` |
| `card_frames` | The open question as it is drawn: each card beside its drawing at each width, what a frame counts as read, that a text of a bot cannot lie about its shape and the box and the window on a whole screen. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test card_frames` |
| `card_opens` | A question opens by itself on its bot's page and every key reaches the thing that is on the screen, driven through the reducer with a frame after each key. It covers the first quiet second, a draft that is left alone, a question that was closed or put off, taking an answer back, `Ctrl+C` that asks before it stops a run, a letter on the page that starts the message, `Enter` in the bots list and the way to another repository and to the permissions. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test card_opens` |
| `card_sweep` | A permission in a stepped set of windows from 20 by 6 to 120 by 40, opened there and also shrunk to it. Wherever a yes can be chosen or sent the card draws the place, the expiry and the whole command or a row that says there is more. A no can be sent by key and click wherever the card draws. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test card_sweep` |
| `chat` | The chat page's frames against the approved chat mockups, and the flows behind them: the send's exit routing, the footer lines each chat mode draws, the chat worker beside the reads and the quit with a send out. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test chat` |
| `cli_client` | The argv `read` and `answer` build for each surface, and that a non-zero exit carries its stderr line while the next read still lands. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test cli_client` |
| `conversations` | The six seeded conversations under `fixtures/conversations/`, each landed on the chat page and drawn: the caption's message count, the turns that must survive whole, the markers a renderer strips, the tail the desktop size follows, wide and combining text, the failed, parked and redacted turns and the placeholder an empty reply draws. Links draw their text and then their target, and block quotes, tables, rules and task items draw as structure with none of the characters that typed them. One test writes two frames of the wide transcript through the terminal's own diff and replays the bytes into a grid of cells, so a keycap row keeps the character after it on the incremental write a scroll sends too. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test conversations` |
| `design_md` | The dark sheet and its written design agree. It reads the `colors: Inks` block of `SHEET` in `src/style/sheet.rs` and the token table in `../design-system/DESIGN.md` as text, and fails, naming the drifting ink, when the two disagree on a hex, a 256 index or a 16-colour word, or when one side holds an ink the other lacks. A second test drives the same comparison on edited copies, so the check cannot go quiet. A third compares every token of the sheet with `../design-system/tokens/tokens.json`, and `BOTS_TOKENS_WRITE=1` writes that file. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test design_md` |
| `end_to_end` | The scripted loop, from the fake CLI to a drawn frame, compared cell for cell with the design at 80x24 and 120x40. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test end_to_end` |
| `full_page` | The conversation as the whole page, at 120x40 and 80x24: one table opens every view by its key and by its slash command and checks the state and a word only that view draws, the bots list opens over a half-written draft by Alt+S and by /bots and Esc gives the draft, caret, scroll and mode back, another bot's question names itself in the footer with /bots and its Option key and moves nothing, a long question stands whole in the list with no ellipsis, done, failed and waiting draw different marks and colours at 256 and at 16 colours, a twenty-line draft draws at most the composer's rows with the caret's row among them and the transcript above, and the TakeBack button stands on exactly the row and cells its drawn words stand in. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test full_page` |
| `gallery` | Every component of the library in every state, drawn from a fixture and a fixed clock. `STATES` holds 35 component files and their 270 states, `every_component_has_every_state` holds the table and the folder together, `every_state_draws` fails a blank state and a draw that leaves its area, `every_key_reaches_a_cell` proves every ink, role, glyph, stand-in and column width of the sheet moves a cell, `gallery_shows_every_component` prints the library as ANSI and writes the same frames under the target tmpdir, and `every_component_has_its_page_and_picture` holds `design-system/components` to the library. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test gallery` |
| `golden` | Every drawn cell, every run of styled cells and the cursor of a fixed list of frames, recorded in `golden/lists.txt`, `golden/chat.txt`, `golden/panels.txt`, `golden/tiers.txt`, `golden/withdrawn.txt`, `golden/mockups.txt` and `golden/keys.txt` and compared cell for cell. The tests are `golden_lists`, `golden_chat`, `golden_panels`, `golden_tiers`, `golden_withdrawn_states`, `golden_mockups` and `golden_key_table`, and `state_table_is_complete` holds each entry list and its recorded blocks together so a state cannot drop out unseen. The module `golden/pictures.rs` draws the frame of each picture that `../design-system/pages/pages.json` names and fails when a page picture comes from other frames. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test golden` |
| `interposer` | The input interposer's restore, run as a child of the test binary on a real pseudo-terminal: with the interposer and the guard in, a panic and a clean return each leave the alternate screen after entering it and put the real terminal back on descriptor 0 with raw mode off, and the panic prints only after the restore. Bytes left on the slave never hold the restore. An Esc followed within 5 ms by a mouse report, an arrow key or a paste reaches crossterm's own unmodified reader as Esc and that one event. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test interposer` |
| `live` | The live view from its key to the drawn frame: every state at every size, the find and the copy, the held view while steps arrive, the question that goes first, the sentences for what is missing and the mouse. It also proves the follow child ends with the view, the bot, the run and the app. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test live` |
| `notices` | The files lifted from OpenAI Codex quote the source project's NOTICE copyright line byte for byte, no-break spaces included, so a hand-typed copy that loses them fails. A second test finds the sections of Pi and Pi-Bolt with their commits, the files that use them and their whole licence texts. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test notices` |
| `panes` | The pane bodies, their states and the frames they must match, plus the row budget, the display-width cut, the control characters that must never reach the buffer, the `filter <text>` command and the first-run check page. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test panes` |
| `permissions` | The page of standing permissions and the page of another repository: what they draw at each width and what their keys do. The page may take a permission back and may never give one. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test permissions` |
| `pty_smoke` | The built binary on a real pseudo-terminal: it answers one inbox item and exits cleanly on `Ctrl+D`, keeps the terminal title, reads `Ctrl+J` as its own key, takes a stray mode-2031 colour-scheme report out with no key lost, puts the interposer's pseudo-terminal on stdin, holds a report cut after its escape, passes a paste and a resize, hands the real terminal to the editor and suspends to a job control shell on `Ctrl+Z`, its launcher parent included, while an orphaned screen keeps running, and a closed terminal with no signal quits with `129`. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --release --test pty_smoke` |
| `question_screen_frames` | The question and permission as a screen in the place of the input on a conversation page: the frames at 120x40 and 80x24, the send line, the deny editor, the folded hint, the arg rows, the cover of a long question by the whole-window card and the keys row of each state. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test question_screen_frames` |
| `render_keys` | Every bound key drawn in the context it binds, and the shell bands at both sizes, the page's failed, stale and listener flags included, with the body rows left to the panes. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test render_keys` |
| `small_findings` | Small drawn findings hold in small windows. An edit keeps its changed lines in its box. A reply uses blank rows inside its boxes. No coloured row stands without words on top of it. A kept thought starts at a sentence. A kept thought stays whole after its last sentence. The list names the step that is happening now. The hint about rows above takes one form. | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test small_findings` |

`pty_smoke` opens a pseudo-terminal with `posix_openpt`, sets it to 80x24 with `TIOCSWINSZ` and starts `CARGO_BIN_EXE_bots-ui` with the slave as its controlling terminal, or without that session for the hang-up case whose closed terminal sends no signal. It writes a shim at `<tree>/.skilled/bin/bots.cjs` that hands every call to the fake CLI. It leaves the message box with `Esc`, presses `Alt+N` twice to reach the second question, presses `Enter` to read the changed file names, presses `1`, waits for the send line to read `Enter to send`, then presses `Enter` after the line has stood for a moment. It then checks that the log holds one `answer --scope once` line before it presses `Ctrl+D` twice and checks exit code 0.

The redesign tests that each target root holds and the one test that replays a frame's bytes, one line each:

| Target | Test | What it proves |
|---|---|---|
| `panes` | `vr_02_bands_give_the_body_every_row_the_chrome_leaves` | The body takes every row the chrome leaves at 80x24, 140x40, a 46x36 phone and the 24x8 floor, where it keeps six body rows, four of them text rows. |
| `panes` | `vr_03_the_header_line_stands_on_the_page` | On the dark page the header line opens on the brand in bold with its counts, and no cell of it carries a fill. |
| `panes` | `vr_08_first_run_names_the_next_command` | The first-run page names the one gap the reader can close and keeps the setup command even when the body is too short to preview the tabs. |
| `panes` | `vr_10_ascii_draws_a_stand_in_for_every_new_glyph` | Every glyph the redesign adds draws its ASCII stand-in under `--ascii`, and no cell of a swept frame holds a byte at or above 0x80. |
| `chat` | `vr_09_the_dark_operator_turn_stands_on_the_band` | On the dark page the operator's turn stands on the `#221f1e` band across the pane's text width at the truecolor and 256 tiers, and mono drops the band. |
| `chat` | `vr_09_a_reply_opens_on_its_mark_with_no_head_above_it` | A reply opens on its own mark with no head row above it: the row above stands empty where a blank separated the turns before, the reply's words start in the same column as the operator's after the mark and its gap, and no facts line follows the text. |
| `chat` | `vr_09_composer_mark_stays_quiet_while_typing` | The composer's prompt stays muted at rest and while a draft is written, and the input stands between two full-width rules that keep one weight in both, so only the draft text says that the line takes the keys. |
| `chat` | `vr_09_folded_ask_draws_from_16_body_rows` | The open question draws once, as the screen in the place of the input, and never as an ask line of its own above it. |
| `chat` | `vr_09_newest_turn_meets_the_input_at_every_size` | A desktop transcript that fits reads from the top, two rows under the caption, while a narrow or short body keeps its newest turn above the composer and a filled desktop window keeps that same bottom edge. |
| `chat` | `vr_09_a_desktop_window_that_cannot_hold_the_conversation_ends_on_its_last_row` | A desktop window that cannot hold the whole conversation ends on the newest turn's last text row, with its empty rows above its lines, and a scrolled window spends that last row on the count of the lines below. |
| `chat` | `tx_06_a_send_that_waits_for_a_busy_bot_is_not_put_back` | A send that exits 6 saved its line behind a busy bot, so the draft stays empty, the line queued behind it goes out, the transcript is read again, and the notice row holds the CLI's sentence with no failed mark and no resend key in either composer mode, marked by the exit code alone though the sentence never says it waits. |
| `chat` | `tx_06_a_send_that_lands_clean_clears_the_waiting_notice` | The next send that lands with no warning takes the waiting notice off the row, so no line about a held message outlives the send that ran. |
| `chat` | `tx_26_every_wheel_notch_moves_the_transcript_one_line` | One notch of the wheel moves a scrolled transcript by exactly one line: the window fills every row it has, the lines it draws are the ones above the scroll position shifted down a row, and the count of messages above it falls only as a message leaves, down to the first message's first line. |
| `chat` | `tx_26_a_scrolled_window_never_counts_zero_earlier_messages` | A scrolled window never draws a count of zero lines above: at the top of the conversation its first row is a blank and the first message's first line is on screen, and a cut that leaves only lines of the first message above the window draws `↑ <n> lines above · PgUp` naming how many lines stand above. No notch of the wheel draws the words `0 lines above`. |
| `chat` | `tx_26_a_window_at_rest_with_one_tall_turn_never_counts_zero_earlier` | A window at rest whose only turn is taller than the window draws the transcript's last lines, so the turn starts above it and its first row is the marker for the lines above that names the hidden lines, `↑ <n> lines above · PgUp`, rather than a count of zero. |
| `chat` | `tx_26_page_up_and_down_leave_no_line_undrawn` | A page up or down leaves no line of the conversation undrawn: each page ends on the first line the window drew before the key, so the walk from rest to the top of the transcript and back draws every display line at least once and no line is a page away from the one drawn. |
| `chat` | `tx_26_the_first_up_on_a_tall_reply_stays_on_the_lines_in_view` | One Up on a reply taller than the window opens the scrolled window on the line the window at rest opened on rather than on the lines its marker said were hidden, draws nothing under that window's last line, and one Down draws the window at rest again. |
| `chat` | `tx_26_a_search_hit_under_a_tall_reply_is_drawn` | A search jump stands on a line the window draws, even among the lines a reply taller than the window leaves under the window at rest: `Enter` jumps to the newest match of `line 38` and that line is drawn, a second hit higher up the reply is drawn too, and Down from a searched line goes back to rest while Up opens the scrolled window over the lines in view. |
| `render_keys` | `vr_05_footer_leads_with_its_chip_and_bold_first_key` | The footer opens on its mode chip and leads with the first key in bold primary ink, every other key and label in the one secondary ink. |
| `pty_smoke` | `vr_16_phone_rail_bytes_reach_every_action` | Every byte the phone app's key rail sends reaches its action on a real pseudo-terminal at the phone's 46x36 size, one press at a time. |
| `conversations` | `a_keycap_row_keeps_every_character_after_a_scroll` | Two frames of the wide transcript go through the terminal's own diff and the crossterm backend, and the bytes are replayed into a grid that moves a cursor and advances it by each glyph's width: the row a keycap sits on keeps every character after it, on the incremental write a PgUp sends as well as on the first frame. |

The five tests that live in `panes/wide.rs` are listed in [`panes/README.md`](panes/README.md).

---

## 4. SHARED PIECES

`common/mod.rs` declares the `fixture`, `frames`, `live` and `sheet_lines` modules under `#![allow(dead_code)]`, because each test binary uses only some of the helpers.

`chat/support.rs` and `panes/support.rs` build the states their own targets draw, and `gallery.rs` and `golden.rs` load both through `#[path]` lines. Each is written as a support module of its target and reaches `common` through `super`, so a target that loads one must also declare `mod common`.

| File | Responsibility |
|---|---|
| `common/fixture.rs` | `FIXTURE` names the fake CLI. `fixture(name, scenario)` makes a temp folder named after the process and the test, removed when the fixture drops, then returns a `Fixture` whose `program` runs `bash` with the fake CLI first, the log path and the scenario. `Fixture::logged()` returns the calls the fake CLI appended, and an empty list before the first call. |
| `common/frames.rs` | `load_frame(heading, size)` reads `../design/mockups.md` and `load_frame_in(doc, heading, size)` reads a named document. Both find the `### <heading>` section, then the `**<size>**` line, then the `text` fence and pad every line to the declared width so a drawn line compares without trimming. `write_rows(doc, heading, size, drawn, rows)` writes the named rows a test just drew back into the document, and it returns at once unless `BOTS_FRAMES_WRITE` reads `1`. A row outside the frame or outside what the caller drew stops the run rather than writing a wrong line, and the write goes through a temporary file and a rename under one lock, so two test threads never interleave inside a document. |
| `common/live.rs` | The states of the live view that `live.rs`, `golden.rs` and the gallery share, such as `working`, `held`, `finding` and `asking`. Each one is reached through the reducer, by the messages and the keys that lead there. |
| `common/sheet_lines.rs` | Names each line of the sheet once for the tests that read it. | `Line`. `every_ink()` lists the ink lines. `every_role()` lists the role lines. `every_glyph()` lists the glyph lines. `every_spacing()` lists the spacing lines. |

`fixtures/bots` is a bash script that stands in for the bots CLI. It appends each call to `--fixture-log` before it can fail or stall, prints the payload from `fixtures/payloads/` for `status`, `activity`, `inbox`, `routines`, `list` and `chat --list`, prints the records of `steps.jsonl` for `show --follow`, answers `answer` with `bots: answered` and answers each of the five operator verbs with `bots: <verb> done`. A `--fixture-scenario` name picks the behaviour: `ok`, `slow`, `run-slow`, `hold-answer`, `slow-hold-answer`, `fail-VERB`, `refuse-REASON`, `verb-refuse-REASON`, `empty`, `warn` and the `chat-*` and `follow-*` names. A chat send appends to `chat-appended.jsonl` beside the log, and the transcript reads it back, so a test sees what it sent on the next call.

`fixtures/payloads/` holds the JSON the fake CLI prints. `panes/support.rs` builds each payload into the test binary with `include_str!`, and `chat/support.rs` reads each one at run time through `payload_path(name)` and `std::fs::read_to_string`. Both open a payload by its file name.

No test reads a live state root. `common::fixture::fixture` builds a temp folder per test and passes it as `--repo`, and the fake CLI prints canned payloads instead of reading an index. The only `.local/state` string in the folder is the `indexPath` field inside `fixtures/payloads/status.json`, which is data the screen draws, not a path a test opens.

---

## 5. VALIDATION

Run from the repository root.

```bash
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test answer_flow
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --release --test pty_smoke
```

The first runs the unit tests and every target. The second is the per-target form, and it works for any target name in the table. The third builds the release binary and runs `pty_smoke`, which starts `bots-ui` in a pseudo-terminal, presses the keys that approve one inbox item and checks the fake CLI logged one `answer` line.

The `golden` files rewrite only when a run asks them to:

```bash
BOTS_GOLDEN_WRITE=1 cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test golden
```

That run records the seven files under `golden/` from what the entries draw, and a plain run then compares against them. A golden failure names the file, the line and the block it sits under, and ends with the hint to rewrite only when a drawn change is intended. The frame comparisons write the same way through `BOTS_FRAMES_WRITE=1`, which `panes`, `chat`, `answer_flow` and `end_to_end` pass to `common::frames::write_rows`, and [`../design/write-frames.sh`](../design/write-frames.sh) runs that pass, copies both design documents to the files CI diffs and then runs its targets again plainly.

The `gallery` target prints as well as checks. Run it with `-- --nocapture` to see the components in the terminal:

```bash
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test gallery -- --nocapture
```

The same run writes each component's frames as `.ans` and `.txt` under `CARGO_TARGET_TMPDIR/gallery`, so two runs can be compared.

Expected result: every target prints a `test result: ok` line and cargo exits 0.

The `panes` timing check runs with the rest of its target. `two_thousand_bots_draw_within_ten_times_a_ten_bot_frame` in `panes/budget.rs` times five whole-frame draws of a 2,000-bot payload and of a 10-bot payload at 140x40 and then at 80x24. It asserts the best draw of 2,000 bots stays under ten times the best draw of 10, so a loaded machine slows both sides of the comparison.

---

## 6. RELATED

- [`../README.md`](../README.md) the crate, its build, its keys and its exit codes
- [`../src/README.md`](../src/README.md) the binary modules under test
- [`answer_flow/README.md`](answer_flow/README.md) the modules behind the answer flow target
- [`chat/README.md`](chat/README.md) the modules behind the chat target
- [`common/README.md`](common/README.md) the fixture builder and the frame loader
- [`fixtures/README.md`](fixtures/README.md) the fake bots CLI and the payloads it prints
- [`panes/README.md`](panes/README.md) the modules behind the panes target
