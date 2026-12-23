---
title: "BOT-104 -- The footer leads with the key that acts where the keys are"
description: "This scenario proves that the status bar is one row that names the keys of the zone that holds them, that the bots panel leads with `Enter Open`, the open question with `1-3 Choose` and the page at rest with `Enter Type`, that a narrow bar drops the arrows first and then keys from its right end and never cuts one in half, and that no `Ctrl+C Exit` is drawn."
version: 1.0.7.0
---

# BOT-104 -- The footer leads with the key that acts where the keys are

This document is the execution contract for `BOT-104`. It names the world, the keys and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with one asking bot, parks its question and opens the screen at 120 columns by 30 rows. The question is open by itself, so the status bar, the one footer row under the body, names the question's keys. `Tab` gives the bots panel the keys and the bar leads with `Enter Open`, and `Enter` goes back to the page and its question. No second line sits under the bar.

Before parking the question, the operator checks the bar at 60 columns by 30 rows, with the composer typing and then with the bots panel holding the keys.

The scenario runs twice, once per executor variant: the stub variant with the shipped stand-in executor, and the external variant with real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

The bar is where the operator looks for the key that acts now. Leading with that key shows what a press will do, a narrow bar drops whole hints and never the lead key, and `Ctrl+C Exit` stays in the help panel.

---

## 2. SCENARIO CONTRACT

- Objective: Prove that the status bar leads with the key of the zone that holds the keys and stays one row.
- Additional objective: Prove that a narrow bar drops whole hints, the arrows first, and keeps the lead key.
- Real user request: `Show me in the footer what Enter does on the row I am on.`
- Prompt: `Show me in the footer what Enter does on the row I am on.`
- Expected execution process: build the binary, make the world, open the screen at 60x30, read the composer's bar and the panel's bar, leave, park one question, open the screen at 120x30, read the question's bar, press `Tab`, press `Enter`, press `Esc`, leave with `Ctrl+D` twice.
- Expected signals: the park prints `exit=5`. The open question's bar starts `ANSWER    1-3 Choose    Esc Later`, the panel's bar starts `BOTS    Enter Open` and the page's bar at rest starts `READ    Enter Type`. The bar is the screen's one bottom row, with no second line under it and no `Ctrl+C Exit` drawn.
- Narrow-screen signals: at 60 columns the composer's bar reads `Enter Send`, `Esc Read`, `Tab Bots` and `/ Commands` in that order, and the panel's bar leaves out `↑↓ Move` and `? Help`.
- Desired user-visible outcome: the operator reads the key that acts first on the footer.
- Additional desired outcome: the send key and the way back stay named at narrow widths.
- Pass/fail: PASS if the bar leads as each turn names and `Enter` goes back to the question. FAIL if a lead key is missing or not first, if a second bar line stands under the first, or if `Ctrl+C Exit` is drawn.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me in the footer what Enter does on the row I am on.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access. A model that words its question or reply differently still passes when the behaviour under test holds, because the turns check what the screen does with it, not the words.

> **Keys from tmux.** A runner driving the screen through tmux sends `Ctrl+N` as `send-keys C-n`, `Alt+J` as `M-j` and `Alt+K` as `M-k`. A click is sent as the terminal's own mouse bytes with `send-keys -H`, as the turn that needs one spells out.

Resize the terminal to 60 columns by 30 rows for the first screen session and to 120 columns by 30 rows for the second.

### Commands

Run from the repository root in a POSIX shell. The first block builds the world and opens the screen, the second removes the world.

```bash
# 1. Build the binary once, then a throwaway world. VARIANT=stub uses the shipped stand-in executor and VARIANT=external a cli-pi bot on opencode-go deepseek-v4.1-flash.
VARIANT="${VARIANT:-stub}"
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui"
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
bot pb-ask "Prepare the notes.\nSTUB:decide=Ship the footer notes?" "You are a test bot. Do not run tools or edit files. Reply with exactly this one line and nothing else:\n[NEEDS-DECISION] Ship the footer notes?"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second shell can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
"$W/pbots" enable pb-ask >/dev/null 2>&1
# 2. Open at 60 columns by 30 rows before a question exists. Read the bar, press Tab, read it again and press Ctrl+D twice to leave.
"$W/pui"; echo "empty ui exit=$?"
"$W/pbots" run pb-ask; echo "exit=$?"
# 3. Open the screen at 120 columns by 30 rows. Do the turns below, then press Ctrl+D twice.
"$W/pui"; echo "parked ui exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 0 -- the composer and the bots list at 60 columns

- Action: resize the first screen session to 60 columns by 30 rows, read the status bar, press `Tab` and read it again, then press `Ctrl+D` twice.
- Expected: with the composer typing the bar reads `WRITE    Enter Send    Esc Read    Tab Bots    / Commands`.
- Expected: with the bots panel holding the keys the bar reads `BOTS    Enter Open    Tab Page    e Edit    p Pause`. A bar that is too narrow drops `↑↓ Move` first and then keys from its right end, so `? Help` is gone too. No hint is cut in half, and the UI exits 0.

### Turn 1 -- the open question leads with its own keys

- Action: resize to 120 columns by 30 rows and start the second session.
- Expected: the waiting question is open by itself on the page of `pb-ask`, and the bar reads `ANSWER    1-3 Choose    Esc Later    Ctrl+T Steps    Tab Bots`, with no `Enter` while nothing is chosen. The header line reads `1 needs you` and the bar carries no count.

### Turn 2 -- the bots panel leads with `Enter Open`

- Action: press `Tab`.
- Expected: the bar reads `BOTS    Enter Open    ↑↓ Move    Tab Page    e Edit    p Pause    ? Help`, with spaces between the pairs, no `·` and no second line under it.

### Turn 3 -- `Enter` opens what the bar named

- Action: press `Enter`.
- Expected: the page of `pb-ask` takes the keys, its question opens with it and the bar reads `ANSWER    ↑↓ Choose    Esc Later    Ctrl+T Steps    Tab Bots`. The arrows choose now, because you opened the question yourself.

### Turn 4 -- the page at rest leads with `Enter Type`

- Action: press `Esc`, read the bar, then press `Ctrl+D` twice within two seconds.
- Expected: the question closes, the composer reads `❯ Answer pb-ask` and the bar reads `READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands`.

### Expected

- The first UI exits 0. At 60 columns the composer's bar reads `Enter Send`, `Esc Read`, `Tab Bots` and `/ Commands` in that order, and the panel's bar starts with `Enter Open    Tab Page`.
- `exit=5` for the park.
- The bar leads with `1-3 Choose` at the open question, `Enter Open` in the bots panel and `Enter Type` on the page at rest.
- No second bar line, and no `Ctrl+C Exit` drawn on the bar.

### Evidence

Copy the two bars at 60 columns with the first UI exit, then the bar of each turn of the second session and the open question's frame. Copy the park line with its exit. Name the variant, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: the first label is anything but the one the turn names, `Enter` opens nothing, a hint is cut in half, a second bar line is drawn under the status bar, or `Ctrl+C Exit` is drawn.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session or for the external variant `pi` missing, not logged in or the model never asking, naming the blocker

### Failure Triage

1. The bar in turn 2 is not the `BOTS` bar: the page still holds the keys. Press `Tab` once more.
2. `Ctrl+C Exit` is drawn: the binary is older than this change. Rebuild with step 1.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/footer-row-action.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs` | The bar's order, its short forms and which keys each place names |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/key_fit.rs` | The short forms and which hint goes first, with the test `every_footer_draws_as_drawn_at_each_width` |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs` | The composer's key rows |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/overlay.rs` | The open question's key rows |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs` | The panel's `Enter Open` row and `Ctrl+C Exit` listed in help only |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-104
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/footer-row-action.md`
