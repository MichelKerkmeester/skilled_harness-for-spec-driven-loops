---
title: "Review: Phase 4: live-thoughts-and-text"
description: "What the independent picture and code reviews found in the growing thought, and how each finding was answered."
trigger_phrases:
  - "live thoughts and text review"
importance_tier: "normal"
contextType: "implementation"
---
# Review: Phase 4: live-thoughts-and-text

An Opus high reviewer compared the ten pictures in `pictures/` with the pictures of Pi and with Pi's sources. Two `mistral-5-flash` workers read the code. At most 3 picture rounds. A round whose P1 count does not fall stops with its findings kept.

## Picture round 1, 2026-12-23: P0 0, P1 1, P2 3

| # | Severity | Finding | Pictures | Smallest fix the reviewer names | Answer |
|---|---|---|---|---|---|
| 1 | P1 | The line under the bot in the list shows raw markdown, as `Think **Looking at the a…`, while the chat draws the same title without marks | c120-2, c120-3, c120-4, c120-6, c80-2, c80-3, c80-4 | Take the marks out of that line | Fixed in `src/components/sidebar.rs`, held by three cases in `a_working_bots_line_names_its_step`. They failed before the fix. The ten pictures were taken again |
| 2 | P2 | The list says only `now` while the thought begins | c120-1, c80-1 | Fill the line as soon as the step opens | Open. The step is already offered to the list, so the likely cause is that the list is read less often than the steps. That cause was not measured |
| 3 | P2 | The list names the step before while the answer grows | c120-5 | Let a growing answer take the line | Open, with the same likely cause as finding 2 |
| 4 | P2 | The hint about rows above has three forms in one session | c80-3, c80-4, c120-5 | One form everywhere | Open |

## Picture round 2, 2026-12-23: P0 0, P1 0, P2 4

The last round. The reviewer opened all ten retaken pictures. Finding 1 is fixed, and findings 2 to 4 still stand as P2.

| # | Severity | Finding | Pictures | Smallest fix the reviewer names | Answer |
|---|---|---|---|---|---|
| 5 | P2 | `Last:` stands before a finished thought and not before a finished search, and at 80 columns it leaves one letter of the title | c120-4, c80-4, c120-5 | Drop it, or drop it first where cells are few | Open |

**What holds:** each frame's text is the beginning of the next one, no row jumps or repeats, a list item cut in the middle keeps its bullet and the finished thought stays where it grew. Pi shows no cursor inside a message either. No picture catches a half-arrived `**` or backtick, so how that looks is not shown.

## Code review A, secrets and the growing step, 2026-12-23: CHANGES, P0 0, P1 1, P2 2

Paths stand under `.skilled/skills/system-skilled-bots/runtime/`.

| # | Severity | Finding | Place | Smallest fix the reviewer names | Answer |
|---|---|---|---|---|---|
| A1 | P1 | The first word of a stored secret can show. In a long text only a part at the end was judged, and a very long indent or colour code can put the start of a secret before that part | `lib/hold-back.ts` | Judge the whole text | Confirmed by a run of both inputs, then fixed. The part is gone and the whole text is judged. At 50,000 letters that takes 9 to 15 ms for ordinary text and about 100 ms for a text of base64 alone. Held by the two cases of `holds back a value whose next letter comes after`, which failed before the fix |
| A2 | P2 | A second `message_start` of the same Claude Code agent before the first message is finished leaves two steps for one thought | `lib/run-steps.ts` | Keep the blocks by message as well | Declined. Claude Code finishes each block of a message before the next message of that agent starts, as the recorded run shows. A thought the provider breaks off stays as a step of its own, and its words were shown |
| A3 | P2 | A thought that still grows after 2,000 newer steps is counted twice | `bots-tui/src/state/live.rs` | Remember dropped thoughts too | Declined. One agent writes one message at a time, so this needs 2,000 steps of helpers during one thought, and then only a count is wrong |

## Code review B, the run and its log, 2026-12-23: CHANGES, P0 0, P1 0, P2 2

| # | Severity | Finding | Place | Smallest fix the reviewer names | Answer |
|---|---|---|---|---|---|
| B1 | P2 | A finished answer of Pi is lost when the last line of the log, of another event, broke off | `lib/run-steps.ts`, `readPiFinal` | Reset only for a line that may hold an answer | Fixed, held by four cases in `is a failure when the last answer broke off, and unknown after a line that cannot be read`. They failed before the fix |
| B2 | P2 | The cleaned log can lose rights to the umask | `lib/live-lines.ts`, `removeLiveLines` | Set the mode again | Declined. The log is made under the same umask, and a stricter one only takes rights away |
