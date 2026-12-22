# Study: the approve and reject card

Read on 22 December 2026 in worktree 795. Names of files and functions, no line numbers. Nothing was built, run or answered. The one thing executed is the pure word classifier of `lib/action-kind.ts`, with sample questions.
Marks: **[doc]** is code.claude.com, read today. **[memory]** is what I know of Claude Code without a source. **[frame]** is a golden frame in `tests/golden/panels.txt` or `chat.txt`. **[code]** was read, not run.

## 1. The short answer

1. The store for standing permissions already exists [code]. `lib/state-root.ts` writes, reads, lists, ends and logs grants. `bots grants` lists, takes back and shows history. The app offers the choice on the card and the way back in the command menu. The work left is words, honest offers, a page and the review. Do not build a second store.
2. A no in free words is stored as a yes today [code]. See section 4, fault 1. This is the first thing to fix.
3. The card rarely shows what the bot wants to do. Arguments are kept for send, merge, deploy and credentials only.
4. Copy Claude Code in words, order and look. Do not copy one press to send and do not copy Esc as no. The bot has already stopped and an answer cannot be called back.

## 2. How Claude Code asks

| Part | What it does | Source |
|---|---|---|
| Command | Title `Bash command`, one grey line that says why, the command between two dashed rules, then `Do you want to proceed?` | [doc] picture on the permissions page |
| Choices | `1. Yes`, `2. Yes, and don't ask again for: npm test *`, `3. Yes, and switch to auto mode`, `4. No`. The third is not on every prompt | [doc] same picture |
| Bottom line | `tab to amend · esc to cancel` | [doc] same picture |
| First choice | `Yes` is marked when the prompt opens | [doc] picture |
| Keys | Up and Down move, Enter takes the choice, Esc is no. The letters y and n were default keys until 2.1.280 and are not any more | [doc] keybindings |
| Number keys | A number takes that choice at once | [memory] |
| Numbers from the session list | A number fills the choice in, Enter sends it. A permission cannot be answered there, only after opening the session | [doc] agent view |
| Note | Tab on Yes or No opens a comment field on that row. Enter sends. Tab closes the field. A choice that saves a rule takes no note | [doc] permissions |
| No with a reason | The reason goes to Claude and it works on. No without a reason stops the turn, and Esc is the same as that | [doc] permissions, interactive mode |
| Yes with a note | The action runs first, the note follows the result | [doc] permissions |
| Reach of "don't ask again" | Commands: for good in this repository. File edits: until the session ends. Offered only when the prompt can show all it would allow | [doc] permissions |
| Take back | `/permissions` lists every rule with its source | [doc] permissions |
| Edit | A diff with line numbers and signs, then `Do you want to make this edit to <file>?` | [memory] |
| Plan | The plan text, then `Yes, and use auto mode`, `Yes, manually approve edits`, `No, keep planning`. Ctrl+G opens the plan in an editor | [doc] permission modes |
| Question with choices | The options and a row `Other` for own words. No time limit unless set | [doc] tools reference, keybindings |
| Several waiting | One prompt at a time, the next follows. A prompt of a background helper names the helper | naming [doc] sub-agents, order [memory] |
| Transcript after it | The action stays as a normal step with its result. A refused one stays with a line that it was rejected | [memory] |
| While a person types | A prompt waits until typing pauses, so a key does not answer it by accident | [memory], check before it is quoted |

## 3. How this app asks today

A permission, 80 columns, `bot page: the card armed` [frame]:
```text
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
```

- **Rows** (`list_rows` in `state/overlay.rs`): `Approve once`, `Approve and stop asking for send from hello until 22:14`, `Approve all from hello for 1 h`, `Deny`, `Type an answer`. With options: the options, `Deny`, `Type an answer`.
- **Two presses** (`on_overlay_action` in `update/overlay.rs`): nothing is chosen at first. A number, `y`, `n` or arrows with Enter choose. The next Enter sends. A grant or bypass needs a third press, on a confirm line. Moving or typing takes the choice back.
- **Read first**: Enter reads `Read on` until the whole question and the chosen answer were drawn (`QuestionSeen`). Claude Code has no such lock that I know of [memory].
- **Typing**: any letter that is no shortcut starts an answer. Words sent from the message box while the bot waits also become the answer (`answer_with_draft` in `update/lists.rs`).
- **Esc** closes the card. The question stays open and does not open by itself again. **Tab** drops the choice and goes to the bots.
- **It never grabs keys**: the card opens by itself only on the shown bot, with an empty message box and nothing on top (`open_shown_question`, `page_is_free`).
- **Queue**: `n of m` in the title. Alt+N walks the waiting bots, oldest question first per bot (`waiting_walk`).
- **Sending** (`answer_argv` in `cli/argv.rs`): `bots answer --scope once|deny|always|bypass -- <item> <text>`. No sends `deny`. Own words go with scope `once`.
- **After it**: one line, `✓ Approved once for hello` [frame]. It lives in memory. The page reads `bots show` without `--answered` (`cli/read.rs`, `show`), so after a restart neither question nor answer is on the page.
- **What the bot gets** (`buildResumedPrompt` in `lib/needs-you.ts`): the old prompt, the question, `Answer: <text>` and the arguments. A no adds: do not do it and do not reach the same result another way.

## 4. Faults found

1. **A no in own words counts as a yes.** `isNoAnswer` knows only the bare words deny, no, n and reject. `No, push it to a branch instead`, typed on the card or in the message box, is stored with scope once. For send, merge, deploy and credentials `checkApprovalUse` then accepts it as the approval, spends it and tells the new run `use exactly these` arguments [code]. The app's own words `Send` and `Nothing sent yet` do not warn about it.
2. **The card offers permissions that never work.** The app offers the grant row for every kind but `other`. The runner uses a grant only when the words name that one kind, without the words order, transfer, charge, upgrade and release. `Ship the release?` is kind post but fails that test, so a permission given there never answers it. The app also offers the bypass on it and `answerItem` refuses that (`bypassReaches` is false). Both checked with the runtime's classifier.
3. **Common actions have no kind.** `Push the branch?` and `Run npm install?` are kind `other`. They can get no standing permission and keep no arguments.
4. **Failure notices cannot be closed from the card.** The app draws `Approve once` and `Deny`. The runtime takes only the word `dismiss` and refuses both rows (`FAILURE_NOTICE_REVIEW` in `lib/answer.ts`). Typing `dismiss` works. The app names that word nowhere.
5. **Memory, skill and test proposals** show confirm, reject, Deny and Type an answer. Two rows say no and own words are refused.
6. **A reason clashes with the prompt.** `bots answer <id> "<reason>" --scope deny` works today and the reason reaches the bot. But the line after it forbids to reach the result another way, which is often what the reason asks for.
7. **The answered line is thin.** `receipt_line` draws the green done mark for a no as well. It has the next waiting question in `Receipt.next` and does not draw it. A reason would not show at all.
8. **The review line is cut** at 80 columns (`Nothing sent y…`) and says what the next line and the footer say again.
9. **A refusal reads as code**: `bots: answer-not-approver` [frame].
10. **The approval binds words, not deeds.** On resume the runner compares the stored arguments with their own digest. Nothing checks that the new run does exactly that [code, `useApproval` call in `runner.ts`]. So the card may say `wants to run`, never `will run`.

## 5. Every place with a question or a choice

| Place | Today | Proposal |
|---|---|---|
| Question card, open or at rest in the conversation | Section 3 | Section 7 |
| Question page below 80 columns, expired questions in their fold | Same rows over the whole body. A fold takes no answer | Same new words. Keep the fold |
| Confirm line for a grant or bypass | Third press | Folded into the second press |
| Message box while a bot waits | Words become the answer | Keep, but words are never a yes |
| Preview of a waiting bot | `a   Answer hello` | Keep |
| Live view, bottom line | `? waits for your answer   Alt+N Answer` in `screen-frames/question-waits-mono.txt` | Keep, it leads to the one card |
| Bots panel and header | First words of the question. `2 need you`, `Alt+N Next question` | Keep, plus point 2 of the approved plan |
| Notice of the terminal | `bots: hello asks: <words> (+1 more)` in `app.rs` | Keep, never answer from it |
| Command menu, `answer` and `revoke` | One row per question opens the card. One row per permission, with a confirm line | Keep the first. The second moves to the permissions page |
| Command menu, run, stop, pause, resume, enable, disable | `Send bots pause -- digest? Nothing is sent before Enter or y.` | `Pause digest?` then `Enter Yes   Esc No`, the command quiet below |
| Ctrl+D twice | A second press leaves | Keep, same as Claude Code [doc] |
| Outside the app | Chats ask `Reply YES or NO` (`choiceBlock` in `lib/delivery.ts`) | Not in this phase. No with a reason comes there later |

## 6. Copy it or not

| Claude Code | Here | Verdict |
|---|---|---|
| `Yes` and `No` | `Approve once` and `Deny` | **Copy.** Shorter and the operator knows them |
| `Do you want to proceed?` | The bot's own question | **Do not copy.** The bot already asks. A second question adds a row |
| Command between dashed rules | Runs on behind the question | **Copy.** It splits what the bot says from what it wants to run. `Prompts` in DESIGN.md already names these rules |
| First choice marked at once | Nothing chosen | **Do not copy.** The card can open by itself. A stray Enter must not send |
| Number answers at once [memory] | Number chooses, Enter sends | **Do not copy.** In Claude Code a person sees the next step and can stop it. Here a run starts elsewhere and may deploy. Claude Code's own session list also takes a number and then Enter [doc] |
| No extra confirm for the rule row | Third press | **Copy.** Show the full reach in the row itself. Two presses for every answer |
| Esc is no | Esc closes and the question waits | **Do not copy.** Esc is also the way back all over this app. Nothing is running, so waiting costs nothing. Say it: `Esc Later` |
| Tab opens a note | Tab goes to the bots | **Copy, only while Yes or No is chosen.** The footer then shows `Tab Add a note`. With nothing chosen Tab still goes to the bots |
| No, then a reason | No without a reason, or own words as a yes | **Copy and go one step further.** Choosing No opens the reason line at once, so no key has to be known |
| Rule for a command, for good | Per bot and kind, one hour, 24 at most | **Do not copy for good.** Nobody watches these runs. Always show the end time |
| Third choice hands over all prompts | `Approve all from hello` | **Same place, own words.** See question 2 below |
| Next prompt follows by itself [memory] | Stays on the answered bot, Alt+N goes on | **Do not copy.** The next question is another bot's. A jump would take the page away. Name it on the answered line |
| Action stays in the transcript with its result | Line in memory only | **Copy.** A finished run must read back |
| Diff in the prompt | No diff anywhere on the card | **Copy the look** of the edit step in the new live view, with its limits in section 8 |

## 7. The proposed card

A permission card is for a question without options whose kind is not `other`. Title `PERMISSION`. All others keep `QUESTION`.

**A command, chosen, 80 columns**
```text
┌─ PERMISSION  1 of 2 ─────────────────────────────┐
│ hello wants to deploy              Expires in 4h │
│ Deploy the staging build?                        │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ npm run deploy -- --env staging                  │
│ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
│ ❯ 1  Yes                                         │
│   2  Yes, and don't ask again for deploy         │
│      until 22:14                                 │
│   3  No, and tell hello what to do instead       │
│ Enter Send Yes. hello goes on in a new run.      │
└──────────────────────────────────────────────────┘
 REVIEW    Enter Send Yes    Esc Change    Tab Add a note
```

**No with a reason.** `3` or typed words open this line.
```text
│   1  Yes                                         │
│   2  Yes, and don't ask again for deploy         │
│      until 22:14                                 │
│ ❯ 3  No, and tell hello what to do instead       │
│      > run the tests first and ask again▏        │
│ Enter Send No. A new run starts with your words. │
└──────────────────────────────────────────────────┘
 REVIEW    Enter Send No    Esc Change    Ctrl+J New line
```

**Below 60 columns** the page keeps its shape: title, bot, question, the command, the three rows, one rule and one line `Enter Send Yes`. The line about the new run goes first when rows are short. The words `until 22:14` never go.

| Key | Nothing chosen | Yes or No chosen | Note or reason open |
|---|---|---|---|
| `1` to `3` | Choose. `3` opens the reason | Choose another | Text |
| Up, Down | Move and choose | Move | Move the caret, leave at the ends |
| Enter | Nothing | Send | Send, also when empty |
| Esc | `Later`, the question waits | `Change`, nothing chosen | Closes the line, keeps the words |
| Tab | To the bots | Opens the note | Closes the line, keeps the words |
| Letters | Open the reason of No | Same. A note on Yes needs Tab, a rule takes no note | Text |

`y`, `yes`, `ok` and `approve`, typed alone, choose Yes and send `approve`. All other words are the reason of No, so free text can never approve. `y` or `n` with Enter still works, but as words and not as keys, since Claude Code dropped those keys too. A no sends the reason with scope deny, or `deny` when it is empty. On a `QUESTION` card free words stay a plain answer.
Weak spot: `Which message should I send?` without options is kind send too. The bot's rules must ask for options there. Until then own words go back as a no with a reason, which is the safe side.

**Other cards**
- Options: the options, `Type an answer`, `None of these, and tell hello what to do instead`.
- Memory proposal: `1  Yes, remember this`, `2  No`. Skill proposal: `1  Yes, install it`, `2  No`. Test proposal: `1  Yes, keep it`, `2  No`.
- Failure notice: title `FAILED`, one row `1  Seen, close this` that sends `dismiss`.

**After the answer**, on the page and still there after a restart:
```text
 21:14  ✓ Yes to hello: Deploy the staging build?
          Runs next.
 21:14  ⊘ No to hello: Deploy the staging build?
          "run the tests first and ask again"
          Runs next with your words.
 21:20  ✓ Yes by your permission until 22:14: Deploy the staging build?
        Next: digest asks Which channel?    Alt+N Next question
```

Read the page with `--answered`. The model already has text, by, scope and grant id. `Runs next` goes when the new run shows. Sending reads `Sending Yes to hello…`. A failed send keeps choice and words and says `Not sent. <reason in words>`, such as `You may not answer for this bot.`

## 8. What the bot wants to do

| Kind | Source | Honest today? |
|---|---|---|
| Command or send | `[ARGS]` of the bot, kept as `approvedArgs`, today added to the question text | Yes for four kinds. Point 1 of the approved plan draws it. Show `command` as a command line and other fields as `name  value` rows. Raw JSON is the fallback |
| Any other kind | `[ARGS]` is parsed and then dropped (`prepareApprovalItem`) | No. Keep it as text to show for every kind, without the single use lock |
| Change already made | The kept tree of the parked run | Measured. Row `Change  3 files  +112 -9`, then the first 8 diff lines in the look of the live view's edit step and `▸ 40 more lines` |
| Change it plans | Only the bot's words | Label `hello says it will change`. Never draw it as a measured diff |
| Plan | The `plan` step in the stored steps (`lib/run-steps.ts`), where the runtime sends one | Measured. Title `Plan`, items with their marks, then `1  Yes, do this plan`, `2  No, and tell hello what to change`. No permission row, since a plan is not one kind of action |

All these lines belong to the part that must be read before Enter sends. The live view opens the steps before the question and Alt+N comes back, so the card needs no second list of steps. With nothing kept the card says `hello did not say what it will run.` It does so only on send, merge, deploy and credentials. There the runtime stores `{}`.

## 9. The run has ended: what that changes

- Say `wants to`, not `is running`. The bot stopped when it asked. Say `Runs next`, not `Done`.
- A yes does not run the command. It starts a new run that was told it may. Say `goes on in a new run`.
- A no does not stop anything, it starts a run too. Today's `Deny` hides that. The line under the rows says it.
- Waiting is free, so `Esc Later` is safe. The end time matters more than in Claude Code, so the deadline stays on every size.
- Until the answer the bot takes no other run and its schedule skips slots (`awaiting-decision-hold`). Add under a card older than one hour: `hello starts nothing until you answer.`
- A note with Yes cannot change locked arguments. While a note is open on a command say `The command stays as shown.`
- With a permission the bot still parks and starts again. The page must show that as `Yes by your permission`, else a deploy looks unasked.

## 10. What the card needs from the runtime

The page to take permissions back and the full list of store holes are in `permissions.md` beside this file. The card needs these, small and additive:
1. **First: own words are never an approval.** For a question without options that names an action, scope once needs the text `approve` or `yes`, alone or followed by a note. Else refuse with `approval-needs-yes`. Chats send only `yes` and `no` today (`channel-approval.ts`), so they keep working. The app and the command line pass free words.
2. Inbox row: `approvedArgs`, as the approved plan asks, plus `offers` with the permissions the runner would really honour. One shared test for runner, answer and inbox, as `bypassReaches` is now.
3. Keep `[ARGS]` for every kind and ask for it in the bot's rules.
4. With a reason, the declined line becomes: `The operator declined this action. Do not do it. Follow the operator's words instead. Do not reach the same result another way unless those words say so.`
5. Kinds for push and install, else a coding bot's most common questions get no permission row. Both must still ask under a bypass.
6. When a permission was skipped after an injection warning, say so on the card: `Your permission was not used: this run read text that looks unsafe.`

Security review for the card: point 1, fault 10 and bot text that imitates the `Arguments:` line.

## 11. Order, checks and questions

Order: runtime 1 and 4, words and keys of the card, evidence, then the answered lines.
Checks: a typed no never sends scope once from card or message box. Every row a card draws is accepted by the runtime for all item kinds. Nothing is sent with fewer than two presses. 24x24, 46x24, 80x12, 80x24 and 120x40 in colour, mono and ascii. The manual test `inbox-pane-answers.md` and the drawings in `design/mockups.md` change with it.

Questions for the operator:
1. How long may "don't ask again" last? Recommended: 1 hour at first, Left and Right choose 4, 8 or 24 while row 2 is chosen. Not for good.
2. Does "approve all from this bot" stay on the card? It is a fourth row beside the three decided. Recommended: yes, as row 3 where Claude Code has auto mode, with the words `Yes, and let hello work without asking for 1 h`.
3. May Tab open a note while Yes or No is chosen, in place of going to the bots? Recommended: yes.
