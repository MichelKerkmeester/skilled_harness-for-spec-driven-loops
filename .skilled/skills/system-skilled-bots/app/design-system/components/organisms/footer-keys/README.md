# Footer keys

The foot rows that name the keys and the place on screen.

![Footer keys gallery](./footer-keys.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Kind | Single part |
| Rust module | `footer_keys` |
| Code | [`footer_keys.rs`](../../../../src/components/footer_keys.rs) |
| Follows | Own design |

## When to use it

### Use it for

- The foot of a framed screen for the keys of the place on screen.
- The most needed key first on that row.

### Use something else

- For fitting hints on a narrow row use [Key fit](../../atoms/key-fit/README.md).
- For every key in one list use [Help panel](../help-panel/README.md).
- For status words at the right end use [Status line](../../molecules/status-line/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Blank cell | One blank cell at the start of the key row | No |
| Chip | Mode word between two blanks where the row keeps one | Yes |
| Hints | Keys for the current place in order of need | Yes |
| Status words | Status words at the right end where they fit beside the keys | Yes |
| Place line | Folder, branch and shown bot on a conversation | Yes |
| Run line | Last run values at the left and the model at the right | Yes |

- The chip word stands between two blanks where a chip shows.
- Hints show only while their key still does that job there.
- Status room is reserved before the keys take the rest of the row.
- On a conversation the foot is usually two quiet rows.

## Sizes

- From 40 columns four cells part a chip and its hints.
- Below 40 columns two cells part a chip and its hints.
- A hint may shorten to its short form below that width.
- A hint drops whole rather than cutting its words.
- Below 28 columns `Enter Send Yes` reads `Enter Yes` and `Enter Send No` reads `Enter No`.

## States

| State | What changes |
|---|---|
| `page` | `READ` chip with `Enter Type`, `Esc Bots`, `↑↓ Scroll` and `/ Commands` |
| `card` | `ANSWER` chip with `3 No`, `Esc Later`, `Ctrl+T Steps`, `Tab Bots` and `Ctrl+] Fold` |
| `panel` | `BOTS` chip with `Enter Open`, `↑↓ Move`, `Tab Page` and `? Help` |
| `typing` | `WRITE` chip with `Enter Send`, `Esc Read`, `Tab Bots` and `/ Commands` |
| `answer panel` | `ANSWER` chip with the same hints as `card` in the picture |
| `palette` | `MENU` chip with `Enter Run`, `↑↓ Move` and `Esc Back` |
| `help` | `HELP` chip with `↑↓ Scroll` and `Esc Back` |
| `shortened` | At 30 columns the `READ` chip stays. Only `Enter Type` and `Esc Bots` remain |
| `conversation` | Two quiet rows name folder and branch and bot then run values and model |
| `warning` | A failed read stands in place of the folder and bot words |
| `waiting cue` | A yellow cue at the right edge names a bot that waits |
| `health` | `HEALTH` chip with scroll and ids and close hints |
| `live` | `LIVE` chip with open and move and back and stop hints |
| `stop asking` | `READ` chip with Enter Stop and Esc Keep and Ctrl+C Leave hints |
| `no chip` | At 24 columns no chip stands and Enter Type and Esc Bots remain |
| `bare Esc` | At 24 columns Esc stands alone with no word beside it |
| `shortened words` | At 60 columns the chip stays and two hints take short forms |

<!-- component-pages:state-pictures:start -->
### Each state

**page**

![page](states/page.png)

**card**

![card](states/card.png)

**panel**

![panel](states/panel.png)

**typing**

![typing](states/typing.png)

**answer panel**

![answer panel](states/answer-panel.png)

**palette**

![palette](states/palette.png)

**help**

![help](states/help.png)

**shortened**

![shortened](states/shortened.png)

**conversation**

![conversation](states/conversation.png)

**warning**

![warning](states/warning.png)

**waiting cue**

![waiting cue](states/waiting-cue.png)

**health**

![health](states/health.png)

**live**

![live](states/live.png)

**stop asking**

![stop asking](states/stop-asking.png)

**no chip**

![no chip](states/no-chip.png)

**bare Esc**

![bare Esc](states/bare-esc.png)

**shortened words**

![shortened words](states/shortened-words.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Key row on framed screens

- The first key stays on the row.
- `Esc` stays with its word where room allows.
- The chip goes where the first key and `Esc` need its room.
- The `bots-ui:` prefix drops before a status cause is cut beside the first key.
- An exit hint stands alone on the row where it cannot fit beside the keys.
- Arrow hints name keys in arrow form where no single key stands behind them.
- A choice range such as `1-3 Choose` names its keys in range form.

### Conversation rows

- The first row shows the folder name where the folder is known.
- The branch stands in parentheses after the folder where the branch is known. It stands alone with no parentheses where no folder is known.
- The shown bot follows a separator dot after the folder words.
- A warning takes the place of the folder and the bot while it stands.
- Status words take the whole first row while they stand.
- The waiting cue stands at the right end of the first row.
- The long cue names the first waiting bot with a count of the rest.
- The short cue counts the waiting bots where names have no room.

### Conversation warnings and values

- A header warning stands first among the warnings on that row.
- `Questions not read` stands next where the first read of the questions failed.
- Words for a source this page could not read stand after that.
- The read age stands last from 60 seconds.
- No cue shows while the bots list is open over the page.
- The second row shows token counts and cost where the app knows them.
- The model stands at the right where the app knows it for that run.
- The model gives way whole rather than being cut where the values fill the row.

### Looks by terminal

- Truecolour and 256 colours draw other chips bold in Text on Message Band.
- The `ANSWER` chip is bold in Text on Question Band.
- The first key is bold in Text. Other keys are regular in Text.
- Words after a key draw in Secondary.
- A hint under the pointer takes the Button Lit fill at those tiers.
- Conversation rows are regular in Faint apart from warning words. The cue and status words keep their own inks.
- The waiting cue draws in Attention Yellow. A failed warning draws in Error Red.
- A stale warning draws in Warning Amber. The read age draws in Faint.

### Looks at small tiers

- At 16 colours the chip has no fill and draws bold in Text in reverse video.
- The waiting cue is bold in Attention Yellow at 16 colours.
- A hint under the pointer is underlined at 16 colours. A press reverses it.
- Mono draws no colour and the chip has no fill. The chip keeps bold reverse video.
- The first key keeps bold weight in mono. The waiting cue keeps bold weight.
- A hint under the pointer is underlined in mono. A press reverses it.
- `--ascii` keeps the chip bold in reverse video with no fill.
- Arrow hints read `^v Move` and `^v Scroll`. The until hint reads `<> Until`.

### ASCII on conversation rows

- Token arrows read `^` and `v`. The separator dot reads `-`.
- Cut text on the conversation rows ends in `...`.

## Keyboard and mouse

### Keyboard

- No key acts on the row itself.
- Keys named in the hints act on the screen around the row.

### Mouse

- With mouse capture a left click on a hint presses the key it names while that bar holds the keys.
- The pointer lights a hint that has a key behind it.
- A press reverses the words of that hint.
- Arrow hints have no single key behind them. This row gives them no press.
- A choice range hint has no single key behind it either.
- The chip and the status words have no press.
- The two conversation rows have no press.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `labels` | `state: &State, line: FooterLine` | `Vec<&'static str>` | The labels one footer line draws, in table order so the shell's keys lead the list keys. |
| `key_line` | `state: &State, line: FooterLine, width: usize` | `String` | One footer line, holding the whole labels that fit, kept by priority and drawn in the line's order. |
| `run_hint` | `state: &State, look: &Look, width: usize` | `Line<'static>` | The hint row of a run's page: each key with its words, clickable as the status bar's are. |
| `bar_line` | `state: &State, width: usize` | `String` | Plain footer text inside the margins: `width` is the row without its left margin. |
| `footer_buttons` | `state: &State` | `Vec<(Button, Rect)>` | The hints a click can press, with their cells. |
| `key_at` | `state: &State, column: u16, row: u16` | `Option<crate::keys::Key>` | The key a click on the status bar names, when the cell holds a key whose words act the same way in every row that draws them. |
| `draw` | `frame: &mut Frame, area: Rect, state: &State, look: &Look, status: &[(String, Style)]` | - | Draws the status bar: the mode chip, then the mode's keys, then the status line at the right end while it still fits beside them. |
| `page_footer` | `state: &State, look: &Look, width: usize` | `Vec<Line<'static>>` | The two quiet lines at the foot of a conversation page, drawn as the last rows of the composer's lines so the page has no other bottom part. |
| `run_footer` | `state: &State, look: &Look, width: usize` | `Vec<Line<'static>>` | The same two rows under a run's page, for the bot that ran and the run itself: its own tokens and cost, and the model where the steps held are this run's, from the live store while it names the run and else from the run's kept store. |
| `compact_tokens` | `tokens: u64` | `String` | A token count in the quiet short form: plain under a thousand, then thousands and millions. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
<details>
<summary><b>All 15 tokens</b></summary>

| Name | Value | Meaning |
|---|---|---|
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
| `roles.hint` | `dim, dim at 16 colours and in mono` | A hint under a list or a prompt. |
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `roles.footer_mode_review` | `text, bold` | The mode chip while a question card holds the keys, on the question band. |
| `roles.footer_mode` | `text, bold` | The mode chip the footer opens with, on the band the operator's own turns stand on. |
| `roles.footer_mode_flat` | `text, bold, reversed` | The mode chip where no band can draw, which takes reverse video instead. |
| `roles.footer_key_primary` | `text, bold` | The footer's primary key, the first key the mode draws, in bold primary ink. |
| `roles.footer_key_plain` | `text` | Regular weight keeps the other keys distinct from the first action. |
| `roles.footer_key_secondary` | `dim` | Secondary ink keeps labels quieter than their keys. |
| `glyphs.arrow_up` | `↑ / ^` | An arrow pointing up. |
| `glyphs.arrow_down` | `↓ / v` | An arrow pointing down. |
| `roles.flag_failed` | `error` | The header's flag for a failed run. |
| `roles.flag_stale` | `stale` | The header's warning that the readings are stale. |
| `roles.footer` | - | The footer key line. |
| `roles.mark_needs_you` | `needs_you, bold at 16 colours and in mono` | The mark for a run waiting for an answer. |

</details>
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Command menu](../../../pages/command-menu/README.md)
- [Conversation](../../../pages/conversation/README.md)
- [Elsewhere](../../../pages/elsewhere/README.md)
- [Health](../../../pages/health/README.md)
- [Help](../../../pages/help/README.md)
- [Live view](../../../pages/live-view/README.md)
- [Permissions](../../../pages/permissions/README.md)
- [Question](../../../pages/question/README.md)
- [Run detail](../../../pages/run-detail/README.md)
- [Settings](../../../pages/settings/README.md)

### Parts

- [Composer](../composer/README.md)
- [Health page](../health-page/README.md)
- [Working line](../../molecules/working-line/README.md)

### Other files

- Attention tests file: `src/update/attention_tests.rs`
- Buttons screen: `src/screens/buttons.rs`
- Shared screens file: `src/screens/mod.rs`
- Shared update file: `src/update/mod.rs`
<!-- component-pages:where-used:end -->
