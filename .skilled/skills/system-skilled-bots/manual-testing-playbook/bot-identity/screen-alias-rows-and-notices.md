---
title: "BOT-171 -- The bots list, the open question and the footer lines name a bot by its alias and the Detail panel keeps the id"
description: "This scenario proves that the bots list row, the open question and the first footer line's finished-run note draw a bot's alias, and that the `Detail` panel's `default bot` field reads the alias with the id beside it."
version: 1.0.19.0
---

# BOT-171 -- The bots list, the open question and the footer lines name a bot by its alias and the Detail panel keeps the id

This document is the execution contract for `BOT-171`. It names the screen, the files and the behaviour it proves, and it gives the bash blocks an operator runs from a plain terminal, once with the stub executor and once with a real external executor.

---

## 1. OVERVIEW

A fourth bot, `pb-ask` with `alias: asker`, parks a question on its run in the stub variant. The operator opens the screen, runs `pb-chat` and `pb-ask` from a second shell, and reads the rows the runs leave.

### Why This Matters

The bots list and the open question are where an operator decides what to answer. If a row named the id while the chat named the alias, the operator could answer the wrong bot, and a `Detail` panel's `default bot` field without the id leaves no way to read the name the CLI takes.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the bots list's rows and the finished-run note read `helper` and `asker`, and that the `Detail` panel's `default bot` field carries the id beside the alias.
- Real user request: `Use the nicknames on the bots list and the open question too.`
- Prompt: `Use the nicknames on the bots list and the open question too.`
- Expected execution process: build the world, open the screen, run two bots from a second shell, read the bots list, the `Detail` panel and the waiting question, exit, remove the world.
- Expected signals: a first footer line reading ` helper done`, a bots list row `helper`, a `Detail` panel `default bot` field reading `helper (pb-chat)`, a confirm line `Pause helper (pb-chat)?` over `bots pause -- pb-chat`, and in the stub variant a `Needs you  1` heading over an `asker` row.
- Desired user-visible outcome: every list reads the chosen name and the id stays one look away.
- Pass/fail: PASS if the rows read the aliases and the heads carry both names. FAIL if a row reads `pb-chat` or `pb-ask` alone.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Use the nicknames on the bots list and the open question too.`

> **A real terminal only.** Run this from a real interactive terminal or a detached tmux session started with a clean environment, never from inside an AI runtime session, because the recursion guard refuses a run whose ancestry or environment names an executor.

> **No live state.** The world holds its own bots under a throwaway folder, with its own state root, and the identity `local/bots-playbook`.

> **Two executor variants.** Set `VARIANT=stub` for the shipped stand-in executor, which replies `stub done`, or `VARIANT=external` for real `cli-pi` bots on opencode-go `deepseek-v4.1-flash`. The external variant needs the `pi` CLI logged in to opencode-go and network access, and the wording of a real reply is not graded.

> **The world.** Three bots: `pb-chat` carries `alias: helper`, `pb-hal` carries `alias: hal` and `pb-plain` carries no alias.

> **The question is stub-only.** In the stub variant `pb-ask` parks `Ship the release now?` through the stub's `STUB:decide=` directive. In the external variant `pb-ask` answers like the others, so the Inbox turn is graded in the stub variant only and the external variant grades the Activity rows and the finished-run line.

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
bot pb-ask asker "STUB:decide=Ship the release now?" "You are a test bot. Reply with the one word: asked"
# The finished-run line needs a read that sees the run working, and the screen reads every 5 seconds, so pb-chat runs long enough to be seen.
bot pb-chat helper "Answer the newest chat message.\nSTUB:sleep=12" "You are a test bot. Write a numbered list of 150 facts about terminals, one full sentence each, then a 300-word summary. Do not run tools or edit files."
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

### Turn 1 -- a finished run names its alias

- Action: open the screen at 140 columns by 30 rows. In a second shell run `"$W/pbots" run pb-chat`. While it runs, press `Tab` to open the bots list and read `helper` under its `Working  1` heading, then press `Esc` to close the list. Wait for the run to exit, then poll the first footer line every half second for ten seconds.
- Expected: the first footer line reads ` helper done` after the run's mark; it never reads `pb-chat done`.

### Turn 2 -- the Activity row and its detail head

- Action: in the second shell run `"$W/pbots" run pb-ask` and wait for it to exit. Press `Tab` to open the bots list, select the `helper` row with `Up` or `Down` and copy the list, then press `Esc`, press `Ctrl+P`, type `fields`, press `Enter` and copy the `Detail` panel. Press `Esc` to close it.
- Expected: the list holds rows named `helper`, `hal`, `asker` and `pb-plain`, and no row named `pb-chat` or `pb-ask`. The `Detail` panel's `default bot` field reads `helper (pb-chat)`.

### Turn 3 -- the Inbox item (stub variant)

- Action: press `Ctrl+N` and copy the open question on the waiting bot's page; the question takes the keys and the list closes under it, so press `Tab` to open the list again and copy it.
- Expected: the open question asks `Ship the release now?`, and the list's `Needs you  1` heading counts the one open item over its row reading `asker`.

### Turn 4 -- the open question's head row (stub variant)

- Action: stay at 140 columns by 30 rows. Press `Esc` and wait one second, press `Tab` to open the bots list, press `Down` until the list marks `asker`, press `Enter` and copy the open question's rows.
- Expected: the open question stands as a screen in the place of the input, its head row reads `asker asks` with the deadline at the right edge and the row under it reads `Ship the release now?`. No row on the page reads `asker asks:`, and the same screen draws at 80 columns by 24 rows and at 140 columns by 16 rows, its head row reading `asker asks` at each size.

### Turn 5 -- a write confirmation names both

- Action: press `Tab` to open the bots list and select the `helper` row with `Up` or `Down`. Press `Esc` to close the list, press `/`, type `pause`, press `Enter` once and copy the menu. Press `Esc` twice, so nothing is sent.
- Expected: the confirm line reads `Pause helper (pb-chat)?  Its schedule stops until you resume it` over `bots pause -- pb-chat`, and no `pause` was sent: the `helper` row stays where it was.

- The finished-run note reads ` helper done` on the first footer line.
- The bots list's rows read `helper`, `hal`, `asker` and `pb-plain`, and the `Detail` panel's `default bot` field reads `helper (pb-chat)`.
- Stub variant: the `Needs you  1` heading counts the one open item over an `asker` row, and the open question's head row reads `asker asks`.
- The command menu's confirm line names both, `Pause helper (pb-chat)?`, and the command under it names the id, `bots pause -- pb-chat`.

### Evidence

Copy the first footer line, the bots list, the `Detail` panel, the confirm line, and in the stub variant the `Needs you` heading and the open question. Name the variant.

### Pass / Fail

- **Pass**: every expected line above holds in the variant run.
- **Fail**: a row, a line or the question's head row names `pb-chat` or `pb-ask` alone, a `Detail` field or the confirm lines lack the id or the alias, or the pause is sent.
- **Skip**: no interactive terminal or tmux, `cargo` missing or the release build failing, the CLI refusing with `child-write-refused` or exit 3 because the run sits inside an AI session, or for the external variant `pi` missing, not logged in or the model never answering, naming the blocker

### Failure Triage

1. No open question shows at turn 4: the page is not on `asker`, or the item was already answered. Step the bots list to the `asker` row and press `Enter` again.
2. The Inbox stays empty in the stub variant: the run did not park. Read the record with `"$W/pbots" status --json`.
3. No finished-run line shows: no read saw the run working, because it ended inside one poll, which is 10 seconds on a quiet screen. Check that `helper` stood under the `Working  1` heading while it ran; on the external variant a fast model can end inside one poll, so run it again, up to two more times, and record each try.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `bot-identity/screen-alias-rows-and-notices.md` | Canonical per-feature execution contract |
| [../../skilled-bot-execution/feature-catalog/conversations/bot-identity-and-titles.md](../../skilled-bot-execution/feature-catalog/conversations/bot-identity-and-titles.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/state/identity.rs` | `bot_alias`, `bot_name`, `bot_name_with_id`, `conversation_title` and `shown_title` |
| `.skilled/skills/system-skilled-bots/app/src/components/activity_row.rs` | The Activity row's name |
| `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs` | The panel rows and the Inbox item's bot line |
| `.skilled/skills/system-skilled-bots/app/src/components/detail_block.rs` | The detail heads |
| `.skilled/skills/system-skilled-bots/app/tests/chat/identity.rs` | The crate tests for the alias, the title and the rename |

---

## 5. SOURCE METADATA

- Group: Bot Identity
- Playbook ID: BOT-171
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `bot-identity/screen-alias-rows-and-notices.md`
