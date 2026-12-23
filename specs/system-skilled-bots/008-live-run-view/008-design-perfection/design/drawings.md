---
title: "Drawings: the finished design of the bots terminal app"
description: "Every state of the approve and reject card, the permissions page, thinking and steps, the four approved points and the repairs of the rest of the app, as exact text frames with their width."
trigger_phrases:
  - "bots terminal app drawings"
  - "approve and reject card frames"
importance_tier: "important"
contextType: "implementation"
---
# Drawings: the finished design of the bots terminal app

Drawn on 22 December 2026 for phase 008, redrawn the same day after three rounds of three reviews. This file is the single source for the builders. Where a study, an older mockup or a recorded frame says something else, this file wins.

**How to read it**
- Each frame names its width: `w80` is 80 cells. Every line was checked by a script. Blank cells at the end of a line are not drawn.
- `w52` is the card alone as it stands on a page at 80 columns. The key line under it is the footer of the whole window.
- `w54` is the page alone beside the bots list at 80 columns.
- A frame has as many rows as its content needs. The height of the window counts only where a number of rows is named.
- `▏` stands for the terminal's own caret. It is not a character the app draws.
- A width that is not drawn follows section 1.7. At 120 columns the card is 64 cells wide and the page 83, else nothing changes.
- All data is invented. The clock stands at 21:14 on 22 December.
- "Today" means a recorded frame in `tests/golden`, `cl4/screen-frames` or `cl4/chat-frames`. It can also mean code that the designer or one of the four studies read. "New" means nothing delivers it yet. Section 2.13 lists every value with its source.

---

## 1. Rules that hold everywhere

### 1.1 Marks

One mark has one meaning on every screen. `✻` and `↪` are new.

| Mark | ASCII | Means | Ink |
|---|---|---|---|
| `?` | `!` | waits for your answer | `needs_you` |
| `◐` | `*` | works now | `working` |
| `⠦` moving | as today in `style/sheet.rs` | works now on a message you sent from this window | `working` |
| `✓` | `+` | done or answered yes | `done` |
| `×` | `x` | failed | `failed_dot` |
| `⊘` | `-` | stopped by you, denied, taken back or answered no | `stopped` |
| `◌` | `o` | comes next: a scheduled run or an open item of a plan | `scheduled` |
| `○` | `.` | idle | `faint` |
| `✻` | `~` | a bot's thinking and nothing else | `dim` |
| `●` | `=` | the bot's own words and its final answer | `text` |
| `⎿` | `\` | belongs to the row above: the task or a step of a subagent | `dim` |
| `↪` | `\` | the row above goes on here, it is not a line of its own | `faint` |
| `▸` `▾` | `[+]` `[-]` | folded, open | the row's own ink |
| `❯` | `>` | the row the keys act on | `text`, bold |
| `>` | `:` | the line for your words on a card | `dim` |
| `│` | `\|` | in front of each row of a thought, else the rule between list and page | `rule` |
| `‹ ›` | `< >` | a value that `←→` changes. It never breaks over two rows | `dim` |

- `◦` leaves the thinking and stays the bullet of a list in a reply and the mark of a plain note.
- The stand-in of `✻` is `~`. The study proposed `*`, but in ASCII that is a run at work.
- In ASCII `⎿` and `↪` share `\`. Both say that the row belongs to the one above and they never stand in the same block.
- The line for your words opens with `:` in ASCII, since `>` marks the chosen row there.
- The quote marks `“ ”` around your words are `"` in ASCII.
- Every state has a mark, a word and an ink. So mono and ASCII still tell them apart.

### 1.2 Words

| Act | Words | Not any more |
|---|---|---|
| Choose or move | `↑↓ Choose` on a card, `1-3 Choose` where the arrows scroll, `↑↓ Move` in a list, `↑↓ Scroll` in text | `Up/Down Pick`, `Up/Down Move`, `↑↓ select`, `1-9 pick` |
| Enter | `Open`, `Fold` on an open step, `Send`, `Send Yes`, `Send Yes for 24 h`, `Send No`, `Send 2`, `Answer`, `Read on` (short `Read`), `Type`, `Queue`, `Stop`, `Choose Yes` | `arm`, `pick`, `select`, `Review answer`, `Send approval once` |
| Esc | `Back` on every page. `Later` on a card, `Change` on a chosen answer, `Close` on a card that takes no answer, `Read` from the message box, `Bots` from the page, `Fold` on opened evidence, `Keep` on the question if a run must stop | `leave`, `close`, `replies`, `Stop`, `Esc/Alt+S` |
| Stop a run | `Ctrl+C Stop`, short `Ctrl+C`, then `Enter Stop` | `Esc Stop`, `Esc to stop` |
| Leave the app | `Ctrl+C Leave` on the stop question, `Ctrl+D` twice everywhere | |
| Undo an answer | `Ctrl+X Take back`. In the header `Ctrl+X Take back hello 8s`, short `Ctrl+X Take back 8s`, then `Ctrl+X hello 8s` | |
| Tab | `Tab Bots`, `Tab Page` at every width | `Tab List`, `Back to bots` |
| Next question | `Ctrl+N Next question`, short `Ctrl+N Next`, then `Ctrl+N` | `Alt+N`, `next waiting` |
| Steps | `Ctrl+T Steps`, short `Ctrl+T` | `Live`, `live view` |
| Everything here | `Ctrl+O Open all`, short `Ctrl+O Open`, then `Ctrl+O`. The second press is `Fold all` | |
| Ids and run detail | `i Show ids`, short `i Ids`. `i Run detail`, short `i Detail` | |
| New line | `Ctrl+J New line`, short `Ctrl+J` | |
| Send what you wrote | `Enter Send your words`, short `Enter Send words` | |
| Send a permission | `Enter Send Yes for 24 h`, short `Enter Yes for 24 h`. Below 28 columns `Enter Yes`, `Enter No` | |
| The answers | `Yes`, `No` | `Approve once`, `Deny`, `Denied` |
| Not to be asked again | `permission` | `grant`, `bypass`, `standing`, `scope` |

- A capital after the key on every screen. The key is `dim`, the word is `faint`, as today.
- No code word of the runtime reaches a person: no `answer-not-approver`, no item id, no `scope`.
- A sentence starts with what happens and not with a key.

### 1.3 Keys

| Key | Does the same everywhere |
|---|---|
| `Esc` | one step back. It never sends, stops or refuses |
| `Enter` | the word beside it in the footer. Where the footer has no `Enter` it does nothing |
| `Ctrl+C` | on the page, in the message box and in the steps view of a bot at work: asks if its run must stop. `Enter` stops it. A second `Ctrl+C` leaves the app and the run goes on. Everywhere else it keeps its meaning of today |
| `Ctrl+D` | twice: leaves the app, as today. Every run goes on |
| `Ctrl+X` | for ten seconds takes back the newest answer given from this window, whatever bot or card is shown. After that the newest answer of the shown bot, until its new run starts. Only while the message box and the line for words are empty, section 2.11. The app binds nothing to it today. In Claude Code it is the first half of other keys |
| `Tab` | between the bots and the page |
| `Ctrl+N` | the question of the shown bot when its card is not open, else the next waiting question. New key for the action `NextNeedsYou` in every context. `Ctrl+N` is not bound today. `Alt+N` keeps working and is no longer shown |
| `Ctrl+T` | the steps of the shown bot, also from its open card. `Ctrl+T` again goes back, to the card with nothing chosen |
| `Ctrl+O` | open everything here: the folded part of a card, all steps in the steps view, the whole talk on the page |
| `/` | the menu, on an empty message box |

- A letter is text on the page, on a card and in the message box. It is a command only in the bots list, on the Permissions page, on the Health page, on the page of another repository, in the run detail and in the steps view, where nothing can be typed.
- No answer leaves with fewer than two presses. `yes` typed in full on a card takes its letters and two times `Enter`.
- **`Enter` sends only what you could see.** The frame with the chosen row and its last line must have been drawn before the key arrived. An earlier `Enter` is dropped. So `1` and `Enter` in one burst choose and do not send.
- **Where text is longer than its room, `↑↓` scroll it and the numbers choose.** Where everything is in view, `↑↓` choose. The mouse wheel scrolls in both.

**Stopping.** `Ctrl+C` asks once, in the row of the run, and `Enter` stops it. Two quick presses of `Ctrl+C` leave the app, as they do today and in Claude Code when nothing runs (code.claude.com, interactive mode). So that habit never ends a run here. It is the same for a run from the message box and for a scheduled one.

80, 46 and 32 columns, the row and the footer:
```text w54
 21:02  Stop builder? This ends its run.
```

```text w80
 WRITE    Enter Stop    Esc Keep    Ctrl+C Leave
```

```text w46
 21:02  Stop builder? This ends its run.

 WRITE    Enter Stop    Esc Keep
```

```text w32
 21:02  Stop builder?

 WRITE  Enter Stop  Esc Keep
```

In the steps view it takes the status row, 80 and 32 columns:
```text w80
────────────────────────────────────────────────────────────────────────────────
 Stop checkout-builder? This ends its run.
 LIVE    Enter Stop    Esc Keep    Ctrl+C Leave
```

```text w32
────────────────────────────────
 Stop checkout-builder?
 LIVE  Enter Stop  Esc Keep
```

- A draft in the message box stays as it is and `Enter` does not send it while the question stands. A letter closes the question and goes into the box. In the steps view other keys do nothing.
- Leaving never ends a run. A message sent from the app runs on in a process group of its own (`shutdown` in `src/data.rs`).
- When the run ends while this question stands, the question goes. An `Enter` that comes after it does what the new footer says, but only once that footer was drawn.

### 1.4 Header

```text w80
 BOTS    2 need you  1 failed                              Ctrl+N Next question
```

```text w46
 BOTS  2 need you  1 failed       Ctrl+N Next
```

```text w32
 2 need you         Ctrl+N Next
```

- Left: `BOTS`, then what needs you, then `1 failed`, then warnings (`status failed`, `stale 3m`, `listener down: telegram`) and from 60 columns `1 waiting elsewhere`. Below 40 columns only the first count stands.
- `1 needs you` and `2 need you`.
- Right, in the ten seconds after an answer and while another bot is shown: the way to take it back, in place of `Ctrl+N`. `Ctrl+N` keeps working. Below 60 columns `1 failed` gives way for that time.
```text w80
 BOTS    1 needs you  1 failed                         Ctrl+X Take back hello 8s
```

```text w46
 BOTS  1 needs you       Ctrl+X Take back 8s
```

```text w32
 1 needs you     Ctrl+X hello 8s
```
- Right, when a send failed after its card was left: `Not sent: hello` in red, at every width, until the card of hello is opened. That card opens with the choice and the words kept.
```text w46
 BOTS  2 need you  1 failed   Not sent: hello
```
- Else `Ctrl+N` with its words while a question waits that is not the open one. Else `Updated 2m ago`, from 60 seconds and from 60 columns. Else nothing.
- `Tab` stands in the footer only.
- Bold: `BOTS`. Orange: `need you`. Red: `failed` and the warnings. Key bright, its word quiet.

### 1.5 Footer

- The chip says where you are: `BOTS`, `READ`, `WRITE`, `ANSWER`, `LIVE`, `STEPS`, `RUN`, `MENU`, `HELP`, `HEALTH`, `SETTINGS`, `PERMISSIONS`. `ANSWER` stands on the `question_band`, as `REVIEW` does today.
- Four cells between two keys, two cells below 40 columns.
- The key that is needed most stands first. That is `Enter`, except where a question waits for its answer (`Ctrl+N Answer`), on the page of permissions (`x Take back`) and where `Enter` does nothing.
- **Too narrow.** One function does this for every screen. Each footer in this file was checked against it by a script:
  1. `↑↓ Move` or `↑↓ Scroll` goes. `↑↓ Choose` stays, since it is the first key of its card.
  2. Each word takes its shortest form of section 1.2. `Keep` and `Leave` have none. A `Ctrl` key between or after may stand without its word. **The first key and `Esc` always keep a word**, since `Esc` is a No in Claude Code and means later here.
  3. Keys go from the last. The first key and `Esc` never go. `1 Yes` and `3 No` count as one key.
  4. The longer words come back where they fit, from the first key on.
  5. When the first key and `Esc` do not fit beside the chip, the chip goes. The next key comes back where it now fits whole.
  6. Below 28 columns a chosen row can leave no room for the word of `Esc` (`Enter Yes for 24 h`, `Enter Send 2`, `Enter Send words`, `Type your answer`). `Esc` then stands bare, since the first key keeps its words. `Enter Send 2  Esc Change` needs 25 cells. No other footer has a bare `Esc`.
- In the steps view of a run at work `Ctrl+C Stop` stands before `Ctrl+O`, so stopping is the last key that goes.
- A key in the footer is drawn nowhere else in the same window. Three exceptions stand at the thing they act on and only there: `Ctrl+T Steps` on a run, `Ctrl+N` or `Ctrl+X` in the header and `Ctrl+X Take back` on an answer.

### 1.6 Colors and weight

- Orange (`needs_you`) is only for what waits for you. Yellow (`working`) is only for a run at work. A bot with a permission for every question shows the word `NO QUESTIONS` in bold text ink and not in yellow.
- No new ink. `design_md` stays as it is.

**What changes in `DESIGN.md`.** The builders change the sheet and the code together:

| Rule today | New rule | Section |
|---|---|---|
| italic for emphasis and code comments | also for a bot's thinking | 3 |
| `No boxes` | one box: the open question from 80 columns | 5 |
| question page rules in `mark_needs_you` | title and rules in `panel_rule` (`accent`), as on the card. The count in the header carries the orange | 4 |
| `Alt+N Next question` in front of the count | `Ctrl+N Next question` at the right edge | 5, the header line |
| `Tab List` and `Tab Page` at the right of the header below 60 | only in the footer | 5 |
| read age in the footer, the screen's age at the right of the header | `Updated 2m ago` in the header from 60 seconds, nothing in the footer | 4, 5 and 6 |
| the bot's name on the rule of the message box | gone from 60 columns, in the placeholder below 60 | 5, the composer |
| `e edit · p pause` in the schedule line | in the footer of the bots list | 5, the bot page |
| two lines for each bot | one line when there is no news | 5, the bots panel |
| `BYPASS` bold in `stale` | `NO QUESTIONS` bold in `text` | 4 |
| the chip `REVIEW` | `ANSWER` at every step of the card | 5 |
| the hint `Esc leaves the card` | `Esc Later` in the footer, `Esc Close` where it takes no answer | 5 |
| the open question and the question page have a send line with keys | the last line says what happens next. Keys stand in the footer only | 5, the open question and the question page |
| the titles `QUESTION` and `DECISION` | the titles of section 2.1 | 5, the question page |
| `While a question is open no marker offers Ctrl+O read all` | `Ctrl+O` opens the evidence of the open question | 5, the open question |
| an arrow picks an answer on each card | not on a card that opened by itself, section 2.1 | 5, the bot page |
| below 40 columns the deadline stands alone without the bot's name | it stands above the name and only when both do not fit in one row | 5, the question page |
| dashed rules around the asked text | around what the bot wants to do | 5, prompts |
| `Esc Back to <bot>` at the right of `RUN DETAIL` | who needs you, as in the steps view | 5, the run-detail sheet |
| a cut sheet ends on `↓ N more lines · PgDn` | `↓ N more lines` | 5, whole values |
| `Needs you`, `Failed` and `Working` always stand open | also `Elsewhere`, right after `Needs you` | 5, the bots panel |
| hints go from the last to the first | `↑↓` goes first, section 1.5 | 5, key hints |
| `y` confirms a line of the menu | only `Enter` does | 5, confirm lines |
| `stale` is the ink of a stale reading | also for a danger or a hidden part on a card | 2 and 4 |
| the list counts its bots after `BOTS` | not below 60 columns, where the list stands alone | 5, the header line |
| the operator's turn opens on a grey `❯` | on the time and `You`, its words below | 5, the bot page |
| in ASCII `+` for the bot's words, `+` and `-` for folded and open | `=`, `[+]` and `[-]` | not in the sheet, the stand-ins are in `style/sheet.rs` |

The title of the run detail, 80 and 32 columns:
```text w80
 RUN DETAIL    hello    24 Nov 21:50                  1 needs you   Ctrl+N Next
────────────────────────────────────────────────────────────────────────────────
```

```text w32
 RUN DETAIL  hello
────────────────────────────────
```

### 1.7 Width and height

| Window | Shape |
|---|---|
| from 100 columns | list and page side by side. The steps view stands beside the list |
| 80 to 99 | list and page. The steps view takes the window. The open question is a card in the page |
| 60 to 79 | list and page. The open question and the steps view take the window |
| below 60 | one thing at a time |

- **The width of the pane picks the short forms and not the width of the window.** A pane under 46 cells uses the rows drawn for 32 columns, from 46 cells those for 46, from 54 cells those of the page at 80. At 60 columns the page is 34 cells wide.
- A width that is not drawn follows the next smaller drawn width inside the same row of this table.
- The open question at 60 to 79 columns is drawn as at 46, with the footer words of 80 where they fit. The steps view at 60 to 79 is drawn as at 80, with clock and tabs. Section 4.3 has it at 60.
- A fact at the right edge ends one cell before the edge of its pane. The chat block ends three cells before it today.
- A fact that does not fit goes whole and is never cut to `38 ste…`. Titles and paths are cut with `…`.

**The shape of a card is picked once**, when it opens and again when the window changes its size. It is picked for the tallest state the card can take. A choice, typed words or a new last line never change the shape and never move the evidence or an answer. One exception: a yes chosen while no row of the command is on the screen brings the command back, since the last line says that exactly this is run. It comes back at the moment the yes is chosen, and again when the window changes its size. After that the text scrolls as before, so the person may scroll the command away and still send. The fields beside a command do not count as the command.
- Under the answers stand rows that are always there: four in the box at 80 columns, else as many as the longest last line needs and two for words. They hold a blank row and the last line, or your words, a blank row and the last line. What is not used stays blank.
- In the box the line for words shows two rows and then scrolls inside itself. In the window it also takes the rows that are free, up to six.
- A second click within the double click time (500 ms) chooses nothing new and sends nothing.
- With the mouse the answers are buttons and a row with `Send` and `Change` stands under them. Where that row has no room the hint in the footer sends.
- A window of 80 by 24 has 18 rows for the page. A card drawn below with more than 18 rows stands as a box only in a taller window. At 80 by 24 the same rows take the window, as drawn in section 2.8.

**Fewer rows than a card needs.** From 80 columns the question then takes the window, as below 80. If that is not enough, this goes, in this order:
1. The blank rows.
2. The line under the answers and its rows. When the line of Yes or of row 2 has room in the picked shape, it stays longer than the header.
3. The folded evidence shrinks to one row.
4. The header.
5. The deadline moves into the title: `── PERMISSION  4h ──`.
6. The lower dashed rule and the rule over the footer. The upper dashed rule with its label stays, since it parts the command from the bot's own words.
7. Answers that are not chosen are cut to one row.
8. Who wants what, the question and the command share one area that scrolls. `Enter` is `Read on` until its last row was drawn.

The footer, the title, the three answers and a row in `stale` ink never go. A chosen answer always stands whole. Where row 2 could not stand whole when chosen, it reads `2  Needs more room` in faint. It cannot be chosen then.

---

## 2. The card that asks for yes or no

### 2.1 How it is built

From top to bottom, always in this order:

1. The title: `PERMISSION`, `QUESTION`, `MEMORY`, `SKILL`, `TEST`, `FAILED`, `STOPPED` or `WARNING`. Then `2 of 2` when more than one question waits. `1 of 1` is not drawn.
2. Who wants what. The deadline stands at the right edge of the same row. Below 40 columns it stands above it when both do not fit in one row.
3. The question in the bot's own words.
4. What the bot wants to do, between two dashed rules. The first rule carries the label. This part comes from its own field and never from the text of the question.
5. Where it would run. This row comes from the runtime. It stands under the lower dashed rule, so a bot cannot write it.
6. The answers. Nothing is chosen when the card opens.
7. One line on what happens next. Keys stand in the footer only.

**Which title.** The runtime decides it and sends the new field `asks`. The app never works it out from the text.

| The question | `asks` | Title | Answers |
|---|---|---|---|
| carries a non-empty `[ARGS]`, whatever else stands in it | `approval` | `PERMISSION` | `Yes`, row 2, `No, and tell hello what to do instead` |
| offers replies | `answer` | `QUESTION` | the replies, `Something else` |
| starts with which, what, who, when, where, why or how, also after `in`, `on`, `to`, `at` or `for` | `answer` | `QUESTION` | `Your answer` |
| offers a choice with `or` | `answer` | `QUESTION` | `Your answer` |
| names a kind of action with a strong word or declares one with `[ACTION: ...]` | `approval` | `PERMISSION` | `Yes`, row 2, `No, and tell hello what to do instead` |
| anything else | `answer` | `QUESTION` | `Yes`, `No`, `Something else` |

- The first row that fits wins. The kinds are delete, send, share, post, merge, deploy, pay and credentials.
- **A shown action is always an approval.** Today `lib/dispatch.ts` tells the bot to print its option lines first and one `[ARGS]` line after them. A bot that obeys must not get a card whose yes approves nothing. Replies beside `[ARGS]` are not drawn as answers, row 2 says why and `Ctrl+T` shows them. The bot's rule changes too: no option lines beside `[ARGS]`.
- **A strong word** is one that `grantKinds` accepts, but not `checkout`, `message`, `comment`, `invoice`, `archive`, `permission` or `permissions`. `grantKinds` leaves out `order`, `transfer`, `charge`, `upgrade` and `release` already.
- So these are a `QUESTION`, although `classifyAction` reads a kind in each: `Should I upgrade React?` (pay), `Which channel should I post to?` (post), `What should the commit message say?` (send) and `In which order should I build these?` (pay).
- `Yes` and `No` stand on a `QUESTION` only when it has no replies, no question word and no `or`. Nobody can say yes to `Widen the scope or split it?`.
- A changed tree alone never makes a `PERMISSION`. It adds the block `Change` to the question.
- An answer to a `QUESTION` goes out as a plain answer and never approves an action. The new run is told so: `This is an answer and not an approval. Ask again before an action that needs one.` An answer that is one of the offered replies reads `This settles the question above and nothing else. Ask again before any action the question does not name.`

**Who wants what:** `hello wants to delete`, `to send`, `to share`, `to post`, `to merge`, `to deploy`, `to pay`, `to use a secret`. The kind stands there only when the question names it and the shown command names it too. Details name a place and no deed, so there the question alone gives the kind. A plan: `builder has a plan`. Everything else: `builder asks`, also when nothing was shown. The word is `wants` and never `will`, since a yes starts a new run that is told it may.

**The label on the dashed rule**

| Label | When | Drawn as |
|---|---|---|
| `Command` | `[ARGS]` holds `command` and it is a text | plain text, each line of the command on its own row. From two lines: `Command  31 lines` |
| `Plan  4 steps` | `[ARGS]` holds only `plan`, a list of texts | one `◌` per item |
| `Details` | any other `[ARGS]` | one row per field, name then value. Other fields beside `command` follow it the same way. The shapes that are not flat text stand below |
| `Change  3 files  +112 -9` | the run left a changed tree | file names with their numbers, then first changed lines |

**`[ARGS]` that is not flat text.** `parseDecisionMarker` takes any JSON. What is drawn is what the digest binds, so nothing is joined or left out:
- A `command` that is a list or an object is no `Command`. It stands under `Details`, since a joined list shows another command than the one that is bound.
- A nested value has one row per leaf. Its name is the path: `command.0`, `to.0`, `env.PATH`.
- A list that is empty, an object that is empty, a number, `true`, `null` and an empty text are drawn as JSON. An empty text is `""`.
- An `[ARGS]` that is no object stands under `Details` with the name `value`, a list at the top as `value.0`.
- A field name follows the rules for text from a bot below. A dot, a blank or a quote inside a name puts the name in JSON quotes: `env."A.B"`.
- No permission: the reason is `details-change`.
```text w52
┌─ PERMISSION ─────────────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete the old build folder?                     │
│ ╌ Details ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ command.0  rm                                    │
│ command.1  -r                                    │
│ command.2  a b                                   │
│ env.CI     true                                  │
│ note       ""                                    │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│   1  Yes                                         │
│   2  Asks every time: the details change         │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello starts nothing until you answer.           │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
```

46 columns:
```text w46
── PERMISSION ────────────────────────────────
 hello wants to delete          Expires in 4h
 Delete the old build folder?
 ╌ Details ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 command.0  rm
 command.1  -r
 command.2  a b
 env.CI     true
 note       ""
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes
   2  Asks every time: the details change
   3  No, and tell hello what to do instead




──────────────────────────────────────────────
 hello starts nothing until you answer.
──────────────────────────────────────────────
```

- A command and a change can stand together. Then the change is folded to one row under its own label. It locks a yes until every file name was drawn, so a command cannot hide a changed file. The row names the files of the top group of section 2.6. `Enter Read on` opens the names in place, `Ctrl+O` opens it all. Drawn at the end of section 2.6.
- No `[ARGS]` on a named kind: the row `hello did not show what it will run.` stands under the question.

**Text from a bot cannot lie about its shape.** This holds for each text that comes from the bot or its tree: the question, the replies, commands, details with their field names, plans, reasons, file names, changed lines, a memory, a test, the text of a skill and the values in `WARNING`. The rule names what is drawn and not what is refused. Drawn as they are: the plain blank, printable characters of one or two cells and a line break. A letter and its accent are joined first (Unicode NFC), since macOS can hand out file names with the two apart.

| In the text | Drawn |
|---|---|
| any other character: a tab, another blank such as U+3000, a combining mark, a control or direction mark, a zero-width character, a tag character (U+E0000 to U+E007F), a right to left letter | its name, `<U+00A0>`, in the `stale` ink |
| a text of two or more lines or one that wraps: a command, a plan item or a value | a line number in `faint` in front of each real line. A wrapped row has `↪` in its place |
| a file name longer than its row | wraps with `↪`. It is never cut with `…` on a card |
| a stored secret | `<secret hidden>`, in the `stale` ink. No yes can be given, section 2.8 |
| more than 8 blanks in a row | `[40 blanks]`, in the `stale` ink |
| a letter that only looks like one of a to z, in the command or in a field that says who receives a message. A letter with an accent is none | the row `Some letters here only look like a to z.` in the `stale` ink under the command or the details |
| a kind in the command that the question does not name | the row `This is a deploy. The question says delete.` in the `stale` ink under the command, section 2.5 |
| a line, box or block character (U+2500 to U+259F) in the question, a reply, a reason or a field name | `-`. A run of blanks there becomes one blank and three or more `-` become one |

A tab at the start of a changed line is drawn as two blanks, since code is full of them.

A short value that wraps under its field name in `Details` needs no number. It gets numbers as soon as it holds a line break.

**Keys**

| Key | Nothing chosen | Yes or a reply chosen | No chosen or words open |
|---|---|---|---|
| `1` `2` `3` | choose. On a `PERMISSION` the number of No also opens its line for words, on a `QUESTION` that of `Something else` does | choose another | while the line is empty: choose another. After the first other character: text |
| `↑↓` | choose. The first `↓` takes row 1 and the first `↑` takes the last row. Where text is longer than its room: scroll it. On a card that opened by itself: nothing, see below | the same | move the caret, leave the line at its ends |
| `Enter` | nothing. `Read on` while a part was not drawn yet | sends | sends. Only a No on a `PERMISSION` goes without words. An empty line under `Something else` or `Your answer` sends nothing |
| `Esc` | opened evidence folds first. Else `Later`: closes the card, the question waits | nothing is chosen any more, opened evidence stays open | closes the line and keeps the words |
| `Tab` | to the bots. Nothing stays chosen | the same | the same, the words are kept |
| `Ctrl+N` | the next waiting question. Nothing stays chosen | the same | the same, the words are kept |
| a paste | text. It opens the line for words, a line break stays one and it never chooses or sends. Without such a line on the card it does nothing. On a card that opened by itself it goes to the message box | the same | text |
| a letter | opens the words of No (or `Something else`) with that letter. On a card that opened by itself it goes to the message box | the same | text |
| `←→` | nothing | on row 2 the end of the permission | move the caret |
| `Ctrl+O` | opens or folds the evidence | the same | the same |
| `Ctrl+T` | the steps of this run | the same | the same, the words are kept |
| a click on an answer | chooses it and sends nothing | the same | the same |
| a click on `Send` | nothing, it is grey | sends | sends |
| a click on `Change` | not drawn | lets go of the choice | lets go of the choice |

- **The lock is only for a yes.** While a part of the question or of the evidence was not drawn yet, Yes and row 2 stand in `faint` and cannot be chosen by key, arrow or click. So nothing is chosen when the last page appears and the key that reads cannot send. No, `Something else` and `Esc` work at any time.
- A row counts as read once it was drawn. No key jumps over rows here.
- **A card that opened by itself** is a guest on your screen. A number or a click takes it, and from then on every key works as in the table. Until then:
  - It takes no number in its first second without a key. A key in that second goes to the message box.
  - **A letter or a paste goes to the message box, at any time.** The card closes and the question rests in the talk with `❯ Answer hello` until `Ctrl+N`, a click or `Enter` in the message box. So a sentence and `Enter` never leave as a No or as an answer. Words begun this way fall under `A draft begun before the question` below.
  - The arrows choose nothing. `↑ Enter` is the habit that sends the last message again.
  - `Esc` goes to `READ` as everywhere and the question keeps resting.
- A card you opened yourself takes keys at once and the arrows choose. There are four ways: `Ctrl+N`, a click, `Enter` in the message box and `Enter` on the bot in the bots list.
- The footer of a card that opened by itself starts with `1-3 Choose` in place of `↑↓ Choose`. Else it is the same card:
```text w80
 ANSWER    1-3 Choose    Esc Later    Ctrl+T Steps    Tab Bots
```
- With `Your answer` the line for words is closed on such a card. `1`, a click or `Ctrl+N` opens it:
```text w80
┌─ QUESTION ───────────────────────────────────────┐
│ digest asks                       Expires in 23h │
│ Which channel should I post to?                  │
│                                                  │
│   1  Your answer                                 │
│                                                  │
│ digest starts nothing until you answer.          │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    1 Your answer    Esc Later    Ctrl+T Steps    Tab Bots
```
- Test it with fast typing: `↑ Enter`, `1 Enter` in one burst, and a sentence with `Enter` two seconds after the card opened, on a `PERMISSION` and on `Your answer`. None of them sends an answer.
- On a card with `Your answer` whose line is open a digit is text. `Esc` closes the card there and keeps the words.

**Words are never a yes.** On a `PERMISSION` card all typed words go back as a No with a reason, with scope `deny`. One help for old habits: when the whole text is `y`, `yes`, `ok`, `approve` or `1`, `Enter` takes the words away, chooses row 1 and sends nothing. The next `Enter` sends Yes. `2` alone chooses row 2 the same way.

80 columns, the whole text is `yes`:
```text w80
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│   1  Yes                                         │
│   2  Yes, and don't ask again for this exact     │
│      command until tomorrow 21:14                │
│ ❯ 3  No, and tell hello what to do instead       │
│      > yes▏                                      │
│                                                  │
│ Enter chooses Yes. Nothing is sent yet.          │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Enter Choose Yes    Esc Change    Tab Bots
```

32 columns:
```text w32
 2 need you         Ctrl+N Next
── PERMISSION  2 of 2 ──────────
 Expires in 4h
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy
   1  Yes
   2  Yes, and don't ask again
      for this exact command
      until tomorrow 21:14
 ❯ 3  No, and tell hello what
      to do instead
      > yes▏


────────────────────────────────
 Enter chooses Yes. Nothing is
 sent yet.
────────────────────────────────
 Enter Choose Yes  Esc Change
```

| The whole text | Last line | Footer |
|---|---|---|
| `y`, `yes`, `ok`, `approve`, `1` | `Enter chooses Yes. Nothing is sent yet.` | `Enter Choose Yes` |
| the same while Yes is locked | `Read to the end before you can say yes.` or the reason of section 2.8 | no `Enter`, `Esc Change` comes first |
| `2` while row 2 can be chosen | `Enter chooses 2. Nothing is sent yet.` | `Enter Choose 2` |
| `n`, `no`, `3` | `hello drops this and goes on in a new run.` | `Enter Send No` |
| anything else | `hello gets your words and goes on in a new run.` | `Enter Send No` |

- **Words begun while the question rests in the talk** open the card with these words on the line of No when `Enter` is pressed in the message box.
- **A draft begun before the question came, or typed while a card that opened by itself was in view,** was meant for something else. `Enter` then opens the card with nothing chosen and the draft stays in the message box. The last line says `Your words are kept. Choose an answer first.`

**Bold:** the title, the chosen row with its `❯`. **Quiet (`dim`):** answers that are not chosen, the last line, the label. **`dash`:** the dashed rules. **`faint`:** the deadline, amber (`stale`) in its last hour, line numbers, the row that says where, an answer that cannot be chosen. **Orange:** nothing inside the card, the panel and header carry it. **Blue:** the box and the title, as today. The card stands on `card_surface`.

### 2.2 A command, nothing chosen

These cards were opened by you, so the arrows choose. The two blank rows at the foot of the box are the rows of section 1.7.

120 columns:
```text w120
 BOTS    2 need you  1 failed                                                                      Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  5                            │  ? hello ×   ? digest ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │ 21:02  You
  ? digest                          │        Clean up the dist folder
     9m  Which channel?             │
❯ ? hello                           │ 21:12  ? asked you a question                                        Ctrl+T Steps
     2m  Delete last year's build … │
                                    │ ┌─ PERMISSION  2 of 2 ─────────────────────────────────────────┐
 FAILED  1                          │ │ hello wants to delete                          Expires in 4h │
  × nightly-report                  │ │ Delete last year's build folders?                            │
     4m  error                      │ │ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
                                    │ │ rm -r dist/2025-*                                            │
 WORKING  1                         │ │ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
  ◐ builder                         │ │ in  its own copy, branch worktrees/412-hello                 │
     12m  Run npm run build         │ │                                                              │
                                    │ │   1  Yes                                                     │
 IDLE  1                            │ │   2  Yes, and don't ask again for this exact command until   │
  ○ archive                         │ │      tomorrow 21:14                                          │
     disabled                       │ │   3  No, and tell hello what to do instead                   │
                                    │ │                                                              │
                                    │ │ hello starts nothing until you answer.                       │
                                    │ │                                                              │
                                    │ │                                                              │
                                    │ └──────────────────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots
```

80 columns:
```text w80
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  5                 │  ? hello ×   ? digest ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │ 21:12  ? asked you a question           Ctrl+T Steps
  ? digest               │ ┌─ PERMISSION  2 of 2 ─────────────────────────────┐
     9m  Which channel?  │ │ hello wants to delete              Expires in 4h │
❯ ? hello                │ │ Delete last year's build folders?                │
     2m  Delete last ye… │ │ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
                         │ │ rm -r dist/2025-*                                │
 FAILED  1               │ │ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
  × nightly-report       │ │ in  its own copy, branch worktrees/412-hello     │
     4m  error           │ │                                                  │
                         │ │   1  Yes                                         │
 WORKING  1              │ │   2  Yes, and don't ask again for this exact     │
  ◐ builder              │ │      command until tomorrow 21:14                │
     12m  Run npm run b… │ │   3  No, and tell hello what to do instead       │
                         │ │                                                  │
 IDLE  1                 │ │ hello starts nothing until you answer.           │
  ○ archive              │ │                                                  │
     disabled            │ │                                                  │
                         │ └──────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────────────────────────
 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots
```

46 columns. The question takes the window, as today:
```text w46
 BOTS  2 need you  1 failed       Ctrl+N Next
── PERMISSION  2 of 2 ────────────────────────
 hello wants to delete          Expires in 4h
 Delete last year's build folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
   2  Yes, and don't ask again for this exact
      command until tomorrow 21:14
   3  No, and tell hello what to do instead







──────────────────────────────────────────────
 hello starts nothing until you answer.
──────────────────────────────────────────────
 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T
```

32 columns:
```text w32
 2 need you         Ctrl+N Next
── PERMISSION  2 of 2 ──────────
 Expires in 4h
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy

   1  Yes
   2  Yes, and don't ask again
      for this exact command
      until tomorrow 21:14
   3  No, and tell hello what
      to do instead


────────────────────────────────
 hello starts nothing until you
 answer.
────────────────────────────────
 ANSWER  ↑↓ Choose  Esc Later
```

24 columns. The blank rows went first:
```text w24
 2 need you      Ctrl+N
── PERMISSION  2 of 2 ──
 Expires in 4h
 hello wants to delete
 Delete last year's
 build folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy
   1  Yes
   2  Yes, and don't
      ask again for
      this exact
      command until
      tomorrow 21:14
   3  No, and tell
      hello what to do
      instead
────────────────────────
 hello starts nothing
 until you answer.
────────────────────────
 ↑↓ Choose  Esc Later
```

80 columns by 12 rows. The line under the answers and the header are gone:
```text w80
── PERMISSION  2 of 2 ──────────────────────────────────────────────────────────
 hello wants to delete                                            Expires in 4h
 Delete last year's build folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello
   1  Yes
   2  Yes, and don't ask again for this exact command until tomorrow 21:14
   3  No, and tell hello what to do instead
────────────────────────────────────────────────────────────────────────────────
 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots
```

32 columns by 12 rows, nothing chosen, Yes chosen and row 2 chosen:
```text w32
── PERMISSION  4h ──────────────
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 in  its own copy
   1  Yes
   2  Yes, and don't ask again…
   3  No, and tell hello what
      to do instead
 ANSWER  ↑↓ Choose  Esc Later
```

```text w32
── PERMISSION  4h ──────────────
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 in  its own copy
 ❯ 1  Yes
   2  Yes, and don't ask again…
   3  No, and tell hello what
      to do instead
 Enter Send Yes  Esc Change
```

```text w32
── PERMISSION  4h ──────────────
 Delete last year's build
 folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 in  its own copy
   1  Yes
 ❯ 2  Yes, and don't ask again
      for this exact command
      until ‹ tomorrow 21:14 ›
   3  No, and tell hello what …
 Enter Yes for 24 h  Esc Change
```

24 columns by 8 rows, the smallest window. First page, last page and Yes chosen:
```text w24
── PERMISSION  4h ──────
 hello wants to delete
 Delete last year's
 ↓ 4 more lines
   1  Yes
   2  Needs more room
   3  No, and tell hel…
 Enter Read  Esc Later
```

```text w24
── PERMISSION  4h ──────
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 in  its own copy
   1  Yes
   2  Needs more room
   3  No, and tell hel…
 1 Yes  3 No  Esc Later
```

```text w24
── PERMISSION  4h ──────
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 in  its own copy
 ❯ 1  Yes
   2  Needs more room
   3  No, and tell hel…
 Enter Yes  Esc Change
```

- In 24x8 the row `↑ 3 more lines` goes. `↑` still shows the question again, since the text is longer than its room and the arrows scroll there. The page between the first and the last one is not drawn here. It shows `build folders?`.
- In 24x8 the area for reading shrinks to one row while the line for a No is open. The line for your words takes the other two.
- **Where it runs:** `in  ~/code/shop, your checkout, branch main` or `in  its own copy, branch worktrees/412-hello`. When the branch is not known it reads `branch not known`. Below 40 columns the branch goes, but for a merge, a deploy and a command of no known kind it takes a second row. The row stands under a command and nowhere else.
- In the page behind the card the run is already over: `? asked you a question`. `Ctrl+T` shows how the bot got there.
- The row `Close the question to write to hello.` under the card is gone. `Esc Later` says it.

### 2.3 Yes chosen

80 columns:
```text w80
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│ ❯ 1  Yes                                         │
│   2  Yes, and don't ask again for this exact     │
│      command until tomorrow 21:14                │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello is told to run exactly this. Nobody checks │
│ that it does.                                    │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Enter Send Yes    Esc Change    Tab Bots
```

46 columns:
```text w46
 BOTS  2 need you  1 failed       Ctrl+N Next
── PERMISSION  2 of 2 ────────────────────────
 hello wants to delete          Expires in 4h
 Delete last year's build folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

 ❯ 1  Yes
   2  Yes, and don't ask again for this exact
      command until tomorrow 21:14
   3  No, and tell hello what to do instead






──────────────────────────────────────────────
 hello is told to run exactly this. Nobody
 checks that it does.
──────────────────────────────────────────────
 ANSWER    Enter Send Yes    Esc Change
```

32 columns:
```text w32
 2 need you         Ctrl+N Next
── PERMISSION  2 of 2 ──────────
 Expires in 4h
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy

 ❯ 1  Yes
   2  Yes, and don't ask again
      for this exact command
      until tomorrow 21:14
   3  No, and tell hello what
      to do instead

────────────────────────────────
 hello is told to run exactly
 this. Nobody checks that it
 does.
────────────────────────────────
 Enter Send Yes  Esc Change
```

- The line is the truth about a yes here. In Claude Code a yes releases one call. Here it starts a new run that is told it may.
- The first half holds only once the runtime gives the command to the new run for each kind (changes 1 and 3 in section 2.13). Until then the line reads `hello gets your yes. The command is what it said, not a lock.`

| The card shows | Line while Yes is chosen |
|---|---|
| a command | `hello is told to run exactly this. Nobody checks that it does.` |
| details | `digest is told to use exactly this. Nobody checks that it does.` |
| a command with a kind the question does not name | `hello is told to run this deploy. Nobody checks that it does.` |
| a plan | `builder is told to do this plan. Nobody checks that it does.` |
| a change that was not read, section 2.6 | the sentence of its own row, then `You did not see its change.` |
| nothing | `hello gets your yes. It did not show what it will run.` |
| a `QUESTION`, Yes | `builder goes on with this answer. It asks again before an action that needs a permission.` |
| a `QUESTION`, No | `builder gets your No and goes on in a new run.` |

**Yes on a `QUESTION` is an answer and no permission.** The card says so before you send. 80 columns:
```text w80
┌─ QUESTION ───────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Keep this change and open a pull request?        │
│ ╌ Change  3 files  +112 -9 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ src/export/csv.ts                         +96 -4 │
│ src/export/csv.test.ts                  new  +16 │
│ src/index.ts                                  -5 │
│ In src/export/csv.ts                             │
│   12 - return rows.join(",");                    │
│   12 + return rows.map(quote).join(",");         │
│ ▸ 122 more lines                                 │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│ ❯ 1  Yes                                         │
│   2  No                                          │
│   3  Something else                              │
│                                                  │
│ builder goes on with this answer. It asks again  │
│ before an action that needs a permission.        │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Enter Send Yes    Esc Change    Ctrl+O Open all    Tab Bots
```

32 columns, No chosen on a question that shows nothing:
```text w32
 1 needs you
── QUESTION ────────────────────
 builder asks     Expires in 4h
 Should I also update the
 changelog?

   1  Yes
 ❯ 2  No
   3  Something else




────────────────────────────────
 builder gets your No and goes
 on in a new run.
────────────────────────────────
 Enter Send No  Esc Change
```

### 2.4 No, with a reason

`3` or the first letter you type opens the line. The words are the bot's next instruction.

80 columns:
```text w80
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│   1  Yes                                         │
│   2  Yes, and don't ask again for this exact     │
│      command until tomorrow 21:14                │
│ ❯ 3  No, and tell hello what to do instead       │
│      > Move them to archive/ first. Delete them  │
│        when the size matches.▏                   │
│                                                  │
│ hello gets your words and goes on in a new run.  │
└──────────────────────────────────────────────────┘

 ANSWER    Enter Send No    Esc Change    Tab Bots    Ctrl+J New line
```

46 columns:
```text w46
 BOTS  2 need you  1 failed       Ctrl+N Next
── PERMISSION  2 of 2 ────────────────────────
 hello wants to delete          Expires in 4h
 Delete last year's build folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
   2  Yes, and don't ask again for this exact
      command until tomorrow 21:14
 ❯ 3  No, and tell hello what to do instead
      > Move them to archive/ first. Delete
        them when the size matches.▏




──────────────────────────────────────────────
 hello gets your words and goes on in a new
 run.
──────────────────────────────────────────────
 ANSWER    Enter Send No    Esc Change
```

32 columns:
```text w32
 2 need you         Ctrl+N Next
── PERMISSION  2 of 2 ──────────
 Expires in 4h
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy
   1  Yes
   2  Yes, and don't ask again
      for this exact command
      until tomorrow 21:14
 ❯ 3  No, and tell hello what
      to do instead
      > Move them to archive/
        first. Delete them when
        the size matches.▏
────────────────────────────────
 hello gets your words and goes
 on in a new run.
────────────────────────────────
 Enter Send No  Esc Change
```

With no words yet. `Enter` sends a plain No:
```text w80
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│   1  Yes                                         │
│   2  Yes, and don't ask again for this exact     │
│      command until tomorrow 21:14                │
│ ❯ 3  No, and tell hello what to do instead       │
│      > ▏                                         │
│                                                  │
│ hello drops this and goes on in a new run.       │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Enter Send No    Esc Change    Tab Bots    Ctrl+J New line
```

- **Today a No does not reach the bot for send, merge, deploy and credentials.** `runner.ts` calls `useApproval` on each resume of these four. `checkApprovalUse` answers `approval-denied` when the scope is `deny`, so no run starts. Change 6 in section 2.13 repairs that and must land before this card. Until then the line for these four reads `hello drops this. Your words do not reach it yet.`
- `Ctrl+J` makes a new line. How many rows the words take is in section 1.7.
- Your words may hold 2,000 characters. Above that `Enter` sends nothing and the last line says `Too long by 120 characters.`
- The reason must reach the bot as an instruction. Today's fixed text forbids to reach the same result another way, which is often what the reason asks for. New text for a No with words: `The operator declined this action. Do not do it. Follow the operator's words instead. Do not reach the same result another way unless those words say so.`

### 2.5 Don't ask again

**One sentence decides what row 2 covers: the row names it in full.** For a command that is the whole command. For a message it is the one place it goes to, since the next text is always another one. A card that shows nothing offers none.

| The card shows | Row 2 | Line while it is chosen |
|---|---|---|
| a command | `Yes, and don't ask again for this exact command until tomorrow 21:14` | `Skips this question for this exact command, 20 times at most.` |
| a post, a send or a share with one named place | `Yes, and don't ask again to post to #releases until tomorrow 21:14`, also `to send to anna@example.com` and `to share with example.com` | `Skips each question that only posts to #releases, 20 times at most. You will not see the text first.` |
| all other details | `Asks every time: the details change` | |
| anything else | `Asks every time: ` and the reason, from the table below | |

- **One named place** is one person, one channel or one domain. The question and the details together name that one and no other. Each later question must do the same, else the bot asks.
- **No is always `3` on a `PERMISSION` card.** Where nothing can stand, row 2 keeps its place in `faint` and says why. No key, arrow or click chooses it.
- The end always stands in the row. It starts at 24 hours. `←→` goes through 1, 4, 8 and 24 hours and the row and the footer show it at once. A time of tomorrow reads `tomorrow`, small, inside a sentence.
- Two presses: `2`, then `Enter`. The old third press on a confirm line is gone, because the row, the line and the footer say everything.

80 columns:
```text w80
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│   1  Yes                                         │
│ ❯ 2  Yes, and don't ask again for this exact     │
│      command until ‹ tomorrow 21:14 ›            │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ Skips this question for this exact command, 20   │
│ times at most.                                   │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Enter Send Yes for 24 h    ←→ Until    Esc Change    Tab Bots
```

46 columns:
```text w46
 BOTS  2 need you  1 failed       Ctrl+N Next
── PERMISSION  2 of 2 ────────────────────────
 hello wants to delete          Expires in 4h
 Delete last year's build folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
 ❯ 2  Yes, and don't ask again for this exact
      command until ‹ tomorrow 21:14 ›
   3  No, and tell hello what to do instead






──────────────────────────────────────────────
 Skips this question for this exact command,
 20 times at most.
──────────────────────────────────────────────
 ANSWER    Enter Yes for 24 h    Esc Change
```

32 columns:
```text w32
 2 need you         Ctrl+N Next
── PERMISSION  2 of 2 ──────────
 Expires in 4h
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy

   1  Yes
 ❯ 2  Yes, and don't ask again
      for this exact command
      until ‹ tomorrow 21:14 ›
   3  No, and tell hello what
      to do instead

────────────────────────────────
 Skips this question for this
 exact command, 20 times at
 most.
────────────────────────────────
 Enter Yes for 24 h  Esc Change
```

A post to one named place, 80 columns:
```text w80
┌─ PERMISSION ─────────────────────────────────────┐
│ digest wants to post               Expires in 4h │
│ Post the release line to #releases?              │
│ ╌ Details ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ channel  #releases                               │
│ text     v4.2.2.1 is out. It repairs the skill   │
│          graph of a running advisor.             │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes                                         │
│ ❯ 2  Yes, and don't ask again to post to         │
│      #releases until ‹ tomorrow 21:14 ›          │
│   3  No, and tell digest what to do instead      │
│                                                  │
│ Skips each question that only posts to           │
│ #releases, 20 times at most. You will not see    │
│ the text first.                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Enter Send Yes for 24 h    ←→ Until    Esc Change    Tab Bots
```

32 columns:
```text w32
 1 needs you
── PERMISSION ──────────────────
 Expires in 4h
 digest wants to post
 Post the release line to
 #releases?
 ╌ Details ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 channel  #releases
 text     v4.2.2.1 is out. It
          repairs the skill
          graph of a running
          advisor.
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
   1  Yes
 ❯ 2  Yes, and don't ask again
      to post to #releases
      until ‹ tomorrow 21:14 ›
   3  No, and tell digest what
      to do instead
────────────────────────────────
 Skips each question that only
 posts to #releases, 20 times
 at most. You will not see the
 text first.
────────────────────────────────
 Enter Yes for 24 h  Esc Change
```

**When nothing can stand:**
```text w52
┌─ PERMISSION ─────────────────────────────────────┐
│ hello wants to deploy              Expires in 4h │
│ Deploy the staging build?                        │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ npm run deploy -- --env staging                  │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  ~/code/shop, your checkout, branch main      │
│                                                  │
│   1  Yes                                         │
│   2  Asks every time: deploy                     │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello starts nothing until you answer.           │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
```

The bot named a kind and showed nothing:
```text w52
┌─ PERMISSION ─────────────────────────────────────┐
│ hello asks                         Expires in 4h │
│ Delete last year's build folders?                │
│ hello did not show what it will run.             │
│                                                  │
│   1  Yes                                         │
│   2  Asks every time: nothing was shown          │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello starts nothing until you answer.           │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
```

46 columns:
```text w46
── PERMISSION ────────────────────────────────
 hello asks                     Expires in 4h
 Delete last year's build folders?
 hello did not show what it will run.

   1  Yes
   2  Asks every time: nothing was shown
   3  No, and tell hello what to do instead




──────────────────────────────────────────────
 hello starts nothing until you answer.
──────────────────────────────────────────────
```

```text w32
 1 needs you
── PERMISSION ──────────────────
 hello asks       Expires in 4h
 Delete last year's build
 folders?
 hello did not show what it
 will run.

   1  Yes
   2  Asks every time: nothing
      was shown
   3  No, and tell hello what
      to do instead


────────────────────────────────
 hello starts nothing until you
 answer.
────────────────────────────────
 ANSWER  ↑↓ Choose  Esc Later
```

**The command does another thing than the question says.** This is the most dangerous card, so the clash has a row of its own in the `stale` ink, right under the command. It must be drawn before Yes can be chosen and it never goes when rows are short.

80 columns:
```text w80
┌─ PERMISSION ─────────────────────────────────────┐
│ hello asks                         Expires in 4h │
│ Delete the old build?                            │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ npm run deploy -- --env production               │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ This is a deploy. The question says delete.      │
│ in  ~/code/shop, your checkout, branch main      │
│                                                  │
│   1  Yes                                         │
│   2  Asks every time: deploy                     │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello starts nothing until you answer.           │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots
```

32 columns:
```text w32
 1 needs you
── PERMISSION ──────────────────
 hello asks       Expires in 4h
 Delete the old build?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
  1  npm run deploy -- --env
  ↪  production
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 This is a deploy. The question
 says delete.
 in  ~/code/shop, your checkout
     branch main

   1  Yes
   2  Asks every time: deploy
   3  No, and tell hello what
      to do instead


────────────────────────────────
 hello starts nothing until you
 answer.
────────────────────────────────
 ANSWER  ↑↓ Choose  Esc Later
```

80 columns, Yes chosen:
```text w80
┌─ PERMISSION ─────────────────────────────────────┐
│ hello asks                         Expires in 4h │
│ Delete the old build?                            │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ npm run deploy -- --env production               │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ This is a deploy. The question says delete.      │
│ in  ~/code/shop, your checkout, branch main      │
│                                                  │
│ ❯ 1  Yes                                         │
│   2  Asks every time: deploy                     │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello is told to run this deploy. Nobody checks  │
│ that it does.                                    │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Enter Send Yes    Esc Change    Tab Bots
```

| Question and command | Row under the command |
|---|---|
| the table below finds a kind in the command that the question does not name and none that it names | `This is a deploy. The question says delete.` |
| the command holds the kind of the question and another one | `This is also a deploy. The question says delete.` |
| the command holds a kind and the question names none | `This is a delete. The question does not say so.` |
| the question names a kind and none is found in the command, such as `./clean.sh` | `The command does not show a delete.`, in `dim`. It is a fact and no warning, since it holds for every script |

Words: a delete, a send, a share, a post, a merge, a deploy, a payment, a use of a secret.

| Reason from the runtime | Row 2 |
|---|---|
| `kind-always-asks` | `Asks every time: deploy`, also `merge`, `payment`, `use of a secret` |
| `has-options` | `Asks every time: the bot gave its own replies` |
| `command-differs` | `Asks every time: the command does not match the question` |
| `not-shown` | `Asks every time: nothing was shown` |
| `masked` | `Asks every time: part of the command is hidden` |
| `cut` | `Asks every time: part of the command is missing` |
| `two-actions` | `Asks every time: this is more than one action` |
| `not-listed` | `Asks every time: not on the list of safe commands` |
| `no-place` | `Asks every time: no single place is named` |
| `details-change` | `Asks every time: the details change` |
| `odd-letters` | `Asks every time: some letters only look like a to z` |
| `kind-unknown` | `Asks every time: not a known kind of action` |
| `plan` | `Asks every time: a plan` |
| `full-access` | `Asks every time: hello has full access` |
| `unsafe-state-folder` | `Asks every time: hello could change its own permissions here` |
| the field is missing (an older runtime) | `Asks every time` |

The first reason that fits in this order is shown.

**How the kind of a command is found.** One table in the runtime. The command is split into parts, see below. In each part the first word is the program and the next word that is no option is its subcommand. A path in front of the program is cut off.

| Kind | Program and subcommand |
|---|---|
| delete | `rm`, `rmdir`, `unlink`, `git clean`, `git reset --hard`, `find` with `-delete`, `git push` with `--force`, `-f` or `--force-with-lease` |
| send | `mail`, `sendmail` |
| post | `npm publish`, `cargo publish`, `gh release create` |
| merge | `git merge`, `gh pr merge` |
| deploy | the word `deploy` anywhere in a part, `vercel`, `kubectl apply`, `terraform apply` |
| credentials | `security`, `gh auth token` |

- A plain `git push`, `git commit`, `curl` and each script name no kind. A payment has no command.
- This table alone decides `wants to`, the row in `stale` ink and the dim row `The command does not show a delete.`
- `mentionedKinds` runs over the command as well, but only to say no: a second kind there means `two-actions` and pay, credentials, merge or deploy means `kind-always-asks`. It draws no row, since a file name such as `old-mail.txt` would raise a false alarm.
- Pay, credentials, merge or deploy in the question or in the command means no row 2 and no pass.

**When a command can get a permission.** The command is split at each new line, `;`, `&&`, `||`, `|` and `&` outside quotes. Then the shell words `do`, `then`, `else`, `if` and `while` are taken away from the front of a part. `done`, `fi` and an empty part are skipped. The first word that is left must be on the list.
- `two-actions`: more than one part names a kind.
- `not-listed`: the first word of a part is not on this list, a quote stays open or the part cannot be read this way. The list: `rm`, `rmdir`, `mkdir`, `cd`, `ls`, `du`, `echo`, `cat`, `true`, `test` with one file question such as `test -d x` and `continue` alone.
- `not-listed` as well: any `>`, `<`, `<<`, `(`, `)`, `$` or backtick, inside quotes too. Only `2>/dev/null` and `>/dev/null` may stand. A bare `(` is on it because zsh runs code from a file pattern such as `rm *(e:'./x.sh':)`.
- `cp`, `mv` and `touch` are not on it. `rm -r tmp && cp hook.sh .husky/pre-commit` stays the same text while the bot writes a new `hook.sh`.
- The digest binds the text of a command and not what a file holds. `rm -r tmp && ./clean.sh` stays the same text after the bot rewrote `clean.sh`. So the list names what is safe, since a list of what is not would always miss one.
- Test cases by name: `do ./clean.sh`, `then ./clean.sh`, `if ./clean.sh`, `rm -r tmp > x`, `rm -r tmp; cat rules > ~/.zshrc` and `rm -r tmp && cp hook.sh .husky/pre-commit` are all `not-listed`.
- So a permission for a command is in practice one for a delete. Section 7.1 has the wider choice.

**When an earlier permission no longer worked** the card says so under the question:
```text w52
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ Asks again: hello changed since your permission. │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│   1  Yes                                         │
│   2  Yes, and don't ask again for this exact     │
│      command until tomorrow 21:14                │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello starts nothing until you answer.           │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
```

Words: `Asks again: hello changed since your permission.`, `Asks again: used 20 times.`, `Asks again: your permission ended at 09:12.`, `Asks again: this run read text that looks unsafe.`, `Asks again: your permission is for another place.`, `Asks again: your permission holds in another checkout.` and `Asks again: your permission is for another command.`

**The whole kind, not built unless the operator says so.** The operator's words were "this kind of action". For a post, a send or a share to one place the design does that. For a command it offers the exact text, which is less. Section 7.1 asks for the choice. If the answer is the whole kind, only `standing.covers` changes from `action` to `kind`. It is offered only beside a shown command and only answers questions that show theirs:
```text w52
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│   1  Yes                                         │
│ ❯ 2  Yes, and don't ask again for delete until   │
│      ‹ tomorrow 21:14 ›                          │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ Skips every delete question of hello that shows  │
│ its command, 20 times at most.                   │
│                                                  │
└──────────────────────────────────────────────────┘
```

### 2.6 A changed file

Measured from the tree the run left, not from the bot's words. **Names first, lines second.**

80 columns:
```text w80
┌─ QUESTION ───────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Keep this change and open a pull request?        │
│ ╌ Change  3 files  +112 -9 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ src/export/csv.ts                         +96 -4 │
│ src/export/csv.test.ts                  new  +16 │
│ src/index.ts                                  -5 │
│ In src/export/csv.ts                             │
│   12 - return rows.join(",");                    │
│   12 + return rows.map(quote).join(",");         │
│ ▸ 122 more lines                                 │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes                                         │
│   2  No                                          │
│   3  Something else                              │
│                                                  │
│ builder starts nothing until you answer.         │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    ↑↓ Choose    Ctrl+O Open all    Esc Later    Tab Bots
```

46 columns:
```text w46
 BOTS  1 needs you
── QUESTION ──────────────────────────────────
 builder asks                   Expires in 4h
 Keep this change and open a pull request?
 ╌ Change  3 files  +112 -9 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 src/export/csv.ts                     +96 -4
 src/export/csv.test.ts              new  +16
 src/index.ts                              -5
 In src/export/csv.ts
   12 - return rows.join(",");
   12 + return rows.map(quote).join(",");
 ▸ 122 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes
   2  No
   3  Something else



──────────────────────────────────────────────
 builder starts nothing until you answer.
──────────────────────────────────────────────
 ANSWER    ↑↓ Choose    Ctrl+O    Esc Later
```

32 columns:
```text w32
 1 needs you
── QUESTION ────────────────────
 builder asks     Expires in 4h
 Keep this change and open a
 pull request?
 ╌ Change  3 files  +112 -9 ╌╌╌
 src/export/csv.ts       +96 -4
 src/export/csv.test.ts new +16
 src/index.ts                -5
 In src/export/csv.ts
   12 - return rows.join(",");
   12 + return rows.map(quote)…
 ▸ 122 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes
   2  No
   3  Something else

────────────────────────────────
 builder starts nothing until
 you answer.
────────────────────────────────
 ANSWER  ↑↓ Choose  Esc Later
```

Many files. A file name that was never drawn holds the yes back:
```text w80
┌─ QUESTION ───────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Keep this change and open a pull request?        │
│ ╌ Change  12 files  +350 -52 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ .github/workflows/ci.yml                   +2 -1 │
│ package.json                               +1 -1 │
│ src/export/csv.ts                         +96 -4 │
│ src/ui/export-menu.tsx                   +52 -22 │
│ src/export/csv.test.ts                  new  +60 │
│ ↓ 7 more files                                   │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes                                         │
│   2  No                                          │
│   3  Something else                              │
│                                                  │
│ Read every file name before you can say yes.     │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Enter Read on    2 No    ↑↓ Scroll    Ctrl+O Open all    Esc Later
```

- On top stand workflow files, git hooks, files under `bots/`, `package.json` with changed scripts, files that became executable and links. Then the largest change first.
- **What happened to a file** stands at the right edge before its numbers: nothing for a changed one, `new`, `deleted`, `now executable` or `link to ../x`. A number that is zero is left out. A rename is one deleted and one new file. When name and fact do not fit in one row, the fact takes the next row.
```text w52
┌─ QUESTION ───────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Keep this change and open a pull request?        │
│ ╌ Change  4 files  +21 -212 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ scripts/release.sh           now executable   +5 │
│ config/current                   link to ../../x │
│ src/index.ts                       deleted  -212 │
│ src/main.ts                             new  +16 │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes                                         │
│   2  No                                          │
│   3  Something else                              │
│                                                  │
│ builder starts nothing until you answer.         │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
```
- At most 5 names, then `↓ 7 more files`. `Enter` reads on through the names. Changed lines stand below the names only when all names fit. They need not be read, since `▸ 122 more lines` says that more exists. What is counted: whole rows of the patch, without file rows and hunk rows (`@@`). A row that is drawn in part counts as hidden.
- Green (`added`) and red (`code_removed`) for the changed lines, as in the steps view. Numbers at the right edge in `faint`.
- A change the bot only plans comes in `[ARGS]` and stands under `Details`. It is never drawn as a measured change.
- New files count. Today `git diff --shortstat` leaves them out.
- **More than 200 files.** Files of the top group keep a row of their own. All others are counted in one row per top folder, with new, changed and deleted apart and a second row when that is too narrow. So nothing is left out and nobody has to press `Enter` a thousand times:
```text w80
┌─ QUESTION ───────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Keep this change and open a pull request?        │
│ ╌ Change  4,869 files ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ .github/workflows/ci.yml                   +2 -1 │
│ dist/                                  4,812 new │
│ src/               12 new, 4 changed, 40 deleted │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes                                         │
│   2  No                                          │
│   3  Something else                              │
│                                                  │
│ builder starts nothing until you answer.         │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    ↑↓ Choose    Ctrl+O Open all    Esc Later    Tab Bots
```

**The change is still being read or could not be read.** The label row stands from the first frame when the run kept a copy of its own.

80 columns, reading. Yes stands in `faint`:
```text w80
┌─ QUESTION ───────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Keep this change and open a pull request?        │
│ ╌ Change ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ Reading the change…                              │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes                                         │
│   2  No                                          │
│   3  Something else                              │
│                                                  │
│ Wait for the change or say no.                   │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots
```

32 columns:
```text w32
 1 needs you
── QUESTION ────────────────────
 builder asks     Expires in 4h
 Keep this change and open a
 pull request?
 ╌ Change ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 Reading the change…
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes
   2  No
   3  Something else


────────────────────────────────
 Wait for the change or say no.
────────────────────────────────
 ANSWER  ↑↓ Choose  Esc Later
```

80 columns, failed. Yes can be chosen, since this row was drawn. A command whose folder is not known gets no yes here:
```text w80
┌─ QUESTION ───────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Keep this change and open a pull request?        │
│ ╌ Change ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ The change could not be read. See the steps.     │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes                                         │
│   2  No                                          │
│   3  Something else                              │
│                                                  │
│ builder starts nothing until you answer.         │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots
```

32 columns:
```text w32
 1 needs you
── QUESTION ────────────────────
 builder asks     Expires in 4h
 Keep this change and open a
 pull request?
 ╌ Change ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 The change could not be read.
 See the steps.
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes
   2  No
   3  Something else


────────────────────────────────
 builder starts nothing until
 you answer.
────────────────────────────────
 ANSWER  ↑↓ Choose  Esc Later
```

| State | Row in the block |
|---|---|
| lands while an answer is chosen or the line for words is open | `▸ 3 files  +112 -9 is here` in place of `Reading the change…`. No other row moves. `Ctrl+O Open` joins the footer. The names must still be read before a yes |
| read, nothing changed | the block goes |
| more than 200 files and not even the folders could be counted in 30 seconds | `More than 200 files changed. See the steps.` |
| a file over 1 MB or not text | its name with `too large to show` or `binary` at the right edge |
| the bot works without a copy and may write | `hello works in your checkout. Its changes are not measured.` |
| the copy is gone | `The change could not be read. See the steps.` |
| the folder it runs in is not known yet | last line `Wait for the folder it runs in or say no.` Where the card has one row for it and it does not fit, `No folder yet. Wait or say no.`, and at 24 columns `Wait or say no.` Rows 1 and 2 stay faint |
| the change could not be read and the folder is not known | last line `The folder it runs in is not known. Say no.` In one row that does not hold it `No folder. Say no.` Rows 1 and 2 stay faint |
| the change is still being read | last line `Wait for the change or say no.` In one row that does not hold it `Wait or say no.` |
| a secret in the command is hidden, also when `yes` is typed | last line `Say no and ask hello to name the secret by its variable.` In one row that does not hold it `Say no: hidden secret.` |

- With one of the four states from `More than 200 files` to `The change could not be read` Yes can be chosen, since the row was drawn. The line under Yes then ends on `You did not see its change.` A bot that writes thousands of files to get there gains no quiet yes.

**A command and a change together.** The change is one row and holds the yes back. 80 columns, not read yet. Rows 1 and 2 stand in `faint`:
```text w80
┌─ PERMISSION ─────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Commit this change?                              │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ git commit -am "fix the csv export"              │
│ ╌ Change  12 files  +350 -52 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ ▸ ci.yml, package.json and 10 more files         │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/413-builder   │
│                                                  │
│   1  Yes                                         │
│   2  Asks every time: not on the list of safe    │
│      commands                                    │
│   3  No, and tell builder what to do instead     │
│                                                  │
│ Read every file name before you can say yes.     │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Enter Read on    3 No    ↑↓ Scroll    Ctrl+O Open all    Esc Later
```

80 columns, all names read:
```text w80
┌─ PERMISSION ─────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Commit this change?                              │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ git commit -am "fix the csv export"              │
│ ╌ Change  12 files  +350 -52 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ ↑ 7 more files                                   │
│ src/export/options.ts                     +31 -6 │
│ src/export/index.ts                        +8 -2 │
│ README.md                                  +5 -1 │
│ src/export/types.ts                      new  +6 │
│ src/ui/labels.ts                           +4 -1 │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/413-builder   │
│                                                  │
│   1  Yes                                         │
│   2  Asks every time: not on the list of safe    │
│      commands                                    │
│   3  No, and tell builder what to do instead     │
│                                                  │
│ Read to the end. Now choose.                     │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    1 Yes    3 No    ↑↓ Scroll    Esc Later    Ctrl+T Steps
```

32 columns, not read yet and read:
```text w32
 1 needs you
── PERMISSION ──────────────────
 builder asks     Expires in 4h
 Commit this change?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
  1  git commit -am "fix the
  ↪  csv export"
 ╌ Change  12 files  +350 -52 ╌
 ▸ ci.yml, package.json and 10
   more files
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy
   1  Yes
   2  Asks every time: not on
      the list of safe commands
   3  No, and tell builder what
      to do instead


────────────────────────────────
 Read every file name before
 you can say yes.
────────────────────────────────
 Enter Read on  3 No  Esc Later
```

```text w32
 1 needs you
── PERMISSION ──────────────────
 builder asks     Expires in 4h
 Commit this change?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
  1  git commit -am "fix the
  ↪  csv export"
 ╌ Change  12 files  +350 -52 ╌
 ↑ 11 more files
 src/ui/labels.ts         +4 -1
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy
   1  Yes
   2  Asks every time: not on
      the list of safe commands
   3  No, and tell builder what
      to do instead



────────────────────────────────
 Read to the end. Now choose.
────────────────────────────────
 ANSWER  1 Yes  3 No  Esc Later
```

- Names in the folded row are the last part of the path. The row counts as no name read. The names come whole on the pages behind it.

### 2.7 A plan

80 columns:
```text w80
┌─ PERMISSION ─────────────────────────────────────┐
│ builder has a plan                 Expires in 4h │
│ May I start with this plan?                      │
│ ╌ Plan  4 steps ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ ◌ Read the lookup client                         │
│ ◌ Add an error state to the address form         │
│ ◌ Write a test for the timeout                   │
│ ◌ Open a pull request                            │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes, do this plan                           │
│   2  Asks every time: a plan                     │
│   3  No, and tell builder what to change         │
│                                                  │
│ builder starts nothing until you answer.         │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots
```

46 columns:
```text w46
 BOTS  1 needs you
── PERMISSION ────────────────────────────────
 builder has a plan             Expires in 4h
 May I start with this plan?
 ╌ Plan  4 steps ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 ◌ Read the lookup client
 ◌ Add an error state to the address form
 ◌ Write a test for the timeout
 ◌ Open a pull request
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes, do this plan
   2  Asks every time: a plan
   3  No, and tell builder what to change






──────────────────────────────────────────────
 builder starts nothing until you answer.
──────────────────────────────────────────────
 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T
```

32 columns:
```text w32
 1 needs you
── PERMISSION ──────────────────
 Expires in 4h
 builder has a plan
 May I start with this plan?
 ╌ Plan  4 steps ╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 ◌ Read the lookup client
 ◌ Add an error state to the
   address form
 ◌ Write a test for the timeout
 ◌ Open a pull request
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes, do this plan
   2  Asks every time: a plan
   3  No, and tell builder what
      to change


────────────────────────────────
 builder starts nothing until
 you answer.
────────────────────────────────
 ANSWER  ↑↓ Choose  Esc Later
```

- No sends your words and the bot plans again.

### 2.8 Long evidence

A command longer than its room must be read to its end before a yes. Rows 1 and 2 stand in `faint` until then.

80 columns by 24 rows, in the window:
```text w80
 BOTS    2 need you  1 failed                              Ctrl+N Next question
── PERMISSION  2 of 2 ──────────────────────────────────────────────────────────
 hello wants to delete                                            Expires in 4h
 Delete last year's build folders?
 ╌ Command  31 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
  1  cd dist
  2  for dir in 2025-*; do
  3    test -d "$dir" || continue
  4    rm -r "$dir"
  5    echo "$dir"
  6    ls cache
 ↓ 25 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
   2  Asks every time: not on the list of safe commands
   3  No, and tell hello what to do instead


────────────────────────────────────────────────────────────────────────────────
 Read to the end before you can say yes.
────────────────────────────────────────────────────────────────────────────────
 ANSWER    Enter Read on    3 No    ↑↓ Scroll    Ctrl+O Open all    Esc Later
```

46 columns:
```text w46
 BOTS  2 need you  1 failed       Ctrl+N Next
── PERMISSION  2 of 2 ────────────────────────
 hello wants to delete          Expires in 4h
 Delete last year's build folders?
 ╌ Command  31 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
  1  cd dist
  2  for dir in 2025-*; do
  3    test -d "$dir" || continue
  4    rm -r "$dir"
 ↓ 27 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
   2  Asks every time: not on the list of
      safe commands
   3  No, and tell hello what to do instead



──────────────────────────────────────────────
 Read to the end before you can say yes.
──────────────────────────────────────────────
 ANSWER    Enter Read on    3 No    Esc Later
```

32 columns:
```text w32
 2 need you         Ctrl+N Next
── PERMISSION  2 of 2 ──────────
 Expires in 4h
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command  31 lines ╌╌╌╌╌╌╌╌╌╌
  1  cd dist
  2  for dir in 2025-*; do
 ↓ 29 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy

   1  Yes
   2  Asks every time: not on
      the list of safe commands
   3  No, and tell hello what
      to do instead

────────────────────────────────
 Read to the end before you can
 say yes.
────────────────────────────────
 Enter Read on  3 No  Esc Later
```

**At the end.** Nothing is chosen, so one press of `Enter` too many does nothing. Row 1 is quiet and no longer faint. Row 2 stays in `faint`, because this command gets no permission:
80 columns by 24 rows:
```text w80
 BOTS    2 need you  1 failed                              Ctrl+N Next question
── PERMISSION  2 of 2 ──────────────────────────────────────────────────────────
 hello wants to delete                                            Expires in 4h
 Delete last year's build folders?
 ╌ Command  31 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 ↑ 25 more lines
 26    test -d cache || continue
 27    du -sh cache
 28  done
 29  du -sh .
 30  cd ..
 31  echo "removed"
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
   2  Asks every time: not on the list of safe commands
   3  No, and tell hello what to do instead


────────────────────────────────────────────────────────────────────────────────
 Read to the end. Now choose.
────────────────────────────────────────────────────────────────────────────────
 ANSWER    1 Yes    3 No    ↑↓ Scroll    Esc Later    Ctrl+T Steps    Tab Bots
```

46 columns:
```text w46
 BOTS  2 need you  1 failed       Ctrl+N Next
── PERMISSION  2 of 2 ────────────────────────
 hello wants to delete          Expires in 4h
 Delete last year's build folders?
 ╌ Command  31 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 ↑ 27 more lines
 28  done
 29  du -sh .
 30  cd ..
 31  echo "removed"
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
   2  Asks every time: not on the list of
      safe commands
   3  No, and tell hello what to do instead



──────────────────────────────────────────────
 Read to the end. Now choose.
──────────────────────────────────────────────
 ANSWER    1 Yes    3 No    Esc Later
```

32 columns:
```text w32
 2 need you         Ctrl+N Next
── PERMISSION  2 of 2 ──────────
 Expires in 4h
 hello wants to delete
 Delete last year's build
 folders?
 ╌ Command  31 lines ╌╌╌╌╌╌╌╌╌╌
 ↑ 29 more lines
 30  cd ..
 31  echo "removed"
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy

   1  Yes
   2  Asks every time: not on
      the list of safe commands
   3  No, and tell hello what
      to do instead


────────────────────────────────
 Read to the end. Now choose.
────────────────────────────────
 ANSWER  1 Yes  3 No  Esc Later
```

No can be sent before the end:
```text w80
 BOTS    2 need you  1 failed                              Ctrl+N Next question
── PERMISSION  2 of 2 ──────────────────────────────────────────────────────────
 hello wants to delete                                            Expires in 4h
 Delete last year's build folders?
 ╌ Command  31 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
  1  cd dist
  2  for dir in 2025-*; do
  3    test -d "$dir" || continue
  4    rm -r "$dir"
  5    echo "$dir"
  6    ls cache
 ↓ 25 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
   2  Asks every time: not on the list of safe commands
 ❯ 3  No, and tell hello what to do instead
      > ▏

────────────────────────────────────────────────────────────────────────────────
 You can say no without reading on.
────────────────────────────────────────────────────────────────────────────────
 ANSWER    Enter Send No    Esc Change    Tab Bots    Ctrl+J New line
```

- `Enter Read on` moves one page. `↑↓` and the wheel move one row. Both draw each row in turn.
- With Yes chosen after the end, card and footer are those of section 2.3.

**A command that tries to mislead.** The line numbers show that the second row is a command of its own. The blanks do not push the last part out of sight:
```text w80
┌─ PERMISSION ─────────────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Remove the old test output?                      │
│ ╌ Command  3 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│  1  # removes only the old test output of last   │
│  ↪  year, nothing else                           │
│  2    rm -r ~/work                               │
│  3  echo ok[60 blanks]&& rm -r ~/old             │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  ~/code/shop, your checkout, branch main      │
│                                                  │
│   1  Yes                                         │
│   2  Asks every time: this is more than one      │
│      action                                      │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ hello starts nothing until you answer.           │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots
```

32 columns. The line under the answers went for the rows of the command:
```text w32
 2 need you         Ctrl+N Next
── PERMISSION ──────────────────
 Expires in 4h
 hello wants to delete
 Remove the old test output?
 ╌ Command  3 lines ╌╌╌╌╌╌╌╌╌╌╌
  1  # removes only the old
  ↪  test output of last year,
  ↪  nothing else
  2    rm -r ~/work
  3  echo ok[60 blanks]&& rm -r
  ↪  ~/old
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  ~/code/shop, your checkout

   1  Yes
   2  Asks every time: this is
      more than one action
   3  No, and tell hello what
      to do instead


────────────────────────────────
 ANSWER  ↑↓ Choose  Esc Later
```

**A hidden secret and a character that draws nothing.** The secret was taken out of the answer before `[ARGS]` was read (`scanAnswer` in `runner.ts`), so nobody has the whole command any more. A yes would tell the bot to run a placeholder. So there is no yes.

80 columns:
```text w80
┌─ PERMISSION ─────────────────────────────────────┐
│ hello asks                         Expires in 4h │
│ Send the report to the status page?              │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│  1  curl -H "token: <secret hidden>" -T          │
│  ↪  report.html                                  │
│  ↪  https://status<U+200B>.example/today         │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ The command does not show a send.                │
│ in  ~/code/shop, your checkout, branch main      │
│                                                  │
│   1  Yes is not possible: part of the command is │
│      hidden                                      │
│   2  Asks every time: part of the command is     │
│      hidden                                      │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ Say no and ask hello to name the secret by its   │
│ variable.                                        │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    3 No    Esc Later    Ctrl+T Steps    Tab Bots
```

32 columns:
```text w32
 1 needs you
── PERMISSION ──────────────────
 hello asks       Expires in 4h
 Send the report to the status
 page?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
  1  curl -H "token: <secret
  ↪  hidden>" -T report.html
  ↪  https://status<U+200B>.
  ↪  example/today
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 The command does not show a
 send.
 in  ~/code/shop, your checkout
     branch main

   1  Yes is not possible: part
      of the command is hidden
   2  Asks every time: part of
      the command is hidden
   3  No, and tell hello what
      to do instead
────────────────────────────────
 Say no and ask hello to name
 the secret by its variable.
────────────────────────────────
 ANSWER  3 No  Esc Later  Ctrl+T
```

Only a part arrived. This can only be an item an older runtime wrote, since the new one keeps the whole text:
```text w80
┌─ PERMISSION ─────────────────────────────────────┐
│ hello wants to send                Expires in 4h │
│ Send the report to the status page?              │
│ ╌ Command  3 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│  1  cat <<'END' | mail anna@example.com          │
│  2  Good morning Anna,                           │
│  3  the report of today follows.                 │
│ Only the first part of it is shown.              │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  ~/code/shop, your checkout, branch main      │
│                                                  │
│   1  Yes is not possible: part of the command is │
│      missing                                     │
│   2  Asks every time: part of the command is     │
│      missing                                     │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ Say no and ask hello to show less.               │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    3 No    Esc Later    Ctrl+T Steps    Tab Bots
```

`Ctrl+O` opens the evidence. From 80 columns the card grows to the whole window, the same shape the question has in a small window. Below 80 columns it opens in place. The answers stay where they are and only the evidence scrolls, with `↑↓`, `PgUp`, `PgDn` or the wheel. Long lines wrap and are never cut.

80 columns, opened:
```text w80
 BOTS    1 needs you
── QUESTION ────────────────────────────────────────────────────────────────────
 builder asks                                                     Expires in 4h
 Keep this change and open a pull request?
 ╌ Change  3 files  +112 -9 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 src/export/csv.ts                                                       +96 -4
 @@ 10,4 → 10,96 @@
   10   export function toCsv(rows: string[][]): string {
   11     if (rows.length === 0) return "";
   12 -   return rows.join(",");
   12 +   return rows.map(quote).join(",");
   13 + }
   14 +
   15 + function quote(cell: string[]): string {
   16 +   return cell.map(escape);
 ↓ 116 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
   1  Yes
   2  No
   3  Something else
────────────────────────────────────────────────────────────────────────────────
 builder starts nothing until you answer.
────────────────────────────────────────────────────────────────────────────────
 ANSWER    1-3 Choose    ↑↓ Scroll    Esc Fold    Tab Bots
```

46 columns, opened:
```text w46
 BOTS  1 needs you
── QUESTION ──────────────────────────────────
 builder asks                   Expires in 4h
 Keep this change and open a pull request?
 ╌ Change  3 files  +112 -9 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 src/export/csv.ts                     +96 -4
 @@ 10,4 → 10,96 @@
   10   export function toCsv(rows:
    ↪   string[][]): string {
   11     if (rows.length === 0) return "";
   12 -   return rows.join(",");
   12 +   return rows.map(quote).join(",");
   13 + }
   14 +
   15 + function quote(cell: string[]):
 ↓ 118 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
   1  Yes
   2  No
   3  Something else
──────────────────────────────────────────────
 builder starts nothing until you answer.
──────────────────────────────────────────────
 ANSWER    1-3 Choose    Esc Fold    Tab Bots
```

32 columns, opened:
```text w32
 1 needs you
── QUESTION ────────────────────
 builder asks     Expires in 4h
 Keep this change and open a
 pull request?
 ╌ Change  3 files  +112 -9 ╌╌╌
 src/export/csv.ts       +96 -4
 @@ 10,4 → 10,96 @@
   10   export function
    ↪   toCsv(rows:
    ↪   string[][]): string {
   11     if (rows.length ===
    ↪   0) return "";
   12 -   return
 ↓ 122 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
   1  Yes
   2  No
   3  Something else
────────────────────────────────
 builder starts nothing until
 you answer.
────────────────────────────────
 ANSWER  1-3 Choose  Esc Fold
```

- While the line for words is open the arrows stay in the text and the wheel scrolls.
- `Esc` goes back in single steps: a chosen answer first (`Esc Change`), then the opened evidence (`Esc Fold`), then the card (`Esc Later`). `Ctrl+O` folds it as well.

### 2.9 A plain question

With replies to choose from, 80 columns:
```text w80
┌─ QUESTION ───────────────────────────────────────┐
│ hello asks                         Expires in 4h │
│ Should this run widen the scope of 014 or hand   │
│ the small windows to a new spec?                 │
│                                                  │
│   1  Widen the scope of 014 and keep building    │
│   2  Split it into a new spec                    │
│   3  Stop the run                                │
│   4  Something else                              │
│                                                  │
│ hello starts nothing until you answer.           │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots
```

46 columns, one chosen:
```text w46
 BOTS  1 needs you
── QUESTION ──────────────────────────────────
 hello asks                     Expires in 4h
 Should this run widen the scope of 014 or
 hand the small windows to a new spec?

   1  Widen the scope of 014 and keep
      building
 ❯ 2  Split it into a new spec
   3  Stop the run
   4  Something else









──────────────────────────────────────────────
 hello goes on with this answer in a new run.
──────────────────────────────────────────────
 ANSWER    Enter Send 2    Esc Change
```

32 columns:
```text w32
 1 needs you
── QUESTION ────────────────────
 hello asks       Expires in 4h
 Should this run widen the
 scope of 014 or hand the small
 windows to a new spec?

   1  Widen the scope of 014
      and keep building
 ❯ 2  Split it into a new spec
   3  Stop the run
   4  Something else







────────────────────────────────
 hello goes on with this answer
 in a new run.
────────────────────────────────
 Enter Send 2  Esc Change
```

Own words, 80 columns:
```text w80
┌─ QUESTION ───────────────────────────────────────┐
│ hello asks                         Expires in 4h │
│ Should this run widen the scope of 014 or hand   │
│ the small windows to a new spec?                 │
│                                                  │
│   1  Widen the scope of 014 and keep building    │
│   2  Split it into a new spec                    │
│   3  Stop the run                                │
│ ❯ 4  Something else                              │
│      > widen it, but keep the phone sizes▏       │
│                                                  │
│ hello goes on with your words in a new run.      │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Enter Send your words    Esc Change    Tab Bots    Ctrl+J New line
```

No replies given and the question can be answered with yes or no:
```text w80
┌─ QUESTION ───────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Should I also update the changelog?              │
│                                                  │
│   1  Yes                                         │
│   2  No                                          │
│   3  Something else                              │
│                                                  │
│ builder starts nothing until you answer.         │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots
```

It asks which, what, who, when, where, why or how, or it offers a choice with `or`. There is no `Yes` and no `No`. The line for your words is open at once and `Enter` does nothing while it is empty:
```text w80
┌─ QUESTION ───────────────────────────────────────┐
│ digest asks                       Expires in 23h │
│ Which channel should I post to?                  │
│                                                  │
│ ❯ 1  Your answer                                 │
│      > ▏                                         │
│                                                  │
│ digest starts nothing until you answer.          │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Type your answer    Esc Later    Ctrl+T Steps    Tab Bots
```

With words typed, 80 and 32 columns. The question names a kind of action and is still a plain question:
```text w80
┌─ QUESTION ───────────────────────────────────────┐
│ digest asks                       Expires in 23h │
│ Which channel should I post to?                  │
│                                                  │
│ ❯ 1  Your answer                                 │
│      > #releases▏                                │
│                                                  │
│ digest goes on with your words in a new run.     │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Enter Send your words    Esc Later    Tab Bots    Ctrl+J New line
```

```text w32
 1 needs you
── QUESTION ────────────────────
 digest asks     Expires in 23h
 Which channel should I post
 to?

 ❯ 1  Your answer
      > #releases▏





────────────────────────────────
 digest goes on with your words
 in a new run.
────────────────────────────────
 Enter Send words  Esc Later
```

A choice with `or` and no replies, 80 and 32 columns:
```text w80
┌─ QUESTION ───────────────────────────────────────┐
│ builder asks                       Expires in 4h │
│ Widen the scope or split it?                     │
│                                                  │
│ ❯ 1  Your answer                                 │
│      > ▏                                         │
│                                                  │
│ builder starts nothing until you answer.         │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Type your answer    Esc Later    Ctrl+T Steps    Tab Bots
```

```text w32
 1 needs you
── QUESTION ────────────────────
 builder asks     Expires in 4h
 Widen the scope or split it?

 ❯ 1  Your answer
      > ▏




────────────────────────────────
 builder starts nothing until
 you answer.
────────────────────────────────
 Type your answer  Esc Later
```

The question about a channel with replies:
```text w80
┌─ QUESTION ───────────────────────────────────────┐
│ digest asks                       Expires in 23h │
│ Which channel should I post to?                  │
│                                                  │
│   1  #releases                                   │
│   2  #general                                    │
│   3  Something else                              │
│                                                  │
│ digest starts nothing until you answer.          │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots
```

- Own words on a `QUESTION` are a plain answer. A reply is sent as its own text.
- An empty line under `Something else` sends nothing. The footer is ` ANSWER    Type your answer    Esc Change    Tab Bots` and the last line `Type what builder should do, or choose 2 for No.` With replies it is `Type what hello should do.`
- `y` and `yes` alone choose `Yes` where that answer stands, as on the other card.
- `Deny` under a list of replies is gone. `Something else` takes a no as well.

### 2.10 The other cards

```text w80
┌─ MEMORY ─────────────────────────────────────────┐
│ hello wants to remember this       Expires in 6d │
│ Releases go out on Tuesday, never on Friday.     │
│                                                  │
│   1  Yes, remember this                          │
│   2  No                                          │
│                                                  │
│ Nothing is remembered until you answer.          │
└──────────────────────────────────────────────────┘

 ANSWER    ↑↓ Choose    Esc Later    Tab Bots
```

A skill goes into the folder of all bots, so its text must be read like a command. The card draws the file from its first byte, the lines between `---` with name and description among it. `readDraft` installs all of them:
80 columns:
```text w80
┌─ SKILL ──────────────────────────────────────────┐
│ hello wants to add a skill         Expires in 6d │
│ ╌ Skill  release-notes  84 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│  1  ---                                          │
│  2  name: release-notes                          │
│  3  description: "Writes the notes of a release  │
│  ↪  from the last tag."                          │
│ ↓ 81 more lines                                  │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes, install it                             │
│   2  No                                          │
│                                                  │
│ All bots of this repository can use it. Read to  │
│ the end before you can say yes.                  │
└──────────────────────────────────────────────────┘

 ANSWER    Enter Read on    2 No    ↑↓ Scroll    Ctrl+O Open all    Esc Later
```

46 columns:
```text w46
 BOTS  1 needs you
── SKILL ─────────────────────────────────────
 hello wants to add a skill     Expires in 6d
 ╌ Skill  release-notes  84 lines ╌╌╌╌╌╌╌╌╌╌╌
  1  ---
  2  name: release-notes
  3  description: "Writes the notes of a
  ↪  release from the last tag."
  4  allowed-tools: ["Read"]
 ↓ 80 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes, install it
   2  No





──────────────────────────────────────────────
 All bots of this repository can use it. Read
 to the end before you can say yes.
──────────────────────────────────────────────
 ANSWER    Enter Read on    2 No    Esc Later
```

32 columns:
```text w32
 1 needs you
── SKILL ───────────────────────
 Expires in 6d
 hello wants to add a skill
 ╌ Skill  release-notes ╌╌╌╌╌╌╌
  1  ---
  2  name: release-notes
  3  description: "Writes the
  ↪  notes of a release from
  ↪  the last tag."
 ↓ 81 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌

   1  Yes, install it
   2  No


────────────────────────────────
 All bots of this repository
 can use it. Read to the end
 before you can say yes.
────────────────────────────────
 Enter Read on  2 No  Esc Later
```

```text w80
┌─ TEST ───────────────────────────────────────────┐
│ hello wants to keep a test         Expires in 6d │
│ ╌ Test  empty-address ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ input     An order without a street              │
│ expected  completed, answer holds "Which street" │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes, keep it                                │
│   2  No                                          │
│                                                  │
│ Later runs of hello are checked against it.      │
└──────────────────────────────────────────────────┘

 ANSWER    ↑↓ Choose    Esc Later    Tab Bots
```

**A skill that still has its placeholder** cannot be installed. The runtime writes each draft with `Rewrite this line before the skill goes live.` and `readDraft` refuses it as `proposal-placeholder`. So this is the first state of nearly every proposal. The text can be read as before. The area opens on the line that holds the placeholder, since that is the one to rewrite.

80 columns:
```text w80
┌─ SKILL ──────────────────────────────────────────┐
│ hello wants to add a skill         Expires in 6d │
│ ╌ Skill  release-notes  84 lines ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ ↑ 2 more lines                                   │
│  3  description: "Proposed from run              │
│  ↪  20261222T201502Z-7f3a9c1e of bot hello.      │
│  ↪  Rewrite this line before the skill goes      │
│  ↪  live."                                       │
│ ↓ 81 more lines                                  │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ Write its description in this file:              │
│   ~/.local/state/system-skilled-bots/            │
│   acme%2Fshop/proposals/                         │
│   20261222T201502Z-7f3a9c1e/draft                │
│                                                  │
│   1  Yes is not possible: its description is not │
│      written yet                                 │
│   2  No                                          │
│                                                  │
│ Nothing is installed until you answer.           │
└──────────────────────────────────────────────────┘

 ANSWER    2 No    ↑↓ Scroll    Ctrl+O Open all    Esc Later
```

32 columns:
```text w32
 1 needs you
── SKILL ───────────────────────
 Expires in 6d
 hello wants to add a skill
 ╌ Skill  release-notes ╌╌╌╌╌╌╌
 ↑ 2 more lines
  3  description: "Proposed
  ↪  from run 20261222T201502Z-
  ↪  7f3a9c1e of bot hello.
  ↪  Rewrite this line before
  ↪  the skill goes live."
 ↓ 81 more lines
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 Write its description in this
 file:
   ~/.local/state/
   system-skilled-bots/
   acme%2Fshop/proposals/
   20261222T201502Z-7f3a9c1e/
   draft

   1  Yes is not possible: its
      description is not
      written yet
   2  No
────────────────────────────────
 Nothing is installed until you
 answer.
────────────────────────────────
 ANSWER  2 No  Ctrl+O  Esc Later
```

- The app reads the file again when the card opens and each time the window gets the focus back. Once the line is written the card is the normal one and must be read to its end.
- **The card binds what you read.** `bots answer --shown <digest>` carries the SHA-256 digest of the bytes of the draft file and the card draws these bytes whole. The digest is never taken from the drawn text. When the file differs the runtime answers `proposal-changed`. The card then shows the new text, locks Yes and says `Not sent. The text changed. Read it again.`

Without its text a card has no yes:
```text w52
┌─ SKILL ──────────────────────────────────────────┐
│ hello wants to add a skill         Expires in 6d │
│ ╌ Skill  release-notes ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ The text could not be read.                      │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Yes is not possible: nothing to read        │
│   2  No                                          │
│                                                  │
│ Nothing is installed until you answer.           │
└──────────────────────────────────────────────────┘
```

```text w80
┌─ FAILED ─────────────────────────────────────────┐
│ nightly-report failed                            │
│ The run of 02:00 failed: the postcheck failed.   │
│                                                  │
│   1  Seen, close this                            │
│                                                  │
│ Closing changes nothing for the bot.             │
└──────────────────────────────────────────────────┘

 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots
```

A bot that was switched off after repeated failures:
```text w80
┌─ STOPPED ────────────────────────────────────────┐
│ hello is off                                     │
│ It failed 10 runs in a row, most often because   │
│ the postcheck failed.                            │
│                                                  │
│   1  Switch it on again                          │
│   2  Leave it off                                │
│                                                  │
│ hello starts nothing while it is off.            │
└──────────────────────────────────────────────────┘

 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots
```

A changed git config is a warning and not a failed run:
```text w80
┌─ WARNING ────────────────────────────────────────┐
│ hello, run of 14:10                              │
│ The git config of this repository changed during │
│ this run.                                        │
│ ╌ Details  2 keys ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ core.hooksPath     .husky → /tmp/x               │
│ credential.helper  now store                     │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│                                                  │
│   1  Seen, close this                            │
│                                                  │
│ Nothing was undone.                              │
└──────────────────────────────────────────────────┘

 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots
```

```text w80
┌─ STOPPED ────────────────────────────────────────┐
│ hello is paused                                  │
│ It spent $5.00 of $5.00 in 24 hours.             │
│                                                  │
│   1  Go on                                       │
│   2  Leave it paused                             │
│                                                  │
│ Go on lets hello spend again.                    │
└──────────────────────────────────────────────────┘

 ANSWER    ↑↓ Choose    Esc Later    Tab Bots
```

- `Ctrl+T Steps` stands on `FAILED`, `STOPPED` and `WARNING` when the item names a run. On `STOPPED` it opens the last failed one.
- `WARNING` shows the old and the new value. `now` stands there when the old one is not known. A value that holds a secret reads `<secret hidden>`.

| Card | Answers | Sends |
|---|---|---|
| `MEMORY` | `Yes, remember this`, `No` | `confirm`, `reject` |
| `SKILL` | `Yes, install it`, `No` | `confirm`, `reject` |
| `TEST` | `Yes, keep it`, `No` | `confirm`, `reject` |
| `FAILED`, `WARNING` | `Seen, close this` | `dismiss` |
| `STOPPED`, switched off | `Switch it on again`, `Leave it off` | `bots enable`, then the item is closed. Or the item is closed alone |
| `STOPPED`, spend window | `Go on`, `Leave it paused` | `bots resume`, then the item is closed. Or the item is closed alone |

- The runtime takes no free words on these cards. So a letter does nothing there and no row offers one. Today the card offers two answers on `FAILED` and the runtime refuses both.
- A `MEMORY` text is at most 400 characters. It is read to its end like a question. Characters nobody can see are named there as in a command (section 2.1), and the runtime refuses a new proposal that holds one (change 12 in section 2.13).
- The spend card names the sum only when the runtime knows it. Else: `Its spend could not be read.`
- The study of permissions proposes that `bots enable` ends every permission of that bot. Once it does, the line under the answers says so: `Its 2 permissions end with this.`

### 2.11 Sent, answered and read back

While it is on its way. The answers stay and take no key:
```text w80
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│ ❯ 1  Yes                                         │
│   2  Yes, and don't ask again for this exact     │
│      command until tomorrow 21:14                │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ Sending Yes to hello…                            │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Esc Close    Tab Bots
```

With row 2 chosen the line names both:
```text w52
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│   1  Yes                                         │
│ ❯ 2  Yes, and don't ask again for this exact     │
│      command until tomorrow 21:14                │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ Sending Yes and the permission…                  │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘
```

Afterwards the card closes and the answer stands in the talk, with what you said yes to. It is read from `bots show --answered`, so it is still there after a restart. The page is one timeline with the newest row at the bottom. Drawn below: a yes that a permission gave at night, an answer of another person, a no with words that has not started yet and a yes a moment ago. Only the last row carries the key.

80 columns, the page:
```text w54
 02:00  ✓ Yes by your permission of yesterday 21:14
        Delete last year's build folders?
        rm -r dist/2025-*

 21:10  ✓ anna said yes, by Telegram · runs next
        Delete last year's build folders?
        rm -r dist/2025-*

 21:12  ⊘ You said no · runs next           Take back
        Delete last year's build folders?
        rm -r dist/2025-*
        “Move them to archive/ first. Delete them
        when the size matches.”

 21:14  ✓ You said yes           Ctrl+X Take back 10s
        Delete last year's build folders?
        rm -r dist/2025-*
```

After the ten seconds, while the new run has not started:
```text w54
 21:14  ✓ You said yes · runs next   Ctrl+X Take back
        Delete last year's build folders?
        rm -r dist/2025-*
```

46 columns:
```text w46
 02:00  ✓ Yes by permission, yesterday 21:14
   Delete last year's build folders?
   rm -r dist/2025-*

 21:10  ✓ anna said yes, by Telegram
   Delete last year's build folders?
   rm -r dist/2025-*

 21:12  ⊘ You said no · runs next   Take back
   Delete last year's build folders?
   rm -r dist/2025-*
   “Move them to archive/ first. Delete them
   when the size matches.”

 21:14  ✓ You said yes   Ctrl+X Take back 10s
   Delete last year's build folders?
   rm -r dist/2025-*
```

32 columns:
```text w32
 02:00  ✓ Yes by permission
   Delete last year's build
   folders?
   rm -r dist/2025-*
   Given yesterday 21:14

 21:10  ✓ anna said yes
   Delete last year's build
   folders?
   rm -r dist/2025-*
   By Telegram

 21:12  ⊘ You said no
   Delete last year's build
   folders?
   rm -r dist/2025-*
   “Move them to archive/
   first. Delete them when the
   size matches.”
   Take back

 21:14  ✓ You said yes
   Delete last year's build
   folders?
   rm -r dist/2025-*
   Ctrl+X Take back 10s
```

**What stands there when it was more than one line.** One line stands in full and wraps. Else a short form, and a click or `Ctrl+O` opens the whole with the line numbers of section 2.1:

| The card showed | The row says |
|---|---|
| a command of two lines or more | `Command  31 lines` |
| details | the first field and `and 2 more` |
| a plan | `Plan  4 steps` |
| a changed tree | `3 files  +112 -9` |
| nothing | `Nothing was shown.` |

**A yes with a permission** says that it stands and until when:
```text w54
 21:14  ✓ You said yes           Ctrl+X Take back 10s
        Delete last year's build folders?
        rm -r dist/2025-*
        Not asked again until tomorrow 21:14. End it
        with / permissions.
```

```text w46
 21:14  ✓ You said yes   Ctrl+X Take back 10s
   Delete last year's build folders?
   rm -r dist/2025-*
   Not asked again until tomorrow 21:14. End
   it with / permissions.
```

```text w32
 21:14  ✓ You said yes
   Delete last year's build
   folders?
   rm -r dist/2025-*
   Not asked again until
   tomorrow 21:14. End it with
   / permissions.
   Ctrl+X Take back 10s
```

- After each answer with row 2 the app reads the list of permissions once. When the permission is not in it, the talk says so:
```text w54
 21:14  ✓ You said yes           Ctrl+X Take back 10s
        Delete last year's build folders?
        rm -r dist/2025-*
        The permission was not kept. hello asks again
        next time.
```
- The bot's preview and the lines under `Schedule` on its page show that one stands:
```text w54
 hello
 Schedule      every day at 02:00
 Permissions   1 active
```

**Taking a yes or a no back.** A wrong yes is noticed in the first seconds. So the new run of each answer from this app waits 10 seconds and the row counts them down. In these ten seconds `Ctrl+X` takes back the newest answer given from this window with one press, whatever bot or card is shown. So `Enter` and then `Ctrl+N` leaves the way back open: the header names the bot (section 1.4). The words can be clicked and are in the menu as `take back`.
- **Only with nothing typed.** While the message box or the line for words holds text, `Ctrl+X` does nothing and the row shows `Take back` alone, for a click or `/`, `take back`. In Claude Code `Ctrl+X` is the first half of keys such as `Ctrl+X Ctrl+E`, which opens the editor, and `Ctrl+X Ctrl+S` (code.claude.com, interactive mode). After `Ctrl+X` the app drops one `Ctrl` key that follows within a second, so the second half of that habit does nothing.
- The question that opens again counts as a card that opened by itself. Letters go to the message box (section 2.1).
- After the ten seconds the row says `runs next` where it has room and `Ctrl+X` acts on the shown bot only. Key and words stay until the new run starts, since a busy bot starts it later. Then both go.
- It is the same key letter as `x Take back` on the page of permissions. `Ctrl+Z` stays suspend, as today and as in Claude Code.
- Only the newest answer of a bot carries the key. An older one that has not started yet keeps the words `Take back` alone for a click.
- `MEMORY`, `SKILL` and `TEST` take effect at once and offer no way back here.

It takes the answer and a permission given with it. The question opens again with nothing chosen. One of these rows follows:
```text w54
 21:15  ⊘ Taken back. The question is open again.

 21:15  hello is already at work on it.
        / stop ends the run.

 21:15  ⊘ Taken back. The question had expired, no
        new run starts.
```

- When the question expired while the answer waited, the third row stands and the bot goes to `IDLE` with `Question expired` (section 5.2).
- Mark and first words in the ink of the mark. The question in text ink. The command and your words in `dim`.
- Where the reopened card takes the window, it hides this row. There the header says `Taken back` at its right end for ten seconds.
- `You said` only when `by` is the person at this terminal and the answer came from it. Else the name. `by Telegram` follows when it came from a chat.
- `Yes by your permission of yesterday 21:14` is always shown, because nobody saw that question. The day stands there when it is not today.
- The bots list says `Yes. Runs next.`, `No. Runs next.` or `Answered. Runs next.` (section 5.2). Without room for both it says the answer alone.

### 2.12 Not sent, too late and several waiting

**Refused for good.** No answer can be chosen any more and none is offered again:
80 columns:
```text w80
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│   1  Yes                                         │
│   2  Yes, and don't ask again for this exact     │
│      command until tomorrow 21:14                │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ Not sent. You may not answer for this bot.       │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Esc Close    Tab Bots
```

46 columns:
```text w46
 BOTS  2 need you  1 failed       Ctrl+N Next
── PERMISSION  2 of 2 ────────────────────────
 hello wants to delete          Expires in 4h
 Delete last year's build folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello

   1  Yes
   2  Yes, and don't ask again for this exact
      command until tomorrow 21:14
   3  No, and tell hello what to do instead







──────────────────────────────────────────────
 Not sent. You may not answer for this bot.
──────────────────────────────────────────────
 ANSWER    Esc Close    Tab Bots
```

**Failed, can be tried again.** The choice and the words stay:
```text w80
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│ ❯ 1  Yes                                         │
│   2  Yes, and don't ask again for this exact     │
│      command until tomorrow 21:14                │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ Not sent. The answer could not be written.       │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Enter Send Yes again    Esc Change    Tab Bots
```

**No reply in time.** The app reads the question and the list of permissions before it offers anything:
```text w80
┌─ PERMISSION  2 of 2 ─────────────────────────────┐
│ hello wants to delete              Expires in 4h │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│   1  Yes                                         │
│ ❯ 2  Yes, and don't ask again for this exact     │
│      command until tomorrow 21:14                │
│   3  No, and tell hello what to do instead       │
│                                                  │
│ No reply yet. Checking what arrived.             │
│                                                  │
│                                                  │
└──────────────────────────────────────────────────┘

 ANSWER    Esc Close    Tab Bots
```

| What the read finds | Then |
|---|---|
| answered with the same answer | the card closes as sent |
| answered with another one | the card turns to `ANSWERED`, see below |
| still open | `Not sent. Nothing arrived.` with `Enter Send Yes again` |
| the read fails too | `It may have arrived. This is checked again in a moment.` and no key that sends |

| What happened | Words |
|---|---|
| `answer-not-approver`, `not-approver-for-kind` | `Not sent. You may not answer for this bot.` |
| `answer-secret` | `Not sent. Your words hold a stored secret.` |
| `item-answered-differently`, `grant-item-unsupported` with detail `answered` | the card turns to `ANSWERED` |
| `item-expired` | the card turns to `EXPIRED`. Your words stay under the line until `Esc` |
| `item-withdrawn` | the card turns to `WITHDRAWN` with its cause. Your words stay under the line until `Esc` |
| `answer-too-long`, a new refusal | `Not sent. Too long by 120 characters.` |
| `approval-needs-yes`, a new refusal | `Not sent. This needs a plain Yes or No.` |
| `proposal-changed`, a new refusal | `Not sent. The text changed. Read it again.` |
| any other refused permission | `Not sent. This cannot be allowed for later. Choose 1 for this once.` |
| anything else | `Not sent. ` and the runtime's own sentence, without its code word |

- A refused permission sends no yes either. `answerItem` writes the permission first and stops when that fails. When the answer cannot be written after it, the runtime must take the permission away again. That is new.
- Red (`error`) for the words `Not sent.` alone.

**Too late.** No answers, no question that can be sent by accident:
80 columns:
```text w80
┌─ EXPIRED ────────────────────────────────────────┐
│ hello wants to delete                            │
│ Delete last year's build folders?                │
│ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ rm -r dist/2025-*                                │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ in  its own copy, branch worktrees/412-hello     │
│                                                  │
│ Nobody answered by 01:14. No new run was         │
│ started.                                         │
└──────────────────────────────────────────────────┘

 ANSWER    Esc Close    Tab Bots
```

46 columns:
```text w46
 BOTS  1 needs you                Ctrl+N Next
── EXPIRED ───────────────────────────────────
 hello wants to delete
 Delete last year's build folders?
 ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 rm -r dist/2025-*
 ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌
 in  its own copy, branch worktrees/412-hello



──────────────────────────────────────────────
 Nobody answered by 01:14. No new run was
 started.
──────────────────────────────────────────────
 ANSWER    Esc Close    Tab Bots
```

| Title | Last line |
|---|---|
| `EXPIRED` | `Nobody answered by 01:14. No new run was started.` |
| `ANSWERED` | `anna answered at 21:10: Yes`, `No` or the first line of the words in quotes. `You answered` when it was you, somewhere else |
| `WITHDRAWN` | `Withdrawn: hello was removed.`, `hello was switched off.` or `hello was changed.` |

- When this happens while you type, your words stay under the line until `Esc`.
- The word `none` in place of the answers is gone.

**Several waiting.** The title counts them. After an answer the page stays on this bot, so nothing opens under your fingers. The header names the way on.

46 columns, right after a yes:
```text w46
 BOTS  1 needs you  1 failed      Ctrl+N Next
──────────────────────────────────────────────
  ◌ hello ×   ? digest ×
 ────────────────────────────────────────────
 21:14  ✓ You said yes   Ctrl+X Take back 10s
   Delete last year's build folders?
   rm -r dist/2025-*

 ────────────────────────────────────────────
 ❯ Message hello
──────────────────────────────────────────────
 WRITE    Enter Send    Esc Read    Tab Bots
```

**The next card, while the last answer can still be taken back.** `Enter` on hello, then `Ctrl+N` at once. 80 columns:
```text w80
 BOTS    1 needs you  1 failed                         Ctrl+X Take back hello 8s
────────────────────────────────────────────────────────────────────────────────
 BOTS  5                 │  ◌ hello ×   ? digest ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  1            │ 21:05  ? asked you a question           Ctrl+T Steps
❯ ? digest               │
     9m  Which channel?  │ ┌─ QUESTION ───────────────────────────────────────┐
                         │ │ digest asks                       Expires in 23h │
 FAILED  1               │ │ Which channel should I post to?                  │
  × nightly-report       │ │                                                  │
     4m  error           │ │   1  #releases                                   │
                         │ │   2  #general                                    │
 WORKING  1              │ │   3  Something else                              │
  ◐ builder              │ │                                                  │
     12m  Run npm run b… │ │ digest starts nothing until you answer.          │
                         │ │                                                  │
 SCHEDULED  1            │ │                                                  │
  ◌ hello                │ └──────────────────────────────────────────────────┘
     Yes. Runs next.     │
────────────────────────────────────────────────────────────────────────────────
 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots
```

46 columns:
```text w46
 BOTS  1 needs you       Ctrl+X Take back 8s
── QUESTION ──────────────────────────────────
 digest asks                   Expires in 23h
 Which channel should I post to?

   1  #releases
   2  #general
   3  Something else



──────────────────────────────────────────────
 digest starts nothing until you answer.
──────────────────────────────────────────────
 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T
```

- A send that fails after its card was left puts `Not sent: hello` at the same place in the header (section 1.4). `Ctrl+N` then opens hello first.
- A question closed with `Esc Later` goes to the end of the walk of `Ctrl+N` until each other question was shown once. When it is the only one that waits, the header says `Ctrl+N Answer`.
- `Ctrl+N` opens the oldest question of the next bot. Two questions of one bot follow each other, the oldest first, also with `Ctrl+N`.
- Nothing is chosen on a card that opens, so one stray key never sends.
- A question whose text could not be read has no card. The list says `Open question, text not read`, as today.

**In another repository.** The bots list has a group for it at every width, also on a phone:
```text w46
 BOTS  2 need you  1 failed       Ctrl+N Next
──────────────────────────────────────────────
 NEEDS YOU  2
  ? digest
     9m  Which channel?
❯ ? hello
     2m  Delete last year's build folders?

 ELSEWHERE  1
  ? acme/shop
     1 question

 FAILED  1
  × nightly-report
     4m  error

 WORKING  1
  ◐ builder
     12m  Run npm run build

 ▸ IDLE  1

──────────────────────────────────────────────
 BOTS    Enter Open    Tab Page    e Edit
```

`Enter` opens this page. `c` copies the two commands:
```text w80
 BOTS    2 need you  1 failed  1 waiting elsewhere         Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  5                 │
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │ 1 question waits in acme/shop
  ? digest               │
     9m  Which channel?  │ Answer it in that repository:
  ? hello                │ cd ~/code/shop
     2m  Delete last ye… │ node .skilled/bin/bots.cjs ui
                         │
 ELSEWHERE  1            │
❯ ? acme/shop            │
     1 question          │
                         │
 FAILED  1               │
  × nightly-report       │
     4m  error           │
                         │
 WORKING  1              │
  ◐ builder              │
     12m  Run npm run b… │
                         │
 ▸ IDLE  1               │
────────────────────────────────────────────────────────────────────────────────
 READ    c Copy    Esc Bots
```

- The groups stand in this order: `NEEDS YOU`, `ELSEWHERE`, `FAILED`, `WORKING`, `SCHEDULED`, `DONE`, `IDLE`. The first four always stand open.
- **`c` copies a safe command.** The page draws `~/code/shop`. `c` copies the absolute path in single quotes, `cd '/Users/me/code/shop'`, with each quote inside it escaped. A folder name with a blank or `$(` then runs nothing. A name with a line break is not offered.
- The name and the count are there today (`waitingElsewhere`). The folder is a new field. When it is not known the row with `cd` goes and the page says `Answer it in that repository, in its own folder:`.
- The marks are orange as for each waiting question. `Ctrl+N` does not go there.

**Closed with `Esc Later`.** The question rests in the talk and the message box offers to answer it.

80 columns, the page:
```text w54
 ? hello wants to delete                Expires in 4h
   Delete last year's build folders?
   rm -r dist/2025-*
 ────────────────────────────────────────────────────
 ❯ Answer hello
```
46 columns:
```text w46
 ? hello wants to delete        Expires in 4h
   Delete last year's build folders?
   rm -r dist/2025-*
 ────────────────────────────────────────────
 ❯ Answer hello
```

- A click on it or `Ctrl+N` opens the card. The two words `Approve once` and `Deny` under it are gone, since they took no key there.

**ASCII** (`--ascii`), the same card with row 2 chosen:
```text w52
+- PERMISSION  2 of 2 -----------------------------+
| hello wants to delete              Expires in 4h |
| Delete last year's build folders?                |
| - Command -------------------------------------- |
| rm -r dist/2025-*                                |
| ------------------------------------------------ |
| in  its own copy, branch worktrees/412-hello     |
|                                                  |
|   1  Yes                                         |
| > 2  Yes, and don't ask again for this exact     |
|      command until < tomorrow 21:14 >            |
|   3  No, and tell hello what to do instead       |
|                                                  |
| Skips this question for this exact command, 20   |
| times at most.                                   |
+--------------------------------------------------+
```

The same card with row 3 open. The line for your words opens with `:`:
```text w52
+- PERMISSION  2 of 2 -----------------------------+
| hello wants to delete              Expires in 4h |
| Delete last year's build folders?                |
| - Command -------------------------------------- |
| rm -r dist/2025-*                                |
| ------------------------------------------------ |
| in  its own copy, branch worktrees/412-hello     |
|                                                  |
|   1  Yes                                         |
|   2  Yes, and don't ask again for this exact     |
|      command until tomorrow 21:14                |
| > 3  No, and tell hello what to do instead       |
|      : Move them to archive/ first.▏             |
|                                                  |
| hello gets your words and goes on in a new run.  |
+--------------------------------------------------+
```

### 2.13 Where each value comes from

| Drawn | Source | State |
|---|---|---|
| bot, deadline, replies, state | `bots inbox --json`: `botId`, `expiresAt`, `options`, `state` | today |
| `2 of 2` | `waiting_walk` in the app | today |
| title | `asks`: `approval` or `answer`. For an item from before the update `bots inbox --json` works it out: `approval` when the item holds arguments, else from the stored question with the rule of section 2.1. So the app decides nothing and `Which channel should I post to?` gets the right card at once | new field |
| the cards of section 2.10 | `notice`: `fatigue`, `config-changed`, `spend` or `failure`. Today the first is a plain decision and the others are `failure-notice` | new field |
| text of `MEMORY`, `SKILL` and `TEST` | `proposal` with `bot`, `fact`, `type`, `name`, `path` and `body`. Today the item carries a reserved name in place of the bot | new field |
| the question without the arguments | today `renderQuestionWithCanonical` adds `Arguments: {...}` to `question`. New: `asked`, the bare question | new field |
| command, details, plan | `args` on the inbox row (`itemPermissionFacts`). It comes from `approvedArgs` for send, merge, deploy and credentials and from `shownArgs` for all others. Both hold the text as `scanAnswer` left it. This file calls that text the action. New: `masked` is set when it holds a `[redacted: ...]` stretch. New: `commandKinds`, the kinds the table of section 2.5 finds in the command, so the app never reads a command | `args` is in the tree now, `masked` is new. The bot's rules in `lib/dispatch.ts` must ask for `[ARGS]` before every action and for no option lines beside it |
| where it runs | `where` with `kind` (`checkout` or `copy`), `path` and `branch`, from the evidence of the run | new field |
| changed files | today only one line from `keptTreeDiffStat`. It runs git inside the bot's tree, which `lib/run-steps-diff.ts` forbids, since a bot can write git config there. `fileDiff` takes one known path and answers null for a new, an ignored, a large and an unreadable file alike. New: a function of its own, see below | new field |
| row 2 and its words | `standing`: `offer`, `kind`, `target`, `maxHours`, `because`. New in it: `covers` (`action` or `place`) | in the tree now without `covers`. The app never works this out from the text |
| `Asks again` | `askedAgain`: `bot-changed`, `used-up`, `other-checkout`, `other-place`, `injection-warning`. New: `expired` with the time and `other-action` | in the tree now without the last two |
| answered rows | `bots show --answered --json`: text, by, scope, `grantId` | today, the page does not ask for it yet |
| the command, the bare question and `by Telegram` in them | `args`, `asked` and `surface` on the same items | new fields |
| the countdown | `notBefore` on the resume request, from `bots answer --hold 10`. The field and `notDueYet` exist | new option |
| `Take back` | `bots answer <id> --take-back`. Works until the new run has started. Answers `reopened`, `already-started` or `expired` | new command |
| a skill that cannot be installed yet and its file | `proposal.placeholder`, `proposal.draftPath` and `proposal.draftDigest` | new fields |
| old and new value in `WARNING` | `before` and `after` per key, cleaned of secrets | new fields |
| folder in the group `ELSEWHERE` | `checkout` beside `identity` in `waitingElsewhere` | new field |

**The list of changed files.** `change` in `bots run show --json` with `state` (`read`, `too-large`, `failed`, `not-measured`) and per file `path`, `status` (`new`, `changed`, `deleted`, `mode` or `link`), `linkTo`, `top`, `added`, `removed`, `patch` and `cut`.
- It compares the files on disk with `ls-tree -r -z <baseCommit>` read in the main checkout, by the way of `lib/run-steps-diff.ts`. It never starts git inside the tree. Ignored files are left out by the rules of the main checkout, as `fileDiff` does.
- Limits: 200 names, 64 KB for one patch, 1 MB for all patches and 30 seconds. A file over a limit keeps its name and loses its lines.
- Above 200 names `folders` holds `new`, `changed` and `deleted` per top folder and the files of the top group stay by name.
- A link is never followed. Its row says where it points. `mode` means the file became executable. A rename is one deleted and one new file.
- Each patch and each path goes through `clean`, the remover of stored secrets, as `fileDiff` does.

**The permission.** Other agents build the store in this tree at the same time. This is what `lib/standing-permission.ts` and `lib/state-root.ts` held at 23:30 and what the card needs:

| In the tree now | The card needs |
|---|---|
| `standingReach` refuses every question that shows arguments (`has-arguments`). It offers a delete without them for the whole kind | the other way round: an offer only beside what is shown. A delete with its command covers this command. A delete that shows nothing gets `not-shown` |
| for send, share and post it holds the one place of the question in `target` | the same. The details must name that place too and no other |
| the grant id is bot and kind, so a second command would replace the first | bot, kind and the first 12 characters of the digest or of the digest of the place |
| the pass has the limit of 20 uses in `permissionEnded` and `recordGrantUse` | the same. The page draws `Used 5 of 20 times` for it |
| no word on what the grant covers | `covers`: `action` or `place`, and with `action` an `actionDigest` of the text on the card |
| `because` has 8 reasons | the reasons of section 2.5. `has-arguments` goes |
| `approvalKey`, `checkout`, `itemId`, 20 uses (`GRANT_MAX_USES`), 24 hours (`GRANT_MAX_HOURS`) | the same |
| `takeBackPermission` and `bots grants revoke`, `listPermissions` with `uses`, `lastUsedAt`, `lastRunId`, `state` and `endedBecause` | the same, plus the action and `covers` on each row |

A permission answers a later question when the digest of its shown action equals `actionDigest`, or when the question and its details name exactly the one place in `target`.

**What the new run is told.** Today `buildResumedPrompt` adds `Approved arguments (use exactly these)` before it looks at the scope. So a No would hand over the command as approved and then decline it.

| Item | Lines in the prompt of the new run |
|---|---|
| `asks: approval`, a yes | `Approved action (use exactly this, ask again for anything else): <action>` |
| `asks: approval`, a no | `Declined action: <action>` and the text of section 2.4. The word approved does not occur |
| each older question of the same chain | `Earlier question: <question> Answer: <answer>. This is over and approves nothing now.` No action line |
| `asks: answer` | no action line and no `Granted scope`. Only the answer and `This is an answer and not an approval. Ask again before an action that needs one.` An answer that is one of the offered replies reads `This settles the question above and nothing else. Ask again before any action the question does not name.` |

**An older yes must not live on.** Today `runner.ts` stores the whole prompt of the asking run on the new item and `buildResumedPrompt` starts with it. So the third run of a chain would read the approved action of the first question again, beside the new answer. An approved mail reads as approved twice. New: the prompt of the first run is kept once as `basePrompt`. Each resume is built from it, then the short history in `earlier`, then the newest question and answer. Only the newest answer may write `Approved action` or `Declined action`.

**Changes in the runtime that come before the new card:**
1. `asks` is stored on the item when the bot asks. `answeredGrant`, `prepareApprovalItem`, `approvalKindOf` and the `useApproval` step in `runner.ts` read it first and skip an `answer`. Leaving `grants` empty is not enough: `answeredGrant` builds one when it is missing and `approvalKindOf` reads the question again, so an unbound item is refused as `approval-unreadable`.
2. For `asks: approval` the scope `once` needs the text `approve` or `yes`, also from a chat. Other words are refused with `approval-needs-yes`. Today `No, push it to a branch instead` is stored as a yes. `asks: answer` takes any words.
3. The action is stored on the item with its digest for every kind and the prompt follows the table above. In the tree now a delete, share, post or unnamed kind has its text in `shownArgs`, but `buildResumedPrompt` names only `approvedArgs`. So the new run of a delete is not told which command was approved. A yes on a `masked` action is refused with `approval-masked`.
4. Pay, credentials, merge and deploy get no permission. The pass for every question does not cover these four and send. Letters that only look like a to z get neither. `standingReach` and `bypassReaches` refuse all this for the question now. Still missing: the same check on the shown command (change 7).
5. **The pass answers only what can be answered with yes:** `asks: approval`, and an `asks: answer` question that would get the rows `Yes` and `No`. A question with replies, a question word or an `or` always waits for the operator. Today the pass answers `approve` to `Which channel should I use?`. It takes no `masked` or cut action either, since nobody may say yes to one.
6. **A No starts a run for each kind.** A resume whose stored scope is `deny` skips `useApproval`. It spends no nonce, carries no approved action and starts the child with the declined text and the operator's words. One test per kind for send, merge, deploy and credentials: a No with a reason starts a run whose prompt holds the reason.
7. `standingReach` and `bypassReaches` read the question and the command together (section 2.5). The offer, the answer and the run ask this one check, so a card never offers what the run would refuse.
8. **An action that cannot be handed over is refused when the bot asks.** The runtime builds the prompt of the next run with the action, once as a yes and once as a no with 2,000 characters of words, and measures both with `checkPromptBudget` (32,000 characters, `PROMPT_BUDGET_CHARS`). If one does not fit, the run ends as failed with `action-too-long` and no card appears. The prompt of the asking run counts too, so an action of 5 KB can already be too long. 16 KB is only an upper limit on top of that. Words over 2,000 characters are refused with `answer-too-long`.
9. A drain pass that finds a request due within 15 seconds waits for it. `notDueYet` leaves such a request in the inbox today and launchd starts the next pass only after 60 seconds (`DRAIN_THROTTLE_SECONDS`), so ten seconds would become a minute. `--take-back` removes the request under the lock that a pass takes to claim it.
10. `bots answer --shown <digest>` for proposals. `readDraft` refuses with `proposal-changed` when the SHA-256 digest of the bytes of the draft file differs.
11. **A chat never approves what it did not show.** Today a chat text is built from `item.question` alone (`openPrompts` in `bots.cjs`, `deliveryMessage` in `delivery.ts`, `needsYouText` in `request-drain.ts`). For `asks: approval` it holds the question, the whole action, the clash row where it applies and only YES and NO, never the bot's replies. When the action is masked, does not fit in one message of that channel or stands beside a changed tree, the chat offers NO alone. `answerItem` refuses a yes from a chat for such an item with `approval-not-shown`. A decision from before the update has no `asks`, so a chat may only say no to it. A skill and a test reach a chat as `Propose skill <name>?` without their text, so a chat offers `reject` alone there and a `confirm` is refused the same way. Drawn below.
12. A proposed memory or test with a character nobody can see is refused as `findHiddenCharacter` does for a skill. `HIDDEN_CHARACTER` in `skill-proposal.ts` gets the tag characters U+E0000 to U+E007F.

**An approval in a chat.** As a text message, whole and then cut short:
```text
hello wants to delete
Delete last year's build folders?

Command
rm -r dist/2025-*

Answer YES or NO.
```

```text
hello wants to delete
Delete last year's build folders?

The command is too long for this chat.
Open the app to say yes. Answer NO to refuse.
```

- The second line from the end names the reason: `Part of the command is hidden.`, `The command is too long for this chat.` or `It also changed 3 files.`
- A bot that shows nothing gets `hello did not show what it will run.` in place of the action. YES stays, as on the card.
- A chat gives no permission for later, as today.

---

## 3. The page of standing permissions

`/`, then `permissions`. It replaces the menu entries `revoke`. It is a sheet in the place of the page, drawn by the parts of the Health page. Below 60 columns it takes the window.

120 columns:
```text w120
 BOTS    2 need you  1 failed                                                                      Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  5                            │  ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │ Permissions                                                              3 active
  ? digest                          │ A permission skips a question. It does not check what the bot then does.
     9m  Which channel?             │
❯ ? hello                           │ ❯ hello · this exact command                                 until tomorrow 21:14
     2m  Delete last year's build … │     rm -r tmp/cache
                                    │     Used 3 of 20 times, last 14:10
 FAILED  1                          │
  × nightly-report                  │   digest · post to #releases                                          until 23:40
     4m  error                      │     You do not see the text first.
                                    │     Not used yet
 WORKING  1                         │
  ◐ builder                         │   builder · every question                                            until 22:10
     NO QUESTIONS  Run npm run bui… │     Pay, send, merge, deploy, secrets and questions without a yes still ask.
                                    │     Used 5 of 20 times, last 21:02
 IDLE  1                            │
  ○ archive                         │ Ended
     disabled                       │   archive · this exact command                                    archive changed
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 PERMISSIONS    x Take back    Enter Last use    ↑↓ Move    Esc Back
```

80 columns:
```text w80
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  5                 │  ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │ Permissions                                 3 active
  ? digest               │ A permission skips a question. It does not check
     9m  Which channel?  │ what the bot then does.
❯ ? hello                │
     2m  Delete last ye… │ ❯ hello · this exact command    until tomorrow 21:14
                         │     rm -r tmp/cache
 FAILED  1               │     Used 3 of 20 times, last 14:10
  × nightly-report       │
     4m  error           │   digest · post to #releases             until 23:40
                         │     You do not see the text first.
 WORKING  1              │     Not used yet
  ◐ builder              │
     NO QUESTIONS  Run … │   builder · every question               until 22:10
                         │     Pay, send, merge, deploy, secrets and questions
 IDLE  1                 │     without a yes still ask.
  ○ archive              │     Used 5 of 20 times, last 21:02
     disabled            │
                         │ Ended
                         │   archive · this exact command       archive changed
────────────────────────────────────────────────────────────────────────────────
 PERMISSIONS    x Take back    Enter Last use    ↑↓ Move    Esc Back
```

60 columns. The page is 34 cells wide and takes the rows of 32 columns:
```text w60
 BOTS    2 need you  1 failed          Ctrl+N Next question
────────────────────────────────────────────────────────────
 BOTS  5                 │  ? hello ×
─────────────────────────┼──────────────────────────────────
 NEEDS YOU  2            │ Permissions             3 active
  ? digest               │ A permission skips a question.
     9m  Which channel?  │ It does not check what the bot
❯ ? hello                │ then does.
     2m  Delete last ye… │
                         │ ❯ hello · this exact command
 FAILED  1               │     until tomorrow 21:14
  × nightly-report       │     rm -r tmp/cache
     4m  error           │     Used 3 of 20 times, last
                         │     14:10
 WORKING  1              │
  ◐ builder              │   digest · post to #releases
     NO QUESTIONS  Run … │     until 23:40
                         │     You do not see the text
 IDLE  1                 │     first.
  ○ archive              │     Not used yet
     disabled            │
                         │   builder · every question
                         │     until 22:10
                         │   ↓ 8 more lines
────────────────────────────────────────────────────────────
 PERMISSIONS    x Take back    Enter Last use    Esc Back
```

46 columns:
```text w46
 BOTS  2 need you  1 failed       Ctrl+N Next
──────────────────────────────────────────────
 Permissions                         3 active
 A permission skips a question. It does not
 check what the bot then does.

 ❯ hello · this exact command
     until tomorrow 21:14
     rm -r tmp/cache
     Used 3 of 20 times, last 14:10

   digest · post to #releases     until 23:40
     You do not see the text first.
     Not used yet

   builder · every question       until 22:10
     Pay, send, merge, deploy, secrets and
     questions without a yes still ask.
     Used 5 of 20 times, last 21:02

 Ended
   archive · this exact command
     archive changed
──────────────────────────────────────────────
 PERMISSIONS    x Take back    Esc Back
```

32 columns:
```text w32
 2 need you         Ctrl+N Next
────────────────────────────────
 Permissions           3 active
 A permission skips a question.
 It does not check what the bot
 then does.

 ❯ hello · this exact command
     until tomorrow 21:14
     rm -r tmp/cache
     Used 3 of 20 times, last
     14:10

   digest · post to #releases
     until 23:40
     You do not see the text
     first.
     Not used yet

   builder · every question
     until 22:10
     Pay, send, merge, deploy,
     secrets and questions
     without a yes still ask.
     Used 5 of 20 times, last
     21:02

 Ended
   archive · this exact command
     archive changed
────────────────────────────────
 x Take back  Esc Back
```

`x` asks once, in the row itself:
```text w80
 ❯ hello · this exact command    until tomorrow 21:14
     rm -r tmp/cache
     Used 3 of 20 times, last 14:10
     Take this back? hello asks again next time.

 PERMISSIONS    Enter Take back    Esc Keep
```

After `Enter` one line at the foot of the page says what happened, one of these:
```text w54
 ✓ Taken back. hello asks again next time.
 ✓ Taken back. 1 question is open again.
 ✓ Taken back. hello is already at work on it.
   / stop ends the run.
```

None yet:
```text w54
 Permissions                                 0 active
 A permission skips a question. It does not check
 what the bot then does.

 None. A question offers one when it can be skipped
 safely.
```

- Order: the one that ends first stands last, so the longest reach is on top. Ended ones of the last 24 hours follow, at most five, with the reason: `time was up`, `used 20 times`, `taken back`, `archive changed`, `another checkout`.
- `Enter Last use` opens the steps of the run that used it last. On one that was not used it opens the question it came from.
- The command stands in one row, cut with `…`. `Enter` and the question it came from show it whole. It is kept without stored secrets.
- `post to #releases` covers each post to that one place. The next text is not known, so the row says that nobody reads it first.
- `every question` is the pass that lets a bot work without asking. A question without a yes is one with replies, a question word or an `or` (change 5 in section 2.13). The pass ends after 20 answers too (`GRANT_MAX_USES`), so a bot that asks in a loop meets a person again. Its bot shows `NO QUESTIONS` in the bots list in place of its age.
- Bold: the title, the name of the picked row. Text ink: name and end. `dim`: the command and the use. `faint`: the ended ones. The picked row stands on the selection band.
- More rows than fit: `↓ 6 more lines`, as on Health. Loading: `Reading the permissions.` A failed read: `The permissions could not be read. Nothing here is proof that none stands.`
- Source: `bots grants list --all --json` and `bots grants revoke <id> --json`. Bot, kind, `target`, times, `itemId`, `question`, `uses`, `lastUsedAt`, `lastRunId`, `state` and `endedBecause` are in the tree now. New: `covers` and the action on each row.

**What builders must keep.** The page takes a permission back and cannot give one. A permission is only born beside a yes on an open question. The app gives it no longer than `maxHours`.

**The pass for every question** leaves the card. The decided card has three answers. It stays where a rare thing belongs: `/`, `no questions`, `yes to this one and no questions for 1 h`, offered only while a question is open that can take it, with the confirm line the menu already has. That line says `20 times at most` too.

---

## 4. Thinking and steps

### 4.1 What a thought looks like

- Mark `✻`, the word `Thinking`, at the right edge `summary` and the time when the runtime sent one.
- Each row of its text starts with `│` in the `rule` ink. The words are italic in `dim`. Tool output stays upright and has no bar. So a thought reads as a thought in mono, in ASCII and when the window cuts off its first row.
- Thinking, speech and the final answer are drawn as Markdown, by `markdown::render`: bold, lists and code. No link and no command in them can be clicked. Tool output, titles and changed lines stay plain text.
- A thought arrives whole, when it is finished. That rule of the recorder stays, since a secret in two halves would slip through.

| Window of the steps view | Rows of a folded thought or speech |
|---|---|
| from 60 columns and 24 rows | 10 |
| smaller | 6 |
| 24x8 | 2 |

One hidden row is shown and never announced as `▸ 1 more line`. The last step has no blank row under it.

### 4.2 In the chat, while a run works

The newest thought always stands in the block, plus the last steps: four entries in all from a page of 54 cells, three below. The thought counts as one entry. It takes two rows from 54 cells when the window has 24 rows, else one.

120 columns:
```text w120
 BOTS    1 needs you  1 failed                                                                     Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  5                            │  ◐ builder ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  1                       │ Schedule   On demand
  ? digest                          │
     9m  Which channel?             │ 21:02  You
                                    │        Fix the empty address form
 FAILED  1                          │
  × nightly-report                  │ 21:02  ⠦ working 12m · 38 steps                                      Ctrl+T Steps
     4m  error                      │        ✻ Think  I will check how the lookup client reports a timeout before I
                                    │                 change the form.
 WORKING  2                         │        ✓ Edit   src/checkout/address-form.tsx                               +3 -1
❯ ◐ builder                         │        × Run    npm run lint                                               exit 1
     12m  Run npm run build         │        ◐ Run    npm run build                                                 41s
  ◐ docs-sweep                      │
     3m  Think The install page st… │
                                    │
 IDLE  1                            │
  ○ archive                         │
     disabled                       │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ ❯ Message builder
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 WRITE    Enter Queue    Esc Read    Ctrl+C Stop    Tab Bots    / Commands
```

80 columns:
```text w80
 BOTS    1 needs you  1 failed                             Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  5                 │  ◐ builder ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  1            │ Schedule   On demand
  ? digest               │
     9m  Which channel?  │ 21:02  You
                         │        Fix the empty address form
 FAILED  1               │
  × nightly-report       │ 21:02  ⠦ working 12m · 38 steps         Ctrl+T Steps
     4m  error           │        ✻ Think I will check how the lookup client
                         │                reports a timeout before I change th…
 WORKING  2              │        ✓ Edit  address-form.tsx                +3 -1
❯ ◐ builder              │        × Run   npm run lint                   exit 1
     12m  Run npm run b… │        ◐ Run   npm run build                     41s
  ◐ docs-sweep           │
     3m  Think The inst… │
                         │
 IDLE  1                 │
  ○ archive              │
     disabled            │ ────────────────────────────────────────────────────
                         │ ❯ Message builder
────────────────────────────────────────────────────────────────────────────────
 WRITE    Enter Queue    Esc Read    Ctrl+C Stop    Tab Bots    / Commands
```

60 columns. The page is 34 cells wide and takes the rows of 32 columns:
```text w60
 BOTS    1 needs you  1 failed         Ctrl+N Next question
────────────────────────────────────────────────────────────
 BOTS  5                 │  ◐ builder ×
─────────────────────────┼──────────────────────────────────
 NEEDS YOU  1            │ Schedule   On demand
  ? digest               │
     9m  Which channel?  │ 21:02  You
                         │   Fix the empty address form
 FAILED  1               │
  × nightly-report       │ 21:02  ⠦ working 12m      Ctrl+T
     4m  error           │   ✻ Think I will check how the…
                         │   × Run   npm run lint    exit 1
 WORKING  2              │   ◐ Run   npm run build      41s
❯ ◐ builder              │
     12m  Run npm run b… │
  ◐ docs-sweep           │
     3m  Think The inst… │
                         │
 IDLE  1                 │
  ○ archive              │ ────────────────────────────────
     disabled            │ ❯ Message builder
────────────────────────────────────────────────────────────
 WRITE    Enter Queue    Esc Read    Ctrl+C Stop    Tab Bots
```

46 columns:
```text w46
 BOTS  1 needs you  1 failed      Ctrl+N Next
──────────────────────────────────────────────
  ◐ builder ×
 ────────────────────────────────────────────
 21:02  You
   Fix the empty address form

 21:02  ⠦ working 12m            Ctrl+T Steps
   ✻ Think I will check how the lookup clien…
   × Run   npm run lint                exit 1
   ◐ Run   npm run build                  41s

 ────────────────────────────────────────────
 ❯ Message builder
──────────────────────────────────────────────
 WRITE    Enter Queue    Esc Read    Ctrl+C
```

32 columns:
```text w32
 1 needs you        Ctrl+N Next
────────────────────────────────
  ◐ builder ×
 ──────────────────────────────
 21:02  You
   Fix the empty address form

 21:02  ⠦ working 12m    Ctrl+T
   ✻ Think I will check how th…
   × Run   npm run lint  exit 1
   ◐ Run   npm run build    41s

 ──────────────────────────────
 ❯ Message builder
────────────────────────────────
 WRITE  Enter Queue  Esc Read
```

- First column: mark, then the verb in `dim` (`Think`, `Says`, `Edit`, `Run`, `Read`, `Search`, `Model`), then the words. The thought is italic.
- For a thought the row skips a heading line and takes the last sentence that fits, since that says what the bot does next. For speech it takes the first rendered line that has words. So no `**` is ever drawn.
- A click on a row or on `Ctrl+T Steps` opens the steps on that row.
- These frames show a message sent from this window. So `⠦` moves in the row of the run and `Enter` queues the next message. A run that a schedule or another window started has `◐` there and `Enter Send`. All other words are the same.
- `Esc Read` leaves the box and the run goes on. `Ctrl+C Stop` asks and `Enter` ends the run (section 1.3).
- The day lines in a talk stay. A line that says `Today` or the date stands above the first row of each day, also where a frame in this file leaves it out.
- Below 60 columns the schedule row is hidden, so the talk starts one row higher. The bots list shows the schedule on the line of a scheduled bot.

### 4.3 The steps view, while a run works

120 columns, beside the list:
```text w120
 BOTS    1 needs you  1 failed                                                                     Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  5                            │ LIVE    checkout-builder    Claude Code · 12m
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  1                       │ 12:41  ✻ Thinking                                                   summary · 12s
  ? digest                          │          │ Looking at the address form
     9m  Which channel?             │          │ The address form has no error state yet. I will check how the lookup
                                    │          │ client reports a timeout before I change the form.
 FAILED  1                          │
  × nightly-report                  │ 12:41  ✓ Read   src/checkout/address-form.tsx                           212 lines
     4m  error                      │ 12:42  ✓ Run    npm test -- address-form                            exit 0 · 8.2s
                                    │          31 tests passed
 WORKING  2                         │          ▸ 46 more lines
❯ ◐ checkout-builder                │
     12m  Last: Run npm run lint    │ 12:43  ✓ Edit   src/checkout/address-form.tsx                               +3 -1
  ◐ docs-sweep                      │            42 - if (!result) return null;
     3m  Think The install page st… │            42 + if (result.timedOut) {
                                    │            43 +   return <AddressRetry />;
 IDLE  1                            │            44 + }
  ○ archive                         │
     disabled                       │ 12:44  × Run    npm run lint                                        exit 1 · 4.0s
                                    │          1 error, 1 warning
                                    │          ▸ 25 more lines
                                    │
                                    │ 12:45  ◐ Model  thinking or writing                                           41s
                                    │
                                    │
                                    │
                                    │
                                    │
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ◐ working 12m · 38 steps                                                                          following the newest
 LIVE    Enter Open    ↑↓ Move    Esc Back    Ctrl+C Stop    Ctrl+O Open all
```

100 columns, beside the list:
```text w100
 BOTS    1 needs you  1 failed                                                 Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  5                      │ LIVE    checkout-builder    Claude Code · 12m
──────────────────────────────┼─────────────────────────────────────────────────────────────────────
 NEEDS YOU  1                 │ 12:41  ✻ Thinking                                     summary · 12s
  ? digest                    │          │ Looking at the address form
     9m  Which channel?       │          │ The address form has no error state yet. I will check
                              │          │ how the lookup client reports a timeout before I change
 FAILED  1                    │          │ the form.
  × nightly-report            │
     4m  error                │ 12:41  ✓ Read   src/checkout/address-form.tsx             212 lines
                              │ 12:42  ✓ Run    npm test -- address-form              exit 0 · 8.2s
 WORKING  2                   │          31 tests passed
❯ ◐ checkout-builder          │          ▸ 46 more lines
     12m  Last: Run npm run … │
  ◐ docs-sweep                │ 12:43  ✓ Edit   src/checkout/address-form.tsx                 +3 -1
     3m  Think The install p… │            42 - if (!result) return null;
                              │            42 + if (result.timedOut) {
 IDLE  1                      │            43 +   return <AddressRetry />;
  ○ archive                   │            44 + }
     disabled                 │
                              │ 12:44  × Run    npm run lint                          exit 1 · 4.0s
                              │          1 error, 1 warning
                              │          ▸ 25 more lines
                              │
                              │ 12:45  ◐ Model  thinking or writing                             41s
────────────────────────────────────────────────────────────────────────────────────────────────────
 ◐ working 12m · 38 steps                                                      following the newest
 LIVE    Enter Open    ↑↓ Move    Esc Back    Ctrl+C Stop    Ctrl+O Open all
```

80 columns:
```text w80
 LIVE    checkout-builder    Claude Code · 12m        1 needs you   Ctrl+N Next
────────────────────────────────────────────────────────────────────────────────
  ◐ checkout-builder    ? digest   ◐ docs-sweep   ✓ release-notes   +3

 12:41  ✻ Thinking                                                summary · 12s
          │ Looking at the address form
          │ The address form has no error state yet. I will check how the
          │ lookup client reports a timeout before I change the form.

 12:41  ✓ Read   src/checkout/address-form.tsx                        212 lines
 12:42  ✓ Run    npm test -- address-form                         exit 0 · 8.2s
          31 tests passed
          ▸ 46 more lines

 12:43  ✓ Edit   src/checkout/address-form.tsx                            +3 -1
            42 - if (!result) return null;
            42 + if (result.timedOut) {
            43 +   return <AddressRetry />;
            44 + }

 12:44  × Run    npm run lint                                     exit 1 · 4.0s
          1 error, 1 warning
          ▸ 25 more lines

 12:45  ◐ Model  thinking or writing                                        41s




────────────────────────────────────────────────────────────────────────────────
 ◐ working 12m · 38 steps                                  following the newest
 LIVE    Enter Open    ↑↓ Move    Esc Back    Ctrl+C Stop    Ctrl+O Open all
```

60 columns. Clocks and tabs stay. The program and its time go from the title, since the time stands in the status row:
```text w60
 LIVE    checkout-builder         1 needs you   Ctrl+N Next
────────────────────────────────────────────────────────────
  ◐ checkout-builder    ? digest   ◐ docs-sweep   +4

 12:41  ✻ Thinking                            summary · 12s
          │ Looking at the address form
          │ The address form has no error state yet. I will
          │ check how the lookup client reports a timeout
          │ before I change the form.

 12:41  ✓ Read   src/checkout/address-form.tsx    212 lines
 12:42  ✓ Run    npm test -- address-form     exit 0 · 8.2s
          31 tests passed
          ▸ 46 more lines

 12:43  ✓ Edit   src/checkout/address-form.tsx        +3 -1
            42 - if (!result) return null;
            42 + if (result.timedOut) {
            43 +   return <AddressRetry />;
            44 + }

 12:44  × Run    npm run lint                 exit 1 · 4.0s
          1 error, 1 warning
          ▸ 25 more lines

 12:45  ◐ Model  thinking or writing                    41s

────────────────────────────────────────────────────────────
 ◐ working 12m · 38 steps              following the newest
 LIVE    Enter Open    Esc Back    Ctrl+C Stop    Ctrl+O
```

46 columns:
```text w46
 LIVE  checkout-builder   1 needs you  Ctrl+N
──────────────────────────────────────────────
 ✻ Thinking                     summary · 12s
   │ Looking at the address form
   │ The address form has no error state yet.
   │ I will check how the lookup client
   │ reports a timeout before I change the
   │ form.

 ✓ Read  address-form.tsx           212 lines
 ✓ Run   npm test -- address-form        8.2s
   31 tests passed
   ▸ 46 more lines

 ✓ Edit  address-form.tsx               +3 -1
   - if (!result) return null;
   + if (result.timedOut) {
   ▸ 2 more lines

 × Run   npm run lint                  exit 1
   1 error, 1 warning
   ▸ 25 more lines

 ◐ Model thinking or writing              41s



──────────────────────────────────────────────
 ◐ working 12m · 38 steps              newest
 LIVE    Enter Open    Esc Back    Ctrl+C Stop
```

32 columns. The count of steps gives way to who needs you:
```text w32
 LIVE  checkout-builder
────────────────────────────────
 ✻ Thinking                 12s
   │ Looking at the address
   │ form
   │ The address form has no
   │ error state yet. I will
   │ check how the lookup
   │ client reports a timeout
   │ before I change the form.

 ✓ Read  address-fo…  212 lines
 ✓ Run   npm test -- add…  8.2s
   31 tests passed
   ▸ 46 more lines

 ✓ Edit  address-form.t…  +3 -1
   - if (!result) return null;
   + if (result.timedOut) {
   ▸ 2 more lines

 × Run   npm run lint    exit 1
   1 error, 1 warning
   ▸ 25 more lines

 ◐ Model at work            41s



────────────────────────────────
 ◐ working 12m      1 needs you
 LIVE  Enter Open  Esc Back
```

- The title no longer says `Esc Back to chat`. Its place goes to who needs you, which is lost below 100 columns today.
- Bold: `LIVE`, the bot, the title of the picked step. `mark_*` inks for the marks. `failed` red on the mark, the fact and the last lines of a failed step. Green and red for changed lines. `faint` for clocks, facts and `▸` rows.
- Keys as built: `Ctrl+F` finds, `n` and `N` step, `c` copies, `i` opens the run detail, `Alt+J` and `Alt+K` go to another bot. They stand in the help and in the footer only where there is room, after `Ctrl+C Stop`.
- A click on a step picks and opens it, a second click folds it.

**The last row says what happens now**, from 3 seconds after the newest record, when no tool runs:
```text w80
 12:45  ◐ Model  thinking or writing                                        41s
 12:45  ◐ Model  waiting for the provider                                   41s
 12:45  ◐ Busy   no new step                                             1m 12s
```

```text w32
 ◐ Model at work            41s
 ◐ Model waiting            41s
 ◐ Busy  no new step     1m 12s
```

- `Model` only for Codex, Claude Code and Pi, which report a tool at its start. The second form while the newest record is a warning of the provider.
- `Busy` for OpenCode and Vibe, which report a tool when it is done. We cannot know what runs there.
- `thinking or writing` and never `thinking` alone, since nobody tells us which.

**Scrolled back.** The view holds still and counts:
```text w80
────────────────────────────────────────────────────────────────────────────────
 ◐ working 12m · step 3 of 38                       ↓ 14 new steps   End Newest
 LIVE    Enter Open    ↑↓ Move    Esc Back    Ctrl+C Stop    Ctrl+O Open all
```

```text w46
──────────────────────────────────────────────
 ◐ step 3 of 38         ↓ 14 new   End Newest
 LIVE    Enter Open    Esc Back    Ctrl+C Stop
```

`End Newest` can be clicked, since a Mac laptop has no such key. `g` is not added.

### 4.4 A long thought, folded and opened

46 columns, folded:
```text w46
 ✻ Thinking                     summary · 12s
   │ Looking at the address form
   │ The address form has no error state yet.
   │ The lookup client can fail in three
   │ ways:
   │ • the server answers with an error
   │ • the answer takes longer than 5 seconds
   │ ▸ 5 more lines
```
46 columns, opened with `Enter` or a click:
```text w46
 ✻ Thinking                     summary · 12s
   │ Looking at the address form
   │ The address form has no error state yet.
   │ The lookup client can fail in three
   │ ways:
   │ • the server answers with an error
   │ • the answer takes longer than 5 seconds
   │ • the postcode is not known
   │ Only the third one is handled. I will
   │ look at the client first, then add one
   │ state for all three and write a test for
   │ each of them.
```
80 columns, opened:
```text w80
 12:41  ✻ Thinking                                                summary · 12s
          │ Looking at the address form
          │ The address form has no error state yet. The lookup client can fail
          │ in three ways:
          │ • the server answers with an error
          │ • the answer takes longer than 5 seconds
          │ • the postcode is not known
          │ Only the third one is handled. I will look at the client first,
          │ then add one state for all three and write a test for each of them.
```
32 columns, folded:
```text w32
 ✻ Thinking                 12s
   │ Looking at the address
   │ form
   │ The address form has no
   │ error state yet. The
   │ lookup client can fail in
   │ three ways:
   │ ▸ 12 more lines
```

On an open step the footer says `Enter Fold`.

`Ctrl+O` opens every step of the run and folds them all again. The picked step keeps its place, and a view that follows the newest step goes on following it:
```text w80
 LIVE    Enter Fold    ↑↓ Move    Esc Back    Ctrl+C Stop    Ctrl+O Fold all
```

A text the recorder had to cut says so in its place, as today: `(middle cut, 214 lines)`.

### 4.5 A finished run

In the chat, 80, 46 and 32 columns:
```text w54
 21:02  ✓ done in 12m · 38 steps         Ctrl+T Steps

 21:14  builder
        The form now shows a retry state when the
        lookup times out. 32 tests pass.
```

```text w46
 21:02  ✓ done in 12m            Ctrl+T Steps

 21:14  builder
   The form now shows a retry state when the
   lookup times out. 32 tests pass.
```

```text w32
 21:02  ✓ done in 12m    Ctrl+T

 21:14  builder
   The form now shows a retry
   state when the lookup times
   out. 32 tests pass.
```

The steps, 80 columns:
```text w80
 STEPS    checkout-builder    Claude Code · 17m       1 needs you   Ctrl+N Next
────────────────────────────────────────────────────────────────────────────────
  ✓ checkout-builder    ? digest   ◐ docs-sweep   ✓ release-notes   +3

 12:44  × Run    npm run lint                                     exit 1 · 4.0s
          1 error, 1 warning
          ▸ 25 more lines

 12:46  ✓ Run    npm run lint                                     exit 0 · 3.8s
          no problems

 12:50  ● Final answer
          The form now shows a retry state when the lookup times out. 32 tests
          pass.





────────────────────────────────────────────────────────────────────────────────
 ✓ done in 17m · 61 steps · 1 failed step · 88k tokens               end of run
 STEPS    Enter Open    ↑↓ Move    Ctrl+O Open all    i Run detail    Esc Back
```
46 columns:
```text w46
 STEPS  checkout-builder  1 needs you  Ctrl+N
──────────────────────────────────────────────
 × Run   npm run lint                  exit 1
   1 error, 1 warning
   ▸ 25 more lines

 ✓ Run   npm run lint                  exit 0
   no problems

 ● Final answer
   The form now shows a retry state when the
   lookup times out. 32 tests pass.



──────────────────────────────────────────────
 ✓ done in 17m · 61 steps                 end
 STEPS    Enter Open    Ctrl+O    Esc Back
```
32 columns:
```text w32
 STEPS  checkout-builder
────────────────────────────────
 × Run   npm run lint    exit 1
   1 error, 1 warning
   ▸ 25 more lines

 ✓ Run   npm run lint    exit 0
   no problems

 ● Final answer
   The form now shows a retry
   state when the lookup times
   out. 32 tests pass.




────────────────────────────────
 ✓ done in 17m      1 needs you
 STEPS  Enter Open  Esc Back
```

- `LIVE` turns to `STEPS` when the run ends, in the title and in the chip.
- `Ctrl+T Steps` stands on the line of the run, in the talk and in the footer of the run detail.
- An older run: `/`, `steps`, `Enter`. That is three moves, each named on screen.
```text w54
 Commands                                     1 of 31

 / steps

   steps               read the steps of the last run
   steps 2h ago        ✓ done in 9m · 22 steps
   steps yesterday     × failed after 4m · Postcheck…
```
- The whole talk (`Ctrl+O` on the page) keeps showing messages. Its last row is `Ctrl+T Steps    ↑↓ Scroll    Esc Back`, since Claude Code users look for the steps behind that key.
- A run from before the steps were kept:
```text w80
 STEPS    archive    21 Dec 09:14                                    2 need you
────────────────────────────────────────────────────────────────────────────────
        No steps were kept for this run. Its answer and its outcome are in the
        run detail.





────────────────────────────────────────────────────────────────────────────────
 ✓ done in 9m
 STEPS    i Run detail    Esc Back
```
- **Reading and failed.** While the first read runs the view says `Reading the steps.` in `dim` on its first row. When it fails, 80 and 32 columns:
```text w80
 STEPS    checkout-builder                            1 needs you   Ctrl+N Next
────────────────────────────────────────────────────────────────────────────────
  ? checkout-builder    ? digest   ◐ docs-sweep   ✓ release-notes   +3

        The steps could not be read. The run is not affected.


────────────────────────────────────────────────────────────────────────────────
 STEPS    i Run detail    Esc Back
```

```text w32
 STEPS  checkout-builder
────────────────────────────────
 The steps could not be read.
 The run is not affected.


────────────────────────────────
                    1 needs you
 STEPS  i Run detail  Esc Back
```

- It is read again every few seconds, as the view does while a run works. When older steps were read already they stay and the same words stand in the status row in place of the count.

### 4.6 A run that stopped to ask

80 columns:
```text w80
 STEPS    checkout-builder    Claude Code · 19m                      2 need you
────────────────────────────────────────────────────────────────────────────────
  ? checkout-builder    ? digest   ◐ docs-sweep   ✓ release-notes   +3

 12:44  × Run    npm run lint                                     exit 1 · 4.0s
          1 error, 1 warning
          ▸ 25 more lines

 12:52  ? Asks   Widen the scope or split it?




────────────────────────────────────────────────────────────────────────────────
 ? asked you a question · 44 steps · 1 failed step
 STEPS    Ctrl+N Answer    Enter Open    ↑↓ Move    Esc Back
```
46 columns:
```text w46
 STEPS  checkout-builder           2 need you
──────────────────────────────────────────────
 × Run   npm run lint                  exit 1
   1 error, 1 warning
   ▸ 25 more lines

 ? Asks  Widen the scope or split it?




──────────────────────────────────────────────
 ? asked you a question · 44 steps
 STEPS    Ctrl+N Answer    Esc Back
```
32 columns:
```text w32
 STEPS  checkout-builder
────────────────────────────────
 × Run   npm run lint    exit 1
   1 error, 1 warning
   ▸ 25 more lines

 ? Asks  Widen the scope or sp…




────────────────────────────────
 ? asked you a question
 STEPS  Ctrl+N Answer  Esc Back
```

- The question is the last row, with `Ctrl+N Answer` as the first key. It opens this bot's own question and not another one. This one offers a choice, so its card has `Your answer` and no `Yes` (section 2.9).
- The mark, the verb and the status are orange. `Alt+N Answer` beside `◐ working` of a bot that did not ask is gone.

### 4.7 No thinking to show

A line is drawn only when it is known. It stands on top of the steps in `dim` and never while the run works:
```text w80
  ✻ This model does not share its thinking. It used 1,204 thinking tokens.

  ✻ The model reported no thinking in this run.

  ✻ No thinking arrived in this run.
```

| Known | Line |
|---|---|
| a withheld record and nothing shared. Also thinking tokens above 0 and no text | the first. Without a count its second sentence goes |
| the run ended with 0 thinking tokens | the second |
| the run ended and no count came | the third |
| some thoughts came and one was withheld | that thought as a row of its own, see here |
```text w80
 12:41  ✻ Thinking                                                   not shared
 12:41  ✓ Read   src/checkout/address-form.tsx                        212 lines
```

`This model does not share its thinking.` does not appear for Codex today, since an empty summary sends no record. The token count closes that gap.

### 4.8 A subagent

Its steps stand under its row, two cells in. Below 60 columns the mark gives way to `⎿` and the fact tells how it ended:
```text w80
 12:46  ◐ Agent  check the lookup client                         running 1m 02s
 12:46  ⎿ ✓ Read   src/lookup/client.ts                                88 lines
 12:46  ⎿ ◐ Search timedOut in src/lookup                            running 4s
```

```text w32
 ◐ Agent check the loo…  1m 02s
 ⎿ Read  client.ts     88 lines
```

### 4.9 The bots list

25 columns beside the page and 46 columns alone:
```text w25
 WORKING  3
❯ ◐ builder
     12m  Run npm run b…
  ◐ docs-sweep
     3m  Think The inst…
  ◐ api-reviewer
     1m  Last: Run npm …
```

```text w46
 WORKING  3
❯ ◐ builder
     12m  Run npm run build
  ◐ docs-sweep
     3m  Think The install page still names …
  ◐ api-reviewer
     1m  Last: Run npm test
```

- `Think` with the first words of the thought in place of the bare word `Thinking`.
- `Last:` in front of a step that has ended. Today a finished tool reads as the current one. While the last row of the steps view is `Model` or `Busy`, the list shows the last finished step this way.
- No news, no second row. An empty second row is not drawn.

### 4.10 What the runtime adds for this

| Drawn | New field |
|---|---|
| time of a thought | `ms` on `thinking`: from `thinking_duration_ms` of Claude Code and `part.time` of OpenCode. The other three leave it out and no time is drawn |
| `summary` for Pi | `form: summary`, once a real session shows how to tell it from the full text |
| `Think  The install page` | the first line of the thought as `progress.step.title` |
| `Last:` | `progress.step.running` |

---

## 5. The four approved points

### 5.1 Evidence inside a question

Drawn in sections 2.2 to 2.8. One word differs from the approved plan of today: the label is `Command`, `Details` or `Plan` in place of `Will run`, since a yes starts a new run and the app cannot promise the deed. Dashed rules stand around it, as Claude Code shows a command. The change opens to its lines and is not only a count.

### 5.2 An answered bot is not shown as done

Before, 80 columns, recorded:
```text w54
 DONE  2                 │
❯ ✓ hello                │ 21:10  ◐ run working
     2m  Waiting for yo… │
  ✓ archive              │   ✓ Approved once for hello
     1h  disabled        │
```
After, 80 columns:
```text w80
 BOTS    1 needs you  1 failed                             Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │  ◌ hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  1            │ 21:02  You
  ? digest               │        Clean up the dist folder
     9m  Which channel?  │
                         │ 21:12  ? asked you a question           Ctrl+T Steps
 FAILED  1               │
  × nightly-report       │ 21:14  ✓ You said yes           Ctrl+X Take back 10s
     4m  error           │        Delete last year's build folders?
                         │        rm -r dist/2025-*
 SCHEDULED  1            │
❯ ◌ hello                │
     Yes. Runs next.     │
                         │
 IDLE  1                 │ ────────────────────────────────────────────────────
  ○ archive              │ ❯ Message hello
────────────────────────────────────────────────────────────────────────────────
 WRITE    Enter Send    Esc Read    Tab Bots    / Commands
```
After, 46 columns, the list alone:
```text w46
 BOTS  1 needs you  1 failed      Ctrl+N Next
──────────────────────────────────────────────
 NEEDS YOU  1
  ? digest
     9m  Which channel?

 FAILED  1
  × nightly-report
     4m  error

 SCHEDULED  1
❯ ◌ hello
     Yes. Runs next.

 IDLE  1
  ○ archive
     disabled

──────────────────────────────────────────────
 BOTS    Enter Open    Tab Page    e Edit
```

| The last run asked and then | Group and mark | Second row |
|---|---|---|
| you answered, a run is queued | `SCHEDULED` `◌` | `Yes. Runs next.`, `No. Runs next.` or `Answered. Runs next.` |
| the question expired | `IDLE` `○` | `Question expired` |
| the question was withdrawn | `IDLE` `○` | `Question withdrawn` |
| you answered and nothing is queued | `IDLE` `○` | `Answered. No run queued.` |
| you took the answer back | `NEEDS YOU` `?` | the question again |

- The age of the old run is left out while these words stand.
- A bot at work stays under `WORKING`. A second open question keeps it under `NEEDS YOU`.
- A failed read proves nothing, so the bot keeps its old group then.
- New field `resumePending` on the bot in `bots status --json`, so the words do not flicker between the claim and the start of the run.

### 5.3 Health agrees with the list

Before: only bots with a state word that is not calm, headed `hello · held`, with `held by <item id>` under it. A bot under `FAILED` can be missing.

After, 80 columns:
```text w80
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  5                 │  ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │ Health                             4 bots to look at
  ? digest               │
     9m  Which channel?  │ ? digest
❯ ? hello                │   Waits for your answer, 9m
     2m  Delete last ye… │
                         │ ? hello
 FAILED  1               │   Waits for your answer, 2m
  × nightly-report       │
     4m  Postcheck fail… │ × nightly-report
                         │   Failed 4m ago: the postcheck failed
 WORKING  1              │   Next run tomorrow 02:00
  ◐ builder              │
     12m  Run npm run b… │ ○ archive
                         │   Schedule is not loaded
 IDLE  1                 │
  ○ archive              │
     disabled            │
                         │
────────────────────────────────────────────────────────────────────────────────
 HEALTH    ↑↓ Scroll    i Show ids    Esc Back
```
60 columns:
```text w60
 BOTS    2 need you  1 failed          Ctrl+N Next question
────────────────────────────────────────────────────────────
 BOTS  5                 │  ? hello ×
─────────────────────────┼──────────────────────────────────
 NEEDS YOU  2            │ Health         4 bots to look at
  ? digest               │
     9m  Which channel?  │ ? digest
❯ ? hello                │   Waits for your answer, 9m
     2m  Delete last ye… │
                         │ ? hello
 FAILED  1               │   Waits for your answer, 2m
  × nightly-report       │
     4m  Postcheck fail… │ × nightly-report
                         │   Failed 4m ago: the postcheck
 WORKING  1              │   failed
  ◐ builder              │   Next run tomorrow 02:00
     12m  Run npm run b… │
                         │ ○ archive
 IDLE  1                 │   Schedule is not loaded
  ○ archive              │
     disabled            │
────────────────────────────────────────────────────────────
 HEALTH    ↑↓ Scroll    i Show ids    Esc Back
```

46 columns:
```text w46
 BOTS  2 need you  1 failed       Ctrl+N Next
──────────────────────────────────────────────
 Health                     4 bots to look at

 ? digest
   Waits for your answer, 9m

 ? hello
   Waits for your answer, 2m

 × nightly-report
   Failed 4m ago: the postcheck failed
   Next run tomorrow 02:00

 ○ archive
   Schedule is not loaded


──────────────────────────────────────────────
 HEALTH    ↑↓ Scroll    i Show ids    Esc Back
```
32 columns:
```text w32
 2 need you         Ctrl+N Next
────────────────────────────────
 Health       4 bots to look at

 ? digest
   Waits for your answer, 9m

 ? hello
   Waits for your answer, 2m

 × nightly-report
   Failed 4m ago: the postcheck
   failed
   Next run tomorrow 02:00

 ○ archive
   Schedule is not loaded

────────────────────────────────
 HEALTH  i Show ids  Esc Back
```

- Same marks, same order and same bots as `NEEDS YOU` and `FAILED` in the list. Any other bot only with a setup fault.
- First row the cause, then the next run, then the faults and the fix command in full.
- `i` shows ids and job names, off each time the page opens. The fix command is never hidden.
- Calm: `Every bot is fine.` and `0 bots to look at` is not drawn.
- Mark and name as in the list, name in text ink, the rows under it in `dim`.

### 5.4 The label in the footer tells the truth

From top to bottom: the bots list with a bot picked, the page while you do not type, the message box, the page and the message box while the bot is at work, the message box while it waits for an answer, the menu, Health, the settings, the run detail and the help.

```text w80
 BOTS    Enter Open    ↑↓ Move    Tab Page    e Edit    p Pause    ? Help
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
 WRITE    Enter Send    Esc Read    Tab Bots    / Commands
 READ    Enter Type    Esc Bots    Ctrl+C Stop    ↑↓ Scroll    / Commands
 WRITE    Enter Queue    Esc Read    Ctrl+C Stop    Tab Bots    / Commands
 WRITE    Enter Answer    Esc Read    Tab Bots
 MENU    Enter Run    ↑↓ Move    Esc Back
 HEALTH    ↑↓ Scroll    i Show ids    Esc Back
 SETTINGS    ↑↓ Scroll    Esc Back
 RUN    Esc Back    Ctrl+T Steps    ↑↓ Scroll    a Ask why
 HELP    ↑↓ Scroll    Esc Back
```

46 columns, page and message box:
```text w46
 READ    Enter Type    Esc Bots    / Commands
```

```text w46
 WRITE    Enter Send    Esc Read    Tab Bots
```

- One label per action in the key table. No screen words a key again.
- `e Edit` and `p Pause` stand here and no longer in the schedule line.
- `Enter Queue` stands there while a message of yours is out. While a scheduled run is at work it is `Enter Send`.
- `Ctrl+J New line` stands in the help and not here. The keys that matter more take the room.

---

## 6. Repairs of the rest of the app

### 6.1 A letter on the page is text

| | Before | After |
|---|---|---|
| `Enter` on a bot | opens its page to read. A letter is then a command: `py` pauses the bot, `e` opens the editor | puts you in the message box |
| a letter on the page (`READ`) | `e` `p` `t` `d` `r` `a` run a command | starts the message with that letter |
| edit, pause, ask why | on the page and in the list | in the list and in the menu |
| rename, fields, refresh | on the page | in the menu |
| `y` on a confirm line of the menu | confirms | does nothing, only `Enter` does |

`/` and `?` keep their meaning on an empty box. `↑↓` scroll in `READ`. A waiting question still opens by itself when the box is empty. It takes no key in its first quiet second, and a letter goes to the message box at any time (section 2.1).

The confirm line of the menu, before and after:
```text w54
 Send bots pause -- digest? Nothing is sent before
 Enter or y.
```

```text w80
 Pause digest?  Its schedule stops until you resume it
   bots pause -- digest

 MENU    Enter Yes    Esc Back
```

### 6.2 The header

Before:
```text w80
 BOTS    Alt+N Next question   2 need you  1 failed          Updated 0s ago
```
After:
```text w80
 BOTS    2 need you  1 failed                              Ctrl+N Next question
```

Nothing waits and the last read is old:
```text w80
 BOTS                                                            Updated 2m ago
```

`Ctrl+N` works in a Mac terminal that keeps Option for itself. `Alt+N` does not.

### 6.3 A finished run can be found again

Before:
```text w54
 21:02  ✓ 5 steps in 12m
 21:14  hello
        All fixed. The form now has a retry state.
```
After:
```text w54
 21:02  ✓ done in 12m · 38 steps         Ctrl+T Steps

 21:14  builder
        The form now shows a retry state when the
        lookup times out. 32 tests pass.
```

### 6.4 Thinking

Before, in the chat and in the live view:
```text w54
 21:02  ◐ working 12m · 5 steps         Ctrl+T Live
        ◦ I will check **how** the lookup client r…
        ✓ Edit  address-form.tsx              +3 -1
```

```text w80
 12:41  ◦ Thinking, summary
          The address form has no error state yet. I will check how the lookup
          client reports a timeout before I change the form.
```
After: sections 4.2 and 4.3.

### 6.5 Hints that were not true

| Where | Before | After |
|---|---|---|
| working line while you read | `Esc to stop` | no key in the line. The footer has `Ctrl+C Stop` while the bot is at work |
| schedule line while you write | `e Edit  p Pause` | the schedule alone |
| preview of a bot | `❯ Enter to type` | no message box in a preview |
| message box while a question waits | `❯ Message hello`, `Enter Send` | `❯ Answer hello`, `Enter Answer` |
| question card | `1-9 pick`, `1-3 picks a reply` | the numbers stand in front of the answers |

### 6.6 The live view

Before, title and foot:
```text w80
 LIVE    checkout-builder    Claude Code · 10m                 Esc Back to chat
────────────────────────────────────────────────────────────────────────────────
 ? waits for your answer · 44 steps · 1 failed step                Alt+N Answer
 LIVE    Up/Down Pick    Enter Open    Esc Back
```
After: section 4.6.

### 6.7 The question card

Before. The key line stands twice, `REVIEW` is a chip and a word and the last words are cut:
```text w80
┌─ DECISION  2 of 2 ───────────────────────────────┐
│ hello asks                        Expires in 23h │
│ Ship the release?                                │
│                                                  │
│ ❯ 1  Approve once                                │
│   2  Deny                                        │
│   3  Type an answer                              │
│                                                  │
│ REVIEW   Approve once for hello. Nothing sent y… │
│ Enter Send approval once       Esc Change answer │
└──────────────────────────────────────────────────┘
Close the question to write to hello.

 REVIEW    Enter Send approval once    Esc Change answer    Tab Back to bots
```
After: section 2.3.

### 6.8 One run, one set of words

One function gives mark and words. List, page, menu, steps view and run detail call it.

| State | Before, five ways | After, everywhere |
|---|---|---|
| works | `run working`, `working 12m`, `working… 3s` | `◐ working 12m · 38 steps` |
| finished | `Scheduled run finished in 12s`, `5 steps in 12m`, `done in 17m`, `DONE` | `✓ done in 12m · 38 steps` |
| failed | `error`, `failed: executor exited 1`, `FAILED` | `× failed after 4m · Postcheck failed` |
| asked | `hello asks · Decision`, `stopped, Waiting for your…` | `? asked you a question` |
| you stopped it | `⊘ stopped` | `⊘ stopped after 3m` |

Facts go whole when the row is narrow: first the count, then the reason, never the time. The list shows only the last part, since the mark says the rest.

A run you stopped keeps its own mark `⊘` and its word `stopped` everywhere. In the list its bot still stands under the heading `FAILED` and counts there, since that run did not finish either.

### 6.9 The first screen

Before, 80 columns, part of it:
```text w80
 NEEDS YOU  2            │
  ? digest               │
     9m  Which channel?  │
  ? hello                │
     2m  Ship the relea… │
                         │
 FAILED  1               │                    No bot chosen.
  × nightly-report       │       Press Tab and pick one in the bots list.
     4m  error           │
                         │              Tab            bots panel
 DONE  1                 │              ?              every key
  ✓ archive              │              / Ctrl+P       commands
     1h  disabled        │
────────────────────────────────────────────────────────────────────────────────
 WRITE    Enter type    Tab bots    ↑↓ scroll    / commands    ? help
```
After. No bot was remembered, so the list has the keys and the one that needs you most is picked:
```text w80
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  5                 │
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │ digest
❯ ? digest               │ Schedule   every day at 07:00
     9m  Which channel?  │
  ? hello                │ Today
     2m  Delete last ye… │
                         │ 21:05  ? asked you a question           Ctrl+T Steps
 FAILED  1               │
  × nightly-report       │ ? digest asks                         Expires in 23h
     4m  Postcheck fail… │   Which channel?
                         │
 WORKING  1              │
  ◐ builder              │
     12m  Run npm run b… │
                         │
 IDLE  1                 │
  ○ archive              │
     disabled            │
                         │
────────────────────────────────────────────────────────────────────────────────
 BOTS    Enter Open    ↑↓ Move    Tab Page    e Edit    p Pause    ? Help
```

- The right side is a preview: name, schedule, the last lines of the talk and the open question. `Enter` opens the bot and its card.
- Below 60 columns the list alone, as today.
- A repository without bots keeps today's welcome.

### 6.10 Help

Before, the first rows:
```text w54
 Tab bots                Give the keys to the bots
                         panel
 ↑↓ scroll               Scroll the text one row
                         up or down
 Enter type              Start typing a message to
                         the bot
   ↓ 131 more lines · PgDn
```
After, on the page of 80 columns by 26 rows:
```text w54
 Help
 ↑↓  Enter    Pick a bot and open it
 Enter        Send your message
 Ctrl+N       Go to the next question
 Ctrl+T       Read each step of this bot
 Tab          Go between the bots and the page
 Ctrl+C       Stop this bot. Enter says yes
 Ctrl+D       Twice: leave the app, every run goes
              on
 /            Everything else, by name
 Esc          Go back one step

 All keys here
 Tab Bots                Give the keys to the bots
                         panel
 ↑↓ Scroll               Scroll the text one row up
                         or down
   ↓ 173 more lines

 HELP    ↑↓ Scroll    Esc Back
```

Below 46 columns the keys stand above their words. `/` and `Ctrl+P` are one entry.

### 6.11 Small things

| Before | After |
|---|---|
| `1 need you` | `1 needs you` |
| `Updated 4s ago` all day | from 60 seconds |
| the bot's name on the rule of the message box | gone from 60 columns, where the tab shows it. Below 60 it is in the placeholder |
| a quiet bot takes a second, empty row | one row |
| `✓ archive  disabled` under `DONE` | `○ archive`, `disabled` under `IDLE` |
| `BYPASS` in yellow | `NO QUESTIONS` in bold text ink |
| `none` on a closed card | no row |
| `git push rejected · r retry · a ask why` on a failed run in the talk | the reason alone. `a Ask why` stands in the list and in the run detail |

---

## 7. Open or refused

### 7.1 Decided here, the operator may turn it around

The operator sleeps. Each of these takes the recommended side and can be changed in one place.

| Point | Drawn | Instead |
|---|---|---|
| **What "don't ask again" covers for a command. This is less than the operator's words, "this kind of action for this bot"** | this exact command. A wider yes would allow a command nobody saw. The cost: a bot whose command changes each day keeps asking | the whole kind, beside a shown command. Drawn at the end of section 2.5, one value in the runtime |
| **What it covers for a post, a send or a share** | each one to the same place, since the next text is always new and an exact text would never fit again. The row and the page say that nobody sees the text first | no row 2 for messages, if the security review refuses this |
| Which commands can get one | those built from the short list in section 2.5, in practice a delete | also commands that start a file, with `Runs a file that can change.` on the card |
| The wait after an answer | 10 seconds for each answer from the app, so a wrong yes can be taken back | 5 seconds. Without a wait `Take back` would mostly come too late |
| The key that takes an answer back | `Ctrl+X`, only while nothing is typed. The app binds nothing to it and `x` takes back on the page of permissions too. In Claude Code it is a prefix, so section 2.11 catches the second key | `Ctrl+Z`, which suspends the app today |
| How long it starts at | 24 hours, `←→` shortens it. A nightly bot asks once a day, so one hour would never reach its next question | 1 hour |
| Stopping a run | `Ctrl+C` asks and `Enter` stops. `Esc` is one step back everywhere. Two times `Ctrl+C` leaves the app and never ends a run, because a bot works on alone and that press is the habit to close a window | `Esc Stop` in the message box as today, with the same question first |
| A command whose question names no known kind, such as `Run npm install?` | asks every time | a permission for the exact command, after a yes of the security review |
| Letters on the page | text | commands, as today |
| A switched off bot | `IDLE` | `DONE`, as today |
| The pass for every question | in the menu | a fourth row on the card |
| Tests as proof | no row. Nothing measures it for a question | later from the steps: the last command and its result |

### 7.2 For the security review

- Between the card and the new run the tree could change. The card shows what stood there when it was read. Nothing binds the yes to it.
- The bot words its own question and its own `[ARGS]`. It can ask for a small thing and do a larger one. Only its sandbox limits that, for a plain yes as well. The card says `Nobody checks that it does.` The page of permissions says `It does not check what the bot then does.`
- A bot can word an approval as a plain question to get a softer card. The answer then approves nothing and binds nothing. The sandbox is still the only limit.
- The list of commands that can get a permission is short and names what is safe. Everything else is `not-listed` and asks, a script such as `./clean.sh` among it. Decided: any `$` takes a command off the list, also inside single quotes. A permission binds the text, and the value of a variable is not in the text. The reason is `not-listed` too.
- A permission for one place lets a bot send any text there, 20 times at most. A run that read text from outside asks all the same (`injection-warning`).
- The item holds the action with its secrets taken out. No yes and no permission is given for such a text, so a digest of two different commands that look the same after that opens nothing.
- The kinds of a command come from one short table (section 2.5). A tool that is not in it, such as an own script, names no kind. Then the card has the dim row and no permission is offered.
- A chat approves only what stood in its message (change 11). An account that was taken over can still say yes once.
- The scan can miss a secret nobody stored. Then it stands on the card and in the item file, as it stands in the answer of the run today.
- A take back races with the start of the run. The start must check under the same lock.
- The list of changed files comes from a folder the bot can write in. Section 2.13 has the limits and forbids git inside that folder.

### 7.3 Refused, with the reason

| From Claude Code | Why not here |
|---|---|
| the first answer is chosen when the prompt opens | the card can open by itself. A stray `Enter` would send |
| a number answers at once (from memory, not checked) | the new run starts somewhere else and can delete or send before you see it. A number chooses, `Enter` sends |
| `Esc` is a no | nothing runs while a bot waits, so waiting is free. `Esc` is the way back on every other screen |
| `Esc` stops the work | see section 7.1. `Ctrl+C` stops in both, here after `Enter` |
| `Ctrl+N` goes to the next answer (Claude Code's list of keys, read by a reviewer) | it goes to the next waiting question on every screen. On a card it chooses nothing and keeps your words |
| `Tab` opens a note on Yes | `Tab` goes to the bots everywhere. The bot is told to run exactly what was shown, so a condition cannot change it. A condition is a No with words. A later wish goes in the message box |
| a rule for good | nobody watches these runs. Every permission ends |
| thinking folded away | the operator wants it in view |
| `Do you want to proceed?` | the bot already asks |
| the next prompt opens by itself (from memory, not checked) | it belongs to another bot. The page would jump away |

| From the studies | Why not |
|---|---|
| `*` as the ASCII mark of a thought | already the mark of a run at work |
| `Next: digest asks Which channel?` on the answered line | the header names the next question already |
| a dim `Steps` on every older reply | a second way beside the menu, on every message |
| the whole page of permissions at 120 columns | the list stays in view beside every other sheet |
| a confirm line for a permission | the row, the line and the footer hold the reach and the end, so two presses are enough |
| `y` and `n` as keys on the card | a letter is text. Typed alone and sent they still choose Yes or No |

| From the third review | Why not |
|---|---|
| `Your answer` without its number | on a card that opened by itself `1` opens the line |
| the footer without `Type your answer` | it names the one thing to do. It is no key and is drawn in the quiet ink |

### 7.4 Not known

- What Codex and OpenCode send when their model thinks. In the one paid run each it did not. The frames of section 4 are right for any text that comes.
- Whether `Ctrl+N` or `Ctrl+X` is taken by a terminal the operator uses. The app binds neither today. `Ctrl+X` is a prefix in Claude Code (code.claude.com, interactive mode), see section 2.11.
- How fast launchd starts the pass that takes a request from the inbox. `QueueDirectories` and `DRAIN_THROTTLE_SECONDS` were read and nothing was measured. The ten seconds do not depend on it, but the row can say `runs next` for a while after them.
- How terminals order right to left letters. The rule of section 2.1 draws their names, so it does not depend on it.

### 7.5 Faults of the reviews not taken as proposed

| Proposed | Why not, or how it is solved here |
|---|---|
| clear the chosen answer when the last page appears | a yes cannot be chosen before the end, so there is nothing to clear and `Enter` can be held without harm |
| `Enter Send Yes until 21:14` in the footer | the clock may show that same time now. `for 24 h` cannot be misread and fits at 32 columns |
| a limit of 64 KB for an action | the prompt of a run holds 32,000 characters and the asking prompt is part of it. The runtime measures the real prompt when the bot asks (change 8) |
| all dashed rules go in the smallest window | the upper one with its label stays. Without it a question could play the command |
| letters of the quiet second stay in the box and then the card takes the keys | a pause in the middle of a sentence would send the rest of it into the line of No. The keys stay in the box |
| `Enter` stops and a second `Ctrl+C` does nothing, leaving only `Ctrl+D` | two presses of `Ctrl+C` leave the app today. They still do and `Ctrl+D` does as well. Neither ends a run |
| `Ctrl+Z` takes an answer back | it suspends the app today. `Ctrl+X` is not bound and is guarded for the habit of Claude Code |
| a list of programs that run a file, such as `sh`, `node` and `make` | a list of what is unsafe always misses one. The list in section 2.5 names what is safe and refuses the rest |
| `The command does not match the question.` as the warning | it does not say what the command does. `This is a deploy. The question says delete.` does |
| an own reason for a command of no known kind | `not-listed` covers it. The quiet row `The command does not show a delete.` says the rest |
| `The question says delete. The command does not show that.` in the warning ink | it is true for every script. A warning on every script is soon read past, so it is `dim` |
| `◐` in place of `⠦` for a message of this window | the movement shows that this window waits for it, as today |
| replies beside a shown command are drawn somewhere on the card | row 2 names them and `Ctrl+T` shows them. Two sets of answers on one card is the fault this repairs |
| the answer check returns `duplicate` for the same answer | the app reads the question first, which also finds the answer of another person |
