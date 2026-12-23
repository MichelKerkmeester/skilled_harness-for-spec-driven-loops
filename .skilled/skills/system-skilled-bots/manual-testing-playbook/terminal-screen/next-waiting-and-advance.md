---
title: "BOT-100 -- One key opens the next question that waits, and an answer moves on to the one after"
description: "This scenario proves that `Ctrl+N` opens the oldest open question on the question card from the bot page, that a second `Ctrl+N` in the open prompt moves to the next question and wraps, and that an approve closes the prompt and leaves its row, so the next question takes one more `Ctrl+N`."
version: 1.0.12.0
---

# BOT-100 -- One key opens the next question that waits, and an answer moves on to the one after

This document is the execution contract for `BOT-100`. It names the world, the keys and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with one chat bot and two asking bots, parks one question from each asking bot, then opens the screen at 140 columns by 40 rows. From the bot page `Ctrl+N` opens the oldest question on the question card. `Ctrl+N` again moves to the other question's card, and once more wraps back. `1` chooses the first answer and `Enter` sends it, and once it lands the card closes and the talk keeps an answered row. `Ctrl+N` then opens the other question. Answering that one leaves nothing waiting, and `Ctrl+N` on nothing waiting says so in the status bar.

The scenario runs twice, once per executor variant: the stub variant with the shipped stand-in executor, and the external variant with real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

Five waiting questions used to cost five round trips of `Esc`, `Ctrl+N`, an arrow and `Enter`. One key that reaches the next question from anywhere turns that into one `Ctrl+N` and one answer per question.

---

## 2. SCENARIO CONTRACT

- Objective: Prove that `Ctrl+N` reaches the next waiting question from any tab and wraps, and that an answer closes the prompt and leaves its row, so the next question is one `Ctrl+N` away.
- Real user request: `Take me to the next thing that needs me, and after I answer it take me to the one after.`
- Prompt: `Take me to the next thing that needs me, and after I answer it take me to the one after.`
- Expected execution process: build the binary, make the world, park one question from `pb-ask-a` and one from `pb-ask-b`, open the screen, press `Ctrl+N` three times, type half an answer and walk away and back, close and reopen the card, answer with `1` and `Enter`, check the count while the answer is in flight, wait for the answered row, press `Ctrl+N` again, answer with `1` and `Enter`, press `Ctrl+N` on nothing waiting, leave with `Ctrl+D` twice, then read the inbox.
- Expected signals: both parks print `exit=5`. The first `Ctrl+N` shows the question card on the page of `pb-ask-a`. The second names `pb-ask-b` and the third names `pb-ask-a` again. The `half` words follow `pb-ask-a` when the card moves or closes. Once the first `Enter` sends, the header's count changes from `2 need you` to `1 needs you` before the answer returns. After the first answer lands the card is closed and the talk shows the answered row, then the next `Ctrl+N` opens the `pb-ask-b` card. After the second `Enter` sends the second answer, the header's count goes and the next `Ctrl+N` reads `nothing waits on you` in the status bar. The closing inbox read lists no open item.
- Desired user-visible outcome: the operator answers both questions with `Ctrl+N`, `1` and `Enter` alone, never touching the open-bot tab row or the list.
- Pass/fail: PASS if each `Ctrl+N` opens the expected card, the `Ctrl+N` after the first answered row opens the other question and the inbox ends with no open item. FAIL if `Ctrl+N` does nothing from the bot page, a landed answer leaves the card open or an item stays open.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Take me to the next thing that needs me, and after I answer it take me to the one after.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root and the identity `local/bots-playbook`.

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
bot pb-chat "Answer the chat." "Reply to the chat in one short line. Do not run tools or edit files."
bot pb-ask-a "Prepare the notes.\nSTUB:decide=Ship the notes for team A?" "You are a test bot. Do not run tools or edit files. Reply with exactly this one line and nothing else:\n[NEEDS-DECISION] Ship the notes for team A?"
bot pb-ask-b "Prepare the notes.\nSTUB:decide=Ship the notes for team B?" "You are a test bot. Do not run tools or edit files. Reply with exactly this one line and nothing else:\n[NEEDS-DECISION] Ship the notes for team B?"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second shell can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
for b in pb-chat pb-ask-a pb-ask-b; do "$W/pbots" enable "$b" >/dev/null 2>&1; done
# 2. Park one question from each asking bot, oldest first. Each run waits on its answer and exits 5.
"$W/pbots" run pb-ask-a; echo "exit=$?"
sleep 1
"$W/pbots" run pb-ask-b; echo "exit=$?"
# 3. Open the screen at 140 columns by 40 rows. Do the turns below, then press Ctrl+D twice.
"$W/pui"
# 4. Read what the answers left.
"$W/pbots" inbox; echo "exit=$?"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 1 -- the screen opens with no bot chosen and two questions waiting

- Action: run the block and wait for the first reads to land.
- Expected: no open-bot tab is drawn and no composer row either, because the checkout lists three bots and remembers none of them, so a first visit chooses no bot. The page draws the `No bot chosen.` block instead, and its second line reads `Press Tab and pick one in the bots list.`

### Turn 2 -- `Ctrl+N` opens the oldest question from the bot page

- Action: press `Ctrl+N`.
- Expected: the page of `pb-ask-a` shows with its question card holding the keys. The title ends on `1 of 2`, the row under it reads `pb-ask-a asks` and the question follows. The answers are numbered and none is chosen.

### Turn 3 -- `Ctrl+N` on the card moves on and wraps

- Action: press `Ctrl+N`, read the card, then press `Ctrl+N` again.
- Expected: the first press shows the card of `pb-ask-b` with `2 of 2`, the second shows the card of `pb-ask-a` again.

### Turn 3b -- half-typed words survive the walk

- Action: on the `pb-ask-a` card type `half`, then press `Ctrl+N` twice. Then press `Esc` twice and `Ctrl+N`.
- Expected: the first letter opens the line for words. The first `Ctrl+N` shows the `pb-ask-b` card and the second brings back the `pb-ask-a` card with `half` still on its line. The first `Esc` closes the line and keeps the words, the second closes the card, and `Ctrl+N` opens it with `half` still kept for that question.

### Turn 4 -- an answer closes the card and leaves its row

- Action: delete the words with `Backspace`, press `Esc` to close the line, press `1`, then press `Enter` and watch the count before waiting up to ten seconds for the answer.
- Expected: `1` chooses the first answer and sends nothing, and the last line of the card says what will happen. After `Enter` the question leaves the header's count. Once the answer lands the card closes and the talk shows an answered row with `Ctrl+X Take back`.

### Turn 5 -- the last answer leaves nothing waiting

- Action: press `Ctrl+N` to open the `pb-ask-b` card, wait until its `Change` block stands because `1` chooses nothing before that, press `1` and `Enter` and check the header's count before waiting for the answer to land, then press `Ctrl+N` once more and press `Ctrl+D` twice.
- Expected: the `need you` count leaves the header while the answer is in flight. Once it lands the card is closed and the talk shows its answered row, then the next `Ctrl+N` reads `nothing waits on you` in the status bar for about three seconds. The closing `inbox` read lists no `open` row and prints `exit=0`.

### Expected

- `exit=5` for both parks.
- `Ctrl+N` from the bot page opens the `pb-ask-a` question card.
- `Ctrl+N` on the card shows `pb-ask-b`, then wraps to `pb-ask-a`.
- Words typed on the `pb-ask-a` card are still there after `Ctrl+N` walks away and back and after `Esc` closes the card and `Ctrl+N` reopens it.
- The header's count drops as each answer enters flight.
- After each answer lands the card closes on its answered row, and after the second `Ctrl+N` reads `nothing waits on you` and the inbox has no open row.

### Evidence

Copy the frame after each turn. Copy both park lines with their exits and the closing inbox read. Name the variant, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: `Ctrl+N` leaves the bot page as it was, a card names the wrong bot or the words `half` are gone after the card moves or closes. It also fails if the header's count keeps an answer in flight as waiting, a landed answer leaves the card open instead of closing on its row or an item is still open at the end.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session or for the external variant `pi` missing, not logged in or the model never asking, naming the blocker

### Failure Triage

1. `Ctrl+N` does nothing: check that the terminal or tmux does not keep the key for itself, and send it from tmux as `C-n`.
2. No card shows the next question after the first answer: that is expected, because a landed answer closes the card. Press `Ctrl+N` to open the next question.
3. A park prints `exit=0`: the bot answered instead of asking. For the external variant rerun the park, the model must print the `[NEEDS-DECISION]` line.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/next-waiting-and-advance.md` | Canonical per-feature execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/attention.rs` | `next_needs_you` walks the waiting items oldest first by the time each was asked, and wraps |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/lists.rs` | `open_next_waiting` opens the next waiting item on its question card and toasts `nothing waits on you` when none waits. `open_shown_question` opens the shown bot's question by itself, never another bot's |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs` | `overlay_on_answered` closes the card on a landed answer, and the talk keeps the answered row |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs` | The next-question row of the main context |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-100
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/next-waiting-and-advance.md`
