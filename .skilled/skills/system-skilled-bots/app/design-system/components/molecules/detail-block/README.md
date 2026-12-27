# Detail block

The fields of the shown conversation docked under the transcript.

![Detail block gallery](./detail-block.png)

| Fact | Value |
|---|---|
| Layer | Molecule |
| Kind | Single part |
| Rust module | `detail_block` |
| Code | [`detail_block.rs`](../../../../src/components/detail_block.rs) |

## When to use it

### Use it for

- The file and the message count of the shown conversation.
- The newest reply and its run where one stands.
- A sending or unanswered state of the shown conversation.

### Use something else

- For the next run time use [Schedule line](../../atoms/schedule-line/README.md).
- For the whole bot row use [Sidebar](../../organisms/sidebar/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Heading | The word Detail | No |
| Blank row | One empty row under the heading | No |
| Field rows | One key and one value per row | Yes |

- The heading stands first and a blank row follows it.
- With no bot chosen the heading and the blank row are the whole block.
- The screen sets the first line in the pane title role.
- The way back words stand on that first line on a conversation page.

## Sizes

- The key column takes 13 cells.
- One blank cell stands between the key and the value.
- A row cut to width ends with the cut mark.

## States

| State | What changes |
|---|---|
| `chat` | A bot is chosen. Field rows name the conversation and its newest facts |
| `none` | No bot is chosen. Only the heading and the blank row stand |
| `needs you` | The last reply gains needs you with item and answer rows where the newest reply parks a question |
| `failed` | The last reply gains failed and a reason row stands where the file row stood |
| `sending` | A sending row names the destination and the time where a send is in flight |
| `unanswered` | An unanswered row counts the waiting human messages where the newest message has no reply |
| `read failed` | The fields stop after the error row where the conversation read failed |
| `with a title` | A title row stands under the conversation row where the shown conversation has a title |

<!-- component-pages:state-pictures:start -->
### Each state

**chat**

![chat](states/chat.png)

**none**

![none](states/none.png)

**needs you**

![needs you](states/needs-you.png)

**failed**

![failed](states/failed.png)

**sending**

![sending](states/sending.png)

**unanswered**

![unanswered](states/unanswered.png)

**read failed**

![read failed](states/read-failed.png)

**with a title**

![with a title](states/with-a-title.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Field order

- The conversation row names the bot id.
- The title row stands where a shown title stands.
- The default bot row names the bot name with its id.
- The error row names the first line of a failed chat read.
- A loading pane stops after those rows.
- An error pane stops after those rows.

### Sending and unanswered

- The messages row names the message count outside loading and error panes.
- A send in flight adds a sending row and a file row.
- The sending value reads `to` plus the bot where no human message stands.
- The sending value adds `since` plus the clock of the latest human message.
- With no send in flight, a latest human message adds an unanswered row and a file row.
- The unanswered value counts the unanswered messages.
- The unanswered value adds sender and clock where one stands unanswered.

### Last reply

- The last reply row names the reply bot and its clock.
- A needs you reply adds `needs you` after the separator.
- A failed reply adds `failed` after the separator.
- A run row follows where the reply carries a run id.

### Needs you and failed replies

- A needs you reply adds an item row where the text carries an item id.
- A needs you reply adds an answer row. It reads `the card,` plus the next waiting key.
- A failed reply adds a reason row with the first line of the reason.
- Other replies add a redacted row where the text carries a redacted name.

### File row

- Every other reply branch closes the block with the file row.
- With no bot reply the file row closes the block.

### Looks by terminal

- Truecolour and 256 colours: field rows draw in Text with no fill.
- 16 colours: Text takes the terminal's own colour at this tier.
- Mono: no colour draws and labels and words carry the meaning.
- `--ascii`: the separator is `-` and the cut mark is `...`.

## Keyboard and mouse

### Keyboard

- `d` opens the fields where no message can be typed and a bot is chosen.
- `d` closes the fields while they stand open.
- `Esc` closes the fields.

### Mouse

- A click on the `Esc Back` words in the heading closes the fields.
- Other clicks on the fields do nothing.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `is_open` | `state: &State, item: &InboxItem` | `bool` | Whether an item still waits for an answer, so its row draws the needs-you mark. |
| `chat_detail` | `state: &State, bot: Option<&BotId>, pane: PaneState, width: usize, look: &Look` | `Vec<Line<'static>>` | The chat pane's detail column: the conversation, its newest reply and what it holds. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `spacing.chat_detail_label` | `13` | The columns a chat detail's label takes. |
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Other files

- Shared screens file: `src/screens/mod.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- `is_open` reads the same waiting predicate as the counts.
- A settled item then stops marking its row on the same draw.
