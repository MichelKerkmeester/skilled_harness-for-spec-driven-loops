---
title: "BOT-170 -- The bots list names a bot by its alias"
description: "This scenario proves that the terminal screen's bots list draws each bot by its alias, and that a bot with no alias keeps its id."
version: 2.0.12.0
---

# BOT-170 -- The bots list names a bot by its alias

This document is the execution contract for `BOT-170`. It names the screen, the files and the behaviour it proves, and it gives the bash blocks an operator runs from a plain terminal, once with the stub executor and once with a real external executor.

---

## 1. OVERVIEW

The world holds three bots, two with an alias. At start a bot is chosen whatever the count, the last one chatted with first, and the composer takes the keys, so the screen opens on a bot's page with the list closed; the operator opens the list with `Tab`, shows `pb-chat` from it and reads its start header.

### Why This Matters

The bots list is where an operator finds a bot at a glance. If it drew the id beside a chat that names the alias, the operator would hold two names for one bot, and a row built from the id would show letters the name beside it does not have.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the list reads `helper`, `hal` and `pb-plain`.
- Real user request: `Show my bots by the nicknames I gave them in the bots list.`
- Prompt: `Show my bots by the nicknames I gave them in the bots list.`
- Expected execution process: build the world, open the screen (it opens on a bot's page), open the bots list with `Tab`, press `Down` until the list marks `helper` and `Enter` to open `pb-chat`'s page, read its start header, exit, remove the world.
- Expected signals: a start header whose notice line reads `helper has no conversation yet. Write a message to start one.`, and list rows naming `helper`, `hal` and `pb-plain`.
- Desired user-visible outcome: the operator reads each bot by the name they chose.
- Pass/fail: PASS if the list names the aliases and the bot with none by its id. FAIL if any row is built from `pb-chat` or `pb-hal`.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show my bots by the nicknames I gave them in the bots list.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, which replies `stub done`, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access, and the wording of a real reply is not graded.

> **The world.** Three bots: `pb-chat` carries `alias: helper`, `pb-hal` carries `alias: hal` and `pb-plain` carries no alias.

> **The size matters.** Open at 140 columns by 30 rows. The bots list opens in the place of the input, with the transcript above it.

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
# Open the screen at 140 columns by 30 rows, follow the turns below, then press Ctrl+D twice.
cd "$W/checkout" && "$W/pui"
```

```bash
# Last. Remove the throwaway world.
cd / && rm -rf "$W" && unset -f bot
```

### Turn 0 -- the start header names the alias

- Action: open the screen at 140 columns by 30 rows. At start a bot is chosen whatever the count, the last one chatted with first, so it opens on a bot's page with the list closed. Press `Tab` to open the bots list in the place of the input; it marks the shown bot. If it already marks `helper`, press `Enter` at once; otherwise press `Down` until it marks `helper`, then press `Enter`. The conversation of `pb-chat` is empty, so the start header stands in the transcript space. Copy it.
- Expected: while the first read is still in flight the block names the bot and its count, `helper · 3 bots ready`, with `Loading the conversation.` under it. Once the read lands the start header stands instead: it names the app `bots`, the keys that matter, and its notice line reads `helper has no conversation yet. Write a message to start one.` No line names `pb-chat`.

### Turn 1 -- the full list names the aliases

- Action: press `Tab` to open the bots list again and copy it.
- Expected: the title row reads `Bots (3)` and three flat rows stand under it with no group headings, their names reading `helper`, `hal` and `pb-plain`, each after the idle mark `○` with nothing under it. No row reads `pb-chat` or `pb-hal`.

### Expected

- The start header's notice line reads `helper has no conversation yet. Write a message to start one.`
- The list names `helper`, `hal` and `pb-plain`.

### Evidence

Copy the start header and the list. Name the variant, and for the external variant say that no run was dispatched, since the bots never run.

### Pass / Fail

- **Pass**: every expected line above holds in the variant run.
- **Fail**: the start header or a row is built from an id that has an alias, or a glyph falls outside the list.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never answering, naming the blocker

### Failure Triage

1. Every line reads its id: the status read carries no `alias`. Run `"$W/pbots" status --json` and look for `"alias": "helper"` on the `pb-chat` row.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `bot-identity/screen-alias-bots-column.md` | Canonical per-feature execution contract |
| [../../skilled-bot-execution/feature-catalog/conversations/bot-identity-and-titles.md](../../skilled-bot-execution/feature-catalog/conversations/bot-identity-and-titles.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/state/identity.rs` | `bot_alias`, `bot_name`, `bot_name_with_id`, `conversation_title` and `shown_title` |
| `.skilled/skills/system-skilled-bots/app/src/components/welcome.rs` | The start header and the centred blocks, with the notice line that names the bot |
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | `bot_line` draws the idle mark `○` and the shown name on a list row |
| `.skilled/skills/system-skilled-bots/app/tests/chat/identity.rs` | The crate tests for the alias, the title and the rename |

---

## 5. SOURCE METADATA

- Group: Bot Identity
- Playbook ID: BOT-170
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `bot-identity/screen-alias-bots-column.md`
