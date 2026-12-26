---
title: "Detail block"
description: "The fields of the shown conversation under the transcript, from its file and message count to its newest reply."
trigger_phrases:
  - "bots tui detail block"
  - "conversation fields"
  - "chat detail"
version: 1.0.0.0
---

# Detail block

---

## 1. OVERVIEW

The block shows the fields of the shown conversation under the transcript.

**Anatomy.** Each field row pads its key to 13 cells. It adds one blank and then the value. The page that holds the block paints the field rows in Text. Each field row clips to its width. A cut row ends with `…`.

- **Heading.** The first row reads Detail. The second row is blank. With no bot chosen the heading and the blank row are the whole block.
- **Conversation.** With a bot chosen a row names the conversation bot id.
- **Title.** Where a shown title stands a row names it under the conversation row.
- **Default bot.** A row names the default bot name with its id.
- **Error.** Where the chat read failed a row names the first line of the error. A loading pane and an error pane stop after the rows above. They draw no messages row.
- **Messages.** Where the pane is not loading and not an error pane the next row names the messages count.
- **Sending.** Where a send to the chosen bot is in flight rows name sending and file. The sending value reads `to <bot>` with no human message. It reads `to <bot>, since <clock>` where a human message stands. The clock is the clock of the latest human message. The file value reads `conversations/<bot>.jsonl`.
- **Unanswered.** Where the latest message is human rows name unanswered and file. The unanswered value reads `<count>, <sender> · <clock>` where one message stands unanswered. The sender and clock come from the newest unanswered message. It reads `<count>` alone where none stands unanswered.
- **Last reply.** Where a bot reply stands a row names last reply with the reply bot name and clock. A needs you reply adds needs you after a separator. A failed reply adds failed after a separator.
- **Run.** Where the reply carries a run id a run row follows the last reply row.
- **Needs you detail.** Where the reply starts with needs you a row names the item id where the text carries one. A row names the card and the next waiting key as the answer place.
- **Failed detail.** Where the reply starts with failed a row names the reason first line.
- **Redacted detail.** Where the reply carries a redacted secret name a row names that secret name.
- **File.** A plain bot reply branch names the file. With no bot reply the file row closes the block.

**States.**

| State | What the reader sees |
|---|---|
| `chat` | A bot is chosen. The field rows name the conversation and its newest facts. The last rows show the last reply and the run and the file. |
| `none` | No bot is chosen. Only the heading and the blank row draw. |

**Keys.** d opens the fields where no message can be typed and a bot is chosen. d again closes the fields. Esc closes the fields. A click on the Esc Back words in the heading closes the fields on a conversation page. Other clicks on the fields do nothing.

**Looks by terminal.**

- **Truecolour and 256 colours:** Field rows draw in Text. No fill draws.
- **16 colours:** The nearest palette colour carries the Text ink. Field rows stay regular weight.
- **Mono:** No colour draws. Field rows stay regular weight. The separator stays as `·`. The cut mark stays as `…`. Labels and words carry the meaning.
- **`--ascii`:** Colours stay as the tier gives them. The separator becomes `-`. The cut mark becomes `...`.

**Usage.**

- Use the block docked under the talk where the reader needs conversation facts such as the file and the count and the last reply.
- Open it only where no message can be typed.
- Leave it closed where the reader came to read the messages.
- Use the schedule line part instead where the reader needs to know when the bot runs next.

Rust: `is_open(state, item)`, `chat_detail(state, bot, pane, width, look)`.

---

## 2. PICTURE

![Every state of the detail block](detail-block.png)

---

## 3. SOURCE

- [`detail_block.rs`](detail_block.rs)
