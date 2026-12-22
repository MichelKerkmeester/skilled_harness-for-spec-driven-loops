# Study: visible thinking and steps

Read on 22 December 2026. The app was read in the finished copies `scratchpad/cl4/screen` and `cl4/chat`. The chat frames were read before another agent emptied `cl4/chat-frames`. "Memory" marks what I know of Claude Code without a source. Data in my frames is invented.

## 1. Verdict

The live view shows real thinking and a person can read a whole thought there. It is not perfect yet. Seven faults matter most:

1. `**` is drawn as text in the chat and in the live view. A chat test even expects it.
2. A thought has no look of its own. Its body has the same ink, weight and indent as tool output.
3. Below 60 columns the chat holds three steps, so three tool calls push the thinking off the page.
4. While the model thinks, nothing says so. The last row is a finished tool and only the total time moves.
5. The sentence "This model does not share its thinking." will not appear for Codex. By our notes its CLI sends no event for an empty summary, so no `withheld` record is written. The frame that shows the sentence sets `shares.thinking` to `none`, which no reader writes.
6. A thought that is withheld between thoughts that are shared vanishes without a word.
7. The chat has no line and no key for the steps of an older run that has a reply.

## 2. What thinking really arrives

Sources: `runtime/lib/run-steps.ts` (`readCodex`, `createClaudeReader`, `readOpencode`, `createPiReader`, `readVibe`, `STEP_KINDS`, `withLiveStepArgs`) and the "Paid Runs" tables in the summaries of phases 003 and 004. One paid run per runtime.

| Runtime | Asked with | In the paid run | Kind of text | Time of a thought |
|---|---|---|---|---|
| Codex, `gpt-6-luna` | `model_reasoning_summary=auto` | none, 0 thinking tokens | summary at most. An empty one gives no event at all (`notes/codex.md`) | not in the stream |
| Claude Code, `claude-sonnet-5-5` | `showThinkingSummaries` | two summaries, 233 thinking tokens | summary. Raw text is never given | the stream carries `thinking_duration_ms`, the reader drops it |
| OpenCode, `openai/gpt-6-luna` | `--thinking` | none, 0 thinking tokens | what the provider sends | the stream carries start and end, the reader drops them |
| Pi, `gpt-6-luna` | nothing extra | two short headings and two withheld | recorded as `text`, though these were headings | none found |
| Vibe, `deepseek-flash` | `--output streaming` | three times in full | full text or summary | the entry has `createdAt` and `updatedAt`, meaning not proven |

- Not known: what Codex and OpenCode show when the model does think. In these runs it did not.
- A thought arrives whole, when it is finished. No runtime is read word by word. The contract forbids it, since a secret split over two pieces would slip through. Keep that rule.
- A thought keeps 16,384 characters, then its middle goes. Once the steps file passes 4 MB, each text keeps 500.
- `shares.thinking` is only ever `summary` or `unknown`. No reader writes `none`.
- The invented Codex sample has the text `**Looking at the sample project**`. A summary with a bold heading is what Codex sends (memory), so raw stars will be common there.

## 3. Where a person sees it today

| Place | Today | Evidence | Judgement |
|---|---|---|---|
| Chat, run at work | last 4 steps, 3 below 60 columns, one line each. A thought is `◦` and its first line | `working-80`, `working-38`, `block_steps`, `step_line` | no word says it is thinking. Raw `**how**`. Gone at 38 columns |
| Live view, folded | `◦ Thinking, summary`, then up to 6 rows | `working-mono` 80x32, `first_rows` | good to read, weak to tell apart |
| Live view, opened | `Enter` shows all rows and says what was cut | `spoken_rows`, `with_cut` | complete. One step at a time |
| Bots list | the bare word `Thinking` or the last step | `current_step`, `stepTitle` in `run-control.ts` | says nothing of the thought. A finished tool looks as if it still runs |
| Finished run, chat | `✓ 5 steps in 12m` | `ran-80`, `ran_run` | names no key. Stands only for the one run the app holds in memory |
| Finished run, view | ends on the final answer | `finished-mono` 80x32 | good. The answer draws raw markdown here and rendered on the page |
| `bots show --follow` text | `thinking` and up to its line limit | `readableRows` in `run-follow.ts` | fine, not studied further |

## 4. The hard questions

**Is thinking easy to tell from tool steps?** Not enough. Only a small `◦` and grey words differ. `row_ink` gives a thought's body and a folded tool's output the same `hint` role. In `working` 100x30 the window opens in the middle of a thought. Those three rows could be the output of any command. `◦` also stands before every note of the view, such as the sentence on thinking that is not shared.

**Can a person read all of it?** Yes in the live view, with `Enter` and then `PgDn`. Two limits stand above: 16,384 characters and 500 after 4 MB. There is no way to open all thoughts at once. At 24 columns the footer shows only `Esc Back`, so nobody learns that `Enter` opens.

**Is raw markdown drawn?** Yes. `step_line` and `spoken_rows` never call `markdown::render`. The test in `tests/panes/timeline.rs` expects `◦ I will check **how** the`. The contract forbids markdown for text from a tool (section 3, rule 7). A thought is the bot's own word, so rendering it breaks no rule.

**Does the newest line stay in view?** Yes. The view follows until the reader moves up, then holds still and counts `↓ 14 new steps`. That matches Claude Code. One waste: every step ends in a blank row, also the last one. At 24x8 that takes one of three rows (`finished` 24x8).

**Ten lines of thinking?** Six rows and `▸ 4 more lines`. At 24 columns the `held` frame spends a row on `▸ 1 more line`, where the line itself would fit.

**None?** Nothing is drawn. That is honest while the run works. After the run the reader cannot tell "it did not think" from "we were not told". `thinkingTokens` is read and summed, but no code draws it.

**Not shared?** One sentence on top, when a `withheld` record came. Codex sends no such record, so its reader sees silence. With one shared thought in the run the sentence goes and later withheld thoughts are dropped by `step_rows`. The paid Pi run was exactly that case, two and two.

## 5. Claude Code beside it

| Claude Code | Source | The app now | Take over? |
|---|---|---|---|
| Thinking is collapsed. `Ctrl+O` shows it as gray italic text | code.claude.com, model-config | grey, not italic, six rows open | italic yes. Collapsed no, the operator wants it visible |
| `Ctrl+O` opens the transcript with detailed tool use | interactive-mode | `Ctrl+T` opens the live view | keep `Ctrl+T`, use `Ctrl+O` inside it |
| `Ctrl+E` shows all content, classic renderer only | interactive-mode | nothing | yes, on `Ctrl+O` |
| A click opens a folded result, a second click folds it | fullscreen | a click on a step does nothing (`click_beside_live`) | yes |
| Scrolling up pauses following. A button counts new messages | fullscreen | same, with `End Newest` | done |
| A Mac has no `End` key, so the hint there names `Fn+↓` or a click | fullscreen | the hint says `End` | make the hint clickable |
| Working line: a moving mark, a word, seconds, tokens, `esc to interrupt` | memory | `◐ working 12m · 38 steps` | yes, section 6.4 |
| `⏺` call and `⎿` result with `… +N lines (ctrl+o to expand)` | memory | verb, title and `▸ N more lines` | keep ours, it says more |
| Steps of a subagent stand under its call | memory | `parent` is stored and never drawn, so they mix with the bot's own | yes, section 6.7 |

## 6. Proposal

### 6.1 A thought looks like a thought
- New mark `✻`, stand-in `*`. One cell. Only thinking uses it. `◦` stays for notes.
- Its words are italic in the `hint` ink. Tool output stays upright. DESIGN.md section 3 now keeps italic for emphasis and code comments, so add "a bot's thinking" there.
- Italic is missing in some terminals and in ASCII captures. So every body row of a thought gets a bar in the first body column: `│`, stand-in `|`. A thought cut by the window top then still reads as a thought.
- First row: the word `Thinking` and at the right edge the facts: `summary`, then the time when known.

```text
 12:41  ✻ Thinking                                               summary · 12s
          │ Looking at the address form
          │ The address form has no error state yet. I will check how the
          │ lookup client reports a timeout before I change the form.

 12:41  ✓ Read   src/checkout/address-form.tsx                       212 lines
 12:42  ✓ Run    npm test -- address-form                        exit 0 · 8.2s
          31 tests passed
          ▸ 46 more lines
```

```text
 ✻ Thinking        12s
   │ The address form
   │ has no error state
   │ yet.
```

### 6.2 Markdown
- Thinking, speech and the final answer go through `markdown::render`. Bold, lists and code draw as on the page. Tool output, titles and patches stay plain.
- No link and no command becomes clickable in a step.
- `StepLine` holds plain text today. It needs the runs of `MdLine` beside the text. Find and copy use the text without marks.
- One line places (chat row, bots list) take the first rendered line that has words. The chat test must then expect `I will check how the`.

### 6.3 How much stands open
| Window | A folded thought or speech shows |
|---|---|
| 60 columns and 24 rows or more | 10 rows |
| smaller | 6 rows |
| 24x8 | 2 rows |

- Never write `1 more line`. Show the line.
- The last step gets no blank row under it.
- `Ctrl+O` opens every step and a second press folds them all. It is free in the live view. Label `Ctrl+O Open all` and `Ctrl+O Fold all`. The place stays on the picked step.
- A click on a step picks it and opens it. A second click folds it. A click on `End Newest` follows again.
- Footer at 24 columns: ` LIVE Enter Open  Esc`. It fits and still names the way out.

### 6.4 The working line says what happens now
While a run works and no tool runs, the last row of the view and of the chat block is:

```text
        ◐ Model  thinking or writing                                       41s
```

- Shown from 3 seconds after the newest record. The time counts from that record.
- Only for runtimes that report a tool at its start (`shares.toolStart`): Codex, Claude Code and Pi. For them "no open tool" does mean the model has the turn. Waiting on a busy provider looks the same, so a `note` of level `warn` as newest record changes the words to `waiting for the provider`.
- OpenCode and Vibe keep `Busy   no step reported for 1m 12s` after 30 seconds. Below that they show `Busy   12s`. We cannot know what runs there.
- Narrow: `◐ Model  thinking…  41s`. The word `thinking` alone is a guess, so the opened help says "thinking or writing".
- Status line: keep it as it is, `working 12m · 38 steps · 9k tokens`. The tokens already come live for OpenCode and Pi. Codex and Claude Code give them at the end only and Vibe not at all, so no number stands there. Never draw a zero.

### 6.5 The chat always keeps the newest thought
- The block holds the newest thought with words plus the last steps, in order of time: 4 rows from 60 columns, 3 below.
- The thought gets two rows from 60 columns when the window has 24 rows or more. Else one row.
- Each row gets its word, in the verb column all steps share: `Think`, `Says`.

```text
 21:02  ◐ working 12m · 5 steps                                   Ctrl+T Live
        ✻ Think  I will check how the lookup client reports a timeout before
                 I change the form.
        ✓ Edit   src/checkout/address-form.tsx                          +3 -1
        × Run    npm run lint                                          exit 1
        ◐ Run    npm run build                                    running 41s
```

```text
 21:02  ◐ working 12m   Ctrl+T Live
   ✻ Think I will check how the loo…
   × Run   npm run lint      exit 1
   ◐ Run   npm run build        41s
```

### 6.6 Not shared and none
| Case | Words | Where |
|---|---|---|
| only `withheld` came | `This model does not share its thinking.` | once on top, as now |
| some thoughts shared, one withheld | `✻ Thinking` with the fact `not shared` | its own row, no body |
| run ended, no thought came, thinking tokens above 0 | `This model does not share its thinking. It used 1,204 thinking tokens.` | once on top |
| run ended, 0 thinking tokens | `The model reported no thinking in this run.` | once on top |
| run ended, no count known | `No thinking arrived in this run.` | once on top |
| run still works, nothing came | nothing | the row of 6.4 is enough |

A finished run with thinking adds the count to the run detail: `Thinking  233 tokens`. It stays out of the status line.

### 6.7 Bots list, finished run and subagents
- Bots list: show the thought itself, `Think  Looking at the address f…`. The runtime sends its first line as `title` in place of the word `Thinking`. With no text the word stays. An older app then draws the line without its verb, which does no harm.
- Bots list: `progress.step` gets a field `running`. When it is false the app writes `Last: Run npm run lint`. Today a finished tool reads as the current one.
- Finished run, chat: `21:02  ✓ 38 steps in 12m                    Ctrl+T Steps`. A click opens them.
- Older runs with a reply have no row on the page, since `page_items` skips them. The way in is the command menu, `run detail` and then `Ctrl+T`. Give each such reply a dim line `Steps` at its head, at the right edge. A click opens the live view on that run. The keyboard keeps the menu, with a new entry `steps of this run` that skips the detail sheet.
- Subagent: a step with a `parent` stands two columns further in, after `⎿`. Below 60 columns only the mark changes to `⎿`. Its thinking does not reach us, since Claude Code sends it only with a flag we do not pass (`notes/claude-opencode.md`).

## 7. What the runtime must add
Small and additive. The shared contract changes first.

1. `thinking` gets `ms`. Claude Code: `thinking_duration_ms`. OpenCode: `part.time`. The others leave it out.
2. Pi: write `form: summary` when its provider sends summaries. The entries carry the name of the provider interface in `api`. Check with a real session that it tells the two apart.
3. `progress.step`: the first line of a thought as `title` plus the field `running`. The text is already cleaned in the steps file. It still never goes to a channel.
4. `shares.thinking` stays as it is. The end rules of 6.6 need only the token count.

## 8. Order and checks
1. Markdown and the chat block (6.2, 6.5). Biggest gain, app only.
2. Look, folding and `Ctrl+O` (6.1, 6.3).
3. Working line and the words for nothing (6.4, 6.6).
4. Runtime fields, then list, chat line and subagents (6.7).

Frames to add at 24x8, 24x24, 46x24, 80x24 and 120x36, in colour, mono and ASCII: a thought of ten lines, one of 40 opened, bold and a list inside, a thought cut by the window top, shared and withheld mixed, a Codex run that ended with thinking tokens and no text, model at work for 41s, three tools after a thought in the narrow chat. The Codex frame must use records the recorder can write.

One paid run each of Codex and OpenCode with a harder task would settle the unknown in section 2. That needs the operator's yes.
