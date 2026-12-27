# Mapping

What each reference gave and where it lives in our code.

## In short

- The Claude Code theme named Orca gave the ink meanings of the dark sheet.
- Pi gave the box grounds and the diff line form.
- Claude Code gave the input form and the pane form.
- Our code adapts each gift to a terminal cell.

## Orca

| Gift | Where it lives in code |
|---|---|
| Near white text on the terminal ground | The `text` ink in [`sheet.rs`](../../src/style/sheet.rs) |
| One muted grey for secondary words | The `dim`, `faint` and `thought` inks |
| Pale yellow for what waits on you | The `needs_you` ink and its mark role |
| Light blue for work and prompt frames | The `working` and `accent` inks |
| Green for finished runs and added lines | The `done` and `added` inks |
| Red for failures and removed lines | The `error` and `failed_dot` inks |
| The band behind your own turn | The `band` ink and the turn band role |
| Code colours for words and strings | The `code`, `keyword` and `literal` inks |
| Diff row, gutter and word grounds | The `add_` and `del_` inks in the sheet |
| The picked row band | The selection surface in the sheet |

- 256 colour values take the nearest table entry to each ink.
- 16 colour words take the nearest word of the reader palette.
- No 16 colour word takes the cyan or magenta slot.
- The full match tables stand in [DESIGN.md](../DESIGN.md).

### Adapted for a terminal

- A band draws only at 256 colours and at truecolour.
- Reverse video stands in for a band at 16 colours.
- A keyword takes blue at 16 colours and never cyan.
- A box ground takes a darker table entry at 256 colours.
- Text on each ground must read at the set contrast.

## Pi

| Gift | Where it lives in code |
|---|---|
| Grey, green and red grounds for tool boxes | The `box_running`, `box_done` and `box_failed` inks |
| A diff line with sign then number | The live view rows in [`live.rs`](../../src/layout/live.rs) |
| Changed words inside one replaced line | The rule in [`changed_words.rs`](../../src/text/changed_words.rs) |
| A limit past which lines stay uncompared | The same text module |

- The box grounds take a dark green entry and a dark red entry at 256 colours.
- Inverted words mark a changed word in a replaced line.
- The notices file names the Pi commit and the Pi source files.

## Claude Code

| Gift | Where it lives in code |
|---|---|
| An input under one plain rule | The composer part in [`composer.rs`](../../src/components/composer.rs) |
| A pane with no box around it | The pane rule in [`rule.rs`](../../src/components/rule.rs) |
| A copy that joins wrapped lines back | The selection code in [`selection.rs`](../../src/selection.rs) |
| A copy that lands on release | The mouse code in [`update/mod.rs`](../../src/update/mod.rs) |

- Our composer adds a second rule on a conversation page.
- Our pane keeps its title on the top rule in a short frame.
- Our selection stays inside the body of the frame.
- Our copy keeps turn marks and fact lines out.

## Not known

- No repo file proves a measured copy of the Orca look.
- No repo file proves the source of the stale amber ink.
- No repo file proves the source of the surface pair inks.

## Related

- [Provenance](provenance.md)
- [Visual language](../guides/visual-language.md)
- [Design token tables](../DESIGN.md)
