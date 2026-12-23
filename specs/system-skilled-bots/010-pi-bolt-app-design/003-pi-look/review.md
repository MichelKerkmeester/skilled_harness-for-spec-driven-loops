---
title: "Review: Phase 3: pi-look"
description: "What the independent picture review found against the pictures of Pi, and how each finding was answered."
trigger_phrases:
  - "pi look picture review"
importance_tier: "normal"
contextType: "implementation"
---
# Review: Phase 3: pi-look

An Opus high reviewer compared the 25 pictures in `pictures/` with the four pictures of Pi and with Pi's sources. At most 3 rounds. A round whose P1 count does not fall stops with its findings kept.

## Round 1, 2026-12-23: P0 0, P1 5, P2 6

| # | Severity | Finding | Pictures | Smallest fix the reviewer names | Answer |
|---|---|---|---|---|---|
| 1 | P1 | The reply mark stands alone and its sentence is missing where room is short | c120-2, c120-3, c120-4, c160-4, mono, ASCII and 16 colours 4 | Keep at least one line of the text, or drop the mark with it | Fixed. Speech without room keeps its first line, held by `speech_without_room_keeps_its_first_line` |
| 2 | P1 | Steps are left out with no sign, among them the failed `npm run lint` box while the newer thought about it stands | c80-3, c80-4, c80-5, c46-5, c120-2, c120-3 | One faint line that counts the steps left out. Never drop a failed box under a newer thought | Fixed. A row such as `6 steps not shown, 1 failed` stands under the head and a click on it opens the steps, held by `steps_without_room_are_counted`. The failed box itself stays out when the newer thought needs its rows |
| 3 | P1 | The picked running box in the steps view stands on the selection band in place of its grey ground. At 160 columns it shows as three stripes | c120-6, c80-6, c160-6 | Keep the ground of the state and show the pick another way | Fixed. The picked box keeps its ground, its first row turns bold and `❯` follows its mark, held by `step_lines_keep_the_ground_of_a_picked_box` |
| 4 | P1 | Long lines of failure output are cut. Pi wraps them and counts the wrapped rows toward its five | c80-4, c46-4 | Wrap inside the box and count rows after the wrap | Fixed. Long output wraps and its rows count toward the five, held by `a_box_wraps_a_long_line` |
| 5 | P1 | The blank rows inside a box differ from box to box in one frame, and are absent at 120x36 | c120-2 to c120-5, c160-3, c160-4 | Choose them once per frame | Fixed. A box cut to its first row keeps its blank rows, and they now start at 36 rows in place of 40 |
| 6 | P2 | The steps view puts a label and a bar beside a thought. Pi shows the text alone | c120-6, c160-6, c80-6 | Drop the bar | Fixed from 24 rows. Below that the window keeps the bar, since REQ-007 holds its rows as they were |
| 7 | P2 | The sign stands after the line number and Pi puts it before. Narrow windows drop the numbers | c120-2, c120-5, c80-5, c46-5 | Follow Pi | Fixed in every box, at every width. Below 24 rows nothing changed, for REQ-007 |
| 8 | P2 | No blank row over the output or over `Took`, and the count names no key | c120-3, c160-3 | Two blank rows and the key in the hint | Fixed in part. From 48 rows a blank row stands over the output and over `Took`. The count names no key, since the footer names `Ctrl+O` and the head of the run `Ctrl+T` |
| 9 | P2 | A first box starts right under the head of the run | c120-5, c160-5 | One blank row | Fixed where a row is free |
| 10 | P2 | Red words reach 4.10 to 1 on the red ground and 3.89 to 1 on the green, the mark 3.13 to 1 | All pictures with a failed box or a removed line | `#ff8a8c` reaches 5.2 and 4.93 to 1 | Fixed. `box_error` `#ff8a8c` draws the mark, the fact and the removed line in a box |
| 11 | P2 | A done command loses `exit 0` at 80 columns with room free | c80-3 | May be on purpose | On purpose. A narrow row leaves out `exit 0`, since the green ground and the mark say it |

**What holds:** thoughts stand whole in grey italics, a long one keeps its end under a count, a click folds it to `Thinking...`, changed words are marked as in Pi, grey text on the boxes reaches 4.9 to 5.2 to 1 and the three states are told apart in every mode.

## Round 2, 2026-12-23: P0 0, P1 1, P2 4

The reviewer opened all 25 retaken pictures and the four of Pi. Each answer of round 1 holds in the pictures.

| # | Severity | Finding | Pictures | Smallest fix the reviewer names | Answer |
|---|---|---|---|---|---|
| 12 | P1 | At 80 by 24 the newest box shows only its head, while an older thought keeps about ten rows. The output, the count and `Took` are missing, so the reason of a failure is not on the screen | c80-3, c80-4 | Give the newest finished box its rows first, then fill what is left with the end of the thought, as c46-4 does | Fixed. The newest finished tool keeps every row of its box and the older thought ends in the rows that are left, held by `a_finished_box_goes_before_an_older_thought`. Where a running step after it takes the rows it needs, the box keeps its head |
| 13 | P2 | The pick mark touches the verb, as `◐❯Run` | c120-6, c80-6, c160-6 | A column of its own, or show the pick on the clock time | Fixed. The clock time of a picked box stands in reverse video, or its verb where a narrow row has no time, and no mark touches the verb. Held by `step_lines_keep_the_ground_of_a_picked_box` |
| 14 | P2 | The clock time touches the left edge of the box. Pi has one column of padding | c120-6, c160-6, c80-6 | One column of padding inside the ground | Fixed. The ground also covers the margin column on both sides, so no word moved. Held by `a_box_has_a_margin_on_both_sides` |
| 15 | P2 | A cut thought puts its mark on the count, so it reads like a thought named `4 earlier lines` | c80-2 to c80-4, c46-4 | Keep the title and count under it, or draw the count with the faint `▸` | Fixed. The count of a cut thought stands behind the faint `▸`, held by `a_thought_too_long_for_the_chat_keeps_its_end` |
| 16 | P2 | Without grounds the blank rows of a box become a double gap | m16-4, mascii-4, mmono-4 | Drop these rows where no ground is drawn | Fixed. Where no ground draws the blank rows at the edges of a box go, held by `a_box_without_a_ground_has_no_blank_edge` |

Seen beside the phase and not counted: `c120-7-folded` hides the title line `checkout-builder` and shows no hint of lines above, with about 14 rows empty below. This is no fault: that line names the bot only in the preview beside the bots list, and the click moves the keys into the page. Nothing stands above, so there is no hint to show.

## Second code review, 2026-12-23: REQUESTED_CHANGES, P0 0, P1 1, P2 4

The four findings of the first code review are fixed. 400 random runs gave no panic, and the drawn rows never took more than their room. Paths stand under `runtime/bots-tui/`.

| # | Severity | Finding | Place | Smallest fix the reviewer names | Answer |
|---|---|---|---|---|---|
| C1 | P1 | A plan item without words shifts the marks of every item after it from 24 rows on, so an unfinished item reads as done | `src/components/step_row.rs:83`, caused by the blank rows turned into `Air` at `src/layout/live.rs:540` | Leave `plan` records out of that change and test an empty middle item at 24 rows or more | Fixed. A plan keeps its blank rows as items, held by `a_plan_item_without_words_keeps_its_mark`. The same test found that a narrow page set such an item too far left, which is fixed as well |
| C2 | P2 | Speech without visible words leaves a bare mark, and so does a thought that is only a code fence | `src/layout/chat/block.rs:328` | Skip a `say` without spoken words unless it is a rule | Fixed from 24 rows, held by `words_that_show_nothing_draw_no_mark`. Below that the rows stay as they were, for REQ-007 |
| C3 | P2 | In a run of more than 2,000 steps the count of steps not shown leaves out those the store dropped. Read in the code, not run | `src/layout/chat/block.rs:109` | Add `state.steps.dropped_counted` | Fixed, held by `dropped_steps_count_as_not_shown`. How many of the dropped steps failed is not known, so the failed count names the kept ones |
| C4 | P2 | The sheet has 33 inks and 70 roles, the line says 32 and 69 | `src/style/README.md:19` | Correct the numbers | Fixed. Both numbers were counted again in `look.rs` |
| C5 | P2 | The limit on compared word pairs is not described | `src/text/README.md:59` and line 21 | Name it beside the letter limit | Fixed in both places |

## Third code review, 2026-12-23: CHANGES, P0 0, P1 1, P2 4

Two `mistral-5-flash` workers read the fixes of the ten findings above, as the operator chose. They ran nothing. Both found every one of those fixes right apart from the points below, and each named test would fail without its fix. For every row here the fix was taken out once, and the named test then failed. Paths stand under `runtime/bots-tui/`.

| # | Severity | Finding | Place | Smallest fix the reviewer names | Answer |
|---|---|---|---|---|---|
| D1 | P1 | At 80 by 24 with 8 rows for the steps, a newest finished box of 8 rows shows only its head, while an older thought draws five rows and two stay empty | `src/layout/chat/block.rs:197` | Give the box its rows first, and let the thought end in the rows left | Fixed. A finished box that is the newest step keeps all its rows where they fit. A thought goes when fewer than three rows are left for it, and is counted where a row is free. When the box takes every row there is no count, since the output says more. Held by `a_finished_box_that_fits_is_never_cut` |
| D2 | P2 | More than 256 bytes of fence lines alone draw a bare mark | `src/layout/chat/block.rs:350` | Lay out part of the text, or draw no mark for an empty row | Fixed. The text is no longer laid out for this. A line of fence, heading or code marks alone shows nothing. This also ends the bare mark of a lone `#`, which no reviewer named. Held by `words_that_show_nothing_draw_no_mark` |
| D3 | P2 | Texts that show nothing are laid out several times in each frame | `src/layout/chat/block.rs:345` | Work it out once per frame | Fixed by the same change, since nothing is laid out any more |
| D4 | P2 | With one row for the steps the block takes two | `src/layout/chat/block.rs:261` | Draw no thought without a row for it | Fixed, held by `the_block_never_outgrows_its_window` |
| D5 | P2 | In the steps view a row about the run under a box takes the ground of that box in its two margin cells | `src/screens/live_run.rs:337` | Give no ground to a row about the run | Fixed, held by `a_box_has_a_margin_on_both_sides` |

The whole suite after these fixes: 1,658 passed, 0 failed, 2 ignored. clippy and the format check exit 0. The 25 pictures were taken again from this build.

## Round 3, 2026-12-23: P0 0, P1 0, P2 4

The last round. The reviewer opened all 25 retaken pictures and the four of Pi. All 16 answers of rounds 1 and 2 hold in the pictures. No picture was judged after this round, so its four findings stand open as limits.

| # | Severity | Finding | Pictures | Smallest fix the reviewer names | Answer |
|---|---|---|---|---|---|
| 17 | P2 | At 80 by 24 an edit shows only its head while an older thought keeps about 8 rows, because a running step follows the edit | c80-2 | Let a finished box that is newer than the thought keep its rows, also under a running step | Open. The answer to finding 12 leaves this case out. The change was tried and broke the approved drawing `a_run_at_work_equals_the_drawing`, since the thought and the edit then both go |
| 18 | P2 | A reply is cut to one line while blank rows inside the boxes stay | c160-3 | Drop those blank rows before the reply is cut | Open |
| 19 | P2 | One row of green without words stands at the top of the steps view, the last blank row of a box that scrolled off | c160-6 | Leave out the blank edge rows when only they are left | Open |
| 20 | P2 | The kept end of a thought starts in the middle of a sentence, since the count covers wrapped rows | c46-4 | Start at a line of the source text | Open |
