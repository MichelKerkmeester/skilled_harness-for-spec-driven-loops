# Header

The top line on framed screens that says what needs you and what failed.

![Header gallery](./header.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Kind | Single part |
| Rust module | `header` |
| Code | [`header.rs`](../../../../src/components/header.rs) |
| Follows | Own design |

## When to use it

### Use it for

- The top line of framed screens that keep a header line.
- The waiting count, the failed count and the warning on those screens.

### Use something else

- On a conversation page use the two footer rows in [Footer keys](../footer-keys/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Blank cell | One blank cell at the start of the line | No |
| Brand | `BOTS` after the blank cell where the row holds it | Yes |
| News items | Waiting words, failed count, one warning and waiting elsewhere words | Yes |
| Right edge | One notice or the next question key at the right end | Yes |

- Two blank cells part two news items.
- Four blanks part the brand from the first news item on a wide row.
- Two blanks part them below 60 columns where the brand shows.
- A news item with no room on the row is left out.

## Sizes

- From 40 columns the brand may show beside the first news item.
- Below 40 columns only the first news item can show.
- Waiting elsewhere words show only from 60 columns.
- Below 60 columns the failed count gives way to a take back notice.

## States

| State | What changes |
|---|---|
| `full` | `BOTS` bold in Text. `1 needs you` in Attention Yellow. `1 failed` in Error Red |
| `stale flag` | The `full` line with `stale 12s` in Warning Amber after the failed count |
| `status failed` | The `full` line with `status failed` in Error Red after the failed count |
| `listener down` | The `full` line with `listener down: telegram` in Error Red after the failed count |
| `waiting elsewhere` | The `full` line with `2 waiting elsewhere` in Attention Yellow after the failed count |
| `flag overflow` | No brand at 24 columns. `1 needs you` at left and `Ctrl+N` alone at right |
| `not sent` | After a send failed and its card was left, `Not sent: <bot>` stands at the right end in Error Red |
| `take-back offer` | For ten seconds after an answer lands for a bot off screen, `Ctrl+X Take back <bot> <n>s` stands at the right end |
| `taken back` | Just after an answer was taken back and its question fills the window, `Taken back` stands at the right end in Secondary |
| `questions not read` | While the first read of the questions has failed, `Questions not read` stands in Error Red in place of the waiting count |
| `put-off answer` | While the only waiting question is one put off, the right end reads the next question key and `Answer` |
| `narrow failure swap` | On a narrow row with too little room for all its words, a failure warning stands in place of the `<n> failed` count |

<!-- component-pages:state-pictures:start -->
### Each state

**full**

![full](states/full.png)

**stale flag**

![stale flag](states/stale-flag.png)

**status failed**

![status failed](states/status-failed.png)

**listener down**

![listener down](states/listener-down.png)

**waiting elsewhere**

![waiting elsewhere](states/waiting-elsewhere.png)

**flag overflow**

![flag overflow](states/flag-overflow.png)

**not sent**

![not sent](states/not-sent.png)

**take-back offer**

![take-back offer](states/take-back-offer.png)

**taken back**

![taken back](states/taken-back.png)

**questions not read**

![questions not read](states/questions-not-read.png)

**put-off answer**

![put-off answer](states/put-off-answer.png)

**narrow failure swap**

![narrow failure swap](states/narrow-failure-swap.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### News order

- Waiting words stand first among the news items.
- One waiting bot reads `1 needs you`. More waiting bots read `<n> need you`.
- The count covers distinct bots with a question waiting.
- Where the first read of the questions failed `Questions not read` takes the count place.
- The failed words read `<n> failed` where a count stands.
- At most one warning stands after the failed count.
- A failed status read wins over a stale reading.
- A stale reading wins over a listener warning.

### Listener warning

- Flagged states stand in this order: `credential-rejected`, `halted`, `down` and `degraded`.
- Channels in each state are sorted and listed once.
- On a narrow row a failure warning takes the place of the failed count.
- That swap happens where the row has too little room for all its words.
- A warning with no room goes back to the caller for another row.

### Right edge

- The right end holds one thing at a time.
- A failed send after its card was left gives `Not sent: <bot>`.
- A take back offer shows `Ctrl+X` and the seconds left.
- The longest fitting take back form shows at the right end.
- A fresh take back within ten seconds gives `Taken back` where the reopened question fills the window.
- Another waiting question gives the next question key at the right end.
- Where only a put-off question waits the words are `Answer`.
- The read age shows `Updated` with its age from 60 seconds and from 60 columns. It shows only with no warning.

### Looks by terminal

- Truecolour and 256 colours draw the brand bold in Text. Waiting words draw in Attention Yellow.
- Waiting elsewhere words draw in Attention Yellow too. The failed count draws in Error Red.
- Failure warnings draw in Error Red. A stale warning draws in Warning Amber.
- `Not sent: <bot>` draws in Error Red.
- Right edge keys are bold in Text. Their words draw in Secondary.
- `Taken back` draws in Secondary. The read age draws in Faint.
- At 16 colours the nearest palette colours take their place. Waiting words are bold yellow.
- The brand and the right edge keys stay bold at 16 colours.

### Mono and ASCII

- Mono draws no colour and no fill. The brand stays bold.
- Waiting words stay bold in mono. Right edge keys stay bold too.
- Warnings and the failed count are regular in mono.
- `--ascii` changes no sign on this line.

## Keyboard and mouse

### Keyboard

- The line itself takes no key as its own target.
- `Ctrl+N` and `Alt+N` open the next question waiting on you.
- `Ctrl+X` takes back the newest answer while its words show.

### Mouse

- None. The line takes no click as its own target.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `style` | `self, look: &Look` | `Style` | The style this role draws in, read from the look the caller draws with. |
| `title` | `state: &State` | `String` | The header's one line, the bot count and the age of the index it came from. |
| `flag` | `state: &State` | `Option<String>` | The warning the bar draws on the right: a failed read first, then the stale label, then each channel whose listener needs a look. |
| `listener_flag` | `state: &State` | `Option<String>` | The listener warning: the channels in each flagged state, grouped by state, absent while every listener is up. With only down listeners it reads `listener down: a, b` as it always has. |
| `is_failure` | `text: &str` | `bool` | Whether a flag word reports a failure, which outranks a reading that is only old. Every listener flag is one, whichever states it names. |
| `waiting_elsewhere` | `state: &State` | `u64` | How many open items the other identities the state root serves hold, none in a payload that does not say. |
| `updated_label` | `state: &State` | `Option<String>` | How old the screen's numbers are in words, once that is a minute or more. A younger reading is not worth a place on the row. The page's own read counts while it has one, else the status read the bots panel draws from, so a preview with no conversation read still says how old it is. |
| `top_bar` | `state: &State, width: u16, look: &Look` | `TopBar` | The header line. It holds no key to the other view, which stands in the footer. |
| `draw_top_bar` | `frame: &mut Frame, area: Rect, state: &State, look: &Look` | `Option<String>` | Returns any warning that needs the status row instead. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `roles.app_title` | `text, bold` | The product name at the top of the frame. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `roles.flag_failed` | `error` | The header's flag for a failed run. |
| `roles.flag_stale` | `stale` | The header's warning that the readings are stale. |
| `roles.mark_needs_you` | `needs_you, bold at 16 colours and in mono` | The mark for a run waiting for an answer. |
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
| `roles.footer_key_secondary` | `dim` | Secondary ink keeps labels quieter than their keys. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Elsewhere](../../../pages/elsewhere/README.md)
- [Health](../../../pages/health/README.md)
- [Help](../../../pages/help/README.md)
- [Live view](../../../pages/live-view/README.md)
- [Permissions](../../../pages/permissions/README.md)
- [Settings](../../../pages/settings/README.md)

### Parts

- [Footer keys](../footer-keys/README.md)
- [Status line](../../molecules/status-line/README.md)

### Other files

- Shared screens file: `src/screens/mod.rs`
<!-- component-pages:where-used:end -->
