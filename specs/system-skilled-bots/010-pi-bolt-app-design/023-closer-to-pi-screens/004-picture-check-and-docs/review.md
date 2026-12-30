---
title: "Review: Phase 4: picture-check-and-docs"
description: "What two fresh reviews found in the 34 pictures of the running app beside the approved proposals, and how each finding was answered."
trigger_phrases:
  - "closer to pi picture review"
importance_tier: "normal"
contextType: "implementation"
---
# Review: Phase 4: picture-check-and-docs

Each round was read by a fresh Mistral 5 Flash that built none of the screens. It set all 34 pictures in `pictures/` beside their proposals in `../scratch/proposals/` and graded each fault P0, P1 or P2 by `../scratch/RULES.md`. It opened some pictures as images. It compared all 68 by their pixels, their rows of text and their colour codes. At most 3 rounds were allowed. The lead checked every finding against the rules, the captures and the code.

## What was looked at

- Every one of the seventeen screens at 120 by 40 and at 80 by 24.
- The parts, their order, their words, their marks and their blank rows.
- The colours by meaning: blue for the accent, yellow for what waits on the operator, red for a fault, green for a success and grey for the rest.
- The safety rules. A question and a permission open with nothing chosen. A permission shows its whole command, where it runs and when it expires. A chosen answer stands on a send line and is not sent yet.
- Made-up facts: context use, a percentage done and a theme the app does not have.
- At 80 columns, whether anything needed is cut.

Clock times, running seconds, the frame of the spinner and the count of hidden lines differ from the drawings by nature. They were no findings.

## Round 1, 2026-12-30, pictures of commit `6a35e5ae093`: P0 0, P1 17, P2 4

| # | Severity | Finding | Pictures | Answer |
|---|---|---|---|---|
| 1 | P1 | The path after `Changed:` in an answer draws as light text on a grey box. The proposals and grammar rule 4 give a path the accent, and the box looks like a picked row | approve-120, approve-send-120, ask-120, ask-send-120, ask-many-120, ask-many-send-120, bots-120, command-120, command-80, done-120, done-80, group-120, group-80, group-open-120, health-120, settings-120 | Fixed in `3e3095ee7e2`: inline code wears the accent with no fill |
| 2 | P1 | The second test run shows a middle line of its output under `lines above`, so its result cannot be seen | group-open-80 | Refuted. Both runs fold by the same rule. The end of the second run stands just under the window and is counted in `lines below`. The two runs do not fit whole in 24 rows |
| 3 | P2 | A failed bot stands before a working one, the proposal draws them the other way round | bots-120, bots-80 | Not taken: the list stands in attention order, as the spec asks |
| 4 | P2 | Blank rows stand inside the output of the test command | group-open-120, group-open-80 | Not taken: the command printed them, and the app does not change its output |

**The repair.** It touches `app/src/style/sheet.rs`, `app/src/style/look.rs` and a comment in `app/src/components/markdown.rs`, with the counts in `app/src/style/README.md`. The ink of the grey box coloured nothing else, so it is gone. The tests that list every ink are `app/tests/common/sheet_lines.rs`, `app/tests/design_md.rs` and `app/tests/golden.rs`. A second fresh Mistral 5 Flash read the change and named no P0 or P1. It named sentences that said light blue marks only work and prompt frames, and they are corrected.

## Round 2, 2026-12-30, pictures of commit `3e3095ee7e2`: P0 0, P1 0, P2 2

A new reviewer opened the 34 new pictures. The P1 count fell from 17 to 0. Apart from clock times and the spinner, the text of the new captures equals that of round 1.

| # | Severity | Finding | Pictures | Answer |
|---|---|---|---|---|
| 1 | P2 | The rows `lines above` and `lines below` draw in the usual quiet grey, the proposals in a fainter one | the 25 pictures with such a row | Not taken: both read as quiet, and the lighter grey is easier to read |
| 2 | P2 | The explanation of the theme row names `dark or mono`, the proposal names a third value | settings-120, settings-80 | Not taken: that third value was an old name for dark in the app. Naming it would offer a choice without an effect |

## Grades by screen after round 2

| Screen | P0 | P1 | P2 | What stands |
|---|---|---|---|---|
| `done` | 0 | 0 | 1 | Agrees, grey of the scroll row |
| `command` | 0 | 0 | 1 | Agrees, grey of the scroll row at 80 |
| `queued` | 0 | 0 | 0 | Agrees |
| `failed` | 0 | 0 | 1 | Agrees, grey of the scroll row at 80 |
| `group` | 0 | 0 | 1 | Agrees, grey of the scroll row at 80 |
| `group-open` | 0 | 0 | 1 | Agrees, grey of the scroll rows |
| `run` | 0 | 0 | 0 | Agrees |
| `start` | 0 | 0 | 0 | Agrees |
| `ask` | 0 | 0 | 1 | Agrees, nothing chosen, grey of the scroll row |
| `ask-send` | 0 | 0 | 1 | Agrees, waits on the send line, grey of the scroll row |
| `ask-many` | 0 | 0 | 1 | Agrees, nothing chosen on the open question, grey of the scroll row |
| `ask-many-send` | 0 | 0 | 1 | Agrees, waits on the send line, grey of the scroll row |
| `approve` | 0 | 0 | 1 | Agrees, nothing chosen, whole permission shown, grey of the scroll row |
| `approve-send` | 0 | 0 | 1 | Agrees, whole permission still shown, grey of the scroll row |
| `bots` | 0 | 0 | 1 | Agrees, grey of the scroll row |
| `health` | 0 | 0 | 1 | Agrees, grey of the scroll row |
| `settings` | 0 | 0 | 2 | Agrees, grey of the scroll row and the words of the theme row |

## Known differences that stay

- The start and run pages name no model, because no record holds one there.
- The code of a diff stands one space further left.
- A thinking line wraps one word later.
- The health list names the cause of a problem, such as `pin-changed`.
- One blank row parts the keys of a question from the footer.

## Not checked by the reviewers

Keys, scrolling and sending were not tried, because a picture does not show them. The suites `answer_flow`, `render_keys` and `permissions` cover them.

Final: P0 0, P1 0
