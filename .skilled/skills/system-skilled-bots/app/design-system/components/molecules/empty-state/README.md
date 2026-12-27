# Empty state

Short fixed notes for a page that has nothing to show yet.

![Empty state gallery](./empty-state.png)

| Fact | Value |
|---|---|
| Layer | Molecule |
| Kind | Single part |
| Rust module | `empty_state` |
| Code | [`empty_state.rs`](../../../../src/components/empty_state.rs) |

## When to use it

### Use it for

- One short note line inside a page.
- The stale read note on a conversation page.
- A file list note with no files.

### Use something else

- For a centred empty conversation use [Welcome](../../organisms/welcome/README.md).
- For a page with no bot use [First run](../../organisms/first-run/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Note line | One fixed line of words | No |

- The note texts start with two blank cells.
- No mark stands before the words.
- A line too wide for its width cuts at the width.
- A cut line ends with the cut mark.

## States

| State | What changes |
|---|---|
| `no bot` | `No bot chosen. Press Tab and pick one in the bots list.` in Text |
| `no bots` | `No bots installed.` in Text |
| `no messages` | `No messages yet.` first and the send line second. It reads `Press Enter, type a line and press Enter to send it to <bot>.` |

<!-- component-pages:state-pictures:start -->
### Each state

**no bot**

![no bot](states/no-bot.png)

**no bots**

![no bots](states/no-bots.png)

**no messages**

![no messages](states/no-messages.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Fixed notes

- The stale note reads `Messages from the last successful read stay on screen.`
- While files load, the file list reads `listing files` plus the cut mark.
- The file list reads `no files` where no file matches.
- A held step note carries the step words.
- The send line names the bot that gets the first message.

### Looks by terminal

- Truecolour and 256 colours: the words stand in Text with no fill.
- 16 colours: the words take the terminal's own text colour.
- Mono: no colour draws and the weight stays regular.
- `--ascii`: the cut mark is `...` in place of the cut sign.

## Keyboard and mouse

### Keyboard

- None. No key acts on the note itself.
- The `no bot` line names `Tab` for the bots list.
- The send line names `Enter` for the first message.

### Mouse

- None. No click acts on the note itself.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `note_line` | `look: &Look, text: &str, width: usize` | `Line<'static>` | One note line, cut to the width it draws in and drawn in the note role, so every pane that says a note says it the way the sheet asks. |
| `chat_empty_lines` | `look: &Look, bot: &str, width: usize` | `Vec<Line<'static>>` | The two lines the chat pane draws when the conversation holds no message: what the pane holds and how to send the first line. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `roles.note` | `text` | A note beside the shell. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Conversation](../../../pages/conversation/README.md): `src/screens/bot_page.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- `note_line` cuts the text and styles it in the note role.
- `chat_empty_lines` builds the two lines for an empty chat.
