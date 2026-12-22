# The whole app as one design

Read on 22 December 2026. Nothing was built or run. Marks: **[frame]** is a golden frame or a frame of `cl4/screen-frames` or `cl4/chat-frames`. **[capture]** is a screen a tester took of the real app (`p2/look/out.txt`, `help.out`). **[code]** was read, not run. **[doc]** is code.claude.com, read today. **[judgment]** is mine. The testers had written no report yet, only captures. `p2/phone` and `p2/bots-list` held only setup files and logs.
Beside this file stand `approve.md`, `permissions.md` and `thinking.md`. I do not repeat them. Section 6 names where they disagree.

## 1. Short answer

The parts are good. The bots list, the step rows and the narrow question page are clear and calm. The whole is weaker than its parts for three reasons:
1. **The same key does something else one Esc later.** While you read a page, a letter is a command and not text. That can pause a bot by accident.
2. **Some hints name a key that does something else at that moment.** I found five.
3. **One thing has several words and marks.** A run is worded in five ways and a footer key has up to five spellings.

Repair those three first. They touch every screen and need no runtime change.

## 2. The faults, worst first

### F1. A letter typed on a page is a command
- **Today.** `Enter` on a bot opens its page in reading state (`FocusPage` in `update/mod.rs` moves the zone and nothing else). The box says `Enter to type`. Then `e` opens BOT.md in the editor, where one is set, `p` opens the pause confirm, `t` renames, `d` opens fields and `r` reads again (`tests/golden/keys.txt`).
- **Harm.** Type `hello` and the `e` opens your editor. Type `py` and the bot is paused, because `y` confirms the menu line (`Palette`, `Char('y')`, `PaletteConfirm`). `pay` does it too, the `a` between them does nothing. I traced this in the key table and `confirm_pause`. I did not run it.
- Claude Code has one text box that always takes the keys, outside vim mode. On the question card of this app a letter already starts an answer. Only the page differs.
- **Smallest repair, three steps.**
  1. `Enter` on a bot gives the keys to the message box. A waiting question still opens by itself, since `page_is_free` asks only for an empty box.
  2. `y` no longer confirms a menu line. Only `Enter` does.
  3. On the page a letter starts the message with that letter. `a`, `e`, `p` and `r` keep working in the bots list, where letters are never text. `t` and `d` move to the `/` menu.
- `/` and `?` keep their meaning on an empty box. Reading state stays, one `Esc` away, for the arrow keys.

### F2. The key to every question does not work in a plain Mac terminal
- **Today.** The header, the footers and the live view all say `Alt+N`. The app README says `On macOS the terminal must send Option as Meta`. No other key is bound to it. The other ways are `Enter` on a waiting bot in the list and the `/` menu. Claude Code has the same limit and says so [doc].
- **Harm.** The one key that every screen names may do nothing. No screen says why.
- **Smallest repair.** Bind `Ctrl+N` to the same action in every zone. It is unbound today. Show `Ctrl+N` on screen and keep `Alt+N` without showing it. `Alt+J`, `Alt+K` and `Alt+S` already have another way: the list and the `/` menu.

### F3. A finished run cannot be found again
- **Today.** The line left after a run is `21:02  ✓ 5 steps in 12m` with no key [frame `ran-80`]. It stands only while the app still holds those steps. An older run is reached by `/`, `run 2h ago`, then `Ctrl+T`. The run detail footer never names `Ctrl+T` [frame `run detail keys`]. The key table lists it for the help only.
- The view of a finished run is titled `LIVE` and its status says `done in 17m` [frame `finished`].
- `Ctrl+O` opens a full transcript with messages only [frame `the transcript viewer`]. In Claude Code that key shows "detailed tool usage and execution" [doc]. A Claude Code user presses it, sees no steps and stops looking.
- **Smallest repair.**
  1. One name for the thing: `Steps`. The hint reads `Ctrl+T Steps` in the chat, after a run and in the run detail footer, there right after `Esc Back`.
  2. Title and footer chip read `LIVE` only while the run works and `STEPS` after it.
  3. The `/` menu gets `steps 2h ago` beside `run 2h ago`.
  4. The `Ctrl+O` view draws the steps the app holds, opened, under their message. Until then its last row names `Ctrl+T Steps`.

### F4. Thinking is the weakest thing on the page
- **Today.** One line, cut, with raw marks: `◦ I will check **how** the lookup client r…` [frame `working-80`]. Below 60 columns three newer steps push it out [frame `working-59`]. After the run it is gone from the page.
- Its mark `◦` is also the bullet of a list in a reply [frame `a rendered reply with a highlighted block`].
- **Repair.** Take `thinking.md` 6.1, 6.2 and 6.5: the mark `✻`, drawn Markdown and always one row for the newest thought.

### F5. Hints that are not true
| Where | It says | What happens | Repair |
|---|---|---|---|
| Working line while the page is read [frame `sending-80`] | `Esc to stop` | Esc goes to the bots list. Only the message box has `StopSend` | Draw the words only while the box holds the keys. Else `Enter, then Esc to stop` |
| Schedule line while you write [frame `Mockup 1`] | `e Edit  p Pause` | You type an e or a p | Draw them only while the bots list holds the keys |
| Preview [frame `list-80`, capture r2] | `❯ Enter to type` | Enter opens the tab. The footer says so | Leave the row empty in a preview |
| Message box while a question waits [frame `Chat, composing`] | `Enter Send`, `Message hello` | The words become the answer (`answer_with_draft`) | `Enter Answer`, `Answer hello` |
| Card with three rows | `1-9 pick` in the footer, `1-3 picks a reply` in the card | Only 1 to 3 work | Drop both. The rows carry their numbers |

### F6. In the live view you lose sight of who needs you
- **Today.** Below 100 columns the title row replaces the header, so `2 need you` is gone. When any bot asks, the status row shows `Alt+N Answer` beside `◐ working 12m` of the shown bot (`status` in `screens/live_run.rs`). That reads as if the shown bot asks. The same words push out `End Newest`.
- When the shown bot itself asked, the view does not show the question. The drawing of phase 005 has that row (`scratch/live-view/mockups/frames.txt`, part `ask`).
- **Smallest repair.** Drop `Esc Back to chat` from the title, since the footer says it too, and give that room to the count. The status row keeps `End Newest`. Draw the question as the last row.

80 columns:
```text
 STEPS   checkout-builder    Claude Code · 19m        2 need you   Ctrl+N Answer
────────────────────────────────────────────────────────────────────────────────
 12:44  × Run    npm run lint                                     exit 1 · 4.0s
          1 error, 1 warning
          ▸ 25 more lines

 12:52  ? Asks   Widen the scope or split it?
────────────────────────────────────────────────────────────────────────────────
 ? waits for your answer · 44 steps · 1 failed step
 STEPS    ↑↓ Move    Enter Open    Esc Back
```
46 columns:
```text
 STEPS  checkout-builder    2 need you  Ctrl+N
──────────────────────────────────────────────
 × Run   npm run lint                   exit 1
   1 error, 1 warning
 ? Asks  Widen the scope or split it?
──────────────────────────────────────────────
 ? waits for your answer · 44 steps
 STEPS    Enter Open    Esc Back
```
A run that stopped to ask has ended, so it reads `STEPS`. While the run works both words are `LIVE`.

### F7. The question card says everything twice
- The send line in the card and the footer are the same words [frame `the card armed`]: `Enter Send approval once   Esc Change answer`, then `Enter Send approval once    Esc Change answer`.
- `REVIEW` is the footer chip for any open card and also the line `REVIEW   Approve once for hello.` for a chosen answer. While you type it is `Enter Review answer`. Three jobs, one word.
- `1 of 1` counts nothing. `none` stands where a closed card had its answers [frame `a gone answer`]. An error reads `bots: answer-not-approver` in the card and again in the footer.
- From 80 columns it is a box. Below that it has rules and no sides. `DESIGN.md` section 5 says "No boxes".
- **Smallest repair.** The keys stand in the footer only. The card keeps one line that says what the answer causes, as `approve.md` 7 draws it. Chip `ANSWER`. `1 of 1` and `none` go. A refusal reads `You may not answer for this bot.`, once, in the card. Keep the box and correct the rule in `DESIGN.md`: the box is the one thing that waits for you [judgment].

### F8. One run, five wordings
| State | Bots list | Page | `/` menu | Live view | Run detail | One form |
|---|---|---|---|---|---|---|
| Working | `◐` `12m` | `◐ run working`, `◐ working 12m`, `⠦ hello · working… 3s` | | `◐ working 12m` | | `◐ working 12m` |
| Finished | `✓` DONE | `✓ Scheduled run finished in 12s`, `✓ 5 steps in 12m` | `✓ done` | `✓ done in 17m` | `✓ DONE` | `✓ done in 12m · 5 steps` |
| Failed | `×` `error` | `× failed: executor exited 1` | `× failed, Postcheck failed` | `× failed after 4m` [code] | `× FAILED` | `× failed after 4m · Postcheck failed` |
| Asked you | `?`, after the answer `✓` | `? hello asks · Decision` | `⊘ stopped, Waiting for your…` | `? waits for your answer` | | `? asked you a question` |

- The menu row is wrong and not only different. `⊘` is the mark of a run you stopped.
- **Repair.** One function gives mark and words for a run and all five places call it. The spinner stays as movement on the same words: `⠦ working 3s · thinking`.

### F9. The first screen is empty while questions wait
- **Today.** With several bots and none remembered the page says `No bot chosen. Press Tab and pick one in the bots list.` and three keys [frame `Page, every read landed`]. At 120x40 that is 83 empty columns beside `NEEDS YOU  2`. The footer offers `Enter type` to nobody. At 24x8 all that is left is `? help`.
- **Smallest repair.** With no remembered bot the list gets the keys and the first bot in order of need is picked. Its preview fills the page and `Enter` opens it. The welcome stays for a repository without bots.

### F10. Footer words
- Counted in the 16 and true colour frames: `Tab bots` 119 and `Tab Bots` 38. `Esc close` 59 and `Esc Close` 8. Up and down is `↑↓ move`, `↑↓ Move`, `Up/Down Move`, `↑↓ select` and `Up/Down Pick`. `Tab List` below 60 columns and `Tab bots` above it go to the same list. Nothing sent is `Nothing sent yet` and `nothing is written yet`.
- **Repair.** Section 4 holds one list of words. Put it in the key table, so that no screen words a key again.
- The approved mode label (point 4 of the plan) fits here. Do both in one change, since both touch nearly every golden footer.

### F11. Help is a list and not help
- `?` opens with `Tab bots   Give the keys to the bots panel` and hides 131 lines at 80x24 and 252 at 24x24 [frames]. "Give the keys to" and "what you are on" are builder words. `/` and `Ctrl+P` stand in it as two entries with one text [capture].
- **Smallest repair.** Seven rows come first, the full list follows under `All keys here`.
```text
 Help
 ↑↓  Enter   Pick a bot and open it
 Enter       Send your message
 Ctrl+N      Go to the next question
 Ctrl+T      Read each step of this bot
 Tab         Go between the bots and the page
 /           Everything else, by name
 Esc         Go back one step
 ──────────────────────────────────────────
 All keys here                  ↑↓ Scroll
```

### F12. Small things that cost calm
| Fault | Evidence | Repair |
|---|---|---|
| `1 need you` | 29 frames, `header.rs` prints `{} need you` | `1 needs you` |
| `Updated 4s ago` changes all day in the best corner | every capture | Show it from 60 seconds. The warning flags stay |
| The bot's name stands four to six times: list, tab, speaker, `hello asks`, rule, notice | frame `question: unread 80x24` | Drop the name on the rule from 60 columns, where the tab shows it. Drop `Close the question to write to hello.` when the footer says `Esc` |
| A quiet bot takes a second, empty row | frame `three bots and no bot chosen`, live view at 100 columns | No words, no row |
| A disabled bot stands under green `DONE` | `✓ archive  1h  disabled` | Group IDLE, mark `○`, the word `disabled` stays. Needs a yes, point 2 of the plan names only answered bots |
| `BYPASS` is yellow and so is a run at work | `stale` and `working` in `DESIGN.md` 2. Both are plain YELLOW at 16 colours | Bold text ink. The word carries it |
| `Deny` under `Which channel?` | frame `the choice prompt` | `approve.md` 7, other cards |

## 3. Target: the page while a bot works

80 columns, F1 to F8 and F12 applied:
```text
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  5                 │  ◐ builder ×   ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │ Schedule   On demand
  ? digest               │
     9m  Which channel?  │ 21:02  You
  ? hello                │        Fix the empty address form
     2m  Ship the relea… │
                         │ 21:02  ◐ working 12m · 38 steps       Ctrl+T Steps
 FAILED  1               │        ✻ Think  I will check how the lookup client
  × nightly-report       │                 reports a timeout first.
     4m  error           │        ✓ Edit   address-form.tsx             +3 -1
                         │        × Run    npm run lint                exit 1
 WORKING  1              │        ◐ Run    npm run build                  41s
❯ ◐ builder              │
     12m  Run npm run b… │
                         │
 IDLE  1                 │
  ○ planner              │ ─────────────────────────────────────────────────────
                         │ ❯   Message builder
────────────────────────────────────────────────────────────────────────────────
 WRITE    Enter Send    Esc Read    Tab Bots    / Commands
```
At 24 columns the bots list is right as it is. Only its header changes, to ` 2 need you      Ctrl+N`.

## 4. One list of words
| Act | Words | Not any more |
|---|---|---|
| Choose a row, scroll text | `↑↓ Move`, `↑↓ Scroll` | `Up/Down Move`, `Up/Down Pick`, `↑↓ select` |
| Enter | `Open`, `Send`, `Answer`, `Read on`, `Type` | `arm`, `pick`, `select`, `Review answer` |
| Esc | `Back` everywhere. `Stop` for a send that is out, `Read` from the message box, `Later` on a card, `Change` on a chosen answer | `leave`, `close`, `replies` |
| Tab | `Bots` or `Page` at every width | `List`, `Back to bots` |
| Go on | `Ctrl+N Next question`, short `Ctrl+N Next` | `next waiting`, `Alt+N Answer` |
| Steps | `Ctrl+T Steps` | `Live`, `live view` |

- A capital after the key on every screen. The key is bright and the word is quiet, as now.
- Chips: `BOTS`, `READ`, `WRITE`, `ANSWER`, `LIVE` or `STEPS`, `RUN`, `MENU`, `HELP`, `HEALTH`, `SETTINGS`, `PERMISSIONS`.
- One place per key. A key in the footer is not drawn elsewhere in that frame, except `Ctrl+T Steps` and `Ctrl+N` at the thing they open.

## 5. Good, must stay
- Bots in order of need, each once, with the first words of the question. One glance is enough at every width.
- One view below 60 columns and every value whole in the run detail.
- The step row: mark, verb, title and result at the right edge. It reads the same from 24 to 160 columns.
- Steps folded at first. A failure shows its last lines and an edit its first changed lines.
- The view stands still when you scroll up and says `↓ 14 new steps   End Newest`.
- Honest gaps: `This model does not share its thinking.`, `no step reported for 1m 12s`, `Open question, text not read`.
- A question is read to its end before it can be sent. Its answers and send line never scroll away. Two presses to answer.
- A draft and a half typed answer are always kept. A mark, a word and a colour for each state, so mono and ASCII still work.
- `/` as a menu with what each command does. Two presses of `Ctrl+D` to leave.

## 6. Where the studies beside this one disagree
1. **Deploy.** `approve.md` draws "don't ask again for deploy". `permissions.md` says merge, deploy, pay and credentials never get it. Follow the second and draw the example with `delete`.
2. **Third press.** `approve.md` drops the confirm step and `permissions.md` keeps it. Take two presses. While row 2 is chosen the line under the rows says `This covers every delete hello asks for.` and `←→` changes the end time.
3. **End time in the row.** `approve.md` has it, the card in `permissions.md` lacks it. Always show it.
4. **First length.** One hour or 24 hours. The operator decides. One number in both.
5. **Chip.** `approve.md` and the plan keep `REVIEW`. I propose `ANSWER`, since the person answers and the bot is the one being reviewed.
6. **`Ctrl+O`.** `thinking.md` gives it to "open all" in the live view and the page keeps the transcript. Both can mean "show everything", but only when the transcript holds the steps (F3, step 4).

## 7. Order and checks
1. F1, F2, F5 and `1 needs you`. App only, small. Check: a table test types `pay`, `hello` and `next` on a page after `Enter` in the list. No effect is sent, no editor opens and the words stand in the box.
2. F10 with the approved mode label. Check: each action has one label over all contexts and every chip has a test at 24 columns.
3. F3, F4 and F6, on the live view after it has landed. Check: from a page, the steps of a run of two hours ago open in three keys and each key is named on screen.
4. F7 with the new card, F8 with points 2 and 3 of the plan.
5. F9, F11 and the rest of F12.
Frames at 24x24, 46x24, 80x24, 80x12 and 120x40.

**Documents that are behind.** `design/mockups.md` section 2 still says the panel stacks above the page below 60 columns. `DESIGN.md` says one view. The app README says no frame draws `●` and the live view draws it for the final answer. `DESIGN.md` does not name the live view, `✻` or the card's box.

**Limits of the test data.** In `cl4/chat-frames` a working bot stands under `DONE` with `✓`. In `held` the clock goes from 12:42 back to 12:40. I count both as faults of the sample data and not of the app. Repair the samples, since these frames become the drawings.

## 8. For the operator
1. May `Enter` on a bot put you in the message box at once, with letters as text on the page? Recommended: yes. You lose `e` and `p` on the page. They stay in the bots list and the menu.
2. Does your own terminal send Option as Meta? Unknown to me. `Ctrl+N` makes the answer unimportant.
3. Should a disabled bot leave `DONE`? Recommended: yes, to `IDLE`.
