---
title: "BOT-045 -- Every bound key is drawn in the frame that binds it"
description: "This scenario proves that every bound key is drawn in the frame that binds it or listed in the help panel for the same place, that the bots list draws its own keys row, that the source names `1-9 Choose`, `↑↓ Move` and `Enter Send` for an open question and no letter that denies or approves, that the command menu names `Enter Run` and `Esc Back`, and that a conversation draws no status bar and no tab row."
version: 1.0.16.0
---

# BOT-045 -- Every bound key is drawn in the frame that binds it

This document is the execution contract for `BOT-045`. It names the verbs, the records and the requirement it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator runs the crate's render-keys test, which draws each frame into a test backend and asserts that every bound key appears in it or in the help list for the same place. The test draws every row of the key table at 80x24 and the too-small row at 30x7. The operator runs the panes test, which asserts the frame's bands, the header line on the views that keep it and the composer between its two rules. The operator then searches the source for the key strings the tests assert.

### Why This Matters

A key the operator cannot see is a key they will not press, and a key they find by accident is one they press without knowing what it does. A question takes no letter as an answer: a letter opens the line for your words, so a slip of the finger never approves. The width bound matters because the status bar drops a label by priority when the line does not fit, and it drops it exactly when the operator has the least room to read it.

---

## 2. SCENARIO CONTRACT

- Objective: Prove every bound key is drawn in its frame at 80x24 and at the too-small size or listed in the help panel for the same place, and that a conversation draws no status bar and no tab row.
- Real user request: `Show me every key the screen binds is on the screen or in its help list, and that the conversation page draws no key legend row of its own.`
- Prompt: `Show me every key the screen binds is on the screen or in its help list, and that the conversation page draws no key legend row of its own.`
- Expected execution process: run the render-keys test, run the panes test, then search the source for the key and overlay strings.
- Expected signals: both tests pass, the source search finds the four navigation labels and the seven labels of the list, the menu and the question card, the list layer's own title, bot and keys rows are found, and no `n deny` or `y approve once`.
- Desired user-visible outcome: the operator sees a screen whose every key is written where they will look for it.
- Pass/fail: PASS if both tests pass, every named label is present in the source and the list layer's rows are found. FAIL if a test fails, a label is missing or a letter answers a question.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me every key the screen binds is on the screen or in its help list, and that the conversation page draws no key legend row of its own.`

> **No tty.** The render-keys test draws into a test backend rather than a terminal, so every assertion here runs from a pipe with no terminal.

> **No live state.** The fake CLI at `.skilled/skills/system-skilled-bots/app/tests/fixtures/bots` prints the payloads under `tests/fixtures/payloads/`, so no test reads a live state root.

### Commands

Run from the repository root in a POSIX shell. One block, five turns.

```bash
# 1. Turn 1: run the render-keys test.
REPO_ROOT="$(git rev-parse --show-toplevel)"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
cargo test --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml" --test render_keys; echo "exit=$?"
# 2. Turn 2: run the panes test, which asserts the frame's bands, the header line on the views that keep it and the composer between its two rules.
cargo test --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml" --test panes; echo "exit=$?"
# 3. Turn 3: compare the navigation labels against the fixed list.
printf '%s\n' 'Ctrl+←→ Tabs' '↑↓ Move' '/ Commands' 'Ctrl+D Exit' | sort > "$W/bar.txt"
rg -o 'Ctrl\+←→ Tabs|↑↓ Move|/ Commands|Ctrl\+D Exit' "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/src/keys" | cut -d: -f2- | sort -u > "$W/bar-seen.txt"
diff "$W/bar.txt" "$W/bar-seen.txt"; echo "exit=$?"
# 4. Turn 4: compare the list, menu and card labels against the fixed list, then check that no letter answers a question.
printf '%s\n' 'Enter Open' '↑↓ Move' '1-9 Choose' 'Type your answer' 'Enter Send' 'Esc Back' 'Enter Run' | sort > "$W/overlay.txt"
rg -o 'Enter Open|↑↓ Move|1-9 Choose|Type your answer|Enter Send|Esc Back|Enter Run' "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/src/keys" | cut -d: -f2- | sort -u > "$W/overlay-seen.txt"
diff "$W/overlay.txt" "$W/overlay-seen.txt"; echo "exit=$?"
rg -n 'label: "[a-z] ' "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/src/keys/overlay.rs"; echo "exit=$?"
# 5. Turn 5: read the bots list layer's own title, bot and keys rows. No row draws the open bots.
rg -n 'pub fn (list_title_line|bot_line|list_keys_line)' "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs"; echo "exit=$?"
# Last. Remove the throwaway world.
rm -rf "$W"
```

### Turn 1 -- every bound key is drawn

- Expected: `test result: ok` for `render_keys` and `exit=0`, with every row of the key table drawn at 80x24 or listed in the help panel for the same place, and the too-small row drawn at 30x7.

### Turn 2 -- the frame's bands and rules draw

- Expected: `test result: ok` for `panes` and `exit=0`, with the frames carrying the header line on the views that keep it, the composer between its two rules, and no frame part hidden between 24x8 and 80x24.

### Turn 3 -- the source names the four navigation labels

- Expected: `diff` prints nothing and `exit=0`, so the source holds the four labels `Ctrl+←→ Tabs`, `↑↓ Move`, `/ Commands` and `Ctrl+D Exit`.

### Turn 4 -- the list, menu and card labels stand in the source

- Expected: `diff` prints nothing and `exit=0`, so the source holds exactly `Enter Open`, `↑↓ Move`, `1-9 Choose`, `Type your answer`, `Enter Send`, `Esc Back` and `Enter Run`. The list itself draws its own keys row `type to search · ↑↓ move · Enter open · / actions · Esc close` from `list_keys_line` in `src/components/sidebar.rs`, not from these table labels.
- Expected: the last search finds nothing and prints `exit=1`, so no single letter is a key on a question.

### Turn 5 -- the bots list layer draws its own title, bot and keys rows

- Expected: three matches, one each for `list_title_line`, `bot_line` and `list_keys_line`, with exit 0.

### Expected

- `test result: ok` on both tests.
- Both `diff` runs printing nothing with `exit=0`.
- `Enter Open`, `↑↓ Move`, `1-9 Choose`, `Type your answer`, `Enter Send`, `Esc Back` and `Enter Run` each present, and no single-letter label in `keys/overlay.rs`.
- The three list layer functions `list_title_line`, `bot_line` and `list_keys_line`.

### Evidence

Both `cargo test` outputs with their exits, both `diff` exits with their empty output, the empty letter search with its `exit=1` and the three list layer function matches.

### Pass / Fail

- **Pass**: both tests pass, every named label is present in the source, the list layer's three functions are found and no single letter answers a question.
- **Fail**: a test fails, a label is missing, a single letter answers a question or the list layer draws no keys row.
- **Skip**: only when `cargo` is unavailable, when `.skilled/skills/system-skilled-bots/app` is missing, or when the `render_keys` test file is absent, naming the missing piece as the blocker.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Check that the checkout holds `.skilled/skills/system-skilled-bots/app/`.
2. `no test target named render_keys`: the test file is missing. Check that `tests/render_keys.rs` exists in the crate.
3. The test fails at 80x24: a key-table row's label is neither drawn in its frame nor listed in the help panel for that place. Read the view that draws that row's context and the groups in `src/state/help.rs`.
4. The test fails at 30x7: the too-small frame draws more than the resize line. Read the too-small branch and draw the resize line alone.
5. The list layer draws no keys row: read `list_keys_line` in `src/components/sidebar.rs`, which draws `type to search · ↑↓ move · Enter open · / actions · Esc close`, drops `↑↓ move` and then `Ctrl+N next question` when the row is too narrow, and says `Esc clear` while a search is on.
6. The letter search finds a row: a single letter became a key on a question. Read that row in `keys/overlay.rs`, because every letter there must open the line for your words.
7. The list layer draws no bot row: the status read named no bot. Wait for the status read and read `bots_by_attention` in `src/state/attention.rs`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/banner-and-overlay.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/app.rs` | Draws one frame per message |
| `.skilled/skills/system-skilled-bots/app/src/state/` | Holds the tab and overlay state the frame reads |
| `.skilled/skills/system-skilled-bots/app/tests/render_keys.rs` | The test-backend assertions that every bound key is drawn or listed in help |
| `.skilled/skills/system-skilled-bots/app/tests/panes.rs` | The frame tests: the bands, the header line on the views that keep it, the composer between two rules and the first-run page |

The drawn-key rule is proven by `every_bound_label_is_drawn` in `.skilled/skills/system-skilled-bots/app/tests/render_keys.rs`, and the list layer's own rows by `list_lines` in `.skilled/skills/system-skilled-bots/app/src/screens/bot_panel.rs`.

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-045
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/banner-and-overlay.md`
