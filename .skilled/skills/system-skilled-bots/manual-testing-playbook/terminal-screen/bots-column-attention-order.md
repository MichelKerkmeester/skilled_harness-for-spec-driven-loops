---
title: "BOT-101 -- The bots list puts the bot that needs you first, and a click or Alt+J and Alt+K switch bots"
description: "This scenario proves that the bots list draws a bot with a waiting question above a bot whose name sorts first, that `Alt+J` and `Alt+K` step through that order, wrapping, and that a click picks a bot line in the open list and a click on the picked line switches the conversation to that bot and closes the list."
version: 1.0.15.0
---

# BOT-101 -- The bots list puts the bot that needs you first, and a click or Alt+J and Alt+K switch bots

This document is the execution contract for `BOT-101`. It names the world, the keys and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with two bots, `pb-alpha` that only chats and `pb-zed` that parks a question, so the alphabet and attention disagree. The screen opens at 140 columns by 40 rows on `pb-zed`'s page, because no bot was chatted with before and attention puts the waiting bot first. No width draws a bots column beside the page: the conversation is the whole terminal, and `Tab` opens the bots list in the place of the input, with the conversation's rows above it. The list puts `pb-zed` first because it waits on an answer. `Alt+J` and `Alt+K` move the shown bot between the two bots in the list's order, wrapping. While the list holds the keys it stands where the question screen would stand, so the question of `pb-zed` does not open over it. A click on the `pb-alpha` line picks it, and a click on the picked line shows that bot and closes the list.

The scenario runs twice, once per executor variant: the stub variant with the shipped stand-in executor, and the external variant with real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

The list sorts by attention, so the bot that needs the operator stands at the top wherever the alphabet would put it, and the keys and the click make the list a way to switch bots.

---

## 2. SCENARIO CONTRACT

- Objective: Prove that the bots list sorts by attention and that the click and the two keys switch the shown bot.
- Real user request: `Show the bot that needs me at the top of the bots list, and let me switch bots from that list.`
- Prompt: `Show the bot that needs me at the top of the bots list, and let me switch bots from that list.`
- Expected execution process: build the binary, make the world, run `pb-alpha` and park one question from `pb-zed`, open the screen, open the bots list with `Tab` and read it, press `Alt+J`, `Alt+J` and `Alt+K`, close the list with `Esc`, open it again with `Tab`, press `Alt+J` once more, click the `pb-alpha` line, leave with `Ctrl+D` twice.
- Expected signals: the `pb-alpha` run prints `exit=0` and the park prints `exit=5`. The list's title row reads `Bots (2)` with `? 1 needs you` at its right edge, and the `pb-zed` row stands above the `pb-alpha` row. Each `Alt+J` or `Alt+K` moves the `›` mark and the shown bot between `pb-zed` and `pb-alpha`, which the first footer line names at its left once the list closes. A click on the `pb-alpha` row picks it, and a click on the picked row shows `pb-alpha` and closes the list.
- Desired user-visible outcome: the operator sees the waiting bot first and switches bots from the bots list alone.
- Pass/fail: PASS if the list order puts `pb-zed` first and every key and the click switch the shown bot as listed. FAIL if `pb-alpha` stands first, a key leaves the shown bot unchanged or the click does nothing.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show the bot that needs me at the top of the bots list, and let me switch bots from that list.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access. A model that words its question or reply differently still passes when the behaviour under test holds, because the turns check what the screen does with it, not the words.

> **Keys from tmux.** A runner driving the screen through tmux sends `Ctrl+N` as `send-keys C-n`, `Alt+J` as `M-j` and `Alt+K` as `M-k`. A click is sent as the terminal's own mouse bytes with `send-keys -H`, for the row the turn names.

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

### Turn 1 -- the list puts the waiting bot first

- Action: run the block and wait for the first reads to land. Read the first footer line and the question screen, then press `Tab` to open the bots list.
- Expected: the screen opens on `pb-zed`'s page, because no bot was chatted with before and attention puts the waiting bot first. Its waiting question opens by itself as a screen in the place of the input, between two rules with its head row reading `pb-zed asks` and the deadline at the right end, then the question `Ship the zed notes?`, its numbered replies, and the quiet keys row under the lower rule reading `Nothing is chosen yet · 1-3 or ↑/↓ to choose · Esc for later`. The page's two quiet footer lines stand under the screen and the first names `pb-zed` at its left. No bots column, caption row, status bar or header line draws on the conversation.
- Expected: the list opens in the place of the input, with the conversation's rows above it. Its title row reads `Bots (2)` with `? 1 needs you` at the right edge, then the keys line, a blank row, the search row `>`, a blank row, then the `pb-zed` row with the `›` mark, the words `Needs you · Ship the zed notes?` and the age of its question at the right edge, then the `pb-alpha` row under it. The keys line under the title reads `type to search · ↑↓ move · Enter open · / actions · Esc close · Ctrl+N next question` at 140 columns.

### Turn 2 -- `Alt+J` and `Alt+K` step through the list's order

- Action: with the bots list open, press `Alt+J` and read the `›` mark, press `Alt+J` again and read it, press `Alt+K` and read it. Then press `Esc` to close the list and read the first footer line and the input row.
- Expected: each press moves the `›` mark and the shown bot to the other bot, in the list's order and wrapping at the end, so the mark stands on `pb-alpha`, then `pb-zed`, then `pb-alpha` again. After `Esc` closes the list, the first footer line names `pb-alpha` at its left and the input reads a bare `❯`, because `pb-alpha` waits on no answer.

### Turn 3 -- a click on a bot line switches the conversation

- Action: press `Tab` to open the bots list, press `Alt+J` once so the `›` mark stands on `pb-zed` (turn 2 ends on `pb-alpha`), then click the row that holds `pb-alpha`'s name twice. Read the frame to find that row. A runner in tmux sends each click as the terminal's own mouse bytes for that row, with `send-keys -H`.
- Expected: the first click only picks the `pb-alpha` row, so the `›` mark moves to it and nothing else changes. The second click on the picked row shows `pb-alpha` and closes the list, so the page draws `pb-alpha`: the first footer line names it at its left and the input reads a bare `❯`. No bots column draws beside the page at any width.

### Expected

- `exit=0` for the `pb-alpha` run and `exit=5` for the park.
- The list lists `pb-zed` above `pb-alpha`.
- `Alt+J` and `Alt+K` alternate the shown bot between the two, which the `›` mark in the open list and the name on the first footer line show.
- The first click on `pb-alpha` picks its row, and the second click on the picked row makes it the shown bot and closes the list.

### Evidence

Copy the frame of each turn with the bots list open, and the page after the list closes. Copy the park line with its exit. Name the variant, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: `pb-alpha` stands above `pb-zed` while `pb-zed` waits, or a key or the click leaves the shown bot as it was.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never asking, naming the blocker

### Failure Triage

1. The list does not open: press `Tab` on the page, or `Alt+S` (`Option+S` on macOS), or run the menu's `bots` command. No width draws a bots column beside the page, so resizing never brings one.
2. The click does nothing: the screen was started with `--no-mouse`, the list was closed (a click reaches the list only while it is open), the click bytes landed on another row, or the row was not picked yet. A first click only picks a row, so click the picked row again to open it. Read the row `pb-alpha`'s name sits on in the open list and click there.
3. `pb-alpha` stands first: the park did not leave an open item. Check `"$W/pbots" inbox` for an `open` row.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/bots-column-attention-order.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/state/attention.rs` | `bots_by_attention` ranks the bot rows most urgent first, then the wait within the rank, and `step_bot` walks that order, wrapping |
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | `bot_line` draws a bot's row in the list: the pick mark, the state mark, the name, its words and its age |
| `.skilled/skills/system-skilled-bots/app/src/update/lists.rs` | `show_bot` switches the page's bot, and `show_bot_step` walks the attention order, wrapping |
| `.skilled/skills/system-skilled-bots/app/src/update/mod.rs` | A click on a row picks it, and only a click on the picked row does what `Enter` does |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-101
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/bots-column-attention-order.md`
