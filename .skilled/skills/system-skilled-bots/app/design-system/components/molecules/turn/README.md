# Turn

One conversation message with the mark and words for you or a bot.

![Turn gallery](./turn.png)

| Fact | Value |
|---|---|
| Layer | Molecule |
| Kind | Single part |
| Rust module | `turn` |
| Code | [`turn.rs`](../../../../src/components/turn.rs) |

## When to use it

### Use it for

- Your own message in a conversation transcript.
- A bot reply in a conversation transcript.
- A refused send or a send still out.

### Use something else

- For runs inside reply words use [Markdown](../markdown/README.md).
- For a step of a run use [Step row](../step-row/README.md).
- For an empty conversation use [Welcome](../../organisms/welcome/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Head row | The speaker name where names stand | Yes |
| Mark | The prompt mark or the reply mark | No |
| Words | The message words from the mark column | No |
| Failed note | The failed mark and reason under refused words | Yes |

- Your words start in the fourth cell. Three cells stand before them.
- Bot reply words start in the fourth cell too. Three cells stand before them.
- Wrapped rows start in the fourth cell too. They hang under the first-line words.

## States

| State | What changes |
|---|---|
| `human` | `❯` in Secondary and your words in Text on Message Band |
| `human wrapped` | The next row hangs three cells in under your words |
| `human unanswered` | Your words alone stand in this frame with no reply |
| `bot done` | `●` in Text and plain reply words in Text |
| `bot list` | `●` in Text and list rows hang under the first line |
| `bot needs you` | `?` in Attention Yellow and words that begin `needs you:` |
| `bot failed` | `×` in Failed Dot and words that begin `failed:` |
| `unknown role` | `◇` in Text and the words in Text |
| `bot stopped` | The stopped mark stands with `stopped by you` in Faint when the operator stopped the run |
| `failed send note` | The refused words stand as your turn with the reason and resend hint in Error Red under them |
| `sending mark on last row` | The sending mark stands at the right end of the last row while a send is out with room to spare |
| `sending mark on own row` | The sending mark stands alone at the right edge when the last row has no room |
| `bot empty reply` | `(empty reply)` in Faint follows the mark when a bot reply holds no words |
| `speaker name` | The speaker name stands quiet on its own row when another bot or an unknown speaker talks |

<!-- component-pages:state-pictures:start -->
### Each state

**human**

![human](states/human.png)

**human wrapped**

![human wrapped](states/human-wrapped.png)

**human unanswered**

![human unanswered](states/human-unanswered.png)

**bot done**

![bot done](states/bot-done.png)

**bot list**

![bot list](states/bot-list.png)

**bot needs you**

![bot needs you](states/bot-needs-you.png)

**bot failed**

![bot failed](states/bot-failed.png)

**unknown role**

![unknown role](states/unknown-role.png)

**bot stopped**

![bot stopped](states/bot-stopped.png)

**failed send note**

![failed send note](states/failed-send-note.png)

**sending mark on last row**

![sending mark on last row](states/sending-mark-on-last-row.png)

**sending mark on own row**

![sending mark on own row](states/sending-mark-on-own-row.png)

**bot empty reply**

![bot empty reply](states/bot-empty-reply.png)

**speaker name**

![speaker name](states/speaker-name.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Head row

- The head row stands empty for you and the shown bot alone.
- The head names the speaker where another bot talks.
- The head names the speaker where an unknown role talks.
- The name reads `You` for your message.
- The name reads the bot name for a bot message.
- The name reads the carried word for an unknown speaker.
- The head name stands in Faint.

### Your turn

- Your whole row takes Message Band where the look bands it.
- The prompt mark stands in Secondary on that band.
- Your first line opens with one blank cell and the prompt mark.
- One blank cell stands between the prompt mark and your words.
- Wrapped rows hang under your first-line words.
- Refused send words draw as your own turn.

### Bot reply

- A plain reply opens with `●` in Text.
- A reply that begins `needs you: ` opens with `?`.
- A reply that begins `failed: ` opens with `×`.
- An unknown speaker reply opens with `◇` in Text.
- A reply with no words reads `(empty reply)` in Faint.
- A reply with the text `failed: stopped-by-operator` opens with `⊘` in Stopped Faint.
- That reply reads `stopped by you` in Faint in place of its text.

### Sending marks

- The last line of a sent turn can carry `sending…` at its right end.
- That mark takes its own row where the last line has no room.
- The mark stands in Faint in both places.

### Refused sends

- The failed note opens with two blank cells and `×`.
- The failed note gives the first line of the reason in Error Red.
- The full hint `back in the input · Enter sends it again` stands at the right where it fits.
- The short hint `Enter sends it again` stands where only that hint fits.
- Where neither hint fits, the note draws the reason alone cut to the width.

### Looks in colour

- Truecolour and 256 colours: your row takes Message Band across its width.
- Truecolour and 256 colours: each state mark takes its state ink.
- 16 colours: no band draws. The prompt mark takes dim weight.
- 16 colours: the needs you mark is bold.

### Looks in mono and ASCII

- Mono: no colour draws and no band draws.
- Mono: the prompt mark is dim and the needs you mark is bold.
- `--ascii`: no band draws.
- `--ascii`: prompt `>`, reply `=`, needs you `!` and failed `x`.
- `--ascii`: stopped `-`, unknown `?` and cut mark `...`.

## Keyboard and mouse

### Keyboard

- None. No key acts on a landed turn by itself.

### Mouse

- None on a landed turn by itself.
- A modified click on a web link opens an `http` or `https` link.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `head_line` | `state: &State, look: &Look, index: usize, width: usize` | `Line<'static>` | The head of a turn. While the band and the mark name the speaker already, it draws empty and stands where a blank separated the turns before. Where more than one speaker talks, the name stands quiet on its own row, so no one's words pass for another's; the clock stands on the run row only, and the day line draws the day's name alone. |
| `text_line` | `state: &State, look: &Look, text: &TextLine, width: usize` | `Line<'static>` | One line of a message's text, drawn as its turn draws it. |
| `failed_text_line` | `text: &str, first: bool, look: &Look, width: usize` | `Line<'static>` | One line of a refused send's text. It reads as the operator's own turn, because those are the words they wrote; the line under it says the words never went out. |
| `sent_text_line` | `text: &str, first: bool, carries_mark: bool, look: &Look, width: usize` | `Line<'static>` | One line of a sent text whose send is still out. It reads as the operator's own turn, because those are the words they wrote, and the read brings them as that same turn. The last line carries the quiet mark that the send is still out at the right end of its row, where the layout has already measured that the mark fits. |
| `sending_mark_line` | `look: &Look, width: usize` | `Line<'static>` | The quiet mark that a send is still out, on a row of its own under the sent text where the last row of the text leaves no room for it at its right end. It stands at the right edge, the same place the mark takes on the last row where it fits there. |
| `failed_note_line` | `reason: &str, look: &Look, width: usize` | `Line<'static>` | The line under a refused send: the failed mark and the reason on the left, where the text is and the key that sends it again on the right, all in the error role. A narrow row drops where the text is first, then the key, then cuts the reason. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `glyphs.composer_prompt` | `❯ / >` | The prompt in front of the composer. |
| `roles.turn_band` | `text` | The band behind the operator's own turn, drawn only where its ink holds a background. |
| `roles.turn_bar` | `dim, dim at 16 colours and in mono` | The bar in front of each line the operator wrote. |
| `roles.turn_text` | `text` | The words of a turn of the transcript. |
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
| `glyphs.failed` | `× / x` | A run that failed. |
| `roles.turn_failed` | `error` | The reason a chat send failed, on its row above the input. |
| `glyphs.reply` | `● / =` | The mark that opens a bot's reply. |
| `glyphs.unknown` | `◇ / ?` | A state word this build does not know. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Conversation](../../../pages/conversation/README.md): `src/screens/bot_page.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- `head_line` stands empty while band and mark name the speaker.
- `failed_text_line` draws refused words as your own turn.
- `sent_text_line` puts the sending mark where the layout measured room.
