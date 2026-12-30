# Composer

The input at the foot of the chat where a message to the shown bot takes shape.

![Composer gallery](./composer.png)

| Fact | Value |
|---|---|
| Layer | Organism |
| Kind | Single part |
| Rust module | `composer` |
| Code | [`composer.rs`](../../../../src/components/composer.rs) |
| Follows | The Claude Code input |

## When to use it

### Use it for

- A draft message to the shown bot at the foot of the chat.
- The bare input on a conversation, which shows only its prompt between two rules.

### Use something else

- For an open question use [Question card](../question-card/README.md).
- For key hints on a framed screen use [Footer keys](../footer-keys/README.md).

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| Top rule | The accent rule above the input rows, with its counts | Yes |
| Prompt | One prompt sign with a blank before and after it | No |
| Draft rows | Wrapped draft words, or the words that say what holds the input | No |
| Bottom rule | The accent rule below the input rows on a conversation | Yes |

- On a conversation the input row opens with a blank cell, the prompt and a blank.
- Every later row opens with three blanks on a conversation.
- Later rows on other framed screens open with two blanks.
- The caret stands on the cell where the next character lands.
- While the slash list rides under the input the input row shows the typed filter words in Text.
- The draft hides while that list stands under the input.

## Sizes

- On a conversation the input stands between two accent rules at every height.
- On a screen that is not a conversation a body too short to frame leaves one bare row with no rule.
- The drawn draft rows grow with the terminal height while the talk keeps three rows. The cap is 30 percent of the terminal rows and at least five rows.

## States

| State | What changes |
|---|---|
| `idle` | The empty input shows a bare `❯` in Secondary between two accent rules |
| `typing empty` | The prompt stays in Secondary and the caret stands past it |
| `typing` | The prompt stays in Secondary. Draft words draw in Text |
| `several rows` | Wrapped draft rows between two rules. Prompt on the first shown row |
| `bare` | One prompt row with no rule under the open help panel on a short terminal |
| `bare wrapped` | Only the caret row of a long draft shows under the open help panel on a short terminal |
| `sending` | The input shows its bare prompt in Secondary while the send is out |
| `held refusal` | Refusal words stand in place of the draft while a refusal holds the composer at rest |
| `kept draft` | The draft and prompt stand in Secondary while the draft rests after typing stops |
| `slash filter` | The typed slash words stand in the input row while the menu rides under the input |
| `stash label` | The word `stash` stands on the top rule while a draft is set aside |
| `answer placeholder` | On a framed screen the placeholder reads `Answer <bot>` while a question of the shown bot waits |
| `narrow drops stash` | The count stands on the top rule with no `stash` when a set-aside draft meets a narrow rule |

<!-- component-pages:state-pictures:start -->
### Each state

**idle**

![idle](states/idle.png)

**typing empty**

![typing empty](states/typing-empty.png)

**typing**

![typing](states/typing.png)

**several rows**

![several rows](states/several-rows.png)

**bare**

![bare](states/bare.png)

**bare wrapped**

![bare wrapped](states/bare-wrapped.png)

**sending**

![sending](states/sending.png)

**held refusal**

![held refusal](states/held-refusal.png)

**kept draft**

![kept draft](states/kept-draft.png)

**slash filter**

![slash filter](states/slash-filter.png)

**stash label**

![stash label](states/stash-label.png)

**answer placeholder**

![answer placeholder](states/answer-placeholder.png)

**narrow drops stash**

![narrow drops stash](states/narrow-drops-stash.png)
<!-- component-pages:state-pictures:end -->

## Behaviour

### Placeholder words

- On a conversation the empty input shows no placeholder words. It stays bare.
- A refusal that holds the composer shows its words in place of the draft.
- On a screen that is not a conversation the placeholder reads `Message <bot>`.
- While a question of that bot waits open, that placeholder reads `Answer <bot>`.
- A folded or put-off question is not answered from the input.
- A kept draft stays in view at rest in Secondary unless a refusal holds the composer.

### Rule counts

- The top rule counts draft rows above the window.
- The bottom rule counts draft rows below the window on a conversation.
- A count reads `↑ 1 more line` for one hidden row.
- A count reads `↓ 2 more lines` for many hidden rows.
- Counts and the `stash` word draw in the same accent ink as the rule.
- A rule too narrow for a field drops that field whole.
- The `stash` field drops before a count field.

### No message box

- Draw no message box while an open question holds the keys.
- Answer through the question screen or the question card instead.

### Looks by terminal

- Truecolour and 256 colours draw the rules in Accent. Counts and `stash` share that ink.
- On a conversation the prompt stays in Secondary whoever holds the keys.
- On a framed screen the prompt draws bold in Text while typing. The draft is regular in Text.
- At 16 colours the rules take the terminal's blue. The typing prompt stays bold.
- Mono draws no colour and the rules stay. Placeholder words keep dim weight.
- `--ascii` draws `>` for the prompt. A rule draws as `-`.
- `--ascii` draws `^` and `v` for the count arrows. The ellipsis is `...`.

## Keyboard and mouse

### Keyboard

- `Enter` or a letter starts typing at rest unless a refusal holds the composer.
- `Enter` sends the draft while typing.
- While a send is out `Enter` queues the draft if nothing is queued yet.
- `\` then `Enter` adds a line instead of sending.
- `Ctrl+J` adds a new line without sending.
- `Esc` stops typing. The draft stays in the input.
- `Ctrl+S` sets the draft aside while typing. A second `Ctrl+S` brings it back.
- `Backspace` deletes the character before the caret.

### Mouse

- With mouse capture a click in the input focuses it.
- The click puts the caret on the clicked cell.

## Properties

<!-- component-pages:properties:start -->
| Function | Takes | Gives | Meaning |
|---|---|---|---|
| `draft_start` | `state: &State, rows: &[String], drawn: usize` | `usize` | The first draft row the framed composer draws, so the caret's row is the last one the window shows and the rows around it are left for the frame's counts. |
| `chat_composer_block` | `state: &State, look: &Look, width: usize, framed: bool` | `Composer` | The composer and, in a tall body, the rule above it. |
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
| Name | Value | Meaning |
|---|---|---|
| `glyphs.composer_prompt` | `❯ / >` | The prompt in front of the composer. |
| `glyphs.ellipsis` | `… / ...` | The mark that stands for text cut short, which `clip` measures. |
| `roles.hint` | `dim, dim at 16 colours and in mono` | A hint under a list or a prompt. |
| `roles.composer_rule_typing` | `text, bold` | The rule above the composer while a key is in it. |
| `roles.composer` | `text` | The line the operator types on. |
| `glyphs.rule` | `─ / -` | A horizontal rule. |
| `roles.composer_frame` | `accent` | The rounded frame around the chat input. |
| `roles.composer_rule` | `accent` | The rule above the composer while it rests. |
| `glyphs.arrow_up` | `↑ / ^` | An arrow pointing up. |
| `glyphs.arrow_down` | `↓ / v` | An arrow pointing down. |
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
### Pages

- [Conversation](../../../pages/conversation/README.md): `src/screens/bot_page.rs`
- [Help](../../../pages/help/README.md)
<!-- component-pages:where-used:end -->
