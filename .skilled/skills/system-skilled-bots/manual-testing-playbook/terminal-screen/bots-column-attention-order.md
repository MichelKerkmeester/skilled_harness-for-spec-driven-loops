---
title: "BOT-101 -- The bots column puts the bot that needs you first, and a click or Alt+J and Alt+K switch bots"
description: "This scenario proves that the bots column draws a bot with a waiting question above a bot whose name sorts first, that `Alt+J` and `Alt+K` step through the column in that order on the bot page, wrapping, and that a click on a bot line in the column switches the conversation to that bot."
version: 1.0.8.0
---

# BOT-101 -- The bots column puts the bot that needs you first, and a click or Alt+J and Alt+K switch bots

This document is the execution contract for `BOT-101`. It names the world, the keys and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with two bots, `pb-alpha` that only chats and `pb-zed` that parks a question, so the alphabet and attention disagree. The screen opens at 140 columns by 40 rows, wide enough for the bots column. The column lists `pb-zed` first because it waits on an answer. No bot was chatted with before, so the column holds the keys and shows `pb-zed`. `Alt+J` and `Alt+K` move the page between the two bots in the column order. While the column holds the keys the page is a preview, so the question of `pb-zed` rests on it and does not open. A click on the `pb-alpha` line switches the page back.

The scenario runs twice, once per executor variant: the stub variant with the shipped stand-in executor, and the external variant with real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

A waiting bot used to sit wherever the alphabet put it, below the fold on a long column, and nothing walked the column. Sorting by attention keeps the bot that needs the operator at the top, and the keys and the click make the column a way to switch bots.

---

## 2. SCENARIO CONTRACT

- Objective: Prove that the bots column sorts by attention and that the click and the two keys switch the shown bot.
- Real user request: `Show the bot that needs me at the top of the bots list, and let me switch bots from that list.`
- Prompt: `Show the bot that needs me at the top of the bots list, and let me switch bots from that list.`
- Expected execution process: build the binary, make the world, park one question from `pb-zed`, open the screen, read the column, press `Alt+J`, `Alt+J` and `Alt+K`, press `Alt+J` once more, click the `pb-alpha` line, leave with `Ctrl+D` twice.
- Expected signals: the `pb-alpha` run prints `exit=0` and the park prints `exit=5`. The column's caption on its first row reads `BOTS  2` with the `pb-zed` line above the `pb-alpha` line. Each `Alt+J` or `Alt+K` changes the bot the caption on the chat pane's first row names, between `pb-zed` and `pb-alpha`. The click on the `pb-alpha` line makes that caption name `pb-alpha`.
- Desired user-visible outcome: the operator sees the waiting bot first and switches bots from the bots column alone.
- Pass/fail: PASS if the column order puts `pb-zed` first and every key and the click switch the caption on the chat pane's first row as listed. FAIL if `pb-alpha` stands first, a key leaves that caption unchanged or the click does nothing.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show the bot that needs me at the top of the bots list, and let me switch bots from that list.`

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
bot pb-alpha "Answer the chat." "You are a test chat bot. Do not run tools or edit files. Reply with exactly this one line and nothing else: Noted, the release notes are on the way. Ask nothing and print no decision line, because there is nothing to decide."
bot pb-zed "Prepare the notes.\nSTUB:decide=Ship the zed notes?" "You are a test bot. Do not run tools or edit files. Reply with exactly this one line and nothing else:\n[NEEDS-DECISION] Ship the zed notes?"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second shell can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
for b in pb-alpha pb-zed; do "$W/pbots" enable "$b" >/dev/null 2>&1; done
# 2. Run pb-alpha once so its row has a result to show, then park one question from pb-zed so it
#    waits on an answer.
"$W/pbots" run pb-alpha; echo "exit=$?"
"$W/pbots" run pb-zed; echo "exit=$?"
# 3. Open the screen at 140 columns by 40 rows. Do the turns below, then press Ctrl+D twice.
"$W/pui"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 1 -- the column lists the waiting bot first

- Action: run the block and wait for the first reads to land.
- Expected: the bots column at the left draws its caption on its first row as `BOTS  2`, then `NEEDS YOU  1` on the row under the rule, then the `pb-zed` line with the age of its question and the sentence it asks on the line under it, then a blank row, then `DONE  1` and the `pb-alpha` line. The caption draws `BOTS`, two spaces and the count.
- Expected: the column holds the keys, so the status bar starts `BOTS    Enter Open`, the `pb-zed` line carries the `❯` mark and the caption on the chat pane's first row reads `pb-zed`. The question rests on the page as `? pb-zed asks` with the deadline at the right end and its words under it. The header line reads `1 needs you` with `Ctrl+N Next question` at its right end.

### Turn 2 -- `Alt+J` and `Alt+K` step through the column

- Action: press `Alt+J`, read the caption on the chat pane's first row, press `Alt+J` again, read it, press `Alt+K` and read it.
- Expected: each press moves the caption and the `❯` mark to the other bot, in the column order and wrapping at the end, so the caption shows `pb-alpha`, then `pb-zed`, then `pb-alpha` again. The caption holds the bot's name alone and no tab opens, because the column keeps the keys and the page is its preview.

### Turn 3 -- a click on a bot line switches the conversation

- Action: make sure the caption on the chat pane's first row names `pb-zed` (press `Alt+J` once, because turn 2 ends on `pb-alpha`), then click the `pb-alpha` name in the column. Rows 1 and 2 hold the header line and its rule, and rows 3 and 4 the caption and its rule, so `pb-alpha`'s name line sits on row 10, under `DONE  1` on row 9. A runner in tmux at 140 by 40 sends the click on that line, column 7 and row 10, as `send-keys -H 1b 5b 3c 30 3b 37 3b 31 30 4d 1b 5b 3c 30 3b 37 3b 31 30 6d`.
- Expected: the caption names `pb-alpha`, the column draws the `pb-alpha` line with the `❯` mark before it and its name in the picked weight, and the column keeps the keys.

### Expected

- `exit=0` for the `pb-alpha` run and `exit=5` for the park.
- The column lists `pb-zed` above `pb-alpha`.
- `Alt+J` and `Alt+K` alternate the caption on the chat pane's first row between the two bots.
- The click on `pb-alpha` makes it the shown bot.

### Evidence

Copy the frame of each turn with the column and the chat pane's caption. Copy the park line with its exit. Name the variant, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: `pb-alpha` stands above `pb-zed` while `pb-zed` waits, a key or the click leaves the caption as it was.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never asking, naming the blocker

### Failure Triage

1. The column does not draw beside the page: below 60 columns the screen draws the bots list or the page, one at a time, and from 60 it draws the column beside the page, so resize to 140 by 40.
2. The click does nothing: the screen was started with `--no-mouse`, or the click bytes landed on another row. Read the row the second bot's name sits on, the tenth row at 140 by 40, and click there.
3. `pb-alpha` stands first: the park did not leave an open item. Check `"$W/pbots" inbox` for an `open` row.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/bots-column-attention-order.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/attention.rs` | `bots_by_attention` ranks waiting, failed and unseen, working, then the rest, newest change first, and `step_bot` walks that order |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs` | The column draws in attention order, and `bot_at` names the bot under a row |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/lists.rs` | `show_bot` switches the bot page's bot or moves a list to the bot's first row |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs` | A click inside the column shows the bot under it |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-101
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/bots-column-attention-order.md`
