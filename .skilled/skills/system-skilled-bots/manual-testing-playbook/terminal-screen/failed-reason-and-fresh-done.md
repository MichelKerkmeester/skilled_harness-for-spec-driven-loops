---
title: "BOT-124 -- A failed row names its reason, and a new run renews the done row"
description: "This scenario proves that a failed row draws the reason its run recorded on one quiet line under its name, and that a new run of a finished bot shows its age anew on the done row."
version: 1.0.9.0
---

# BOT-124 -- A failed row names its reason, and a new run renews the done row

This document is the execution contract for `BOT-124`. It names the world, the sizes and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with a bot that fails, `pb-fail`, and a bot that finishes, `pb-note`. After one run of each the operator dismisses the failure notice the failed run left in the inbox, then opens the screen at 100 columns by 30 rows, which starts on the bots panel. The `FAILED` group holds one `× pb-fail` line with its age and `Executor crashed` under it, the plain words for the `crash` that run's own `failed: crash (class environment)` line printed. From a second shell the operator runs `pb-note` again while the screen stays open. On the next read the `pb-note` row shows the age of the new run. Showing `pb-note` with `Alt+J` marks its row as the shown one.

The scenario runs twice, once per executor variant: the stub variant with a stand-in executor, and the external variant with a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

The row that most needs a reason must carry it, so the line under the name holds the record's own reason in plain words. A result from a minute ago must not read like one from last week, so the line opens on the age of the run.

---

## 2. SCENARIO CONTRACT

- Objective: Prove a failed row names its reason on one quiet line, and a new run of a finished bot renews the age on its row.
- Real user request: `Show me which finished runs are new, and why a run failed.`
- Prompt: `Show me which finished runs are new, and why a run failed.`
- Expected execution process: build the binary, make the world, run both bots once, dismiss the failure notice, open the screen at 100x30, read the Failed row and the line under it, read the Done group once its age reads a minute or more, run pb-note again from a second shell, wait for the next read, read the Done row, press `Alt+J` until pb-note is shown, read the row again, then leave with `Ctrl+D` twice.
- Expected signals: the first runs print a non-zero exit for pb-fail and `exit=0` for pb-note. The dismiss prints `exit=0`. The `FAILED` group holds `× pb-fail` with one line under it that reads the age and `Executor crashed`, the words for the `crash` that run's own `failed:` line printed, and no third line. After the second pb-note run the `✓ pb-note` row's second line opens on `now`. After `Alt+J` shows pb-note its row carries the focus mark and the selection band.
- Desired user-visible outcome: the operator sees which finished runs are new and reads why a run failed.
- Pass/fail: PASS if every expected signal holds. FAIL if the failed row draws no reason or words for a reason its run line did not print, or the done row keeps the old age after the new run.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me which finished runs are new, and why a run failed.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for a stand-in executor, or `VARIANT=external` for a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access.

> **The sizes matter.** Open the terminal at 100 columns by 30 rows: a terminal window resize, or under tmux `tmux resize-window -x 100 -y 30`. The bots panel is then 30 columns wide and holds the reason whole. Inks read only from the escape sequences, so read the screen with `tmux capture-pane -e -p`.

### Commands

Run from the repository root in a POSIX shell. The first block builds the world and opens the screen, the second removes the world.

```bash
# 1. Build the binary once, then a throwaway world. VARIANT=stub uses a stand-in executor and VARIANT=external a cli-pi bot on opencode-go deepseek-v4.1-flash.
VARIANT="${VARIANT:-stub}"
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/runtime/bots-tui/target/release/bots-ui"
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
bot pb-fail "Fail the run.\nSTUB:exit=1" "You are a test bot. Think through the numbers from one to one thousand one at a time before you reply." 4
bot pb-note "Write the note." "You are a test bot. Do not run tools or edit files. Reply with the one word: done"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second shell can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
for b in pb-fail pb-note; do "$W/pbots" enable "$b" >/dev/null 2>&1; "$W/pbots" run "$b"; echo "exit=$?"; done
# The first failure leaves a notice in the inbox, which holds pb-fail under Needs you until it is dismissed.
NOTICE="$("$W/pbots" inbox --json | "$NODE" -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).items[0].id))')"
"$W/pbots" answer "$NOTICE" dismiss; echo "exit=$?"
# 2. Open the screen at 100 columns by 30 rows. Do turns 1 to 3, then press Ctrl+D twice.
"$W/pui"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 1 -- a failed row names its reason on one quiet line

- Action: the bots panel holds the keys at the open, because the world holds two bots and remembers none. Compare the line under `× pb-fail` with the `failed: crash (class environment)` line the first run printed, and read that line again with `capture-pane -e -p`.
- Expected: the `FAILED  1` group holds `× pb-fail`, and the one line under it reads the age of the run and then `Executor crashed`, the plain words for the `crash` its own run line printed.
- Expected: `Executor crashed` draws in the tile's dim grey and the age before it in the quiet meta ink.
- Expected: the row takes exactly those two lines, so the line after the reason is blank or the next group's heading, never a third indented line. The header line reads `1 failed` beside `BOTS`.
- Expected: on the external variant, the line under `× pb-fail` reads the plain words for the one reason its own `failed:` line printed, `Ran out of time` for the `timeout` a model that does not answer inside the bot's 4-second budget leaves. A model that completed instead of failing leaves no Failed group, and the turn is recorded SKIP with that note.

### Turn 2 -- a new run renews the done row

- Action: wait until the line under `✓ pb-note` opens on `1m` or more, because an age under a minute reads `now`. In a second shell, with `W` set to the world path step 1 printed, run `"$W/pbots" run pb-note; echo "exit=$?"`, wait up to 15 seconds and read the panel.
- Expected: the run prints `exit=0`, and the line under `✓ pb-note` opens on `now`. The Done group holds one row for `pb-note`.

### Turn 3 -- showing the bot marks its row

- Action: press `Alt+J` until the `pb-note` line carries the focus mark, and read the panel with `capture-pane -e -p`.
- Expected: the `pb-note` line opens on the focus mark and draws its name in the picked weight, on the selection band with the line under it.

### Expected

- A non-zero exit for pb-fail and `exit=0` for pb-note on the first runs, then `exit=0` for the dismiss.
- The failed row holds its name line and the one quiet reason line under it, with no third line.
- The done row shows the age of the newest run.

### Evidence

Copy the bots panel at each turn, the styled `capture-pane -e -p` of the line under `× pb-fail`, the Done rows before and after the second run and after `Alt+J`, and the run lines with their exits. Name the variant, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: the failed row draws a second line with no text or one naming a reason its own run line did not print, or the done row keeps the old age after the new run.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never answering, naming the blocker

### Failure Triage

1. The age under `✓ pb-note` did not change: the read had not landed, or the age read `now` before the second run. Press `r` and wait.
2. The status bar does not open on `BOTS`: the page holds the keys. Press `Tab` once.
3. `? pb-fail` stands under `NEEDS YOU` and no Failed group draws: the failure notice is still open. Run the dismiss line of step 1.
4. No line under `× pb-fail`: the read landed before the run's record did. Press `r` and read again.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/failed-reason-and-fresh-done.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs` | `panel_result`, the words a Failed or Done row draws under its name, and `panel_news_line`, which puts the age before them |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/activity_row.rs` | `reason`, the reason a row of the activity read carries |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/attention.rs` | `group_of`, which puts a bot under Failed or Done |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/health.rs` | `reason_headline`, the plain words for each reason the runner records |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs` | The optional `reason` and `detail` on an activity row |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-124
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/failed-reason-and-fresh-done.md`
