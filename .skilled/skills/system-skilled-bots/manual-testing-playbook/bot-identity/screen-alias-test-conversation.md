---
title: "BOT-178 -- A scripted conversation addresses bots by alias and id from the screen"
description: "This scenario proves through a scripted three-line conversation typed into the screen that `@<alias>` and `@<id>` in a message reach the addressed bot and draw on its page rather than on the page they were typed on, and that an unknown address is refused with the line returned to the draft."
version: 1.0.8.0
---

# BOT-178 -- A scripted conversation addresses bots by alias and id from the screen

This document is the execution contract for `BOT-178`. It names the screen, the files and the behaviour it proves, and it gives the bash blocks an operator runs from a plain terminal, once with the stub executor and once with a real external executor.

---

## 1. OVERVIEW

The operator opens the screen on `pb-chat` and types the three scripted lines below, one at a time, waiting for each send to return, then opens `pb-hal`'s page to read the addressed turns there.

### Why This Matters

An alias is only worth having if a message addressed to it reaches the right bot and the turns it draws stand on that bot's page. A typed alias the screen re-coloured or rewrote would change what the bot reads.

---

## 2. SCENARIO CONTRACT

- Objective: Prove turns 1 and 2 reach `pb-hal` and draw on its page under the conversation they were typed in, not on `pb-chat`'s page, that the draft is sent as typed, and that turn 3 stands as a failed turn reading `bots: bot-unknown: nobody` with the line back in the draft.
- Real user request: `Let me talk to another bot by its nickname from the chat screen.`
- Prompt: `Let me talk to another bot by its nickname from the chat screen.`
- Expected execution process: build the world, send one CLI message, open the screen, type the three scripted lines, read the page after each send, open `pb-hal`'s page and read the addressed turns there, read the records, exit, remove the world.
- Expected signals: after each addressed send the page still shows `pb-chat` reading its own conversation and neither the line nor the reply draws on it, the read taking every turn that names another bot off the page; the addressed turns draw on `pb-hal`'s page under the conversation named `pb-chat`, every head row drawing empty there as on `pb-chat`'s page, so no row reads `You` or `hal` and no head row carries a clock time; the unknown address stands as a failed turn reading `× bots: bot-unknown: nobody` with `back in the input · Enter sends it again` at its right, no notice row saying it a second time, and the line back in the draft; and the transcript read names `pb-hal` on both addressed lines and both replies.
- Desired user-visible outcome: the operator addresses a bot by nickname, sees the exchange draw on that bot's page under the conversation it was typed in, and sees an address nobody carries refused with the line returned to the draft.
- Pass/fail: PASS if both addressed lines reach `pb-hal` and draw on its page, no head row on either page names a speaker, and the unknown address is refused. FAIL if an addressed line or reply draws on `pb-chat`'s page, a head row names a speaker or carries a clock time, or the unknown address appends a line.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Let me talk to another bot by its nickname from the chat screen.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, which replies `stub done`, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access, and the wording of a real reply is not graded.

> **The world.** Three bots: `pb-chat` carries `alias: helper`, `pb-hal` carries `alias: hal` and `pb-plain` carries no alias.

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
"$W/pbots" chat pb-chat --message "Hello" </dev/null; echo "chat: exit=$?"
# Open the screen at 140 columns by 30 rows, follow the turns below, then press Ctrl+D twice.
cd "$W/checkout" && "$W/pui"
```

```bash
# Last. Remove the throwaway world.
cd / && rm -rf "$W" && unset -f bot
```

### Test Conversation

The scripted lines below are typed into the screen's message line in order, one per turn, exactly as written. They are the conversation the scenario grades.

| Turn | Line typed | What it proves |
|---|---|---|
| 1 | `@hal Reply with one short sentence: what is an alias?` | An alias address reaches `pb-hal` and draws on its page |
| 2 | `@pb-hal Reply with one short sentence: what is an id?` | An id address reaches the same bot and draws there too |
| 3 | `@nobody hello` | An address nobody carries is refused and the line comes back |

### Turn 1 -- an alias address

- Action: open the screen at 140 columns by 30 rows on `pb-chat`, press `Enter`, type line 1 of the test conversation exactly and press `Enter`. Wait for the send to return, then copy the whole page.
- Expected: the draft is sent as typed to `pb-chat`, the shown bot, because the screen resolves no address. The CLI resolves `@hal` to `pb-hal`, stores the line in `pb-chat`'s conversation under `pb-hal`'s id and runs `pb-hal`, and the reply lands in the same conversation under the same id. When the send returns the page still shows `pb-chat` reading its own conversation, and neither the line nor the reply draws on it: the read takes every turn that names another bot off the page, so the page keeps only the `Hello` exchange the CLI send left. Every head row draws empty, because every message on the page is addressed to the shown bot, and each turn opens on its band, the operator's on ` ❯ ` and a reply's on ` ● `. Record the page exactly as it draws, including any row this scenario does not name.

### Turn 2 -- an id address

- Action: type line 2 and press `Enter`, wait for the send to return, then copy the whole page again.
- Expected: the same as turn 1, with `@pb-hal` resolving to the same bot `pb-hal`. The line and its reply are stored in `pb-chat`'s conversation under `pb-hal`'s id and draw nowhere on this page, which still shows only the `Hello` exchange. No head row names a speaker and none carries a clock time. Record the page exactly as it draws.

### Turn 3 -- an unknown address

- Action: type line 3 and press `Enter`, wait for the send to return, then copy the foot of the page, the row above the composer and the draft.
- Expected: the CLI refuses the address with `bots: bot-unknown: nobody` and appends nothing. The refused line stands at the foot of the page as a failed turn: `@nobody hello` on the operator's band, and under it `× bots: bot-unknown: nobody` with `back in the input · Enter sends it again` at its right. No notice row draws above the composer, because the failed turn already says the reason. The draft holds `@nobody hello` again, so `Enter` sends it into the same refusal.

### Turn 4 -- the addressed turns draw on the addressed bot's page

- Action: press `Tab`, step to `pb-hal` in the bots list with the arrow keys and press `Enter`. Then press `Ctrl+P`, type `conversation` and press `Enter` on the entry that names `pb-chat`, once the list read has landed and the entry stands in the menu.
- Expected: `pb-hal`'s page opens on its own conversation first, which holds no turns; record the rows it draws. The menu's entry reads `pb-chat: Hello`, the conversation's id and the title its first human message gives it; record it exactly as drawn. Choosing it reads the conversation named `pb-chat` on `pb-hal`'s page, and the read keeps only the turns that name `pb-hal`: both addressed lines, `@hal` and `@pb-hal` included as typed, and both replies. The `Hello` exchange does not draw there, because it names `pb-chat`. Every head row draws empty on this page too, because every kept message is addressed to the shown bot. Record the page exactly as it draws, including any run row.

### Turn 5 -- the records keep the id

- Action: press `Ctrl+D` twice, and run `"$W/pbots" chat pb-chat --transcript --json | grep -oE '"botId": ?"pb-hal"' | wc -l`.
- Expected: a count of 4, both addressed lines and both replies stored in `pb-chat`'s conversation under `pb-hal`'s id, while the `Hello` exchange names `pb-chat`.

### Expected

- Lines 1 and 2 are sent as typed to `pb-chat`, reach `pb-hal` and draw on its page under the conversation named `pb-chat`, not on `pb-chat`'s page.
- No head row on either page reads `You`, `hal` or any speaker name, and no head row carries a clock time.
- Line 3 stands as a failed turn reading `× bots: bot-unknown: nobody` with `back in the input · Enter sends it again`, no notice row saying it a second time, and comes back to the draft.
- The transcript read names `pb-hal` on both addressed lines and both replies.

### Evidence

Copy the page after each send, the failed turn at turn 3 with the row above the composer, the menu's `conversation` entry and the page it opens on `pb-hal`, and the count. Name the variant.

### Pass / Fail

- **Pass**: every expected line above holds in the variant run.
- **Fail**: an addressed line or reply draws on `pb-chat`'s page, a head row names a speaker or carries a clock time, the transcript read names `pb-chat` on an addressed line, the unknown address appends a line, or the count is not 4.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never answering, naming the blocker

### Failure Triage

1. An addressed line or reply draws on `pb-chat`'s page: the read kept a turn that names another bot. Read `own_turns` in `.skilled/skills/system-skilled-bots/app/src/state/chat.rs` and the `Surface::Chat` arm of `store_read` in `src/update/reads.rs`.
2. A head row names a speaker: `names_stand` in `src/layout/chat.rs` read true, which needs a kept reply whose bot id differs from the shown bot or a role this build does not know. Read the transcript read in turn 5 and check every message's `botId`.
3. Turn 3 lands a turn in the conversation file: the address resolved. Run `"$W/pbots" status --json` and check no bot carries `nobody`.
4. The menu lists no `conversation` entry on `pb-hal`'s page: the list read names only the conversations that hold one of `pb-hal`'s messages. Run `"$W/pbots" chat pb-hal --list --json` and look for `pb-chat`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `bot-identity/screen-alias-test-conversation.md` | Canonical per-feature execution contract |
| [../../skilled-bot-execution/feature-catalog/conversations/bot-identity-and-titles.md](../../skilled-bot-execution/feature-catalog/conversations/bot-identity-and-titles.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/state/identity.rs` | `bot_alias`, `bot_name`, `bot_name_with_id`, `conversation_title` and `shown_title` |
| `.skilled/skills/system-skilled-bots/app/src/update/chat.rs` | `Action::SendText` sends the draft as typed to the shown bot, `end_chat_send` stands a refused line as a failed turn and puts it back in the draft, and `choose_conversation` reads a named conversation on the shown bot's page |
| `.skilled/skills/system-skilled-bots/app/src/update/reads.rs` | `store_read` applies `own_turns` to every chat read, taking the turns that name another bot off the page |
| `.skilled/skills/system-skilled-bots/app/src/state/chat.rs` | `own_turns` keeps only the shown bot's turns |
| `.skilled/skills/system-skilled-bots/app/src/layout/chat.rs` | `names_stand` decides whether any head row names a speaker, and `chat_notice_row` keeps the notice row off while the failed turn says the reason |
| `.skilled/skills/system-skilled-bots/app/src/components/turn.rs` | `head_line` draws the head row empty while `names_stand` is false, and the failed turn's note line |
| `.skilled/skills/system-skilled-bots/backend/lib/conversation.ts` | `parseAddress` resolves the leading `@alias` or `@id` and keeps the address in the stored text, `prepareHumanMessage` stores the line under the resolved bot's id, and `listConversations` lists every conversation holding one of a bot's messages |
| `.skilled/bin/bots.cjs` | `chatVerb` sends to the positional bot's conversation and `sendMessage` runs the addressed bot |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | `appendReply` stores the reply in the same conversation under the addressed bot's id |
| `.skilled/skills/system-skilled-bots/app/tests/chat/identity.rs` | The crate tests for the alias, the title and the rename |

---

## 5. SOURCE METADATA

- Group: Bot Identity
- Playbook ID: BOT-178
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `bot-identity/screen-alias-test-conversation.md`
