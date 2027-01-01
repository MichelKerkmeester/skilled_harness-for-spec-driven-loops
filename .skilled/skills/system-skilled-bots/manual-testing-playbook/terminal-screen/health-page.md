---
title: "BOT-190 -- Alt+E opens a health page that names what each bot needs and reads calm when nothing does"
description: "This scenario proves that Alt+E opens a health page that names what each bot needs and reads calm when nothing does."
version: 1.0.11.0
---

# BOT-190 -- Alt+E opens a health page that names what each bot needs and reads calm when nothing does

This document is the execution contract for `BOT-190`. It names the world, the keys and what the screen must show, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds the release binary and a throwaway world with a chat bot and an asking bot, and opens the screen at 140 columns by 40 rows. With nothing parked, `Alt+E` opens the health list and it reads its calm line, though `pb-ask` has never run. From a second shell the operator parks one question from `pb-ask`. Within one poll the list opened again holds a row for `pb-ask` that says it needs you, names the question and gives the age. `i` adds the id of the item that holds it, the same id the second shell printed. The command menu's `health` entry opens the same list, and Esc and `Alt+E` each close it.

The scenario runs twice, once per executor variant: the stub variant with the shipped stand-in executor, and the external variant with real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`.

### Why This Matters

A cue says that something needs you, not what or how to repair it. The list puts each bot's cause, path, reinstall reasons and lost schedule in one place, with the repair command as text to copy, so the operator stops guessing from a single word. The ids stay off until `i` asks for them.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the health page opens on `Alt+E` and from the command menu, reads calm while no bot needs a look, a bot that has never run included, names a waiting bot with its cause and, after `i`, its holder, and closes on Esc and `Alt+E`.
- Real user request: `Show me what my bots need from me, and tell me when nothing does.`
- Prompt: `Show me what my bots need from me, and tell me when nothing does.`
- Expected execution process: build the binary, make the world, open the screen, press `Alt+E`, read the page, close it with `Esc`, park a question from `pb-ask` in a second shell, wait one poll, open the page with `/`, `health` and `Enter`, read it, press `i`, read it again, close it with `Alt+E`, leave with `Ctrl+D` twice.
- Expected signals: the first list draws the title `Health` and the one line `Every bot is fine.`, and the park's last line of output names the item id, with `exit=5` on the line after it. The second list draws `? pb-ask` with `Needs you ·` and the question beside the name, and no row for `pb-chat`. After `i` it also draws `held by <item id>` with the id the park printed. Each close leaves the list gone and the screen open. Verify `Alt+E` and the command menu's `health` entry open a health page that reads `Every bot is fine.` while no bot needs a look, a bot that has never run included, gives a waiting bot a block that says it waits for your answer and names its holder only after you press `i`, and closes on Esc and `Alt+E`. `Waits for your answer`
- Desired user-visible outcome: the operator sees on one page which bot needs a look and why, and a plain sentence when none does.
- Pass/fail: PASS if both lists draw the lines named in their turn, the menu entry opens the list, and Esc and `Alt+E` each close it. FAIL if the calm list names a bot, the second list misses the `pb-ask` row or its holder, names `pb-chat`, or a close key leaves the list open.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me what my bots need from me, and tell me when nothing does.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access. A model that words its question differently still passes when the behaviour under test holds, because the turns check what the screen does with it, not the words.

> **Keys from tmux.** A runner driving the screen through tmux sends `Alt+E` as `send-keys M-e`. `Alt+E` opens the page from the composer too, so Turn 1 presses it directly.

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
bot pb-ask "Prepare the notes.\nSTUB:decide=Ship the release notes now?" "You are a test bot. Do not run tools or edit files. Reply with exactly this one line and nothing else:\n[NEEDS-DECISION] Ship the release notes now?"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second shell can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
for b in pb-chat pb-ask; do "$W/pbots" enable "$b" >/dev/null 2>&1; done
"$W/pbots" chat pb-chat --message "hello" >/dev/null 2>&1; echo "exit=$?"
# 2. Open the screen at 140 columns by 40 rows. Do the turns below, then press Ctrl+D twice.
#    Turn 3 parks the question from a second shell with W set to the world path step 1 printed:
#    "$W/pbots" run pb-ask; echo "exit=$?"
"$W/pui"
```

```bash
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f bot
```

### Turn 1 -- the page reads calm while no bot needs a look

- Action: run the block and wait for the first reads to land. Press `Alt+E`.
- Expected: the health list stands in the place of the input with the transcript still above it, between two rules, with the page's two quiet footer rows under it, because a conversation draws no status bar. Its first row is the title `Health` in bold, the keys line under it reads `↑↓ move · Enter open · i show ids · Esc close`, and under a blank row the one line `Every bot is fine.`. `pb-ask` has never run, and a bot that neither waits for you nor failed gets no row while its setup is sound.

### Turn 2 -- Esc closes the page

- Action: press `Esc`.
- Expected: the health page is gone, the page of `pb-chat` draws whole again, and the screen stays open.

### Turn 3 -- a parked question puts a row on the list

- Action: in a second shell run `"$W/pbots" run pb-ask; echo "exit=$?"` with `W` set to the world path, then wait up to fifteen seconds. In the screen press `/`, type `health` and press `Enter`.
- Expected: the second shell's last line of output, written to stdout, reads `bots: pb-ask run <run id> is waiting on a decision: item <item id>. See bots inbox.` and the line after it prints `exit=5`. The menu narrows to the `health` entry with `what each bot needs`, marked, its row ending `· Alt+E`, and `Enter` closes the menu and opens the page.
- Expected: the title's right end reads `1 problem`. Under the keys line the list draws the row `? pb-ask` with `Needs you ·` and the parked question beside the name and the age at its right end. No row names `pb-chat`, no id is drawn and the calm line is gone.
- Action: press `i`.
- Expected: `held by <item id>` stands under the row with the id the second shell printed, and the keys line reads `i hide ids`.

### Turn 4 -- Alt+E closes the page

- Action: press `Alt+E`, then `Ctrl+D` twice.
- Expected: `Alt+E` closes the page with the screen still open, and the two presses of `Ctrl+D` leave it.

### Expected

- `Health` and `Every bot is fine.` on the first list.
- `? pb-ask` with `Needs you ·` and the question on the list after the park, `held by <item id>` after `i`, the id matching the second shell's, and no `pb-chat` row.
- The `health` menu entry opens the list, and Esc and `Alt+E` each close it.

### Evidence

Copy the frame of each list with its title and keys line. Copy the second shell output with its exit and its item id. Name the variant, and for the external variant the model the dispatch receipt names.

### Pass / Fail

- **Pass**: every expected line above holds.
- **Fail**: the calm list names a bot, the list after the park misses the `pb-ask` row, its cause or its holder after `i`, or names `pb-chat`, the menu entry opens nothing, or a close key leaves the list open.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never asking, naming the blocker

### Failure Triage

1. `Alt+E` does nothing: the terminal sends no Meta for Option. Open `/` and run the `health` entry.
2. The page after the park still reads calm: the status read has not landed since the park. Close the page, wait one more poll, up to ten seconds, and open it again.
3. The park prints `exit=0`: the bot answered instead of asking. For the external variant rerun the park, the model must print the `[NEEDS-DECISION]` line.
4. The first page draws a block for `pb-ask` that only says it never ran: the binary predates the page that lists causes. Rebuild from this checkout.
5. The page names `pb-ask` but no holder after `i`: the status read came from a runtime that predates the `heldBy` field. Rebuild from this checkout.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/health-page.md` | Canonical per-feature execution contract |
| [Terminal screen](../../references/feature-catalog/features--terminal-screen.md#terminal-screen) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/state/health.rs` | `health_rows` builds a block for each bot that needs a look, a line for each listener that is down and the calm line, every string through `printable` |
| `.skilled/skills/system-skilled-bots/app/src/components/health_page.rs` | Draws the list in the place of the input with its title, its keys line and its rows, with a count of the rows above and below while more stands outside the window |
| `.skilled/skills/system-skilled-bots/app/src/layout/palette.rs` | `health_page_rows` wraps the page's lines to its width |
| `.skilled/skills/system-skilled-bots/app/src/keys/health.rs` | The page's keys: scroll, page, `i` for the ids, Esc and `Alt+E` to close |
| `.skilled/skills/system-skilled-bots/app/src/keys/shell.rs` | `Alt+E Health` in the Main context, which the command menu lists, and the same key in the Composer context from `keys/chat.rs` |
| `.skilled/skills/system-skilled-bots/app/src/model.rs` | The optional status row fields the page reads, so an older payload still parses, and `calm_state_word`, the one set of calm state words the page and the bots list share |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-190
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/health-page.md`
