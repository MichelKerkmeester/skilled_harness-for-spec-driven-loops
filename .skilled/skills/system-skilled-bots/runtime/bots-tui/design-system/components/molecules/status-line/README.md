# Status line

One news item at the right end of the footer at a time.

![Status line gallery](./status-line.png)

| Fact | Value |
|---|---|
| Layer | Molecule |
| Kind | Single part |
| Rust module | `status_line` |
| Code | [`status_line.rs`](../../../../src/components/status_line.rs) |

## When to use it

### Use it for

- An exit warning at the right end of the footer.
- A failure or a notice that needs no other row.
- A run that just ended.

### Use something else

- For the words of a state beside a name use [Status mark](../../atoms/status-mark/README.md).
- For a run at work use [Working line](../working-line/README.md).
- For counts at the top use [Header](../../organisms/header/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Status words | One news item at the right end | Yes |

- Only one case draws at a time.
- The earlier case in the priority order wins.

## States

| State | What changes |
|---|---|
| `keys alone` | Nothing stands at the right end and the keys stand alone |
| `failure` | `×` in Failed Dot and the failure words in Text |
| `failure with re-run` | The re-run command follows the failure words in Text |
| `notice` | `Removed 2 hidden characters before sending.` in Text with no mark |
| `exit hint` | `Second Ctrl+C quits` in Text |
| `exit hint with a draft` | `Second Ctrl+C quits and drops the unsent draft to hello` in Text |
| `blank` | The failed mark stands alone with no words after it |

## Behaviour

### Priority

- The exit hint stands first while a second press to quit waits.
- A toast stands next while its time has not run out.
- The newest failure stands next where no other row draws it.
- A header warning stands next where the header line had no room.
- A run that just ended stands last for five seconds.

### Failure words

- Only the first line of a failure draws.
- Control characters in that line read as `?`.
- A removal notice and a waiting send draw plain words with no mark.
- Other failures open with the failed mark in Failed Dot.
- Failure words stand in Text after one blank cell.

### Suffix words

- A resend label follows after the separator where the whole line fits. It stands for a failed send on a body too short for the notice row.
- A re-run command follows where the whole line fits. It stands only for an answer failure while its panel stands open.
- The words `bots-ui:` drop while the line is wider than its room.

### Toasts

- A plain toast draws its words in Text with no mark.
- A failed toast draws the failed mark in Failed Dot and its words in Text.

### Finished run

- The sign comes from the status mark of the run state.
- The words name the bot and say done or failed.
- A count after `+` names more finished runs.
- A failed finished run keeps its mark in Failed Dot.
- A done sign and its words stand in Text in one run.

### Looks in colour

- Truecolour and 256 colours: failure words stand in Text.
- Truecolour and 256 colours: the failed mark stands in Failed Dot.
- Truecolour and 256 colours: a failed handed flag stands in Error Red.
- Truecolour and 256 colours: a stale handed flag stands in Warning Amber.
- 16 colours: each ink takes the nearest colour of the reader palette.

### Looks in mono and ASCII

- Mono: no colour draws and the failed mark still reads `×`.
- Mono: the done sign still reads `✓`.
- `--ascii`: the failed mark is `x`, the done sign is `+` and the separator is `-`.

## Keyboard and mouse

### Keyboard

- None. No key acts on this line by itself.

### Mouse

- None. No click acts on this line by itself.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `status_text` | `state: &State, look: &Look` | `String` | The status bar's own words: the failure line, or a run that just finished. |
| `without_speaker` | `parts: Vec<(String, Style)>, room: usize` | `Vec<(String, Style)>` | The parts with the `bots-ui:` speaker dropped while the line is wider than the room it has. |
| `bar_parts` | `state: &State, look: &Look, width: usize, overflow: Option<&str>` | `Vec<(String, Style)>` | What the status bar draws at its right end: the exit hint, a toast, the newest failure, the flag the header line had no room for or a run that just finished, and nothing at all otherwise, because the header line says how old the reads are and counts what waits. |
| `bar_text` | `state: &State, width: usize, look: &Look, overflow: Option<&str>` | `String` | The text the status bar's right end says at a text width: the exit hint, a toast, the failure line with the re-run command while the whole of it fits, the flag or a finished run. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `roles.mark_failed` | `failed_dot` | The mark for a run that failed. |
| `roles.status_failed` | `text` | The status line when the last reading failed. |
| `roles.status` | `text` | The status line. |
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
| `glyphs.failed` | `× / x` | A run that failed. |
| `roles.flag_failed` | `error` | The header's flag for a failed run. |
| `roles.flag_stale` | `stale` | The header's warning that the readings are stale. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Conversation](../../../pages/conversation/README.md)
- [Live view](../../../pages/live-view/README.md)

### Parts

- [Footer keys](../../organisms/footer-keys/README.md)

### Other files

- Attention tests file: `src/update/attention_tests.rs`
- Shared screens file: `src/screens/mod.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- `without_speaker` drops the speaker before the tail cuts.
- The cause then keeps the room the reader needs.
- `bar_parts` is the one entry the footer callers read.
