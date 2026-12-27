# Icons

How to pick a sign for a state and what each tier draws in its place.

## In short

- Take every sign from the glyph table of the style sheet.
- Give each run state its own sign and its own stand-in.
- Keep the sign in one cell at every tier.
- Never draw an emoji or a private icon by hand.
- Link the [icon assets](../assets/icons/README.md) for the full list.

## Tiers

| Tier | What draws | When it draws |
|---|---|---|
| Unicode sign | The glyph of the sheet | A terminal that takes the sign |
| ASCII stand-in | The plain sign of the sheet | A frame drawn with `--ascii` |
| Nerd Font icon | The icon of the sheet entry | A frame drawn with `--nerd-font` |

- The Unicode sign is the first choice on a plain terminal.
- The stand-in is one ASCII character for most signs.
- The ellipsis and the fold marks keep three characters.
- A Nerd Font icon draws only where the sheet gives one.
- No frame draws an icon sign today.
- `--ascii` wins over `--nerd-font` in all cases.
- The font is never detected from the terminal.

## Pick a sign

### Run states

- Use the status mark for how a run stands.
- Use `?` in pale yellow for what waits on you.
- Use `◐` in light blue for a run at work.
- Use `✓` in green for a run that finished.
- Use `×` in red for a run that failed.

### Other marks

- Use the focus mark `❯` for the picked row or answer.
- Use `●` for a plain reply among the steps.
- Use `∴` for a thought and never for speech.

### Marks beside the table

- The thought mark stands beside the glyph table in the sheet.
- The words mark stands beside the glyph table in the sheet.
- Each of those marks has one ASCII stand-in beside it.
- The working line uses star frames of its own.
- A still working line keeps its first star frame.

## Rules for a sign

- Draw one cell for one sign and never two.
- Put a word beside the sign that says the same thing.
- Let the role of the state give the sign its colour.
- Let the row around the sign take keys and clicks.
- A sign alone is never the target of a click.
- Cut a line whole at a wide character and never split it.

## Related

- [Icon assets](../assets/icons/README.md)
- [Status mark](../components/atoms/status-mark/README.md)
- [Constraints](constraints.md)
- [Visual language](visual-language.md)
