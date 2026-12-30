# Settings

The list of the screen's display choices, in the place of the input, with the transcript above it.

![Settings](./screenshots/settings.png)

| Fact | Value |
|---|---|
| Opens from | The `settings` entry in the command menu |
| Main code | [`health.rs`](../../../src/state/health.rs) |
| Drawing | [`health_page.rs`](../../../src/components/health_page.rs) |
| Keys | [`keys/health.rs`](../../../src/keys/health.rs) |

## What you can do

- Read each setting and the value it runs with.
- Change a setting on the screen and see it act at once.
- Read what a start flag or a variable locks for this start.
- Search the settings by typing.

## Layout

| Area | Holds | Built from |
|---|---|---|
| List | The rows between two rules in the place of the input | [Health page](../../components/organisms/health-page/README.md) |
| Search line | The typed search above the rows | [Health page](../../components/organisms/health-page/README.md) |
| Setting row | The pick mark `→`, the name and the value in its column | [Health page](../../components/organisms/health-page/README.md) |
| Explain row | What the picked setting means, or what locks it | [Health page](../../components/organisms/health-page/README.md) |
| Hint row | `Type to search · Enter/Space to change · Esc to close` | [Health page](../../components/organisms/health-page/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| Every width | The same list draws in the place of the input. |
| Rows go past the list | The first and last rows count the rows above and below, as `↑ <n> more`. |

## States

| State | What shows | Picture |
|---|---|---|
| Main | Six setting rows stand under the search line, with the explain row under them | [View](./screenshots/settings.png) |
| Narrow | The same list in a narrow window | [View](./screenshots/settings-narrow.png) |

## Rules

### The six settings

| Setting | Value it can read | Changed by |
|---|---|---|
| `Theme` | `dark` or `mono` | `Enter` or `Space` turns it over |
| `Mouse` | `on` or `off` | `Enter` or `Space` turns it over |
| `Notices` | `off`, `questions` or `questions and failed runs` | `Enter` or `Space` steps through the three |
| `Motion` | `on` or `off` | `Enter` or `Space` turns it over |
| `Glyphs` | `unicode` or `ascii` | `Enter` or `Space` turns it over |
| `Editor` | A command or `none` | `VISUAL` or `EDITOR` before the screen starts. No key changes it here |

### When a setting changes

- A changed setting acts at once and is kept in `skilled-bots/ui.json` under the config folder.
- A start flag wins over the kept file, and `NO_COLOR` and `BOTS_NO_MOTION` win too.
- A locked row changes no key. Its explain row names what locks it, as `NO_COLOR wins this start`.
- The explain row names the picked setting otherwise, as `Colours of the screen: dark or mono`.
- A search that matches no row says `Nothing matches <words>.`.

### Shape

- The picked row opens on `→` in accent, its name in accent and its value in the quiet ink.
- A search line stands over the rows, and typing narrows the list by name.
- `Esc` clears a typed search before it closes the list, and the hint row says so.

## Keyboard and mouse

### Keys

- `Up` and `Down`: move the pick one row.
- `Enter` or `Space`: change the picked setting.
- Letters: type into the search. `Backspace` deletes the last character.
- `Esc`: clear the search, else close the list.

### Mouse

- With the mouse on, the wheel scrolls one row.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
