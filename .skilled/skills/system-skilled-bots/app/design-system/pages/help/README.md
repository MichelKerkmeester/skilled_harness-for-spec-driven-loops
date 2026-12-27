# Help

Every key of the place you opened it from in one list.

![Help](./screenshots/help.png)

| Fact | Value |
|---|---|
| Opens from | `?` or the `help` entry in the command menu |
| Main code | [`palette.rs`](../../../src/layout/palette.rs) |
| Keys | [`keys/shell.rs`](../../../src/keys/shell.rs) |

## What you can do

- Read the nine keys you need first under `Help`.
- Read every key of the place that opened the panel.
- Scroll the list by one row or by a page.
- Close the panel and open the command menu with `Ctrl+P`.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Header line | The `BOTS` line of the framed screen | [Header](../../components/organisms/header/README.md) |
| Panel rule | One rule at the top of the panel | [Panel](../../components/molecules/panel/README.md) |
| Key list | Sections of keys with their descriptions | [Help panel](../../components/organisms/help-panel/README.md) |
| Composer | The message box under the panel on the page | [Composer](../../components/organisms/composer/README.md) |
| Footer keys | The `HELP` chip with Scroll and Back | [Footer keys](../../components/organisms/footer-keys/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| From 46 columns | A basic key stands beside its words |
| Below 46 columns | A basic key stands above its words |
| Where under 16 columns stay for the words | The words stand under the key |

## States

| State | What shows | Picture |
|---|---|---|
| Main | The keys on the chat in a wide window | [View](./screenshots/help.png) |
| More below | A narrow window with a count of rows below | [View](./screenshots/help-more-below.png) |
| On activity | The keys on the activity place in a wide window | [View](./screenshots/help-on-activity.png) |
| Docked on a short body | On a short chat window the panel stands above the input and leaves it its rows. | [View](./screenshots/help-docked-short.png) |
| Answering group | Scrolled to the keys for answering a card, shown while a question waits and no card is open. | [View](./screenshots/help-answering-group.png) |
| Mouse group | Scrolled to the mouse keys, shown while the mouse is captured. | [View](./screenshots/help-mouse-group.png) |

## Rules

### Order of groups

- The basics stand first ahead of the whole list.
- The group of the place that opened the panel stands next under `All keys here`.
- A zone that does not hold the keys gets a group of its own.
- The typing group stands where the message box does not hold the keys.
- The answering group stands while a question waits and no card holds the keys.
- Later groups leave out `Ctrl+D`, `Ctrl+L` and `Ctrl+Z`.
- The Mouse group stands only while the mouse is captured.

### Shape

- One blank row stands between two sections.
- A long description wraps under its description column.
- The count of rows below takes the longest form that fits. It can shrink to the down sign alone.
- A panel with one row shows no count.

## Keyboard and mouse

### Keyboard

- `Up` and `Down`: scroll by one row.
- `PgUp` and `PgDn`: scroll by one page.
- `Esc`: close the panel.
- `?`: close the panel while it is open.
- `Ctrl+P`: close the panel and open the command menu.
- `Ctrl+C`: close the panel as well.
- `Ctrl+N`: open the next waiting question where one waits.

### Mouse

- The wheel scrolls the list by one row.
- Clicks inside the panel do nothing.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
