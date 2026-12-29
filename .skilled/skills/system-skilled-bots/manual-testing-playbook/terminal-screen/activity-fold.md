---
title: "BOT-121 -- The bots list draws its quiet groups open, folds one on a click and scrolls when it outgrows the terminal"
description: "This scenario proves that the bots list draws its quiet groups open however tall the list is, that a click on a quiet heading folds the group to one line and a second click opens it, that a folded group opens while the shown bot stands in it and folds again when the bot leaves, that a list taller than the terminal scrolls with a count of the bots below on its last row, and that ASCII draws the fold mark as `[+]`."
version: 1.0.12.0
---

# BOT-121 -- The bots list draws its quiet groups open, folds one on a click and scrolls when it outgrows the terminal

This document is the execution contract for `BOT-121`. It names the world, the sizes and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with one asking bot and four bots that finish, runs them all and opens the screen at 120 columns by 40 rows. The screen opens on the asking bot's conversation, and `Tab` opens the bots list over the page: `Needs you  1` draws open with the asking bot's row and its question under it, `Done  4` draws open with its four rows, and no fold mark stands before either heading, because the layer draws a quiet group open unless the operator folded it, however tall the list is. A click on the `Done  4` heading folds the group to one line, `▸ Done  4`, and a second click opens it again. With the group folded, stepping the shown bot down into it opens it while the bot stands there, and stepping back up folds it again. At 80 columns by 10 rows the open list is taller than the terminal, so it draws a window that keeps the shown bot's row in view and counts the bots below on its last row as ` ↓ <n> more`. Under `--ascii` the folded heading reads `[+] Done  4`.

The scenario runs twice, once per executor variant: the stub variant with the shipped stand-in executor, and the external variant with real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

On a small terminal a long list pushes the rows that need the operator off the screen. The list keeps the shown bot's row in view and counts what stands below it, and the operator folds a quiet group with a click when its rows are in the way. The fold opens only where the operator looks.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the list draws its quiet groups open, folds one on a click, opens a folded group while the shown bot stands in it and scrolls when it outgrows the terminal.
- Real user request: `Keep what needs me on one screen when the activity list gets long.`
- Prompt: `Keep what needs me on one screen when the activity list gets long.`
- Expected execution process: build the binary, make the world, park one question, run four finishing bots, open the screen at 120x40, open the list with `Tab`, click the `Done  4` heading twice, fold it again and step the shown bot down into the group and back up, resize to 80x10 and read the window, leave with `Ctrl+D` twice, then open the screen under `--ascii` and read the folded heading.
- Expected signals: the park prints `exit=5` and each finishing run `exit=0`. At 120x40 the list shows `Needs you  1` open with the question under the asking bot's row, `Done  4` open with its four `✓` rows and no fold mark before either heading, and the key row ` ↑↓ move · Enter open · Esc close` under the last group. A click on the `Done  4` heading folds it to `▸ Done  4` on one line and a second click opens it. With the group folded, stepping the shown bot into it drops the fold mark and draws the `✓` rows, and stepping back up reads `▸ Done  4` again. At 80x10 the open list outgrows the terminal and its last row reads ` ↓ <n> more`. Under `--ascii` the folded heading reads `[+] Done  4`.
- Desired user-visible outcome: the operator sees the question and the quiet groups on one screen, folds a group with a click and opens it by stepping into it.
- Pass/fail: PASS if every expected signal holds. FAIL if a quiet group draws a fold mark before any click, if a click on the heading changes nothing, if a folded group never opens while the shown bot stands in it, or if a list taller than the terminal draws no count of the bots below.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Keep what needs me on one screen when the activity list gets long.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access. A model that words its question differently still passes when the frame holds, because the turns check where the screen draws things, not the words.

> **The sizes matter.** Turns 1 to 3 open at 120 columns by 40 rows, where the whole list fits. Turn 4 resizes to 80 columns by 10 rows, where the open list is taller than the terminal: a terminal window resize, or under tmux `tmux resize-window -x 80 -y 10`.

### Commands

Run from the repository root in a POSIX shell. The first block builds the world and opens the screen, the second removes the world.

```bash
# 1. Build the binary once, then a throwaway world. VARIANT=stub uses the shipped stand-in executor and VARIANT=external a cli-pi bot on opencode-go deepseek-v4.1-flash.
VARIANT="${VARIANT:-stub}"
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/app/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
# bot <id> <stub body> <external body> [timeout seconds]
bot() {
  mkdir -p "$W/checkout/bots/$1"
  if [ "$VARIANT" = external ]; then
    printf -- '---\nid: %s\ntrigger: {kind: manual}\nruntime: {kind: cli-pi, model: opencode-go/deepseek-v4.1-flash}\nsandbox: read-only\nisolation: shared\ndelivery: local-only\nbudget: {maxIterations: 1, maxDurationMinutes: 5, timeoutSeconds: %s}\n---\n%b\n' "$1" "${4:-180}" "$3" > "$W/checkout/bots/$1/BOT.md"
  else
    printf -- '---\nid: %s\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\n%b\n' "$1" "$2" > "$W/checkout/bots/$1/BOT.md"
  fi
}
bot pb-ask "Prepare the notes.\nSTUB:decide=Ship the pane notes?" "You are a test bot. Do not run tools or edit files. Reply with exactly this one line and nothing else:\n[NEEDS-DECISION] Ship the pane notes?"
bot pb-note-1 "Write the note." "You are a test bot. Do not run tools or edit files. Reply with the one word: done"
bot pb-note-2 "Write the note." "You are a test bot. Do not run tools or edit files. Reply with the one word: done"
bot pb-note-3 "Write the note." "You are a test bot. Do not run tools or edit files. Reply with the one word: done"
bot pb-note-4 "Write the note." "You are a test bot. Do not run tools or edit files. Reply with the one word: done"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second shell can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
"$W/pbots" enable pb-ask >/dev/null 2>&1
"$W/pbots" run pb-ask; echo "exit=$?"
for i in 1 2 3 4; do "$W/pbots" enable "pb-note-$i" >/dev/null 2>&1; "$W/pbots" run "pb-note-$i"; echo "exit=$?"; done
# 2. Open the screen at 120 columns by 40 rows. Do turns 1 to 3, resize to 80x10 for turn 4, then press Ctrl+D twice.
"$W/pui"
# 3. Turn 5: the same at 120x40 under --ascii.
"$W/pui" --ascii
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 1 -- the list draws every group open

- Action: press `Tab` to open the bots list, wait for the first reads to land and read the list.
- Expected: the list draws over the page, its title row reading ` Bots · 5`, and the `pb-ask` row carries the `❯` mark.
- Expected: `Needs you  1` draws open with the `pb-ask` row and the question wrapped whole on the row under it, then a blank row, then `Done  4` open with its four `✓` rows under it.
- Expected: no fold mark stands before either heading, because the layer draws a quiet group open unless the operator folded it, however tall the list is. The key row ` ↑↓ move · Enter open · Esc close` stands under the last group.

### Turn 2 -- a click folds a quiet group and a second click opens it

- Action: click the `Done  4` heading where the list draws it, read the list, and click it again. A runner in tmux sends each click on the heading's own row and column, read from the frame, with `send-keys -H`.
- Expected: the first click folds the group to `▸ Done  4` on one line with no `✓` row under it, and the second click opens it again with its four rows.

### Turn 3 -- a folded group opens while the shown bot stands in it

- Action: click the `Done  4` heading once to fold it, press `Down` once to step the shown bot from `pb-ask` onto the first `✓` row, and read the list. Then press `Up` until the shown bot is back on the question.
- Expected: with the shown bot inside the group the heading drops its fold mark and the `✓` rows draw under it, and back on the question the heading reads `▸ Done  4` again and its rows are gone.

### Turn 4 -- a list taller than the terminal scrolls

- Action: press `Down` once to step the shown bot into the Done group, which opens it, resize to 80 columns by 10 rows and read the list. Then press `Ctrl+D` twice.
- Expected: the open list is taller than the terminal, so the list draws a window that keeps the shown bot's row in view, and its last row reads ` ↓ <n> more`, counting the bots that stand below the window.
- Expected: no fold mark appears because the list outgrew the terminal: the layer draws a quiet group open unless the operator folded it, and the window scrolls instead.

### Turn 5 -- ASCII marks

- Action: open the screen under `--ascii` from step 3 at 120 columns by 40 rows, press `Tab`, click the `Done  4` heading once and read the list. Resize to 80 columns by 10 rows, press `Down` once, read the last row, then press `Ctrl+D` twice.
- Expected: the folded heading reads `[+] Done  4` on one line with no `✓` row under it, and at 80x10 the last row reads `v <n> more`, counting the bots below the window.

### Expected

- `exit=5` for the park and `exit=0` for each of the four runs.
- At 120x40 every group draws open with no fold mark, and a click on the `Done  4` heading folds it to `▸ Done  4` and a second click opens it.
- A folded group opens while the shown bot stands in it and folds again once the bot leaves.
- At 80x10 the open list is taller than the terminal and its last row counts the bots below as ` ↓ <n> more`.
- ASCII draws `[+]` before a folded heading.

### Evidence

Copy the list rows at 120x40 before and after each click, with the shown bot on the question and inside the Done group, the window at 80x10 and the ASCII list. Copy the run lines with their exits. Name the variant, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: a quiet group draws a fold mark before any click, a click on the heading changes nothing, the folded group never opens while the shown bot stands in it, or the 80x10 list draws no count of the bots below.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never asking, naming the blocker

### Failure Triage

1. A quiet group draws folded before any click: the binary is older than this change, or the same session folded it earlier. Start a fresh screen and rebuild with step 1.
2. The Done group lists fewer than four rows: a run is still at work or failed. Press `r` and wait, then read the run lines.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/activity-fold.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_panel.rs` | `open` draws a quiet group open while the shown bot stands in it and folded once the operator folded it, `fold_or_open` keeps the operator's last fold or open, and `list_window` scrolls a list taller than the terminal |
| `.skilled/skills/system-skilled-bots/app/src/screens/mod.rs` | `draw_list_layer` draws the list over the page through `bot_panel::list_lines` |
| `.skilled/skills/system-skilled-bots/app/src/components/group_heading.rs` | `panel_line`, the heading with its fold mark |
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | `list_keys_line` draws the key row and `wrap_under_rows` wraps a waiting bot's question whole under its row |
| `.skilled/skills/system-skilled-bots/app/src/style/sheet.rs` | `fold_closed` draws as `▸` and as `[+]` under ASCII, and the count arrows as `↑`/`↓` and `^`/`v` |
| `.skilled/skills/system-skilled-bots/app/tests/panes/panel.rs` | `panel_click_reads_the_rows_the_draw_laid_out` folds and opens a quiet group's heading |
| `.skilled/skills/system-skilled-bots/app/tests/panes/column.rs` | `every_defined_bot_is_listed_and_a_new_one_stands_last` draws a group folded once the operator folded it |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-121
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/activity-fold.md`
