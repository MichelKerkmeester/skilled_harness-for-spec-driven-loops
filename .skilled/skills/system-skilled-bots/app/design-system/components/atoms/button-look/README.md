# Button look

The look that says a word on a line acts as a button now.

![Button look gallery](./button-look.png)

| Fact | Value |
|---|---|
| Layer | Atom |
| Kind | Single part |
| Rust module | `button_look` |
| Code | [`button_look.rs`](../../../../src/components/button_look.rs) |
| Follows | Own design |

## When to use it

### Use it for

- A live button word on a question card.
- A footer hint the pointer stands on.
- Take-back words the pointer stands on.

### Use something else

- For text that does nothing now use plain words with no look.
- For the row a key picked in a list use the picked row band. No button look draws there.
- For the keys of a footer row use [Key fit](../key-fit/README.md) to fit them first.

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Button cells | Cells the caller names on one line | No |
| Words in the cells | The words the line already carries | No |

- The part patches only the named cells.
- It changes no word and moves no column.
- The words keep the ink they already carry.
- A warning word inside the cells still reads as a warning.
- Where brackets must show, the first and last named cells are blanks. They become `[` and `]`.
- A cell with no width stays with the cell before it.

## States

| State | What changes |
|---|---|
| `rest` | A standing-out button takes the Button fill where a fill draws. It takes brackets where no fill draws |
| `under the pointer` | The Button Lit fill shows where a fill draws. An underline shows where no fill draws. Brackets also show at the ends there |
| `chosen` | The Button Lit fill shows where a fill draws. Brackets show at the ends where no fill draws |
| `pressed` | Reverse video lies over the under-the-pointer look while the pointer stays on the button |
| `a word under the pointer` | The Button Lit fill shows where a fill draws. An underline shows where no fill draws. No brackets show |
| `quiet word at rest` | A person sees plain words here while a resting answer or the Change button stands on a filled look |

<!-- component-pages:state-pictures:start -->
### Each state

**rest**

![rest](states/rest.png)

**under the pointer**

![under the pointer](states/under-the-pointer.png)

**chosen**

![chosen](states/chosen.png)

**pressed**

![pressed](states/pressed.png)

**a word under the pointer**

![a word under the pointer](states/a-word-under-the-pointer.png)

**quiet word at rest**

![quiet word at rest](states/quiet-word-at-rest.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Stand-out buttons

- A standing-out button shows at rest so a dialog key can be found without a pointer.
- A plain word leaves the stand-out mark off.
- A footer or take-back word lights only while the pointer stands on it.
- A chosen button that the pointer is not on gains no underline where no fill draws.

### Looks by terminal

- At truecolour and 256 colours a standing-out button at rest draws the Button fill. Under the pointer it draws the Button Lit fill.
- The Button Lit fill also draws for the chosen button at those tiers.
- At 16 colours no fill draws for either button ink.
- In mono no fill draws. No colour draws in mono either.
- With `--ascii` no fill draws.
- Where no fill draws a standing-out button takes brackets in its end blanks.
- Where no fill draws a button under the pointer takes an underline. A pressed button takes reverse video in every look.

## Keyboard and mouse

### Keyboard

- None. No key draws this look by itself.
- A key choice made by the holding row shows as the chosen look.

### Mouse

- The pointer on a live button gives the under-the-pointer look.
- A press on a button gives the pressed look while the pointer stays on it.
- A release on the same button runs the button.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `button_cells` | `look: &Look, line: Line<'static>, cells: Range<usize>, shows: Shows` | `Line<'static>` | Draws `cells` of a line as a button. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
No roles or glyphs or spacing values were found in the part file.
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Conversation](../../../pages/conversation/README.md): `src/screens/bot_page.rs`

### Parts

- [Footer keys](../../organisms/footer-keys/README.md)
- [Question card](../../organisms/question-card/README.md)
<!-- component-pages:where-used:end -->

## Notes for engineers

- A button that does nothing now draws as plain words.
- Nothing invites a dead click.
- The caller passes the cells and the `Shows` flags.
