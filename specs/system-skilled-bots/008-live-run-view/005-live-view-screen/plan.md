---
title: "Implementation Plan: Phase 5: live-view-screen"
description: "One follow reader thread, one bounded step store, one step row component and one full view on Ctrl+T, built against a fake CLI."
trigger_phrases:
  - "live view screen plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 5: live-view-screen

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust 1.92, crate `bots-tui` |
| **Framework** | `ratatui` 0.30 and `crossterm` 0.29, both already in `Cargo.toml` |
| **Storage** | None. The steps are held in memory while the view is open |
| **Testing** | `cargo test` with the fake CLI `tests/fixtures/bots`, recorded frames and a pseudo-terminal |

### Overview
A worker thread keeps one `bots show <bot> --follow --jsonl` child and sends its records to the app in small batches. The reducer merges them into a bounded store and wraps only the steps that changed. The full view draws the visible rows and nothing of the page under it. No new crate is needed. APP below is `.skilled/skills/system-skilled-bots/runtime/bots-tui`.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The crate gate of phase 002 passes, and its layout below 60 columns is in the code
- [ ] The tests of `show --follow` in phase 003 pass, and T001 has written down its exit codes
- [ ] The test counts of the crate before the first change are known (T002)

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings` and `cargo test --locked` each exit 0 for the crate
- [ ] The speed check prints a slowest time of at most 100 ms
- [ ] The documents of T032 to T035 name the view as built
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Worker, reducer, view. The app already works this way.

### Data Flow
Key press, then `update::live::settle` returns `Effect::Follow`, then `FollowWorker` runs the child, then `Msg::Steps` arrives, then `StepStore::add` merges, then `settle` wraps the changed steps, then `screens::live_run::draw` draws the visible rows.

### Key Components

**1. `src/model.rs`: `StepRecord`.** One flat struct with `#[serde(default, rename_all = "camelCase")]`. The wire field `type` becomes `record`. All other fields are `Option`, so a merge can tell "not carried" from "empty". Parts: `StepShares`, `StepFile`, `StepCut`, `PlanItem`. `at` is an ISO 8601 text and is read with `parse_utc` (`src/model.rs:1033`).

**2. `src/text/mod.rs`: `plain_output(text) -> String`.** It removes whole CSI and OSC sequences, keeps the last overwrite of a line with a carriage return, turns a tab into four spaces and removes control and format characters (`format_char`, line 238). Line feeds stay. `printable` (line 31) is not enough, since it turns one escape code into `?[31m`.

**3. `src/cli/follow.rs`: `follow(program, job, stop, on_batch) -> FollowEnd`.** The argv is `show --follow --jsonl [--run <id>] [--after <seq>] --repo <repo> -- <bot>`.
- Start the child as `read_output` does (`src/cli/child.rs`): no input, own process group, both outputs piped.
- One thread reads whole lines into a `sync_channel` that holds 2,000 lines. One thread reads the error output. The calling loop wakes every 100 ms, parses what waits and calls `on_batch` once.
- A line that does not parse adds 1 to `unread`. A last line without a line feed counts as unread too.
- When `stop` is set, `kill_tree` ends the group. This child only reads, so nothing is lost.
- `follow_outcome(code, error_line, saw_end)` is the one place that knows exit codes. It follows the table in `../shared-contract.md` section 2:

| Exit and first error line | `FollowEnd` | What the app does |
|---|---|---|
| 0 and `end` was read | `Ended` | Draws the end |
| 1, `follow-incomplete` | `NoEnd` | Draws the sentence for a run without a last record. It does not start again |
| 2, `unknown option: --follow` | `NoVerb` | Says so once and does not ask again in this session |
| 4, `steps-not-kept` | `NothingKept` | Draws the sentence for nothing kept |
| 4, `no-runs` | `NoRun` | Draws `This bot has no run yet.` |
| 4, `steps-version-unsupported` | `NewerFormat` | Asks for a rebuild |
| Anything else, also 0 without `end` | `Failed` with the first cleaned error line | Starts again with `--after` while the run still works |

The end record's words are those of `../shared-contract.md` section 1. `completed` draws as done, `awaiting-decision` as needs you, `failed` with `stopped-by-operator` as stopped, any other `failed` and `refused` as failed. An unknown word draws the unknown mark.

**4. `src/data.rs`: `FollowWorker`.** One named thread, `bots-ui-follow`, with a `ThreadGuard`. It takes one `FollowJob {id, bot, run, after}` at a time. `submit` sets the stop flag of the job before it and then queues the new one, so two children never run together. Each job has its own flag. A shared flag that is lowered at the start, as `run_chat` does, could lose a stop. `shutdown` sets the flag, drops the channel and joins.

**5. `src/state/messages.rs`.** `Effect::Follow {id, bot, run, after}`, `Effect::FollowStop`, `Msg::Steps {id, records, unread}` and `Msg::FollowEnded {id, end}`. The reducer drops a message whose `id` is not the current one.

**6. `src/state/live.rs`.** Two types, held apart because phase 006 needs the first one while the view is closed.
- `StepStore`, field `State.steps`: the bot, the run id, `run`, `end`, the usage sums, the steps in order of arrival, how many were dropped, the last `seq`, the reader's state and the outcome. `add(record)` merges by `(record, id)`. A record without an id is its own step. The store keeps 2,000 steps, `STEPS_KEPT`, and drops the oldest.
- `LiveView`, field `State.live: Option<LiveView>`: the asked run, the picked step, the open steps, the place and one cache entry per step. The place is `Follow` or `Held {step, row, seen}`. `step` is the store's own running number, so a dropped step cannot shift the place.
- `step_count(store)` counts `thinking` with text, `say`, `tool` and `plan`. Phase 006 uses the same count.
- Usage: a record of scope `run` wins. Else sum the `step` records with different ids.

**7. `src/layout/live.rs`.** `areas(state) -> LiveAreas {title, strip, steps, status}` and `step_rows(step, open, width) -> Vec<StepLine>`. A `StepLine` holds plain text and a kind, never a color. The key logic and the drawing both read these two. `body_rect` keeps its meaning, so the chat behind the view is measured as before.

| Columns | What `areas` gives |
|---|---|
| 24 to 59 | The whole screen. No clock column. Paths show the file name only. This is the third single screen beside phase 002's list and page |
| 60 to 99 | The whole screen, with a clock column. From 24 rows one line under the title rule names the other bots |
| 100 and more | The top line and the bots panel stay. The view takes the page's region, without a tab row |

The status line stands between the lower rule and the footer. `LIVE_PANEL_FROM: u16 = 100` goes into `src/style/metrics.rs`.

**8. `src/components/step_row.rs`.** `step_lines(step, rows, picked, now, offset, width, look) -> Vec<Line>` draws one step, and `head_line` draws its first row alone. Marks come from `status_mark::marker` and `state_color`. A running step shows its elapsed time, worked out from `now` while drawing, so the cache does not change each second.

| Step | Mark | First row | Folded rows under it |
|---|---|---|---|
| `tool` running, ok, failed | working, done, failed | verb, title, fact at the right edge | see below |
| `tool` denied | stopped | same, fact `denied` | the reason |
| `tool` ended | unknown | same, fact from `why` | none |
| `thinking` | the thinking mark, in the `hint` role | `Thinking`. At the right `summary` and the time it took, or `not shared` | up to 10 rows, 6 below 60 columns or 24 rows and 2 below 12 rows |
| `say` | `reply` | `Says` or `Final answer` | as many as a thought. A final answer shows whole |
| `plan` | working or done | `Plan  2 of 4 done` | its items |
| `task` | `nested` | `Task` and its first line | a count |
| `note` | by level | the words | none |
| `gap` | unknown | the words | none |

The verbs are `Run`, `Read`, `Edit`, `Search`, `Web`, `Tool`, `Agent` and `Other`. A folded command shows its last line that is not blank and `N more lines`. A failed step folds the same way. It showed its last 3 lines before ADR-001 in `decision-record.md`. A read and a search that worked show no row under the first one, which counts their lines. An edit shows 4 changed lines, or 2 below 60 columns, with line numbers from its `@@` headers and the roles `code_added` and `code_removed`. An opened step with a cut draws `(middle cut, 1,204 lines)`, or `(middle cut, 12 characters)` when no whole line went. A folded one adds the cut lines to its `N more lines`. A cut with `byCli` draws `The CLI cut this output` in both, since its size is not known.

**9. `src/keys/live.rs` and `Context::Live`.** The context stands alone in the stack, after `Health` and before `Detail` in `stack_of` (`src/state/context.rs`).

| Key | Action | Hint |
|---|---|---|
| `Up`, `Down` | Pick the step before or after | `↑↓ Move` |
| `Enter` | Open or fold the picked step | `Enter Open` |
| `Ctrl+O` | Open every step or fold them again. Phase 008 added it | `Ctrl+O Open all` or `Ctrl+O Fold all` |
| `Ctrl+C` | Ask if the run must stop while it works, else close the view. Changed, see ADR-001 in `decision-record.md` | `Ctrl+C Stop` while the run works |
| `PgUp`, `PgDn` | Scroll one window less one row | help only |
| `Home`, `End` | First step, or follow the newest | help only. A held view names `End Newest` in its status line |
| `Ctrl+N` | The next open question. `Alt+N` does the same and is named nowhere. Changed, see ADR-001 in `decision-record.md` | `Ctrl+N Answer` while the shown bot waits |
| `i` | The run detail | `i Run detail` once the run is over |
| `r`, `?`, `Ctrl+L`, `Ctrl+Z`, `Ctrl+D` | As on the page | help only |
| `Esc`, `Ctrl+T` | Close | `Esc Back` |

`Down`, `PgDn` or the wheel at the last row follows again. After paging, the pick is the first step in the window. The opening key gets one row in `Main`, one in `Composer`, one in `Health` and since phase 008 one in `Card`, all labelled `Ctrl+T Steps`. `Alt+J` and `Alt+K` belong to phase 006. `Ctrl+F`, `n`, `N` and `c` belong to phase 007. The Health row needs a new condition, `When::RunOpen`.

**10. `src/update/live.rs`.** `open`, `close`, `on_action`, `on_wheel`, `on_steps`, `on_ended`, `wanted` and `settle`.
- `wanted(state)` answers which bot and run must be read now. In this phase that is the open view's bot. Phase 006 widens this one function.
- `settle(state)` runs at the end of `update` for every message. It closes the view when a card or prompt is open. It compares `wanted` with the reader and returns `Follow` or `FollowStop`. It wraps steps again when the width, the fold or the record changed.
- `open` calls `close_chat_lines` (`src/update/chat.rs:36`) and clears the selection. It leaves `chat_view.mode`, the draft and `zone` alone.
- When a page read lands (`Msg::Shown`), it looks at the newest run. A new run starts a new read, or sets the "new run" line while held. A reader that failed while the run still works starts again with `--after`. The page is read every 5 to 10 seconds, so this cannot loop fast.

**11. `src/screens/live_run.rs` and `src/screens/mod.rs`.** `draw_shell` handles the run detail first, as today. Then it draws the live view and returns, so the page and the chat lines are not laid out. From 100 columns it draws the top line and the panel too. An open help panel is drawn over the view.

### Words the view uses

These are the words the code prints, read on 2026-12-23 in `src/layout/live.rs`, `src/screens/live_run.rs`, `src/state/timeline.rs` and `src/components/footer_keys.rs`. Phase 008 changed many of them.

| Case | Text |
|---|---|
| Title | `LIVE` and the bot while the run works, `STEPS` and the bot once it is over. From 80 columns also the runtime and the time, such as `Claude Code · 12m` |
| Reader has started, no record yet | `Reading the steps.` |
| Run over, no thinking text, thinking tokens counted | `This model does not share its thinking. It used 1,204 thinking tokens.` once above the first step |
| Run over, no thinking text, a thought came as `withheld` and no thinking tokens were counted | `This model does not share its thinking.` |
| Run over, no thinking text, the count of thinking tokens is 0 | `The model reported no thinking in this run.` |
| Run over, no thinking text and nothing known about it | `No thinking arrived in this run.` |
| Run at work without thinking text, or older steps left out | No sentence, since a thought may still come or may be gone |
| No record for 3 seconds, no tool runs and `shares.toolStart` is not true | A last row with the verb `Busy`, `no new step` and the time since the newest record, such as `1m 12s` |
| The same with `shares.toolStart` true | A last row with the verb `Model`, `thinking or writing` and the time. After a warning note it reads `waiting for the provider`. A narrow row says `at work` or `waiting` |
| Nothing kept | `No steps were kept for this run. Its answer and its outcome are in the run detail.` and `i Run detail` in the footer |
| No `end` record | `The run ended without a last record. Open steps may be incomplete.` |
| Bot without a run | `This bot has no run yet.` |
| Older steps dropped | `N earlier steps are not shown.` or `1 earlier step is not shown.` |
| `gap` | One plain sentence per `why`, with the count behind it in brackets when there is one. An unknown `why` gives `Some steps are missing.` |
| Lines that are no record | `N lines could not be read.` or `1 line could not be read.` |
| The reader failed | `The steps could not be read. The run is not affected.` in the view while it has no step, else in the status line. A narrow status line says `The steps could not be read.` |
| CLI without the verb | `This bots runtime has no live view yet` |
| Higher `v` | `These steps use a newer format. Rebuild bots ui to read them.` |
| Status, following | `working 12m · 38 steps`, the tokens such as `9k tokens` when they are known and `following the newest`, or `newest` below 60 columns |
| Status, held | `working 12m · step 3 of 38` and `↓ 14 new steps   End Newest`. Below 60 columns `↓ 14 new`. A newer run gives `a new run started` in place of the count |
| Status, ended | The mark and `done in 17m`, `failed after 4m` or `stopped after 4m`, the steps, the cause of a failure, the failed steps and the tokens, then `end of run`, or `end` below 60 columns |
| Status, the run asked | `? asked you a question`. The last row above it has the verb `Asks` and the question. The footer names `Ctrl+N Answer`. The key changed, see ADR-001 in `decision-record.md` |
| Another bot waits | `1 needs you` or `2 need you` once: in the title with `Ctrl+N Next` where that fits, else in the status line. From 100 columns the top line says it |
| `Ctrl+C` while the run works | `Stop <bot>? This ends its run.` in place of the status line, or `Stop <bot>?` where that does not fit. The footer names `Enter Stop`, `Esc Keep` and `Ctrl+C Leave` |

A narrow status line drops its facts from the last to the first. For a failed run the count goes before the cause. Then the word goes and the time after it, so the mark stays longest. A held view keeps its place longer than the word.

### What must not change
- `CONTRACT = 2` in `src/lib.rs:70`
- The chat's line builder, its scroll and the viewer on `Ctrl+O`
- The meaning of `body_rect`, `spinner_moving` and the poll times
- The rule that the app reads only the CLI (`README.md`), and the import table in `tests/architecture.rs`. All new files sit in modules that already have a row
- `r` stays refresh
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup reads what phases 002 and 003 built and takes the test baseline. Implementation goes from the record type to the reader, the store, the component, the keys and the screen, then the documents. Verification runs the crate gate, the speed check and one look at the screen in a terminal.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Each public surface gets its normal case and one edge case. Each risk of the plan gets one test. No test per branch.

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Record parsing, `plain_output`, `follow` with slow and split lines, store merge and its limit, `areas` at the width steps, folded rows | `cargo test --lib` |
| Component | `step_row` states in the gallery, hostile text included | `cargo test --test gallery` |
| Flow | Open and close, one child at a time and gone after close, bot change, quit and run end, follow and hold, question first, old CLI, restart, new run, clicks | `cargo test --test live` |
| Frames | The working view at eight widths, 24x8, ASCII and mono. The finished, waiting, not shared, quiet and nothing-kept views at 72x14 | `cargo test --test golden` |
| Real key | The byte `0x14` opens the view in a pseudo-terminal | `cargo test --test pty_smoke` |
| Speed | 2,000 steps, 10 records plus one draw, 200 rounds, printed as median and slowest | `cargo test --release --test live speed_check -- --ignored --nocapture` |
| Manual | `Ctrl+T` in the operator's own terminals | Operator |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 002-small-window-fixes | Internal | Yellow | The footer, the contexts and the frames would be changed twice |
| 003-step-recorder-and-follow, output and exit codes only | Internal | Yellow | The fake CLI could print something else than the real one |
| `../shared-contract.md` sections 1 to 4 | Internal | Green | No record shape to read |
| New crate or package | None | Green | None is needed |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The view leaves follow children behind, slows the app or breaks a screen that worked
- **Procedure**: Revert the commits of this phase and build the app again. No data is stored and the payload contract is unchanged, so the older app works with the newer CLI
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phase 002 passed, phase 003's output fixed | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Phase 006 |
<!-- /ANCHOR:phase-deps -->
