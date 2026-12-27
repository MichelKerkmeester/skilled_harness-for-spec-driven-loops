# Status mark

The one sign that says how a run stands in every list.

![Status mark gallery](./status-mark.png)

| Fact | Value |
|---|---|
| Layer | Atom |
| Kind | Single part |
| Rust module | `status_mark` |
| Code | [`status_mark.rs`](../../../../src/components/status_mark.rs) |
| Follows | Own design |

## When to use it

### Use it for

- The sign in front of a row that names a run, a bot or a question.
- A question in a list, through `standing_mark`.
- The colour of a word beside the mark, through `state_color`.

### Use something else

- For the words of a run state in a footer use [Status line](../../molecules/status-line/README.md).
- For the time of the next run use [Schedule line](../schedule-line/README.md).
- For a whole working sentence use [Working line](../../molecules/working-line/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Sign | One glyph from the glyph table | No |

- The part draws one cell with one sign.
- The sign comes from the glyph table and the colour from the mark role of the same state.
- The part draws no blank around itself so the row sets the distance to the next word.
- The part never paints a fill behind the sign.

## States

| State | What changes |
|---|---|
| `needs you` | `?` in Attention Yellow. A run or a question waits for your answer |
| `working` | `◐` in Work Blue. A run is at work |
| `scheduled` | `◌` in Scheduled Faint. A run is planned |
| `done` | `✓` in Done Green. A run finished |
| `stopped` | `⊘` in Stopped Faint. Someone stopped the run |
| `failed` | `×` in Failed Dot. A run failed |
| `recurring` | `↻` in Recurring Faint. A routine that runs again and again |
| `unknown` | `◇` in the terminal's own text colour. The app does not know this state yet |
| `settled needs you` | The needs you sign in the quiet hint ink where the question waits no more |

<!-- component-pages:state-pictures:start -->
### Each state

**needs you**

![needs you](states/needs-you.png)

**working**

![working](states/working.png)

**scheduled**

![scheduled](states/scheduled.png)

**done**

![done](states/done.png)

**stopped**

![stopped](states/stopped.png)

**failed**

![failed](states/failed.png)

**recurring**

![recurring](states/recurring.png)

**unknown**

![unknown](states/unknown.png)

**settled needs you**

![settled needs you](states/settled-needs-you.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Sign and word

- A word near the mark always says the same state, so colour is never the only sign.
- No other part writes a sign of its own for a run state.

### Settled questions

- A settled question keeps its sign in the quiet hint ink because yellow asks for an answer.
- `standing_mark` makes that choice for a question in a list.

### Looks by terminal

- Truecolour and 256 colours draw the sign in the ink of its state.
- At 16 colours the sign takes the nearest colour of the reader's own palette.
- `needs you` is bold at 16 colours because yellow alone is weak on many palettes.
- Mono draws no colour. Each state has its own sign so the meaning stays.
- `--ascii` draws `!` for needs you, `*` for working, `o` for scheduled and `+` for done.
- `--ascii` draws `-` for stopped, `x` for failed, `r` for recurring and `?` for unknown.
- In `--ascii` the `?` means unknown here. It means needs you in the other looks.

## Keyboard and mouse

### Keyboard

- None. The row around the mark takes keys.

### Mouse

- None. The row around the mark takes clicks.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `marker` | `state: &RunState, look: &Look` | `&'static str` | The one place a row state becomes a character. |
| `state_color` | `look: &Look, state: &RunState` | `Style` | The style a row state draws in, the mark role the sheet names for it. |
| `standing_mark` | `standing: &RunStanding, look: &Look` | `Span<'static>` | The mark of a run. A question that waits no more is quiet, since orange asks for an answer. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
<details>
<summary><b>All 17 tokens</b></summary>

| Name | Value | Meaning |
|---|---|---|
| `glyphs.working` | `◐ / *` | A run in progress. |
| `glyphs.done` | `✓ / +` | A run that finished. |
| `glyphs.failed` | `× / x` | A run that failed. |
| `glyphs.needs_you` | `? / !` | A run waiting for an answer. |
| `glyphs.stopped` | `⊘ / -` | A run that was stopped. |
| `glyphs.scheduled` | `◌ / o` | A run that has not started. |
| `glyphs.recurring` | `↻ / r` | A run that repeats on a schedule. |
| `glyphs.unknown` | `◇ / ?` | A state word this build does not know. |
| `roles.mark_needs_you` | `needs_you, bold at 16 colours and in mono` | The mark for a run waiting for an answer. |
| `roles.mark_working` | `working` | The mark for a run in progress. |
| `roles.mark_scheduled` | `scheduled` | The mark for a run that has not started. |
| `roles.mark_done` | `done` | The mark for a run that finished. |
| `roles.mark_stopped` | `stopped` | The mark for a run that was stopped. |
| `roles.mark_failed` | `failed_dot` | The mark for a run that failed. |
| `roles.mark_recurring` | `recurring` | The mark for a run that repeats on a schedule. |
| `roles.mark_unknown` | `unknown` | The mark for a state word this build does not know. |
| `roles.hint` | `dim, dim at 16 colours and in mono` | A hint under a list or a prompt. |

</details>
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Bots list](../../../pages/bots-list/README.md)
- [Conversation](../../../pages/conversation/README.md): `src/screens/bot_page.rs`
- [First run](../../../pages/first-run/README.md)
- [Health](../../../pages/health/README.md)
- [Live view](../../../pages/live-view/README.md): `src/screens/live_run.rs`

### Parts

- [First run](../../organisms/first-run/README.md)
- [Health page](../../organisms/health-page/README.md)
- [Palette panel](../../organisms/palette-panel/README.md)
- [Sidebar](../../organisms/sidebar/README.md)
- [Status line](../../molecules/status-line/README.md)
- [Step row](../../molecules/step-row/README.md)
- [Timeline event](../../organisms/timeline-event/README.md)
- [Turn](../../molecules/turn/README.md)
- [Welcome](../../organisms/welcome/README.md)
- [Working line](../../molecules/working-line/README.md)
<!-- component-pages:where-used:end -->

## Notes for engineers

- A new run state needs a sign in both columns of the glyph table. It also needs a mark role and a row on this page.
- The unknown state takes the terminal's own text colour so no new colour is invented for it.
