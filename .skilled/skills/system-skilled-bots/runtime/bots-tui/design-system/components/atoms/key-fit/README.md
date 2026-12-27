# Key fit

The rule that fits footer keys into the width a row has.

![Key fit gallery](../../organisms/footer-keys/footer-keys.png)

| Fact | Value |
|---|---|
| Layer | Atom |
| Kind | Single part |
| Rust module | `key_fit` |
| Code | [`key_fit.rs`](../../../../src/components/key_fit.rs) |
| Follows | Own design |

## When to use it

### Use it for

- A footer row of hints that must fit a given width.
- Hints given in long words in order of need.

### Use something else

- For the full footer bar use [Footer keys](../../organisms/footer-keys/README.md).
- Do not shorten hints in a screen's own way. Use this rule on that screen.

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Chip | The chip word from the screen that uses the rule | Yes |
| Hints | The hints that stand after fitting | Yes |
| Gap | Blank cells between the chip and the hints | Yes |

- This part draws nothing by itself.
- Row text has one blank cell at the left.
- The gap is four cells from 40 columns on.
- The gap is two cells below 40 columns.
- A footer with no key is its chip alone.

## States

- This part draws nothing by itself.
- It has no states of its own in `components.json`.
- Its picture is the picture of [Footer keys](../../organisms/footer-keys/README.md).
- That picture shows the fitting on a shortened footer row.

## Behaviour

### What gives way first

- When all parts fit, hints keep their longest forms. Below 28 columns `Enter Send Yes` and `Enter Send No` start in short forms.
- When the row is too wide Move and Scroll arrow hints go first.
- The hints that remain then take their shortest forms.
- The first shown hint keeps a word in its shortest form at this stage.
- The shown `Esc` hint keeps a word in its shortest form at this stage.
- Other hints take their shortest form at this stage.

### Short forms

- `Ctrl+N Next question` can become `Ctrl+N Next`.
- `Ctrl+O Open all` can become `Ctrl+O Open` and `Ctrl+O Fold all` can become `Ctrl+O Fold`.
- `Enter Read on` can become `Enter Read`.
- `i Show ids` can become `i Ids` and `i Run detail` can become `i Detail`.
- `Enter Send your words` can become `Enter Send words` and `Enter Use your words` can become `Enter Use words`. `Enter Send Yes again` can become `Enter Yes again` and `Enter Send No again` can become `Enter No again`.
- Below 28 columns `Enter Send Yes` and `Enter Send Yes again` start as `Enter Yes`. Below 28 columns `Enter Send No` and `Enter Send No again` start as `Enter No`.
- A `Ctrl` hint apart from `Ctrl+C Leave` can fall back to the key alone. `Enter Send Yes for <time>` can become `Enter Yes for <time>`.

### Dropping hints

- A `1 Yes` hint with a following `3 No` hint is one unit.
- Every other hint is a unit on its own.
- Units drop from the end while the row is too wide.
- The first unit stays while it can. The unit with `Esc` stays while it can.
- The chip goes when a dropped unit holds a yes or no answer. It also goes when the hints still do not fit with it.
- Dropped units come back while they fit without the chip.
- Shown hints regain longer forms one hint at a time from the first shown hint. Esc loses its word only at the last stage.

### Looks by terminal

- Truecolour and 256 colours change nothing here.
- At 16 colours nothing changes here.
- Mono changes nothing and the hint words stay the same.
- With `--ascii` the arrow signs read as one-cell stand-ins.
- Each such sign is one cell wide so fitting does not change.

## Keyboard and mouse

### Keyboard

- None. This rule draws no cells for a key to hit.

### Mouse

- None. This rule draws no cells for a click to hit.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `text` | `&self` | `String` | The row as plain text, with its left margin. |
| `fit_keys` | `chip: &str, keys: &[&str], width: usize` | `Fitted` | Fit `keys` beside `chip` into `width` cells. The keys come in their long words, the one that is needed most first. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
No roles or glyphs or spacing values were found in the part file.
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Parts

- [Footer keys](../../organisms/footer-keys/README.md)
<!-- component-pages:where-used:end -->

## Notes for engineers

- Never shorten or drop hints in a screen's own way.
- One rule fits all footers alike.
- Include the `Esc` hint when the way out has to stay.
