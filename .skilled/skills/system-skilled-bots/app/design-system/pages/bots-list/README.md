# Bots list

Every bot stands once in one flat list, in the place of the input, with the transcript above it.

![Bots list](./screenshots/bots-list.png)

| Fact | Value |
|---|---|
| Opens from | `Alt+S` or `Tab` or `/bots` |
| Main code | [`bot_panel.rs`](../../../src/screens/bot_panel.rs) |
| Keys | [`keys/shell.rs`](../../../src/keys/shell.rs) |

## What you can do

- Show another bot from the list.
- Search the bots by typing.
- Read each bot's state, its news and its age on one row.
- Open a bot's page with `Enter` or with a click on the picked row.
- Reach a bot's actions behind `/`.
- Open the page of another repository where questions wait.
- Open the next question that waits with `Ctrl+N`.

## Layout

| Area | Holds | Built from |
|---|---|---|
| List | The flat rows between two rules in the place of the input | [Sidebar](../../components/organisms/sidebar/README.md) |
| Title row | `Bots (3)` with the waiting count at the right edge | [Sidebar](../../components/organisms/sidebar/README.md) |
| Hint row | The keys of the list | [Sidebar](../../components/organisms/sidebar/README.md) |
| Search line | The typed search under the hint row | [Sidebar](../../components/organisms/sidebar/README.md) |
| Bot row | Pick mark, state mark, name, status words, news and age | [Status mark](../../components/atoms/status-mark/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| Every width | The same list draws in the place of the input. |
| A narrow row | The hints give way whole, `↑↓ move` first, and the news is cut with `…` before the name. |

## States

| State | What shows | Picture |
|---|---|---|
| Main | One flat row per bot, the picked row on its band | [View](./screenshots/bots-list.png) |
| Elsewhere rows | Another repository with its waiting count after the bots that wait | [View](./screenshots/bots-list-elsewhere.png) |
| May need you | The questions read failed. The title counts `may need you` | [View](./screenshots/bots-list-may-need-you.png) |
| Narrow | The same list in a narrow window | [View](./screenshots/bots-list-narrow.png) |

## Rules

### Rows

- One flat row stands per bot, in attention order. The bots that wait come first, then a failed run not seen yet, then a run at work, then the rest.
- A row holds the pick mark `›`, the state mark and the name. The status words follow with the news after a `·`, and the age stands at the right edge.
- The pick mark draws in accent bold. A row that is not picked keeps its column blank.
- A narrow row cuts the news with `…` before it cuts the name.
- A name too long is cut in the middle. Both ends stay.
- A scrolled list shows `↑ <n> more` on its first row and `↓ <n> more` on its last.
- Rows for other repositories stand after the bots that wait, each with how many questions wait there. A typed search hides them.

### Search and actions

- Typing searches the rows. The search line stands under the hint row.
- `Esc` clears a typed search before it closes the list, and the hint row says so.
- The actions of a bot stand behind `/`.

### Opening and closing

- The list stands in the place of the input. The page above keeps its draft, caret, scroll and mode.
- `Enter` on a row opens that bot.
- A click puts the pick on a row and opens nothing. A click on the picked row opens it.
- Closing the list on the same bot brings its folded question back.
- While a question of the shown bot waits, its ask and the waiting line stand in the transcript above the list. The folded question draws no row there and comes back when the list closes.

## Keyboard and mouse

### Keyboard

- `Alt+S`: open or close the list.
- `Tab`: open the list or give the keys back to the page.
- `Up` and `Down`: move the pick between rows. They wrap at the ends.
- `Enter`: open the picked row.
- `/`: open the actions of the picked bot.
- `Esc`: close the list. While a search is typed the first `Esc` clears it.
- `Ctrl+N`: open the next question that waits, where one waits.

### Mouse

- A click on a row puts the pick on it and opens nothing.
- A click on the picked row opens that bot.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
