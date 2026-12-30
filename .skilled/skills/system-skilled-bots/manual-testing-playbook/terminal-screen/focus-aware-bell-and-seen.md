---
title: "BOT-191 -- The screen keeps a run new while you look away, and rings only when you are not looking"
description: "This scenario proves that the screen asks its terminal for focus reports, that a run of the shown bot ending while the screen's pane has lost focus stands in the bots list with the status word `Done` and the word `new` before its age until the list closes and the focused page has the keys, that a question parked while the pane is focused posts no notice, and that one parked while it is not posts one, by reading the screen inside tmux with `focus-events on` and counting the bytes the pane wrote."
version: 1.0.9.0
---

# BOT-191 -- The screen keeps a run new while you look away, and rings only when you are not looking

This document is the execution contract for `BOT-191`. It names the world, the keys and what the screen must show, and it gives one bash block an operator runs from tmux.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with one bot to run and two asking bots, then opens the screen with `--bell` in a tmux pane whose bytes `pipe-pane` copies to a file, with tmux's `focus-events` on. The screen opens on the first bot the read names, and the operator shows `pb-note` from the bots list. The list stays open in the place of the input while a small second pane takes the focus. A run of `pb-note` from that pane moves its row from the status word `No run yet` to `Done` with the word `new` before its age and the words of its result after the status word, and the row still says so once the screen's pane has the focus again, until the list closes and the focused page has the keys, which marks the run seen. A question parked while the screen's pane has the focus posts no notice, but one parked while the second pane has it posts one. The closing count reads the notices and the focus requests from the copied bytes.

The scenario runs twice, once per executor variant: the stub variant with the shipped stand-in executor, and the external variant with real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

A run that ends while the operator works in another window is news, and the bots list has to hold it in place until the operator looks: with the status word `Done`, ahead of the bots that never ran, and the word `new` before its age. The bell must not ring while the operator watches the screen, because it tells them what they can already see. A terminal that reports focus lets the screen know the difference. A terminal or tmux that reports nothing gets the bell every time, so this scenario turns `focus-events` on.

---

## 2. SCENARIO CONTRACT

- Objective: Prove that the screen requests focus reports, holds the shown bot's run with the status word `Done` and the word `new` before its age while its pane is out of focus and while the list stays open after it is back, marks the run seen once the list closes and the focused page has the keys, posts no notice while its pane is focused and one while it is not, and turns the reports off when it exits.
- Real user request: `Only ping me about my bots when I'm not already looking at the screen, and don't mark things seen while I'm away.`
- Prompt: `Only ping me about my bots when I'm not already looking at the screen, and don't mark things seen while I'm away.`
- Expected execution process: build the binary, make the world, turn `focus-events` on and copy the pane's bytes, open the screen with `--bell`, show `pb-note` from the bots list, open the list again, split a second pane, run `pb-note` from it, focus the screen's pane, close and reopen the list, park `pb-ask-a` with a delay and focus the screen's pane before it lands, park `pb-ask-b` with the second pane focused, leave with `Ctrl+D` twice, then count the bytes.
- Expected signals: the `pb-note` run prints `exit=0`, and with the second pane focused `pb-note` leaves the status word `No run yet` and stands in the open bots list with the status word `Done` and the word `new` before its age, reading `new <n>s ago`. Once the screen's pane is focused the row stays there while the list stays open, and closing the list while the page has the focus marks the run seen, so its age stands alone. Both parks print `exit=5`. The count prints `focus-on=1 focus-off=1 asks-a=0 asks-b=1`.
- Desired user-visible outcome: the operator sees news kept for them while they were away, and hears from the screen only when they are not looking at it.
- Pass/fail: PASS if the run stands with the status word `Done` and the word `new` before its age while the second pane is focused and stays there once the screen's pane is, until the list closes and the page has the focus, and the count line reads as named. FAIL if the row keeps the status word `No run yet` or loses its result on the focus change, `asks-a` is not 0, `asks-b` is not 1, or either focus count is 0.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Only ping me about my bots when I'm not already looking at the screen, and don't mark things seen while I'm away.`

> **tmux in a real terminal.** Run this inside an attached tmux session in a real interactive terminal, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor. tmux passes focus events to the pane that gains or loses the focus only while its `focus-events` option is on, which the block sets. Open the terminal at 140 columns by at least 47 rows, so the screen keeps 40 rows above the second pane.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access. A model that words its question differently still passes when the behaviour under test holds, because the turns check what the screen does with it, not the words.

> **Pane keys.** The turns use tmux's default prefix `Ctrl+B`: `Ctrl+B o` moves the focus to the other pane. A runner driving tmux can send `select-pane -t` to the pane instead, which reports the same focus change.

### Commands

Run from the repository root in a POSIX shell inside tmux. The first block builds the world and opens the screen in the current pane, the second counts the bytes, the third removes the world.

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
bot pb-note "Write the note." "You are a test bot. Do not run tools or edit files. Reply with the one word: done"
bot pb-ask-a "Prepare the notes.\nSTUB:decide=Ship the notes for team A?" "You are a test bot. Do not run tools or edit files. Reply with exactly this one line and nothing else:\n[NEEDS-DECISION] Ship the notes for team A?"
bot pb-ask-b "Prepare the notes.\nSTUB:decide=Ship the notes for team B?" "You are a test bot. Do not run tools or edit files. Reply with exactly this one line and nothing else:\n[NEEDS-DECISION] Ship the notes for team B?"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second pane can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
for b in pb-note pb-ask-a pb-ask-b; do "$W/pbots" enable "$b" >/dev/null 2>&1; done
# 2. Turn focus reports on, copy this pane's bytes, and open the screen here with --bell. Do the turns below, then press Ctrl+D twice.
tmux set -g focus-events on
tmux pipe-pane -o "cat >> '$W/screen.bytes'"
"$W/pui" --bell
tmux pipe-pane
```

```bash
# 3. Count the focus requests and the notices the screen wrote.
on=$(LC_ALL=C grep -a -o $'\e\\[?1004h' "$W/screen.bytes" | wc -l | tr -d ' ')
off=$(LC_ALL=C grep -a -o $'\e\\[?1004l' "$W/screen.bytes" | wc -l | tr -d ' ')
a=$(LC_ALL=C grep -a -o 'bots: pb-ask-a asks: ' "$W/screen.bytes" | wc -l | tr -d ' ')
b=$(LC_ALL=C grep -a -o 'bots: pb-ask-b asks: ' "$W/screen.bytes" | wc -l | tr -d ' ')
echo "focus-on=$on focus-off=$off asks-a=$a asks-b=$b"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 1 -- the screen opens on a bot and the operator shows `pb-note`

- Action: run the first block and wait for the first reads to land. The screen opens on the first bot the read names, because the world holds three bots and remembers none. Press `Tab` to open the bots list, walk with `↓` until the pick mark `›` stands on `pb-note`, then press `Enter` to open its page and `Esc` to leave typing.
- Expected: no tab row draws anywhere, because walking the list opens no tab until `Enter`. In the bots list the title row reads `Bots (3)` and all three bots stand with the idle mark `○`, the status word `No run yet` and nothing after them.

### Turn 2 -- a run of the shown bot while you look away is held with the word `new`

- Action: press `Tab` to open the bots list. Press `Ctrl+B` then `:`, type `split-window -v -l 6` and press `Enter`. The new pane has the focus. In it set `W` to the world path step 1 printed and run `"$W/pbots" run pb-note; echo "exit=$?"`, then wait up to fifteen seconds without leaving the pane.
- Expected: the second pane prints `exit=0`. In the screen above it the bots list stays open in the place of the input, and `pb-note` leaves the status word `No run yet` for the done glyph `✓` and the status word `Done`, with the words of what its run did after the status word on the same row where the read holds them, and the word `new` before its age at the right edge, reading `new <n>s ago`. The two asking bots stand below it with the idle mark and the status word `No run yet`. No tab row draws anywhere.

### Turn 3 -- focusing the screen finds the run where it landed

- Action: press `Ctrl+B o` to focus the screen's pane, then press `Esc` to close the bots list, then press `Tab` to open it again, read it, and press `Esc` to close it.
- Expected: while the list stays open the word `new` stays before `pb-note`'s age, because the list alone does not mark a run seen. After `Esc` closes the list the page has the keys and the focus, so the run is marked seen: the reopened list shows `pb-note` with the status word `Done` and its age alone, `<n>s ago` moving to `1m ago` after a minute, and the page draws the run's closing line ` ✻ Turn took <n>s` under its reply. No tab row draws anywhere.

### Turn 4 -- a question parked while you look posts no notice

- Action: press `Ctrl+B o` to go to the second pane, run `sleep 10; "$W/pbots" run pb-ask-a; echo "exit=$?"`, and at once press `Ctrl+B o` to go back to the screen's pane. Stay there for twenty-five seconds, then press `Tab` to open the bots list, read it, and press `Esc` to close it.
- Expected: the first footer line carries the cue `? pb-ask-a needs you · /bots or Option+N` at its right edge, Option on macOS and Alt elsewhere, because the asking bot waits and is not the shown bot, and no notification shows. In the bots list `pb-ask-a` stands first with the status word `Needs you` and its question after the status words on the same row.

### Turn 5 -- a question parked while you look away posts one

- Action: press `Ctrl+B o` to go to the second pane, read that the park printed `exit=5`, run `"$W/pbots" run pb-ask-b; echo "exit=$?"`, and wait fifteen seconds without leaving the pane. Then press `Ctrl+B o`, press `Tab` to open the bots list and read it, press `Esc` to close it, press `Ctrl+D` twice in the screen, and run the count block.
- Expected: the second park prints `exit=5`, both asking bots stand first in the bots list with the status word `Needs you`, and the count block prints `focus-on=1 focus-off=1 asks-a=0 asks-b=1`.

### Expected

- All three bots with the status word `No run yet` in the bots list on the first frame, and no tab row anywhere.
- `pb-note` with the status word `Done` and the word `new` before its age after the run while the second pane has the focus, still there once the screen's pane has it while the list stays open, and marked seen once the list closes and the page has the focus. No tab row throughout.
- `asks-a=0` for the question parked while the screen's pane had the focus, `asks-b=1` for the one parked while it did not.
- `focus-on=1` and `focus-off=1`: the screen asked for focus reports once and turned them off when it left.

### Evidence

Copy the frame of Turns 2 and 3 with the bots list open. Copy the second pane's output with its exits and the count line. Name the variant, the tmux version, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: the run keeps the status word `No run yet` or loses its result on a focus change, `asks-a` is not `0`, `asks-b` is not `1`, or either focus count is `0`.
- **Skip**: no tmux or no interactive terminal, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never asking, naming the blocker

### Failure Triage

1. `asks-a=1` with both focus counts at 1: the screen never heard a focus change, so it rings every time. Read `tmux show -g focus-events`, which must print `focus-events on`, and run the screen after setting it.
2. `focus-on=0`: the pane was not copied, or the screen exited before the copy began. Rerun with `tmux pipe-pane -o` set before `"$W/pui"`.
3. The row still reads `No run yet` after Turn 2: no status read has landed yet. Wait one poll, up to ten seconds, then focus the screen's pane, press `Ctrl+P`, pick `refresh` and read again.
4. `asks-a=1`: the park landed before the focus came back. Lengthen the `sleep` and go back to the screen's pane at once.
5. A park prints `exit=0`: the bot answered instead of asking. For the external variant rerun the park, the model must print the `[NEEDS-DECISION]` line.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/focus-aware-bell-and-seen.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/terminal.rs` | Turns focus reports on at launch and off on every way out, beside mouse capture |
| `.skilled/skills/system-skilled-bots/app/src/event.rs` | Maps the terminal's focus-in and focus-out reports to the focus message |
| `.skilled/skills/system-skilled-bots/app/src/state/attention.rs` | `group_of` ranks the ended run in the Done group, and `note_seen` counts the shown bot's run as seen only while the screen is not unfocused and the list is closed |
| `.skilled/skills/system-skilled-bots/app/src/app.rs` | `ring` posts the notice or the bell only while the screen is unfocused or its focus is unknown |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-191
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/focus-aware-bell-and-seen.md`
