---
title: "BOT-172 -- The Chat page names its bot by alias and its conversation by title"
description: "This scenario proves that the first footer line names the bot's alias, that the detail fields name the conversation's title and keep the id beside it, and that no message row carries a clock time or a speaker name while the turn closes with one quiet line under the reply."
version: 1.0.13.0
---

# BOT-172 -- The Chat page names its bot by alias and its conversation by title

This document is the execution contract for `BOT-172`. It names the screen, the files and the behaviour it proves, and it gives the bash blocks an operator runs from a plain terminal, once with the stub executor and once with a real external executor.

---

## 1. OVERVIEW

The operator sends one message to `pb-chat` from the CLI, so the conversation exists with a title made from that message, then opens the screen on it.

### Why This Matters

The first footer line is the line that says which bot the operator is typing into, and the detail fields name the session. A footer that names no alias and fields that name no conversation leave two sessions with one bot looking the same.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the first footer line names `helper`, the turns draw no speaker name and no clock time on their message rows while the turn closes with one quiet line under the reply, and the fields read `title` `Plan the release notes for Friday`, `messages` with the count and `default bot` `helper (pb-chat)`.
- Real user request: `Show which bot and which session I am in at the top of the chat.`
- Prompt: `Show which bot and which session I am in at the top of the chat.`
- Expected execution process: build the world, send one CLI message, open the screen, read the first footer line, the turns, the composer and the fields, exit, remove the world.
- Expected signals: the first footer line naming `helper`, no message row carrying a clock time or a speaker name (every message on the page is addressed to the shown bot, so each head row draws empty and the turns open on their marks, ` ❯ ` for the operator and ` ● ` for the reply), the turn's closing line ` ✻ Turn took <n>s (…)` under the reply, the composer row a bare `❯` between its two rules, and fields `title` and `default bot  helper (pb-chat)`.
- Desired user-visible outcome: the operator reads the bot's name on the footer line and the conversation's name in the fields.
- Pass/fail: PASS if the footer line, the turns, the composer and the fields hold. FAIL if any names `pb-chat` alone or the footer line is missing.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show which bot and which session I am in at the top of the chat.`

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
# Open the screen at 140 columns by 30 rows, follow the turns below, then press Ctrl+D twice.
cd "$W/checkout" && "$W/pui"
```

```bash
# Last. Remove the throwaway world.
cd / && rm -rf "$W" && unset -f bot
```

### Turn 1 -- the first footer line names the open bot and the title stands in the fields

- Action: open the screen at 140 columns by 30 rows. It opens on the bot page with `pb-chat`, the bot last chatted with. Copy the first footer line under the input.
- Expected: the first footer line names the repository folder, then the branch in parentheses, then the shown bot last in the left group, so it reads `<folder> (<branch>) · helper` with `helper` at the group's right end, not at the line's left end. It draws no conversation title and no message count. The title stands only in the `title` line of the detail block that the menu's `fields` entry opens, which Turn 3 reads.

### Turn 2 -- the footer names the alias and no message row names a speaker

- Action: copy the transcript and the composer.
- Expected: every message on this page is addressed to `pb-chat`, the shown bot, so no name stands: each turn's head row draws empty, and no message row carries a clock time or names a speaker, because the band and the mark name the speaker already. The operator's turn opens on ` ❯ ` and the reply on ` ● `, a blank on each side of the mark, so both turns' words start three cells in. No head row carries an arrow or an age. No day line draws, because the page holds only today, and the clock stands on the turn's closing line, ` ✻ Turn took <n>s (…)` under the reply, whose brackets hold the step count beside the clock while the steps were read and the row is wide enough. The empty composer reads a bare `❯` between its two accent rules, and the footer's first line under it names the bot. No line names `pb-chat`.

### Turn 3 -- the fields keep the id

- Action: press `Ctrl+P`, type `fields`, press `Enter` and copy the panel that opens under the transcript.
- Expected: the panel lists `conversation` `pb-chat`, `title` `Plan the release notes for Friday` and `default bot` `helper (pb-chat)`.

### Expected

- First footer line naming `helper`, which names the shown bot alone and carries no conversation title or message count.
- The composer row is a bare `❯`, the footer's first line names `helper`, and no message row names a speaker or carries a clock time; the turn closes with one quiet line under the reply.
- Fields read `title  Plan the release notes for Friday`, `messages` with the count and `default bot  helper (pb-chat)`.

### Evidence

Copy the first footer line, the transcript, the composer and the fields panel. Name the variant.

### Pass / Fail

- **Pass**: every expected line above holds in the variant run.
- **Fail**: the footer line lacks `helper` or carries a conversation title, a message row names a speaker or carries a clock time, or the fields lack the id or the title.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never answering, naming the blocker

### Failure Triage

1. The panel shows no `title` field: the list read never landed. Run `"$W/pbots" chat pb-chat --list --json` and look for `"title"`.
2. The screen opens on no bot: the CLI message did not land. Read `chat: exit=` above.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `bot-identity/screen-chat-alias-and-title.md` | Canonical per-feature execution contract |
| [../../skilled-bot-execution/feature-catalog/conversations/bot-identity-and-titles.md](../../skilled-bot-execution/feature-catalog/conversations/bot-identity-and-titles.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/state/identity.rs` | `bot_alias`, `bot_name`, `bot_name_with_id`, `conversation_title` and `shown_title` |
| `.skilled/skills/system-skilled-bots/app/src/components/footer_keys.rs` | `footer_place_line`, the first footer line that names the shown bot |
| `.skilled/skills/system-skilled-bots/app/src/components/detail_block.rs` | `chat_detail`, the `conversation`, `title`, `default bot` and `messages` fields |
| `.skilled/skills/system-skilled-bots/app/src/components/turn.rs` | The turn rows: the head row, the marks each turn opens on and the words' inset |
| `.skilled/skills/system-skilled-bots/app/src/components/timeline_event.rs` | The line that closes a turn, ` ✻ Turn took <n>s (…)`, with the facts that give way on a narrow row |
| `.skilled/skills/system-skilled-bots/app/tests/chat/identity.rs` | The crate tests for the alias, the title and the rename |

---

## 5. SOURCE METADATA

- Group: Bot Identity
- Playbook ID: BOT-172
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `bot-identity/screen-chat-alias-and-title.md`
