## A. Verdict on the research

**The research identified the right problem. Its recommendations need a more precise reference before implementation.**

The target is Pi 1.11.0 with both installed plugins. Stock Pi explains some underlying behaviour. The installed plugins determine much of what the operator actually sees.

The strongest evidence is the comparison between pictures 3, 14 and 17. Our current implementation resembles stock Pi inside a dashboard. The operator's Pi has a much quieter transcript, a different reading order and far less permanent furniture.

I would keep the research, correct the following claims and use the design below as the implementation direction.

Source abbreviations throughout this review follow the synthesis. `PI` means Pi's interactive directory, `TUI` its drawing library, `CCUI` the UI plugin's extensions directory, `ASK` the question plugin, `APP` the Rust application and `LIB` the bot runtime.

### Claims that hold

- **The page architecture is the biggest difference.** Pi gives the transcript the remaining height and anchors a separate input area below it. The editor has a three-row minimum. `PI/chat-viewport.js:4-25`. Our application divides the page into bands and panes. `APP/src/layout/frame.rs:63-109`.
- **The application deliberately removes completed work from the conversation.** The active step renderer returns an empty list when the run stops working. `APP/src/layout/chat/block.rs:67-82`. This explains picture 15.
- **The question plugin is suitable for a Rust port.** Its schema, keyboard routing and state transitions are separate. The licence is MIT. `ASK/tool/types.ts:4-8`, `ASK/state/key-router.ts:269-325`, `ASK/state/state-reducer.ts:219-278`, `ASK/LICENSE:1-3`.
- **The current question contract is insufficient.** Unknown fields are rejected. Options are strings and an answer contains text. `LIB/needs-you.ts:354-378`.
- **Real steering needs runtime work.** The application holds one pending message. The runtime builds a queued request's conversation when dispatching it and explicitly excludes later human messages. `APP/src/update/chat.rs:778-798`, `LIB/conversation.ts:701-715`.

### Claims that need correction

1. **A folded Bash call does not show five output lines in the target experience.**

   That is stock Pi behaviour. The installed plugin defaults to `opencode` output mode. A completed command shows its result and line count. The default preview limit is ten lines. The running command preview defaults to zero lines.

   `CCUI/index.ts:5112-5125,9482-9501`. Pictures 3–5 confirm the difference.

2. **The slash list does move the editor.**

   Compare pictures 1 and 7. The editor moves upward by six rows to accommodate five commands and their position indicator. The footer remains anchored. The transcript gives up space.

   `TUI/components/editor.js:484-498`.

3. **The installed plugin allows a one-cell mouse slip.**

   Pi itself requires the same selection position on release. The plugin explicitly adjusts that behaviour and temporarily holds the scrolling transcript still during the press.

   `TUI/tui-alt-screen.js:1126-1129`, `CCUI/index.ts:2106-2118`.

4. **Automatic split diffs need more than 150 columns.**

   Each code column needs at least 60 cells. Automatic splitting is rejected when eight or more lines would wrap or when at least 20% would wrap. Forced split has a different minimum.

   `CCUI/index.ts:5492-5495,6363-6387`.

5. **Our question card has a maximum width of 64 cells.**

   It is narrower when the available conversation width is smaller. It can also become a separate page. `APP/src/layout/overlay/card.rs:41,1350-1359`.

### Claims the evidence does not establish

The synthesis occasionally gives a correct conclusion with the wrong evidence.

- Picture 3 has already scrolled past the user prompt. Picture 2 proves the prompt band.
- Picture 14 has also scrolled past the prompt. It does not prove stock Pi's user-message treatment.
- The question router establishes that a single question lacks a review tab. The reducer establishes that the answer actually completes the interaction. Both are needed. `ASK/state/key-router.ts:76-84`, `ASK/state/state-reducer.ts:245-246,277-278`.
- Exact visual parity across terminals remains unproved. Fonts, glyph widths, colour support and terminal settings can change the result.

## B. What the workers and the synthesis missed

### 1. The entire transcript shares one alignment

This is the most important small detail in the reference.

Using zero-based cell positions, the default visual structure is:

```text
012345678901234567890123456789
 ❯ The operator's message
 ∴ Thinking: Checking the file
 ● Read 2 files
 ● Edit src/cart/discount.ts
   ├ +3 -1 at line 6
   └ +3 -1 · 1 hunk
 ● The answer starts here.
   Its continuation starts here.
   ◉ Changed: ...
   ◉ Checked: ...
```

The symbol occupies column 1. Text begins at column 3. Continuations preserve that text column. Nested tool details begin at column 5.

The UI plugin deliberately gives past prompts and the live editor the same three-cell inset. It removes the original prompt's vertical padding and paints the background across every wrapped row.

`CCUI/index.ts:3670-3673,3721-3723,3754-3759,3780-3783,4653-4664`.

Our seven-cell clock gutter makes every message look like a record in a log. The difference is visible even before colour enters the comparison.

### 2. A blank row has a specific job

Picture 3 establishes the rhythm.

- One empty row separates major transcript blocks.
- A tool heading and its child details touch.
- Consecutive diff lines touch.
- Consecutive list items touch.
- The completion line has one empty row above it.

The plugin explicitly inserts a blank row above ordinary grouped summaries and before the completion line. `CCUI/index.ts:1405,3922`.

Today we spend rows on coloured padding, headings and separate cards. Pi spends them on separating ideas.

### 3. Grouping has boundaries

The recommendation to fold tool calls needs an actual grouping rule.

The plugin excludes `edit`, `write`, `apply_patch` and Bash commands recognized as file edits. Eligible adjacent calls become a group when the second arrives. Existing groups accept subsequent calls.

`CCUI/index.ts:1124-1128,1720-1744`.

A running group can show the latest active call underneath its summary. The line count is removed from that child to avoid repeating information. Repeated calls on the same subject have a separate compact presentation.

`CCUI/index.ts:1382-1418`.

That distinction matters. Reading files is background activity. Changing a file is something the operator needs to inspect.

### 4. The thought behaviour is configurable

The plugin supports `live`, `full` and `latest`. Its default is `live`. A streaming preview can be limited to the last 1–20 lines. The default preview setting imposes no such limit.

`CCUI/index.ts:691-700,3325-3333,3845-3882`.

The supplied completed screenshot still shows full thoughts. That is the visual target for this implementation. The exact local setting behind that capture is unknown.

A thought has its own treatment:

- A dim `∴` in the ordinary symbol column.
- A dim `Thinking:` label.
- Regular upright text in the supplied pictures.
- A brighter appearance on hover.
- A folded representation when hidden.

The current application's italic thought and `✻` occupy the wrong visual role. `APP/design/DESIGN.md:108`.

### 5. There are several independent animation clocks

The synthesis mentions the spinner and overlooks most of the motion model.

- **170 ms** for the working glyph. The six frames run forward and backward, including repeated endpoints. `CCUI/spinner.ts:125-138`.
- **500 ms** for ordinary running tool dots. The dots share one phase. `CCUI/index.ts:4735,4752-4758`.
- **1,000 ms** for activity text refresh. `CCUI/spinner.ts:774-775`.
- **100 ms** minimum thinking duration for a thought-duration indicator. It can persist for **3,500 ms**. `CCUI/spinner.ts:768-772`.
- **16–100 ms** adaptive drawing interval, based on five frame-cost samples. `TUI/tui.js:467-472,1005-1012`.

The spinner names the latest running tool and can add `(+N more)`. Elapsed time appears after 30 seconds or earlier when thinking status or token counts are available.

`CCUI/spinner.ts:839-865`.

This explains why the reference feels alive while almost everything on the page stays still.

### 6. The editor expands without losing its anchor

The editor allows `max(5, floor(rows × 0.3))` visible text rows.

That gives 12 text rows at 120×40 and seven at 80×24. The two horizontal rules are additional rows.

`TUI/components/editor.js:422,478-498`.

Our application caps its composer at six rows. `APP/src/style/metrics.rs:73-76`.

Pi's command suggestions belong to the editor. They consume additional height beneath its lower rule. They are part of the same layout calculation.

### 7. The question plugin has a particularly good responsive layout

The preview requires both the terminal and the available pane to be at least 100 cells wide. A side-by-side preview uses a two-cell gap. The options column has a 30-cell minimum and a 50% maximum. The preview needs at least 45 cells. A stacked preview gets one separating row.

`ASK/view/components/preview/preview-layout-decider.ts:6-37`.

The inline questionnaire's maximum height is:

```text
min(terminal rows, max(12, floor(terminal rows × 0.70)))
```

That is 28 rows at 120×40 and 16 at 80×24.

`ASK/presentation.ts:4-11,70`.

The plugin also distinguishes focus, checked state, recorded answers and notes. Checking a multiple-choice option updates the stored answer immediately. Moving back to a question must retain that state.

`ASK/state/state-reducer.ts:219-278`.

### 8. Copying is part of the design

The plugin marks decorative content separately. Its copy logic removes those marks.

`CCUI/index.ts:360-365,2302-2311,3099,3174,3330-3333`.

A copied answer should contain the answer. A copied command should contain the command. A copied code selection should remain usable code.

This needs to be designed into the transcript model before the renderer is built.

### 9. There is a significant runtime constraint

The existing recorder has finite storage.

`LIB/run-steps.ts:52-65` sets these limits:

- 16,384 characters for text and output.
- 32,768 characters for a patch.
- Growing text stops being recorded at 2 MiB.
- Bodies shrink to 500 characters at 4 MiB.
- The steps file has an 8 MiB limit.

Consequently, a historical transcript cannot promise unlimited expansion. It must distinguish folded content from content that was never retained.

There is also a safety issue worth resolving before extending the display.

`LIB/run-steps.ts:68,171-176` excludes secret forms shorter than eight characters from that particular matcher. The recorder does use a streaming hold-back mechanism at `1142-1153`.

**I cannot establish from this code that every stored secret is protected on every display path.** A separate upstream restriction or another masking layer could cover short values. That needs verification. The supplied screenshots cannot establish it.

## C. The gaps in order of weight

The following ranking is my design judgment from all 22 supplied pictures and the source. It measures the effect on perceived Pi parity.

### 1. The permanent dashboard frame

**Weight: critical.**

Pi gives the conversation the terminal. Our application permanently displays a title, list of bots, tabs, schedule, dividers and keyboard bar.

`APP/src/layout/frame.rs:63-109`, `APP/src/style/metrics.rs:34-51`, `APP/design/DESIGN.md:149`.

The damage is worst at 80 columns. Picture 22 leaves roughly 52 cells for the conversation and loses the diff entirely.

**Close it** by making the selected conversation the default full-screen page. Move the bot list to an explicit switcher.

### 2. The conversation loses its history

**Weight: critical.**

Pi leaves the investigation, explanation, edit, verification and answer in their original order.

Our renderer discards the working block when the run ends. Picture 15 then shows a generic completion receipt and the answer.

`APP/src/layout/chat/block.rs:67-82`, `APP/src/layout/chat/talk.rs:309-311`.

The operator sees evidence vanish precisely when they are ready to inspect it.

**Close it** by rendering a persistent ordered turn from recorded events. Use one representation while streaming and after completion.

### 3. Every tool is a large coloured object

**Weight: critical.**

Picture 16 uses eleven physical rows from the beginning of the first read through the last running command. The target can summarize comparable investigation in one sentence, with an optional active child.

`APP/src/components/step_row.rs:48-66,162`, `APP/src/layout/chat/block.rs:25-35`.

The green slabs dominate the work. Their visual weight exceeds the answer's.

**Close it** with inline groups, small status dots and transparent backgrounds. Reserve coloured surfaces for actual changed lines.

### 4. The input and working status occupy the wrong places

**Weight: very high.**

Pi places current activity immediately above the editor. The operator can see what is happening without returning to the top of a long turn.

Our application puts `working 28s · 4 steps` above the activity. The input has a placeholder, a shared screen rule and a permanent key legend.

`APP/src/components/working_line.rs:26-71`, `APP/src/components/composer.rs:6-7,195-204`.

**Close it** with a bottom-anchored activity row, a two-rule editor and a quiet two-line footer.

### 5. The question experience belongs to a different interface

**Weight: very high.**

Pi replaces the input area with a navigable questionnaire. Our application draws a boxed card with a constrained width and a separate send control.

`APP/src/layout/overlay/card.rs:41,1350-1359`, `APP/src/components/question_card.rs:102-116`.

Pictures 8 and 19 show the same business question. The Pi version gives enough room to explain the options. Our version spends much of that space announcing that a question exists.

**Close it** with a Rust port of the plugin's questionnaire state, keyboard routing and responsive rendering. Preserve our approval safeguards.

### 6. The transcript has too much metadata

**Weight: high.**

Our clock, speaker name, date heading and run heading interrupt the conversation.

`APP/src/components/turn.rs:29-48,149,204-205`, `APP/src/layout/chat.rs:73-95`.

**Close it** by using symbol, alignment and background to identify the author. Put timestamps in an optional detail view.

### 7. The slash menu behaves like a separate application

**Weight: high.**

Picture 21 presents twenty entries and moves the composer near the top. Picture 7 retains the transcript and shows five suggestions.

`APP/src/layout/palette.rs:29-40,153-176,511-514`.

**Close it** with inline filtering, five visible suggestions and a position indicator beneath the editor.

### 8. The operator cannot influence the current turn naturally

**Weight: high for interaction, lower for still pictures.**

Pi accepts steering and follow-up messages separately. Our application's single pending message waits behind another send.

`APP/src/update/chat.rs:778-798`, `LIB/conversation.ts:701-715`.

**Close it** with explicit runtime support for steering, follow-up, editing pending messages and reliable acknowledgement.

### 9. The colours and motion carry the wrong emphasis

**Weight: medium once the structure is corrected.**

Our sheet uses bright white, blue, yellow and saturated green for ordinary activity.

`APP/src/style/sheet.rs:45-57`.

The reference spends most of its time in neutral grey. Lavender communicates focus. Green and red identify outcomes.

**Close it** by replacing the chat's colour roles and animation schedule. Recolouring the current dashboard alone would leave the largest gaps intact.

## D. Design direction

**Build a Pi-style conversation as the primary application surface. Keep bot management available one action away.**

The operator should recognize Pi from an empty screen, a single prompt, a working turn and a question. All four matter.

### 1. Page layout

#### 120×40

An idle screen has 35 transcript rows, a three-row editor and a two-row footer.

```text
 ❯ The cart total is wrong when a code is entered twice. Find out why and fix it.

 ∴ Thinking: Checking where discounts are applied.

 ● Read 2 files, ran 1 shell command (ctrl+o to toggle)

 ● The same code counts twice. I will count each code once.

 ● Edit src/cart/discount.ts
   ├ +3 -1 at line 6
     ───────────────────────────────────────────────────────────────
       6+ │ const seen = new Set<string>();
       7  │ for (const discount of discounts) {
       7- │   if (discount.active) {
       8+ │   if (discount.active && !seen.has(discount.code)) {
       9+ │     seen.add(discount.code);
     ───────────────────────────────────────────────────────────────
   └ +3 -1 · 1 hunk at line 6

 ● Bash ./scripts/test.sh                                      <1s
   └ Done (11 lines) (ctrl+o to toggle)

 ● A code now counts once, even when it is entered twice.

   ◉ Changed: src/cart/discount.ts
   ◉ Checked: all 66 tests pass.

 ✻ Turn took 21s

────────────────────────────────────────────────────────────────────
 ❯ █
────────────────────────────────────────────────────────────────────
~/storefront (main) · shop-helper
↑74k ↓214 9.2%/200k (auto)                              demo • high
```

This diagram illustrates alignment. The actual horizontal rules span all 120 cells.

During work, reserve the status row and its breathing space above the editor. Queued messages consume additional rows above that status. The transcript yields those rows.

#### 80×24

An idle screen has 19 transcript rows, the same three-row editor and the same two-row footer.

The 80-column version retains the entire width. It wraps prose, keeps tool headings and still displays unified diffs.

```text
 ● Edit src/cart/discount.ts
   ├ +3 -1 at line 6
     ─────────────────────────────────────────────────────────
       6+ │ const seen = new Set<string>();
       7- │ if (discount.active) {
       8+ │ if (discount.active && !seen.has(discount.code)) {
       9+ │   seen.add(discount.code);
     ─────────────────────────────────────────────────────────
   └ +3 -1 · 1 hunk at line 6

 ● Bash ./scripts/test.sh                                 <1s
   └ Done (11 lines) (ctrl+o to toggle)

 ● A code now counts once, even when it is entered twice.

 ✻ Turn took 21s

──────────────────────────────────────────────────────────────
 ❯ █
──────────────────────────────────────────────────────────────
~/storefront (main) · shop-helper
↑74k ↓214 9.2%/200k (auto)                        demo • high
```

A narrow window should change wrapping and disclosure. It should retain the same interface.

### 2. Other bots and incoming questions

Put the selected bot name in the first footer line. It needs to remain visible because several bots can work independently.

Use `Ctrl+B` to open a full-height bot switcher. Preserve the existing grouping by needs attention, working and done. Restore the selected conversation, draft and scroll position when the switcher closes.

When another bot asks a question, add a quiet but conspicuous footer indicator.

```text
~/storefront (main) · shop-helper             ? release-notes needs you
```

At 80 columns:

```text
shop-helper                                      ? 1 needs you
```

Use `Alt+N` to visit the next unanswered question. Never take keyboard focus away from the active editor automatically.

A pending approval should remain associated with its originating bot and run. Switching conversations must never transfer an armed confirmation.

### 3. The turn

Render a single ordered sequence.

1. User prompt.
2. Available thinking summaries, progress messages and tool events in arrival order.
3. File changes and command results where they occurred.
4. Final answer.
5. Turn duration.

No permanent clock column. No `You` heading. No repeated bot name. No separate working receipt between the question and its answer.

Use one blank row between major blocks. A wrapped prompt remains one continuous blue band. Keep its explicit paragraphs.

The streaming answer grows in place. The final event settles that same block. It must never append a second copy of the answer.

When the operator scrolls upward, preserve the current reading position. New events accumulate below. `End` returns to following the conversation.

### 4. Thoughts

Use the supplied pictures as the default treatment.

```text
 ∴ Thinking: The same discount may be applied more than once.
   I will check how the cart builds its list.
```

Use subdued upright text. Preserve supplied Markdown where appropriate. Show only thinking content the runtime deliberately makes available.

`Ctrl+T` toggles thinking visibility. A click on a thought toggles that individual block.

The existing `Ctrl+T Steps` action should move to `/steps`. The reference reserves `Ctrl+T` for thinking and `Ctrl+O` for tool output. `PI/../../core/keybindings.js:38-42`.

### 5. Tool groups

The ordinary states should read like this:

```text
 ● Reading 2 files, running 1 shell command… · 3s
   └ Bash grep -rn applyDiscounts src
```

```text
 ● Read 2 files, ran 1 shell command (ctrl+o to toggle)
```

```text
 ● Read 2 files, ran 1 shell command · 1 failed (ctrl+o to toggle)
```

Use a green dot for success and red for failure. A running dot blinks without changing the width of the line.

Group adjacent eligible calls. Preserve the underlying order and results. An edit, write, permission request, question or meaningful assistant paragraph ends a group.

Expand with `Ctrl+O` or a click. Keep the expanded heading in the same screen position wherever possible.

The expanded representation shows the actual calls and their retained output. Clearly distinguish omitted source data from folded data.

### 6. Diffs

Use the same unified diff at both requested sizes.

- Heading at column 3. The action is bold. The path is lavender.
- Summary underneath with green additions, red removals and a muted location.
- One thin horizontal rule above and below the code.
- A narrow change bar, right-aligned line numbers, signed markers and a vertical gutter.
- Syntax highlighting over lightly tinted changed rows. Unchanged context stays dim on the terminal background.

Start with a 24-line folded limit, matching `CCUI/index.ts:5158-5160`.

Pair removed and added lines for word-level emphasis when similarity reaches 0.15. Observe the plugin's automatic split conditions at wider sizes.

Never fill an entire successful edit with green. That makes unchanged code look added and weakens the meaning of the red removal.

### 7. Running commands and activity

A single running command gets a compact header.

```text
 ● Bash ./scripts/test.sh 3                          5 lines · 9s
```

A successful command becomes:

```text
 ● Bash ./scripts/test.sh 3                                   12s
   └ Done (11 lines) (ctrl+o to toggle)
```

The expanded representation includes the command, output and remaining-line indicator. Errors should expose their useful diagnostic immediately.

The activity line stays directly above the editor.

```text
 ✻ Running ./scripts/test.sh 3… (↓ 24 tokens · 9s)

─────────────────────────────────────────────────────────────────
 ❯ █
─────────────────────────────────────────────────────────────────
```

Use this glyph cycle at 170 ms:

```text
· ✢ ✳ ✶ ✻ ✽ ✽ ✻ ✶ ✳ ✢ ·
```

Use the shared 500 ms blink for pending tools. Update elapsed seconds once a second. Avoid animated borders, moving gradients and continuous changes to the transcript.

When no specific tool is active, use a short working verb. When an answer is needed, show `Waiting for your answer…`.

On completion, remove the live status and append the quiet duration line to the transcript.

### 8. Input and footer

The empty editor should look like picture 1.

```text
─────────────────────────────────────────────────────────────────
 ❯ █
─────────────────────────────────────────────────────────────────
~/storefront (main) · shop-helper
0.0%/200k (auto)                                      demo • high
```

No placeholder. No `WRITE` label. No permanent commands legend.

The rules use the active thinking-level accent. The editor grows upward. Its prompt shares the three-cell inset with historical prompts.

Use the actual runtime's available metadata. Leave unavailable fields out. Never invent token counts, model names, working directories or context limits.

The footer should preserve bot identity and pending attention before optional statistics when space runs out.

**Keyboard behaviour**

- `Enter` sends while idle. During work it steers when the runtime supports steering.
- `Shift+Enter` inserts a newline. `Alt+Enter` queues a follow-up.
- `Alt+Up` restores queued messages for editing.
- `Esc` dismisses the active suggestion or interaction before interrupting work.
- `Ctrl+C` clears the draft according to the Pi interaction model. Interrupting a run needs a clear, separate mapping and visible feedback.

Until real steering exists, display `Queued follow-up`. Never label a future request as steering.

### 9. Slash commands

Keep the bot commands the operator already has. Adopt Pi's presentation.

```text
─────────────────────────────────────────────────────────────────
 ❯ /r█
─────────────────────────────────────────────────────────────────
   → run          Start a run now
     resume       Resume the schedule
     refresh      Refresh bot information
     rename       Rename this conversation
     runs         Show recent runs
     (1/5)
~/storefront (main) · shop-helper
```

Show five matches and one position line. Filter as the user types. Use arrows to navigate, Tab to complete, Enter to invoke and Esc to dismiss.

Descriptions are muted. The selected arrow, command and description use the accent colour.

The existing command palette can remain available as a discoverable management view. Typing `/` should no longer open it.

### 10. The question screen

Port the plugin's interaction model into Rust. Keep its MIT notice when adapting its implementation.

The question replaces the editor. The conversation remains visible above it. The footer remains below.

#### One question

```text
 ✻ Waiting for your answer…

─────────────────────────────────────────────────────────────────

 How should two codes on one cart combine?

❯ 1. Best code wins
     Only the code that saves the customer most is applied.
  2. Add them up
     Every code counts once, on the full price.
  3. Refuse the second
     The cart keeps the first code and says why.
  4. Type something.

─────────────────────────────────────────────────────────────────
 Enter to select · ↑/↓ to navigate · n to add notes · Esc for later
```

The first selected answer opens a short confirmation line.

```text
 Best code wins
 ❯ Send answer                         Esc to change
```

That is the necessary difference from the plugin's single-question behaviour.

#### Several questions

Add a tab row.

```text
 ←  ■ Discount rule   □ Where   □ Wording   ✓ Submit  →
```

Use a restrained blue background for the active tab. Answered tabs turn green. Unanswered tabs stay muted.

`Tab`, `Shift+Tab`, `Left` and `Right` navigate questions outside text entry.

An ordinary single-choice selection records the answer and advances. It does not send anything to the runtime.

#### Multiple choice

```text
 Which places should show the discount?

  1. [✔] Cart page
     Under the item list.
❯ 2. [✔] Checkout
     Above the total.
  3. [ ] Receipt mail
     As its own line.
  4. [ ] Type something.
     Next
```

Space, Enter and digits toggle ordinary options. The `Next` row commits the selection and advances. A custom answer can coexist with selected options.

Use the same description indentation for single and multiple choice. Picture 9 shows an inconsistent indent in the plugin. I would correct that small visual defect.

#### Notes and previews

`n` opens the note editor for the current question. Retain the note when navigating away. A note alone never marks an answer complete.

Support a separate overall note on the review screen.

At 120 columns, put the preview beside the options. At 80 columns, stack it beneath them. Scroll the body to keep focus visible. Preserve the tab row and essential controls.

`Ctrl+]` collapses and restores the questionnaire without losing any state.

#### Review

```text
 ←  ■ Discount rule   ■ Where   ■ Wording   ✓ Submit  →

 Review your answers

  ● Discount rule
    → Best code wins
      Note: Also for gift cards.
  ● Where
    → Cart page, Checkout
  ● Wording
    → With the code

─────────────────────────────────────────────────────────────────
 Ready to submit your answers?
❯ 1. Submit answers
  2. Return to questions
```

A deliberate submit action sends the collected response. Repeated key events must not count as separate deliberate actions.

The plugin permits submission with skipped questions. Our runtime should only accept that when the question contract explicitly permits it.

### 11. Approval card

An approval should visually belong to the same family as the questionnaire while remaining unmistakably consequential.

```text
 ✻ Waiting for permission…

─────────────────────────────────────────────────────────────────
 Permission · shop-helper                           Expires in 23h

 Delete the old build folders?

   rm -r dist/2025-*

   Working copy: storefront
   Branch: main

❯ 1. Allow once
  2. Allow this exact command until tomorrow at 22:26
  3. Deny and give instructions

─────────────────────────────────────────────────────────────────
 Enter to select · ↑/↓ to navigate · Esc for later
```

Keep the following application behaviour:

- An approval is bound to the exact action and digest.
- The required content must have been displayed before approval.
- A masked command cannot receive a positive approval.
- Standing permission is offered only when the runtime authorizes it.
- Expiry, withdrawal or changed content invalidate confirmation.

`APP/src/state/card.rs:112-160,521-570,632-647,1566-1599,1931`.

The blue box can disappear. The safety checks belong to the state machine.

### 12. Colour and spacing specification

These are proposed dark-theme fallback values based on the visible reference. They are approximate visual matches, not pixel-sampled measurements.

**Neutral colours**

- Canvas `#1E1E1E`
- Primary text `#D4D4D4`
- Strong text `#E0E2E3`
- Secondary text `#9DA5A9`
- Quiet text `#7E898E`

**Interaction colours**

- Accent and paths `#AC99D4`
- Editor rules `#AA91D8`
- User band and active question tab `#213B49`
- Thinking and duration `#7D7D7D`
- Other-bot attention `#D77757`

**Tool and diff colours**

- Success `#66B68E`
- Failure `#F2777A`
- Addition background `#16261E`
- Removal background `#2A1718`
- Branch connector `#404040`

**Syntax colours**

- Keyword `#60AFD0`
- Function `#D89D19`
- Type `#B19BD8`
- Punctuation `#9DA5A9`
- Context `#65696B`

The plugin uses Pi's system theme when available. It builds branch and outline contrast targets of 2.0:1 and 5.1:1. `CCUI/index.ts:5434-5454,5532-5536`.

Start with these fallback roles and the existing terminal colour tiers. Add automatic palette detection once terminal-response handling has been verified.

## E. Build phases

### Phase 1. Replace the page frame

**Files**

`APP/src/layout/frame.rs`, `APP/src/layout/chat.rs`, `APP/src/screens/bot_page.rs`, `APP/src/components/composer.rs`, `APP/src/components/footer_keys.rs`, `APP/src/style/metrics.rs`, `APP/src/style/sheet.rs`, `APP/design/DESIGN.md`.

Add a dedicated conversation layout and bot switcher. Retain the management views.

**Risk:** Medium. Existing focus, navigation and attention behaviour assumes the permanent sidebar.

**Visible result:** Opening a conversation immediately resembles pictures 1 and 2. The full width is available at both sizes.

**Runtime fields:** None required for the initial layout. Show only available footer data.

### Phase 2. Build the persistent transcript

**Files**

`APP/src/layout/chat.rs`, `APP/src/layout/chat/block.rs`, `APP/src/layout/chat/talk.rs`, `APP/src/components/turn.rs`, `APP/src/state/chat.rs`, `APP/src/state/live.rs`, `APP/src/state/timeline.rs`.

Add an ordered transcript representation shared by running and completed turns.

**Risk:** High. Historical events, growing messages, final answers and historical records need stable identities. Duplicate answers and scroll jumps are likely failures.

**Visible result:** Finishing a run retains the investigation and edit history. The transcript reads like picture 3.

**Runtime fields:** Reuse the existing step sequence, identifiers and timestamps where available. Establish reliable association between conversation messages, runs and their retained steps. Add explicit gap and truncation metadata wherever the existing transport loses them.

### Phase 3. Port the UI plugin's tool presentation

**Files**

`APP/src/components/step_row.rs`, `APP/src/layout/chat/block.rs`, `APP/src/components/detail_block.rs`, `APP/src/components/highlight.rs`, `APP/src/text/highlight.rs`, `APP/src/selection.rs`.

Add tool grouping and unified diff rendering. Reuse existing syntax and Markdown support.

**Risk:** Medium to high. Incorrect grouping can hide a failure or a change. Wide characters and wrapped code can break gutter alignment.

**Visible result:** Pictures 16 and 17 lose their large green surfaces. File reads collapse into a sentence. Edits remain inspectable at 80 columns.

**Runtime fields:** Normalized tool kind, stable call identifier, subject, state, elapsed duration, safe output, exit result and change information. Extend only the parts missing from the current step records.

### Phase 4. Match the activity, editor and slash interactions

**Files**

`APP/src/components/working_line.rs`, `APP/src/components/composer.rs`, `APP/src/components/palette_panel.rs`, `APP/src/layout/palette.rs`, `APP/src/state/palette.rs`, `APP/src/update/chat.rs`, `APP/src/event.rs`, `APP/src/app.rs`.

Move progress to the input area. Implement the animation clocks, autocomplete window, composer growth and Pi key assignments.

**Risk:** Medium. Keyboard collisions with the existing Steps screen and terminal-specific modified keys need coverage.

**Visible result:** Running commands and slash completion resemble pictures 5 and 7. The operator can type without losing the current activity.

**Runtime fields:** Active tool description, start time, optional usage counts, context capacity, model and thinking level. Some usage records already exist at `LIB/run-steps.ts:329,467-474,543,687-692`.

### Phase 5. Port single questions and approvals

**Files**

`APP/src/state/card.rs`, `APP/src/layout/overlay/card.rs`, `APP/src/components/question_card.rs`, `APP/src/keys/overlay.rs`, `APP/src/update/overlay.rs`, `APP/src/state/pointer.rs`, `APP/src/event.rs`.

Separate the questionnaire's visual state from the existing authority to send. Keep the current approval checks.

**Risk:** High. A visual redesign must preserve the difference between selecting, confirming and dispatching.

**Visible result:** Existing questions appear in the input area. Approvals share the cleaner presentation while retaining expiry, exact action and confirmation.

**Runtime fields:** None required for ordinary existing questions.

Before release, verify secret masking across short values, split streaming values, command previews, output, diffs, clipboard and historical replay.

### Phase 6. Extend the questionnaire contract

**Files**

`LIB/needs-you.ts`, `LIB/answer.ts`, `LIB/question-facts.ts`, `LIB/question-kind.ts`, `LIB/bridge.ts`, `APP/src/data.rs`, `APP/src/state/card.rs`, `APP/src/components/question_card.rs`, `APP/src/layout/overlay/card.rs`.

Add the structured questionnaire and result transport. Retain support for existing single-question records.

**Risk:** High. Storage validation, older clients, answer replay and other channels depend on the current flat structure.

**Visible result:** Multiple questions, checkboxes, descriptions, custom answers, notes, previews and review match pictures 8–13.

**New runtime fields**

- A versioned question collection with stable identifiers, headers and question text.
- Options with identifiers, labels, descriptions and optional safe preview content.
- Selection mode, custom-answer allowance and whether skipping is permitted.
- Structured responses containing selected identifiers, custom text and per-question notes.
- Overall notes and explicit unanswered-question identifiers.

Keep approval data separate. A questionnaire response must never serve as an implicit permission grant.

### Phase 7. Implement real steering

**Files**

`LIB/conversation.ts`, `LIB/request-queue.ts`, `LIB/request-drain.ts`, `LIB/dispatch.ts`, `LIB/runner.ts`, `LIB/run-control.ts`, `APP/src/update/chat.rs`, `APP/src/state/chat.rs`.

Define how each execution backend accepts additional input during an active run.

**Risk:** Very high. A subsequent queued request cannot automatically modify an already running process. Some execution backends may lack a usable steering interface.

**Visible result:** The operator can steer, queue follow-ups and retrieve pending messages as in picture 6.

**New runtime fields:** Message identifier, target run identifier, delivery mode, delivery state, acknowledgement time and backend steering capability.

Unsupported backends must say that the message will be handled afterward.

### Phase 8. Verify whole-screen parity

Use the existing invented storefront conversation as the deterministic comparison fixture.

Capture the real application at 120×40 and 80×24 for five groups of states:

1. Empty, typing, multiline input and slash completion.
2. Thinking, grouped tools, running command and steering.
3. Completed turn, expanded output, failures and diffs.
4. Single question, multiple choice, notes, preview and review.
5. Approval, masked action, expiry, bot switching and incoming attention.

Compare entire frames beside the supplied Pi images. Verify cell positions, visible rows, colours, scroll anchors and keyboard transitions.

Test held Enter, rapid double presses, mouse drift, resizing during confirmation and switching bots with an unanswered question.

A component snapshot alone cannot establish that the overall experience matches Pi.

## F. Choices for the operator

Three decisions deserve operator input. The first two affect everyday usability. The third resolves a direct conflict between the plugin and the fixed two-step requirement.

### 1. How visible should the other bots remain?

**Variant 1:** Full-screen conversation with a footer alert and explicit bot switcher.

**Variant 2:** A reversible sidebar that remains visible on wide screens and closes automatically on narrow screens.

**Recommendation:** Variant 1. The permanent sidebar is the strongest reason the application still looks like a dashboard. The footer alert preserves awareness without reducing conversation width.

### 2. How much completed thinking should remain visible?

**Variant 1:** Keep supplied thoughts expanded, matching the completed reference in picture 3.

**Variant 2:** Expand only the live thought and fold completed thoughts into a duration summary.

**Recommendation:** Variant 1 initially, with `Ctrl+T` to fold. The operator explicitly supplied an expanded completed conversation as the target. Long-session testing may justify changing the default later.

### 3. How should one-question confirmation work?

The plugin completes a single question after one choice. The application requires two deliberate steps.

**Variant 1:** Select the answer, then confirm it on a compact send line.

**Variant 2:** Select the answer, then open the full review screen used for multiple questions.

**Recommendation:** Variant 1. It preserves the two-step requirement with the smallest departure from the plugin experience.

Stored-secret protection remains mandatory in either version. The short-secret coverage question needs verification before implementation can claim that guarantee.

---

**Review status.** I reviewed the synthesis, the ten iteration reports, the source sections listed below and all 22 supplied pictures. This was read-only analysis. I changed no files and ran no application tests. The proposed colours are visual estimates. Backend steering support and complete secret coverage remain unverified.

**Operator action:** Decide the three presentation choices above. My recommendation is full-screen chat, expanded supplied thoughts and compact two-step confirmation.

FILES READ: `research/research.md`, `research/lineages/vibe-1/iterations/iteration-001.md`, `research/lineages/vibe-1/iterations/iteration-002.md`, `research/lineages/vibe-2/iterations/iteration-001.md`, `research/lineages/vibe-2/iterations/iteration-002.md`, `research/lineages/vibe-3/iterations/iteration-001.md`, `research/lineages/vibe-3/iterations/iteration-002.md`, `research/lineages/vibe-4/iterations/iteration-001.md`, `research/lineages/vibe-4/iterations/iteration-002.md`, `research/lineages/vibe-5/iterations/iteration-001.md`, `research/lineages/vibe-5/iterations/iteration-002.md`, `PI/chat-viewport.js`, `PI/interactive-mode.js`, `PI/components/footer.js`, `PI/../../core/keybindings.js`, `PI/../../core/settings-manager.js`, `TUI/components/editor.js`, `TUI/tui-alt-screen.js`, `TUI/tui.js`, `ASK/LICENSE`, `ASK/ask-user-question.ts`, `ASK/presentation.ts`, `ASK/tool/types.ts`, `ASK/state/key-router.ts`, `ASK/state/state-reducer.ts`, `ASK/view/components/preview/preview-layout-decider.ts`, `CCUI/index.ts`, `CCUI/spinner.ts`, `APP/design/DESIGN.md`, `APP/src/style/metrics.rs`, `APP/src/style/sheet.rs`, `APP/src/layout/frame.rs`, `APP/src/layout/chat.rs`, `APP/src/layout/chat/block.rs`, `APP/src/layout/chat/talk.rs`, `APP/src/layout/palette.rs`, `APP/src/layout/overlay/card.rs`, `APP/src/components/turn.rs`, `APP/src/components/step_row.rs`, `APP/src/components/working_line.rs`, `APP/src/components/composer.rs`, `APP/src/components/question_card.rs`, `APP/src/state/card.rs`, `APP/src/state/pointer.rs`, `APP/src/update/chat.rs`, `APP/src/event.rs`, `APP/src/keys/overlay.rs`, `LIB/needs-you.ts`, `LIB/answer.ts`, `LIB/conversation.ts`, `LIB/run-steps.ts`, `LIB/run-steps-recorder.ts`, `LIB/hold-back.ts`, `LIB/secret-matcher.ts`, `pictures/pi/pi-120-01-empty.png`, `pictures/pi/pi-120-02-grouped.png`, `pictures/pi/pi-120-03-done.png`, `pictures/pi/pi-120-04-expanded.png`, `pictures/pi/pi-120-05-command-running.png`, `pictures/pi/pi-120-06-steering.png`, `pictures/pi/pi-120-09-slash.png`, `pictures/pi/pi-120-20-ask-single.png`, `pictures/pi/pi-120-25-ask-multi-checked.png`, `pictures/pi/pi-120-27-ask-preview.png`, `pictures/pi/pi-120-28-ask-review.png`, `pictures/pi/pi-80-02-done.png`, `pictures/pi/pi-80-03-ask.png`, `pictures/pi/pistock-120-01-done.png`, `pictures/today/today-120-rest.png`, `pictures/today/today-120-work.png`, `pictures/today/today-120-edit.png`, `pictures/today/today-120-command.png`, `pictures/today/today-120-ask.png`, `pictures/today/today-120-approve.png`, `pictures/today/today-120-slash.png`, `pictures/today/today-80-edit.png`.