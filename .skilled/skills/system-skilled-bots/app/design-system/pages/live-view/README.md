# Live view

One run step by step from its first step to its newest.

![Live view](./screenshots/live-view.png)

| Fact | Value |
|---|---|
| Opens from | `Ctrl+T` or a steps entry in the command menu |
| Main code | [`live_run.rs`](../../../src/screens/live_run.rs) |
| Keys | [`keys/live.rs`](../../../src/keys/live.rs) |

## What you can do

- Read each step of one run in time order.
- Open a step to see all it holds.
- Find text in the steps.
- Go to the next question while a run waits on you.
- Open the detail of this run.
- Ask whether the run at work must stop.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Header line | The `BOTS` line from 100 columns | [Header](../../components/organisms/header/README.md) |
| Title | `LIVE` while the run works or `STEPS` once it is over, with who needs you at the right below 100 columns where it fits | [Step row](../../components/molecules/step-row/README.md) |
| Steps | One block per step oldest first | [Step row](../../components/molecules/step-row/README.md) |
| Status line | Run time, step count and follow state | [Status line](../../components/molecules/status-line/README.md) |
| Footer keys | The keys of the view | [Footer keys](../../components/organisms/footer-keys/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| From 100 columns | The header line stands above the view |
| 80 to 99 columns | The whole window draws the view. The title names the runtime and the run time |
| 60 to 99 columns from 24 rows with more than one bot | A line under the title names the bots |
| 60 to 79 columns | The title drops runtime and run time. Each step still opens on its clock time. A run with nothing kept names its start instead |
| Below 60 columns | Clock times go. A read or edit path shows its file name alone |

## States

| State | What shows | Picture |
|---|---|---|
| Working | A run at work with its newest step picked | [View](./screenshots/live-view.png) |
| Finished | A finished run with its final answer | [View](./screenshots/live-view-finished.png) |
| Find | The find line open with its match count | [View](./screenshots/live-view-find.png) |
| Question waits | A question waits on this run | [View](./screenshots/live-view-question.png) |
| Quiet | A `Busy` step says `no new step` | [View](./screenshots/live-view-quiet.png) |
| Nothing kept | The work of this run was not kept | [View](./screenshots/live-view-nothing-kept.png) |
| Find no match | The find line shows the typed text and no match | [View](./screenshots/live-view-find-no-match.png) |
| Held view | The view stays on the picked step while newer steps arrive | [View](./screenshots/live-view-held.png) |
| Stop question | The status row asks whether the run must stop | [View](./screenshots/live-view-stop.png) |
| Thinking not shared | The steps say the model does not share its thinking | [View](./screenshots/live-view-thinking-not-shared.png) |
| Narrow | Working steps in a narrow window | [View](./screenshots/live-view-narrow.png) |

## Rules

### Steps

- Steps stand oldest first.
- A step opens on its mark, verb and title. Its fact stands at the right edge.
- `Enter` opens the picked step or folds it.
- `Ctrl+O` opens every step or folds them all.

### Tool boxes

- From 24 rows a tool stands in a box whose ground runs to the right edge.
- While it works the box ground is Box Running. Once it worked it is Box Done.
- A tool that failed, was refused or never ended stands on Box Failed.
- Below 24 rows a folded tool has no box.
- Below 24 rows a folded command shows its last line.
- Below 24 rows a folded edit shows every changed line.
- A folded command box shows the last five rows of output under a count of earlier lines. A folded edit box shows every changed line with the lines around it.

### Following the newest

- The status line says whether the view follows the newest step.
- A held view names the picked step and how many steps came since it.
- `End` goes to the newest step and follows it.
- The find line takes the status row while it stands. The stop question takes it too.

### Colours and signs

- At 16 colours no box ground draws. The step mark alone says the state.
- In mono no box ground draws. The step mark alone says the state.
- In an ASCII frame no box ground draws. The step mark alone says the state.

## Keyboard and mouse

### Steps and find

- `Up` and `Down`: pick the step above or below.
- `Enter`: open the picked step or fold it. In find `Enter` goes to the newest match.
- `Ctrl+O`: open every step or fold them all.
- `Ctrl+F`: find text in the steps. Letters type in the find while it takes typing.
- `n` and `N`: step to the older and the newer match after `Enter` in find.
- `PgUp` and `PgDn`: move by a page. One row of the last window stays.
- `Home`: go to the first step. `End`: go to the newest step and follow it.

### Leaving and asking

- `Ctrl+C`: ask whether the run at work must stop while a run works.
- `Enter` stops the run after the stop question has stood drawn. `Esc` keeps the run while it stands.
- `i`: open the detail of this run.
- `Ctrl+N`: open the next waiting question where one waits.
- `c`: copy the whole picked step.
- `Esc`: close the view and go back. In find it closes the find first.
- `Ctrl+T`: close the view too.

### Mouse

- A click on a step row picks it and opens or folds it.
- A click on the `End Newest` words leads to the newest step while the view is held.
- The wheel scrolls by one row.
- While the stop question stands step clicks do nothing.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
