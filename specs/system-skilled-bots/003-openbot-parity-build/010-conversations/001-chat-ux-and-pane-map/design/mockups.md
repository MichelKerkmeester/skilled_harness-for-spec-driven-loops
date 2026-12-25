---
title: "Design: Chat pane mockups"
description: "One ASCII frame per chat pane state at 80x24 and 120x40, drawn in the terminal screen's frame grammar, with the rule for how each message role draws in the transcript."
trigger_phrases:
  - "chat pane mockups"
  - "bots ui chat frames"
  - "chat tab 80x24 120x40"
importance_tier: "important"
contextType: "implementation"
version: 1.0.1.0
---

# Chat pane mockups

## 1. OVERVIEW

Every frame below is a state the bot page can be in, drawn at the two sizes the terminal screen fixes. The frames replace the one placeholder frame the screen draws today. [SOURCE: `Decision overlay, typing` in `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md`] A frame is a contract in the same sense the screen's frames are: the build draws cells and decides no layout.

The frames are ours. openhuman's composer is a design reference for the draft line and its history, and its client is GPL-3.0-only, so no frame reproduces its text or code. [SOURCE: `Composer` in `specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/composer.rs`] [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/LICENSE:1-2]

---

## 2. THE FRAME GRAMMAR

A conversation is the whole terminal: no header line, no status bar and no rule but the input's two, at every width. [SOURCE: `body_rect` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs`] The screens that keep the bands split the frame into the header line, the body and the status bar, with the rule under the header line on a row of its own from 24 rows. [SOURCE: `bands_titled` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs`] [SOURCE: `TITLE_ROW_FROM_ROWS` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs`] On those screens the body is 21 rows at 80x24 and 37 at 120x40, and a ruled page spends two of them on its own edges and one on the rule under the title row, leaving 18 text rows at 80x24 and 34 at 120x40, which is what the screen's `body_rows()` gives there. [SOURCE: `body_rows` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs`] A conversation's `body_rows()` is the whole terminal. The page draws no box and no row above its transcript: no tab row, no schedule line and no name row stands there. [SOURCE: `chat_top_rows` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs`] [SOURCE: `chat_pane` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs`]

| Page row | 80x24 | 120x40 | Content |
|----------|-------|--------|---------|
| Transcript window | 1 to 19 | 1 to 35 | The newest turns that fit, bottom aligned, opening on the page's first row. Fixed rows stand under them and above the input's top rule and do not scroll: from top to bottom the notice, the held step, the search line or rename prompt, the queued line, the file list, the folded question and the working line. A row stands only while there is something to say |
| Composer's top rule | 20 | 36 | A full-width grey rule carrying the `stash` word while a draft is set aside and the count of the draft rows above the window, `↑ <n> more lines` |
| Composer | 21 | 37 | A blank, `❯` and a blank, then the draft, or `Message <bot>` at rest and `Answer <bot>` while a question of the bot stands open, over the rows the draft wraps to, each later row opening on three blanks. A folded or put-off question reads `Message <bot>` again |
| Composer's bottom rule | 22 | 38 | A full-width grey rule carrying the count of the draft rows below the window, `↓ <n> more lines` |
| Footer's first line | 23 | 39 | The checkout folder with the branch and the shown bot's name, else the warning or the read age, with the cue for another bot that waits at the right edge |
| Footer's second line | 24 | 40 | The tokens in, the tokens out and the cost of the shown bot's last run at the left, the model at the right |

The working line is the last of the fixed rows. It stands for any run at work of the shown bot, also one no send from this app started, and it is the only row that says a run works: the transcript draws no head row for that run. It opens on one blank, the moving star and one blank, then reads `Working… (12m)` with `Ctrl+T Steps` at the right edge, or `Running npm run build… (41s)` while the runtime reports a step. The star steps through `✻ ✽ ✶ ✢` every 250 ms. The line carries no clock in front and no step count, and a send counts its time from its own start until the page names the run it began. From 24 rows one blank row stands above the line and one blank row stands between it and the input's top rule, and while the bot's open question stands in place of the input there is no working line.

Each draft row past the first takes one row from the transcript window, up to `composer_max_rows`, 30 percent of the terminal rows and at least five, so twelve at 40 rows and seven at 24, and only while the window keeps three rows. [SOURCE: `chat_draft_drawn_rows` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs`] [SOURCE: `composer_max_rows` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs`] On the screens that keep the bands a body under nine rows (`COMPOSER_FRAMED_ROWS`) keeps the bare `❯` row, and a conversation draws its input between two rules whatever the height. [SOURCE: `COMPOSER_FRAMED_ROWS` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs`] [SOURCE: `chat_composer_framed` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs`] [SOURCE: `chat_rule_rows` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs`]

No bots panel stands beside the page at any width: the bots list opens over the lower part of the page, and the page keeps its rows where they stand. [SOURCE: `split_body` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs`] [SOURCE: `draw_shell` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs`]

The page never splits: the timeline and the composer take the whole page at every width, and no detail region stands beside them. [SOURCE: `body_rect` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs`] The facts about the conversation and its newest bot message are a panel the `d` key draws over the page above the composer on a conversation, because no row of keys stands there to name its way back. [SOURCE: `fields_over_input` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs`]

A conversation keeps no status bar: its last rows are the input's lower rule and the footer's two quiet lines, and a status line takes the footer's first line whole while one stands. The counts stand on the bots list's group headings, and on the screens that keep a bar the page draws no status line under its composer. [SOURCE: `footer_place_line` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs`] [SOURCE: `chat_footer_rows` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs`]

Trailing blanks are trimmed, as in the screen's mockups. [SOURCE: `2. THE FRAME GRAMMAR` in `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md`] Each frame is exactly 24 or 40 lines and no line is wider than its width, which is what the frame loader checks. The input's two rules run the full width when a composer draws, and only a page with no composer can fall short of its width. [SOURCE: `chat_pane` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs`]

---

## 3. HOW ONE MESSAGE DRAWS

A message is a turn: its head row, then its text lines, and the head row stands where a blank separated the turns before. [SOURCE: `lines_of` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs`] The head row draws empty while the band and the mark name the speaker already, so no row of a turn carries a clock time or names its speaker; where more than one speaker talks in one conversation, the speaker's name stands quiet on the head row, and the clock stands on the run row only and the day line names the day. [SOURCE: `head_line` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs`] The text is the stored `text` split on each line feed, made printable and wrapped to a text column that leaves three cells before the words — a blank, the turn's mark and a blank — and grows to 100 columns at most, so a reply keeps its paragraph breaks (D10 in `contracts/decisions.md`). [SOURCE: `chat_text_lines` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs`] A reply's markdown renders as structure, and its lines after the first hang in the mark's column under its text. The message record and its nine keys are `contracts/records.md` section 10.

| Message | Head | Text lines | How the pane knows |
|---------|------|------------|--------------------|
| Human message | empty, on the band across the whole width | the words in the mark's column on the `#221f1e` band, opening on the prompt mark | `role` is `human` |
| Human message with no later bot message, no send in flight | as above | as above, with nothing on the turn saying no reply came | `role` is `human` and no bot message follows it in file order, which is the unanswered rule of `contracts/cli-json.md` section 3.1 |
| Human message whose send is in flight | as above | as above, and until a read message carries it the line also stands at the foot of the page as the operator's own turn, under a blank row, so the words stand where their turn will stand. Its last row carries the quiet mark `sending…` at its right end, or on a row of its own at the right edge where the text leaves no room | The pane sent it and its `ChatSent` result has not landed |
| Human message the CLI refused | none, so the refused words stand under the last turn | the words in the mark's column, then `  × <reason>` with `back in the input · Enter sends it again` at its right while it fits | The refusal is kept as a failed turn of this conversation |
| Bot message, a reply | empty | the words in the mark's column, opening on the round reply mark | `role` is `bot` and `text` starts with neither fixed form below |
| Bot message, a parked question | empty | `? needs you: <text>`, the mark in the needs-you ink | `text` starts with `needs you: `, the fixed form of `contracts/records.md` section 10 |
| Bot message, a failed run | empty | `× failed: <reason>`, the mark on the failed chip where the look draws one | `text` starts with `failed: `, the same section's second fixed form |
| Bot message, a run the operator stopped | empty | `⊘ stopped by you`, in the muted ink | `text` is `failed: stopped-by-operator` |
| Bot message, an empty reply | empty | `(empty reply)` in the muted ink | `text` is blank |
| Bot message, a redacted reply | empty | as a reply | Nothing. The `[redacted: <name>]` token is drawn as stored |
| A role this build does not know | the role as stored, and while such a turn stands on the page every turn's head names its speaker | `◇ <text>` | `role` is neither `human` nor `bot` |

The marks are the crate's glyph sheet: `?` needs you in its own ink, `×` failed, `⊘` stopped and `◇` unknown, each with its ASCII stand-in (`!`, `x`, `-` and `?`). [SOURCE: `SHEET` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs`] [SOURCE: `reply_mark` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs`] The operator's turn opens on the prompt mark and a reply on its state's mark, each hung in the gap before the words with a blank on each side, so the words of both start in the same column. `<bot>` is the bot's shown name, its alias or else its id.

A window at rest that cannot hold every line opens on the day line of the first day it draws, so no turn is cut out from under its head. That day line carries the count of the lines above it at its right edge, reading `PgUp  <n> lines above`. A cut window whose rows reach no day line keeps the marker row `  ↑ <n> lines above · PgUp` on its first row, with one blank row under it. Where the cut lands on an empty row, the line of talk before that row stands under the marker instead. A window scrolled up instead fills every row it has: under the marker and its blank come the lines above the scroll position, cut by line rather than at the start of a turn, so one notch of the wheel moves the text by one line, and then the blank and the `↓ <n> newer messages · Jump to bottom · End` marker that lead back down, which reads `↓ Jump to bottom · End` when no whole message is below. [SOURCE: `rest_lines` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs`] The upper marker counts display lines, because one notch of the scroll moves the window by one line, and after a separator it names the newest operator line among the turns wholly above the window, in the muted facts ink and clipped to the row. Where only lines of the first message stand above the window the marker names no operator line, reading `  ↑ <n> lines above · PgUp`, which a narrow row shortens to `  ↑ <n> lines above` and then `  ↑ <n>`. [SOURCE: `earlier_line` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/scroll_marker.rs`] Under a turn too tall for the window the last row reads `  ↓ <n> more lines · /transcript read all`.

The composer wraps the draft and draws the rows around the caret, so the character being typed is always on screen, and it grows to 30 percent of the terminal rows, at least five, before the draft scrolls inside it. [SOURCE: `composer_max_rows` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs`] [SOURCE: `chat_draft_drawn_rows` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs`] `Ctrl+J` adds a line feed, and so does a backslash before `Enter`, while a bare `Enter` sends the line, or queues it while a send is out. A stored message can hold line feeds too, which a bot reply brings (D10 in `contracts/decisions.md`). The queued line stands in the fixed block above the input and ends with `Alt+Up Take back`. On a narrow window the key leaves before the words of the message.

---

## 4. THE STATE INDEX

| # | State | Context | What the frame settles |
|---|-------|---------|------------------------|
| C1 | Chat, loading | `main` | The first transcript read, before any message exists. The composer is drawn at rest, so `Enter type` always types into a row on screen (Q125) |
| C2 | Chat, empty | `main` | A conversation file that does not exist or holds no line. The composer is ready |
| C3 | Chat, loaded | `main` | Four messages, two bots, so each turn names its speaker quiet on a head row of its own under a blank, the operator's turns opening on `❯` with their words on the `#221f1e` band across the whole width and the replies on the round mark `●`, and no head row carrying a clock, the day line naming the day |
| C4 | Chat, composing | `chat`, typing | The draft in the composer between its two rules |
| C5 | Chat, sending | `chat`, typing | The sent line standing as the operator's own turn before the bot's file has it, with `sending…` at its right end, and the working line ` ✻ Working… (3s)` in the fixed block above the input |
| C6 | Chat, reply arrived | `main` | The new reply under the human message, opening on the round mark `●` with its head row naming the speaker quiet and no clock on it, six messages now standing in the conversation |
| C7 | Chat, parked with its item id | `main` | The reply opening on the needs-you `?` with `needs you: `, and the item id inside the text |
| C8 | Chat, failed with its reason | `main` | The `×` mark, the reason inside the text and the stderr line on the notice row above the composer |
| C9 | Chat, redacted reply | `main` | The token drawn as stored on an ordinary reply |
| C10 | Chat, unanswered message | `main` | A human message with no reply and no send in flight, read back after a crash or from another process, drawn as any other operator turn because the head carries no reply state |
| C11 | Chat, stale with the rows kept | `main` | A failed read that keeps the last messages, `stale 2m` in the caption, the note under the messages and the stderr line with `r retry` on the notice row above the composer |
| C12 | Chat, load error with no rows | `main` | A failed first read: the body says the last read failed, the stderr line stands on the notice row and the composer is at rest under it. A refusal no typed line can fix draws the composer held, with the reason in place of `Message <bot>` (Q125) |

Every frame uses one data set, the screen's: clock `2026-11-25T21:14:04Z`, operator `ada`, bots `archive`, `digest`, `hello` and `nightly-report`, and the open item `20261125T211204Z-7c1e9a40` that the screen's inbox frame already lists for `hello`. [SOURCE: `4. THE FRAMES` in `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md`] The conversation is `hello`, whose default bot is `hello`.

---

## 5. THE FRAMES

Each section names the state, then draws it at 80x24 and at 120x40.

### Chat, loading

**80x24**

```text







                              hello · 4 bots ready
                           Loading the conversation.








  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text















                                                  hello · 4 bots ready
                                               Loading the conversation.
















  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, empty

**80x24**

```text

Today

21:12  ? asked you a question                                       Ctrl+T Steps

? hello asks                                                      Expires in 23h
  Ship the release?










  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

21:12  ? asked you a question                                                                               Ctrl+T Steps

? hello asks                                                                                              Expires in 23h
  Ship the release?


























  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, loaded

**80x24**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

21:12  ? asked you a question                                       Ctrl+T Steps

? hello asks                                                      Expires in 23h
  Ship the release?






  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

21:12  ? asked you a question                                                                               Ctrl+T Steps

? hello asks                                                                                              Expires in 23h
  Ship the release?






















  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, composing

**80x24**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

21:12  ? asked you a question                                       Ctrl+T Steps

? hello asks                                                      Expires in 23h
  Ship the release?






  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────
 ❯ is the release ready?
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

21:12  ? asked you a question                                                                               Ctrl+T Steps

? hello asks                                                                                              Expires in 23h
  Ship the release?






















  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ is the release ready?
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, sending

**80x24**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

 ❯ is the release ready?

21:12  ? asked you a question                                       Ctrl+T Steps

? hello asks                                                      Expires in 23h
  Ship the release?

 ❯ is the release ready?                                                sending…
  Ctrl+] brings it back · typing does not answer the question

 ✻ Working… (3s)

────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

 ❯ is the release ready?

21:12  ? asked you a question                                                                               Ctrl+T Steps

? hello asks                                                                                              Expires in 23h
  Ship the release?

 ❯ is the release ready?                                                                                        sending…
















  Ctrl+] brings it back · typing does not answer the question

 ✻ Working… (3s)

────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, reply arrived

**80x24**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

 ❯ is the release ready?

21:12  ? asked you a question                                       Ctrl+T Steps

 ● Yes. CI is green and the changelog is merged.

? hello asks                                                      Expires in 23h
  Ship the release?


  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

 ❯ is the release ready?

21:12  ? asked you a question                                                                               Ctrl+T Steps

 ● Yes. CI is green and the changelog is merged.

? hello asks                                                                                              Expires in 23h
  Ship the release?


















  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, parked with its item id

**80x24**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

 ❯ is the release ready?

21:12  ? asked you a question                                       Ctrl+T Steps

? hello asks                                                      Expires in 23h
  Ship the release?




  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

 ❯ is the release ready?

21:12  ? asked you a question                                                                               Ctrl+T Steps

? hello asks                                                                                              Expires in 23h
  Ship the release?




















  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, failed with its reason

**80x24**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

 ❯ is the release ready?

21:12  ? asked you a question                                       Ctrl+T Steps

 × failed: executor exited 1

? hello asks                                                      Expires in 23h
  Ship the release?

× bots: chat --message exited 1: executor exited 1 · Enter Type
  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

 ❯ is the release ready?

21:12  ? asked you a question                                                                               Ctrl+T Steps

 × failed: executor exited 1

? hello asks                                                                                              Expires in 23h
  Ship the release?

















× bots: chat --message exited 1: executor exited 1 · Enter Type
  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, redacted reply

**80x24**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

21:12  ? asked you a question                                       Ctrl+T Steps

 ❯ where is the release token kept?

 ● It is [redacted: release-token], kept in the vault.

? hello asks                                                      Expires in 23h
  Ship the release?


  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

21:12  ? asked you a question                                                                               Ctrl+T Steps

 ❯ where is the release token kept?

 ● It is [redacted: release-token], kept in the vault.

? hello asks                                                                                              Expires in 23h
  Ship the release?


















  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, unanswered message

**80x24**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

 ❯ is the release ready?

21:12  ? asked you a question                                       Ctrl+T Steps

? hello asks                                                      Expires in 23h
  Ship the release?




  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

 ❯ is the release ready?

21:12  ? asked you a question                                                                               Ctrl+T Steps

? hello asks                                                                                              Expires in 23h
  Ship the release?




















  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, stale with the rows kept

**80x24**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

21:12  ? asked you a question                                       Ctrl+T Steps

? hello asks                                                      Expires in 23h
  Ship the release?

  Messages from the last successful read stay on screen.



× bots: chat --transcript --json exited 1: conversation file … · Ctrl+P refresh
  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────
Updated 2m ago                            ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

 ❯ what changed on main since yesterday?

 ● Three merges: the lint fix, the changelog and the CI cache bump.

21:12  ? asked you a question                                                                               Ctrl+T Steps

? hello asks                                                                                              Expires in 23h
  Ship the release?

  Messages from the last successful read stay on screen.



















× bots: chat --transcript --json exited 1: conversation file unreadable · Ctrl+P refresh
  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
Updated 2m ago                                                                    ? digest needs you · /bots or Option+N

```

### Chat, load error with no rows

**80x24**

```text





                              Could not load hello
     bots: chat --transcript --json exited 1: conversation file unreadable
                         Ctrl+P refresh · Ctrl+P fields

                            Tab            bots list
                            ?              every key
                            / Ctrl+P       commands





  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text













                                                  Could not load hello
                         bots: chat --transcript --json exited 1: conversation file unreadable
                                             Ctrl+P refresh · Ctrl+P fields

                                                Tab            bots list
                                                ?              every key
                                                / Ctrl+P       commands













  Ctrl+] brings it back · typing does not answer the question

────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Message hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

---

## 6. WHAT THE FRAMES DO NOT SHOW

| Not shown | Why, and where it is settled |
|-----------|------------------------------|
| Colour | As in the screen: meaning is in the glyph and the label, so a Mono frame is the same frame with every colour reset. [SOURCE: `5. WHAT THE FRAMES DO NOT SHOW` in `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md`] |
| The cursor in the composer | Drawn as `❯ ` before the draft, the composer's prompt glyph. The real cursor sits after the last character. [SOURCE: `5. WHAT THE FRAMES DO NOT SHOW` in `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md`] |
| A scrolled transcript | `↑` and `↓` move the window one line and `PgUp` and `PgDn` one window less a line, so the first line the window drew stays in view, in the `main` context. Both count from the line the window at rest ends on, which under a turn too tall for the window is not the transcript's last line, and neither rests on the lines that marker hides. A new message moves the window back to the bottom only when it was already at the bottom, so reading an older message is never interrupted |
| The palette over the bot page | The screen's palette frame, unchanged, because the palette is reached from `main` only. [SOURCE: `Palette and help, filtered` in `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md`] |
| A send refused before anything was appended | The refused words stand as a failed turn behind the operator's turn mark with the reason and `Enter sends it again` under them, and the text is back in the input. `key-map-delta.md` section 4 has the rule |
| Quitting while a send is out | The screen exits at once and draws nothing more. The run goes on and its reply lands in the file, as `pane-contract.md` section 5 says, and the next open draws C6, C7 or C8 |
| The too-small screen | The screen's own frame, unchanged |

---

## 7. SOURCES

| What the frame follows | Pointer |
|------------------------|---------|
| The whole-terminal page and its rows | [SOURCE: `body_rect` in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs`] |
| The placeholder these frames replace | The Chat placeholder frame of the first screen design, which these frames replaced, so the screen design no longer holds it |
| The five pane states and the stale title | [SOURCE: `2. THE FIVE STATES EVERY DATA PANE SHARES` in `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/component-inventory.md`] |
| A transcript and a composer in one split body | [SOURCE: `draw` in `specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/render.rs`] |
| A one-line draft with a history | [SOURCE: `Composer` in `specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/composer.rs`] [SOURCE: `take_for_send` in `specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/composer.rs`] |
| The message record a turn reads | `contracts/records.md` section 10 |
| The parked and failed text forms | `contracts/records.md` section 10 and section 17 |
| The unanswered rule | `contracts/cli-json.md` section 3.1 |
