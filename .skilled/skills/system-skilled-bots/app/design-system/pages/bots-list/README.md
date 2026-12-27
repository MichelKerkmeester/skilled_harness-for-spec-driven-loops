# Bots list

Each bot stands once in the group of its most urgent state.

![Bots list](./screenshots/bots-list.png)

| Fact | Value |
|---|---|
| Opens from | `Alt+S` or `Tab` or `/bots` |
| Main code | [`bot_panel.rs`](../../../src/screens/bot_panel.rs) |
| Keys | [`keys/shell.rs`](../../../src/keys/shell.rs) |

## What you can do

- Show another bot in the list.
- Open the shown bot page.
- Scan every bot by the group of its most urgent state.
- Read the question a waiting bot asks under its name.
- Show only bots that need you, bots with an answered question or bots answered today.
- Fold or open a quiet group.
- Open the page of another repository where questions wait.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Panel | The list over the lower page between two rules | [Sidebar](../../components/organisms/sidebar/README.md) |
| Title row | `Bots` with a count, the filter word while a filter is on and the waiting count at the right | [Sidebar](../../components/organisms/sidebar/README.md) |
| Group heading | One heading with its count over each group | [Group heading](../../components/molecules/group-heading/README.md) |
| Bot row | Pick mark, state mark, name, status words and age | [Status mark](../../components/atoms/status-mark/README.md) |
| Keys row | `↑↓ move · Enter open · Esc close`, or `Esc Clear filter` while a filter is on | [Sidebar](../../components/organisms/sidebar/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| Where the page keeps at least 3 rows | The panel stands over the lower page as tall as its content |
| Where the page would keep under 3 rows | The list takes the whole terminal without rules |
| On a screen that is no conversation | The list takes the whole terminal without rules |

## States

| State | What shows | Picture |
|---|---|---|
| Main | Bots in groups over the page | [View](./screenshots/bots-list.png) |
| Elsewhere rows | Another repository stands under Elsewhere with its question count | [View](./screenshots/bots-list-elsewhere.png) |
| Filtered | Only bots that need you stand. The title shows the filter and the hidden count | [View](./screenshots/bots-list-filtered.png) |
| Filtered empty | No bot passes the filter. One note line stands in place of the groups | [View](./screenshots/bots-list-filtered-empty.png) |
| Folded group | A quiet group shows only its folded heading and count | [View](./screenshots/bots-list-folded.png) |
| May need you | The questions read failed. The heading reads May need you | [View](./screenshots/bots-list-may-need-you.png) |
| Narrow | The same list in a narrow window | [View](./screenshots/bots-list-narrow.png) |

## Rules

### Groups

- Needs you, Elsewhere, Failed and Working always stand open.
- Scheduled, Done and Idle stand open unless you folded them.
- A quiet group also stands open while a filter is on. A quiet group with the shown bot in it also stands open.
- A folded quiet group shows a `▸` heading with its count.
- While the first read of the questions failed the heading reads `May need you`.
- Elsewhere rows stand only while no filter is on.
- While a filter is on the title row shows its word and the hidden count. It shows `stale` while the board read failed.

### Rows

- One main row stands per bot.
- A waiting question wraps whole under its bot name.
- Where no question text was read the row says `Open question, text not read`.
- News wraps under the bot where it does not fit the main row.
- A bot that may act unasked shows `NO QUESTIONS` in bold between the name and the status words.
- A name too long is cut in the middle. Both ends stay.
- A scrolled list shows `↑ <n> more` on its first row where bots stand above. It shows `↓ <n> more` on its last row where bots stand below.

### Opening and closing

- The list opens over the page. The page under it keeps its draft and scroll place.
- `Enter` on a bot shows that bot.
- Closing the list with `Alt+S` or `Esc` on the same bot brings its folded question back.
- `Tab` closes the list without bringing the folded question back.

## Keyboard and mouse

### Keyboard

- `Alt+S`: open or close the list.
- `Tab`: open the list or give the keys back to the page.
- `Up` and `Down`: move between bots. They wrap at the ends.
- `Enter`: open the bot row.
- `Esc`: close the list. While a filter is on the first `Esc` clears it.
- `Esc` at rest on the page: give the keys to the list.

### Mouse

- A click on a bot row shows that bot and closes the list.
- A click on a quiet heading folds or opens its group.
- A click on another repository row opens its page.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
