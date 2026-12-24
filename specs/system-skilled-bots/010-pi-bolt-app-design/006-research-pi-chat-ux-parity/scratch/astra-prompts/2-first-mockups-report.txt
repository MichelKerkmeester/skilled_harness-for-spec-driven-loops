Implemented all 13 interactive scenes in `examples/pi_chat/`.

**Build passed.** All nine tests passed. The example produces no warnings. The existing library warning in `src/terminal.rs:499` remains untouched.

### Files written

| File | Purpose |
|---|---|
| `main.rs` | CLI, keyboard handling, scene and bot state |
| `chat.rs` | Transcript, grouped tools, highlighted diffs and activity |
| `form.rs` | Questions, notes, previews, review and permission confirmation |
| `ui.rs` | Responsive layout, editor, footer and bot switcher |
| `tests.rs` | Reference comparisons, colour checks and interaction tests |

### Scenes and visual proof

I rendered all 52 combinations of scene, variant and terminal size. Cell positions below are zero-based at 120×40 unless specified otherwise.

| Scene | Keys | Cells checked against reference |
|---|---|---|
| `empty` | Type, Enter | Rules at rows 35 and 37, cursor at `(3,36)` |
| `rest` | Ctrl+O, Ctrl+T | All 40 rows match `03-done` except the bot footer |
| `work` | Ctrl+O | Prompt row 0, group row 5, active child row 6, spinner row 33 |
| `edit` | Ctrl+O | Edit row 11, diff gutters and syntax colours, running command row 25 |
| `command` | Ctrl+O | Running command row 31, spinner row 33. Matches `05` except the footer |
| `steer` | Alt+Up | Queue rows 30–31, activity row 33 |
| `ask` | Arrows, digits, Space, Enter, Tab, Shift+Tab, n, Ctrl+] | Compared single choice, notes, multiple choice, preview, review and submitted answers with `20–29` |
| `ask-one` | Select, Enter, Esc | Question replaces editor, upper rule row 22 |
| `approve` | Select, Enter, Esc | Permission rule row 23, question row 26, exact command underneath |
| `slash` | Type, arrows, Tab, Enter, Esc | Editor moves to rows 29–31, suggestions start at row 32 |
| `bots` | Ctrl+G, arrows, Enter, Esc | Switcher opens within the chat page. Wide sidebar leaves 92 chat columns |
| `other-asks` | Alt+N | Attention indicator on footer row 38 |
| `failed` | Ctrl+O | At 80×24, matches `01-failed` except the bot footer |

PageUp, PageDown, Ctrl+O, Ctrl+T and editor typing are supported. **Ctrl+Q quits.**

### Variants

| Scene | Variant A | Variant B | Recommendation |
|---|---|---|---|
| `bots` | Full-width chat with switcher | Reversible sidebar | **A** |
| `ask-one` | Compact confirmation | Full review | **A** |
| `rest` | Expanded thoughts | Folded thoughts | **A** |

### Deliberate differences from Pi

- **Ctrl+G** opens bots, preserving Ctrl+B for cursor-left.
- The footer identifies `shop-helper`.
- Pending messages say **Queued follow-up** because actual steering is unavailable.
- Single questions and permissions always require a separate confirmation.
- Narrow question layouts shorten keyboard hints and stack previews.
- Slash suggestions use bot-oriented commands.
- The working group exposes its active child.

Everything uses invented data. Permission confirmation never executes the displayed command. Some management commands acknowledge their selection as previews.

### Capture commands

```sh
cargo build --locked --offline --example pi_chat
cargo run --locked --offline --example pi_chat -- rest --still
cargo run --locked --offline --example pi_chat -- ask --still
cargo run --locked --offline --example pi_chat -- bots --variant b --still
cargo run --locked --offline --example pi_chat -- edit --dump 80x24
```

Verification used Ratatui's TestBackend. Actual terminal font rendering and physical keyboard behaviour remain unverified pending your captures.