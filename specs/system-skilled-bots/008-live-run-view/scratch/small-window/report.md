# Small-window review of the bots app, 2026-12-22

Saved word for word from the reviewer report. The mockup page is https://claude.ai/artifact/8H3uc6QkUstvg4xKFMRtvk

The review page is up as a new private page: https://claude.ai/artifact/8H3uc6QkUstvg4xKFMRtvk. I did not touch the earlier page.

## Verdict
The operator is right that small widths break. Little of it is ragged drawing: the app hides what you need. At 40x24 (columns x rows) a long question with long options cannot be answered at all, because the app ignores Enter and does not say so. I confirmed this in the CLI call log: 0 answers sent at 40x24, and 1 sent with the same keys at 80x24. Short questions worked at every size tried.

## Findings, worst first
All were observed in renders unless marked. Paths are under `bots-tui/src`.

**Cannot do the task**
1. **Long question never sent.** This happens at 24, 32 and 40x24, 40x12 and 80x12. The app only sends while the whole question and the chosen answer are visible, which cannot happen there. `update/overlay.rs:216`, `layout/chat.rs:732`
2. **Typed answer never sent** at 24, 32, 40, 50 and 60x24. `update/overlay.rs:207`
3. **"Ctrl+O read all" does nothing** while the question card that offers it is open. Seen at 40x24. `state/context.rs:84`
4. **Run detail keeps only the first line of a bot's answer**, at every width. `state/health.rs:438`

**Can misread something**

5. **Waiting bots show as DONE when the first read of the questions fails.** There is no message at 50 columns or less; an error shows from 52. `components/header.rs:108`, `components/footer_keys.rs:341`
6. **Resizing with a question open loses its place**, for example 40x24 to 120x40. `update/mod.rs:451`
7. **The open question jumps back to its top** about 6 seconds after a pick at 40x24. The cause is inferred. `update/reads.rs:248`
8. **Similar bot names look alike** from 60 to 86 columns. `state/mod.rs:583`, `components/sidebar.rs:553`
9. **The question's deadline disappears** at 54 columns or less, and again from 60 to 80. `components/timeline_event.rs:54`
10. **Below 60 columns the list takes half the rows.** At 40x24 the conversation gets 2 rows, both blank. `style/metrics.rs:76`; at 40x14 the open bot itself is missing, `screens/bot_panel.rs:171`
11. **The bottom line drops the first key that does not fit and every key after it.** Run detail shows no key at 41 columns or less. `components/footer_keys.rs:288`
12. **A working bot shows only "run working".** This is one short finding that points to the separate proposal.

**Only untidy**

13. Rules run into the bot row at 14 to 23 rows high. `screens/mod.rs:502`
14. A stray `❯` sits on the Health top line. `components/pane_frame.rs:267`
15. Wide tables turn into raw text (deliberate, `text/markdown.rs:419`), and long paths break mid-name.
16. Help does not say there is more (`components/help_panel.rs:36`), and first-run commands are cut at 24 columns (`components/first_run.rs:156`).
17. Going from 23 to 24 rows shows less of an open question. `style/metrics.rs:30`

## Proposals, in the order I recommend
1. **Make every question answerable:** the answers and send line stay fixed, and only the question scrolls. The rule that you must have seen the question stays.
2. **Keep the key you need, and show failures:** key hints shorten before they disappear, and failed reads get a place in the top line.
3. **Below 60 columns, show the list or the page, with Tab to switch.** This changes the operator's decision D001 (list above page), so it needs his yes. The page also gives an option that keeps both.
4. **Make bot rows tell bots apart:** the name gets the whole first line, and long names are cut in the middle.
5. **Let every value be read in full:** long values wrap in run detail, and the command menu gets clearer words.

The threshold of 60 columns and the approved card from 80 columns up both stay.

## Overlap with the earlier page
- **Shared:** a line saying what a working bot does, and a tidier command menu.
- **Order matters:** its "evidence inside the question" idea should wait for my proposal 1, or it pushes the answers further out of view.
- **Difference:** it said the layout holds down to a phone. With long names and long questions it does not.

## Not tested
- The operator's live run or his actual window size.
- A real phone or other terminal programs; everything ran in tmux.
- Mouse clicks on an answer that is out of view.
- **Worth a follow-up:** in a few early runs, Alt+N pressed too soon after start did not open the question. The answer number then went to the bot as a chat message. The cause is not isolated.

## Helpers and clean-up
- **Helpers:** five Sonnet medium helpers covered the answer flow, panel and lines, menus and errors, resizing, and earlier decisions. I corrected one claim, the width at which finding 5's error appears. I checked the main findings against my own renders or the code; several exact width limits rest on helper captures alone.
- **Page check:** I checked phone and desktop widths in light and dark myself, because of the load limit.
- **Load limit:** before your limit arrived we ran up to about 10 captures at once, plus the helpers' own. After it, I ran one at a time.
- **Repo and processes:** `git status --short` is empty, all six private tmux servers have ended and no process of ours was found running.

Files are in /private/tmp/claude-501/s/690702236049/scratchpad/ui-review:
- final (captures used on the page; helper captures are in the `h-` folders)
- layout-notes.md (space a run view would get)
- live-view-handover (captures for the other lead, no designs)
