# Pi and Pi-Bolt terminal design for the bots app

Final synthesis of ten completed research rounds on `mistral-5-flash` at max effort, checked by the lead. Pi was read at commit 4f4f7d5, Pi-Bolt at commit d574416. Nothing of either program was run.

How to read the marks: **checked** means the lead opened the source line or ran the test. **round** means only a research round reported it. **inferred** means no source says it outright.

## 1. The answer in short

1. **Buttons.** Real buttons with full mouse support are possible with what the app already receives. Pi has the rule we lack: a click counts only when press and release hit the same button. Pi has no yes or no buttons to copy, its question screens work with keys only.
2. **Look.** Pi draws a thought in full, in grey italics, and each tool call as one coloured box with the last five lines of output and a running clock. We draw one line per step. This can be copied almost one to one.
3. **Live thoughts.** They can be shown live without showing more of a stored secret than today, but only with a stricter rule than first thought. The first rule leaked in tests. The corrected rule passed every test.
4. **A limit no design can lift.** How raw a thought is depends on the provider. Claude Code and Codex give a summary. On Claude Opus 5.6 and Sonnet 5.6 that summary comes only after the thinking has ended. Pi shows the same summary when it runs such a model.
5. **Pi-Bolt or Pi.** On screen they are almost the same. Pi-Bolt adds speed, themes and a list of running agents. That list is not in its repository, it comes from a separate package.

Two choices belong to the operator. They stand in section 10.

## 2. How Pi and Pi-Bolt draw it

| What | Rule | Source | State |
|---|---|---|---|
| Thought | Markdown in its own grey, italic, no title, grows in place. Not raw text: lists and bold are formatted | [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/coding-agent/src/modes/interactive/components/assistant-message.ts#L199-L226] | checked |
| Folded thought | One italic line `Thinking...`. A click on the thought folds or opens it | [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/coding-agent/src/modes/interactive/components/assistant-message.ts#L200-L233] | checked |
| Tool box | One box over the full width with one row of air. Its background says running, done or failed | [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/coding-agent/src/modes/interactive/components/tool-execution.ts#L94-L95] [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/coding-agent/src/modes/interactive/components/tool-execution.ts#L288-L294] | checked |
| Open a tool result | A click on it or `ctrl+o`. Only once a result exists | [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/coding-agent/src/modes/interactive/components/tool-execution.ts#L168-L173] | checked |
| Command | Title `$ command`, the last 5 screen lines, a hint with the number of earlier lines | [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/coding-agent/src/core/tools/renderers/bash.ts#L18-L72] | checked |
| Clock | `Elapsed 4.2s`, redrawn every second, then `Took 4.2s` | [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/coding-agent/src/core/tools/render-utils.ts#L145-L164] | checked |
| Edit | Unchanged lines around the change, line numbers, red and green. Changed words are inverted when one line replaces one line | [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/coding-agent/src/modes/interactive/components/diff.ts#L28-L129] | checked |
| Search, list, write | Folded after 15 lines for grep, 20 for find and ls, 10 for write | [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/coding-agent/src/core/tools/renderers/grep.ts#L49] | round |
| Scrolling | Follows the end until the reader scrolls up. A new width keeps the same text on top | [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/tui/src/components/scroll-view.ts#L140-L238] | checked |
| Redraw pace | Every 16 to 100 ms, twice the usual cost of a frame. Scrolling always at 16 ms | [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/tui/src/tui.ts#L1418-L1451] | checked |
| Click | Exists only when press and release hit the same cell and the pointer did not move | [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/tui/src/tui-alt-screen.ts#L924-L956] | checked |
| List | Press marks a row, click confirms it, hover changes nothing | [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/tui/src/components/select-list.ts#L110-L146] | checked |
| Question screens | Arrows, `Enter`, `Esc`. No mouse at all | [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/coding-agent/examples/extensions/question.ts#L107-L146] | round |
| Calls inside a tool | Not drawn, only kept as a small record | [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/coding-agent/src/core/extensions/types.ts#L418-L420] | round |

**What Pi-Bolt adds.**

- It removes escape codes from foreign text before drawing it, for example in edits. Our recorder already does that. [SOURCE: https://github.com/opensec-git/Pi-Bolt/blob/d574416/packages/tui/src/utils.ts#L530-L534] (checked)
- It stops marking words in very long lines, above 4,096 letters. [SOURCE: https://github.com/opensec-git/Pi-Bolt/blob/d574416/packages/coding-agent/src/modes/interactive/components/diff.ts#L42-L47] (checked)
- It ships 18 colour themes, Pi ships 2. (round)
- The list of running agents under the prompt comes from the package `opensec-pi-subagents` 0.21.1, which is only named in the repository. [SOURCE: https://github.com/opensec-git/Pi-Bolt/blob/d574416/plugins/opensec/package.json#L6-L9] (checked) Its code and licence were not read, so nothing of it may be copied yet.

## 3. What our app and recorder do today

- The recorder keeps a thought only when it is complete and command output only when the command ends. For Codex it ignores the updates in between, for Claude Code it drops the stream events. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts:391-397] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts:425] (checked)
- The chat shows only the last sentence of a thought. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat/talk.rs:720] (checked) The steps view shows it whole.
- A later record with the same id replaces the text of the step. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/live.rs:343-352] (checked)
- The mouse is on by default. The app acts when the button goes down, not when it comes up. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/lib.rs:326-329] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs:359-367] (checked)
- Pointer movement already reaches the app and is thrown away, so a button that lights up under the pointer needs no new terminal mode. crossterm 0.29 turns on mode 1003. (checked in its source)
- The app is told when its window gets focus and uses that only to mark news as seen. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs:425-432] (checked)
- A click on an answer only chooses it. A click on the footer hint `Enter Send Yes` sends it. So two clicks already send today. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:1401-1405] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs:764-774] (checked, and seen in a picture)
- An answer to a bot's question starts its run 10 seconds later, and `Ctrl+X` takes it back until then. A yes to a memory, a skill or a test takes effect at once. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/messages.rs:541] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs:634-640] (checked)

**What each runtime can give**

| Runtime | Thought | While it arrives | Command output while it runs |
|---|---|---|---|
| Claude Code | Summary only | Yes with `--include-partial-messages`, but on Opus 5.6 and Sonnet 5.6 only after the thinking ends. Not for its subagents | No |
| Codex | Summary only, because we ask for `summary=auto` | Unknown | Perhaps: outside sources describe it, no official page was read |
| OpenCode | As the provider sends it | Unknown | Unknown |
| Pi | As the provider sends it | Yes, when started with `--mode json` | Yes, in the same mode |
| Vibe | Text when it has it, else a summary | Unknown | Unknown |

Sources: [SOURCE: https://code.claude.com/docs/en/headless] [SOURCE: https://platform.claude.com/docs/en/build-with-claude/thinking/reference/blocks#summaries-that-dont-stream] [SOURCE: https://code.claude.com/docs/en/agent-sdk/streaming-output] [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/coding-agent/docs/json.md#L80-L109] (all checked). That Claude Code passes thought pieces on as `thinking_delta` follows from its docs, which say it hands over the raw events of the API. No page shows a thought piece in Claude Code output, so that is inferred and phase 4 must prove it with one real run.

## 4. The question tool of Claude Code

- Its docs say: click an option in a menu or a permission prompt to choose it, and in a list with several choices click the submit button. Hover lights up a row in the command list. [SOURCE: https://code.claude.com/docs/en/fullscreen#use-the-mouse] (checked)
- Its users report that one click on an answer sends it at once. [SOURCE: https://github.com/anthropics/claude-code/issues/71547] (open, checked)
- Five reports name answers sent by accident. Two of them come from a click that was only meant to bring the window to the front. [SOURCE: https://github.com/anthropics/claude-code/issues/73832] [SOURCE: https://github.com/anthropics/claude-code/issues/76528] [SOURCE: https://github.com/anthropics/claude-code/issues/72614] [SOURCE: https://github.com/anthropics/claude-code/issues/75599] (titles and states checked, texts by round 11)

So "just like Claude Code" means one click sends, and it is also the known weak spot of that design.

## 5. The pictures, and what differs from Pi

All files stand in `pictures/`. The pictures of our app show the real program: a build of today's code ran in tmux, its screen cells were captured and painted by a browser. They are not photos of a terminal window. The bot is a stand-in and all data is invented. The lead looked at each picture and saw no secret and no personal data.

| Picture | Shows |
|---|---|
| `app-chat-120.png`, `app-chat-80.png` | The chat while a bot works, at 120 and 80 columns: one sentence of the thought, then one line per step |
| `app-steps-120.png`, `app-steps-80.png` | The `Ctrl+T` view: whole thoughts, an edit, a finished, a failed and a running command |
| `app-steps-waiting-120.png` | The first seconds of a run: only `Model thinking or writing`, because no thought is complete yet |
| `app-card-120.png`, `app-card-80.png` | The approve card: the answers are numbered lines of text |
| `app-card-yes-locked-120.png` | A long command: Yes is grey until everything was read |
| `app-card-clicked-120.png` | After one click on answer 2: it is chosen, not sent |
| `app-card-sent-by-clicks-120.png` | After a second click on the footer: sent, with `Take back 9s`. The line `The permission was not kept` comes from the stand-in, not from the app |
| `reference/pi-interactive-mode.png` | Pi, the picture from its own documentation |
| `reference/pi-bolt-session.png`, `reference/pi-bolt-agents.png` | Pi-Bolt, pictures from its website, converted to PNG |
| `reference/pi-bolt-edit.png` | Pi-Bolt drawing an edit, one frame of the video on its website |

Not shown by any picture: a long thought while it grows in Pi, the click that folds it, and a box of Pi in its running or failed colour. These three are known from the source only. The Pi-Bolt pictures were made with thoughts folded, so they show `Thinking...` and no thought text.

**The lead's comparison**

| Difference | Ours | Pi and Pi-Bolt | Weight | Advice |
|---|---|---|---|---|
| Waiting for a thought | `Model thinking or writing` and a clock | The thought itself, growing | High. This is the largest gap | Copy, phase 4 |
| Thought in the chat | Its last sentence | All of it | High | Copy, phase 3 |
| Answers | Plain numbered lines. Nothing says they can be clicked. The send button is hidden in the footer | No model to copy | High | Own design, phase 2 |
| Running command | Name and seconds, no output | Last five lines and a clock | High | Copy where the runtime allows it, phase 5 |
| Finished command | Last line, then `20 more lines` | Last five lines, then `Took 1.1s` | Medium | Copy, phase 3 |
| Shape of a step | One line with a small mark. Success and failure are easy to miss | A full-width box in green or red | Medium. Pi needs more rows for the same steps | Copy in the steps view and the running part of the chat |
| Edit, folded | Only the changed lines. Opened, ours also shows the lines around them | Lines around the change, changed words marked | Medium | Copy both |
| Clock time and tidy columns | Every step has a time, a verb and a fact at the right edge | None | Ours is better | Keep |
| Title `Thinking` and side line | Yes | No title, italics say enough | Low | Drop the title while a thought is open, keep the time |
| A click on a step | Opens it on press | Opens it on release | Low | Same rule as the buttons |

One small flaw seen on the way: in `app-steps-waiting-120.png` the bots list says `Last: Other Show a retry...`. It names the task an `Other` step. It is not part of this work.

## 6. Can a thought be live and still hide secrets?

**Today.** Secrets are removed from whole text only. The shared contract of packet 008 says "Nothing raw is ever shown". [SOURCE: specs/system-skilled-bots/008-live-run-view/shared-contract.md:62]

**The idea.** Text is held back as long as its end may still become a secret. The rest is shown.

**What the tests showed.** All values were invented and today's own cleaning code did the cleaning.

| Rule | Result |
|---|---|
| Show each piece at once | Up to 48 letters of a secret came through |
| First hold-back rule | Good for a secret on one line. A secret broken over two lines leaked in 404 of 900 rounds, a password of words with a colour code inside in 35 of 40, and wrapped base64 in 80 of 80 |
| Corrected rule | In all 480 rounds of twelve kinds the live text was the exact beginning of the finished, cleaned text. Among them were wrapped, encoded and coloured secrets, and keys that nobody stored |
| Delay in plain prose | 2 letters on average, 13 at most |
| Cost of one redraw | 0.7 ms at 500 letters, 11 ms at 4,000, 23 ms at 16,000, on a busy computer and measured before rule 5 below was added |

Round 10 found two of these leaks on paper, the lead confirmed them by running them and found the line break case on its own. The test stands in `hold-back-test/hold-back.test.ts`.

**The rule a builder must keep**

1. Judge the end of the text in every form the cleaner reads: as it is, without invisible characters, without escape codes, without line breaks, without line numbers and quote marks.
2. Hold back everything that may be the start of a stored value in any of these forms.
3. Cut only at a blank or a line break, and ask the rule again of the cut text until the cut stays.
4. Clean the part to be shown from its first letter, every time. Never clean a single piece.
5. Hold a line that starts with `-----` until it is whole.
6. At the end, replace the live text by the whole text, cleaned as today.
7. Test of acceptance: for any text and any cut, the live text is the beginning of the finished text.

**What it does not catch.** The first three are the same today.

- A stored value under 8 letters.
- A secret split over two thoughts or two commands.
- A secret that becomes known only after it was shown. Run tokens are added that way during a run. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2956]
- New: a text without blanks, such as Chinese or a row of dots, appears only at the next blank or line break. That is a delay, not a leak.

**Two traps in our own code**

- The steps file holds 8 MB. Writing the whole growing text again each time fills it quickly, so a live record must carry only the new letters.
- A bot can have a limit on the size of its log, and a run that reaches it is stopped. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2877-2880] Live events make the log much larger, so they must not count against that limit.

## 7. What may one click do?

| Danger | Guard | Exists today |
|---|---|---|
| The pointer slips | Act only when press and release hit the same button | No |
| A click only brings the window to the front | Ignore the first click for a moment after the window gets focus. tmux reports focus only with `focus-events` on | No |
| A double click | The second click within 500 ms does nothing | Yes |
| The card opens or moves under the pointer | A button counts only when it was drawn before the press | Partly, for `Enter` and the footer |
| Yes to something unread | Yes stays locked until the whole action was shown | Yes |
| Noticed too late | `Take back` for 10 seconds | Yes, but not for a memory, a skill or a test |

Round 11 advised that a click should never send. The lead does not follow that: it is the opposite of what the operator asked, and the guards above answer the reasons it gave.

## 8. What to port

Both programs are TypeScript and ours is Rust with ratatui, so "port" means translate. Of the drawing code only the rules carry over.

| Part | Source, size | Code or design | Where it goes |
|---|---|---|---|
| Marking of changed words | Pi `diff.ts` lines 28-76 and 117-129, about 60 lines, plus the length limit of Pi-Bolt lines 42-47 | Code, translated. It uses the npm package `diff`, so the word comparison must be written new | New file beside `components/step_row.rs` |
| Colours for thought, box and edit | `theme/dark.json`, 78 lines, about 8 values used | Data | `style/` |
| Thought | `assistant-message.ts` lines 175-233 | Design | `layout/chat.rs`, `layout/live.rs`, `text/markdown.rs` |
| Tool box | `tool-execution.ts` lines 94-173 and 288-294 | Design | `components/step_row.rs`, `layout/live.rs` |
| Command with five lines and a clock | `bash.ts` lines 18-94, `render-utils.ts` lines 126-164 | Design | `layout/live.rs` lines 729-765 |
| Press, release, click | `tui-alt-screen.ts` lines 924-956, `select-list.ts` lines 110-146 | Design, a rule of a few lines | `event.rs`, `update/mod.rs`, `state/card.rs` |
| Scroll place and redraw pace | `scroll-view.ts` lines 140-238, `tui.ts` lines 1404-1451 | Design | `app.rs`, `update/live.rs` |
| Speed work of Pi-Bolt, plugins, its 16 extra themes | Thousands of lines | Leave | |

**Licence duty.** Both are MIT. Any copied or translated code needs a section in `.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md` with the full licence text. Pi names Earendil Inc. Pi-Bolt names Mario Zechner, Earendil Inc. and OpenSec. That file also lists sources of which only the design was taken, so all four phases add to it. (checked)

## 9. Build proposal

Four phases. Each can be shipped alone. Phase 2 and 3 carry no secret risk, so they come first.

### Phase 2: buttons and mouse

- **The operator sees:** answers as filled buttons that light up under the pointer, look pressed while the button is down and act on release. A grey, locked Yes says why. `Send` and `Take back` are buttons too. Keys keep working as today. Drawing, not a screenshot:

```text
  ┌─ PERMISSION ─────────────────────────────────────┐
  │ hello wants to delete                            │
  │ rm -r dist/2025-*                                │
  │                                                  │
  │  [ 1  Yes ]   [ 3  No, tell hello what to do ]   │
  │  [ 2  Yes, for this exact command until 11:05 ]  │
  └──────────────────────────────────────────────────┘
```

- **Files:** `event.rs`, `app.rs`, `update/mod.rs`, `update/overlay.rs`, `state/card.rs`, `layout/overlay/card.rs`, `screens/bot_page.rs`, `style/`, the app README and `drawings.md` lines 261 and 412, which say today that a click never sends.
- **Ported:** the press and release rule of Pi, as design.
- **Risk:** medium. An answer sent by mistake. Text selection uses the same press and release and must keep working.
- **Proof:** one test per danger of section 7, new pictures at 120, 80 and 46 columns, and a hand test with a real mouse in a real terminal and in tmux.

### Phase 3: the look of Pi

- **The operator sees:** the whole thought in the chat, in grey italics, folded by a click. Each step as a coloured box. The last five lines of a command and `Took 8.2s`. Lines around an edit and marked words.
- **Files:** `layout/chat.rs`, `layout/chat/talk.rs`, `layout/live.rs`, `components/step_row.rs`, `style/`, a new file for marked words, the notices file.
- **Ported:** the word marking as code, the colours as data, the rest as design.
- **Risk:** low. More rows per step, so a small window shows fewer steps. Under 24 rows the short form of today stays.
- **Proof:** snapshot tests, and pictures of the same invented run beside the pictures of Pi.

### Phase 4: live thoughts and live text

- **The operator sees:** the thought and the answer growing word by word, where the runtime gives them.
- **Files:** `runtime/lib/run-steps.ts` (readers, hold-back rule), `run-steps-recorder.ts` (shorter wait than 250 ms while text arrives), `run-record.ts`, `dispatch.ts` and `runner.ts` (Pi in JSON mode, log limit), `state/live.rs` (add letters to a step), `fanout-run.cjs` or the argument step for `--include-partial-messages`, and rule 1 of the shared contract.
- **Ported:** nothing. The hold-back rule is ours.
- **Risk:** high. It touches the secret rule, the command line of the runs and the way the answer of a Pi run is read. Live pieces and the finished block of Claude Code do not carry the same id today, so the builder must pair them by message and block.
- **Proof:** the acceptance test of section 6 with random cuts, one recorded real run per runtime, and proof that `live_steps: false` still gives the exact command line of today.

### Phase 5: live command output

- **The operator sees:** the last five lines of a command while it runs, and `Elapsed 4s`.
- **Files:** `run-steps.ts`, `state/live.rs`, `layout/live.rs`.
- **Risk:** medium. Output is more likely than a thought to hold a secret, and it can be long. Claude Code gives nothing here, so its rows show the clock only.
- **Proof:** as phase 4, with recorded output that holds an invented secret, a progress bar and colour codes.

## 10. Choices for the operator

### Choice 1: how raw may a live thought be?

| Option | What it means |
|---|---|
| **A. Live, with hold-back (advised)** | Thoughts grow word by word, about 2 letters late. Stored secrets stay as hidden as today |
| B. Live and untouched | Every letter at once. A secret the bot thinks about stands on your screen, also while you share it. It needs a second path beside the steps file and breaks the rule "Nothing raw is ever shown" |
| C. As today | A thought appears only when it is complete |

Advice: A. The eye cannot tell it from B. No option makes Claude Code or Codex show more than their summary.

### Choice 2: does one click send an answer, or two?

| Option | What it means |
|---|---|
| A. One click sends everything | As Claude Code does. All guards of section 7 stay. A wrong Yes can be taken back for 10 seconds, but only if you notice it |
| **B. One click for No and for replies, two for Yes (advised)** | The first click on Yes turns that same button into `Click again to send Yes`. The pointer does not move. A double click does not count as two |
| C. As today | One click chooses, a second one on the footer sends |

Advice: B. A wrong No costs a new question. A wrong Yes can delete files. When A is chosen, a yes to a memory, a skill or a test must still ask twice, because it cannot be taken back.

## 11. What the check did to each recommendation

| Recommendation | Verdict | By |
|---|---|---|
| Act on release, only on the same button (phase 2) | Checked | Source of Pi, section 2 |
| Light up under the pointer (phase 2) | Checked that the events arrive. The lists of Pi do not do this | Source of crossterm |
| Ignore the click that brings the window to the front (phase 2) | Checked that the focus event arrives. How long to wait is a guess of the lead | Our source |
| A click never sends | Refused | Section 7 |
| Whole thought, coloured boxes, five lines, clock (phase 3) | Checked | Source and pictures of Pi |
| Marked words in an edit (phase 3) | Checked | Source of Pi |
| Show live text at once or with the first hold-back rule | Refused | Test, section 6 |
| Show live text with the corrected rule (phase 4) | Checked by a test | Section 6 |
| Live thoughts of Pi need only a new reader | Corrected: the run must start in JSON mode | Source of Pi |
| Live thoughts of Claude Code through its flag (phase 4) | Inferred, one real run must prove it | Docs |
| Live command output (phase 5) | Checked for Pi, unknown for Codex, OpenCode and Vibe | Docs of Pi |

**Corrections to the rounds**

| Round | Claim | Verdict |
|---|---|---|
| 7 | The mouse is on only with `--mouse` | Wrong. It is on by default. Round 8 corrected it |
| 8 | The agent list under the prompt could not be found | Solved: it is a separate package |
| 9 | Pi's session file holds the thought pieces, so only our reader must change | Not shown. The cited page describes `pi --mode json`. Pi saves a message when it ends, so the run must be started in that mode. [SOURCE: https://github.com/earendil-works/pi/blob/4f4f7d5/packages/coding-agent/src/core/agent-session.ts#L1267-L1285] |
| 11 | A click should never send | Refused, see section 7 |
| 12 | The corrected rule lets a value under 8 letters through that today's cleaning removes | Wrong. Today's cleaning does not look for such values either. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts:52-53] |
| 12 | The test allows three letters too much | Right for the earlier test. The final test allows none |
| Lead, before round 10 | The first hold-back rule is safe, 60 of 60 rounds | Wrong. Its test had no wrapped secret |

## Eliminated Alternatives

| Alternative | Why it was dropped | Round |
|---|---|---|
| Show live text without cleaning | Up to 48 letters of an invented secret came through | 10 |
| The first hold-back rule | Leaked when a secret was wrapped or held a colour code | 10, lead |
| Write the whole growing text again each time | Fills the steps file of 8 MB | 10 |
| Run or embed Pi-Bolt itself | Out of scope, and its drawing code does not fit ratatui | 12 |
| Copy the speed work of Pi-Bolt | It solves a problem of a JavaScript program and changes nothing on screen | 4, 8 |
| Draw calls that one tool makes inside another | Neither program draws them | 3 |
| A click never sends | Against the wish of the operator, and other guards exist | 11, lead |

## Divergence Map

No divergent pivots were made, none failed and none was overridden. The rounds followed the fixed order in section 12 of the strategy. Orders 9 and 10 ran in the extension of two rounds. No frontier is left.

## Supported Claims

Every finding carries the trust tier `weak` in the registry, because each stands on one round. No citation and no round was flagged. The order below is therefore by the check of the lead.

- Checked by opening the source: each row marked "checked" in sections 2, 3 and 4 (rounds 1, 2, 3, 4, 7, 8, 9 and 11).
- Checked by running a test: section 6 (round 10).
- Checked by looking: section 5.
- By a round only: the folding numbers, the number of themes, the keys of the question screens and the calls inside a tool (rounds 3 and 8), and the texts of four of the five reports (round 11).

## Non-Claims

- The stop reason proves only that the cap of twelve runs was reached. It does not prove that nothing is left to find.
- The loop did not close as complete. Its closeout refused with `count_only_state_findings_not_reconstructed`: the state counts 114 findings, the registry holds 97. Round 12 wrote its 17 findings as a table and as paragraphs, and the reducer reads only list items. The 17 findings are in `iterations/iteration-012.md` and in `deltas/iter-012.jsonl`, and this synthesis uses them. No finished round was changed to pass the check.
- No runtime was started. What Codex, OpenCode and Vibe print while they think is unknown.
- The hold-back rule was tested on random invented texts. That is strong evidence, not a proof.
- The pictures do not show our app beside a running Pi.

## 12. Open Questions

- Does `claude -p` with `--include-partial-messages` print thought pieces, on which models and how fast?
- What do Codex, OpenCode and Vibe print before a block is complete?
- May code of `opensec-pi-subagents` be reused? Its licence was not read.

## References

- `iterations/iteration-001.md` to `iteration-012.md`, without 005 and 006, which failed
- `synthesis-v1-r10.md`, the interim synthesis
- `hold-back-test/hold-back.test.ts`
- `specs/system-skilled-bots/008-live-run-view/shared-contract.md` and `008-design-perfection/design/drawings.md`

## Convergence Report

- Stop reason: maxIterationsReached
- Total iterations: 12, of which 10 completed and 2 failed (runs 5 and 6)
- Questions answered: 5 / 5
- Remaining questions: 0 of the five key questions. The open points stand in section 12
- Last 3 iteration summaries: run 10 live thoughts and secrets (0.93), run 11 clicks (0.93), run 12 port table and disproof (0.82)
- Convergence threshold: 0.05, telemetry only under this stop policy
- Divergence summary: no divergent pivots recorded
