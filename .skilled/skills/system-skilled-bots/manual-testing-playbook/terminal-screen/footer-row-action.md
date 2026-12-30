---
title: "BOT-104 -- The conversation foot draws two quiet lines, and the bots list names its own keys"
description: "This scenario proves that the conversation page draws no key legend bar, that its foot is the input between two rules with two quiet footer lines under them when no question holds the keys, that the parked question opens as a screen in the place of the input with those footer lines under it, that the bots list opens in the place of the input and names its keys on the line under its title, that Esc closes the list and gives the draft back, and that no `Ctrl+C Exit` is drawn on the page."
version: 1.0.14.0
---

# BOT-104 -- The conversation foot draws two quiet lines, and the bots list names its own keys

This document is the execution contract for `BOT-104`. It names the world, the keys and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with one asking bot, parks its question and opens the screen at 120 columns by 30 rows. The conversation is the whole terminal: the transcript opens on the first row, and the parked question opens by itself as a screen in the place of the input, between two rules with its head row reading `pb-ask asks` and the deadline at the right end, a quiet keys row under the lower rule and the page's two quiet footer lines under them. No header line, no bots column, no tab row and no key legend bar draw. `Tab` opens the bots list in the place of the input, with the conversation's rows above it, and the list names its keys on the line under its title. `Esc` closes the list and gives the page back as it was left.

Before parking the question, the operator checks the foot at 60 columns by 30 rows, with the composer typing and then with the bots list open in the place of the input.

The scenario runs twice, once per executor variant: the stub variant with the shipped stand-in executor, and the external variant with real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

The foot is where the operator looks for what the page says about itself. A conversation draws no key legend bar, so its two quiet lines name where the operator is and what the shown bot's last run cost, and the bots list names the keys that move, open and close on the line under its title. `Ctrl+C Exit` stays in the help panel.

---

## 2. SCENARIO CONTRACT

- Objective: Prove that the conversation page draws no key legend bar, that its foot holds the input between two rules with two quiet footer lines under them when no question holds the keys, that a parked question opens as a screen in the place of the input, and that the bots list names its keys on the line under its title.
- Additional objective: Prove that Esc closes the list and gives the draft, caret and typing mode back unchanged.
- Real user request: `Show me what the foot of the conversation says, and what keys the bots list names.`
- Prompt: `Show me what the foot of the conversation says, and what keys the bots list names.`
- Expected execution process: build the binary, make the world, open the screen at 60x30, read the foot of the page, press `Tab` and read the list's key row, press `Esc`, leave with `Ctrl+D` twice, park one question, open the screen at 120x30, read the foot again, press `Tab`, read the list, press `Esc`, leave with `Ctrl+D` twice.
- Expected signals: the park prints `exit=5`. At 60 columns the input stands between two full-width rules with two quiet footer lines under them. At 120 columns the parked question opens as a screen in the place of the input, between two rules with its head row reading `pb-ask asks` and the deadline at the right end, a quiet keys row under the lower rule and the page's two quiet footer lines under the screen. No header line, tab row or key legend bar draws. At 60 columns the list's keys line reads `type to search · Enter open · / actions · Esc close` under the title, and at 120 columns with the question parked it reads `type to search · ↑↓ move · Enter open · / actions · Esc close · Ctrl+N next question`. With the question parked the list's title row reads `Bots (1)` with `? 1 needs you` at its right edge, and `Esc` closes the list and gives the page back as it was left. No `Ctrl+C Exit` is drawn on the page.
- Narrow-screen signals: at 60 columns the two footer lines and the list's key row still draw whole.
- Desired user-visible outcome: the operator reads what the foot of the page says and the keys the list names.
- Additional desired outcome: the way out of the list stays named on its key row.
- Pass/fail: PASS if the foot draws as each turn names and `Esc` gives the draft back. FAIL if a key legend bar draws on the conversation, if the list's key row misses a key, or if `Ctrl+C Exit` is drawn.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me what the foot of the conversation says, and what keys the bots list names.`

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
bot pb-ask "Prepare the notes.\nSTUB:decide=Ship the footer notes?" "You are a test bot. Do not run tools or edit files. Reply with exactly this one line and nothing else:\n[NEEDS-DECISION] Ship the footer notes?"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second shell can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
"$W/pbots" enable pb-ask >/dev/null 2>&1
# 2. Open at 60 columns by 30 rows before a question exists. Read the foot of the page, press Tab to open the bots list, read its key row, press Esc, then press Ctrl+D twice to leave.
"$W/pui"; echo "empty ui exit=$?"
"$W/pbots" run pb-ask; echo "exit=$?"
# 3. Open the screen at 120 columns by 30 rows. Do the turns below, then press Ctrl+D twice.
"$W/pui"; echo "parked ui exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 0 -- the foot of the page and the bots list at 60 columns

- Action: resize the first screen session to 60 columns by 30 rows, wait for the first reads to land, read the foot of the page, type one letter, press `Tab`, read the list, press `Esc`, press `Ctrl+U`, then press `Ctrl+D` twice.
- Expected: the input stands between two full-width rules at the foot of the terminal, and two quiet footer lines stand under them. The first footer line names the repository folder and branch and the shown bot at the left. No header line, no tab row and no key legend bar draw anywhere on the page, and no `Ctrl+C Exit`.
- Expected: with one letter typed, `Tab` opens the bots list in the place of the input, and the draft stands as it was. The list's keys line reads `type to search · Enter open · / actions · Esc close` under the title at 60 columns.
- Expected: `Esc` closes the list and gives the draft back, so `Ctrl+U` clears it. The UI exits 0.

### Turn 1 -- the foot of the page with a question parked

- Action: resize to 120 columns by 30 rows and start the second session. Wait for the first reads to land and read the foot of the page.
- Expected: the screen opens on the page of `pb-ask` with its waiting question open as a screen in the place of the input. The question draws between two rules with its head row reading `pb-ask asks` and the deadline at the right end, then `Ship the footer notes?`, the replies `1. Yes`, `2. No` and `3. Something else`, and a quiet keys row under the lower rule reading `Nothing is chosen yet · 1-3 or ↑/↓ to choose · Esc for later`, and the page's two quiet footer lines under the screen. No input row draws while the question holds the keys.
- Expected: no row stands above the transcript, no header line, no page name, no schedule line and no tab row, and no key legend bar draws at the foot. The page's two quiet footer lines stand under the question screen.

### Turn 2 -- the bots list over the parked question

- Action: press `Tab` and read the list.
- Expected: the list opens in the place of the input, with the conversation's rows above it. Its title row reads `Bots (1)` with `? 1 needs you` at the right edge, and `pb-ask`'s row reads `? pb-ask` with the words `Needs you · Ship the footer notes?` and its age at the right end. The keys line under the title reads `type to search · ↑↓ move · Enter open · / actions · Esc close · Ctrl+N next question` at 120 columns. No key legend bar draws on the page.

### Turn 3 -- Esc closes the list and gives the page back

- Action: press `Esc`, type one letter, read the composer, then press `Ctrl+U`.
- Expected: the list closes and the page draws as it was left, with the question screen holding the keys again. The question came by itself, so the letter goes to the message box: the question folds into its resting card in the talk under `? pb-ask asks`, the quiet row above the composer reads `Ctrl+] brings it back · typing does not answer the question`, and the letter lands in the draft and the composer reads `❯ <letter>`. `Ctrl+U` clears the draft.

### Turn 4 -- leave the screen

- Action: press `Ctrl+D` twice within two seconds.
- Expected: the first press draws `Second Ctrl+D quits` on the first quiet footer line under the input and the screen stays. The second press leaves it.

### Expected

- The first UI exits 0. At 60 columns the input stands between two rules with two quiet footer lines under them, and the list's keys line reads `type to search · Enter open · / actions · Esc close` under the title.
- `exit=5` for the park.
- At 120 columns the waiting question opens as a screen in the place of the input, with its numbered replies and quiet keys row, the list's title row reads `Bots (1)` with `? 1 needs you` at its right edge, and `Esc` closes the list and gives the page back as it was left.
- No key legend bar draws on the conversation, and no `Ctrl+C Exit` is drawn on the page.

### Evidence

Copy the foot of the page at 60 columns with the first UI exit, then the list and the foot of each turn of the second session. Copy the park line with its exit. Name the variant, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: a key legend bar draws on the conversation, the list's keys line misses a key, `Esc` does not give the draft back, or `Ctrl+C Exit` is drawn on the page.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session or for the external variant `pi` missing, not logged in or the model never asking, naming the blocker

### Failure Triage

1. The list in turn 2 does not open: the page still holds the keys. Press `Tab` once more.
2. A key legend bar draws on the conversation: the binary is older than this change. Rebuild with step 1.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/footer-row-action.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/components/footer_keys.rs` | `drawn_bar` draws no bar on a conversation, and `page_footer` draws the two quiet lines under the input |
| `.skilled/skills/system-skilled-bots/app/src/components/key_fit.rs` | The short forms of the key legend bar the screens that are not a conversation draw |
| `.skilled/skills/system-skilled-bots/app/src/keys/chat.rs` | The composer's key rows, including `Tab Bots` |
| `.skilled/skills/system-skilled-bots/app/src/keys/overlay.rs` | The open question's key rows |
| `.skilled/skills/system-skilled-bots/app/src/keys/shell.rs` | The list's `Tab Page` and `Esc Close` rows, `Alt+S Bots`, and `Ctrl+C Exit` listed in help only |
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | `list_keys_line` draws the list's keys line and `list_title_line` its title row |
| `.skilled/skills/system-skilled-bots/app/src/screens/mod.rs` | `draw_list_screen` draws the conversation above the list, the list where the input stood and the two footer rows under it |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-104
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/footer-row-action.md`
