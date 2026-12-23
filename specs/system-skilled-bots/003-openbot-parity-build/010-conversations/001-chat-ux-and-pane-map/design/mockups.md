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

The frame is three bands: the header line, the body and the status bar, with the rule under the header line on a row of its own from 24 rows. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs:63-83] The body is 21 rows at 80x24 and 37 at 120x40. A ruled page spends two of them on its own edges and one on the rule under the title row, leaving 18 text rows at 80x24 and 34 at 120x40, which is what the screen's `body_rows()` gives. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs:483-492] The page draws no box: its open-bot tab row stands on the row a top edge would take, above the conversation. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs:656-757] A tab only decides which bot the page shows.

| Page text row | 80x24 | 120x40 | Content |
|----------|-------|--------|---------|
| Open-bot tab row | 1 | 1 | One tab per open bot in the order opened: its state glyph, the bot's shown name and a `×` close mark, the shown tab in reverse video. A narrow row windows whole tabs around the shown one and counts the hidden ones `‹N` and `N›` at its ends |
| Schedule line | 2 | 2 | `Schedule   <summary>`, with `Next <time>` once a next fire is known. A scheduled bot ends the row with `e Edit  p Pause`, or `p Resume` while it is paused. A bot that runs only when asked reads `On demand`. The row draws once the timeline read lets it draw |
| Transcript window | 3 to 17 | 3 to 33 | The newest turns that fit, bottom aligned, with the working line and the notice row under them when they draw |
| Composer's top edge | 18 | 34 | A plain grey rule filled to the column width, carrying the `stash` word while the draft holds one, the hidden-row counts of a long draft and the shown bot's name in capitals at its far end, each field dropped from the left as the width runs out |
| Composer | 19 | 35 | `❯ ` and the draft, or `❯ Message <bot>` at rest, `❯ Answer <bot>` while a question of the bot waits, over the rows the draft wraps to, with its side cells blank |
| Composer's bottom edge | 20 | 36 | `────`, a plain grey rule filled to the column width, drawn only in a tall body |

Each draft row past the first takes one row from the transcript window, up to six draft rows (`COMPOSER_MAX_ROWS`), and only while the window keeps three rows. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:352-365] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:102] A body under nine rows (`COMPOSER_FRAMED_ROWS`) keeps the bare `❯` row, with no frame and no bot name. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs:123-125]

At 120x40 the bots panel, drawn from 60 columns (`RULED_SIDEBAR_FROM`) and 30 columns wide at that width because it takes three tenths of the terminal clamped to 25 through 40, stands left of the page behind a `│` divider, and the page keeps the same rows beside it. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:34-41] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs:548-561]

The page never splits: the tab row, the schedule line, the timeline and the composer take the whole page at every width, and no detail region stands beside them. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs:677-757] The facts about the conversation and its newest bot message are a panel the `d` key docks under the transcript, because the transcript has no selected row.

The status bar keeps the frame's last row and counts nothing: it draws the bound keys at its left and one status line at its right. The counts stand on the bots panel's group headings, and the page draws no status line under its composer, because the keys live on that one bar.

Trailing blanks are trimmed, as in the screen's mockups. [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md:39] Each frame is exactly 24 or 40 lines and no line is wider than its width, which is what the frame loader checks. Since the pane draws no full-width rule, a frame's longest line can fall short of its width.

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

The composer wraps the draft and draws the rows around the caret, so the character being typed is always on screen, and it grows to six rows (`COMPOSER_MAX_ROWS`) before the draft scrolls inside it. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs:102] `Ctrl+J` adds a line feed, and so does a backslash before `Enter`, while a bare `Enter` sends the line, or queues it while a send is out. A stored message can hold line feeds too, which a bot reply brings (D10 in `contracts/decisions.md`).

---

## 4. THE STATE INDEX

| # | State | Context | What the frame settles |
|---|-------|---------|------------------------|
| C1 | Chat, loading | `main` | The first transcript read, before any message exists. The composer is drawn at rest, so `Enter type` always types into a row on screen (Q125) |
| C2 | Chat, empty | `main` | A conversation file that does not exist or holds no line. The composer is ready |
| C3 | Chat, loaded | `main` | Four messages, two bots, the operator's turns on the grey band with no mark in front of the words, the replies opening on their mark where they carry one and each turn opening on its clock and speaker |
| C4 | Chat, composing | `chat`, typing | The draft in the composer and the typing footer |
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
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │  ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │
  ? digest               │
     9m  Which channel?  │
❯ ? hello                │
     2m  Ship the relea… │
                         │
 FAILED  1               │
  × nightly-report       │                 hello · 4 bots ready
     4m  error           │              Loading the conversation.
                         │
 IDLE  1                 │
  ○ archive              │
     disabled            │
                         │
                         │
                         │
                         │ ────────────────────────────────────────────────────
                         │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

**120x40**

```text
 BOTS    2 need you  1 failed                                                                      Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │  ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                          │
     9m  Which channel?             │
❯ ? hello                           │
     2m  Ship the release?          │
                                    │
 FAILED  1                          │
  × nightly-report                  │
     4m  error                      │
                                    │
 IDLE  1                            │
  ○ archive                         │
     disabled                       │
                                    │
                                    │
                                    │                               hello · 4 bots ready
                                    │                             Loading the conversation.
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

### Chat, empty

**80x24**

```text
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │  ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │
  ? digest               │ Today
     9m  Which channel?  │
❯ ? hello                │ 21:12  ? asked you a question           Ctrl+T Steps
     2m  Ship the relea… │
                         │ ? hello asks                          Expires in 23h
 FAILED  1               │   Ship the release?
  × nightly-report       │
     4m  error           │
                         │
 IDLE  1                 │
  ○ archive              │
     disabled            │
                         │
                         │
                         │
                         │ ────────────────────────────────────────────────────
                         │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

**120x40**

```text
 BOTS    2 need you  1 failed                                                                      Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │  ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                          │ Today
     9m  Which channel?             │
❯ ? hello                           │ 21:12  ? asked you a question                                        Ctrl+T Steps
     2m  Ship the release?          │
                                    │ ? hello asks                                                       Expires in 23h
 FAILED  1                          │   Ship the release?
  × nightly-report                  │
     4m  error                      │
                                    │
 IDLE  1                            │
  ○ archive                         │
     disabled                       │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

### Chat, loaded

**80x24**

```text
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │  ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │
  ? digest               │ Today
     9m  Which channel?  │
❯ ? hello                │ 21:02  You
     2m  Ship the relea… │        what changed on main since yesterday?
                         │
 FAILED  1               │ 21:03  hello
  × nightly-report       │        Three merges: the lint fix, the changelog and
     4m  error           │        the CI cache bump.
                         │
 IDLE  1                 │ 21:12  ? asked you a question           Ctrl+T Steps
  ○ archive              │
     disabled            │ ? hello asks                          Expires in 23h
                         │   Ship the release?
                         │
                         │
                         │ ────────────────────────────────────────────────────
                         │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

**120x40**

```text
 BOTS    2 need you  1 failed                                                                      Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │  ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                          │ Today
     9m  Which channel?             │
❯ ? hello                           │ 21:02  You
     2m  Ship the release?          │        what changed on main since yesterday?
                                    │
 FAILED  1                          │ 21:03  hello
  × nightly-report                  │        Three merges: the lint fix, the changelog and the CI cache bump.
     4m  error                      │
                                    │ 21:12  ? asked you a question                                        Ctrl+T Steps
 IDLE  1                            │
  ○ archive                         │ ? hello asks                                                       Expires in 23h
     disabled                       │   Ship the release?
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

### Chat, composing

**80x24**

```text
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │  ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │
  ? digest               │ Today
     9m  Which channel?  │
❯ ? hello                │ 21:02  You
     2m  Ship the relea… │        what changed on main since yesterday?
                         │
 FAILED  1               │ 21:03  hello
  × nightly-report       │        Three merges: the lint fix, the changelog and
     4m  error           │        the CI cache bump.
                         │
 IDLE  1                 │ 21:12  ? asked you a question           Ctrl+T Steps
  ○ archive              │
     disabled            │ ? hello asks                          Expires in 23h
                         │   Ship the release?
                         │
                         │
                         │ ────────────────────────────────────────────────────
                         │ ❯ is the release ready?
────────────────────────────────────────────────────────────────────────────────
 WRITE    Enter Answer    Esc Read    Tab Bots
```

**120x40**

```text
 BOTS    2 need you  1 failed                                                                      Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │  ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                          │ Today
     9m  Which channel?             │
❯ ? hello                           │ 21:02  You
     2m  Ship the release?          │        what changed on main since yesterday?
                                    │
 FAILED  1                          │ 21:03  hello
  × nightly-report                  │        Three merges: the lint fix, the changelog and the CI cache bump.
     4m  error                      │
                                    │ 21:12  ? asked you a question                                        Ctrl+T Steps
 IDLE  1                            │
  ○ archive                         │ ? hello asks                                                       Expires in 23h
     disabled                       │   Ship the release?
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ ❯ is the release ready?
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 WRITE    Enter Answer    Esc Read    Tab Bots
```

### Chat, sending

**80x24**

```text
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │  ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │   ↑ 5 lines above · PgUp · what changed on main sin…
  ? digest               │
     9m  Which channel?  │
❯ ? hello                │ 21:03  hello
     2m  Ship the relea… │        Three merges: the lint fix, the changelog and
                         │        the CI cache bump.
 FAILED  1               │
  × nightly-report       │ 21:12  You
     4m  error           │        is the release ready?
                         │
 IDLE  1                 │ 21:12  ? asked you a question           Ctrl+T Steps
  ○ archive              │
     disabled            │ ? hello asks                          Expires in 23h
                         │   Ship the release?
                         │
                         │ 21:14  ⠦ working 3s
                         │ ────────────────────────────────────────────────────
                         │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
 WRITE    Enter Queue    Esc Read    Ctrl+C Stop    Tab Bots    / Commands
```

**120x40**

```text
 BOTS    2 need you  1 failed                                                                      Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │  ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                          │ Today
     9m  Which channel?             │
❯ ? hello                           │ 21:02  You
     2m  Ship the release?          │        what changed on main since yesterday?
                                    │
 FAILED  1                          │ 21:03  hello
  × nightly-report                  │        Three merges: the lint fix, the changelog and the CI cache bump.
     4m  error                      │
                                    │ 21:12  You
 IDLE  1                            │        is the release ready?
  ○ archive                         │
     disabled                       │ 21:12  ? asked you a question                                        Ctrl+T Steps
                                    │
                                    │ ? hello asks                                                       Expires in 23h
                                    │   Ship the release?
                                    │
                                    │ 21:14  ⠦ working 3s
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 WRITE    Enter Queue    Esc Read    Ctrl+C Stop    Tab Bots    / Commands
```

### Chat, reply arrived

**80x24**

```text
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │  ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │   ↑ 6 lines above · PgUp · what changed on main sin…
  ? digest               │
     9m  Which channel?  │ 21:03  hello
❯ ? hello                │        Three merges: the lint fix, the changelog and
     2m  Ship the relea… │        the CI cache bump.
                         │
 FAILED  1               │ 21:12  You
  × nightly-report       │        is the release ready?
     4m  error           │
                         │ 21:12  ? asked you a question           Ctrl+T Steps
 IDLE  1                 │
  ○ archive              │ 21:14  hello
     disabled            │        Yes. CI is green and the changelog is merged.
                         │
                         │ ? hello asks                          Expires in 23h
                         │   Ship the release?
                         │ ────────────────────────────────────────────────────
                         │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

**120x40**

```text
 BOTS    2 need you  1 failed                                                                      Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │  ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                          │ Today
     9m  Which channel?             │
❯ ? hello                           │ 21:02  You
     2m  Ship the release?          │        what changed on main since yesterday?
                                    │
 FAILED  1                          │ 21:03  hello
  × nightly-report                  │        Three merges: the lint fix, the changelog and the CI cache bump.
     4m  error                      │
                                    │ 21:12  You
 IDLE  1                            │        is the release ready?
  ○ archive                         │
     disabled                       │ 21:12  ? asked you a question                                        Ctrl+T Steps
                                    │
                                    │ 21:14  hello
                                    │        Yes. CI is green and the changelog is merged.
                                    │
                                    │ ? hello asks                                                       Expires in 23h
                                    │   Ship the release?
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

### Chat, parked with its item id

**80x24**

```text
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │  ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │ Today                                PgUp  1 earlier
  ? digest               │
     9m  Which channel?  │ 21:02  You
❯ ? hello                │        what changed on main since yesterday?
     2m  Ship the relea… │
                         │ 21:03  hello
 FAILED  1               │        Three merges: the lint fix, the changelog and
  × nightly-report       │        the CI cache bump.
     4m  error           │
                         │ 21:12  You
 IDLE  1                 │        is the release ready?
  ○ archive              │
     disabled            │ 21:12  ? asked you a question           Ctrl+T Steps
                         │
                         │ ? hello asks                          Expires in 23h
                         │   Ship the release?
                         │ ────────────────────────────────────────────────────
                         │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

**120x40**

```text
 BOTS    2 need you  1 failed                                                                      Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │  ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                          │ Today
     9m  Which channel?             │
❯ ? hello                           │ 21:02  You
     2m  Ship the release?          │        what changed on main since yesterday?
                                    │
 FAILED  1                          │ 21:03  hello
  × nightly-report                  │        Three merges: the lint fix, the changelog and the CI cache bump.
     4m  error                      │
                                    │ 21:12  You
 IDLE  1                            │        is the release ready?
  ○ archive                         │
     disabled                       │ 21:12  ? asked you a question                                        Ctrl+T Steps
                                    │
                                    │ ? hello asks                                                       Expires in 23h
                                    │   Ship the release?
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

### Chat, failed with its reason

**80x24**

```text
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │  ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │   ↑ 7 lines above · PgUp · what changed on main sin…
  ? digest               │
     9m  Which channel?  │        Three merges: the lint fix, the changelog and
❯ ? hello                │        the CI cache bump.
     2m  Ship the relea… │
                         │ 21:12  You
 FAILED  1               │        is the release ready?
  × nightly-report       │
     4m  error           │ 21:12  ? asked you a question           Ctrl+T Steps
                         │
 IDLE  1                 │ 21:12  hello
  ○ archive              │      × failed: executor exited 1
     disabled            │
                         │ ? hello asks                          Expires in 23h
                         │   Ship the release?
                         │ × bots: chat --message exited 1: exec… · Enter Type
                         │ ────────────────────────────────────────────────────
                         │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

**120x40**

```text
 BOTS    2 need you  1 failed                                                                      Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │  ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                          │ Today
     9m  Which channel?             │
❯ ? hello                           │ 21:02  You
     2m  Ship the release?          │        what changed on main since yesterday?
                                    │
 FAILED  1                          │ 21:03  hello
  × nightly-report                  │        Three merges: the lint fix, the changelog and the CI cache bump.
     4m  error                      │
                                    │ 21:12  You
 IDLE  1                            │        is the release ready?
  ○ archive                         │
     disabled                       │ 21:12  ? asked you a question                                        Ctrl+T Steps
                                    │
                                    │ 21:12  hello
                                    │      × failed: executor exited 1
                                    │
                                    │ ? hello asks                                                       Expires in 23h
                                    │   Ship the release?
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ × bots: chat --message exited 1: executor exited 1 · Enter Type
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

### Chat, redacted reply

**80x24**

```text
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │  ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │   ↑ 7 lines above · PgUp · what changed on main sin…
  ? digest               │
     9m  Which channel?  │        Three merges: the lint fix, the changelog and
❯ ? hello                │        the CI cache bump.
     2m  Ship the relea… │
                         │ 21:12  ? asked you a question           Ctrl+T Steps
 FAILED  1               │
  × nightly-report       │ 21:12  You
     4m  error           │        where is the release token kept?
                         │
 IDLE  1                 │ 21:13  hello
  ○ archive              │        It is [redacted: release-token], kept in the
     disabled            │        vault.
                         │
                         │ ? hello asks                          Expires in 23h
                         │   Ship the release?
                         │ ────────────────────────────────────────────────────
                         │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

**120x40**

```text
 BOTS    2 need you  1 failed                                                                      Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │  ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                          │ Today
     9m  Which channel?             │
❯ ? hello                           │ 21:02  You
     2m  Ship the release?          │        what changed on main since yesterday?
                                    │
 FAILED  1                          │ 21:03  hello
  × nightly-report                  │        Three merges: the lint fix, the changelog and the CI cache bump.
     4m  error                      │
                                    │ 21:12  ? asked you a question                                        Ctrl+T Steps
 IDLE  1                            │
  ○ archive                         │ 21:12  You
     disabled                       │        where is the release token kept?
                                    │
                                    │ 21:13  hello
                                    │        It is [redacted: release-token], kept in the vault.
                                    │
                                    │ ? hello asks                                                       Expires in 23h
                                    │   Ship the release?
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

### Chat, unanswered message

**80x24**

```text
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │  ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │ Today                                PgUp  1 earlier
  ? digest               │
     9m  Which channel?  │ 21:02  You
❯ ? hello                │        what changed on main since yesterday?
     2m  Ship the relea… │
                         │ 21:03  hello
 FAILED  1               │        Three merges: the lint fix, the changelog and
  × nightly-report       │        the CI cache bump.
     4m  error           │
                         │ 21:12  You
 IDLE  1                 │        is the release ready?
  ○ archive              │
     disabled            │ 21:12  ? asked you a question           Ctrl+T Steps
                         │
                         │ ? hello asks                          Expires in 23h
                         │   Ship the release?
                         │ ────────────────────────────────────────────────────
                         │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

**120x40**

```text
 BOTS    2 need you  1 failed                                                                      Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │  ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                          │ Today
     9m  Which channel?             │
❯ ? hello                           │ 21:02  You
     2m  Ship the release?          │        what changed on main since yesterday?
                                    │
 FAILED  1                          │ 21:03  hello
  × nightly-report                  │        Three merges: the lint fix, the changelog and the CI cache bump.
     4m  error                      │
                                    │ 21:12  You
 IDLE  1                            │        is the release ready?
  ○ archive                         │
     disabled                       │ 21:12  ? asked you a question                                        Ctrl+T Steps
                                    │
                                    │ ? hello asks                                                       Expires in 23h
                                    │   Ship the release?
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

### Chat, stale with the rows kept

**80x24**

```text
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │  ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │ Today                                PgUp  1 earlier
  ? digest               │
     9m  Which channel?  │ 21:02  You
❯ ? hello                │        what changed on main since yesterday?
     2m  Ship the relea… │
                         │ 21:03  hello
 FAILED  1               │        Three merges: the lint fix, the changelog and
  × nightly-report       │        the CI cache bump.
     4m  error           │
                         │ 21:12  ? asked you a question           Ctrl+T Steps
 IDLE  1                 │
  ○ archive              │ ? hello asks                          Expires in 23h
     disabled            │   Ship the release?
                         │
                         │   Messages from the last successful read stay on sc…
                         │ × bots: chat --transcript --json … · Ctrl+P refresh
                         │ ────────────────────────────────────────────────────
                         │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

**120x40**

```text
 BOTS    2 need you  1 failed                                                                      Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │  ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                          │ Today
     9m  Which channel?             │
❯ ? hello                           │ 21:02  You
     2m  Ship the release?          │        what changed on main since yesterday?
                                    │
 FAILED  1                          │ 21:03  hello
  × nightly-report                  │        Three merges: the lint fix, the changelog and the CI cache bump.
     4m  error                      │
                                    │ 21:12  ? asked you a question                                        Ctrl+T Steps
 IDLE  1                            │
  ○ archive                         │ ? hello asks                                                       Expires in 23h
     disabled                       │   Ship the release?
                                    │
                                    │   Messages from the last successful read stay on screen.
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ × bots: chat --transcript --json exited 1: conversation file u… · Ctrl+P refresh
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

### Chat, load error with no rows

**80x24**

```text
 BOTS    2 need you  1 failed                              Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │  ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │
  ? digest               │
     9m  Which channel?  │
❯ ? hello                │
     2m  Ship the relea… │                 Could not load hello
                         │ bots: chat --transcript --json exited 1: conversati…
 FAILED  1               │            Ctrl+P refresh · Ctrl+P fields
  × nightly-report       │
     4m  error           │              Tab            bots panel
                         │              ?              every key
 IDLE  1                 │              / Ctrl+P       commands
  ○ archive              │
     disabled            │
                         │
                         │
                         │
                         │ ────────────────────────────────────────────────────
                         │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

**120x40**

```text
 BOTS    2 need you  1 failed                                                                      Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │  ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                          │
     9m  Which channel?             │
❯ ? hello                           │
     2m  Ship the release?          │
                                    │
 FAILED  1                          │
  × nightly-report                  │
     4m  error                      │
                                    │
 IDLE  1                            │
  ○ archive                         │
     disabled                       │                               Could not load hello
                                    │       bots: chat --transcript --json exited 1: conversation file unreadable
                                    │                          Ctrl+P refresh · Ctrl+P fields
                                    │
                                    │                             Tab            bots panel
                                    │                             ?              every key
                                    │                             / Ctrl+P       commands
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ ❯ Answer hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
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
| The three bands and the body's rows | [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs:59-77] |
| The placeholder these frames replace | The Chat placeholder frame of the first screen design, which these frames replaced, so the screen design no longer holds it |
| The five pane states and the stale title | [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/component-inventory.md:45-61] |
| A transcript and a composer in one split body | [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/render.rs:20-40] |
| A one-line draft with a history | [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/composer.rs:45-53] [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/composer.rs:157-196] |
| The message record a turn reads | `contracts/records.md` section 10 |
| The parked and failed text forms | `contracts/records.md` section 10 and section 17 |
| The unanswered rule | `contracts/cli-json.md` section 3.1 |
