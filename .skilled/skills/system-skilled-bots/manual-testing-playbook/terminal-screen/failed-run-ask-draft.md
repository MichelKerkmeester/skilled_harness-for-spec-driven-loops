---
title: "BOT-194 -- A failed run offers `ask why` in the command menu and opens Chat with an unsent question, setting a typed draft aside"
description: "This scenario proves that on a failed run of a chat bot the command menu's `ask why` entry asks why, that it opens Chat on that bot with the line `Run <run id> failed: crash (environment). What went wrong?` in typing mode, and that a typed draft is set aside by the same rule `Ctrl+S` uses rather than overwritten, with a second press leaving the composer as it stands."
version: 1.0.11.0
---

# BOT-194 -- A failed run offers `ask why` in the command menu and opens Chat with an unsent question, setting a typed draft aside

This document is the execution contract for `BOT-194`. It names the world, the keys and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator uses a throwaway world with one chat bot, `pb-fail`, whose one manual run ends failed. The screen opens at 140 columns by 40 rows on the bot page with the failed run's card open in the place of the input. `Esc` closes the card. The operator types `half a line` and opens the command menu with `Ctrl+P`, which works while typing, and runs its `ask why` entry. On the page a letter is text, so no letter key asks why; the menu lists the entry beside `ask why its last run failed` while the shown bot's last run failed. Choosing it closes the menu and opens the bot page on `pb-fail` with `Run <run id> failed: crash (environment). What went wrong?` in the composer, the word `stash` on its top edge and the notice `Your draft is set aside; Ctrl+S brings it back` on the first quiet footer line under the input. `Ctrl+S` puts `half a line` back. Running `ask why` a second time leaves the composer as it stands and says `The composer holds a draft and a set-aside one, so the question was not written`.

The scenario runs once, with the shipped stub executor, because the failed run is forced with `STUB:exit=1` and a real model cannot be asked to fail on demand.

### Why This Matters

A failed run is the moment the operator wants to ask the bot what happened. Retyping the question and losing a half-written line are both costs the menu entry removes, and the entry puts the run id and the reason in the line so the bot is asked about the run that failed.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the command menu's `ask why` entry asks why on a failed run, that it opens Chat on the failed bot with the unsent question in typing mode, and that the set-aside rule protects a draft already in the composer.
- Real user request: `A bot run failed. Let me ask it what went wrong without losing the line I was typing.`
- Prompt: `A bot run failed. Let me ask it what went wrong without losing the line I was typing.`
- Expected execution process: make the world, run `pb-fail` once and read its failed line, open the screen, close the failed run's card with `Esc`, type `half a line`, press `Ctrl+P`, type `ask why` and press `Enter`, read the composer and the notices, press `Ctrl+S`, read the composer, press `Ctrl+P` and run `ask why` again, read the composer and the notice, then leave with `Ctrl+D` twice.
- Expected signals: the run prints `bots: pb-fail run <run id> failed: crash (class environment)` and `exit=1`. The menu's `ask why` entry stands beside `ask why its last run failed` while `pb-fail`'s last run is failed. Choosing it closes the menu and opens the page of `pb-fail` with `Run <run id> failed: crash (environment). What went wrong?` in the composer, `stash` on its top edge and `Your draft is set aside; Ctrl+S brings it back` on the first quiet footer line under the input. `Ctrl+S` puts `half a line` back. Running `ask why` a second time leaves it there and says `The composer holds a draft and a set-aside one, so the question was not written`.
- Desired user-visible outcome: the operator gets an editable question about the failed run and keeps the draft they were writing.
- Pass/fail: PASS if every expected line holds. FAIL if the menu lists no `ask why` entry, choosing it opens something other than Chat on `pb-fail`, the composer misses the question or its run id or reason, the typed draft is gone or overwritten, or a notice misses its words.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `A bot run failed. Let me ask it what went wrong without losing the line I was typing.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the CLI refuses `run` and `chat` writes from a bot child and the recursion guard refuses a dispatch whose ancestry or environment names an executor.

> **No live state.** The world holds its own bot under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **One executor.** The stub executor is the only variant: the scenario forces a failed run with `STUB:exit=1`, which a real model cannot be asked to produce on demand.

> **The size matters.** Open the terminal at 140 columns by 40 rows. The composer's top edge carries the word `stash` only while the width holds it, and the first quiet footer line carries its notice whole.

> **Keys from tmux.** A runner driving the screen through tmux sends `Ctrl+P` as `C-p`, `Esc` as `Escape`, `Ctrl+S` as `C-s` and `Ctrl+D` as `C-d`, and reads a frame with `capture-pane -p`.

### Commands

Run from the repository root in a POSIX shell. The first block makes the world and opens the screen, the second removes the world.

```bash
# 1. A throwaway world with one chat bot whose one run fails. The release binary is already built; the block checks it is there.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
UI="$REPO_ROOT/.skilled/skills/system-skilled-bots/app/target/release/bots-ui"
test -x "$UI" && echo "ui: $UI" || { echo "missing release binary: $UI, build it first" >&2; exit 1; }
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s", "skilledTree": "%s"}\n' "$W/state" "$W/skilled" > "$W/checkout/bots/config.json"
# bot <id> <stub body>
bot() {
  mkdir -p "$W/checkout/bots/$1"
  printf -- '---\nid: %s\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\n%b\n' "$1" "$2" > "$W/checkout/bots/$1/BOT.md"
}
bot pb-fail "Fail the run.\nSTUB:exit=1"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
"$W/pbots" enable pb-fail >/dev/null 2>&1
# The one run fails on purpose. Read the run id and the class from its failed: line, and expect exit=1.
"$W/pbots" run pb-fail; echo "exit=$?"
# 2. Open the screen at 140 columns by 40 rows. Do the turns below, then press Ctrl+D twice.
"$W/pui"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 1 -- the failed run's card opens and Esc closes it

- Action: wait for the first reads, read the card, press `Esc`, type `half a line`, press `Ctrl+P`, type `ask why`, and read the menu.
- Expected: the failed run's card stands as a screen in the place of the input, between two rules with its head row reading `pb-fail failed`, the item's words and the one answer `1. Seen, close this`. `Esc` closes it with nothing sent, the quiet row above the composer reads `Ctrl+] brings it back · typing does not answer the question`, and the composer reads a bare `❯`.
- Expected: the first letter starts the message, so the composer holds `half a line`.
- Expected: `Ctrl+P` opens the command menu while typing, and typing `ask why` lists the `ask why` entry first, beside `ask why its last run failed`, armed because the filter starts the entry's own name.

### Turn 2 -- `ask why` opens Chat with the unsent question and sets the draft aside

- Action: press `Enter` and read the frame.
- Expected: the menu closes and the page of `pb-fail` holds the keys, its composer typing `Run <run id> failed: crash (environment). What went wrong?`, with the run id and the class the `failed:` line printed.
- Expected: the composer's top edge carries the word `stash`, and the first quiet footer line under the input reads `Your draft is set aside; Ctrl+S brings it back` while the notice stands.

### Turn 3 -- Ctrl+S brings the typed draft back

- Action: press `Ctrl+S` and read the composer.
- Expected: the composer holds `half a line` and the top edge still carries `stash`.

### Turn 4 -- a second `ask why` leaves both drafts as they stand

- Action: press `Ctrl+P`, type `ask why`, press `Enter`, and read the frame.
- Expected: the menu closes again and the page of `pb-fail` holds the keys, the composer still holds `half a line`, and the top edge still carries `stash`.
- Expected: the first quiet footer line under the input reads `The composer holds a draft and a set-aside one, so the question was not written`.

### Turn 5 -- leave the screen

- Action: press `Ctrl+D` twice.
- Expected: the first press draws `Second Ctrl+D quits and drops the unsent draft to pb-fail`, and the second leaves the screen.

### Expected

- The menu's `ask why` entry stands beside `ask why its last run failed` while `pb-fail`'s last run is failed.
- Choosing it closes the menu and opens Chat on `pb-fail` with `Run <run id> failed: crash (environment). What went wrong?` in the composer, the word `stash` on its top edge and `Your draft is set aside; Ctrl+S brings it back` on the first quiet footer line under the input.
- `Ctrl+S` puts `half a line` back, and running `ask why` a second time leaves it there and says `The composer holds a draft and a set-aside one, so the question was not written`.

### Evidence

Copy the menu frame with the `ask why` entry before its `Enter`. Copy the Chat frame with the composer line, the `stash` edge and the set-aside notice on the first footer line. Copy the frame after `Ctrl+S` with `half a line`, and the frame after the second `ask why` with its notice. Name the run id from the `failed:` line the run printed.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: the menu lists no `ask why` entry, choosing it does not open Chat with the question, the question misses the run id or the reason, the typed draft is gone or overwritten, or a notice misses its words.
- **Skip**: no tmux or interactive terminal, the release binary missing, or the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, naming the blocker.

### Failure Triage

1. The menu lists no `ask why` entry: the shown bot's last run is not failed, or the status read has not landed. Show `pb-fail`'s page again, wait one poll and open the menu once more. Read `failed_draft` in `src/state/attention.rs`.
2. `Ctrl+P` types nothing and opens nothing: the key row lost its context. Read the `Ctrl+P Commands` row in `src/keys/chat.rs`.
3. The composer misses `stash`: the terminal is narrower than 140 columns, so the top edge drops the word. Resize to 140 columns by 40 rows.
4. The notice is gone before it is read: it lasts a few seconds. Run `ask why` again and read the first footer line at once.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/failed-run-ask-draft.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/state/attention.rs` | `failed_draft` picks the shown bot's failed last run, and `failed_line` builds `Run <id> failed: <reason> (<detail>). What went wrong?` |
| `.skilled/skills/system-skilled-bots/app/src/update/chat.rs` | `draft_failed_run` closes the menu, opens Chat, writes the line, sets a typed draft aside and raises the two notices |
| `.skilled/skills/system-skilled-bots/app/src/state/palette.rs` | `menu_actions` lists the `ask why` entry beside `ask why its last run failed` while `failed_draft` answers |
| `.skilled/skills/system-skilled-bots/app/src/keys/chat.rs` | The composer's `Ctrl+P Commands` row, which opens the menu while typing |
| `.skilled/skills/system-skilled-bots/app/src/components/footer_keys.rs` | The run page's `/ask why` words, and `footer_place_line` drawing the notice on the first quiet footer line while it stands |
| `.skilled/skills/system-skilled-bots/app/src/components/composer.rs` | The composer's top edge carries the word `stash` while a draft is set aside |
| `.skilled/skills/system-skilled-bots/app/src/update/attention_tests.rs` | The `ask_why` helper that types `/ask why` and takes it, and the draft, shown-bot and set-aside tests |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-194
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/failed-run-ask-draft.md`
