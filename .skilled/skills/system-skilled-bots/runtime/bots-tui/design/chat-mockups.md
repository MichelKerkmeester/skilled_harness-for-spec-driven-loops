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

Every frame below is a state the bot page can be in, drawn at the two sizes the terminal screen fixes. The frames replace the one placeholder frame the screen draws today. [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md:311-386] A frame is a contract in the same sense the screen's frames are: the build draws cells and decides no layout.

The frames are ours. openhuman's composer is a design reference for the draft line and its history, and its client is GPL-3.0-only, so no frame reproduces its text or code. [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/composer.rs:45-53] [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/LICENSE:1-2]

---

## 2. THE FRAME GRAMMAR

A conversation is the whole terminal: no header line, no status bar and no rule but the input's two, at every width. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs:152-160] The screens that keep the bands split the frame into the header line, the body and the status bar, with the rule under the header line on a row of its own from 24 rows. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs:60-80] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:24] On those screens the body is 21 rows at 80x24 and 37 at 120x40, and a ruled page spends two of them on its own edges and one on the rule under the title row, leaving 18 text rows at 80x24 and 34 at 120x40, which is what the screen's `body_rows()` gives there. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs:595-624] A conversation's `body_rows()` is the whole terminal. The page draws no box and no row above its transcript: no tab row, no schedule line and no name row stands there. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:236-250] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs:1291-1305]

| Page row | 80x24 | 120x40 | Content |
|----------|-------|--------|---------|
| Transcript window | 1 to 19 | 1 to 35 | The newest turns that fit, bottom aligned, opening on the page's first row, with the working line and the notice row under them when they draw |
| Composer's top rule | 20 | 36 | A full-width grey rule carrying the `stash` word while a draft is set aside and the count of the draft rows above the window, `↑ <n> more lines` |
| Composer | 21 | 37 | A blank, `❯` and a blank, then the draft, or `Message <bot>` at rest and `Answer <bot>` while a question of the bot waits, over the rows the draft wraps to, each later row opening on three blanks |
| Composer's bottom rule | 22 | 38 | A full-width grey rule carrying the count of the draft rows below the window, `↓ <n> more lines` |
| Footer's first line | 23 | 39 | The checkout folder with the branch and the shown bot's name, else the warning or the read age, with the cue for another bot that waits at the right edge |
| Footer's second line | 24 | 40 | The tokens in, the tokens out and the cost of the shown bot's last run at the left, the model at the right |

Each draft row past the first takes one row from the transcript window, up to `composer_max_rows`, 30 percent of the terminal rows and at least five, so twelve at 40 rows and seven at 24, and only while the window keeps three rows. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:536-551] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:68-73] On the screens that keep the bands a body under nine rows (`COMPOSER_FRAMED_ROWS`) keeps the bare `❯` row, and a conversation draws its input between two rules whatever the height. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:66] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:170-176] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:189-208]

No bots panel stands beside the page at any width: the bots list opens as a layer over the whole terminal, and the page keeps every row under it. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs:82-100] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs:202-203]

The page never splits: the timeline and the composer take the whole page at every width, and no detail region stands beside them. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs:152-160] The facts about the conversation and its newest bot message are a panel the `d` key draws over the page above the composer on a conversation, because no row of keys stands there to name its way back. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs:593-636]

A conversation keeps no status bar: its last rows are the input's lower rule and the footer's two quiet lines, and a status line takes the footer's first line whole while one stands. The counts stand on the bots list's group headings, and on the screens that keep a bar the page draws no status line under its composer. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs:1027-1036] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:201-208]

Trailing blanks are trimmed, as in the screen's mockups. [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md:39] Each frame is exactly 24 or 40 lines and no line is wider than its width, which is what the frame loader checks. The input's two rules run the full width when a composer draws, and only a page with no composer can fall short of its width. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs:1355-1375]

---

## 3. HOW ONE MESSAGE DRAWS

A message is a turn: its head, then its text lines, and one blank line stands between two turns. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:541-588] The head reads `<clock>  <speaker>`, the clock in the muted ink in its own column and the speaker in bold, `You` for the operator and the bot's shown name for a reply. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs:32-70] The text is the stored `text` split on each line feed, made printable and wrapped to a text column that leaves the seven cells before the speaker's column and grows to 100 columns at most, so a reply keeps its paragraph breaks (D10 in `contracts/decisions.md`). [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:463-500] A reply's markdown renders as structure, and its lines after the first stand at the speaker's column under its text. The message record and its nine keys are `contracts/records.md` section 10.

| Message | Head | Text lines | How the pane knows |
|---------|------|------------|--------------------|
| Human message | `<clock>  You`, on the band across the whole width | the words at the speaker's column on the `#373737` band, with no mark in front of them | `role` is `human` |
| Human message with no later bot message, no send in flight | as above | as above, with nothing on the turn saying no reply came | `role` is `human` and no bot message follows it in file order, which is the unanswered rule of `contracts/cli-json.md` section 3.1 |
| Human message whose send is in flight | as above | as above, then the working line `<spinner> <bot> · <step>… <t> · Esc to stop` under the transcript | The pane sent it and its `ChatSent` result has not landed |
| Human message the CLI refused | none, so the refused words stand under the last turn | the words at the speaker's column, then `  × <reason>` with `back in the input · Enter sends it again` at its right while it fits | The refusal is kept as a failed turn of this conversation |
| Bot message, a reply | `<clock>  <bot>` | the words at the speaker's column, with no mark in front of them | `role` is `bot` and `text` starts with neither fixed form below |
| Bot message, a parked question | `<clock>  <bot>` | `? needs you: <text>`, the mark in the needs-you ink | `text` starts with `needs you: `, the fixed form of `contracts/records.md` section 10 |
| Bot message, a failed run | `<clock>  <bot>` | `× failed: <reason>`, the mark on the failed chip where the look draws one | `text` starts with `failed: `, the same section's second fixed form |
| Bot message, a run the operator stopped | `<clock>  <bot>` | `⊘ stopped by you`, in the muted ink | `text` is `failed: stopped-by-operator` |
| Bot message, an empty reply | `<clock>  <bot>` | `(empty reply)` in the muted ink | `text` is blank |
| Bot message, a redacted reply | `<clock>  <bot>` | as a reply | Nothing. The `[redacted: <name>]` token is drawn as stored |
| A role this build does not know | `<clock>  <role>`, the role as stored | `◇ <text>` | `role` is neither `human` nor `bot` |

The marks are the crate's glyph sheet: `?` needs you in its own ink, `×` failed, `⊘` stopped and `◇` unknown, each with its ASCII stand-in (`!`, `x`, `-` and `?`). [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs:155-195] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs:216-262] A reply hangs its state mark in the gap before the speaker's column and the operator's turn leaves that space blank, so the words of both start in the same column. `<bot>` is the bot's shown name, its alias or else its id.

A window at rest that cannot hold every turn drops whole turns from the top and draws `  ↑ <n> lines above · PgUp` in their place, followed by a blank line, so no turn is ever drawn without its head. A window scrolled up instead fills every row it has: under the marker and its blank come the lines above the scroll position, cut by line rather than at the start of a turn, so one notch of the wheel moves the text by one line, and then the blank and the `↓ <n> newer messages · Jump to bottom · End` marker that lead back down, which reads `↓ Jump to bottom · End` when no whole message is below. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:684-698] The upper marker counts display lines, because one notch of the scroll moves the window by one line, and after a separator it names the newest operator line among the turns wholly above the window, in the muted facts ink and clipped to the row. Where only lines of the first message stand above the window the marker names no operator line, reading `  ↑ <n> lines above · PgUp`, which a narrow row shortens to `  ↑ <n> lines above` and then `  ↑ <n>`. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/scroll_marker.rs:53-112] Under a turn too tall for the window the last row reads `  ↓ <n> more lines · Ctrl+O read all`.

The composer wraps the draft and draws the rows around the caret, so the character being typed is always on screen, and it grows to 30 percent of the terminal rows, at least five, before the draft scrolls inside it. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:68-73] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:536-551] `Ctrl+J` adds a line feed, and so does a backslash before `Enter`, while a bare `Enter` sends the line, or queues it while a send is out. A stored message can hold line feeds too, which a bot reply brings (D10 in `contracts/decisions.md`).

---

## 4. THE STATE INDEX

| # | State | Context | What the frame settles |
|---|-------|---------|------------------------|
| C1 | Chat, loading | `main` | The first transcript read, before any message exists. The composer is drawn at rest, so `Enter type` always types into a row on screen (Q125) |
| C2 | Chat, empty | `main` | A conversation file that does not exist or holds no line. The composer is ready |
| C3 | Chat, loaded | `main` | Four messages, two bots, the operator's turns on the grey band with no mark in front of the words, the replies opening on their mark where they carry one and each turn opening on its clock and speaker |
| C4 | Chat, composing | `chat`, typing | The draft in the composer between its two rules |
| C5 | Chat, sending | `chat`, typing | The human message already appended, the `working… 3s · Esc to stop` line under it, `· working` in the caption and `Enter queue` in place of `Enter send` in the footer |
| C6 | Chat, reply arrived | `main` | The new reply under the human message, its head reading the clock `21:14` and the count at 6 |
| C7 | Chat, parked with its item id | `main` | The reply opening on the needs-you `?` with `needs you: `, and the item id inside the text |
| C8 | Chat, failed with its reason | `main` | The `×` mark, the reason inside the text and the stderr line on the notice row above the composer |
| C9 | Chat, redacted reply | `main` | The token drawn as stored on an ordinary reply |
| C10 | Chat, unanswered message | `main` | A human message with no reply and no send in flight, read back after a crash or from another process, drawn as any other operator turn because the head carries no reply state |
| C11 | Chat, stale with the rows kept | `main` | A failed read that keeps the last messages, `stale 2m` in the caption, the note under the messages and the stderr line with `r retry` on the notice row above the composer |
| C12 | Chat, load error with no rows | `main` | A failed first read: the body says the last read failed, the stderr line stands on the notice row and the composer is at rest under it. A refusal no typed line can fix draws the composer held, with the reason in place of `Message <bot>` (Q125) |

Every frame uses one data set, the screen's: clock `2026-11-25T21:14:04Z`, operator `ada`, bots `archive`, `digest`, `hello` and `nightly-report`, and the open item `20261125T211204Z-7c1e9a40` that the screen's inbox frame already lists for `hello`. [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md:159-175] The conversation is `hello`, whose default bot is `hello`.

---

## 5. THE FRAMES

Each section names the state, then draws it at 80x24 and at 120x40.

### Chat, loading

**80x24**

```text








                              hello · 4 bots ready
                           Loading the conversation.









────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text
















                                                  hello · 4 bots ready
                                               Loading the conversation.

















────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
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












────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

21:12  ? asked you a question                                                                               Ctrl+T Steps

? hello asks                                                                                              Expires in 23h
  Ship the release?




























────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, loaded

**80x24**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  ? asked you a question                                       Ctrl+T Steps

? hello asks                                                      Expires in 23h
  Ship the release?






────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  ? asked you a question                                                                               Ctrl+T Steps

? hello asks                                                                                              Expires in 23h
  Ship the release?






















────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, composing

**80x24**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  ? asked you a question                                       Ctrl+T Steps

? hello asks                                                      Expires in 23h
  Ship the release?






────────────────────────────────────────────────────────────────────────────────
 ❯ is the release ready?
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  ? asked you a question                                                                               Ctrl+T Steps

? hello asks                                                                                              Expires in 23h
  Ship the release?






















────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ is the release ready?
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, sending

**80x24**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  You
       is the release ready?

21:12  ? asked you a question                                       Ctrl+T Steps

? hello asks                                                      Expires in 23h
  Ship the release?

21:14  ⠦ working 3s

────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  You
       is the release ready?

21:12  ? asked you a question                                                                               Ctrl+T Steps

? hello asks                                                                                              Expires in 23h
  Ship the release?

21:14  ⠦ working 3s

















────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, reply arrived

**80x24**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  You
       is the release ready?

21:12  ? asked you a question                                       Ctrl+T Steps

21:14  hello
       Yes. CI is green and the changelog is merged.

? hello asks                                                      Expires in 23h
  Ship the release?
────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  You
       is the release ready?

21:12  ? asked you a question                                                                               Ctrl+T Steps

21:14  hello
       Yes. CI is green and the changelog is merged.

? hello asks                                                                                              Expires in 23h
  Ship the release?
















────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, parked with its item id

**80x24**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  You
       is the release ready?

21:12  ? asked you a question                                       Ctrl+T Steps

? hello asks                                                      Expires in 23h
  Ship the release?



────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  You
       is the release ready?

21:12  ? asked you a question                                                                               Ctrl+T Steps

? hello asks                                                                                              Expires in 23h
  Ship the release?



















────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, failed with its reason

**80x24**

```text
Today                                                            PgUp  1 earlier

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  You
       is the release ready?

21:12  ? asked you a question                                       Ctrl+T Steps

21:12  hello
     × failed: executor exited 1

? hello asks                                                      Expires in 23h
  Ship the release?
× bots: chat --message exited 1: executor exited 1 · Enter Type
────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  You
       is the release ready?

21:12  ? asked you a question                                                                               Ctrl+T Steps

21:12  hello
     × failed: executor exited 1

? hello asks                                                                                              Expires in 23h
  Ship the release?















× bots: chat --message exited 1: executor exited 1 · Enter Type
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, redacted reply

**80x24**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  ? asked you a question                                       Ctrl+T Steps

21:12  You
       where is the release token kept?

21:13  hello
       It is [redacted: release-token], kept in the vault.

? hello asks                                                      Expires in 23h
  Ship the release?
────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  ? asked you a question                                                                               Ctrl+T Steps

21:12  You
       where is the release token kept?

21:13  hello
       It is [redacted: release-token], kept in the vault.

? hello asks                                                                                              Expires in 23h
  Ship the release?
















────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, unanswered message

**80x24**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  You
       is the release ready?

21:12  ? asked you a question                                       Ctrl+T Steps

? hello asks                                                      Expires in 23h
  Ship the release?



────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
hello                                     ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  You
       is the release ready?

21:12  ? asked you a question                                                                               Ctrl+T Steps

? hello asks                                                                                              Expires in 23h
  Ship the release?



















────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

### Chat, stale with the rows kept

**80x24**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  ? asked you a question                                       Ctrl+T Steps

? hello asks                                                      Expires in 23h
  Ship the release?

  Messages from the last successful read stay on screen.



× bots: chat --transcript --json exited 1: conversation file … · Ctrl+P refresh
────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
Updated 2m ago                            ? digest needs you · /bots or Option+N

```

**120x40**

```text

Today

21:02  You
       what changed on main since yesterday?

21:03  hello
       Three merges: the lint fix, the changelog and the CI cache bump.

21:12  ? asked you a question                                                                               Ctrl+T Steps

? hello asks                                                                                              Expires in 23h
  Ship the release?

  Messages from the last successful read stay on screen.



















× bots: chat --transcript --json exited 1: conversation file unreadable · Ctrl+P refresh
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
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






────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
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














────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
hello                                                                             ? digest needs you · /bots or Option+N

```

---

## 6. WHAT THE FRAMES DO NOT SHOW

| Not shown | Why, and where it is settled |
|-----------|------------------------------|
| Colour | As in the screen: meaning is in the glyph and the label, so a Mono frame is the same frame with every colour reset. [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md:927] |
| The cursor in the composer | Drawn as `❯ ` before the draft, the composer's prompt glyph. The real cursor sits after the last character. [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md:929] |
| A scrolled transcript | `↑` and `↓` move the window one line and `PgUp` and `PgDn` one window less a line, so the first line the window drew stays in view, in the `main` context. Both count from the line the window at rest ends on, which under a turn too tall for the window is not the transcript's last line, and neither rests on the lines that marker hides. A new message moves the window back to the bottom only when it was already at the bottom, so reading an older message is never interrupted |
| The palette over the bot page | The screen's palette frame, unchanged, because the palette is reached from `main` only. [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md:755] |
| A send refused before anything was appended | The refused words stand as a failed turn behind the operator's turn mark with the reason and `Enter sends it again` under them, and the text is back in the input. `key-map-delta.md` section 4 has the rule |
| Quitting while a send is out | The screen exits at once and draws nothing more. The run goes on and its reply lands in the file, as `pane-contract.md` section 5 says, and the next open draws C6, C7 or C8 |
| The too-small screen | The screen's own frame, unchanged |

---

## 7. SOURCES

| What the frame follows | Pointer |
|------------------------|---------|
| The whole-terminal page and its rows | [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs:152-160] |
| The placeholder these frames replace | The Chat placeholder frame of the first screen design, which these frames replaced, so the screen design no longer holds it |
| The five pane states and the stale title | [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/component-inventory.md:45-61] |
| A transcript and a composer in one split body | [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/render.rs:20-40] |
| A one-line draft with a history | [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/composer.rs:45-53] [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/composer.rs:157-196] |
| The message record a turn reads | `contracts/records.md` section 10 |
| The parked and failed text forms | `contracts/records.md` section 10 and section 17 |
| The unanswered rule | `contracts/cli-json.md` section 3.1 |
