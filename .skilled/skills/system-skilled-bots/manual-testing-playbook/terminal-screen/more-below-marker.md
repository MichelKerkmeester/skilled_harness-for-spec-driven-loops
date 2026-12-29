---
title: "BOT-128 -- A reply taller than the transcript shows its end and counts the lines above"
description: "This scenario proves that a chat reply taller than the transcript at 80x24 shows its last lines at rest, counts the lines above them on its first row and reads whole in the viewer."
version: 1.0.9.0
---

# BOT-128 -- A reply taller than the transcript shows its end and counts the lines above

This document is the execution contract for `BOT-128`. It names the world, the sizes and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with one chat bot whose answer is forty numbered lines. The operator opens the screen at 80 columns by 24 rows, sends `tall one` and reads the transcript once the reply lands. The transcript follows the reply to its end at `tall line 40`, and its first row reads `↑ <n> lines above · PgUp · tall one`. `/transcript`, or the menu's `transcript` entry, opens the viewer, where `Home` reaches `tall line 01` and `End` reaches `tall line 40`.

The scenario runs twice, once per executor variant: the stub variant with a stand-in executor, and the external variant with a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

A reply taller than the pane cannot show whole. The screen has to say that lines stand off screen and give a way to read them, so the operator does not take half an answer for the whole one.

---

## 2. SCENARIO CONTRACT

- Objective: Prove a cut reply is counted as cut and reads whole in the viewer.
- Real user request: `Show me when a long reply does not fit on screen.`
- Prompt: `Show me when a long reply does not fit on screen.`
- Expected execution process: build the binary, make the world, open the screen at 80x24, send a message whose reply is forty lines, read the transcript, open the viewer and read its start and its end.
- Expected signals: after the reply lands the transcript shows `tall line 40` and not `tall line 01`. Its first row reads `↑ <n> lines above · PgUp · tall one`. After `/transcript` and `Home` the viewer shows `tall line 01`, and after `End` it shows `tall line 40`. A short reply sent next shows whole and no row reads `more lines`.
- Desired user-visible outcome: the operator sees that part of the reply stands above and reads it.
- Pass/fail: PASS if every expected signal holds. FAIL if the cut reply draws no count, the viewer cannot reach both ends or the short reply does not show.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me when a long reply does not fit on screen.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for a stand-in executor, or `VARIANT=external` for a real `cli-pi` bot on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access.

> **The sizes matter.** Open at 80 columns by 24 rows.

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
bot pb-tall "Answer the chat." "You are a test bot. Answer every message in exactly one way. If the message reads short one, reply with exactly one line and nothing else: short answer. Otherwise reply with exactly forty lines and nothing else: tall line 01, tall line 02 and so on up to tall line 40, one per line."
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second shell can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
"$W/pbots" enable pb-tall >/dev/null 2>&1; echo "exit=$?"
# The stub variant answers through a stand-in: forty lines for tall one, one line otherwise.
printf '#!/bin/sh\nif [ "$1" = "--version" ]; then echo "codex-cli 0.0.0-standin"; exit 0; fi\nif cat | grep -q "short one"; then out="short answer"; else out="$(i=1; while [ $i -le 40 ]; do printf "tall line %%02d\\n" $i; i=$((i+1)); done)"; fi\nwhile [ $# -gt 0 ]; do if [ "$1" = "-o" ]; then printf "%%s\\n" "$out" > "$2"; fi; shift; done\nprintf "%%s\\n" "$out"\n' > "$W/bin/codex" && chmod +x "$W/bin/codex"
# 2. Open the screen at 80x24. Send tall one, read, /transcript, Home, read, End, read, Esc, send short one, read, then press Ctrl+D twice.
"$W/pui"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 1 -- the cut reply is counted

- Action: wait for the composer to read `Message pb-tall`, type `tall one`, press `Enter` and wait up to 60 seconds for the reply.
- Expected: `tall line 40` stands above the composer, `tall line 01` is off screen in the transcript, and the transcript's first row reads `↑ <n> lines above · PgUp · tall one`.

### Turn 2 -- the viewer reads it whole

- Action: press `/`, type `transcript` and press `Enter`, then `Home`, then `End`.
- Expected: the viewer takes the whole window but its last row and opens on the end. After `Home` it shows your line `tall one`, the run row and `tall line 01` and after `End` it shows `tall line 40`. Its last row names the keys that scroll, jump and close. `Esc` closes it.

### Turn 3 -- a reply that fits shows whole

- Action: type `short one`, press `Enter` and wait for the reply.
- Expected: `short answer` lands whole above the composer and no row reads `more lines`. The first row still counts the lines above, because the long reply stands there now.

### Expected

- The first row of the transcript counts the lines above while the cut reply shows its end.
- The viewer reaches the reply's first and last lines.
- A short reply shows whole.

### Evidence

Copy the transcript rows after turn 1 and turn 3 and the viewer's first and last rows after turn 2. Name the variant, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: no count above the cut reply, a viewer that misses either end or a short reply that does not show.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session or for the external variant `pi` missing, not logged in or the model never answering, naming the blocker

### Failure Triage

1. The whole reply fits: the model answered fewer lines. The count draws only when the reply outgrows the transcript.
2. A row reads `Jump to bottom`: the transcript was scrolled. Press `End` first.
3. The reply to `short one` comes back forty lines: the model took the long answer for a short message. The external variant relies on the bot body's short branch, so rerun turn 3 and read that reply again.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/more-below-marker.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/layout/chat.rs` | `chat_window` follows the transcript's end and counts the lines above |
| `.skilled/skills/system-skilled-bots/app/src/components/scroll_marker.rs` | `earlier_line_naming` draws the count of the lines above |
| `.skilled/skills/system-skilled-bots/app/tests/chat.rs` | `a_reply_taller_than_the_pane_says_more_is_below` |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-128
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/more-below-marker.md`
