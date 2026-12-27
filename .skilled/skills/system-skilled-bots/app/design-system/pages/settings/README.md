# Settings

The sheet that lists how the screen was started.

![Settings](./screenshots/settings.png)

| Fact | Value |
|---|---|
| Opens from | The `settings` entry in the command menu |
| Main code | [`health.rs`](../../../src/state/health.rs) |
| Drawing | [`health_page.rs`](../../../src/components/health_page.rs) |
| Keys | [`keys/health.rs`](../../../src/keys/health.rs) |

## What you can do

- Read each setting the screen runs with.
- Read the value that setting started with.
- Read the flag or variable that changes that setting.
- Scroll the settings when they pass the sheet.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Header | The brand, the counts and the warnings over the sheet | [Header](../../components/organisms/header/README.md) |
| Title | `Settings` on the first row | [Health page](../../components/organisms/health-page/README.md) |
| How to change | A note line under the title | [Health page](../../components/organisms/health-page/README.md) |
| Setting block | A setting name, its value and one line under it | [Health page](../../components/organisms/health-page/README.md) |
| Footer | The `SETTINGS` chip with the keys of the sheet | [Footer keys](../../components/organisms/footer-keys/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| Every width | The same sheet draws over the page. |
| A setting row is too long | The name, the value and the separator wrap as detail lines. |
| Rows go past the sheet | The last row counts the lines below in the longest form that fits. |

## States

| State | What shows | Picture |
|---|---|---|
| Main | Seven setting blocks stand under the note line. | [View](./screenshots/settings.png) |
| Narrow | A setting row too long for the sheet wraps as detail lines in place of one bold row. | [View](./screenshots/settings-narrow.png) |

## Rules

### The seven settings

| Setting | Value it can read | Changed by |
|---|---|---|
| `theme` | `dark` or `mono` | `--mono` or `NO_COLOR` draws without colour |
| `mouse` | `on` or `off` | `--no-mouse` leaves the mouse to the terminal |
| `notices` | `off`, `questions` or `questions and failed runs` | `--bell` or `--bell-failed` turns notices on |
| `motion` | `on` or `off` | `--no-motion` keeps the working mark still |
| `icons` | `on` or `off` | `--nerd-font` draws the Nerd Font icons |
| `glyphs` | `unicode` or `ascii` | `--ascii` draws plain stand-ins |
| `editor` | A command or `none` | `VISUAL` or `EDITOR` names the editor |

### When a setting changes

- No setting changes on this page.
- Nothing here is stored.
- A setting changes only when the screen starts again.
- The `editor` line names the keys that open the editor.
- The footer shows no `i` key on this sheet.

### Defaults at start

- The theme reads `dark` unless the start asked for mono.
- Glyphs draw as unicode by default.
- Icons stay off by default.
- Motion stays on by default.
- `BOTS_NO_MOTION=1` at start turns motion off.
- Notices stay off by default.

### Shape

- The note line says a setting is set at start.
- The note line says a restart with a flag changes it.
- A blank row stands over each setting block.
- The title stays in place. The rows scroll under it.

### Colours

- Setting names draw in bold Text.
- Flag lines draw in Text.
- The note line draws in Secondary.
- A wrapped setting row draws in regular Text.

## Keyboard and mouse

### Scroll

- `Up` and `Down` scroll one row.
- `PgUp` and `PgDn` scroll one page.
- `i` puts the first row back at the top.
- The footer does not name `i` on this sheet.

### Keys that leave the sheet

- `Esc` goes back.
- `Alt+E` closes the sheet.
- `Ctrl+C` closes the sheet.
- `Ctrl+P` closes the sheet. It opens the command menu.
- `Ctrl+N` or `Alt+N` opens the next waiting question where one waits.

### Mouse

- With the mouse on, the wheel scrolls one row.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
