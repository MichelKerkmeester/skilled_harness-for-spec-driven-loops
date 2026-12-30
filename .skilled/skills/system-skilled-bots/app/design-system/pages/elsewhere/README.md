# Elsewhere

The page that says where to answer a question in another repository.

![Elsewhere](./screenshots/elsewhere.png)

| Fact | Value |
|---|---|
| Opens from | Its repository row in the bots list, with `Enter` or a click on the picked row |
| Main code | [`permissions.rs`](../../../src/state/permissions.rs) |
| Drawing | [`elsewhere_page.rs`](../../../src/components/elsewhere_page.rs) |
| Keys | [`keys/permissions.rs`](../../../src/keys/permissions.rs) |

## What you can do

- Read how many questions wait in that repository.
- Read the folder to answer in where it is known.
- Copy the commands where copy text stands.
- Go back to the bots list.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Header | The brand and the count of questions that wait in other repositories | [Header](../../components/organisms/header/README.md) |
| Title | A bold line with the waiting count | [Elsewhere page](../../components/organisms/elsewhere-page/README.md) |
| Direction | Direction text in Secondary under a blank row | [Elsewhere page](../../components/organisms/elsewhere-page/README.md) |
| Folder line | A `cd` command where the folder is known | [Elsewhere page](../../components/organisms/elsewhere-page/README.md) |
| Open command | The command that opens the app in that repository: `node .skilled/bin/bots.cjs ui` | [Elsewhere page](../../components/organisms/elsewhere-page/README.md) |
| Footer | The `READ` chip with the keys of the page | [Footer keys](../../components/organisms/footer-keys/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| Under 60 columns | The header count of waits in other repositories drops. |
| Long title or direction | The line wraps at the page width. |
| Long folder or command | The line wraps at the page width. |
| A home folder matches | The path draws with `~` in place of the home folder. |

## States

| State | What shows | Picture |
|---|---|---|
| `waiting` | The title names the count. Direction and the open command follow. A folder line follows where the folder is known. | [View](./screenshots/elsewhere.png) |
| No longer waiting | One bold line says no question waits there any more. | [View](./screenshots/elsewhere-no-longer-waiting.png) |
| Folder unknown | No folder line stands. The direction ends in its own folder. | [View](./screenshots/elsewhere-folder-unknown.png) |

## Rules

### Where the answer stands

- This copy of the app cannot answer that question.
- The count comes from the status rows the screen holds.
- The folder comes from the status rows the screen holds.
- A failed newest read keeps the old count and the old folder. The page adds no stale note.
- In the bots list, one repository row shows its name and the count of its waiting questions.

### Folder

- A known folder is an absolute path with no control characters.
- A non-absolute path counts as unknown.
- An absolute path with a control character counts as unsafe.
- A known folder gets a `cd` line.
- An unknown folder gets no `cd` line.
- An unsafe folder gets no `cd` line.
- With no known folder, the direction line ends `in its own folder:`

### Copy

- Copy text holds the `cd` line plus the open command where the folder is known.
- The copied `cd` path is the full path in single quotes.
- A quote in the copied path is escaped.
- The drawn `cd` path can use `~` for the home folder.
- Copy text holds only the open command where the folder is unknown.
- No copy text stands where the folder is unsafe.
- The footer hides `c` where copy text does not stand.

### Colours and signs

- The title draws in bold Text.
- The direction line draws in Secondary.
- Folder and command lines draw in Text.
- No fill draws behind the lines.

## Keyboard and mouse

### Keyboard

- `c` copies the commands where copy text stands.
- `Esc` goes to the bots list.
- `Ctrl+C` goes back.
- `Ctrl+P` closes the page. It opens the command menu.
- `Ctrl+N` or `Alt+N` opens the next waiting question where one waits.

### Mouse

- The wheel moves nothing on this page.
- A click on the page lines picks nothing.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
