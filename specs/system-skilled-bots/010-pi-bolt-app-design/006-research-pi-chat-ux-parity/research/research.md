# Pi chat parity for the bots app: final analysis

## 1. Question

The operator wants the chat of `bots-ui` to look like Pi and to work exactly like it, with a fork of the question plugin and the good parts of the Claude Code look plugin. This document says how Pi looks and behaves, what our app does differently and how each gap can be closed. It builds on `../../001-research-pi-bolt-terminal-design/research/research.md`.

## 2. How the evidence was made

1. Five Mistral workers ran two rounds each, ten iterations in all.
2. The orchestrator ran the real Pi 1.11.0 with both plugins on a scripted local stand-in, and the real `bots-ui` on invented data. No model was called for a picture.
3. GPT 6.3 Astra reviewed the ten files, the sources and 22 pictures. Its review is the backbone of this document and stands whole in `astra-analysis.md`.
4. The orchestrator opened the source line of every correction Astra made. All five held.

Marks used below.

- **[C]** Checked by the orchestrator in the source or in a picture of the running program.
- **[A]** Read by Astra in the source, not opened a second time.
- **[W]** Read by a Mistral worker only.
- **[I]** Inferred.

Short paths. `PI` is `/Users/michelkerkmeester/.pi/agent/install/releases/1.11.0/node_modules/@earendil-works/pi-coding-agent/dist`. `TUI` is the `pi-tui/dist` folder beside it. `ASK` is `/Users/michelkerkmeester/.pi/agent/npm/node_modules/@juicesharp/rpiv-ask-user-question`. `CCUI` is `/Users/michelkerkmeester/.pi/agent/npm/node_modules/pi-claude-code-ui/extensions`. `APP` is `.skilled/skills/system-skilled-bots/runtime/bots-tui`. `LIB` is `.skilled/skills/system-skilled-bots/runtime/lib`.

## 3. Short answer

Our app is a dashboard with a chat in one pane. Pi is a chat and nothing else. Phases 002 to 005 changed how a step looks inside the pane, so the page still reads as a dashboard. They also copied stock Pi, while the operator's Pi runs a plugin that replaces those coloured boxes with single quiet lines. The way to parity is a full-page chat, one transcript that keeps the work, folded tool calls and a question screen that takes the place of the input.

## 4. How the Pi chat looks and behaves

### 4.1 Page

- A transcript takes all free rows and follows its end. Under it stand waiting messages, the status line, the editor and the footer. The editor keeps at least 3 rows. [C] [SOURCE: PI/modes/interactive/chat-viewport.js:4-25]
- No side panel, no header, no tabs, no key legend, no clock and no speaker names. [C] [SOURCE: pictures/pi/pi-120-03-done.png]
- At 120 by 40 an idle page has 35 transcript rows, 3 editor rows and 2 footer rows. [C] [SOURCE: pictures/pi/pi-120-03-done.png]

### 4.2 Alignment and rhythm

- Counted from 0, a mark stands in column 1 and text in column 3. Details of a tool stand in column 3 with a branch line and their text in column 5. The user band and the editor share the same inset. [C] [SOURCE: CCUI/index.ts:3670-3783] [SOURCE: pictures/pi/pi-120-04-expanded.png]
- One empty row separates blocks. A tool and its details touch. List items touch. [C] [SOURCE: pictures/pi/pi-120-03-done.png]

### 4.3 Marks and colours, measured from the running program

| What | Mark | Colour |
|---|---|---|
| User message | `❯` | text `#dee0e1` on a full-width band `#213b49` |
| Thought | `∴ Thinking:` | `#7d7d7e`, upright |
| Answer | `●` | the terminal's own text colour |
| Tool done, tool failed | `●` | `#68b78d`, `#ea7f81` |
| Tool name, path or command | none | bold `#dee0e1`, `#a798d7` |
| Branch lines | `├ │ └` | `#3f3f40` |
| Working line | `· ✢ ✳ ✶ ✻ ✽` | words `#a08ed5`, numbers `#9da5a9` |
| Editor rules | `─` | `#9776e5` at thinking level high, other levels differ |
| Footer and hints | none | `#7e888e` |
| Added row, removed row | `▌` and `+` or `-` | `#15251c`, `#281616` |

[C] The table was read from the colour codes of the captures, with `pi-120-03`, `-04`, `-05`, `-20` and `-28` as input.

### 4.4 Tool calls

- Calls in a row fold into one sentence such as `Read 2 files, ran 1 shell command`. A running group shows its newest call under it. A failure turns the dot red and adds `· 1 failed`. [C] [SOURCE: CCUI/index.ts:1382-1418] [SOURCE: pictures/pi/pi-80-01-failed.png]
- `edit`, `write`, `apply_patch` and commands that edit files never fold. [C] [SOURCE: CCUI/index.ts:1124-1128]
- A command that ran shows `Done (11 lines)`. The output opens with Ctrl+O or a click, 10 lines at first. A running command shows a line count and a clock, no output. [C] [SOURCE: CCUI/index.ts:5112-5125] [SOURCE: pictures/pi/pi-120-05-command-running.png]
- A diff stands between two rules with line numbers, a coloured bar, tinted rows and syntax colours. It folds at 24 lines. Changed words get a stronger tint when one removed line pairs with one added line and at least 15 percent is the same. [C] [SOURCE: pictures/pi/pi-120-03-done.png] [A for 24 and 15 percent]
- Side by side needs 150 columns, 60 cells per code column, fewer than 8 lines that would wrap and less than 20 percent of them. [C] [SOURCE: CCUI/index.ts:5492-5495] [SOURCE: CCUI/index.ts:6363-6387]

### 4.5 What moves

- The working mark steps each 170 ms, forward and back. [C] [SOURCE: CCUI/spinner.ts:125-138]
- The dot of a running tool blinks each 500 ms, all dots together. [C] [SOURCE: CCUI/index.ts:4735]
- The words refresh once a second. The clock shows after 30 seconds, or earlier when tokens or thinking are known. [C] [SOURCE: CCUI/spinner.ts:766-776] [SOURCE: CCUI/spinner.ts:839-865]
- Nothing else moves. This is why it feels calm. [C]

### 4.6 Input and keys

- The editor grows to 30 percent of the rows, at least 5. That is 12 rows at 40 and 7 at 24. Ours stops at 6. [C] [SOURCE: TUI/components/editor.js:420-424] [SOURCE: APP/src/style/metrics.rs:76]
- `/` opens five suggestions under the lower rule. The input moves up by six rows to make room. The footer stays. [C] [SOURCE: TUI/components/editor.js:478-498] [SOURCE: pictures/pi/pi-120-09-slash.png]
- Enter during work steers the running turn. Alt+Enter queues a follow-up and Alt+Up takes it back. Ctrl+O opens tool output, Ctrl+T hides thoughts, Ctrl+G opens an editor. [C] [SOURCE: PI/core/keybindings.js:38-60]
- The plugin lets a click slip by one cell and holds the page still while the button is down. [C] [SOURCE: CCUI/index.ts:2106-2118]
- A copy leaves out the marks, branches and code borders. [A] [SOURCE: CCUI/index.ts:2302-2311]

## 5. The question plugin and what a fork is

1. A call holds 1 to 4 questions with 2 to 4 options. [C] [SOURCE: ASK/tool/types.ts:4-8]
2. The screen takes the place of the editor. The transcript stays above it. It takes at most 70 percent of the rows and at least 12. That is 28 rows at 40 and 16 at 24. [C] [SOURCE: ASK/presentation.ts:11-70]
3. A tab row shows every question and `Submit`. Tab and the side arrows move. [C] [SOURCE: ASK/state/key-router.ts:141-155]
4. Single choice: Enter or a digit records and goes on. Multiple choice: Space, Enter or a digit toggles, and `Next` goes on. The last row takes your own words. [C] [SOURCE: ASK/state/key-router.ts:269-328]
5. `n` writes a note on a question or on the whole. [C] [SOURCE: ASK/state/key-router.ts:238-246]
6. A preview stands beside the options from 100 columns, with a gap of 2, at least 30 cells for the options and 45 for the preview. Below that it stands under them. [C] [SOURCE: ASK/view/components/preview/preview-layout-decider.ts:6-37]
7. The last tab lists the answers and asks `Submit answers` or `Cancel`. [C] [SOURCE: pictures/pi/pi-120-28-ask-review.png]
8. One question alone is sent by one key. It has no review tab and its answer ends the dialog. [C] [SOURCE: ASK/state/key-router.ts:76-84] [SOURCE: ASK/state/state-reducer.ts:245-247]
9. Ctrl+] folds the screen away and brings it back. [C] [SOURCE: pictures/pi/pi-80-05-ask-collapsed.png]

**The fork is a rewrite, not a copy.** The plugin is TypeScript on Pi's drawing library. Its rules for state, keys and layout are separate and clean, so they can be written again in Rust with the MIT notice kept. [C] [SOURCE: ASK/LICENSE]

**What today's data can carry.** A needs-you item holds one question, plain option texts and one answer text. An unknown field makes it invalid. [C] [SOURCE: LIB/needs-you.ts:356-375] The new look works for single questions and approvals on today's data. Several questions, checkboxes, option descriptions, notes and previews need new fields first.

**What stays ours.** Expiry, the digest a yes is bound to, the masking of a shown command, standing permissions and the rule that a key pressed before the card was drawn does nothing. [C] [SOURCE: APP/src/state/card.rs:14-16] [SOURCE: APP/src/state/card.rs:1579-1583]

## 6. The gaps in order of weight

1. **The permanent frame. Critical.** Panel, header, tabs, schedule, rules and key legend leave the chat 83 of 120 columns, and 54 of 80. At 80 columns the diff is gone. [C] [SOURCE: APP/src/style/metrics.rs:34-51] [SOURCE: pictures/today/today-80-edit.png] Close it: the chat is the page, the bots list opens on demand.
2. **The work disappears. Critical.** When a run ends the renderer returns no rows, and `✓ done in 21s` is all that is left. [C] [SOURCE: APP/src/layout/chat/block.rs:72-77] [SOURCE: pictures/today/today-120-rest.png] Close it: one ordered transcript for running and finished turns.
3. **Every step is a coloured slab. Critical.** Three small steps take eleven rows. Pi takes one or two. [C] [SOURCE: pictures/today/today-120-work.png] Close it: fold calls, keep colour for changed lines.
4. **Status and input. Very high.** Ours says `working 28s · 4 steps` far above the input and never names the work. [C] [SOURCE: APP/src/components/working_line.rs:26-71] Close it: a line right above the input that names the work.
5. **Questions. Very high.** A boxed form of at most 64 cells with a `Send` button. [C] [SOURCE: APP/src/layout/overlay/card.rs:1350-1359] Close it: the fork.
6. **Clock and name on every message. High.** Text stands 7 cells in, like a log. [C] [SOURCE: APP/src/components/turn.rs:28-48]
7. **Slash commands. High.** Twenty rows take the page and lift the input to the top. [C] [SOURCE: pictures/today/today-120-slash.png] Close it: five rows under the input.
8. **No steering. High in use, invisible in pictures.** One line waits in the app. The runtime leaves a later message out of a running turn on purpose. [C] [SOURCE: APP/src/update/chat.rs:778-800] [SOURCE: LIB/conversation.ts:701-712]
9. **Colour and motion. Medium once the rest is right.** Close it with the table in 4.3.

## 7. Why phases 002 to 005 still fall short

- The design document measures the page against the Orca agent app. [C] [SOURCE: APP/design/DESIGN.md:3] [SOURCE: APP/design/DESIGN.md:179]
- The earlier work copied stock Pi's boxes. The operator's Pi does not draw them. [C] [SOURCE: pictures/pi/pistock-120-01-done.png] [SOURCE: pictures/pi/pi-120-03-done.png]
- Parts were judged one by one. No whole screen was held beside Pi. [I]

## 8. Design direction

The full text is section D of `astra-analysis.md`. In short:

1. The chat takes the whole terminal at 120 and at 80 columns. A narrow window changes wrapping, never the interface.
2. One transcript, in the order things happened. Marks, columns and blank rows as in 4.2.
3. Thoughts in grey, tool calls folded, diffs open, commands as one line with their result.
4. The working line stands above the input and names the work.
5. The input is two rules and `❯`. The footer is two quiet lines with the folder, the bot, the use and the model. A question from another bot shows there in orange. Focus never jumps.
6. The question screen and the approval replace the input. Approval keeps its command, its facts and its expiry.
7. Every send takes two steps.

The mock in `../scratch/pi-chat-mock` draws this. The pictures stand in `../pictures`.

**The mock is Astra's first round.** Its improvement round and the fresh final review did not run, because Codex refused with "You've hit your usage limit" and named 02:14 on 24 December 2026 as the next try. These points in the pictures are known and open. The prompt that asks Astra to solve them is `../scratch/astra-prompts/3-improvement-not-run.txt`.

1. Ctrl+G opens the bots list in the mock. Pi and our app both use it for the external editor. [C] [SOURCE: PI/core/keybindings.js:48-51] [SOURCE: APP/src/keys/chat.rs:341] `/bots` works too and has no conflict.
2. The approval leaves out the expiry and the offer to allow this exact command until tomorrow. Both must stay. It also starts on `Allow once`, so two presses of Enter allow the command. The mock drops a second press within 350 ms, but not a later one. Today nothing is chosen at the start.
3. The page of a bot at work says `Read 2 files` and `Ionizing` while a command runs. It should say what runs.
4. The bots list shows names and no line about what a bot needs. The sign for another bot is lavender, where the design direction asks for orange.
5. A choice is not drawn yet: live output under a running command without a key. Pi shows none. Our app shows five lines today.
6. A plain terminal reports Ctrl+] as Ctrl+5 to crossterm. The mock accepts both now, and the app must do the same. [C] [SOURCE: /Users/michelkerkmeester/.cargo/registry/src/index.crates.io-1949cf8c6b5b557f/crossterm-0.29.0/src/event/sys/unix/parse.rs:110-111]

## 9. What Rust can match

- All cells, colours, marks and timings above can be drawn with ratatui 0.30. The mock proves the drawing, not the wiring to real runs. [C]
- Markdown, highlighting and changed words already exist in the app. No new package is needed. [C] [SOURCE: APP/src/text/highlight.rs] [SOURCE: APP/src/text/markdown.rs]
- Reading the terminal's own palette needs own code, because crossterm 0.29 has no command for it. Medium cost. [W]
- Pictures in the chat need raw terminal codes. High cost, and nothing in the goal asks for them. [W]
- The step store has limits. 16,384 characters per text or output, 32,768 per patch, 8 MiB per file, and bodies shrink to 500 characters after 4 MiB. A transcript must say when text was cut. [C] [SOURCE: LIB/run-steps.ts:53-66]
- Real steering needs the runtime and each executor to take a message during a run. Very high risk. [C for the runtime] [SOURCE: LIB/conversation.ts:701-712]

## 10. Build phases

1. **Full-page chat.** New page layout, bots list on demand, footer, input. No new runtime fields. Medium risk.
2. **One transcript.** Work stays after the run. High risk, because messages, runs and steps need stable links.
3. **Quiet tools.** Folding, diffs and commands in the plugin's look. Medium risk.
4. **Working line, input growth and slash list.** Medium risk.
5. **Questions and approvals on today's data.** The fork's look and keys. High risk, all approval checks stay.
6. **The full questionnaire.** New runtime fields for several questions, checkboxes, descriptions, notes and previews. High risk, other channels read the same item.
7. **Steering.** Runtime work for each executor. Very high risk. Until then a waiting line is called queued.
8. **Whole-screen check.** Every state at 120 by 40 and 80 by 24 beside the Pi pictures.

Phases 1 to 4 give the look. Phase 5 gives the question screen. The files of each phase stand in section E of `astra-analysis.md`.

## 11. What was corrected on the way

**Astra corrected the first synthesis. All five hold.**

- The operator's Pi shows a result line for a finished command, not five output lines.
- The slash list does move the input, by six rows.
- The plugin allows a one-cell slip in a click.
- Side by side needs more than 150 columns.
- Our card is at most 64 cells wide, not always.

**Astra found what the Mistral workers missed.** The shared column grid, the job of an empty row, which tools never fold, the separate clocks, the preview layout numbers, the store limits, the renderer line that drops finished work and the question about short secrets. The workers had the fold sentences, spinner marks and thresholds. They did not say which of it makes the page feel like Pi.

**Rejected or changed from Astra's text.**

- Its colours were estimates from pictures. The measured values in 4.3 replace them.
- Ctrl+B for the bots list is cursor left in Pi's editor, so it cannot mean something else in a Pi-like input. [C] [SOURCE: TUI/keybindings.js:14]
- Its worry that secrets shorter than 8 characters are not looked for is true for that matcher. [C] [SOURCE: LIB/run-steps.ts:67-68] The code says why: shorter values match ordinary text too often. It is an existing limit and not a new one, so it is recorded in section 12.

**Mistral claims that were wrong.**

- "Pi does not band human messages." It does. [SOURCE: pictures/pi/pi-120-02-grouped.png]
- "Tool calls are hidden behind Ctrl+T." True only after a run. [SOURCE: pictures/today/today-120-work.png]
- "The working line does not show the thought." It does. [SOURCE: pictures/today/today-120-think.png]
- "Buttons are invisible without the mouse." The mouse is on by default. [SOURCE: APP/src/lib.rs:116-118]
- "Our app acts when the button goes down." A button acts on release since phase 002. [SOURCE: APP/src/state/pointer.rs:7]
- "Pi's input has no frame." It has two rules. [SOURCE: pictures/pi/pi-120-01-empty.png]

## Eliminated Alternatives

| Alternative | Why not |
|---|---|
| Run the plugin inside our app | It is TypeScript bound to Pi's drawing library |
| Put Pi itself in a pane | It would pass by the bot runtime, its permissions and its masking [I] |
| Polish the present pane | Phases 002 to 005 did this and it still reads as a dashboard |
| Copy stock Pi's boxes | The operator's Pi does not show them |
| Recolour the dashboard | The three critical gaps are about structure |

## Divergence Map

Five frontier nodes, one per area, both rounds on each. No pivots, failures or overrides, and no child nodes. Breadth is not proof that the topic is exhausted.

## Supported Claims

Every line marked [C] above is supported by the source or picture beside it. The claims that carry the design are the page (4.1), the grid (4.2), the fold rules (4.4), the single question (5.8) and the first three gaps (6.1 to 6.3). The registry marks nine citations of the critique worker as `quote_not_found`. They count as unverified and no recommendation rests on them.

## Non-Claims

- The run stopped at its limit of ten iterations. That does not prove that every gap was found.
- Costs and risks are judgment from reading code.
- Colours were measured in one terminal setup with the theme `dark`. Another theme gives other values.
- Nobody worked a day in the new design. A picture shows look, and the mock shows keys on invented data.
- Whether crossterm hands a terminal's colour reply to the app is unknown.

## 12. Open Questions

1. How can a run that works take a new message, per executor?
2. Which code links a chat message, its run and its steps for old runs, so that old work can be shown?
3. Are stored secrets under 8 characters stopped anywhere else before they reach the screen? The matcher skips them.

## 13. Conflicts with fixed decisions, for the operator

1. **Two steps to send.** Pi sends one question alone with one key. Every variant drawn here keeps two steps. Exact parity would drop one.
2. **Held-back secrets.** Pi shows text as it comes. Our growing text can lag a moment while the hold-back rule checks it. No design here changes that.

## 14. References

Iterations: `lineages/vibe-1` to `vibe-5`. Astra's analysis: `astra-analysis.md`. Pictures: `../pictures/index.md`.

## 15. Convergence Report

- Stop reason: maxIterationsReached
- Total iterations: 10
- Questions answered: 5 / 5
- Remaining questions: none of the five key questions. Three new ones stand in section 12
- Last 3 iteration summaries: vibe-4 run 2, gap weights (0.90), vibe-5 run 1, feasibility baseline (0.94), vibe-5 run 2, feasibility matrix (0.81)
- Convergence threshold: 0.05
- Divergence summary: no divergent pivots recorded
