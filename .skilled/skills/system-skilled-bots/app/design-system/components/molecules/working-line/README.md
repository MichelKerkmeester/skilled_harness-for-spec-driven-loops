# Working line

The one row over the input that names a run at work with its facts.

![Working line gallery](./working-line.png)

| Fact | Value |
|---|---|
| Layer | Molecule |
| Kind | Single part |
| Rust module | `working_line` |
| Code | [`working_line.rs`](../../../../src/components/working_line.rs) |

## When to use it

### Use it for

- Any working run of the shown bot over the input.
- A run that no send from this app started.
- A send still out before the page names its run.

### Use something else

- For a run state in a list use [Status mark](../../atoms/status-mark/README.md).
- For a finished run head use [Timeline event](../../organisms/timeline-event/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Lead | One blank cell and the moving star and one blank cell | No |
| Work words | The reported step or the working words | No |
| Bracketed facts | The time, the tokens out, the step count and the key | Yes |

- One blank cell opens the row.
- The star steps through four shapes every quarter second.
- The bracketed facts follow the work words.
- The tokens and the step count stand only while the steps held are the working run's.
- The key stands only while the page names the run.
- No clock stands in front of the star.

## Sizes

- From 81 cells the row can count the steps and say `Ctrl+T shows them`.
- A narrower row drops the step count, then the tokens, then the key's word.
- The narrowest row keeps only the time.
- A long work name loses its end first.
- The bracketed facts stay whole while the name cuts.
- A cut name keeps eight cells while a key still shows.

## States

| State | What changes |
|---|---|
| `one` | A moving star and `Working…` with the bracketed time. No key stands while the page names no run |
| `steps key` | The brackets say `Ctrl+T steps` while the page names the run and counts no step |
| `reported step` | The verb and step title stand in place of the working words while the runtime reports a step |
| `stop question` | The clock, the stop question and its keys take the whole row while a stop is asked |
| `stopping` | The star and stopping words stand with no time while a stop runs |
| `queued` | The queued line and what becomes of it stand above the working line |
| `bare steps key` | On a narrow row the brackets keep only the time and `Ctrl+T` |
| `long step clipped` | The step name cuts with the cut mark while the time and key stay whole at a narrow width |

<!-- component-pages:state-pictures:start -->
### Each state

**one**

![one](states/one.png)

**steps key**

![steps key](states/steps-key.png)

**reported step**

![reported step](states/reported-step.png)

**stop question**

![stop question](states/stop-question.png)

**stopping**

![stopping](states/stopping.png)

**queued**

![queued](states/queued.png)

**bare steps key**

![bare steps key](states/bare-steps-key.png)

**long step clipped**

![long step clipped](states/long-step-clipped.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Reported steps

- A reported command step reads `Running` plus its title.
- A reported read step reads `Reading` plus its title.
- A reported edit step reads `Editing` plus its title.
- A reported search step reads `Searching` plus its title.
- The cut mark stands after a reported title in every reported form.

### No reported step

- No reported step reads `Working…`.
- A reported step with no title or an unknown kind gives no step words.
- An ended reported step gives no step words. The row then reads `Working…`.
- A send still out counts from its own start. Once the page names its run, the count runs from the run start.

### Stop rows

- A stop question takes the whole row while it shows.
- It opens with a clock time and two blank cells.
- It prints `Stop` plus the bot name plus `?`.
- The words `This ends its run.` follow only with the answering keys.
- The answering keys are `Enter Stop` and `Esc Keep`.
- The question words stand in Text. The answering keys stand in Secondary.
- While a stop runs the row reads `Stopping…` with no time.

### Looks in colour

- Truecolour and 256 colours: the star and work words stand in Work Blue.
- Truecolour and 256 colours: the whole bracket stands in Faint.
- 16 colours: Work Blue falls to the reader blue.
- 16 colours: Faint falls to the reader dark grey.
- 16 colours: the stop keys take dim weight.

### Looks in mono and ASCII

- Mono: no colour draws and the star still moves. The stop keys take dim weight there too.
- `--ascii`: the star is `*` in every frame and the cut mark is `...`.

## Keyboard and mouse

### Keyboard

- `Ctrl+T` opens the steps view.
- `Ctrl+C` asks whether the run at work must stop.
- `Enter` stops the run while the stop question shows.
- `Esc` keeps the run while the stop question shows.
- A second `Ctrl+C` leaves the app while that question shows.

### Mouse

- A click on the row opens the steps view.
- That click acts while nothing covers the page.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `line` | `state: &State, look: &Look, width: usize` | `Line<'static>` | The row of the run at work above the input. It reads as the row of any run at work of the shown bot: the star moves on the screen's clock, the words name the step the runtime reports or say only that the bot works, and the facts stand in brackets: the time from the run's own start, with the send that is out as the fallback, the tokens out, the steps and the key that shows them, while the page names the run. Once the operator asked to stop the run, the stop question takes the row. Once a stop runs, the row says only that it stops. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `roles.row_meta` | `faint` | A row's age and the muted second lines under it. |
| `glyphs.separator` | `· / -` | The dot between two pieces of one line. |
| `glyphs.arrow_down` | `↓ / v` | An arrow pointing down. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Conversation](../../../pages/conversation/README.md): `src/screens/bot_page.rs`
<!-- component-pages:where-used:end -->

## Notes for engineers

- The reported title comes from the activity row only.
- The title goes through printable form before it draws.
- The key drops its word before it falls away whole.
