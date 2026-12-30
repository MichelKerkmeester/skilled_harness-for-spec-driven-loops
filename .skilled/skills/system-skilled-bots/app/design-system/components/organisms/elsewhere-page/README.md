# Elsewhere page

The page that says where to answer a question waiting in another repository.

![Elsewhere page gallery](./elsewhere-page.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Kind | Single part |
| Rust module | `elsewhere_page` |
| Code | [`elsewhere_page.rs`](../../../../src/components/elsewhere_page.rs) |
| Follows | Own design |

## When to use it

### Use it for

- A question that waits in another repository.
- The page that opens from its row in the bots list, with `Enter` or a click on the picked row.

### Use something else

- For a question in this repository use [Question card](../question-card/README.md).
- For the bots list itself use [Sidebar](../sidebar/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Title | Waiting count and repository name | No |
| Direction line | Words that point to the other repository | Yes |
| Folder command | A `cd` command for the other folder | Yes |
| Open command | The command that opens that repository here | Yes |

- Title rows and direction rows wrap at the page width.
- A blank row follows the title while questions wait.
- Where the folder is known and safe a folder command follows the direction line.
- The open command follows the folder command where a folder command shows.
- The open command follows the direction line where no folder command shows.
- Folder and open command rows wrap at the page width.
- Characters that would not show draw by name in command rows.

## States

| State | What changes |
|---|---|
| `waiting` | Title bold in Text names count and repository. Direction in Secondary. Folder and open commands in Text where they show |
| `known folder` | When the folder is known and safe a `cd` command stands under the direction line, with the home folder shortened to `~` |
| `none waiting` | Once no question waits there any more the title stands alone with no direction and no commands |

<!-- component-pages:state-pictures:start -->
### Each state

**waiting**

![waiting](states/waiting.png)

**known folder**

![known folder](states/known-folder.png)

**none waiting**

![none waiting](states/none-waiting.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Title forms

- One waiting question reads `1 question waits in <name>`.
- Many waiting questions read `<n> questions wait in <name>`.
- No waiting question reads `No question waits in <name> any more`.
- With no waiting question no direction line and no command draws.

### Folder forms

- A known safe folder is absolute and has no control characters.
- The home folder shows as `~` where home matches a whole folder prefix.
- Where the folder is known the direction line reads `Answer it in that repository:`, or `Answer them in that repository:` for more than one question
- Where the folder is unknown or unsafe the direction line reads `Answer it in that repository, in its own folder:`, with `them` for more than one question
- Where the folder is unknown or unsafe no folder command shows.
- The copied `cd` line keeps the full folder path and does not use the `~` short form.
- The same lines draw while the bots list pick stands on that repository.

### Truecolour and 256 colours

- The title draws bold in Text.
- The direction line draws in Secondary.
- Command rows draw in Text.
- No fill draws behind the words.

### At 16 colours

- The nearest palette colours carry each ink.
- The title stays bold.
- The direction line takes dim weight.

### Mono and ASCII

- Mono draws no colour.
- The title stays bold in mono.
- The direction line stays dim in mono.
- The words carry the meaning in mono.
- `--ascii` draws no sign of its own.
- Colours follow the tier with `--ascii`.

## Keyboard and mouse

### Keyboard

- `c` copies the open commands where copy text exists.
- Where the folder is known the copy holds a quoted `cd` line.
- The open command follows the `cd` line in the copy.
- Where the folder is unknown the copy holds only the open command.
- Where the folder is unsafe `c` copies nothing.
- `Ctrl+C` closes the page.
- `Esc` closes the page to the bots list.

### Mouse

- None. A click on the words on the page does nothing.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `draw` | `frame: &mut Frame, area: Rect, state: &State, look: &Look` | - | Draws the page into `area`, whatever stood there before. It stands in the rectangle of [`crate::components::permissions_page::page_rect`]. |
| `draw_page` | `frame: &mut Frame, area: Rect, state: &State, page: &ElsewherePage, look: &Look` | - | Draws the page of one repository, which is also the preview beside its row in the list. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `roles.pane_title_focus` | `text, bold` | The title of the pane that holds the keys, drawn on its rule. |
| `roles.hint` | `dim, dim at 16 colours and in mono` | A hint under a list or a prompt. |
| `roles.row` | `text` | A row of a list. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Elsewhere](../../../pages/elsewhere/README.md)

### Other files

- Shared screens file: `src/screens/mod.rs`
<!-- component-pages:where-used:end -->
