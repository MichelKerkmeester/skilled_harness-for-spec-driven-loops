# H6: what bots-ui has today and what a live view must plug into

Paths are relative to `.skilled/skills/system-skilled-bots/runtime/bots-tui/`. Everything is CONFIRMED by the cited line or a command I ran, unless marked INFERENCE or UNKNOWN. No cargo test was run (load limit), so test claims come from reading the tests.
Captures (invented data, built binary from ui-review): `caps/live-{32x24,40x24,60x24,80x24,120x36,160x40}.txt|.ans`, `caps/livelist-40x24.txt`. 40, 80, 120 and livelist are copies of the other lead's; 32, 60 and 160 are mine (`cap1.sh`, run one at a time, server closed).

## 1. Screen anatomy
- One screen, no functional tabs. Contexts: src/keys/mod.rs:117-140. The tab row holds one tab per OPEN BOT in opening order, session only (DESIGN.md section 5; src/state/tabs.rs:72,110). Tabs show glyph, name and a close mark; hidden ones are counted `‹N` / `N›`.
- Top to bottom: header line (1 row), rule, [bots panel | page], rule, footer with mode chip (`WRITE`, `BOTS`, `REVIEW`, `RUN`) and keys, status words at the right. Page: tab row, title rule, schedule line, timeline, composer rule carrying the bot name, composer.
- Constants, src/style/metrics.rs: minimum 24x8 (:12,:15), title rows from 24 rows (:24), one-cell body margin (:28), side by side from 60 columns (:34), panel 3/10 of width clamped 25-40 (:37,:41; src/state/mod.rs:579), stacked panel at least 8 rows and page at least 9 (:45,:49), expanded page leaves a 2-row strip (:57), composer framed from 9 text rows (:103), composer at most 6 rows (:106). Below the minimum: one line, only Ctrl+D (src/screens/mod.rs:52).
- Conversation text hangs at column 7 and is at most 100 wide: src/layout/chat.rs:468, :464, :500.

| Columns | Drawn |
|---|---|
| 32, 40 | panel stacked over page, windowed with "3 more"; header drops `Alt+N Next question` (32 drops the waiting count too); tabs show one plus `‹2`; footer 1-2 keys |
| 60 | panel 25 beside a page region of 32 (tests in src/layout/frame.rs:260); 25 cells of wrapped text |
| 80 | panel 25, page region 52 |
| 100 | panel 30, page region 67 |
| 120 | panel 36, page region 81 |
| 160 | panel 40, page region 117, text capped at 100 |

Page region = columns - 2 - (panel + 1), src/layout/frame.rs:90-115.

## 2. Runs and questions today
- Working run on the page: ONE row, `14:29  ◐ run working` (src/components/timeline_event.rs:121-172). Static glyph on purpose (:116). No step, output, elapsed or cost.
- The payload already carries `progress {outputBytes, lastOutputAt, lastEvent}` on activity rows and on `show` run entries (src/model.rs:211-217, :591). `activity_row::progress` and `quiet` format it as "last <event> <age> · <size>" (src/components/activity_row.rs:89, :116), but nothing in src or tests outside that file calls them (grep). `RunEntry.progress` is not drawn either.
- Bots panel: a Working bot's second line is empty (src/components/sidebar.rs `panel_detail`, `News::Working(_) => None`), or `rerun working`.
- Chat send started HERE only: `⠙ archive · using a tool… 2s · Esc to stop` (src/components/working_line.rs:35-85). The step comes from the send's own stderr lines `· <bot> · <step>…` (src/cli/write.rs:337), from the event type and never from output text (:335). While that send is out the run's own row is left out (src/state/timeline.rs:184). Runs started by schedule, menu or another terminal have no step at all.
- Finished run: one timeline row (`Manual run finished in 4m`, timeline_event.rs:85-110), but a run whose reply is in the transcript folds into that reply (timeline.rs:181). Health opens RUN DETAIL, a full-screen sheet fed by `runs show` (src/model.rs:664). It keeps only the first line of the answer (src/state/health.rs:438). It has no event list.
- Waiting question: card pinned at the foot of the conversation, max 64 columns, bordered, on `card_surface`. At 40x24 it fills the page. While the card holds the keys the composer shows its notice.

## 3. Data flow
- One node process per read: `node <tree>/.skilled/bin/bots.cjs <verb> --json --repo <r>` (src/cli/argv.rs; test src/cli/mod.rs:131). stdin null, own process group, both pipes read to EOF, 10 s deadline then SIGKILL to the group (src/cli/child.rs:153-209, argv.rs:50).
- ONE read worker thread, one child at a time, writes jump the queue (src/data.rs:264-329). Chat sends have their own thread (data.rs:125), menu `run` another (:398).
- Poll: 5 s while something changed, 10 s when quiet (src/update/reads.rs:79). A key pulls it to at most 5 s (src/update/mod.rs:424). Tick 1 s, or 250 ms while a chat send is out (src/event.rs:29,32; src/state/status.rs:219).
- Per cycle with a bot shown: 1) `inbox --json --with activity,status` 2) `chat --transcript` 3) `show` 4) `list`; `grants list` every 30 s (reads.rs:39-82, :31). So 4 node starts every 5-10 s, in sequence. Seen in my calls.log.
- Only the SHOWN bot gets `chat` and `show` reads (reads.rs:563). Background tabs keep their page state and are not read. A newer read replaces an older one by generation number (:136, :601).
- No conditional reads (no etag, cursor or "since"). Whole payload each time, compared after parsing (reads.rs:288). The transcript has no offset.
- No watch mode and no file watcher. The only long-lived child is the chat send, whose stderr goes to an unlinked temp file re-read from byte 0 every 100 ms (src/cli/write.rs:441-593). That is the precedent for a streaming child: own thread, `Msg::ChatProgress`, SIGTERM then group kill after 10 s.
- Cost of a node start: one `bots.cjs --help` took 1.11 s wall at load average 120. Not representative; an idle figure is UNKNOWN (settle with a few runs on a quiet machine).
- Parsing: serde_json into typed structs. Unknown field: ignored (no `deny_unknown_fields` in src/model.rs). Missing field: default. Unknown timeline `kind`: skipped (model.rs:538). Unknown run state: kept as text with the `◇` mark (:772). Missing `version`: read as 1.
- Version: a payload `version` greater than `CONTRACT = 2` (src/lib.rs:70) fails that read: "speaks version N, the screen reads version 2" (src/cli/parse.rs:192). `bots ui` also refuses to start unless binary and CLI contract are EQUAL (bots.cjs:5204-5211). So additive fields and new verbs need no bump, and a bump forces every operator to rebuild.
- Unknown verb: CLI exits 2, the app shows "bots: <verb> --json exited 2: ..." on the status row and keeps the last good rows (parse.rs:204; reads.rs:227-236). Missing program: "did not start" (child.rs:164). A failed `show` keeps the last payload and marks it (reads.rs:618).
- Reading a file directly: stated as a rule in README.md:25 ("The binary opens no state file") and :41, and src/README.md:16. tests/architecture.rs does NOT enforce it: it checks crate imports, ratatui paths, look words and crossterm use, never `std::fs`. The app already reads files that are not state (the `@` list, the draft editor). Direct reading would break a written rule, not a test. It would also move state layout, identity checks and redaction into Rust.

## 4. Terminal safety
- `text::printable` (src/text/mod.rs:31): every control character (C0, DEL, C1, so ESC) and bidi U+202A-202E, U+2066-2069 become `?`.
- It is a per-call-site convention, not a gate. Some 150 source lines call it. I did not audit every draw path, and no test forces a new component to call it, so full coverage is UNKNOWN (settle with a hostile-payload render test per component).
- Second net: ratatui's `set_stringn` drops graphemes with control characters (ratatui-core buffer.rs:351), so a missed call cannot emit ESC through spans. It does not stop bidi. The OSC 8 link writer bypasses it, http/https only (src/components/pane_frame.rs).
- Gaps for tool output: (a) an ANSI colour code draws as `?[31m` litter, there is no ANSI stripper; (b) a TAB becomes `?` except in fenced blocks, where it is four spaces (src/text/markdown.rs:236-245); (c) `\r` progress bars draw as `?`; only a trailing `\r` is stripped (layout/chat.rs:491); (d) U+200E/200F, U+061C, zero-width and tag characters pass `printable`. The stricter `format_char` list (text/mod.rs:238) serves titles only.
- So a live view needs ONE new cleaner for output (strip CSI/OSC, `\r` overwrite, tabs, format characters). Secret redaction is not done anywhere in the app: it must happen in the CLI.
- Wide characters: `clip`, `clip_words`, `wrap_joined`, `head_within`, `tail_within` never split one (text/mod.rs:68-229). `skip_covered_columns` guards the diff (screens/mod.rs:589).

## 5. Reusable parts
| Need | What exists | Limit |
|---|---|---|
| Scroll, follow newest | `chat_view.scroll_from_bottom`, 0 = follow; a read keeps the place when scrolled (reads.rs:166,238-246); `End` follows again | tied to chat lines |
| "N more" markers | src/components/scroll_marker.rs | reusable |
| Folding | `▸`/`▾`; panel groups (src/screens/bot_panel.rs:105) and expired questions only | no fold per entry, no selected entry in the timeline |
| Search | Ctrl+F, Enter, n/N (src/update/chat.rs:187); marks in screens/mod.rs:81 | messages only (layout/chat.rs:836 `transcript_matches`); off in the viewer |
| Full screen | Ctrl+O viewer (screens/mod.rs:340; update/chat.rs:263) | `viewer: Option<usize>` is an absolute TOP line, so it does NOT follow new lines; no search |
| Select, copy | src/selection.rs, src/clipboard.rs; wrapped lines rejoin through `Join` | new rows must say `Row::Text`, `Drawn` or `Skip` |
| Markdown | src/text/markdown.rs `render(text, width)` | reparsed each time |
| Code colour | src/text/highlight.rs: Rust, Script, Python, Shell, JSON, Diff | line by line, no state across lines |
| Diff | `Lang::Diff` colours +/- lines (`code_added` #81b88b, `code_removed` #ff6568) inside a fenced block | no diff component, line numbers, hunk folding or file header |
| Spinner | sheet.rs `spinner`: ⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏, ASCII `\| / - \`, 250 ms | moves only while a chat send is out; `--no-motion` holds it |
| Left/right row | `timeline_event::split_line` | reusable |
| Durations, ages | src/text/age.rs | reusable |

PERFORMANCE: there is no line cache. `chat_lines` rebuilds and rewraps the whole conversation several times per frame and per key (layout/chat.rs:549, :1404, :1435, :1311). A stream of thousands of lines cannot go through it. A live view needs its own bounded buffer with wrapped lines cached per width. (INFERENCE on cost, not measured.)

Glyphs with ASCII (sheet.rs:159-195): `?`!  `◐`*  `◌`o  `✓`+  `⊘`-  `×`x  `↻`r  `◇`?  `❯`>  `●`+  `─`-  `│`|  `·`-  `⎿`\  `→`>  `↑`^  `↓`v  `…`...  `◦`-  `▎`|  `○`.  `▸`+  `▾`-  `╌`-  `‹`<  `›`>
Every glyph must be one cell (test in sheet.rs:473-485).

Inks: text #f0f0f0, dim #acacac, faint #8f8f8f, accent #4493f8, stale #eab308, error #ff6568, needs_you #d77757, working #facc15, done #10b981, failed_dot #ef4444, scheduled/stopped/recurring #8f8f8f, unknown default, code #f0f0f0, keyword #f0f0f0 bold, literal #86efac, added #81b88b, rule and dash #3f3f46, band #373737, hover and card_surface #211e1d, question_band #3a2a24, error_surface #221a1a, selection fill #2a2726. There is no `removed` ink (it uses `error`) and no thinking ink. Closest roles: `hint` (dim), `row_meta` (faint), `md_italic`, `code_comment` (dim italic), `working_verb` (yellow), `code_added`, `code_removed`.

## 6. Keys in use
- Anywhere at rest (Main): `/` `?` `r` `a`(failed run) `e` `p`, Ctrl+ C D L P W Z, Alt+ J K N S, Ctrl+Left/Right
- Panel: Up Down Enter Tab Esc
- Page: Up Down PgUp PgDn Home End Enter Tab Esc `d` `t` Ctrl+F Ctrl+O Alt+H
- Composer: all printable, Up Down Left Right Home End PgUp PgDn Backspace Enter Tab Esc, Shift+Enter, Alt+Enter, `?` (empty) `@`, Ctrl+ A C D E F G J K L O P R S U W Y Z, Alt+ B D F J K N S, Ctrl+Left/Right
- Card/overlay: Up Down 1-9 `t` `y` `n` Enter Esc Tab PgUp PgDn, Left/Right (bypass length), typing edit keys, Ctrl+ C D L P Z, Alt+N
- Menu: printable, Up Down Enter Backspace Esc `y`, Ctrl+ C D L Z
- Help: Up Down PgUp PgDn `?` Esc, Ctrl+ C D L P Z. Health and run sheet: same plus Alt+S. Detail: `d` Esc, Ctrl+ D L P Z
- Viewer: Up Down PgUp PgDn Home End Esc Ctrl+O, exit keys. Search: typing, Enter, n, N, Ctrl+F, Esc
- Always: Ctrl+Shift+C copies

Free everywhere: Ctrl+ B N Q T V X; Alt+ A C E G I L M O P Q R T U V W X Y Z and digits. Avoid Ctrl+H/I/M (Backspace, Tab, Enter), Ctrl+B (tmux prefix), Ctrl+V (paste). Tests hold these unbound: Alt+T while typing (src/keys/tests.rs, `the_composer_binds_health_and_palette_keys`), Alt+1-4, `[`, `]`, `1` (`alt_digits_and_brackets_bind_nothing`), and docs say `Delete`, `q`, Ctrl+Tab.
Free plain letters on page and panel: b c f g h i j k l m o q s u v w x y z n, Space, capitals. F keys, Shift+arrows and Shift+Tab (= Tab) are not in `Key` (src/event.rs:293-325).
The screen opens with the composer focused, so a plain letter alone is not reachable at once. Alt keys need Option sent as Meta on macOS. RECOMMENDED: Ctrl+T, plus a `live` entry in the command menu.
Policy (skilled-bot-status/references/terminal-screen.md:60-81): one key, one meaning per context, contexts are exclusive; an unbound key does nothing and never answers; the label is part of the binding; every row carries a label and description; Esc steps back one thing.

## 7. What a new pane must satisfy
Rules (DESIGN.md section 5): no boxes (the question card is the one drawn exception), no third column, one-cell margins, colour for state only, nothing that drifts to purple, orange only for what waits on the operator, yellow working, green done, red failed, bold for titles and the picked row, mono and ASCII must still read, 16 colours have no fills.
Tests that react:
1. tests/architecture.rs: import table (:31-97), ratatui table (:102), no colour, weight, border or non-ASCII glyph in components/ or screens/ (:127-177, :730). A new top-level module needs a row.
2. tests/design_md.rs: a new or changed ink must be in DESIGN.md section 2; section 5 must keep its named parts and must not contain "tab strip", "list over detail", "alt+1".
3. tests/gallery.rs: a new component file needs a row in `STATES` (:64) with its state count, and gallery entries; every ink, role, glyph and spacing must reach a drawn cell (`every_key_reaches_a_cell`), with fixed array sizes (22 inks, 61 roles, 28 glyphs, :281, :344, :532).
4. src/keys/tests.rs: `CHAT_ROWS.len() == 62`, Page 10, Composer 46, `SHELL_ROWS.len() == 50`; shell rows only in five contexts; new `Context` variants touch terminal-screen.md ("eleven").
5. tests/golden/*.txt, keys.txt included, plus design/mockups.md and chat-mockups.md. CI diffs the design files against copies in specs/ (bots-runtime.yml:256-257), so source and copy change together.
6. tests/panes/budget.rs: a long payload may not cost more rows; the narrow page keeps at least 5 transcript rows. tests/render_keys.rs checks context stacks and labels.
7. The fake CLI (tests/fixtures/bots) and the payload samples CI compares with the runtime contract need the new verb.
8. A new `Payload`, `Msg`, `Effect` and `Job` variant (exhaustive matches in app.rs:327-394 and data.rs:169-237).

## 8. Where to put it (judgment)
| Place | For | Against |
|---|---|---|
| New tab | familiar | tabs mean "open bot"; a second tab kind breaks tabs.rs, width at 32-60 and DESIGN section 5 |
| Third column | side by side | forbidden by DESIGN; no room under about 160 |
| Only inside the chat turn | in context, costs no key | long output pushes the talk away; `chat_lines` is too slow for it; a 17-row page at 40x24 |
| Only an overlay | full width at 32-60 | hidden until opened |
| Bots panel line | the only spot that shows all bots at once | 12-20 cells at 60-80 columns; hidden when stacked and expanded |

RECOMMENDATION: three depths over one stream.
1. Panel: the empty second line of a Working bot shows its current step. All bots at once, every width. Needs one step field in the merged refresh, so no extra process.
2. Chat: replace `run working` with a bounded block: head line (spinner, elapsed, step count), the last 3-6 steps, one line of output tail. Folds to one line after the run and stays above the reply. Under 60 columns: head plus 1-2 steps.
3. Full-screen live view on Ctrl+T, built on the viewer slot: thinking, tools, output and diffs, foldable, following, searchable. Alt+J/K changes bot in place, Alt+N still reaches a question.
Several bots at once: the panel does it. A grid does not fit this frame: at 160 columns two readable streams would need the panel gone. Do not stream several bots; stream the shown one and give the rest their step from the poll.
An open question must win: under 80 columns it fills the page, so depth 2 shrinks to its head line and depth 3 shows a "question waits, Alt+N" line.
Data: polling a new read adds a node start per refresh to a worker that is already serial, so sub-second is out. One long-lived `bots runs follow <run-id> --json` child for the shown run, one JSON object per line, on its own thread, keeps "the app reads only the CLI" and copies the chat send precedent. Give it a start offset, a byte cap, and end it on bot change, quit and run end. `read_output` reads to EOF, so it needs a new line reader. An old CLI answers exit 2: treat that as "no live view here" and fall back to depth 1.

## UNKNOWN
- Idle node start time (above).
- Whether other terminals and iTerm2/Ghostty deliver Ctrl+T untouched: not tried.
- Redraw cost at stream rates: not measured.
