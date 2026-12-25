---
title: "Review: Phase 13: whole-screen-check"
description: "What the independent picture review found in the whole screens of the app, and how each finding was answered."
trigger_phrases:
  - "whole screen check review"
importance_tier: "normal"
contextType: "implementation"
---
# Review: Phase 13: whole-screen-check

A fresh Opus high reviewer opened all 56 pictures in `pictures/` and compared them with the approved mock and with Pi. At most 3 rounds. A round whose P0 and P1 count does not fall stops with its findings kept.

## Picture round 1, 2026-12-25, commit `cd2add82e77`: P0 0, P1 6, P2 14

| # | Severity | Finding | Pictures | Smallest fix the reviewer names | Answer |
|---|---|---|---|---|---|
| 1 | P1 | With a question put off or folded, the input says `Answer shop-helper` while the hint above it says that typing does not answer the question | g4-folded, g3-long | Keep `Message shop-helper` while a question is folded, or the words of the mock | Open |
| 2 | P1 | At 80 by 24 the page still shows the question as open right after `You answered`. At 120 that block is gone. It may be the timing of the picture | 80-g4-sent against 120-g4-sent | Drop the open question once an answer is recorded, at both sizes | Open |
| 3 | P1 | One Down goes from nothing chosen straight to the send line, and the other options vanish. The mock moves a highlight in the list and only Enter opens the send line. The reviewer infers that Down on a permission would put `Yes` on the send line, no picture shows it | g4-choice, against mock 30 and 31 | Arrows move a highlight, only Enter or a digit chooses | Open |
| 4 | P1 | With own words, the Enter that chooses changes nothing that can be seen, so the next Enter sends without a sign | g4-words, g4-sendline | Show the same short send line the options get | Open |
| 5 | P1 | A line whose send is still out stands as a normal line, with no mark that it is being sent | g2-queued | Mark it as being sent until the send is accepted | Open |
| 6 | P1 | Ctrl+O opens the output of a command, but a group that names the key stays folded, so its failed call cannot be reached with it | g3-expanded, 120-g2-grouped | Open groups too, each call with a failed one in red and its exit code, or drop the hint there | Open |
| 7 | P2 | A thought carries `✻`, the shape of the working star, and both stand on one screen | g2-thinking | `∴` for thoughts, italics kept | Open |
| 8 | P2 | The notice about rows above has two forms | 80-g2-grouped against the others | The form at the top left only | Open |
| 9 | P2 | Blank rows are uneven: two under the banner, none between the working line and the step above it, none between the last row and the input rule, none between the row of keys and the footer | 120-g1-slash, 80-g2-command, 80-g4-sent, 80-g5-approve, 80-g2-thinking, 80-g3-diff, g2-queued, g4-single | One blank under the banner, one above the working line, one above the footer | Open |
| 10 | P2 | The row of a run that waits for a permission says `asked you a question` | g4-preview, g5-approve, g5-masked, g5-expired | Say that it asked for a permission | Open |
| 11 | P2 | The working line names a command with another clock than the row of that command. Partly the invented scene | g2-command, g3-diff | The clock of that command | Open |
| 12 | P2 | The chosen slash command is only a faint ground, without a mark or a count, and `/re` also lists names without `re` | g1-slash, g1-slash-filter | A mark and a count, names matched first | Open |
| 13 | P2 | `1 failed` in a group is not red, and a failed command shows no exit code | 120-g2-grouped, g3-failed | Red, and the exit code on the folded row | Open |
| 14 | P2 | No question names Ctrl+] to fold it, and at 80 columns a group drops its key | g4-single, g4-preview, g4-long, g5-approve, 80-g2-grouped | Name both | Open |
| 15 | P2 | `Alt` and `Option` for one key, and two keys that take back | g2-queued, g5-attention, g5-switch-page, g4-sent | One name | Open |
| 16 | P2 | The permission does not name the copy it runs in or what a yes removes, and `Asks every time` is unclear on a masked command | g4-preview, g5-approve, g5-masked | Name the copy, reword the second option | Open |
| 17 | P2 | Items at the right edge touch the last column, and the banner cuts a word at 80 columns | most | One blank cell at the right, cut at a word | Open |
| 18 | P2 | A diff has no header, footer or marks on the changed words as in the mock | g3-diff | Mark the changed words | Open |
| 19 | P2 | Two pages without a conversation place their header differently | g1-empty against g5-switch-page | One place | Open |
| 20 | P2 | The row of an expired question never says that it expired | g5-expired | Say it | Open |

**Asked points.** Keep: the operator's line without bold, the grey input rule beside the blue rules of a question, the `◦` bullets, the time in front of a run's row. Change, P2: the mark of a thought (finding 7), and a standing permission that is live should show on the page. No picture shows a running call under a group sentence, so that point is not judged.

**What holds.** A permission opens with nothing chosen, shows its whole command and names the end of a standing yes. A hidden part shows as hidden and both ways to a yes are closed. An edit never folds at either size, and every question fits whole at 80 by 24.

**No picture exists for** the choose and send step of a permission, the editor of a no, a permission after it was sent and a standing permission afterwards.
