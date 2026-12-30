---
title: "Design: Terminal screen mockups"
description: "One ASCII frame per screen state at 80x24 and 120x40, drawn from the runtime's own JSON, so the shell, the panes and the overlays are fixed before any Rust is written."
trigger_phrases:
  - "terminal screen mockups"
  - "bots ui mockups"
  - "80x24 120x40 frames"
importance_tier: "important"
contextType: "implementation"
version: 1.0.3.0
---

# Terminal screen mockups

## 1. OVERVIEW

Every frame below is a state the screen can be in, drawn at the two sizes the packet fixes. A frame is a contract: the shell, the panes and the overlays are settled here, so a later phase draws cells rather than deciding layout.

The frames are ours. openhuman's client is the design reference and is GPL-3.0-only, so no frame reproduces its text or its code. Each section names the file and item whose shape it follows. [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/LICENSE:1-2]

---

## 2. THE FRAME GRAMMAR

A conversation's page draws none of these rows: it takes the whole terminal, first row to last. The table holds for the screens that keep the bands.

| Row | 80x24 | 120x40 | Content |
|-----|-------|--------|---------|
| 1 | 1 | 1 | Header line: the brand `BOTS` in capitals at its left, the count `n need you` and a failed read's flag beside it, and at its right `Ctrl+N Next question` while a question waits that is not open, else the take-back offer or `Updated <age>` from 60 seconds |
| 2 | 2 | 2 | The rule under the header line, on its own row from 24 rows and set on that rule below 24 |
| 3 | 3-23 | 3-39 | Body band, 21 rows at 80x24 and 37 at 120x40: the page over the full width, or a sheet over it |
| 4 | 3-4 | 3-4 | Pane title row, then the top rule, the title drawn into that rule on a short frame |
| 5 | 5-22 | 5-38 | Pane text, 18 rows at 80x24 and 34 at 120x40 |
| 6 | 23 | 39 | Pane bottom rule |
| 7 | 24 | 40 | Status bar left: the bound keys of the current context, the selected row's action first |
| 8 | 24 | 40 | Status bar right: one status line, the exit hint, a toast, the newest failure, a flag the header could not hold or a finished run, and blank when none stands |

On the screens that keep the bands the body is 21 rows at 80x24 and 37 at 120x40, and a ruled page's title row and its two rules take three of them, so the page draws 18 text rows at 80x24 and 34 at 120x40, which is what `body_rows()` gives there. A conversation keeps every row: `body_rows()` gives it the whole terminal, and no column stands beside the page at any width, because the bots list opens over the lower part of the page. A page holds one bot's timeline, and on a conversation the fields `d` asks for cover the page above the composer. [SOURCE: `split_body` in `.skilled/skills/system-skilled-bots/app/src/layout/frame.rs`] [SOURCE: `body_rect` in `.skilled/skills/system-skilled-bots/app/src/layout/frame.rs`] [SOURCE: `body_rows` in `.skilled/skills/system-skilled-bots/app/src/state/mod.rs`] [SOURCE: `fields_over_input` in `.skilled/skills/system-skilled-bots/app/src/screens/mod.rs`]

On the screens that keep one, one status bar row holds the keys at its left and one status line at its right. A conversation's page draws no key legend row: the input between its two rules and the footer's two quiet lines close it. The keys are generated from the key table in context order, so a key with no label cannot be bound and the selected row's action leads the line. A key that does not fit is dropped whole by priority rather than wrapped, and the bar narrows its four-cell gap to two before it drops one. [SOURCE: `label_rows` in `.skilled/skills/system-skilled-bots/app/src/components/footer_keys.rs`] [SOURCE: `fit_keys` in `.skilled/skills/system-skilled-bots/app/src/components/key_fit.rs`]

On the screens that keep one, the bar starts with a chip that says where the keys go, such as `READ`, `WRITE` or `ANSWER`. The key that is needed most stands first and a bar that is too long loses keys from the end. [SOURCE: `Fitted` in `.skilled/skills/system-skilled-bots/app/src/components/key_fit.rs`] [SOURCE: `fit_keys` in `.skilled/skills/system-skilled-bots/app/src/components/key_fit.rs`] [SOURCE: `fit_keys` in `.skilled/skills/system-skilled-bots/app/src/components/key_fit.rs`]

Trailing blanks are trimmed in this document. Each frame is exactly 24, 40 or 7 lines, and its longest line is at most its width, so a reader can check the height and the ceiling without counting spaces.

---

## 3. THE STATE INDEX

| # | State | Components in the frame | What the frame settles |
|---|-------|-------------------------|------------------------|
| 1 | Page, the first frame | Page, composer, footer | The first frame the loop draws from the fake CLI's reads: the shown bot's conversation over the whole terminal, the input between two rules at the foot and the footer's two quiet lines under them |
| 2 | Header, status failed, rows kept | Page, last row | The reads kept, no bot chosen, and the failed read's line alone on the last row |
| 3 | Decision overlay, idle | Card, footer | An approval with its command: `Yes`, the permission row, `No` with words. Nothing is chosen when it opens |
| 4 | Decision overlay, typing | Card, footer | Typed words stand under `No`, then stand on the send line in quotes before they leave as a No with a reason |
| 5 | Decision overlay, sending | Card, footer | The answer is on its way and the card takes no other |
| 6 | Decision overlay, refused | Card, footer | `Not sent` with the reason in plain words |
| 7 | Decision overlay, gone | Card, footer | The question ran out: `EXPIRED`, and only `Esc` closes it |
| 8 | Decision overlay, grant present | Card, footer | Row 2 names what the permission covers and when it ends |
| 9 | Choice overlay, numbered options | Card, footer | The replies of a plain question and `Something else` |
| 10 | Palette and help, filtered | Palette | The filter line, the commands it matches, the menu keys |
| 11 | Too-small screen, below 24 columns or 8 rows | Too-small screen | The one message drawn below 24 columns or 8 rows |
| 12 | Card, the answered reply | Page, footer | The answered row in the talk |

---

## 4. THE FRAMES

Each section names the state, then draws it at 80x24 and at 120x40. The too-small screen is drawn at 30x7, a size below the 8-row floor. The message is 23 columns, so it fits whole at 23 columns.

<!-- Generated frame set for the 001 design packet. Every frame is exactly 80x24, 120x40 or 30x7 cells. -->

### Page, the first frame

**80x24**

```text

 bots

 /           for commands
 /bots       to see all 4 bots
 Ctrl+N      to open the next bot that needs you
 Ctrl+T      to read each step
 Ctrl+D      twice to leave

 archive has no conversation yet. Write a message to start one.









────────────────────────────────────────────────────────────────────────────────
 ❯
────────────────────────────────────────────────────────────────────────────────
shop · archive                         ? digest +1 needs you · /bots or Option+N

```

**120x40**

```text

 bots

 /           for commands
 /bots       to see all 4 bots
 Ctrl+N      to open the next bot that needs you
 Ctrl+T      to read each step
 Ctrl+D      twice to leave

 archive has no conversation yet. Write a message to start one.

























────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
shop · archive                                                                 ? digest +1 needs you · /bots or Option+N

```

### Header, status failed, rows kept

**80x24**

```text








                                 No bot chosen.
                    Press Tab and pick one in the bots list.

                            Tab            bots list
                            ?              every key
                            / Ctrl+P       commands









× bots: status --json exited 1: index locked
```

**120x40**

```text
















                                                     No bot chosen.
                                        Press Tab and pick one in the bots list.

                                                Tab            bots list
                                                ?              every key
                                                / Ctrl+P       commands

















× bots: status --json exited 1: index locked
```

### Decision overlay, idle

**80x24**

```text
 BOTS
────────────────────────────────────────────────────────────────────────────────
  hello ×
 ──────────────────────────────────────────────────────────────────────────────

 21:12  ? asked you a question                                     Ctrl+T Steps

 ┌─ PERMISSION ─────────────────────────────────────────────────┐
 │ hello asks                                    Expires in 23h │
 │ Ship the release?                                            │
 │ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │ git push --tags                                              │
 │ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │                                                              │
 │   1  Yes                                                     │
 │   2  Asks every time                                         │
 │   3  No, and tell hello what to do instead                   │
 │                                                              │
 │ hello starts nothing until you answer.                       │
 │                                                              │
 │                                                              │
 └──────────────────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────────────────────────
 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps
```

**120x40**

```text
 BOTS
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  hello ×
 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

 Today

 21:12  ? asked you a question                                                                             Ctrl+T Steps















 ┌─ PERMISSION ─────────────────────────────────────────────────┐
 │ hello asks                                    Expires in 23h │
 │ Ship the release?                                            │
 │ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │ git push --tags                                              │
 │ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │                                                              │
 │   1  Yes                                                     │
 │   2  Asks every time                                         │
 │   3  No, and tell hello what to do instead                   │
 │                                                              │
 │ hello starts nothing until you answer.                       │
 │                                                              │
 │                                                              │
 └──────────────────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps
```

### Decision overlay, typing

**80x24**

```text
 BOTS
────────────────────────────────────────────────────────────────────────────────
  hello ×
 ──────────────────────────────────────────────────────────────────────────────

 21:12  ? asked you a question                                     Ctrl+T Steps

 ┌─ PERMISSION ─────────────────────────────────────────────────┐
 │ hello asks                                    Expires in 23h │
 │ Ship the release?                                            │
 │ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │ git push --tags                                              │
 │ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │                                                              │
 │   1  Yes                                                     │
 │   2  Asks every time                                         │
 │ ❯ 3  No, and tell hello what to do instead                   │
 │      > ship it after the freeze                              │
 │                                                              │
 │ hello gets your words and goes on in a new run.              │
 │                                                              │
 └──────────────────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────────────────────────
 ANSWER    Enter Send No    Esc Change    Ctrl+J New line
```

**120x40**

```text
 BOTS
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  hello ×
 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

 Today

 21:12  ? asked you a question                                                                             Ctrl+T Steps















 ┌─ PERMISSION ─────────────────────────────────────────────────┐
 │ hello asks                                    Expires in 23h │
 │ Ship the release?                                            │
 │ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │ git push --tags                                              │
 │ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │                                                              │
 │   1  Yes                                                     │
 │   2  Asks every time                                         │
 │ ❯ 3  No, and tell hello what to do instead                   │
 │      > ship it after the freeze                              │
 │                                                              │
 │ hello gets your words and goes on in a new run.              │
 │                                                              │
 └──────────────────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ANSWER    Enter Send No    Esc Change    Ctrl+J New line
```

### Decision overlay, sending

**80x24**

```text
 BOTS
────────────────────────────────────────────────────────────────────────────────
  hello ×
 ──────────────────────────────────────────────────────────────────────────────

 21:12  ? asked you a question                                     Ctrl+T Steps

 ┌─ PERMISSION ─────────────────────────────────────────────────┐
 │ hello asks                                    Expires in 23h │
 │ Ship the release?                                            │
 │ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │ git push --tags                                              │
 │ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │                                                              │
 │ ❯ 1  Yes                                                     │
 │   2  Asks every time                                         │
 │   3  No, and tell hello what to do instead                   │
 │                                                              │
 │ Sending Yes to hello…                                        │
 │                                                              │
 │                                                              │
 └──────────────────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────────────────────────
 ANSWER    Esc Close
```

**120x40**

```text
 BOTS
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  hello ×
 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

 Today

 21:12  ? asked you a question                                                                             Ctrl+T Steps















 ┌─ PERMISSION ─────────────────────────────────────────────────┐
 │ hello asks                                    Expires in 23h │
 │ Ship the release?                                            │
 │ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │ git push --tags                                              │
 │ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │                                                              │
 │ ❯ 1  Yes                                                     │
 │   2  Asks every time                                         │
 │   3  No, and tell hello what to do instead                   │
 │                                                              │
 │ Sending Yes to hello…                                        │
 │                                                              │
 │                                                              │
 └──────────────────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ANSWER    Esc Close
```

### Decision overlay, refused

**80x24**

```text
 BOTS
────────────────────────────────────────────────────────────────────────────────
  hello ×
 ──────────────────────────────────────────────────────────────────────────────

 21:12  ? asked you a question                                     Ctrl+T Steps

 ┌─ PERMISSION ─────────────────────────────────────────────────┐
 │ hello asks                                    Expires in 23h │
 │ Ship the release?                                            │
 │ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │ git push --tags                                              │
 │ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │                                                              │
 │   1  Yes                                                     │
 │   2  Asks every time                                         │
 │   3  No, and tell hello what to do instead                   │
 │                                                              │
 │ Not sent. You may not answer for this bot.                   │
 │                                                              │
 │                                                              │
 └──────────────────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────────────────────────
 ANSWER    Esc Close
```

**120x40**

```text
 BOTS
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  hello ×
 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

 Today

 21:12  ? asked you a question                                                                             Ctrl+T Steps















 ┌─ PERMISSION ─────────────────────────────────────────────────┐
 │ hello asks                                    Expires in 23h │
 │ Ship the release?                                            │
 │ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │ git push --tags                                              │
 │ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │                                                              │
 │   1  Yes                                                     │
 │   2  Asks every time                                         │
 │   3  No, and tell hello what to do instead                   │
 │                                                              │
 │ Not sent. You may not answer for this bot.                   │
 │                                                              │
 │                                                              │
 └──────────────────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ANSWER    Esc Close
```

### Decision overlay, gone

**80x24**

```text
 BOTS
────────────────────────────────────────────────────────────────────────────────
  hello ×
 ──────────────────────────────────────────────────────────────────────────────

 Today

 21:12  ? asked you a question                                     Ctrl+T Steps





 ┌─ EXPIRED ────────────────────────────────────────────────────┐
 │ hello asks                                                   │
 │ Ship the release?                                            │
 │ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │ git push --tags                                              │
 │ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │                                                              │
 │ Nobody answered by 20:14. No new run was started.            │
 └──────────────────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────────────────────────
 ANSWER    Esc Close
```

**120x40**

```text
 BOTS
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  hello ×
 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

 Today

 21:12  ? asked you a question                                                                             Ctrl+T Steps





















 ┌─ EXPIRED ────────────────────────────────────────────────────┐
 │ hello asks                                                   │
 │ Ship the release?                                            │
 │ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │ git push --tags                                              │
 │ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │                                                              │
 │ Nobody answered by 20:14. No new run was started.            │
 └──────────────────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ANSWER    Esc Close
```

### Decision overlay, grant present

**80x24**

```text
 BOTS
────────────────────────────────────────────────────────────────────────────────
  hello ×
 ──────────────────────────────────────────────────────────────────────────────
 21:12  ? asked you a question                                     Ctrl+T Steps

 ┌─ PERMISSION ─────────────────────────────────────────────────┐
 │ hello asks                                    Expires in 23h │
 │ Ship the release?                                            │
 │ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │ git push --tags                                              │
 │ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │                                                              │
 │   1  Yes                                                     │
 │   2  Yes, and don't ask again for this exact command until   │
 │      tomorrow 21:14                                          │
 │   3  No, and tell hello what to do instead                   │
 │                                                              │
 │ hello starts nothing until you answer.                       │
 │                                                              │
 │                                                              │
 └──────────────────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────────────────────────
 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps
```

**120x40**

```text
 BOTS
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  hello ×
 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

 Today

 21:12  ? asked you a question                                                                             Ctrl+T Steps














 ┌─ PERMISSION ─────────────────────────────────────────────────┐
 │ hello asks                                    Expires in 23h │
 │ Ship the release?                                            │
 │ ╌ Command ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │ git push --tags                                              │
 │ ╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌ │
 │                                                              │
 │   1  Yes                                                     │
 │   2  Yes, and don't ask again for this exact command until   │
 │      tomorrow 21:14                                          │
 │   3  No, and tell hello what to do instead                   │
 │                                                              │
 │ hello starts nothing until you answer.                       │
 │                                                              │
 │                                                              │
 └──────────────────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps
```

### Choice overlay, numbered options

**80x24**

```text
 BOTS
────────────────────────────────────────────────────────────────────────────────
  digest ×
 ──────────────────────────────────────────────────────────────────────────────

 Today

 21:05  ? asked you a question                                     Ctrl+T Steps


 ┌─ QUESTION ───────────────────────────────────────────────────┐
 │ digest asks                                   Expires in 23h │
 │ Which channel?                                               │
 │                                                              │
 │   1  email                                                   │
 │   2  chat                                                    │
 │   3  Something else                                          │
 │                                                              │
 │ digest starts nothing until you answer.                      │
 │                                                              │
 │                                                              │
 └──────────────────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────────────────────────
 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps
```

**120x40**

```text
 BOTS
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  digest ×
 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

 Today

 21:05  ? asked you a question                                                                             Ctrl+T Steps


















 ┌─ QUESTION ───────────────────────────────────────────────────┐
 │ digest asks                                   Expires in 23h │
 │ Which channel?                                               │
 │                                                              │
 │   1  email                                                   │
 │   2  chat                                                    │
 │   3  Something else                                          │
 │                                                              │
 │ digest starts nothing until you answer.                      │
 │                                                              │
 │                                                              │
 └──────────────────────────────────────────────────────────────┘
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps
```

### Palette and help, filtered

**80x24**

```text








                                 No bot chosen.
                    Press Tab and pick one in the bots list.

                            Tab            bots list
                            ?              every key
                            / Ctrl+P       commands



 ──────────────────────────────────────────────────────────────────────────────
 Commands                                                                0 of 0

 /able

 Nothing matches able.

```

**120x40**

```text
















                                                     No bot chosen.
                                        Press Tab and pick one in the bots list.

                                                Tab            bots list
                                                ?              every key
                                                / Ctrl+P       commands











 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 Commands                                                                                                        0 of 0

 /able

 Nothing matches able.

```

### Too-small screen, below 24 columns or 8 rows

**30x7**

```text
Too small · Ctrl+D exit






```

### Card, the answered reply

This frame shows the layout from before the conversation became the whole page. The page now draws as the whole terminal, with no header line, no bots column and no key legend. The frames in `chat-mockups.md` show its states as built.

**80x24**

```text
 BOTS    1 needs you  1 failed                             Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │  ◌ hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 Needs you  1            │ Schedule   every day at 09:00   Next Tomorrow 09:00
  ? digest               │
     9m  Which channel?  │ Today                            PgUp  5 lines above
                         │
 Failed  1               │ 21:02  You
  × nightly-report       │        what changed on main since yesterday?
     4m  error           │
                         │ 21:03  hello
 Scheduled  1            │        Three merges: the lint fix, the changelog and
❯ ◌ hello                │        the CI cache bump.
     Yes. Runs next.     │
                         │ 21:10  ◐ working 4m
 Idle  1                 │ 21:12  ? asked you a question           Ctrl+T Steps
  ○ archive              │
     disabled            │ 21:14  ✓ You said yes           Ctrl+X Take back 10s
                         │        Ship the release?
                         │ ────────────────────────────────────────────────────
                         │ ❯ Message hello
────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

**120x36**

```text
 BOTS    1 needs you  1 failed                                                                     Ctrl+N Next question
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │  ◌ hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 Needs you  1                       │ Schedule   every day at 09:00   Next Tomorrow 09:00
  ? digest                          │
     9m  Which channel?             │ 24 Nov
                                    │
 Failed  1                          │ 20:50  × failed · git push rejected
  × nightly-report                  │
     4m  error                      │ Today
                                    │
 Scheduled  1                       │ 21:02  You
❯ ◌ hello                           │        what changed on main since yesterday?
     Yes. Runs next.                │
                                    │ 21:03  hello
 Idle  1                            │        Three merges: the lint fix, the changelog and the CI cache bump.
  ○ archive                         │
     disabled                       │ 21:10  ◐ working 4m
                                    │ 21:12  ? asked you a question                                        Ctrl+T Steps
                                    │
                                    │ 21:14  ✓ You said yes                                        Ctrl+X Take back 10s
                                    │        Ship the release?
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
                                    │ ❯ Message hello
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands
```

---

## 5. WHAT THE FRAMES DO NOT SHOW

| Not shown | Why, and where it is settled |
|-----------|------------------------------|
| Colour | System is the default palette and Mono is the one the `ui` verb selects when `NO_COLOR` is set, by passing `--mono`. Meaning is always in the glyph and the label, so a Mono frame is the same frame with every colour reset. [SOURCE: `palette` in `specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/theme.rs`] [SOURCE: `Controls` in `specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/README.md`] |
| The inks on the focused row | The selected row stands on the selection band with its name in bold, only in the zone that holds the keys; at sixteen colours and in mono it stands in reverse video. A plain-text frame shows neither ink, fill nor reverse video, so the selected row reads like the rows around it and the frame reads the same in a diff. |
| The cursor in free text | The frames show the `>` in front of your words on a card and not the cursor. The real cursor sits after the last character. |
| The 5-second refresh | No frame changes when a read returns the same rows. Only the ages in the bots list move and, from 60 seconds, the read age, at the right end of the header line on the screens that keep one and on the footer's first line on a conversation. |
| A 2,000-row list | The list opens over the page and scrolls where it is taller than the terminal, and the selection stays visible. The frame is the window, not the list. |
| The too-small screen at 20 columns | The line takes the longest form that fits rather than truncating, so at 20 columns it reads `Ctrl+D exit`, from 23 columns `Too small · Ctrl+D exit`, and the full `Too small <cols>x<rows> · needs 24x8 · Ctrl+D exit` wherever that fits. |
| The overlay over a scrolled list | The panel clears its own area, so the rows behind it are not drawn. On the screens that keep them the header line and the status bar stay visible, and a conversation draws back as it was left when the layer closes. |
| A permission the question does not offer | Row 2 of the card then reads `Asks every time` and cannot be chosen, as in "Decision overlay, idle". "Decision overlay, grant present" shows the row of a question that offers one. It names what the permission covers and when it ends. |

---

## 6. THE VISUAL REFERENCES

The frames above are drawn from the payload shapes and the reference sources, not traced from a picture. These are the pictures they were checked against, and each one is named so a reader can open it. [SOURCE: `Context folder` in `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/research/ui-advisory.md`] The pictures are gitignored and stay local. Rows I01 to I04 and section 4 of `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/research/context-manifest.md` give each one's source and sha256.

| Reference | What it shows | What the frames take from it |
|-----------|---------------|------------------------------|
| `context/screenshots/openmaus-approval-card.png` | A question card with lettered choices and a free-text field | The choice overlay's order: the question, then the numbered options |
| `context/screenshots/openmaus-moca-282-expired-card-ios.jpg` | A schedule proposal card after it expired: still visible, no longer answerable | The expired inbox row: the word `expired`, dimmed, its keys disabled |
| `context/screenshots/openmaus-tasks-routines.png` | The empty Tasks and routines page: a one-line definition of a routine, a calendar toolbar and one empty message with one action | The Routines empty frame (frame 13): say what a routine is in one line |
| `context/screenshots/rakazo-routines.png` | One routine's detail panel whose trigger reads as a schedule sentence | The trigger summary's order, schedules first |
| `context/screenshots/openhuman-demo/` | 28 captures of openhuman's own TUI, 8 at 80x24 and 20 at 120x40, each as a `.txt` and an `.ansi` | The frame grammar: the header, the tab bar, the rule, the body, the footer, and the minimum-size screen |

The openhuman captures are the only place a real terminal's output is compared with a frame here. They are read for shape, never copied: the `.ansi` files carry openhuman's own text and colour codes, and this document reproduces neither.

---

## 7. SOURCES

Every pointer below resolves in a checkout that has the gitignored `specs/system-skilled-bots/context/` folder. Section 2 of `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/research/context-manifest.md` names each repo's upstream and the commit, where one is recorded. The openhuman rows are design references only: the shape is followed, the code and the text are not copied.

| What the frame follows | Pointer |
|------------------------|---------|
| The minimum-size screen and its one message | [SOURCE: `draw` in `specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/render.rs`] |
| The footer key line | [SOURCE: `draw` in `specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/render.rs`] |
| The banner above the input | [SOURCE: `chat` in `specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/render.rs`] |
| The overlay panel: list, detail, prompt, status, buttons | [SOURCE: `overlay` in `specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/render/overlay.rs`] |
| The numbered approval choices | [SOURCE: `overlay` in `specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/render/overlay.rs`] |
| The six status markers and their labels | [SOURCE: `Status` in `specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/activity.rs`] |
| The System and Mono palettes | [SOURCE: `palette` in `specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/theme.rs`] |
| `NO_COLOR` starting in Mono | [SOURCE: `Controls` in `specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/README.md`] |
| The seven activity groups, in order | Upstream OpenBot, file `app/src/lib/bot-lifecycle/activity-groups.ts`, lines 17 to 41 |
| The routine row: what it does, when it starts, that it acts | [SOURCE: specs/system-skilled-bots/context/repositories/OpenBot-main/app/src/components/routines/routines-list.tsx:57-61] |
| The routine trigger summary, schedules first | [SOURCE: specs/system-skilled-bots/context/repositories/rakazo-main/apps/web/src/pages/routines/RoutineList.tsx:15-30] |
| The activity panel's rows and error state | [SOURCE: specs/system-skilled-bots/context/repositories/OpenMausBot-main/src/components/ActivityPanel.tsx:34-50] |
| The expired card, visible and unanswerable | [SOURCE: specs/system-skilled-bots/context/repositories/OpenMausBot-main/src/components/ApprovalCard.tsx:93-95] [SOURCE: specs/system-skilled-bots/context/repositories/OpenMausBot-main/src/components/ApprovalCard.tsx:466-467] |
| The card that folds away when the item is no longer pending | [SOURCE: specs/system-skilled-bots/context/repositories/OpenBot-main/app/src/components/approvals/inline-approval.tsx:77-81] |
| The number key that takes the choice it stands at | Upstream OpenGhost, file `ask-card.js`, lines 264 to 268 |
| Deny placed first | Upstream OpenGhost, file `approval-card.js`, lines 129 to 130 |
| The keys that lock after the first press | Upstream OpenGhost, file `approval-card.js`, lines 136 to 140 and 182 to 190 |
| The `typing` guard that pauses the single-key shortcuts | [SOURCE: `decision_shortcut` in `specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/app/overlays.rs`] |
| The `y`/`n` prompt and the closed input that answers nothing | [SOURCE: `approve_tools` in `specs/system-skilled-bots/context/repositories/turnstone-main/turnstone/cli.py`] |
| The default deny this screen does not copy | [SOURCE: `approve_tools` in `specs/system-skilled-bots/context/repositories/turnstone-main/turnstone/cli.py`] |
| Control characters replaced with `?` before drawing | Upstream turnstone, file `turnstone/ui/colors.py`, lines 76 to 89, the nearest source, which keeps line feed and tab. The openhuman filter `safe_text` drops them and is not the model |
| The activity row shape the pane draws | [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/001-activity-and-actor/spec.md, REQ-002] |
| The routine row shape the pane draws | [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/002-routine-layer/spec.md, REQ-007] |
| The inbox item shape, and the grant the overlay shows | [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/001-activity-and-actor/spec.md, REQ-003] [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/006-approval-grants/spec.md, REQ-001] |
| The banner's key, corrected from `Ctrl+P` | [SOURCE: `6. DEFECTS THE EXPANSION FIXES` in `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/spec.md`] |
| The three glyphs this phase adds | [SOURCE: `6. DEFECTS THE EXPANSION FIXES` in `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/spec.md`] |
