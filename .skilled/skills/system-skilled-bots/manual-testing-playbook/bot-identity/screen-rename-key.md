---
title: "BOT-175 -- The menu's rename entry renames the conversation on screen and Esc cancels"
description: "This scenario proves that the command menu's `rename` entry opens a title prompt, that `Enter` renames the conversation through the CLI and the fields panel's title row follows, that `Esc` closes the prompt with nothing run, and that the entry stands in the menu with its own words."
version: 1.0.14.0
---

# BOT-175 -- The menu's rename entry renames the conversation on screen and Esc cancels

This document is the execution contract for `BOT-175`. It names the screen, the files and the behaviour it proves, and it gives the bash blocks an operator runs from a plain terminal, once with the stub executor and once with a real external executor.

---

## 1. OVERVIEW

The operator opens the screen on `pb-chat`'s conversation, renames it from the screen, then opens and cancels a second rename.

### Why This Matters

Renaming a session from the screen saves a trip to the CLI. If the prompt ran on `Esc`, or the screen kept the old name after a rename, the operator would not know which name the session holds.

---

## 2. SCENARIO CONTRACT

- Objective: Prove `Renamed to Release notes` shows, the fields panel's `title` row reads `Release notes`, the CLI list agrees, a cancelled rename changes nothing, a paste fills the prompt as one line, and that `Tab` and a click while the prompt holds the keys leave the chat where it was.
- Real user request: `Let me rename this chat from the screen.`
- Prompt: `Let me rename this chat from the screen.`
- Expected execution process: build the world, send one CLI message, open the screen, rename, cancel a second rename, read the CLI list, exit, remove the world.
- Expected signals: the menu row `rename  rename the conversation on screen`, a `title:` prompt row, `Renamed to Release notes`, the fields panel's `title` row reading `Release notes`, `title: Paste notes_` after a paste, the page still on `helper` after `Tab` and a click while the prompt holds the keys, and a list line ending `  Release notes`.
- Desired user-visible outcome: the operator renames a session in place.
- Pass/fail: PASS if the rename lands, the title row follows and the cancel runs nothing. FAIL if the rename does not land, the title row keeps the old title, or `Esc` renames.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Let me rename this chat from the screen.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, which replies `stub done`, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access, and the wording of a real reply is not graded.

> **The world.** Three bots: `pb-chat` carries `alias: helper`, `pb-hal` carries `alias: hal` and `pb-plain` carries no alias.

> **A letter on the page is text.** The bot page opens with the message line holding the keys, and at rest a letter starts a message too. So the rename and the conversation's fields are opened from the command menu: `Ctrl+P`, the word `rename` or `fields`, then `Enter`.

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
# bot <id> <alias, or - for none> <stub body> <external body>
bot() {
  mkdir -p "$W/checkout/bots/$1"
  if [ "$2" = - ]; then A=''; else A="alias: $2\n"; fi
  if [ "$VARIANT" = external ]; then
    printf -- "---\nid: %s\n${A}trigger: {kind: manual}\nruntime: {kind: cli-pi, model: opencode-go/deepseek-v4.1-flash}\nsandbox: read-only\nisolation: shared\ndelivery: local-only\nbudget: {maxIterations: 1, maxDurationMinutes: 5, timeoutSeconds: 180}\n---\n%b\n" "$1" "$4" > "$W/checkout/bots/$1/BOT.md"
  else
    printf -- "---\nid: %s\n${A}trigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\n%b\n" "$1" "$3" > "$W/checkout/bots/$1/BOT.md"
  fi
}
bot pb-chat helper "Answer the newest chat message." "You are a test chat bot. Answer the newest chat message in one short sentence. Do not run tools or edit files."
bot pb-hal hal "Answer the newest chat message." "You are a test chat bot. Answer the newest chat message in one short sentence. Do not run tools or edit files."
bot pb-plain - "Answer the newest chat message." "You are a test chat bot. Answer the newest chat message in one short sentence. Do not run tools or edit files."
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "playbook bots"
# Two launchers a second shell can call too: "$W/pbots" runs the bots CLI and "$W/pui" opens the screen, both in this world.
if [ "$VARIANT" = external ]; then WENV="SKILLED_BOTS_STATE_ROOT=$W/state"; else WENV="HOME=$W/acct SKILLED_BOTS_STATE_ROOT=$W/state PATH=$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"; fi
printf '#!/bin/sh\nexec env %s "%s" "%s" "$@" --repo "%s"\n' "$WENV" "$NODE" "$BOTS_CLI" "$W/checkout" > "$W/pbots" && chmod +x "$W/pbots"
printf '#!/bin/sh\nexec env %s TERM="${TERM:-xterm-256color}" "%s" --repo "%s" --skilled-tree "%s" "$@"\n' "$WENV" "$UI" "$W/checkout" "$REPO_ROOT" > "$W/pui" && chmod +x "$W/pui"
for b in $(ls "$W/checkout/bots" | grep -v config.json); do "$W/pbots" enable "$b" >/dev/null 2>&1; echo "enable $b: exit=$?"; done
"$W/pbots" chat pb-chat --message "Plan the release notes for Friday" </dev/null; echo "chat: exit=$?"
# Open the screen at 140 columns by 30 rows with the mouse on, follow the turns below, then press Ctrl+D twice.
cd "$W/checkout" && "$W/pui" --mouse
```

```bash
# Last. Remove the throwaway world.
cd / && rm -rf "$W" && unset -f bot
```

### Turn 1 -- the entry is listed

- Action: open the screen at 140 columns by 30 rows, press `Ctrl+P`, type `rename` and copy the menu. Press `Esc`.
- Expected: the menu's first row reads `rename` with `rename the conversation on screen` beside it.

### Turn 2 -- the prompt opens and renames

- Action: press `Ctrl+P`, type `rename`, press `Enter` and copy the row above the composer. Type `Release notes`, copy the row again, then press `Enter` and copy the first footer line. Press `Ctrl+P`, type `fields`, press `Enter` and copy the fields panel. Press `Esc` to close it.
- Expected: the row reads `title: _ · Enter rename · Esc cancel`, then `title: Release notes_ · Enter rename · Esc cancel`. After `Enter` the row is gone, the first footer line reads `Renamed to Release notes`, and within a few seconds the fields panel's `title` row reads `Release notes`.

### Turn 3 -- Esc cancels

- Action: open the prompt again from the menu, type `Nope` and press `Esc`. Open the fields from the menu, copy the `title` row and press `Esc`.
- Expected: the prompt row is gone and the fields panel's `title` row still reads `Release notes`.

### Turn 4 -- a paste fills the prompt as one line

- Action: open the prompt again from the menu, then paste a two-line text: in tmux, `set-buffer` with the text `Paste` and `notes` on two lines, then `paste-buffer -p -t run`. Copy the row above the composer, then press `Esc`.
- Expected: the row reads `title: Paste notes_ · Enter rename · Esc cancel`, the two lines joined by one space, and nothing goes into the message line. After `Esc` the row is gone.

### Turn 5 -- Tab and a click leave the prompt on the conversation shown

- Action: open the prompt again from the menu and type `Kept`. Press `Tab` once and copy the screen, then click a cell of the page's own rows with the terminal's own mouse bytes: a press then a release, `1b 5b 3c 30 3b <column digits> 3b <row digits> 4d` and the same with `6d`, each digit as its hex byte, so column 7 row 6 is `send-keys -H 1b 5b 3c 30 3b 37 3b 36 4d 1b 5b 3c 30 3b 37 3b 36 6d`. Copy the screen and press `Esc` once, which closes the prompt with nothing asked; a second `Esc` on the page at rest would open the bots list over it, so press `Esc` once only. Open the fields from the menu and copy them.
- Expected: `Tab` does nothing while the prompt holds the keys. No bots list opens over the prompt and the prompt row still reads `title: Kept_ · Enter rename · Esc cancel`, because the prompt takes every key but `Ctrl+D`, `Ctrl+L` and `Ctrl+Z`, which pass through to the screen. The click on the page's rows reaches nothing either: with the prompt open the click path skips the page's own rows and no list is open to hit, so the page still shows `helper` and the prompt row still reads `title: Kept_ · Enter rename · Esc cancel`. After `Esc` nothing was renamed: the fields' `conversation` row reads `pb-chat` and the `title` row reads `Release notes`.

### Turn 6 -- the CLI agrees

- Action: press `Ctrl+D` twice, then run `"$W/pbots" chat pb-chat --list` and `"$W/pbots" chat pb-hal --list`.
- Expected: the list line for `pb-chat` ends `  Release notes`, and `pb-hal` lists no conversation titled `Kept`.

### Expected

- The `rename` entry in the command menu with its words.
- The prompt row, `Renamed to Release notes`, and the fields panel's `title` row `Release notes`.
- `Esc` renames nothing and the CLI list ends `  Release notes`.
- A paste reads `title: Paste notes_`.
- `Tab` and a click with the prompt open leave the chat on `helper` and the prompt on `Kept`.

### Evidence

Copy the menu row, the prompt row at turns 2, 4 and 5, the toast on the first footer line, the fields panel each time it is opened and the CLI lists. Name the variant.

### Pass / Fail

- **Pass**: every expected line above holds in the variant run.
- **Fail**: the entry is missing, the rename does not land, the title row keeps the old title, the cancel renamed, a paste does not reach the prompt, or a click moves the chat while the prompt is open.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never answering, naming the blocker

### Failure Triage

1. The menu lists no `rename`: no bot is shown. Pick `helper` in the bots list first.
2. The toast shows and the title does not follow: the list read after the rename failed. Run `"$W/pbots" chat pb-chat --list --json`.
3. A click does nothing at any time: the screen was opened with `--no-mouse`, under `TERM=dumb` or with a stdin or stdout that is not a terminal, or the bytes name the wrong cell; the column and row are 1-based.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `bot-identity/screen-rename-key.md` | Canonical per-feature execution contract |
| [../../skilled-bot-execution/feature-catalog/conversations/bot-identity-and-titles.md](../../skilled-bot-execution/feature-catalog/conversations/bot-identity-and-titles.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/update/chat.rs` | `list_owed_conversations`, `open_rename`, `rename_key` and `on_renamed`: the prompt takes every key but `Ctrl+D`, `Ctrl+L` and `Ctrl+Z` |
| `.skilled/skills/system-skilled-bots/app/src/update/mod.rs` | The key path that runs `rename_key` first while the prompt is open, and the click path whose `uncovered` gate skips the page's rows while it is |
| `.skilled/skills/system-skilled-bots/app/src/state/palette.rs` | The menu's `rename` and `fields` entries |
| `.skilled/skills/system-skilled-bots/app/src/cli/write.rs` | `rename` |
| `.skilled/skills/system-skilled-bots/app/tests/chat/identity.rs` | The crate tests for the alias, the title and the rename |

---

## 5. SOURCE METADATA

- Group: Bot Identity
- Playbook ID: BOT-175
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `bot-identity/screen-rename-key.md`
