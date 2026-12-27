# Group heading

The heading line over a group of rows with its count and fold mark.

![Group heading gallery](./group-heading.png)

| Fact | Value |
|---|---|
| Layer | Molecule |
| Kind | Single part |
| Rust module | `group_heading` |
| Code | [`group_heading.rs`](../../../../src/components/group_heading.rs) |

## When to use it

### Use it for

- The title and count over a group of list rows.
- A folding group that must show whether its rows stand hidden.
- A bots list group in the ink of its state.

### Use something else

- For the bot rows under it use [Sidebar](../../organisms/sidebar/README.md).
- For one state sign use [Status mark](../../atoms/status-mark/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Mark | A fold mark or a blank cell | Yes |
| Title | The name of the group | No |
| Count | How many rows the group holds | No |

- The plain form has no mark.
- The folding form opens with its mark and one blank cell.
- The count follows the title.

## Sizes

- The bots list form adds one blank lead cell from 40 columns.
- A heading too long for its row cuts at the edge.

## States

| State | What changes |
|---|---|
| `plain` | `Needs you` in Secondary and `2` in Faint after one blank cell |
| `clipped` | A long title cut at the edge with the cut mark at its end |
| `folded` | `▸` and `Done` in Secondary and `4` in Faint |
| `open` | `▾` and `Done` in Secondary and `4` in Faint |
| `selected` | Two blank cells, bold `Done` and regular `4` on the selection band |
| `panel needs you` | Lead blank then title and count in Attention Yellow over the needs you bots |
| `panel failed` | Lead blank then title and count in Error Red over the failed bots |
| `panel working` | Lead blank then title and count in Work Blue over the working bots |
| `may need you` | The needs you heading reads May need you while the questions read has failed |
| `panel folded` | A fold mark stands before a quiet heading whose rows are hidden |
| `panel narrow` | The lead blank drops where the bots list is narrow |

<!-- component-pages:state-pictures:start -->
### Each state

**plain**

![plain](states/plain.png)

**clipped**

![clipped](states/clipped.png)

**folded**

![folded](states/folded.png)

**open**

![open](states/open.png)

**selected**

![selected](states/selected.png)

**panel needs you**

![panel needs you](states/panel-needs-you.png)

**panel failed**

![panel failed](states/panel-failed.png)

**panel working**

![panel working](states/panel-working.png)

**may need you**

![may need you](states/may-need-you.png)

**panel folded**

![panel folded](states/panel-folded.png)

**panel narrow**

![panel narrow](states/panel-narrow.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Plain and folding forms

- The plain title stands in Secondary at regular weight.
- The plain count stands in Faint after one blank cell.
- The folded mark is `▸` in Secondary.
- The open mark is `▾` in Secondary.
- The selected title takes the picked weight on the selection band.
- The selected count keeps regular weight in Faint.
- The mark cell is blank except in a colour ASCII frame. There it holds `>`.

### Bots list form

- The title ink follows the group of the heading.
- The title takes bold weight in this form.
- Needs you and Elsewhere headings stand in Attention Yellow.
- Failed headings stand in Error Red.
- Working headings stand in Work Blue.
- Done headings stand in Done Green.
- Scheduled and Idle headings stand in Secondary.

### Bots list counts

- The count shares the title ink in this form.
- Two blank cells stand before that count.
- A folded quiet group adds `▸` after the lead cell.
- Scheduled and Done and Idle are the quiet groups.
- An open quiet group has no mark in this form.
- The waiting heading reads `May need you` before any question read has succeeded and the read has an error.

### Looks by terminal

- Truecolour and 256 colours: the plain title is Secondary and the count is Faint.
- Truecolour and 256 colours: a bots list heading takes the ink of its group.
- 16 colours: each ink takes the nearest colour of the reader palette.
- 16 colours: no band fills a selected heading and its mark cell is blank.
- Mono: no colour draws and a selected title is bold in reverse video.
- `--ascii`: the fold marks are `[+]` and `[-]` and the cut mark is `...`.
- `--ascii`: a selected heading holds `>` in a colour ASCII frame.

## Keyboard and mouse

### Keyboard

- None. No key on the heading folds or opens a group.

### Mouse

- A click on a quiet group heading folds or opens it in the bots list.
- The list stays open after that click.
- No click acts on a heading of the other groups.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `panel_line` | `group: Group, count: usize, open: bool, width: usize, look: &Look` | `Line<'static>` | The count shares the title's ink so both identify the same state. |
| `titled_panel_line` | `title: &str, group: Group, count: usize, open: bool, width: usize, look: &Look` | `Line<'static>` | A group's heading under other words than the group's own, in the same ink and shape. It opens on the lead of the list, in the column the marks of the bots under it stand in. |
| `line` | `title: &str, count: usize, width: usize, look: &Look` | `Line<'static>` | The heading line a group draws above its own rows: its name in the heading's weight, then how many rows it holds in the quiet ink, so the name is what the eye lands on. |
| `fold_line` | `title: &str, count: usize, fold: Fold, width: usize, look: &Look` | `Line<'static>` | The heading of a group that folds: a mark that says whether its rows show, then its name and how many rows it holds. The selected heading takes the focus mark and stands on the selection band, as a selected row does, so it still reads as chosen with no colour. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `roles.mark_needs_you` | `needs_you, bold at 16 colours and in mono` | The mark for a run waiting for an answer. |
| `roles.flag_failed` | `error` | The header's flag for a failed run. |
| `roles.mark_working` | `working` | The mark for a run in progress. |
| `roles.mark_done` | `done` | The mark for a run that finished. |
| `roles.group_heading` | `dim` | A heading over a group of rows. |
| `glyphs.fold_closed` | `▸ / [+]` | The mark before a folded group's heading. |
| `roles.row_band` | `bold` | The selected row on its band: the selected weight, drawn through the selection surface, which carries the band's fill, so the parts that use the selected weight as plain bold stay unbanded. |
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `glyphs.fold_open` | `▾ / [-]` | The mark before a folded group's heading while the group is open. |
| `roles.row_picked` | `bold, reversed at 16 colours and in mono` | The ink the words of the row the cursor is on take over their own weight, where no band marks the row: nothing on a sheet that bands it. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Bots list](../../../pages/bots-list/README.md): `src/screens/bot_panel.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- `panel_line` reads the group title for the bots list form.
- `titled_panel_line` keeps the same ink and shape for other words.
- `fold_line` serves the folding form with its three fold states.
