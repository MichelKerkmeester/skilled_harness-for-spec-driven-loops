# Schedule line

The top lines of a bot page that say its schedule and next run.

![Schedule line gallery](./schedule-line.png)

| Fact | Value |
|---|---|
| Layer | Atom |
| Kind | Single part |
| Rust module | `schedule_line` |
| Code | [`schedule_line.rs`](../../../../src/components/schedule_line.rs) |
| Follows | Own design |

## When to use it

### Use it for

- The schedule and next run at the top of a bot page.
- A permissions line under the schedule line.
- An unread line that names a source the page could not read.

### Use something else

- For the conversation fields use [Detail block](../../molecules/detail-block/README.md).
- For keys that edit or pause a bot use the bots list.

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Schedule label | The word Schedule in Faint | No |
| Schedule words | The schedule in words in Secondary | No |
| Next time | `Next` in Faint and a time in Secondary | Yes |
| Right words | Bypass words or a stale word at the right edge | Yes |
| Permissions line | `Permissions` in Faint and a count in Secondary | Yes |
| Unread line | Words that name an unread source in Faint | Yes |

- The label pads to the value column with three blanks after it.
- The value column widens to the Permissions label where that line stands.
- Right words end on the last column only with at least four blanks before them.
- The permissions line reads `<n> active`.

## States

| State | What changes |
|---|---|
| `scheduled` | Schedule words stand with a Next time beside them |
| `no schedule, stale` | Schedule words read `On demand`. The word `stale` stands at the right edge in Warning Amber |
| `a live bypass` | `NO QUESTIONS` stands at the right edge in Text bold. It carries an until time in Faint. The time uses the same day words as `Next` |
| `runs unavailable` | The unread line opens with two blanks. It reads `runs unavailable` in Faint |
| `permissions stand` | A person sees this line under the schedule while a permission stands. Both values share one column |
| `timeline unavailable` | A person sees this muted line while the timeline read failed. It names the first error |
| `a live bypass, stale` | A person sees both right edge words while a bypass is live and the page is stale |
| `narrow, no next time` | A person sees the schedule without its next fire on a narrow line. The bypass stays |

<!-- component-pages:state-pictures:start -->
### Each state

**scheduled**

![scheduled](states/scheduled.png)

**no schedule, stale**

![no schedule, stale](states/no-schedule-stale.png)

**a live bypass**

![a live bypass](states/a-live-bypass.png)

**runs unavailable**

![runs unavailable](states/runs-unavailable.png)

**permissions stand**

![permissions stand](states/permissions-stand.png)

**timeline unavailable**

![timeline unavailable](states/timeline-unavailable.png)

**a live bypass, stale**

![a live bypass, stale](states/a-live-bypass-stale.png)

**narrow, no next time**

![narrow, no next time](states/narrow-no-next-time.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Schedule words

- Schedule words draw in Secondary. The trimmed summary stands where the read carries one.
- Control marks in the summary become `?`.
- `Scheduled` stands where only a next fire is known.
- `On demand` stands where neither is known.
- The clock alone stands for a next fire on the same day.
- A day word or a date with the clock stands on another day.
- An unreadable next fire time reads `?`.

### Where the schedule line stands

- A conversation draws none of these top lines. The bots panel preview can draw them.
- The schedule line needs a framed composer, a read schedule, 60 columns or more and no question card holding the keys.

### Narrow lines

- Where the line is narrow Next gives way first.
- The right words give way next.
- The clipped schedule words stand last.
- The cut row ends with the ellipsis sign.
- Stale follows the bypass words after three blanks where both stand.

### Unread line

- It opens with two blanks.
- It draws in Faint.
- Runs read `runs unavailable`.
- Questions read `questions unavailable`.
- Both read `runs and questions unavailable`.
- Timeline reads `timeline unavailable` with the first error line after a colon. Control marks in that line become `?`.

### Looks by terminal

- Labels draw in Faint at truecolour and 256 colours.
- Values draw in Secondary at truecolour and 256 colours.
- `NO QUESTIONS` draws in Text bold. `stale` draws in Warning Amber.
- At 16 colours Faint and Secondary share one dark grey word. Both stay regular weight there.
- Mono draws no colour.
- `NO QUESTIONS` stays bold in mono. Other words stay regular in mono.
- With `--ascii` the cut mark becomes `...`.

## Keyboard and mouse

### Keyboard

- None. The line draws no key hint.
- Keys that edit or pause a bot are in the bots list.

### Mouse

- None. A click on the line does nothing.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `permissions_line` | `look: &Look, active: usize, width: usize` | `Line<'static>` | The line that says how many permissions of the bot stand. |
| `schedule_line` | `state: &State, look: &Look, schedule: &ScheduleEntry, stale: bool, width: usize` | `Line<'static>` | The schedule line: `Schedule`, the schedule in words and, when a next fire is known, `Next` and its time. At the right edge it says that the bot asks no questions and until when, and that the page shows the last good read after a failed one. No key stands here: the keys that edit and pause a bot are the bots list's. Next gives way first where the line is too narrow, then the right side, so the schedule itself is the last thing the line loses. |
| `right_aligned` | `left: Vec<Span<'static>>, right: Vec<Span<'static>>, width: usize` | `Option<Line<'static>>` | The left spans, then blanks, then the right spans ending on the line's last column, or nothing when the right part is empty or the two would come within four columns of each other. |
| `unread_words` | `unread: Unread, error: Option<&str>` | `String` | The words that name the sources the page could not read. |
| `unread_line` | `look: &Look, unread: Unread, error: Option<&str>, width: usize` | `Line<'static>` | The muted line that names a source the page could not read, so the turns stay while the reader learns what is missing beside them. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `roles.footer_key_secondary` | `dim` | Secondary ink keeps labels quieter than their keys. |
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `roles.flag_bypass` | `text, bold` | The words on a bot that asks no questions, on the bots panel and the bot page. |
| `roles.flag_stale` | `stale` | The header's warning that the readings are stale. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Conversation](../../../pages/conversation/README.md): `src/screens/bot_page.rs`

### Parts

- [Footer keys](../../organisms/footer-keys/README.md)
- [Health page](../../organisms/health-page/README.md)
- [Permissions page](../../organisms/permissions-page/README.md)
<!-- component-pages:where-used:end -->

## Notes for engineers

- No key stands on this line.
- The permissions line and unread line come from this same part.
- The schedule itself is the last thing the line loses.
