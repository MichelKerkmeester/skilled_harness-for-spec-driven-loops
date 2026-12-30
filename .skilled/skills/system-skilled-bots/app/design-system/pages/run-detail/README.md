# Run detail

What one run did and left behind in one sheet.

![Run detail](./screenshots/run-detail.png)

| Fact | Value |
|---|---|
| Opens from | `i` in the live view or a run entry in the command menu |
| Main code | [`health_page.rs`](../../../src/components/health_page.rs) |
| Keys | [`keys/health.rs`](../../../src/keys/health.rs) |

## What you can do

- Read how the run ended and why.
- Read the answer and the fields the run left.
- Follow each step under `WHAT HAPPENED`.
- Find the reason and evidence under `WHERE TO LOOK`.
- Read the ID and facts under `RUN RECORD`.
- Ask why with `/ask why` after a failed run.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Title | `RUN DETAIL`, bot name and run start, with who needs you at the right where it fits | [Health page](../../components/organisms/health-page/README.md) |
| Diagnosis | How the run stands with its reason and consequence | [Health page](../../components/organisms/health-page/README.md) |
| Kept fields | The answer, kept changes, tree, branch and delivery | [Health page](../../components/organisms/health-page/README.md) |
| Sections | `WHAT HAPPENED`, `WHERE TO LOOK` and `RUN RECORD` under a rule | [Health page](../../components/organisms/health-page/README.md) |
| Footer keys | The hint ` /ask why for the reason · Ctrl+T shows the steps · Esc goes back` (`/ask why` only after a failed run) over the input | [Footer keys](../../components/organisms/footer-keys/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| From 60 columns | A long value wraps under its value column |
| Below 60 columns | The label stands above its value |

## States

| State | What shows | Picture |
|---|---|---|
| Main | A failed run with kept changes and delivery | [View](./screenshots/run-detail.png) |
| Long values | A long answer and long paths wrap whole | [View](./screenshots/run-detail-long-values.png) |
| Done run | A finished run draws in done ink. No `/ask why` hint stands | [View](./screenshots/run-detail-done.png) |
| Read failed | One note row says the run read failed | [View](./screenshots/run-detail-read-failed.png) |
| Reading | One note row says the run is still being read | [View](./screenshots/run-detail-reading.png) |
| Narrow | Labels stand above values in a narrow window | [View](./screenshots/run-detail-narrow.png) |

## Rules

### Whole values

- No value is cut.
- A path breaks after a `/`. A name wider than the row also breaks after a `-`.
- A sheet that goes on ends on `↓ N more lines`. Where that does not fit it ends on the down sign alone.

### Diagnosis

- The headline names the end of the run and its time.
- The reason stands in the headline. The consequence stands under it.

### Sections

- `WHAT HAPPENED` has one step per line with a done mark or a failed mark.
- `WHERE TO LOOK` names the Reason. Evidence stands where the run has a folder.
- `RUN RECORD` gives the ID. Its facts line gives Duration, Cost and Since approval where the run holds them.
- Since approval reads `<done> of <n> runs done` or `no runs yet`.

### Sheet shape

- The sheet draws no header line.
- In a narrow sheet the title keeps `RUN DETAIL` and the bot name.
- While the read is out a note row says `Reading run <id>.`. A failed read says so in a note row.

## Keyboard and mouse

### Keyboard

- `Up` and `Down`: scroll one row. `PgUp` and `PgDn`: scroll by one page.
- `Esc`: go back.
- `Ctrl+T`: open the steps of this run.
- A character typed or pasted closes the sheet and lands in the message box of the run's bot, after any draft there.
- `/ask why`, typed or clicked, writes the asking line about the open run where it can. `Enter` sends it.
- An old draft goes to the set aside place where that place is empty. Where it is full the line is not written.
- `Ctrl+N`: open the next question waiting on you where one waits.

### Mouse

- The wheel scrolls by one row.
- A click on a key in the footer runs that key.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
