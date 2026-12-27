# Scroll marker

The line that counts what a scrolled page hides and names the way back.

![Scroll marker gallery](./scroll-marker.png)

| Fact | Value |
|---|---|
| Layer | Atom |
| Kind | Single part |
| Rust module | `scroll_marker` |
| Code | [`scroll_marker.rs`](../../../../src/components/scroll_marker.rs) |
| Follows | Own design |

## When to use it

### Use it for

- The top of a scrolled transcript window that hides lines above it.
- The foot of a window that hides newer messages below it.
- The last row of a window that cuts a turn or a question short.

### Use something else

- Draw no marker at an end the window already shows in full.
- For a whole turn use [Turn](../../molecules/turn/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Opening | Two blank cells and one arrow | No |
| Count | Lines or messages the window hides | Yes |
| Key words | The key or command that reaches what is hidden | Yes |
| Named line | The first line of the newest operator message above | Yes |

- The count and key words draw in Text.
- A named line draws in Faint after the count.
- A named line is cut to the row with the ellipsis sign.
- The named line is the first line only.
- The counted forms never wrap and never end mid-word. The named line is cut by cells with the cut mark.

## States

| State | What changes |
|---|---|
| `earlier` | Two blanks and the up arrow. It reads `3 lines above` with `PgUp` in Text |
| `newer whole` | Two blanks and the down arrow. It reads `3 newer` with `Jump to bottom` in Text |
| `newer short` | Two blanks and the down arrow. It reads `Jump to bottom` in Text with no count |
| `newer bare` | Two blanks and the down arrow alone |
| `below whole` | Two blanks and the down arrow. It reads `26 more lines` with `/transcript read all` in Text |
| `below bare` | Two blanks and the down arrow alone |
| `earlier named` | Count, `PgUp` and the newest operator line above in Faint when whole messages hide above |
| `below count alone` | The count stands alone with no command when a card on the page holds the keys |
| `below short command` | The count stands with `/transcript` only when the row is too narrow for the full command |
| `newer nothing below` | `Jump to bottom` with `End` and no count when the window cuts inside the newest message |
| `earlier lines short` | The count words stand with no `PgUp` when only part of the first message hides above at a narrow width |
| `earlier lines bare count` | The arrow and number stand alone when the row is narrower still |

<!-- component-pages:state-pictures:start -->
### Each state

**earlier**

![earlier](states/earlier.png)

**newer whole**

![newer whole](states/newer-whole.png)

**newer short**

![newer short](states/newer-short.png)

**newer bare**

![newer bare](states/newer-bare.png)

**below whole**

![below whole](states/below-whole.png)

**below bare**

![below bare](states/below-bare.png)

**earlier named**

![earlier named](states/earlier-named.png)

**below count alone**

![below count alone](states/below-count-alone.png)

**below short command**

![below short command](states/below-short-command.png)

**newer nothing below**

![newer nothing below](states/newer-nothing-below.png)

**earlier lines short**

![earlier lines short](states/earlier-lines-short.png)

**earlier lines bare count**

![earlier lines bare count](states/earlier-lines-bare-count.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Earlier form

- The earlier form counts display lines above the window. It reads `1 line above` for one line and `<n> lines above` for more lines.
- It names `PgUp` after the count. Where a whole operator message stands above, it may name its first line after the count.
- Where only part of the first message shows above it names no line.
- The lines-only form on a narrow row drops `PgUp` first. It then drops the count words apart from the number.
- It then shows the arrow alone.

### Newer form

- The fuller form counts newer messages below the window. It reads `1 newer message` for one message and `<n> newer messages` for more messages.
- It then names `Jump to bottom` and `End`.
- The next form reads `<n> newer` with `Jump to bottom`. The next form reads `Jump to bottom` with no count and no `End`.
- The last form is the arrow alone.
- With no message below it reads `Jump to bottom` with `End` where that fits.

### Below form

- The below form counts the lines hidden under a cut window. It reads `1 more line` for one line and `<n> more lines` for more lines.
- Where the command acts here the longest fitting form shows. That form carries `/transcript read all` first.
- It then carries `/transcript` and then `<n> more`.
- Under an open question it shows the count alone first. It then shows `<n> more` and then the arrow alone.

### Looks by terminal

- Truecolour and 256 colours draw the marker in Text at regular weight.
- At 16 colours the marker takes the terminal own text colour. A named line takes the dark grey palette word there.
- Mono draws no colour. Mono keeps the same arrows and the same words.
- The arrow direction carries the side in mono.
- With `--ascii` the up arrow sign is `^`. The down arrow sign is `v`.
- With `--ascii` the middle dot sign is `-`. A cut name ends in `...`.

## Keyboard and mouse

### Keyboard

- `PgUp` pages the transcript up by one page.
- `End` jumps to the bottom of the transcript at rest.
- While typing a draft `End` moves the caret to the end of its draft line.
- At the end of the draft `End` also jumps the transcript to the bottom.
- The `/transcript` command opens the whole transcript viewer.
- The below form names that command only where no open question holds the keys.

### Mouse

- A click on an earlier marker jumps to the top of the transcript.
- A click on a newer marker jumps to the bottom of the transcript.
- A click on a below marker has no jump of its own.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `newer_marker` | `n: usize, width: usize, look: &Look` | `String` | The marker for the messages below a scrolled window, shortened to the longest form that fits. |
| `earlier_line` | `lines: usize, width: usize, look: &Look` | `Line<'static>` | The chip counting the lines above the scrolled window, with the key that returns to them. |
| `earlier_line_naming` | `lines: usize, above: Option<&str>, width: usize, look: &Look` | `Line<'static>` | The earlier chip naming the newest operator line above the window after the count, in the muted ink of a row's facts, so a scrolled reader knows which question the turns below answer. The line is clipped to the row and drawn on its first line only. |
| `earlier_lines_line` | `lines: usize, width: usize, look: &Look` | `Line<'static>` | The chip counting the lines above a scrolled window that holds no whole message above it, with the key that pages up to them, shortened to the longest form that fits. |
| `newer_line` | `n: usize, width: usize, look: &Look` | `Line<'static>` | The line naming the messages below the scrolled window, drawn from the marker itself. |
| `below_line` | `n: usize, width: usize, look: &Look, read_all: bool` | `Line<'static>` | The quiet line under a turn too tall for the window: how many of its lines are below and the command that reads the transcript whole, shortened to the longest form that fits. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `glyphs.arrow_down` | `↓ / v` | An arrow pointing down. |
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
| `glyphs.arrow_up` | `↑ / ^` | An arrow pointing up. |
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `roles.note` | `text` | A note beside the shell. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Conversation](../../../pages/conversation/README.md): `src/screens/bot_page.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- The earlier chip counts display lines rather than messages.
- One notch of scroll moves the window by one line.
- The count says how far the start still is for that reason.
