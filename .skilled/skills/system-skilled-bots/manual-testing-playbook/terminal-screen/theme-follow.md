---
title: "BOT-129 -- A colour-scheme report the screen never asked for costs no key"
description: "This scenario proves the screen reads its keys through a pseudo-terminal interposer that takes a stray mode-2031 colour-scheme report out, a report split across writes included, keeps every key and paste typed around it whole, leaves the frame as it was, still reaches the frame with a resize, and never asks the terminal for its background or its scheme."
version: 2.0.6.0
---

# BOT-129 -- A colour-scheme report the screen never asked for costs no key

This document is the execution contract for `BOT-129`. It names the world, the sizes and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator runs the screen inside tmux at 100 columns by 30 rows, with the pane's output logged to a file, and types `abc` into the composer. tmux sends the bytes a terminal sends when it switches its colour scheme, `CSI ? 997 ; 2 n`, together with `def` in one write, and pastes `ghi`. The composer reads `abcdefghi` and the frame keeps its colours. tmux then sends the same report cut across two writes and types `jkl`: the composer reads `abcdefghijkl`, with no byte of either report typed. The screen's descriptor 0 names a pseudo-terminal other than the tmux pane it runs on, and a resize of the pane to 120 columns redraws the frame 20 columns wider. The log shows the screen never turned the reports on and never asked for its background. A second run sends no report and sees the frame unchanged.

The scenario runs twice, once per executor variant: the stub variant with a stand-in executor, and the external variant with a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

The screen draws one dark sheet and asks the terminal nothing about its page. A terminal that switches its colour scheme with the system can still send its report unasked, and the terminal library the screen draws with loses every key typed after such a report. The screen puts a small pseudo-terminal in front of that library's own reader and takes the reports out there, passing every other byte on unchanged.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the screen reads its keys through the interposer, input stays whole around a stray report, the frame stays as it was, a resize still reaches the frame, and the screen writes neither the mode-2031 switch nor a background query.
- Real user request: `Make sure the bots screen keeps every key when my terminal switches its colour scheme.`
- Prompt: `Make sure the bots screen keeps every key when my terminal switches its colour scheme.`
- Expected execution process: build the binary, make the world, run the screen in tmux with its output logged, record its stdin and controlling terminal, type, send a report with keys, paste, read the pane with its colours, send a report split in two with keys, read again, resize the pane and read it, quit and read the log; repeat with no report sent.
- Expected signals: turn 1: `stdin.txt` names a terminal other than `ctty.txt`, `after.txt` holds the colour sequences of `before.txt`, the composer reads `abcdefghi` after the first report and `abcdefghijkl` after the split one, no row holds `997` or `[?`, the widest row of `wide.txt` is 120 cells after the resize, one of the composer's two full-width rules, and the log holds no `ESC[?2031h` and no `ESC]11;?`; turn 2 with no report sent: two reads taken five seconds apart are identical apart from a run's age in the welcome block.
- Desired user-visible outcome: the screen keeps every key the operator typed and its colours whatever the terminal reports.
- Pass/fail: PASS if every expected signal holds. FAIL if descriptor 0 is the pane itself, the frame keeps 100 columns after the resize, the frame's colours change after a report, a key or the paste is lost or doubled, a report's bytes land anywhere on the screen, or the log holds the mode-2031 switch or a background query.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Make sure the bots screen keeps every key when my terminal switches its colour scheme.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for a stand-in executor, or `VARIANT=external` for a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access.

> **The sizes matter.** `start` opens a tmux pane of 100 columns by 30 rows. `send-keys -H` writes a report's bytes to the screen exactly as a terminal sends them, and `pipe-pane -O` logs every byte the screen writes, so the scenario needs no terminal that switches by itself.

### Commands

Run from the repository root in a POSIX shell. The first block builds the world and opens the screen, the second removes the world.

```bash
VARIANT="${VARIANT:-stub}"
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/app/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state" "$W/bin"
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
bot pb-chat "Answer the chat." "You are a test bot. Reply with the one word: ok"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second shell can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
"$W/pbots" enable pb-chat >/dev/null 2>&1; echo "exit=$?"
# 2. One tmux server per turn, its pane output logged. report sends the colour-scheme report a
# terminal sends on a switch; report_head and report_tail send the same bytes cut in two writes.
T="tmux -L bots-follow-$$"
report() { $T send-keys -t follow -H 1b 5b 3f 39 39 37 3b 32 6e "$@"; }
report_head() { $T send-keys -t follow -H 1b 5b 3f 39 39; }
report_tail() { $T send-keys -t follow -H 37 3b 31 6e "$@"; }
# fds records the screen's stdin and its controlling terminal, read with lsof and ps once it runs.
fds() { P="$(pgrep -n -f "$W/checkout --skilled-tree")"; lsof -a -p "$P" -d 0 -Fn | sed -n 's/^n//p' > "$W/stdin-$1.txt"; echo "/dev/$(ps -o tty= -p "$P" | tr -d ' ')" > "$W/ctty-$1.txt"; }
start() { $T new-session -d -s follow -x 100 -y 30; $T pipe-pane -O -t follow "cat >> $W/out-$1.bin"; }
# Turn 1: the screen as it starts.
start 1; $T send-keys -t follow "$W/pui" Enter
# Turn 2: a new server, start 2, then: $T send-keys -t follow "$W/pui" Enter, and send no report.
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 1 -- a stray report costs no key

- Action: wait for the composer to read `Message pb-chat`, run `fds 1`, type `abc` with `$T send-keys -t follow abc`, read the pane with `$T capture-pane -e -p -t follow > before.txt`, run `report 64 65 66`, which sends the report and `def` in one write, then `$T set-buffer ghi; $T paste-buffer -p -t follow`. Run `report_head`, wait a tenth of a second, run `report_tail 6a 6b 6c`, which ends the report and types `jkl`, wait one second and read the pane into `after.txt`. Run `$T resize-window -t follow -x 120 -y 30`, wait one second and read the pane into `wide.txt`. Press `Ctrl+D` twice, kill the server and read the log with `LC_ALL=C grep -c $'\x1b\\[?2031h' "$W/out-1.bin"` and `LC_ALL=C grep -c $'\x1b\\]11;?' "$W/out-1.bin"`.
- Expected: `$W/stdin-1.txt` names a terminal other than `$W/ctty-1.txt`, `after.txt` holds the same colour sequences as `before.txt` and its composer row reads `abcdefghijkl`, no row of either read holds `997` or `[?`, the longest row of `wide.txt` is 120 cells wide, where the pane held 100 before, and both log counts are `0`.

### Turn 2 -- a terminal that sends no report keeps the frame

- Action: a new server with `start 2`, then `"$W/pui"`. Read the pane, send nothing, wait five seconds and read it again. Quit.
- Expected: the two reads are identical. The bot has not run, so no age stands on the frame, and `Updated <age> ago` shows on the footer's first line only when no read has landed for a minute.

### Expected

- The screen's stdin is the interposer's pseudo-terminal, and a report costs no key.
- Every typed key and the paste land once, in order, and no report byte lands on the screen.
- The frame keeps its colours after a report, and a resize redraws it at the new width.
- The screen never turns the reports on and never asks for its background.

### Evidence

Copy the composer rows, the count of differing colour sequences between the two reads of turn 1, the two terminal names of turn 1, the widest row of `wide.txt` and the counts from the log. Name the variant, and for the external variant say that no send was needed, since the scenario reads the frame only.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: a key or the paste is lost or doubled, report bytes land on the screen, the frame's colours change after a report, the frame keeps 100 columns after the resize, or the log holds `ESC[?2031h` or `ESC]11;?`.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never answering, naming the blocker; tmux older than 3.3, whose `send-keys -H` and `pipe-pane -O` differ

### Failure Triage

1. `997` or `[?` text in the composer, or a key missing: the report was typed or held keys, which is a failure; copy the rows.
2. Descriptor 0 is the pane itself: the interposer did not install, so check stdin is a terminal when the screen starts.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/theme-follow.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/input/mod.rs` | the pseudo-terminal interposer in front of crossterm's own reader, its copy thread, pause and restore |
| `.skilled/skills/system-skilled-bots/app/src/input/filter.rs` | the filter that takes the two reports out and passes every other byte unchanged |
| `.skilled/skills/system-skilled-bots/app/tests/pty_smoke.rs` | the `interposer_` cases and `an_unasked_report_loses_no_key` on a real pseudo-terminal |
| `.skilled/skills/system-skilled-bots/app/tests/interposer.rs` | the restore after a panic and a clean return |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-129
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/theme-follow.md`
