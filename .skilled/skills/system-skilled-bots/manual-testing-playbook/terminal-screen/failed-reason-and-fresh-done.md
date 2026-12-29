---
title: "BOT-124 -- A failed row names its reason, and a new run renews the done row"
description: "This scenario proves that a failed row draws the reason its run recorded behind its status word on the main row, and that a new run of a finished bot shows its age anew at the right edge of the done row."
version: 1.0.13.0
---

# BOT-124 -- A failed row names its reason, and a new run renews the done row

This document is the execution contract for `BOT-124`. It names the world, the sizes and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with a bot that fails, `pb-fail`, and a bot that finishes, `pb-note`. After one run of each the operator dismisses the failure notice the failed run left in the inbox, then opens the screen at 100 columns by 30 rows and opens the bots list with `Tab`. The `Failed  1` heading holds `pb-fail`'s main row: its mark, its name, the status word `Run failed` with `Executor crashed` behind it, the plain words for the `crash` that run's own `failed: crash (class environment)` line printed, and the age of the run at the right edge. From a second shell the operator runs `pb-note` again while the screen stays open. On the next read the `pb-note` row shows the age of the new run at its right edge. Walking the list onto `pb-note` marks its row as the shown one.

The scenario runs twice, once per executor variant: the stub variant with a stand-in executor, and the external variant with a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

The row that most needs a reason must carry it, so the main row holds the record's own reason in plain words behind its status word. A result from a minute ago must not read like one from last week, so the age of the run stands at the row's right edge.

---

## 2. SCENARIO CONTRACT

- Objective: Prove a failed row names its reason behind its status word, and a new run of a finished bot renews the age on its row.
- Real user request: `Show me which finished runs are new, and why a run failed.`
- Prompt: `Show me which finished runs are new, and why a run failed.`
- Expected execution process: build the binary, make the world, run both bots once, dismiss the failure notice, open the screen at 100x30, open the bots list with `Tab`, read the Failed row and the reason behind its status word, read the Done group once its age reads a minute or more, run pb-note again from a second shell, wait for the next read, read the Done row, walk the list onto pb-note, read the row again, then leave with `Ctrl+D` twice.
- Expected signals: the first runs print a non-zero exit for pb-fail and `exit=0` for pb-note. The dismiss prints `exit=0`. The `Failed  1` heading holds `pb-fail`'s main row with the status word `Run failed`, the reason `Executor crashed` behind it, the words for the `crash` that run's own `failed:` line printed, and the age at the right edge. After the second pb-note run the `pb-note` row's right edge reads `now`. With the list walked onto pb-note its row carries the focus mark and the selection band.
- Desired user-visible outcome: the operator sees which finished runs are new and reads why a run failed.
- Pass/fail: PASS if every expected signal holds. FAIL if the failed row draws no reason or words for a reason its run line did not print, or the done row keeps the old age after the new run.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me which finished runs are new, and why a run failed.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for a stand-in executor, or `VARIANT=external` for a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access.

> **The sizes matter.** Open the terminal at 100 columns by 30 rows: a terminal window resize, or under tmux `tmux resize-window -x 100 -y 30`, then open the bots list with `Tab`. The list layer has the whole width, so the reason stands whole on the main row or wraps whole on the rows under the bot. Inks read only from the escape sequences, so read the screen with `tmux capture-pane -e -p`.

### Commands

Run from the repository root in a POSIX shell. The first block builds the world and opens the screen, the second removes the world.

```bash
# 1. Build the binary once, then a throwaway world. VARIANT=stub uses a stand-in executor and VARIANT=external a cli-pi bot on opencode-go deepseek-v4.1-flash.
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

### Turn 1 -- a failed row names its reason on its main row

- Action: open the bots list with `Tab` and wait for the first reads to land. Compare the reason on `pb-fail`'s row with the `failed: crash (class environment)` line the first run printed, and read that row again with `capture-pane -e -p`.
- Expected: the `Failed  1` heading holds `pb-fail`'s main row: its mark, its name, the status word `Run failed` and then `Executor crashed`, the plain words for the `crash` its own run line printed, with the age of the run at the right edge.
- Expected: the status word and the reason draw in the quiet meta ink on the main row, and the age stands at its right edge in the same ink. A reason too long for the row wraps whole on the rows under the bot in the tile ink, never cut with an ellipsis.
- Expected: on the external variant, the row names the plain words for the one reason its own `failed:` line printed, `Ran out of time` for the `timeout` a model that does not answer inside the bot's 4-second budget leaves. A model that completed instead of failing leaves no Failed group, and the turn is recorded SKIP with that note.

### Turn 2 -- a new run renews the done row

- Action: wait until the age at the right edge of the `pb-note` row reads `1m` or more, because an age under a minute reads `now`. In a second shell, with `W` set to the world path step 1 printed, run `"$W/pbots" run pb-note; echo "exit=$?"`, wait up to 15 seconds and read the list.
- Expected: the run prints `exit=0`, and the age at the right edge of the `pb-note` row reads `now`. The Done group holds one row for `pb-note`.

### Turn 3 -- walking the list onto the bot marks its row

- Action: press `Down` until the `pb-note` row carries the focus mark, and read the list with `capture-pane -e -p`.
- Expected: the `pb-note` row opens on the focus mark and draws its name in the picked weight, on the selection band.

### Expected

- A non-zero exit for pb-fail and `exit=0` for pb-note on the first runs, then `exit=0` for the dismiss.
- The failed row carries its reason behind the status word on its main row, with the age at the right edge.
- The done row shows the age of the newest run at its right edge.

### Evidence

Copy the bots list at each turn, the styled `capture-pane -e -p` of `pb-fail`'s row, the Done rows before and after the second run and after walking onto `pb-note`, and the run lines with their exits. Name the variant, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: the failed row draws no reason or words for a reason its run line did not print, or the done row keeps the old age after the new run.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never answering, naming the blocker

### Failure Triage

1. The age at the right edge of the `pb-note` row did not change: the read had not landed, or the age read `now` before the second run. Press `r` and wait.
2. The list shows no rows: it is closed. Press `Tab` to open the bots list.
3. `pb-fail` stands under `Needs you` and no Failed group draws: the failure notice is still open. Run the dismiss line of step 1.
4. No reason on the `pb-fail` row: the read landed before the run's record did. Press `r` and read again.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/failed-reason-and-fresh-done.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | `list_bot_line` draws a bot's main row with its status word, the reason behind it and the age at the right edge, and `wrap_under_rows` wraps a reason whole under the bot where it does not fit |
| `.skilled/skills/system-skilled-bots/app/src/components/activity_row.rs` | `reason`, the reason a row of the activity read carries |
| `.skilled/skills/system-skilled-bots/app/src/state/attention.rs` | `group_of`, which puts a bot under Failed or Done |
| `.skilled/skills/system-skilled-bots/app/src/state/health.rs` | `reason_headline`, the plain words for each reason the runner records |
| `.skilled/skills/system-skilled-bots/app/src/model.rs` | The optional `reason` and `detail` on an activity row |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-124
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/failed-reason-and-fresh-done.md`
