---
title: "BOT-121 -- The bots list keeps the picked row in view and counts the rows a short terminal hides"
description: "This scenario proves that the bots list draws its bots as flat rows with no group headings, that typing searches the rows, that a click picks a row and a second click on the picked row opens it, and that a list taller than the terminal scrolls a window that keeps the picked row in view and counts the rows hidden above and below."
version: 1.0.13.0
---

# BOT-121 -- The bots list keeps the picked row in view and counts the rows a short terminal hides

This document is the execution contract for `BOT-121`. It names the world, the sizes and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with one asking bot and four bots that finish, runs them all and opens the screen at 120 columns by 40 rows. The screen opens on the asking bot's conversation, and `Tab` opens the bots list in the place of the input, with the transcript above it: the title row reads `Bots (5)` with `? 1 needs you` at its right edge, the keys line stands under it, then the search row, then five flat rows in attention order with no group headings. The asking bot stands first with its needs-you mark and its question words, then the four finished bots with their `✓` marks. Typing in the list searches the rows, so a long list narrows to what the operator names. A click on a row that is not picked only picks it, and a second click on the picked row opens that bot's page. At 80 columns by 10 rows the list is taller than the terminal, so it draws a window that keeps the picked row in view and counts the rows hidden above and below as `  ↑ <n> more` and `  ↓ <n> more`. Under `--ascii` the count rows draw their arrows as `^` and `v`.

The scenario runs twice, once per executor variant: the stub variant with the shipped stand-in executor, and the external variant with real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

On a small terminal a long list pushes the rows that need the operator off the screen. The list keeps the picked row in view and counts what stands above and below the window, and typing searches the rows when naming one is faster than scrolling to it.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the list draws flat rows with no group headings, searches them as the operator types, picks a row on a first click and opens it on a second, and scrolls a window that keeps the picked row in view when the list outgrows the terminal.
- Real user request: `Keep what needs me on one screen when the activity list gets long.`
- Prompt: `Keep what needs me on one screen when the activity list gets long.`
- Expected execution process: build the binary, make the world, park one question, run four finishing bots, open the screen at 120x40, open the list with `Tab`, type a search and clear it, click a row twice, resize to 80x10 and read the window, leave with `Ctrl+D` twice, then open the screen under `--ascii` and read the count rows.
- Expected signals: the park prints `exit=5` and each finishing run `exit=0`. At 120x40 the list shows its title row `Bots (5)` with `? 1 needs you` at the right edge, the keys line under it, the search row, and five flat rows with no group headings: the asking bot first with its question words, then four `✓` rows. Typing `note` narrows the rows to the four finished bots and `Esc` clears the search before it closes the list. A first click on an unpicked row only moves the `›` pick mark, and a second click on the picked row opens that bot's page. At 80x10 the list outgrows the terminal and its window keeps the picked row in view, with `  ↑ <n> more` counting the rows above and `  ↓ <n> more` counting the rows below. Under `--ascii` the count rows read `  ^ <n> more` and `  v <n> more`.
- Desired user-visible outcome: the operator sees what needs them on one screen, narrows a long list by typing and keeps the picked row in view on a short terminal.
- Pass/fail: PASS if every expected signal holds. FAIL if the list draws a group heading, if typing does not narrow the rows, if a first click on an unpicked row opens a page, or if a list taller than the terminal draws no count of the hidden rows.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Keep what needs me on one screen when the activity list gets long.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access. A model that words its question differently still passes when the frame holds, because the turns check where the screen draws things, not the words.

> **The sizes matter.** Turns 1 to 3 open at 120 columns by 40 rows, where the whole list fits. Turn 4 resizes to 80 columns by 10 rows, where the list is taller than the terminal: a terminal window resize, or under tmux `tmux resize-window -x 80 -y 10`.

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
# 2. Open the screen at 120 columns by 40 rows. Do turns 1 to 4, then press Ctrl+D twice.
"$W/pui"
# 3. Turn 5: the same at 120x40 under --ascii.
"$W/pui" --ascii
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 1 -- the list draws flat rows with no group headings

- Action: press `Tab` to open the bots list, wait for the first reads to land and read the list.
- Expected: the list stands in the place of the input with the transcript above it, its title row reading `Bots (5)` with `? 1 needs you` at the right edge, and the `pb-ask` row carries the `›` pick mark.
- Expected: the keys line stands under the title row, then a blank row, the search row and another blank row, then five flat rows in attention order: the `pb-ask` row with its needs-you mark and its question words, then the four finished bots with their `✓` marks. No group heading stands anywhere in the list.

### Turn 2 -- typing searches the rows

- Action: type `note` and read the list, then press `Esc` once and read it again, then press `Esc` again.
- Expected: the search row carries the typed word and the rows narrow to the four finished bots whose names match, with the asking bot's row gone.
- Expected: the first `Esc` clears the search and gives every row back, because the keys line reads `Esc clear` while a search is typed, and the second `Esc` closes the list and gives the keys back to the page.

### Turn 3 -- a click picks a row and a second click opens it

- Action: click a finished bot's row once, read the list, and click the same row again. A runner in tmux sends each click on the row's own row and column, read from the frame, with `send-keys -H`.
- Expected: the first click only moves the `›` pick mark to that row and opens nothing, and the second click on the picked row opens that bot's page and closes the list.

### Turn 4 -- a list taller than the terminal scrolls

- Action: open the list again, press `Down` until the picked row stands near the foot of the list, resize to 80 columns by 10 rows and read the list. Then press `Ctrl+D` twice.
- Expected: the list is taller than the terminal, so it draws a window that keeps the picked row in view, with `  ↑ <n> more` on its first row counting the rows hidden above and `  ↓ <n> more` on its last row counting the rows hidden below.

### Turn 5 -- ASCII marks

- Action: open the screen under `--ascii` from step 3 at 120 columns by 40 rows, press `Tab`, resize to 80 columns by 10 rows, press `Down` once and read the count rows, then press `Ctrl+D` twice.
- Expected: the count rows read `  ^ <n> more` and `  v <n> more`, with the ASCII stand-ins for the arrows.

### Expected

- `exit=5` for the park and `exit=0` for each of the four runs.
- At 120x40 the list draws five flat rows under its `Bots (5)` title row with no group headings, and typing narrows them.
- A first click on an unpicked row only picks it, and a second click on the picked row opens that bot's page.
- At 80x10 the list is taller than the terminal and its window counts the hidden rows as `  ↑ <n> more` and `  ↓ <n> more` while it keeps the picked row in view.
- ASCII draws the count arrows as `^` and `v`.

### Evidence

Copy the list rows at 120x40 before and after the search and the clicks, the window at 80x10 with its count rows, and the ASCII list. Copy the run lines with their exits. Name the variant, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: the list draws a group heading, typing does not narrow the rows, a first click on an unpicked row opens a page, or the 80x10 list draws no count of the hidden rows.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never asking, naming the blocker

### Failure Triage

1. The list draws group headings: the binary is older than the flat list. Rebuild with step 1 and start a fresh screen.
2. The list lists fewer than five rows: a run is still at work or failed. Press `r` and wait, then read the run lines.
3. Typing does not narrow the rows: the keys went to the page instead of the list. Press `Tab` and confirm the list stands in the place of the input before typing.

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
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_panel.rs` | `list_window` scrolls a list taller than the terminal and keeps the picked row in view, and `list_lines` draws the flat rows with the count rows for what the window hides |
| `.skilled/skills/system-skilled-bots/app/src/screens/mod.rs` | `draw_list_screen` draws the list in the place of the input with the transcript above it |
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | `list_title_line` draws the title with the waiting count, `list_keys_line` the keys and `search_line` the typed search |
| `.skilled/skills/system-skilled-bots/app/src/components/health_page.rs` | `more_rows` draws the `  ↑ <n> more` and `  ↓ <n> more` count rows |
| `.skilled/skills/system-skilled-bots/app/src/style/sheet.rs` | The count arrows as `↑`/`↓` and their ASCII stand-ins `^`/`v` |
| `.skilled/skills/system-skilled-bots/app/src/update/mod.rs` | The click that only picks an unpicked row and the click on the picked row that opens it |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-121
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/activity-fold.md`
