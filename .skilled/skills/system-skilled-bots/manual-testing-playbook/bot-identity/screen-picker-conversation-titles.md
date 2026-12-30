---
title: "BOT-173 -- The command menu lists a conversation by its name and its title"
description: "This scenario proves that the command menu lists a named conversation of the shown bot as `<name>: <title>`, and that running that entry reads the conversation by name."
version: 1.0.9.0
---

# BOT-173 -- The command menu lists a conversation by its name and its title

This document is the execution contract for `BOT-173`. It names the screen, the files and the behaviour it proves, and it gives the bash blocks an operator runs from a plain terminal, once with the stub executor and once with a real external executor.

---

## 1. OVERVIEW

The operator makes a named conversation `standup` for `pb-chat` and renames it `Standup notes` from the CLI, then opens the command menu on `pb-chat`'s page.

### Why This Matters

The command menu is where the operator chooses another session of the shown bot. An entry that shows only `standup` hides the name the operator gave it, and an entry that drops the name leaves no place on screen to read what `--conversation` takes.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the menu's conversation entry reads `standup: Standup notes`, and that running it reads that conversation on the page.
- Real user request: `Let me pick a session by its name.`
- Prompt: `Let me pick a session by its name.`
- Expected execution process: build the world, make and rename one named conversation, open the screen on `pb-chat`, open the command menu, run the conversation entry, exit, remove the world.
- Expected signals: the menu entry `conversation  standup: Standup notes`, and the page reading the two turns of `standup` once it runs.
- Desired user-visible outcome: the operator picks a session by the name they gave it.
- Pass/fail: PASS if the entry and the page read as above. FAIL if the entry reads only `standup`, drops the name, or the page keeps the bot's own conversation.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Let me pick a session by its name.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, which replies `stub done`, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access, and the wording of a real reply is not graded.

> **The world.** Three bots: `pb-chat` carries `alias: helper`, `pb-hal` carries `alias: hal` and `pb-plain` carries no alias.

> **The screen opens with the message line holding the keys.** The bot page opens in typing mode, so a letter typed there goes into the message. At rest a letter starts a message too, so the menu is opened with `Ctrl+P`, which works in both places.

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
"$W/pbots" chat pb-chat --message "Draft the standup" --conversation standup </dev/null; echo "chat: exit=$?"
"$W/pbots" chat pb-chat --rename "Standup notes" --conversation standup; echo "rename: exit=$?"
# Open the screen at 140 columns by 30 rows, follow the turns below, then press Ctrl+D twice.
cd "$W/checkout" && "$W/pui"
```

```bash
# Last. Remove the throwaway world.
cd / && rm -rf "$W" && unset -f bot
```

### Turn 1 -- the menu lists the conversation by its name and its title

- Action: open the screen at 140 columns by 30 rows on `pb-chat`'s page, press `Esc` and wait one second, press `Ctrl+P`, type `conv` and copy the menu.
- Expected: an entry reading `conversation  standup: Standup notes`. Opening the menu reads the bot's conversation list, so the entry is there once that read lands.

### Turn 2 -- running the entry reads the conversation

- Action: select that entry, press `Enter` and copy the page.
- Expected: the menu closes and the page draws the two turns of `standup`, `Draft the standup` and its reply.

### Expected

- The menu entry `conversation  standup: Standup notes`.
- The page drawing `standup`'s two turns after `Enter`.

### Evidence

Copy the menu at Turn 1 and the page at Turn 2. Name the variant.

### Pass / Fail

- **Pass**: every expected line above holds in the variant run.
- **Fail**: the entry lacks the title or the name, or the page does not read `standup`.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never answering, naming the blocker

### Failure Triage

1. No conversation entry: the list read failed. Run `"$W/pbots" chat pb-chat --list --json`.
2. The entry reads `standup` alone: the list carries no `title`. Read `rename: exit=` above.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `bot-identity/screen-picker-conversation-titles.md` | Canonical per-feature execution contract |
| [../../skilled-bot-execution/feature-catalog/conversations/bot-identity-and-titles.md](../../skilled-bot-execution/feature-catalog/conversations/bot-identity-and-titles.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/state/identity.rs` | `bot_alias`, `bot_name`, `bot_name_with_id`, `conversation_title` and `shown_title` |
| `.skilled/skills/system-skilled-bots/app/src/state/palette.rs` | The menu's conversation entries |
| `.skilled/skills/system-skilled-bots/app/tests/chat/identity.rs` | The crate tests for the alias, the title and the rename |

---

## 5. SOURCE METADATA

- Group: Bot Identity
- Playbook ID: BOT-173
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `bot-identity/screen-picker-conversation-titles.md`
