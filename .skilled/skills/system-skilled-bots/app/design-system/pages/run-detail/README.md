# Run detail

What one run did and left behind, as a transcript page of its own.

![Run detail](./screenshots/run-detail.png)

| Fact | Value |
|---|---|
| Opens from | `i` in the live view or a run entry in the command menu |
| Main code | [`health.rs`](../../../src/state/health.rs) |
| Drawing | [`health_page.rs`](../../../src/components/health_page.rs) |
| Keys | [`keys/health.rs`](../../../src/keys/health.rs) |

## What you can do

- Read how the run started, what it answered and how it ended.
- Read each delivery and the check that ended the run.
- Read what the run kept, its folder and its branch.
- Read the line that closes the run and its id.
- Ask why with `/ask why` after a failed run.
- Type a message that leaves for the run's bot.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Rows | The run as transcript rows from the top of the screen | [Health page](../../components/organisms/health-page/README.md) |
| Closing row | The star row that says how the run ended, its facts in brackets | [Health page](../../components/organisms/health-page/README.md) |
| Hint row | ` /ask why for the reason · Ctrl+T shows the steps · Esc goes back` | [Footer keys](../../components/organisms/footer-keys/README.md) |
| Input | The `❯` prompt between two accent rules, taking text | [Health page](../../components/organisms/health-page/README.md) |
| Footer | The two quiet rows under the input | [Footer keys](../../components/organisms/footer-keys/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| Every width | The same page draws. Long rows wrap under the words they carry on. |
| Rows lie below | The page ends on a count that names the key that reaches them, as `↓ <n> lines below · PgDn`. |

## States

| State | What shows | Picture |
|---|---|---|
| Main | A failed run with its deliveries, kept files and closing row | [View](./screenshots/run-detail.png) |
| Long values | A long answer and long paths wrap whole | [View](./screenshots/run-detail-long-values.png) |
| Done run | A finished run closes in the quiet ink. No `/ask why` hint stands | [View](./screenshots/run-detail-done.png) |
| Read failed | One note row says the run read failed | [View](./screenshots/run-detail-read-failed.png) |
| Reading | One note row says the run is still being read | [View](./screenshots/run-detail-reading.png) |
| Narrow | The same page in a narrow window | [View](./screenshots/run-detail-narrow.png) |

## Rules

### Rows

- The page opens on how the run started: `● Start on schedule`, `● Start by hand` or `● Start from <source>`.
- The answer stands as text rows under a blank row.
- Each delivery stands as `● Send <place>` with its result under it, as `└ Delivery sent · message 4411`.
- The check or reason that ended the run stands as `● Check after the run` with `└ Failed · environment` under it.
- What the run kept stands as bullets: `◉ Kept: 2 files changed, 14 lines added`, `◉ Folder: …`, `◉ Branch: …`.
- The closing row reads `✻ Run failed after 4m 12s (24 Nov 21:50 · 2 of 3 runs done since approval)`, red for a failed run and quiet otherwise.
- `Run <id>` stands on a dim row under the closing row.

### Reading

- A read still out says `Reading run <id>.` on one dim row.
- A failed read says `The run read failed: <error>` on one dim row.
- A run still working says `This run is still working.` and one with no end recorded says `No end is recorded for this run.`

### Hint and input

- The hint row stands under the rows, with `/ask why` only for a failed run.
- The input stands under the hint between two accent rules, with the two footer rows under it.
- What is typed leaves for the message box of the run's bot, so the input stands only where that bot has one.
- No key bar draws under the page. Where rows lie below, a count names the key that reaches them.

## Keyboard and mouse

### Keys

- `Up` and `Down`: scroll one row.
- `PgUp` and `PgDn`: scroll one page.
- `Esc`: go back.
- `Ctrl+T`: show the steps of this run.

### Mouse

- The wheel scrolls one row.
- A click on a key in the hint row runs that key.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
