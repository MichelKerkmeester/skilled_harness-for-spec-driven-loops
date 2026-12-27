# Controls

Which part fits a need and how keys and the pointer act on it.

## In short

- Let the key table bind each key in its own context.
- Let the picked row or the focus role show where the keys act.
- Ask before a menu verb runs a real command.
- Give the terminal its selection back past a captured mouse.
- Pick a part from the table below and link its page.

## Focus and picking

| Need | Part to pick |
|---|---|
| One sign for how a run stands | [Status mark](../components/atoms/status-mark/README.md) |
| The row the keys act on | [Selection mark](../components/atoms/selection-mark/README.md) |
| A plain rule with a title on it | [Rule](../components/atoms/rule/README.md) |
| A button face at rest or lit | [Button look](../components/atoms/button-look/README.md) |
| A heading over a group of rows | [Group heading](../components/molecules/group-heading/README.md) |
| One row of a run with its facts | [Step row](../components/molecules/step-row/README.md) |
| One turn of the talk | [Turn](../components/molecules/turn/README.md) |
| The words a bot sends | [Composer](../components/organisms/composer/README.md) |

### The picked row

- The picked row keeps its own ink and gains bold.
- Its band draws only where a fill can draw.
- Reverse video stands in at 16 colours and in mono.

### Focus

- A pane title in the text ink and bold holds the keys.
- A pane title in the quiet ink does not hold the keys.
- `Tab` moves the keys between the bots panel and the page.
- `Esc` goes back one step at a time.
- No part spells a colour or a weight of its own.

## Keys in each place

### Open and move

- The bots panel opens over the page with `Tab`, `Alt+S` or `/bots`.
- `Ctrl+P` opens the command menu in most places.
- `/` opens the command menu from the panel.
- `/` opens the command menu from the page while the draft is empty.
- `?` opens the key help from the panel.
- `?` opens the key help from the page while the draft is empty.
### Next question and steps

- `Ctrl+N` or `Alt+N` opens the next waiting question.
- `Ctrl+T` opens the live view of the run at work.

### Redraw and suspend

- `Ctrl+L` repaints the whole screen.
- `Ctrl+Z` suspends the screen to the shell.

### On the page and in the box

- A letter on the page starts a message to the shown bot.
- `Enter` on the page puts the keys in the message box.
- Typing adds each printable character to the draft.
- `Enter` in the box sends the draft.
- `Esc` in the box leaves typing and keeps the draft.
- `Ctrl+J` adds a line feed to the draft.
- `Ctrl+F` searches the transcript from the page or the box.

### On a question

- Digits `1` to `9` choose the answer with that number.
- Arrow keys move the mark and choose nothing.
- A letter opens the line for your own words.
- `Enter` chooses first and sends on a second press.
- `Esc` goes back one step at a time.
- `Ctrl+]` folds the question away and brings it back.
- `Ctrl+O` opens or folds the text of the question.

## Menus and sheets

| Need | Part to pick |
|---|---|
| A list of commands with a filter | [Palette panel](../components/organisms/palette-panel/README.md) |
| A question before a verb runs | [Palette confirm](../components/molecules/palette-confirm/README.md) |
| Slash commands under the input | [Slash list](../components/organisms/slash-list/README.md) |
| Every key in sections | [Help panel](../components/organisms/help-panel/README.md) |
| Bots that need a look | [Health page](../components/organisms/health-page/README.md) |
| Standing permissions | [Permissions page](../components/organisms/permissions-page/README.md) |
| The keys of this place at the foot | [Footer keys](../components/organisms/footer-keys/README.md) |
| A docked panel under one rule | [Panel](../components/molecules/panel/README.md) |

### Menus

- Arrow keys move through a menu without running a row.
- Typed letters filter the menu rows.
- The chosen row wears the `→` mark in the slash list.
- A confirm line waits for a second `Enter`.
- `Esc` on a confirm line sends nothing.

### Sheets and panels

- A sheet covers the page and keeps the footer keys.
- A panel docks to the foot of the page under one rule.
- The pane above a panel keeps as many rows as fit.

## Mouse

### Wheel and clicks

- The screen captures the mouse by default.
- `--no-mouse` leaves the mouse to the terminal.
- The wheel scrolls the open panel or the transcript.
- The wheel takes no pointer cell.
- A click on a row or a button acts on release.
- A press on a button in the first 300 ms after the window gains focus arms no button.

### Drags and clicks that select

- A drag selects cells.
- The release copies the selected text.
- A double click selects a word, a path or a link.
- A triple click selects the whole line.

### Selection past the capture

- `Fn` drag selects past the capture in macOS Terminal.
- `Option` drag selects past the capture in iTerm2.
- `Shift` drag selects past the capture elsewhere.
- `Cmd` click opens a link on macOS.
- `Ctrl` click opens a link elsewhere.
- `Ctrl+Shift+C` copies the selection again.

## Related

- [Icons](icons.md)
- [Sizes and widths](sizes-and-widths.md)
- [Footer keys](../components/organisms/footer-keys/README.md)
- [Question card](../components/organisms/question-card/README.md)
