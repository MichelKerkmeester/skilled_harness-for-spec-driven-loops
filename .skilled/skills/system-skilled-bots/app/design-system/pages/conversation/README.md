# Conversation

The whole terminal page where you talk with the shown bot and watch its work.

![Conversation](./screenshots/conversation.png)

| Fact | Value |
|---|---|
| Opens from | Choosing a bot in the bots list or with `Alt+J` and `Alt+K` |
| Main code | [`bot_page.rs`](../../../src/screens/bot_page.rs) |
| Keys | [`keys/chat.rs`](../../../src/keys/chat.rs) |

## What you can do

- Read the turns and run events of the shown bot in time order.
- Type a message to the shown bot and send it.
- Answer an open question of the shown bot where the input stands.
- Watch the run at work and open its steps.
- Open the bots list over the page and choose another bot.
- Open the command menu or the help list from an empty draft.

## Layout

| Area | Holds | Built from |
|---|---|---|
| Transcript | Turns, run events and day lines in time order | [Turn](../../components/molecules/turn/README.md), [Timeline event](../../components/organisms/timeline-event/README.md) |
| Fixed rows | Notice, held step, search or rename prompt, queued line, file list, folded question and working line | [Working line](../../components/molecules/working-line/README.md) |
| Input | The draft between two accent rules at the foot, opening on a bare `❯` | [Composer](../../components/organisms/composer/README.md) |
| Question screen | An open question in the place of the input | [Question card](../../components/organisms/question-card/README.md) |
| Footer | Two quiet lines under the input lower rule | [Footer keys](../../components/organisms/footer-keys/README.md) and [Status line](../../components/molecules/status-line/README.md) |

## Terminal width

| Width | What changes |
|---|---|
| Every width | The same layout draws. Narrow windows wrap words and cut lines sooner. |
| Too narrow for the footer cue | The line drops the repository to the bot name alone first. |
| Still too narrow for the cue | The cue drops to a count of waiting bots. |
| At any width | A question the screen cannot hold takes the whole window |

## States

| State | What shows | Picture |
|---|---|---|
| Main | Turns stand with a folded question and a working line | [View](./screenshots/conversation.png) |
| Full screen | A whole conversation on a large window. A box asks three questions with a tab for each | [View](./screenshots/conversation-full-screen.png) |
| Composing | The draft is being typed | [View](./screenshots/conversation-composing.png) |
| Empty | No turns stand. A waiting question card still stands | [View](./screenshots/conversation-empty.png) |
| Failed | The send failed. Its reason stands in the notice row | [View](./screenshots/conversation-failed.png) |
| File list | Matched paths stand above the input. The chosen path stands out | [View](./screenshots/conversation-file-list.png) |
| Load error | The transcript could not load and no rows stand | [View](./screenshots/conversation-load-error.png) |
| Loading | The transcript is still loading | [View](./screenshots/conversation-loading.png) |
| Parked | A needs-you reply stands as its question card. No item id shows | [View](./screenshots/conversation-parked.png) |
| Queued line | A further line waits above the input while the first send is out | [View](./screenshots/conversation-queued.png) |
| Redacted | A reply arrived in redacted form | [View](./screenshots/conversation-redacted.png) |
| Rendered reply | A reply draws its heading and list in styled rows. Code and diff blocks stand coloured | [View](./screenshots/conversation-rendered.png) |
| Reply | A reply arrived | [View](./screenshots/conversation-reply.png) |
| Runs unavailable | The turns stand with no run entries between them | [View](./screenshots/conversation-runs-unavailable.png) |
| Sending | A send is out | [View](./screenshots/conversation-sending.png) |
| Stale | Kept rows stand. The notice row names the failed read | [View](./screenshots/conversation-stale.png) |
| Thinking | A thought stands while a run works | [View](./screenshots/conversation-thinking.png) |
| Thinking narrow | The same run cut in a narrow window | [View](./screenshots/conversation-narrow.png) |
| Transcript search | The search row stands above the input with its match count | [View](./screenshots/conversation-search.png) |
| Transcript viewer | The whole transcript stands full screen while you scroll it | [View](./screenshots/conversation-viewer.png) |

## Rules

### Shape

- Newest lines stand at the bottom and turns stand in time order.
- One blank row parts two turns. A blank row stands above each day line.
- A turn ends with one quiet closing row, `✻ Turn took 21s (8 steps · 13:37)`. A failed turn draws red and ends on `· /ask why for the reason`.
- An open ask stands in the transcript as `● Ask 1 question`, with `✻ Waiting for your answer (asked HH:MM)` under it while it waits.
- A fixed row above the input stands only while it has something to say.
- The fixed rows stand in this order: notice, held step, search or rename prompt, queued line and file list. Then come the folded question and the working line.
- On the first footer line a warning takes the place of the repository and the bot.

### Drafts and overlays

- The bots list opens over the lower page. It leaves the draft, the caret, the scroll place and the mode untouched.
- While a question card holds the keys no message box draws on the page.
- At rest a kept draft stays in hint ink. A letter joins words in view.
- While the bots list is open the footer draws no cue.

### Runs on the page

- The working line is the only row that says a run works. It stands for any run at work of the shown bot, even one no send from this app started.
- The working line names the step the runtime reports. Its facts stand in brackets: the time, the tokens out, the step count and the key that shows the steps.
- Below 81 columns the step count drops out of the working line. The line keeps the time and the tokens.
- Steps of the run at work stand at the message column. The newest thought always stands among them.
- Below 24 rows and while a question card holds the page the steps stand one to a row.
- Four steps stand on a wide page. Three stand on a narrower one.
- A finished run keeps its steps whole and in the order they happened.
- A run whose steps were not kept says so in one quiet line. It reads `The work of this run was not kept.`

### Colours and signs

- Attention Yellow marks only what waits for your answer.
- Mono drops colour and fills. Signs and words keep the meaning.

## Keyboard and mouse

### Typing

- `Enter` or a letter starts a message when the page holds the keys.
- `Enter` sends the draft while typing. While a send is out it queues one draft.
- A next `Enter` sends only 700 ms after one that did something.
- `Ctrl+J` adds a new line without sending. `Esc` keeps the draft while typing.
- `Ctrl+S` sets the draft aside while typing. Press it again to bring the draft back.
- `Ctrl+G` edits the draft in the editor. `Ctrl+U` clears it while typing.
- `Home` and `End` move the caret while typing. `End` at the draft end jumps to the newest line.
- `@` at a word start while typing opens the file list.

### Moving and opening

- `Up` and `Down` scroll at rest. While typing they recall sent lines.
- `PgUp` and `PgDn` move by a page. `Home` and `End` jump at rest.
- `Ctrl+F` searches the transcript at rest and while typing. `Ctrl+R` searches sent lines while typing.
- `Ctrl+O` opens or folds all tool output.
- `/` opens commands and `?` opens help from an empty draft. `Ctrl+P` opens the command menu.
- `Alt+S` toggles the bots list. `Ctrl+T` opens the steps when a bot is shown.
- `Ctrl+C` asks whether the run at work must stop while it works. `Ctrl+N` and `Alt+N` open next waiting question where one waits.

### Mouse

- A click on the working line opens the steps view. A click on a step count row opens the steps view there.
- A click on a whole thought folds it or opens it again.
- A click on a step opens the steps view at that step.
- A click on a call or a group toggles its output in place.
- A click on the queued line puts it back in the draft.
- A click on an open question answer chooses it. A repeat press inside the click window chooses nothing.
- A click on Send sends it where the Send button stands.

## Change this page

- Words: [`change-words.md`](../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../skilled-bot-status/references/design-system/change-a-picture.md)
