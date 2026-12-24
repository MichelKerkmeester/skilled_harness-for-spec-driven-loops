# Older gaps, checked against the current code

Code read in `.skilled/skills/system-skilled-bots/runtime/bots-tui` (APP) and `runtime/lib` (LIB).
Pi design read in `../research.md` sections 4, 5, 8 and 10. Claims are tagged confirmed (code read)
or inferred. No frame was run. Every cited line was opened again after writing.

## 1. Silent running command says nothing
(a) Still true. Confirmed. A running command with no output draws one row with only its clock: the
test at `APP/src/components/step_row.rs:895-928` asserts one row ending `running 4s`. `tool_facts`
returns no facts while running (`APP/src/layout/live.rs:411`). A finished silent box is
`["Run npm test", ""]` (`APP/src/layout/live.rs:2187-2195`). No row says why no output stands.
(b) Pi shows a running command as a line count and a clock, no output (research.md 4.4). The design
draws commands as one line with their result (section 8 point 3) in phase 3, Quiet tools.
(c) Advice: fold into phase 3, because the quiet command line can carry the line count Pi shows.

## 2. Bots list can name the previous step while an answer is written
(a) Narrowed but not closed. Mechanism confirmed. The sidebar prefixes `Last: ` when the step is
known ended (`APP/src/components/sidebar.rs:545-550`). But `readRunStep` prefers any tool still
marked running over newer steps (`LIB/run-control.ts:246-248`) and reports `running` from that same
test (`LIB/run-control.ts:254`). Inferred: a stale running tool record in the steps tail while a
say step grows still wins and is named without `Last: `. No test covers that case.
(b) The list survives as on demand (phase 1) and the working line names the work (phase 4,
section 8 point 4). The wrong name is a runtime reader issue, not a drawing issue.
(c) Advice: show the case in a test first. The preference is written down as intended (`LIB/run-control.ts:215-219`), and a tool
can really run while text grows. A running record that stays behind after its tool ended was not observed. The working line of
phase 4 is the place to settle what stands first.

## 3. At 80 by 24 an edit can shrink to its title alone
(a) Still true. Code path confirmed. At 80 by 24 `fold_of` sets boxed, since rows 24 reaches
`ROOMY_FROM_ROWS = 24` (`APP/src/layout/live.rs:84` and `237-244`), so the chat work block takes
`whole_rows` (`APP/src/layout/chat/block.rs:79-81`). When the row budget runs out the newest step
keeps only its Head row (`APP/src/layout/chat/block.rs:223-232`) and later steps keep Head plus one
blank (`first_row`, `APP/src/layout/chat/block.rs:257-268`). Inferred: the exact rendered frame.
(b) Pi never folds `edit`, `write` or `apply_patch` (research.md 4.4) and keeps diffs open
(section 8 point 3). Phase 1 gives the chat the whole page and phase 3 brings the fold rules.
(c) Advice: fold into phase 3 with phase 1, because the never-fold rule for edits removes it.

## 4. A long thought can begin mid-sentence when its start is folded away
(a) Still true. Confirmed. In the chat work block a thought that does not fit is cut to its last
rows (`APP/src/layout/chat/block.rs:224-225`) and `last_rows` keeps the end under an
`N earlier lines` count (`APP/src/layout/chat/block.rs:284-297`). The first visible row can start
mid-sentence.
(b) Pi draws thoughts whole in grey with the `∴ Thinking:` mark (research.md 4.3) and the design
keeps them so (section 8 point 3). Phase 2, One transcript, replaces the block layout.
(c) Advice: fold into phase 2, because the one transcript draws thoughts whole and this cut goes
away with the block.

## 5. Live output stops after 16 KB
(a) Still true. Confirmed. `STEP_CAPS.output` is 16384 (`LIB/run-steps.ts:53-56`). `flushOutput`
cuts the shown output at 16384 characters on a line boundary, marks `cut.more` and gives up the
growing text (`LIB/run-steps.ts:1117-1133`). The raw stream is watched to 4 times that
(`LIB/run-steps.ts:878` and `1118`) and no growing text is written past 2 MiB of steps file
(`liveUntil`, `LIB/run-steps.ts:63-64`). The TUI says `(more output came)`
(`APP/src/state/live.rs:30`, drawn at `APP/src/layout/live.rs:1101`).
(b) The cap is a store limit the design keeps (research.md section 9), which asks that a transcript
say when text was cut. Live output under a running command is an open choice (section 8 point 5).
(c) Advice: keep the cap and fold the saying-when-cut into phase 2, because the store protection is
deliberate and only the words are missing.

## 6. The title of a long thought can start in the middle
(a) Still true. Confirmed. `thought_words` returns the last sentence of the last paragraph
(`APP/src/layout/chat/talk.rs:722-747`, call at line 743, test at line 821). The small-window block
draws that one line for a thought (`APP/src/layout/chat/block.rs:303-335`, call at line 330).
(b) Same answer as point 4: thoughts whole in grey (research.md 4.3 and section 8 point 3), phase 2.
(c) Advice: fold into phase 2, because the last-sentence summary belongs to the small-window block
that the transcript replaces.

## 7. At 160 columns a reply can be cut to one line while boxes keep blank rows
(a) Mechanism confirmed, column count inferred. When the budget runs out a spoken step keeps one
row, its first line (`first_row`, `APP/src/layout/chat/block.rs:257-261`), while a boxed tool keeps
its Head plus two blank Air rows once `fold.air` is on (`APP/src/layout/chat/block.rs:262-267`).
`air` turns on at 36 rows (`APP/src/layout/live.rs:87` and `241`). The trigger is the row budget in
a tall window, not the 160 columns. Inferred: the 160 by 40 shape, pinned in the golden matrix
(`APP/tests/golden.rs:136`), was not run.
(b) Pi has no boxes: the plugin replaces them with quiet lines (research.md sections 3 and 4.4).
Phase 3 removes the boxes and phase 1 gives the page its rows back.
(c) Advice: fold into phase 3, because the quiet look has no boxes to keep blank rows.

## 8. Steps view: one coloured row without words can stay at the top after scrolling
(a) Still true. Confirmed. `scroll` moves the top by raw rows (`APP/src/update/live.rs:616-633`)
and `window` skips that many raw rows (`APP/src/state/live.rs:478-483`). An Air row of a boxed tool
draws as an empty line (`APP/src/components/step_row.rs:83-84`) that `on_ground` pads to full width
on the box ground (`APP/src/components/step_row.rs:146` and `164-176`). `head_row` already skips Air
rows when revealing a step (`APP/src/update/live.rs:647-653`), but plain scrolling does not adjust.
(b) The steps view is today's way to read steps. The one transcript of phase 2 replaces it and
phase 3 removes the boxes. Until then the view exists as it is.
(c) Advice: fix now, because making scroll skip Air rows like `head_row` does is a two-line change
and the view stays until phase 2 at the earliest.

## 9. The hint about rows above has three different forms
(a) Still true, and understated. Confirmed. The chat chip says `↑ N lines above · PgUp` with
shortened forms (`APP/src/components/scroll_marker.rs:54` and `98-110`, strings pinned at
`165-178`). Step output says `1 earlier line` or `N earlier lines`
(`APP/src/layout/live.rs:920-928`). A folded step says `N more lines`
(`APP/src/layout/live.rs:1084-1096`). Cuts say `(middle cut, N lines)`, `The CLI cut this output`
or `(more output came)` (`APP/src/layout/live.rs:1099-1110`). Four wordings for rows above.
(b) The wordings come from separate layout modules that the one transcript of phase 2 replaces.
Phase 8, the whole-screen check, is where wording is compared beside Pi.
(c) Advice: fold into phase 2, because one transcript means one row model and one wording.

## 10. Which are plain bugs and not a design choice
Plain bugs: point 8 (scroll not skipping Air rows while
`head_row` does) and point 9 (one idea in four wordings).
Deliberate choices, each in its own code comment: point 1 (clock on the first row,
`APP/src/components/step_row.rs:895-896`), point 3 (room budget, `APP/src/layout/chat/block.rs:165-170`),
point 4 (the end is kept, same comment), point 5 (store caps, `LIB/run-steps.ts:52-64`),
point 6 (last sentence, `APP/src/layout/chat/talk.rs:821`) and point 7 (speech keeps its first
line, `APP/src/layout/chat/block.rs:255-256`).
Point 2 is unproven: no run showed it. Advice: fix point 8 now or in phase 1 and let the rest ride the phases named above.

## Report, one line per point
1. Confirmed still true. Fold into phase 3: the quiet command line can carry Pi's line count.
2. Mechanism confirmed, trigger inferred. Unproven: write the test first, settle it in phase 4.
3. Code path confirmed, frame inferred. Fold into phase 3 with phase 1: edits never fold in Pi.
4. Confirmed. Fold into phase 2: the one transcript draws thoughts whole.
5. Confirmed. Keep the cap, fold the saying-when-cut into phase 2 per research.md section 9.
6. Confirmed. Fold into phase 2 with point 4: the last-sentence line belongs to the old block.
7. Mechanism confirmed, 160 columns inferred as trigger. Fold into phase 3: no boxes, no blanks.
8. Confirmed. Fix now: make scroll skip Air rows like head_row already does.
9. Confirmed, four forms not three. Fold into phase 2: one transcript, one wording.
10. Plain bugs are 8 and 9. Point 2 is unproven. Deliberate choices are 1, 3, 4, 5, 6 and 7.
