---
title: "BOT-130 -- The command menu stops a run, a working row says what it is doing, and waits elsewhere are counted"
description: "This scenario proves that the command menu offers stop with its confirm line and sends bots stop, that a run at work draws what it is doing where the activity read names progress, and that open items in another identity on the same state root draw in the bots list as a flat row with its identity and its question count."
version: 1.2.10.0
---

# BOT-130 -- The command menu stops a run, a working row says what it is doing, and waits elsewhere are counted

This document is the execution contract for `BOT-130`. It names the world, the sizes and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with a slow bot `pb-slow` in this checkout and a second checkout, identity `local/bots-playbook-other`, on the same state root with a bot that fails. The operator runs the other bot once, so its failure notice waits in the other identity. The operator opens the screen at 60 columns by 30 rows, opens the bots list with `Tab` and starts `pb-slow` from a second shell: `pb-slow` stands flat among the list's rows with the reply dot `●`, the status word `Working` and its age `for <n>s`, the page says how long it works and what came last, and the list holds the other repository as a flat row with its identity and `1 question`. The operator opens the command menu, picks `stop`, confirms with a second `Enter`, and the run ends with the reason `stopped-by-operator`, which the bots list says as `stopped after <n>s`.

The scenario runs twice, once per executor variant: the stub variant with a stand-in executor, and the external variant with a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

An operator had no way to end a run from the screen, no sign of what a long run was doing, and no hint that a bot in another repository waited on them.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the stop verb, the step words of a run at work and the waiting-elsewhere count, each where the runtime provides it.
- Real user request: `Stop my slow bot from the screen and show me what it is doing and what waits in my other repositories.`
- Prompt: `Stop my slow bot from the screen and show me what it is doing and what waits in my other repositories.`
- Expected execution process: build the binary, make two checkouts on one state root, fail the other bot once, open the screen, open the bots list with `Tab`, start the slow bot, read the working row and the elsewhere row, then stop the run from the command menu.
- Expected signals: `pb-slow` stands flat among the list's rows with the reply dot `●` as its state mark, the status word `Working`, the news behind the status word naming the step the run is on, and its age `for <n>s` at the right edge. The page's working line reads a star frame and `Working… (<n>s)` with no clock in front, or `Running <title>… (<n>s · … · Ctrl+T shows them)` once the page read names the run, at 60 columns with the facts that fit. The list holds the other repository as a flat row with its identity and `1 question` beside it; no header line draws on the conversation. The command menu lists `stop` right after `run`, and with `stop` armed its last line reads `bots stop -- pb-slow`. `Enter` asks `Stop pb-slow?  Its run at work ends` over that command. After the second `Enter` the run leaves `Working` and its row draws the stopped mark `⊘` with the status word `Stopped` and the words `stopped after <n>s`, where the runtime records the reason `stopped-by-operator` (BOT-145).
- Desired user-visible outcome: the operator sees what the run does, ends it from the screen and learns that another repository waits.
- Pass/fail: PASS if every expected signal holds. FAIL if the menu lacks `stop`, the confirm sends something else, progress is missing on the screen where `bots activity --json` names it, or the count is missing where `bots status --json` names it.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Stop my slow bot from the screen and show me what it is doing and what waits in my other repositories.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for a stand-in executor, or `VARIANT=external` for a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access.

> **The sizes matter.** Open at 60 columns by 30 rows.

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
bot pb-slow "Work slowly.\nSTUB:sleep=60" "You are a test bot. Count slowly from one to two hundred, one number per line, before you reply." 240
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second shell can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
# The second checkout on the same state root, with a bot that fails.
mkdir -p "$W/other/bots/pb-other" && git -C "$W/other" init -q
printf '{"identity": "local/bots-playbook-other", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/other/bots/config.json"
printf -- '---\nid: pb-other\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nFail.\nSTUB:exit=1\n' > "$W/other/bots/pb-other/BOT.md"
git -C "$W/other" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/other" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "other bot"
OTHER="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"
env $OTHER "$NODE" "$BOTS_CLI" enable pb-other --repo "$W/other" >/dev/null 2>&1
env $OTHER "$NODE" "$BOTS_CLI" run pb-other --repo "$W/other"; echo "exit=$?"
"$W/pbots" enable pb-slow >/dev/null 2>&1; echo "exit=$?"
# What the runtime provides: the screen draws progress and the count only where these name them.
"$W/pbots" status --json | tr -d ' \n' | grep -o '"waitingElsewhere":\[[^]]*\]'; echo "exit=$?"
# 2. Open the screen at 60x30 and press Tab, so the bots list holds the keys. In a second shell: "$W/pbots" run pb-slow &
"$W/pui"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 1 -- the run says what it is doing, and waits elsewhere are counted

- Action: with the bots list open (press `Tab`), run `"$W/pbots" run pb-slow &` in a second shell, wait ten seconds and read the list, then close the list with `Tab` and read the page's working line. In the second shell run `"$W/pbots" activity --json | tr -d ' \n' | grep -o '"progress":{[^}]*}'`. Both reads print pretty JSON, so the spaces and line breaks are taken out before the grep.
- Expected: `pb-slow` stands flat among the list's rows with the reply dot `●` as its state mark, the status word `Working`, the news behind the status word naming the step the run is on, and its age `for <n>s` at the right edge. With the list closed again the page's working line reads a star frame and `Working… (<n>s)`, with no time of day in front, or `Running <title>… (<n>s · …)` once the page read names the run, with `Ctrl+T shows them` at widths from 81 columns. Where the activity grep names a `progress` step, that step stands in the news on the main row while it fits and wrapped whole on the rows under the bot where it does not, and the working line names it too where its kind is command, read, edit or search, as `Running <title>… (<n>s)`.
- Expected: where the status grep in the block printed a `waitingElsewhere` entry, the list holds the other repository as a flat row with its identity and `1 question` beside it. No header line draws on the conversation, so the count stands in the list and on the header line of the screens that keep one.

### Turn 2 -- stop from the command menu

- Action: with the `›` pick mark on `pb-slow`, press `/`, read the menu, type `stop`, press `Enter`, read the question, press `Enter` again and wait up to fifteen seconds.
- Expected: the menu lists `stop` right after `run`. With `/stop` typed it is the one row left, `1 of 1`, and the line under it reads `bots stop -- pb-slow`.
- Expected: the first `Enter` sends nothing. The menu asks `Stop pb-slow?  Its run at work ends` over `bots stop -- pb-slow`, and no key legend bar draws under the menu on a conversation.
- Expected: after the second `Enter` the run leaves `Working`. Its list row draws the stopped mark `⊘` with the status word `Stopped` and the words `stopped after <n>s`, and the page reads `⊘ stopped after <n>s` with `by <user>` under it. The first quiet footer line names `× pb-slow failed` for a few seconds.
- Expected: the shell that started the run prints `failed: stopped-by-operator`, which is how the runtime records an operator stop (BOT-145). Where the CLI has no `stop` verb, the first footer line names the CLI's refusal.

### Expected

- The step the run is on and the waiting count draw wherever the runtime names them.
- `stop` is offered, asked once more and sent.

### Evidence

Copy the working row, the page's working line, the elsewhere row, the menu rows, the question of the menu and the two grep outputs. Name the variant, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: the menu has no `stop`, the confirm sends another verb, or a field the runtime names draws nothing.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never answering, naming the blocker; for turn 1, a runtime whose `activity --json` names no `progress` and whose `status --json` names no `waitingElsewhere`, naming that the runtime fields have not landed; for the stop landing, a CLI with no `stop` verb, naming that the CLI has no `stop` verb.

### Failure Triage

1. No step words on the working row: the activity read names no `progress`. The list draws the news only from that field.
2. No count: the status read names no `waitingElsewhere`, or the other bot's failure notice was answered.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/run-progress-elsewhere-and-stop.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/components/activity_row.rs` | `reason`, the reason a row of the activity read carries, which the list reads |
| `.skilled/skills/system-skilled-bots/app/src/components/header.rs` | `waiting_elsewhere` sums the count the header line draws on the screens that keep one; the conversation draws no header line |
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | `current_step` builds the news a working bot's row draws from the activity read's `progress` |
| `.skilled/skills/system-skilled-bots/app/src/state/palette.rs` | the menu lists `stop` after `run` |
| `.skilled/skills/system-skilled-bots/app/src/model.rs` | `RunProgress` and `WaitingElsewhere` read the runtime's field names |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-130
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/run-progress-elsewhere-and-stop.md`
