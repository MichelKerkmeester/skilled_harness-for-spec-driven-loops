# Command menu

The commands for this place in one short list you filter by typing.

![Command menu](./screenshots/command-menu.png)

| Fact | Value |
|---|---|
| Opens from | `/` from an empty draft or `Ctrl+P` |
| Main code | [`palette.rs`](../../../src/layout/palette.rs) |
| Keys | [`keys/shell.rs`](../../../src/keys/shell.rs) |

## What you can do

- Run a command of the place where the menu opened.
- Type to narrow the list to matching commands.
- Read what each command does beside its name.
- Open another named conversation of the shown bot.
- Open the steps or detail of an older run from its entry.
- Confirm a verb with a second `Enter`.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Slash list | Matching commands under the input on a conversation | [Slash list](../../components/organisms/slash-list/README.md) |
| Docked panel | The menu at the foot of the pane on framed screens | [Palette panel](../../components/organisms/palette-panel/README.md) |
| Confirm rows | The second ask under the entries on the docked panel, in the place of the entries in the slash list | [Palette confirm](../../components/molecules/palette-confirm/README.md) |
| Footer keys | The keys of the menu where a key line draws | [Footer keys](../../components/organisms/footer-keys/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| From 40 columns on a conversation | The slash list starts three columns in |
| Below 40 columns on a conversation | The slash list starts in the first column |

## States

| State | What shows | Picture |
|---|---|---|
| Main | The unfiltered list under the input | [View](./screenshots/command-menu.png) |
| Armed entry | The chosen entry stands banded. The last row names its command | [View](./screenshots/command-menu-armed.png) |
| Conversations | The entries name the shown bot and its named conversations | [View](./screenshots/command-menu-conversations.png) |
| Filtered | The list narrowed to the typed letters | [View](./screenshots/command-menu-filtered.png) |
| No match | Nothing matches the typed filter | [View](./screenshots/command-menu-no-match.png) |
| Confirm | A verb waits for a second `Enter` | [View](./screenshots/command-menu-confirm.png) |
| Too short | The panel says to make the window taller in place of the confirm line | [View](./screenshots/command-menu-too-short.png) |

## Rules

### Filtering

- Names with a word that starts with the typed letters stand first.
- Matched letters are bold in the name.
- A long list can end on a count row such as `(1/38)`.
- The list under the input draws at most five entries. It stands only while the window leaves it a row.
- Steps entries for older runs stand only while the typed letters open `steps`.
- Where no match starts a word nothing is armed.
- An arrow arms the first row there. `Enter` runs nothing before it.

### Confirm

- On the docked panel a verb waits on a confirm line under the entries. In the slash list the confirm text stands in the place of the entries.
- A second `Enter` sends it where the confirm line stands whole.
- The pass for a question read to its end waits on a confirm line too. A question not read to its end opens its card instead.
- `Esc` steps back to the list. Typing does not reach the filter while it stands.
- `y` does nothing on the confirm line.
- On the docked panel where a confirm line cannot stand whole the menu reads `Make the window taller.`

### Chosen entry

- Where a row is armed the chosen entry wears a `→` mark in front of its name.
- On the docked panel the last row names the real command of a chosen verb or run entry.

## Keyboard and mouse

### Keyboard

- Typing letters narrows the filter. `Backspace` deletes the last filter character.
- `Up` and `Down`: select the entry above or below. They stop at the ends.
- `Enter`: run the chosen entry where one is armed.
- In confirm `Enter` sends where the line stands whole. `Esc` steps back to the list there.
- `Esc`: close the menu outside confirm rows.
- `Ctrl+C`: close the menu as well.

### Mouse

- A click on an entry chooses it and runs it while no confirm line stands.
- On the docked panel a click outside closes the menu while no confirm line stands.
- The wheel arms the first entry or moves the chosen entry by one row while no confirm line stands.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
