---
title: "Design: Terminal screen mockups"
description: "One ASCII frame per screen state at 80x24 and 120x40, drawn from the runtime's own JSON, so the shell, the panes and the overlays are fixed before any Rust is written."
trigger_phrases:
  - "terminal screen mockups"
  - "bots ui mockups"
  - "80x24 120x40 frames"
importance_tier: "important"
contextType: "implementation"
version: 1.0.1.0
---

# Terminal screen mockups

## 1. OVERVIEW

Every frame below is a state the screen can be in, drawn at the two sizes the packet fixes. A frame is a contract: the shell, the panes and the overlays are settled here, so a later phase draws cells rather than deciding layout.

The frames are ours. openhuman's client is the design reference and is GPL-3.0-only, so no frame reproduces its text or its code. Each section names the file and line range whose shape it follows. [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/LICENSE:1-2]

---

## 2. THE FRAME GRAMMAR

| Row | 80x24 | 120x40 | Content |
|-----|-------|--------|---------|
| 1 | 1 | 1 | Header line: the brand `bots` at its left and nothing else until a flag, the count waiting elsewhere or the read age at its right. It repeats no count, because the panel's group headings carry them |
| 2 | 2 | 2 | The rule under the header line, on its own row from 24 rows and set on that rule below 24 |
| 3 | 3-23 | 3-39 | Body band, 21 rows at 80x24 and 37 at 120x40: the panel and the page at once, or a sheet over them |
| 4 | 3 | 3 | Pane top rule, the pane's title drawn into it on a short frame |
| 5 | 4-22 | 4-38 | Pane text, 19 rows at 80x24 and 35 at 120x40 |
| 6 | 23 | 39 | Pane bottom rule |
| 7 | 24 | 40 | Status bar left: the bound keys of the current context, the selected row's action first |
| 8 | 24 | 40 | Status bar right: one status line, the exit hint, a toast, the newest failure, a flag the header could not hold or a finished run, and blank when none stands |

The body is 21 rows at 80x24 and 37 at 120x40, and the page's own rules take two of them, so the page draws 19 text rows at 80x24 and 35 at 120x40, which is what `body_rows()` gives. From 60 columns the body is two regions: the bots panel at its left, a quarter of the terminal's width between 25 and 40 columns including its right rule, and the bot page beside it. Below 60 columns the panel stacks above the page instead, sharing the body's rows. There is no list body and no detail region: a page holds one bot's timeline, and the conversation's fields dock under the transcript when `d` asks for them. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs:63-83] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs:510-561]

One status bar row holds the keys at its left and one status line at its right, because the packet requires every bound key to be drawn in the frame that binds it and the bar is the one row the frame gives it. The keys are generated from the key table in context order, so a key with no label cannot be bound and the selected row's action leads the line. A key that does not fit is dropped whole by priority rather than wrapped, and the bar narrows its three-column gap to two before it drops one. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs:129-194]

At 80 columns the page draws `Enter type`, `Tab bots`, `↑↓ scroll`, `/ commands`, `? help`, `t title` and `Ctrl+D exit`, the bots panel draws `Enter open`, `Tab page` and `↑↓ bot` in the page's first three places, and a card in front of the page leads with `Enter arm`. Once a status line stands at the right end the keys give it the room, dropping whole labels from the end. The answer keys appear only on the card, where they are bound. [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs:247-261]

Trailing blanks are trimmed in this document. Each frame is exactly 24, 40 or 7 lines, and its longest line is at most its width, so a reader can check the height and the ceiling without counting spaces.

---

## 3. THE STATE INDEX

| # | State | Components in the frame | What the frame settles |
|---|-------|-------------------------|------------------------|
| 1 | Page, the first frame | Header line, bots panel, page, status bar | The first frame the loop draws from the fake CLI's reads: the bots panel down the left, the shown bot's page beside it and the keys of the focused zone in the status bar |
| 2 | Header, status failed, rows kept | Header line, bots panel, page, status bar | `status failed` at the right of the header line, the reads kept, the stderr line |
| 3 | Decision overlay, idle | Card, status bar | The no-options shape on the card: `y` approves once, `n` denies, `t` types, `Esc` leaves the card |
| 4 | Decision overlay, typing | Card, status bar | The typed answer under the replies, the shortcuts paused, `Enter` and `Bksp` |
| 5 | Decision overlay, sending | Card, status bar | The in-flight lock: every answer key dimmed, `sending…` on the card |
| 6 | Decision overlay, refused | Card, status bar | The refusal line, the keys unlocked |
| 7 | Decision overlay, gone | Card, status bar | The item closed under the card, every key but `Esc` and `Ctrl+C` disabled |
| 8 | Decision overlay, grant present | Card, status bar | The grant kind and rung drawn because the item carries them |
| 9 | Choice overlay, numbered options | Card, status bar | `1` to `9` arm a reply, `Enter` sends the armed one, `n` denies, no `y` |
| 10 | Palette and help, filtered | Palette | The filter line, the commands it matches, the menu keys |
| 11 | Too-small screen, below 24 columns or 8 rows | Too-small screen | The one message drawn below 24 columns or 8 rows |
| 12 | Card, the answered reply | Header line, page, status bar | The answer the card sent and the receipt the page keeps for it, until the next successful inbox read |

---

## 4. THE FRAMES

Each section names the state, then draws it at 80x24 and at 120x40. The too-small screen is drawn at 30x7, a size below the 8-row floor. The message is 23 columns, so it fits whole at 23 columns.

<!-- Generated frame set for the 001 design packet. Every frame is exactly 80x24, 120x40 or 30x7 cells. -->

### Page, the first frame

**80x24**

```text
 BOTS    Alt+N Next question   2 need you                    Updated 0s ago
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │  ✓ archive ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │ Schedule   On demand
  ? digest          9m   │
     Which channel?      │
  ? hello           2m   │
     Ship the release?   │
                         │
 FAILED  1               │
  × nightly-report  4m   │                archive · 4 bots ready
     error               │               ✓ Last run ended 1h ago
                         │
 ▾ DONE  1               │
❯ ✓ archive         1h   │
     disabled            │
                         │
                         │
                         │
                         │ ────────────────────────────────────────────────────
                         │ WRITE  archive ❯   Message archive
────────────────────────────────────────────────────────────────────────────────
 WRITE    Enter Send to archive    Ctrl+J New line    Esc Leave    Tab Bots
```

**120x40**

```text
 BOTS    Alt+N Next question   2 need you                                                            Updated 0s ago
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │  ✓ archive ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │ Schedule   On demand
  ? digest                     9m   │
     Which channel?                 │
  ? hello                      2m   │
     Ship the release?              │
                                    │
 FAILED  1                          │
  × nightly-report             4m   │
     error                          │
                                    │
 ▾ DONE  1                          │
❯ ✓ archive                    1h   │
     disabled                       │
                                    │
                                    │
                                    │                              archive · 4 bots ready
                                    │                              ✓ Last run ended 1h ago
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
                                    │ WRITE  archive ❯   Message archive
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 WRITE    Enter Send to archive    Ctrl+J New line    Esc Leave    Tab Bots    Alt+N Next question
```

### Header, status failed, rows kept

**80x24**

```text
 BOTS    Alt+N Next question   2 need you                         status failed
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │
  ? digest          9m   │
     Which channel?      │
  ? hello           2m   │
     Ship the release?   │
                         │
 FAILED  1               │                    No bot chosen.
  × nightly-report  4m   │       Press Tab and pick one in the bots list.
     error               │
                         │              Tab            bots panel
 ▸ DONE  1               │              ?              every key
                         │              / Ctrl+P       commands
                         │
                         │
                         │
                         │
                         │
                         │
────────────────────────────────────────────────────────────────────────────────
 WRITE    Enter type               × bots: status --json exited 1: index locked
```

**120x40**

```text
 BOTS    Alt+N Next question   2 need you                                                                 status failed
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                     9m   │
     Which channel?                 │
  ? hello                      2m   │
     Ship the release?              │
                                    │
 FAILED  1                          │
  × nightly-report             4m   │
     error                          │
                                    │
 ▸ DONE  1                          │
                                    │
                                    │
                                    │
                                    │                                  No bot chosen.
                                    │                     Press Tab and pick one in the bots list.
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
                                    │
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 WRITE    Enter type    Tab bots    ↑↓ scroll    / commands    ? help      × bots: status --json exited 1: index locked
```

### Decision overlay, idle

**80x24**

```text
 BOTS    Alt+N Next question   2 need you
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │ digest ×    ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │
  ? digest          9m   │
     Which channel?      │
❯ ? hello           2m   │ Today
     Ship the release?   │
                         │ ┌─ DECISION  2 of 2 ───────────────────────────────┐
 FAILED  1               │ │ hello asks                        Expires in 23h │
  × nightly-report  4m   │ │ Ship the release?                                │
     error               │ │                                                  │
                         │ │   1  Approve once                                │
 ▸ DONE  1               │ │   2  Deny                                        │
                         │ │   3  Type an answer                              │
                         │ │                                                  │
                         │ │ 1-3 picks a reply                                │
                         │ └──────────────────────────────────────────────────┘
                         │
                         │ ────────────────────────────────────────────────────
                         │ Close the question to write to hello.
────────────────────────────────────────────────────────────────────────────────
 REVIEW    Enter arm    ↑↓ move    1-9 pick    t type    Tab bots
```

**120x40**

```text
 BOTS    Alt+N Next question   2 need you
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │ digest ×    ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                     9m   │
     Which channel?                 │
❯ ? hello                      2m   │
     Ship the release?              │
                                    │
 FAILED  1                          │
  × nightly-report             4m   │
     error                          │
                                    │
 ▸ DONE  1                          │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ Today
                                    │
                                    │ ┌─ DECISION  2 of 2 ────────────────────────────────────────────────────────────┐
                                    │ │ hello asks                                                     Expires in 23h │
                                    │ │ Ship the release?                                                             │
                                    │ │                                                                               │
                                    │ │   1  Approve once                                                             │
                                    │ │   2  Deny                                                                     │
                                    │ │   3  Type an answer                                                           │
                                    │ │                                                                               │
                                    │ │ 1-3 picks a reply                                                             │
                                    │ └───────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ Close the question to write to hello.
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 REVIEW    Enter arm    ↑↓ move    1-9 pick    t type    Tab bots
```

### Decision overlay, typing

**80x24**

```text
 BOTS    Alt+N Next question   2 need you
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │ digest ×    ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │
  ? digest          9m   │ Today                                PgUp  1 earlier
     Which channel?      │
❯ ? hello           2m   │ ┌─ DECISION  2 of 2 ───────────────────────────────┐
     Ship the release?   │ │ hello asks                        Expires in 23h │
                         │ │ Ship the release?                                │
 FAILED  1               │ │                                                  │
  × nightly-report  4m   │ │   1  Approve once                                │
     error               │ │   2  Deny                                        │
                         │ │   3  Type an answer                              │
 ▸ DONE  1               │ │                                                  │
                         │ │ Enter    Review answer                           │
                         │ │ > ship it after the freeze                       │
                         │ └──────────────────────────────────────────────────┘
                         │
                         │
                         │ ────────────────────────────────────────────────────
                         │ Close the question to write to hello.
────────────────────────────────────────────────────────────────────────────────
 REVIEW    Enter Review answer    Esc replies    Tab bots
```

**120x40**

```text
 BOTS    Alt+N Next question   2 need you
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │ digest ×    ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                     9m   │
     Which channel?                 │
❯ ? hello                      2m   │
     Ship the release?              │
                                    │
 FAILED  1                          │
  × nightly-report             4m   │
     error                          │
                                    │
 ▸ DONE  1                          │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ Today
                                    │
                                    │ ┌─ DECISION  2 of 2 ────────────────────────────────────────────────────────────┐
                                    │ │ hello asks                                                     Expires in 23h │
                                    │ │ Ship the release?                                                             │
                                    │ │                                                                               │
                                    │ │   1  Approve once                                                             │
                                    │ │   2  Deny                                                                     │
                                    │ │   3  Type an answer                                                           │
                                    │ │                                                                               │
                                    │ │ Enter    Review answer                                                        │
                                    │ │ > ship it after the freeze                                                    │
                                    │ └───────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ Close the question to write to hello.
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 REVIEW    Enter Review answer    Esc replies    Tab bots
```

### Decision overlay, sending

**80x24**

```text
 BOTS    Alt+N Next question   2 need you
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │ digest ×    ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │
  ? digest          9m   │
     Which channel?      │
❯ ? hello           2m   │ Today
     Ship the release?   │
                         │ ┌─ DECISION ───────────────────────────────────────┐
 FAILED  1               │ │ hello asks                        Expires in 23h │
  × nightly-report  4m   │ │ Ship the release?                                │
     error               │ │                                                  │
                         │ │   1  Approve once                                │
 ▸ DONE  1               │ │   2  Deny                                        │
                         │ │   3  Type an answer                              │
                         │ │                                                  │
                         │ │ Sending your answer to hello…                    │
                         │ └──────────────────────────────────────────────────┘
                         │
                         │ ────────────────────────────────────────────────────
                         │ Close the question to write to hello.
────────────────────────────────────────────────────────────────────────────────
 REVIEW    Tab bots    Esc close
```

**120x40**

```text
 BOTS    Alt+N Next question   2 need you
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │ digest ×    ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                     9m   │
     Which channel?                 │
❯ ? hello                      2m   │
     Ship the release?              │
                                    │
 FAILED  1                          │
  × nightly-report             4m   │
     error                          │
                                    │
 ▸ DONE  1                          │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ Today
                                    │
                                    │ ┌─ DECISION ────────────────────────────────────────────────────────────────────┐
                                    │ │ hello asks                                                     Expires in 23h │
                                    │ │ Ship the release?                                                             │
                                    │ │                                                                               │
                                    │ │   1  Approve once                                                             │
                                    │ │   2  Deny                                                                     │
                                    │ │   3  Type an answer                                                           │
                                    │ │                                                                               │
                                    │ │ Sending your answer to hello…                                                 │
                                    │ └───────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ Close the question to write to hello.
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 REVIEW    Tab bots    Esc close
```

### Decision overlay, refused

**80x24**

```text
 BOTS    Alt+N Next question   2 need you                    Updated 0s ago
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │ digest ×    ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │ Schedule   On demand
  ? digest          9m   │
     Which channel?      │
❯ ? hello           2m   │   ↑ 10 lines above · PgUp · what changed on main si…
     Ship the release?   │
                         │ ┌─ DECISION  2 of 2 ───────────────────────────────┐
 FAILED  1               │ │ hello asks                        Expires in 23h │
  × nightly-report  4m   │ │ Ship the release?                                │
     error               │ │                                                  │
                         │ │ ❯ 1  Approve once                                │
 ▸ DONE  1               │ │   2  Deny                                        │
                         │ │   3  Type an answer                              │
                         │ │                                                  │
                         │ │ bots: answer-not-approver                        │
                         │ └──────────────────────────────────────────────────┘
                         │
                         │ ────────────────────────────────────────────────────
                         │ Close the question to write to hello.
────────────────────────────────────────────────────────────────────────────────
 REVIEW    Enter arm    ↑↓ move    1-9 pick         × bots: answer-not-approver
```

**120x40**

```text
 BOTS    Alt+N Next question   2 need you                                                            Updated 0s ago
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │ digest ×    ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │ Schedule   On demand
  ? digest                     9m   │
     Which channel?                 │
❯ ? hello                      2m   │
     Ship the release?              │
                                    │
 FAILED  1                          │
  × nightly-report             4m   │
     error                          │
                                    │
 ▸ DONE  1                          │
                                    │
                                    │
                                    │ Today
                                    │
                                    │ 21:02  You
                                    │        what changed on main since yesterday?
                                    │
                                    │ 21:03  hello
                                    │        Three merges: the lint fix, the changelog and the CI cache bump.
                                    │
                                    │ ┌─ DECISION  2 of 2 ────────────────────────────────────────────────────────────┐
                                    │ │ hello asks                                                     Expires in 23h │
                                    │ │ Ship the release?                                                             │
                                    │ │                                                                               │
                                    │ │ ❯ 1  Approve once                                                             │
                                    │ │   2  Deny                                                                     │
                                    │ │   3  Type an answer                                                           │
                                    │ │                                                                               │
                                    │ │ bots: answer-not-approver                                                     │
                                    │ └───────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ Close the question to write to hello.
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 REVIEW    Enter arm    ↑↓ move    1-9 pick    t type    Tab bots                           × bots: answer-not-approver
```

### Decision overlay, gone

**80x24**

```text
 BOTS    Alt+N Next question   1 need you
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │ digest ×    ✓ hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  1            │
  ? digest          9m   │
     Which channel?      │
                         │
 FAILED  1               │
  × nightly-report  4m   │ Today
     error               │
                         │ ┌─ DECISION ───────────────────────────────────────┐
 ▾ DONE  2               │ │ hello asks                        Expires in 23h │
❯ ✓ hello           2m   │ │ Ship the release?                                │
     awaiting-decision   │ │                                                  │
  ✓ archive         1h   │ │ none                                             │
     disabled            │ │                                                  │
                         │ │ Answered elsewhere · Esc leaves the card         │
                         │ └──────────────────────────────────────────────────┘
                         │
                         │ ────────────────────────────────────────────────────
                         │ Close the question to write to hello.
────────────────────────────────────────────────────────────────────────────────
 REVIEW    Tab bots    Esc close
```

**120x40**

```text
 BOTS    Alt+N Next question   2 need you                                                            Updated 0s ago
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │ digest ×    ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │ Schedule   On demand
  ? digest                     9m   │
     Which channel?                 │
❯ ? hello                      2m   │
     Ship the release?              │
                                    │
 FAILED  1                          │
  × nightly-report             4m   │
     error                          │
                                    │
 ▸ DONE  1                          │
                                    │
                                    │
                                    │
                                    │
                                    │ Today
                                    │
                                    │ 21:02  You
                                    │        what changed on main since yesterday?
                                    │
                                    │ 21:03  hello
                                    │        Three merges: the lint fix, the changelog and the CI cache bump.
                                    │
                                    │ ┌─ DECISION ────────────────────────────────────────────────────────────────────┐
                                    │ │ hello asks                                                     Expires in 23h │
                                    │ │ Ship the release?                                                             │
                                    │ │                                                                               │
                                    │ │ none                                                                          │
                                    │ │                                                                               │
                                    │ │ Answered elsewhere · Esc leaves the card                                      │
                                    │ └───────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ Close the question to write to hello.
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 REVIEW    Tab bots    Esc close                                                      × bots: item-answered-differently
```

### Decision overlay, grant present

**80x24**

```text
 BOTS    Alt+N Next question   2 need you
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │ digest ×    ? hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │
  ? digest          9m   │ Today                                PgUp  1 earlier
     Which channel?      │
❯ ? hello           2m   │ ┌─ DECISION  2 of 2 ───────────────────────────────┐
     Ship the release?   │ │ hello asks                        Expires in 23h │
                         │ │ Ship the release?                                │
 FAILED  1               │ │                                                  │
  × nightly-report  4m   │ │   1  Approve once                                │
     error               │ │   2  Approve and stop asking for send from       │
                         │ │      hello until 22:14                           │
 ▸ DONE  1               │ │   3  Deny                                        │
                         │ │   4  Type an answer                              │
                         │ │                                                  │
                         │ │ 1-4 picks a reply                                │
                         │ └──────────────────────────────────────────────────┘
                         │
                         │ ────────────────────────────────────────────────────
                         │ Close the question to write to hello.
────────────────────────────────────────────────────────────────────────────────
 REVIEW    Enter arm    ↑↓ move    1-9 pick    t type    Tab bots
```

**120x40**

```text
 BOTS    Alt+N Next question   2 need you
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │ digest ×    ? hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                     9m   │
     Which channel?                 │
❯ ? hello                      2m   │
     Ship the release?              │
                                    │
 FAILED  1                          │
  × nightly-report             4m   │
     error                          │
                                    │
 ▸ DONE  1                          │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ Today
                                    │
                                    │ ┌─ DECISION  2 of 2 ────────────────────────────────────────────────────────────┐
                                    │ │ hello asks                                                     Expires in 23h │
                                    │ │ Ship the release?                                                             │
                                    │ │                                                                               │
                                    │ │   1  Approve once                                                             │
                                    │ │   2  Approve and stop asking for send from hello until 22:14                  │
                                    │ │   3  Deny                                                                     │
                                    │ │   4  Type an answer                                                           │
                                    │ │                                                                               │
                                    │ │ 1-4 picks a reply                                                             │
                                    │ └───────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ Close the question to write to hello.
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 REVIEW    Enter arm    ↑↓ move    1-9 pick    t type    Tab bots
```

### Choice overlay, numbered options

**80x24**

```text
 BOTS    Alt+N Next question   2 need you
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │  ? digest ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │
❯ ? digest          9m   │ Today                                PgUp  1 earlier
     Which channel?      │
  ? hello           2m   │ ┌─ QUESTION  1 of 2 ───────────────────────────────┐
     Ship the release?   │ │ digest asks                       Expires in 23h │
                         │ │ Which channel?                                   │
 FAILED  1               │ │                                                  │
  × nightly-report  4m   │ │   1  email                                       │
     error               │ │   2  chat                                        │
                         │ │   3  Deny                                        │
 ▸ DONE  1               │ │   4  Type an answer                              │
                         │ │                                                  │
                         │ │ 1-4 picks a reply                                │
                         │ └──────────────────────────────────────────────────┘
                         │
                         │
                         │ ────────────────────────────────────────────────────
                         │ Close the question to write to digest.
────────────────────────────────────────────────────────────────────────────────
 REVIEW    Enter arm    ↑↓ move    1-9 pick    t type    Tab bots
```

**120x40**

```text
 BOTS    Alt+N Next question   2 need you
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │  ? digest ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
❯ ? digest                     9m   │
     Which channel?                 │
  ? hello                      2m   │
     Ship the release?              │
                                    │
 FAILED  1                          │
  × nightly-report             4m   │
     error                          │
                                    │
 ▸ DONE  1                          │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │
                                    │ Today
                                    │
                                    │ ┌─ QUESTION  1 of 2 ────────────────────────────────────────────────────────────┐
                                    │ │ digest asks                                                    Expires in 23h │
                                    │ │ Which channel?                                                                │
                                    │ │                                                                               │
                                    │ │   1  email                                                                    │
                                    │ │   2  chat                                                                     │
                                    │ │   3  Deny                                                                     │
                                    │ │   4  Type an answer                                                           │
                                    │ │                                                                               │
                                    │ │ 1-4 picks a reply                                                             │
                                    │ └───────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ Close the question to write to digest.
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 REVIEW    Enter arm    ↑↓ move    1-9 pick    t type    Tab bots
```

### Palette and help, filtered

**80x24**

```text
 BOTS    Alt+N Next question   2 need you
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  2            │
  ? digest          9m   │
     Which channel?      │                    No bot chosen.
  ? hello           2m   │       Press Tab and pick one in the bots list.
     Ship the release?   │
                         │              Tab            bots panel
 FAILED  1               │              ?              every key
  × nightly-report  4m   │              / Ctrl+P       commands
     error               │
                         │
 ▸ DONE  1               │
                         │
                         │  ──────────────────────────────────────────────────
                         │  Commands                                    0 of 0
                         │
                         │  /able
                         │
                         │  Nothing matches able.
────────────────────────────────────────────────────────────────────────────────
 WRITE    ↑↓ select    type to filter    Bksp delete    Enter select
```

**120x40**

```text
 BOTS    Alt+N Next question   2 need you
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  2                       │
  ? digest                     9m   │
     Which channel?                 │
  ? hello                      2m   │
     Ship the release?              │
                                    │
 FAILED  1                          │
  × nightly-report             4m   │
     error                          │
                                    │
 ▸ DONE  1                          │                                  No bot chosen.
                                    │                     Press Tab and pick one in the bots list.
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
                                    │  ───────────────────────────────────────────────────────────────────────────────
                                    │  Commands                                                                 0 of 0
                                    │
                                    │  /able
                                    │
                                    │  Nothing matches able.
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 WRITE    ↑↓ select    type to filter    Bksp delete    Enter select    Esc close
```

### Too-small screen, below 24 columns or 8 rows

**30x7**

```text
Too small · Ctrl+D exit






```

### Card, the answered reply

**80x24**

```text
 BOTS    Alt+N Next question   1 need you                    Updated 0s ago
────────────────────────────────────────────────────────────────────────────────
 BOTS  4                 │ digest ×    ✓ hello ×
─────────────────────────┼──────────────────────────────────────────────────────
 NEEDS YOU  1            │ Schedule   On demand
  ? digest          9m   │
     Which channel?      │
                         │
 FAILED  1               │
  × nightly-report  4m   │ Today
     error               │
                         │ 21:02  You
 ▾ DONE  2               │        what changed on main since yesterday?
❯ ✓ hello           2m   │
     awaiting-decision   │ 21:03  hello
  ✓ archive         1h   │        Three merges: the lint fix, the changelog
     disabled            │        and the CI cache bump.
                         │
                         │   ✓ Approved once for hello
                         │
                         │ ────────────────────────────────────────────────────
                         │ WRITE  hello ❯ Enter to type
────────────────────────────────────────────────────────────────────────────────
 WRITE    Enter type    Tab bots    ↑↓ scroll    Ctrl+←→ tabs    Ctrl+W close
```

**120x40**

```text
 BOTS    Alt+N Next question   1 need you                                                            Updated 0s ago
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 BOTS  4                            │ digest ×    ✓ hello ×
────────────────────────────────────┼───────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU  1                       │ Schedule   On demand
  ? digest                     9m   │
     Which channel?                 │
                                    │
 FAILED  1                          │
  × nightly-report             4m   │
     error                          │
                                    │
 ▾ DONE  2                          │
❯ ✓ hello                      2m   │
     awaiting-decision              │
  ✓ archive                    1h   │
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
                                    │ Today
                                    │
                                    │ 21:02  You
                                    │        what changed on main since yesterday?
                                    │
                                    │ 21:03  hello
                                    │        Three merges: the lint fix, the changelog and the CI cache bump.
                                    │
                                    │   ✓ Approved once for hello
                                    │
                                    │ ─────────────────────────────────────────────────────────────────────────────────
                                    │ WRITE  hello ❯ Enter to type
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 WRITE    Enter type    Tab bots    ↑↓ scroll    Ctrl+←→ tabs    Ctrl+W close
```

---

## 5. WHAT THE FRAMES DO NOT SHOW

| Not shown | Why, and where it is settled |
|-----------|------------------------------|
| Colour | System is the default palette and Mono is the one the `ui` verb selects when `NO_COLOR` is set, by passing `--mono`. Meaning is always in the glyph and the label, so a Mono frame is the same frame with every colour reset. [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/theme.rs:61-82] [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/README.md:61-62] |
| The inks on the focused row | The selected row stands on the selection band with its name in bold, only in the zone that holds the keys; at sixteen colours and in mono it stands in reverse video. A plain-text frame shows neither ink, fill nor reverse video, so the selected row reads like the rows around it and the frame reads the same in a diff. |
| The cursor in free text | Drawn as `> ` before the typed text. The real cursor sits after the last character. |
| The 5-second refresh | No frame changes when a read returns the same rows. The read age at the header line's right end is the only cell that moves. |
| A 2,000-row list | The frame shows 15 list lines at 80x24 and 31 at 120x40. The list scrolls, and the selection stays visible. The frame is the window, not the list. |
| The too-small screen at 20 columns | The line takes the longest form that fits rather than truncating, so at 20 columns it reads `Ctrl+D exit`, from 23 columns `Too small · Ctrl+D exit`, and the full `Too small <cols>x<rows> · needs 24x8 · Ctrl+D exit` wherever that fits. |
| The overlay over a scrolled list | The panel clears its own area, so the rows behind it are not drawn. The header line and the status bar stay visible, which is how the operator keeps their place. |
| A grant the item does not carry | The overlay and the detail column draw a grant's kind and rung only when the item carries them. Frame 17's item carries none, so no grant line is drawn. Frame 22's item carries one, so the line is. [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/006-approval-grants/spec.md, REQ-001] |
| The detail column's grant lines | Frame 2's item carries no grant, so the detail column draws none. When an item carries one, the detail column draws the same grant line frame 22 draws in the overlay. |

---

## 6. THE VISUAL REFERENCES

The frames above are drawn from the payload shapes and the reference sources, not traced from a picture. These are the pictures they were checked against, and each one is named so a reader can open it. [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/research/ui-advisory.md:72] The pictures are gitignored and stay local. Rows I01 to I04 and section 4 of `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/research/context-manifest.md` give each one's source and sha256.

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
| The minimum-size screen and its one message | [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/render.rs:26-35] |
| The footer key line | [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/render.rs:95-105] |
| The banner above the input | [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/render.rs:221-229] |
| The overlay panel: list, detail, prompt, status, buttons | [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/render/overlay.rs:2-142] |
| The numbered approval choices | [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/render/overlay.rs:96-109] |
| The six status markers and their labels | [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/activity.rs:6-33] |
| The System and Mono palettes | [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/theme.rs:61-82] |
| `NO_COLOR` starting in Mono | [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/README.md:61-62] |
| The seven activity groups, in order | Upstream OpenBot, file `app/src/lib/bot-lifecycle/activity-groups.ts`, lines 17 to 41 |
| The routine row: what it does, when it starts, that it acts | [SOURCE: specs/system-skilled-bots/context/repositories/OpenBot-main/app/src/components/routines/routines-list.tsx:57-61] |
| The routine trigger summary, schedules first | [SOURCE: specs/system-skilled-bots/context/repositories/rakazo-main/apps/web/src/pages/routines/RoutineList.tsx:15-30] |
| The activity panel's rows and error state | [SOURCE: specs/system-skilled-bots/context/repositories/OpenMausBot-main/src/components/ActivityPanel.tsx:34-50] |
| The expired card, visible and unanswerable | [SOURCE: specs/system-skilled-bots/context/repositories/OpenMausBot-main/src/components/ApprovalCard.tsx:93-95] [SOURCE: specs/system-skilled-bots/context/repositories/OpenMausBot-main/src/components/ApprovalCard.tsx:466-467] |
| The card that folds away when the item is no longer pending | [SOURCE: specs/system-skilled-bots/context/repositories/OpenBot-main/app/src/components/approvals/inline-approval.tsx:77-81] |
| The number key that takes the choice it stands at | Upstream OpenGhost, file `ask-card.js`, lines 264 to 268 |
| Deny placed first | Upstream OpenGhost, file `approval-card.js`, lines 129 to 130 |
| The keys that lock after the first press | Upstream OpenGhost, file `approval-card.js`, lines 136 to 140 and 182 to 190 |
| The `typing` guard that pauses the single-key shortcuts | [SOURCE: specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-tui/src/app/overlays.rs:354-370] |
| The `y`/`n` prompt and the closed input that answers nothing | [SOURCE: specs/system-skilled-bots/context/repositories/turnstone-main/turnstone/cli.py:431-447] |
| The default deny this screen does not copy | [SOURCE: specs/system-skilled-bots/context/repositories/turnstone-main/turnstone/cli.py:476-487] |
| Control characters replaced with `?` before drawing | Upstream turnstone, file `turnstone/ui/colors.py`, lines 76 to 89, the nearest source, which keeps line feed and tab. The openhuman filter `safe_text` drops them and is not the model |
| The activity row shape the pane draws | [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/001-activity-and-actor/spec.md, REQ-002] |
| The routine row shape the pane draws | [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/002-routine-layer/spec.md, REQ-007] |
| The inbox item shape, and the grant the overlay shows | [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/001-activity-and-actor/spec.md, REQ-003] [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/006-approval-grants/spec.md, REQ-001] |
| The banner's key, corrected from `Ctrl+P` | [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/spec.md:250] |
| The three glyphs this phase adds | [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/spec.md:249] |
