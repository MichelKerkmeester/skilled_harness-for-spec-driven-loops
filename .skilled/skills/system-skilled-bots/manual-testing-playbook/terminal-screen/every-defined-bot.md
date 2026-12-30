---
title: "BOT-123 -- The bots list lists every defined bot and a bot that never ran stands last"
description: "This scenario proves that the bots list lists every bot the checkout defines, including one that has never run and was never enabled, and that such a bot stands last with the idle mark before its name, the status word `No run yet` and nothing after it."
version: 1.0.13.0
---

# BOT-123 -- The bots list lists every defined bot and a bot that never ran stands last

This document is the execution contract for `BOT-123`. It names the world, the sizes and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with three bots: `pb-ask`, which asks, `pb-note`, which finishes, and `pb-zeta`, which is defined in the checkout but never enabled or run. After running the first two, the operator opens the screen at 132 columns by 30 rows. No bot is remembered, so the first read chooses `pb-ask` for the page, the bot whose question waits. With `Alt+S` the bots list opens in the place of the input, titles itself `Bots (3)`, and lists `pb-ask` first, then `pb-note` and last `pb-zeta` with `○` before its name, the status word `No run yet` and nothing after it. Under `--ascii` the idle mark reads `.`.

The scenario runs twice, once per executor variant: the stub variant with the shipped stand-in executor, and the external variant with real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

The list used to list only the bots the status read had a row for, so a bot the operator had just written did not appear until it ran once. Listing every defined bot, the never-run ones last and marked idle, shows what the repository holds and what has not started.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the list lists every defined bot with a never-run bot last and marked idle.
- Real user request: `Show me every bot in this repository, even the ones that have not run yet.`
- Prompt: `Show me every bot in this repository, even the ones that have not run yet.`
- Expected execution process: build the binary, make the world with three bots, park one question, run the finishing bot, leave the third untouched, open the screen at 132x30, open the bots list with `Alt+S` and read it, walk the list with `Down`, open the last one with `Enter`, close each open tab with `Esc` and then `Ctrl+W`, leave with `Ctrl+D` twice, then open the screen under `--ascii` and read the list.
- Expected signals: the park prints `exit=5` and the run `exit=0`. The list's title row reads `Bots (3)`. The list lists `pb-ask` first, `pb-note` second and `○ pb-zeta` last with the status word `No run yet` and nothing after it. `Down` walks the three without opening a tab while the list holds the keys. Under `--ascii` the last bot reads `. pb-zeta`.
- Desired user-visible outcome: the operator sees every bot the repository defines, the ones that never ran last and marked idle.
- Pass/fail: PASS if every expected signal holds. FAIL if `pb-zeta` is missing, stands above a bot that ran, or has no idle mark.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me every bot in this repository, even the ones that have not run yet.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access. A model that words its question differently still passes when the frame holds, because the turns check where the screen draws things, not the words.

> **The sizes matter.** Open the terminal at 132 columns by 30 rows: a terminal window resize, or under tmux `tmux resize-window -x 132 -y 30`. The list layer takes the full width at any width, and 132 columns keep every name and status word whole on one row.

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
bot pb-ask "Prepare the notes.\nSTUB:decide=Ship the pane notes?" "You are a test bot. Do not run tools or edit files. Reply with exactly this one line and nothing else:\n[NEEDS-DECISION] Ship the pane notes?"
bot pb-note "Write the note." "You are a test bot. Do not run tools or edit files. Reply with the one word: done"
bot pb-zeta "Write the note." "You are a test bot. Do not run tools or edit files. Reply with the one word: done"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second shell can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
"$W/pbots" enable pb-ask >/dev/null 2>&1
"$W/pbots" run pb-ask; echo "exit=$?"
"$W/pbots" enable pb-note >/dev/null 2>&1
"$W/pbots" run pb-note; echo "exit=$?"
# pb-zeta stays defined but never enabled or run.
# 2. Open the screen at 132 columns by 30 rows. Do turns 1 and 2.
"$W/pui"
# 3. Turn 3: the same under --ascii.
"$W/pui" --ascii
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 1 -- every defined bot is listed

- Action: wait for the first reads to land, pressing nothing. The first read chooses `pb-ask` for the page. Then press `Alt+S` to open the bots list in the place of the input.
- Expected: the bots list lists every defined bot with no box around it and no group headings: `› ? pb-ask` first with the status word `Needs you`, the age of its question at the right edge and the sentence it asks after the status words on the same row, `✓ pb-note` second with the status word `Done` and the age of its run at the right edge, and `○ pb-zeta` last with the status word `No run yet` and nothing after it. At 30 rows the whole list fits on screen.
- Expected: the list's title row reads `Bots (3)` with `? 1 needs you` at its right edge, and the keys line under it reads `type to search · ↑↓ move · Enter open · / actions · Esc close · Ctrl+N next question`. A blank row, the search row with its bare `>` and another blank row stand between the keys line and the first bot.
- Expected: the list stands between two rules above the two footer lines, with the page in view above it. No page stands beside it and no row draws the open bots.

### Turn 2 -- the walk reaches the never-run bot and its page opens

- Action: with the list open press `Down` twice, reading the pick mark after each press. The list already picks `pb-ask`, and a third press would go round to it again.
- Expected: the pick mark moves to `pb-note` and then to `pb-zeta`, and no tab opens for a bot passed, because walking the list opens none.
- Action: press `Enter` and wait for the page's read to land, then press `Esc`, then `Ctrl+W`, then `Esc`, then `Ctrl+W`, then press `Ctrl+D` twice, quickly.
- Expected: `Enter` closes the list and gives the page of `pb-zeta` the keys, and the page draws the start header, whose notice reads `pb-zeta has no conversation yet. Write a message to start one.` No row draws the open bots. Each `Esc` leaves typing and keeps the draft. The first `Ctrl+W` closes the tab of `pb-zeta` and hands the page back to `pb-ask`, which comes back as it was left. The second `Ctrl+W` closes the last tab and leaves `No bot chosen.` with `Press Tab and pick one in the bots list.` under it.

### Turn 3 -- ASCII marks

- Action: open the screen under `--ascii` from step 3, press `Alt+S` to open the bots list, read the last bot, press `Esc` to close the list, then press `Ctrl+D` twice.
- Expected: the last bot's row draws the ASCII idle mark and reads `. pb-zeta` with the status word `No run yet` and nothing after it.

### Expected

- `exit=5` for the park, `exit=0` for the run.
- The bots list counts every defined bot and shows `pb-zeta` last with the status word `No run yet` and nothing after it.
- `Down` reaches `pb-zeta` last, and `Enter` opens its page. `Ctrl+W` closes its tab.
- ASCII draws the stand-in idle mark before `pb-zeta`.

### Evidence

Copy the bots list rows at 132x30 and under `--ascii`, and the rows after each `Down`. Copy the run lines with their exits. Name the variant, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: `pb-zeta` is missing, stands above a bot that ran, or draws without its idle mark.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never asking, naming the blocker

### Failure Triage

1. The list's title row reads `Bots (2)`: the binary is older than this change, or the CLI is older and its status read has no `checkout` field. Rebuild with step 1 and read `"$W/pbots" status --json` for `checkout.bots`.
2. The screen draws the too-small line instead of the page — the full `Too small <cols>x<rows> · needs 24x8 · Ctrl+D Exit` while it fits the width, else `Too small · Ctrl+D Exit`, else `Ctrl+D Exit` alone: the window is under 24 columns or 8 rows. Read `tput cols` and `tput lines`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/every-defined-bot.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/update/reads.rs` | `add_defined_bots`, a row for every defined bot the status read lists no row for |
| `.skilled/skills/system-skilled-bots/app/src/state/attention.rs` | `bots_by_attention`, the order the list draws, a bot with no run last |
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | `bot_line`, the idle mark and the status word `No run yet` on a never-run bot's row |
| `.skilled/skills/system-skilled-bots/backend/lib/status.ts` | The status read's `checkout.bots`, the bots the checkout defines |
| `.skilled/skills/system-skilled-bots/app/tests/panes/column.rs` | `every_defined_bot_is_listed_and_a_new_one_stands_last` |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-123
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/every-defined-bot.md`
