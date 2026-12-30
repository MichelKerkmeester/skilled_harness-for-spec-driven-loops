---
title: "BOT-102 -- A run that ends while you look elsewhere is marked new until you look at its bot"
description: "This scenario proves that a run which ends while the screen shows another bot moves its bot up the bots list with the word `new` before its age and its result, and that the page stays on the bot you read until you open the other one."
version: 1.0.10.0
---

# BOT-102 -- A run that ends while you look elsewhere is marked new until you look at its bot

This document is the execution contract for `BOT-102`. It names the world, the keys and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with two bots, opens the screen at 140 columns by 40 rows on the chat of `pb-chat`, and from a second shell runs `pb-note` by hand. Within one poll `pb-note` moves up the flat bots list with the word `new` before its age and what came out of the run, while the page stays on `pb-chat`. `Alt+J` then opens the page of `pb-note` with its finished run, and the `new` word leaves its row.

The scenario runs twice, once per executor variant: the stub variant with the shipped stand-in executor, and the external variant with real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

A run that finished or failed while the operator was in a chat looked the same as one from last week. The bots list says it in place: the bot moves up the flat list in attention order, the newest one stands first and its row holds the word `new` before its age until the bot is shown on its page. The page never jumps away from what the operator reads.

---

## 2. SCENARIO CONTRACT

- Objective: Prove that a run ending while another bot is shown moves its bot up the bots list with the word `new` before its age and its result, and that the page changes only when the operator opens that bot.
- Real user request: `Tell me which bots finished something since I last looked at them.`
- Prompt: `Tell me which bots finished something since I last looked at them.`
- Expected execution process: build the binary, make the world, open the screen on `pb-chat`, run `pb-note` from a second shell, open the bots list with `Tab` and read it, press `Alt+J` until the page shows `pb-note`, read the list again, leave with `Ctrl+D` twice.
- Expected signals: the second shell prints `exit=0`. Within one poll `pb-note` stands first among the flat list rows with the word `new` before its age at the right edge and the words of what its run did, and the page still shows `pb-chat`. After `Alt+J` the page shows `pb-note` with its finished run, and the `new` word has left its row in the list. No tab row draws at any point.
- Desired user-visible outcome: the operator sees which bot finished and what came out of it, without losing the page they read.
- Pass/fail: PASS if `pb-note` moves up the list with the word `new` before its age and its result while the page stays on `pb-chat`, and `Alt+J` shows its finished run and clears the `new` word. FAIL if the row misses the `new` word, the page jumps to `pb-note` by itself or the move lands on `pb-chat`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Tell me which bots finished something since I last looked at them.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access. A model that words its question or reply differently still passes when the behaviour under test holds, because the turns check what the screen does with it, not the words.

> **Keys from tmux.** A runner driving the screen through tmux sends `Ctrl+N` as `send-keys C-n`, `Alt+J` as `M-j` and `Alt+K` as `M-k`. A click is sent as the terminal's own mouse bytes with `send-keys -H`, as the turn that needs one spells out.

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
bot pb-chat "Answer the chat." "Reply to the chat in one short line. Do not run tools or edit files."
bot pb-note "Write the note." "You are a test bot. Do not run tools or edit files. Reply with the one word: done"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second shell can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
for b in pb-chat pb-note; do "$W/pbots" enable "$b" >/dev/null 2>&1; done
"$W/pbots" chat pb-chat --message "hello" >/dev/null 2>&1; echo "exit=$?"
# 2. Open the screen at 140 columns by 40 rows. Do the turns below, then press Ctrl+D twice.
#    Turn 2 runs pb-note from a second shell with W set to the world path step 1 printed:
#    "$W/pbots" run pb-note; echo "exit=$?"
"$W/pui"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 1 -- the screen opens on `pb-chat` with `pb-note` idle

- Action: run the block and wait for the first reads to land. The page shows `pb-chat`. Press `Tab` to open the bots list, read it, then press `Esc` to close it.
- Expected: the page shows `pb-chat` with no tab row and no bots panel beside it. The bots list stands in the place of the input with the page above it: its title row reads `Bots (2)`, the keys line under it reads `type to search · ↑↓ move · Enter open · / actions · Esc close` at 140 columns, then a blank row, the search row `>` and another blank row, and under those the bot rows stand flat in attention order with no group heading over either. `pb-chat` stands first with the pick mark `›`, the done glyph `✓`, the status word `Done`, the words of what its run did where the screen holds them and its age at the right edge, and `pb-note` under it with the idle glyph `○` and the status word `No run yet`.

### Turn 2 -- a run ends while `pb-chat` is shown

- Action: in a second shell run `"$W/pbots" run pb-note; echo "exit=$?"` with `W` set to the world path, then wait up to fifteen seconds in the screen without pressing anything. Press `Tab` to open the bots list, read it, then press `Esc` to close it.
- Expected: the second shell prints `exit=0`. In the bots list `pb-note` stands first among the flat rows, above `pb-chat`, because its run ended newest. Its row carries the done glyph `✓`, the status word `Done`, the words of what its run did where the screen holds them, and the word `new` before its age at the right edge, reading `new <n>s ago` while the run just ended. The pick mark `›` and the page stay on `pb-chat`, whose own row keeps its age alone, because the operator is looking at it.
- Expected: when a read caught the run while it worked, the first footer line of the page also names `pb-note done` for five seconds while the notice stands. The stand-in ends too fast for that, so its absence there is no fault.

### Turn 3 -- `Alt+J` shows the finished run

- Action: press `Alt+J` until the page shows `pb-note`, then press `Tab` to open the bots list and read it, press `Esc` to close it, then press `Ctrl+D` twice.
- Expected: the page shows `pb-note` and draws what the finished run left in the talk, which ends on the run's closing line, the quiet `✻` line that says how the turn ended (` ✻ Turn took <n>s (…· HH:MM)` where the read names the run's length). In the bots list the pick mark `›` stands on `pb-note`, and the word `new` has left its row, because showing the bot on its page marked its run seen. No tab row draws at any point.

### Expected

- `pb-note`'s row reading `No run yet` with the idle glyph `○` in the bots list on the first frame.
- `pb-note` first among the flat rows with the word `new` before its age and the words of its result after the run ends, with the page still on `pb-chat`.
- The finished run on the page of `pb-note` after `Alt+J`, the `new` word gone from its row, and no tab row at any point.

### Evidence

Copy the frame of each turn with the bots list open. Copy the second shell output with its exit. Name the variant, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: `pb-note`'s row still reads `No run yet` after a poll, its row misses the age, the result or the word `new`, the page jumps to it by itself, `Alt+J` does not show its run, or the `new` word stays after the bot is shown on its page.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never asking, naming the blocker

### Failure Triage

1. `pb-note`'s row still reads `No run yet` after the run: the run has not ended yet. Wait one more poll, up to ten seconds.
2. `pb-note`'s row already reads `Done` on the first frame: it ran before the screen opened. Rerun with a fresh world.
3. `pb-note` never becomes the shown bot: the bots list is not open. Press `Tab` to open it at any width, walk to `pb-note` with `↑` or `↓` and press `Enter`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/unseen-run-mark.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/state/attention.rs` | `group_of` picks the group of a bot from its last run, its open questions and its schedule, `bots_by_attention` orders the bots, and `unseen` with `note_seen` mark a run new until its bot is shown on its page |
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | `bot_line` draws the pick mark, the glyph, the name, the status word and the age at the right edge, and `row_time` puts the word `new` before the age while the run ended unseen |
| `.skilled/skills/system-skilled-bots/app/src/model.rs` | `StatusLastRun.run_id` reads the status payload's run id |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-102
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/unseen-run-mark.md`
