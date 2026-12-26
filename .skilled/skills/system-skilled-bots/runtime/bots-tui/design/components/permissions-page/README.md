---
title: "Permissions page"
description: "The page that lists the permissions that stand for bots in this repository and lets the reader take one back."
trigger_phrases:
  - "bots tui permissions page"
  - "standing permissions"
  - "take a permission back"
version: 1.0.0.0
---

# Permissions page

---

## 1. OVERVIEW

The page lists the permissions that stand and lets the reader take one back.

**Anatomy.**

- **Title.** It shows Permissions in bold Text. After a good read it also shows the active count in Faint at the right edge where title and count fit. No count shows before a good read. No count shows after a failed read.
- **Intro.** Secondary lines say `A permission skips a question. It does not check what the bot then does.` A blank row follows.
- **Read state.** After a failed read Error Red lines say `The permissions could not be read. Nothing here is proof that none stands.` A list read before the failure can still follow under a blank row. While the first read has not landed and no failure stands Secondary lines say `Reading the permissions.` The page stops there.
- **None line.** Where no permission stands and the read did not fail a Text line reads `None. A question offers one when it can be skipped safely.`
- **Block head.** Each standing permission has a block. A blank row parts the blocks. The picked block opens with `❯` in bold Text. Other blocks open with two blanks. The head names the bot and its reach. Picked name words take bold.
- **Reach.** A pass reads `every question`. A place permission reads `share with <place>` or `send to <place>` or `post to <place>` or `only <place>`. A command permission reads `this exact command`. Another permission reads `an older permission`.
- **End fact.** The head puts its end fact at the right edge in Text. The fact stays regular. It reads `until <day>` where the end time parses. It reads `end not known` where the end time does not parse. Where head and fact do not fit together the head is cut with `…`. The fact wraps under it four cells in.
- **Pass note.** A pass adds a Secondary line four cells in. It reads `Pay, send, merge, deploy, secrets and questions without a yes still ask.`
- **Place note.** A place permission adds a Secondary line four cells in. It reads `You do not see the text first.`
- **Command row.** A command permission adds one cut row for its command four cells in. Plain pieces draw in Secondary. Stale pieces draw in Warning Amber. The row ends with ` …` where more of the command follows.
- **Used row.** Where a use count stands a Secondary row four cells in names the uses. It reads `Not used yet` at zero uses. It reads `Used <n> times` with no limit. It reads `Used <n> of <most> times` with a limit. It adds `, last <day>` where the last use time parses. No used row shows where no use count stands.
- **Ask row.** While the page asks about a block a Text row four cells in reads `Take this back? <bot> asks again next time.` While a take back waits for its answer a Text row four cells in reads `Taking it back.`
- **Picked block.** The picked block stands on the selection band where the band draws.
- **Ended heading.** Ended permissions follow under a heading in Secondary. It reads Ended.
- **Ended rows.** Their head words and reason fact draw in Faint. A picked ended name takes bold. The reason fact names why it ended in plain words such as `time was up` and `taken back` and `another checkout`. An ended row leaves the page after a day past its end time. At most five ended rows stand.
- **More lines row.** Where rows below the window remain the last shown row shows two blanks and `↓` and a count of more lines in Secondary.
- **Foot outcome.** Foot rows stand at the bottom while the last take back outcome stands. The first foot row opens with `✓` in Done Green after a taken back permission. It opens with `×` in Failed Dot after a failed take back. It opens with `×` in Failed Dot after a take back with no answer. Later foot rows stand two cells in. Foot words draw in Text.

**States.**

| State | What the reader sees |
|---|---|
| `listed` | The title shows the active count at the right edge. Standing permissions show in blocks. The picked block has the mark and its name words in bold. |
| `empty` | The title shows `0 active` at the right edge. The none line draws in Text. No block and no ended row shows. |

**Keys.** Up and Down move the pick by one permission. The pick stops at the ends. Up and Down also close the ask where the page asks about a permission. The footer names ↑↓ Move only where more than one permission is listed. x asks to take the picked standing permission back. The footer names x only where the page does not ask and no take back waits and the picked permission stands. While the page asks Enter takes it back. While the page asks Esc keeps it. Enter opens the last use named in the record where no take back waits. That use is the steps of the last run or the question it came from. Where that question no longer stands open Enter shows its bot. Esc goes back where the page does not ask. The wheel moves the pick by one permission where the page does not ask. A click on a block picks that permission. A click on another block closes the ask.

**Looks by terminal.**

- **Truecolour and 256 colours:** The title draws in bold Text. Standing heads draw in Text. Ended heads and facts draw in Faint. Quiet lines draw in Secondary. A failed read draws in Error Red. The picked block stands on the selection band across the page width. Picked name words take bold.
- **16 colours:** The nearest palette colour carries each ink. No selection band draws. Picked name words take bold and reverse video. Quiet lines also take dim weight.
- **Mono:** No colour and no band draws. The title stays bold. Picked name words stay bold and reversed. Quiet lines stay dim. The marks and foot signs stay.
- **`--ascii`:** No selection band draws. Colours stay as the tier gives them. The pick mark becomes `>`. The separator becomes `-`. The more lines arrow becomes `v`. The cut mark becomes `...`. The done sign becomes `+`. The failed sign becomes `x`. Picked name words keep bold. At 16 colours they also take reverse video.

**Usage.**

- Use this page where the reader must review every standing permission in the repository and take one back.
- It gives no way to give a permission. Use the question card instead where a bot asks for one permission now.
- Use the schedule line part instead where only the shown bot active count is needed.

Rust: `page_keys(state)`, `page_rect(state)`, `permission_at(state, column, row)`, `draw(frame, area, state, look)`.

---

## 2. PICTURE

![Every state of the permissions page](permissions-page.png)

---

## 3. SOURCE

- [`permissions_page.rs`](permissions_page.rs)
