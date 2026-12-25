---
title: "Review: Phase 13: whole-screen-check"
description: "What the independent picture review found in the whole screens of the app, and how each finding was answered."
trigger_phrases:
  - "whole screen check review"
importance_tier: "normal"
contextType: "implementation"
---
# Review: Phase 13: whole-screen-check

In round 1 a fresh Opus high reviewer opened all 56 pictures in `pictures/` and compared them with the approved mock and with Pi. At most 3 rounds. A round whose P0 and P1 count does not fall stops with its findings kept.

## Picture round 1, 2026-12-25, commit `cd2add82e77`: P0 0, P1 6, P2 14

| # | Severity | Finding | Pictures | Smallest fix the reviewer names | Answer |
|---|---|---|---|---|---|
| 1 | P1 | With a question put off or folded, the input says `Answer shop-helper` while the hint above it says that typing does not answer the question | g4-folded, g3-long | Keep `Message shop-helper` while a question is folded, or the words of the mock | Fixed in `cc783a48f03`: the input says `Message shop-helper` while a question is folded |
| 2 | P1 | At 80 by 24 the page still shows the question as open right after `You answered`. At 120 that block is gone. It may be the timing of the picture | 80-g4-sent against 120-g4-sent | Drop the open question once an answer is recorded, at both sizes | Fixed in `cc783a48f03`. It was a half-second of the shot at 80 columns, but a real gap: an answered question stood as open until the next read of the page |
| 3 | P1 | One Down goes from nothing chosen straight to the send line, and the other options vanish. The mock moves a highlight in the list and only Enter opens the send line. The reviewer infers that Down on a permission would put `Yes` on the send line, no picture shows it | g4-choice, against mock 30 and 31 | Arrows move a highlight, only Enter or a digit chooses | Fixed in `cc783a48f03`: arrows move a mark, only Enter or a number chooses |
| 4 | P1 | With own words, the Enter that chooses changes nothing that can be seen, so the next Enter sends without a sign | g4-words, g4-sendline | Show the same short send line the options get | Fixed in `cc783a48f03`: own words stand on the send line before they are sent |
| 5 | P1 | A line whose send is still out stands as a normal line, with no mark that it is being sent | g2-queued | Mark it as being sent until the send is accepted | Fixed in `cc783a48f03`: the line says `sending…` |
| 6 | P1 | Ctrl+O opens the output of a command, but a group that names the key stays folded, so its failed call cannot be reached with it | g3-expanded, 120-g2-grouped | Open groups too, each call with a failed one in red and its exit code, or drop the hint there | Fixed in `cc783a48f03`: Ctrl+O opens the output of every group and command |
| 7 | P2 | A thought carries `✻`, the shape of the working star, and both stand on one screen | g2-thinking | `∴` for thoughts, italics kept | Fixed in `cc783a48f03`: a thought carries `∴` |
| 8 | P2 | The notice about rows above has two forms | 80-g2-grouped against the others | The form at the top left only | Fixed in `cc783a48f03`: one form |
| 9 | P2 | Blank rows are uneven: two under the banner, none between the working line and the step above it, none between the last row and the input rule, none between the row of keys and the footer | 120-g1-slash, 80-g2-command, 80-g4-sent, 80-g5-approve, 80-g2-thinking, 80-g3-diff, g2-queued, g4-single | One blank under the banner, one above the working line, one above the footer | Fixed in `cc783a48f03` and `7c2d3106b45` from 24 rows on, with one blank under the marker of a cut page. The blank between the keys row of a question and the footer stands from 36 rows on |
| 10 | P2 | The row of a run that waits for a permission says `asked you a question` | g4-preview, g5-approve, g5-masked, g5-expired | Say that it asked for a permission | Fixed in `cc783a48f03` and `7c2d3106b45`: `asked for a permission`, also after the answer |
| 11 | P2 | The working line names a command with another clock than the row of that command. Partly the invented scene | g2-command, g3-diff | The clock of that command | Not taken: the two clocks belong to the invented scene |
| 12 | P2 | The chosen slash command is only a faint ground, without a mark or a count, and `/re` also lists names without `re` | g1-slash, g1-slash-filter | A mark and a count, names matched first | Fixed in `cc783a48f03`: a mark, a count and names matched first |
| 13 | P2 | `1 failed` in a group is not red, and a failed command shows no exit code | 120-g2-grouped, g3-failed | Red, and the exit code on the folded row | Fixed in `cc783a48f03`: red, with the exit code |
| 14 | P2 | No question names Ctrl+] to fold it, and at 80 columns a group drops its key | g4-single, g4-preview, g4-long, g5-approve, 80-g2-grouped | Name both | Not taken for the question: its row of keys names Esc, which puts it off. The group keeps its key where the row has room |
| 15 | P2 | `Alt` and `Option` for one key, and two keys that take back | g2-queued, g5-attention, g5-switch-page, g4-sent | One name | Not taken: taking back a queued line and taking back an answer are two acts with two keys |
| 16 | P2 | The permission does not name the copy it runs in or what a yes removes, and `Asks every time` is unclear on a masked command | g4-preview, g5-approve, g5-masked | Name the copy, reword the second option | Not taken: the row of the place names the copy and the branch |
| 17 | P2 | Items at the right edge touch the last column, and the banner cuts a word at 80 columns | most | One blank cell at the right, cut at a word | Not taken: the footer of the mock reaches the last column too |
| 18 | P2 | A diff has no header, footer or marks on the changed words as in the mock | g3-diff | Mark the changed words | Follow-up: marks inside a changed line |
| 19 | P2 | Two pages without a conversation place their header differently | g1-empty against g5-switch-page | One place | Fixed in `cc783a48f03`: an empty page opens on the line of its bot |
| 20 | P2 | The row of an expired question never says that it expired | g5-expired | Say it | Fixed: the row says `the permission expired`, seen in the pictures of `7c2d3106b45` |

**Asked points.** Keep: the operator's line without bold, the grey input rule beside the blue rules of a question, the `◦` bullets, the time in front of a run's row. Change, P2: the mark of a thought (finding 7), and a standing permission that is live should show on the page. No picture shows a running call under a group sentence, so that point is not judged.

**What holds.** A permission opens with nothing chosen, shows its whole command and names the end of a standing yes. A hidden part shows as hidden and both ways to a yes are closed. An edit never folds at either size, and every question fits whole at 80 by 24.

**No picture exists for** the choose and send step of a permission, the editor of a no, a permission after it was sent and a standing permission afterwards.

## Picture round 2, 2026-12-25, commit `7c2d3106b45`: P0 0, P1 1, P2 12

A new Opus high reviewer opened all 68 pictures, 41 of them beside Pi and the mock. The P0 and P1 count fell from 6 to 1.

| # | Severity | Finding | Pictures | Answer |
|---|---|---|---|---|
| 1 | P1 | While own words are typed, no row says what Enter does and no button stands out | g4-words | Fixed: a row under the question says what Enter and Esc do. The picture shows it |
| 2 | P2 | `Send your words` opens the send line and does not send yet. The no editor says two things that contradict each other | g4-words, g5-approve-deny | Fixed for own words. The no editor still says `Send No`, see round 3 finding 1 |
| 3 | P2 | The bots list starts at the top of the screen and hides the page, while the mock draws it over the lower part | g5-switch | Follow-up: the place of the bots list |
| 4 | P2 | An expired permission counts as `1 expired question`, and the hint behind it is hard to read | g5-expired | Fixed: `1 expired permission · /expired shows them` |
| 5 | P2 | `/ permissions` has a space after the slash | g5-approve-standing | Fixed: `/permissions` |
| 6 | P2 | A yes for one time does not say that it is for one time | g5-approve-sent | Fixed: `You said yes, this one time` |
| 7 | P2 | The send line marks the end of a standing yes and names no key that changes it | g5-approve-sendline | Fixed: the send line says `←/→ to change the end` |
| 8 | P2 | The dot of a finished step is green in some pictures and grey in others | several sheets | Not a fault of the app. The sheets were saved with 128 colours. In every single picture a finished dot has the same green |
| 9 | P2 | A cut page can open on the last row of a wrapped line | 80-g2-grouped, 80-g3-failed | Not taken: the page scrolls by rows, so any row can stand first |
| 10 | P2 | At 120 columns the row about Ctrl+] stands above the input and not under the folded question | g3-long, g4-folded | Not taken: the row explains what typing in the input does |
| 11 | P2 | A command says `8 lines` and shows 7 | g3-expanded | Not taken: the output has 8 lines, two of them blank |
| 12 | P2 | No picture shows a caret in the input | all input states | Not taken: the caret is the cursor of the terminal, which the capture does not record |
| 13 | P2 | A permission does not say what a yes removes | g4-preview, g5-approve, g5-masked | Not taken: the app does not know the effect of a command and must not guess it |

**Round 1.** Every repair holds in the new pictures. Finding 6 is inferred only, since no picture shows an opened group.

**Only invented data.** The reviewer looked at every picture and searched all 68 text files. No real name, path, repository or secret stands in them.

## Picture round 3, 2026-12-25, commit `5756f5fdaf6`: P0 0, P1 0, P2 8

A third new Opus high reviewer opened all 70 pictures, 41 of them beside Pi and the mock. The P0 and P1 count fell from 1 to 0, so the review ends here.

| # | Severity | Finding | Pictures | Answer |
|---|---|---|---|---|
| 1 | P2 | The no editor with words says `Send No`, while Enter first opens the send line | g5-approve-deny | Fixed in `4ae6beec6fe`: the button says `Use No` there, and the send line opens with `No, ` before the words |
| 2 | P2 | `Use your words` and `Change` look the same, so no button shows which one Enter presses | g4-words, g5-approve-deny | Follow-up. The row of keys names both |
| 3 | P2 | The marker of a cut page stands on the second row when one row is spare | 16 pictures | Follow-up. The spare row keeps the blanks of the talk whole |
| 4 | P2 | The calls of an opened group have no blank row between them, and the key that folds them is not in sight | g2-grouped-open | Follow-up |
| 5 | P2 | A folded single command does not name Ctrl+O | g1-typing, g3-failed, g3-done, g3-diff | Follow-up |
| 6 | P2 | The slash list and the bots list start at the first column, and the headings of the bots list are in capitals | g1-slash, g1-slash-filter, g5-switch | Follow-up |
| 7 | P2 | The changed words inside a diff line have no mark | g3-diff | Follow-up from round 1 |
| 8 | P2 | The bots list covers the whole page | g5-switch | Follow-up from round 2 |

**Round 2.** Every repair holds, but the second one only for own words. The opened group confirms finding 6 of round 1, which was inferred before.

**No yes by accident.** Every question opens with nothing chosen, arrows only move the mark and every send waits on a send line.

**Only invented data.** The reviewer looked at every picture and searched all 70 text files. No real name, path, repository or secret stands in them.

**After round 3.** The main session took all pictures again on commit `4ae6beec6fe`: 72 pictures of 36 states, with `g5-approve-deny-sendline` new. Apart from clocks, the text of the 70 earlier pictures differs from round 3 only in the button of finding 1. No reviewer judged the new state. The main session looked at it at both sizes.
