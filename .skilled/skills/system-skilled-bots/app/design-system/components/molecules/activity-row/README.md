# Activity row

The words a list row shows for one bot and its latest run.

![Activity row gallery](../../organisms/sidebar/sidebar.png)

| Fact | Value |
|---|---|
| Layer | Molecule |
| Kind | Words only |
| Rust module | `activity_row` |
| Code | [`activity_row.rs`](../../../../src/components/activity_row.rs) |

## When to use it

### Use it for

- The time word at the right end of a row.
- The first open question of the row's bot.
- The reason or the progress of a working row.

### Use something else

- For a whole bot row use [Sidebar](../../organisms/sidebar/README.md).
- For the sign in front of a row use [Status mark](../../atoms/status-mark/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Time word | How long a run worked, its schedule, or how long ago it stood | No |
| Question word | The first open question of the bot | Yes |
| Reason word | Short words for a reason code | Yes |
| Progress word | Last output, its age and its size, or `no output yet` | Yes |
| Quiet word | How long a working run wrote nothing | Yes |

- This part draws no cell and no line.
- This part sets no ink.
- The row that shows these words sets every ink.

## States

- None. This part draws nothing by itself.
- The picture shows [Sidebar](../../organisms/sidebar/README.md) rows.

## Behaviour

### Time

- A working row counts how long its run has worked from `at`.
- A working row with a start ahead of the clock reads `0s`.
- A working row whose start does not parse reads `?`.
- A recurring row reads its schedule where it has one.
- A recurring row with no schedule reads its age.
- Every other row reads its age.

### Question

- The question comes from the first open item for the row's bot in inbox order.
- A row has no question word where no item of its bot stands open.

### Reason first

- Only a failed row or a stopped row or a working row can give a reason.
- A blank reason code gives no reason word.
- A reason word comes from the reason headline for the code.
- `reason` gives detail words after the headline where the read gives them.
- A working sidebar row with a reason reads `needs a look`.
- The sidebar row does not draw the detail words.

### Progress words

- Progress stands only on a working row with progress data.
- A row with a reason gives no progress word.
- No last output time reads `no output yet`.
- The last event word is `output` where the read names no last event.
- A quiet progress word leaves the age out.
- Byte counts under 1024 read as whole bytes. Larger counts read in KB or MB with one decimal place.

### Quiet word

- The quiet word stands only on a working row with a last output time.
- A row with a reason gives no quiet word.
- The quiet word stands after more than five minutes with no output.
- The quiet word reads `quiet` plus the span still.

### Looks by terminal

- Truecolour and 256 colours: this part sets no ink.
- 16 colours: this part sets no ink.
- Mono: this part sets no ink and the words stay whole.
- `--ascii`: the separator in the progress word is `-`.

## Keyboard and mouse

### Keyboard

- None. The row around these words takes keys.

### Mouse

- None. The row around these words takes clicks.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `working_age` | `now: EpochMs, row: &ActivityRow` | `Option<String>` | How long a working row's run has worked, from its `at`, which the runtime sets to the run's dispatch. A clock behind the runtime's reads no time at all rather than a span that runs the wrong way, and an `at` that does not parse has no age. |
| `activity_time` | `state: &State, row: &ActivityRow` | `String` | The time column of an activity row. A working row counts how long its run has worked, so a run that has ground for an hour never reads like one that just began. |
| `question` | `state: &State, row: &ActivityRow` | `Option<String>` | The question waiting on this row's bot, taken from the first open item in payload order. |
| `reason` | `row: &ActivityRow` | `Option<(String, Option<String>)>` | Why a failed or a stopped row ended, or why a working row's run is in trouble, from a payload that carries it, and what it rests on. A payload with no reason, an older one, leaves the row on its one line. |
| `progress` | `state: &State, look: &Look, row: &ActivityRow, quiet: bool` | `Option<String>` | What a working row's run is doing, from a payload that carries its progress: the last event it printed and how long ago, then how much it has written, or that it has written nothing yet. |
| `quiet` | `state: &State, row: &ActivityRow` | `Option<String>` | The word a working row leads its progress with once its run has written nothing for longer than the quiet bound, with how long. A dead run says its reason instead. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Parts

- [Sidebar](../../organisms/sidebar/README.md)
<!-- component-pages:where-used:end -->

## Notes for engineers

- The caller passes the quiet flag to `progress`.
- One span then stands in the quiet word only.
- `activity_time`, `question`, `progress` and `quiet` have no caller in the app now. The sidebar draws its own time and question words.
