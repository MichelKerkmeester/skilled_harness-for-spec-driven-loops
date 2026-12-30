---
title: "BOT-187 -- The chat's working line counts its run and leaves nothing of the progress behind"
description: "This scenario proves that while a chat send is out the working line reads a moving star and `Working…` with the seconds in brackets, that the line leads to the steps with `Ctrl+T` once the page knows the run, and that no progress line reaches a notice or the transcript."
version: 1.0.9.0
---

# BOT-187 -- The chat's working line counts its run and leaves nothing of the progress behind

This document is the execution contract for `BOT-187`. It names the world, the rows the screen must draw and when, and it gives one bash block that reads the frames headless from a private tmux server.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with one chat bot, opens the screen at 100 columns by 30 rows in a private tmux server and sends `hello steps`. While the run works they read the working line every two seconds. The line counts the seconds from the send, and once the page knows the run its brackets also hold the key `Ctrl+T steps`, or `Ctrl+T shows them` beside the step count at this width. It names the step the runtime reports where it reports one. The steps a run brings stand on rows of their own in the talk, at the column of the messages. Once the reply lands no row holds a `· pb-step ·` progress line.

The scenario runs twice, once per executor variant: the stub variant with the shipped stub executor, and the external variant with a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

A run can take minutes, and seconds alone do not say whether the bot is still getting somewhere. The line counts the wait and leads to the steps, and the CLI's own progress lines stay out of the talk.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the working line counts the seconds of the run and leads to its steps, and that the progress lines stay out of every notice.
- Real user request: `Show me what the bot is doing while it works on my message.`
- Prompt: `Show me what the bot is doing while it works on my message.`
- Expected execution process: build the binary, make the world, open the screen, send one line, read the working line every two seconds until the reply lands, then read the final frame.
- Expected signals: every working row read starts on one blank, a star frame and `Working… (<n>s)`, with no clock in front and the seconds never going down; once the page knows the run the brackets also hold `Ctrl+T steps`, and at this width the step count with `Ctrl+T shows them` once the run's steps are read. Where the runtime reports a step the line names it, reading `<verb> <title>… (<n>s)` with the verb Running, Reading, Editing or Searching. The external variant may name no step. In the final frame a row holds the reply, and `progress rows: 0`.
- Desired user-visible outcome: the operator sees that the bot works and for how long, and the reply lands with nothing left of the progress.
- Pass/fail: PASS if every expected signal holds in both variants. FAIL if the line shows run output, the seconds go down or a progress line reaches a notice or the transcript.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me what the bot is doing while it works on my message.`

> **tmux, no window.** Every frame is read from a private tmux server started on no user config, so the run needs no display and an executor CLI can drive it. Run the block from a plain shell or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bot under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the stub executor, or `VARIANT=external` for a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access.

### Commands

Run from the repository root in a POSIX shell. The first block builds the world and reads the frames, the second removes the world.

```bash
VARIANT="${VARIANT:-stub}"
REPO_ROOT="$(git rev-parse --show-toplevel)"
cargo build --release --locked --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml"; echo "exit=$?"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/app/target/release/bots-ui"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-step" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q -b main && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
if [ "$VARIANT" = external ]; then
  printf -- '---\nid: pb-step\ntrigger: {kind: manual}\nruntime: {kind: cli-pi, model: opencode-go/deepseek-v4.1-flash}\nsandbox: read-only\nisolation: shared\ndelivery: local-only\nbudget: {maxIterations: 1, maxDurationMinutes: 5, timeoutSeconds: 180}\n---\nYou are a test bot. Reply to every message with exactly one line and nothing else: step answer\n' > "$W/checkout/bots/pb-step/BOT.md"
else
  printf -- '---\nid: pb-step\ntrigger: {kind: manual}\nruntime: {kind: cli-claude-code}\nisolation: shared\nsandbox: read-only\ndelivery: local-only\n---\nAnswer the chat.\nSTUB:event-gap=4\n' > "$W/checkout/bots/pb-step/BOT.md"
fi
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bot"
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM=xterm-256color "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
"$W/pbots" enable pb-step >/dev/null 2>&1; echo "exit=$?"

# Every tmux call names this run's own server, which starts on no user config.
T="tmux -L pb187 -f /dev/null"
# wait_for <pattern> <seconds>: polls the pane until the pattern shows, and prints found or missing.
wait_for() { i=0; while [ $i -lt $(( $2 * 5 )) ]; do $T capture-pane -p -t pb | grep -qE -- "$1" && { echo "found: $1"; return 0; }; sleep 0.2; i=$((i+1)); done; echo "missing: $1"; return 1; }

# Turn 1: send, then read the working line every two seconds until it is gone.
$T new-session -d -s pb -x 100 -y 30 "$W/pui"
wait_for "has no conversation yet" 20
# A key that follows typed text at once reads as part of a paste, so Enter waits a moment.
$T send-keys -t pb -l "hello steps" && sleep 0.5 && $T send-keys -t pb Enter
# The line reads Working… or names the step the runtime reports, with its time in brackets.
wait_for " (Working|Running|Reading|Editing|Searching)" 20
: > "$W/steps.txt"
while $T capture-pane -p -t pb | grep -qE ' (Working|Running|Reading|Editing|Searching|Stopping)'; do
  $T capture-pane -p -t pb | grep -E ' (Working|Running|Reading|Editing|Searching|Stopping)' >> "$W/steps.txt"
  sleep 2
done
cat "$W/steps.txt"
echo "rows with the steps key: $(grep -c -F 'Ctrl+T' "$W/steps.txt")"

# Turn 2: the reply and no progress left behind.
sleep 2 && $T capture-pane -p -t pb > "$W/final.txt"
grep -n -E 'step answer|Answer the chat|Looked at the task' "$W/final.txt" | head -3
echo "progress rows: $(grep -c -F '· pb-step ·' "$W/final.txt")"
$T kill-server
```

```bash
# Last. Remove the throwaway world.
tmux -L pb187 kill-server 2>/dev/null; rm -rf "$W" && unset -f wait_for
```

### Turn 1 -- the working line follows the run

- Action: the block sends `hello steps` and reads the working line every two seconds until it goes.
- Expected: every line in `steps.txt` is the working line. It starts on one blank and a star frame and reads `Working… (<n>s)`, or names the step the runtime reports as `Running <title>… (<n>s)`, with the seconds never going down and no clock in front; once the page knows the run the brackets hold `Ctrl+T steps`, so `rows with the steps key:` is 1 or more. The steps of the run stand in the talk at the column of the messages, the mark at column 1 and the words at column 3, with one blank row between two steps.

### Turn 2 -- nothing of the progress stays

- Action: the block reads the frame after the reply lands.
- Expected: a row holds the reply text and `progress rows: 0`.

### Expected

- The working line holds a star frame, `Working…` with the seconds in brackets and the key to the steps.
- No progress line reaches a notice or the transcript.

### Evidence

Keep `steps.txt`, `final.txt` and every line the block printed. Name the variant, and for the external variant the model the bot names.

### Pass / Fail

- **Pass**: every expected line above holds in the variant run.
- **Fail**: the working line shows run output, the seconds go down, no row carries `Ctrl+T` or `progress rows` is above 0.
- **Skip**: no tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never answering, naming the blocker

### Failure Triage

1. The wait prints `missing:`: the send did not go out, or the reply landed in under a second. Read `$T capture-pane -p -t pb` for a refusal.
2. No row carries `Ctrl+T`: the run ended before the page read it. Check the BOT.md body still carries `STUB:event-gap=4`.
3. `progress rows` above 0: the screen's progress drop let a step line through. `without_progress` in `cli/write.rs` drops every `· <bot> · <step>…` line.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/chat-send-progress.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | `SEND_STEPS` and `watchSend` write one step line per new event type, at most once a second |
| `.skilled/skills/system-skilled-bots/backend/lib/run-control.ts` | `readRunProgress` reads the type of the run's last event |
| `.skilled/skills/system-skilled-bots/app/src/cli/write.rs` | `chat_send_watched` reads the step lines while the send runs, `without_progress` drops them |
| `.skilled/skills/system-skilled-bots/app/src/components/working_line.rs` | The working line with the star, the seconds in brackets and the key to the steps |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-187
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/chat-send-progress.md`
