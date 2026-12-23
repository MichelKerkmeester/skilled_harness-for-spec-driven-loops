---
title: "BOT-045 -- Every bound key is drawn in the frame that binds it"
description: "This scenario proves that the status bar names the keys of the focused zone, that the bots panel leads with `Enter Open` on its footer, that the source names `1-9 Choose`, `↑↓ Choose` and `Enter Send` for an open question and no letter that denies or approves, that the command menu names `Enter Run` and `Esc Back`, and that the open-bot tab row draws one tab per open bot with its state glyph, shown name and close mark."
version: 1.0.11.0
---

# BOT-045 -- Every bound key is drawn in the frame that binds it

This document is the execution contract for `BOT-045`. It names the verbs, the records and the requirement it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator runs the crate's render-keys test, which draws each frame into a test backend and asserts that every bound key appears in it. The test draws every row of the key table at 80x24, draws the too-small row at 30x7 and asserts each chat status bar fits inside the 80 columns it draws into. The operator runs the panes test, which asserts the bots panel and the open-bot tab row. The operator then searches the source for the status bar strings the tests assert.

### Why This Matters

A key the operator cannot see is a key they will not press, and a key they find by accident is one they press without knowing what it does. A question takes no letter as an answer: a letter opens the line for your words, so a slip of the finger never approves. The width bound matters because the status bar drops a label by priority when the line does not fit, and it drops it exactly when the operator has the least room to read it.

---

## 2. SCENARIO CONTRACT

- Objective: Prove every bound key is drawn in its frame at 80x24 and at the too-small size, and the open-bot tab row draws one tab per open bot with its state glyph, shown name and close mark.
- Real user request: `Show me every key the screen binds is on the screen, and that the open-bot tab row names each open bot.`
- Prompt: `Show me every key the screen binds is on the screen, and that the open-bot tab row names each open bot.`
- Expected execution process: run the render-keys test, run the panes test, then search the source for the status bar and overlay strings.
- Expected signals: both tests pass, the source search finds the four status bar labels and the seven labels of the panel, the menu and the question card, and no `n deny` or `y approve once`.
- Desired user-visible outcome: the operator sees a screen whose every key is written where they will look for it.
- Pass/fail: PASS if both tests pass and every named label is present in the source. FAIL if a test fails, a label is missing or a letter answers a question.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me every key the screen binds is on the screen, and that the open-bot tab row names each open bot.`

> **No tty.** The render-keys test draws into a test backend rather than a terminal, so every assertion here runs from a pipe with no terminal.

> **No live state.** The fake CLI at `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/fixtures/bots` prints the payloads under `tests/fixtures/payloads/`, so no test reads a live state root.

### Commands

Run from the repository root in a POSIX shell. One block, five turns.

```bash
# 1. Turn 1: run the render-keys test.
REPO_ROOT="$(git rev-parse --show-toplevel)"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
cargo test --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml" --test render_keys; echo "exit=$?"
# 2. Turn 2: run the panes test, which asserts the bots panel and the open-bot tab row.
cargo test --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml" --test panes; echo "exit=$?"
# 3. Turn 3: compare the status bar labels against the fixed list.
printf '%s\n' 'Ctrl+←→ Tabs' '↑↓ Move' '/ Commands' 'Ctrl+D Exit' | sort > "$W/bar.txt"
rg -o 'Ctrl\+←→ Tabs|↑↓ Move|/ Commands|Ctrl\+D Exit' "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys" | cut -d: -f2- | sort -u > "$W/bar-seen.txt"
diff "$W/bar.txt" "$W/bar-seen.txt"; echo "exit=$?"
# 4. Turn 4: compare the bots panel footer and the card prompt against the fixed list, then check that no letter answers a question.
printf '%s\n' 'Enter Open' '↑↓ Choose' '1-9 Choose' 'Type your answer' 'Enter Send' 'Esc Back' 'Enter Run' | sort > "$W/overlay.txt"
rg -o 'Enter Open|↑↓ Choose|1-9 Choose|Type your answer|Enter Send|Esc Back|Enter Run' "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys" | cut -d: -f2- | sort -u > "$W/overlay-seen.txt"
diff "$W/overlay.txt" "$W/overlay-seen.txt"; echo "exit=$?"
rg -n 'label: "[a-z] ' "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/overlay.rs"; echo "exit=$?"
# 5. Turn 5: read the open-bot tab row's drawing and hit test.
rg -n 'pub fn (layout|line|hit)' "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs"; echo "exit=$?"
# Last. Remove the throwaway world.
rm -rf "$W"
```

### Turn 1 -- every bound key is drawn

- Expected: `test result: ok` for `render_keys` and `exit=0`, with every row of the key table drawn at 80x24, the too-small row drawn at 30x7 and each chat status bar inside the 80 columns it draws into.

### Turn 2 -- the open-bot tab row draws its tabs

- Expected: `test result: ok` for `panes` and `exit=0`, with the shell frames carrying the open-bot tab row at both sizes.

### Turn 3 -- the status bar names the four navigation labels

- Expected: `diff` prints nothing and `exit=0`, so the source holds the four labels `Ctrl+←→ Tabs`, `↑↓ Move`, `/ Commands` and `Ctrl+D Exit`.

### Turn 4 -- the bots panel footer and the overlays name their keys

- Expected: `diff` prints nothing and `exit=0`, so the source holds exactly `Enter Open`, `↑↓ Choose`, `1-9 Choose`, `Type your answer`, `Enter Send`, `Esc Back` and `Enter Run`.
- Expected: the last search finds nothing and prints `exit=1`, so no single letter is a key on a question.

### Turn 5 -- the open-bot tab row draws layouts, lines and hit tests

- Expected: three matches, one each for `layout`, `line` and `hit`, with exit 0.

### Expected

- `test result: ok` on both tests.
- Both `diff` runs printing nothing with `exit=0`.
- `Enter Open`, `↑↓ Choose`, `1-9 Choose`, `Type your answer`, `Enter Send`, `Esc Back` and `Enter Run` each present, and no single-letter label in `keys/overlay.rs`.
- The three open-bot tab row functions `layout`, `line` and `hit`.

### Evidence

Both `cargo test` outputs with their exits, both `diff` exits with their empty output, the empty letter search with its `exit=1` and the three tab row function matches.

### Pass / Fail

- **Pass**: both tests pass and every named label is present in the source and no single letter answers a question.
- **Fail**: a test fails, a label is missing, a single letter answers a question or the tab order differs.
- **Skip**: only when `cargo` is unavailable, when `.skilled/skills/system-skilled-bots/runtime/bots-tui` is missing because phase 003 has not landed, or when the `render_keys` test file is absent, naming the missing piece and phase 003 as the blocker.

### Failure Triage

1. `error: manifest path ... does not exist`: phase 003 has not landed. Read the crate list in the phase 003 spec.
2. `no test target named render_keys`: the test file is missing. Read the phase 003 file table.
3. The test fails at 80x24: a key-table row's label is not drawn in its frame. Read the view that draws that row's context and add the label.
4. The test fails at 30x7: the too-small frame draws more than the resize line. Read the too-small branch and draw the resize line alone.
5. A chat status bar is wider than 80 columns: the status bar draws a label it cannot hold. Read the chat status bar labels and shorten the line.
6. The letter search finds a row: a single letter became a key on a question. Read that row in `keys/overlay.rs`, because every letter there must open the line for your words.
7. The tab row draws no tab: the bots panel holds no status row for a bot, so no tab opened. Wait for the status read and read `tab_order` in `state/tabs.rs`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/banner-and-overlay.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs` | Draws one frame per message |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/` | Holds the tab and overlay state the frame reads |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/render_keys.rs` | The test-backend assertions that every bound key is drawn |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/panes.rs` | One buffer snapshot per pane per state at both sizes |

The open-bot tab row and the palette keys are [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/spec.md:205]. The drawn-key rule is [SOURCE: specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/spec.md:207].

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-045
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/banner-and-overlay.md`
